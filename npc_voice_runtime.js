import {NPC_PROFILES,NpcVoiceAllocator,personaKey,nextPhrase,bankReady} from './npc_voice_core.js?v=5abae64f22';
import {NPC_VOICE_BANK} from './npc_voice_bank.js?v=5abae64f22';
import {speechArbiter} from './speech_arbiter.js?v=5abae64f22';
import {audio,sfxOut} from './sfx.js?v=5abae64f22';
const ready=bankReady(NPC_VOICE_BANK),byId=new Map(NPC_PROFILES.map(p=>[p.id,p]));
const local=rel=>{const u=new URL('.'+rel,import.meta.url),v=new URL(import.meta.url).searchParams.get('v');if(v)u.searchParams.set('v',v);return u.href;};
export function createNpcVoices({caption}){
 const storeKey='roc.npc-voices.v1';let saved=[];try{saved=JSON.parse(localStorage.getItem(storeKey)||'[]');}catch{}
 const allocator=new NpcVoiceAllocator(saved),history=new Map(),cache=new Map();
 let current=null,ambientClock=0,worldClock=0,lastAmbientId=null;const ambientHistory=new Map();const metrics={started:0,naturallyEnded:0,cancelled:0,decodeFailures:0};
 function stop(natural=false){const a=current;if(!a)return;current=null;if(natural===true)metrics.naturallyEnded++;else metrics.cancelled++;speechArbiter.release(a);clearTimeout(a.watchdog);a.abort.abort();try{a.source?.stop();}catch{}a.source?.disconnect();a.gain?.disconnect();a.pan?.disconnect();}
 async function getBuffer(entry,signal,ctx){
  if(cache.has(entry.url)){const b=cache.get(entry.url);cache.delete(entry.url);cache.set(entry.url,b);return b;}
  const r=await fetch(local(entry.url),{signal});if(!r.ok)throw Error('NPC voice missing');
  const b=await ctx.decodeAudioData(await r.arrayBuffer());if(signal.aborted)return null;
  cache.set(entry.url,b);if(cache.size>18)cache.delete(cache.keys().next().value);return b;
 }
 function position(a,rel){if(!a.gain)return;const d=Math.hypot(rel.x,rel.y);a.gain.gain.setTargetAtTime(Math.max(0,Math.min(.7,.8/(1+d*.16))),a.ctx.currentTime,.07);a.pan?.pan.setTargetAtTime(Math.max(-1,Math.min(1,rel.x/Math.max(2,d))),a.ctx.currentTime,.07);}
 function say(p,rel,context='greet'){
  if(!ready||document.hidden||current||p.state==='down'||p.state==='flee')return false;
  const key=personaKey(p),id=allocator.active.get(key),profile=byId.get(id),ctx=audio();
  if(!profile||ctx?.state!=='running'||!sfxOut())return false;
  const state=history.get(key)??{last:-1,count:0},choice=nextPhrase(profile,state,context),entry=NPC_VOICE_BANK[id][choice.index],a={key,ctx,abort:new AbortController()};
  if(!speechArbiter.claim(a,10,()=>stop()))return false;
  current=a;if(context==='greet')caption?.([choice.text],Math.max(2,entry.duration+.4));history.delete(key);history.set(key,state);if(history.size>256)history.delete(history.keys().next().value);
  a.watchdog=setTimeout(()=>{if(current===a)stop();},5000+entry.duration*1000);
  getBuffer(entry,a.abort.signal,ctx).then(b=>{
   if(current!==a||!b||document.hidden)return;
   a.source=ctx.createBufferSource();a.source.buffer=b;a.gain=ctx.createGain();if(ctx.createStereoPanner){a.pan=ctx.createStereoPanner();a.source.connect(a.gain).connect(a.pan).connect(sfxOut());}else a.source.connect(a.gain).connect(sfxOut());
   position(a,rel);a.source.onended=()=>{if(current===a)stop(true);};a.source.start();metrics.started++;a.playing=true;a.voiceId=id;a.text=choice.text;
  }).catch(()=>{if(current===a){metrics.decodeFailures++;stop();}});return true;
 }
 function sync(people,relative,dt,allowed){
  if(!ready)return;worldClock+=Math.max(0,dt);allocator.sync(people);if(allocator.changed){try{localStorage.setItem(storeKey,JSON.stringify(allocator.snapshot()));}catch{allocator.changed=false;}}
  if(!allowed||document.hidden){stop();return;}
  if(current){const p=people.find(p=>personaKey(p)===current.key);if(!p||Math.hypot(...Object.values(relative(p)))>14)stop();else position(current,relative(p));return;}
  ambientClock+=dt;if(ambientClock<20)return;ambientClock=0;
  const nearby=people.filter(p=>p.state==='walk'&&!p.serviceVehicle&&personaKey(p)!==lastAmbientId&&worldClock-(ambientHistory.get(personaKey(p))??-120)>75&&Math.hypot(...Object.values(relative(p)))<4.5);
  const candidate=nearby.sort((a,b)=>Math.hypot(...Object.values(relative(a)))-Math.hypot(...Object.values(relative(b))))[0];
  if(candidate&&say(candidate,relative(candidate),'pass')){const id=personaKey(candidate);lastAmbientId=id;ambientHistory.delete(id);ambientHistory.set(id,worldClock);if(ambientHistory.size>256)ambientHistory.delete(ambientHistory.keys().next().value);}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 return {say,sync,stop,ready,stats:()=>({ready,active:allocator.active.size,unique:new Set(allocator.active.values()).size,cache:cache.size,speaking:!!current,personas:[...allocator.active],speaker:current?.key??null,voiceId:current?.voiceId??null,text:current?.text??null,playing:!!current?.playing,...metrics})};
}
