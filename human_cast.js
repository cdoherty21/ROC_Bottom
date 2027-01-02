// CC0 Vitruvian anatomically authored morphs and high-detail PBR skin.
// Only applies to named story actors; the existing crowd stays unchanged.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const cache=new WeakMap(),hairCache=new WeakMap(),browCache=new WeakMap();
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const keyOf=(x,y,z)=>Math.round(x*1e6)+':'+Math.round(y*1e6)+':'+Math.round(z*1e6);
function weldedNormals(g){
 g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,a=new Map();
 for(let i=0;i<p.count;i++){const k=keyOf(p.getX(i),p.getY(i),p.getZ(i)),v=a.get(k)||new THREE.Vector3();v.add(new THREE.Vector3().fromBufferAttribute(n,i));a.set(k,v);}
 for(let i=0;i<p.count;i++){const v=a.get(keyOf(p.getX(i),p.getY(i),p.getZ(i))).clone().normalize();n.setXYZ(i,v.x,v.y,v.z);}
}
// Translate the approved art-direction parameters into actual anatomical CC0
// morphs, not ad hoc face-coordinate stretching. Bounded authored deltas.
export function humanShapeWeights(look){
 const p=look.shape||{};const n=k=>Number(p[k])||0;
 return {
 Cheeks_BoneDefinition:clamp(n('cheekbone')*3,-1.15,1.15),
 Cheeks_BuccalFat:clamp(n('cheek')*4,-1.1,1.1),
 Chin_Height:clamp(n('chinY')*48,-.85,.85),
 Chin_Width:clamp(n('chinWidth')*3.8,-1,1),
 Chin_Portrusion:clamp(n('chinZ')*68,-1,1),
 Face_Puffy:clamp(n('cheek')*2.7,-.9,.9),
 Jaw_Width:clamp(n('jaw')*4+n('mandible')*2,-1.3,1.3),
 Jaw_Definition:clamp(n('mandible')*4,-1,1),
 Nose_BridgeProminence:clamp(n('bridge')*90,-.9,.9),
 Nose_NoseHeight:clamp(n('noseTipY')*65,-.8,.8),
 Nose_Potrusion:clamp(n('noseZ')*75,-.85,.85),
 Nose_Tip_Potrusion:clamp(-n('noseW')*2.2,-.75,.75),
 Mouth_Lips_Length:clamp(n('mouthW')*4,-.7,.7),
 Mouth_Lips_Height:clamp(n('lips')*135,-.7,.7),
 Head_SideScalpPotrusion:clamp(n('temple')*2.7,-.8,.8),
 Head_TopScalpPotrusion:clamp(n('forehead')*55,-.7,.7),
 Face_FrontalBone_BrowRidge:clamp(n('brow')*65,-.7,.7),
 Face_Zygomatic_Bone:clamp(n('cheekbone')*3,-1,1),
 Eyes_UpperLidOpenness:look.groom?.eyeRelax??.035
 };
}
// Continuous anatomical fitting in native metres. All shapes remain in the
// original head bind space. Eye shells and mouth interiors are transformed
// by the same anatomical operator, keeping eyelids/lips registered.
export function referenceHeadPoint(x,y,z,fit,male,role='skin'){
 if(!fit||y<=(male?1.552:1.515)+.002)return [x,y,z];
 const eye=male?1.6986625:1.6560725,dy=y-eye,ax=Math.abs(x),sx=Math.sign(x),
 g=(v,w)=>Math.exp(-Math.pow(v/w,2)),smooth=(v)=>{v=clamp(v,0,1);return v*v*(3-2*v);},
 neck=smooth((y-(male?1.552:1.515)-.002)/.045),front=smooth((z-.016)/.066),
 skull=smooth((dy+.125)/.063),temple=g(dy-.023,.056)*g(ax-.071,.056),
 cheek=g(dy+.048,.038)*g(ax-.062,.040),jaw=g(dy+.093,.034)*g(ax-.052,.040),
 chin=g(dy+.132,.032)*g(ax,.045)*front,ear=g(ax-.087,.023)*g(dy+.014,.055)*smooth((.035-z)/.025),
 nose=g(ax,.031)*g(dy+.038,.035)*front,
 mouth=g(ax,.047)*g(dy+.072,.028)*front,
 forehead=g(dy-.066,.051),outer=1-g(ax,.035),
 eyeShell=['iris','sclera','pupil','caruncle'].includes(role),
 socket=smooth((dy+.033)/.011)*smooth((.035-dy)/.010)*smooth((z-.019)/.022)*smooth((ax-.004)/.010);
 // Retain the proven complete V6 eye globe and lid aperture registration.
 // Freeze the original orbital surface, smoothly blending adjacent sculpting.
 const eyeDx=0,eyeDy=0;
 if(eyeShell)return [x+eyeDx,y+eyeDy,z];
 let nx=x*(1+(fit.skull||0)*skull*neck+(fit.temple||0)*temple*neck+(fit.cheek||0)*cheek*neck+
   (fit.jaw||0)*jaw*neck+(fit.chinWidth||0)*chin*neck+(fit.noseWidth||0)*nose+(fit.lipWidth||0)*mouth);

 nx+=(x-sx*.083)*(fit.earScale||0)*ear;
 let ny=y+((fit.chinY||0)*chin+(fit.foreheadY||0)*forehead*neck+(fit.earY||0)*ear+
  (fit.noseY||0)*nose+(fit.lipY||0)*mouth+
  (dy+.072)*(fit.lipFull||0)*mouth)*neck;
 let nz=z+(fit.noseZ||0)*nose+(.0015*(fit.cheek||0)*cheek)*front;
 const a=[nx*(1-socket)+(x+eyeDx)*socket,ny*(1-socket)+(y+eyeDy)*socket,nz*(1-socket)+z*socket];
 // Preserve exact V6 eye sockets, eyelids, cheeks above the nasal tip, and
 // brow placement on the female heads. Limited lower-face fit only.
 const lower=male?1:smooth((-dy-.027)/.018);
 return [x+(a[0]-x)*lower,y+(a[1]-y)*lower,z+(a[2]-z)*lower];
}
export function humanSkinShape(src,look){
 let m=cache.get(src.geometry);if(!m){m=new Map();cache.set(src.geometry,m);}
 const id=look.characterId;if(m.has(id))return m.get(id);
 const g=src.geometry.clone(),p=g.attributes.position,attrs=g.morphAttributes.position||[],shape=humanShapeWeights(look),names=Object.fromEntries(Object.entries(src.morphNames||{}).map(([k,v])=>[v,k])),blink=attrs[src.morphNames?.blink??-1]?.clone();
 for(const [i,a] of attrs.entries()){
   const w=shape[names[i]||a.name]||0;if(!w)continue;
   for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+w*a.getX(i),p.getY(i)+w*a.getY(i),p.getZ(i)+w*a.getZ(i));
 }
 // Local secondary sculpt: nose wing width and individual lower-face
 // asymmetry, keeping eye-shell and neck bind interfaces untouched.
 g.computeBoundingBox();const isMale=g.boundingBox.max.y>1.77,eyeY=isMale?1.6986625:1.6560725;
 const profile=look.shape||{},detail=look.detail||{},gauss=(d,w)=>Math.exp(-d*d/(w*w));
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x),dy=y-eyeY,
   nose=gauss(ax-.013,.020)*gauss(dy+.037,.020)*clamp((z-.075)/.028,0,1),
   oval=gauss(dy+.084,.046)*clamp((.10-ax)/.065,0,1)*clamp((z-.025)/.040,0,1),
   corner=gauss(ax-.029,.018)*gauss(dy+.071,.016)*clamp((z-.071)/.020,0,1);
  const neckKeep=clamp((y-(isMale?1.552:1.515)-.006)/.035,0,1),front=clamp((z-.027)/.050,0,1)*neckKeep,cheek=gauss(dy+.054,.034)*gauss(ax-.050,.037)*front,
   jaw=gauss(dy+.103,.034)*gauss(ax-.046,.038)*front,chin=gauss(dy+.125,.026)*gauss(ax,.043)*front,
   bridge=gauss(dy+.018,.026)*gauss(ax,.020)*clamp((z-.075)/.024,0,1),
   lip=gauss(dy+.071,.021)*gauss(ax-.025,.023)*front,
   orbit=gauss(ax-.034,.029)*gauss(dy,.020)*clamp((z-.034)/.028,0,1);
  p.setXYZ(i,x*(1+(profile.noseW||0)*.45*nose+(profile.mandible||0)*.37*oval+
     (detail.cheekWidth||0)*cheek+(detail.jawWidth||0)*jaw+(detail.noseWidth||0)*nose+(detail.bridgeWidth||0)*bridge+(detail.mouthWidth||0)*lip)
     +Math.sign(x)*(detail.eyeSpacing||0)*orbit,
   y+(profile.smile||0)*.35*corner*(x<0?.93:1.04)+(detail.chinLift||0)*chin+(detail.noseLift||0)*nose,z);
 }
 if(look.headFit){
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=referenceHeadPoint(x,y,z,look.headFit,isMale);
   if(blink){const b=referenceHeadPoint(x+blink.getX(i),y+blink.getY(i),z+blink.getZ(i),look.headFit,isMale);blink.setXYZ(i,b[0]-a[0],b[1]-a[1],b[2]-a[2]);}
   p.setXYZ(i,...a);
  }
 }
 weldedNormals(g);
 if(blink){
  blink.name='blink';g.computeBoundingBox();const male=g.boundingBox.max.y>1.77;
  const eye=male?1.6986625:1.6560725,mouth=eye-.071;
  const smile=new Float32Array(p.count*3),concern=new Float32Array(p.count*3);
  const gauss=(d,w)=>Math.exp(-d*d/(w*w));
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x),front=clamp((z-.058)/.025,0,1);
    // Closed-mouth AU12-inspired corner lift and a smaller AU6 cheek lift.
    const corners=gauss(ax-.030,.017)*gauss(y-mouth,.017)*front;
    const cheek=gauss(ax-.047,.022)*gauss(y-(eye-.034),.026)*front;
    smile[i*3]=Math.sign(x)*corners*.0021;
    smile[i*3+1]=corners*.0048+cheek*.0016;
    smile[i*3+2]=corners*.0009+cheek*.0011;
    concern[i*3+1]=-corners*.0023;
    concern[i*3]=Math.sign(x)*corners*-.0011;
  }
  const sm=new THREE.BufferAttribute(smile,3),co=new THREE.BufferAttribute(concern,3);
  sm.name='socialSmile';co.name='concern';g.morphAttributes.position=[blink,sm,co];g.morphTargetsRelative=true;
 }
 else delete g.morphAttributes.position;
 delete g.morphAttributes.normal;
 g.computeBoundingBox();g.computeBoundingSphere();const out={...src,geometry:g};m.set(id,out);return out;
}
export function humanBodyTint(look){return new THREE.Color(look.skin??0xd8aa92).multiplyScalar(.56).getHex();}
export function humanSkinMaterial(src,look,sex){
 const m=src.material.clone();m.roughness=.79;m.metalness=0;m.normalScale.set(.37,.37);m.userData.person='skin';
 const c=new THREE.Color(look.skin??0xd8aa92),ref=new THREE.Color(0xd8aa92),tint=new THREE.Vector3(
  clamp(c.r/ref.r,.43,1.3)*1.24,clamp(c.g/ref.g,.43,1.28)*1.31,clamp(c.b/ref.b,.43,1.26)*1.27);
 const eyebrow=new THREE.Color(look.beardColor??look.hair??0x352720);
 const mode=look.characterId==='connor'?0:look.beard===true?1:look.beard==='mustache'?2:look.beard==='stubble'?3:0;
 const u={humanTone:{value:tint},humanBeard:{value:eyebrow},humanBeardMode:{value:mode},humanEyeY:{value:sex==='female'?1.6560725:1.6986625},humanNeckY:{value:sex==='female'?1.515:1.552},humanIsNeck:{value:src.role==='neck'?1:0}};
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 humanRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nhumanRest=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 humanRest;uniform vec3 humanTone,humanBeard;uniform float humanBeardMode,humanEyeY,humanNeckY,humanIsNeck;').replace('#include <map_fragment>',`#include <map_fragment>
   #ifdef USE_MAP
   // A single continuous skin-island projection crosses the jaw/neck seam.
   // No stretched or discontinuous legacy UV islands on the visible throat.
   float neckBlend=max(humanIsNeck,1.-smoothstep(humanNeckY+.002,humanNeckY+.030,humanRest.y));
   float neckDepth=humanNeckY-humanRest.y;
   // Saturating continuous projection stays within the unbroken throat
   // skin island even on a low open shirt, avoiding a clamped UV row.
   float throatU=.5+.27*humanRest.x/(abs(humanRest.x)+.13);
   float throatV=.837+.104*(1.-exp(-max(0.,neckDepth)*8.))-.062*clamp(-neckDepth/.062,0.,1.);
   vec3 throat=texture2D(map,vec2(throatU,throatV)).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,throat,neckBlend);
   #endif
   diffuseColor.rgb*=humanTone;
   // Lower neck uses the same transferred face texture, not a flat color fill.
   float ax=abs(humanRest.x),dy=humanRest.y-humanEyeY,z=humanRest.z;
   // Avoid baked-in overly dark under-eye sockets. Preserve source hue and pore detail.
   float undereye=exp(-pow((ax-.034)/.022,2.)-pow((dy+.011)/.009,2.))*smoothstep(.055,.080,z);
   diffuseColor.rgb*=1.+undereye*.085;
   if(humanBeardMode>.5){
    float front=smoothstep(-.015,.035,z),edge=smoothstep(-.142,-.116,dy),cheek=-.086+.035*smoothstep(.02,.065,ax);
    float jaw=edge*(1.-smoothstep(cheek-.009,cheek+.009,dy))*front*(1.-smoothstep(.068,.088,ax));
    float mouth=(1.-smoothstep(.031,.040,ax))*smoothstep(-.088,-.071,dy)*(1.-smoothstep(-.052,-.043,dy));
    float must=smoothstep(.003,.009,ax)*(1.-smoothstep(.032,.041,ax))*smoothstep(-.061,-.057,dy+.004*ax/.04)*(1.-smoothstep(-.049,-.044,dy+.004*ax/.04))*smoothstep(.055,.079,z);
    float grain=fract(sin(dot(floor(humanRest*vec3(1650.,1100.,1650.)),vec3(12.9898,78.233,36.43)))*43758.5453);
    float density=humanBeardMode<1.5?.53:humanBeardMode<2.5?.45:.16;
    float cover=humanBeardMode>1.5&&humanBeardMode<2.5?must:max(jaw*(1.-mouth),must);
    diffuseColor.rgb=mix(diffuseColor.rgb,humanBeard*(.67+grain*.57),cover*density*(.43+.57*grain));
   }`);
 };
  const old=m.onBeforeCompile;m.onBeforeCompile=shader=>{
  old(shader);shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  float tzone=exp(-pow(humanRest.x/.029,2.)-pow((humanRest.y-humanEyeY+.009)/.057,2.))*smoothstep(.06,.095,humanRest.z);
  roughnessFactor=clamp(roughnessFactor-.075*tzone,.56,.94);`);
 };
 m.customProgramCacheKey=()=> 'roc-vitruvian-skin-6';return m;
}
// Match exposed arms/hands to the same photographed face albedo reference,
// while retaining the existing CC0 body texture and its local hue/detail.
export function humanNaturalBodyMaterial(src,look,sex,normalSource=null){
 const m=src.material.clone();m.roughness=.70;m.metalness=0;m.userData.person='skin';
 if(normalSource?.normalMap){m.normalMap=normalSource.normalMap;m.normalScale.set(.23,.23);}
 else if(m.normalMap)m.normalScale.set(.23,.23);
 const base=new THREE.Color(0xa47a6f),c=new THREE.Color(look.skin??0xd8aa92),ref=new THREE.Color(0xd8aa92);
 base.r*=clamp(c.r/ref.r,.43,1.30);base.g*=clamp(c.g/ref.g,.43,1.28);base.b*=clamp(c.b/ref.b,.43,1.26);
 const u={humanBodyBase:{value:base},humanBodyRef:{value:Math.max(src.ref||.3,.001)}};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 humanBodyBase;uniform float humanBodyRef;').replace('#include <map_fragment>',`#ifdef USE_MAP
 vec4 tc=texture2D(map,vMapUv);float l=dot(tc.rgb,vec3(.2126,.7152,.0722));vec3 local=clamp(tc.rgb/max(l,.008)/vec3(1.43,.92,.66),vec3(.60),vec3(1.45));
 diffuseColor*=vec4(humanBodyBase*clamp(pow(l/humanBodyRef,.48),.76,1.19)*mix(vec3(1.),local,.30),tc.a);
 #endif`);};m.customProgramCacheKey=()=> 'roc-human-body-tone-v1';return m;
}
const eyeFitCache=new WeakMap();
export function humanEyeShape(src,look){
 const d=look.detail?.eyeSpacing??0,fit=look.headFit,eyes=['iris','sclera','pupil','caruncle'].includes(src.role);
 if((!d&&!fit)||(!eyes&&src.role!=='mouth'))return src;
 let variants=eyeFitCache.get(src.geometry);if(!variants){variants=new Map();eyeFitCache.set(src.geometry,variants);}if(variants.has(look.characterId))return variants.get(look.characterId);
 const g=src.geometry.clone(),p=g.attributes.position;g.computeBoundingBox();
 const isMale=look.characterId!=='lena'&&look.characterId!=='rae'&&look.characterId!=='noa';
 for(let i=0;i<p.count;i++){
   const x=p.getX(i)+(eyes?Math.sign(p.getX(i))*clamp(d,-.0012,.0012):0),y=p.getY(i),z=p.getZ(i);
   p.setXYZ(i,...(eyes?[x,y,z]:referenceHeadPoint(x,y,z,fit,isMale,src.role)));
 }
 if(fit&&!eyes)weldedNormals(g);
 g.computeBoundingBox();g.computeBoundingSphere();const result={...src,geometry:g};variants.set(look.characterId,result);return result;
}
export function humanEyeMaterial(src,look){
 const m=src.material.clone();m.userData.person='skin';m.metalness=0;m.roughness=src.role==='iris'?.39:src.role==='sclera'?.48:.59;
 if(src.role==='iris'){
   const c=new THREE.Color(look.iris??0x57422d);
   m.onBeforeCompile=s=>{s.uniforms.humanIris={value:c};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 humanIris;').replace('#include <map_fragment>',`#include <map_fragment>
    float l=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));float edge=smoothstep(.002,.02,l);diffuseColor.rgb=mix(diffuseColor.rgb,humanIris*min(2.5,l*5.),edge*.65);`);};
   m.customProgramCacheKey=()=> 'roc-vitruvian-iris-0';
 }
 return m;
}
function surfaceMesh(geometry,range=null){
 // Bounded authoring raycasts only; avoid traversing unrelated mouth/ear/
 // throat triangles while seating hairs on a named face at first load.
 let g=geometry;
 if(range&&geometry.index){
  const p=geometry.attributes.position,ix=geometry.index.array,keep=[];
  for(let i=0;i<ix.length;i+=3){
   const a=ix[i],b=ix[i+1],c=ix[i+2],y0=Math.min(p.getY(a),p.getY(b),p.getY(c)),y1=Math.max(p.getY(a),p.getY(b),p.getY(c)),z1=Math.max(p.getZ(a),p.getZ(b),p.getZ(c));
   if(y1<(range.minY??-Infinity)||y0>(range.maxY??Infinity)||z1<(range.minZ??-Infinity))continue;
   keep.push(a,b,c);
  }
  if(keep.length){g=new THREE.BufferGeometry();g.setAttribute('position',p);if(geometry.attributes.uv)g.setAttribute('uv',geometry.attributes.uv);g.setIndex(keep);g.computeBoundingSphere();}
 }
 const obj=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));obj.userData.temporaryRayGeometry=g!==geometry;obj.updateMatrixWorld(true);return obj;
}
function disposeSurface(obj){obj.material.dispose();if(obj.userData.temporaryRayGeometry)obj.geometry.dispose();}
function addRigidWeights(g,src){
 const n=g.attributes.position.count,ix=new Uint16Array(n*4),wt=new Float32Array(n*4),h=src.boneNames.indexOf('Head');
 for(let i=0;i<n;i++){ix[i*4]=h;wt[i*4]=1;}g.setAttribute('skinIndex',new THREE.BufferAttribute(ix,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(wt,4));return g;
}
// Fine individual eyebrow hairs seated directly on the real head surface,
// rather than a chunky solid bar above the eye.
export function humanBrows(skin,look,sex,source){
 let byId=browCache.get(skin.geometry);if(!byId){byId=new Map();browCache.set(skin.geometry,byId);}if(byId.has(look.characterId))return byId.get(look.characterId);
 const y=sex==='female'?1.6560725:1.6986625,obj=surfaceMesh(skin.geometry,{minY:y+.002,maxY:y+.055,minZ:.031}),ray=new THREE.Raycaster(),d=new THREE.Vector3(0,0,-1),positions=[],indices=[],uv=[],profile=look.shape||{};
 const hit=(x,y)=>{ray.set(new THREE.Vector3(x,y,.24),d);const r=ray.intersectObject(obj,false)[0];return r&&r.point;};
 for(const side of [-1,1]){
  const rows=4,N=28,start=positions.length/3;
  for(let i=0;i<=N;i++)for(let j=0;j<=rows;j++){
   const u=i/N,v=j/rows,x=side*(.013+u*.047+(look.detail?.eyeSpacing??0)),yy=y+.0185+(look.detail?.browHeight??0)+(look.headFit?.browY??0)+(look.detail?.browArch??.0028)*Math.sin(Math.PI*u)-.0025*u+(profile.brow||0)*.30+(v-.5)*.0080*(look.groom?.browWidth??1)*(1-.43*u);
   const p=hit(x,yy);positions.push(x,yy,(p?.z??.058)+.00075);
   uv.push(side>0?.0271+.9357*u:.9618-.9346*u,side>0?.4909-.1733*v:.7597-.1742*v);
  }
  for(let i=0;i<N;i++)for(let j=0;j<rows;j++){const k=start+i*(rows+1)+j;indices.push(k,k+rows+1,k+1,k+1,k+rows+1,k+rows+2);}
 }
 disposeSurface(obj);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();addRigidWeights(g,skin);g.computeBoundingSphere();
 const m=source.material.clone();m.color.setHex(0xffffff);m.roughness=.89;m.metalness=0;m.side=THREE.DoubleSide;m.alphaTest=.07;m.transparent=true;m.opacity=sex==='female'?.77:look.characterId==='connor'?.97:.81;m.depthWrite=false;m.userData.person='hair';
 const tint=new THREE.Color(look.hair??0x352720).lerp(new THREE.Color(0x796453),.17);
 m.onBeforeCompile=shader=>{shader.uniforms.browTint={value:tint};shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 browTint;').replace('#include <map_fragment>',`#ifdef USE_MAP
 vec4 tex=texture2D(map,vMapUv);float light=dot(tex.rgb,vec3(.2126,.7152,.0722));diffuseColor*=vec4(browTint*clamp(.65+light*4.,.65,1.35),tex.a);
 #endif`);};m.customProgramCacheKey=()=> 'roc-human-brows-natural-1';
 const out={...skin,role:'brows',geometry:g,material:m};byId.set(look.characterId,out);return out;
}
const fibersCache=new WeakMap();
export function humanBrowFibers(skin,look,sex){
 let byId=fibersCache.get(skin.geometry);if(!byId){byId=new Map();fibersCache.set(skin.geometry,byId);}if(byId.has(look.characterId))return byId.get(look.characterId);
 const eye=sex==='female'?1.6560725:1.6986625,obj=surfaceMesh(skin.geometry,{minY:eye+.002,maxY:eye+.055,minZ:.031}),ray=new THREE.Raycaster(),d=new THREE.Vector3(0,0,-1),positions=[],indices=[],colors=[],uv=[],profile=look.shape||{},h=look.groom||{};
 const rand=n=>{const f=Math.sin(n*73.371+look.characterId.length*32.19)*43758.5453;return f-Math.floor(f);};
 const hit=(x,y)=>{ray.set(new THREE.Vector3(x,y,.24),d);const r=ray.intersectObject(obj,false)[0];return r?.point?.z??.058;};
 const color=new THREE.Color(look.hair??0x352720).lerp(new THREE.Color(0x5b473a),.36),arch=look.detail?.browArch??(sex==='female'?.0037:look.characterId==='connor'?.0010:.0021);
 function add(x,y,z,c,t){positions.push(x,y,z);colors.push(c.r,c.g,c.b);uv.push(.5,t);}
 for(const side of [-1,1]){
  const N=look.characterId==='connor'?235:220;
  for(let i=0;i<N;i++){
   const u=(i+.5)/N, t=rand(i+side*391),r=rand(i*9+side*131);
   const x=side*(.0135+u*.046+(look.detail?.eyeSpacing??0)),cy=eye+.020+(look.detail?.browHeight??0)+(look.headFit?.browY??0)-.0021*u+arch*Math.sin(Math.PI*u)+(profile.brow||0)*.40+(profile.browTilt||0)*u,
    breadth=.0064*(h.browWidth??1)*(1-.64*Math.pow(u,1.65)),
    y=cy+(t-.54)*breadth,dX=side*(.0013+.0024*u)*(.55+r*.7),dY=(.0016+.0021*(1-u))*(.50+r*.6),
    w=(sex==='female'?.00016:look.characterId==='connor'?.00025:.00017)+(sex==='female'?.00010:.00012)*rand(i*11+side*87),z=hit(x,y)+.00110,tx=x+dX,ty=Math.min(cy+breadth*.62,y+dY),tz=hit(tx,ty)+.00125,
    q=positions.length/3,c=color.clone().multiplyScalar(.66+.54*r);
   // Three-vertex tapered fiber whose root is seated on the actual skin.
   add(x-w,y,z,c,0);add(x+w,y,z,c,0);add(tx,ty,tz,c,1);indices.push(q,q+1,q+2);
   // Second row in the broad inner brow, varying natural density.
   if(u<.68&&i%2===0){
    const yy=y-.0013*(1-u),zz=hit(x,yy)+.00108,tt=positions.length/3;
    add(x-w,yy,zz,c,0);add(x+w,yy,zz,c,0);add(tx,ty-.0008,hit(tx,ty-.0008)+.00121,c,1);indices.push(tt,tt+1,tt+2);
   }
  }
 }
 disposeSurface(obj);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();addRigidWeights(g,skin);g.computeBoundingSphere();
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0,side:THREE.DoubleSide,transparent:true,opacity:sex==='female'?.55:look.characterId==='connor'?.82:.67,depthWrite:false});material.userData.person='hair';
 const out={...skin,role:'brows',geometry:g,material};byId.set(look.characterId,out);return out;
}
// Preserve existing hair cards, but seat them on the new scalp. The outward
// ray keeps every scalp-rooted card outside the anatomical head; neck strands
// are unchanged. No runtime per-frame work.
export function humanHair(src,skin,look,sex){
 let m=hairCache.get(src.geometry);if(!m){m=new Map();hairCache.set(src.geometry,m);}if(m.has(look.characterId))return m.get(look.characterId);
 const g=src.geometry.clone(),p=g.attributes.position,eye=sex==='female'?1.6560725:1.6986625,obj=surfaceMesh(skin.geometry,{minY:eye-.035}),center=new THREE.Vector3(0,eye+.035,-.032),ray=new THREE.Raycaster(),v=new THREE.Vector3(),dir=new THREE.Vector3(),radial=new Map();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);
  if(v.y<eye+.013)continue;
  v.x*=1.035;v.z+=.004;v.y+=.003;
  const h=look.groom;
  if(h){
   const top=clamp((v.y-eye-.019)/.093,0,1),front=clamp((v.z+.017)/.095,0,1),side=clamp(Math.abs(v.x)/.076,0,1);
   const ripple=Math.sin(v.x*(h.style==='curl'?195:113)+v.z*157)*Math.cos(v.z*92-v.y*183);
   const asym=1-.60*clamp(Math.abs(v.x-(h.part??0))/.10,0,1);
   v.x*=1+(h.side-1)*side*(1-top*.65);
   v.x+=(h.lean??0)*top*top*(.35+.65*front);
   v.y+=(h.lift??0)*top*asym+(h.front??0)*front*(1-top)*(.25+.75*side)+ripple*(h.wave??0)*top;
   v.z+=(h.wave??0)*ripple*front*.58;
  }
  dir.copy(v).sub(center);let len=dir.length();if(len<.001)continue;dir.normalize();ray.set(center,dir);
  const key=Math.round(Math.atan2(dir.z,dir.x)*13)+':'+Math.round(Math.asin(dir.y)*13);
  if(!radial.has(key)){const hit=ray.intersectObject(obj,false).find(h=>h.distance>.015);radial.set(key,hit?.distance??0);}
  const r=radial.get(key);
  if(r+.0015>len)v.copy(center).addScaledVector(dir,r+.0015);
  p.setXYZ(i,v.x,v.y,v.z);
 }
 disposeSurface(obj);weldedNormals(g);g.computeBoundingSphere();const out={...src,geometry:g};m.set(look.characterId,out);return out;
}

