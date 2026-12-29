import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const validId=id=>/^256:-?\d+:-?\d+$/.test(id);
const name=id=>id.replace(/:/g,'_');
const read=(p)=>JSON.parse(fs.readFileSync(p,'utf8'));
export function packSurfaces(outMap,sourceRoot,reviewedDefects=null){
  const snapshotFile=path.join(outMap,'snapshot.json.gz'),about=path.join(outMap,'about.json');
  if(!fs.existsSync(about)||!fs.existsSync(snapshotFile))return {};
  const revision=read(about).commit,snapshot=JSON.parse(zlib.gunzipSync(fs.readFileSync(snapshotFile)));
  const result={};
  for(const kind of ['relief','defects']){
    const dir=kind==='defects'&&reviewedDefects ? reviewedDefects : path.join(sourceRoot,kind),mf=path.join(dir,'manifest.json');
    if(!fs.existsSync(mf))continue;
    const meta=read(mf);
    if(!revision||meta.map_commit!==revision)continue; // never insert real data into a synthetic/stale map
    const target=path.join(outMap,kind),chunks=[];
    fs.mkdirSync(target,{recursive:true});
    const worldIds=new Set(snapshot.world.chunks.map(c=>c.id));
    for(const id of Object.keys(meta.chunks).sort()){
      if(!validId(id)||!worldIds.has(id))continue;
      const f=path.join(dir,name(id)+(kind==='relief'?'.bin.gz':'.json'));
      if(!fs.existsSync(f))throw Error('Incomplete street survey: '+id);
      if(kind==='relief'){
        const raw=zlib.gunzipSync(fs.readFileSync(f));
        if(raw.length!==2*512*512)throw Error('Invalid relief raster '+id);
        fs.copyFileSync(f,path.join(target,name(id)+'.bin.gz'));
      } else {
        const d=read(f);
        if(d.chunk!==id||!Array.isArray(d.lines)||!d.lines.length)continue;
        for(const ln of d.lines){
          if(!Array.isArray(ln.img)||new Set(ln.img).size<2||ln.img.some(i=>!/^\d+$/.test(String(i))||!d.images?.[i]?.creator)||!Array.isArray(ln.p)||ln.p.length<4||ln.p.length%2||ln.p.some(x=>!Number.isInteger(x)||Math.abs(x)>30000)||!['crack','seal','joint'].includes(ln.k))throw Error('Invalid photo-derived line '+id);
        }
        fs.writeFileSync(path.join(target,name(id)+'.json.gz'),zlib.gzipSync(JSON.stringify(d)));
      }
      chunks.push(id);
    }
    if(chunks.length){
      snapshot[kind]={ready:true,source:meta.source,chunks};
      fs.writeFileSync(path.join(target,'manifest.json'),JSON.stringify(meta));
      result[kind]=chunks.length;
    }
  }
  if(Object.keys(result).length)fs.writeFileSync(snapshotFile,zlib.gzipSync(JSON.stringify(snapshot)));
  return result;
}
