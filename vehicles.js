// Vehicles. Cars, SUVs, pickups and vans are modern generic bodies built by car_core.mjs in the proportions and
// colours registered in Monroe County (NY DMV); car3d.js gives them paint, glass, lamps and plates. So are the bus
// and the plow. Names are parody; no real makes, models or badges.
import * as THREE from '/vendor/three.module.min.js';
import {TRAFFIC_MIX, bodyFor, BODIES} from '/car_core.mjs';
import {carModel,distantCar,requestBody} from '/car3d.js';
import {createWheelContact} from '/wheel_contact3d.js';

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
  const car = carModel(name, k.color ?? color, variant, opts);
  car.userData.kind = kindId; car.userData.name = NAMES[name] || (BODIES[name]?.tune ? BODIES[name].label : k.name); return grounded(car, 'body:' + name);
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
export function serviceVehicleModel(role){
  const bus=role==='school',dims=bodyDims(bus?'bus':'van'),{len:L,width:W,wheelR:R}=dims;
  const g=new THREE.Group(),paint=bus?0xf3b827:0xeeeae2;
  const material=(v)=>mat('service:'+v,()=>new THREE.MeshStandardMaterial({color:v,roughness:.77}));
  const box=(w,h,d,x,y,z,c)=>{const key='svcbox:'+w+':'+h+':'+d;
    const geo=serviceGeos.get(key)||new THREE.BoxGeometry(w,h,d);serviceGeos.set(key,geo);
    const m=new THREE.Mesh(geo,material(c));m.position.set(x,y,z);g.add(m);return m;};
  const black=0x242729,glass=0x526b78,lower=bus?1.16:1.05,roof=bus?2.99:2.65,front=L*.5,back=-L*.5;
  box(W-.07,lower-.51,L-.08,0,(lower+.51)/2,0,paint);
  const cabEnd=front-(bus?1.95:.55),rear=back+.13;
  box(W-.12,roof-lower,cabEnd-rear,0,(roof+lower)/2,(cabEnd+rear)/2,paint);
  box(W-.19,bus?.68:.61,bus?1.95:.52,0,bus?1.25:1.36,front-(bus?.98:.28),paint);
  box(W-.27,.8,.045,0,bus?2.04:1.89,cabEnd+.025,glass);
  box(.055,.8,.055,0,bus?2.04:1.89,cabEnd+.055,paint);
  box(W-.08,.19,.17,0,.66,front-.01,black);box(W-.05,.18,.17,0,.65,back+.01,black);
  for(const side of [-1,1]){
    const x=side*(W/2-.013);
    box(.045,.71,bus?.76:.84,x,bus?2.12:1.93,cabEnd-.55,glass);
    if(bus){for(let z=cabEnd-1.65;z>rear+.5;z-=.92)box(.046,.71,.81,x,2.13,z,glass);
      for(const y of [1.53,1.40,.94])box(.025,.065,L-1.8,x,y,-.7,black);
    }else{
      box(.03,.15,L-1.04,x,1.29,-.12,0x264e81);box(.03,.07,L-1.04,x,1.48,-.12,0xb83a41);
      const label=serviceLabel();const panel=new THREE.Mesh(label.geometry,label.material);
      panel.position.set(x+side*.026,1.82,-.93);panel.rotation.y=side*Math.PI/2;g.add(panel);
    }
    for(const [z,col] of [[front-.015,0xffe4b2],[back+.015,0x992c28]])box(.28,.13,.04,side*(W/2-.25),.94,z,col);
  }
  if(bus){for(const z of [front-2.01,back+.02])for(const x of [-.72,.72])box(.24,.19,.035,x,2.76,z,0xa6322f);}
  else {box(.03,1.5,.03,0,1.79,back-.03,black);box(.17,.05,.045,.2,1.58,back-.04,black);}
  const wheels=[];
  const tireKey='service-tire:'+R,tire=serviceGeos.get(tireKey)||new THREE.CylinderGeometry(R,R,.23,16).rotateZ(Math.PI/2);serviceGeos.set(tireKey,tire);
  const rimKey='service-rim:'+R,rim=serviceGeos.get(rimKey)||new THREE.CylinderGeometry(R*.63,R*.63,.245,16).rotateZ(Math.PI/2);serviceGeos.set(rimKey,rim);
  for(const x of [-W/2+.10,W/2-.10])for(const z of [front-(bus?2.8:1.07),back+(bus?2.7:1.12)]){
    const w=new THREE.Group();w.position.set(x,R,z);w.add(new THREE.Mesh(tire,material(0x25272a)),new THREE.Mesh(rim,material(0x8b9092)));g.add(w);wheels.push(w);
  }
  g.userData={wheels,dims,kind:bus?'bus':'van',body:bus?'bus':'van',name:bus?'ROC School Bus':'ROC Mail'};
  return grounded(g,'service:'+role);
}
const serviceGeos=new Map();let serviceLabelArt;
function serviceLabel(){
  if(serviceLabelArt)return serviceLabelArt;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
  const c=canvas.getContext('2d');c.fillStyle='#eeeae2';c.fillRect(0,0,256,64);c.fillStyle='#254b79';c.font='bold 38px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('ROC MAIL',128,34);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return serviceLabelArt={geometry:new THREE.PlaneGeometry(1.65,.41),material:new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide})};
}
