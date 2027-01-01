// CC0 modular 3D sedan source, independently derived photographic materials.
// Quantized offline geometry decoded only when this exact sedan is requested.
import {PHOTO_SEDAN_DATA,PHOTO_SEDAN_TEXTURES} from './photo_sedan_data.mjs';
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ints=(s,C)=>{const b=bytes(s);return new C(b.buffer);};
export {PHOTO_SEDAN_TEXTURES};
export const photoSedanEnabled=name=>name==='sedanM';
export function decodePhotoSedan(far=false,wheel=false,side=1){
 const parts=PHOTO_SEDAN_DATA[far?'far':'near'].filter(p=>p.r.startsWith('wheel')===wheel);
 const out=[];
 for(const p of parts){
  const xyz=ints(p.p,Int16Array),norm=ints(p.n,Int8Array),u=ints(p.u,Uint16Array),c=bytes(p.c),index=ints(p.i,Uint16Array);
  const position=new Float32Array(xyz.length),normal=new Float32Array(norm.length),uv=new Float32Array(u.length),color=new Float32Array(c.length);
  for(let k=0;k<position.length;k++){position[k]=xyz[k]/4096;normal[k]=norm[k]/127;color[k]=c[k]/255;if(wheel&&k%3===0&&side<0){position[k]*=-1;normal[k]*=-1;}}
  for(let k=0;k<uv.length;k++)uv[k]=u[k]/65535;
  if(wheel&&side<0)for(let k=0;k<index.length;k+=3){const t=index[k+1];index[k+1]=index[k+2];index[k+2]=t;}
  const role=wheel?{wheelTrim:'trim',wheelGloss:'gloss',wheelMetal:'metal'}[p.r]:p.r;
  out.push({role,door:!!p.d,position,normal,uv,color,index,triangles:p.t});
 }
 // Merge exact compatible role/door groups, preserving packed normal and UV
 // data. Selective full-cabin geometry does not add avoidable draw calls.
 const groups=new Map();for(const p of out){const key=p.role+':'+p.door;const a=groups.get(key)||[];a.push(p);groups.set(key,a);}
 return [...groups.values()].map(a=>{
   if(a.length===1)return a[0];const n=a.reduce((s,p)=>s+p.position.length/3,0),triangles=a.reduce((s,p)=>s+p.triangles,0);
   const p={role:a[0].role,door:a[0].door,position:new Float32Array(n*3),normal:new Float32Array(n*3),uv:new Float32Array(n*2),color:new Float32Array(n*3),index:new (n>65535?Uint32Array:Uint16Array)(triangles*3),triangles};
   let v=0,i=0;for(const q of a){p.position.set(q.position,v*3);p.normal.set(q.normal,v*3);p.uv.set(q.uv,v*2);p.color.set(q.color,v*3);for(const j of q.index)p.index[i++]=j+v;v+=q.position.length/3;}return p;
 });
}
