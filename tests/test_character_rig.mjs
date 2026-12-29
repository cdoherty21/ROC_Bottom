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
const {validateAnimationPack}=await import('../character_rig.mjs');
const digest='a'.repeat(64), known=new Set(['pelvis','head','root']);
const pose={schemaVersion:1,targetSha256:digest,clips:[{name:'Idle_Looking_Around',duration:1,tracks:[{name:'head.quaternion',type:'quaternion',times:[0,1],values:[0,0,0,1,0,0,0,1]}]}]};
assert.equal(validateAnimationPack(pose,digest,known).length,1);
assert.throws(()=>validateAnimationPack(pose,'wrong',known));
for(const change of [
 p=>p.clips.push(p.clips[0]),
 p=>p.clips[0].tracks[0].name='root.quaternion',
 p=>p.clips[0].tracks[0].values[3]=2,
 p=>p.clips[0].tracks[0].times[1]=0,
 p=>p.clips[0].tracks[0].values[0]=Infinity,
 p=>p.clips[0].tracks[0].name='fake.quaternion',
 p=>p.clips[0].name='unsupported'
]){const copy=structuredClone(pose);change(copy);assert.throws(()=>validateAnimationPack(copy,digest,known));}
console.log('private animation pack exact rig, duplicate clip, root, quaternion and timeline validation passed');
const {parsePersonalAnimations,readPersonalAnimations,installPersonalAnimations,removePersonalAnimations,PERSONAL_ANIMATION_KEY}=await import('../character_rig.mjs');
const male={...structuredClone(pose),targetSha256:'238caabab0ef8a752293b871c79f339437701bd9bffbb7df70cba0b7e469b5a1'};
male.clips[0].tracks[0].name='Head.quaternion';
const female={...structuredClone(male),targetSha256:'ef043794a197425f21c7e2fbb048117ab5380a0c8b4781026f021db26bde6506'};
const personal={schemaVersion:1,male,female}, storage=new Map([['roc.settings.v1','keep'],['roc.story.v1','keep']]);
const mock={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
assert.equal(readPersonalAnimations(mock),null);
assert.equal(installPersonalAnimations(JSON.stringify(personal),mock),2);
assert.equal(readPersonalAnimations(mock).male.clips[0].name,'Idle_Looking_Around');
const previous=storage.get(PERSONAL_ANIMATION_KEY);
assert.throws(()=>installPersonalAnimations(JSON.stringify({...personal,male:{...male,targetSha256:'wrong'}}),mock));
assert.throws(()=>parsePersonalAnimations('x'.repeat(2*1024*1024+1)));
assert.equal(storage.get(PERSONAL_ANIMATION_KEY),previous);
removePersonalAnimations(mock);
assert.equal(readPersonalAnimations(mock),null);
assert.equal(storage.get('roc.settings.v1'),'keep');assert.equal(storage.get('roc.story.v1'),'keep');
console.log('personal local animation installer persistence, rejection and safe removal passed');

// Personal car motions are sampled against the gameplay-owned normalized action time.
const {privateCarPose}=await import('../character_rig.mjs');
assert.equal(privateCarPose({seat:.5,bend:1}),null); // story work gestures stay procedural
assert.equal(privateCarPose({kind:'enter',progress:0}).weight,0);
assert.equal(privateCarPose({kind:'enter',progress:.5}).clip,'Car_Enter');
assert.equal(privateCarPose({kind:'exit',progress:.5}).clip,'Car_Exit');
assert.ok(privateCarPose({kind:'enter',progress:2}).weight<1e-9);
assert.equal(privateCarPose({kind:'enter',progress:NaN}),null);
const car=structuredClone(male);car.clips[0].name='Car_Enter';
assert.equal(parsePersonalAnimations(JSON.stringify({...personal,male:car})).male.clips[0].name,'Car_Enter');
console.log('Optional visual boarding clips preserve the action state and story gestures');
