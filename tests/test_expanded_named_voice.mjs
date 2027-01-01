import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {ACT_ONE_VOICE_V2} from '../act_one_voice_v2.mjs';
import {ACT_ONE,ACT_ONE_CINEMATICS} from '../story_act_one.mjs';
import {ACT_ONE_SCREENPLAY,ACT_ONE_DRIVE} from '../act_one_screenplay.mjs';
import {validatedBank,SPEAKER_IDS,expandedReady,expandedHook,driveCues,wakeCues} from '../act_one_voice_runtime.mjs';
import {makeScenePlan} from '../story_cinematic_core.mjs';
import {SpeechArbiter} from '../speech_arbiter.mjs';
import {readStory} from '../story_core.mjs';
const bank={};let count=0;
for(const m of ACT_ONE)for(const [step,s] of m.steps.entries()){
 const pages=s.type==='scene'?ACT_ONE_CINEMATICS[s.scene]:['talk','call'].includes(s.type)?[null]:[];
 for(const [page,p] of pages.entries()){
  const cues=ACT_ONE_SCREENPLAY[m.id+':'+step+':'+page];assert.ok(cues?.length);
  const plan=makeScenePlan(s,{...(p??{}),lines:cues});
  assert.equal(plan.lines.length,cues.length);assert.equal(new Set(plan.actors).size,plan.actors.length);
  for(const c of cues){assert.ok(!bank[c.id]);bank[c.id]={...c,duration:2,url:'/audio/act1-v2/'+c.id+'.mp3',voiceId:SPEAKER_IDS[c.speaker]};count++;}
 }
}
for(const c of ACT_ONE_DRIVE){assert.ok(!bank[c.id]);bank[c.id]={...c,duration:2,url:'/audio/act1-v2/'+c.id+'.mp3',voiceId:SPEAKER_IDS[c.speaker]};count++;}
assert.equal(count,321);assert.equal(Object.keys(ACT_ONE_SCREENPLAY).length,25);assert.equal(Object.keys(SPEAKER_IDS).length,12);
assert.ok(validatedBank(bank));assert.ok(!validatedBank({}));const damaged={...bank};delete damaged[Object.keys(bank)[0]];assert.ok(!validatedBank(damaged));
let cancelled=0;const arb=new SpeechArbiter(),npc={},scene={};assert.ok(arb.claim(npc,10,()=>cancelled++));assert.ok(arb.claim(scene,100,()=>cancelled++));assert.equal(cancelled,1);assert.ok(!arb.claim(npc,10,()=>{}));arb.preemptBelow(100);assert.equal(arb.current.owner,scene);arb.release(npc);assert.equal(arb.current.owner,scene);arb.release(scene);assert.equal(arb.current,null);
console.log('Cue mapping',count,'unique clips, 25 preserved hooks; Speech overlap arbitration and canonical scene validation. Expanded bank enabled:',expandedReady);

if(Object.keys(ACT_ONE_VOICE_V2).length)assert.equal(expandedReady,true,'Nonempty runtime bank must be complete');
if(expandedReady){for(const clip of Object.values(ACT_ONE_VOICE_V2)){const file=new URL('..'+clip.url,import.meta.url);assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),clip.sha256,clip.id);}assert.equal(wakeCues().length,4);assert.equal(driveCues().length,4);assert.equal(expandedHook(1,'0:0:talk:0',{wake:4}).length,ACT_ONE_SCREENPLAY['1:0:0'].length-4);assert.equal(expandedHook(4,'3:2:talk:0').length,ACT_ONE_SCREENPLAY['4:2:0'].length);}

assert.deepEqual(readStory(JSON.stringify({v:1,index:5,voiceProgress:{wake:9,drive:4}}),ACT_ONE).voiceProgress,{wake:4,drive:4});assert.equal(readStory(JSON.stringify({v:1,index:5}),ACT_ONE).voiceProgress,undefined);
