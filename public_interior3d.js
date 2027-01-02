import {RIVERSIDE as R,localRiverside,insideRiverside,riversideBlocked,rooms,stands} from './public_interior.mjs';
// Structure is permanently mounted in the outdoor scene; streamed façade remains
// the source of truth for opening. No teleports, camera swap or overlay.
export function mountRiverside(T,scene,ready){
 const g=new T.Group();g.name='Riverside public exhibit hall';g.position.set(R.x,R.base,-R.y);g.rotation.y=R.angle;scene.add(g);g.visible=false;
 const materials={},batches={};
 function box(color,x,y,h,w,d,t,emissive=false){
   const key=color+(emissive?'lit':'');materials[key]||=new T.MeshStandardMaterial({color,roughness:.79,metalness:0,emissive:color,emissiveIntensity:emissive?.8:.065});
   (batches[key]||=[]).push([x,h,-y,w,t,d]);
 }
 const ivory=0xdad3c7,stone=0x989691,black=0x333a3d,trim=0x9d805b,blue=0x284b59;
 for(const [a,b,c,d] of rooms){box(stone,(a+b)/2,(c+d)/2,.13,b-a,d-c,.16);}
 for(const [a,b,c,d] of rooms.slice(0,2)){box(ivory,(a+b)/2,(c+d)/2,7.2,b-a,d-c,.18);}
 function wall(x,y,w,d){box(ivory,x,y,3.7,w,d,7);box(trim,x,y,.26,w+.04,d+.04,.22);}
 wall(9,96,.16,38);wall(44,96,.16,38);wall(26.5,77,35,.16);
 wall(13.5,115,9,.16);wall(40,115,8,.16);wall(18,117,.16,4);wall(36,117,.16,4);
 wall(22.31,119.34,8.62,.14);wall(32.1,119.34,7.8,.14);
 // Bronze and acoustic-panel rhythm, recessed floor guides and broad expo carpet.
 box(0x777b77,26.5,96,.213,17,37,.008);
 box(0x445761,27.4,96,.221,4.4,37,.016);
 box(0x445761,27.4,117,.221,4.4,4.45,.016);
 for(const x of [9.10,43.90])for(let y=79;y<114;y+=4){
   box(0xe8e2d9,x,y,2.8,.10,3.5,4.9);
   box(0xb6b4ac,x<20?x+.06:x-.06,y,5.7,.14,.20,2.5);
 }
 box(black,27,114.92,6.45,18,.24,.42);
 box(trim,27,114.76,6.21,18,.1,.08);
 // Public trade-show fixtures, wide unobstructed central aisle; no copied graphics.
 for(const [index,[a,b,c,d]] of stands.entries()){
   const palette=[0x285b71,0x68614c,0x49635a,0x784b49];
   const booth=palette[index%palette.length];
   box(booth,(a+b)/2,(c+d)/2,.25,b-a,d-c,.10);
   box(booth,(a+b)/2,c+.25,1.34,b-a-.2,.18,2.25);
   for(const x of [a+.2,b-.2])box(0xc4c7c5,x,c+.35,1.36,.09,.14,2.65);
   box(0xd6d5ce,(a+b)/2,c+.35,2.6,b-a-.15,.3,.10);
   box(0xf4ecdf,(a+b)/2,c+.35,2.42,b-a-.7,.22,.055,true);
   box(booth,a+.3,c+2,1.14,.25,2.9,1.82);
   box(ivory,(a+b)/2,c+1.7,.72,b-a-1,.8,1.02);
   box(trim,(a+b)/2,c+1.7,1.28,b-a-.8,.90,.12);
   box(black,a+1.3,c+1.55,1.65,.68,.10,.48);
   box(0xe4eceb,a+1.3,c+1.49,1.65,.59,.012,.39,true);
   for(let k=0;k<3;k++)box(0xe7dbc4,b-1.15,c+1.6+k*.13,1.36,.34,.11,.024);
   box(0xb4b8b7,b-.55,d-.55,.44,.65,.7,.10);
   box(0xb4b8b7,b-.55,d-.3,.77,.65,.09,.63);
   box(black,b-.55,d-.55,.20,.15,.15,.4);
 }
 for(let y=80;y<114;y+=5){
   box(black,26.5,y,6.85,34,.24,.25);
   for(const x of [14,22,31,39])box(0xfff1d7,x,y,6.66,3,.45,.08,true);
 }
 for(let y=80;y<114;y+=4)box(0xaea9a0,26.5,y,.217,17,.045,.012);
 for(let x=18.5;x<36;x+=2.3)box(0xfff2d9,x,117,6.85,.9,.65,.12,true);
 // Single original sign atlas; texture is generated offline at runtime, not
 // sourced branding or footage. Shared material and capped booth sign draws.
 if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
   const ctx=canvas.getContext('2d'),labels=['ROC EXPO / LOCAL SHOWCASE','LAKE EFFECT / DESIGN','FINGER LAKES / MAKERS','BRIGHT SMILE / DENTAL','RIVERSIDE / EXHIBITION HALL'];
   for(let i=0;i<labels.length;i++){ctx.fillStyle=i===4?'#32454b':['#275774','#6c664d','#42675e','#704d45'][i];ctx.fillRect(0,i*96,512,96);ctx.fillStyle='#e9e4d7';ctx.font='bold 26px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(labels[i],256,i*96+48);}
   const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshStandardMaterial({map:tex,emissive:0xb2aaa0,emissiveIntensity:.08,roughness:.76,side:T.DoubleSide});
   function sign(x,v,h,w,d,row){
     const geo=new T.PlaneGeometry(w,d),uv=geo.attributes.uv;
     for(let i=0;i<uv.count;i++)uv.setY(i,1-(row*96+(1-uv.getY(i))*96)/512);
     const m=new T.Mesh(geo,mat);m.position.set(x,h,-v);m.rotation.y=Math.PI;g.add(m);
   }
   stands.forEach(([a,b,c,d],i)=>sign((a+b)/2,c+.36,2.04,b-a-.7,.55,i%4));
   sign(27,115.10,4.9,8.4,1.0,4);
 }
 const matrix=new T.Matrix4();
 for(const [key,items] of Object.entries(batches)){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),materials[key],items.length);
   items.forEach(([x,y,z,w,h,d],i)=>{matrix.makeScale(w,h,d);matrix.setPosition(x,y,z);mesh.setMatrixAt(i,matrix);});
   mesh.receiveShadow=true;g.add(mesh);
 }
 const shell=(x,y)=>Math.hypot(x-R.x,y-R.y)<170;
 const inside=(x,y,z)=>{if(!ready()||!shell(x,y)||!Number.isFinite(z)||z<R.floor-2||z>R.floor+7)return null;const [u,v]=localRiverside(x,y);return insideRiverside(u,v)?R.floor:null;};
 return {group:g,height:inside,hit(x,y,z){if(!ready()||!shell(x,y)||z<R.base-.1||z>R.floor+7)return null;const [u,v]=localRiverside(x,y);if(u<8||u>45||v<76||v>123)return null;return riversideBlocked(u,v,.36);},
 tick(camera,me){g.visible=ready()&&Math.hypot(me.x-R.x,me.y-R.y)<190;},ready};
}

