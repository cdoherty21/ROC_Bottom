// Visual-only interstate dressing. Two batched surface draws per chunk and a
// modest number of tagged representative signs. No physics or routing hooks.
import * as THREE from '/vendor/three.module.min.js';
import {planHighwayVisuals} from '/highway_visual_core.mjs';
let wearMat,rumbleMat,paintMat,steelMat,concreteMat;
const palette={salt:new THREE.Color('#a49d89'),wheel:new THREE.Color('#494743'),seam:new THREE.Color('#292a28'),patch:new THREE.Color('#3b3b39'),yellow:new THREE.Color('#dfb746'),white:new THREE.Color('#f0eee7')};
function texture(kind){
 const width=32,height=16,data=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,edge=Math.sin(Math.PI*y/(height-1))**.66;
  if(kind==='wear'){data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*edge*(.75+.25*Math.sin(x*.41)**2));}
  else if(kind==='rumble'){
   const groove=x>10&&x<22,lip=x===10||x===22,c=groove?63:lip?137:102;
   data[i]=c;data[i+1]=c-2;data[i+2]=c-5;data[i+3]=Math.round(255*edge*(groove?.68:lip?.36:.06));
  }else{
   // Representative concrete staining, repeating macro/pore texture.
   const stain=.965+.014*Math.sin(x*.41)+.01*Math.cos(x*.96+y*.1)+.011*Math.cos(y*.59+x*.14);
   const c=Math.round(255*stain);data[i]=c;data[i+1]=c-3;data[i+2]=c-8;data[i+3]=255;
  }
 }
 const t=new THREE.DataTexture(data,width,height);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.wrapT=kind==='barrier'?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
