// What happens at a gas station or convenience store: the clerk, the counter, the hold-up and the pumps.
// Rules and numbers are pure and tested in station_core.mjs; buildings are drawn by station3d.js. Nobody gets hurt: the game's
// weapons are foam, paint and snow, and the clerk hands over the drawer and presses the button.
import * as THREE from '/vendor/three.module.min.js';
import {room as litRoom} from '/surface.js';
import {frame, shopLayout, pumpNear, inShop, Pumping, Holdup, Ledger, GOODS, GALLON, pricePerGallon, hash, PUMP_REACH} from '/station_core.mjs';

// Point an arm at a place: the shoulder and elbow turn, the clip underneath keeps playing.
function reach(arm, target, bend, k) {
  const w = o => o.getWorldPosition(new THREE.Vector3()), S = w(arm.upper), E = w(arm.fore), H = w(arm.hand), a = S.distanceTo(E), b = E.distanceTo(H); if (a < .05 || b < .05) return;
  const axis = target.clone().sub(S), len = Math.min(a + b - .01, Math.max(Math.abs(a - b) + .01, axis.length())); axis.normalize(); const out = bend.clone().addScaledVector(axis, -bend.dot(axis)).normalize(), along = (a * a - b * b + len * len) / (2 * len), elbow = S.clone().addScaledVector(axis, along).addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along))), tip = S.clone().addScaledVector(axis, len);
  for (const [joint, child, to] of [[arm.upper, arm.fore, elbow], [arm.fore, arm.hand, tip]]) { const p = w(joint), from = w(child).sub(p).normalize(), want = to.clone().sub(p).normalize(); if (from.lengthSq() < .1 || want.lengthSq() < .1) continue; const q = joint.getWorldQuaternion(new THREE.Quaternion()), up = joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); joint.quaternion.slerp(up.multiply(new THREE.Quaternion().setFromUnitVectors(from, want).multiply(q)), k); joint.updateMatrixWorld(true); }
}
export function createStationLife({root, index, store, me, police, arsenal, pedModel, soundCue, uiSound, toast, say, getCar, carSize, driving, chunks, carGround, startEngine, low}) {
  const ledger = new Ledger(store), clerks = new Map(), local = new THREE.Vector3(); let near = [], scanT = 0, hold = null, paid = 0, fuel = null, hose = null, told = '';
  const layouts = new Map(), lay = s => { let l = layouts.get(s.id); if (!l) { const f = frame(s), L = shopLayout(s), [x, y] = f.at(L.clerk.u, L.clerk.v), [sx, sy] = f.at(L.serve.u, L.serve.v), dx = f.d[0] * L.clerk.nu - f.n[0] * L.clerk.nv, dy = f.d[1] * L.clerk.nu - f.n[1] * L.clerk.nv; layouts.set(s.id, l = {x, y, sx, sy, heading: Math.atan2(dy, dx)}); } return l; };
  const here = () => near.find(s => inShop(s, me.x, me.y, .1) && Math.abs(me.z - s.z) < 2.4) || null, toClerk = s => Math.hypot(lay(s).x - me.x, lay(s).y - me.y);
  const price = s => '$' + (pricePerGallon(s) / 100).toFixed(2);
  function clerkOf(s) {
    let c = clerks.get(s.id); if (c) return c; const l = lay(s), g = pedModel(hash(s.id + 'clerk') % 128); g.position.set(l.x, s.z, -l.y); g.rotation.y = l.heading - Math.PI / 2; g.name = 'clerk:' + s.id; root.add(g); g.updateMatrixWorld(true);
    c = {g, hands: 0, rig: g.userData.pedRig}; if (c.rig?.skinned) { const b = {}; c.rig.model.traverse(o => { if (o.isBone) b[o.name] = o; }); c.arms = ['l', 'r'].map(k => ({upper: b['upperarm_' + k], fore: b['lowerarm_' + k], hand: b['hand_' + k]})).filter(a => a.upper && a.fore && a.hand); } else c.arms = [c.rig?.armL, c.rig?.armR].filter(a => a?.upper && a.fore && a.hand); clerks.set(s.id, c); return c;
  }
  function drop(id) { const c = clerks.get(id); if (!c) return; root.remove(c.g); c.g.traverse(o => { o.skeleton?.dispose(); o.userData.disposeGroundContact?.(); }); clerks.delete(id); }
  function pose(s, c, dt) {
    const robbed = hold?.site === s && !hold.over, up = robbed && hold.state !== 'done', d = toClerk(s); c.g.userData.anim.update(dt, {speed: 0, grounded: true, vz: 0, heading: lay(s).heading, talking: false, look: d < 7 && !driving() ? local.set(me.x, me.z + 1.6, -me.y).clone() : null});
    c.hands += ((up ? 1 : 0) - c.hands) * (1 - Math.exp(-dt * 9)); if (c.hands < .02) return; c.g.updateMatrixWorld(true); const bag = hold?.state === 'bagging', t = performance.now() / 1000;
    c.arms.forEach((a, i) => { const side = Math.sign(c.g.worldToLocal(a.upper.getWorldPosition(new THREE.Vector3())).x) || (i ? 1 : -1), busy = bag && i === 1; // one hand fills the bag, the other stays up
      reach(a, c.g.localToWorld(busy ? new THREE.Vector3(side * .18, 1.08 + .1 * Math.sin(t * 7), .42) : new THREE.Vector3(side * .42, 1.86 + .02 * Math.sin(t * 11), .16)), new THREE.Vector3(side, -.4, .1).transformDirection(c.g.matrixWorld), c.hands); });
  }
  const shopFor = s => ({id: s.id, kind: 'station', label: s.name, hours: '24h', x: me.x, y: me.y, items: GOODS});
  /** E at the counter: the shop list, or null when nobody is serving you. */
  function counter() {
    const s = here(); if (!s || driving()) return null; const l = lay(s); if (Math.min(toClerk(s), Math.hypot(l.sx - me.x, l.sy - me.y)) > 2.3) return null;
    if (hold?.site === s && !hold.over) return {refused: true}; if (ledger.wait(s.id)) { say([s.name, '"You? No. Absolutely not. Out."'], 5); return {refused: true}; }
    return shopFor(s);
  }
  /** Start a hold-up. Called by the key and the button, and by firing or swinging near the clerk. */
  function rob() {
    const s = here(); if (!s || driving() || me.swimming || hold && !hold.over && hold.site === s) return !!(s && hold && !hold.over); if (toClerk(s) > 6.5) { toast('Get closer to the counter.'); return true; }
    const wait = ledger.wait(s.id); if (wait) { toast(`The drawer is empty. They refill it in about ${Math.max(1, Math.ceil(wait / 60))} min.`, 3500); return true; }
    hold = new Holdup(s, ledger.visit(s.id)); paid = 0; if (arsenal.current === 'unarmed') { hold.alarm = Math.min(hold.alarm, 1.2); toast('A finger in a pocket fools nobody for long.', 3000); } ledger.robbed(s.id); soundCue('talk', {gain: .7}); return true;
  }
  function pay() { const n = Math.floor(hold.got + 1e-6) - paid; if (n > 0) { paid += n; police.addCash(n); } }
  function tickHold(dt) {
    const s = hold.site, l = lay(s), inside = !driving() && here() === s; hold.update(dt, {inside, near: toClerk(s)});
    for (const e of hold.events.splice(0)) { say([s.name, e.line], 5); if (e.type === 'alarm') { soundCue('room-door', {gain: .5}); police.crime('robbery', l.x, l.y, [{id: 'clerk:' + s.id, x: l.x, y: l.y, sees: true}]); } if (e.type === 'done') { uiSound('purchase'); } }
    const before = paid; pay(); if (paid !== before && Math.floor(paid / 20) !== Math.floor(before / 20)) soundCue('pickup', {gain: .35, cooldown: .25});
    if (hold.over) { toast(paid ? `Got away with $${paid}${paid < hold.total ? ` of $${hold.total}` : ''}.` : 'Left with nothing.', 4500); hold = null; }
  }
  // ---- pumps. From the seat (someone fills it for you) or on foot with the nozzle; the car must stand at that pump.
  const still = c => c.placed && Math.hypot(c.vx || 0, c.vy || 0) < .6 && Math.abs(c.speed || 0) < .6, gapTo = (p, c) => { const d = carSize(), h = c.heading, x = p.x - c.x, y = p.y - c.y, u = Math.abs(x * Math.cos(h) + y * Math.sin(h)), v = Math.abs(-x * Math.sin(h) + y * Math.cos(h)); return Math.hypot(Math.max(0, u - d.len / 2), Math.max(0, v - d.width / 2)); };
  function pumpHere() {
    const c = getCar(); if (driving()) { const n = pumpNear(near, c.x, c.y, PUMP_REACH + 1); return n && gapTo(n.pump, c) < 3.4 ? {...n, car: c, ready: still(c)} : null; }
    const n = pumpNear(near, me.x, me.y, 2.3); return n && Math.abs(me.z - carGround(n.pump.x, n.pump.y)) < 2 ? {...n, car: c, ready: still(c) && gapTo(n.pump, c) < 4.2} : null;
  }
  function pumpKey() {
    if (fuel) { fuel.sale.stop(); return true; } const p = pumpHere(); if (!p) return false; if (!p.ready) { toast(driving() ? 'Stop at the pump first.' : 'The hose does not reach. Park beside the pump.', 3000); return true; }
    const c = p.car, wait = ledger.wait(p.site.id), tank = carSize().tank(c); if (wait) { toast('The pump is switched off. They know your car.', 3500); return true; }
    const sale = new Pumping(p.site, p.pump, {tank, litres: Number.isFinite(c.fuelLitres) ? c.fuelLitres : tank / 2, cash: police.cash}); if (sale.state === 'done') { toast(sale.why === 'full' ? 'The tank is full.' : 'Pay first, says the pump. You have $0.', 3000); return true; }
    fuel = {sale, car: c, x: c.x, y: c.y, seat: driving(), pump: p.pump, tick: 0}; soundCue('room-door', {gain: .35}); drawHose(p.pump, c); return true;
  }
  function drawHose(p, c) {
    if (hose) { root.remove(hose); hose.geometry.dispose(); hose = null; } if (!c) return; const side = Math.sign((c.x - p.x) * -p.uy + (c.y - p.y) * p.ux) || 1, z = carGround(p.x, p.y), h = c.heading, d = carSize(), left = Math.sign((p.x - c.x) * -Math.sin(h) + (p.y - c.y) * Math.cos(h)) || 1, cap = [c.x - Math.cos(h) * d.len * .27 - Math.sin(h) * left * d.width * .5, c.y - Math.sin(h) * d.len * .27 + Math.cos(h) * left * d.width * .5], V = (x, y, q) => new THREE.Vector3(x, q, -y), from = [p.x - p.uy * side * .31, p.y + p.ux * side * .31], mid = [(from[0] + cap[0]) / 2, (from[1] + cap[1]) / 2], zc = carGround(...cap);
    hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(...from, z + 1.5), V(from[0] - p.uy * side * .12, from[1] + p.ux * side * .12, z + .95), V(...mid, Math.max(z, zc) + .2), V(cap[0] - Math.sin(h) * left * .22, cap[1] + Math.cos(h) * left * .22, zc + .78), V(...cap, zc + .86)]), low ? 12 : 26, .022, 6), new THREE.MeshStandardMaterial({color: 0x17181a, roughness: .6})); hose.name = 'pump-hose'; root.add(hose);
  }
  function tickFuel(dt) {
    const {sale, car} = fuel, moved = Math.hypot(car.x - fuel.x, car.y - fuel.y) > .7 || getCar() !== car, away = !driving() && Math.hypot(me.x - fuel.pump.x, me.y - fuel.pump.y) > 9; if (moved || away) sale.stop(moved ? 'car moved' : 'walked off');
    const add = sale.update(dt); if (add) { car.fuelLitres = sale.litres; car.fuelEmptyNotified = false; } if ((fuel.tick -= dt) <= 0 && sale.state === 'pumping') { fuel.tick = 2.2; soundCue('fuel', {gain: .5}); }
    if (sale.state !== 'done') return; const due = sale.due; if (due) { police.addCash(-due); uiSound('purchase'); } if (driving()) startEngine(car);
    toast(`${sale.gallons.toFixed(1)} gal at ${price(sale.site)}: $${due}${sale.why === 'full' ? ' · tank full' : sale.why === 'cash' ? ' · that is all your cash' : sale.why === 'car moved' ? ' · the hose let go' : ''}`, 4500); drawHose(null, null); fuel = null;
  }
  return {
    ledger, index, rob, counter, pumpKey, clerks, get hold() { return hold; }, get pumping() { return fuel?.sale || null; }, get inside() { return here(); }, get busy() { return !!(fuel || here() || pumpHere()); }, layoutOf: lay,
    /** Firing or swinging in a shop scares the clerk as well as any words would. */
    threat() { const s = here(); return !!s && toClerk(s) < 7 && !ledger.wait(s.id) && !(hold && !hold.over) && rob(); },
    covered: (x, y) => index.near(x, y, 45).some(s => s.kind === 'gas'), carPump() { if (fuel) return {id: fuel.sale.site.id, name: fuel.sale.site.name}; const p = driving() && pumpHere(); return p ? {id: p.site.id, name: p.site.name} : null; },
    tick(dt) {
      const P = driving() ? getCar() : me; if ((scanT -= dt) <= 0) { scanT = .5; near = index.near(P.x, P.y, 60);
        const open = near.filter(s => !driving() && Math.hypot(lay(s).x - me.x, lay(s).y - me.y) < 26).sort((a, b) => toClerk(a) - toClerk(b)).slice(0, low ? 1 : 3); for (const id of [...clerks.keys()]) if (!open.some(s => s.id === id)) drop(id);
        for (const c of chunks()) for (const q of c.group?.userData.stations || []) { const d = Math.hypot(q.site.x - P.x, q.site.y - P.y); if (q.room) q.room.visible = d < (low ? 70 : 140); q.words.visible = d < (low ? 160 : 320); }
        const s0 = open[0]; if (s0) { const f = frame(s0), [u0, u1, v1] = s0.room, [x, y] = f.at((u0 + u1) / 2, v1 / 2); litRoom.at.value.set(x, -y, f.d[0], -f.d[1]); litRoom.size.value.set((u1 - u0) / 2 + .1, v1 / 2 + .1, s0.z, 1); } else litRoom.size.value.w = 0;
        for (const s of open) if (!clerks.has(s.id)) { clerkOf(s); break; } } // one new person per look, so walking up never hitches
      for (const [id, c] of clerks) { const s = index.byId.get(id); if (toClerk(s) < 26) pose(s, c, dt); }
      if (hold) tickHold(dt); if (fuel) tickFuel(dt);
      const s = here(); if (s && told !== s.id) { told = s.id; soundCue('room-door', {gain: .45}); } else if (!s) told = '';
    },
    /** Prompts for the status line: [{key, text, act}]. */
    prompts() {
      if (fuel) { const q = fuel.sale; return [{text: `${q.gallons.toFixed(1)} gal · $${(q.cents / 100).toFixed(2)}`}, {key: 'G', text: 'hang up', act: 'pump'}]; }
      const s = here(); if (s) { if (hold && !hold.over) return [{text: hold.state === 'hands' ? 'Hands up!' : hold.state === 'bagging' ? `Bagging cash · $${Math.floor(hold.got)}` : 'That is all of it. Go!'}]; const near = toClerk(s) < 3.2, wait = ledger.wait(s.id), out = [{text: s.name}]; if (near && !wait) out.push({key: 'E', text: 'shop'}); if (toClerk(s) < 6.5 && !wait) out.push({key: 'G', text: 'rob the place', act: 'rob'}); return out; }
      const p = pumpHere(); if (p) return p.ready ? [{key: 'G', text: `fill up · ${price(p.site)}/gal · ${p.site.name}`, act: 'pump'}] : [{text: `${p.site.name} · ${driving() ? 'stop at the pump' : 'park beside the pump to fill up'}`}]; return [];
    },
    /** Gamepad, on foot: the reload button works the pump, and robs the place while your hands are empty or the weapon is full. */
    padKey() { return here() ? arsenal.current === 'unarmed' || !arsenal.weapon.mag || arsenal.ammo[arsenal.current] >= arsenal.weapon.mag ? rob() : false : pumpKey(); },
    act(kind) { return kind === 'rob' ? rob() : pumpKey(); },
    drawMap(g, toScreen, scale) { if (scale < .12) return; const P = driving() ? getCar() : me; for (const s of index.near(P.x, P.y, 130 / scale)) { const [x, y] = toScreen([s.x, s.y]); g.fillStyle = s.kind === 'gas' ? '#e0702a' : '#2f8f5b'; g.fillRect(x - 4.5, y - 4.5, 9, 9); g.fillStyle = '#fff'; g.font = 'bold 8px system-ui'; g.fillText(s.kind === 'gas' ? 'G' : 'S', x, y + .5); } },
    close() { hold = null; fuel = null; drawHose(null, null); for (const id of [...clerks.keys()]) drop(id); },
  };
}
export {GALLON};