// LiDAR ground remains unchanged for all elevation and collision calculations.
// Only the normally concealed base terrain fragments *inside* the authored
// room are masked, to prevent a raised terrain bank poking through the slab.
// Not applied to road, sidewalk, vegetation or neighbouring street materials.
function maskRoomGround(material,keySuffix,origin,angle,mask){
 const old=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(sh,renderer){
   old?.call(this,sh,renderer);
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 rocPublicRoomXZ;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nrocPublicRoomXZ=(modelMatrix*vec4(position,1.0)).xz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 rocPublicRoomXZ;')
     .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
       vec2 rd=vec2(rocPublicRoomXZ.x-(${origin[0]}),-rocPublicRoomXZ.y-(${origin[1]}));
       vec2 ru=vec2(dot(rd,vec2(${Math.cos(angle)},${Math.sin(angle)})),dot(rd,vec2(-${Math.sin(angle)},${Math.cos(angle)})));
       if(${mask})discard;
     `);
 };
 material.customProgramCacheKey=()=>key+keySuffix;
 material.needsUpdate=true;
 return material;
}

export function maskRiversideGround(m){return maskRoomGround(m,'-riverside-room-mask-v1',[R.x,R.y],R.angle,'(ru.x>=9.&&ru.x<=44.&&ru.y>=77.&&ru.y<=115.)||(ru.x>=18.&&ru.x<=36.&&ru.y>=115.&&ru.y<=119.34)||(ru.x>=26.62&&ru.x<=28.20&&ru.y>=119.34&&ru.y<=120.9)');}
export function maskDepotGround(m){return maskRoomGround(m,'-rsf-room-mask-v1',[-90.31,1996.07],64.6194*Math.PI/180,'ru.x>=9.9&&ru.x<=27.9&&ru.y>=1.3&&ru.y<=18.82');}
