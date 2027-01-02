import {network} from './rail_data.js?v=5abae64f22';
import {vehiclePrism} from './collision_core.js?v=5abae64f22';

export const CAR_LENGTH = 20;
const byId = new Map(network.tracks.map(t => [t.id, t]));
const distance = (a, b) => Math.hypot(b[0]-a[0], b[1]-a[1]);
const tileKey = (x, y) => Math.floor(x/256)*1024 + Math.floor(y/256);
const tiles = new Map();
for (const track of network.tracks) {
  const line = track.points;
  for (let i=1; i<line.length; i++) {
    const a=line[i-1], b=line[i], key=tileKey((a[0]+b[0])/2, (a[1]+b[1])/2);
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push({a,b,bridge:track.bridge,tier:track.tier});
  }
}
export function trackSegments(x,y) { return tiles.get(tileKey(x,y)); }

export function nearestDistance(path,x,y,radius=Infinity) {
  let best=radius*radius, at=null;
  for (let i=1; i<path.points.length; i++) {
    const a=path.points[i-1], b=path.points[i], dx=b[0]-a[0], dy=b[1]-a[1];
    if(Math.abs(x-a[0])>radius+11 || Math.abs(y-a[1])>radius+11)continue;
    const u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
    const d=(a[0]+dx*u-x)**2+(a[1]+dy*u-y)**2;
    if (d<best) { best=d; at=path.offset[i-1]+(path.offset[i]-path.offset[i-1])*u; }
  }
  return at;
}

export function createPath(ids) {
  const points=[], offset=[];
  let length=0;
  for (const id of ids) {
    const line=byId.get(Math.abs(id)).points;
    const ordered=id>0 ? line : line.slice().reverse();
    if (points.length && distance(points.at(-1),ordered[0])>.01) throw Error('Disconnected railway at '+id);
    for (const p of ordered) {
      const d=points.length ? distance(points.at(-1),p) : 0;
      if (points.length && !d) continue;
      length+=d; points.push(p); offset.push(length);
    }
  }
  return {points,offset,length};
}

// Extrapolate by a few metres at the boundary for the end truck of a car.
export function sample(path,s) {
  let lo=0, hi=path.points.length-1;
  while (hi-lo>1) {
    const mid=(lo+hi)>>1;
    if (path.offset[mid]<=s) lo=mid;
    else hi=mid;
  }
  const a=path.points[lo], b=path.points[hi], t=(s-path.offset[lo])/(path.offset[hi]-path.offset[lo]);
  return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
}

export function carPose(path,s) {
  const a=sample(path,s-7), b=sample(path,s+7);
  return {x:(a[0]+b[0])/2, y:(a[1]+b[1])/2, z:(a[2]+b[2])/2+.18,
    heading:Math.atan2(b[1]-a[1],b[0]-a[0]), pitch:Math.atan2(b[2]-a[2],distance(a,b))};
}

export const AMTRAK=[-972.344,1116.31];
export const FAIRPORT=[12379.289,-5873.125];

