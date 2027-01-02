// Player vehicle integration in SI (1 world unit = 1 metre). The existing tire
// slip/bicycle solver is preserved and still takes two 120 Hz steps per 60 Hz
// sample. This is a lightweight four-wheel heightfield suspension, not a full
// six-DOF rigidbody engine; grade-aware map contacts remain authoritative.
import {stepVehicle,CLASSES} from './vehicle_physics.js?v=5abae64f22';
import {initializeFuel,consumeFuel} from './vehicle_fuel.js?v=5abae64f22';
export const DRIVE_STEP = 1/60;
export const GRAVITY = -9.81;
export const REFERENCE_MASS_KG = 1500;
export const MPS_TO_MPH=3600/1609.344;
export const STANDARD_CAR_LENGTH_M=4.5, STANDARD_LANE_WIDTH_M=3.7; // design reference, not overrides of mapped road widths
export const CHASE = Object.freeze({behind:5,height:1.8,fovMin:60,fovMax:78,maxMph:120});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=x=>Number.isFinite(x);
export function chassisSpeed(v){return Math.hypot(finite(v?.vx)?v.vx:0,finite(v?.vy)?v.vy:0,finite(v?.vz)?v.vz:0);}
export function speedValue(mps,units='mph'){return Math.round(Math.max(0,finite(mps)?mps:0)*(units==='kmh'?3.6:MPS_TO_MPH));}
export function drivingFov(mps){
  const t=clamp((finite(mps)?Math.max(0,mps):0)*MPS_TO_MPH/CHASE.maxMph,0,1);
  return CHASE.fovMin+(CHASE.fovMax-CHASE.fovMin)*t*t;
}
export const chasePitch=Math.atan2(CHASE.height,CHASE.behind);
export const chaseBoom=()=>Math.hypot(CHASE.behind,CHASE.height);

// Each wheel's static sag, rate and damping derive from its sprung mass. For a
// 1500 kg, four-wheel sedan (softness=1), each spring is ~36.8 kN/m and each
// damper is ~5.2 kN·s/m. Actual car class/variant mass and softness are retained.
export function suspensionTuning(tune,wheelCount=4){
  const mass=finite(tune?.mass)&&tune.mass>0?tune.mass:REFERENCE_MASS_KG;
  const soft=clamp(tune?.soft||1,.65,1.95),sprung=mass/Math.max(1,wheelCount);
  const sag=.10*soft,springNPerM=sprung*(-GRAVITY)/sag,dampingNsPerM=1.25*Math.sqrt(springNPerM*sprung);
  return {mass,sprung,sag,springNPerM,dampingNsPerM,restLength:.32,maxCompression:.30,maxDroop:.18};
}
export function wheelOffsets(dims,tune){
  // Real rendered wheel positions are preferred by configure(); this fallback
  // uses the car's actual wheelbase and track, not an unrelated generic mesh.
  const wf=(tune?.wheelbase||2.8)/2,track=Math.max(.45,(dims?.width||1.85)/2-.18);
  return [wf,-wf].flatMap(z=>[track,-track].map(x=>({x,z,y:dims?.wheelR||.34})));
}
export function wheelWorld(v,w){
  const c=Math.cos(v.heading),s=Math.sin(v.heading);return {x:v.x+w.z*c-w.x*s,y:v.y+w.z*s+w.x*c};
}
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const avg=(contacts,side,axis)=>mean(contacts.filter(c=>c.hit&&Math.sign(c[axis])===side).map(c=>c.ground));

