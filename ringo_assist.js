// Optional, non-graphic fictional companion assist. Only a current authored
// adult rival supplied by the story encounter may be targeted. No ordinary
// pedestrians, weapons, physical injury, reward or mission completion here.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const CAT_ASSIST=Object.freeze({range:12,cooldown:12,windup:.24,rise:.40,bat:.43,fall:.45,approachTimeout:9});
// Entering a small authored room represents the same companion, not a
// duplicate cat teleported away from an explicit Stay/independent task.
export function roomCompanionEligible(cat,anchor,freshHome=false){
 if(freshHome)return true;
 if(!cat||!anchor||![cat.x,cat.y,anchor.x,anchor.y].every(Number.isFinite))return false;
 return ['follow','come','pet'].includes(cat.mode)&&!cat.assist?.airborne&&dist(cat,anchor)<=14;
}
export const isRival=t=>!!t&&t.kind==='scripted-rival'&&t.adult===true&&typeof t.id==='string'&&[t.x,t.y,t.z,t.faceZ].every(Number.isFinite);
function live(w,id){const t=w?.hostile?.();return isRival(t)&&t.id===id?t:null;}
function safe(w,p){return w.nav.walkable(p.x,p.y)&&Number.isFinite(w.ground?.(p.x,p.y))&&w.safeGround?.(p.x,p.y)!==false;}
function angle(a,b){return Math.atan2(b.y-a.y,b.x-a.x);}
function arcPlan(cat,target,w){
 const a=angle(cat,target),ux=Math.cos(a),uy=Math.sin(a),from={x:cat.x,y:cat.y,z:w.ground(cat.x,cat.y)};
 if(!safe(w,from)||dist(cat,target)>1.7||dist(cat,target)<.62)return null;
 const touch={x:target.x-ux*.38,y:target.y-uy*.38,z:target.faceZ-.365};
 if(![from.z,touch.z].every(Number.isFinite)||touch.z-from.z<.60||touch.z-from.z>1.65||!w.nav.clear(from.x,from.y,touch.x,touch.y,.12))return null;
 for(let i=0;i<=12;i++){const p=arcPoint(from,touch,i/12);if(w.arcClear?.(p.x,p.y,p.z)===false)return null;}
 return {from,touch,heading:a,enemy:{x:target.x,y:target.y},landing:{...from}};
}
function arcPoint(a,b,u){const q=smooth(u);return {x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q,z:a.z+(b.z-a.z)*q+Math.sin(Math.PI*u)*.16};}
function approach(cat,t,w){
 const a=angle(t,cat);for(const r of [1.12,1.35,1.55])for(const d of [0,.6,-.6,1.2,-1.2,Math.PI]){
  const p={x:t.x+Math.cos(a+d)*r,y:t.y+Math.sin(a+d)*r};
  if(safe(w,p)&&w.nav.clear(p.x,p.y,t.x,t.y,.18))return p;
 }return null;
}
export class RingoAssist{
 constructor(){this.cooldown=0;this.action=null;this.lastResult=null;}
 get airborne(){return !!this.action&&['rise','bat','fall','recover'].includes(this.action.stage);}
 begin(cat,target,w){
  const t=live(w,target?.id);
  if(this.action)return {ok:false,message:'Ringo is already on the move.'};
  if(this.cooldown>0)return {ok:false,message:'Let Ringo catch his breath.'};
  if(!t||cat.mode==='riding'||w.player.inCar||dist(cat,t)>CAT_ASSIST.range)
   return {ok:false,message:'Ringo only helps against a nearby rival.'};
  const goal=approach(cat,t,w),path=goal&&w.nav.path(cat.x,cat.y,goal.x,goal.y);
  if(!path)return {ok:false,message:'No safe route for Ringo.'};
  this.action={id:t.id,stage:'approach',elapsed:0,age:0,path,goal,plan:null,contacted:false,cancel:false};
  cat.mode='pounce';cat.task={kind:'pounce',target:{id:t.id},stage:'approach'};cat.speed=0;cat.path=null;
  return {ok:true,message:'Ringo is going in for a distraction.'};
 }
 cancel(cat){if(!this.action)return false;if(this.airborne){this.action.cancel=true;return true;}this.finish(cat,false);return true;}
 reset(cat){this.action=null;cat.visualZ=null;cat.task=null;}
 finish(cat,landed=true){
  const a=this.action;this.action=null;this.lastResult={landed,contacted:!!a?.contacted,targetId:a?.id};cat.visualZ=null;cat.task=null;cat.path=null;cat.goal=null;cat.speed=0;cat.mode='follow';cat.anim='idle';
  if(landed)cat.emit('pounceLanded',{targetId:a?.id,contacted:!!a?.contacted});else cat.emit('pounceCancelled',{targetId:a?.id});
 }
 update(cat,dt,w){
  this.cooldown=Math.max(0,this.cooldown-dt);const a=this.action;if(!a)return false;
  dt=clamp(dt,0,.1);a.age+=dt;const t=live(w,a.id);cat.task.stage=a.stage;
  if(a.stage==='approach'){
   if(!t||w.player.inCar||a.age>CAT_ASSIST.approachTimeout){this.finish(cat,false);return true;}
   const plan=arcPlan(cat,t,w);if(plan){a.plan=plan;a.stage='windup';a.elapsed=0;cat.speed=0;cat.visualZ=null;cat.anim='crouch';return true;}
   if(!a.path.length||dist(a.goal,t)>2.0){const g=approach(cat,t,w),p=g&&w.nav.path(cat.x,cat.y,g.x,g.y);if(!p){this.finish(cat,false);return true;}a.goal=g;a.path=p;}
   let next=a.path[0],d=dist(cat,next);if(d<.15){a.path.shift();return true;}
   cat.heading=angle(cat,next);const step=Math.min(d,3.1*dt),p={x:cat.x+(next.x-cat.x)*step/d,y:cat.y+(next.y-cat.y)*step/d};
   if(!safe(w,p)){a.path=[];return true;}cat.x=p.x;cat.y=p.y;cat.speed=3.1;cat.anim='trot';return true;
  }
  if(a.stage==='windup'){
   if(!t||a.cancel||!arcPlan(cat,t,w)){this.finish(cat,false);return true;}
   a.elapsed+=dt;cat.heading=a.plan.heading;cat.anim='crouch';if(a.elapsed>=CAT_ASSIST.windup){
    a.plan=arcPlan(cat,t,w);if(!a.plan){this.finish(cat,false);return true;}
    a.stage='rise';a.elapsed=0;this.cooldown=CAT_ASSIST.cooldown;cat.emit('pounceLaunch',{targetId:a.id});
   }return true;
  }
  a.elapsed+=dt;const p=a.plan;
  if(a.stage==='rise'){
   const q=arcPoint(p.from,p.touch,a.elapsed/CAT_ASSIST.rise);
   if(w.arcClear?.(q.x,q.y,q.z)===false){a.cancel=true;a.stage='recover';a.elapsed=0;a.recover={x:cat.x,y:cat.y,z:cat.visualZ??p.from.z};return true;}
   Object.assign(cat,{x:q.x,y:q.y,visualZ:q.z,heading:p.heading,anim:'pounce',speed:0});
   if(a.elapsed>=CAT_ASSIST.rise){a.stage='bat';a.elapsed=0;if(!a.cancel&&t&&dist(t,p.enemy)<.55){
      a.contacted=true;cat.emit('pounceContact',{targetId:a.id});
   }}return true;
  }
  if(a.stage==='bat'){
   cat.anim='scratch';cat.visualZ=p.touch.z+.024*Math.sin(a.elapsed*17);
   if(a.cancel||!t||a.elapsed>=CAT_ASSIST.bat){a.stage='fall';a.elapsed=0;}
   return true;
  }
  if(a.stage==='fall'||a.stage==='recover'){
   const from=a.stage==='recover'?a.recover:p.touch;let land=p.landing;
   if(!safe(w,land)){
    // The original approach was verified. If the environment changed, select
    // another nearby clear landing and interpolate rather than teleport.
    const alternate=w.nav.nearestWalkable(land.x,land.y,2);
    if(alternate&&safe(w,alternate)){land={...alternate,z:w.ground(alternate.x,alternate.y)};p.landing=land;}
   }
   const f=clamp(a.elapsed/CAT_ASSIST.fall,0,1),q=a.stage==='recover'?{x:from.x+(land.x-from.x)*smooth(f),y:from.y+(land.y-from.y)*smooth(f),z:from.z+(land.z-from.z)*smooth(f)}:arcPoint(from,land,f);
   if(!safe(w,land)||w.arcClear?.(q.x,q.y,q.z)===false){
    // Stop at last safe point; recovery retries instead of placing Ringo inside
    // geometry. No further contact or progression can occur.
    a.cancel=true;cat.anim='land';
    if(a.stage!=='recover'){a.stage='recover';a.elapsed=0;a.recover={x:cat.x,y:cat.y,z:cat.visualZ??p.from.z};if(safe(w,cat))p.landing={x:cat.x,y:cat.y,z:w.ground(cat.x,cat.y)};}
    else {a.elapsed=Math.min(a.elapsed,.18);const nearby=w.nav.nearestWalkable(cat.x,cat.y,2);if(nearby&&safe(w,nearby))p.landing={...nearby,z:w.ground(nearby.x,nearby.y)};}
    return true;
   }
   Object.assign(cat,{x:q.x,y:q.y,visualZ:q.z,anim:'land',speed:0});
   if(a.elapsed>=CAT_ASSIST.fall){cat.x=land.x;cat.y=land.y;this.finish(cat,true);}return true;
  }
  this.finish(cat,false);return true;
 }
}
