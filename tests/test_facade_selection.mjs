import assert from 'node:assert/strict';
import {estimateFacade, mappedColour, pierCentres} from '../facade_selection.js';
import {LOOKS} from '../reference_looks.js';
const e = (tags, height = 10) => estimateFacade({tags}, height, 112);
assert.equal(e({building:'yes', 'building:material':'Concrete'}).style,'auto_punched_concrete');
assert.equal(e({building:'retail', 'building:material':'brick', 'building:levels':'2'}).count,2);
assert.equal(e({building:'industrial', 'building:material':'brick', shop:'yes'}).style,'auto_workshop_brick');
assert.equal(e({building:'warehouse'}).role,'service');
assert.equal(e({building:'yes', shop:'vacant'}).role,'other');
assert.equal(e({'building:levels':'3;4'}).hasLevels,false);
assert.match(e({'building:colour':'Grey'}).evidence,/layout estimated/);
assert.equal(e({'building:material':'__proto__'}).evidence,'estimated from building type, height and footprint');
for (const x of ['#ebeadf',' #ebEADf ','white']) assert.match(mappedColour(x), /^#[0-9a-f]{6}$/);
assert.equal(mappedColour('toString'),null);
for (let i=0; i<128; i++) for(const building of ['yes','retail','industrial','apartments']) {
  const e = estimateFacade({tags:{building}}, i * 3 + 2, i);
  assert.ok(LOOKS[e.style] && e.count >= 1);
}
const plan = LOOKS.dc_pier_glass.piers;
const piers = pierCentres(35,-3,plan,[[10,16],[22,30]]);
assert.ok(piers.length > 0 && piers.length < 10);
assert.ok(piers.every(x => x > 1.6 && x < 33.4 && !(x + plan.width/2 > 10 && x - plan.width/2 < 16) && !(x + plan.width/2 > 22 && x - plan.width/2 < 30)));
assert.deepEqual(pierCentres(2,0,plan,[]),[]);
assert.deepEqual(pierCentres(35,0,plan,[[0,35]]),[]);
console.log('Mapped materials, climate-independent fallback and corner clearances passed');
