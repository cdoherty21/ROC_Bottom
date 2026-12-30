import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedSideActivities, createSideActivity, advanceSideActivity, performSideAction, viewSideActivity } from '../minigames.mjs';
import { supportedSideActivities as uiSupported } from '../minigame_ui.mjs';

const start=(id,seed=31)=>performSideAction(createSideActivity(id,seed),'start');
function until(s, ms) {
  while(!s.result&&s.elapsed<ms)advanceSideActivity(s,Math.min(100,ms-s.elapsed));
  return s;
}
test('registered activities stay separate from world/main story and reject unsupported ids',()=>{
  assert.deepEqual([...supportedSideActivities],['SM06','SM08','SM10','SM11']);
  assert.equal(uiSupported,supportedSideActivities);
  assert.throws(()=>createSideActivity('SM07'),RangeError);
  const s=createSideActivity('SM06');advanceSideActivity(s,20000);
  assert.equal(s.elapsed,0);performSideAction(s,'hook');assert.equal(s.phase,'ready');
  performSideAction(s,'start');advanceSideActivity(s,999999);
  assert.equal(s.elapsed,120,'bounded catch-up must not skip whole challenge');
});
test('fishing requires hook timing, controlled reeling and earns a single result',()=>{
  const s=start('SM06');
  until(s,s.biteAt);
  assert.equal(s.phase,'bite');performSideAction(s,'hook');
  assert.equal(s.phase,'fight');
  for(let i=0;i<500&&!s.result;i++){
    if(s.tension<.30&&!s.reel||s.tension>.77&&s.reel)performSideAction(s,'reel');
    advanceSideActivity(s,100);
  }
  assert.equal(s.result?.success,true);assert.equal(s.result.score,100);
  assert.match(s.result.details,/catch-and-release/);
  const before=s.result;advanceSideActivity(s,120);performSideAction(s,'reel');
  assert.equal(s.result,before);
});
test('fishing missed hook and uncontrolled tension fail without completing objective',()=>{
  const missed=start('SM06');until(missed,missed.biteAt+missed.hookWindow+1);
  assert.equal(missed.result.success,false);
  const slack=start('SM06');until(slack,slack.biteAt);performSideAction(slack,'hook');
  until(slack,slack.elapsed+6000);assert.equal(slack.result.success,false);assert.match(slack.result.details,/slack/);
  const snap=start('SM06');until(snap,snap.biteAt);performSideAction(snap,'hook');
  performSideAction(snap,'reel');until(snap,snap.elapsed+7000);
  assert.equal(snap.result.success,false);assert.match(snap.result.details,/snapped/);
});
test('visual rhythm accepts measured beats and misses; spam is not free score',()=>{
  const perfect=start('SM08');
  for(const b of perfect.beats){until(perfect,b.at);performSideAction(perfect,'tap');}
  assert.equal(perfect.result.success,true);assert.equal(perfect.result.score,12);
  const miss=start('SM08');until(miss,miss.beats.at(-1).at+221);
  assert.equal(miss.result.success,false);assert.equal(miss.result.score,0);
  const spam=start('SM08');until(spam,spam.beats[0].at-500);performSideAction(spam,'tap');
  assert.equal(spam.index,1);assert.equal(spam.score,0);performSideAction(spam,'tap');
  assert.equal(spam.index,1,'between-beat click ignored');
});
test('batting and target practice require correct direction and timing',()=>{
  const s=start('SM10');
  assert.deepEqual(s.attempts.map(a=>a.kind),['bat','bat','bat','target','target','target']);
  for(const a of s.attempts){until(s,a.at);assert.equal(viewSideActivity(s).lane,a.lane);performSideAction(s,a.lane);}
  assert.equal(s.result.success,true);assert.equal(s.result.score,18);
  const wrong=start('SM10');
  for(const a of wrong.attempts){until(wrong,a.at);performSideAction(wrong,a.lane==='left'?'right':'left');}
  assert.equal(wrong.result.success,false);assert.equal(wrong.result.score,0);
  const timed=start('SM10');until(timed,timed.attempts.at(-1).at+351);
  assert.equal(timed.result.success,false);
});
function solve(board) {
  for(let mask=0;mask<512;mask++){
    const b=[...board],moves=[];
    for(let i=0;i<9;i++)if(mask&(1<<i)){
      moves.push(i);
      for(let j=0;j<9;j++)if(Math.abs(Math.floor(i/3)-Math.floor(j/3))+Math.abs(i%3-j%3)<=1)b[j]=!b[j];
    }
    if(b.every(Boolean))return moves;
  }
}
test('arcade circuits are nontrivial, seeded, solvable and immutable after result',()=>{
  for(let seed=1;seed<100;seed++){
    const s=start('SM11',seed),again=start('SM11',seed);
    assert.deepEqual(s.board,again.board);assert.equal(s.board.every(Boolean),false);
    const moves=solve(s.board);
    assert.ok(moves.length>0&&moves.length<=9);
    for(const i of moves)performSideAction(s,'tile:'+i);
    assert.equal(s.result.success,true);assert.equal(s.board.every(Boolean),true);
    assert.equal(s.result.score,16-moves.length);assert.ok(s.result.score>0);
    const snapshot=[...s.board];performSideAction(s,'tile:0');assert.deepEqual(s.board,snapshot);
  }
});
test('arcade rejects invalid tiles and a move-limit loss costs no score',()=>{
  const s=start('SM11',31);performSideAction(s,'tile:99');assert.equal(s.moves,0);
  // Back-and-forth toggles cannot solve this four-toggle scramble.
  for(let i=0;i<15;i++)performSideAction(s,'tile:0');
  assert.equal(s.result.success,false);assert.equal(s.result.score,0);
});

