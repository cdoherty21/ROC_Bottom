import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {leafTexture} from './tree3d.js?v=5abae64f22';
import {shrubGeometry} from './shrub_geometry.js?v=5abae64f22';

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
  if(!material){
    material=new THREE.MeshStandardMaterial({map:leafTexture(),vertexColors:true,
      color:0xffffff,roughness:.84,alphaTest:.45,alphaToCoverage:!low,side:THREE.DoubleSide});
    // The authored normals point out of the foliage volume, not along
    // the thin card's face. Keep that radial normal for both sides:
    // the normal shader's usual back-face reversal made visibly black
    // broad planes through the thin cutout leaves on the close hedge.
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif');
    };
    material.customProgramCacheKey=()=> 'roc-shrub-radial-two-sided-1';
  }
  const o=new THREE.Mesh(g,material);o.name='Authored photographic shrubs';
  o.castShadow=false;o.receiveShadow=true;o.matrixAutoUpdate=false;
  o.userData={count:d.count,cards:d.cards,triangles:d.triangles,near:!!near};
  return o;
}
