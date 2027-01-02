import {ACT_ONE_SCREENPLAY,ACT_ONE_DRIVE} from './act_one_screenplay.js?v=5abae64f22';
import {ACT_ONE_VOICE_V2} from './act_one_voice_v2.js?v=5abae64f22';
const all=[...Object.values(ACT_ONE_SCREENPLAY).flat(),...ACT_ONE_DRIVE];
export const SPEAKER_IDS=Object.freeze(Object.fromEntries([...new Set(all.map(c=>c.speaker))].map(s=>[s,'cast-'+s.toLowerCase().replaceAll(' ','-')])));
export function validatedBank(bank){
 return Object.keys(bank).length===all.length&&all.every(c=>{
  const a=bank[c.id];return a?.id===c.id&&a.text===c.text&&a.speaker===c.speaker&&a.url==='/audio/act1-v2/'+c.id+'.mp3'&&Number.isFinite(a.duration)&&a.duration>0&&a.voiceId===SPEAKER_IDS[c.speaker];
 });
}
export const expandedReady=validatedBank(ACT_ONE_VOICE_V2);
export const wakeCues=()=>expandedReady?ACT_ONE_SCREENPLAY['1:0:0'].slice(0,4):[];
export const driveCues=()=>expandedReady?ACT_ONE_DRIVE:[];
export function expandedHook(mission,key,progress={}){
 if(!expandedReady)return null;const [,step,,page]=String(key).split(':');
 const cues=ACT_ONE_SCREENPLAY[mission+':'+step+':'+(+page||0)]??null;
 return mission===1&&+step===0&&cues?cues.slice(Math.max(0,Math.min(4,progress?.wake??0))):cues;
}
export const expandedVoiceFor=id=>expandedReady?ACT_ONE_VOICE_V2[id]??null:null;
