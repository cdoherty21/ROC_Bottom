// Visual-only interstate dressing. Two batched surface draws per chunk and a
// modest number of tagged representative signs. No physics or routing hooks.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {FX} from './facade_fx.js?v=5abae64f22';
// Shaded sides of concrete and steel take their light from the whole sky; without this they came out nearly black. The sky colour follows weather and hour.
export function skyFill(m,k=.34){const prev=m.onBeforeCompile,key=m.customProgramCacheKey.bind(m);m.onBeforeCompile=function(s,r){prev.call(this,s,r);s.uniforms.sfSky={value:FX.skyHorizon};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 sfSky;').replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*sfSky*${k.toFixed(3)}*(.55+.45*dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)));\n#include <opaque_fragment>`);};m.customProgramCacheKey=()=>key()+'|sky'+k;return m;}
import {planHighwayVisuals,routeShield} from './highway_visual_core.js?v=5abae64f22';
let lensMat,wearMat,rumbleMat,paintMat,steelMat,concreteMat;
const palette=Object.fromEntries(Object.entries({salt:'#b9b4a6',wheel:'#3a3835',seam:'#17171a',patch:'#2c2c2d',pale:'#77746c',slab:'#a39d90',yellow:'#d9a92f',white:'#dddbd2',gore:'#c9c7be',grate:'#333434'}).map(([k,v])=>[k,new THREE.Color(v)]));
// The game's setting for estimated wear hides all generated marks at once.
export function showHighwayWear(on){materials();wearMat.visible=!!on;}
function texture(kind){
 const width=32,height=16,data=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,edge=Math.sin(Math.PI*y/(height-1))**.66;
  if(kind==='wear'){data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*edge*(.75+.25*Math.sin(x*.41)**2));}
  else if(kind==='rumble'){
   const groove=x>10&&x<22,lip=x===10||x===22,c=groove?38:lip?150:96;
   data[i]=c;data[i+1]=c-2;data[i+2]=c-5;data[i+3]=Math.round(255*edge*(groove?.9:lip?.5:.05));
  }else{
   // Representative concrete staining, repeating macro/pore texture.
   const stain=.965+.014*Math.sin(x*.41)+.01*Math.cos(x*.96+y*.1)+.011*Math.cos(y*.59+x*.14);
   const c=Math.round(255*stain);data[i]=c;data[i+1]=c-3;data[i+2]=c-8;data[i+3]=255;
  }
 }
 const t=new THREE.DataTexture(data,width,height);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.wrapT=kind==='barrier'?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function weatherHighwayBarrier(material){
 // Existing barrier UVs span each section; apply subtle visual-only mottling
 // without changing its geometry, collider or the measured road material.
 if(!material?.map){material.map=texture('barrier');material.needsUpdate=true;}return material;
}
function materials(){
 wearMat??=new THREE.MeshStandardMaterial({color:0xffffff,map:texture('wear'),vertexColors:true,transparent:true,depthWrite:false,roughness:.97,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 rumbleMat??=new THREE.MeshStandardMaterial({map:texture('rumble'),color:0xffffff,transparent:true,depthWrite:false,roughness:.92,opacity:.7,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 if(!paintMat){paintMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,transparent:true,depthWrite:false,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});paintMat.userData.clean=true;
  // Thermoplastic wears off the high stones first: small chips, longer bare spots where ploughs and wheels cross. The amount is typical, the places are generated.
  paintMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHw=position;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vHw; float hwH(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float hwN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hwH(i),hwH(i+vec2(1.,0.)),f.x),mix(hwH(i+vec2(0.,1.)),hwH(i+1.),f.x),f.y);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
    {float away=smoothstep(.004,.05,fwidth(vHw.x)+fwidth(vHw.z)),chip=hwN(vHw.xz*46.)*.62+hwN(vHw.xz*17.)*.38,zone=hwN(vHw.xz*.42);
     if(away<.9&&chip<.27+.20*zone)discard; diffuseColor.rgb*=mix(.80+.28*hwN(vHw.xz*7.),.84,away)*(.84+.22*zone);}`);};
  paintMat.customProgramCacheKey=()=>'roc-highway-paint-2';}
 if(!steelMat){steelMat=new THREE.MeshStandardMaterial({color:0xa4a8a8,roughness:.58,metalness:.12});steelMat.userData.clean=true;skyFill(steelMat);} if(!lensMat){lensMat=new THREE.MeshStandardMaterial({color:0xe9ecec,roughness:.3});lensMat.userData.clean=true;}
 concreteMat??=skyFill(new THREE.MeshStandardMaterial({color:0xaea79a,roughness:.88}));
}
function surface(records,ground,rumble,paint=false){
 const positions=[],uvs=[],colors=[];
 for(const row of records){
  const p=row.pts.map(([x,y,s,t])=>[x,ground(x,y)+(paint?.043:rumble?.013:.009)+.16,-y,s,t]);
  if(p.some(q=>!q.every(Number.isFinite))||Math.max(...p.map(q=>q[1]))-Math.min(...p.map(q=>q[1]))>1.3)continue;
  for(let i=1;i<p.length-1;i++)for(const q of [p[0],p[i],p[i+1]]){positions.push(q[0],q[1],q[2]);uvs.push(q[3]/(rumble?.32:4.2),q[4]);if(!rumble){const c=palette[row.kind];colors.push(c.r,c.g,c.b,row.alpha);}}
 }
 if(!positions.length)return null;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));if(!rumble)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
const fit=(g,text,x,y,max,px,weight=700)=>{g.font=weight+' '+px+'px Arial, sans-serif';const w=g.measureText(text).width;if(w>max)g.font=weight+' '+Math.floor(px*max/w)+'px Arial, sans-serif';g.fillText(text,x,y);};
function shield(g,label,x,y,w,h){
 g.save();g.translate(x,y);g.strokeStyle='#fff';g.lineWidth=4;
 g.beginPath();g.moveTo(w*.10,h*.08);g.lineTo(w*.90,h*.08);g.quadraticCurveTo(w,h*.28,w*.91,h*.66);g.quadraticCurveTo(w*.82,h*.87,w*.5,h*.98);g.quadraticCurveTo(w*.18,h*.87,w*.09,h*.66);g.quadraticCurveTo(0,h*.28,w*.10,h*.08);g.closePath();
 const interstate=label.system==='I';g.fillStyle=interstate?'#1f4278':'#f5f5f0';g.fill();g.stroke();g.clip();
 if(interstate){g.fillStyle='#a7222c';g.fillRect(0,0,w,h*.30);g.fillStyle='#fff';fit(g,'INTERSTATE',w*.5,h*.205,w*.82,h*.14,700);}
 else {g.fillStyle='#252622';fit(g,label.system==='NY'?'NEW YORK':'US',w*.5,h*.23,w*.84,h*.14,700);}
 g.fillStyle=interstate?'#fff':'#141513';fit(g,label.number,w*.5,h*.65,w*.85,h*.51,700);g.restore();
}
const SIGN_FONT="'Overpass','Highway Gothic','Interstate','Roadgeek 2005 Series D','Arial Narrow',Arial,sans-serif";
const routeTexture=new Map();
function plate(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
function confirmTexture(label){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),W=256,H=256;
 g.fillStyle='#0b5a3c';g.fillRect(0,0,W,H);g.strokeStyle='#eef0e8';g.lineWidth=4;g.strokeRect(6,6,W-12,H-12);g.fillStyle='#f1f1e9';g.textAlign='center';g.textBaseline='middle';
 shield(g,label,44,27,168,label.direction?165:201);if(label.direction){g.fillStyle='#f1f1e9';fit(g,label.direction,W/2,H-29,W-22,34);}return plate(c);
}
// Small green route plates as on New York roads; the county and distance lines of the real ones are left out because the map does not record them.
function markerTexture(text){
 if(!routeTexture.has(text)){const c=document.createElement('canvas');c.width=64;c.height=160;const g=c.getContext('2d');g.fillStyle='#0b5a3c';g.fillRect(0,0,64,160);g.strokeStyle='#eee';g.lineWidth=3;g.strokeRect(3,3,58,154);g.fillStyle='#f4f4ee';g.textAlign='center';g.textBaseline='middle';[...text].forEach((d,i)=>fit(g,d,32,32+i*48,50,46));const m=new THREE.MeshStandardMaterial({map:plate(c),roughness:.55});m.userData.clean=true;routeTexture.set(text,m);}
 return routeTexture.get(text);
}
// One overhead panel, sized by its own text like the real ones: 64 px to the metre. Route shields and direction, places, lane arrows, yellow EXIT ONLY strip.
export function panelLayout(p,measure=(s,px)=>s.length*px*.56){
 const shields=p.refs.map(routeShield).filter(Boolean).slice(0,2),plain=p.refs.filter(r=>!routeShield(r)&&r!=='IL').slice(0,1);if(p.refs.includes('IL'))plain.unshift('Inner Loop');
 const names=[...plain,...p.names].slice(0,3),top=shields.length?58:0,rows=names.length*36,foot=p.only?40:p.arrow==='down'||p.arrow==='exit'?38:0;
 const wShield=shields.reduce((s,r)=>s+62+(r.direction?measure(r.direction,26)+14:0),0),wide=Math.max(wShield,...names.map(n=>measure(n,31)),p.only?190:0,130)+44;
 return {shields,names,w:Math.min(480,Math.ceil(wide)),h:22+top+rows+foot+(p.only?4:0),top,foot};
}
function panelTexture(p){
 const probe=document.createElement('canvas').getContext('2d'),measure=(s,px)=>{probe.font='600 '+px+'px '+SIGN_FONT;return probe.measureText(s).width;},L=panelLayout(p,measure),k=2,tab=p.exit?34:0,c=document.createElement('canvas');c.width=L.w*k;c.height=(L.h+tab)*k;
 const g=c.getContext('2d');g.scale(k,k);g.clearRect(0,0,L.w,L.h+tab);g.textAlign='center';g.textBaseline='middle';
 const box=(x,y,w,h,r,fill,line)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.lineWidth=2.4;g.stroke();}};
 if(p.exit)box(L.w-118,1,116,tab+4,6,'#0b5a3c','#f2f2ea');
 box(0,tab,L.w,L.h,9,'#0b5a3c');box(3.5,tab+3.5,L.w-7,L.h-7,7,'#0b5a3c','#f2f2ea');
 if(p.exit){g.fillStyle='#f4f4ee';fit(g,'EXIT '+p.exit,L.w-60,19,100,23,600);}
 let y=tab+12;if(L.shields.length){let x=L.w/2-L.shields.reduce((s,r)=>s+62+(r.direction?measure(r.direction,26)+14:0),0)/2+4;for(const r of L.shields){shield(g,r,x,y+1,52,50);x+=58;if(r.direction){g.textAlign='left';g.fillStyle='#f4f4ee';fit(g,r.direction,x,y+28,260,26,600);x+=measure(r.direction,26)+14;g.textAlign='center';}x+=4;}y+=L.top;}
 g.fillStyle='#f4f4ee';for(const n of L.names){fit(g,n,L.w/2,y+18,L.w-26,31,600);y+=36;}
 const arrow=(x,y2,a,col,s=1)=>{g.save();g.translate(x,y2);g.rotate(a);g.scale(s,s);g.fillStyle=col;g.beginPath();g.moveTo(-3.6,-14);g.lineTo(3.6,-14);g.lineTo(3.6,2);g.lineTo(11,2);g.lineTo(0,15);g.lineTo(-11,2);g.lineTo(-3.6,2);g.closePath();g.fill();g.restore();};
 const fy=tab+L.h-9-L.foot/2;
 if(p.only){box(7,tab+L.h-46,L.w-14,39,4,'#f0b51c');g.fillStyle='#111';fit(g,'EXIT',L.w/2-52,fy-3,66,25,700);fit(g,'ONLY',L.w/2+54,fy-3,66,25,700);arrow(L.w/2,fy-3,-2.45,'#111',.95);}
 else if(p.arrow==='down')for(let i=0;i<(p.lanes||1);i++)arrow(L.w*(i+.5)/(p.lanes||1),fy,0,'#f4f4ee');else if(p.arrow==='exit')arrow(L.w-34,fy,-2.45,'#f4f4ee');
 return {tex:plate(c),w:L.w/64*1.25,h:(L.h+tab)/64*1.25};
}
export function buildHighwayVisuals({features,bounds,onRoad,safeSupport,ground,low=false}){
 const plan=planHighwayVisuals(features,bounds,{onRoad,safeSupport,low});const group=new THREE.Group(),disposables=[];group.name='highway-visual-dressing';group.userData.rocHighway={signs:[],reflectors:0};
 if(!plan.wear.length&&!plan.rumble.length&&!plan.markings.length&&!plan.signs.length&&!plan.lights.length&&!plan.delineators.length)return {group,disposables,plan,glow:[]};
 materials();
 for(const [list,mat,kind,paint] of [[plan.wear,wearMat,false],[plan.rumble,rumbleMat,true],[plan.markings,paintMat,false,true]]){
  const geo=surface(list,ground,kind,paint);if(!geo)continue;const m=new THREE.Mesh(geo,mat);m.renderOrder=paint?-2:-4;m.castShadow=false;m.receiveShadow=true;group.add(m);disposables.push(geo);
 }
 const members=[],feet=[],lenses=[],reflectors=[];
 const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
 const member=(a,b,w,d=w)=>{if(a.distanceTo(b)>.01)members.push({a,b,w,d});};
 const board=(p,w,h,z,s,tex)=>{
  const mat=new THREE.MeshStandardMaterial({map:tex,color:0xffffff,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.10,roughness:.6,transparent:true,alphaTest:.4});mat.userData.clean=true;
  const geo=new THREE.PlaneGeometry(w,h),panel=new THREE.Mesh(geo,mat);panel.position.copy(V(...p,z));panel.rotation.y=Math.atan2(-s.dx,s.dy);panel.castShadow=false;group.add(panel);
  const backGeo=new THREE.BoxGeometry(w*.985,h*.97,.05),back=new THREE.Mesh(backGeo,steelMat);back.position.copy(panel.position).add(new THREE.Vector3(s.dx,0,-s.dy).multiplyScalar(.04));back.rotation.y=panel.rotation.y;back.castShadow=!low;group.add(back);disposables.push(geo,mat,tex,backGeo);
 };
 for(const s of plan.signs){
  const base=ground(s.x,s.y)+.16,rg=s.right?ground(...s.right):null,lg=s.left?ground(...s.left):null;
  if(!Number.isFinite(base))continue;
  if(s.kind==='route'){if(!Number.isFinite(rg)||Math.abs(base-rg)>4.5)continue;const bottom=rg+2.03,z=bottom+.56;member(V(...s.right,rg),V(...s.right,bottom+1.2),.095,.08);feet.push({at:V(...s.right,rg+.07),w:.24});board(s.right,1.15,1.12,z,s,confirmTexture(s.label));group.userData.rocHighway.signs.push({kind:s.kind,label:s.label,right:s.right,left:null});continue;}
  const right=s.right&&Number.isFinite(rg)&&Math.abs(base-rg)<4.5?s.right:null,left=s.left&&Number.isFinite(lg)&&Math.abs(base-lg)<4.5?s.left:null;
  if(!right&&!left)continue;
  const primary=right||left,secondary=right&&left?left:null,at=o=>[s.x-s.dy*o,s.y+s.dx*o],drawn=s.panels.map(p=>({...p,...panelTexture(p)})),tall=Math.max(...drawn.map(p=>p.h)),bottom=base+5.5,mid=bottom+tall/2;
  // Panels over neighbouring lanes never overlap: squeeze them apart, left to right.
  drawn.sort((a,b)=>b.off-a.off);for(let i=1;i<drawn.length;i++){const need=(drawn[i-1].w+drawn[i].w)/2+.25;if(drawn[i-1].off-drawn[i].off<need){const d=(need-(drawn[i-1].off-drawn[i].off))/2;for(let k=0;k<i;k++)drawn[k].off+=d;drawn[i].off-=d;}}
  // Galvanised box truss: four chords, posts and diagonals; square tube legs on concrete footings.
  const end=secondary||at(right?Math.max(...drawn.map(p=>p.off+p.w/2))+.3:Math.min(...drawn.map(p=>p.off-p.w/2))-.3),hi=mid+.62,lo=mid-.62,A=(q,z,f)=>V(q[0]+s.dx*f,q[1]+s.dy*f,z),F=[.28,1.18];
  for(const f of F)for(const z of [lo,hi])member(A(primary,z,f),A(end,z,f),.13);
  for(const q of secondary?[primary,secondary]:[primary])for(const f of F){const g0=q===right?rg:lg;member(A(q,g0,f),A(q,hi+.1,f),.24);if(f===F[0])for(let z=g0+1.2;z<lo-.8;z+=1.7)member(A(q,z,F[0]),A(q,z+1.7,F[1]),.07);feet.push({at:A(q,g0+.12,f),w:.62});}
  const span=dist(primary,end),n=Math.min(low?8:16,Math.ceil(span/1.5)),P=u=>[primary[0]+(end[0]-primary[0])*u,primary[1]+(end[1]-primary[1])*u];
  for(let i=0;i<=n;i++){const a=P(i/n);member(A(a,lo,F[0]),A(a,hi,F[0]),.06);if(!low)member(A(a,lo,F[0]),A(a,lo,F[1]),.05);if(i<n){const b=P((i+1)/n);member(A(a,i%2?lo:hi,F[0]),A(b,i%2?hi:lo,F[0]),.06);if(!low)member(A(a,hi,F[i%2]),A(b,hi,F[1-i%2]),.05);}}
  group.userData.rocHighway.signs.push({kind:secondary?'portal':'cantilever',label:s.label,sourceWay:s.sourceWay,right,left,panels:s.panels.map(p=>({refs:p.refs,names:p.names,lanes:p.lanes,arrow:p.arrow}))});
  for(const p of drawn){const c=at(p.off);board(c,p.w,p.h,bottom+p.h/2,s,p.tex);for(const o of [-p.w*.3,p.w*.3]){const q=at(p.off+o);member(A(q,bottom+.1,.1),A(q,bottom+p.h-.1,.1),.08);}}
 }
 // Small reflector posts beside mapped ramps; not claimed as surveyed.
 for(const s of plan.delineators||[]){
  const g=ground(s.x,s.y);if(!Number.isFinite(g))continue;
  member(V(s.x,s.y,g),V(s.x,s.y,g+1.12),.065,.065);
  reflectors.push({p:V(s.x-s.dx*.04,s.y-s.dy*.04,g+1.04),angle:Math.atan2(-s.dx,s.dy),yellow:s.side>0});
 }
 // Cobra-head lights: tapered pole, curved arm over the road, flat LED head.
 const glow=[];for(const s of plan.lights){const g0=ground(s.x,s.y);if(!Number.isFinite(g0))continue;const T=(o,z)=>V(s.x-s.dy*o,s.y+s.dx*o,z);feet.push({at:T(0,g0+.12),w:.6});member(T(0,g0),T(0,g0+5.2),.19);member(T(0,g0+5.2),T(0,g0+10.4),.14);member(T(0,g0+10.4),T(1.1,g0+11.05),.085);member(T(1.1,g0+11.05),T(2.6,g0+11.25),.075);member(T(2.45,g0+11.22),T(3.25,g0+11.22),.30,.11);lenses.push(T(2.88,g0+11.155));glow.push({x:s.x-s.dy*2.9,y:s.y+s.dx*2.9,ground:g0,head:11.1,cobra:true});}
 for(const text of new Set(plan.markers.map(m=>m.text))){const list=plan.markers.filter(m=>m.text===text&&Number.isFinite(ground(m.x,m.y))),geo=new THREE.PlaneGeometry(.26,.62),im=new THREE.InstancedMesh(geo,markerTexture(text),list.length),Q=new THREE.Quaternion(),E=new THREE.Euler();list.forEach((m,i)=>{const z=ground(m.x,m.y);member(V(m.x,m.y,z),V(m.x,m.y,z+1.75),.05,.03);im.setMatrixAt(i,new THREE.Matrix4().compose(V(m.x-m.dx*.03,m.y-m.dy*.03,z+1.42),Q.setFromEuler(E.set(0,Math.atan2(-m.dx,m.dy),0)),new THREE.Vector3(1,1,1)));});im.computeBoundingSphere();group.add(im);disposables.push(geo);}
 const up=new THREE.Vector3(0,1,0),M=new THREE.Matrix4(),q=new THREE.Quaternion();
 if(members.length){const geo=new THREE.BoxGeometry(1,1,1),m=new THREE.InstancedMesh(geo,steelMat,members.length);members.forEach(({a,b,w,d},i)=>{const v=b.clone().sub(a);const D=v.clone().normalize();if(Math.abs(D.y)<.96){const X=new THREE.Vector3().crossVectors(up,D).normalize();q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,D,new THREE.Vector3().crossVectors(X,D)));}else q.setFromUnitVectors(up,D);M.compose(a.clone().add(b).multiplyScalar(.5),q,new THREE.Vector3(w,v.length(),d));m.setMatrixAt(i,M);});m.computeBoundingSphere();m.castShadow=!low;group.add(m);disposables.push(geo);}
 if(feet.length){const geo=new THREE.BoxGeometry(1,.14,1),m=new THREE.InstancedMesh(geo,concreteMat,feet.length);feet.forEach(({at,w},i)=>{M.makeScale(w,1,w);M.setPosition(at);m.setMatrixAt(i,M);});m.computeBoundingSphere();group.add(m);disposables.push(geo);}
 if(lenses.length){const geo=new THREE.BoxGeometry(.5,.03,.24),m=new THREE.InstancedMesh(geo,lensMat,lenses.length);lenses.forEach((p,i)=>{M.makeTranslation(p.x,p.y,p.z);m.setMatrixAt(i,M);});m.computeBoundingSphere();group.add(m);disposables.push(geo);}
 if(reflectors.length){
  const geo=new THREE.PlaneGeometry(.10,.17),im=new THREE.InstancedMesh(geo,lensMat,reflectors.length),e=new THREE.Euler();
  reflectors.forEach((r,i)=>{M.compose(r.p,q.setFromEuler(e.set(0,r.angle,0)),new THREE.Vector3(1,1,1));im.setMatrixAt(i,M);im.setColorAt(i,new THREE.Color(r.yellow?0xdba52d:0xf1f4ec));});
  group.userData.rocHighway.reflectors=reflectors.length;im.name='highway-ramp-reflectors';im.computeBoundingSphere();group.add(im);disposables.push(geo);
 }
 return {group,disposables,plan,glow};
}
