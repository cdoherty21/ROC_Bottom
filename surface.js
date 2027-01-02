// Layer weathering on top of existing PBR, snow, glazing and reflection hooks.
// All positions use metres in the shared game frame, including instanced props.
import * as THREE from '/vendor/three.module.min.js';
import {FX} from '/facade_fx.js';
import {WET,SNOW} from '/weather.js';
// Keep artistic wear separate from measured depressions, survey and collision.
export const wear={value:0};
export const air={value:3.912/5200};
// Direction to the sun and the glow it adds to the sky around it (same numbers as the sky dome in play3d.js),
// so distant streets fade into the sky that is really behind them. glow is black when the sun is hidden.
export const sunlight={dir:{value:new THREE.Vector3(0,1,0)},glow:{value:new THREE.Color(0,0,0)}};
export function setSunlight(dir,color,{night=0,cover=0}={}){
  const up=Math.min(1,Math.max(0,(dir.y+.05)/.15)), rise=up*up*(3-2*up);
  sunlight.dir.value.copy(dir);
  sunlight.glow.value.copy(color).multiplyScalar(rise*(1-night*.8)*(1-cover*.6));
}
const coated = new WeakSet();
const common = `
uniform vec3 rocSky,rocSunDir,rocSunGlow;
uniform float rocWear,rocRain,rocAir,rocFrost;
float rocHash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float rocField(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(rocHash(i),rocHash(i+vec2(1.,0.)),f.x),
             mix(rocHash(i+vec2(0.,1.)),rocHash(i+1.),f.x),f.y);
}`;

const layer = `
  vec3 rocPos = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
  vec2 rocP=rocPos.xz+rocPos.y*vec2(.643,.768);
  float rocFar=length(vViewPosition);
  float rocMacro=rocField(rocP*.089)*.64+rocField(rocP*.317+42.)*.36;
  float rocFilm=rocField(rocP*1.43+3.7);
  float rocDirt=smoothstep(.25,.84,rocMacro*.6+rocFilm*.4);
  float rocMask=rocDirt*.13;
  float rocPits=0.;
  #ifndef ROC_CHEAP
    float rocFoot=max(length(dFdx(rocP)),length(dFdy(rocP)));
    float rocDetail=1.-smoothstep(.012,.085,rocFoot);
    rocPits=(rocField(rocP*29.)-.5)*rocDetail;
  #endif
  #ifdef ROC_MASONRY
    float splash=1.-smoothstep(.04,.38+rocFilm*.56,rocEdges.x);
    float drip=1.-smoothstep(.06,.48+rocMacro*.63,rocEdges.y);
    float streak=rocField(rocPos.xz*5.+rocPos.y*.026);
    rocMask+=splash*(.39+.48*streak)+drip*(.14+.42*streak);
  #endif
  #ifdef ROC_KERB
    rocMask+=.25+.37*rocFilm;
  #endif
  #ifdef ROC_STONE
    #ifndef ROC_CHEAP
      float fissure=abs(rocField(rocP*.62)+rocFilm*.08+rocPits*.023-.51);
      float line=(1.-smoothstep(.001,.004+fwidth(fissure),fissure))*rocDetail;
      rocMask+=rocWear*line*smoothstep(.47,.72,rocMacro);
    #endif
  #endif
  #ifdef ROC_ASPHALT
    // Nothing invented here: tone, patches and stains come from the aerial (pavement3d.js),
    // cracks and seams from Mapillary photos (defects3d.js).
    rocMacro=.5; rocFilm=.5; rocMask=.05; rocPits=0.;
  #endif
  #ifdef ROC_PAINT
    rocMacro=.5; rocFilm=.5; rocMask=.05; rocPits=0.; // wear follows the stones underneath (pavement3d.js)
  #endif
  #ifdef ROC_GRASS
    diffuseColor.rgb*=mix(vec3(.66,.72,.62),vec3(1.15,1.04,.82),rocMacro);
  #endif
  #ifdef ROC_LEAF
    roughnessFactor*=.86+.22*rocTree;
    diffuseColor.rgb*=mix(vec3(.89,.95,.91),vec3(1.09,1.03,.94),rocTree);
    diffuseColor.rgb*=mix(vec3(.76,.91,.75),vec3(1.17,1.,.83),rocFilm);
  #endif
  rocMask=clamp(rocMask,0.,1.)*(1.-rocFrost*.8);
  diffuseColor.rgb*=clamp(.99+.19*(rocMacro-.5)+rocPits*.24-rocMask*(.27+.21*rocRain),.35,1.18);
  roughnessFactor=clamp(roughnessFactor*(.925+.18*(rocFilm-.5)+.19*rocPits)
    -rocMask*(.065+.23*rocRain),.045,1.);
`;