export class PlayerVehicleController {
  constructor(){this.accumulator=0;this.wheels=[];this.contacts=[];this.pitch=0;this.roll=0;this.steps=0;this.probes=0;this.initialized=false;}
  configure(wheels){this.wheels=(wheels||[]).map(w=>({x:w.x,z:w.z,y:w.y}));this.initialized=false;this.accumulator=0;}
  reset(v,ground=v.z){
    this.accumulator=0;this.contacts=[];this.gradePitch=this.pitch=this.roll=0;this.steps=0;this.probes=0;
    v.z=finite(ground)?ground:0;v.chassisZ=v.z;v.vz=0;this.initialized=true;
  }
  advance(v,input,dt,solid,dims,groundAt,loaded=()=>true){
    const tune=dims?.tune||CLASSES[v.kind]||CLASSES.sedan;
    const sample=groundAt||(()=>v.z||0);let impact=0,steps=0,probes=0;
    initializeFuel(v,`player:${v.x}:${v.y}`);
    if(!this.initialized){const g=finite(v.z)?v.z:sample(v.x,v.y);this.reset(v,g);}
    const wheels=this.wheels.length?this.wheels:wheelOffsets(dims,tune);
    const settings=suspensionTuning(tune,wheels.length);
    this.accumulator+=clamp(finite(dt)?dt:0,0,.25); // bounded catch-up, no huge single physics frame
    while(this.accumulator+1e-9>=DRIVE_STEP){
      this.accumulator=Math.max(0,this.accumulator-DRIVE_STEP);steps++;
      if(v.fuelLitres<=0)v.engine=false;
      const beforeX=v.x,beforeY=v.y,engineWasOn=v.engine&&v.health>0;
      const power=Math.max(input.throttle||0,v.vx<.5?(input.brake||0):0);
      impact=Math.max(impact,stepVehicle(v,{...input,gradePitch:this.gradePitch},DRIVE_STEP,solid,dims).impact);
      consumeFuel(v,{dt:DRIVE_STEP,distance:Math.hypot(v.x-beforeX,v.y-beforeY),speed:chassisSpeed(v),load:power,engine:engineWasOn,rain:input.rain});
      if(v.fuelLitres<=0)v.engine=false;
      const oldGrade=v.z;
      const at=sample(v.x,v.y,oldGrade+.6);probes++;
      // Never use suspension heave as the reference for choosing bridge vs ground.
      if(finite(at)&&Math.abs(at-oldGrade)<=2.2)v.z=at;
      const grade=v.z;
      if(Math.abs(v.chassisZ-grade)>1.1){ // teleport/seam outside suspension travel, not a physical jump
        v.chassisZ=grade;v.vz=0;this.contacts=[];this.gradePitch=this.pitch=this.roll=0;
      }
      const hits=wheels.map((w,i)=>{
        const p=wheelWorld(v,w);
        let ground=NaN;
        if(loaded(p.x,p.y)){ground=sample(p.x,p.y,grade+.6);probes++;}
        // A wheel beside an elevated roadway can see a lower deck/river. It
        // cannot use that unrelated height as its spring contact.
        const deck=finite(ground)&&Math.abs(ground-grade)<=1.15;
        const mount=w.x*Math.sin(this.roll)-w.z*Math.sin(this.pitch);
        const radius=finite(w.y)?w.y:(dims?.wheelR||.34);
        const rayOrigin=v.chassisZ+radius+settings.restLength-settings.sag+mount;
        const rayDistance=rayOrigin-ground;
        const hit=deck&&rayDistance>=-.25&&rayDistance<=radius+settings.restLength+settings.maxDroop;
        const compression=hit?clamp(radius+settings.restLength-rayDistance,0,settings.maxCompression):0;
        const before=this.contacts[i],rate=before?.hit&&hit?clamp((compression-before.compression)/DRIVE_STEP,-2.5,2.5):0;
        const force=hit?clamp(settings.springNPerM*compression+settings.dampingNsPerM*rate,0,settings.sprung*(-GRAVITY)*3.5):0;
        return {...w,ground,hit,compression,force,rayOrigin,rayDistance};
      });
      // Sum contact forces (N); gravity accelerates sprung chassis vertically.
      // Heightfield constraints prevent falling through streamed seams. This is
      // deliberately not free-body collision, jump or rollover simulation.
      const force=hits.reduce((sum,h)=>sum+h.force,0);
      v.vz+=((force/settings.mass)+GRAVITY)*DRIVE_STEP;
      const next=v.chassisZ+v.vz*DRIVE_STEP;
      v.chassisZ=clamp(next,grade-.22,grade+.32);
      if(v.chassisZ!==next&&Math.sign(v.vz)===Math.sign(next-v.chassisZ))v.vz=0;
      const front=avg(hits,1,'z'),rear=avg(hits,-1,'z'),left=avg(hits,1,'x'),right=avg(hits,-1,'x');
      const pitchTarget=front!==null&&rear!==null?clamp(-Math.atan2(front-rear,tune.wheelbase||2.8),-.20,.20):this.pitch;
      // Never reuse a stale slope when an axle loses support at a deck edge.
      this.gradePitch=front!==null&&rear!==null?this.pitch:0;
      const rollTarget=left!==null&&right!==null?clamp(Math.atan2(left-right,Math.max(.8,(dims?.width||1.85)-.35)),-.18,.18):this.roll;
      const blend=1-Math.exp(-DRIVE_STEP*12);this.pitch+=(pitchTarget-this.pitch)*blend;this.roll+=(rollTarget-this.roll)*blend;
      this.contacts=hits;
    }
    this.steps+=steps;this.probes+=probes;
    return {impact,steps,probes,slide:v.slip};
  }
  pose(v){
    const pitch=clamp(v.pitch+this.pitch,-.26,.26),roll=clamp(v.roll+this.roll,-.26,.26);
    const heave=clamp((v.chassisZ??v.z??0)-(v.z??0)-Math.abs(v.pitch)*.3,-.25,.34);
    const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
    return {heave,pitch,roll,wheelHeights:this.contacts.map(w=>{
      if(!w.hit)return w.y-.12;
      // Car body rotates Euler X then Z around its mesh origin; compensate each
      // hub so tyres still contact their own ray-hit height when body leans.
      const local=(w.ground-(v.z??0)+w.y-heave-cp*sr*w.x+sp*w.z)/Math.max(.85,cp*cr);
      return clamp(local,w.y-.19,w.y+.19);
    })};
  }
}
