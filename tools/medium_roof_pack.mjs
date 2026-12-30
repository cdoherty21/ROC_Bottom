// Embed only compact public aerial color hints into local streamed building chunks.
// No source images or full building index are requested by the browser.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const defaultSource=fileURLToPath(new URL('../cloud/medium/roof-tones/',import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),gz=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
const sha=b=>createHash('sha256').update(b).digest('hex');
const put=(p,d)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(d),{level:5}));
export const toneKey=id=>createHash('sha256').update(id).digest('hex').slice(0,16);
export function packMediumRoof(map,source=defaultSource,{verifiedExtensionBaseCommit=null}={}){
  const manifest=path.join(source,'roof-tones.json');
  if(!fs.existsSync(manifest))return {skipped:'No NAIP roof tone source'};
  const m=read(manifest),aboutFile=path.join(map,'about.json'),snapFile=path.join(map,'snapshot.json.gz'),about=read(aboutFile),snap=gz(snapFile);
  if(m.schema!=='roc-roof-tone/1')throw Error('Unknown roof-photo source schema');
  // A verified paint-only compatible extension may carry the original source
  // commit. The caller has already checked raw geometry, world and boundaries.
  if(m.base_map_commit!==(verifiedExtensionBaseCommit||about.commit)||m.world_id!==snap.world.id)return {skipped:'Roof photo hints not derived from this map revision'};
  const tones=new Map();
  for(const item of m.files){
    if(!/^roof-[0-9a-f]\.bin\.gz$/.test(item.file))throw Error('Invalid roof-photo shard');
    const raw=fs.readFileSync(path.join(source,item.file));
    if(sha(raw)!==item.sha256)throw Error('Roof-photo shard checksum mismatch');
    const b=zlib.gunzipSync(raw);
    if(b.length!==item.records*11)throw Error('Invalid roof-photo row length');
    for(let i=0;i<b.length;i+=11){const id=b.subarray(i,i+8).toString('hex'),tone='#'+b.subarray(i+8,i+11).toString('hex');if(tones.has(id))throw Error('Duplicate roof-photo key');tones.set(id,tone);}
  }
  if(tones.size!==m.counts.sampled)throw Error('Roof-photo key count mismatch');
  const applied=new Set(),preserved=new Set(),found=new Set(),meta=new Map(snap.world.chunks.map(c=>[c.id,c]));
  let changed=0;const dir=path.join(map,'chunks');
  for(const file of fs.readdirSync(dir)){
    if(!file.endsWith('.json.gz'))continue;
    const p=path.join(dir,file),d=gz(p);let dirty=false;
    for(const f of d.features){
      if(f.kind!=='building')continue;
      const key=toneKey(f.id),tone=tones.get(key);
      if(!tone)continue;
      found.add(key);
      if(f.roof_swatch||f.tags?.['roof:colour']){preserved.add(key);continue;}
      if(f.roof_photo_swatch!==tone){f.roof_photo_swatch=tone;dirty=true;}
      applied.add(key);
    }
    if(dirty){d.hash=sha(Buffer.from(JSON.stringify(d.features)));put(p,d);const old=meta.get(d.id);if(!old)throw Error('Unexpected roof-photo tile');meta.set(d.id,{...old,hash:d.hash});changed++;}
  }
  if(found.size!==tones.size)throw Error('Roof-photo keys do not match immutable building inventory');
  snap.world.chunks=snap.world.chunks.map(c=>meta.get(c.id));put(snapFile,snap);
  const summary={base_map_commit:m.base_map_commit,published_map_commit:about.commit,source:m.source,source_license:m.license,license_url:m.license_url,resolution_m:m.resolution_m,
    images:m.source_images,sample_keys:tones.size,applied_ids:applied.size,preserved_prior_roofs:preserved.size,changed_chunks:changed,
    caveats:m.limitations,coverage:m.counts};
  about.roof_photo_evidence=summary;about.credits=[...new Set([...(about.credits||[]),'USDA NAIP public-domain aerial color hints via USGS National Map; capture date varies'])];
  fs.writeFileSync(aboutFile,JSON.stringify(about,null,2));fs.writeFileSync(path.join(map,'roof-photo-evidence.json'),JSON.stringify(summary,null,2));
  return summary;
}
