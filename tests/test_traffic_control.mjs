// Junction control in Traffic (gameplay.js): signals at main-road junctions, all-way stops elsewhere,
// cars obeying them, pedestrians crossing on the walk phase, knocked-down pedestrians, honks.
import assert from 'node:assert/strict';
import {roadGraph, Traffic, junction, signalFor, greenLeft, axisOf, along, SIGNAL, crossName, crossNames, bladeText, onewaySigns, walkSignal, PED_CLEAR} from '../gameplay.js';
const road = (id, highway, points) => ({id, highway, points});
// A + junction at the origin: a primary road east-west, a residential street north-south.
const plus = roadGraph([road('ew', 'primary', [[-150, 0], [0, 0], [150, 0]]), road('ns', 'residential', [[0, -150], [0, 0], [0, 150]])],{controlPoints:[{x:0,y:0,kind:'signal'}]});
const centre = [...plus.nodes.values()].find(n => n.x === 0 && n.y === 0);
const ctl = junction(centre); assert.equal(ctl.kind, 'signal');
const eastbound = plus.edges.find(e => e.to === centre && e.from.x === -150), northbound = plus.edges.find(e => e.to === centre && e.from.y === -150);
const westbound = plus.edges.find(e => e.to === centre && e.from.x === 150);
assert.notEqual(axisOf(ctl, eastbound), axisOf(ctl, northbound)); assert.equal(axisOf(ctl, eastbound), axisOf(ctl, westbound));
// Never green both ways; each axis gets green, yellow and red over a cycle.
const seen = new Set();
for (let t = 0; t < 40; t += .25) {
  const a = signalFor(eastbound, t), b = signalFor(northbound, t); seen.add(a);
  assert.ok(!(a !== 'red' && b !== 'red'), `conflict at ${t}: ${a}/${b}`);
}
assert.deepEqual([...seen].sort(), ['green', 'red', 'yellow']);
assert.ok(greenLeft(eastbound, 0) >= 0);
// Dead ends and plain bends are uncontrolled; explicit mapped stop creates signs.
const side = roadGraph([road('a', 'residential', [[-100, 0], [0, 0], [100, 0]]), road('b', 'residential', [[0, 0], [0, 100]])],{controlPoints:[{x:0,y:0,kind:'stop',all:true}]});
assert.equal(junction([...side.nodes.values()].find(n => n.x === 0)).kind, 'stop');
assert.equal(junction([...side.nodes.values()].find(n => n.x === 100)), null);

// Unknown major/local junctions model priority without inventing a signal or sign.
const unknown=roadGraph([road('m','primary',[[-20100,0],[-20000,0],[-19900,0]]),road('r','residential',[[-20000,-100],[-20000,0]])]);
assert.equal(junction(unknown.nodes.get('-20000:0')).kind,'priority');
const yieldGraph=roadGraph([road('m','primary',[[-20100,0],[-20000,0],[-19900,0]]),road('r','residential',[[-20000,-100],[-20000,0]])],{controlPoints:[{x:-20000,y:-12,kind:'yield'}]});
const yn=yieldGraph.nodes.get('-20000:0');assert.equal(junction(yn).source,'osm-priority');assert.equal(junction(yn).marks.size,1);assert.equal([...junction(yn).marks.values()][0],'yield');
// A car approaching a red light stops before the junction and goes on green.
const hidden = () => true;
let tr = new Traffic(plus, {maxCars: 0, maxPeds: 0});
const car = {id: 'car1', e: eastbound, s: 60, speed: 10, wait: 0, ...along(eastbound, 60, 1.8), color: 0};
tr.cars.push(car);
tr.t = [...Array(400).keys()].map(i => i * .1).find(t => signalFor(eastbound, t) === 'red' && signalFor(eastbound, t + 12) === 'red'); // red for a while
assert.ok(tr.t !== undefined);
const step = (secs, ctx = {}) => { for (let t = 0; t < secs; t += 1 / 30) tr.update(1 / 30, {player: {x: 0, y: 0}, obstacles: [], hidden, ...ctx}); };
step(10); assert.equal(car.e, eastbound, 'held at red'); assert.ok(car.speed < .3, 'stopped ' + car.speed); assert.ok(car.s < eastbound.len - 8, 'behind the line ' + car.s);
assert.ok(car.held && car.wait === 0, 'waiting at a light is not "stuck"');
step(40); assert.notEqual(car.e, eastbound, 'went on green');

