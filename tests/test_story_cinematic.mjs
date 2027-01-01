import assert from 'node:assert/strict';
import {ACT_ONE,ACT_ONE_CINEMATICS} from '../story_act_one.mjs';
import {makeScenePlan,caption,lineDuration,shotStyle,filmLightPreset} from '../story_cinematic_core.mjs';
const counts={};
for(const mission of ACT_ONE){
  counts[mission.id]=0;
  for(const stage of mission.steps){
    const pages=stage.type==='scene'?ACT_ONE_CINEMATICS[stage.scene]:[null];
    for(const page of pages){
      const plan=makeScenePlan(stage,page);
      if(!['scene','call','talk'].includes(stage.type)){assert.equal(plan,null);continue;}
      assert.ok(plan);counts[mission.id]++;
      assert.deepEqual(plan.lines.map(l=>l.raw),page?.lines??stage.lines);
      assert.ok(plan.actors.includes('connor'));assert.equal(new Set(plan.actors).size,plan.actors.length);
      assert.equal(shotStyle(plan,-1),'establish');
      plan.lines.forEach((line,i)=>{
        assert.ok(line.text.length>0);
        if(line.speaker)assert.ok(line.actor);
        if(line.actor&&line.actor!==plan.offscreen)assert.ok(plan.actors.includes(line.actor));
        assert.ok(['insert','reaction','establish','over-shoulder','medium-close'].includes(shotStyle(plan,i)));
        assert.ok(lineDuration(line)>=2&&lineDuration(line)<=13.5);
      });
      if(stage.type==='call'){assert.ok(plan.offscreen);assert.ok(!plan.actors.includes(plan.offscreen));}
      if(page?.art==='cards21'){assert.equal(shotStyle(plan,0),'insert');assert.ok(plan.actors.includes('dealer'));}
    }
  }
}
assert.ok(Object.values(counts).every(n=>n>=3));
assert.equal(lineDuration(caption('Connor: Hello.'),{duration:3}),3.25);
assert.equal(caption('A box shifts.').speaker,'');
console.log('Canonical scene coverage',counts,'total',Object.values(counts).reduce((a,b)=>a+b));

const {createStoryScore,scoreCue,SCORE_CUES}=await import('../story_score.mjs');
const {ACT_ONE_SCREENPLAY}=await import('../act_one_screenplay.mjs');
let clips=[],volume=.45;
class MockAudio{
 constructor(url){this.src=url;this.paused=true;this.volume=0;this.readyState=4;this.currentTime=0;clips.push(this);}
 play(){this.paused=false;this.onplaying?.();return Promise.resolve();}
 pause(){this.paused=true;}
 removeAttribute(){this.src='';}
 load(){}
}
const score=createStoryScore({makeAudio:u=>new MockAudio(u),readVolume:()=>volume});
for(const [k,v] of Object.entries(SCORE_CUES)){
 const [m,step,p]=k.split(':');const mission=ACT_ONE.find(x=>x.id===+m);
 assert.ok(ACT_ONE_SCREENPLAY[k].length>v.line);
 assert.equal(scoreCue(mission,(+m-1)+':'+step+':talk:'+p).id,v.id);
 assert.equal(scoreCue({...mission,canonical:false},'0:'+step+':talk:'+p),null);
}
assert.equal(Object.keys(SCORE_CUES).length,7);
score.start(ACT_ONE[0],'0:0:talk:0');assert.equal(clips.length,0);
score.tick({index:-1});assert.equal(clips.length,0);
for(let i=0;i<20;i++)score.tick({index:0,dialogue:true,dt:.08});
assert.equal(clips.length,1);assert.ok(score.debug.playing);const duck=score.debug.volume;
for(let i=0;i<20;i++)score.tick({index:0,dialogue:false,dt:.08});
assert.ok(score.debug.volume>duck*2);
score.setPaused(true);assert.ok(!score.debug.playing);
await Promise.resolve();score.setPaused(false);assert.ok(score.debug.playing);
score.tick({index:0,hidden:true,dt:.08});assert.ok(!score.debug.playing);
await Promise.resolve();score.replay();assert.ok(clips[0].paused&&!clips[0].src);
score.tick({index:0,dt:.08});assert.equal(clips.length,2);
clips[1].onended();assert.equal(score.debug.ended,true);
score.tick({index:1,dt:.08});assert.equal(clips.length,2);
score.stop();assert.equal(score.debug.cue,null);
volume=0;score.start(ACT_ONE[0],'0:0:talk:0');score.tick({index:0,dt:.08});
assert.equal(clips.length,2);score.stop();volume=.45;
score.start(ACT_ONE[4],'4:4:scene:0');score.tick({index:2,dt:.08});assert.equal(clips.length,2);
score.tick({index:3,dt:.08});assert.equal(clips.length,2);score.tick({index:4,dt:.08});assert.equal(clips.length,3);
clips[2].onerror();assert.ok(score.debug.failed&&clips[2].paused&&!clips[2].src);
score.stop();
console.log('Original score: 7 canonical triggers, lazy loading, one-shot, duck, pause/visibility/replay/mute/skip/error verified.');
for(const set of ['home','depot','basement','casino','lawn','yard','meeting']){
 const a=filmLightPreset(set),b=filmLightPreset(set,true);
 assert.ok(a.key.every(Number.isFinite)&&a.strength>0&&a.hemi>0&&a.fill>0&&a.rim>=0);
 assert.ok(b.strength<a.strength&&b.hemi<=a.hemi&&b.fill<=a.fill);
 assert.ok(a.key[1]>=2&&a.key[1]<=4.1);
}
assert.notDeepEqual(filmLightPreset('home'),filmLightPreset('casino'));
console.log('Motivated cinematic lighting profiles remain bounded and room-aware');
