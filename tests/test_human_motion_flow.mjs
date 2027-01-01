import assert from 'node:assert/strict';
import {shotEnvelope,PivotFootwork} from '../character_rig.mjs';
let min=1,max=0,count=0;
for(const duration of [.1,.12,.25,.35,.43,.45,.55,.7,1.3,5.2,8]){
 let previous=0;
 for(let i=0;i<=120;i++){
  const {weight,phase,done}=shotEnvelope(duration*i/120,duration);
  assert(weight>=0&&weight<=1&&phase>=0&&phase<=1);
  assert(phase>=previous-1e-12);previous=phase;min=Math.min(min,weight);max=Math.max(max,weight);count++;
  if(i===0||i===120)assert(weight<1e-12);
  if(i===120)assert(done);
 }
}
const pivot=new PivotFootwork(),stance=angle=>[-1,1].map(sign=>({x:sign*.15*Math.cos(angle)-.055*Math.sin(angle),z:sign*.15*Math.sin(angle)+.055*Math.cos(angle),h:0}));
let angle=0,planted=0,steps=0,slip=0,peak=0,lastFeet,body=0;
pivot.update(1/60,{feet:stance(0),speed:0,turnRate:0});
for(let i=0;i<160;i++){
 const rate=i<100?Math.PI/2:0;
 angle+=rate/60;const raw=stance(angle),q=pivot.update(1/60,{feet:raw,speed:.02,turnRate:rate});
 if(!q){lastFeet=null;continue;}
 assert(q.every(p=>Math.hypot(p.dx,p.dz)<=.16001&&p.lift>=0&&p.lift<=.05001));
 assert(q.filter(p=>p.lift>.001).length<=1);
 const placed=q.map((p,j)=>({x:raw[j].x+p.dx,z:raw[j].z+p.dz,...p}));
 for(let j=0;j<2;j++){const p=placed[j];peak=Math.max(peak,p.lift);if(p.lift>.001)steps++;if(p.support&&lastFeet?.[j].support){slip+=Math.hypot(p.x-lastFeet[j].x,p.z-lastFeet[j].z);planted++;}}
 lastFeet=placed;
}
assert(planted>60&&steps>30&&peak>.045);
assert(slip/planted<.0025,[slip,planted]);
assert(!pivot.update(.016,{feet:stance(angle),speed:1.55,turnRate:1}));
assert(!pivot.active);pivot.update(.016,{feet:stance(angle),speed:0});
pivot.update(.016,{feet:stance(angle+.12),speed:0,turnRate:2});
assert(!pivot.update(.016,{feet:stance(angle+.15).map(f=>({...f,h:.3})),speed:0,turnRate:2}));
console.log('One-shot envelopes:',count,'samples min/max',min,max,'; pivot',planted,'support frames, mean contact drift',slip/planted,'m, swing peak',peak,'m');