export function humanCollar(head,look,sex){
 const top=look.outfit?.top;if(!['tee','crew'].includes(top))return null;
 const n=head.neckNative,lo=head.neckLower;if(!n)return null;
 const g=new THREE.BufferGeometry(),v=[],uv=[],ix=[],j=[],w=[],H=head.boneNames.indexOf('neck_01'),S=head.boneNames.indexOf('spine_03');
 const N=48,rx=Math.max(.042,Math.min(.070,n.rx)),rz=Math.max(.042,Math.min(.079,n.rz));
 for(let k=0;k<=N;k++){
  const t=k/N,a=t*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
  // Crew collar sits around the actual throat, front opens slightly lower.
  const innerY=lo-.010-.017*Math.max(0,s),outerY=lo-.033-.034*Math.max(0,s);
  for(const [r,y,b] of [[1.025,innerY,.85],[1.54,outerY,.32]]){
   v.push(c*rx*r,y,n.z+s*rz*r);uv.push(t,r);j.push(H,S,0,0);w.push(b,1-b,0,0);
  }
 }
 for(let k=0;k<N;k++){const a=2*k;ix.push(a,a+1,a+2,a+1,a+3,a+2);}
 g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(j,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(w,4));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
 const mat=new THREE.MeshStandardMaterial({color:new THREE.Color(look.hoodie??0x2f6f5e).multiplyScalar(.69),roughness:.9,metalness:0,side:THREE.DoubleSide});mat.userData.person='cloth';
 return {...head,geometry:g,material:mat,role:'collar'};
}

