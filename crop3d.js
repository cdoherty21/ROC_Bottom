import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {SNOW} from './weather.js?v=5abae64f22';
import {cropAt,cropAngle,cropBudget,cropClusters,cropHash,cropSeason,cellKey,readCropTile} from './crop_core.js?v=5abae64f22';
const tiles=new Map(),owners=new WeakMap(),pools=new Map();
const visible={value:1},seasonU={value:0},wind={value:0};let cropAtlas=null,cropAtlasLoading=false;
let revision=0,lastRev=-1,lastX=Infinity,lastY=Infinity,lastSeason='',lastLow=null,lastHeight=Infinity,lastTick=0,peakMs=0,stats={near:0,mid:0,triangles:0,types:{},tiles:0};
export function setCropsEnabled(on){visible.value=on?1:0;for(const p of pools.values())p.mesh.visible=!!on&&p.mesh.count>0;}
export const cropStats=()=>({...stats,tiles:tiles.size,enabled:!!visible.value});
export function registerCrops(owner,x0,y0,crops,ground){const tile=readCropTile(crops,x0,y0);if(!tile)return null;tile.ground=ground;tile.owner=owner;const key=cellKey(x0,y0);tiles.set(key,tile);owners.set(owner,key);revision++;return tile;}
export function unregisterCrops(owner){const key=owners.get(owner);if(key&&tiles.get(key)?.owner===owner){tiles.delete(key);revision++;}owners.delete(owner);}
// Exact 4m clipped field mask; one tiny per-tile lookup, no new texture files.
// World-space kernels create rows, gaps/soil, and small canopy variation rather
// than flat grass. At distance rows antialias into broad field colour.
export function cropGroundMaterial(m,tile,disposables){
 if(!tile)return;const tex=new THREE.DataTexture(tile.raw,64,64,THREE.RGFormat,THREE.UnsignedByteType);tex.minFilter=tex.magFilter=THREE.NearestFilter;tex.needsUpdate=true;disposables.push(tex);
 const prev=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{prev?.call(m,s,r);s.uniforms.rocCrops={value:tex};s.uniforms.rocCropSeason=seasonU;s.uniforms.rocCropVisible=visible;s.uniforms.rocCropSnow=SNOW;
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vCropUV,vCropPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCropUV=uv;vec3 cp=(modelMatrix*vec4(position,1.)).xyz;vCropPos=vec2(cp.x,-cp.z);');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vCropUV,vCropPos;uniform sampler2D rocCrops;uniform float rocCropSeason,rocCropVisible,rocCropSnow;\nfloat cropNoise(vec2 p){return fract(sin(dot(p,vec2(15.937,78.213)))*43758.5453);}float cropSmooth(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cropNoise(i),cropNoise(i+vec2(1.,0.)),f.x),mix(cropNoise(i+vec2(0.,1.)),cropNoise(i+vec2(1.)),f.x),f.y);}')
 .replace('#include <map_fragment>',`#include <map_fragment>
 {vec2 cdata=texture2D(rocCrops,clamp(vCropUV,vec2(.001),vec2(.999))).rg*255.;float kind=floor(cdata.x+.5);
 if(kind>.5&&rocCropVisible>.5){
   float a=floor(cdata.y+.5)*.19634954085;vec2 ac=vec2(cos(a),sin(a)),crossRow=vec2(-ac.y,ac.x);
   float pitch=kind<1.5?.76:kind<2.5?.50:kind<3.5?1.1:kind<4.5?.36:1.1;
   float across=dot(vCropPos,crossRow)/pitch,along=dot(vCropPos,ac);
   float fieldNoise=cropSmooth(vCropPos*.125),grain=cropNoise(floor(vCropPos*12.));
   float wiggle=.035*sin(along*.6+across*.17)+.025*sin(along*3.1+across*.3);float line=abs(fract(across+wiggle)-.5),w=(kind<1.5?.35:kind<2.5?.43:.34)+.04*(fieldNoise-.5)+.035*sin(along*4.2);
   float fw=max(.025,fwidth(across)),row=1.-smoothstep(w-.055-fw*.45,w+.055+fw*.45,line),aa=smoothstep(.22,.64,fw);row=mix(row,w*2.,aa);
   if(kind>2.5&&kind<3.5||kind>4.5)row=.84+.12*fieldNoise;
   vec3 leaves=kind<1.5?vec3(.104,.205,.038):kind<2.5?vec3(.080,.182,.039):kind<3.5?vec3(.125,.199,.044):kind<4.5?vec3(.26,.22,.065):vec3(.13,.21,.055);
   vec3 soil=vec3(.136,.085,.043);float cover=row;float groundDistance=length(vViewPosition);if(kind<1.5)cover*=mix(.30,1.,smoothstep(16.,65.,groundDistance));else if(kind<2.5)cover*=mix(.60,1.,smoothstep(12.,50.,groundDistance));
   if(rocCropSeason>.5&&rocCropSeason<1.5){cover*=.48;leaves*=1.14;}
   if(rocCropSeason>1.5&&rocCropSeason<2.5){leaves=mix(leaves,vec3(.25,.21,.075),kind<2.5?.52:.35);}
   if(rocCropSeason>2.5){cover*=.36;leaves=vec3(.22,.16,.073);}
   float stalk=sin(along*8.+fieldNoise*4.)*.035;vec3 agr=mix(soil,leaves,clamp(cover+stalk,0.,1.));agr*=.88+.22*fieldNoise+.11*grain;
   float shaded=clamp(dot(diffuseColor.rgb,vec3(.333))/.17,.76,1.15);
   diffuseColor.rgb=mix(diffuseColor.rgb,agr*shaded,1.*(1.-rocCropSnow));
 }}`);
 };m.customProgramCacheKey=()=>key+'|cdl-field-v1';m.needsUpdate=true;
}
// Distinct model-derived plant silhouettes on crossed cutout cards, and original
// layered hay/grain/pasture blades. Cards stay within the sampled field mask.
function model(kind,detail){
 const p=[],colors=[],ix=[],uv=[],vert=(x,y,z,c)=>{p.push(x,y,z);colors.push(...c);uv.push(0,0);return p.length/3-1;},tri=(a,b,c)=>ix.push(a,b,c),tone=v=>[v,v,v];
 function blade(x,z,a,h,L,w=.035){const c=Math.cos(a),s=Math.sin(a),u=vert(x-s*w,0,z+c*w,tone(.61)),v=vert(x+s*w,0,z-c*w,tone(.66)),m=vert(x+c*L*.45,h*.66,z+s*L*.45,tone(.84)),t=vert(x+c*L,h,z+s*L,tone(1.04));tri(u,v,m);tri(v,t,m);}
 function card(x,z,a,width,h,kind,top=false){const c=Math.cos(a)*width/2,d=Math.sin(a)*width/2,base=top?h*.72:0,axis=top?width/2:0;
 const A=vert(x-c-Math.sin(a)*axis,base,z-d+Math.cos(a)*axis,tone(1)),B=vert(x+c-Math.sin(a)*axis,base,z+d+Math.cos(a)*axis,tone(1)),C=vert(x+c+Math.sin(a)*axis,top?base:h,z+d-Math.cos(a)*axis,tone(1)),D=vert(x-c+Math.sin(a)*axis,top?base:h,z-d-Math.cos(a)*axis,tone(1));tri(A,B,C);tri(A,C,D);
 const x0=(kind-1)*.5+.012,x1=(kind-1)*.5+.488,y0=top?.512:.012,y1=top?.988:.488;
 for(const [i,u,v] of [[A,x0,y0],[B,x1,y0],[C,x1,y1],[D,x0,y1]]){uv[i*2]=u;uv[i*2+1]=v;}}
 if(detail){const n=kind===1?4:3;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*(kind===1?.33:.40),z=(i%2?.025:-.025),h=.86+.05*(i%3),phase=kind===1?Math.PI/2+(i%3-1)*.22:i*2.4;
   if(kind===1||kind===2){const w=kind===1?.71:.58;for(let k=0;k<3;k++)card(x,z,phase+k*Math.PI/3,w,h,kind);if(kind===2)card(x,z,phase,.60,h,kind,true);}else for(let k=0;k<7;k++)blade(x+(k%3-1)*.10,z+(k%2-.5)*.15,k*2.4,kind===5?.34+.065*k:.50+.075*k,kind===5?.09+.014*k:.14+.022*k,kind===5?.013:.020);
 }}else{
  // CC0 model-derived transparent cards keep the *plant* silhouette at range.
  if(kind===1||kind===2){
   const rows=kind===1?4:5,pitch=kind===1?.76:.50;
   for(let j=0;j<rows;j++){const z=(j-(rows-1)/2)*pitch;for(let i=0;i<7;i++){const x=(i-3)*.39+.035*Math.sin(i*3.7+j),h=.85+.13*Math.sin(i*2.1+j*1.8),a=.12*Math.sin(i+j*3);
    card(x,z,a,kind===1?.57:.56,h,kind);card(x,z,a+Math.PI/2,kind===1?.61:.53,h,kind);if(kind===2&&i%2===0)card(x,z,a,.59,h,kind,true);
   }}
  } else for(let j=0;j<3;j++)for(let i=0;i<2;i++){const x=(i-.5)*1.80,z=(j-1)*1.00;for(let k=0;k<5;k++)blade(x+(k%2)*.08,z+(k%3-1)*.08,k*2.4,kind===5?.35+.08*k:.61+.08*k,kind===5?.14:.27,kind===5?.016:.030);}

 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<n.count;i++){const a=n.getX(i)*.55,b=Math.abs(n.getY(i))*.44+.56,c=n.getZ(i)*.55,len=Math.hypot(a,b,c);n.setXYZ(i,a/len,b/len,c/len);}g.computeBoundingSphere();return g;
}
const pos=new THREE.Vector3(),rot=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(),mat4=new THREE.Matrix4(),color=new THREE.Color();
function pool(scene,kind,detail,low){const key=kind+':'+Number(detail)+':'+Number(low);let p=pools.get(key);if(p)return p;const sprite=kind===1||kind===2,g=model(kind,detail),m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.92,color:0xffffff,map:sprite?cropAtlas:null,alphaTest:sprite?.39:0});
 m.onBeforeCompile=s=>{s.uniforms.rocCropWind=wind;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float rocCropWind;').replace('#include <begin_vertex>',`#include <begin_vertex>\nfloat gust=sin(rocCropWind*1.7+dot(instanceMatrix[3].xz,vec2(.18,.28)));transformed.xz+=vec2(.038,.022)*gust*position.y*position.y;`);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*.06;');if(sprite)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal = normalize(vNormal);');};m.customProgramCacheKey=()=> 'cdl-plant-wind-v3-'+Number(sprite);
 const mesh=new THREE.InstancedMesh(g,m,cropBudget(low)[detail?'near':'mid']);mesh.count=0;mesh.name=`CDL ${kind} ${detail?'near':'mid'} crops`;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=!low;mesh.visible=false;scene.add(mesh);p={mesh,triangles:g.index.count/3,count:0};pools.set(key,p);return p;
}
export function tickCrops(scene,camera,{low=true,season='summer',enabled=true}={}){
 wind.value=performance.now()/1000;seasonU.value=cropSeason(1,season).ground;
 const x=camera.position.x,y=-camera.position.z,h=camera.position.y;
 if(!enabled||!tiles.size){for(const p of pools.values()){p.mesh.count=0;p.mesh.visible=false;}stats={near:0,mid:0,triangles:0,types:{},tiles:tiles.size};lastRev=-1;return;}
 const dist=Math.hypot(x-lastX,y-lastY),alt=Math.abs(h-lastHeight);if(lastRev===revision&&lastLow===low&&lastSeason===season&&((performance.now()-lastTick<150&&dist<15&&alt<12)||(dist<4&&alt<6)))return;
 if(!cropAtlas&&!cropAtlasLoading){cropAtlasLoading=true;new THREE.TextureLoader().load(new URL('./crop-atlas.webp'+new URL(import.meta.url).search,import.meta.url).href,t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;cropAtlas=t;revision++;},undefined,()=>{});}
 const start=performance.now();lastTick=start;lastRev=revision;lastLow=low;lastSeason=season;lastX=x;lastY=y;lastHeight=h;
 for(const p of pools.values()){p.mesh.count=0;p.count=0;p.mesh.visible=false;}
 const budget=cropBudget(low),at=cropAt(tiles,x,y),tile=at?.tile||[...tiles.values()].sort((a,b)=>Math.hypot(x-a.x0-128,y-a.y0-128)-Math.hypot(x-b.x0-128,y-b.y0-128))[0];
 const relative=tile?h-tile.ground(Math.min(tile.x0+255.9,Math.max(tile.x0+.1,x)),Math.min(tile.y0+255.9,Math.max(tile.y0+.1,y))):0;
 // At aerial scale the continuous field shader represents canopy rows. Fade
 // the bounded geometry toward the ground so no circular LOD island is visible.
 const vertical=1-THREE.MathUtils.smoothstep(relative,18,36);const chosen=vertical<.03?{near:[],mid:[]}:cropClusters(tiles,x,y,low);stats={near:0,mid:0,triangles:0,types:{},tiles:tiles.size,budget};
 for(const [detail,list] of [[true,chosen.near],[false,chosen.mid]])for(const v of list){if((v.kind===1||v.kind===2)&&!cropAtlas)continue;const t=cropAt(tiles,v.x,v.y)?.tile;if(!t)continue;const base=t.ground(v.x,v.y);if(!Number.isFinite(base))continue;const s=cropSeason(v.kind,season),p=pool(scene,v.kind,detail,low),n=p.count++;if(n>=p.mesh.instanceMatrix.count){p.count--;continue;}
  const f=.85+.24*cropHash(Math.round(v.x*13),Math.round(v.y*13),v.kind),horizontal=v.scale*(s.ground===3?.70:1);pos.set(v.x,base+.025,-v.y);rot.setFromAxisAngle(up,cropAngle(v.axis));scale.set(horizontal,s.height*f*vertical,horizontal);mat4.compose(pos,rot,scale);
  // Shear the cluster base to the actual rendered terrain gradient while keeping
  // stalks vertical, rather than levitating on sloped agricultural ground.
  const gx=(t.ground(v.x+.65,v.y)-t.ground(v.x-.65,v.y))/1.3,gy=(t.ground(v.x,v.y+.65)-t.ground(v.x,v.y-.65))/1.3,a=cropAngle(v.axis);
  if(Number.isFinite(gx)&&Number.isFinite(gy)){mat4.elements[1]=horizontal*(gx*Math.cos(a)+gy*Math.sin(a));mat4.elements[9]=horizontal*(gx*Math.sin(a)-gy*Math.cos(a));}
  p.mesh.setMatrixAt(n,mat4);color.setHex((v.kind===1||v.kind===2)?(s.ground===3?0xc5b09a:s.ground===2?0xe7d6a8:0xc4dfb0):s.colour).multiplyScalar(.92+.21*f);p.mesh.setColorAt(n,color);stats[detail?'near':'mid']++;stats.types[v.kind]=(stats.types[v.kind]||0)+1;stats.triangles+=p.triangles;
 }
 for(const p of pools.values()){p.mesh.count=p.count;p.mesh.visible=!!visible.value&&p.count>0;if(p.count){p.mesh.instanceMatrix.needsUpdate=true;if(p.mesh.instanceColor)p.mesh.instanceColor.needsUpdate=true;}}
 stats.updateMs=performance.now()-start;peakMs=Math.max(peakMs,stats.updateMs);stats.peakMs=peakMs;
}
