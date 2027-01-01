import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
import {CAST_FACE_PROFILES} from '../cast_face_profiles.mjs';
const localThree=new URL('../vendor/three.module.min.js',import.meta.url).href;
const source=fs.readFileSync(new URL('../human_cast.mjs',import.meta.url),'utf8').replace("'/vendor/three.module.min.js'",JSON.stringify(localThree));
const {humanShapeWeights,humanSkinShape,humanNeckPatch,humanNaturalBodyMaterial,humanShortGroom,humanBrowFibers,humanEyeShape,referenceHeadPoint}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function glb(name){
 const b=fs.readFileSync(new URL('../models/'+(name.startsWith('human-')?'cast/':'people/')+name,import.meta.url)),n=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);
 const count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 function view(q,n,ctype,size){
  const v=d.bufferViews[q.bufferView],o=(v.byteOffset||0)+(q.byteOffset||0),T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[ctype],out=new T(n*size);
  for(let i=0;i<out.length;i++)out[i]=ctype===5126?bin.readFloatLE(o+i*4):ctype===5125?bin.readUInt32LE(o+i*4):ctype===5123?bin.readUInt16LE(o+i*2):bin[o+i];
  return out;
 }
 function access(i){
  const a=d.accessors[i],size=count[a.type],type=a.componentType,T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[type];
  const out=a.bufferView==null?new T(a.count*size):view(a,a.count,type,size);
  if(a.sparse){const q=a.sparse,ii=view(q.indices,q.count,q.indices.componentType,1),vv=view(q.values,q.count,type,size);for(let j=0;j<ii.length;j++)out.set(vv.subarray(j*size,(j+1)*size),ii[j]*size);}
  return {out,size};
 }
 function geometry(role){
  const mesh=d.meshes.find(m=>m.name===role),p=mesh.primitives[0],g=new THREE.BufferGeometry(),lookup={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'};
  for(const [k,v] of Object.entries(p.attributes)){const a=access(v);g.setAttribute(lookup[k],new THREE.BufferAttribute(a.out,a.size));}
  const idx=access(p.indices);g.setIndex(new THREE.BufferAttribute(idx.out,1));const names=mesh.extras?.targetNames||[];
  if(p.targets){g.morphTargetsRelative=true;g.morphAttributes.position=p.targets.map((t,i)=>{const a=access(t.POSITION),b=new THREE.BufferAttribute(a.out,a.size);b.name=names[i];return b;});}
  return {geometry:g,morphNames:Object.fromEntries(names.map((n,i)=>[n,i]))};
 }
 return {d,access,geometry,bytes:b.length};
}
const sexes={male:['connor','nico','wes','broker','brick','mick','jules','cal','zeke','hank','callahan'],female:['lena','rae','noa']};
let triangles=0,vertices=0,variants=0,largest=0;
for(const [sex,ids] of Object.entries(sexes)){
 const head=glb('human-head-'+sex+'.glb'),old=glb('native-'+sex+'.glb'),joints=x=>x.d.skins[0].joints.map(j=>x.d.nodes[j].name);
 assert.deepEqual(joints(head),joints(old));assert.equal(joints(head).length,65);
 assert.deepEqual(head.access(head.d.skins[0].inverseBindMatrices).out,old.access(old.d.skins[0].inverseBindMatrices).out);
 assert(head.bytes<1_500_000);
 const body=glb('human-body-'+sex+'.glb');assert(body.bytes<1_300_000);
 assert.deepEqual(joints(body),joints(old));
 assert.deepEqual(body.access(body.d.skins[0].inverseBindMatrices).out,old.access(old.d.skins[0].inverseBindMatrices).out);
 const bg=body.geometry('skin').geometry;
 assert(bg.attributes.position.count>10_000&&bg.index.count/3<28_000);
 assert(body.d.images.some(x=>x.uri==='../people/'+sex+'-skin.jpg'));
 assert(body.d.images.some(x=>x.uri==='human-body-'+sex+'-normal.jpg'));
 for(let i=0;i<bg.attributes.skinWeight.count;i++){const w=bg.attributes.skinWeight;assert(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5);}

 assert.deepEqual(head.d.meshes.map(m=>m.name).sort(),['caruncle','iris','mouth','neck-projection','pupil','sclera','skin']);
 let rendered=0;
 for(const m of head.d.meshes){
  const {geometry:g}=head.geometry(m.name),p=g.attributes.position,w=g.attributes.skinWeight,j=g.attributes.skinIndex;
  assert.equal(p.count,w.count);assert.equal(j.count,w.count);vertices+=p.count;
  if(m.name!=='neck-projection')rendered+=g.index.count/3;
  assert([...p.array].every(Number.isFinite));
  for(let i=0;i<w.count;i++){assert(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5);assert([j.getX(i),j.getY(i),j.getZ(i),j.getW(i)].every(x=>x>=0&&x<65));}
 }
 assert(rendered<20_000);triangles+=rendered;
 // V7 must retain the correctly registered V6 eyeball component geometry.
 for(const id of ids){
  const look={...CAST_FACE_PROFILES[id],characterId:id};
  if(!look.headFit)continue;
  for(const role of ['iris','sclera','pupil','caruncle']){
   const src={...head.geometry(role),role},a=humanEyeShape(src,look);
   const prior=humanEyeShape({...src,geometry:src.geometry.clone()},{...look,headFit:null});
   assert.deepEqual(a.geometry.attributes.position.array,prior.geometry.attributes.position.array);
  }
  const y=sex==='male'?1.552:1.515;
  for(const x of [-.04,0,.04])assert.deepEqual(referenceHeadPoint(x,y,-.02,look.headFit,sex==='male'),[x,y,-.02]);
  if(sex==='female')for(const y of [1.638,1.65,1.67,1.72])for(const x of [-.04,0,.04])assert.deepEqual(referenceHeadPoint(x,y,.085,look.headFit,false),[x,y,.085]);
 }
 const source=head.geometry('skin');source.boneNames=joints(head);const orig=source.geometry.attributes.position.array,blink=source.geometry.morphAttributes.position[source.morphNames.blink].array;
 assert(blink.some(x=>Math.abs(x)>1e-4));assert.equal(Object.keys(source.morphNames).length>=18,true);
 const hashes=new Set();
 for(const id of ids){
  const look={...CAST_FACE_PROFILES[id],characterId:id};const weights=humanShapeWeights(look);
  assert(Object.values(weights).every(x=>Number.isFinite(x)&&Math.abs(x)<=1.3));
  const p=humanSkinShape(source,look),a=p.geometry.attributes.position.array;
  assert(p===humanSkinShape(source,look));assert(p.geometry.morphAttributes.position.length===3&&p.geometry.morphAttributes.position[0].name==='blink');
  const fittedBlink=p.geometry.morphAttributes.position[0].array;
  if(look.headFit){let changed=0;for(let j=0;j<blink.length;j++){assert(Number.isFinite(fittedBlink[j]));assert(Math.abs(fittedBlink[j]-blink[j])<.004);if(Math.abs(fittedBlink[j]-blink[j])>1e-7)changed++;}assert(changed>0);}
  else assert.deepEqual(fittedBlink,blink);
  for(const morph of p.geometry.morphAttributes.position.slice(1)){assert(morph.array.every(Number.isFinite));assert(Math.max(...morph.array.map(Math.abs))<.008);}
  assert([...a].every(Number.isFinite));assert([...p.geometry.attributes.normal.array].every(Number.isFinite));
  // Original geometric groom uses only normalized rigid Head weights, has
  // finite indexed triangles and stays bounded per named actor.
  if(sex==='male'){
   const hair=humanShortGroom(p,look);assert(hair);
   const g=hair.geometry,w=g.attributes.skinWeight,j=g.attributes.skinIndex;
   assert(g.index.count/3<12_000);assert(g.attributes.position.array.every(Number.isFinite));
   assert(g.attributes.groomOpacity.array.every(x=>x>=0&&x<=1));
   const h=source.boneNames.indexOf('Head');for(let k=0;k<w.count;k++){assert.equal(w.getX(k),1);assert.equal(j.getX(k),h);}
   assert(humanShortGroom(p,look)===hair);
  }
  const brows=humanBrowFibers(p,look,sex);assert(brows.geometry.index.count/3<650);assert(brows.geometry.attributes.position.array.every(Number.isFinite));

  const sig=Array.from(a).reduce((s,v,i)=>s+v*Math.sin(i),0).toFixed(7);hashes.add(sig);
  let max=0;for(let i=0;i<a.length;i+=3)max=Math.max(max,Math.hypot(a[i]-orig[i],a[i+1]-orig[i+1],a[i+2]-orig[i+2]));
  assert(max<.035);largest=Math.max(largest,max);variants++;
 }
 assert.equal(hashes.size,ids.length,'all named heads differ geometrically');
 const proj=head.geometry('neck-projection');proj.boneNames=joints(head);
 const test=proj.geometry.clone(),out=humanNeckPatch(test,proj,{neckLower:sex==='male'?1.554:1.517,neckNative:{z:-.03}}, {characterId:'test'},sex);
 assert(out.geometry.attributes.uv.array.every(Number.isFinite));assert.deepEqual(out.geometry.attributes.skinIndex.array,test.attributes.skinIndex.array);
 assert.deepEqual(out.geometry.attributes.skinWeight.array,test.attributes.skinWeight.array);
}
console.log('Anatomical cast '+variants+' distinct heads, exact skeleton ×2, '+triangles+' total head-template triangles, '+vertices+' vertices, authored blink retained, max fit '+(largest*1000).toFixed(1)+' mm; neck UV + skin weights preserved.');

