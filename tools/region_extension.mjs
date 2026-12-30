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
// Exact byte-for-byte input tree hash (includes all streets/paint, stamps,
// repair markers and compression bytes). This is separate from the compatible
// *raw content* fingerprint below: it detects even an allowed paint change
// after a reviewed source copy was prepared for this particular publication.
export function mapTreeSha(map){
  const hashes=createHash('sha256'),files=[];
  const walk=d=>{for(const e of fs.readdirSync(path.join(map,d),{withFileTypes:true})){
    if(e.name==='.git')continue;
    const f=d?d+'/'+e.name:e.name;if(e.isDirectory())walk(f);
    else if(e.isFile())files.push(f);else throw Error('Unexpected non-file in regional map: '+f);
  }};walk('');
  for(const f of files.sort())hashes.update(f+'\0'+sha(path.join(map,f))+'\n');
  return hashes.digest('hex');
}
const prepReceipt=prepared=>prepared+'.receipt.json';
const pinHash=pin=>createHash('sha256').update(JSON.stringify(pin)).digest('hex');
// A successful deterministic preparation records its exact input/output tree
// and the repair implementation. The receipt lives outside both map trees.
// The original compatibility check is still required on the pristine raw map.
export function recordPreparedMap(raw,prepared,pin,rawTree,repairSha){
  extensionBase(pin,raw);
  if(mapTreeSha(raw)!==rawTree)throw Error('Raw map changed during publication preparation');
  if(!fs.existsSync(path.join(prepared,'road_grade_repair.json')))throw Error('Prepared map has no road grade repair evidence');
  const receipt={schema:'roc-prepared-regional-map/1',pin_sha256:pinHash(pin),raw_tree_sha256:rawTree,prepared_tree_sha256:mapTreeSha(prepared),repair_sha256:repairSha};
  fs.writeFileSync(prepReceipt(prepared),JSON.stringify(receipt,null,2));return receipt;
}
export function verifyPreparedMap(raw,prepared,pin,repairSha){
  const base=extensionBase(pin,raw);
  const p=JSON.parse(fs.readFileSync(prepReceipt(prepared),'utf8'));
  if(p.schema!=='roc-prepared-regional-map/1'||p.pin_sha256!==pinHash(pin)||p.repair_sha256!==repairSha)throw Error('Prepared regional map receipt does not match this release or road grade repair');
  if(p.raw_tree_sha256!==mapTreeSha(raw))throw Error('Pristine map changed after regional preparation');
  if(p.prepared_tree_sha256!==mapTreeSha(prepared)||!fs.existsSync(path.join(prepared,'road_grade_repair.json')))throw Error('Prepared regional map changed after road grade repair; prepare again');
  return base;
}
// Fingerprint of everything an extension relies on in a raw map: every building, road, height, prop and boundary.
// Only the painted street surfaces, build stamps and dates are left out, so a paint-only map update keeps it.
export function mapContentSha(map){
  const h=createHash('sha256'),files=[];
  const walk=d=>{for(const e of fs.readdirSync(path.join(map,d),{withFileTypes:true})){if(e.name==='.git')continue;const f=d?d+'/'+e.name:e.name;if(e.isDirectory())walk(f);else files.push(f);}};
  walk('');
  for(const f of files.sort()){
    if(['about.json','build.json.gz','world.json.gz'].includes(f))continue;
    let b=fs.readFileSync(path.join(map,f));if(f.endsWith('.gz'))b=zlib.gunzipSync(b);
    if(f.startsWith('chunks/')){const {streets,...rest}=JSON.parse(b);b=JSON.stringify(rest);}
    else if(f==='snapshot.json.gz'){const s=JSON.parse(b);delete s.detail?.created_at;b=JSON.stringify(s);}
    h.update(f+'\0'+createHash('sha256').update(b).digest('hex')+'\n');
  }
  return h.digest('hex');
}
// A pin may name a newer raw map than the one the extension was built on, but only with the content fingerprint that
// both maps share. Returns the raw map the extension must still name in its own manifest.
export function extensionBase(pin, map){
  if(!pin.extension_base)return {sha:pin.map_data_sha};
  const {map_data_sha:sha,commit,content_sha256:want}=pin.extension_base;
  if(!/^[a-f0-9]{40}$/.test(sha||'')||!/^[a-f0-9]{7,40}$/.test(commit||'')||!/^[a-f0-9]{64}$/.test(want||''))throw Error('Invalid extension base in regional release pin');
  if(mapContentSha(map)!==want)throw Error('Map content changed since the regional extension was built; rebuild the extension.');
  return {sha,commit};
}
export function applyRegionExtension(map, extension, rawMapGitSha, baseCommit){
  if(!extension)return null;
  const readF=name=>JSON.parse(fs.readFileSync(path.join(extension,name),'utf8'));
  const m=readF('manifest.json');
  if(m.schema!=='roc-region-extension/1')throw Error('Unknown region extension schema');
  if(!/^[a-f0-9]{40}$/.test(rawMapGitSha||'')||m.base_map_git_sha!==rawMapGitSha)throw Error('Regional extension raw map-data Git SHA does not match pinned release');
  const aboutFile=path.join(map,'about.json'), about=JSON.parse(fs.readFileSync(aboutFile));
  const snapFile=path.join(map,'snapshot.json.gz'), snap=gz(snapFile);
  const keys=snap.world.chunks.map(c=>c.id).sort();
  if((baseCommit||about.commit)!==m.base_map_commit || snap.world.id!==m.base_world_id || JSON.stringify(keys)!==JSON.stringify(m.base_ids) || sha(path.join(map,'regions.json.gz'))!==m.region_hash){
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
  const roofEvidence=packMediumRoof(map,undefined,{verifiedExtensionBaseCommit:baseCommit}); console.log("Regional roof photo evidence:",roofEvidence);
  return m.report;
}
