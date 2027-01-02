import * as THREE from '/vendor/three.module.min.js';
import {network} from './rail_data.mjs';
import {createRailTraffic,trackSegments} from './rail_core.mjs';

const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78});
const box=new THREE.BoxGeometry(), wheel=new THREE.CylinderGeometry(.47,.47,.2,12).rotateX(Math.PI/2);

// Batch each car into a single reusable geometry, in local metres with +X forward.
function carModel(kind,color) {
  const xyz=[],rgb=[],normals=[], paint=new THREE.Color();
  function part(x,h,z,l,w,d,tint,source=box) {
    const {position:p,normal:n}=source.attributes;
    paint.set(tint);
    for(const i of source.index.array) {
      xyz.push(x+p.getX(i)*l,h+p.getY(i)*w,z+p.getZ(i)*d);
      rgb.push(paint.r,paint.g,paint.b);
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
    }
  }
  const dark=0x24282c, steel=0x84898c, ink=0x142739, yellow=0xf3b536;
  part(0,1,0,19.4,.35,3,dark);
  part(0,.83,0,20,.23,.27,steel);
  part(0,.7,0,8,.74,2.1,dark);
  for(const s of [-1,1]) {
    part(s*7,.59,0,4.3,.38,1.42,dark);
    for(const v of [-1,1])for(const u of [-1.28,1.28]) {
      part(s*7+u,.46,v*.754,1,1,1,0x3d3d3e,wheel);
      part(s*7+u,.46,v*.874,.44,.44,.5,steel,wheel);
    }
  }
  if(kind==='engine') {
    part(-2,2.55,0,14.8,2.9,2.48,color);
    part(6.1,2.78,0,3.85,3.4,2.97,color);
    part(8.62,2,0,2.3,1.8,2.72,yellow);
    part(6.62,3.58,0,2.93,.88,3.01,ink);
    part(6.1,4.49,0,4.15,.16,3.1,steel);
    part(-3.2,4.08,0,6,.21,2.31,dark);
    part(9.55,1.03,0,.27,.76,3,dark);
    for(const s of [-1,1]){
      part(9.82,2.42,s*.88,.12,.28,.34,0xfff6ce);
      part(-2,1.41,s*1.26,14.75,.3,.06,yellow);
      part(-2,2.05,s*1.44,14.72,.06,.06,steel);
      for(let i=0;i<9;i++)part(-9+i*1.75,1.6,s*1.44,.06,.96,.06,steel);
      for(let i=0;i<10;i++)part(-8.7+i*.49,3.17,s*1.25,.31,1.05,.04,dark);
    }
  } else if(kind==='coach') {
    part(0,2.55,0,19.6,2.94,3.02,0xc0c7cc);
    part(0,4.09,0,19.48,.28,2.83,steel);
    part(0,2.97,0,19.98,2.18,1.22,dark);
    for(const s of [-1,1]){
      part(0,2.15,s*1.52,19.56,.24,.035,0x214a72);
      part(0,2.4,s*1.52,19.56,.1,.035,0xb23832);
      for(let i=0;i<12;i++)part(-7.37+i*1.34,3.1,s*1.52,1.15,.91,.05,ink);
      for(const u of [-9,9]){
        part(u,2.56,s*1.52,1.07,2.63,.055,steel);
        part(u,3.14,s*1.56,.61,.8,.055,ink);
      }
    }
  } else {
    part(0,2.84,0,19,3.38,2.98,color);
    part(0,4.56,0,19.12,.1,3.05,steel);
    for(const s of [-1,1]){
      for(let i=0;i<17;i++)part(-9.28+i*1.16,2.88,s*1.5,.102,3.22,.09,color);
      part(0,2.81,s*1.55,3.69,3.21,.08,dark);
      part(0,2.81,s*1.61,3.47,3.01,.07,color);
      for(const u of [-8.6,-3,3,8.6])part(u,1.36,s*1.51,.6,.13,.08,yellow);
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [name,values] of [['position',xyz],['normal',normals],['color',rgb]])g.setAttribute(name,new THREE.Float32BufferAttribute(values,3));
  return g;
}

// Tile the sleeper and crushed stone pattern instead of drawing a mesh per tie.
function bedMaterial(){
  const data=new Uint8Array(128*32*4);
  let seed=29;
  for(let y=0;y<32;y++)for(let x=0;x<128;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const v=(seed>>>26)-32, tie=x>14&&x<113&&y>9&&y<22;
    const a=tie?64+v*.42:121+v;
    data.set([a+6,a,a-10,255],(y*128+x)*4);
  }
  const texture=new THREE.DataTexture(data,128,32);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return new THREE.MeshStandardMaterial({map:texture,roughness:1});
}
const bed=bedMaterial(), metal=new THREE.MeshStandardMaterial({color:0xaaa69c,metalness:.32,roughness:.55});
const bank=new THREE.MeshStandardMaterial({color:0x6b6154,roughness:1});
for(const track of network.tracks) {
  const points=track.points;
  track.bounds=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),
    Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
}

