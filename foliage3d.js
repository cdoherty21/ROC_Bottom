import * as THREE from '/vendor/three.module.min.js';
import {SNOW,WET} from '/weather.js';
import {coat} from '/surface.js';
import {grassBudget,grassSample} from '/vegetation_core.mjs';

export const FOLIAGE_TIME={value:0};
const turfScan={value:null};
export function setGrassScan(texture){turfScan.value=texture;}
// World-space scan grain breaks up the smooth colour on the LiDAR ground,
// without painting it over mapped asphalt or replacing the per-tile shade map.
export function groundGrass(m){
  if(!turfScan.value)return;
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,r)=>{
    previous?.call(m,s,r);
    s.uniforms.rocTurfScan=turfScan;s.uniforms.rocTurfSnow=SNOW;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTurfWorld;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTurfWorld=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTurfWorld; uniform sampler2D rocTurfScan; uniform float rocTurfSnow;').replace('#include <color_fragment>',`#include <color_fragment>
      vec3 turf=texture2D(rocTurfScan,vTurfWorld*.5).rgb;
      vec3 detail=clamp(turf/vec3(.194,.212,.061),vec3(.48),vec3(1.65));
      diffuseColor.rgb*=mix(vec3(1.),detail,.64*(1.-rocTurfSnow));`);
  };m.customProgramCacheKey=()=>key+'|turf-scan-v1';m.needsUpdate=true;
}
const areas=new Set();
export function registerTurf(group,bounds,polygons,sample){
  if(polygons.length)areas.add({group,bounds,polygons,sample});
}
// 6 asymmetric bent blades, shared across the entire local pool. Gradients
// darken roots and lighten tips; instanced colour spans fresh and dry greens.
function tuft(){
  const p=[],c=[],i=[];const blade=(a,w,h,lean,off)=>{
    const x=Math.cos(a),z=Math.sin(a),n=-z,q=x,k=p.length/3;
    const base=[off*x,0,off*z],mid=[base[0]+x*lean*.32,h*.59,base[2]+z*lean*.32],tip=[base[0]+x*lean,h,base[2]+z*lean];
    for(const [pt,r] of [[base,w],[mid,w*.56]])for(const s of [-1,1])p.push(pt[0]+n*r*s,pt[1],pt[2]+q*r*s);
    p.push(...tip);for(const k of [.68,.70,.88,.92,1.04])c.push(k,k,k);
    i.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
  };
  for(let k=0;k<6;k++)blade(k*2.39996,.012+(k%3)*.003,.68+(k%4)*.105,.10+(k%3)*.14,.022+(k%3)*.026);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(i);g.computeVertexNormals();const normals=g.attributes.normal;for(let n=0;n<normals.count;n++){const x=normals.getX(n)*.38,z=normals.getZ(n)*.38,y=.925;normals.setXYZ(n,x,y,z);}g.computeBoundingSphere();return g;
}
let pool,lastX=Infinity,lastY=Infinity,last=0,lastSeason=null;
const fresh=new THREE.Color(0x84a44e), autumn=new THREE.Color(0xb5a16b);
const mat=new THREE.Matrix4(),pos=new THREE.Vector3(),quat=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(),col=new THREE.Color();
function makePool(scene,low){
  const geometry=tuft(),material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.93,side:THREE.DoubleSide});
  // Grass is tiny. Do not pay for separate grass shadow maps; baked root
  // gradients and existing terrain shading provide contact.
  material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;');
    s.uniforms.rocGrassTime=FOLIAGE_TIME;s.uniforms.rocGrassWet=WET;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float rocGrassTime,rocGrassWet;').replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 loc=instanceMatrix[3].xz;
      float gust=sin(rocGrassTime*1.9+dot(loc,vec2(.35,.21)))+.35*sin(rocGrassTime*3.2+loc.x*.8);
      transformed.xz+=vec2(.08,.045)*gust*position.y*position.y*(1.+rocGrassWet*.5);`);
  };
  material.customProgramCacheKey=()=> 'roc-grass-blades-v1';
  coat(material,'grass',low);
  const m=new THREE.InstancedMesh(geometry,material,grassBudget(low)); m.count=0;m.frustumCulled=false;m.receiveShadow=!low;m.castShadow=false;m.name='near turf blades'; scene.add(m);return m;
}
export function tickGrass(scene,camera,{low,dt,season,enabled=true}){
  FOLIAGE_TIME.value=(FOLIAGE_TIME.value+Math.min(.1,dt||0))%4096;
  for(const a of areas){if(!a.group.parent&&a.live)areas.delete(a);else if(a.group.parent)a.live=true;}
  if(!enabled||season==='winter'||SNOW.value>.68){if(pool)pool.visible=false;return;}
  if(pool)pool.visible=true;
  const x=camera.position.x,y=-camera.position.z,now=performance.now();
  if(season===lastSeason&&(now-last<480||Math.hypot(x-lastX,y-lastY)<1.1&&now-last<1700))return;
  last=now;lastX=x;lastY=y;lastSeason=season;
  const range=low?15:24,cell=low?.25:.23,candidates=[];
  const active=[...areas].filter(a=>a.group.parent&&x+range>a.bounds[0]&&x-range<a.bounds[2]&&y+range>a.bounds[1]&&y-range<a.bounds[3]&&a.polygons.some(b=>x+range>b[0]&&x-range<b[2]&&y+range>b[1]&&y-range<b[3]));
  for(const a of active){
    const [x0,y0,x1,y1]=a.bounds;
    for(let i=Math.floor(Math.max(x-range,x0)/cell);i<=Math.ceil(Math.min(x+range,x1)/cell);i++)for(let j=Math.floor(Math.max(y-range,y0)/cell);j<=Math.ceil(Math.min(y+range,y1)/cell);j++){
      const s=grassSample(i,j,cell);if(!s||s.x<x0||s.x>=x1||s.y<y0||s.y>=y1)continue;
      const d=Math.hypot(s.x-x,s.y-y);if(d>=range)continue;
      const ground=a.sample(s.x,s.y);
      if(Number.isFinite(ground))candidates.push({...s,d,ground});
    }
  }
  if(!candidates.length){if(pool)pool.count=0;return;}
  if(!pool)pool=makePool(scene,low);
  candidates.sort((a,b)=>a.d-b.d);
  let n=0;const selected=candidates.slice(0,grassBudget(low));const fadeRange=Math.min(range,selected.at(-1).d+1);
  for(const t of selected){
    // Grass fades into its underlying photographic texture at the outer band.
    const fade=Math.max(.12,Math.min(1,(fadeRange-t.d)/2));
    const h=t.height*fade;pos.set(t.x,t.ground-.008,-t.y);quat.setFromAxisAngle(axis,t.angle);scale.set(t.spread*.70,h,t.spread*.70);
    mat.compose(pos,quat,scale);pool.setMatrixAt(n,mat);
    col.setHex(0x9d9d5b).lerp(fresh,t.hue);
    if(season==='fall')col.lerp(autumn,.35);
    pool.setColorAt(n,col);n++;
  }
  pool.count=n;pool.instanceMatrix.needsUpdate=true;pool.instanceColor.needsUpdate=true;
}
