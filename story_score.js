// Original one-shot Act I score, separate from radio, dialogue, and SFX.
// The indexed hooks match only canonical scene/page keys; free roam never starts one.
export const SCORE_CUES=Object.freeze({
  '1:0:0':{id:'morning',line:0},
  '2:6:0':{id:'junk',line:0},
  '3:4:1':{id:'discovery',line:0},
  '4:3:0':{id:'recognition',line:5},
  '5:4:0':{id:'blackjack',line:4,endLine:8},
  '5:4:2':{id:'stinger',line:0},
  '5:5:0':{id:'loss',line:1}
});
export function scoreCue(mission,key){
  if(mission?.canonical!==true)return null;
  const [,step,,page]=String(key).split(':');
  return SCORE_CUES[mission.id+':'+step+':'+(+page||0)]??null;
}
export function scoreVolume(store=globalThis.localStorage){
  try{const v=JSON.parse(store?.getItem('roc.settings.v1')||'{}').score;return Number.isFinite(v)?Math.max(0,Math.min(1,v)):.45;}catch{return .45;}
}
export function createStoryScore({makeAudio=url=>new Audio(url),resolve=url=>url,readVolume=scoreVolume}={}){
  let cue=null,audio=null,attempted=false,paused=false,failed=false,playing=false,lastVolume=0,pending=false,ended=false;
  const release=()=>{if(audio){const a=audio;audio=null;a.onplaying=a.onended=a.onerror=null;a.pause();a.removeAttribute('src');a.load();}playing=false;pending=false;};
  const stop=()=>{release();cue=null;attempted=paused=failed=ended=false;lastVolume=0;};
  const start=(mission,key)=>{stop();cue=scoreCue(mission,key);};
  function play(){
    const a=audio;if(!a||paused||pending||failed||ended||!a.paused)return;
    pending=true;let p;
    try{p=a.play();}catch{pending=false;failed=true;release();return;}
    Promise.resolve(p).then(()=>{if(audio===a){pending=false;if(paused)a.pause();}}).catch(()=>{if(audio===a){pending=false;if(!paused){failed=true;release();}}});
  }
  function setPaused(v){paused=!!v;if(!audio)return;if(paused){audio.pause();playing=false;}else play();}
  function tick({index=-1,dialogue=false,dt=0,done=false,hidden=false,scenePaused=false}={}){
    const v=readVolume();setPaused(hidden||scenePaused||v===0);
    if(!cue||ended||failed)return;
    if(cue.endLine!==undefined&&index>=cue.endLine){ended=true;release();return;}
    if(done){if(audio){lastVolume*=Math.exp(-Math.max(0,Math.min(.2,dt))*9);audio.volume=lastVolume;}return;}
    if(!attempted&&index>=cue.line&&!hidden&&!scenePaused){
      attempted=true;if(v===0)return;
      const a=makeAudio(resolve('./audio/score/'+cue.id+'.mp3'));audio=a;a.loop=false;a.preload='auto';a.volume=0;
      a.onplaying=()=>{if(audio===a&&!paused)playing=true;};
      a.onerror=()=>{if(audio===a){failed=true;release();}};
      a.onended=()=>{if(audio===a){ended=true;release();}};
      play();
    }
    if(audio){const target=v*(dialogue?.30:.68);const smooth=1-Math.exp(-Math.max(0,Math.min(.2,dt))*8);lastVolume+=(target-lastVolume)*smooth;audio.volume=Math.max(0,Math.min(1,lastVolume));}
  }
  function replay(){release();attempted=paused=failed=ended=false;lastVolume=0;}
  return {start,stop,replay,tick,setPaused,get debug(){return {cue:cue?.id??null,attempted,playing:!!audio&&!audio.paused&&playing,paused,failed,ended,volume:audio?.volume??0,time:audio?.currentTime??0,ready:audio?.readyState??0};}};
}
