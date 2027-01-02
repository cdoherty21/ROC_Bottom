// Copyright-free, hand-authored ROC civic fleet. Local axes: +Z nose, +Y up.
// Original section drawings use public commercial-vehicle descriptions as
// dimensional/style references; no real badges, photos, scans or imported meshes.
// Each body stays on the existing service-class physics envelope and axle layout.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {serviceVisualPose} from './traffic_motion.js?v=5abae64f22';

export const HANDCRAFTED_CIVIC_ROLES=Object.freeze(['school','mail','utility','ambulance','parcel','supply','construction','landscaping','parks','tow','refuse','leaf','salt','sweeper','fire']);
const NAMES={school:'SCHOOL BUS',mail:'ROC MAIL',utility:'ROC SERVICE',ambulance:'ROC MEDIC',parcel:'ROC PARCEL',supply:'ROC SUPPLY',construction:'ROC WORKS',landscaping:'ROC GARDEN',parks:'ROC PARKS',tow:'ROC TOW',refuse:'ROC RECYCLE',leaf:'ROC LEAVES',salt:'ROC WINTER',sweeper:'ROC SWEEP',fire:'ROC FIRE'};
const PAINT={school:0xe9ad1d,mail:0xeae8df,utility:0xcfc8ab,ambulance:0xece9e0,parcel:0x537384,supply:0xe7e2d6,construction:0xe8ad3d,landscaping:0x617450,parks:0x739253,tow:0x485767,refuse:0x38725a,leaf:0x9a673e,salt:0xe09936,sweeper:0xcc7f31,fire:0xb51e27};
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
  const m=new THREE.MeshStandardMaterial({color:c,...param,side:THREE.DoubleSide});m.userData.civicType=type;materialCache.set(key,m);return m;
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
  ctx.clearRect(0,0,512,128);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=role==='school'?'#15171a':role==='fire'?'#fff4dc':'#193f5e';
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
    const type=m.material.userData?.civicType,category=type?'civic:'+type:m.material;
    let b=bins.get(category);if(!b){let material=m.material;
      if(type){const k='vertex-color:'+type;material=materialCache.get(k);if(!material){material=m.material.clone();material.color.setRGB(1,1,1);material.vertexColors=true;materialCache.set(k,material);}}
      b={material,a:[[],[],[],[]],colored:!!type};bins.set(category,b);}
    for(const [i,name] of ['position','normal','uv'].entries()){const array=q.attributes[name]?.array||[];for(const a of array)b.a[i].push(a);}
    if(b.colored){const c=m.material.color;for(let i=0;i<q.attributes.position.count;i++)b.a[3].push(c.r,c.g,c.b);}
    q.dispose();group.remove(m);
  }
  const result=[...bins.values()].map(({material,a,colored})=>{const g=new THREE.BufferGeometry();for(const [i,name] of ['position','normal','uv'].entries())g.setAttribute(name,new THREE.Float32BufferAttribute(a[i],i===2?2:3));if(colored)g.setAttribute('color',new THREE.Float32BufferAttribute(a[3],3));g.computeBoundingSphere();return [g,material];});
  for(const [g,mat] of result)group.add(new THREE.Mesh(g,mat));if(key)bodyCache.set(key,result);
}
function wheels(g,W,R,axles,role){
  const output=[],heavy=R>.445,tyre=heavy?.255:.235;
  const profile=[[R*.60,-tyre/2+.032],[R*.78,-tyre/2],[R*.91,-tyre/2+.017],[R*.978,-tyre/2+.043],[R, -tyre*.24],[R,tyre*.24],[R*.978,tyre/2-.043],[R*.91,tyre/2-.017],[R*.78,tyre/2],[R*.60,tyre/2-.032]].map(v=>new THREE.Vector2(...v));
  const tire=cached('tyre:'+R+':'+tyre,()=>new THREE.LatheGeometry(profile,40).rotateZ(Math.PI/2));
  for(const side of [-1,1])for(const z of axles){
    const w=new THREE.Group();w.position.set(side*(W/2-.11),R,z);
    const edge=side*(tyre/2-.016);
    mesh(w,tire,mat(COLORS.rubber,'rubber'));
    if(heavy&&z===axles[0])mesh(w,tire,mat(COLORS.rubber,'rubber'),-side*.19,0,0);
    // Narrow sectional tread grooves sit flush with the crown, never below
    // the physical tyre radius. Modelled brake/rim depth and lug bolt pattern.
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20;
      const v=box(w,tyre*.83,.004,.015,0,(R-.007)*Math.cos(a),(R-.007)*Math.sin(a),0x292c2c,'rubber');v.rotation.x=a;
    }
    const rim=cached('rim:'+R,()=>new THREE.CylinderGeometry(R*.61,R*.61,.047,40).rotateZ(Math.PI/2));
    mesh(w,rim,mat(role==='school'?0x31363a:role==='fire'?0xc9d2d7:COLORS.alloy,'metal'),edge,0,0);
    const recess=cached('rim-recess:'+R,()=>new THREE.CylinderGeometry(R*.49,R*.54,.028,36).rotateZ(Math.PI/2));
    mesh(w,recess,mat(COLORS.black,'trim'),edge+side*.027,0,0);
    const hub=cached('hub:'+R,()=>new THREE.CylinderGeometry(R*.29,R*.31,.06,24).rotateZ(Math.PI/2));
    mesh(w,hub,mat(role==='fire'?0xb6c2ca:COLORS.steel,'metal'),edge+side*.031,0,0);
    for(let i=0;i<(heavy?8:6);i++){
      const a=i*2*Math.PI/(heavy?8:6),y=Math.cos(a)*R*.345,z=Math.sin(a)*R*.345;
      mesh(w,cached('lug:'+R,()=>new THREE.CylinderGeometry(R*.055,R*.055,.025,6).rotateZ(Math.PI/2)),mat(COLORS.alloy,'metal'),edge+side*.06,y,z);
    }
    batch(w,'civic-wheel:'+role+':'+R+':'+side+':'+tyre+':'+(z===axles[0]?'rear':'front'));g.add(w);output.push(w);
  }return output;
}
function fixtures(g,dynamic,lamps,W,L,roof,role){
  const front=L/2,back=-front;
  const lamp=(w,h,d,x,y,z,c,channel,side)=>{
    let m=lamps.find(l=>l.channel===channel&&l.side===side&&l.material.color.getHex()===c)?.material;
    if(!m){m=new THREE.MeshStandardMaterial({color:c,roughness:.30,metalness:.1,emissive:c,emissiveIntensity:0});lamps.push({material:m,channel,side});}
    return mesh(dynamic,rounded(w,h,d,.012),m,x,y,z);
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
  const x=side*(W/2-.07),out=side*(W/2+.10),mz=z+.13;
  const foot=box(g,.06,.16,.14,x+side*.025,y-.12,z,COLORS.black,'trim',.024);
  tube(g,.020,[x,y-.15,z],[out,y-.12,mz],COLORS.black,'trim');
  tube(g,.018,[x,y-.06,z],[out,y+.02,mz],COLORS.black,'trim');
  box(g,.090,bus?.34:.27,bus?.22:.16,out,y,mz,COLORS.black,'trim',.028);
  box(g,.021,bus?.27:.21,bus?.15:.11,out+side*.046,y,mz,0x9aa6aa,'glass',.011);
}
function frontFenders(g,W,front,hood,R,paint,top){
  // The outer front wings blend into the bonnet and surround the inboard
  // lamp housings. No floating sheet-metal nose or fake painted wheel.
  for(const side of [-1,1]){
    const m=loft(g,[[hood-.12,W*.098,top-.024,top+.13,.035],[hood+.14,W*.116,top-.024,top+.23,.07],[front-.23,W*.107,top-.024,top+.22,.055],[front-.045,W*.096,top-.024,top+.17,.035]],paint);
    m.position.x=side*W*.355;
    box(g,.035,.052,.42,side*W*.462,top+.11,hood+.36,COLORS.trim,'trim',.013);
  }
}
function cabinInterior(g,W,z,y=.80,bus=false,rightHand=false){
  const seatX=(rightHand?1:-1)*W*.25;
  box(g,W*.81,.09,.85,0,y-.06,z-.10,COLORS.black,'trim',.02);
  box(g,W*.69,.12,.27,0,y+.58,z+.32,COLORS.trim,'trim',.03);
  box(g,.39,.13,.37,seatX,y+.20,z-.24,COLORS.seat,'trim',.04);
  const back=box(g,.38,.46,.13,seatX,y+.46,z-.41,COLORS.seat,'trim',.04);back.rotation.x=-.16;
  box(g,.26,.17,.12,seatX,y+.70,z-.42,COLORS.seat,'trim',.022);
  const wheel=mesh(g,cached('steer-wheel',()=>new THREE.TorusGeometry(.15,.016,8,24)),mat(COLORS.black,'rubber'),seatX,y+.58,z+.20);wheel.rotation.x=.30;
  tube(g,.026,[seatX,y+.22,z+.29],[seatX,y+.58,z+.20],COLORS.steel,'metal');
  box(g,.25,.10,.035,seatX,y+.66,z+.16,COLORS.black,'trim',.01);
}
function sideDoor(g,dynamic,doors,W,z0,z1,y0,y1,paint,kind,role){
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
    if(role){box(pivot,.02,.11,dz-.11,.060,1.42-(y0+y1)/2,0,COLORS.blue,'paint',.004);if(role==='mail')box(pivot,.02,.055,dz-.11,.061,1.54-(y0+y1)/2,0,0xb33f3f,'paint',.004);}
    doors.push({pivot,kind,base:mid,track:dz*.83});
  }
}
function school(g,dynamic,doors,lamps,W,L,R,axles){
  const paint=PAINT.school,back=-L/2,front=L/2,roof=3.01,top=1.17,hood=front-1.92,cab=hood-.14,rear=back+.16;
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
  section(g,rear,cab-.08,W*.488,2.54,roof,paint,.20);
  frontFenders(g,W,front,hood,R,paint,top);
  for(const side of [-1,1]){
    const x=W*.482;
    if(side<0){panel(g,side,x,top,1.81,rear,cab-.05,paint);panel(g,side,x,2.51,2.69,rear,cab-.05,paint);}
    else{panel(g,side,x,top,1.81,rear,door0,paint);panel(g,side,x,top,1.81,door1,cab-.04,paint);panel(g,side,x,2.51,2.69,rear,cab-.04,paint);}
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
    mirror(g,W,side,2.04,cab-.36,true);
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
  const paint=PAINT[role],mail=role==='mail',medic=role==='ambulance',utility=role==='utility',supply=role==='supply',parcel=role==='parcel';
  const back=-L/2,front=L/2,roof=2.65,top=.97,hood=front-(mail?.70:parcel?.82:supply?1.08:.98),cab=hood-.05,rear=back+.13,door1=Math.min(cab-.22,axles[1]-R-.13),door0=door1-.85;
  lowerChassis(g,W,L,R,axles,paint,top,medic?null:[door0,door1]);
  const lamp=fixtures(g,dynamic,lamps,W,L,roof,role);
  // Postal step van: upright shoulders and squared hood. Ambulance and
  // utility upfits: separate curved, lower cab with tapered engine bonnet.
  const noseTop=mail?1.45:1.35,hoodTop=mail?1.53:1.52,cabRoof=medic?2.30:supply?2.36:roof;
  loft(g,[[hood-.07,W*.445,top,hoodTop,.085],[hood+.04,W*.42,top,hoodTop-.005,.09],[front-.21,W*.40,top,noseTop,.08],[front-.03,W*.365,top,noseTop-.02,.06]],paint);
  const cargoEnd=medic?cab-1.15:cab-.22;
  section(g,rear,cargoEnd,W*.481,2.32,roof,paint,.15);
  frontFenders(g,W,front,hood,R,paint,top);
  section(g,cargoEnd,cab-.17,W*.475,cabRoof-.23,cabRoof,paint,.12);
  if(supply){const c=box(g,W*.58,.25,.24,0,roof-.12,cab-.51,COLORS.white,'paint',.04);for(let i=0;i<5;i++)box(g,W*.48,.018,.023,0,roof-.20+i*.032,cab-.37,COLORS.black,'trim',.003);}
  for(const side of [-1,1]){
    const x=W*.478;
    const cargoStart=rear+.02,cargoStop=medic?cargoEnd:cab-.14;
    // Right-side slide aperture on mail/utility, not a dark painted rectangle.
    const intervals=!medic&&side===1?[[cargoStart,door0],[door1,cargoStop]]:[[cargoStart,cargoStop]];
    for(const [a,b] of intervals)if(b>a+.04)panel(g,side,x,top,2.46,a,b,paint,'paint',.025);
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
    sign(g,role,NAMES[role],1.58,.24,side*(x+.049),mail?1.90:medic?2.10:1.91,rear+1.18,side*Math.PI/2);
    mirror(g,W,side,1.92,cab-.36);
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
  if(!medic)sideDoor(g,dynamic,doors,W,door0,door1,.75,2.38,paint,'slide',role);
  cabinInterior(g,W,cab-.41,mail?.82:.80,false,mail);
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
function hazardBar(g,lamps,dynamic,W,y,z,role){
  box(g,W*.52,.052,.20,0,y,z,COLORS.black,'trim',.014);
  for(const side of [-1,1]){
    const color=role==='fire'?0xb92f2f:0xc48b2c;
    let material=lamps.find(l=>l.channel==='work'&&l.side===(side>0?2:1)&&l.material.color.getHex()===color)?.material;
    if(!material){material=new THREE.MeshStandardMaterial({color,roughness:.32,emissive:color,emissiveIntensity:0});lamps.push({material,channel:'work',side:side>0?2:1});}
    mesh(dynamic,rounded(W*.235,.095,.18,.018),material,side*W*.13,y+.060,z);
  }
}
function workCab(g,W,L,R,paint,top,roof,hood,cabRear){
  const front=L/2,belt=roof<2.25?1.34:1.47;
  loft(g,[[hood-.12,W*.44,top,belt+.02,.105],[hood+.13,W*.405,top,belt+.01,.10],[front-.25,W*.37,top,belt-.11,.08],[front-.045,W*.335,top,belt-.15,.055]],paint);
  frontFenders(g,W,front,hood,R,paint,top);
  // Crew cab side panels taper inward to the roof, with distinct real
  // front and rear glazing. A narrow metal A/B pillar supports the mirrors.
  section(g,cabRear,hood-.18,W*.467,roof-.27,roof,paint,.13);
  for(const side of [-1,1]){
    const x=W*.474;
    panel(g,side,x,top,belt,cabRear,hood-.08,paint);
    panel(g,side,x,roof-.23,roof-.12,cabRear,hood-.12,paint);
    const mid=(cabRear+hood-.13)/2;
    sideWindow(g,side,x,mid+.05,hood-.18,belt+.035,roof-.25);
    sideWindow(g,side,x,cabRear+.10,mid-.055,belt+.035,roof-.25);
    panel(g,side,x,1.40,roof-.20,mid-.025,mid+.025,paint);
    panel(g,side,x,top,roof-.20,cabRear,cabRear+.06,paint);
    box(g,.03,.042,.14,side*(x+.030),1.36,mid+.25,COLORS.black,'trim',.008);
    box(g,.03,.042,.14,side*(x+.030),1.36,cabRear+.21,COLORS.black,'trim',.008);
    box(g,.13,.10,hood-cabRear-.12,side*W*.445,top-.10,(hood+cabRear)/2,COLORS.trim,'trim',.025);
    mirror(g,W,side,1.72,hood-.43);
  }
  frontGlass(g,W*.423,belt+.035,roof-.24,hood+.065,hood-.34);
  section(g,hood-.34,hood-.07,W*.445,roof-.25,roof-.04,paint,.075);
  section(g,cabRear-.06,cabRear+.03,W*.452,top,roof-.20,paint,.045);
  box(g,W*.66,.43,.037,0,roof-.50,cabRear-.071,COLORS.glassSide,'glass',.035);
  cabinInterior(g,W,hood-.40,top-.16);
}
function pickup(g,dynamic,doors,lamps,W,L,R,axles,role){
  const paint=PAINT[role],back=-L/2,front=L/2,top=.90,roof=2.06,hood=front-1.32,cabRear=-.27;
  lowerChassis(g,W,L,R,axles,paint,top);
  fixtures(g,dynamic,lamps,W,L,roof,role);
  workCab(g,W,L,R,paint,top,roof,hood,cabRear);
  const bed0=back+.13,bed1=cabRear-.045,mid=(bed0+bed1)/2;
  if(role==='tow'){
    // Fictional compact flatbed recovery vehicle, visual equipment only.
    section(g,bed0,bed1,W*.48,top,1.14,COLORS.steel,.055,'metal');
    for(let z=bed0+.12;z<bed1-.04;z+=.23)box(g,W*.82,.013,.025,0,1.151,z,COLORS.trim,'trim');
    for(const side of [-1,1]){
      tube(g,.024,[side*W*.455,1.17,bed0],[side*W*.455,1.17,bed1],COLORS.steel,'metal');
      box(g,.12,.25,.51,side*W*.39,1.29,bed1-.33,COLORS.black,'trim',.02);
    }
    box(g,W*.75,.23,.16,0,1.26,bed1-.04,paint,'paint',.025);
    box(g,.54,.22,.28,0,1.29,bed1-.31,COLORS.trim,'trim',.03);
    hazardBar(g,lamps,dynamic,W,roof+.01,hood-.53,role);
  }else{
    // Genuine open bed rather than an opaque cargo box.
    box(g,W*.85,.10,bed1-bed0,0,top+.11,mid,COLORS.trim,'trim',.02);
    for(let z=bed0+.18;z<bed1-.05;z+=.22)box(g,W*.79,.012,.028,0,top+.17,z,COLORS.steel,'metal',.003);
    for(const side of [-1,1]){
      panel(g,side,W*.472,top+.12,1.37,bed0,bed1,paint,'paint',.032);
      panel(g,side,W*.474,1.35,1.41,bed0,bed1,COLORS.black,'trim',.013);
      box(g,.18,.10,bed1-bed0-.13,side*W*.37,1.02,mid,COLORS.trim,'trim',.02);
    }
    box(g,W*.91,.38,.11,0,1.19,bed0,paint,'paint',.030);
    box(g,.25,.058,.037,0,1.29,bed0-.07,COLORS.black,'trim',.011);
    if(role==='construction'){
      section(g,bed1-.70,bed1-.08,W*.408,1.09,1.62,COLORS.steel,.045,'metal');
      box(g,W*.74,.035,.61,0,1.635,bed1-.39,COLORS.alloy,'metal',.01);
      box(g,.18,.035,.03,0,1.43,bed1-.73,COLORS.black,'trim');
      hazardBar(g,lamps,dynamic,W,roof+.005,hood-.56,role);
    }else if(role==='landscaping'){
      box(g,.58,.36,.75,-W*.20,1.20,bed1-.47,0x4d5551,'trim',.04);
      box(g,.52,.13,.68,-W*.20,1.43,bed1-.48,0x6e746e,'metal',.03);
      for(let i=0;i<2;i++)tube(g,.021,[.12+i*.10,1.22,bed0+.17],[.20+i*.10,1.58,bed1-.06],0x8f7753,'trim');
    }else{
      box(g,.55,.38,.61,W*.17,1.21,bed1-.39,0x555c50,'trim',.026);
      box(g,.56,.042,.62,W*.17,1.43,bed1-.39,COLORS.steel,'metal',.012);
      for(const side of [-1,1])tube(g,.026,[side*W*.34,1.41,bed0+.11],[side*W*.34,1.41,bed1-.08],COLORS.steel,'metal');
    }
  }
  for(const side of [-1,1])sign(g,role,NAMES[role],.78,.15,side*(W*.50),1.19,hood-.60,side*Math.PI/2);
}
// Original compact cab-over ladder rescue. Styling follows the supplied
// reference (red lower cab, ivory roof, rectangular glass, silver truss).
// The plow-derived simulation envelope and two-axle contact model are unchanged;
// this is visual game artwork, not a replica of an actual apparatus.
function fireBody(g,dynamic,lamps,W,L,R,axles,low=false){
  const red=PAINT.fire, ivory=0xf4f0e7,silver=0xb6bfc4,gold=0xdcae51;
  const front=L/2,back=-front,top=1.11,roof=2.46,join=.12,bodyRear=back+.10;
  lowerChassis(g,W,L,R,axles,red,top);
  const x=W*.47,stop=front-.12,glassFront=front-.045,glassTop=front-.27;
  // Wide, square-front crew cab rather than a pickup bonnet.
  loft(g,[[join,W*.438,top,1.75,.10],[join+.12,W*.476,top,1.79,.12],[stop-.19,W*.476,top,1.79,.12],[stop+.03,W*.455,top,1.77,.11],[front-.018,W*.415,top+.025,1.74,.09]],red);
  loft(g,[[join+.035,W*.427,2.32,roof-.035,.09],[join+.17,W*.46,2.31,roof,.12],[stop-.30,W*.46,2.31,roof,.12],[glassTop+.015,W*.428,2.32,roof-.035,.10]],ivory);
  // Front and rear corner pillars, door frames, deep sill step and trim.
  for(const side of [-1,1]){
    quad(g,[[side*W*.453,1.76,stop-.02],[side*W*.413,1.76,glassFront],[side*W*.396,2.32,glassTop],[side*W*.442,2.32,glassTop-.12]],ivory,'paint');
    box(g,.11,.085,1.15,side*W*.473,1.105,front-.76,silver,'metal',low?0:.012);
    if(!low){box(g,.12,.077,.84,side*W*.468,.98,front-.82,COLORS.steel,'metal',.012);box(g,.025,.135,.027,side*(x+.02),1.56,join+.04,COLORS.steel,'metal');}
  }
  for(const side of [-1,1]){
    const split=join+(stop-join)*.51;
    panel(g,side,x,1.78,2.36,join,stop,ivory,'paint',.018);
    for(const [a,b] of [[join+.11,split-.055],[split+.055,stop-.11]]){
      if(low)panel(g,side,x+.025,1.91,2.30,a,b,COLORS.glassSide,'glass');
      else sideWindow(g,side,x+.008,a,b,1.91,2.30);
      if(!low){
        panel(g,side,x+.025,1.17,1.74,a+.018,b-.022,red,'paint',.009);
        box(g,.026,.044,.18,side*(x+.042),1.64,b-.16,COLORS.alloy,'metal');
      }
    }
    panel(g,side,x+.023,1.23,1.31,join+.02,stop-.04,ivory,'paint',.006);
    panel(g,side,x+.026,1.34,1.365,join+.02,stop-.04,gold);
    if(!low)mirror(g,W,side,2.12,stop-.30);
    sign(g,'fire','ROC RESCUE',.95,.24,side*(x+.043),1.50,split-.42,side*Math.PI/2);
    // An original simple geometric rescue marker, not an actual insignia.
    box(g,.025,.18,.22,side*(x+.045),1.61,split+.3,0x29445b,'paint',.01);
  }
  // A double-pane sloped windshield. Front-face glass lets the camera see
  // out from the fictional cab; colored panes have a subdued sky reflection.
  const y0=1.78,y1=2.315,zw0=glassFront+.01,zw1=glassTop+.012,w0=W*.405,w1=W*.389;
  const glassMaterial=mat(0x728e9d,'glass');
  let faceGlass=materialCache.get('fire-forward-pane');
  if(!faceGlass){faceGlass=glassMaterial.clone();delete faceGlass.userData.civicType;faceGlass.side=THREE.FrontSide;faceGlass.roughness=.25;faceGlass.metalness=.20;materialCache.set('fire-forward-pane',faceGlass);}
  const pane=(pts,m)=>mesh(g,cached('fire-pane:'+pts.flat().join(','),()=>geom(pts.flat(),[0,1,2,0,2,3],[0,0,1,0,1,1,0,1])),m);
  for(const side of [-1,1]){
    const pts=side===-1?[[-w0,y0,zw0],[-.022,y0,zw0],[-.022,y1,zw1],[-w1,y1,zw1]]:[[.022,y0,zw0],[w0,y0,zw0],[w1,y1,zw1],[.022,y1,zw1]];
    pane(pts,faceGlass);
  }
  // The broad frame follows the rake instead of covering the window.
  tube(g,.027,[0,y0,zw0+.006],[0,y1,zw1+.006],COLORS.black,'trim',low?6:12);
  tube(g,.022,[-w0,y0,zw0],[w0,y0,zw0],COLORS.black,'trim',8);
  tube(g,.020,[-w1,y1,zw1],[w1,y1,zw1],COLORS.black,'trim',8);
  for(const side of [-1,1]){
    tube(g,.018,[side*w0,y0,zw0],[side*w1,y1,zw1],COLORS.trim,'trim',8);
    if(!low){
      tube(g,.010,[side*.19,y0+.025,zw0+.015],[side*.55,y0+.24,zw0-.08],COLORS.black,'trim',8);
      tube(g,.012,[side*.36,y0+.17,zw0-.048],[side*.75,y0+.26,zw0-.09],COLORS.black,'trim',8);
      const yy=y1-.075,zz=zw1+.033;
      // Diffuse sky tint strip, no texture or per-frame update.
      pane(side===-1?[[-w1+.035,yy,zz],[-.045,yy,zz],[-.045,y1-.02,zw1+.014],[-w1+.035,y1-.02,zw1+.014]]:[[.045,yy,zz],[w1-.035,yy,zz],[w1-.035,y1-.02,zw1+.014],[.045,y1-.02,zw1+.014]],mat(0x9aadb6,'glass'));
    }
  }
  box(g,W*.82,.10,.054,0,2.345,glassTop-.027,ivory,'paint',low?0:.014);
  // Rounded inset grille, layered black/silver fins, white glass inserts and
  // silver rim instead of a single flat panel.
  box(g,W*.61,.51,.083,0,1.34,front-.026,silver,'metal',low?0:.038);
  box(g,W*.55,.45,.053,0,1.34,front+.020,0x252b30,'trim',low?0:.027);
  for(let i=0;i<(low?3:9);i++)box(g,W*.52,.020,.022,0,1.16+i*(low?.18:.046),front+.053,silver,'metal',0);
  for(const side of [-1,1]){
    const hx=side*W*.365;
    box(g,.40,.30,.087,hx,1.36,front-.012,0x262d30,'trim',low?0:.024);
    box(g,.35,.25,.047,hx,1.36,front+.038,silver,'metal',low?0:.014);
    for(const yy of [1.306,1.415]){
      box(g,.30,.089,.031,hx,yy,front+.067,0xebf1ec,'glass',low?0:.008);
      if(!low)for(let i=0;i<3;i++)box(g,.012,.075,.008,hx+(i-1)*.07,yy,front+.086,0xc0cbd0,'glass');
    }
    box(g,.28,.091,.042,hx,1.10,front+.035,0xd39d39,'glass',low?0:.01);
  }
  loft(g,[[front-.16,W*.44,.74,.92,.04],[front-.06,W*.46,.74,.92,.05],[front+.01,W*.43,.77,.90,.035]],silver,'metal');
  if(!low)box(g,W*.59,.049,.025,0,.84,front+.02,COLORS.steel,'metal');
  // Low interior dashboard and seats remain below the raised driver's eye;
  // the forward-facing windshield is invisible from behind.
  if(!low){
    box(g,W*.82,.12,.34,0,1.73,front-.38,COLORS.trim,'trim',.024);
    for(const side of [-1,1]){
      box(g,.53,.16,.48,side*W*.205,1.63,front-.92,COLORS.seat,'trim',.03);
      box(g,.49,.53,.14,side*W*.205,1.91,front-1.16,COLORS.seat,'trim',.03);
      box(g,.25,.17,.15,side*W*.205,2.20,front-1.16,COLORS.seat,'trim',.025);
    }
  }
  const bodyEnd=join-.08;
  section(g,bodyRear,bodyEnd,W*.472,1.12,2.46,red,.07);
  for(const side of [-1,1]){
    const step=(bodyEnd-bodyRear-.20)/3;
    for(let i=0;i<3;i++){
      const a=bodyRear+.09+i*step,b=a+step-.06;
      panel(g,side,x+.012,1.36,2.29,a,b,COLORS.black,'trim');
      panel(g,side,x+.033,1.40,2.24,a+.035,b-.035,silver,'metal',low?0:.008);
      if(!low)for(let h=1.46;h<2.20;h+=.075)panel(g,side,x+.050,h-.009,h+.009,a+.055,b-.055,COLORS.steel,'metal',0);
      if(!low)box(g,.025,.04,.19,side*(x+.066),1.46,(a+b)/2,COLORS.black,'trim');
    }
    panel(g,side,x+.033,1.25,1.34,bodyRear+.06,bodyEnd-.03,ivory,'paint');
    panel(g,side,x+.033,2.35,2.43,bodyRear+.06,bodyEnd-.03,ivory,'paint');
  }
  // Rear warning pattern: flat colored chevrons fitted to the rear face.
  box(g,W*.90,1.30,.045,0,1.84,bodyRear-.035,red,'paint');
  for(let i=0;i<4;i++){
    const y=1.27+i*.21,dy=.16;
    for(const side of [-1,1])quad(g,[[0,y+dy,bodyRear-.061],[side*W*.435,y+.36,bodyRear-.061],[side*W*.435,y+.51,bodyRear-.061],[0,y+dy+.15,bodyRear-.061]],gold,'paint');
  }
  box(g,W*.86,.11,.23,0,.93,bodyRear,silver,'metal');
  for(const side of [-1,1]){
    box(g,.24,.40,.055,side*W*.387,1.20,bodyRear-.070,COLORS.black,'trim',low?0:.012);
    box(g,.19,.19,.047,side*W*.387,1.29,bodyRear-.101,0xc13739,'glass',low?0:.012);
    box(g,.19,.085,.046,side*W*.387,1.13,bodyRear-.101,ivory,'glass',low?0:.008);
    box(g,.19,.055,.046,side*W*.387,1.05,bodyRear-.101,COLORS.amber,'glass',low?0:.006);
  }
  // Stowed lightweight lattice is an original decorative silhouette. Geometry
  // is batched, with fewer braces on the distant proxy.
  const a=bodyRear+.14,b=front-.28,ladderY=2.50,h=.20,half=W*.255;
  box(g,W*.54,.14,.63,0,2.46,a+.36,COLORS.steel,'metal');
  for(const side of [-1,1])for(const y of [ladderY,ladderY+h])box(g,.052,.065,b-a,side*half,y,(a+b)/2,silver,'metal');
  const n=low?6:15, dz=(b-a)/n;
  for(let i=0;i<=n;i++){
    const z=a+dz*i;
    box(g,W*.52,.045,.049,0,ladderY,z,silver,'metal');
    if(i===n)continue;
    for(const side of [-1,1]){
      const dy=(i%2?1:-1)*h,m=box(g,.045,Math.hypot(dz,h),.044,side*half,ladderY+h*.5,z+dz*.5,silver,'metal');
      m.rotation.x=Math.atan2(dz,dy);
      if(!low)box(g,.039,h,.045,side*half,ladderY+h*.5,z,silver,'metal');
    }
  }
  box(g,W*.65,.18,.45,0,ladderY+.09,b-.10,silver,'metal',low?0:.02);
  for(const side of [-1,1]){box(g,.049,.17,1.56,side*(half+.040),ladderY+h*.5,(a+b)*.5,red,'paint');sign(g,'fire','LADDER RESCUE',1.53,.15,side*(half+.069),ladderY+h*.5,(a+b)*.5,side*Math.PI/2);}
  // Separate lightbar materials are updated by the existing servicePose.
  const lightY=roof+.042,lightZ=front-.32;
  box(g,W*.85,.055,.22,0,lightY-.025,lightZ,silver,'metal',low?0:.01);
  for(const side of [-1,1]){
    const lamp=new THREE.MeshStandardMaterial({color:0xc62d35,emissive:0xe22d35,emissiveIntensity:0,roughness:.22,metalness:.2});
    const housing=low?cached('fire-low-light',()=>new THREE.BoxGeometry(W*.215,.12,.205)):rounded(W*.215,.12,.205,.017);
    mesh(dynamic,housing,lamp,side*W*.31,lightY+.02,lightZ);
    lamps.push({material:lamp,channel:'work',side:side>0?2:1});
    box(g,W*.055,.115,.19,side*W*.172,lightY+.02,lightZ,ivory,'glass');
  }
}
function truck(g,dynamic,doors,lamps,brushes,W,L,R,axles,role){
  const paint=PAINT[role],back=-L/2,front=L/2,top=1.11,roof=2.54,hood=front-1.45,cabRear=.25,bed0=back+.13,bed1=cabRear-.08,mid=(bed0+bed1)/2;
  lowerChassis(g,W,L,R,axles,paint,top);fixtures(g,dynamic,lamps,W,L,roof,role);
  workCab(g,W,L,R,paint,top,roof,hood,cabRear);
  hazardBar(g,lamps,dynamic,W,roof+.01,hood-.56,role);
  if(role==='refuse'){
    // Compact refuse body: sloping shoulders, recessed rear mouth and hinged
    // visual panel; decorative work equipment, not working machine blueprints.
    loft(g,[[bed0+.48,W*.38,1.14,2.36,.14],[bed0+.72,W*.46,1.14,2.66,.21],[bed1-.18,W*.46,1.14,2.67,.20],[bed1,W*.37,1.14,2.53,.15]],paint);
    for(const side of [-1,1]){
      panel(g,side,W*.433,1.20,2.38,bed0,bed0+.65,paint,'paint',.035);
      for(let z=bed0+.72;z<bed1-.16;z+=.60)panel(g,side,W*.462,1.29,2.44,z,z+.07,COLORS.trim,'trim',.010);
      tube(g,.028,[side*W*.39,1.48,bed0+.04],[side*W*.40,2.35,bed0+.59],COLORS.steel,'metal');
    }
    box(g,W*.78,.13,.52,0,1.17,bed0+.23,COLORS.trim,'trim',.025);
    const pane=new THREE.Group();pane.position.set(0,1.70,bed0+.015);dynamic.add(pane);
    box(pane,W*.77,.67,.09,0,0,0,paint,'paint',.04);box(pane,W*.68,.045,.10,0,-.26,-.009,COLORS.trim,'trim',.012);
    doors.push({pivot:pane,base:1.70,kind:'rear'});
  }else if(role==='leaf'){
    // Tall cage collection body, ribbed frames and real dark perforation gaps.
    section(g,bed0,bed1,W*.455,1.19,2.20,paint,.064);
    for(const side of [-1,1]){
      panel(g,side,W*.459,2.18,2.66,bed0+.08,bed1-.08,COLORS.trim,'trim',.018);
      for(let z=bed0+.14;z<bed1-.10;z+=.26)panel(g,side,W*.474,2.17,2.64,z,z+.055,paint,'paint',.009);
      for(const y of [2.22,2.47,2.64])panel(g,side,W*.478,y-.022,y+.022,bed0+.08,bed1-.08,paint,'paint',.006);
    }
    const pane=new THREE.Group();pane.position.set(0,1.72,bed0-.015);dynamic.add(pane);
    box(pane,W*.81,.78,.08,0,0,0,paint,'paint',.025);box(pane,.21,.045,.09,0,-.24,-.02,COLORS.black,'trim');
    doors.push({pivot:pane,base:1.72,kind:'rear'});
  }else if(role==='fire'){
    // Compact urban rescue pumper silhouette (existing truck physics size).
    // Distinct compartment doors and generic ladders, no real logos.
    section(g,bed0,bed1,W*.47,1.14,2.65,paint,.08);
    for(const side of [-1,1]){
      for(let z=bed0+.11;z<bed1-.16;z+=.68){
        const end=Math.min(z+.60,bed1-.08);panel(g,side,W*.472,1.30,2.33,z,end,COLORS.black,'trim',.016);
        panel(g,side,W*.489,1.34,2.28,z+.04,end-.04,COLORS.alloy,'metal',.012);
        for(let y=1.40;y<2.27;y+=.083)panel(g,side,W*.506,y-.009,y+.009,z+.06,end-.055,COLORS.steel,'metal');
        box(g,.025,.034,.18,side*W*.511,1.45,(z+end)/2,COLORS.black,'trim',.004);
      }
      for(let z=bed0+.23;z<bed1-.17;z+=.29)tube(g,.018,[-W*.28,2.70,z],[W*.28,2.70,z],COLORS.alloy,'metal');
      tube(g,.029,[side*W*.28,2.70,bed0+.15],[side*W*.28,2.70,bed1-.06],COLORS.steel,'metal');
    }
    box(g,W*.78,.11,.27,0,.91,bed0+.01,COLORS.steel,'metal',.016);
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const z=bed0-.025,x=side*(.09+i*.17);
      const strip=box(g,.11,.34,.021,x,1.44,z,i%2?0xe6bd3d:0xc83b35,'paint',.004);strip.rotation.z=side*.48;
    }
  }else if(role==='salt'){
    // Open, tapering winter hopper with visual salt surface and an original
    // rounded blade. All equipment stays in the previously validated envelope.
    for(const side of [-1,1])quad(g,[[side*W*.29,1.16,bed0+.08],[side*W*.29,1.16,bed1-.08],[side*W*.43,2.10,bed1-.08],[side*W*.43,2.10,bed0+.08]],paint,'paint');
    quad(g,[[-W*.29,1.16,bed0+.08],[W*.29,1.16,bed0+.08],[W*.43,2.10,bed0+.08],[-W*.43,2.10,bed0+.08]],paint,'paint');
    quad(g,[[-W*.29,1.16,bed1-.08],[W*.29,1.16,bed1-.08],[W*.43,2.10,bed1-.08],[-W*.43,2.10,bed1-.08]],paint,'paint');
    section(g,bed0+.16,bed1-.16,W*.33,1.18,1.83,0xbcbab0,.052,'trim');
    for(const side of [-1,1])tube(g,.035,[side*W*.43,2.10,bed0+.06],[side*W*.43,2.10,bed1-.06],COLORS.steel,'metal');
    loft(g,[[front-.17,W*.46,.35,.76,.04],[front-.09,W*.465,.32,.77,.055],[front-.018,W*.45,.32,.67,.03]],0xd07425);
    box(g,W*.89,.06,.033,0,.34,front-.01,COLORS.trim,'trim',.006);
  }else{
    // Low-profile mechanical sweeper: rounded tank, side access, visible
    // brush modules and shell detailing; brushes rotate with vehicle motion.
    loft(g,[[bed0,W*.37,1.18,2.18,.16],[bed0+.27,W*.43,1.18,2.47,.24],[bed1-.20,W*.43,1.18,2.47,.23],[bed1,W*.36,1.18,2.30,.18]],paint);
    for(const side of [-1,1]){
      panel(g,side,W*.43,1.38,2.13,bed0+.32,bed1-.23,COLORS.trim,'trim',.033);
      panel(g,side,W*.449,1.42,2.09,bed0+.37,bed1-.28,paint,'paint',.024);
      for(let z=bed0+.48;z<bed1-.40;z+=.11)panel(g,side,W*.47,1.74,1.95,z,z+.035,COLORS.black,'trim');
      const brush=new THREE.Group();brush.position.set(side*(W*.5-.31),.24,mid);dynamic.add(brush);
      mesh(brush,cached('brush-core',()=>new THREE.CylinderGeometry(.27,.27,.14,24)),mat(COLORS.trim,'trim'));
      for(let i=0;i<32;i++){const a=i*Math.PI/16,v=box(brush,.032,.095,.30,.15*Math.sin(a),-.03,.15*Math.cos(a),0x6d6250,'rubber',.005);v.rotation.y=a;}
      batch(brush,'civic-sweeper-brush');brushes.push(brush);
      tube(g,.075,[side*W*.31,1.20,mid],[side*(W*.5-.31),.40,mid],COLORS.steel,'metal');
    }
  }
  for(const side of [-1,1])sign(g,role,NAMES[role],1.37,.22,side*(W*.51),role==='salt'?1.72:2.16,mid,side*Math.PI/2);
}
/** Real close mesh; dynamic doors/lamps and wheel groups preserve caller API. */
export function handcraftedCivicVehicle(role,kind,variant,dims){
  if(!HANDCRAFTED_CIVIC_ROLES.includes(role))return null;
  const g=new THREE.Group(),dynamic=new THREE.Group();g.add(dynamic);
  const {len:L,width:W,wheelR:R}=dims,bus=role==='school';
  const axles=[-L/2+(bus?2.7:1.12),L/2-(bus?2.8:1.07)],doors=[],lamps=[],brushes=[];
  if(role==='fire'&&kind==='plow')fireBody(g,dynamic,lamps,W,L,R,axles);else if(bus)school(g,dynamic,doors,lamps,W,L,R,axles);else if(kind==='pickup')pickup(g,dynamic,doors,lamps,W,L,R,axles,role);else if(kind==='plow')truck(g,dynamic,doors,lamps,brushes,W,L,R,axles,role);else van(g,dynamic,doors,lamps,W,L,R,axles,role);
  const rolling=wheels(g,W,R,axles,role);
  // Static material batches keep expensive body silhouette refinements from
  // turning into dozens of individual draws; dynamic hardware stays separate.
  batch(g,'civic-art:'+role+':'+L+':'+W+':'+R);for(const d of doors)batch(d.pivot);batch(dynamic);
  let opening=0;g.userData={wheels:rolling,dims,kind,body:kind,name:NAMES[role],
    handcraftedCivic:true,servicePose:(state,dt,t)=>{
      const pose=serviceVisualPose(role,state,opening,dt,t);opening=pose.open;
      for(const d of doors){if(d.kind==='fold')d.pivot.rotation.y=d.side*opening*1.38;else if(d.kind==='rear')d.pivot.position.y=d.base+opening*.56;else d.pivot.position.z=d.base-opening*d.track;}
      for(const l of lamps){const on=l.channel==='brake'?pose.brake:pose[l.channel]===l.side;l.material.emissiveIntensity=on?(l.channel==='brake'?.78:1.15):0;}
      for(const b of brushes)b.rotation.y+=Math.min(4,Math.abs(state.speed||0)*.9)*dt;
      g.userData.serviceVisual=pose;
    },disposeService:()=>{for(const l of lamps)l.material.dispose();for(const m of dynamic.children)if(m.isMesh)m.geometry.dispose();for(const d of doors)for(const m of d.pivot.children)if(m.isMesh)m.geometry.dispose();}};
  if(role==='fire'&&kind==='plow')g.userData.eye=[W*.205,2.08,L/2-.81];
  return g;
}

// Distance proxy: real curved longitudinal silhouettes and wheel/roof geometry,
// but omit close-sized fasteners, window seals, equipment ribs and cabin seats.
// Four rolling wheel groups and the same class dimensions remain intact.
function farWheels(g,W,R,axles){
  const result=[],tyre=R>.445?.255:.235;
  const profile=[[R*.66,-tyre/2+.02],[R*.86,-tyre/2],[R*.98,-tyre*.31],[R,0],[R*.98,tyre*.31],[R*.86,tyre/2],[R*.66,tyre/2-.02]].map(v=>new THREE.Vector2(...v));
  for(const side of [-1,1])for(const z of axles){
    const w=new THREE.Group();w.position.set(side*(W/2-.11),R,z);
    mesh(w,cached('far-civic-tire:'+R,()=>new THREE.LatheGeometry(profile,20).rotateZ(Math.PI/2)),mat(COLORS.rubber,'rubber'));
    mesh(w,cached('far-civic-rim:'+R,()=>new THREE.CylinderGeometry(R*.61,R*.61,.035,16).rotateZ(Math.PI/2)),mat(COLORS.steel,'metal'),side*tyre*.46,0,0);
    batch(w,'far-civic-wheel:'+R+':'+side);g.add(w);result.push(w);
  }return result;
}
export function farCivicVehicle(role,kind,variant,dims){
  if(!HANDCRAFTED_CIVIC_ROLES.includes(role))return null;
  const g=new THREE.Group(),dyn=new THREE.Group();g.add(dyn);
  const {len:L,width:W,wheelR:R}=dims,paint=PAINT[role],front=L/2,back=-front,bus=role==='school',pickup=kind==='pickup',heavy=kind==='plow',medic=role==='ambulance';
  const top=bus?1.17:pickup?.90:heavy?1.11:.97,roof=bus?3.01:pickup?2.06:heavy?2.54:2.65;
  const hood=front-(bus?1.92:pickup?1.32:heavy?1.45:role==='mail'?.70:role==='parcel'?.82:role==='supply'?1.08:.98),cabEnd=pickup?-.27:heavy?.25:medic?hood-1.20:back+.15;
  const axles=[back+(bus?2.7:1.12),front-(bus?2.8:1.07)];
  if(role==='fire'&&kind==='plow'){
    const lamps=[];fireBody(g,dyn,lamps,W,L,R,axles,true);
    const rolling=farWheels(g,W,R,axles);batch(g,'civic-far-fire:'+L+':'+W+':'+R);batch(dyn);
    let opening=0;g.userData={wheels:rolling,dims,kind,body:kind,name:NAMES[role],civicDistanceProxy:true,
      servicePose:(state,dt,t)=>{const pose=serviceVisualPose(role,state,opening,dt,t);opening=pose.open;
        for(const l of lamps)l.material.emissiveIntensity=pose[l.channel]===l.side?.90:0;g.userData.serviceVisual=pose;},
      disposeService:()=>{for(const l of lamps)l.material.dispose();for(const m of dyn.children)if(m.isMesh)m.geometry.dispose();}};
    return g;
  }
  lowerChassis(g,W,L,R,axles,paint,top);
  loft(g,[[hood-.07,W*.44,top,bus?1.70:1.47,.09],[front-.18,W*.38,top,bus?1.46:1.30,.08],[front-.035,W*.34,top,bus?1.41:1.29,.05]],paint);
  frontFenders(g,W,front,hood,R,paint,top);
  const passengerRoof=medic?2.30:roof;
  section(g,cabEnd,hood-.15,W*.477,top,passengerRoof,paint,.12);
  frontGlass(g,W*.42,bus?1.72:pickup?1.35:1.50,passengerRoof-.25,hood+.085,hood-.28);
  for(const side of [-1,1]){
    const x=W*.48;
    if(bus){
      const z0=back+.23,z1=hood-.17,n=10,pitch=(z1-z0)/n;
      for(let i=0;i<n;i++)panel(g,side,x,1.86,2.45,z0+i*pitch+.06,z0+(i+1)*pitch-.065,COLORS.glassSide,'glass',.01);
      for(const y of [1.42,1.63,1.09])panel(g,side,x+.02,y-.022,y+.022,z0,z1,COLORS.black);
    }else{
      const z0=hood-(pickup||heavy?1.42:1.12);
      panel(g,side,x,Math.min(1.62,passengerRoof-.58),passengerRoof-.28,z0,hood-.16,COLORS.glassSide,'glass',.023);
      panel(g,side,x+.018,1.42,1.51,z0,hood-.08,COLORS.black);
    }
    mirror(g,W,side,Math.min(2.04,roof-.30),hood-.36,bus);
  }
  if(medic)section(g,back+.13,cabEnd,W*.481,top,roof,paint,.14);
  if(pickup){
    if(role==='tow')section(g,back+.13,cabEnd-.06,W*.48,top,1.14,COLORS.steel,.045,'metal');
    else{
      box(g,W*.83,.11,cabEnd-back-.20,0,1.01,(cabEnd+back+.13)/2,COLORS.trim,'trim',.01);
      for(const side of [-1,1])panel(g,side,W*.473,1.00,1.39,back+.13,cabEnd-.05,paint,'paint',.025);
      box(g,W*.90,.38,.11,0,1.19,back+.13,paint,'paint',.02);
    }
  }else if(heavy){
    const h=role==='salt'?2.10:role==='sweeper'?2.47:2.65;
    const r=role==='refuse'||role==='sweeper'?.18:.07;
    loft(g,[[back+.13,W*(role==='salt'?.40:.42),1.17,h-.22,r],[back+.43,W*.46,1.17,h,r],[cabEnd-.12,W*.46,1.17,h,r]],paint);
    if(role==='sweeper')for(const side of [-1,1])mesh(g,cached('far-brush',()=>new THREE.CylinderGeometry(.30,.32,.11,16)),mat(COLORS.trim),side*(W/2-.31),.24,(back+cabEnd)/2);
    if(role==='salt')box(g,W*.90,.40,.12,0,.52,front-.04,0xd07425,'paint',.035);
    if(role==='fire')for(const side of [-1,1])panel(g,side,W*.472,1.34,2.29,back+.28,cabEnd-.29,COLORS.alloy,'metal',.02);
  }else if(!bus){
    const stripe=medic?0xaf3b36:COLORS.blue;
    for(const side of [-1,1])panel(g,side,W*.488,1.37,1.47,back+.23,hood-.18,stripe,'paint');
  }
  section(g,front-.14,front-.015,W*.45,.45,.66,COLORS.trim,.04,'trim');
  section(g,back+.02,back+.14,W*.45,.48,.67,COLORS.trim,.04,'trim');
  box(g,W*.48,.27,.045,0,1.02,front+.015,COLORS.black,'trim',.025);
  for(const side of [-1,1]){
    box(g,.29,.14,.042,side*(W/2-.25),1.07,front+.023,COLORS.white,'glass',.018);
    box(g,.15,.20,.039,side*(W/2-.17),1.0,back-.018,COLORS.red,'glass',.02);
    if(!bus)sign(g,role,NAMES[role],pickup?.8:1.4,.19,side*(W*.50),pickup?1.19:heavy?2.08:1.92,pickup?hood-.58:back+1.15,side*Math.PI/2);
  }
  if(bus)sign(g,role,'SCHOOL BUS',W*.62,.26,0,2.72,hood+.09);
  const workMaterial=new THREE.MeshStandardMaterial({color:bus||medic||role==='fire'?0xac3330:0xcb933b,emissive:bus||medic||role==='fire'?0xac3330:0xcb933b,emissiveIntensity:0,roughness:.35});
  if(bus||medic||heavy||['utility','tow','construction'].includes(role)){
    for(const side of [-1,1])mesh(dyn,rounded(.22,.105,.16,.014),workMaterial,side*W*.26,bus?2.74:roof+.045,bus?hood+.09:hood-.48);
  }
  const rolling=farWheels(g,W,R,axles);batch(g,'civic-far:'+role+':'+L+':'+W+':'+R);
  let opening=0;g.userData={wheels:rolling,dims,kind,body:kind,name:NAMES[role],servicePose:(state,dt,t)=>{
    const pose=serviceVisualPose(role,state,opening,dt,t);opening=pose.open;workMaterial.emissiveIntensity=(pose.red||pose.amber||pose.work)?.65:0;g.userData.serviceVisual=pose;
  },disposeService:()=>workMaterial.dispose(),civicDistanceProxy:true};
  return g;
}
