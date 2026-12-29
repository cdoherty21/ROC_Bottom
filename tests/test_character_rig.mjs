import assert from 'node:assert/strict';
import {resolveBones,resolveClips,motionBlend,motionProfile,BlinkClock,supportedBlinkTargets,DEFAULT_MOTION} from '../character_rig.mjs';
const rig=names=>({traverse(fn){for(const name of names)fn({isBone:true,name});}});
let b=resolveBones(rig(['mixamorig:Hips','mixamorig:Spine1','mixamorig:Head','mixamorig:LeftArm','mixamorig:LeftForeArm','mixamorig:LeftUpLeg','mixamorig:LeftLeg','mixamorig:LeftFoot','mixamorig:LeftToeBase']));
assert.equal(b.hips.name,'mixamorig:Hips');assert.equal(b.leftCalf.name,'mixamorig:LeftLeg');assert.equal(b.leftEye,null);
b=resolveBones(rig(['pelvis','spine_02','head','thigh_l','calf_l','foot_l','eye_r']));
assert.equal(b.rightEye.name,'eye_r');assert.equal(b.leftThigh.name,'thigh_l');
b=resolveBones(rig(['DEF-hips','DEF-head','DEF-thigh.L','DEF-thigh.R','DEF-shin.L','DEF-foot.L','DEF-toe.L']));assert.equal(b.hips.name,'DEF-hips');assert.equal(b.leftToe.name,'DEF-toe.L');
const clips=resolveClips([{name:'Idle'},{name:'Walking'},{name:'MyJog'}],{Jog_Fwd_Loop:'MyJog'});
assert.equal(clips.Walk_Loop.name,'Walking');assert.equal(clips.Jog_Fwd_Loop.name,'MyJog');
const avail=n=>n==='Idle_Loop'||n==='Walk_Loop';
for(const speed of [0,.1,1,2,4,8]){
 const t=motionBlend(speed,avail);
 assert.ok(Math.abs(Object.values(t.weights).reduce((a,b)=>a+b,0)-1)<1e-9);
 assert.ok(t.lead===null||avail(t.lead));assert.ok(Number.isFinite(t.rate));
}
const p=motionProfile({schemaVersion:1,characters:[{id:'connor',kind:'human',aliases:['C'],motion:{walkMps:1.7,leanDegrees:99,blinkSeconds:{min:4,max:5}}},{id:'ringo',kind:'quadruped',motion:{walkMps:2}}]},{name:'C'});
assert.equal(p.walkMps,1.7);assert.equal(p.leanDegrees,18);assert.equal(p.blinkSeconds.min,4);
assert.equal(motionProfile({schemaVersion:1,characters:[{id:'ringo',kind:'quadruped',motion:{walkMps:2}}]},{name:'ringo'}).walkMps,DEFAULT_MOTION.walkMps);
const c=new BlinkClock(5,{min:2,max:2}),d=new BlinkClock(17,{min:2,max:6});
let peak=0,nonzero=0;
for(let i=0;i<720;i++){const v=c.update(1/60),w=d.update(1/60);assert.ok(v>=0&&v<=1&&w>=0&&w<=1);peak=Math.max(peak,v);if(v>.01)nonzero++;}
assert.ok(peak>.9&&nonzero<84&&nonzero>0);
const mesh={morphTargetDictionary:{eyeBlinkLeft:0,EyeBlinkRight:1,smile:2,Blink_Dummy:3},morphTargetInfluences:[0,0,0,0]};
assert.equal(supportedBlinkTargets({traverse(fn){fn(mesh);}}).length,2);
console.log('character rig aliases, sparse motion blend, profiles, deterministic blink and unsupported morph filtering passed');
