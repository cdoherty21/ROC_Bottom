// Vehicles. Cars, SUVs, pickups and vans are modern generic bodies built by car_core.mjs in the proportions and
// colours registered in Monroe County (NY DMV); car3d.js gives them paint, glass, lamps and plates. So are the bus
// and the plow. Names are parody; no real makes, models or badges.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {TRAFFIC_MIX, bodyFor, BODIES} from './car_core.js?v=5abae64f22';
import {carModel,distantCar,requestBody} from './car3d.js?v=5abae64f22';
import {serviceVisualPose} from './traffic_motion.js?v=5abae64f22';
import {handcraftedCivicVehicle,farCivicVehicle} from './civic_fleet_art.js?v=5abae64f22';
import {createWheelContact} from './wheel_contact3d.js?v=5abae64f22';

const M = {};
const mat = (key, make) => M[key] || (M[key] = make());
// Cars: size comes from the body that a kind and variant pick (bodyDims); len/width here are the kind's usual size.
export const KINDS = {
  hatch: {name: 'Lilac Hatch', len: 4.33, width: 1.80, wheelR: .32},
  police: {name: 'Patrol Cruiser', len: 4.98, width: 1.99, wheelR: .385, color: 0x16213a},
  sedan: {name: 'Ontario Sedan', len: 4.89, width: 1.84, wheelR: .335},
  suv: {name: 'Seabreeze SUV', len: 4.65, width: 1.86, wheelR: .362},
  pickup: {name: 'Plowmaster 2500', len: 5.89, width: 2.03, wheelR: .415},
  taxi: {name: 'Flower City Cab', len: 4.89, width: 1.84, wheelR: .335, color: 0xf2b61c},
  van: {name: 'Garbage Plate Express', len: 5.98, width: 2.06, wheelR: .355, color: 0xf1ede4},
  plow: {name: 'Lake-Effect Plow', len: 6.6, width: 2.4, wheelR: .52, color: 0xd9641a},
  bus: {name: 'ROC Transit bus', len: 12.2, width: 2.55, wheelR: .49, color: 0x0b4f86}, // 12 m, low floor; doors on the right (kerb) side
};
export {TRAFFIC_MIX};
const NAMES = {crossoverB: 'Seabreeze Trail', crossCoupe: 'East Ave Coupe SUV', suvXL: 'Lake Avenue Land Yacht', offroad: 'Bristol Hills 4x4', pickupB: 'Plowmaster Midnight', suv3: 'Irondequoit Three-Row', wagon: 'Finger Lakes Wagon', minivan: 'Carpool Lane Minivan', sedanC: 'Park Ave Compact', midpickup: 'Charlotte Pickup'};
export function bodyDims(kind, variant = 0) { const b = BODIES[bodyFor(kind, variant)]; return b ? {len: b.len, width: b.width, height:b.height, wheelR: b.wheelR} : KINDS[kind] || KINDS.sedan; }

