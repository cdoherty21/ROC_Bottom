// Shared browser humanoid contract. Animation clips must be baked onto the loaded rig;
// name aliases identify equivalent joints, not retarget incompatible rest poses.
export const CLIP_SPEED = Object.freeze({Walk_Loop:1.45,Jog_Fwd_Loop:3.5,Sprint_Loop:6.2});
export const LOCO_NAMES = Object.freeze(['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop']);
const key=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^mixamorig\d*/,'');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,d,min,max)=>Number.isFinite(x)?clamp(x,min,max):d;
const aliases={
  hips:['pelvis','Hips','DEF-hips','DEF-spine'], spine:['spine_02','Spine1','DEF-spine.002','Spine','spine_01'],
  chest:['spine_03','Spine2','Chest','DEF-spine.003'],neck:['neck_01','Neck','DEF-neck'],
  head:['Head','DEF-head'], leftEye:['eye_l','LeftEye','Eye.L'],rightEye:['eye_r','RightEye','Eye.R']
};
for(const [side,short] of [['left','l'],['right','r']]){
  const cap=side[0].toUpperCase()+side.slice(1);
  Object.assign(aliases,{
    [side+'Clavicle']:[`clavicle_${short}`,cap+'Shoulder',`DEF-shoulder.${short.toUpperCase()}`],[side+'Arm']:[`upperarm_${short}`,cap+'Arm',`DEF-upper_arm.${short.toUpperCase()}`],
    [side+'Forearm']:[`lowerarm_${short}`,cap+'ForeArm',`DEF-forearm.${short.toUpperCase()}`],[side+'Hand']:[`hand_${short}`,cap+'Hand',`DEF-hand.${short.toUpperCase()}`],
    [side+'Thigh']:[`thigh_${short}`,cap+'UpLeg',`DEF-thigh.${short.toUpperCase()}`],[side+'Calf']:[`calf_${short}`,cap+'Leg',`DEF-shin.${short.toUpperCase()}`],
    [side+'Foot']:[`foot_${short}`,cap+'Foot',`DEF-foot.${short.toUpperCase()}`],[side+'Toe']:[`ball_${short}`,cap+'ToeBase',cap+'Toe',`DEF-toe.${short.toUpperCase()}`],
  });
}
export function resolveBones(root){
  const index=new Map();root?.traverse?.(o=>{if(o.isBone&&!index.has(key(o.name)))index.set(key(o.name),o);});
  return Object.fromEntries(Object.entries(aliases).map(([slot,names])=>[slot,names.map(n=>index.get(key(n))).find(Boolean)||null]));
}
const clipAliases={Idle_Loop:['Idle','StandingIdle','IdleLoop','BreathingIdle'],Walk_Loop:['Walk','Walking','WalkForward','WalkingForward','WalkFwdLoop'],
  Jog_Fwd_Loop:['Jog','Jogging','JogForward','JogFwdLoop','Run','Running'],Sprint_Loop:['Sprint','Sprinting','FastRun'],
  Driving_Loop:['Driving','Drive','DrivingLoop'],Sitting_Idle_Loop:['SittingIdle','SitIdle','SeatedIdle','Sitting'],
  Jump_Loop:['Jump','JumpLoop'],Crouch_Idle_Loop:['CrouchIdle','CrouchingIdle'],Crouch_Fwd_Loop:['CrouchWalk','CrouchWalking']};