const bare = `
  vec3 rocPos = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
  float rocFar=length(vViewPosition);
`;
const microNormal = `
#ifndef ROC_CHEAP
  vec3 rocGradient=vec3(dFdx(rocPits),dFdy(rocPits),0.);
  normal=normalize(normal-.115*(rocGradient-normal*dot(normal,rocGradient)));
#endif
`;
const atmosphere = `
  #ifdef ROC_GLAZING
    // The inset already contains photographed reflections. Add a weak,
    // view-dependent sky term only when no local environment is installed.
    #ifndef USE_ENVMAP
      vec3 eye=normalize(vViewPosition);
      vec3 ray=(vec4(reflect(-eye,normal),0.)*viewMatrix).xyz;
      float fresnel=.04+.96*pow(1.-clamp(dot(eye,normal),0.,1.),5.);
      vec3 reflected=mix(vec3(.05,.042,.035),rocSky,smoothstep(-.08,.48,ray.y));
      outgoingLight=mix(outgoingLight,reflected,.55*fresnel);
    #endif
  #endif
  #ifdef ROC_LEAF
    #if NUM_DIR_LIGHTS > 0
      // Thin-sheet approximation. The normal on double-sided cards faces the camera.
      float wrap=max(0.,dot(-normal,directionalLights[0].direction));
      // Looking toward the sun, light that came through the leaf is strongest and shifts to yellow-green or orange.
      float through=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.);
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*
        (wrap*.105+through*(.35+.65*rocTree)*.15*mix(vec3(1.),vec3(1.12,1.,.62),through));
    #endif
  #endif
  #ifdef ROC_PERSON
    #if NUM_DIR_LIGHTS > 0
      // rocSunLit is the sun after its shadow, so nobody glows on the shaded side of the street.
      vec3 toSun=directionalLights[0].direction, toEye=normalize(vViewPosition);
      float facing=clamp(dot(normal,toEye),0.,1.), nl=dot(normal,toSun);
      // Rim: cloth fuzz, hair and skin scatter a sun that stands behind the person toward the camera.
      float behind=smoothstep(-.1,.85,-dot(toEye,toSun));
      outgoingLight+=rocSunLit*(mix(vec3(.5),diffuseColor.rgb,.5)*pow(1.-facing,3.)*behind*smoothstep(-.35,.3,nl)*.5);
      #ifdef ROC_SKIN
        // Light travels a few millimetres under the skin, red the furthest: a soft, warm edge to the shadow.
        vec3 reach=vec3(.36,.14,.07), soft=max(vec3(0.),(vec3(nl)+reach)/(1.+reach))-max(0.,nl);
        outgoingLight+=diffuseColor.rgb*rocSunLit*.3183*max(soft,vec3(0.))*.6;
      #endif
    #endif
  #endif
  #ifdef ROC_PERSON
    // People inside a walk-in shop stand under its ceiling lights, day and night.
    if(rocRoomSize.w>0.){
      vec2 inRoom=rocPos.xz-rocRoom.xy, across=vec2(dot(inRoom,rocRoom.zw),dot(inRoom,vec2(-rocRoom.w,rocRoom.z)));
      float inside=step(abs(across.x),rocRoomSize.x)*step(abs(across.y),rocRoomSize.y)*step(rocRoomSize.z-.3,rocPos.y)*step(rocPos.y,rocRoomSize.z+3.);
      float up=(vec4(normal,0.)*viewMatrix).y, face=max(0.,dot(normal,normalize(vViewPosition)));
      outgoingLight=max(outgoingLight,diffuseColor.rgb*vec3(1.,.985,.95)*(.44+.3*up+.2*face)*inside*rocRoomSize.w);
    }
  #endif
  #ifdef USE_FOG
    // Integrate exp(-height/H) along the ray. Avoid a singularity at the horizon.
    float delta=(rocPos.y-cameraPosition.y)/72.;
    float integral=abs(delta)<.001?1.-.5*delta:(1.-exp(-clamp(delta,-6.,6.)))/delta;
    float density=exp(-clamp(cameraPosition.y/72.,-1.,6.))*integral;
    float scatter=1.-exp(-rocAir*rocFar*density);
    float fade=smoothstep(fogFar*.83,fogFar,rocFar);
    // Three uploads the fog swatch in output space. Low renders straight to
    // sRGB, while the composer feeds a linear half-float target.
    vec3 horizon=fogColor;
    #ifdef ROC_CHEAP
      horizon=sRGBTransferEOTF(vec4(horizon,1.)).rgb;
    #endif
    float toward=max(0.,dot((rocPos-cameraPosition)/max(rocFar,.001),rocSunDir));
    horizon+=rocSunGlow*(pow(toward,8.)*.18+pow(toward,64.)*.35);
    outgoingLight=mix(outgoingLight,horizon,max(scatter,fade));
  #endif
`;

