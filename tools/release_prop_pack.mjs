// Publication-only transport compression. Keep the map-data source and the
// original authoring assets unchanged. Existing glTF URI paths remain logical
// URLs; static_api returns the exact decoded bytes for those requests.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const slot=/\/\* ROC_PACKED_PROPS_START \*\/([^\n]*)\/\* ROC_PACKED_PROPS_END \*\//;
export function packReleaseProps(site){
 const root=path.join(site,'map','props'),api=path.join(site,'static_api.js');
 if(!fs.existsSync(root))return {files:0,saved:0};
 const original=fs.readFileSync(api,'utf8'),m=original.match(slot);if(!m)throw Error('Missing packed prop transport marker');
 const registry=JSON.parse(m[1]);let before=0,after=0;
 const walk=(dir)=>fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):e.isFile()?[path.join(dir,e.name)]:[]);
 for(const [rel,r] of Object.entries(registry)){
  const file=path.join(root,rel),packed=fs.readFileSync(file+'.gz'),raw=zlib.gunzipSync(packed);
  if(fs.existsSync(file)||raw.length!==r.bytes||hash(raw)!==r.sha256)throw Error('Corrupt existing packed prop: '+rel);
  before+=raw.length;after+=packed.length;
 }
 for(const file of walk(root)){
  if(!/\.(?:bin|gltf|glb)$/i.test(file))continue;
  const rel=path.relative(root,file).split(path.sep).join('/');if(!/^[A-Za-z0-9_.\/-]+$/.test(rel)||rel.split('/').includes('..'))throw Error('Unsupported prop path: '+rel);
  const raw=fs.readFileSync(file),packed=zlib.gzipSync(raw,{level:9});
  if(packed.length>=raw.length)continue;
  if(fs.existsSync(file+'.gz')||registry[rel])throw Error('Packed prop already exists: '+rel);
  if(!zlib.gunzipSync(packed).equals(raw))throw Error('Lossless prop verification failed: '+rel);
  fs.writeFileSync(file+'.gz',packed);fs.unlinkSync(file);
  registry[rel]={bytes:raw.length,sha256:hash(raw)};before+=raw.length;after+=packed.length;
 }
 const next=original.replace(slot,(_,old)=>'/* ROC_PACKED_PROPS_START */'+JSON.stringify(registry)+'/* ROC_PACKED_PROPS_END */');
 if(next!==original)fs.writeFileSync(api,next);
 return {files:Object.keys(registry).length,before,after,manifestBytes:next.length-original.length,saved:before-after-(next.length-original.length),registry};
}