export function resolveClips(clips,explicit={}){
  const result=Object.fromEntries(clips.map(c=>[c.name,c]));
  const index=new Map(clips.map(c=>[key(c.name),c]));
  for(const [slot,opts] of Object.entries(clipAliases)){
    const wanted=explicit[slot];
    if(wanted&&result[wanted])result[slot]=result[wanted];
    else if(!result[slot]){const clip=[slot,...opts].map(n=>index.get(key(n))).find(Boolean);if(clip)result[slot]=clip;}
  }
  for(const [slot,name] of Object.entries(explicit))if(result[name])result[slot]=result[name];
  return result;
}
export const DEFAULT_MOTION=Object.freeze({walkMps:1.45,jogMps:3.5,sprintMps:6.2,leanDegrees:12.6,blinkSeconds:{min:2.8,max:6.5},lookAtRadiusM:25});
export function motionProfile(registry,look){
  const id=key(look?.characterId||look?.name);
  const e=id&&registry?.schemaVersion===1&&Array.isArray(registry.characters)?registry.characters.find(c=>(!c.kind||c.kind==='human')&&[c.id,c.name,...(Array.isArray(c.aliases)?c.aliases:[])].some(n=>key(n)===id)):null;
  const p=e?.motion||{}, walk=finite(p.walkMps,DEFAULT_MOTION.walkMps,.6,2.2),jog=finite(p.jogMps,DEFAULT_MOTION.jogMps,walk+.25,5);
  return {walkMps:walk,jogMps:jog,sprintMps:finite(p.sprintMps,DEFAULT_MOTION.sprintMps,jog+.25,8),
    leanDegrees:finite(p.leanDegrees,DEFAULT_MOTION.leanDegrees,0,18),lookAtRadiusM:finite(p.lookAtRadiusM,DEFAULT_MOTION.lookAtRadiusM,1,40),
    blinkSeconds:{min:finite(p.blinkSeconds?.min,2.8,1.5,12),max:finite(p.blinkSeconds?.max,6.5,1.5,15)}};
}
// Renormalize available motion clips, prefer nearest existing gait when a clip is absent.
export function motionBlend(speed,available,profile=DEFAULT_MOTION){
  const all=[['Idle_Loop',0],['Walk_Loop',profile.walkMps],['Jog_Fwd_Loop',profile.jogMps],['Sprint_Loop',profile.sprintMps]];
  const bands=all.filter(([n])=>available(n));const weights={};if(!bands.length)return {weights,lead:null,rate:1};
  let lead=null;
  if(speed<=.15||speed<=bands[0][1]){weights[bands[0][0]]=1;lead=bands[0][0];}
  else {let i=1;while(i<bands.length&&speed>bands[i][1])i++;
    if(i===bands.length){lead=bands.at(-1)[0];weights[lead]=1;}
    else {const [loName,lo]=bands[i-1],[hiName,hi]=bands[i],t=clamp((speed-lo)/(hi-lo),0,1);weights[loName]=1-t;weights[hiName]=t;lead=(t>=.5||loName==='Idle_Loop')?hiName:loName;}
  }
  if(lead==='Idle_Loop')lead=null;
  return {weights,lead,rate:lead?clamp(speed/CLIP_SPEED[lead],.55,1.7):1};
}
export function supportedBlinkTargets(model){
  const list=[];
  model?.traverse?.(mesh=>{
    const d=mesh.morphTargetDictionary,v=mesh.morphTargetInfluences;
    if(!d||!v)return;
    for(const [name,index] of Object.entries(d))if(/^(eyeblink(left|right|l|r)?|blink(left|right|l|r)?|eyesclosed)$/.test(key(name))&&Number.isInteger(index)&&index>=0&&index<v.length)
      list.push({mesh,index});
  });return list;
}
// The timer is deterministic per actor, so crowds don't blink in lockstep.
export class BlinkClock{
  constructor(seed=0,interval={min:2.8,max:6.5}){this.state=(Math.floor(seed*100003)>>>0)||1;this.min=interval.min;this.max=Math.max(this.min,interval.max);this.delay=this.next();this.elapsed=-1;}
  next(){this.state=(Math.imul(this.state,1664525)+1013904223)>>>0;return this.min+(this.max-this.min)*this.state/4294967296;}
  update(dt){
    dt=clamp(Number.isFinite(dt)?dt:0,0,.25);
    if(this.elapsed<0){this.delay-=dt;if(this.delay<=0)this.elapsed=-this.delay;else return 0;}
    else this.elapsed+=dt;
    const x=this.elapsed/.16;
    if(x>=1){this.elapsed=-1;this.delay=this.next();return 0;}
    return Math.sin(Math.PI*x)**2;
  }
}