// Fine hairline fringe breaks the hard alpha-cut silhouette without replacing
// the existing groom with large flat cards or adding permanent crowd meshes.
export function humanHairFringe(src,skin,look,sex){
 if(sex!=='male')return null;
 const p=src.geometry.attributes.position,eye=1.6986625,rows=[],ix=[],uv=[],bins=36,edge=new Array(bins);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(z<.025||y<eye+.014||y>eye+.120||Math.abs(x)>.087)continue;
  const q=clamp(Math.floor((x+.087)/.174*bins),0,bins-1);const v=new THREE.Vector3(x,y,z);
  if(!edge[q]||y<edge[q].y)edge[q]=v;
 }
 const N=4;
 for(let k=1;k<bins-1;k++){
  const a=edge[k];if(!a)continue;const prior=edge[k-1]||a,next=edge[k+1]||a;
  for(let t=0;t<N;t++){
   const f=(t+.5)/N,root=a.clone().lerp(t<N/2?prior:next,Math.abs(f-.5));
   const r=(Math.sin((k*17+t)*51.37)*7317)%1,w=.00036+.00025*Math.abs(r);
   const len=.003+.006*Math.abs(r),dx=(look.shape?.sweep||0)*.18+.0008*(r-.5);
   const v=rows.length/3,top=root.clone().add(new THREE.Vector3((r-.5)*.001,len*.62,.0008)),tip=root.clone().add(new THREE.Vector3(dx,-len*.38,.0015));
   rows.push(top.x-w,top.y,top.z,top.x+w,top.y,top.z,tip.x+w*.2,tip.y,tip.z,tip.x-w*.2,tip.y,tip.z);
   ix.push(v,v+1,v+2,v,v+2,v+3);uv.push(.10,0,.25,0,.25,1,.10,1);
  }
 }
 if(!rows.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(rows,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();addRigidWeights(g,skin);g.computeBoundingSphere();
 const m=new THREE.MeshStandardMaterial({color:new THREE.Color(look.hair??0x352720).lerp(new THREE.Color(0x6b5447),.13),roughness:.84,metalness:0,side:THREE.DoubleSide,transparent:true,opacity:.80,depthWrite:false});m.userData.person='hair';
 return {...skin,geometry:g,material:m,role:'fringe'};
}

const neckPatchCache=new WeakMap();
export function humanNeckPatch(bodyGeo,projection,head,look,sex){
 let m=neckPatchCache.get(bodyGeo);if(!m){m=new Map();neckPatchCache.set(bodyGeo,m);}if(m.has(look.characterId))return m.get(look.characterId);
 const g=bodyGeo.clone(),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv||new THREE.BufferAttribute(new Float32Array(p.count*2),2),obj=surfaceMesh(projection.geometry),ray=new THREE.Raycaster(),dir=new THREE.Vector3(),origin=new THREE.Vector3(),normal=new THREE.Vector3();
 const src=projection.geometry.attributes.position,srcUV=projection.geometry.attributes.uv;let sourceMin=Infinity;
 for(let i=0;i<src.count;i++)sourceMin=Math.min(sourceMin,src.getY(i));
 const z0=head.neckNative?.z??-.03,lo=head.neckLower;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  dir.set(x,0,z-z0);if(dir.lengthSq()<1e-8)dir.set(0,0,1);dir.normalize();
  origin.set(0,Math.max(y,sourceMin+.002),z0);ray.set(origin,dir);
  const hit=ray.intersectObject(obj,false).find(h=>h.distance>.012);
  if(hit?.uv){uv.setXY(i,hit.uv.x,hit.uv.y);if(hit.face){
   normal.fromBufferAttribute(n,i).lerp(hit.face.normal,.30).normalize();n.setXYZ(i,normal.x,normal.y,normal.z);
  }}
  else{
   let best=Infinity,bi=0;for(let j=0;j<src.count;j++){
    const sx=src.getX(j),sy=src.getY(j),sz=src.getZ(j),a=Math.atan2(z-z0,x),b=Math.atan2(sz-z0,sx),d=Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))*.060;
    const q=(y-sy)*(y-sy)+d*d;if(q<best){best=q;bi=j;}
   }uv.setXY(i,srcUV.getX(bi),srcUV.getY(bi));
  }
  // The lower face atlas has a continuous front-neck UV island. Use
  // its measured mapping for the visible throat rather than letting a
  // nearest ray jump across UV seams (which made vertical streaks in sun).
  const front=clamp((z-z0-.012)/.025,0,1)*clamp((.082-Math.abs(x))/.020,0,1);
  if(front>0){
   const u=.5+x*3.35,v0=sex==='female'?.846:.776,
    vv=v0+(sex==='female'?.108:.167)*Math.tanh((lo-y)*29);
   uv.setXY(i,uv.getX(i)*(1-front)+u*front,uv.getY(i)*(1-front)+vv*front);
   // Keep the body's own smooth tangent-space normal over the front neck.
   const bodyN=bodyGeo.attributes.normal;normal.fromBufferAttribute(n,i).lerp(new THREE.Vector3().fromBufferAttribute(bodyN,i),front*.85).normalize();n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  // Same rig weights as the body underneath. A sub-millimetre offset avoids
  // coplanar raster flicker without changing apparent neck shape.
  normal.fromBufferAttribute(bodyGeo.attributes.normal,i);n.setXYZ(i,normal.x,normal.y,normal.z);p.setXYZ(i,x+normal.x*.0011,y+normal.y*.0011,z+normal.z*.0011);
 }
 disposeSurface(obj);g.setAttribute('uv',uv);g.computeBoundingSphere();
 const out={...projection,geometry:g,material:projection.material,role:'neck'};m.set(look.characterId,out);return out;
}

