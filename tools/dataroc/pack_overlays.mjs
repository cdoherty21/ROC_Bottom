// Factual public DataROC-derived additions, applied only to the copied map.
// Never edits map-data, route topology, terrain, collision or source geometry.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
const write=(p,v)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(v),{level:9}));
export const treeFingerprint=rows=>sha(rows.map(t=>t.slice(0,4).map(v=>Math.floor(Number(v)*1000+.5)).join(',')+','+(t[4]??'')).join('\n'));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keyOK=k=>/^256_-?\d+_-?\d+$/.test(k);
const treeTile=(x,y)=>`256_${Math.floor(x/256)}_${Math.floor(y/256)}`;
export const roadSignature=points=>points.map(([x,y])=>`${Math.round(x*1000)},${Math.round(y*1000)}`).join(';');
function newTree(row,key){
  return Array.isArray(row)&&row.length===6&&row.slice(0,4).every(Number.isFinite)&&row[2]>0&&row[3]>0
    &&treeTile(row[0],row[1])===key&&Array.isArray(row[5])&&Number.isInteger(row[5][0])&&row[5][0]>=0&&row[5][0]<=4&&typeof row[5][1]==='string';
}
export function applyTreeOverlay(map,doc,fixtureHash){
  const summary={moved:0,enriched:0,added:0,chunks:0,skipped:0};
  const about=path.join(map,'about.json');
  if(!fs.existsSync(about)||JSON.parse(fs.readFileSync(about)).commit!==doc.map_commit)return {...summary,reason:'map version changed or synthetic map'};
  if(doc.fixture_reference_sha256!==fixtureHash)return {...summary,reason:'street fixture source changed; re-run review'};
  if(doc.version!==1)throw Error('Unsupported DataROC tree overlay version');
  for(const [key,e] of Object.entries(doc.chunks)){
    if(!keyOK(key))throw Error('Invalid DataROC chunk');
    const f=path.join(map,'detail',key+'.json.gz'),g=path.join(map,'chunks',key+'.json.gz');
    if(!fs.existsSync(f)||!fs.existsSync(g)||sha(fs.readFileSync(g))!==e.geometry_sha256){summary.skipped++;continue;}
    const d=read(f),rows=d.trees||[];
    // The existing bridge repair may change terrain bytes but not tree rows.
    if(treeFingerprint(rows)!==e.tree_fingerprint){summary.skipped++;continue;}
    const changed=new Set(),ids=new Set();
    for(const [i,original,replacement] of e.moves){
      if(!Number.isInteger(i)||changed.has(i)||!same(rows[i],original)||!newTree(replacement,key)||ids.has(replacement[5][1])||Math.hypot(original[0]-replacement[0],original[1]-replacement[1])>3.51||original[2]!==replacement[2]||original[3]!==replacement[3])throw Error('Invalid municipal tree match in '+key);
      changed.add(i);ids.add(replacement[5][1]);
    }
    for(const row of e.adds){
      if(!newTree(row,key)||row[4]!=='dataroc_estimated_size'||ids.has(row[5][1]))throw Error('Invalid municipal tree addition in '+key);
      ids.add(row[5][1]);
    }
    for(const [i,original,row] of e.moves){rows[i]=row;if(original[0]===row[0]&&original[1]===row[1])summary.enriched++;else summary.moved++;}
    rows.push(...e.adds);summary.added+=e.adds.length;summary.chunks++;d.trees=rows;write(f,d);
  }
  return summary;
}
export function applyRoadOverlay(map,doc){
  const result={named:0,chunks:0,gpsSegments:0,skipped:0};
  const about=path.join(map,'about.json'),aggregate=path.join(map,'roads.json.gz');
  if(!fs.existsSync(about)||JSON.parse(fs.readFileSync(about)).commit!==doc.map_commit||!fs.existsSync(aggregate)||sha(fs.readFileSync(aggregate))!==doc.roads_sha256)return {...result,reason:'map/road version changed or synthetic map'};
  if(doc.version!==1)throw Error('Unsupported DataROC road overlay version');
  const bad=new Set(),verified=[];
  for(const [key,v] of Object.entries(doc.chunks)){
    if(!keyOK(key))throw Error('Invalid road chunk');
    const f=path.join(map,'chunks',key+'.json.gz');
    if(!fs.existsSync(f)||sha(fs.readFileSync(f))!==v.sha256){for(const id of Object.keys(v.names))bad.add(id);result.skipped++;continue;}
    const d=read(f);verified.push([f,d,v]);
  }
  // If any copy of the same road is stale, don't change that road in any chunk.
  const applied=new Set();
  for(const [f,d,v] of verified){
    let count=0;
    for(const r of d.features){
      const n=v.names[r.id];
      if(!n||bad.has(r.id)||r.kind!=='road'||r.name||r.tags?.name)continue;
      if(doc.changes[r.id]?.name!==n||typeof n!=='string'||n.length>150)throw Error('Invalid road name');
      r.name=n;r.tags={...r.tags,name:n};r.accuracy={...r.accuracy,road_name:'NYS Streets via DataROC; strong centreline match'};
      count++;applied.add(r.id);
    }
    if(count){write(f,d);result.chunks++;}
  }
  const names=new Map();
  for(const id of applied){
    const q=doc.changes[id];const prior=names.get(q.signature);
    if(prior&&prior!==q.name)names.set(q.signature,null);else if(!names.has(q.signature))names.set(q.signature,q.name);
  }
  const gps=read(aggregate);
  for(const r of gps.roads){
    if(r.name||r.tags?.name)continue;
    const forward=roadSignature(r.points),reverse=roadSignature([...r.points].reverse());
    if(names.has(forward)&&names.has(reverse)&&names.get(forward)!==names.get(reverse))continue;
    const n=names.has(forward)?names.get(forward):names.get(reverse);
    if(n){r.name=n;r.tags={...r.tags,name:n};result.gpsSegments++;}
  }
  if(result.gpsSegments)write(aggregate,gps);
  result.named=applied.size;return result;
}
// The zoning record is independent of the map release date: only an exact
// building ID AND matching complete geometry can inherit the dated overlay.
const roundCoords=v=>Array.isArray(v)?v.map(roundCoords):Math.round(v*1000);
export const zoningFingerprint=g=>sha(JSON.stringify([g.type,roundCoords(g.coordinates)]));
const ZONE_GROUPS=new Set(['unknown','industrial','residential_multi','residential_low','residential','commercial','office']);
export function applyZoningOverlay(map,doc){
  if(doc.version!==1)throw Error('Unsupported zoning overlay version');
  const result={buildings:0,chunks:0,unmatched:0,skipped:0,sourceDate:doc.source_date};
  if(!fs.existsSync(path.join(map,'about.json')))return {...result,reason:'synthetic map'};
  const applied=new Set(),rejected=new Set(),seen=new Set();
  // Multiple chunks can contain a building. Conflicting copies must never get differing metadata.
  const dir=path.join(map,'chunks'),files=fs.readdirSync(dir).filter(v=>/^256_-?\d+_-?\d+\.json\.gz$/.test(v));
  for(const file of files){
    for(const f of read(path.join(dir,file)).features){
      const rec=doc.records[f.id]; if(f.kind!=='building'||!rec)continue;
      seen.add(f.id);
      if(!f.geometry||zoningFingerprint(f.geometry)!==rec[0])rejected.add(f.id);
    }
  }
  for(const file of files){
    const p=path.join(dir,file),d=read(p);let n=0;
    for(const f of d.features){
      const rec=doc.records[f.id];if(f.kind!=='building'||!rec||rejected.has(f.id))continue;
      const [sig,municipality,code,label,group,coverage]=rec;
      if(![municipality,code,label].every(v=>typeof v==='string'&&v.length<=180)||!ZONE_GROUPS.has(group)||!Number.isFinite(coverage)||coverage<.98||coverage>1.0001)throw Error('Invalid zoning record '+f.id);
      f.zoning={municipality,code,label,group,coverage,date:doc.source_date,source:doc.source};
      applied.add(f.id);n++;
    }
    if(n){write(p,d);result.chunks++;}
  }
  result.buildings=applied.size;result.skipped=rejected.size;result.unmatched=Object.keys(doc.records).length-seen.size;
  return result;
}
// Date/geometry guarded, stripped architectural hints only. Never a private floor plan.
export function applyArchitectureOverlay(map,doc){
  if(doc.version!==1)throw Error('Unsupported architectural overlay');
  const result={buildings:0,chunks:0,skipped:0,sourceDate:doc.source_date};
  if(!fs.existsSync(path.join(map,'about.json')))return {...result,reason:'synthetic map'};
  const styles=new Set([null,'ranch','cape','colonial','old_style','bungalow']), groups=new Set(['residential','dining','retail','office','mixed']);
  const dir=path.join(map,'chunks'),files=fs.readdirSync(dir).filter(v=>/^256_-?\d+_-?\d+\.json\.gz$/.test(v));
  const rejected=new Set(),applied=new Set();
  for(const file of files) for(const f of read(path.join(dir,file)).features){
    const r=doc.records[f.id];if(f.kind==='building'&&r&&(!f.geometry||zoningFingerprint(f.geometry)!==r[0]))rejected.add(f.id);
  }
  for(const file of files){
    const p=path.join(dir,file),d=read(p);let n=0;
    for(const f of d.features){
      const r=doc.records[f.id];if(f.kind!=='building'||!r||rejected.has(f.id))continue;
      const [,style,group,era,storeys]=r;
      if(!styles.has(style)||!groups.has(group)||!Number.isInteger(era)||era<1740||era>2000||!Number.isFinite(storeys)||storeys<1||storeys>50)throw Error('Invalid architectural hint');
      f.architecture={style,group,era,storeys,date:doc.source_date,source:doc.source,confidence:'dated exact-address match; appearance estimate'};
      applied.add(f.id);n++;
    }
    if(n){write(p,d);result.chunks++;}
  }
  result.buildings=applied.size;result.skipped=rejected.size;return result;
}
export function packDataROC(map,source,fixtureFile){
  const tf=path.join(source,'tree_overlay.json.gz'),rf=path.join(source,'road_overlay.json.gz');
  const result={};
  if(fs.existsSync(tf)){const d=read(tf);result.trees={...applyTreeOverlay(map,d,sha(fs.readFileSync(fixtureFile))),source:d.source,export:d.export,inventoryDates:d.source_dates,review:d.counts};}
  // Tree edits leave chunk geography untouched. Road labels may modify chunk metadata.
  if(fs.existsSync(rf)){const d=read(rf);result.roads={...applyRoadOverlay(map,d),source:d.source,review:d.counts,sourceRows:d.source_rows};}
  const zf=path.join(source,'zoning_overlay.json.gz');
  if(fs.existsSync(zf)){const d=read(zf);result.zoning={...applyZoningOverlay(map,d),source:d.source,attribution:d.attribution,sourceRows:d.source_rows,groups:d.groups,review:d.counts};}
  const af=path.join(source,'architecture_overlay.json.gz');
  if(fs.existsSync(af)){const d=read(af);result.architecture={...applyArchitectureOverlay(map,d),source:d.source,attribution:d.attribution,sourceRows:d.source_rows,review:d.counts};}
  fs.writeFileSync(path.join(map,'dataroc.json'),JSON.stringify(result));
  return result;
}
