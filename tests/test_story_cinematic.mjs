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

for(const set of ['home','depot','basement','casino','lawn','yard','meeting']){
 const a=filmLightPreset(set),b=filmLightPreset(set,true);
 assert.ok(a.key.every(Number.isFinite)&&a.strength>0&&a.hemi>0&&a.fill>0&&a.rim>=0);
 assert.ok(b.strength<a.strength&&b.hemi<=a.hemi&&b.fill<=a.fill);
 assert.ok(a.key[1]>=2&&a.key[1]<=4.1);
}
assert.notDeepEqual(filmLightPreset('home'),filmLightPreset('casino'));
console.log('Motivated cinematic lighting profiles remain bounded and room-aware');