// Extra directional micro-strand grain on the already licensed hair cards,
// no new texture, opaque cap or external asset; fwidth smooths distant strands.
export function humanHairMaterial(material,look){
 const old=material.onBeforeCompile,style=look.groom?.style??'crop';
 const curl=style==='curl'?.88:style==='long'?.45:style==='sweep'?.37:.22;
 material.roughness=.72;material.alphaTest=.15;material.alphaToCoverage=true;
 material.onBeforeCompile=shader=>{
  old?.(shader);shader.uniforms.groomCurl={value:curl};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float groomCurl;')
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
#ifdef USE_MAP
 float a=vMapUv.x*113.+sin(vMapUv.y*17.+vMapUv.x*4.)*groomCurl;
 float b=vMapUv.x*173.+sin(vMapUv.y*27.)*.34;
 float attenuation=1.-smoothstep(.08,.60,max(fwidth(a),fwidth(b)));
 float grain=(sin(a*6.283185)*.5+sin(b*6.283185)*.25)*attenuation;
 diffuseColor.rgb*=1.+grain*.36;
 roughnessFactor=clamp(roughnessFactor-grain*.17,.48,.88);
#endif
 `);
 };
 material.customProgramCacheKey=()=> 'roc-groom-grain-v5';return material;
}

// Scalp-fitted geometric groom for short and medium men's hairstyles. A
// low-volume closed scalp surface supports tapering combed locks: no punched-out
// card polygons at temples, exposed head gaps, or hard duplicate hairline.
// Shared body/face rig untouched; all vertices use the Head joint.
const groomCache=new WeakMap();
export function humanShortGroom(skin,look){
 const h=look.groom;if(!h||h.style==='long')return null;
 let by=groomCache.get(skin.geometry);if(!by){by=new Map();groomCache.set(skin.geometry,by);}if(by.has(look.characterId))return by.get(look.characterId);
 const center=new THREE.Vector3(0,1.7337,-.032),obj=surfaceMesh(skin.geometry,{minY:1.635}),ray=new THREE.Raycaster();
 const T=48,R=20,grid=[],pos=[],indices=[],uv=[],colors=[],edgeFade=[];
 const rng=(n)=>{const v=Math.sin(n*78.233+look.characterId.length*19.73)*43758.5453;return v-Math.floor(v);};
 const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const profile=h.style==='curl'?1.0:h.style==='sweep'?.84:h.style==='crew'?.22:.45;
 const edge=(theta)=>{
  const a=Math.abs(Math.atan2(Math.sin(theta),Math.cos(theta))),front=1.468-(h.front??0)*5;
  // Natural recession at each temple plus lower back and narrow sideburn.
  return front+(.42*sstep(.65,2.65,a))-.095*Math.exp(-Math.pow((a-.79)/.28,2))+.23*Math.exp(-Math.pow((a-1.53)/.19,2))
    +.024*Math.sin(theta*5+.7)+.017*Math.sin(theta*13);
 };
 const dir=(theta,phi)=>new THREE.Vector3(Math.sin(theta)*Math.sin(phi),Math.cos(phi),Math.cos(theta)*Math.sin(phi));
 for(let t=0;t<=T;t++){
  let row=[];const theta=t/T*2*Math.PI-Math.PI;
  for(let j=0;j<=R;j++){
   const phi=.002+edge(theta)*j/R,d=dir(theta,phi);ray.set(center,d);
   const hit=ray.intersectObject(obj,false).find(x=>x.distance>.025);
   row.push(hit?.distance??(.092+.010*Math.cos(phi)));
  }grid.push(row);
 }
 disposeSurface(obj);
 function at(theta,q,extra=0){
  theta=Math.atan2(Math.sin(theta),Math.cos(theta));
  const t=(theta+Math.PI)/(2*Math.PI)*T,i=Math.min(T-1,Math.floor(t)),f=t-i,jj=clamp(q,0,1)*R,j=Math.min(R-1,Math.floor(jj)),v=jj-j;
  let radius=(grid[i][j]*(1-v)+grid[i][j+1]*v)*(1-f)+(grid[i+1][j]*(1-v)+grid[i+1][j+1]*v)*f;
  const phi=.002+edge(theta)*clamp(q,0,1.045),d=dir(theta,phi),taper=1-sstep(.74,1,q);
  // Side taper / hair density is a physical silhouette, not coloring the face.
  const front=Math.max(0,Math.cos(theta)),top=1-q;
  const volume=.0009+taper*(.0049+profile*.0075+Math.max(-.006,h.lift??0)*.47)*(.55+.45*front)*(.70+.30*front+Math.min(.15,(h.side??1)-.80))+taper*profile*.006*front*Math.exp(-Math.pow((theta-(h.part??0)*27)/.55,2));
  const wave=taper*Math.sin(theta*(h.style==='curl'?15:7)+q*13)*Math.sin(q*24+(theta*3))*Math.min(.0031,h.wave??0);
  radius+=volume+wave+extra*taper+.0007;
  const p=center.clone().addScaledVector(d,radius);
  p.x+=(h.lean??0)*top*top*.64;
  // Actual offset quiff versus a short crop/fade, visibly different in profile.
  if(h.style==='sweep')p.y+=Math.max(0,h.lift??0)*.85*Math.sin(Math.PI*clamp(q,0,1))*Math.max(0,Math.cos(theta))*Math.exp(-Math.pow((theta-(h.part??0)*35)/.62,2));
  if(h.style==='curl')p.y+=Math.sin(theta*17+q*17)*Math.cos(q*30)*.004*taper;

  return p;
 }
 const base=new THREE.Color(look.hair??0x372820),add=(p,u,v,shade,fade=1)=>{
  pos.push(p.x,p.y,p.z);uv.push(u,v);const c=base.clone().multiplyScalar(shade);colors.push(c.r,c.g,c.b);edgeFade.push(fade);
 };
 for(let i=0;i<=T;i++)for(let j=0;j<=R;j++){
  const theta=i/T*2*Math.PI-Math.PI,q=j/R;
  add(at(theta,q),i/T,q,.87+.16*rng(i*41+j)+.06*Math.sin(theta*21+q*35),1-.96*sstep(.91,1,q));
 }
 for(let i=0;i<T;i++)for(let j=0;j<R;j++){const n=i*(R+1)+j;indices.push(n,n+1,n+R+1,n+1,n+R+2,n+R+1);}
 // Narrow tapered, gently arched locks with one beveled centre ridge. The
 // directional UV follows each lock, allowing low-cost visible fiber detail.
 const N=h.style==='curl'?430:h.style==='crew'?265:365,L=5;
 for(let k=0;k<N;k++){
  const a=(k*.61803398875)%1,theta=a*2*Math.PI-Math.PI,q=.17+Math.sqrt(rng(k*7+2))*.73;
  const len=(.14+profile*.24)*(.65+.58*rng(k*7+4)),bias=Math.sin(theta),sweep=h.style==='sweep'?(h.lean<0?-1:1)*(.13+profile*.45):h.style==='curl'?(rng(k+18)-.5)*1.08:-bias*.24;
  const width=.0011+.0015*rng(k*7+6),baseI=pos.length/3;
  for(let j=0;j<=L;j++){
    const t=j/L,theta2=theta+sweep*t+Math.sin(t*5.9+k)*profile*.09,
      q2=clamp(q+len*t,0,.997),extra=(.001+profile*.0038)*Math.sin(Math.PI*t)*(.5+.5*rng(k+6))+.0002;
    const p=at(theta2,q2,extra),tangent=at(theta2+.01,q2,extra).sub(p).normalize(),
      ridge=p.clone().addScaledVector(p.clone().sub(center).normalize(),(.00018+profile*.00034)*Math.sin(Math.PI*t));
    const w=width*(.93-.84*Math.pow(t,1.5));const shade=.83+.28*rng(k+230);
    add(p.clone().addScaledVector(tangent,-w),0,t,shade*.95);add(ridge,.5,t,shade*1.04);add(p.clone().addScaledVector(tangent,w),1,t,shade*.98);
  }
  for(let j=0;j<L;j++)for(let f=0;f<2;f++){const n=baseI+j*3+f;indices.push(n,n+1,n+3,n+1,n+4,n+3);}
 }
 // Scalp margin: hundreds of short tapered wisps from the actual surface;
 // sub-millimetre roots and feathered edge break the painted-on hairline.
 for(let k=0;k<310;k++){
  const t=(k+.5)/310*2*Math.PI-Math.PI,r=rng(k*9+311),a=at(t,.94+r*.025,.0002),
    b=at(t+(r-.5)*.025,1.01+r*.027,.0002),side=at(t+.008,.96).sub(a).normalize().multiplyScalar(.00020+r*.00017),
    i=pos.length/3;
  add(a.clone().add(side),0,0,.88+r*.18,.95);add(a.clone().sub(side),1,0,.90+r*.18,.95);add(b,.5,1,.95+r*.12,.36);indices.push(i,i+1,i+2);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('groomOpacity',new THREE.Float32BufferAttribute(edgeFade,1));g.setIndex(indices);g.computeVertexNormals();addRigidWeights(g,skin);g.computeBoundingSphere();
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:0,side:THREE.DoubleSide,alphaTest:.12,alphaToCoverage:true});mat.userData.person='hair';
 mat.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float groomOpacity;varying vec2 groomUV;varying float groomAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\ngroomUV=uv;groomAlpha=groomOpacity;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 groomUV;varying float groomAlpha;').replace('#include <alphatest_fragment>','diffuseColor.a *= groomAlpha;\n#include <alphatest_fragment>').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 float grainPhase=groomUV.x*59.+sin(groomUV.y*21.)*.35+sin(groomUV.y*7.+groomUV.x*12.)*.43;
 float grain=sin(grainPhase*6.283185)*(1.-smoothstep(.06,.72,fwidth(grainPhase)));
 diffuseColor.rgb*=1.+grain*.24;
 roughnessFactor=clamp(roughnessFactor+grain*.054,.67,.89);`);
 };
 mat.customProgramCacheKey=()=> 'roc-geometric-groom-v5';
 const out={...skin,role:'groom',material:mat,geometry:g};by.set(look.characterId,out);return out;
}

