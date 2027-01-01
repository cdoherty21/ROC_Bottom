// Original fictional synthetic voices only. No private photos or recordings.
const casualLines=[
 ['Hey, how are you doing?','Excuse me.','Hey, nice to see you.'],
 ['Hey. How are things?','Sorry, coming through.','Hey, everything good?'],
 ['Hi there.','Pardon me.','How is your day going?'],
 ['Hey, what is up?','Oops, sorry about that.','Hey, how have you been?'],
 ['How is it going?','Oh, excuse me.','Hey, you doing all right?'],
 ['Hey there.','Sorry, I need to get by.','Hello. How is it going?'],
 ['Hi, how are you?','Pardon me, sorry.','Hey. Good to see you.'],
 ['Hello there.','Excuse me, please.','Everything going okay?']
];
export const NPC_PROFILES=Object.freeze(Array.from({length:48},(_,i)=>{
 const female=i%2===1,timbres=['warm midrange with slight rasp','clear light tone','low resonant and leisurely','bright clipped diction','soft breathy conversational','grainy but gentle','round measured tone','dry matter-of-fact delivery'],ages=['young adult','middle-aged adult','older adult'];
 return Object.freeze({id:'npc-'+String(i+1).padStart(2,'0'),female,prompt:`Original fictional ${female?'woman':'man'}, ${ages[Math.floor(i/16)]}, general American English from western New York, ${timbres[Math.floor(i/2)%8]}. Natural spontaneous speech, no performance exaggeration, conversational projection.`,seed:23173+i*493,lines:i===33?[...casualLines[Math.floor(i/2)%8].slice(0,2),'Hope your day is going well.']:casualLines[Math.floor(i/2)%8]});
}));
export function voiceHash(value){let n=2166136261;for(const c of String(value))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
export const personaKey=p=>String(p.id)+':'+String(p.look??0);
export class NpcVoiceAllocator{
 active=new Map();memory=new Map();changed=false;
 constructor(saved=[]){const valid=new Set(NPC_PROFILES.map(p=>p.id));for(const item of Array.isArray(saved)?saved.slice(-256):[]){if(Array.isArray(item)&&typeof item[0]==='string'&&item[0].length<80&&valid.has(item[1]))this.memory.set(item[0],item[1]);}}
 snapshot(){this.changed=false;return [...this.memory];}
 sync(people,profiles=NPC_PROFILES){
  const ids=new Set(people.map(personaKey));for(const id of this.active.keys())if(!ids.has(id))this.active.delete(id);
  const occupied=new Set(this.active.values());
  for(const p of [...people].sort((a,b)=>personaKey(a).localeCompare(personaKey(b)))){
   const id=personaKey(p);if(this.active.has(id))continue;const start=voiceHash(id)%profiles.length;
   const candidates=profiles.map((_,i)=>profiles[(start+i)%profiles.length]).filter(v=>!occupied.has(v.id));
   const match=candidates.filter(v=>v.female===p.female),previous=this.memory.get(id),selected=candidates.find(v=>v.id===previous)??match[0]??candidates[0];if(!selected)continue;
   this.active.set(id,selected.id);occupied.add(selected.id);this.memory.delete(id);this.memory.set(id,selected.id);this.changed=true;if(this.memory.size>256)this.memory.delete(this.memory.keys().next().value);
  }return this.active;
 }
}
export function nextPhrase(profile,state,context='greet'){
 const choices=context==='pass'?[0,1]:[0,2],allowed=choices.filter(i=>i!==state.last),index=allowed.length?allowed[state.count%allowed.length]:choices[state.count%choices.length];
 state.last=index;state.count++;return {index,text:profile.lines[index]};
}
export function bankReady(bank){
 const hash=s=>/^[a-f0-9]{64}$/.test(s??'');if(!bank||Object.keys(bank).length!==48)return false;
 const anchors=new Set(),audio=new Set();for(const p of NPC_PROFILES){const list=bank[p.id];if(!Array.isArray(list)||list.length!==p.lines.length)return false;let anchor=null;for(const [i,v] of list.entries()){if(v.text!==p.lines[i]||v.voiceId!==p.id||v.url!=='/audio/npc-v1/'+p.id+'-'+i+'.mp3'||!Number.isFinite(v.duration)||v.duration<=0||v.duration>15||!hash(v.sha256)||!hash(v.reference_sha256)||!['matched','reference-locked-short'].includes(v.identity_qc)||audio.has(v.sha256))return false;audio.add(v.sha256);anchor??=v.reference_sha256;if(anchor!==v.reference_sha256)return false;}if(anchors.has(anchor))return false;anchors.add(anchor);}
 return anchors.size===48&&audio.size===144;
}