// Stop sign: the car comes to a full stop, then proceeds.
tr = new Traffic(side, {maxCars: 0, maxPeds: 0});
const sb = side.edges.find(e => e.to.x === 0 && e.to.y === 0 && e.from.y === 100);
const c2 = {id: 'car2', e: sb, s: 40, speed: 8, wait: 0, ...along(sb, 40, 1.8), color: 0}; tr.cars.push(c2);
let minSpeed = Infinity; for (let t = 0; t < 20 && c2.e === sb; t += 1 / 30) { tr.update(1 / 30, {player: {x: 0, y: 0}, obstacles: [], hidden}); if (c2.s > 70) minSpeed = Math.min(minSpeed, c2.speed); }
assert.ok(minSpeed < .4, 'full stop ' + minSpeed); assert.notEqual(c2.e, sb, 'then went');

// Pedestrians wait at a signalled corner until their walk phase.
tr = new Traffic(plus, {maxCars: 0, maxPeds: 0});
const p = {id: 'p1', e: eastbound, s: eastbound.len - 7, side: 9, speed: 1.4, state: 'wait', flee: 0, look: 0, ...along(eastbound, eastbound.len - 7, 9)};
tr.peds.push(p); tr.t = [...Array(400).keys()].map(i => i * .1).find(t => signalFor(eastbound, t) === 'red');
tr.update(1 / 30, {player: {x: 0, y: 0}, obstacles: [], hidden}); assert.equal(p.state, 'wait', 'waits on red');
for (let t = 0; t < 40 && p.state === 'wait'; t += 1 / 30) tr.update(1 / 30, {player: {x: 0, y: 0}, obstacles: [], hidden});
assert.equal(p.state, 'walk'); assert.ok(greenLeft(eastbound, tr.t) > 4, 'crossed with green time left');

