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