// One soft contact mesh per vehicle, independent of wheel rotation.
const contactShapes=new Map();
function grounded(car,key) {
  if(!contactShapes.has(key)){
    const pos=[],rgba=[];
    for(const {position:{x,z}} of car.userData.wheels){
      for(let i=0;i<12;i++){
        pos.push(x,.014,z);rgba.push(0,0,0,.76);
        for(const j of [i,i+1]){
          const a=j*Math.PI/6;
          pos.push(x+.33*Math.cos(a),.014,z+.48*Math.sin(a));rgba.push(0,0,0,0);
        }
      }
    }
    const d=car.userData.dims;
    if(d){ // soft occlusion under the whole body: dark in the middle, gone just past the bumpers
      const X=[-1.12,-.8,0,.8,1.12].map(v=>v*d.width/2),Z=[-1.07,-.86,0,.86,1.07].map(v=>v*d.len/2);
      const dark=(i,j)=>(i===0||i===4||j===0||j===4)?0:.62;
      for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(const [a,b] of [[0,0],[1,1],[1,0],[0,0],[0,1],[1,1]]){pos.push(X[i+a],.012,Z[j+b]);rgba.push(0,0,0,dark(i+a,j+b));}
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
    contactShapes.set(key,geo);
  }
  const shadow=mat('contact',()=>new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  const fallback=new THREE.Mesh(contactShapes.get(key),shadow);car.add(fallback);
  const w=car.userData.wheels.map(wheel=>({wheel,radius:wheel.position.y,halfWidth:(BODIES[car.userData.body]?.tyre??.235)/2,axis:'x'}));let exact=null;
  // Retain the existing shared batch for the showroom and distant models,
  // but the close driven/parked player car uses its actual top surface.
  car.userData.updateGroundContact=(ground,enabled=true,low=true)=>{
    if(!enabled){exact?.hide();fallback.visible=true;return;}
    fallback.visible=false;(exact??=createWheelContact(car,w,car.userData.dims)).update(ground,true,low);
  };
  car.userData.disposeGroundContact=()=>{exact?.dispose();exact=null;};
  return car;
}
// kind + variant pick the body; opts: {low, parked (lamps off), far (fewer triangles)}.
export function vehicleModel(kindId, color, variant = 0, opts = {}) {
  const k = KINDS[kindId] || KINDS.sedan, name = kindId === 'bus' || kindId === 'plow' ? kindId : bodyFor(KINDS[kindId] ? kindId : 'sedan', variant);
  const paint=kindId==='police'?((variant&2)?0x172b4e:0xf6f5f2):(k.color??color);
  const car = carModel(name, paint, variant, opts);
  car.userData.kind = kindId; car.userData.name = kindId==='police'?((variant&2?'State':'City')+' '+(variant&1?'Patrol Sedan':'Patrol SUV')):NAMES[name] || (BODIES[name]?.tune ? BODIES[name].label : k.name); return grounded(car, 'body:' + name);
}

// Build the close model only as it approaches the camera. Hysteresis keeps
// cars moving alongside the player from swapping back and forth every frame.
export function trafficModel(kind,color,variant,low){
  const name=bodyFor(kind,variant);
  if(!name||kind==='taxi'||kind==='police')return vehicleModel(kind,color,variant,{low});
  const root=new THREE.Group(), far=distantCar(name,color,low);
  root.add(far);
  let near;
  root.userData.updateRange=d2=>{
    const threshold=(low?48:70)+(near?.visible?10:0);
    const ready=near || (d2<(threshold+54)**2 && requestBody(name,low));
    const close=!!ready && d2<threshold*threshold;
    if(close&&!near){
      near=vehicleModel(kind,color,variant,{low});
      root.add(near);
    }
    if(near)near.visible=close;
    far.visible=!close;
    return close?near:null;
  };
  return root;
}

// Original fictional municipal fleet; no manufacturer logos or real schedules.
// Same physical envelope and contact support as the corresponding traffic class.
export function serviceVehicleModel(role,kind=role==='school'?'bus':'van',variant=0){
  const art=handcraftedCivicVehicle(role,kind,variant,bodyDims(kind,variant));
  return art?grounded(art,'handcrafted-service:'+role+':'+kind+':'+variant):legacyServiceVehicleModel(role,kind,variant);
}
// Ordinary AI service vehicles share the same bounded distance upgrade pattern
// as the civilian fleet. The low-detail body retains authored role silhouette,
// wheels, markings and flashing service lamps; fine geometry appears nearby.
export function serviceTrafficModel(role,kind,variant=0,low=true){
  const dims=bodyDims(kind,variant),proxy=farCivicVehicle(role,kind,variant,dims);
  if(!proxy)return legacyServiceVehicleModel(role,kind,variant);
  const root=new THREE.Group(),far=grounded(proxy,'far-civic:'+role+':'+kind+':'+variant),limit=low?39:62;
  root.add(far);let near=null,last=null,wasNear=false;
  root.userData={dims,kind,civicLOD:'far',servicePose:(state,dt,t)=>{
    last={state,dt,t};far.userData.servicePose(state,dt,t);near?.userData.servicePose(state,dt,t);
    root.userData.serviceVisual=(near?.visible?near:far).userData.serviceVisual;
  },updateRange:(d2)=>{
    const close=d2<(limit+(wasNear?8:0))**2;
    if(close&&!near){near=serviceVehicleModel(role,kind,variant);root.add(near);
      if(last)for(let j=0;j<6;j++)near.userData.servicePose(last.state,.16,last.t);}
    if(near)near.visible=close;far.visible=!close;wasNear=close;root.userData.civicLOD=close?'near':'far';
    return close?near:null;
  }};
  return root;
}
// Keep the exact preceding art available for matched-camera QA and other
// service roles until their independent hand-authored variants are ready.
export function legacyServiceVehicleModel(role,kind=role==='school'?'bus':'van',variant=0){
  const bus=role==='school',dims=bodyDims(kind,variant),{len:L,width:W,wheelR:R}=dims;
  const g=new THREE.Group(),paint=({school:0xf3b827,mail:0xeeeae2,refuse:0x39715a,parcel:0x45677f,supply:0xe8e4d8,construction:0xe5ab30,utility:0xd9c56a,landscaping:0x61734d,parks:0x73945b,tow:0x424e60,ambulance:0xf3f0e7,fire:0xb63e32,sweeper:0xc97827,leaf:0x99633c,salt:0xe29531}[role]||0xeeeae2);
  const pickup=kind==='pickup',truck=kind==='plow',cabOnly=pickup||truck,doors=[],lampMaterials=[],brushes=[];
  const material=(v)=>mat('service:'+v,()=>new THREE.MeshStandardMaterial({color:v,roughness:v===0x526b78?.27:v===0x242729?.84:.48,metalness:v===0x526b78?.12:.08}));
  const box=(w,h,d,x,y,z,c,round=0)=>{const key='svcbox:'+w+':'+h+':'+d+':'+round;
    const geo=serviceGeos.get(key)||(round?bevelBody(w,h,d,round):new THREE.BoxGeometry(w,h,d));serviceGeos.set(key,geo);
    const m=new THREE.Mesh(geo,material(c));m.position.set(x,y,z);g.add(m);return m;};
  const dynamic=new THREE.Group();g.add(dynamic);
  const lamp=(w,h,d,x,y,z,c,channel,side)=>{
    const key='svclamp:'+w+':'+h+':'+d;let geo=serviceGeos.get(key);if(!geo){geo=new THREE.BoxGeometry(w,h,d);serviceGeos.set(key,geo);}
    const m=new THREE.MeshStandardMaterial({color:c,roughness:.42,emissive:c,emissiveIntensity:0});lampMaterials.push({m,channel,side});
    const lens=new THREE.Mesh(geo,m);lens.position.set(x,y,z);dynamic.add(lens);return lens;
  };
  const dynamicBox=(group,w,h,d,x,y,z,color,round=0)=>{
    const key='svcbox:'+w+':'+h+':'+d+':'+round;let geo=serviceGeos.get(key);if(!geo){geo=round?bevelBody(w,h,d,round):new THREE.BoxGeometry(w,h,d);serviceGeos.set(key,geo);}
    const m=new THREE.Mesh(geo,material(color));m.position.set(x,y,z);group.add(m);return m;
  };
  const black=0x242729,glass=0x526b78,lower=bus?1.16:1.05,roof=bus?2.99:pickup?2.02:truck?2.75:2.65,front=L*.5,back=-L*.5;
  const axles=[back+(bus?2.7:1.12),front-(bus?2.8:1.07)],arch=R+.085,base=Math.min(.44,R*.92),top=Math.min(lower-.035,R*2+.035);
  // Lower rocker sections leave an actual opening around each wheel. A
  // continuous upper sill retains the vehicle's validated physical envelope.
  box(W-.07,lower-top,L-.08,0,(lower+top)/2,0,paint,.018);
  const sections=[[back+.04,axles[0]-arch],[axles[0]+arch,axles[1]-arch],[axles[1]+arch,front-.04]];
  for(const [a,b] of sections)if(b>a+.04)box(W-.07,top-base,b-a,0,(top+base)/2,(a+b)/2,paint,.025);
  for(const z of axles)for(const side of [-1,1]){
    const arc=wheelArch(R+.11,R+.04);const m=new THREE.Mesh(arc,material(black));m.position.set(side*(W/2-.025),R,z);m.rotation.y=side*Math.PI/2;g.add(m);
  }
  const cabEnd=front-(bus?1.95:cabOnly?1.15:.55),rear=cabOnly?Math.max(-.22,back+1.6):back+.13;
  box(W-.12,roof-lower,cabEnd-rear,0,(roof+lower)/2,(cabEnd+rear)/2,paint,bus?.09:.10);
  box(W-.19,bus?.68:.61,bus?1.95:cabOnly?1.14:.52,0,bus?1.25:1.36,front-(bus?.98:cabOnly?.60:.28),paint,.075);
  const wind=box(W-.27,.8,.045,0,bus?2.04:pickup?1.63:1.89,cabEnd+.025,glass,.02);wind.rotation.x=.045;
  box(.055,.8,.055,0,bus?2.04:pickup?1.63:1.89,cabEnd+.055,paint);
  box(W-.08,.19,.17,0,.60,front-.01,black,.025);box(W-.05,.18,.17,0,.59,back+.01,black,.025);
  // Inset front grille, lamp housings, amber marker lenses and generic plate.
  box(W*.50,.28,.045,0,1.05,front+.015,black,.02);
  for(let i=0;i<4;i++)box(W*.43,.018,.025,0,.94+i*.065,front+.040,0x777f82);
  box(.28,.12,.025,0,.67,front+.095,0xe1e2d9);
  for(const side of [-1,1]){
    box(.33,.18,.04,side*(W*.5-.24),1.08,front+.014,0x34383a,.015);
    box(.25,.125,.035,side*(W*.5-.24),1.08,front+.038,0xeae3cc,.012);
    box(.15,.06,.025,side*(W*.5-.17),.90,front+.027,0xc88937);
    box(.19,.055,.10,side*(W*.5+.03),1.72,cabEnd-.30,black);
    box(.06,.29,.17,side*(W*.5+.13),1.80,cabEnd-.29,black,.025);
    box(.022,.23,.13,side*(W*.5+.165),1.80,cabEnd-.31,0x8b9aa2,.008);
  }
  for(const side of [-1,1]){
    const x=side*(W/2-.013);
    box(.045,.71,bus?.76:.84,x,bus?2.12:pickup?1.67:1.93,cabEnd-.55,glass,.012);
    box(.024,.055,.16,x+side*.026,1.32,cabEnd-.83,black);
    if(bus){for(let z=cabEnd-1.65;z>rear+.5;z-=.92){box(.046,.71,.81,x,2.13,z,glass,.012);box(.051,.025,.79,x,2.13,z,black);}
      for(const y of [1.53,1.40,.94])box(.025,.065,L-1.8,x,y,-.7,black);
    }else if(!cabOnly){
      box(.03,.15,L-1.04,x,1.29,-.12,0x264e81);box(.03,.07,L-1.04,x,1.48,-.12,0xb83a41);
      const label=serviceLabel(role);const panel=new THREE.Mesh(label.geometry,label.material);
      panel.position.set(x+side*.026,1.82,-.93);panel.rotation.y=side*Math.PI/2;g.add(panel);
    }
    box(.28,.13,.04,side*(W/2-.25),.94,front-.015,0xffe4b2);lamp(.28,.13,.04,side*(W/2-.25),.94,back-.015,0x992c28,'brake',side<0?1:2);
  }
  if(cabOnly){
    const depth=rear-back-.25,mid=back+.13+depth/2;
    if(role==='refuse'||role==='leaf'){box(W-.12,1.56,depth,0,1.79,mid,paint);box(W-.22,.14,depth-.12,0,2.58,mid,0x36413c);box(W-.22,.96,.12,0,1.65,back+.09,0x27342f);}
    else if(role==='fire'){box(W-.09,1.50,depth,0,1.77,mid,paint);for(const side of [-1,1])for(let z=back+.40;z<rear-.12;z+=.67)box(.045,1.0,.59,side*(W/2-.02),1.76,z,0xbfc3c2);}
    else if(role==='salt'){box(W-.15,.93,depth,0,1.52,mid,paint);box(W-.18,.12,depth,0,2.03,mid,0x6a7579);box(W-.02,.37,.17,0,.49,front-.01,0x374043);}
    else if(role==='sweeper'){box(W-.15,1.12,depth,0,1.58,mid,paint);
      for(const side of [-1,1]){const brush=new THREE.Group();brush.position.set(side*(W/2-.29),.24,mid);const key='sweeper-bristle';let geo=serviceGeos.get(key);if(!geo){geo=new THREE.CylinderGeometry(.28,.34,.11,18);serviceGeos.set(key,geo);}brush.add(new THREE.Mesh(geo,material(0x524b3c)));for(let k=0;k<8;k++){const a=k*Math.PI/4,bristle=dynamicBox(brush,.04,.08,.30,.17*Math.sin(a),0,.17*Math.cos(a),0x695e48);bristle.rotation.y=a;}dynamic.add(brush);brushes.push(brush);}
    }
    else if(role==='tow'){box(W-.05,.19,depth,0,1.05,mid,0x485259);box(W-.1,.38,.13,0,1.23,rear-.04,0x383e42);}
    else {box(W-.07,.37,depth,0,1.21,mid,paint);box(W-.42,.38,.65,0,1.55,rear-.42,0x64686c);}
    for(const side of [-1,1]){const label=serviceLabel(role),panel=new THREE.Mesh(label.geometry,label.material);panel.position.set(side*(W/2+.025),pickup?1.22:1.65,mid);panel.rotation.y=side*Math.PI/2;panel.scale.set(pickup?.68:1,pickup?.65:1,1);g.add(panel);}
  }
  if(['fire','ambulance','tow','utility','construction','sweeper','salt','refuse'].includes(role)){
    box(W*.65,.065,.20,0,roof+.025,cabEnd-.35,black);
    for(const side of [-1,1])lamp(W*.29,.105,.19,side*W*.16,roof+.08,cabEnd-.35,['fire','ambulance'].includes(role)?0xbb3d32:0xd89921,'work',side<0?1:2);
  }
  if(bus){
    // A conventional folding passenger door and clear original school header.
    const doorZ=cabEnd-1.1,doorX=W/2+.015;
    box(.036,1.65,.68,doorX,1.58,doorZ,black,.015);
    for(const side of [-1,1]){
      const pivot=new THREE.Group();pivot.position.set(doorX+.023,1.59,doorZ+side*.34);dynamic.add(pivot);
      dynamicBox(pivot,.04,1.48,.30,0,0,-side*.17,paint,.01);dynamicBox(pivot,.045,.66,.25,.024,.32,-side*.17,glass);
      doors.push({pivot,side,kind:'fold'});
    }
    const label=serviceLabel(role),panel=new THREE.Mesh(label.geometry,label.material);panel.position.set(0,2.69,cabEnd+.065);panel.scale.set(.8,.65,1);g.add(panel);
    for(const z of [cabEnd+.035,back-.025])for(const side of [-1,1]){
      lamp(.18,.17,.05,side*.77,2.78,z,0xb52e2c,'red',side<0?1:2);
      lamp(.15,.14,.05,side*.53,2.78,z,0xd8a03a,'amber',side<0?1:2);
    }}
  else if(!cabOnly){box(.03,1.5,.03,0,1.79,back-.03,black);box(.17,.05,.045,.2,1.58,back-.04,black);
    if(['mail','parcel','supply','utility'].includes(role)){
      const dz=cabEnd-1.0,x=W/2-.005;box(.035,1.50,.80,x,1.57,dz,black,.01);
      const slider=new THREE.Group();slider.position.set(x+.02,1.57,dz);dynamic.add(slider);
      dynamicBox(slider,.042,1.41,.76,0,0,0,paint,.015);dynamicBox(slider,.049,.63,.57,.027,.32,0,glass,.012);dynamicBox(slider,.045,.045,.14,.028,-.20,.24,black);
      dynamicBox(slider,.05,.12,.75,.031,-.25,0,0x264e81);dynamicBox(slider,.047,.05,.75,.032,-.09,0,0xb83a41);
      doors.push({pivot:slider,base:dz,kind:'slide'});
    }
  }
  if(role==='refuse'||role==='leaf'){
    const rearPanel=new THREE.Group();rearPanel.position.set(0,1.62,back+.04);dynamic.add(rearPanel);
    dynamicBox(rearPanel,W-.26,.63,.075,0,0,0,paint,.03);dynamicBox(rearPanel,W*.42,.05,.08,0,-.19,-.02,black);
    doors.push({pivot:rearPanel,base:1.62,kind:'rear'});
  }
  const wheels=[];
  const tireKey='service-tire:'+R,tire=serviceGeos.get(tireKey)||new THREE.CylinderGeometry(R,R,.24,24).rotateZ(Math.PI/2);serviceGeos.set(tireKey,tire);
  const rimKey='service-rim:'+R,rim=serviceGeos.get(rimKey)||new THREE.CylinderGeometry(R*.63,R*.63,.248,24).rotateZ(Math.PI/2);serviceGeos.set(rimKey,rim);
  for(const x of [-W/2+.11,W/2-.11])for(const z of axles){
    const w=new THREE.Group();w.position.set(x,R,z);w.add(new THREE.Mesh(tire,material(0x25272a)),new THREE.Mesh(rim,material(0x8b9092)));
    const side=Math.sign(x),edge=side*.126,ringKey='service-sidewall:'+R;
    let ring=serviceGeos.get(ringKey);if(!ring){ring=new THREE.TorusGeometry(R*.84,R*.11,8,24).rotateY(Math.PI/2);serviceGeos.set(ringKey,ring);}
    const tyreWall=new THREE.Mesh(ring,material(0x333638));tyreWall.position.x=edge-.015*side;w.add(tyreWall);
    const hubKey='service-hub:'+R;let hub=serviceGeos.get(hubKey);if(!hub){hub=new THREE.CylinderGeometry(R*.22,R*.22,.032,12).rotateZ(Math.PI/2);serviceGeos.set(hubKey,hub);}
    const hubCap=new THREE.Mesh(hub,material(0x5e6467));hubCap.position.x=edge+.018*side;w.add(hubCap);g.add(w);wheels.push(w);
  }
  let doorOpen=0;
  g.userData={wheels,dims,kind,body:kind,name:serviceNames[role]||'ROC Service',servicePose:(state,dt,t)=>{
    const visual=serviceVisualPose(role,state,doorOpen,dt,t);doorOpen=visual.open;
    for(const d of doors){if(d.kind==='fold')d.pivot.rotation.y=d.side*doorOpen*1.38;else if(d.kind==='slide')d.pivot.position.z=d.base-doorOpen*.66;else d.pivot.position.y=d.base+doorOpen*.56;}
    for(const l of lampMaterials){const on=l.channel==='brake'?visual.brake:visual[l.channel]===l.side;l.m.emissiveIntensity=on?(l.channel==='brake'?.82:1.15):0;}
    for(const b of brushes)b.rotation.y+=Math.min(4,Math.abs(state.speed||0)*.9)*dt;
    g.userData.serviceVisual=visual;
  },disposeService:()=>{for(const l of lampMaterials)l.m.dispose();}};
  batchServiceBody(g,role+':'+kind+':'+variant);return grounded(g,'service:'+role+':'+variant);
}
// Combine static body pieces by material; keep only four independent wheel
// groups and the contact-shadow system. Shared geometry survives retirement.
const serviceBodyBatches=new Map();
function batchServiceBody(g,key){
  const meshes=g.children.filter(x=>x.isMesh),cached=serviceBodyBatches.get(key);
  if(cached){for(const m of meshes)g.remove(m);for(const [geo,mat] of cached)g.add(new THREE.Mesh(geo,mat));return;}
  const buckets=new Map();
  for(const m of meshes){
    m.updateMatrix();const source=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();source.applyMatrix4(m.matrix);
    const a=buckets.get(m.material)||[[],[],[]];a[0].push(...source.attributes.position.array);a[1].push(...source.attributes.normal.array);a[2].push(...source.attributes.uv.array);buckets.set(m.material,a);source.dispose();g.remove(m);
  }
  const list=[...buckets].map(([mat,a])=>{const geo=new THREE.BufferGeometry();for(const [i,attr] of ['position','normal','uv'].entries())geo.setAttribute(attr,new THREE.Float32BufferAttribute(a[i],i===2?2:3));geo.computeBoundingSphere();return [geo,mat];});
  serviceBodyBatches.set(key,list);for(const [geo,mat] of list)g.add(new THREE.Mesh(geo,mat));
}
const serviceGeos=new Map(),serviceLabelArt=new Map();
function bevelBody(w,h,d,round){
  const r=Math.max(.001,Math.min(round,w*.23,h*.23,d*.23)),xx=w/2-r,yy=h/2-r;
  const shape=new THREE.Shape();shape.moveTo(-xx,-yy);shape.lineTo(xx,-yy);shape.lineTo(xx,yy);shape.lineTo(-xx,yy);shape.closePath();
  const geom=new THREE.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:r,bevelThickness:r,curveSegments:3});geom.translate(0,0,-d/2+r);geom.computeVertexNormals();return geom;
}
function wheelArch(outer,inner){
  const key='arch:'+outer+':'+inner;if(serviceGeos.has(key))return serviceGeos.get(key);
  const shape=new THREE.Shape();shape.absarc(0,0,outer,0,Math.PI,false);shape.absarc(0,0,inner,Math.PI,0,true);shape.closePath();
  const geo=new THREE.ShapeGeometry(shape,16);serviceGeos.set(key,geo);return geo;
}

const serviceNames={school:'SCHOOL BUS',mail:'ROC MAIL',refuse:'ROC RECYCLE',parcel:'ROC PARCEL',supply:'ROC SUPPLY',construction:'ROC WORKS',utility:'ROC SERVICE',landscaping:'ROC GARDEN',parks:'ROC PARKS',tow:'ROC TOW',ambulance:'ROC MEDIC',fire:'ROC FIRE',sweeper:'ROC SWEEP',leaf:'ROC LEAVES',salt:'ROC WINTER'};
function serviceLabel(role){
  if(serviceLabelArt.has(role))return serviceLabelArt.get(role);
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
  const c=canvas.getContext('2d');c.fillStyle='#eeeae2';c.fillRect(0,0,256,64);c.fillStyle='#254b79';c.font='bold 32px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(serviceNames[role]||'ROC SERVICE',128,34);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const art={geometry:new THREE.PlaneGeometry(1.65,.41),material:new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide})};serviceLabelArt.set(role,art);return art;
}
