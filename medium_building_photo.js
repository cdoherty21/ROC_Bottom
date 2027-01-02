// Shared photo detail for typical buildings, not surveyed individual facades.
// One 1024x512 photo/normal atlas: 2 MiB GPU plus mipmaps, same sampler.
// R exactly preserves the earlier CC0 photo luminance; G/B hold real PBR normal XY.
import * as THREE from './vendor/three.module.min.js';
import {materialRole} from './medium_building_core.mjs';
const lighting={skyTop:new THREE.Color(0x7fa6d3),skyHorizon:new THREE.Color(0xd3dde6),night:{value:0}};
// Configure existing scene lighting without importing browser-only absolute modules into pure Node geometry tests.
export function setMediumPhotoLighting({skyTop,skyHorizon,night}){Object.assign(lighting,{skyTop,skyHorizon,night});}
const neutral=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
neutral.needsUpdate=true;
const ivyNeutral=new THREE.DataTexture(new Uint8Array([0,0,0,0]),1,1);ivyNeutral.needsUpdate=true;
const shared={medAtlas:{value:neutral},medReady:{value:0},medPacked:{value:0},medIvy:{value:ivyNeutral},medIvyReady:{value:0}};
let requested=false,ivyRequested=false;
const roles=['clapboard','vinyl','weathered','brick','stone','concrete','metal','aggregate'];
// Representative physical repeats (metres), matched to common board/brick sizes; not source scale claims.
// Published Poly Haven physical widths (metres) of the eight source scans.
const repeat=[1,1.8,1.6,1.4,3,1.8,3,3],oldRepeat=[1.35,2.6,2.1,1.4,2.4,2.6,2.2,2.2];
const strength=[.45,.34,.40,.52,.39,.28,.38,.18];
function loadAtlas(){
  if(requested)return;requested=true;
  const version=new URL(import.meta.url).searchParams.get('v');
  const get=(file,packed,fallback)=>{
    const url=new URL('./medium/'+file,import.meta.url);if(version)url.searchParams.set('v',version);
    new THREE.TextureLoader().load(url.href,t=>{
      t.colorSpace=THREE.NoColorSpace;t.anisotropy=2;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
      shared.medAtlas.value=t;shared.medReady.value=1;shared.medPacked.value=packed;
    },undefined,fallback);
  };
  // Load just one atlas; original remains a network-failure fallback.
  get('building-relief.webp',1,()=>get('building-detail.webp',0,()=>{}));
}
function loadIvy(){
  if(ivyRequested)return;ivyRequested=true;
  const url=new URL('./medium/facade-ivy.webp',import.meta.url),version=new URL(import.meta.url).searchParams.get('v');if(version)url.searchParams.set('v',version);
  new THREE.TextureLoader().load(url.href,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;t.wrapS=t.wrapT=THREE.RepeatWrapping;shared.medIvy.value=t;shared.medIvyReady.value=1;},undefined,()=>{});
}
export function mediumPhotoDiagnostics(){const t=shared.medAtlas.value;return {ready:shared.medReady.value===1,packed:shared.medPacked.value===1,width:t.image?.width||0,height:t.image?.height||0};}
export function mediumPhotoSurface(mat,style,{mode='solid',shutters=false,gain=1,low=false,weather=mode==='house'||mode==='facade'}={}){
  const glaze=(mode==='facade'||mode==='glass')&&low;
  const role=materialRole(style)||roles.includes(style)&&style||(glaze&&/glass/i.test(style)?'glass':null);
  if(!role||mat.userData.mediumPhoto)return mat;
  const photoRole=role!=='glass',i=photoRole?roles.indexOf(role):0;
  if(i<0)return mat;
  // Shared photo pixels are sampled only near the player. Existing paint/
  // glazing and material tint are retained. No extra geometry or draw calls.
  if(photoRole)loadAtlas();if(weather&&photoRole)loadIvy();weather=weather&&photoRole;const wearAttr=weather||mode==='facade';
  const cell=new THREE.Vector2(i%4,1-Math.floor(i/4));
  const before=mat.onBeforeCompile,prior=mat.customProgramCacheKey?.()||'';
  const mask=mode==='facade'?mat.map?.userData?.mask:null;
  if(mode==='facade'&&!mask)return mat;
  if(mode==='roof')mat.defaultAttributeValues={...(mat.defaultAttributeValues||{}),rocHomeSeed:[0]};
  if(wearAttr)mat.defaultAttributeValues={...(mat.defaultAttributeValues||{}),rocWear:[0,0,0,0]};
  if(weather)mat.userData.facadeWeather=true;
  mat.userData.mediumPhoto={role,mode,source:'CC0 Poly Haven luminance and authentic normal; representative, not a building photograph',packed:true};
  mat.onBeforeCompile=function(shader,renderer){
    before?.call(this,shader,renderer);Object.assign(shader.uniforms,shared,{
      medCell:{value:cell},medRepeat:{value:repeat[i]},medLegacyRepeat:{value:oldRepeat[i]},medStrength:{value:strength[i]},medGain:{value:gain},medSkyTop:{value:lighting.skyTop},medSkyHorizon:{value:lighting.skyHorizon},medNight:lighting.night,medMask:{value:(mode==='facade'?mat.map?.userData?.mask:null)||mask||neutral}});
    shader.vertexShader='varying vec3 medP, medN;\n'+(mode==='roof'?'attribute float rocHomeSeed; varying float medRoofGuard;\n':'')+(wearAttr?'attribute vec4 rocWear; varying vec4 medWear;\n':'')+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nmedP=(modelMatrix * vec4(transformed,1.)).xyz; medN=normalize(mat3(modelMatrix)*objectNormal);'+(mode==='roof'?' medRoofGuard=step(rocHomeSeed,-.5);':'')+(wearAttr?' medWear=rocWear/vec4(100.,100.,1000.,100.);':''));
    const protect=mode==='facade'?'1.0-smoothstep(.05,.25,medMaskValue)':mode==='house'?
      `1.0-step(${shutters?'38.':'63.'},medBay.x)*step(medBay.x,${shutters?'170.':'145.'})*step(60.,medBay.y)*step(medBay.y,192.)`:'1.0';
    // Wear acts on opaque masonry/paint only: retain the existing glass mask and room shader.
    // Sample the same photographic grain already used by the material. Only vines
    // introduce a second small shared texture, sampled inside the rooted silhouette.
    const runoff=mode==='facade'?`max(texture2D(medMask,vMapUv+vec2(0.,.021)).r*.85, texture2D(medMask,vMapUv+vec2(0.,.045)).r*.38)`:
      mode==='house'?`step(66.,medBay.x)*step(medBay.x,142.)*step(12.,medBay.y)*(1.-smoothstep(41.,60.,medBay.y))`: '0.';
    const paint=/clapboard|vinyl|weathered|metal/.test(role), mineral=/brick|stone|concrete/.test(role);
    shader.fragmentShader='uniform sampler2D medAtlas, medMask; uniform float medReady, medPacked, medRepeat, medLegacyRepeat, medStrength, medGain, medNight; uniform vec2 medCell; uniform vec3 medSkyTop,medSkyHorizon; varying vec3 medP, medN;\n'+(mode==='roof'?'varying float medRoofGuard;\n':'')+(wearAttr?'varying vec4 medWear;\n':'')+(weather?'uniform sampler2D medIvy; uniform float medIvyReady;\n':'')+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      // Same atlas lookup carries photographic luminance and scanned tangent normal.
      vec2 medSlope=vec2(0.);vec3 medT=vec3(1.,0.,0.),medB=vec3(0.,1.,0.);float medAmount=0.,medPane=0.,medBlind=0.;
      float medGuard=${mode==='house'?'homeProtected':mode==='roof'?'medRoofGuard':mode==='facade'?'1.-step(.0005,medWear.z)':'0.'};
      float medDistance=length(vViewPosition);
      float medFar=${low?(mode==='roof'?'mix(62.,92.,medGuard)':'62.'):'92.'};
      float medNear=(1.-smoothstep(20.,medFar,medDistance))*medReady*${photoRole?'1.':'0.'};
      float medMaskValue=0.;
      ${mode==='facade'?`if(medNear>.001${glaze?' || medDistance<108.':''})medMaskValue=texture2D(medMask,vMapUv).r;`:''}
      ${glaze?`medPane=${mode==='glass'?'1.':'smoothstep(.08,.28,medMaskValue)'}*(1.-smoothstep(50.,108.,medDistance))*(1.-medGuard);medBlind=step(.25,medMaskValue)*(1.-smoothstep(.56,.86,medMaskValue));roughnessFactor=mix(roughnessFactor,.24,medPane);`:''}
      { if(medNear>.001){
          vec3 medUnit=normalize(medN);
          // Surface-aligned tangent removes stretching on diagonal walls.
          medT=abs(medUnit.y)<.985?normalize(cross(vec3(0.,1.,0.),medUnit)):normalize(vec3(1.,0.,0.)-medUnit*medUnit.x);
          medB=normalize(cross(medUnit,medT));
          vec2 medAligned=vec2(dot(medP,medT),dot(medP,medB));
          vec2 medLegacy=abs(medN.y)>.7?medP.xz:(abs(medN.x)>abs(medN.z)?medP.zy:medP.xy);
          vec2 medInput=mix(medAligned/medRepeat,medLegacy/medLegacyRepeat,medGuard);
          vec2 medUV=(medCell*256.+4.+fract(medInput)*248.)/vec2(1024.,512.);
          ${mode==='house'?'vec2 medBay=homeMappedPx;':''}
          float medSolid=${protect};
          vec3 medSample=texture2D(medAtlas,medUV).rgb;float medGrain=medSample.r;
          medSlope=medSample.gb*2.-1.;
          medAmount=medPacked*medStrength*min(1.,medGain)*medNear*medSolid*(1.-medGuard)*(1.-smoothstep(12.,${low?'46.':'70.'},medDistance));
          float medVariation=.97+.03*sin(medP.x*.43+medP.z*.19);
          float medContrast=mix(1.26,.78,medGuard);
          diffuseColor.rgb *= mix(1.,clamp(1.+(medGrain-.5)*medContrast*medGain,.43,1.52)*medVariation,medNear*medSolid);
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
      }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(medAmount>.0001){
          vec3 medViewN=normalize(mat3(viewMatrix)*medN),medViewT=normalize(mat3(viewMatrix)*medT),medViewB=normalize(mat3(viewMatrix)*medB);
          float medFacing=dot(normal,medViewN)<0.?-1.:1.;
          normal=normalize(normal+medFacing*medAmount*(medViewT*medSlope.x+medViewB*medSlope.y));
        }`);
    if(glaze)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(medPane>.001){
        vec3 view=normalize(cameraPosition-medP),n=normalize(medN);n*=dot(n,view)<0.?-1.:1.;
        vec3 ray=reflect(-view,n),sky=mix(medSkyHorizon,medSkyTop,smoothstep(.04,.71,ray.y));
        sky=mix(vec3(.04,.047,.043),sky,smoothstep(-.18,.21,ray.y));
        float fresnel=.12+.47*pow(1.-clamp(dot(view,n),0.,1.),4.);
        outgoingLight=mix(outgoingLight,outgoingLight+sky*fresnel*(1.-medNight*.92)*(1.-medBlind*.72),medPane*.70);
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey=()=>prior+'|roc-photo-detail-v3:'+role+':'+mode+':'+shutters+':'+low+':'+weather;
  mat.needsUpdate=true;return mat;
}
