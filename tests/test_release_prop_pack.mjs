import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import zlib from 'node:zlib';import {packReleaseProps} from '../tools/release_prop_pack.mjs';
const p=fs.mkdtempSync(path.join(os.tmpdir(),'roc-release-props-'));
try{
 const dir=path.join(p,'map','props','test');fs.mkdirSync(dir,{recursive:true});fs.copyFileSync('cloud/static_api.js',path.join(p,'static_api.js'));
 const raw=Buffer.from('exact mesh data and animation'.repeat(1000));fs.writeFileSync(path.join(dir,'mesh.bin'),raw);fs.writeFileSync(path.join(dir,'tiny.glb'),Buffer.from('tiny'));fs.writeFileSync(path.join(dir,'texture.jpg'),raw);
 const first=packReleaseProps(p);assert.equal(first.files,1);assert(first.saved>0);assert(!fs.existsSync(path.join(dir,'mesh.bin')));assert(zlib.gunzipSync(fs.readFileSync(path.join(dir,'mesh.bin.gz'))).equals(raw));assert(fs.readFileSync(path.join(dir,'texture.jpg')).equals(raw));assert.equal(fs.readFileSync(path.join(dir,'tiny.glb'),'utf8'),'tiny');
 const api=fs.readFileSync(path.join(p,'static_api.js'));const second=packReleaseProps(p);assert.equal(second.files,1);assert(fs.readFileSync(path.join(p,'static_api.js')).equals(api));assert.equal(first.after,second.after);
 console.log('Exact prop bytes, unchanged textures and tiny files; deterministic idempotent transport passed');
}finally{fs.rmSync(p,{recursive:true,force:true});}