// Validate all clips before altering any game rig.
export function validateAnimationPack(pack,targetSha256,known){
  if (pack?.schemaVersion!==1 || !targetSha256 || pack.targetSha256!==targetSha256 || !Array.isArray(pack.clips) || pack.clips.length>64) throw Error('Animation pack does not match this exact rig');
  const allowed=new Set(['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Idle_Looking_Around','Car_Enter','Car_Exit','Driving_Loop']);
  const clipNames=new Set();
  for(const c of pack.clips){
    if(clipNames.has(c.name)||!allowed.has(c.name)||!Array.isArray(c.tracks)||!c.tracks.length||c.tracks.length>128||!Number.isFinite(c.duration)||c.duration<=0||c.duration>120) throw Error('Invalid private animation clip');
    clipNames.add(c.name);const seen=new Set();
    for(const t of c.tracks){
      const [bone,property,...extra]=String(t.name).split('.'),q=property==='quaternion',dim=q?4:3;
      if(extra.length||!known.has(bone)||bone==='root'||(!q&&(bone!=='pelvis'||property!=='position'))||t.type!==(q?'quaternion':'vector')||seen.has(t.name)||!Array.isArray(t.times)||!Array.isArray(t.values)||t.times.length<2||t.times.length>3601||t.values.length!==dim*t.times.length||t.times[0]!==0||Math.abs(t.times.at(-1)-c.duration)>1e-5||t.times.some((x,i)=>!Number.isFinite(x)||(i>0&&x<=t.times[i-1]))||t.values.some(x=>!Number.isFinite(x))) throw Error('Invalid private animation track');
      if(q)for(let i=0;i<t.values.length;i+=4)if(Math.abs(Math.hypot(...t.values.slice(i,i+4))-1)>1e-4)throw Error('Non-unit private animation quaternion');
      seen.add(t.name);
    }
  }
  return pack.clips;
}

// Visual-only vehicle pose clock. The existing boarding path and door remain authoritative.
export function privateCarPose(action){
  if(!action||!['enter','exit'].includes(action.kind)||!Number.isFinite(action.progress))return null;
  const progress=Math.max(0,Math.min(1,action.progress));
  // Blend in/out around the transitions to the already grounded idle/seated poses.
  const weight=.64*Math.sin(Math.PI*progress);
  return {clip:action.kind==='enter'?'Car_Enter':'Car_Exit',progress,weight};
}

// Personal licensed motion stays in this browser. No source files are uploaded,
// committed or served. The exact pinned rigs are checked again at actual load.
export const PERSONAL_ANIMATION_KEY='roc.personalAnimations.v1';
export const PERSONAL_ANIMATION_LIMIT=2*1024*1024;
const PERSONAL_TARGETS=Object.freeze({
  male:'238caabab0ef8a752293b871c79f339437701bd9bffbb7df70cba0b7e469b5a1',
  female:'ef043794a197425f21c7e2fbb048117ab5380a0c8b4781026f021db26bde6506'
});
const PERSONAL_BONES=new Set(['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head']);
for(const side of ['l','r']){
  for(const bone of ['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball','ball_leaf'])PERSONAL_BONES.add(bone+'_'+side);
  for(const finger of ['index','middle','pinky','ring','thumb']){
    for(const segment of ['01','02','03','04_leaf'])PERSONAL_BONES.add(finger+'_'+segment+'_'+side);
  }
}
export function parsePersonalAnimations(raw){
  if(typeof raw!=='string'||!raw.length||raw.length>PERSONAL_ANIMATION_LIMIT)throw Error('Animation pack exceeds the 2 MB limit');
  let data;try{data=JSON.parse(raw);}catch{throw Error('Choose a valid ROC Bottom animation JSON file');}
  if(data?.schemaVersion!==1)throw Error('Unsupported animation pack version');
  for(const sex of ['male','female']){
    if(!data[sex]?.clips?.length)throw Error('Animation pack needs both character rigs');
    validateAnimationPack(data[sex],PERSONAL_TARGETS[sex],PERSONAL_BONES);
  }
  return {schemaVersion:1,male:data.male,female:data.female};
}
export function readPersonalAnimations(store){
  try{return parsePersonalAnimations(store.getItem(PERSONAL_ANIMATION_KEY));}catch{return null;}
}
export function installPersonalAnimations(raw,store){
  const pack=parsePersonalAnimations(raw);
  store.setItem(PERSONAL_ANIMATION_KEY,JSON.stringify(pack));
  return pack.male.clips.length+pack.female.clips.length;
}
export function removePersonalAnimations(store){store.removeItem(PERSONAL_ANIMATION_KEY);}
