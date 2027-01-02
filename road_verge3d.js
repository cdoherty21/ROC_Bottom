import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {planRoadVerges,vergeHash} from './road_verge_core.js?v=5abae64f22';
import {SNOW,WET} from './weather.js?v=5abae64f22';
let sharedMaterial;
// Original small grit atlas. The existing sourced photographs remain the
// actual construction material; this is representative irregular edge litter.
function material(){
 if(sharedMaterial)return sharedMaterial;
 const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');
 for(let i=0;i<256;i+=2){
  const jitter=.55+.4*vergeHash(i,1,47)+.18*Math.sin(i*.19),depth=82+34*vergeHash(i,5,17);
  const strip=g.createLinearGradient(0,128,0,128-depth);strip.addColorStop(0,'rgba(123,115,96,0.88)');strip.addColorStop(.38,'rgba(107,102,88,.53)');strip.addColorStop(1,'rgba(107,102,88,0)');
  g.globalAlpha=Math.min(1,jitter);g.fillStyle=strip;g.fillRect(i,128-depth,2,depth);
 }g.globalAlpha=1;
 for(let i=0;i<4200;i++){
  const x=vergeHash(i,8,3)*256,y=vergeHash(i,13,7)*128,k=vergeHash(i,17,11),f=y/128,w=.35+1.9*k;
  if(vergeHash(i,19,17)>f*f*.95+.07)continue;
  const alpha=.17+.48*f,s=k>.7?181:k>.3?132:68;
  g.fillStyle=`rgba(${s},${Math.round(s*.96)},${Math.round(s*.87)},${alpha})`;
  g.fillRect(x,y,w,w*(.52+vergeHash(i,23,19)*.7));
 }
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.ClampToEdgeWrapping;tex.anisotropy=2;
 const m=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,transparent:true,depthWrite:false,alphaTest:.035,roughness:.96,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 m.onBeforeCompile=s=>{s.uniforms.rocVergeSnow=SNOW;s.uniforms.rocVergeWet=WET;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float rocVergeSnow,rocVergeWet;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=mix(1.,.67,rocVergeWet);diffuseColor.a*=1.-smoothstep(.3,.85,rocVergeSnow);');};
 m.customProgramCacheKey=()=> 'roc-verge-v1';sharedMaterial=m;return m;
}
export function addRoadVerges(group,options){
 const plan=planRoadVerges(options);if(!plan.length)return {plan:[],mesh:null};
 const pos=[],uv=[],colors=[],indices=[],up=[];
 const put=(x,y,z,u,v,tint,alpha)=>{pos.push(x,z,-y);uv.push(u,v);colors.push(...tint,alpha);up.push(0,1,0);return pos.length/3-1;};
 const strip=(seg,outer)=>{
  const {p,m,q,nx,ny,A,B,C}=seg,coords=[p,m,q],art=[A,C,B],L=Math.hypot(q[0]-p[0],q[1]-p[1]),start=vergeHash(...p,7)*4;let verts=[];
  for(let i=0;i<3;i++){
   const [x,y]=coords[i],a=art[i],u=start+i*L*.5;const inner=outer?.016:-.016,w=(outer?a.outer:-a.inner);
   const height=(X,Y)=>outer?options.groundAt(X,Y):options.roadAt(X,Y)?.z;
   const x1=x+nx*inner,y1=y+ny*inner,x2=x+nx*w,y2=y+ny*w,h1=height(x1,y1),h2=height(x2,y2);
   if(!Number.isFinite(h1)||!Number.isFinite(h2))return;
   const color=outer?[1.05,.97,.82]:[.78,.79,.75];
   verts.push([put(x1,y1,h1+.004,u,0,color,a.gain*(outer?.73:.8)),put(x2,y2,h2+.004,u,1,color,a.gain*.58)]);
  }
  for(let i=1;i<verts.length;i++){const [a,b]=verts[i-1],[c,d]=verts[i];indices.push(a,b,c,b,d,c);}
 };
 for(const seg of plan){strip(seg,false);strip(seg,true);}
 if(!indices.length)return {plan:[],mesh:null};
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(up,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));g.setIndex(indices);g.computeBoundingSphere();
 const mesh=new THREE.Mesh(g,material());mesh.material.side=THREE.DoubleSide;mesh.name='Representative weathered natural road edges';mesh.castShadow=false;mesh.receiveShadow=true;mesh.renderOrder=-5;mesh.userData.noAO=true;mesh.userData.vergeCount=plan.length;mesh.userData.vergeSamples=plan.map(v=>({x:v.m[0],y:v.m[1],nx:v.nx,ny:v.ny,outer:v.C.outer,inner:v.C.inner}));group.add(mesh);
 return {plan,mesh};
}