// Regression: the actual index buffer, not unused shared garment vertices,
// determines which mesh supplies ground-contact soles.
const controller=fs.readFileSync(new URL('../humanoid.js',import.meta.url),'utf8');
const start=controller.indexOf('  soleSample() {'),end=controller.indexOf('  // After the clips:',start);
assert(start>=0&&end>start);
const sole=Function('THREE','return function soleSample() '+controller.slice(start+'  soleSample() '.length,end).trim())(THREE);
const foot={},torso={};
const mock=(name,indices,weights,positions)=>{
 const pos=new THREE.Float32BufferAttribute(positions.flat(),3);
 return {name,isSkinnedMesh:true,skeleton:{bones:[torso,foot]},geometry:{index:{array:new Uint16Array(indices)},attributes:{position:pos,skinIndex:new THREE.Uint16BufferAttribute(weights.flatMap(x=>[x,0,0,0]),4),skinWeight:new THREE.Float32BufferAttribute(weights.flatMap(()=>[1,0,0,0]),4)}},matrixWorld:new THREE.Matrix4(),getVertexPosition(i,p){return p.fromBufferAttribute(pos,i);}};
};
const jacket=mock('garment:puffer',[0,0,0],[0,1],[[0,1,0],[0,-.30,0]]);
const shoe=mock('native_shoe',[0,0,0],[1],[[0,0,0]]);
const context={legs:[{ankle:foot}],rig:{model:{updateMatrixWorld(){},traverse(f){f(jacket);f(shoe);}}}};
assert.equal(sole.call(context)[0].mesh.name,'native_shoe');
const bodyMat=humanNaturalBodyMaterial({material:new THREE.MeshStandardMaterial(),ref:.3},{skin:0xd8aa92},'male');
const shader={uniforms:{},fragmentShader:'#include <common>\n#include <map_fragment>'};bodyMat.onBeforeCompile(shader);assert(shader.uniforms.humanBodyBase.value.isColor);
console.log('Natural full body weights and exact bind validated; rendered-index foot contact guard passed.');
