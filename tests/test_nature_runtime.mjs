// Exercise the actual Three.js instanced turf path with no WebGL renderer.
// Dry lawns intentionally have no rocks/sedges; those zero-count meshes must
// not crash a whole rendered frame due to an unallocated instanceColor.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const url=p=>new URL('../'+p,import.meta.url).href;
const mod=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const three=url('vendor/three.module.min.js'),THREE=await import(three);
const transformed=fs.readFileSync(new URL('../foliage3d.js',import.meta.url),'utf8')
 .replace('/vendor/three.module.min.js',three)
 .replace('/weather.js',mod('export const SNOW={value:0}, WET={value:0};'))
 .replace('/surface.js',mod('export function coat(){}'))
 .replace('/vegetation_core.mjs',url('vegetation_core.mjs'))
 .replace('/water3d.js',mod('export function waterAt(){return null}'));
const {registerTurf,tickGrass}=await import(mod(transformed));
const scene=new THREE.Scene(),group=new THREE.Group();scene.add(group);
registerTurf(group,[-20,-20,20,20],[[-20,-20,20,20]],()=>0);
const camera={position:new THREE.Vector3(0,2,0)};
tickGrass(scene,camera,{low:true,dt:1/60,season:'summer'});
const pool=k=>scene.children.find(o=>o.name==='near nature '+k);
assert.ok(pool('broadleaf').count>0&&pool('broadleaf').count<=105);
for(const k of ['sedge','stone']){assert.equal(pool(k).count,0);assert.equal(pool(k).visible,false);assert.ok(pool(k).instanceColor);}
const blades=scene.children.find(o=>o.name==='near turf blades');assert.ok(blades.count>0&&blades.count<=2200);
assert.equal(blades.geometry.index.count/3,12);assert.equal(blades.material.map.image.width,256);assert.equal(blades.material.map.image.height,128);
const alpha=blades.material.map.image.data.filter((_,i)=>i%4===3);assert.ok(alpha.some(v=>v===0)&&alpha.some(v=>v>180));
tickGrass(scene,camera,{low:true,dt:1/60,season:'winter'});
assert.ok(!pool('broadleaf').visible&&!blades.visible);
console.log('Actual Three.js instanced nature runtime: dry lawn zero pools safe, preserved Low caps, winter hidden.');