// Geometry belongs to the streamed chunk and is disposed by its normal unload path.
export function buildRailTile(x,y,add) {
  const segments=trackSegments(x,y);
  if(!segments)return;
  const layers=[[],[],[]],uv=[];
  for(const {a,b,bridge} of segments){
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(length<.01)continue;
    const point=(p,w,h)=>[p[0]-dy*w/length,p[2]+h,-p[1]-dx*w/length];
    function strip(k,l,r,h,z=h){
      const A=point(a,l,h),B=point(b,l,h),C=point(b,r,z),D=point(a,r,z);
      layers[k].push(...A,...B,...C,...A,...C,...D);
    }
    strip(0,-1.75,1.75,.1);
    const t=Math.max(1,Math.round(length/.69));
    uv.push(0,0,0,t,1,t,0,0,1,t,1,0);
    for(const w of [-.754,.754]){
      strip(1,w-.048,w+.048,.19);
      strip(1,w-.048,w-.048,.095,.19);
      strip(1,w+.048,w+.048,.19,.095);
    }
    const depth=bridge?-.36:-1.65, width=bridge?1.76:2.55;
    strip(2,-width,-1.75,depth,.1);strip(2,1.75,width,.1,depth);
    if(bridge)strip(2,1.75,-1.75,depth);
  }
  layers.forEach((pos,i)=>{
    if(!pos.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    if(!i)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    add(g,[bed,metal,bank][i],false).name='railway';
  });
}

export function onRailBed(x,y){
  const segments=trackSegments(x,y);
  if(!segments)return false;
  for(const {a,b} of segments){
    if(x<Math.min(a[0],b[0])-3||x>Math.max(a[0],b[0])+3||y<Math.min(a[1],b[1])-3||y>Math.max(a[1],b[1])+3)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
    if((a[0]+dx*t-x)**2+(a[1]+dy*t-y)**2<8.41)return true;
  }
  return false;
}

function crossingModel(){
  const group=new THREE.Group(), steel=new THREE.MeshStandardMaterial({color:0x797a76});
  const white=new THREE.MeshStandardMaterial({color:0xe1ddd0});
  const dark=new THREE.MeshStandardMaterial({color:0x1f2226});
  const arms=[], red=new THREE.MeshStandardMaterial({color:0xca301e});
  const lamps=[0,1].map(()=>new THREE.MeshBasicMaterial({color:0x571817}));
  const lens=new THREE.CylinderGeometry(.15,.15,.08,12).rotateZ(Math.PI/2);
  for(const side of [-1,1]){
    const mast=new THREE.Group();
    group.add(mast);
    function beam(mat,y,l,h,w){
      const m=new THREE.Mesh(box,mat);m.scale.set(l,h,w);m.position.y=y;mast.add(m);return m;
    }
    const arm=new THREE.Group();
    mast.add(arm);arms.push(arm);arm.position.set(.24*side,1.08,0);
    for(let j=0;j<8;j++){
      const stripe=new THREE.Mesh(box,j%2?red:white);
      stripe.scale.set(.11,.15,.83);
      stripe.position.z=(j+.5)*.83*side;arm.add(stripe);
    }
    beam(steel,2.05,.14,4.1,.14);
    mast.userData.panel=beam(dark,2.5,.26,.47,1.24);
    for(const s of [-1,1]){
      beam(white,3.51,.12,.2,1.67).rotation.x=s*.56;
      const light=new THREE.Mesh(lens,lamps[s>0?1:0]);
      light.position.set(.17*side,2.5,s*.37);mast.add(light);
    }
  }
  return {group,lamps,arms};
}

export function createRailway(scene,low,ground) {
  const traffic=createRailTraffic(), pool=[], signs=[], models=new Map();
  function geometry(train,j){
    const kind=!j?'engine':train.passenger?'coach':'boxcar';
    const color=!j?(train.passenger?0x28587c:0x213e56):train.passenger?0xabb2bb:[0x98412b,0xc88436,0x38555b,0x714638][j%4];
    const key=kind+color;
    if(!models.has(key))models.set(key,carModel(kind,color));
    return models.get(key);
  }
  let clock=0;
  function tick(dt,actor){
    clock+=dt;
    traffic.tick(dt,actor);
    let used=0;
    for(const {pose,train,j} of traffic.nearby){
      const g=geometry(train,j);
      if(!pool[used]){
        const mesh=new THREE.Mesh(g,material);
        mesh.name='rail car';mesh.castShadow=!low;mesh.receiveShadow=true;
        scene.add(mesh);pool.push(mesh);
      }
      const m=pool[used++];
      m.visible=true;m.geometry=g;
      m.position.set(pose.x,pose.z,-pose.y);
      m.rotation.set(0,pose.heading,pose.pitch,'YXZ');
    }
    for(let i=used;i<pool.length;i++)pool[i].visible=false;
    let count=0;
    for(const c of network.roads){
      if(Math.abs(c.x-actor.x)>220||Math.abs(c.y-actor.y)>220)continue;
      if(!signs[count]){const sign=crossingModel();scene.add(sign.group);signs.push(sign);}
      const sign=signs[count++], {group,lamps,arms}=sign;
      const target=traffic.warnings.includes(c)?1:0;
      if(sign.crossing!==c){sign.crossing=c;sign.lower=target;}
      sign.lower+=Math.max(-dt/3,Math.min(dt/3,target-sign.lower));
      group.visible=true;
      const active=!!target;
      for(let i=0;i<2;i++){
        const side=i?1:-1, m=group.children[i], co=Math.cos(c.heading),si=Math.sin(c.heading);
        const x=c.x+side*(co*c.reach-si*6.8), y=c.y+side*(si*c.reach+co*6.8);
        m.position.set(x,ground(x,y),-y);m.rotation.y=c.heading;
        arms[i].visible=c.gate;
        arms[i].rotation.x=-side*(1-sign.lower)*Math.PI*.48;
        m.userData.panel.visible=c.gate||c.lights;
        for(const child of m.children)if(child.material===lamps[0]||child.material===lamps[1])child.visible=m.userData.panel.visible;
        lamps[i].color.set(active && (Math.floor(clock*2.4)%2===i)?0xff2513:0x521817);
      }
    }
    for(let i=count;i<signs.length;i++)signs[i].group.visible=false;
  }
  return {...traffic,tick};
}

export function drawRailMap(ctx,w,h,project,scale,mini,traffic){
  const [a,b]=project([0,0]);
  const left=(-a-10)/scale,right=(w-a+10)/scale,bottom=(b-h-10)/scale,top=(b+10)/scale;
  ctx.save();
  ctx.lineCap='butt';
  ctx.beginPath();
  for(const track of network.tracks){
    if(track.tier===0&&scale<.16)continue;
    const [x,y,X,Y]=track.bounds;
    if(x>right||X<left||y>top||Y<bottom)continue;
    let started=false;
    for(const pt of track.points){
      if(!started)ctx.moveTo(...project(pt));else ctx.lineTo(...project(pt));
      started=true;
    }
  }
  ctx.strokeStyle='#131d26';ctx.lineWidth=mini?2.8:3.6;ctx.stroke();
  ctx.setLineDash([4,3]);ctx.lineWidth=mini?1.2:1.65;ctx.strokeStyle='#e3c699';ctx.stroke();
  ctx.setLineDash([]);
  for(const train of traffic.trains){
    if(train.x<left||train.x>right||train.y<bottom||train.y>top)continue;
    const [x,y]=project([train.x,train.y]);
    ctx.beginPath();ctx.arc(x,y,mini?3:4,0,Math.PI*2);
    ctx.fillStyle=train.passenger?'#61e0fe':'#ff9e42';ctx.fill();
    ctx.lineWidth=1.5;ctx.strokeStyle='#15252b';ctx.stroke();
  }
  const [x,y]=project(network.station);
  if((mini||scale>.26)&&x>-110&&x<w+110&&y>-20&&y<h+20){
    ctx.translate(x,y);
    ctx.fillStyle='#10304a';ctx.fillRect(-9,-9,18,18);
    ctx.strokeStyle='#8ae0ff';ctx.lineWidth=1.5;ctx.strokeRect(-9,-9,18,18);
    ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.fillText('R',0,1);

  }
  ctx.restore();
}
