// Shared photo detail for typical buildings, not surveyed individual facades.
// One 1024x512 photo-derived atlas (~212KB transfer / 2 MiB GPU plus mipmaps).
import * as THREE from './vendor/three.module.min.js';
import {materialRole} from './medium_building_core.mjs';
const neutral=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
neutral.needsUpdate=true;
const shared={medAtlas:{value:neutral},medReady:{value:0}};
let requested=false;
const roles=['clapboard','vinyl','weathered','brick','stone','concrete','metal','aggregate'];
// Representative physical repeats (metres), matched to common board/brick sizes; not source scale claims.
const repeat=[1.35,2.6,2.1,1.4,2.4,2.6,2.2,2.2];
function loadAtlas(){
  if(requested)return;requested=true;
  const url=new URL('./medium/building-detail.webp',import.meta.url),version=new URL(import.meta.url).searchParams.get('v');if(version)url.searchParams.set('v',version);
  new THREE.TextureLoader().load(url.href,t=>{
    t.colorSpace=THREE.NoColorSpace;t.anisotropy=2;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
    shared.medAtlas.value=t;shared.medReady.value=1;
  },undefined,()=>{});
}
export function mediumPhotoSurface(mat,style,{mode='solid',shutters=false,gain=1,low=false}={}){
  const role=materialRole(style)||roles.includes(style)&&style;
  if(!role||mat.userData.mediumPhoto)return mat;
  // Shared photo pixels are sampled only near the player. Existing paint/
  // glazing and material tint are retained. No extra geometry or draw calls.
  loadAtlas();const i=roles.indexOf(role);
  const cell=new THREE.Vector2(i%4,1-Math.floor(i/4));
  const before=mat.onBeforeCompile,prior=mat.customProgramCacheKey?.()||'';
  const mask=mode==='facade'?mat.map?.userData?.mask:null;
  if(mode==='facade'&&!mask)return mat;
  mat.userData.mediumPhoto={role,mode,source:'CC0 Poly Haven photo detail; representative, not a building photograph'};
  mat.onBeforeCompile=function(shader,renderer){
    before?.call(this,shader,renderer);Object.assign(shader.uniforms,shared,{
      medCell:{value:cell},medRepeat:{value:repeat[i]},medGain:{value:gain},medMask:{value:(mode==='facade'?mat.map?.userData?.mask:null)||mask||neutral}});
    shader.vertexShader='varying vec3 medP, medN;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nmedP=(modelMatrix * vec4(transformed,1.)).xyz; medN=normalize(mat3(modelMatrix)*objectNormal);');
    const protect=mode==='facade'?'1.0-smoothstep(.05,.25,texture2D(medMask,vMapUv).r)':mode==='house'?
      `1.0-step(${shutters?'38.':'63.'},medBay.x)*step(medBay.x,${shutters?'170.':'145.'})*step(60.,medBay.y)*step(medBay.y,192.)`:'1.0';
    shader.fragmentShader='uniform sampler2D medAtlas, medMask; uniform float medReady, medRepeat, medGain; uniform vec2 medCell; varying vec3 medP, medN;\n'+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      { float medNear=(1.-smoothstep(20.,${low?"62.":"92."},length(vViewPosition)))*medReady;
        if(medNear>.001){
          vec2 medInput=abs(medN.y)>.7?medP.xz:(abs(medN.x)>abs(medN.z)?medP.zy:medP.xy);
          vec2 medUV=(medCell*256.+4.+fract(medInput/medRepeat)*248.)/vec2(1024.,512.);
          ${mode==='house'?'vec2 medBay=fract(vMapUv)*vec2(208.,220.);':''}
          float medSolid=${protect}, medGrain=texture2D(medAtlas,medUV).r;
          float medVariation=.97+.03*sin(medP.x*.43+medP.z*.19);
          diffuseColor.rgb *= mix(1.,(1.+(medGrain-.5)*.78*medGain)*medVariation,medNear*medSolid);
        }
      }`);
  };
  mat.customProgramCacheKey=()=>prior+'|roc-photo-detail-v1:'+role+':'+mode+':'+shutters+':'+low;
  mat.needsUpdate=true;return mat;
}
