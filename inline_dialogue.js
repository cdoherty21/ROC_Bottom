import {expandedVoiceFor} from './act_one_voice_runtime.js?v=5abae64f22';
import {speechArbiter} from './speech_arbiter.js?v=5abae64f22';
export function createInlineDialogue({caption,complete}={}){
 let active=null;
 const visibility=()=>{if(document.hidden)active?.audio?.pause();};
 function stop(){const a=active;if(!a)return;active=null;document.removeEventListener('visibilitychange',visibility);speechArbiter.release(a);if(a.audio){a.audio.pause();a.audio.removeAttribute('src');a.audio.load();}caption?.(null);}
 function start(cues){stop();if(!cues.length)return false;const a={cues,index:0,wait:0,tail:0,lastTime:0,audio:null,failed:false};if(!speechArbiter.claim(a,50,stop))return false;active=a;document.addEventListener('visibilitychange',visibility);play(a);return true;}
 function volume(){try{return Math.min(1,Math.max(0,JSON.parse(localStorage.getItem('roc.settings.v1')||'{}').effects??.8));}catch{return .8;}}
 function play(a){
  if(a.audio){a.audio.pause();a.audio.removeAttribute('src');a.audio.load();}
  a.audio=null;a.wait=a.tail=a.lastTime=0;a.failed=false;
  const cue=a.cues[a.index],clip=expandedVoiceFor(cue.id);caption?.(cue);
  if(!clip){a.failed=true;return;}
  const u=new URL('.'+clip.url,import.meta.url),v=new URL(import.meta.url).searchParams.get('v');if(v)u.searchParams.set('v',v);
  const sound=new Audio(u.href);sound.volume=volume();a.audio=sound;
  sound.onerror=()=>{if(active===a&&a.audio===sound)a.failed=true;};
  sound.play().catch(()=>{if(active===a&&a.audio===sound&&!document.hidden)a.failed=true;});
 }
 function tick(dt,paused=false){
  const a=active;if(!a)return false;if(a.audio)a.audio.volume=volume();if(paused||document.hidden){a.audio?.pause();return true;}
  const d=Math.min(.1,Math.max(0,dt));if(a.audio?.paused&&!a.audio.ended&&!a.failed)a.audio.play().catch(()=>{if(active===a)a.failed=true;});
  const pos=a.audio?.currentTime??0;a.wait=pos>a.lastTime+.001?0:a.wait+d;a.lastTime=pos;if(a.wait>6)a.failed=true;
  if(a.audio?.ended||a.failed){a.tail+=d;if(a.tail>=(a.failed?Math.max(2,a.cues[a.index].text.split(/\s+/).length/2.9):.34)){
   complete?.(a.cues[a.index]);a.index++;if(a.index>=a.cues.length){stop();return false;}play(a);
  }}return true;
 }
 return {start,stop,tick,get active(){return !!active;},get debug(){const a=active,c=a?.cues[a.index];return a?{id:c?.id,text:c?.text,speaker:c?.speaker,voiceTime:a.audio?.currentTime??0,voiceReadyState:a.audio?.readyState??0,voicePaused:a.audio?.paused??true,voiceVolume:a.audio?.volume??null}:null;}};
}
