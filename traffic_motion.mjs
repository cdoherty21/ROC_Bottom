// Ambient vehicle path motion: sample a continuous lane centre, prepare a
// finite-radius turn from mapped incoming/outgoing edges and cap lateral
// acceleration. All quantities in SI. This does not replace player physics.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const num=(v,d,max)=>Number(v)>0&&Number(v)<=max?Number(v):d;

// Only choose explicit multiple motor-vehicle lanes. Unknown widths/lane
// counts retain the existing safe single-lane offset, not invented markings.
export function trafficLaneOffsets(edge,fallback=1.45){
  const tags=edge.driveTags,reverse=edge.reversed;
  if(!tags)return [edge.oneway?0:fallback];
  const total=num(tags.lanes,0,10),given=num(tags.width,0,20);
  const directional=edge.oneway?total:num(tags[reverse?'lanes:backward':'lanes:forward'],0,6)||(total&&total%2===0?total/2:0);
  const n=Math.floor(directional);
  if(n<2)return [edge.oneway?0:fallback];
  const width=given||total*3.3;
  if(width<=0)return [edge.oneway?0:fallback];
  const side=reverse?'left':'right',bike=(tags['cycleway:'+side]||tags['cycleway:both']||tags.cycleway)==='lane'?1.5:0;
  const usable=(edge.oneway?width:width/2)-bike;
  if(usable/n<2.65)return [edge.oneway?0:fallback];
  return Array.from({length:Math.min(n,4)},(_,i)=>{
    const d=(i+.5)*usable/n;
    return edge.oneway?d-width/2: d;
  });
}

// A centred finite difference smooths the direction over a few metres of
// actual linework, so the lane offset does not jump at a mapped bend.
export function lanePoint(edge,s,off,along){
  s=clamp(s,0,edge.len);const p=along(edge,s,0),a=along(edge,Math.max(0,s-2),0),b=along(edge,Math.min(edge.len,s+2),0);
  const heading=length(a,b)>.015?Math.atan2(b.y-a.y,b.x-a.x):p.heading;
  return {x:p.x+Math.sin(heading)*off,y:p.y-Math.cos(heading)*off,heading};
}
function bezier(a,b,c,d,t){
  const u=1-t,x=u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y=u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y;
  const dx=3*u*u*(b.x-a.x)+6*u*t*(c.x-b.x)+3*t*t*(d.x-c.x),dy=3*u*u*(b.y-a.y)+6*u*t*(c.y-b.y)+3*t*t*(d.y-c.y);
  return {x,y,heading:Math.atan2(dy,dx)};
}
export function makeTrafficTurn(edge,next,offA,offB,along,bus=false,allowed=null,startOverride=null){
  const endHeading=along(edge,edge.len-.01,0).heading,startHeading=along(next,.01,0).heading;
  const turn=Math.abs(angleDelta(startHeading,endHeading));
  const back=Math.min(edge.len*.44,Math.max(2.5,turn>.55?(bus?9.5:6.5):3.5)),forward=Math.min(next.len*.44,Math.max(2.5,turn>.55?(bus?9.5:6.5):3.5));
  const startS=startOverride===null?edge.len-back:clamp(startOverride,0,edge.len),endS=forward;
  const a=lanePoint(edge,startS,offA,along),d=lanePoint(next,endS,offB,along),gap=length(a,d);
  const handle=clamp(gap*(turn>2.6?.70:.43),1,bus?9:7);
  const b={x:a.x+Math.cos(a.heading)*handle,y:a.y+Math.sin(a.heading)*handle};
  const c={x:d.x-Math.cos(d.heading)*handle,y:d.y-Math.sin(d.heading)*handle};
  const points=[{...a,s:0}];let maxK=0;
  // Arc-length table computed once per selected junction, never each frame.
  for(let i=1;i<=24;i++){
    const p=bezier(a,b,c,d,i/24),previous=points.at(-1),l=length(previous,p);
    if(l<.0001)continue;
    if(allowed&&!allowed(p.x,p.y,p.heading,bus))return null;
    maxK=Math.max(maxK,Math.abs(angleDelta(p.heading,previous.heading))/l);
    points.push({...p,s:previous.s+l});
  }
  const len=points.at(-1).s;if(len<.05)return null;
  const maxSpeed=Math.min(edge.speed,next.speed,Math.max(1.6,Math.sqrt((bus?1.6:2.6)/Math.max(.008,maxK))));
  return {edge,next,startS,endS,points,len,maxSpeed,maxK,turn,offA,offB};
}
export function trafficTurnPoint(turn,s){
  s=clamp(s,0,turn.len);let i=1;
  while(i<turn.points.length-1&&turn.points[i].s<s)i++;
  const a=turn.points[i-1],b=turn.points[i],u=(s-a.s)/(b.s-a.s||1);
  return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,heading:a.heading+angleDelta(b.heading,a.heading)*u};
}
export function approachSpeed(distance,target,braking=2.8){return Math.sqrt(Math.max(0,target*target+2*braking*Math.max(0,distance)));}

// Steering and weight transfer are derived from accepted travel, not
// decorative random sways. Angular changes are bounded by the turn profile.
export function trafficPose(car,before,dt){
  if(dt<=0)return;
  const rate=angleDelta(car.heading,before.heading)/dt,acc=(car.speed-before.speed)/dt,lat=car.speed*rate;
  const blend=1-Math.exp(-dt*8);
  car.wheelAngle=(car.wheelAngle||0)+(clamp(Math.atan2((car.bus?6.2:2.75)*rate,Math.max(.8,car.speed)),-.6,.6)-(car.wheelAngle||0))*blend;
  car.pitch=(car.pitch||0)+(clamp(-acc*.007,-.045,.045)-(car.pitch||0))*blend;
  car.roll=(car.roll||0)+(clamp(lat*.012,-.065,.065)-(car.roll||0))*blend;
  car.yawRate=rate;car.acceleration=acc;
}

// Fictional service-vehicle visual state only. Door motion stays inside the
// existing hull, and marker lamps are low-frequency, not a new traffic route.
export function serviceVisualPose(role,state,previous=0,dt=0,t=0){
  const dwell=Math.max(0,Number(state?.serviceDwell)||0),speed=Math.abs(Number(state?.speed)||0);
  const stopped=dwell>.8&&speed<.4,approach=!!state?.serviceStop&&dwell===0&&speed<5;
  const target=stopped?1:0,open=speed>1?0:target+(Math.max(0,Math.min(1,previous))-target)*Math.exp(-Math.max(0,Math.min(.2,dt))*8);
  const flash=Math.floor(Math.max(0,t)*1.5)%2;
  return {open,red:role==='school'&&dwell>0?(flash?1:2):0,amber:role==='school'&&approach?(flash?1:2):0,
    work:['fire','ambulance'].includes(role)?state?.serviceIncident?(flash?1:2):0:dwell>0||approach?(flash?1:2):0,brake:speed<.35||dwell>0};
}
