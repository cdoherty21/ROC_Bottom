// Copyright-free, hand-authored ROC civic fleet. Local axes: +Z nose, +Y up.
// Original section drawings use public commercial-vehicle descriptions as
// dimensional/style references; no real badges, photos, scans or imported meshes.
// Each body stays on the existing service-class physics envelope and axle layout.
import * as THREE from '/vendor/three.module.min.js';
import {serviceVisualPose} from '/traffic_motion.mjs';

export const HANDCRAFTED_CIVIC_ROLES=Object.freeze(['school','mail','utility','ambulance']);
const materialCache=new Map(),geoCache=new Map(),bodyCache=new Map(),labelCache=new Map();
const COLORS={black:0x20252a,rubber:0x1b1d20,trim:0x34383b,steel:0x747b80,alloy:0x939c9f,glass:0x465c68,glassSide:0x354952,seat:0x39454a,amber:0xc48d36,white:0xe9e6d7,red:0x992c2d,blue:0x284b70};
let roughPaint;
function paintMap(){
  if(roughPaint)return roughPaint;
  const size=128,data=new Uint8Array(size*size*4);let n=18439;
  for(let i=0;i<size*size;i++){n=(n*16807)%2147483647;const v=208+(n%37);data.set([v,v,v,255],i*4);}
  roughPaint=new THREE.DataTexture(data,size,size);roughPaint.wrapS=roughPaint.wrapT=THREE.RepeatWrapping;roughPaint.needsUpdate=true;return roughPaint;
}
function mat(c,type='trim'){
  const key=type+':'+c;if(materialCache.has(key))return materialCache.get(key);
  const param=type==='paint'?{roughness:.40,metalness:.22,roughnessMap:paintMap()}:type==='glass'?{roughness:.18,metalness:.28}:type==='metal'?{roughness:.48,metalness:.66}:type==='rubber'?{roughness:.94,metalness:.01}:{roughness:.73,metalness:.08};
  const m=new THREE.MeshStandardMaterial({color:c,...param,side:THREE.DoubleSide});materialCache.set(key,m);return m;
}
function cached(key,make){if(!geoCache.has(key))geoCache.set(key,make());return geoCache.get(key);}
function mesh(parent,geometry,material,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;}
function rounded(w,h,d,r){
  return cached('round:'+w+':'+h+':'+d+':'+r,()=>{
    r=Math.max(.001,Math.min(r,w*.24,h*.24,d*.24));const x=w/2-r,y=h/2-r;
    const s=new THREE.Shape();s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:r,bevelThickness:r,curveSegments:3});g.translate(0,0,-d/2+r);g.computeVertexNormals();return g;
  });
}
function box(parent,w,h,d,x,y,z,c,type='trim',r=0){
  if(Math.min(w,h,d)<=.0001)return null;
  return mesh(parent,r?rounded(w,h,d,r):cached('box:'+w+':'+h+':'+d,()=>new THREE.BoxGeometry(w,h,d)),mat(c,type),x,y,z);
}
function tube(parent,r,a,b,c,type='metal',segments=10){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dy=B.clone().sub(A),len=dy.length();if(len<.0001)return;
  const m=mesh(parent,cached('tube:'+r+':'+len+':'+segments,()=>new THREE.CylinderGeometry(r,r,len,segments)),mat(c,type));m.position.copy(A.add(B).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dy.normalize());return m;
}
function geom(pos,indices,uv){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv||Array(pos.length/3*2).fill(0),2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function quad(parent,points,c,type='trim'){
  const p=points.flat(),g=cached('quad:'+p.join(','),()=>geom(p,[0,1,2,0,2,3],[0,0,1,0,1,1,0,1]));return mesh(parent,g,mat(c,type));
}
// Hand-cut longitudinal section profiles. The twelve-point shoulder and crown
// transitions form real curved metal instead of stacked rectangular blocks.
function loft(parent,sections,c,type='paint'){
  const pos=[],uv=[],idx=[],N=12;
  sections.forEach(([z,w,b,t,round=.11],j)=>{
    const r=Math.min(round,(t-b)*.42,w*.22),q=[
      [-w+r,b],[w-r,b],[w,b+r],[w,t-r],[w-r*.34,t-r*.34],[w-r,t],
      [-w+r,t],[-w+r*.34,t-r*.34],[-w,t-r],[-w,b+r],[-w+r*.4,b+r*.13],[-w+r*.15,b+r*.35]
    ];
    // Remove redundant corner-loop points: the last two points are an inset
    // return along the lower-left edge, preserving a closed, beveled section.
    q[10]=[-w+r*.30,b+r*.20];q[11]=[-w+r*.62,b+r*.045];
    for(let i=0;i<N;i++){pos.push(q[i][0],q[i][1],z);uv.push(i/N,j/(sections.length-1));}
  });
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<N;i++){
    const a=j*N+i,b=j*N+(i+1)%N,c=a+N,d=b+N;idx.push(a,b,d,a,d,c);
  }
  for(let i=1;i<N-1;i++){idx.push(0,i+1,i);const k=(sections.length-1)*N;idx.push(k,k+i,k+i+1);}
  return mesh(parent,cached('loft:'+JSON.stringify(sections),()=>geom(pos,idx,uv)),mat(c,type));
}
function section(parent,z0,z1,w,b,t,c,round=.09,type='paint'){
  const r=Math.min(round,(z1-z0)*.20);return loft(parent,[[z0,w-r*.6,b+r*.2,t-r*.25,r],[z0+r,w,b,t,r],[z1-r,w,b,t,r],[z1,w-r*.6,b+r*.2,t-r*.25,r]],c,type);
}
function panel(parent,side,x,y0,y1,z0,z1,c,type='paint',r=.012){
  return box(parent,.045,y1-y0,z1-z0,side*x,(y0+y1)/2,(z0+z1)/2,c,type,r);
}
function sideWindow(parent,side,x,z0,z1,y0,y1){
  panel(parent,side,x,y0-.035,y1+.035,z0-.026,z1+.026,COLORS.black,'trim',.018);
  panel(parent,side,x+.016,y0,y1,z0,z1,COLORS.glassSide,'glass',.018);
  panel(parent,side,x+.029,y0+.024,y0+.043,z0+.025,z1-.023,COLORS.alloy,'metal');
  // Thin inset window seal, no faux illuminated window.
  panel(parent,side,x+.029,(y0+y1)/2-.011,(y0+y1)/2+.011,z0,z1,COLORS.black);
}
function frontGlass(parent,w,y0,y1,z0,z1){
  quad(parent,[[-w-.045,y0-.035,z0],[w+.045,y0-.035,z0],[w*.92+.04,y1+.035,z1],[-w*.92-.04,y1+.035,z1]],COLORS.black);
  for(const side of [-1,1])quad(parent,[[side*.022,y0+.022,z0+.012],[side*(w-.023),y0+.022,z0+.012],[side*(w*.90-.024),y1-.024,z1+.012],[side*.022,y1-.024,z1+.012]],COLORS.glass,'glass');
  for(const side of [-1,1]){
    const z=z0+.027; tube(parent,.013,[side*.1,y0+.045,z],[side*(w-.1),y0+.25,z-.055],COLORS.black,'trim',8);
    tube(parent,.014,[side*(w-.32),y0+.18,z-.034],[side*(w-.32),y0+.47,z-.10],COLORS.black,'trim',8);
  }
}
function fender(parent,side,x,a,R,c){
  const outer=R+.10,inner=R+.035,s=new THREE.Shape();
  s.absarc(0,0,outer,0,Math.PI,false);s.absarc(0,0,inner,Math.PI,0,true);s.closePath();
  const g=cached('arc:'+outer+':'+inner,()=>new THREE.ShapeGeometry(s,24));
  const m=mesh(parent,g,mat(c,'trim'),side*x,R,a);m.rotation.y=side*Math.PI/2;
}
function lowerChassis(parent,W,L,R,axles,paint,top,entry=null){
  // Wheel arches: actual open geometry, not painted dark wheel circles.
  const edge=W*.485,aR=R+.062,base=Math.max(.32,R*.77),back=-L/2+.13,front=L/2-.13;
  const z=[back,front,...(entry||[])];
  for(const a of axles)for(let i=0;i<=24;i++)z.push(a+aR*Math.cos(i*Math.PI/24));z.sort((a,b)=>a-b);
  for(const side of [-1,1]){
    const pts=[],uv=[],idx=[],stations=[];
    for(let i=0;i<z.length;i++){
      const q=z[i];if(q<back-1e-5||q>front+1e-5)continue;
      let y=base;for(const a of axles){const d=q-a;if(Math.abs(d)<aR)y=Math.max(y,R+Math.sqrt(Math.max(0,aR*aR-d*d)));}
      y=Math.min(top-.012,y);const f=(q-back)/(front-back);
      pts.push(side*(edge-.032),y,q,side*edge,top,q);uv.push(f,0,f,1);stations.push(q);
    }
    for(let i=0;i<pts.length/6-1;i++){const mid=(stations[i]+stations[i+1])/2;if(side===1&&entry&&mid>entry[0]&&mid<entry[1])continue;const a=2*i,b=a+1,c=a+2,d=a+3;idx.push(a,c,d,a,d,b);}
    mesh(parent,cached('skirt:'+JSON.stringify([W,L,R,axles,top,entry,side]),()=>geom(pts,idx,uv)),mat(paint,'paint'));
    for(const a of axles)fender(parent,side,edge+.012,a,R,COLORS.trim);
  }
  section(parent,back,front,W*.31,Math.max(.23,R*.57),top-.09,COLORS.black,.04,'trim');
  box(parent,W*.75,.09,L-.28,0,top-.055,0,COLORS.trim,'trim',.013);
  for(const end of [back,front])box(parent,W*.89,top-base,.10,0,(top+base)/2,end,paint,'paint',.025);
}
function label(role,text){
  const key=role+':'+text;if(labelCache.has(key))return labelCache.get(key);
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');
  ctx.clearRect(0,0,512,128);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=role==='school'?'#15171a':'#193f5e';
  ctx.font='bold 61px Arial Narrow, Arial, sans-serif';ctx.fillText(text,256,64,488);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const v=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide});labelCache.set(key,v);return v;
}
function sign(parent,role,text,w,h,x,y,z,rot=0){const m=mesh(parent,cached('label:'+w+':'+h,()=>new THREE.PlaneGeometry(w,h)),label(role,text),x,y,z);m.rotation.y=rot;return m;}
function batch(group,key){
  const meshes=group.children.filter(m=>m.isMesh);if(key&&bodyCache.has(key)){for(const m of meshes)group.remove(m);for(const [g,mat] of bodyCache.get(key))group.add(new THREE.Mesh(g,mat));return;}
  const bins=new Map();
  for(const m of meshes){
    m.updateMatrix();let q=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();q.applyMatrix4(m.matrix);
    let b=bins.get(m.material);if(!b){b=[[],[],[]];bins.set(m.material,b);}
    for(const [i,name] of ['position','normal','uv'].entries()){const array=q.attributes[name]?.array||[];for(const a of array)b[i].push(a);}
    q.dispose();group.remove(m);
  }
  const result=[...bins].map(([mat,a])=>{const g=new THREE.BufferGeometry();for(const [i,name] of ['position','normal','uv'].entries())g.setAttribute(name,new THREE.Float32BufferAttribute(a[i],i===2?2:3));g.computeBoundingSphere();return [g,mat];});
  for(const [g,mat] of result)group.add(new THREE.Mesh(g,mat));if(key)bodyCache.set(key,result);
}
function wheels(g,W,R,axles,role){
  const output=[],heavy=role==='school',tyre=heavy?.255:.235;
  const profile=[[R*.60,-tyre/2+.032],[R*.78,-tyre/2],[R*.91,-tyre/2+.017],[R*.978,-tyre/2+.043],[R, -tyre*.24],[R,tyre*.24],[R*.978,tyre/2-.043],[R*.91,tyre/2-.017],[R*.78,tyre/2],[R*.60,tyre/2-.032]].map(v=>new THREE.Vector2(...v));
  const tire=cached('tyre:'+R+':'+tyre,()=>new THREE.LatheGeometry(profile,40).rotateZ(Math.PI/2));
  for(const side of [-1,1])for(const z of axles){
    const w=new THREE.Group();w.position.set(side*(W/2-.11),R,z);
    const edge=side*(tyre/2-.016);
    mesh(w,tire,mat(COLORS.rubber,'rubber'));
    // Narrow sectional tread grooves sit flush with the crown, never below
    // the physical tyre radius. Modelled brake/rim depth and lug bolt pattern.
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20;
      const v=box(w,tyre*.83,.008,.017,0,(R-.004)*Math.cos(a),(R-.004)*Math.sin(a),0x292c2c,'rubber');v.rotation.x=a;
    }
    const rim=cached('rim:'+R,()=>new THREE.CylinderGeometry(R*.61,R*.61,.047,40).rotateZ(Math.PI/2));
    mesh(w,rim,mat(role==='school'?0x31363a:COLORS.alloy,'metal'),edge,0,0);
    const recess=cached('rim-recess:'+R,()=>new THREE.CylinderGeometry(R*.49,R*.54,.028,36).rotateZ(Math.PI/2));
    mesh(w,recess,mat(COLORS.black,'trim'),edge+side*.027,0,0);
    const hub=cached('hub:'+R,()=>new THREE.CylinderGeometry(R*.29,R*.31,.06,24).rotateZ(Math.PI/2));
    mesh(w,hub,mat(COLORS.steel,'metal'),edge+side*.031,0,0);
    for(let i=0;i<(heavy?8:6);i++){
      const a=i*2*Math.PI/(heavy?8:6),y=Math.cos(a)*R*.345,z=Math.sin(a)*R*.345;
      mesh(w,cached('lug:'+R,()=>new THREE.CylinderGeometry(R*.055,R*.055,.025,6).rotateZ(Math.PI/2)),mat(COLORS.alloy,'metal'),edge+side*.06,y,z);
    }
    batch(w,'civic-wheel:'+role+':'+R+':'+side+':'+tyre);g.add(w);output.push(w);
  }return output;
}
function fixtures(g,dynamic,lamps,W,L,roof,role){
  const front=L/2,back=-front;
  const lamp=(w,h,d,x,y,z,c,channel,side)=>{
    const m=new THREE.MeshStandardMaterial({color:c,roughness:.30,metalness:.1,emissive:c,emissiveIntensity:0});
    const o=mesh(dynamic,rounded(w,h,d,.012),m,x,y,z);lamps.push({material:m,channel,side});return o;
  };
  // Real face depth, separate headlamp housings, lens, grille recess and
  // narrow individual bars with a radiused bumper end.
  section(g,front-.18,front-.015,W*.45,.47,.67,COLORS.trim,.054,'trim');
  const grilleW=W*.48;box(g,grilleW,.33,.051,0,1.025,front-.005,COLORS.black,'trim',.038);
  for(let i=0;i<5;i++)box(g,grilleW*.90,.022,.033,0,.91+i*.055,front+.024,COLORS.alloy,'metal',.006);
  for(const side of [-1,1]){
    const x=side*(W*.5-.27);
    box(g,.34,.21,.07,x,1.055,front-.008,COLORS.black,'trim',.032);
    box(g,.29,.15,.034,x,1.055,front+.027,0xdedcd1,'glass',.023);
    for(let i=0;i<4;i++)box(g,.018,.122,.014,x+(.04*i-.06),1.055,front+.049,0xc5c7bd,'glass',.003);
    box(g,.21,.075,.036,x,.89,front+.018,COLORS.amber,'glass',.012);
    const tailX=side*(W*.5-.16);
    box(g,.18,.33,.06,tailX,.98,back+.008,COLORS.black,'trim',.02);
    lamp(.135,.13,.035,tailX,1.04,back-.032,COLORS.red,'brake',side>0?2:1);
    box(g,.135,.075,.031,tailX,.94,back-.031,0xc69141,'glass',.012);
    box(g,.135,.055,.031,tailX,.855,back-.031,0xd9dcd6,'glass',.012);
  }
  box(g,.29,.134,.023,0,.67,front+.024,COLORS.white,'trim',.006);
  box(g,.29,.134,.023,0,.74,back-.028,COLORS.white,'trim',.006);
  section(g,back+.015,back+.15,W*.45,.48,.67,COLORS.trim,.05,'trim');
  return lamp;
}
function mirror(g,W,side,y,z,bus=false){
  const x=side*(W/2-.04),out=side*(W/2+.115);
  tube(g,.021,[x,y-.16,z],[out,y-.07,z-.15],COLORS.black,'trim');
  const m=box(g,.091,bus?.34:.27,bus?.22:.16,out,y,z-.15,COLORS.black,'trim',.028);
  box(g,.021,bus?.27:.21,bus?.15:.11,out+side*.046,y,z-.15,0x9aa6aa,'glass',.011);
}
function cabinInterior(g,W,z,y=.80,bus=false){
  const shift=bus?0:.10,seatX=-W*.25;
  box(g,W*.81,.09,.85,0,y-.06,z-.10,COLORS.black,'trim',.02);
  box(g,W*.69,.12,.27,0,y+.58,z+.32,COLORS.trim,'trim',.03);
  box(g,.39,.13,.37,seatX,y+.20,z-.24,COLORS.seat,'trim',.04);
  const back=box(g,.38,.46,.13,seatX,y+.46,z-.41,COLORS.seat,'trim',.04);back.rotation.x=-.16;
  box(g,.26,.17,.12,seatX,y+.70,z-.42,COLORS.seat,'trim',.022);
  const wheel=mesh(g,cached('steer-wheel',()=>new THREE.TorusGeometry(.15,.016,8,24)),mat(COLORS.black,'rubber'),seatX,y+.58,z+.20);wheel.rotation.x=.30;
  tube(g,.026,[seatX,y+.22,z+.29],[seatX,y+.58,z+.20],COLORS.steel,'metal');
  box(g,.25,.10,.035,seatX,y+.66,z+.16,COLORS.black,'trim',.01);
}
function sideDoor(g,dynamic,doors,W,z0,z1,y0,y1,paint,kind){
  const side=1,x=W*.486,mid=(z0+z1)/2,dy=y1-y0,dz=z1-z0;
  // Door jamb, entry step and floor remain in-envelope. No black painted
  // rectangle over an opaque body: the opening is cut from the shell.
  panel(g,side,x,y0-.035,y0+.025,z0-.04,z1+.04,COLORS.black);
  for(const z of [z0,z1])box(g,.075,dy,.055,x,(y0+y1)/2,z,COLORS.black,'trim',.01);
  box(g,.30,.08,dz-.03,x-.19,y0-.10,mid,COLORS.steel,'metal',.012);
  box(g,.29,.075,dz-.09,x-.25,y0+.08,mid,COLORS.trim,'trim',.012);
  if(kind==='fold'){
    for(const side of [-1,1]){
      const hinge=new THREE.Group();hinge.position.set(x+.012,(y0+y1)/2,mid+side*dz/2);dynamic.add(hinge);
      const dzp=dz/2-.023,zc=-side*dz/4;
      box(hinge,.045,dy-.07,dzp,0,0,zc,COLORS.black,'trim',.016);
      box(hinge,.048,dy*.34,dzp-.04,.008,-dy*.30,zc,paint,'paint',.014);
      box(hinge,.043,dy*.55,dzp-.066,.01,dy*.13,zc,COLORS.glass,'glass',.014);
      box(hinge,.055,.044,dzp-.02,.013,-.08,zc,paint,'paint',.01);
      doors.push({pivot:hinge,kind,side});
    }
  }else{
    const pivot=new THREE.Group();pivot.position.set(x+.015,(y0+y1)/2,mid);dynamic.add(pivot);
    box(pivot,.06,dy-.05,dz-.05,0,0,0,paint,'paint',.028);
    box(pivot,.045,dy*.47,dz-.20,.036,dy*.22,.01,COLORS.black,'trim',.025);
    box(pivot,.038,dy*.42,dz-.26,.052,dy*.22,.01,COLORS.glassSide,'glass',.018);
    box(pivot,.035,.055,.19,.055,-.13,-dz*.27,COLORS.black,'trim',.011);
    doors.push({pivot,kind,base:mid,track:dz*.83});
  }
}
function school(g,dynamic,doors,lamps,W,L,R,axles){
  const paint=0xe9ad1d,back=-L/2,front=L/2,roof=3.01,top=1.17,hood=front-1.92,cab=hood-.14,rear=back+.16;
  const door1=axles[1]-R-.14,door0=door1-.79,y0=.78,y1=2.50;
  lowerChassis(g,W,L,R,axles,paint,top,[door0,door1]);
  const lamp=fixtures(g,dynamic,lamps,W,L,roof,'school');
  // Tapered conventional-engine hood with rising crown and swept fenders.
  loft(g,[[hood-.07,W*.42,top,1.70,.12],[hood+.10,W*.395,top,1.69,.11],[front-.48,W*.345,top,1.48,.11],[front-.20,W*.315,top,1.45,.08],[front-.055,W*.29,top,1.40,.055]],paint);
  for(const side of [-1,1]){
    section(g,hood+.10,front-.12,W*.15,top-.03,1.32,paint,.07);
    for(let i=0;i<3;i++)box(g,.024,.025,.31,side*W*.366,1.36+i*.07,hood+.55,COLORS.trim);
  }
  // Low roof crown and radiused rear. Bus passenger windows are inset
  // glazing separated by sheet metal uprights and double rub rails.
  section(g,rear,cab-.08,W*.488,2.57,roof,paint,.20);
  for(const side of [-1,1]){
    const x=W*.482;
    if(side<0){panel(g,side,x,top,1.81,rear,cab-.05,paint);panel(g,side,x,2.51,2.61,rear,cab-.05,paint);}
    else{panel(g,side,x,top,1.81,rear,door0,paint);panel(g,side,x,top,1.81,door1,cab-.04,paint);panel(g,side,x,2.51,2.61,rear,cab-.04,paint);}
    sideWindow(g,side,x,cab-.64,cab-.12,1.85,2.46);
    if(side===1){sideWindow(g,side,x,door1+.09,cab-.77,1.85,2.46);panel(g,side,x,1.79,2.55,door1,door1+.057,paint);}
    const end=side===1?door0-.10:cab-.88,start=rear+.14,n=Math.max(1,Math.floor((end-start)/.84)),pitch=(end-start)/n;
    for(let i=0;i<n;i++){
      const z=start+i*pitch;sideWindow(g,side,x,z+.06,z+pitch-.065,1.86,2.47);
      panel(g,side,x,1.79,2.56,z,z+.057,paint);panel(g,side,x,1.79,2.56,z+pitch-.06,z+pitch,paint);
    }
    // Ribbed side crash rails: actual relief and two-tone metal.
    for(const y of [1.43,1.63,1.09]){
      const segments=side===1?[[rear,door0-.035],[door1+.025,cab-.04]]:[[rear,cab-.04]];
      for(const [a,b] of segments)panel(g,side,x+.032,y-.027,y+.027,a,b,COLORS.black,'trim',.010);
    }
    mirror(g,W,side,2.04,hood+.20,true);
  }
  frontGlass(g,W*.428,1.72,2.55,cab+.105,cab-.21);
  // Front roof header, marker lenses and original generic nameplate.
  section(g,cab-.22,cab+.06,W*.455,2.56,2.88,paint,.07);
  sign(g,'school','SCHOOL BUS',W*.57,.30,0,2.72,cab+.071);
  for(const side of [-1,1])for(const z of [cab+.083,back+.005]){
    lamp(.18,.17,.046,side*.79,2.73,z,0xbd3031,'red',side<0?1:2);
    lamp(.16,.15,.044,side*.56,2.73,z,0xd8942d,'amber',side<0?1:2);
  }
  section(g,back+.025,back+.15,W*.471,top,2.57,paint,.05);
  box(g,.86,1.48,.052,0,1.85,back-.004,COLORS.trim,'trim',.032);
  box(g,.79,1.41,.042,0,1.85,back-.028,paint,'paint',.027);
  box(g,.63,.57,.031,0,2.11,back-.054,COLORS.glassSide,'glass',.023);
  box(g,.15,.044,.03,.25,1.54,back-.063,COLORS.black,'trim',.008);
  sign(g,'school','EMERGENCY EXIT',.69,.12,0,1.62,back-.065,Math.PI);
  sign(g,'school','ROC SCHOOL DISTRICT',W*.76,.21,0,2.85,back-.02,Math.PI);
  sideDoor(g,dynamic,doors,W,door0,door1,y0,y1,paint,'fold');
  cabinInterior(g,W,cab-.45,.96,true);
  for(let z=door0-.47;z>door0-2.25;z-=.69)for(const side of [-1,1]){
    box(g,W*.31,.13,.36,side*W*.26,1.34,z,COLORS.seat,'trim',.037);
    box(g,W*.31,.45,.13,side*W*.26,1.56,z-.17,COLORS.seat,'trim',.037);
  }
  tube(g,.024,[W*.34,1.00,door0+.04],[W*.34,2.05,door0+.10],COLORS.steel,'metal');
}
function van(g,dynamic,doors,lamps,W,L,R,axles,role){
  const paint=({mail:0xeae8df,utility:0xcfc8ab,ambulance:0xece9e0})[role],mail=role==='mail',medic=role==='ambulance',utility=role==='utility';
  const back=-L/2,front=L/2,roof=2.65,top=.97,hood=front-(mail?.70:.98),cab=hood-.05,rear=back+.13,door1=Math.min(cab-.22,axles[1]-R-.13),door0=door1-.85;
  lowerChassis(g,W,L,R,axles,paint,top,medic?null:[door0,door1]);
  const lamp=fixtures(g,dynamic,lamps,W,L,roof,role);
  // Postal step van: upright shoulders and squared hood. Ambulance and
  // utility upfits: separate curved, lower cab with tapered engine bonnet.
  const noseTop=mail?1.45:1.35,hoodTop=mail?1.53:1.52,cabRoof=medic?2.30:roof;
  loft(g,[[hood-.07,W*.445,top,hoodTop,.085],[hood+.04,W*.42,top,hoodTop-.005,.09],[front-.21,W*.40,top,noseTop,.08],[front-.03,W*.365,top,noseTop-.02,.06]],paint);
  const cargoEnd=medic?cab-1.15:cab-.22;
  section(g,rear,cargoEnd,W*.481,2.36,roof,paint,.15);
  section(g,cargoEnd,cab-.17,W*.475,cabRoof-.23,cabRoof,paint,.12);
  for(const side of [-1,1]){
    const x=W*.478;
    const cargoStart=rear+.02,cargoStop=medic?cargoEnd:cab-.14;
    // Right-side slide aperture on mail/utility, not a dark painted rectangle.
    const intervals=!medic&&side===1?[[cargoStart,door0],[door1,cargoStop]]:[[cargoStart,cargoStop]];
    for(const [a,b] of intervals)if(b>a+.04)panel(g,side,x,top,2.37,a,b,paint,'paint',.025);
    if(medic){
      panel(g,side,x,top,1.63,cargoEnd,cab-.11,paint);
      panel(g,side,x,2.22,cabRoof,cargoEnd,cab-.11,paint);
      sideWindow(g,side,x,cargoEnd+.10,cab-.16,1.69,2.18);
      for(let z=rear+.20;z<cargoEnd-.18;z+=.62){
        const zz=Math.min(z+.53,cargoEnd-.10);panel(g,side,x+.018,1.04,1.62,z,zz,COLORS.trim,'trim',.018);panel(g,side,x+.029,1.075,1.58,z+.03,zz-.03,paint,'paint',.015);
        box(g,.025,.031,.10,side*(x+.063),1.37,(zz+z)/2,COLORS.steel,'metal',.005);
      }
    } else {
      const windowStart=side===1?door1+.10:cab-.94;sideWindow(g,side,x+.018,windowStart,cab-.15,1.64,2.30);box(g,.025,.041,.15,side*(x+.052),1.39,cab-.70,COLORS.black,'trim',.007);
    }
    // Original local livery, painted stripes fitted to shell segments.
    const stripeY=medic?1.72:1.42;
    for(const [a,b] of intervals){if(b>a+.04){panel(g,side,x+.03,stripeY-.055,stripeY+.055,a,b,medic?0xaf3b36:COLORS.blue,'paint');if(mail)panel(g,side,x+.031,stripeY+.09,stripeY+.145,a,b,0xb33f3f,'paint');}}
    if(utility)for(let z=rear+.15;z<door0-.08;z+=.64){
      const zz=Math.min(z+.56,door0-.035);panel(g,side,x+.014,1.04,1.64,z,zz,COLORS.trim,'trim',.016);panel(g,side,x+.028,1.073,1.61,z+.026,zz-.026,paint,'paint',.014);box(g,.024,.031,.11,side*(x+.057),1.38,z+.15,COLORS.steel,'metal',.006);
    }
    sign(g,role,mail?'ROC MAIL':medic?'ROC MEDIC':'ROC SERVICE',1.58,.24,side*(x+.049),mail?1.90:medic?2.10:1.91,rear+1.18,side*Math.PI/2);
    mirror(g,W,side,1.92,hood+.17);
  }
  frontGlass(g,W*.421,hoodTop+.005,cabRoof-.25,cab+.086,cab-.20);
  section(g,cab-.20,cab+.035,W*.445,cabRoof-.25,cabRoof-.035,paint,.075);
  // Rear shut line, rear window/handle bezel, hinges and bumper step.
  section(g,back+.018,back+.14,W*.474,top,2.39,paint,.055);
  for(const side of [-1,1]){
    const x=side*W*.226;
    box(g,W*.43,1.37,.043,x,1.69,back-.009,COLORS.trim,'trim',.023);
    box(g,W*.406,1.325,.033,x,1.69,back-.033,paint,'paint',.020);
    box(g,W*.305,.47,.03,x,2.02,back-.055,COLORS.glassSide,'glass',.023);
    box(g,.17,.052,.037,x-side*.19,1.53,back-.062,COLORS.black,'trim',.008);
    for(const y of [1.35,2.20])box(g,.083,.12,.044,side*W*.425,y,back-.051,COLORS.steel,'metal',.012);
  }
  box(g,W*.76,.09,.15,0,.66,back+.01,COLORS.steel,'metal',.012);
  if(!medic)sideDoor(g,dynamic,doors,W,door0,door1,.75,2.38,paint,'slide');
  cabinInterior(g,W,cab-.41,mail?.82:.80);
  if(utility||medic){
    const z=medic?cargoEnd-.19:cab-.62;box(g,W*.65,.053,.23,0,roof+.005,z,COLORS.black,'trim',.017);
    for(const side of [-1,1])lamp(W*.27,.095,.22,side*W*.17,roof+.070,z,medic?0xb93632:0xd49a31,'work',side<0?1:2);
    if(medic)for(const side of [-1,1])lamp(.19,.09,.035,side*W*.36,2.44,back-.045,0xb93632,'work',side<0?1:2);
    if(utility)for(const side of [-1,1]){
      // Low roof rack, an original secured utility ladder silhouette.
      tube(g,.028,[side*.32,roof+.035,rear+.23],[side*.32,roof+.035,rear+2.20],COLORS.steel,'metal');
      for(let z=rear+.31;z<rear+2.18;z+=.27)tube(g,.017,[-.32,roof+.036,z],[.32,roof+.036,z],COLORS.alloy,'metal');
    }
  }
}
/** Real close mesh; dynamic doors/lamps and wheel groups preserve caller API. */
export function handcraftedCivicVehicle(role,kind,variant,dims){
  if(!HANDCRAFTED_CIVIC_ROLES.includes(role))return null;
  const g=new THREE.Group(),dynamic=new THREE.Group();g.add(dynamic);
  const {len:L,width:W,wheelR:R}=dims,bus=role==='school';
  const axles=[-L/2+(bus?2.7:1.12),L/2-(bus?2.8:1.07)],doors=[],lamps=[];
  if(bus)school(g,dynamic,doors,lamps,W,L,R,axles);else van(g,dynamic,doors,lamps,W,L,R,axles,role);
  const rolling=wheels(g,W,R,axles,role);
  // Static material batches keep expensive body silhouette refinements from
  // turning into dozens of individual draws; dynamic hardware stays separate.
  batch(g,'civic-art:'+role+':'+L+':'+W+':'+R);batch(dynamic);
  let opening=0;g.userData={wheels:rolling,dims,kind,body:kind,name:({school:'SCHOOL BUS',mail:'ROC MAIL',utility:'ROC SERVICE',ambulance:'ROC MEDIC'})[role],
    handcraftedCivic:true,servicePose:(state,dt,t)=>{
      const pose=serviceVisualPose(role,state,opening,dt,t);opening=pose.open;
      for(const d of doors){if(d.kind==='fold')d.pivot.rotation.y=d.side*opening*1.38;else d.pivot.position.z=d.base-opening*d.track;}
      for(const l of lamps){const on=l.channel==='brake'?pose.brake:pose[l.channel]===l.side;l.material.emissiveIntensity=on?(l.channel==='brake'?.78:1.15):0;}
      g.userData.serviceVisual=pose;
    },disposeService:()=>{for(const l of lamps)l.material.dispose();for(const m of dynamic.children)if(m.isMesh)m.geometry.dispose();}};
  return g;
}
