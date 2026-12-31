// What hangs on signal poles: turn signs only from real turn lanes, sensible spacing, repeatable choices.
import assert from 'node:assert/strict';
import {onlyTurns, armLayout, chance, downtown, routePlate, signsFor} from '../signal_detail.mjs';
const e = (tags, o = {}) => ({driveTags: tags, pts: [[0, 0], [0, 10]], ...o});
assert.deepEqual(onlyTurns(e({}, {oneway: true})), {left: false, right: false});
assert.deepEqual(onlyTurns(e({'turn:lanes': 'left||'}, {oneway: true})), {left: true, right: false});
assert.deepEqual(onlyTurns(e({'turn:lanes': 'left;through|right'}, {oneway: true})), {left: false, right: true}, 'a shared lane is not turn-only');
assert.deepEqual(onlyTurns(e({'turn:lanes:forward': 'left|none'})), {left: true, right: false});
assert.deepEqual(onlyTurns(e({'turn:lanes:forward': 'left|none'}, {reversed: true})), {left: false, right: false}, 'the other direction has its own tag');
assert.deepEqual(onlyTurns(e({'turn:lanes:forward': 'left'})), {left: false, right: false});
for (const L of [2.5, 3.4, 4.6, 5.5, 6.2]) for (const w of [0, 1.2, 2.1, 3.6]) {
  const a = armLayout(L, w); assert(a.far > 0 && a.far < L && a.tip > a.only && a.only > a.far + .6);
  if (a.near) assert(a.far - a.near > .9 && a.near > .5, `heads overlap at ${L}/${w}`);
  if (a.name?.between) assert((a.far - a.near - w) / 2 > .35, 'the name sign clears both signals');
}
assert.equal(chance(12.2, 5), chance(12.4, 5)); assert(chance(1, 2) >= 0 && chance(1, 2) < 1); assert(downtown(-700, 200) && !downtown(12340, -6200));
const south = {name: 'Chestnut Street', pts: [[-560, 60], [-570, 20]]}, north = {...south, pts: [...south.pts].reverse()};
assert.equal(routePlate(south, 'E Broad St').route, '490'); assert.equal(routePlate(north, 'E Broad St'), null); assert.equal(routePlate({...south, name: 'Elm Street'}, 'Broad St'), null);
assert.deepEqual(signsFor(south, 'E Broad St'), {left: true, right: false}); assert.deepEqual(signsFor(north, 'E Broad St'), {left: false, right: false});
console.log('signal details ok');
