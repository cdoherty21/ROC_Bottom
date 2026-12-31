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
// Player face edits operate on the actual shipped native geometry, not only
// illustrative points. The shared asset, bind rig, and other roles stay intact.
{
 const {connorFacePoint,connorFaceNormal}=await import('../character_rig.mjs');
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../models/people/native-male.glb',import.meta.url));
 const jsonLen=src.readUInt32LE(12),g=JSON.parse(src.subarray(20,20+jsonLen)),off=28+jsonLen;
 const read=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],start=off+(v.byteOffset||0)+(a.byteOffset||0);assert.equal(a.componentType,5126);return new Float32Array(src.buffer,src.byteOffset+start,a.count*3);};
 let changed=0,body=0,max=0;
 for(const mesh of g.meshes){const role=mesh.name,a=mesh.primitives[0].attributes,p=read(a.POSITION),n=read(a.NORMAL);
   for(let i=0;i<p.length;i+=3){const orig=Array.from(p.subarray(i,i+3)),q=connorFacePoint(role,...orig),d=Math.hypot(...q.map((v,k)=>v-orig[k]));assert(q.every(Number.isFinite));
    if(!['skin','hair','brows'].includes(role)||orig[1]<=1.552){assert.equal(d,0);body++;continue;}
    if(d<1e-8)continue;changed++;max=Math.max(max,d);assert(d<.024,`${role} deformation exceeds bounded face edit`);
    const norm=connorFaceNormal(role,...orig,...n.subarray(i,i+3));assert(norm.every(Number.isFinite));assert(Math.abs(Math.hypot(...norm)-1)<1e-5);
    if(role==='skin'){const reflect=connorFacePoint(role,-orig[0],orig[1],orig[2]);assert(Math.abs(q[0]+reflect[0])<1e-8&&Math.abs(q[1]-reflect[1])<1e-8&&Math.abs(q[2]-reflect[2])<1e-8);}
   }
 }
 assert(changed>1000&&body>10000&&max>.006);
 const connor=readFileSync(new URL('../connor.js',import.meta.url),'utf8');const hero=connor.slice(connor.indexOf('export const CONNOR'),connor.indexOf('export const CIVILIANS'));
 assert.match(hero,/beard:\s*false/);assert.match(connor.slice(connor.indexOf('export const CIVILIANS')),/beard:\s*true/);
 const humanoid=readFileSync(new URL('../humanoid.js',import.meta.url),'utf8');assert.match(humanoid,/personal=look\.characterId==='connor'&&!look\.female/);assert.match(humanoid,/role==='beard'&&\(personal\|\|!look\.beard\)/);assert.match(humanoid,/personal\?connorNativePart\(source\):source/);
 console.log(`Connor native face edit: ${changed} corrected vertices, ${body} unchanged body/other-role vertices, max adjustment ${(max*1000).toFixed(1)} mm, normalized transported normals.`);
}

// Blended gait cadence is distance-driven and continuous across the former
// leader switch, and is scaled to stock actor height rather than a global FPS.
{
 const {gaitCyclesPerSecond,naturalBodyPitch,stockSeatDrop,STOCK_STRIDE_M}=await import('../character_rig.mjs');
 const d={Walk_Loop:4/3,Jog_Fwd_Loop:14/15,Sprint_Loop:2/3};
 for(const n of Object.keys(d)){const speed=STOCK_STRIDE_M[n];assert.equal(gaitCyclesPerSecond(speed,{[n]:1},d,1),1);assert.equal(gaitCyclesPerSecond(speed*.8,{[n]:1},d,.8),1);}
 assert.equal(gaitCyclesPerSecond(0,{Walk_Loop:1},d,1),0);
 const full=n=>true, cadence=s=>gaitCyclesPerSecond(s,motionBlend(s,full).weights,d,1);
 for(let s=.25;s<7;s+=.05)assert(Math.abs(cadence(s+.001)-cadence(s-.001))<.006);
 assert.equal(gaitCyclesPerSecond(100,{Sprint_Loop:1},d,1),2.6);
 assert(naturalBodyPitch(8,3)>0&&naturalBodyPitch(-8,3)<0);assert.equal(naturalBodyPitch(3,0),0);
 assert(naturalBodyPitch(999,3)<=.07&&naturalBodyPitch(-999,3)>=-.055);
 assert.equal(stockSeatDrop(0),0);assert(Math.abs(stockSeatDrop(1)-.14)<1e-12);assert(stockSeatDrop(.5)<stockSeatDrop(.8));
 console.log('Distance-calibrated stock stride, blended cadence continuity and bounded body acceleration passed');
}

{
 const {stockGaitPhase,crossedGaitContact}=await import('../character_rig.mjs');
 const b=motionBlend(1.55,()=>true,{...DEFAULT_MOTION,walkMps:1.43});
 assert.equal(b.weights.Walk_Loop,1);assert.equal(b.weights.Jog_Fwd_Loop,0);
 for(const name of ['Jog_Fwd_Loop','Sprint_Loop']){
  assert.equal(stockGaitPhase(name,0),0);assert.equal(stockGaitPhase(name,.5),.5);assert.equal(stockGaitPhase(name,1),1);
  let prev=0;for(let i=1;i<=1000;i++){const x=stockGaitPhase(name,i/1000);assert(x>prev);prev=x;}
 }
 assert(crossedGaitContact(.025,.02));assert(crossedGaitContact(.52,.03));assert(!crossedGaitContact(.1,.1));assert(!crossedGaitContact(.04,0));
}
