import {RIVERSIDE as R,localRiverside,insideRiverside,riversideBlocked,rooms,stands} from './public_interior.mjs';
// Structure is permanently mounted in the outdoor scene; streamed façade remains
// the source of truth for opening. No teleports, camera swap or overlay.
export function mountRiverside(T,scene,ready){
 const g=new T.Group();g.name='Riverside public exhibit hall';g.position.set(R.x,R.base,-R.y);g.rotation.y=R.angle;scene.add(g);g.visible=false;
 const materials={},batches={};
 function box(color,x,y,h,w,d,t,emissive=false){
   const key=color+(emissive?'lit':'');materials[key]||=new T.MeshStandardMaterial({color,roughness:.79,metalness:0,emissive:emissive?color:0,emissiveIntensity:emissive?.8:0});
   (batches[key]||=[]).push([x,h,-y,w,t,d]);
 }
 const ivory=0xdad3c7,stone=0x989691,black=0x333a3d,trim=0x9d805b,blue=0x284b59;
 for(const [a,b,c,d] of rooms){box(stone,(a+b)/2,(c+d)/2,.13,b-a,d-c,.16);}
 for(const [a,b,c,d] of rooms.slice(0,2)){box(ivory,(a+b)/2,(c+d)/2,7.2,b-a,d-c,.18);}
 function wall(x,y,w,d){box(ivory,x,y,3.7,w,d,7);box(trim,x,y,.26,w+.04,d+.04,.22);}
 wall(9,96,.16,38);wall(44,96,.16,38);wall(26.5,77,35,.16);
 wall(13.5,115,9,.16);wall(40,115,8,.16);wall(18,117,.16,4);wall(36,117,.16,4);
 wall(22.31,119.34,8.62,.14);wall(32.1,119.34,7.8,.14);
 // Public trade-show fixtures, wide unobstructed central aisle; no copied graphics.
 for(const [a,b,c,d] of stands){
   box(blue,(a+b)/2,(c+d)/2,.25,b-a,d-c,.10);
   box(black,(a+b)/2,c+.25,1.34,b-a-.2,.18,2.25);
   box(ivory,(a+b)/2,c+1.7,.72,b-a-1,.8,1.02);
   box(trim,(a+b)/2,c+1.7,1.28,b-a-.8,.90,.12);
 }
 for(let y=80;y<114;y+=5){
   box(black,26.5,y,6.85,34,.24,.25);
   for(const x of [14,22,31,39])box(0xfff1d7,x,y,6.66,3,.45,.08,true);
 }
 for(let y=80;y<114;y+=4)box(0xaea9a0,26.5,y,.217,17,.045,.012);
 for(let x=18.5;x<36;x+=2.3)box(0xfff2d9,x,117,6.85,.9,.65,.12,true);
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
export function maskRiversideGround(material){
 const old=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=function(sh,renderer){
   old?.call(this,sh,renderer);
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 rocPublicRoomXZ;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nrocPublicRoomXZ=(modelMatrix*vec4(position,1.0)).xz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 rocPublicRoomXZ;')
     .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
       vec2 rd=vec2(rocPublicRoomXZ.x+1061.3,-rocPublicRoomXZ.y-274.);
       vec2 ru=vec2(dot(rd,vec2(${Math.cos(R.angle)},${Math.sin(R.angle)})),dot(rd,vec2(-${Math.sin(R.angle)},${Math.cos(R.angle)})));
       if((ru.x>=9.&&ru.x<=44.&&ru.y>=77.&&ru.y<=115.)||
          (ru.x>=18.&&ru.x<=36.&&ru.y>=115.&&ru.y<=119.34)||
          (ru.x>=26.62&&ru.x<=28.20&&ru.y>=119.34&&ru.y<=120.9))discard;
     `);
 };
 material.customProgramCacheKey=()=>key+'-riverside-room-mask-v1';
 material.needsUpdate=true;
 return material;
}
