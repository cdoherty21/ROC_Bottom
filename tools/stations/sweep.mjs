// Play every gas station and convenience store in the built site: walk in from the street, face the clerk, rob the place, fill the car.
//   node tools/stations/sweep.mjs [shard/of] [site id ...]      (after: node tools/cloud.mjs build)
// Pictures are not drawn, so this checks that it works, not how it looks.
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {serve, browser} from '../cloud.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [shard, of] = (/^\d+\/\d+$/.test(process.argv[2] || '') ? process.argv[2] : '0/1').split('/').map(Number), only = process.argv.slice(2).filter(a => !/^\d+\/\d+$/.test(a));
const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'cloud/stations.json'))).sites.slice().sort((a, b) => Math.round(a.x / 900) - Math.round(b.x / 900) || a.y - b.y), mine = only.length ? all.filter(s => only.includes(s.id)) : all.slice(Math.floor(all.length * shard / of), Math.floor(all.length * (shard + 1) / of));
const s = await serve(path.join(ROOT, '.cloud/site'), 8800 + shard), errors = []; let b, p;
// A fresh browser every dozen shops: dozens of long jumps in one page use up this machine's memory.
async function open() {
  if (b) await b.close().catch(() => {}); ({b, p} = await browser({w: 320, h: 200})); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await p.addInitScript(() => localStorage.setItem('roc.settings.v1', JSON.stringify({season: 'fall', weather: 'sun', time: 'day', clock: 'frozen', look: 2, radio: false, hints: false, volume: 0})));
  await p.goto(`http://127.0.0.1:${8800 + shard}/?start=0&fresh&hold=1&quality=low`); await p.waitForFunction(() => window.roc3d?.me?.ready, null, {timeout: 400000});
}
let good = 0; const bad = [];
for (const [i, site] of mine.entries()) {
  if (i % 12 === 0) await open();
  const r = await p.evaluate(async id => {
    const R = roc3d, C = await import('./station_core.js?v=' + document.querySelector('meta[name=roc-release]').content), OW = R.ow(), st = OW.stations, s = st.index.byId.get(id), f = C.frame(s), L = C.shopLayout(s), why = []; R.renderer.render = () => {};
    let [x, y] = f.at(s.room[3], -6); const car = OW.car; car.placed = true; car.x = x + 60; car.y = y + 60; OW.police.clearAll(); OW.police.health = 100; R.me.action = null;
    R.setView({x, y, h: 2, yaw: 0, pitch: 0}); for (let t = 0, same = 0, last = -1; t < 220 && same < 4; t++) { await new Promise(q => setTimeout(q, 120)); const n = [...R.chunks.values()].filter(c => c.group).length; same = n === last && n >= R.stream().target.size ? same + 1 : 0; last = n; }
    R.setView(null); OW.police.health = 100; R.me.action = null; let room = 6; for (; room > 2; room -= .5) { [x, y] = f.at(s.room[3], -room); if ([0, .5, 1].every(k => { const [a, b] = f.at(s.room[3], -room + k); return !R.colliderHit(a, b, R.walkGround(a, b) + .3); })) break; } if (room < 2.5) why.push('front blocked'); [R.me.x, R.me.y] = [x, y]; R.me.z = R.walkGround(x, y); R.me.vx = R.me.vy = R.me.vz = 0;
    const off = window.__off ??= (() => { const a = R.me.x, c = R.me.y; R.cam.yaw = 0; R.keys.add('w'); for (let i = 0; i < 8; i++) R.step(1 / 30); R.keys.delete('w'); const q = -Math.atan2(R.me.y - c, R.me.x - a); R.me.x = a; R.me.y = c; return q; })();
    const to = (u, v) => { const [tx, ty] = f.at(u, v); R.keys.add('w'); let t = 0; for (; t < 7 && Math.hypot(R.me.x - tx, R.me.y - ty) > .45; t += 1 / 30) { R.cam.yaw = Math.atan2(ty - R.me.y, tx - R.me.x) + off; R.step(1 / 30); } R.keys.delete('w'); return Math.hypot(R.me.x - tx, R.me.y - ty) <= .5; }, at = () => { const q = f.local(R.me.x, R.me.y); return `u${q[0].toFixed(1)} v${q[1].toFixed(1)} z${(R.me.z - s.z).toFixed(2)}`; };
    const start = at(); if (!to(s.room[3], 1)) why.push(`walk in stopped at ${at()} from ${start}`); if (!why.length) { to(s.room[3], 1.25); to(L.serve.u, 1.25); if (!to(L.serve.u, L.serve.v)) why.push('counter: ' + at()); } if (Math.abs(R.me.z - s.z) > .25) why.push('floor: ' + at());
    await new Promise(q => setTimeout(q, 30)); for (let i = 0; i < 24; i++) R.step(1 / 20); if (!st.clerks.has(id)) why.push('no clerk'); const shop = st.counter(); if (!shop || shop.refused) why.push('no service');
    const cash = OW.police.cash; st.rob(); let t = 0; for (; t < 30 && st.hold && st.hold.state !== 'done'; t += .05) R.step(.05); const took = OW.police.cash - cash; if (took < 20) why.push('robbery paid ' + took); const W = OW.police.wanted; if (!W.stars && !W.reports.length) why.push('no alarm'); OW.police.clearAll(); W.clear('resolved'); W.reports = []; to(s.room[3], 1.25); if (!to(s.room[3], -3.2)) why.push('way out: ' + at());
    let gallons = null; if (s.kind === 'gas') { const ps = C.pumpsOf(s); st.ledger.at = {}; let ok = null; for (const p of ps) { for (const side of [1, -1]) { car.x = p.x - p.uy * 1.9 * side; car.y = p.y + p.ux * 1.9 * side; car.heading = Math.atan2(p.uy, p.ux); car.vx = car.vy = car.speed = 0; car.fuelLitres = 20; R.me.x = p.x - p.uy * .7 * side + p.ux * 1.1; R.me.y = p.y + p.ux * .7 * side + p.uy * 1.1; R.me.z = R.walkGround(R.me.x, R.me.y); for (let i = 0; i < 12; i++) R.step(.05); if (st.pumpKey() && st.pumping) { for (let i = 0; i < 30; i++) R.step(.05); ok = car.fuelLitres > 21; st.pumpKey(); R.step(.05); } if (ok) break; } if (ok) break; } if (!ok) why.push('pumps: ' + ps.length + ' ' + JSON.stringify(st.prompts())); gallons = ps.length; }
    return {why, took, gallons, lit: [...R.chunks.values()].some(c => c.group?.userData.stations?.some(q => q.site.id === id))};
  }, site.id).catch(async e => { await open(); return {why: [String(e).slice(0, 300)]}; });
  if (!r.lit) r.why.push('not drawn'); if (r.why.length) { bad.push(site.id); console.log('BAD', site.id, site.name, '|', r.why.join(' · ')); } else good++;
}
console.log(`shard ${shard}/${of}: ${good} of ${mine.length} good`, errors.length ? 'PAGE ERRORS ' + [...new Set(errors)].slice(0, 5).join('\n') : ''); await b.close(); s.close(); process.exit(bad.length || errors.length ? 1 : 0);
