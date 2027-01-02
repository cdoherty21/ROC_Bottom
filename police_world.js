// Police in the browser game: patrol cars that chase over the street graph, officers on foot, sirens and
// light bars, crimes reported by witnesses who can actually see them, the wanted stars, health, cash,
// busted / out cold outcomes and the HUD (vitals + stars) and minimap overlay (search circle, units).
// Rules live in police.js (tested in node); this file draws, senses (line of sight) and wires them up.
// Everything is non-lethal: officers tackle and cuff, cruisers box in and nudge.
import * as THREE from '/vendor/three.module.min.js';
import {Wanted, roadRoute, pursue, routeTarget, UNITS, FOOT, healthHUD, patrolAppearance} from '/police.js';
import {createVehicle, stepVehicle} from '/vehicle_physics.js';
import {vehicleModel, KINDS} from '/vehicles.js';
import {Siren} from '/sfx.js';
import {NIGHT} from '/weather.js';

import {Wallet} from '/personal_progression.mjs';
import {vehicleImpactVector} from '/collision_core.mjs';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// o: {root, V3, groundAt, walkGroundAt, colliderHit, walkBlocked, nav, traffic, graph(), roadAt, loaded,
//     player() -> {x, y, speed, driving, heading, down, crouch}, car, carSolidExtra, hidden(x, y), officer(i, agency) -> mesh with userData.anim,
//     knockPlayer(fromX, fromY, strength), endChase(why), toast, low, store, camera}
export function createPolice(o) {
  const wanted = new Wanted(), siren = new Siren(), store = o.store;
  const wallet = new Wallet(store);
  const cars = [], foot = [];
  let nextId = 1, patrolSerial = 0, health = 100, armor = 0, hurtT = 99, flashT = 0, lastStars = 0, resolving = false;
  const DIMS = {len: KINDS.police.len, width: KINDS.police.width};

  // Line of sight at eye height, sampled every 1.5 m against building colliders.
  function sees(a, b, range) {
    const d = dist(a, b); if (d > range) return false;
    const n = Math.ceil(d / 1.5);
    for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; if (o.colliderHit(x, y, o.groundAt(x, y) + 1.6)) return false; }
    return true;
  }
  const sightRange = (base, P) => base * (1 - NIGHT.value * .35) * (P.crouch && !P.driving ? .6 : 1);

  // ---- crimes
  // extra: witnesses who are not out on the street, such as the clerk in a shop.
  function crime(kind, x, y, extra = []) {
    const at = {x, y};
    const witnesses = o.traffic.peds.filter(p => p.state !== 'down' && dist(p, at) < 45).map(p => ({id: p.id, x: p.x, y: p.y, sees: sees(p, at, 45), p}));
    for (const w of witnesses) if (w.sees) w.p.wary = 90; // they remember the player for a while
    const police = [...cars.filter(c => !c.gone).map(c => ({id: c.id, x: c.v.x, y: c.v.y})), ...foot.filter(f => f.state !== 'down').map(f => ({id: f.id, x: f.x, y: f.y}))]
      .filter(p => dist(p, at) < 60).map(p => ({...p, sees: sees(p, at, 60)}));
    return wanted.crime(kind, x, y, {witnesses: [...witnesses, ...extra], police});
  }
  // The player hurt something: a pedestrian knocked down cannot phone it in.
  function silenced(id) { wanted.cancel(id); }

  // ---- units
  function spawnCar(P) {
    const spot = o.traffic.pickSpot(P, 70, 190); if (!spot) return;
    const {e, s} = spot, pts = e.pts, i = Math.max(1, Math.min(pts.length - 1, Math.round(s / e.len * (pts.length - 1))));
    const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * .5, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * .5;
    if (!o.hidden(x, y) || cars.some(c => Math.hypot(c.v.x - x, c.v.y - y) < 12)) return;
    let h = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
    if (Math.cos(h) * (P.x - x) + Math.sin(h) * (P.y - y) < 0) h += Math.PI; // face the player's way along the street
    const v = createVehicle('police', x + Math.sin(h) * 1.8, y - Math.cos(h) * 1.8, h); v.engine = true; v.health = 220; // right-hand lane; push bars make them tougher
    const appearance = patrolAppearance(patrolSerial++);
    const mesh = vehicleModel('police', 0x16213a, appearance.variant); o.root.add(mesh);
    cars.push({id: 'cop' + nextId++, v, mesh, appearance, route: [], routeT: 0, crew: 2, mode: 'chase', stuckT: 0, unstickT: 0, searchT: 0, goal: null, hiddenT: 0});
  }
  function spawnOfficer(x, y, fromCar = null, agency = fromCar?.appearance?.agency || patrolAppearance(nextId).agency) {
    const p = o.nav.nearestWalkable(x, y, 6); if (!p) return null;
    const mesh = o.officer(nextId, agency); o.root.add(mesh);
    const f = {id: 'officer' + nextId++, agency, x: p.x, y: p.y, heading: 0, speed: 0, state: 'chase', mesh, path: null, pathT: 0, reachT: 0, downT: 0, getT: 0, car: fromCar, hiddenT: 0};
    foot.push(f); return f;
  }
  // Roadblock (4+ stars, player driving fast): two cruisers parked across a street ahead, out of view.
  let blockT = 10;
  // A point `dist` metres ahead along the road the player is on: start on the edge segment nearest to them
  // that points the way they are heading, then at each junction take the straightest way on.
  function aheadOnRoad(graph, P, dist) {
    const fx = Math.cos(P.heading), fy = Math.sin(P.heading); let best = null;
    for (const e of graph.edges) for (let j = 0; j + 1 < e.pts.length; j++) {
      const [ax, ay] = e.pts[j], [bx, by] = e.pts[j + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
      if ((dx * fx + dy * fy) / L < .6) continue;
      const t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.y - ay) * dy) / (L * L))), d = Math.hypot(ax + dx * t - P.x, ay + dy * t - P.y);
      if (d < 14 && (!best || d < best.d)) best = {e, j, t, d};
    }
    if (!best) return null;
    let {e, j, t} = best, left = dist;
    for (let hops = 0; hops < 12; hops++) {
      for (; j + 1 < e.pts.length; j++, t = 0) {
        const [ax, ay] = e.pts[j], [bx, by] = e.pts[j + 1], L = Math.hypot(bx - ax, by - ay), rest = L * (1 - t);
        if (rest >= left) { const u = t + left / (L || 1); return {e, x: ax + (bx - ax) * u, y: ay + (by - ay) * u, x0: ax, y0: ay, x1: bx, y1: by}; }
        left -= rest;
      }
      const n = e.to; if (!n?.out) return null;
      const [px, py] = e.pts.at(-2), [qx, qy] = e.pts.at(-1), h0 = Math.atan2(qy - py, qx - px);
      let next = null, bt = Infinity;
      for (const o2 of n.out) { if (o2.to === e.from && n.out.length > 1) continue; const [a, b] = [o2.pts[0], o2.pts[1]], turn = Math.abs(Math.atan2(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) - h0), Math.cos(Math.atan2(b[1] - a[1], b[0] - a[0]) - h0))); if (turn < bt) { bt = turn; next = o2; } }
      if (!next || bt > 1.2) return null; e = next; j = 0; t = 0;
    }
    return null;
  }
  function roadblock(P, graph) {
    // Out of view, or far enough ahead that it appears in the haze.
    const spot = [110, 140, 175].map(d => aheadOnRoad(graph, P, d)).find(s => s && (o.hidden(s.x, s.y) || Math.hypot(s.x - P.x, s.y - P.y) > 135) && Math.hypot(s.x - P.x, s.y - P.y) > 70);
    if (!spot) return false;
    const {e, x0, y0, x1, y1} = spot, h = Math.atan2(y1 - y0, x1 - x0), cx = spot.x, cy = spot.y;
    // Enough cruisers, nose to tail across the road and slightly angled, to close every lane (2 on a two-lane
    // street, 3 on a wide avenue); the player's car cannot leave the carriageway, so the road is shut.
    const n = Math.max(2, Math.min(3, Math.ceil(2 * (e.half || 4) / (DIMS.len - .2)))), span = Math.min(2 * (e.half || 4) - 1, n * (DIMS.len - .2));
    for (let k = 0; k < n; k++) {
      const off = -span / 2 + span * (k + .5) / n, x = cx - Math.sin(h) * off, y = cy + Math.cos(h) * off;
      const v = createVehicle('police', x, y, h + Math.PI / 2 + (k % 2 ? .22 : -.22)); v.health = 220;
      const appearance = patrolAppearance(patrolSerial++);
      const mesh = vehicleModel('police', 0x16213a, appearance.variant); o.root.add(mesh);
      cars.push({id: 'cop' + nextId++, v, mesh, appearance, route: [], routeT: 99, crew: 2, mode: 'block', stuckT: 0, unstickT: 0, searchT: 0, goal: null, hiddenT: 0});
    }
    o.toast('Roadblock ahead!', 2500); return true;
  }
  function removeCar(c) { o.root.remove(c.mesh); cars.splice(cars.indexOf(c), 1); }
  function removeOfficer(f) { o.root.remove(f.mesh); f.mesh.traverse(q => q.skeleton?.dispose()); foot.splice(foot.indexOf(f), 1); }
  function clearAll() { for (const c of [...cars]) removeCar(c); for (const f of [...foot]) removeOfficer(f); }

  // Something solid for the player's car (cruisers) and an impact report for the chase.
  // The cruiser's footprint (an oriented box with a small margin), not just a circle at its centre.
  const inBox = (v, x, y, m = .25) => { const dx = x - v.x, dy = y - v.y, c = Math.cos(v.heading), s = Math.sin(v.heading); return Math.abs(dx * c + dy * s) < DIMS.len / 2 + m && Math.abs(-dx * s + dy * c) < DIMS.width / 2 + m; };
  const solidAt = (x, y) => cars.some(c => inBox(c.v, x, y));
  const nearestCar = (x, y, r) => cars.filter(c => Math.hypot(c.v.x - x, c.v.y - y) < r).sort((a, b) => Math.hypot(a.v.x - x, a.v.y - y) - Math.hypot(b.v.x - x, b.v.y - y))[0];
  function hitOfficer(f, strength, fromX, fromY) {
    if (f.state === 'down') return false;
    const dx = f.x - fromX, dy = f.y - fromY, L = Math.hypot(dx, dy) || 1;
    f.state = 'down'; f.downT = Math.min(8, 2.5 + strength * .3); f.vx = dx / L * Math.min(6, strength * .4); f.vy = dy / L * Math.min(6, strength * .4);
    crime('assault_police', f.x, f.y); return true;
  }

  // ---- health, armour, cash
  function hurt(amount, why = '') {
    if (o.godMode || resolving) return;
    if (amount <= 0 || health <= 0) return;
    const soak = Math.min(armor, amount * .6); armor -= soak; health = Math.max(0, health - (amount - soak)); hurtT = 0; flashT = .35;
    if (health <= 0) outcome('outcold', why);
  }
  function outcome(type, why) {
    if (o.godMode || resolving) return;
    const fines = {busted: 60 + lastStars * 45, surrendered: 30 + lastStars * 25, outcold: 85};
    const fee = Math.min(wallet.cash, fines[type] || 0); wallet.adjust(-fee);
    const text = {busted: `BUSTED. Booked, fined $${fee}, and released with a stern look and a pamphlet.`,
      surrendered: `You surrender. Fined $${fee}. The officer compliments your cooperation, sarcastically.`,
      outcold: `Out cold${why === 'fall' ? ' after a nasty fall' : ''}. You wake up at the hospital. Bill: $${fee}.`,
      escaped: 'You lost them. Stars cleared.'}[type];
    if (type === 'escaped') { o.toast(text, 6000); return; }
    // Resolve exactly once. Preserve the scene and the zero-health HUD until the black frame.
    resolving = true;
    const finish = () => {
      if (!resolving) return;
      health = type === 'outcold' ? 100 : Math.max(health, 60); armor = 0; flashT = 0; hurtT = 99;
      wanted.clear('resolved'); clearAll(); siren.update(0, null); resolving = false;
    };
    if (!o.endChase?.(type, fee, finish)) { finish(); o.toast(text, 6000); }

  }
  const addCash = n => wallet.adjust(n);

  // ---- movement of officers on foot
  function moveTo(f, tx, ty, speed, dt) {
    const d = Math.hypot(tx - f.x, ty - f.y); if (d < .05) { f.speed = 0; return d; }
    let gx = tx, gy = ty;
    if (!o.nav.clear(f.x, f.y, tx, ty)) {
      if ((f.pathT -= dt) <= 0 || !f.path?.length) { f.pathT = 1; const r = o.nav.path(f.x, f.y, tx, ty); f.path = r?.points || r || null; }
      while (f.path?.length && Math.hypot(f.path[0].x - f.x, f.path[0].y - f.y) < .6) f.path.shift();
      if (f.path?.length) { gx = f.path[0].x; gy = f.path[0].y; }
    } else f.path = null;
    const L = Math.hypot(gx - f.x, gy - f.y) || 1, step = Math.min(L, speed * dt), nx = f.x + (gx - f.x) / L * step, ny = f.y + (gy - f.y) / L * step;
    if (!o.walkBlocked(nx, ny)) { f.x = nx; f.y = ny; } else if (!o.walkBlocked(nx, f.y)) f.x = nx; else if (!o.walkBlocked(f.x, ny)) f.y = ny;
    const want = Math.atan2(gy - f.y, gx - f.x); f.heading += Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading)) * Math.min(1, dt * 10);
    f.speed = step / dt; return d;
  }

  const api = {
    get sirens() { return wanted.stars ? cars.filter(c => c.mode !== 'leave').map(c => ({x: c.v.x, y: c.v.y})) : []; },
    wanted, cars, foot, crime, silenced, hurt, hitOfficer, solidAt, nearestCar, addCash, sees, clearAll, aheadOnRoad, roadblock,
    get health() { return health; }, set health(v) { health = Math.max(0, Math.min(100, v)); },
    get armor() { return armor; }, set armor(v) { armor = Math.max(0, Math.min(100, v)); },
    get cash() { return wallet.cash; },
    get wardrobe(){return wallet.state.wardrobe;},chooseWardrobe:id=>wallet.chooseWardrobe(id),
    claimReward: (id,amount) => wallet.claimReward(id,amount),
    hasPersonal: id => wallet.hasPersonal(id), unlockPersonal: (id,price) => wallet.unlockPersonal(id,price),
    spendPersonal: price => wallet.spend(price), refundPersonal: price => wallet.refund(price),
    update(dt) {
      if (resolving) return; // hold the pursuing units in the failure shot, no duplicate charges
      const P = o.player(), stars = wanted.stars, graph = o.graph();
      if (stars) lastStars = stars;
      // Regenerate slowly up to 60 after 8 s without damage.
      hurtT += dt; flashT = Math.max(0, flashT - dt); if (hurtT > 8 && health < 60 && health > 0) health = Math.min(60, health + dt * 2);
      // Spawn cars and officers for the star level (cars only on a graph we know).
      if (stars && cars.filter(c => c.mode !== 'wrecked' && c.mode !== 'block').length < UNITS[stars] && cars.length < UNITS[stars] + 4 && graph.edges.length) spawnCar(P);
      if (stars >= 4 && P.driving && P.speed > 8 && (blockT -= dt) <= 0) blockT = !cars.some(c => c.mode === 'block') && roadblock(P, graph) ? 25 : 2;
      if (stars >= 2 && foot.filter(f => !f.car).length < FOOT[stars] && !P.driving && Math.random() < dt * .5) {
        const spot = o.traffic.pickSpot(P, 35, 70); if (spot) { const e = spot.e, i = Math.min(e.pts.length - 1, 1), x = e.pts[i][0], y = e.pts[i][1]; if (o.hidden(x, y)) spawnOfficer(x, y); }
      }
      // Who can see the player right now.
      let seen = false, nearest = Infinity;
      for (const c of cars) { c.sees = sees(c.v, P, sightRange(55, P)); seen ||= c.sees; if (P.driving) nearest = Math.min(nearest, dist(c.v, P) - 1.5 + (c.v.vx > 1.5 ? 99 : 0)); }
      for (const f of foot) { if (f.state === 'down' || f.state === 'getup') { f.sees = false; continue; } f.sees = sees(f, P, sightRange(32, P)); seen ||= f.sees; nearest = Math.min(nearest, dist(f, P)); }
      const before = wanted.stars;
      wanted.update(dt, {player: P, seen, nearestCop: nearest, handsUp: P.handsUp});
      for (const ev of wanted.events.splice(0)) {
        if (ev.type === 'reported') o.toast(`${ev.text}${ev.up ? ' · ' + '★'.repeat(ev.stars) : ''}`, 3500);
        if (ev.type === 'escalated') o.toast('They are calling in more units. ' + '★'.repeat(ev.stars), 3500);
        if (ev.type === 'escaped') outcome('escaped');
        if (ev.type === 'busted' || ev.type === 'surrendered') { lastStars = ev.stars; outcome(ev.type); }
      }
      if (resolving) return;
      if (before && !wanted.stars) for (const c of cars) c.mode = 'leave';
      // Cruisers.
      const target = wanted.seen || !wanted.lastSeen ? P : wanted.lastSeen;
      for (const c of [...cars]) {
        const v = c.v, dP = dist(v, P);
        if (c.mode === 'block') { // parked across the road; cleared once far behind or when the chase ends
          c.hiddenT = o.hidden(v.x, v.y) ? c.hiddenT + dt : 0;
          if ((dP > 220 || !wanted.stars) && c.hiddenT > 1) { removeCar(c); continue; }
          if (!P.driving && dP < 25 && c.crew) { const f = spawnOfficer(v.x + 2, v.y, c); if (f) c.crew--; }
        }
        if (c.mode !== 'wrecked' && c.mode !== 'block' && (c.mode === 'leave' || !wanted.stars)) { // drive off and vanish once out of view
          c.mode = 'leave'; c.hiddenT = o.hidden(v.x, v.y) ? c.hiddenT + dt : 0;
          if (c.hiddenT > 2 || dP > 300) { removeCar(c); continue; }
        }
        if (v.health <= 0 && c.mode !== 'wrecked') { // wrecked: the crew bails out and carries on on foot
          c.mode = 'wrecked'; v.engine = false;
          while (c.crew > 0) { spawnOfficer(v.x + Math.cos(v.heading + c.crew * Math.PI) * 1.8, v.y + Math.sin(v.heading + c.crew * Math.PI) * 1.8, null, c.appearance.agency); c.crew--; }
        }
        if (c.mode === 'wrecked') { c.hiddenT = o.hidden(v.x, v.y) ? c.hiddenT + dt : 0; if (c.hiddenT > 3 && dP > 60) { removeCar(c); continue; } }
        let goal;
        if (c.mode === 'leave') goal = c.goal ||= {x: v.x + Math.cos(v.heading) * 400, y: v.y + Math.sin(v.heading) * 400};
        else if (wanted.seen) goal = P;
        else { // search: drive to random points inside the search circle
          if ((c.searchT -= dt) <= 0 || !c.goal || dist(v, c.goal) < 12) { c.searchT = 9; const a = Math.random() * Math.PI * 2, r = Math.random() * wanted.searchR; c.goal = {x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r}; }
          goal = c.goal;
        }
        if ((c.routeT -= dt) <= 0) { c.routeT = 1.5; c.route = roadRoute(graph, v, goal, 1500); }
        let inp;
        const direct = c.mode !== 'leave' && c.sees && dP < 35;
        if (c.mode === 'parked' || c.mode === 'wrecked' || c.mode === 'block') inp = {handbrake: true};
        else if (c.unstickT > 0) { c.unstickT -= dt; inp = c.unstickFwd ? {throttle: .7, steer: c.unstickSteer} : {brake: .9, steer: c.unstickSteer}; }
        else if (direct) inp = pursue(v, P, 18 + wanted.stars * 2, P.driving ? (wanted.stars >= 3 ? 0 : 5) : 7, dt);
        else { const t = routeTarget(c.route, v, 7 + Math.abs(v.vx) * .55) || goal; c.tgt = t; inp = pursue(v, t, c.mode === 'leave' ? 12 : 14 + wanted.stars * 2.5, t.end && c.mode !== 'leave' ? (P.driving ? 3 : 6) : 0, dt); }
        const solid = (x, y) => {
          // Cruisers may mount kerbs, sidewalks and plazas in a chase (not buildings, deep water or unloaded ground).
          const why = !o.loaded(x, y) ? 'unloaded' : o.colliderHit(x, y, o.groundAt(x, y) + .6) ? 'collider' : (!o.roadAt(x, y) && o.walkBlocked(x, y)) ? 'offroad'
            : o.traffic.cars.some(t => Math.hypot(t.x - x, t.y - y) < 1.5) ? 'traffic' : (P.driving && Math.hypot(o.car.x - x, o.car.y - y) < 1.8) ? 'player' : cars.some(q => q !== c && Math.hypot(q.v.x - x, q.v.y - y) < 1.6) ? 'police' : '';
          if (why) { c.blocked = why; c.blockAt = [x, y]; } return !!why;
        };
        // Something in the way a few metres ahead (a parked car, a stopped car, a post): steer to the free side.
        if (c.mode !== 'parked' && !direct && (inp.throttle || 0) > 0 && !(c.unstickT > 0)) {
          const fx = Math.cos(v.heading), fy = Math.sin(v.heading), ah = 3.2 + Math.abs(v.vx) * .35, cx = v.x + fx * ah, cy = v.y + fy * ah;
          if (solid(cx, cy) || solid(cx - fy * .9, cy + fx * .9) || solid(cx + fy * .9, cy - fx * .9)) {
            const L = !solid(cx - fy * 2.2, cy + fx * 2.2) && !solid(v.x - fy * 2.2 + fx * 1.5, v.y + fx * 2.2 + fy * 1.5), R = !solid(cx + fy * 2.2, cy - fx * 2.2) && !solid(v.x + fy * 2.2 + fx * 1.5, v.y - fx * 2.2 + fy * 1.5);
            if (L && (!R || inp.steer >= 0)) inp = {...inp, steer: Math.min(1, (inp.steer || 0) + .9)}; else if (R) inp = {...inp, steer: Math.max(-1, (inp.steer || 0) - .9)};
            else inp = {...inp, throttle: Math.min(inp.throttle, .3)};
          }
        }
        const {impact} = stepVehicle(v, inp, dt, solid, DIMS); c.dbg = {inp, impact, direct};
        // Stuck against something: back up and swing the nose.
        // Stuck (pushing forward into something, or reversing into a kerb): do the opposite for a moment.
        const pushing = c.unstickT <= 0 && ((inp.throttle || 0) > .2 || (v._rev && (inp.brake || 0) > .5));
        if (pushing && Math.abs(v.vx) < .5) c.stuckT += dt; else c.stuckT = 0;
        if (c.stuckT > 1.6) { c.stuckT = 0; c.unstickFwd = !!v._rev; c.unstickT = c.unstickFwd ? 1.2 : 1.4; c.unstickSteer = c.unstickFwd ? -(inp.steer || 1) : -(inp.steer || 1); v._rev = false; v._revBlock = 2.5; }
        // Contact with the player's car: a nudge, some damage, a jolt.
        if (impact > 2 && P.driving && Math.hypot(o.car.x - v.x, o.car.y - v.y) < 5.5) { o.car.health = Math.max(0, o.car.health - impact * .6); o.onRammed?.(impact); }
        // Hitting someone on foot.
        const sp = Math.abs(v.vx);
        if (sp > 3) {
          const fx = Math.cos(v.heading), fy = Math.sin(v.heading), inside = q => { const dx = q.x - v.x, dy = q.y - v.y, f = dx * fx + dy * fy, s = -dx * fy + dy * fx; return Math.abs(f) < DIMS.len / 2 + .3 && Math.abs(s) < DIMS.width / 2 + .3; };
          if (!P.driving && !P.down && inside(P) && Math.abs(P.z-o.groundAt(v.x,v.y))<1.65) { const hit=vehicleImpactVector({x:fx*v.vx,y:fy*v.vx},P,v,P);if(hit&&o.knockPlayer(v.x,v.y,hit.speed,{x:hit.x,y:.7,z:-hit.y}))hurt(hit.speed*2.2,'car'); }
          for (const p of o.traffic.peds) if (p.state !== 'down' && inside(p)) o.traffic.knock(p, v.x, v.y, sp);
        }
        // Close to a player on foot: stop and get out.
        if (c.crew && !P.driving && sp < 2.5 && c.mode !== 'leave' && c.mode !== 'block' && (dP < 16 || dP < 30 && c.sees && c.stuckT > .5)) {
          for (const side of [1, -1]) { const f = spawnOfficer(v.x + Math.cos(v.heading + side * Math.PI / 2) * 1.6, v.y + Math.sin(v.heading + side * Math.PI / 2) * 1.6, c); if (f) c.crew--; }
          c.mode = 'parked';
        }
        if (c.mode === 'parked' && P.driving) c.mode = 'chase';
        if (c.mode === 'block' && v.health <= 0) c.mode = 'wrecked';
        // Draw: body, light bar flashing (alternating), wheels.
        c.mesh.position.copy(o.V3(v.x, v.y, o.rideZ ? o.rideZ(v) : o.groundAt(v.x, v.y))); c.mesh.rotation.y = v.heading + Math.PI / 2;
        const lb = c.mesh.userData.lightbar, on = wanted.stars > 0 && c.mode !== 'leave', ph = Math.floor(performance.now() / 140) % 4;
        if (lb) { for (const m of lb.red) m.emissiveIntensity = on && (ph === 0 || ph === 1) ? 4 : .2; for (const m of lb.blue) m.emissiveIntensity = on && (ph === 2 || ph === 3) ? 4 : .2; }
        for (const w of c.mesh.userData.wheels || []) w.rotation.x += v.vx * dt / KINDS.police.wheelR;
      }
      // Officers on foot.
      for (const f of [...foot]) {
        const dP = dist(f, P);
        if (f.state === 'down') { f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt; f.vx *= Math.exp(-5 * dt); f.vy *= Math.exp(-5 * dt); if ((f.downT -= dt) <= 0) { f.state = 'getup'; f.getT = 1.3; } }
        else if (f.state === 'getup') { if ((f.getT -= dt) <= 0) f.state = 'chase'; f.speed = 0; }
        else if (!wanted.stars) { // back to the car, or walk off
          const c = f.car && cars.includes(f.car) ? f.car : null;
          if (c) { if (moveTo(f, c.v.x, c.v.y, 1.6, dt) < 2) { c.crew++; removeOfficer(f); continue; } }
          else { f.hiddenT = o.hidden(f.x, f.y) ? f.hiddenT + dt : 0; moveTo(f, f.x + Math.cos(f.heading) * 5, f.y + Math.sin(f.heading) * 5, 1.4, dt); if (f.hiddenT > 1.5 || dP > 150) { removeOfficer(f); continue; } }
        } else {
          const goal = f.sees || dP < 6 ? P : wanted.lastSeen || P, run = P.handsUp ? (dP > 2 ? 1.6 : 0) : f.sees ? (dP > 3 ? 5.4 : 3) : 2.4;
          moveTo(f, goal.x, goal.y, P.driving ? Math.min(run, 4.2) : run, dt);
          // Tackle: in reach for a moment while the player is on foot and moving (or simply there).
          if (!P.driving && !P.down && !P.handsUp && dP < 1.25) { f.reachT += dt; if (f.reachT > .45) { f.reachT = -1.2; o.knockPlayer(f.x, f.y, 6); hurt(6, 'tackle'); o.toast('Tackled!', 1500); } }
          else f.reachT = Math.min(f.reachT, 0) + (f.reachT < 0 ? dt : 0);
          if (dP > 220) { removeOfficer(f); continue; }
        }
        f.mesh.visible = dP < 140; f.mesh.position.copy(o.V3(f.x, f.y, o.walkGroundAt(f.x, f.y))); f.mesh.rotation.y = f.heading - Math.PI / 2;
        if (dP < 80) f.mesh.userData.anim?.update(dt, {speed: f.state === 'chase' || !wanted.stars ? f.speed : 0, grounded: true, vz: 0, heading: f.heading,
          action: f.state === 'down' ? 'knockdown' : f.state === 'getup' ? 'getup' : null, actionT: 1.3 - (f.getT || 0)});
      }
      // Siren from the nearest running cruiser, relative to the camera.
      const loud = wanted.stars ? cars.filter(c => c.mode !== 'leave').sort((a, b) => dist(a.v, P) - dist(b.v, P))[0] : null;
      if (loud && o.camera) {
        const cp = o.camera.position, fwd = new THREE.Vector3(); o.camera.getWorldDirection(fwd);
        const dx = loud.v.x - cp.x, dy = loud.v.y + cp.z, fy = Math.hypot(fwd.x, fwd.z) || 1, ax = fwd.x / fy, ay = -fwd.z / fy;
        siren.update(dt, {x: dx * ay - dy * ax, y: dx * ax + dy * ay});
      } else siren.update(dt, null);
    },
    // HUD markup (health, armour, cash); the wanted row is rendered independently.
    hud() {
      const {percent,color}=healthHUD(health), balance=Number(wallet.cash);
      return `<div class="v-health"><div class="v-bar" role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i style="width:${percent}%;background:${color}"></i></div><span class="v-percent">${percent}%</span></div>` +
        `<div class="v-row"><span class="v-cash" aria-label="Cash balance">$${(Number.isFinite(balance)?balance:0).toLocaleString('en-US',{maximumFractionDigits:2})}</span></div>` +
        (armor > 0 ? `<div class="v-armor"><div class="v-bar" role="meter" aria-label="Armor" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(armor)}"><i style="width:${armor.toFixed(0)}%;background:#3e8ed0"></i></div></div>` : '');
    },
    get flash() { return flashT; },
    drawMap(g, toScreen, scale) {
      if (!wanted.stars) return;
      if (!wanted.seen && wanted.lastSeen) { const [x, y] = toScreen([wanted.lastSeen.x, wanted.lastSeen.y]); g.beginPath(); g.arc(x, y, wanted.searchR * scale, 0, Math.PI * 2); g.fillStyle = Math.floor(performance.now() / 500) % 2 ? 'rgba(229,72,77,.18)' : 'rgba(62,142,208,.18)'; g.fill(); g.strokeStyle = 'rgba(229,72,77,.7)'; g.stroke(); }
      const ph = Math.floor(performance.now() / 250) % 2;
      for (const c of cars) { const [x, y] = toScreen([c.v.x, c.v.y]); g.fillStyle = ph ? '#e5484d' : '#3e8ed0'; g.fillRect(x - 3, y - 3, 6, 6); }
      for (const f of foot) { const [x, y] = toScreen([f.x, f.y]); g.fillStyle = '#3e8ed0'; g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill(); }
    },
  };
  return api;
}
