import assert from 'node:assert/strict';
import {decodePhotoSedan,photoSedanEnabled,PHOTO_SEDAN_TEXTURES} from '../photo_sedan.mjs';
import {buildCar} from '../car_core.mjs';
const original=buildCar('sedanM'),R=original.dims.wheelR;
assert(photoSedanEnabled('sedanM'));assert(!photoSedanEnabled('sedanC'));
assert(Object.values(PHOTO_SEDAN_TEXTURES).every(x=>x.startsWith('data:image/jpeg;base64,')));
for(const far of [false,true]){
 const a=decodePhotoSedan(far),w=decodePhotoSedan(far,true),mirror=decodePhotoSedan(far,true,-1),tri=a.reduce((n,p)=>n+p.triangles,0);
 assert(tri<=(far?4100:19000),tri);
 assert(w.reduce((n,p)=>n+p.triangles,0)<=(far?450:1400));
 for(const p of [...a,...w,...mirror]){assert(p.position.every(Number.isFinite));assert(p.normal.every(Number.isFinite));assert(p.index.every(k=>k<p.position.length/3));assert.equal(p.index.length,p.triangles*3);}
 let r=0;for(const p of w)for(let k=0;k<p.position.length;k+=3)r=Math.max(r,Math.hypot(p.position[k+1],p.position[k+2]));
 assert(Math.abs(r-R)<.0015,r);
 if(!far){assert(a.some(p=>p.door&&p.role==='paint'));assert(['photoHead','photoTail','photoGrille'].every(r=>a.some(p=>p.role===r)));}
 console.log('source sedan LOD',far?'far':'near','body',tri,'wheel radius',r,'wheel centres preserved',original.wheels);
}