export function weatherHighwayBarrier(material){
 // Existing barrier UVs span each section; apply subtle visual-only mottling
 // without changing its geometry, collider or the measured road material.
 if(!material?.map){material.map=texture('barrier');material.needsUpdate=true;}return material;
}
function materials(){
 wearMat??=new THREE.MeshStandardMaterial({color:0xffffff,map:texture('wear'),vertexColors:true,transparent:true,depthWrite:false,roughness:.97,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 rumbleMat??=new THREE.MeshStandardMaterial({map:texture('rumble'),color:0xffffff,transparent:true,depthWrite:false,roughness:.92,opacity:.7,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 paintMat??=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.88,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 steelMat??=new THREE.MeshStandardMaterial({color:0x929697,roughness:.52,metalness:.55});
 concreteMat??=new THREE.MeshStandardMaterial({color:0xaea79a,roughness:.88});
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
function panelTexture(sign){
 const c=document.createElement('canvas');c.width=sign.kind==='route'?256:512;c.height=256;const g=c.getContext('2d'),W=c.width,H=c.height;
 g.fillStyle='#154e38';g.fillRect(0,0,W,H);g.strokeStyle='#eef0e8';g.lineWidth=4;g.strokeRect(6,6,W-12,H-12);g.fillStyle='#f1f1e9';g.textAlign='center';g.textBaseline='middle';
 if(sign.kind==='route'){
  const {label}=sign;shield(g,label,44,27,168,label.direction?165:201);
  if(label.direction){g.fillStyle='#f1f1e9';fit(g,label.direction,W/2,H-29,W-22,34);}
 }else{
  const {label}=sign;g.fillStyle='#e9eee5';g.fillRect(W-144,11,130,45);g.fillStyle='#174834';fit(g,'EXIT '+label.exit,W-79,33,123,26);
  let y=66;g.fillStyle='#eff4eb';const refs=label.refs.join('  ·  ');
  if(refs){fit(g,refs,W/2,y,W-35,43);y+=48;}
  for(const n of label.names){fit(g,n,W/2,y,W-38,label.names.length>1?39:48);y+=48;}
  // The OSM destination tags do not specify the exact depicted lane arrow.
  // Leave it blank rather than manufacture a real-world lane instruction.
 }
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
export function buildHighwayVisuals({features,bounds,onRoad,safeSupport,ground,low=false}){
 const plan=planHighwayVisuals(features,bounds,{onRoad,safeSupport,low});const group=new THREE.Group(),disposables=[];group.name='highway-visual-dressing';
 if(!plan.wear.length&&!plan.rumble.length&&!plan.markings.length&&!plan.signs.length)return {group,disposables,plan};
 materials();
 for(const [list,mat,kind,paint] of [[plan.wear,wearMat,false],[plan.rumble,rumbleMat,true],[plan.markings,paintMat,false,true]]){
  const geo=surface(list,ground,kind,paint);if(!geo)continue;const m=new THREE.Mesh(geo,mat);m.renderOrder=-4;m.castShadow=false;m.receiveShadow=true;group.add(m);disposables.push(geo);
 }
 const members=[],feet=[];
 const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
 const member=(a,b,w,d=w)=>{if(a.distanceTo(b)>.01)members.push({a,b,w,d});};
 for(const s of plan.signs){
  const base=ground(s.x,s.y)+.16;const rg=ground(...s.right),lg=s.left?ground(...s.left):null;
  if(!Number.isFinite(base)||!Number.isFinite(rg)||Math.abs(base-rg)>2.7||(s.left&&(!Number.isFinite(lg)||Math.abs(base-lg)>2.7)))continue;
  const route=s.kind==='route',bottom=route?rg+2.03:base+5.65,width=route?1.15:4.25,height=route?1.12:2.1,top=bottom+height+.2;
  const p=route?s.right:[s.x+s.dy*Math.min(s.half*.50,2.1),s.y-s.dx*Math.min(s.half*.50,2.1)];
  const upper=V(...s.right,top);member(V(...s.right,rg),upper,route?.095:.23,route?.08:.25);
  feet.push({at:V(...s.right,rg+.07),w:route?.24:.53});
  if(!route){
   const end=s.left||[p[0]-s.dy*(width/2+.1),p[1]+s.dx*(width/2+.1)];
   const other=V(...end,top);member(upper,other,.23,.28);member(V(...s.right,top-.48),V(...end,top-.48),.14,.18);
   if(s.left){member(V(...s.left,lg),other,.23,.25);feet.push({at:V(...s.left,lg+.07),w:.53});}
   if(!low){const span=upper.distanceTo(other),count=Math.min(12,Math.ceil(span/1.4));for(let i=0;i<count;i++){const a=upper.clone().lerp(other,i/count),b=upper.clone().lerp(other,(i+1)/count);a.y-=.48;member(a,b,.06,.07);}}
  }
  const tex=panelTexture(s),mat=new THREE.MeshStandardMaterial({map:tex,color:0xffffff,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.11,roughness:.68,metalness:.01});
  const geo=new THREE.PlaneGeometry(width,height),panel=new THREE.Mesh(geo,mat);panel.position.copy(V(...p,bottom+height/2));panel.rotation.y=Math.atan2(-s.dx,s.dy);panel.receiveShadow=!low;panel.castShadow=false;group.add(panel);disposables.push(geo,mat,tex);
  // Thin aluminium board backing, visible from the opposite carriageway.
  const backingGeo=new THREE.BoxGeometry(width,height,.06),backing=new THREE.Mesh(backingGeo,steelMat);
  backing.position.copy(panel.position).add(new THREE.Vector3(s.dx,0,-s.dy).multiplyScalar(.041));backing.rotation.y=panel.rotation.y;group.add(backing);disposables.push(backingGeo);
 }
 const up=new THREE.Vector3(0,1,0),M=new THREE.Matrix4(),q=new THREE.Quaternion();
 if(members.length){const geo=new THREE.BoxGeometry(1,1,1),m=new THREE.InstancedMesh(geo,steelMat,members.length);members.forEach(({a,b,w,d},i)=>{const v=b.clone().sub(a);q.setFromUnitVectors(up,v.clone().normalize());M.compose(a.clone().add(b).multiplyScalar(.5),q,new THREE.Vector3(w,v.length(),d));m.setMatrixAt(i,M);});m.computeBoundingSphere();m.castShadow=!low;group.add(m);disposables.push(geo);}
 if(feet.length){const geo=new THREE.BoxGeometry(1,.14,1),m=new THREE.InstancedMesh(geo,concreteMat,feet.length);feet.forEach(({at,w},i)=>{M.makeScale(w,1,w);M.setPosition(at);m.setMatrixAt(i,M);});m.computeBoundingSphere();group.add(m);disposables.push(geo);}
 return {group,disposables,plan};
}