// Sparse 3D facial hair fibers seated on the actual jaw/moustache surface.
// No beard is ever generated for Connor. A soft underlying skin shadow is
// retained but no solid orange/dark painted beard mask.
const beardGroomCache=new WeakMap();
export function humanBeardGroom(skin,look,sex){
 const mode=look.characterId==='connor'?null:look.beard===true?'full':look.beard==='mustache'?'mustache':look.beard==='stubble'?'stubble':null;
 if(sex!=='male'||!mode)return null;
 let by=beardGroomCache.get(skin.geometry);if(!by){by=new Map();beardGroomCache.set(skin.geometry,by);}if(by.has(look.characterId))return by.get(look.characterId);
 const eye=1.6986625,obj=surfaceMesh(skin.geometry,{minY:eye-.160,maxY:eye-.036,minZ:.014}),ray=new THREE.Raycaster(),dir=new THREE.Vector3(0,0,-1),position=[],uv=[],color=[],index=[],base=new THREE.Color(look.beardColor??look.hair??0x4d3b2e).lerp(new THREE.Color(0x44372d),.33);
 const rand=n=>{const a=Math.sin(n*78.233+look.characterId.length*17.71)*43758.5453;return a-Math.floor(a);};
 const length=look.detail?.beardLength??(mode==='full'?.005:mode==='mustache'?.0038:.0011);
 function inside(x,y){const ax=Math.abs(x),dy=y-eye,cheek=-.088+.035*clamp((ax-.019)/.047,0,1),lip=ax<.032&&dy>-.084&&dy<-.055;
  const must=ax>.003&&ax<.035&&dy>-.063+.004*ax/.035&&dy<-.046+.003*ax/.035;
  return mode==='mustache'?must:must||(!lip&&ax<.077&&dy<cheek&&dy>-.142);}
 const count=mode==='full'?4500:mode==='mustache'?1350:1450;
 for(let k=0;k<count;k++){
  const x=(rand(k*7+1)-.5)*(mode==='mustache'?.073:.156),y=eye-(mode==='mustache'?.045:.047)-rand(k*7+2)*(mode==='mustache'?.021:.099);
  if(!inside(x,y))continue;
  ray.set(new THREE.Vector3(x,y,.24),dir);const hit=ray.intersectObject(obj,false)[0];if(!hit||hit.point.z<.02)continue;
  const root=hit.point.clone(),n=hit.face?.normal?.clone()??new THREE.Vector3(0,0,1);if(n.z<0)n.negate();
  root.addScaledVector(n,.00065);const t=rand(k*7+3),w=.00013+.00019*rand(k*7+4),len=length*(.55+t*.53);
  const flow=new THREE.Vector3(Math.sign(x)*len*.19+(rand(k*7+5)-.5)*len*.33,-len*.78,len*.10).addScaledVector(n,len*.14);
  const middle=root.clone().addScaledVector(flow,.48).addScaledVector(n,len*.05),tip=root.clone().add(flow),c=base.clone().multiplyScalar(.70+.38*t),i=position.length/3;
  for(const [p,s,v] of [[root,-1,0],[root,1,0],[middle,-.52,.53],[middle,.52,.53],[tip,0,1]]){
   position.push(p.x+w*s,p.y,p.z);uv.push(.5+s*.5,v);color.push(c.r,c.g,c.b);
  }
  index.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
 }
 disposeSurface(obj);if(!position.length)return null;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setIndex(index);g.computeVertexNormals();addRigidWeights(g,skin);g.computeBoundingSphere();
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,metalness:0,side:THREE.DoubleSide});material.userData.person='hair';
 const result={...skin,geometry:g,material,role:'facial_hair'};by.set(look.characterId,result);return result;
}

