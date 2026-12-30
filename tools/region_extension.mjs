// Apply a reviewed, version-pinned extension after the existing overlays have run.
// This is a pure static pack operation; never fetches a live data provider.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {packMediumRoof} from './medium_roof_pack.mjs';
const gz=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
const put=(p,obj)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(obj),{level:5}));
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const file=id=>id.replaceAll(':','_')+'.json.gz';
export function applyRegionExtension(map, extension, rawMapGitSha){
  if(!extension)return null;
  const readF=name=>JSON.parse(fs.readFileSync(path.join(extension,name),'utf8'));
  const m=readF('manifest.json');
  if(m.schema!=='roc-region-extension/1')throw Error('Unknown region extension schema');
  if(!/^[a-f0-9]{40}$/.test(rawMapGitSha||'')||m.base_map_git_sha!==rawMapGitSha)throw Error('Regional extension raw map-data Git SHA does not match pinned release');
  const aboutFile=path.join(map,'about.json'), about=JSON.parse(fs.readFileSync(aboutFile));
  const snapFile=path.join(map,'snapshot.json.gz'), snap=gz(snapFile);
  const keys=snap.world.chunks.map(c=>c.id).sort();
  if(about.commit!==m.base_map_commit || snap.world.id!==m.base_world_id || JSON.stringify(keys)!==JSON.stringify(m.base_ids) || sha(path.join(map,'regions.json.gz'))!==m.region_hash){
    throw Error('Regional extension does not match this map revision or owner boundary; rebuild preview explicitly.');
  }
  const meta=new Map(snap.world.chunks.map(c=>[c.id,c]));
  for(const c of m.new_chunks){
    if(meta.has(c.id))throw Error('Duplicate regional tile: '+c.id);
    for(const layer of ['chunks','detail']){
      const src=path.join(extension,layer,file(c.id)),dst=path.join(map,layer,file(c.id));
      if(fs.existsSync(dst))throw Error('Regional extension would overwrite a tile: '+dst);
      fs.copyFileSync(src,dst);
    }
    meta.set(c.id,c);
  }
  const added=path.join(extension,'additions');
  if(fs.existsSync(added))for(const f of fs.readdirSync(added)){
    const dst=path.join(map,'chunks',f),d=gz(dst),ids=new Set(d.features.map(x=>x.id));
    for(const x of gz(path.join(added,f))){
      if(ids.has(x.id))throw Error('Existing feature changed during regional extension:'+x.id);
      if(x.kind!=='building'||!x.regional_placeholder)throw Error('Invalid regional addition');
      d.features.push(x);ids.add(x.id);
    }
    d.hash=createHash('sha256').update(JSON.stringify(d.features)).digest('hex');put(dst,d);
    const old=meta.get(d.id);meta.set(d.id,{...old,count:d.features.length,hash:d.hash});
  }
  snap.world.chunks=[...meta.values()].sort((a,b)=>a.x-b.x||a.y-b.y);
  snap.detail.chunks=[...new Set([...snap.detail.chunks,...m.new_chunks.map(c=>c.id)])].sort();
  snap.detail.coarse_region=m.coarse_region;put(snapFile,snap);
  const roadFile=path.join(map,'roads.json.gz'),roads=gz(roadFile);
  for(const road of gz(path.join(extension,'roads-additions.json.gz')))roads.roads.push(road);
  roads.chunks=snap.world.chunks.map(c=>c.id);put(roadFile,roads);
  fs.cpSync(path.join(extension,'footprint_tiles'),path.join(map,'footprint_tiles'),{recursive:true});
  for(const name of ['region-placeholders.json','Microsoft-GlobalMLBuildingFootprints-CDLA-2.0.txt']) fs.copyFileSync(path.join(extension,name),path.join(map,name));
  Object.assign(about,{region_placeholders:m.report,area:'Rochester story region (detailed corridor + source-backed placeholders)',buildings:m.report.unique_buildings,squares:snap.world.chunks.length,roads:roads.roads.length});
  about.credits=[...new Set([...(about.credits||[]),'OpenStreetMap contributors — ODbL 1.0','Microsoft GlobalMLBuildingFootprints (2026-11-12) — CDLA Permissive 2.0; included text','Microsoft building footprints via NYS ITS — ODbL 1.0','USGS 3DEP elevation — public domain; coarse 16m terrain'])];
  fs.writeFileSync(aboutFile,JSON.stringify(about,null,2));
  const roofEvidence=packMediumRoof(map); console.log("Regional roof photo evidence:",roofEvidence);
  return m.report;
}
