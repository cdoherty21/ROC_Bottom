import * as THREE from '/vendor/three.module.min.js';
import {leafTexture} from '/tree3d.js';
import {shrubGeometry} from '/shrub_geometry.mjs';

let material=null;
// Single batch and shared texture for the whole authored site's landscaping.
// No new asset request, no collision, no shadow pass or per-frame update.
export function shrubMesh(records,near,low){
  const d=shrubGeometry(records,near);
  if(!d.count)return null;
  const g=new THREE.BufferGeometry();
  for(const [key,n] of [['position',3],['normal',3],['uv',2],['color',3]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(d[key],n));
  g.setIndex(d.index);g.computeBoundingSphere();
  material ||= new THREE.MeshStandardMaterial({map:leafTexture(),vertexColors:true,
    color:0xffffff,roughness:.84,alphaTest:.45,alphaToCoverage:!low,side:THREE.DoubleSide});
  const o=new THREE.Mesh(g,material);o.name='Authored photographic shrubs';
  o.castShadow=false;o.receiveShadow=true;o.matrixAutoUpdate=false;
  o.userData={count:d.count,cards:d.cards,triangles:d.triangles,near:!!near};
  return o;
}
