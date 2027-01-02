import assert from 'node:assert/strict'; import fs from 'node:fs'; import test from 'node:test';
import {StationIndex, shopLayout, pumpsOf, colliders, frame, inShop, inRing, Pumping, Holdup, Ledger, takings, pumpNear, clipBox, GALLON, ROB_COOLDOWN, pricePerGallon, FRONT} from '../station_core.mjs';
import {capsuleHitsPrism} from '../collision_core.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../cloud/stations.json', import.meta.url))), sites = data.sites;
test('the data: unique places with names, sources and evidence', () => {
  assert.equal(data.schema, 'roc-stations/1'); assert(sites.length > 250); assert.equal(new Set(sites.map(s => s.id)).size, sites.length); const hosts = sites.map(s => s.host).filter(Boolean); assert.equal(new Set(hosts).size, hosts.length);
  for (const s of sites) { assert(s.name && s.src.length && s.evidence && Number.isFinite(s.z), s.id); assert(['gas', 'store'].includes(s.kind)); if (s.canopy) assert(['map', 'estimate'].includes(s.canopy.from)); assert(s.rise < 3.5, s.id + ' floor ' + s.rise); }
});
test('every gas station has pumps, clear of its own shop', () => { for (const s of sites.filter(s => s.kind === 'gas')) { const p = pumpsOf(s); assert(p.length > 0, s.id + ' has no pumps'); for (const q of p) assert(!inRing(q.x, q.y, s.ring), s.id + ' pump inside the shop'); } });
test('every shop: walk from the street through the door to the counter, and the clerk is behind it', () => {
  const bad = [];
  for (const s of sites) {
    const f = frame(s), L = shopLayout(s), C = colliders(s, {ground: () => s.z - .2, top: s.z + 5}), step = .2, [u0, u1, dep, door] = s.room, free = (u, v) => { const [x, y] = f.at(u, v); return !C.some(c => capsuleHitsPrism(x, y, s.z + .02, c)); };
    const key = (i, j) => i + ':' + j, from = [0, -5], seen = new Set([key(...from)]), q = [from]; let served = false; assert(free(door, -1), s.id + ' street side of the door is blocked');
    while (q.length && !served) { const [i, j] = q.shift(), u = door + i * step, v = j * step; if (Math.hypot(u - L.serve.u, v - L.serve.v) < .45) { served = true; break; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b), U = u + a * step, V = v + b * step; if (seen.has(k) || V < -1.2 || V > dep || U < u0 - .5 || U > u1 + .5) continue; seen.add(k); if (free(U, V)) q.push([i + a, j + b]); } }
    if (!served) bad.push(s.id); const c = f.at(L.clerk.u, L.clerk.v); if (!inShop(s, ...c) || !free(L.clerk.u, L.clerk.v)) bad.push(s.id + ' clerk');
  }
  assert.deepEqual(bad, []);
});
test('fuel: fills the tank, charges whole dollars, stops at the money', () => {
  const s = sites.find(s => s.kind === 'gas'), p = new Pumping(s, {}, {tank: 60, litres: 20, cash: 500}); let n = 0; while (p.state === 'pumping' && n++ < 5000) p.update(1 / 60); assert.equal(p.why, 'full'); assert(Math.abs(p.litres - 60) < 1e-6); assert.equal(p.due, Math.ceil(40 / GALLON * pricePerGallon(s) / 100));
  const poor = new Pumping(s, {}, {tank: 60, litres: 0, cash: 10}); for (let i = 0; i < 5000; i++) poor.update(1 / 60); assert.equal(poor.why, 'cash'); assert.equal(poor.due, 10); assert(poor.litres < 15); assert.equal(new Pumping(s, {}, {tank: 60, litres: 0, cash: 0}).why, 'no cash'); const idle = new Pumping(s, {}, {tank: 60, litres: 1, cash: 9}); idle.update(NaN); assert.equal(idle.litres, 1);
});
test('hold-up: cash comes over time, the alarm always goes, leaving early costs the rest', () => {
  for (const s of sites) { const h = new Holdup(s); for (let i = 0; i < 1500 && h.state !== 'done'; i++) h.update(1 / 60, {inside: true, near: 2}); assert.equal(h.got, takings(s)); assert(h.got >= 90); h.update(.1, {inside: false, near: 9}); assert(h.over && h.alarmed); }
  const h = new Holdup(sites[0]); for (let i = 0; i < 240; i++) h.update(1 / 60, {inside: true, near: 2}); const got = h.got; assert(got > 0 && got < h.total); h.update(.1, {inside: false, near: 9}); h.update(5, {inside: true, near: 2}); assert.equal(h.got, got);
});
test('a robbed shop needs time, and the ledger survives a reload and rubbish', () => { let t = 1000; const m = new Map(), store = {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v)}, a = new Ledger(store, () => t); assert.equal(a.wait('x'), 0); a.robbed('x'); assert.equal(a.wait('x'), ROB_COOLDOWN); t += 300; const b = new Ledger(store, () => t); assert.equal(b.wait('x'), ROB_COOLDOWN - 300); assert.equal(b.visit('x'), 1); t += 9999; assert.equal(b.wait('x'), 0); m.set('roc.stations.v1', '{"x":5,'); assert.equal(new Ledger(store).wait('x'), 0); });
test('index: found from every square it touches; the nearest pump is found', () => { const I = new StationIndex(sites); for (const s of sites) { assert(I.at(s.x, s.y).includes(s)); assert(I.near(s.x, s.y, 30).includes(s)); if (s.host) assert.equal(I.hosts.get(s.host), s); } const s = sites.find(s => s.kind === 'gas'), p = pumpsOf(s)[0]; assert.equal(pumpNear([s], p.x + 1, p.y).site, s); assert.equal(pumpNear([s], p.x + 400, p.y), null); assert(I.covers(p.x, p.y)); });
test('clipping keeps the area inside the square', () => { const r = clipBox([[-5, -5], [5, -5], [5, 5], [-5, 5]], [0, 0, 10, 10]); assert.deepEqual([...new Set(r.map(String))].length, 4); assert.equal(clipBox([[-5, -5], [-1, -5], [-1, -1]], [0, 0, 10, 10]).length, 0); });
test('the pictures: every photograph used is credited, and the shelf rows match the sheet', () => {
  const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), tool = read('tools/stations/photos.py'), view = read('station3d.js'), shell = read('game_shell.js'), credits = JSON.parse(read('cloud/stations/credits.json')).photos;
  const used = new Set(tool.match(/'[0-9a-f]{16}'/g).map(s => s.slice(1, -1))); assert.deepEqual([...used].sort(), Object.keys(credits).sort());
  for (const c of Object.values(credits)) { assert(c.author && c.title && /licenses\/by\/2\.0/.test(c.licence)); assert(shell.includes(c.page), c.page); }
  const rows = s => Object.fromEntries([...s.match(/ROWS = \{([^}]*)\}/)[1].matchAll(/'?(\w+)'?: \[(\d+), (\d+)\]/g)].map(m => [m[1], [+m[2], +m[3]]])); assert.deepEqual(rows(view), rows(tool));
});
