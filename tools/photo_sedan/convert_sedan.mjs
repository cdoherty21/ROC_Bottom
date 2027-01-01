import fs from 'node:fs';
import crypto from 'node:crypto';
import {MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
await Promise.all([MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const srcFront=1.475,srcRear=-1.355,srcHalf=2.423945,sz=2.445,front=1.475,rear=-1.35;
const zmap=z=>z>srcFront?front+(z-srcFront)*(sz-front)/(srcHalf-srcFront):z<srcRear?rear+(z-srcRear)*(-sz-rear)/(-2.487-srcRear):rear+(z-srcRear)*(front-rear)/(srcFront-srcRear);
const posMap=([x,y,z])=>[x*Math.min(1,1.84/1.84),y*(1.445/1.45),zmap(z)];
const qrot=(v,q)=>{const [x,y,z,w]=q,[a,b,c]=v,tx=2*(y*c-z*b),ty=2*(z*a-x*c),tz=2*(x*b-y*a);return[a+w*tx+y*tz-z*ty,b+w*ty+z*tx-x*tz,c+w*tz+x*ty-y*tx]};
const normalize=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
const qnorm=n=>Math.max(-127,Math.min(127,Math.round(n*127)));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const enc=(typed)=>Buffer.from(typed.buffer,typed.byteOffset,typed.byteLength).toString('base64');
function readGLB(file,selection="all"){
 const b=fs.readFileSync(file),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),buf=b.subarray(28+n);
 const views=j.bufferViews.map(v=>{const ext=v.extensions?.EXT_meshopt_compression;if(!ext)return buf.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);const out=new Uint8Array(ext.count*ext.byteStride);MeshoptDecoder.decodeGltfBuffer(out,ext.count,ext.byteStride,buf.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter||'NONE');return out;});
 const attrs=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],data=views[a.bufferView],dv=new DataView(data.buffer,data.byteOffset,data.byteLength),components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],bytes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[a.componentType],get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType],stride=v.byteStride||components*bytes,out=new Float32Array(a.count*components);for(let k=0;k<a.count;k++)for(let c=0;c<components;c++){let x=dv[get]((a.byteOffset||0)+k*stride+c*bytes,true);if(a.normalized){const div={5120:127,5121:255,5122:32767,5123:65535}[a.componentType];x=Math.max(-1,x/div);}out[k*components+c]=x;}return out};
 const group=new Map(),stats={},allBounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 function put(role,door,positions,normals,uvs,colors,indices){
  const key=role+'|'+(door?1:0),g=group.get(key)||{role,door,p:[],n:[],uv:[],c:[],i:[]};group.set(key,g);const base=g.p.length/3,remap=new Map();
  for(const idx of indices){let k=remap.get(idx);if(k===undefined){k=base+remap.size;remap.set(idx,k);const p=positions.subarray(idx*3,idx*3+3);for(let a=0;a<3;a++){g.p.push(Math.round(p[a]*4096));g.n.push(qnorm(normals[idx*3+a]));g.c.push(Math.round(clamp(colors[a],0,1)*255));allBounds.min[a]=Math.min(allBounds.min[a],p[a]);allBounds.max[a]=Math.max(allBounds.max[a],p[a]);}g.uv.push(Math.round(clamp(uvs[idx*2],0,1)*65535),Math.round(clamp(uvs[idx*2+1],0,1)*65535));}g.i.push(k);}
 }
 function walk(i,path=[],ptransform=p=>p,ntransform=n=>n){
  const node=j.nodes[i],name=node.name||'',next=path.concat(name),t=node.translation||[0,0,0],q=node.rotation||[0,0,0,1],s=node.scale||[1,1,1],pt=p=>ptransform(qrot(p.map((x,k)=>x*s[k]),q).map((x,k)=>x+t[k])),nt=n=>normalize(ntransform(qrot(n.map((x,k)=>x/s[k]),q)));
  // Source wheels omitted here; they remain separately animated at exact game contact centers.
  const wheel=next.includes('wheel_FL');if(next.some(n=>/^caliper_/.test(n)||/^wheel_(FR|RL|RR)$/.test(n)||/^steer_FR$/.test(n)))return;
  if(node.mesh!==undefined && (selection==='cabin'?['interior','steering_wheel_mesh'].includes(name):!(file.includes('lod1')&&['interior','steering_wheel_mesh'].includes(name))))for(const p of j.meshes[node.mesh].primitives){
   let m=j.materials[p.material],mat=m.name||'',source=attrs(p.attributes.POSITION),ns=attrs(p.attributes.NORMAL),ps=new Float32Array(source.length),nr=new Float32Array(ns.length),uv=new Float32Array(source.length/3*2),colors=m.pbrMetallicRoughness?.baseColorFactor?.slice(0,3)||[1,1,1];
   let role=mat.startsWith('paint')?'paint':mat==='glass'||mat==='backlight'?'photoWindow':mat==='plate'?'plate':/^(leather|fabric|interior|belt|screen)$/.test(mat)?'interior':/chrome|mirror_glass|reflector|projector/.test(mat)?'metal':/lens_red/.test(mat)?'photoTail':mat==='lens'&&name.startsWith('headlamp_lens')?'photoHead':mat==='light_front'?'head':/light_rear|lamp_red|backlight/.test(mat)?'tail':/gloss|lamp_amber|lamp_housing/.test(mat)?'gloss':'trim';
   if(name==='grille_slats')role='photoGrille';if(wheel)role=mat==='tire'?'wheelTrim':mat==='rim_paint'?'wheelGloss':'wheelMetal';
   if(role==='interior')colors=colors.map(c=>Math.max(.025,c*.8+.025));
   if(wheel&&role==='wheelMetal')colors=colors.map(c=>c*.36);if(wheel&&role==='wheelGloss')colors=colors.map(c=>c*.6);
   if(role==='interior'&&['bonnet_body','boot_body'].includes(name))continue;
   if(name==='headlamp_internals')continue;
   if(/tail/.test(role)&&role==='tail')colors=[.45,.015,.015];
   for(let k=0;k<source.length;k+=3){const raw=pt(Array.from(source.subarray(k,k+3))),p=wheel?[(raw[0]-.795)*.235/.24,(raw[1]-.334)*.343/.334,(raw[2]-1.475)*.343/.334]:posMap(raw),n=nt(Array.from(ns.subarray(k,k+3)));if(selection==='cabin'&&name==='steering_wheel_mesh')p[2]+=.40;ps.set(p,k);nr.set(n,k);}
   const bounds=[Infinity,Infinity,-Infinity,-Infinity];for(let k=0;k<ps.length;k+=3){const x=Math.abs(ps[k]),y=ps[k+1];bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);}
   for(let k=0;k<ps.length;k+=3){const x=ps[k],y=ps[k+1];let u=(Math.abs(x)-bounds[0])/(bounds[2]-bounds[0]||1),v=(y-bounds[1])/(bounds[3]-bounds[1]||1);if(role==='photoHead')u=1-u;if(role==='photoGrille'){u=(x+.9)/1.8;v=(y-.15)/.8;}if(role==='plate'){const maxX=bounds[2];u=(x+maxX)/(2*maxX||1);if(ps[k+2]<0)u=1-u;v=(y-bounds[1])/(bounds[3]-bounds[1]||1);}uv.set([u,v],k/3*2);}
   let indices=new Uint32Array(attrs(p.indices));
   const near=!file.includes('lod2'),before=indices.length/3;
   if(near&&indices.length>180){const ratio=selection==='cabin'?.72:wheel?.62:role==='paint'?.70:role==='interior'?.40:role==='photoGrille'?.28:role==='photoHead'||role==='photoTail'?.60:role==='photoWindow'?.80:.42;const target=Math.max(36,Math.floor(indices.length*ratio/3)*3);const [si,err]=MeshoptSimplifier.simplifyWithAttributes(indices,ps,3,nr,3,[.12,.12,.12],null,target,wheel?.006:role==='paint'?.008:.014,['ErrorAbsolute']);if(si.length>0)indices=si;}
   // Actual door FL node, not a guessed clipping plane; +X is original driver side.
   const door=near&&next.includes('door_FL');
   put(role,door,ps,nr,uv,colors,indices);const st=stats[role]||[0,0];st[0]+=before;st[1]+=indices.length/3;stats[role]=st;
  }
  for(const c of node.children||[])walk(c,next,pt,nt);
 }
 for(const i of j.scenes[j.scene||0].nodes)walk(i);
 const parts=[...group.values()].map(g=>{if(g.p.length/3>65535)throw Error('index capacity');return {r:g.role,d:g.door?1:0,v:g.p.length/3,p:enc(Int16Array.from(g.p)),n:enc(Int8Array.from(g.n)),u:enc(Uint16Array.from(g.uv)),c:enc(Uint8Array.from(g.c)),i:enc(Uint16Array.from(g.i)),t:g.i.length/3}});
 console.log(file,'bounds',allBounds,'stats',stats,'triangles',parts.reduce((s,p)=>s+p.t,0));return parts;
}
const near=[...readGLB('sedan-lod1.glb'),...readGLB('sedan-lod0.glb','cabin')],far=readGLB('sedan-lod2.glb');
fs.writeFileSync('work/photo_sedan_data.mjs','// Derived from CC0 tevy Family Sedan v1, offline meshopt decompression and constrained simplification; no runtime decoder required.\nexport const PHOTO_SEDAN_DATA='+JSON.stringify({near,far})+';\n');
