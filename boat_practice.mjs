// Fictional recreational practice basin in metres. Not real bay bathymetry,
// shipping, navigation, or an actual launch route. The main world stays paused.
export const BOAT_COURSE=Object.freeze({width:64,depth:140,minX:-32,maxX:32,minY:-10,maxY:130,limit:150,
 start:{x:0,y:0,heading:Math.PI/2},finish:{x:0,y:116,r:5},
 gates:[[0,20],[8,40],[-7,61],[8,82],[0,105]].map(([x,y])=>({x,y,half:6.5}))});
const DT=1/60,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),length=Math.hypot;
const value=v=>Number.isFinite(v)?clamp(v,0,1):0;
export const supportedBoatActivities=new Set(['SM07']);
export class BoatPractice{
 constructor(){
  this.course=BOAT_COURSE;Object.assign(this,BOAT_COURSE.start,{vx:0,vy:0,yawRate:0,heave:0,heaveV:0,roll:0,pitch:0,time:0,stage:0,contacts:0,acc:0,finished:null,contactCooldown:0});
 }
 get speed(){return length(this.vx,this.vy);}
 get target(){return this.course.gates[this.stage]||this.course.finish;}
 get goal(){return this.stage<this.course.gates.length?'Pass the numbered gate between its two buoys.':'Stop in the green buoy circle.';}
 // Small waves are representative game water, not a real water-depth model.
 wave(x=this.x,y=this.y,t=this.time){return .065*Math.sin(y*.55-t*1.8)+.035*Math.sin(x*.85+y*.18+t*1.2);}
 tick(dt,input={}){
  if(this.finished)return;this.acc+=clamp(Number.isFinite(dt)?dt:0,0,.1);
  while(this.acc+1e-9>=DT&&!this.finished){this.acc-=DT;this.step(input);}
 }
 step(input={}){
  if(this.finished)return;
  const forward=value(input.forward),reverse=value(input.reverse),steer=clamp(Number.isFinite(input.steer)?input.steer:0,-1,1);
  const throttle=forward-reverse,oldX=this.x,oldY=this.y,oldSpeed=this.speed,h=this.heading;
  // Velocity-based water resistance: advance and lateral slip are separate.
  const c=Math.cos(h),s=Math.sin(h),long=this.vx*c+this.vy*s,lat=-this.vx*s+this.vy*c;
  const desiredYaw=steer*clamp(Math.abs(long)*.15+Math.abs(throttle)*.32,0,.95)*(long<-.25?-1:1);
  this.yawRate+=(desiredYaw-this.yawRate)*Math.min(1,DT*4.5);this.heading=wrap(h+this.yawRate*DT);
  const thrust=throttle>=0?throttle*3.8:throttle*2.8;
  const drag=long*(.28+.075*Math.abs(long)),sideDrag=lat*1.85;
  this.vx+=((thrust-drag)*c+sideDrag*s)*DT;
  this.vy+=((thrust-drag)*s-sideDrag*c)*DT;
  if(input.brake){const friction=Math.exp(-DT*2.6);this.vx*=friction;this.vy*=friction;}
  this.x+=this.vx*DT;this.y+=this.vy*DT;
  this.contactCooldown=Math.max(0,this.contactCooldown-DT);
  let hit=false;
  const C=this.course,r=1.1,halfLength=1.5,hx=Math.cos(this.heading),hy=Math.sin(this.heading);
  const ex=r+Math.abs(hx)*halfLength,ey=r+Math.abs(hy)*halfLength;
  if(this.x<C.minX+ex||this.x>C.maxX-ex||this.y<C.minY+ey||this.y>C.maxY-ey){
   this.x=clamp(this.x,C.minX+ex,C.maxX-ex);this.y=clamp(this.y,C.minY+ey,C.maxY-ey);hit=true;
  }
  // Rounded hull capsule covers its bow, stern and beam. Contact is resolved
  // against each actual buoy's radius; max step length is under 0.12m.
  for(const g of C.gates)for(const bx of [g.x-g.half,g.x+g.half]){
   const along=clamp((bx-this.x)*hx+(g.y-this.y)*hy,-halfLength,halfLength);
   const dx=this.x+along*hx-bx,dy=this.y+along*hy-g.y,d=length(dx,dy),limit=r+.52;
   if(d<limit){const nx=d>1e-6?dx/d:-hy,ny=d>1e-6?dy/d:hx;this.x+=nx*(limit-d);this.y+=ny*(limit-d);hit=true;}
  }
  if(hit){this.vx*=.12;this.vy*=.12;if(this.contactCooldown<=0){this.contacts++;this.contactCooldown=.65;}}
  const gate=C.gates[this.stage];
  if(!hit&&gate&&oldY<gate.y&&this.y>=gate.y){const f=(gate.y-oldY)/(this.y-oldY||1),cross=oldX+(this.x-oldX)*f;
   if(Math.abs(cross-gate.x)<gate.half-r-.52)this.stage++;
  }
  this.time+=DT;
  // Damped vertical buoyancy + gentle speed/turn-dependent attitude.
  this.heaveV+=((this.wave()-this.heave)*15-this.heaveV*5)*DT;this.heave+=this.heaveV*DT;
  this.roll+=(clamp(-this.yawRate*this.speed*.06,-.22,.22)-this.roll)*DT*4;
  this.pitch+=(clamp((this.speed-oldSpeed)*1.15,-.09,.09)-this.pitch)*DT*3;
  if(this.stage===C.gates.length&&length(this.x-C.finish.x,this.y-C.finish.y)<=C.finish.r-1.1&&this.speed<.65)this.end(true);
  else if(this.time>=C.limit)this.end(false);
 }
 end(success){
  if(this.finished)return;
  this.finished={success,score:success?Math.max(100,1000-Math.round(this.time*3)-this.contacts*85):0,seconds:this.time,collisions:this.contacts,reason:success?'Course complete.':'Time expired. Retry the practice course.'};
 }
}