// Knocked down: slides, lies there, gets up, flees; a far-off knocked pedestrian is not despawned mid-fall.
assert.ok(tr.knock(p, p.x - 2, p.y, 10)); assert.equal(p.state, 'down'); assert.ok(!tr.knock(p, 0, 0, 5), 'not twice');
const x0 = p.x; step(.5); assert.ok(p.x > x0 + .5, 'thrown away from the hit');
step(10); assert.ok(['getup', 'flee', 'walk'].includes(p.state)); assert.ok(tr.events.some(e => e.type === 'knocked'));
// Bumped traffic car stops, then honks.
tr = new Traffic(plus, {maxCars: 0, maxPeds: 0}); const c3 = {id: 'car3', e: northbound, s: 20, speed: 8, wait: 0, ...along(northbound, 20, 1.8), color: 0}; tr.cars.push(c3);
tr.bump(c3, 10); step(.5); assert.ok(c3.speed < .5); step(4); assert.ok(tr.events.some(e => e.type === 'honk' && e.id === 'car3'));
// A siren close by: traffic pulls over to the kerb and stops, then carries on.
tr = new Traffic(plus, {maxCars: 0, maxPeds: 0}); const c4 = {id: 'car4', e: northbound, s: 30, speed: 8, wait: 0, ...along(northbound, 30, 1.8), color: 0}; tr.cars.push(c4);
const lane0 = Math.abs(c4.x);
for (let t = 0; t < 3; t += 1 / 30) tr.update(1 / 30, {player: {x: 0, y: 0}, obstacles: [], hidden, sirens: [{x: c4.x, y: c4.y - 15}]});
assert.ok(c4.speed < .3 && Math.abs(c4.x) > lane0 + 1, 'pulled over ' + c4.x.toFixed(2) + ' speed ' + c4.speed.toFixed(2));
step(4); assert.ok(c4.speed > 1, 'carries on');
// Personalities: every pedestrian gets one; joggers outpace strollers; rain hurries people.
tr = new Traffic(plus, {maxCars: 0, maxPeds: 12, seed: 3});
for (let t = 0; t < 2; t += 1 / 30) tr.update(1 / 30, {player: {x: 40, y: 40}, obstacles: [], hidden});
assert.ok(tr.peds.length > 3 && tr.peds.every(q => q.persona && q.pace > .8), 'personas ' + tr.peds.map(q => q.persona));
const walker = tr.peds.find(q => q.state === 'walk'); walker.act = null; const sp0 = walker.pace;
tr.update(1 / 30, {player: {x: 40, y: 40}, obstacles: [], hidden, rain: true}); assert.ok(walker.speed > sp0 * 1.1, 'rain hurries');
// Two people walking past each other can stop to talk, facing each other, then walk on.
let talked = false;
for (let t = 0; t < 120 && !talked; t += 1 / 30) { tr.update(1 / 30, {player: {x: 40, y: 40}, obstacles: [], hidden}); talked = tr.peds.some(q => q.act === 'talk' && tr.peds.find(o => o.id === q.with)?.act === 'talk'); }
assert.ok(talked, 'a conversation started');
// The player talks to someone: they stop and face the player. A wary witness keeps away from the player.
const q = tr.peds.find(x => x.state === 'walk'); q.act = null; assert.ok(tr.talkTo(q, {x: q.x + 3, y: q.y})); assert.equal(q.act, 'listen'); assert.ok(Math.abs(q.heading) < 1e-6);
const w = tr.peds.find(x => x !== q && x.state === 'walk'); w.wary = 30; w.act = null;
tr.update(1 / 30, {player: {x: w.x + 3, y: w.y}, obstacles: [], hidden}); assert.equal(w.state, 'flee', 'wary pedestrians keep away');
// Fewer people on the street at quiet hours.
const quiet = new Traffic(plus, {maxCars: 10, maxPeds: 12, seed: 5}), busy = new Traffic(plus, {maxCars: 10, maxPeds: 12, seed: 5});
for (let t = 0; t < 6; t += 1 / 30) { quiet.update(1 / 30, {player: {x: 40, y: 40}, obstacles: [], hidden, density: {cars: .2, peds: .2}}); busy.update(1 / 30, {player: {x: 40, y: 40}, obstacles: [], hidden, density: {cars: 1, peds: 1}}); }
assert.ok(quiet.peds.length <= 3 && busy.peds.length > quiet.peds.length, `quiet ${quiet.peds.length} busy ${busy.peds.length}`);
// Pedestrian heads show exactly the phase pedestrians obey: WALK while more than PED_CLEAR s of green is left, a
// countdown to the end of yellow, then a steady hand; the two axes never show WALK together.
{
  const ax = axisOf(ctl, eastbound); let walks = 0, flashes = 0;
  for (let t = 0; t < 2 * 37; t += .25) {
    const w = walkSignal(centre, ax, t), o = walkSignal(centre, 1 - ax, t);
    assert.equal(w.state === 'walk', greenLeft(eastbound, t) > PED_CLEAR, 'walk matches the crossing rule at ' + t);
    assert.ok(!(w.state === 'walk' && o.state === 'walk'));
    if (w.state === 'flash') { flashes++; assert.ok(w.count >= 1 && w.count <= PED_CLEAR + SIGNAL.yellow, 'count ' + w.count); assert.notEqual(signalFor(eastbound, t), 'red'); }
    if (w.state === 'walk') { walks++; assert.equal(signalFor(eastbound, t), 'green'); }
  }
  assert.ok(walks > 0 && flashes > 0);
  assert.equal(walkSignal([...side.nodes.values()].find(n => n.x === 0), 0, 3), null, 'no pedestrian heads at stop signs');
}
// One-way streets: ONE WAY plates on both corners where the one-way leaves a junction (arrow along it), DO NOT ENTER
// on both sides where it arrives (facing the junction); none at plain bends or where a one-way is merely split.
{
  const g = roadGraph([road('two', 'secondary', [[-120, 0], [0, 0], [120, 0]]), {...road('ow', 'residential', [[0, -100], [0, 0], [0, 100]]), oneway: true},
    {...road('ow2', 'residential', [[0, 100], [0, 200]]), oneway: true}]);
  const signs = onewaySigns([...g.nodes.values()].find(n => n.x === 0 && n.y === 0));
  const one = signs.filter(s => s.kind === 'one_way'), dne = signs.filter(s => s.kind === 'do_not_enter');
  assert.equal(one.length, 2); assert.equal(dne.length, 2);
  for (const s of one) { assert.ok(s.y > 0 && Math.abs(Math.abs(s.x) - 5.2) < .01, JSON.stringify(s)); assert.ok(Math.abs(s.heading - Math.PI / 2) < 1e-9); }
  for (const s of dne) { assert.ok(s.y < 0, 'at the end where one-way traffic arrives'); assert.ok(Math.abs(s.heading - Math.PI / 2) < 1e-9, 'facing the junction'); }
  assert.deepEqual(onewaySigns([...g.nodes.values()].find(n => n.x === 0 && n.y === 100)), [], 'a one-way split into two ways gets no signs');
  assert.deepEqual(onewaySigns([...plus.nodes.values()].find(n => n.x === 0 && n.y === 0)), [], 'two-way streets get none');
}
// Street-name blades: the cross street's OSM name at each approach, abbreviated as on real blades.
{
  const named = roadGraph([{...road('m', 'primary', [[-150, 0], [0, 0], [150, 0]]), name: 'East Main Street'}, {...road('c', 'secondary', [[0, -150], [0, 0], [0, 150]]), name: 'Clinton Avenue South'},
    {...road('m2', 'primary', [[150, 0], [300, 0]]), name: 'East Main Street'}, {...road('k', 'residential', [[150, 0], [150, 90]]), name: ''}]);
  const at = (x, fx) => named.edges.find(e => e.to.x === x && e.to.y === 0 && e.from.x === fx && e.from.y === 0);
  const north = named.edges.find(e => e.to.x === 0 && e.to.y === 0 && e.from.y === -150);
  assert.equal(crossName(at(0, -150)), 'Clinton Ave S'); assert.equal(crossName(north), 'E Main St');
  assert.equal(crossName(at(150, 0)), '', 'an unnamed side street and the same street continuing give no blade');
  assert.equal(at(0, -150).name, 'East Main Street');
  // A cross street that changes name at the junction: both names, each on the driver's side it lies on.
  const split = roadGraph([{...road('m', 'primary', [[-150, 0], [0, 0], [150, 0]]), name: 'East Main Street'},
    {...road('n', 'secondary', [[0, 0], [0, 150]]), name: 'North Clinton Avenue'}, {...road('s', 'primary', [[0, -150], [0, 0]]), name: 'South Clinton Avenue'}]);
  const east = split.edges.find(e => e.to.x === 0 && e.to.y === 0 && e.from.x === -150), west = split.edges.find(e => e.to.x === 0 && e.to.y === 0 && e.from.x === 150);
  assert.deepEqual(crossNames(east), {left: 'North Clinton Avenue', right: 'South Clinton Avenue'});
  assert.equal(crossName(east), '\u2190 N Clinton Ave   S Clinton Ave \u2192'); assert.equal(crossName(west), '\u2190 S Clinton Ave   N Clinton Ave \u2192');
  assert.equal(bladeText('East Main Street'), 'E Main St'); assert.equal(bladeText('Clinton Avenue South'), 'Clinton Ave S');
  assert.equal(bladeText('South Avenue'), 'S Ave'); assert.equal(bladeText('Andrew Langston Way'), 'Andrew Langston Way'); assert.equal(bladeText('Street'), 'Street'); assert.equal(bladeText(''), '');
}
console.log('traffic control ok: street-name blades, signals, stop signs, walk phase, knockdown, honks, pulling over for sirens, personalities, talk, wary, density');
