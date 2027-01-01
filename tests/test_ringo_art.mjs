import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {ringoModel,animateRingo} from '../ringo3d.js';
const r=ringoModel();let meshes=0,tris=0,colors=new Set();
r.traverse(o=>{if(o.isMesh){meshes++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert(o.geometry.attributes.position.array.every(Number.isFinite));if(o.geometry.attributes.color)for(let i=0;i<o.geometry.attributes.color.count;i+=12)colors.add(Math.round(o.geometry.attributes.color.getX(i)*100));}});
assert(meshes<=25,meshes);assert(tris<16_000,tris);assert(colors.size>10);
let min=Infinity,max=0,contacts=0;
for(const [mode,speed]of [['idle',0],['walk',1.55],['trot',4.1],['sprint',6.6],['sit',0],['lick',0],['pet',0],['crouch',0],['pounce',0],['scratch',0],['land',0]]){
 for(let i=0;i<120;i++){animateRingo(r,mode,speed,1/60,{ground:()=>0});r.updateMatrixWorld(true);r.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
  if(['idle','walk','trot','sprint','sit','pet','crouch'].includes(mode))for(const l of r.userData.legs){const b=new THREE.Box3().setFromObject(l.paw);min=Math.min(min,b.min.y);max=Math.max(max,b.max.y);if(b.min.y<.014)contacts++;}
 }}
assert(min>=-.012,min);assert(contacts>300,contacts);
const b=new THREE.Box3().setFromObject(r);assert(b.max.y<.85&&b.max.z-b.min.z<1.25&&b.max.x-b.min.x<.5,b);
console.log('Ringo anatomy',meshes,'mesh draws',tris,'triangles,',contacts,'grounded paw contacts; lowest',min.toFixed(4),'m, 11 poses stable.');