function createRide(trains,nearby,station,freight) {
  const ride={train:null,car:0,driver:false,exterior:false,power:false,brake:0,stopping:false,signal:false};
  const dispatch=(path,s)=>{
    const train=trains.reduce((best,t)=>t.path===path&&(!best||Math.abs(t.s-s)<Math.abs(best.s-s))?t:best,null);
    return {train,s};
  };
  function offer({x,y,z}){
    if(ride.train)return null;
    for(const {pose,train,j} of nearby){
      if(train.speed>0||(!train.passenger&&j)||Math.abs(z-pose.z)>3.5)continue;
      const dx=x-pose.x,dy=y-pose.y,c=Math.cos(pose.heading),s=Math.sin(pose.heading);
      if(Math.abs(dx*c+dy*s)<12&&Math.abs(dx*s-dy*c)<6)return {train,s:train.s,car:j};
    }
    if(Math.hypot(x-AMTRAK[0],y-AMTRAK[1])<32||Math.hypot(x-network.station[0],y-network.station[1])<62)
      return dispatch(trains[0].path,station);
    if(Math.hypot(x-FAIRPORT[0],y-FAIRPORT[1])<30)return dispatch(freight.path,freight.s);
    return null;
  }
  function setRole(driver){
    const t=ride.train;
    if(!t||(!driver&&(!t.passenger||t.dir<0&&t.speed>0)))return false;
    Object.assign(ride,{driver,car:driver?0:ride.seat,exterior:false,power:false,brake:0,stopping:false,signal:false});
    if(!driver)t.dir=1;
    t.wait=driver||t.speed?0:3;
    return true;
  }
  function board({train:t,s,car},driver){
    if(ride.train||(!driver&&!t.passenger))return false;
    ride.train=t;ride.seat=car||Math.min(3,t.count-1);
    t.s=s;t.speed=0;t.stop=null;
    [t.x,t.y]=sample(t.path,s);
    return setRole(driver);
  }
  function leave(){
    const t=ride.train;
    if(!t)return;
    if(!t.local)t.dir=1;
    t.stop=t.passenger&&t.s<t.station?t.station:null;
    t.wait=t.speed?0:8;
    ride.train=null;
  }
  function reverse(){
    if(!ride.driver||!ride.train||ride.train.speed)return false;
    ride.train.dir*=-1;
    ride.stopping=false;
    return true;
  }
  function step(dt){
    const t=ride.train, {dir,path}=t,tail=(t.count-1)*CAR_LENGTH;
    if(t.wait>0){t.wait=Math.max(0,t.wait-dt);return;}
    const margin=t.local?180:15;
    let room=(dir>0?path.length-t.s:t.s-tail)-margin;
    // Never wrap a player through the map seam or back through a following train.
    if(t.next){
      const other=dir>0?t.next:trains.find(u=>u.next===t);
      const gap=(other.s-t.s)*dir;
      if(gap>0)room=Math.min(room,gap-tail-45);
    }
    const brake=Math.max(ride.stopping?2.8:0,ride.brake);
    const traction=t.passenger?1.3:1;
    const accel=brake ? -brake : (!ride.driver||ride.power ? traction : -.085);
    const safeSpeed=Math.sqrt(2*1.6*Math.max(0,room));
    const requested=Math.min(t.limit,Math.max(0,t.speed+accel*dt));
    ride.signal=safeSpeed<requested||room<=.02;
    t.speed=Math.min(requested,safeSpeed);
    const travel=Math.max(0,Math.min(room,t.speed*dt));
    t.s+=dir*travel;
    if(room-travel<.02)t.speed=0;
  }
  return Object.assign(ride,{offer,board,setRole,leave,reverse,step});
}

const dims={len:CAR_LENGTH,width:3.08,height:4.65};
function advance(train,dt,actor) {
  const {path,dir,count,local}=train, tail=(count-1)*CAR_LENGTH;
  if (train.wait>0) {
    train.wait-=dt;
    if (train.wait<=0 && local && (dir>0 ? train.s>=path.length-180 : train.s<=tail+180)) train.dir=-dir;
    return;
  }
  const end=dir>0 ? path.length-180 : tail+180;
  const goal=local ? end : train.stop;
  const left=goal==null ? Infinity : (goal-train.s)*dir;
  // A blocked train must not be overtaken by another on its own track.
  const headway=train.next ? (train.next.s-train.s+path.length+tail+30)%(path.length+tail+30)-tail-45 : Infinity;
  const desired=Math.min(train.limit,Math.sqrt(2*1.15*Math.max(0,Math.min(left,headway))));
  train.speed+=Math.max(-1.4*dt,Math.min(.85*dt,desired-train.speed));
  const step=Math.max(0,Math.min(left,train.speed*dt,headway));
  const front=train.s-(dir<0 ? tail : 0);
  if (actor && Math.abs(train.x-actor.x)<tail+60 && Math.abs(train.y-actor.y)<tail+60) {
    const p=sample(path,front+dir*(10+step)), q=sample(path,front), radius=actor.radius;
    const dx=actor.x-p[0], dy=actor.y-p[1], ux=(p[0]-q[0])/(10+step), uy=(p[1]-q[1])/(10+step);
    if (actor.z>p[2]-2 && actor.z<p[2]+4.9 && Math.abs(dx*uy-dy*ux)<1.65+radius &&
        Math.abs(dx*ux+dy*uy)<radius+1) {train.speed=0;return;}
  }
  train.s+=dir*step;
  if (left-step<.02) {
    train.s=goal;train.speed=0;train.wait=local?12:38;train.stop=null;
  }
  if (!local && train.s>path.length+tail+15) {
    train.s=-15;
    train.stop=train.station;
  }
}

