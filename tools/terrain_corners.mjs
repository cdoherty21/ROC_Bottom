// Match only duplicated coarse DEM corner samples to a unanimous measured
// fine-source corner. The source map and extension are immutable: run on the
// final publication copy before packing its far landscape. No interpolated
// or fabricated elevation is written.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
export function packTerrainCorners(map){
  const dir=path.join(map,'detail'),corners=new Map(),changes=new Map(),report={schema:'roc-terrain-corners/1',matchedCoordinates:0,correctedSamples:0,correctedTiles:0,maxCorrectionCm:0,withheldCoordinates:0};
  if(!fs.existsSync(dir))return report;
  for(const name of fs.readdirSync(dir).filter(f=>/^256_-?\d+_-?\d+\.json\.gz$/.test(f)).sort()){
    const d=read(path.join(dir,name));if(!d.terrain_cm)continue;
    const {n,grid,origin:o}=d,raw=Buffer.from(d.terrain_cm,'base64');
    if(!Number.isInteger(n)||n<2||!Number.isFinite(grid)||grid<=0||!Array.isArray(o)||o.length!==2||!o.every(Number.isFinite)||raw.length!==2*n*n)throw Error('Invalid terrain corner source '+name);
    for(const [i,j] of [[0,0],[n-1,0],[0,n-1],[n-1,n-1]]){
      const k=j*n+i,key=(o[0]+i*grid)+':'+(o[1]+j*grid),entry={name,k,cm:raw.readInt16LE(k*2),coarse:!!d.coarseTerrain};
      if(!corners.has(key))corners.set(key,[]);corners.get(key).push(entry);
    }
  }
  for(const group of corners.values()){
    if(!group.some(x=>x.coarse)||new Set(group.map(x=>x.cm)).size<=1)continue;
    const fine=new Set(group.filter(x=>!x.coarse).map(x=>x.cm));
    // Never guess between conflicting fine measurements, or infer from coarse alone.
    if(fine.size!==1||fine.has(-32768)){report.withheldCoordinates++;continue;}
    const target=[...fine][0];report.matchedCoordinates++;
    for(const q of group)if(q.coarse&&q.cm!==target){
      if(!changes.has(q.name))changes.set(q.name,[]);changes.get(q.name).push({...q,target});
      report.correctedSamples++;report.maxCorrectionCm=Math.max(report.maxCorrectionCm,Math.abs(q.cm-target));
    }
  }
  for(const [name,rows] of changes){
    const p=path.join(dir,name),d=read(p),raw=Buffer.from(d.terrain_cm,'base64');
    if(!d.coarseTerrain)throw Error('Terrain corner repair must not alter the original fine source');
    for(const q of rows){if(raw.readInt16LE(q.k*2)!==q.cm)throw Error('Terrain changed during corner analysis '+name);raw.writeInt16LE(q.target,q.k*2);}
    d.terrain_cm=raw.toString('base64');
    fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(d),{level:5}));
  }
  report.correctedTiles=changes.size;
  fs.writeFileSync(path.join(map,'terrain-corners.json'),JSON.stringify(report,null,2));
  return report;
}