// Correctly scaled baseball cap on Ryan's anatomical head. A six-panel
// low-profile crown, curved bill and rim; no generic oversize dome. Original
// geometry and fabric shading; inherits the Head joint.
export function humanBaseballCap(skin,look){
 if(look.characterId!=='brick'||look.outfit?.hat!=='cap')return null;
 const eye=1.6986625,band=eye+.034,z0=-.025,N=48,R=11,center=new THREE.Vector3(0,band,z0),obj=surfaceMesh(skin.geometry,{minY:band-.008}),ray=new THREE.Raycaster(),
 p=[],uv=[],idx=[],colors=[],base=new THREE.Color(look.hat??0x252d39);
 const add=(x,y,z,u,v,shade)=>{p.push(x,y,z);uv.push(u,v);const c=base.clone().multiplyScalar(shade);colors.push(c.r,c.g,c.b);};
 function scalp(a,phi,extra=0){
  const d=new THREE.Vector3(Math.sin(a)*Math.sin(phi),Math.cos(phi),Math.cos(a)*Math.sin(phi));ray.set(center,d);
  const hit=ray.intersectObject(obj,false).find(q=>q.distance>.012),radius=(hit?.distance??.093)+.008+extra;
  return center.clone().addScaledVector(d,radius);
 }
 for(let i=0;i<=N;i++)for(let j=0;j<=R;j++){
  const a=i/N*Math.PI*2,phi=Math.PI*.5*(1-j/R),seam=.0010*Math.cos(a*6)*Math.sin(phi*1.95),q=scalp(a,Math.max(.001,phi),seam+.009*Math.max(0,Math.cos(phi)));
  add(q.x,q.y,q.z,i/N,j/R,.91+.09*Math.cos(a*6)**2);
 }
 for(let i=0;i<N;i++)for(let j=0;j<R;j++){const q=i*(R+1)+j;idx.push(q,q+1,q+R+1,q+1,q+R+2,q+R+1);}
 // Close the crown-to-visor fabric seam (the old floating gap showed skin).
 const bandStart=p.length/3;
 for(let i=0;i<=N;i++){
  const a=i/N*Math.PI*2,v=scalp(a,Math.PI*.5,.0007);
  add(v.x,band+.001,v.z,i/N,.90,.78);
  add(v.x,band-.010,v.z,i/N,1,.79);
 }
 for(let i=0;i<N;i++){const q=bandStart+i*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}
 // Real outward curved visor, resting against the actually measured front cap band.
 const start=p.length/3,U=26,V=8;
 for(let i=0;i<=U;i++)for(let j=0;j<=V;j++){
  const a=(i/U-.5)*2.18,t=j/V,v=scalp(a,Math.PI*.5),depth=.078*Math.cos(a*.85);
  add(v.x+Math.sin(a)*t*.022,band-.004-.023*t-.010*Math.sin(a)**2*(.4+.6*t),v.z+t*depth,i/U,t,.79+.10*Math.sin(Math.PI*t));
 }
 for(let i=0;i<U;i++)for(let j=0;j<V;j++){const q=start+i*(V+1)+j;idx.push(q,q+1,q+V+1,q+1,q+V+2,q+V+1);}
 const bottom=p.length/3,count=(U+1)*(V+1);
 for(let i=0;i<count;i++){const q=start+i;add(p[q*3],p[q*3+1]-.003,p[q*3+2],uv[q*2],uv[q*2+1],.69);}
 for(let i=0;i<U;i++)for(let j=0;j<V;j++){const q=bottom+i*(V+1)+j;idx.push(q,q+V+1,q+1,q+1,q+V+1,q+V+2);}
 for(let i=0;i<U;i++){const q=start+i*(V+1)+V,r=q+(V+1),bq=bottom+i*(V+1)+V,br=bq+(V+1);idx.push(q,bq,r,r,bq,br);}
 disposeSurface(obj);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();addRigidWeights(g,skin);g.computeBoundingSphere();
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:0,side:THREE.DoubleSide});material.userData.person='cloth';
 material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 capUV;').replace('#include <begin_vertex>','#include <begin_vertex>\ncapUV=uv;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 capUV;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 float seam=1.-smoothstep(.012,.038,abs(fract(capUV.x*6.+.5)-.5));
 float weave=.5+.5*sin(capUV.y*410.)*sin(capUV.x*420.);diffuseColor.rgb*=.91+weave*.13-seam*.12;`);};
 material.customProgramCacheKey=()=> 'roc-real-cap-v6';return {...skin,geometry:g,material,role:'cap'};
}