export function createRailTraffic() {
  const trains=[], bodies=[], nearby=[], warnings=[];
  const paths=network.paths.map(createPath);
  const station=nearestDistance(paths[0],...network.station)+45;
  const fairport=nearestDistance(paths[1],12369,-5890);
  // One operating pattern per surveyed path in tools/rail_network.py.
  const patterns=[
    {name:'Rochester passenger',origin:station,fleet:7,limit:22},
    {name:'Rochester freight',origin:fairport-280,fleet:9,limit:16},
    {name:'West Shore',limit:13}, {name:'Charlotte',limit:9},
    {name:'Livonia, Avon & Lakeville',limit:10}, {name:'Belt Line',limit:8},
    {name:'Rochester & Southern',limit:10}
  ];
  for (const [k,path] of paths.entries()) {
    const passenger=k===0, local=k>=2, count=passenger?6:local?7:12;
    const {name,origin=path.length*.49,fleet=1,limit}=patterns[k];
    const first=trains.length;
    for (let j=0; j<fleet; j++) {
      const s=(origin+j*path.length/fleet)%path.length, docked=passenger&&!j;
      const [x,y]=sample(path,s);
      trains.push({id:'rail-'+k+'-'+j,name,path,s,x,y,passenger,local,count,limit,dir:1,
        speed:docked?0:limit,wait:docked?38:0,station:passenger?station:null,stop:passenger&&s<station?station:null});
    }
    if(fleet>1)for(let j=0;j<fleet;j++)trains[first+j].next=trains[first+(j+1)%fleet];
  }
  const ride=createRide(trains,nearby,station,{path:paths[1],s:fairport-42});
  function tick(dt,actor) {
    nearby.length=bodies.length=warnings.length=0;
    for (const train of trains) {
      if(train===ride.train)ride.step(Math.min(dt,.1));
      else advance(train,Math.min(dt,.1),ride.train?null:actor);
      const {s,path,count}=train, [x,y]=sample(path,s);
      train.x=x;train.y=y;
      if (Math.abs(x-actor.x)>850 || Math.abs(y-actor.y)>850) continue;
      for (let j=0; j<count; j++) {
        const at=s-j*CAR_LENGTH;
        if (at < -10 || at > path.length+10) continue;
        const pose=carPose(path,at);
        if (Math.abs(pose.x-actor.x)>550 || Math.abs(pose.y-actor.y)>550) continue;
        nearby.push({pose,train,j});
        if (Math.abs(pose.x-actor.x)>85 || Math.abs(pose.y-actor.y)>85) continue;
        const body=vehiclePrism({...pose,id:train.id+'-'+j},dims,pose.z-.3);
        body.physicsPose={x:pose.x,y:pose.y,heading:pose.heading,dims};
        bodies.push(body);
      }
      const front=train.dir>0?s:s-(count-1)*CAR_LENGTH;
      for (const crossing of network.roads) {
        if (Math.abs(crossing.x-x)>400 || Math.abs(crossing.y-y)>400) continue;
        const at=path.crossings.get(crossing);
        if (at==null) continue;
        const gap=(at-front)*train.dir;
        if (gap<Math.max(25,train.speed*8) && gap>-(count*CAR_LENGTH+10) && !warnings.includes(crossing)) warnings.push(crossing);
      }
    }
  }
  for (const path of paths) {
    path.crossings=new Map();
    for (const c of network.roads) {
      const at=nearestDistance(path,c.x,c.y,c.reach);
      if (at!==null) path.crossings.set(c,at);
    }
  }
  return {trains,bodies,nearby,warnings,tick,ride};
}
