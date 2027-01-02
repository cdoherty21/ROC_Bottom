// Optional fictional practice arenas; all coordinates are local metres, never GIS
// positions. Uses the same fixed-step player vehicle solver as ROC Bottom.
// The practice car, timer, snow coverage and damage never affect the world save.
import { createVehicle } from './vehicle_physics.js?v=5abae64f22';
import { PlayerVehicleController, DRIVE_STEP, chassisSpeed } from './driving_core.js?v=5abae64f22';
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=(x,y)=>Object.freeze({x,y});
const gate=(x,y,r=4)=>Object.freeze({x,y,r});
const limits=Object.freeze({minX:-38,maxX:38,minY:-23,maxY:23});
const raceGates=Object.freeze([gate(-13,-12),gate(12,-12),gate(26,-3,5),gate(17,12,5),gate(-2,12)]);
const park=Object.freeze({x:-22,y:12,halfLength:4,halfWidth:2.1,heading:Math.PI});
const obstacles=Object.freeze([point(-25,9),point(25,-9),point(26,9)]);
// Snow tiles represent the footprint of this authored fictional parking lot,
// not deformation of any actual Rochester terrain. There are four 3m lanes.
const snowArea=Object.freeze({minX:-19,maxX:19,minY:-6,maxY:6});
const empty=()=>{};
export const supportedOutdoorActivities=new Set(['SM12','SM14']);
export const ARENAS=Object.freeze({
 SM12:Object.freeze({id:'SM12',title:'Snow Business',kind:'plow',start:point(-29,-4.5),heading:0,limits,obstacles,snowArea,limit:300}),
 SM14:Object.freeze({id:'SM14',title:'Fastest in the 585',kind:'sedan',start:point(-29,-12),heading:0,limits,gates:raceGates,park,limit:180})
});
export function makeSnowTiles(){
 const tiles=[];
 for(let x=snowArea.minX+.5;x<snowArea.maxX;x++)
  for(let y=snowArea.minY+.5;y<snowArea.maxY;y++){
   // Keep a little space around the bollards. Those spaces do not count.
   if(obstacles.some(p=>dist(p,{x,y})<1.2))continue;
   tiles.push({x,y,cleared:false});
  }
 return tiles;
}
const angularError=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
export function parked(v,box){
 // Heading must be along the marked bay, the vehicle fully inside it,
 // and actually stopped. Reverse parking is allowed.
 const h=Math.min(angularError(v.heading,box.heading), angularError(v.heading,box.heading+Math.PI));
 return Math.abs(v.x-box.x)<1.35&&Math.abs(v.y-box.y)<.8&&h<.24&&chassisSpeed(v)<.5;
}
export class OutdoorChallenge {
 constructor(id,{kind,onComplete=empty}={}){
   if(!supportedOutdoorActivities.has(id))throw Error('Outdoor activity unavailable');
   this.id=id;this.arena=ARENAS[id];this.kind=id==='SM14'&&['hatch','sedan'].includes(kind)?kind:this.arena.kind;
   this.onComplete=onComplete;this.restart();
 }
 restart(){
   const a=this.arena;
   this.car=createVehicle(this.kind,a.start.x,a.start.y,a.heading);
   this.dims=this.kind==='plow'?{len:7.4,width:3.5,wheelR:.48}:this.kind==='hatch'?{len:4.1,width:1.72,wheelR:.31}:{len:4.5,width:1.85,wheelR:.34};
   this.controller=new PlayerVehicleController();this.controller.reset(this.car,0);
   this.elapsed=0;this.accumulator=0;this.stage=0;this.stopTime=0;this.collisions=0;this.cooldown=0;this.finished=null;
   this.bladeDown=this.id==='SM12';this.snow=this.id==='SM12'?makeSnowTiles():[];
   this.cleared=0;
 }
 setBlade(v){if(this.id==='SM12'&&!this.finished)this.bladeDown=!!v;}
 get coverage(){return this.snow.length?this.cleared/this.snow.length:0;}
 get goal(){
   if(this.id==='SM14')return this.stage<this.arena.gates.length?'Checkpoint '+(this.stage+1)+' of '+this.arena.gates.length:'Brake and park completely in the marked box.';
   return 'Clear at least 85% of the practice lot. Keep the blade down on snow.';
 }
 solid(x,y){
  const b=this.arena.limits;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<=b.minX||x>=b.maxX||y<=b.minY||y>=b.maxY)return true;
  // The bollards are real collision objects in this isolated practice board.
  return this.id==='SM12'&&obstacles.some(p=>Math.hypot(p.x-x,p.y-y)<.42);
 }
 cover(old){
  if(!this.bladeDown||this.car.vx<.2||!this.snow.length)return;
  const c=this.car,samples=Math.max(1,Math.ceil(dist(c,old)/.25));
  const turn=Math.atan2(Math.sin(c.heading-old.heading),Math.cos(c.heading-old.heading));
  for(let i=1;i<=samples;i++){
   const f=i/samples,h=old.heading+turn*f,co=Math.cos(h),si=Math.sin(h);
   const px=old.x+(c.x-old.x)*f+co*3.25,py=old.y+(c.y-old.y)*f+si*3.25;
   for(const t of this.snow){
    if(t.cleared)continue;
    const dx=t.x-px,dy=t.y-py;
    if(Math.abs(dx*co+dy*si)<.72&&Math.abs(-dx*si+dy*co)<1.75){t.cleared=true;this.cleared++;}
   }
  }
 }
 complete(success,reason){
   if(this.finished)return this.finished;
   const completion=this.id==='SM12'?this.coverage:1;
   const score=success?Math.max(1,Math.round(1000*completion-this.elapsed*2-this.collisions*40)):0;
   this.finished=Object.freeze({success,score,seconds:this.elapsed,collisions:this.collisions,coverage:this.coverage,reason});
   this.onComplete(this.finished);
   return this.finished;
 }
 tick(dt,input={}){
   if(this.finished||!Number.isFinite(dt)||dt<=0)return this.finished;
   this.accumulator+=Math.min(.25,dt);
   while(this.accumulator+1e-9>=DRIVE_STEP&&!this.finished){
    this.accumulator=Math.max(0,this.accumulator-DRIVE_STEP);
    this.elapsed+=DRIVE_STEP;this.cooldown=Math.max(0,this.cooldown-DRIVE_STEP);
    const old={x:this.car.x,y:this.car.y,heading:this.car.heading};
    // The lot is flat. Timed driving is restricted to this arena; no traffic.
    // The plow's winter grip reuses the production solver's slippery-road option.
    const result=this.controller.advance(this.car,{throttle:clamp(Number(input.throttle)||0,0,1),brake:clamp(Number(input.brake)||0,0,1),steer:clamp(Number(input.steer)||0,-1,1),handbrake:!!input.handbrake,rain:this.id==='SM12'},DRIVE_STEP,(x,y)=>this.solid(x,y),this.dims,()=>0);
    if(result.impact>.45&&this.cooldown===0){this.collisions++;this.cooldown=.7;}
    if(this.car.health<=0){this.complete(false,'Practice vehicle damaged. Try again.');break;}
    if(this.id==='SM14'){
      const gates=this.arena.gates;
      if(this.stage<gates.length&&dist(this.car,gates[this.stage])<gates[this.stage].r){this.stage++;this.stopTime=0;}
      if(this.stage===gates.length){
       if(parked(this.car,this.arena.park))this.stopTime+=DRIVE_STEP;else this.stopTime=0;
       if(this.stopTime>=.7)this.complete(true,'Course complete. All checkpoints passed and vehicle parked.');
      }
    }else{
      this.cover(old);
      // Stop after clearing. This prevents scoring by driving through at speed.
      if(this.coverage>=.85&&chassisSpeed(this.car)<.5)this.stopTime+=DRIVE_STEP;else this.stopTime=0;
      if(this.stopTime>=.7)this.complete(true,'Snow cleared. Vehicle stopped safely.');
    }
    if(this.elapsed>=this.arena.limit&&!this.finished)this.complete(false,'Practice time expired. Try again.');
   }
   return this.finished;
 }
}
