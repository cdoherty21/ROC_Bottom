// Shared photo detail for typical buildings, not surveyed individual facades.
// One 1024x512 photo-derived atlas (~212KB transfer / 2 MiB GPU plus mipmaps).
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {materialRole} from './medium_building_core.js?v=5abae64f22';
const neutral=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
neutral.needsUpdate=true;
const ivyNeutral=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1);ivyNeutral.needsUpdate=true;
const shared={medAtlas:{value:neutral},medReady:{value:0},medIvy:{value:ivyNeutral},medIvyReady:{value:0}};
let requested=false,ivyRequested=false;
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
function loadIvy(){
  if(ivyRequested)return;ivyRequested=true;
  const url=new URL('./medium/facade-ivy.webp',import.meta.url),version=new URL(import.meta.url).searchParams.get('v');if(version)url.searchParams.set('v',version);
  new THREE.TextureLoader().load(url.href,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;t.wrapS=t.wrapT=THREE.RepeatWrapping;shared.medIvy.value=t;shared.medIvyReady.value=1;},undefined,()=>{});
}
export function mediumPhotoSurface(mat,style,{mode='solid',shutters=false,gain=1,low=false,weather=mode!=='solid'}={}){
  const role=materialRole(style)||roles.includes(style)&&style;
  if(!role||mat.userData.mediumPhoto)return mat;
  // Shared photo pixels are sampled only near the player. Existing paint/
  // glazing and material tint are retained. No extra geometry or draw calls.
  loadAtlas();if(weather)loadIvy();const i=roles.indexOf(role);
  const cell=new THREE.Vector2(i%4,1-Math.floor(i/4));
  const before=mat.onBeforeCompile,prior=mat.customProgramCacheKey?.()||'';
  const mask=mode==='facade'?mat.map?.userData?.mask:null;
  if(mode==='facade'&&!mask)return mat;
  if(weather){mat.defaultAttributeValues={...(mat.defaultAttributeValues||{}),rocWear:[0,0,0,0]};mat.userData.facadeWeather=true;}
  mat.userData.mediumPhoto={role,mode,source:'CC0 Poly Haven photo detail; representative, not a building photograph'};
  mat.onBeforeCompile=function(shader,renderer){
    before?.call(this,shader,renderer);Object.assign(shader.uniforms,shared,{
      medCell:{value:cell},medRepeat:{value:repeat[i]},medGain:{value:gain},medMask:{value:(mode==='facade'?mat.map?.userData?.mask:null)||mask||neutral}});
    shader.vertexShader='varying vec3 medP, medN;\n'+(weather?'attribute vec4 rocWear; varying vec4 medWear;\n':'')+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nmedP=(modelMatrix * vec4(transformed,1.)).xyz; medN=normalize(mat3(modelMatrix)*objectNormal);'+(weather?' medWear=rocWear/vec4(100.,100.,1000.,100.);':''));
    const protect=mode==='facade'?'1.0-smoothstep(.05,.25,texture2D(medMask,vMapUv).r)':mode==='house'?
      `1.0-step(${shutters?'38.':'63.'},medBay.x)*step(medBay.x,${shutters?'170.':'145.'})*step(60.,medBay.y)*step(medBay.y,192.)`:'1.0';
    // Wear acts on opaque masonry/paint only: retain the existing glass mask and room shader.
    // Sample the same photographic grain already used by the material. Only vines
    // introduce a second small shared texture, sampled inside the rooted silhouette.
    const runoff=mode==='facade'?`max(texture2D(medMask,vMapUv+vec2(0.,.021)).r*.85, texture2D(medMask,vMapUv+vec2(0.,.045)).r*.38)`:
      mode==='house'?`step(66.,medBay.x)*step(medBay.x,142.)*step(12.,medBay.y)*(1.-smoothstep(41.,60.,medBay.y))`: '0.';
    const paint=/clapboard|vinyl|weathered|metal/.test(role), mineral=/brick|stone|concrete/.test(role);
    shader.fragmentShader='uniform sampler2D medAtlas, medMask; uniform float medReady, medRepeat, medGain; uniform vec2 medCell; varying vec3 medP, medN;\n'+(weather?'uniform sampler2D medIvy; uniform float medIvyReady; varying vec4 medWear;\n':'')+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      { float medNear=(1.-smoothstep(20.,${low?"62.":"92."},length(vViewPosition)))*medReady;
        if(medNear>.001){
          vec2 medInput=abs(medN.y)>.7?medP.xz:(abs(medN.x)>abs(medN.z)?medP.zy:medP.xy);
          vec2 medUV=(medCell*256.+4.+fract(medInput/medRepeat)*248.)/vec2(1024.,512.);
          ${mode==='house'?'vec2 medBay=fract(vMapUv)*vec2(208.,220.);':''}
          float medSolid=${protect}, medGrain=texture2D(medAtlas,medUV).r;
          float medVariation=.97+.03*sin(medP.x*.43+medP.z*.19);
          diffuseColor.rgb *= mix(1.,(1.+(medGrain-.5)*.78*medGain)*medVariation,medNear*medSolid);
          ${weather?`if(medWear.z>.001&&medSolid>.1&&abs(medN.y)<.38){
            float above=max(0.,medWear.x),along=medWear.y,age=medWear.z*medNear*medSolid;
            // Slow broad rain channels and much finer photographic surface grain;
            // pavement splash and damp stone stop progressively above the base.
            float stripes=.5+.5*sin(along*8.7+sin(along*1.73)*2.3+above*.11);
            float broken=smoothstep(.12,.82,medGrain*.68+stripes*.32);
            float splash=(1.-smoothstep(.13,1.25+broken*.8,above))*(.55+broken*.45);
            float underSill=${runoff};
            float water=underSill*(.25+.75*stripes)*(.45+.55*broken);
            float broad=(.5+.5*sin(along*.59+sin(along*.21+above*.25)*2.2));
            float soot=smoothstep(.52,.98,broad)*(.32+.68*broken);
            vec3 grime=vec3(.36,.32,.27);
            float dirt=clamp(age*(splash*.85+water*.98+soot*.34),0.,.64);
            diffuseColor.rgb*=mix(vec3(1.),grime,dirt);
            ${mineral?`// Sparse mineral efflorescence along moisture margins, never a full white wash.
            float salt=age*smoothstep(.61,.9,medGrain)*smoothstep(.14,.48,above)*(1.-smoothstep(.55,1.42,above))*.28;
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.14+vec3(.10,.085,.06),salt);`:''}
            ${paint?`// Small irregular loss of the finish rather than repeating printed scratch decals.
            float chip=age*smoothstep(.61,.78,medGrain)*smoothstep(.69,.95,stripes)*(.15+.85*splash)*.55;
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.52+vec3(.075,.055,.038),chip);`:''}
            roughnessFactor=mix(roughnessFactor,min(1.,roughnessFactor+.19),dirt);
            // Ground-rooted climber: tapered, lobed asymmetric canopy. Real ivy
            // photographs supply leaf silhouettes/venation; no flat green sheet.
            if(medWear.w>0.&&above<medWear.w&&medWear.x>-.03){
              float t=above/max(.01,medWear.w),center=.17*sin(above*2.4)+.24*sin(above*.88);
              float width=(.38+.22*medWear.w)*(1.-.79*t)*(.77+.24*sin(above*5.4)+.12*sin(above*11.));
              float silhouette=1.-smoothstep(width*.63,width,abs(along-center));
              if(silhouette>.005){
                vec4 leaf=texture2D(medIvy,fract(vec2(along+above*.05,above)/1.05));
                float cover=leaf.a*silhouette*medNear*medSolid*medIvyReady*(.92+.08*broken);
                vec3 foliage=leaf.rgb*(.82+.25*broken);
                diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.11*silhouette*medIvyReady*medNear),foliage,cover);
                roughnessFactor=mix(roughnessFactor,.91,cover);
              }
            }
          }`:''}
        }
      }`);
  };
  mat.customProgramCacheKey=()=>prior+'|roc-photo-detail-v2:'+role+':'+mode+':'+shutters+':'+low+':'+weather;
  mat.needsUpdate=true;return mat;
}
