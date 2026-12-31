import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { ACT_ONE, ACT_ONE_CINEMATICS } from '../story_act_one.mjs';
import { ACT_ONE_VOICE, voiceFor } from '../act_one_voice.mjs';
const lines = ACT_ONE.flatMap(m=>m.steps.flatMap(s=>s.lines || []))
  .concat(Object.values(ACT_ONE_CINEMATICS).flat().flatMap(p=>p.lines));
const unique = new Set(lines);
const routes = JSON.parse(readFileSync(new URL('../cloud/game_files.json', import.meta.url)));
assert.equal(routes['/act_one_voice.mjs'], 'act_one_voice.mjs');
assert.equal(Object.keys(ACT_ONE_VOICE).length, unique.size);
let size=0;
const expectedFiles = [];
for (const line of unique) {
  const item = voiceFor(line);
  assert(item, line);
  const hash = createHash('sha256').update(line).digest('hex').slice(0,16);
  assert.equal(item.id,hash);
  const idx=line.indexOf(': ');
  assert.equal(item.speaker,idx<0?'Narrator':line.slice(0,idx));
  assert.equal(item.text, idx<0?line:line.slice(idx+2));
  assert.equal(item.url,'/audio/act1/'+item.id+'.mp3');
  assert.equal(routes[item.url],item.url.slice(1));
  assert(item.duration>0.2 && item.duration<20, line+' duration');
  assert([0,1,2].includes(item.take),line+' take');
  const p=new URL('../'+item.url.slice(1),import.meta.url);
  const bytes=readFileSync(p);
  assert(bytes.length>1500);
  assert(bytes.subarray(0,3).toString()==='ID3' || bytes[0]===255);
  size+=bytes.length;
  expectedFiles.push(item.id+'.mp3');
}
assert.deepEqual(readdirSync(new URL('../audio/act1/',import.meta.url)).sort(),expectedFiles.sort());
assert(size<10*1024*1024,'Act I voices exceed 10 MiB');
assert.equal(voiceFor(null),null);
assert.equal(voiceFor('__proto__'),null);
assert.equal(voiceFor('absent dialogue'),null);
console.log(`Act I voices: ${lines.length} occurrences, ${unique.size} unique lines, ${size} bytes`);