// The lit room nearest the player: centre and wall direction on the ground, then half width, half depth, floor height and light (0 = none).
export const room={at:{value:new THREE.Vector4(0,0,1,0)},size:{value:new THREE.Vector4()}};
export function coat(m,kind,low) {
  if (!m?.isMeshStandardMaterial || coated.has(m) || m.wireframe) return;
  coated.add(m);
  if (m.userData.clean) kind='clean'; // vehicles carry their own grime: only the haze is added
  if (m.userData.person) kind='person'; // people move too: street grime is laid out in the world and would slide over them
  const skin=m.userData.person==='skin';
  const prev=m.onBeforeCompile, key=m.customProgramCacheKey();
  m.onBeforeCompile=function(s,r){
    prev.call(this,s,r);
    // A material cloned after coating keeps this hook and is coated again: layer once ('rocHash' already defined).
    if(!s.fragmentShader.includes('#include <roughnessmap_fragment>')||s.fragmentShader.includes('float rocHash('))return;
    Object.assign(s.uniforms,{rocSky:{value:FX.skyTop},rocWear:wear,rocRain:WET,rocFrost:SNOW,rocAir:air,rocSunDir:sunlight.dir,rocSunGlow:sunlight.glow});
    if(kind==='person')Object.assign(s.uniforms,{rocRoom:room.at,rocRoomSize:room.size});
    const moving=kind==='clean'||kind==='person';
    const wall=kind==='masonry';
    const leaf=kind==='leaf';
    if(leaf) s.vertexShader='varying float rocTree;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      rocTree=.5;
      #ifdef USE_INSTANCING
        rocTree=fract(dot(instanceMatrix[3].xz,vec2(.1461,.3563)));
      #endif
    `);
    if(wall) s.vertexShader='attribute vec2 rocEdge; varying vec2 rocEdges;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrocEdges=rocEdge;');
    s.fragmentShader='#define ROC_'+kind.toUpperCase()+'\n'+(kind==='person'?'uniform vec4 rocRoom, rocRoomSize;\n':'')+(skin?'#define ROC_SKIN\n':'')+(low?'#define ROC_CHEAP\n':'')+
      (leaf?'varying float rocTree;\n':'')+(wall?'varying vec2 rocEdges;\n':'')+common+'\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(moving?bare:layer))
      .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n'+(kind==='person'?'vec3 rocSunLit=directLight.color;\n':''))
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(moving?'':microNormal))
      .replace('#include <opaque_fragment>',atmosphere+'\n#include <opaque_fragment>')
      .replace('#include <fog_fragment>','');
  };
  m.customProgramCacheKey=()=>key+'|atmosphere-2:'+kind+(skin?'-skin':'')+':'+low;
  m.needsUpdate=true;
}

let nextCheck=0;
export function coatScene(scene,low,force=false){
  const now=performance.now();
  if(!force && now<nextCheck)return;
  if(!force)nextCheck=now+800;
  scene.traverse(o=>{
    if(!o.isMesh)return;
    const kind=o.geometry?.attributes?.rocEdge?'masonry':'solid';
    if(Array.isArray(o.material))o.material.forEach(m=>coat(m,kind,low));
    else coat(o.material,kind,low);
  });
}
