import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
const root=new URL('../models/cast/wardrobe/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root)));
function parse(b){assert.equal(b.readUInt32LE(0),0x46546c67);const n=b.readUInt32LE(12);return {d:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function bytes(g,i){const a=g.d.accessors[i],v=g.d.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],size={5121:1,5123:2,5125:4,5126:4}[a.componentType],start=(v.byteOffset||0)+(a.byteOffset||0);assert(!v.byteStride||v.byteStride===n*size);return g.bin.subarray(start,start+a.count*n*size);}
const joints=g=>g.d.skins[0].joints.map(i=>g.d.nodes[i].name);
let parts=0,verts=0,tris=0;
for(const [sex,meta] of Object.entries(manifest)){
 const packed=fs.readFileSync(new URL('wardrobe-'+sex+'.glb.gz',root)),raw=zlib.gunzipSync(packed),g=parse(raw),native=parse(fs.readFileSync(new URL('../models/people/native-'+sex+'.glb',import.meta.url)));
 assert.equal(hash(raw),meta.sha256);assert.equal(hash(packed),meta.packed_sha256);assert.equal(packed.length,meta.packed_bytes);
 assert.deepEqual(joints(g),joints(native));assert.equal(joints(g).length,65);
 assert.deepEqual(bytes(g,g.d.skins[0].inverseBindMatrices),bytes(native,native.d.skins[0].inverseBindMatrices));
 for(const m of g.d.meshes){const p=m.primitives[0],a=g.d.accessors[p.attributes.POSITION];assert(meta.parts[m.name]);assert.equal(a.count,meta.parts[m.name].vertices);
 const weights=bytes(g,p.attributes.WEIGHTS_0),joint=bytes(g,p.attributes.JOINTS_0),pos=bytes(g,p.attributes.POSITION);
 for(let i=0;i<pos.length;i+=4)assert(Number.isFinite(pos.readFloatLE(i)));
 for(let i=0;i<weights.length;i+=16){let sum=0;for(let j=0;j<4;j++)sum+=weights.readFloatLE(i+j*4);assert(Math.abs(sum-1)<.00001);}
 for(let i=0;i<joint.length;i+=2)assert(joint.readUInt16LE(i)<65);
 const ct=g.d.accessors[p.indices].count/3;assert.equal(ct,meta.parts[m.name].triangles);assert(ct<25000);parts++;verts+=a.count;tris+=ct;}
 for(const kit of meta.kits){for(const role of ['skin','hoodie','jeans'])assert(meta.parts[kit+':'+role]);if(!(sex==='male'&&kit==='puffer'))assert(meta.parts[kit+':shoe']);}
}
console.log('Reference wardrobe: 9 kits, '+parts+' skinned parts, '+verts+' vertices, '+tris+' triangles across shared kits; exact 65 bones, normalized weights, checked gzip SHA-256.');
