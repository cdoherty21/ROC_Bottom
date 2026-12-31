// Ambient fiction: select only mapped surface access lanes without restrictive
// access tags. An actor works a bounded clear segment, then backs out rather
// than teleporting or inventing a driveway across a house.
const denied=new Set(['private','no','permit','restricted','military','customers','destination']);
export const gregSnowActive=ctx=>ctx?.season==='winter'&&ctx?.weather==='snow'&&ctx?.snow>.25;
export const GREG_SERVICE='osm-way-779492677';
const heavy=Object.freeze({len:9.1,width:3.5,height:3.05}),compact=Object.freeze({len:7.8,width:2.30,height:2.26});
export const gregDriveDims=small=>small?compact:heavy;
export function gregDrivewayCandidates(graph,player,allow){
 const out=[];
 const permit=job=>{
   const [a,b]=[job.start,job.end],d=Math.hypot(a[0]-player.x,a[1]-player.y);
   if(d>140||d<22)return;
   const N=Math.ceil(job.len/2);
   if(Array.from({length:N+1},(_,k)=>allow(a[0]+(b[0]-a[0])*k/N,a[1]+(b[1]-a[1])*k/N,job.heading,!!job.compact)).every(Boolean))out.push(job);
 };
 // Two authored sweep strips in the site owner's fictional paved apron,
 // north of the parked fleet and east of the workshop. The existing mapped
 // depot service loop supplies actor context; no new public graph edge.
 const depot=graph.edges.find(e=>e.road===GREG_SERVICE&&!e.reversed);
 if(depot)for(const [i,y] of [-5337,-5341].entries()){
  const start=[11310,y],end=[11256,y];permit({e:depot,key:'greg-apron:'+i,start,end,heading:Math.PI,len:54,authored:true});
 }
 for(const e of graph.edges){
  const t=e.driveTags||{};
  if(e.reversed||e.highway!=='service'||(t.service!=='driveway'&&e.road!==GREG_SERVICE)||e.oneway||[t.access,t.vehicle,t.motor_vehicle].some(v=>denied.has(v))||e.half<2.25)continue;
  for(let i=1;i<e.pts.length;i++){
   const [a,b]=[e.pts[i-1],e.pts[i]],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
   if(len<21)continue;const ux=dx/len,uy=dy/len,start=[a[0]+ux*6,a[1]+uy*6],end=[a[0]+ux*(len-6),a[1]+uy*(len-6)],d=Math.hypot(start[0]-player.x,start[1]-player.y);
   const job={e,key:e.road+':'+i,start,end,heading:Math.atan2(uy,ux),len:len-12,compact:e.road!==GREG_SERVICE};
   // Validate the entire blade/chassis envelope along a straight driveway.
   permit(job);
  }
 }
 return out.sort((a,b)=>Number(!!b.authored)-Number(!!a.authored)||a.key.localeCompare(b.key));
}
export function gregPosition(job,s){
 const t=Math.min(1,Math.max(0,s/job.len));return {x:job.start[0]+(job.end[0]-job.start[0])*t,y:job.start[1]+(job.end[1]-job.start[1])*t,heading:job.heading};
}
export function gregAdvance(car,dt,clear){
 const j=car.gregJob;
 if(j.phase==='done')return null;
 if(j.dwell>0){j.dwell=Math.max(0,j.dwell-dt);car.speed=0;return null;}
 const dir=j.phase==='forward'?1:-1,s=Math.max(0,Math.min(j.len,j.s+dir*2.2*dt)),next=gregPosition(j,s);
 if(!clear(next,car)){car.speed=0;return null;}
 const before={x:car.x,y:car.y},delta=s-j.s;
 Object.assign(car,next,{speed:dt?delta/dt:0});j.s=s;
 if(dir>0&&s>=j.len-.001){j.phase='reverse';j.dwell=1.5;}
 else if(dir<0&&s<=.001){j.phase='done';car.speed=0;}
 return dir>0&&delta>0?{before,next,key:j.key}:null;
}
