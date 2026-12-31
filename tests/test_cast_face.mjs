import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {castFacePoint, castFaceNormal, nativeBlinkDelta} from '../cast_face.mjs';
import {CAST_FACE_PROFILES,castFaceLook} from '../cast_face_profiles.mjs';
const expected=['connor','nico','lena','rae','wes','broker','brick','mick','jules','hank','zeke','cal','noa','callahan'];
assert.deepEqual(Object.keys(CAST_FACE_PROFILES).sort(),expected.sort());
assert.equal(CAST_FACE_PROFILES.connor.beard??false,false);
assert.equal(CAST_FACE_PROFILES.nico.beard,false);
assert.equal(castFaceLook({characterId:'street-person'}).shape,undefined);
assert.equal(castFaceLook({characterId:'rival'}).shape,undefined);
function geometry(sex,role){
 const b=readFileSync(new URL('../models/people/native-'+sex+'.glb',import.meta.url)),n=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+n)),p=d.meshes.find(m=>m.name===role)?.primitives[0];
 if(!p)return null;
 const read=k=>{const a=d.accessors[p.attributes[k]],view=d.bufferViews[a.bufferView],o=n+28+(view.byteOffset||0)+(a.byteOffset||0);return Array.from({length:a.count},(_,i)=>[b.readFloatLE(o+i*12),b.readFloatLE(o+i*12+4),b.readFloatLE(o+i*12+8)]);};
 return {p:read('POSITION'),n:read('NORMAL')};
}
let moved=0,maxChange=0,unchangedBody=0,blink=0;
for(const [id,profile] of Object.entries(CAST_FACE_PROFILES)){
 const sex=['lena','rae','noa'].includes(id)?'female':'male';
 for(const role of ['skin','brows','hair']){
  const g=geometry(sex,role);for(let i=0;i<g.p.length;i++){
   const v=g.p[i],q=castFacePoint(role,...v,sex,profile.shape),m=castFaceNormal(role,...v,...g.n[i],sex,profile.shape);
   assert.ok(q.every(Number.isFinite)&&m.every(Number.isFinite));
   assert.ok(Math.abs(Math.hypot(...m)-1)<1e-4);
   const delta=Math.hypot(...q.map((x,k)=>x-v[k]));maxChange=Math.max(maxChange,delta);
   if(delta>1e-11)moved++;
   if(role==='skin'&&(v[1]<(sex==='female'?1.49:1.54)||Math.abs(v[0])>.2)){assert.equal(delta,0);unchangedBody++;}
   if(role==='skin'){
    const b=nativeBlinkDelta(...q,sex);assert.ok(b.every(Number.isFinite));assert.ok(Math.hypot(...b)<.027);
    if(Math.hypot(...b)>1e-5)blink++;
    if(q[1]<1.4||Math.abs(q[0])>.12)assert.deepEqual(b,[0,0,0]);
   }
  }
 }
}
assert.ok(moved>1000&&unchangedBody>1000&&blink>100);
assert.ok(maxChange<.20);
console.log('Native cast: '+moved+' changed vertices, '+unchangedBody+' lower-body vertices unchanged, '+blink+' eyelid vertices, '+maxChange.toFixed(4)+' m max displacement (hair length).');
