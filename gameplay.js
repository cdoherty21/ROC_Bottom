import {personaFor, paceFor, PERSONAS} from './world_sim.js';
// ROC Bottom gameplay rules for the browser build: Ringo the companion cat, missions, the drivable car,
// traffic, pedestrians and the weapon wheel. Pure logic: no three.js, no DOM, no network. Positions are game
// metres (x east, y north). Mission and spot data live in shared_world/gameplay_liberty_pole.json so another
// renderer (Unreal) can reuse the same rules and data. Storage is any {getItem,setItem} (localStorage in game).

// ---------------------------------------------------------------------------
// Navigation: grid A* over a walkability callback, with line-of-sight smoothing.

export class Nav {
  constructor(blocked, {cell = 1, margin = 24, maxNodes = 14000} = {}) {
    this.blocked = blocked; this.cell = cell; this.margin = margin; this.maxNodes = maxNodes;
  }
  walkable(x, y) { return !this.blocked(x, y); }
  nearestWalkable(x, y, maxR = 14) {
    if (this.walkable(x, y)) return {x, y};
    for (let r = .5; r <= maxR; r += .5) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (this.walkable(px, py)) return {x: px, y: py};
    }
    return null;
  }
  clear(ax, ay, bx, by, step = .4) {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / step));
    for (let i = 1; i <= n; i++) if (!this.walkable(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
    return true;
  }
  // Returns [{x,y}, ...] from start to goal (start excluded), or null when there is no walkable route.
  path(ax, ay, bx, by) {
    if (this.clear(ax, ay, bx, by)) return [{x: bx, y: by}];
    const c = this.cell, m = this.margin;
    const x0 = Math.floor((Math.min(ax, bx) - m) / c), y0 = Math.floor((Math.min(ay, by) - m) / c);
    const W = Math.ceil((Math.max(ax, bx) + m) / c) - x0 + 1, H = Math.ceil((Math.max(ay, by) + m) / c) - y0 + 1;
    const cache = new Map(), free = (i, j) => {
      if (i < 0 || j < 0 || i >= W || j >= H) return false;
      const k = j * W + i; let v = cache.get(k);
      if (v === undefined) { v = this.walkable((x0 + i + .5) * c, (y0 + j + .5) * c); cache.set(k, v); }
      return v;
    };
    const si = Math.floor(ax / c) - x0, sj = Math.floor(ay / c) - y0, gi = Math.floor(bx / c) - x0, gj = Math.floor(by / c) - y0;
    if (!free(gi, gj)) return null;
    const g = new Map([[sj * W + si, 0]]), from = new Map(), open = [[0, si, sj]], done = new Set();
    const h = (i, j) => { const dx = Math.abs(i - gi), dy = Math.abs(j - gj); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    let found = false;
    while (open.length && done.size < this.maxNodes) {
      // Small binary heap keyed on f.
      const top = open[0], last = open.pop();
      if (open.length) { open[0] = last; for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let s = i; if (l < open.length && open[l][0] < open[s][0]) s = l; if (r < open.length && open[r][0] < open[s][0]) s = r; if (s === i) break; [open[i], open[s]] = [open[s], open[i]]; i = s; } }
      const [, i, j] = top, k = j * W + i;
      if (done.has(k)) continue; done.add(k);
      if (i === gi && j === gj) { found = true; break; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (!free(ni, nj) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue; // no corner cutting
        const nk = nj * W + ni, ng = g.get(k) + (di && dj ? 1.414 : 1);
        if (ng < (g.get(nk) ?? Infinity)) {
          g.set(nk, ng); from.set(nk, k);
          open.push([ng + h(ni, nj), ni, nj]);
          for (let q = open.length - 1; q > 0;) { const p = (q - 1) >> 1; if (open[p][0] <= open[q][0]) break; [open[p], open[q]] = [open[q], open[p]]; q = p; }
        }
      }
    }
    if (!found) return null;
    const cells = []; for (let k = gj * W + gi; k !== undefined && k !== sj * W + si; k = from.get(k)) cells.push(k);
    const pts = cells.reverse().map(k => ({x: (x0 + k % W + .5) * c, y: (y0 + Math.floor(k / W) + .5) * c}));
    pts[pts.length - 1] = {x: bx, y: by};
    // Line-of-sight smoothing: skip waypoints that can be seen past.
    const out = []; let px = ax, py = ay;
    for (let i = 0; i < pts.length;) {
      let j = pts.length - 1; while (j > i && !this.clear(px, py, pts[j].x, pts[j].y)) j--;
      out.push(pts[j]); px = pts[j].x; py = pts[j].y; i = j + 1;
    }
    return out;
  }
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const load = (store, key, fallback) => { try { const v = JSON.parse(store?.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; } };
const save = (store, key, v) => { try { store?.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ } };

// ---------------------------------------------------------------------------
// Ringo: follow, stay, come here, scout, fetch, distract, riding in the car.

export const RINGO = {id: 'roc.companion.ringo', walk: 1.5, trot: 4.4, sprint: 7.6, gap: 1.7, catchUp: 38, prefKey: 'roc.ringo.v1'};
export const STATUS = {follow: 'following you', stay: 'staying put', come: 'coming to you', scout: 'scouting', fetch: 'fetching',
  distract: 'making a distraction', riding: 'riding in the car', unreachable: "can't find a way there"};

export class Companion {
  constructor(store, start = {x: 0, y: 0}) {
    this.store = store; this.x = start.x; this.y = start.y; this.heading = 0; this.speed = 0;
    const pref = load(store, RINGO.prefKey, {});
    this.mode = pref.mode === 'stay' ? 'stay' : 'follow';
    this.anim = 'idle'; this.idle = 0; this.path = null; this.goal = null; this.task = null; this.carrying = null;
    this.events = []; this.stuck = 0; this.lastProgress = 0; this.replans = 0; this.wait = 0; this.message = '';
  }
  get status() { return this.task?.failed ? STATUS.unreachable : STATUS[this.mode] || this.mode; }
  emit(type, extra = {}) { this.events.push({type, mode: this.mode, ...extra}); }
  // Commands from the companion menu. Returns {ok, message}; every command cancels the current task.
  command(cmd, arg = null, w = null) {
    this.path = null; this.goal = null; this.replans = 0; this.stuck = 0; this.wait = 0; this.lastProgress = 0;
    if (this.mode === 'riding' && cmd !== 'exitCar') return {ok: false, message: 'Ringo is riding in the car.'};
    if (cmd === 'follow' || cmd === 'stay') {
      if (this.task?.kind === 'fetch' && this.carrying) this.emit('dropped', {item: this.carrying});
      this.carrying = null; this.task = null; this.mode = cmd; save(this.store, RINGO.prefKey, {mode: cmd});
      return {ok: true, message: cmd === 'stay' ? 'Ringo sits. Ringo stays. (For now.)' : 'Ringo trots after you.'};
    }
    if (cmd === 'come' || cmd === 'cancel') { this.task = null; this.carrying = null; this.mode = 'come'; save(this.store, RINGO.prefKey, {mode: 'follow'}); return {ok: true, message: 'Ringo! Here, Ringo!'}; }
    if (['scout', 'fetch', 'distract'].includes(cmd)) {
      if (!arg) return {ok: false, message: cmd === 'fetch' ? 'Nothing to fetch nearby.' : cmd === 'distract' ? 'No good spot for a distraction nearby.' : 'Nowhere marked to scout.'};
      this.mode = cmd; this.task = {kind: cmd, target: arg, stage: 'go'}; this.anim = 'trot';
      if (w?.nav) { // check the route up front so an unreachable target is reported at once
        const p = w.nav.path(this.x, this.y, arg.x, arg.y);
        if (!p) return this.fail();
        this.path = p; this.goal = {x: arg.x, y: arg.y};
      }
      return {ok: true, message: {scout: 'Ringo pads off to have a look.', fetch: 'Ringo goes to get it.', distract: 'Ringo has a plan. It involves a can.'}[cmd]};
    }
    return {ok: false, message: 'Unknown command'};
  }
  fail() {
    const t = this.task; this.task = {...(t || {}), failed: true}; this.mode = 'follow'; this.path = null;
    this.emit('unreachable', {target: t?.target}); this.failTime = 3;
    return {ok: false, message: "Ringo can't find a way there."};
  }
  enterCar() { this.saved = this.mode === 'riding' ? this.saved : this.mode; this.mode = 'riding'; this.path = null; this.task = null; this.carrying = null; this.emit('boarded'); }
  exitCar(car, nav) {
    // Hop out on the kerb side if there is room, otherwise wherever is walkable next to the car.
    const side = [car.x + Math.cos(car.heading + Math.PI / 2) * 2.2, car.y + Math.sin(car.heading + Math.PI / 2) * 2.2];
    const p = nav?.nearestWalkable(side[0], side[1], 10) || {x: car.x, y: car.y};
    this.x = p.x; this.y = p.y; this.mode = this.saved === 'stay' ? 'stay' : 'follow'; this.emit('exited');
  }
  // w = {player:{x,y,heading,speed,inCar}, nav, viewer:{x,y,dirX,dirY} (camera, for out-of-view catch-up)}
  update(dt, w) {
    const P = w.player;
    if (this.failTime > 0 && (this.failTime -= dt) <= 0 && this.task?.failed) this.task = null;
    if (this.mode === 'riding') { this.x = P.x; this.y = P.y; this.anim = 'sit'; return; }
    const d = dist(this, P);
    let goal = null, speed = RINGO.walk;
    if (this.mode === 'follow' || this.mode === 'come') {
      if (d > RINGO.catchUp) { this.catchUp(w); return; }
      const come = this.mode === 'come', near = come ? 1.6 : RINGO.gap + .8, gap = come ? 1.0 : RINGO.gap;
      if (d > near) {
        const side = P.heading + Math.PI * .8; // beside and slightly behind, out of the camera's line
        goal = {x: P.x + Math.cos(side) * gap, y: P.y + Math.sin(side) * gap};
        if (!w.nav.walkable(goal.x, goal.y)) goal = w.nav.nearestWalkable(goal.x, goal.y, 4) || {x: P.x, y: P.y};
        speed = d > 12 ? RINGO.sprint : d > 4 || P.speed > 3 ? RINGO.trot : RINGO.walk;
      } else if (this.mode === 'come') { this.mode = 'follow'; this.emit('arrived', {task: 'come'}); }
    } else if (this.task && !this.task.failed) {
      const t = this.task, back = t.stage === 'back';
      goal = back ? {x: P.x, y: P.y} : t.target; speed = RINGO.trot;
      if (dist(this, goal) < (back ? 1.8 : 1.2)) {
        if (t.kind === 'fetch' && !back) { this.carrying = t.target.id; t.stage = 'back'; this.path = null; this.emit('picked', {item: t.target.id}); }
        else if (t.kind === 'fetch') { const item = this.carrying; this.carrying = null; this.task = null; this.mode = 'follow'; this.emit('delivered', {item}); }
        else if (t.stage === 'go') { t.stage = 'act'; this.wait = t.kind === 'distract' ? 2.2 : 1.6; this.emit(t.kind === 'scout' ? 'scouted' : 'distracted', {target: t.target}); }
        goal = null;
      }
      if (t.stage === 'act') { goal = null; this.anim = t.kind === 'distract' ? 'swat' : 'sit'; if ((this.wait -= dt) <= 0) { this.task = null; this.mode = 'follow'; } }
    }
    if (!goal) {
      this.speed = 0; this.path = null;
      if (this.task?.stage === 'act') return;
      this.idle += dt;
      // Sit when you stand still; a paw lick now and then.
      this.anim = this.mode === 'stay' || this.idle > 2.5 ? (this.idle > 6 && (this.idle % 7) < 2.4 ? 'lick' : 'sit') : 'idle';
      if (this.mode !== 'stay' && this.mode !== 'riding') this.heading += wrap(Math.atan2(P.y - this.y, P.x - this.x) - this.heading) * Math.min(1, dt * 2);
      return;
    }
    this.idle = 0;
    // Replan only when there is no route, the goal moved away from the route's end, or progress stalled.
    const end = this.path?.at(-1);
    if (!this.path || !end || dist(end, goal) > 2.5) {
      this.path = w.nav.path(this.x, this.y, goal.x, goal.y);
      this.replans++; this.lastProgress = 0;
      if (!this.path) {
        if (this.task) { this.fail(); return; }
        this.catchUp(w); return;
      }
    }
    const next = this.path[0];
    if (!next) { this.path = null; return; }
    const dx = next.x - this.x, dy = next.y - this.y, L = Math.hypot(dx, dy);
    this.speed += (speed - this.speed) * Math.min(1, dt * 5);
    const step = Math.min(L, this.speed * dt);
    if (L < .25) { this.path.shift(); if (!this.path.length) this.path = null; }
    else {
      const nx = this.x + dx / L * step, ny = this.y + dy / L * step;
      if (w.nav.walkable(nx, ny)) { this.x = nx; this.y = ny; } else this.path = null; // something moved in the way
      this.heading += wrap(Math.atan2(dy, dx) - this.heading) * Math.min(1, dt * 10);
    }
    this.anim = this.speed > 5.5 ? 'sprint' : this.speed > 2.4 ? 'trot' : 'walk';
    // Stuck: no progress along the route for 3 s (route length, so walking around a wall is progress).
    let gd = 0, q = this; for (const p of this.path || [goal]) { gd += dist(q, p); q = p; }
    if (gd < this.lastProgress - .3 || this.lastProgress === 0) { this.lastProgress = gd; this.stuck = 0; }
    else if ((this.stuck += dt) > 3) {
      this.stuck = 0; this.lastProgress = 0; this.path = null;
      if (this.mode === 'follow' || this.mode === 'come') this.catchUp(w); else this.fail();
    }
  }
  // Stranded: reappear near the player where the camera is not looking (or right beside them if nowhere is hidden).
  catchUp(w) {
    const P = w.player, v = w.viewer, cand = [];
    for (const r of [3, 4.5, 6]) for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r;
      if (!w.nav.walkable(x, y)) continue;
      const hidden = v ? (x - v.x) * v.dirX + (y - v.y) * v.dirY < 0 : true;
      cand.push({x, y, score: (hidden ? 0 : 100) + r});
    }
    cand.sort((a, b) => a.score - b.score);
    const p = cand[0] || w.nav.nearestWalkable(P.x, P.y, 8) || P;
    this.x = p.x; this.y = p.y; this.path = null; this.stuck = 0; this.lastProgress = 0;
    if (this.mode === 'come') this.mode = 'follow';
    this.emit('caughtUp', {hidden: !!cand[0] && cand[0].score < 100});
  }
}

// ---------------------------------------------------------------------------
// Missions. Progress and rewards are saved; a reward is granted once, ever, even across reloads.

export const MISSION_KEY = 'roc.missions.v1';
export class Missions {
  constructor(data, store) {
    this.data = data; this.store = store;
    const s = load(store, MISSION_KEY, {});
    this.state = {whitehot: s.whitehot || {stage: 'available'}, plate: s.plate || {stage: 'available', best: null, deliveries: 0},
      rewards: Array.isArray(s.rewards) ? s.rewards : [], collected: Array.isArray(s.collected) ? s.collected : []};
    this.log = [];
  }
  save() { save(this.store, MISSION_KEY, this.state); }
  award(id, text) {
    if (this.state.rewards.includes(id)) return false;
    this.state.rewards.push(id); this.save(); this.log.push({type: 'reward', id, text}); return true;
  }
  get wh() { return this.state.whitehot; }
  // The mission's current objective text and marker (for the HUD and the map).
  objective() {
    const m = this.data.missions.whitehot, s = this.wh.stage, p = this.state.plate;
    if (p.stage === 'carrying') return {id: 'plate', text: m && this.data.missions.plate.objectives.deliver, marker: this.data.spots.plate_dropoff};
    if (s === 'scout') return {id: 'whitehot', text: m.objectives.scout, marker: this.data.spots.scout_point};
    if (s === 'fetch') return {id: 'whitehot', text: m.objectives.fetch, marker: this.data.spots.token};
    if (s === 'return') return {id: 'whitehot', text: m.objectives.return, marker: this.data.spots.stand};
    return null;
  }
  startWhitehot() {
    if (this.wh.stage !== 'available') return false;
    this.wh.stage = 'scout'; this.save(); this.log.push({type: 'start', id: 'whitehot'}); return true;
  }
  // Ringo events drive the white-hot mission; returns lines to show the player.
  onCompanion(ev) {
    const out = [], spots = this.data.spots, m = this.data.missions.whitehot;
    if (ev.type === 'scouted' && this.wh.stage === 'scout' && dist(ev.target, spots.scout_point) < 6) {
      this.wh.stage = 'fetch'; this.wh.clue = true; this.save(); out.push(...m.lines.clue);
    }
    if (ev.type === 'delivered') {
      if (ev.item === 'token' && this.wh.stage === 'fetch') { this.wh.stage = 'return'; this.wh.token = true; this.save(); out.push(...m.lines.delivered); }
      else if (ev.item !== 'token' && !this.state.collected.includes(ev.item)) {
        this.state.collected.push(ev.item); this.save();
        const c = this.data.collectibles.find(c => c.id === ev.item); if (c) out.push(c.found);
      }
    }
    if (ev.type === 'dropped' && ev.item === 'token') out.push('Ringo drops the token where it was. Send him again.');
    return out;
  }
  // Is a collectible still out in the world? (picked up = gone; the token only while the mission wants it)
  available(id) {
    if (id === 'token') return this.wh.stage === 'fetch';
    return !this.state.collected.includes(id);
  }
  // Talking to the stand: start, or finish with the payoff.
  atStand() {
    const m = this.data.missions.whitehot;
    if (this.wh.stage === 'available') { this.startWhitehot(); return m.lines.start; }
    if (this.wh.stage === 'return') {
      this.wh.stage = 'done'; this.save();
      const first = this.award('whitehot-token', m.reward);
      return [...m.lines.payoff, first ? 'Reward: ' + m.reward : '(You already have the reward.)'];
    }
    if (this.wh.stage === 'done') return m.lines.after;
    return [this.objective()?.text || ''];
  }
  // Plate Runner: pick up a hot plate, deliver it across downtown before it goes cold.
  pickUpPlate(now) {
    const p = this.state.plate; if (p.stage === 'carrying') return null;
    Object.assign(p, {stage: 'carrying', started: now, heat: 100}); this.save(); return this.data.missions.plate.lines.start;
  }
  tickPlate(dt, player) {
    const p = this.state.plate, def = this.data.missions.plate; if (p.stage !== 'carrying') return null;
    p.heat = Math.max(0, p.heat - dt * 100 / def.seconds);
    if (dist(player, this.data.spots.plate_dropoff) < def.radius) {
      const time = +(def.seconds * (100 - p.heat) / 100).toFixed(1);
      p.stage = 'available'; p.deliveries++; p.best = p.best == null ? time : Math.min(p.best, time); this.save();
      const tip = p.heat > 66 ? def.tips[0] : p.heat > 33 ? def.tips[1] : def.tips[2];
      const first = this.award('plate-runner', def.reward);
      return {done: true, lines: [...def.lines.delivered, tip, `Time ${time} s · best ${p.best} s`, ...(first ? ['Reward: ' + def.reward] : [])]};
    }
    if (p.heat <= 0) { p.stage = 'available'; this.save(); return {done: false, lines: def.lines.cold}; }
    return null;
  }
}

// ---------------------------------------------------------------------------
// The car: arcade handling (throttle, brake, reverse, handbrake), solid kerbs and buildings.

export const CAR = {length: 4.3, width: 1.9, wheelbase: 2.6, maxSpeed: 19, maxReverse: 6, accel: 6.5, brake: 14, drag: .35, roll: 1.2, maxSteer: .6};
export function carCorners(c, pad = 0) {
  const hl = CAR.length / 2 + pad, hw = CAR.width / 2 + pad, cs = Math.cos(c.heading), sn = Math.sin(c.heading);
  return [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw], [hl, 0], [-hl, 0], [0, hw], [0, -hw]].map(([a, b]) => [c.x + a * cs - b * sn, c.y + a * sn + b * cs]);
}
// inp = {throttle 0..1, brake 0..1 (reverses when stopped), steer -1..1 (positive = left), handbrake bool}
export function stepCar(c, inp, dt, solid) {
  const v = c.speed;
  let a = 0;
  if (inp.throttle > .05) a += (v < -.3 ? CAR.brake : CAR.accel * (1 - Math.max(0, v) / CAR.maxSpeed)) * inp.throttle;
  if (inp.brake > .05) a -= (v > .3 ? CAR.brake : CAR.accel * .7 * (1 - Math.max(0, -v) / CAR.maxReverse)) * inp.brake;
  if (inp.handbrake) a -= Math.sign(v) * CAR.brake * .8;
  a -= v * CAR.drag + Math.sign(v) * (Math.abs(v) > .05 ? CAR.roll : 0) * (inp.throttle > .05 || inp.brake > .05 ? 0 : 1);
  let nv = v + a * dt;
  if (Math.sign(nv) !== Math.sign(v) && v !== 0 && !(inp.brake > .05 && v <= .3) && !(inp.throttle > .05 && v >= -.3)) nv = 0;
  c.steer += ((inp.steer || 0) - c.steer) * Math.min(1, dt * 6);
  const steerMax = CAR.maxSteer / (1 + Math.abs(nv) / 9);
  const yaw = nv / CAR.wheelbase * Math.tan(c.steer * steerMax) * (inp.handbrake ? 1.6 : 1);
  const next = {x: c.x + Math.cos(c.heading) * nv * dt, y: c.y + Math.sin(c.heading) * nv * dt, heading: c.heading + yaw * dt};
  let impact = 0;
  if (carCorners(next).some(([x, y]) => solid(x, y))) {
    // Try rotating only (scraping along a wall), else stop and bounce back a little.
    const rot = {x: c.x, y: c.y, heading: next.heading};
    if (!carCorners(rot).some(([x, y]) => solid(x, y))) c.heading = rot.heading;
    impact = Math.abs(nv); nv = -nv * .25;
  } else Object.assign(c, next);
  c.speed = nv;
  return {impact};
}

// ---------------------------------------------------------------------------
// Road graph, traffic and pedestrians.

const ROAD_SPEED = {primary: 12, secondary: 11, tertiary: 10, residential: 8, unclassified: 8, service: 5};
export const DRIVABLE = new Set(Object.keys(ROAD_SPEED).concat(['primary_link', 'secondary_link', 'tertiary_link', 'living_street']));
// Metres a car drives right of the centre line: clears a 2 m wide pickup from the row parked on a 10 m street.
export const LANE = 1.45;
export const ROAD_HALF = {primary: 7, secondary: 6.5, tertiary: 5.5, residential: 4.5, unclassified: 4.5, service: 3, living_street: 3.5,
  primary_link: 4, secondary_link: 4, tertiary_link: 4};

// roads: [{id, points:[[x,y],...], highway, oneway}] -> graph of edges joined at shared (rounded) end points.
export function roadGraph(roads) {
  const key = ([x, y]) => `${Math.round(x)}:${Math.round(y)}`, nodes = new Map(), edges = [];
  const node = p => { const k = key(p); if (!nodes.has(k)) nodes.set(k, {k, x: p[0], y: p[1], out: [], in: []}); return nodes.get(k); };
  // Split ways where they share a vertex with another way (OSM intersections), so cars can turn there.
  const uses = new Map(), drivable = roads.filter(r => DRIVABLE.has(r.highway) && r.points.length >= 2);
  for (const r of drivable) for (const p of new Set(r.points.map(key))) uses.set(p, (uses.get(p) || 0) + 1);
  const pieces = [];
  for (const r of drivable) {
    let start = 0;
    for (let i = 1; i < r.points.length; i++) if (i === r.points.length - 1 || uses.get(key(r.points[i])) > 1) { pieces.push({...r, points: r.points.slice(start, i + 1)}); start = i; }
  }
  for (const r of pieces) {
    const a = node(r.points[0]), b = node(r.points.at(-1)), pts = r.points;
    const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    if (len < 4) continue;
    const base = {road: r.id, name: r.name || '', speed: ROAD_SPEED[r.highway.replace('_link', '')] || 8, half: ROAD_HALF[r.highway] || 4.5, len, oneway: !!r.oneway};
    const e1 = {...base, id: edges.length, from: a, to: b, pts};
    edges.push(e1); a.out.push(e1); b.in.push(e1);
    if (!r.oneway) { const e2 = {...base, id: edges.length, from: b, to: a, pts: pts.slice().reverse()}; edges.push(e2); b.out.push(e2); a.in.push(e2); }
  }
  return {nodes, edges};
}
// Position along an edge's polyline, offset to the right of travel by `off` metres.
export function along(e, s, off = 0) {
  let left = Math.max(0, Math.min(e.len, s));
  for (let i = 1; i < e.pts.length; i++) {
    const [ax, ay] = e.pts[i - 1], [bx, by] = e.pts[i], L = Math.hypot(bx - ax, by - ay);
    if (left <= L || i === e.pts.length - 1) {
      const t = L ? Math.min(1, left / L) : 0, dx = (bx - ax) / (L || 1), dy = (by - ay) / (L || 1);
      return {x: ax + (bx - ax) * t + dy * off, y: ay + (by - ay) * t - dx * off, heading: Math.atan2(dy, dx)};
    }
    left -= L;
  }
  return {x: e.pts[0][0], y: e.pts[0][1], heading: 0};
}
// Junction control. Where three or more streets meet: traffic signals if any of them is a main road
// (primary/secondary), otherwise an all-way stop. Signals alternate between two axes, grouping approaches by
// bearing: green, yellow, all-red, then the other axis. Each junction's cycle is offset (from its position)
// so neighbouring lights are not all in step. Pedestrians cross with the green of the street they walk along,
// only while enough green is left.
export const SIGNAL = {green: 14, yellow: 3, allRed: 1.5};
const CYCLE = 2 * (SIGNAL.green + SIGNAL.yellow + SIGNAL.allRed);
const bearingIn = e => { const a = e.pts.at(-2), b = e.pts.at(-1); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
export function junction(node) {
  if (!node || node.ctl !== undefined) return node?.ctl ?? null;
  const inn = node.in || [], streets = new Set([...node.out.map(e => e.to.k), ...inn.map(e => e.from.k)]);
  if (streets.size < 3 || !inn.length) return node.ctl = null;
  const major = [...node.out, ...inn].some(e => e.speed >= 11);
  const offset = Math.abs(Math.round(node.x * 7.3 + node.y * 3.1)) % CYCLE;
  return node.ctl = {kind: major ? 'signal' : 'stop', ref: bearingIn(inn[0]), offset};
}
// Pedestrian signal shown to people crossing parallel to axis `axis` (0/1, see axisOf) at a signal junction:
// {state: 'walk' | 'flash' | 'dont', count}. WALK while pedestrians start to cross (more than 5 s of green left, the
// rule Traffic's pedestrians follow), then a flashing hand counting down to the end of yellow, then a steady hand.
export const PED_CLEAR = 5;
export function walkSignal(node, axis, t) {
  const ctl = junction(node); if (!ctl || ctl.kind !== 'signal') return null;
  const ph = ((t + ctl.offset) % CYCLE + (axis ? CYCLE / 2 : 0)) % CYCLE, end = SIGNAL.green + SIGNAL.yellow;
  if (ph < SIGNAL.green - PED_CLEAR) return {state: 'walk', count: 0};
  if (ph < end) return {state: 'flash', count: Math.ceil(end - ph)};
  return {state: 'dont', count: 0};
}
// Street-name blades. crossNames: the streets crossing `e` where it arrives, {left, right} from the driver's seat
// (named edges at e.to leaving at least ~20 degrees off e's line, whose name differs from e's; the most nearly
// perpendicular on each side). crossName: what one blade shows: the name, or both with arrows where the cross street
// changes name at the junction (North/South Clinton Avenue), as on US mast-arm signs; '' when there is none.
export function crossNames(e) {
  const n = e.to, b = bearingIn(e), fx = Math.cos(b), fy = Math.sin(b), best = {left: ['', .35], right: ['', .35]};
  for (const o of [...(n.in || []), ...(n.out || [])]) {
    if (!o.name || o.name === e.name || o.pts.length < 2) continue;
    const [p, q] = o.from === n ? [o.pts[0], o.pts[1]] : [o.pts.at(-1), o.pts.at(-2)], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const c = (fx * (q[1] - p[1]) - fy * (q[0] - p[0])) / L, side = c > 0 ? 'left' : 'right';
    if (Math.abs(c) > best[side][1]) best[side] = [o.name, Math.abs(c)];
  }
  return {left: best.left[0], right: best.right[0]};
}
export function crossName(e, short = bladeText) {
  const {left, right} = crossNames(e), l = short(left), r = short(right);
  return l && r && l !== r ? `\u2190 ${l}   ${r} \u2192` : l || r;
}
// Regulatory signs where one-way streets (OSM oneway=yes) meet a junction, as US practice places them: ONE WAY plates
// on both corners of the street leaving the junction (seen by cross traffic, arrow along the one-way) and DO NOT
// ENTER on both sides of the end where one-way traffic arrives. [{kind: 'one_way' | 'do_not_enter', x, y, heading}]:
// one_way heading = arrow direction; do_not_enter heading = direction the face looks (back toward the junction).
// Positions are a standard layout from the road geometry, not surveyed signs.
export function onewaySigns(node) {
  const all = [...(node.in || []), ...(node.out || [])]; if (new Set([...node.out.map(e => e.to.k), ...node.in.map(e => e.from.k)]).size < 3) return []; // junctions only
  const clear = Math.max(...all.map(e => e.half)) + 1, out = [];
  const unit = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  for (const o of node.out) if (o.oneway && o.len > clear + 6) {
    const [dx, dy] = unit(o.pts[0], o.pts[1]);
    for (const s of [1, -1]) out.push({kind: 'one_way', x: node.x + dx * clear + dy * s * (o.half + .7), y: node.y + dy * clear - dx * s * (o.half + .7), heading: Math.atan2(dy, dx)});
  }
  for (const e of node.in) if (e.oneway && e.len > clear + 9) {
    const [ux, uy] = unit(e.pts.at(-1), e.pts.at(-2)), d = clear + 2.5;
    for (const s of [1, -1]) out.push({kind: 'do_not_enter', x: node.x + ux * d + uy * s * (e.half + .7), y: node.y + uy * d - ux * s * (e.half + .7), heading: Math.atan2(-uy, -ux)});
  }
  return out;
}
// OSM names are written out ("East Main Street"); blades use the usual abbreviations ("E Main St").
const ABBR = {Street: 'St', Avenue: 'Ave', Boulevard: 'Blvd', Place: 'Pl', Drive: 'Dr', Road: 'Rd', Lane: 'Ln', Court: 'Ct', Terrace: 'Ter',
  Parkway: 'Pkwy', Square: 'Sq', Expressway: 'Expy', Highway: 'Hwy', Alley: 'Aly', Circle: 'Cir'};
const DIR = {North: 'N', South: 'S', East: 'E', West: 'W'};
export function bladeText(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return '';
  if (w.length > 1 && DIR[w[0]]) w[0] = DIR[w[0]];
  if (w.length > 2 && DIR[w.at(-1)] && ABBR[w.at(-2)]) { w[w.length - 1] = DIR[w.at(-1)]; w[w.length - 2] = ABBR[w.at(-2)]; } // Clinton Ave S
  else if (w.length > 1 && ABBR[w.at(-1)]) w[w.length - 1] = ABBR[w.at(-1)];
  return w.join(' ');
}
// Axis 0 or 1 of an edge arriving at its junction.
export const axisOf = (ctl, e) => { const d = Math.abs(Math.sin(bearingIn(e) - ctl.ref)); return d > Math.SQRT1_2 ? 1 : 0; };
// Light shown to an edge arriving at its end node at time t: 'green' | 'yellow' | 'red' (null: uncontrolled or stop sign).
export function signalFor(e, t) {
  const ctl = junction(e.to); if (!ctl || ctl.kind !== 'signal') return null;
  const half = CYCLE / 2, ph = ((t + ctl.offset) % CYCLE + (axisOf(ctl, e) ? half : 0)) % CYCLE;
  return ph < SIGNAL.green ? 'green' : ph < SIGNAL.green + SIGNAL.yellow ? 'yellow' : 'red';
}
// Seconds of green left for edge e (0 when not green).
export function greenLeft(e, t) {
  const ctl = junction(e.to); if (!ctl || ctl.kind !== 'signal') return Infinity;
  const ph = ((t + ctl.offset) % CYCLE + (axisOf(ctl, e) ? CYCLE / 2 : 0)) % CYCLE;
  return ph < SIGNAL.green ? SIGNAL.green - ph : 0;
}

const BUS_EXTRA = 6; // bus riders may briefly push the crowd this far over maxPeds
export class Traffic {
  // busHub {x, y}: the bus station. Buses start there, loop through nearby streets, stop every few hundred
  // metres (and at the hub) to let pedestrians off and on, and turn back toward the hub when far away.
  constructor(graph, {maxCars = 10, maxPeds = 16, seed = 7, busHub = null, maxBuses = 2} = {}) {
    this.busHub = busHub; this.maxBuses = maxBuses; this.boarded = 0; this.alighted = 0;
    this.g = graph; this.maxCars = maxCars; this.maxPeds = maxPeds; this.cars = []; this.peds = []; this.nextId = 1; this.t = 0; this.events = [];
    let s = seed; this.rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }
  get g() { return this._g; }
  set g(graph) { // the road graph grows as chunks stream in: recompute the edges arriving at the bus hub
    this._g = graph; const H = this.busHub;
    this.hubEdges = H ? graph.edges.filter(e => e.len > 25 && Math.hypot(e.pts.at(-1)[0] - H.x, e.pts.at(-1)[1] - H.y) < 90) : [];
  }
  get buses() { return this.cars.filter(c => c.bus); }
  // Bus: pick the next edge, turning toward the hub once more than 320 m from it.
  busEdge(e) {
    const out = e.to.out.filter(n => n.to !== e.from || e.to.out.length === 1); if (!out.length) return null;
    const H = this.busHub, far = Math.hypot(e.to.x - H.x, e.to.y - H.y) > 320;
    if (!far) return out[Math.floor(this.rand() * out.length)];
    return out.reduce((b, n) => Math.hypot(n.to.x - H.x, n.to.y - H.y) < Math.hypot(b.to.x - H.x, b.to.y - H.y) ? n : b);
  }
  busStop(c) {
    c.state = 'stop'; c.dwell = 7; c.toStop = 230 + this.rand() * 140;
    const door = along(c.e, c.s, c.e.half + 1.6); c.door = {x: door.x, y: door.y};
    // Riders step off onto the sidewalk.
    const off = c.atHub ? 2 + Math.floor(this.rand() * 3) : Math.floor(this.rand() * 3);
    for (let i = 0; i < off && this.peds.length < this.maxPeds + BUS_EXTRA; i++) {
      const sd = c.e.half + 2.2, q = along(c.e, Math.max(0, c.s - i * .8), sd);
      this.peds.push(this.person({id: 'ped' + this.nextId++, e: c.e, s: Math.max(0, c.s - i * .8), side: sd, state: 'walk', flee: 0, look: Math.floor(this.rand() * 8), ...q, fromBus: c.id}));
      this.alighted++;
    }
    // At the hub, a few people are already waiting on the platform.
    if (c.atHub) for (let i = 0, n = 1 + Math.floor(this.rand() * 3); i < n && this.peds.length < this.maxPeds + BUS_EXTRA; i++) {
      const s = Math.min(c.e.len, c.s + 5 + i * 2.5), q = along(c.e, s, c.e.half + 2.6);
      this.peds.push(this.person({id: 'ped' + this.nextId++, e: c.e, s, side: c.e.half + 2.2, state: 'board', bus: c.id, flee: 0, look: Math.floor(this.rand() * 8), ...q}));
    }
    // Waiting pedestrians nearby walk to the door.
    for (const p of this.peds) if (p.state === 'walk' && !p.fromBus && Math.hypot(p.x - c.door.x, p.y - c.door.y) < 22 && this.rand() < .7) { p.state = 'board'; p.bus = c.id; }
  }
  // A random point on a road between minD and maxD from `near`: {e, s} or null.
  pickSpot(near, minD, maxD) {
    const list = this.g.edges.filter(e => { const a = e.pts[0], b = e.pts.at(-1); return Math.min(Math.hypot(a[0] - near.x, a[1] - near.y), Math.hypot(b[0] - near.x, b[1] - near.y)) < maxD + e.len; });
    for (let k = 0; k < 6 && list.length; k++) {
      const e = list[Math.floor(this.rand() * list.length)], s = this.rand() * e.len, p = along(e, s), d = Math.hypot(p.x - near.x, p.y - near.y);
      if (d > minD && d < maxD) return {e, s};
    }
    return null;
  }
  // Personality (world_sim.PERSONAS): walking pace and what they do when they pause.
  person(p) { p.persona = personaFor(this.rand()); p.pace = paceFor(p.persona) * (.9 + this.rand() * .2); p.speed = p.pace; p.act = null; p.actT = 0; p.wary = 0; return p; }
  // The player talks to a pedestrian: they stop, turn to face the player, and listen for a few seconds.
  talkTo(p, at) { if (!['walk', 'wait'].includes(p.state)) return false; p.act = 'listen'; p.actT = 4; p.heading = Math.atan2(at.y - p.y, at.x - p.x); return true; }
  // A pedestrian hit by a car or knocked over: falls, slides a little, lies there, gets up and runs off.
  knock(p, fromX, fromY, strength = 5) {
    if (p.state === 'down') return false;
    const dx = p.x - fromX, dy = p.y - fromY, L = Math.hypot(dx, dy) || 1, push = Math.min(7, strength * .5);
    Object.assign(p, {state: 'down', downT: Math.min(9, 3 + strength * .25), getT: 0, vx: dx / L * push, vy: dy / L * push, from: {x: fromX, y: fromY}, heading: Math.atan2(-dy, -dx)});
    this.events.push({type: 'knocked', id: p.id, x: p.x, y: p.y, strength}); return true;
  }
  // A traffic car hit by the player: stops dead, the driver is shaken, then leans on the horn.
  bump(c, strength = 5) { c.speed = 0; c.shaken = Math.min(4, 1 + strength * .15); c.wait = 0; this.events.push({type: 'bumped', id: c.id, x: c.x, y: c.y, strength}); }
  nextEdge(e) {
    const out = e.to.out.filter(n => n.to !== e.from || e.to.out.length === 1);
    return out.length ? out[Math.floor(this.rand() * out.length)] : null;
  }
  // ctx = {player:{x,y}, obstacles:[{x,y,r}], hidden(x,y) -> true when out of the camera's view, commotion:[{x,y,t}]}
  update(dt, ctx) {
    const P = ctx.player; this.t += dt;
    // Spawn out of view, despawn far away: populations stay capped around the player.
    this.cars = this.cars.filter(c => Math.hypot(c.x - P.x, c.y - P.y) < (c.bus ? 420 : 260));
    if (this.busHub && this.buses.length < this.maxBuses && Math.hypot(P.x - this.busHub.x, P.y - this.busHub.y) < 700 && this.hubEdges.length) {
      const e = this.hubEdges[Math.floor(this.rand() * this.hubEdges.length)], s = Math.max(0, e.len - 30), p = along(e, s, e.oneway ? 0 : 1.8);
      if (!this.cars.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 16)) this.cars.push({id: 'bus' + this.nextId++, bus: true, kind: 'bus', e, s, speed: 0, wait: 0, ...p, color: 0, state: 'drive', toStop: 20, riders: 6, dwell: 0});
    }
    this.peds = this.peds.filter(p => Math.hypot(p.x - P.x, p.y - P.y) < 170 || p.state === 'down');
    if (this.events.length > 50) this.events.splice(0, this.events.length - 50);
    const dens = ctx.density || {cars: 1, peds: 1}, maxCars = Math.max(1, Math.round(this.maxCars * dens.cars)), maxPeds = Math.max(1, Math.round(this.maxPeds * dens.peds));
    for (let tries = 0; this.cars.filter(c => !c.bus).length < maxCars && tries < 3; tries++) {
      const spot = this.pickSpot(P, 45, 200); if (!spot) continue;
      const {e, s} = spot, p = along(e, s, e.oneway ? 0 : 1.8);
      if (!ctx.hidden(p.x, p.y) || this.cars.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 12)) continue;
      this.cars.push({id: 'car' + this.nextId++, e, s, speed: 0, wait: 0, ...p, color: Math.floor(this.rand() * 20)}); // index into car_core.mjs PAINTS
    }
    for (let tries = 0; this.peds.length < maxPeds && tries < 3; tries++) {
      const spot = this.pickSpot(P, 20, 140); if (!spot) continue;
      const {e, s} = spot, side = e.half + 2.2, p = along(e, s, side);
      if (!ctx.hidden(p.x, p.y) || (ctx.blocked && ctx.blocked(p.x, p.y))) continue;
      this.peds.push(this.person({id: 'ped' + this.nextId++, e, s, side, state: 'walk', flee: 0, look: Math.floor(this.rand() * 8), ...p}));
    }
    const obstacles = [...ctx.obstacles, ...this.peds.map(p => ({x: p.x, y: p.y, r: .4})), ...this.cars.map(c => ({x: c.x, y: c.y, r: c.bus ? 3 : 1.6, id: c.id}))];
    for (const c of this.cars) {
      // Look ahead along the lane: stop for anything in a 2.4 m corridor up to 10 m ahead.
      const ahead = 3 + Math.max(4, c.speed * 1.4), fx = Math.cos(c.heading), fy = Math.sin(c.heading);
      let block = Infinity;
      for (const o of obstacles) {
        if (o.id === c.id) continue;
        const dx = o.x - c.x, dy = o.y - c.y, f = dx * fx + dy * fy, side = Math.abs(-dx * fy + dy * fx);
        if (f > 1 && f < ahead + 2.5 && side < 1.2 + (o.r || 0)) block = Math.min(block, f - (o.r || 0));
      }
      if (c.bus && c.state === 'stop') { // doors open: wait, then pull away
        c.speed = Math.max(0, c.speed - 9 * dt); c.dwell -= dt;
        if (c.dwell <= 0 && !this.peds.some(p => p.state === 'board' && p.bus === c.id && Math.hypot(p.x - c.door.x, p.y - c.door.y) < 6)) { c.state = 'drive'; c.atHub = false; }
        continue;
      }
      if (c.bus) {
        const nearHub = Math.hypot(c.x - this.busHub.x, c.y - this.busHub.y) < 70;
        c.toStop -= c.speed * dt;
        if (nearHub && !c.servedHub) { c.servedHub = true; c.atHub = true; c.toStop = 0; }
        if (!nearHub) c.servedHub = false;
        if (c.toStop <= 0 && c.speed < 6 && c.s > 12 && c.s < c.e.len - 15) { this.busStop(c); continue; }
      }
      let want = block < Infinity ? Math.max(0, (block - (c.bus ? 7 : 4)) * 1.2) : c.bus ? Math.min(c.e.speed, c.toStop < 25 ? 4 : 11) : c.e.speed;
      // Junction ahead: stop at the line for red (and for yellow when there is room to stop), and come to a
      // full stop at stop signs, then go when the junction is clear (first come, first served).
      const ctl = junction(c.e.to), line = c.e.len - c.s - (c.e.to.out.reduce((m, o) => Math.max(m, o.half), 0) + 1.5) - (c.bus ? 5 : 2.2);
      c.held = false;
      if (ctl && line > -1 && line < 60) {
        let stop = false;
        if (ctl.kind === 'signal') { const st = signalFor(c.e, this.t); stop = st === 'red' || (st === 'yellow' && c.speed * c.speed / 10 < line - 1); }
        else if (!c.stopDone) {
          stop = true;
          if (line < 2.5 && c.speed < .4) {
            c.stopWait = (c.stopWait || 0) + dt;
            const busy = this.cars.some(o => o !== c && o.speed > 1 && Math.hypot(o.x - c.e.to.x, o.y - c.e.to.y) < 13);
            if (c.stopWait > .9 && !busy) { c.stopDone = true; stop = false; }
          }
        }
        if (stop) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 4.5 * Math.max(0, line)))); c.held = line < 8; }
      }
      // Emergency vehicles with sirens nearby: pull over to the kerb and stop until they pass.
      const siren = !c.bus && ctx.sirens?.some(sv => Math.hypot(sv.x - c.x, sv.y - c.y) < 32);
      c.pull = Math.max(0, Math.min(1, (c.pull || 0) + (siren ? dt * .9 : -dt * .5)));
      if (siren) { want = Math.min(want, c.pull < .9 ? 3 : 0); c.held = true; }
      if (c.shaken > 0) { c.shaken -= dt; want = 0; c.held = true; if (c.shaken <= 0) this.events.push({type: 'honk', id: c.id, x: c.x, y: c.y}); }
      // Blocked by the player for a while: horn.
      if (!c.held && block < 8 && c.speed < .5) { c.honkT = (c.honkT || 0) + dt; if (c.honkT > 2.5) { c.honkT = -4; this.events.push({type: 'honk', id: c.id, x: c.x, y: c.y}); } } else if (c.honkT > 0) c.honkT = 0;
      c.speed += Math.max(-9 * dt, Math.min(3 * dt, Math.min(want, c.e.speed) - c.speed));
      c.wait = c.speed < .2 && !c.held ? c.wait + dt : 0;
      c.s += c.speed * dt;
      if (c.s >= c.e.len) { const n = c.bus ? this.busEdge(c.e) : this.nextEdge(c.e); if (!n) { c.gone = true; continue; } c.s -= c.e.len; c.e = n; c.stopDone = false; c.stopWait = 0; }
      const lane = c.e.oneway ? 0 : LANE;
      Object.assign(c, along(c.e, c.s, lane + (c.pull || 0) * Math.max(0, c.e.half - 1.1 - lane)));
      // No pile-ups: a car stuck for a long time quietly leaves when nobody is looking.
      if (c.wait > (c.bus ? 30 : 9) && ctx.hidden(c.x, c.y)) c.gone = true;
    }
    this.cars = this.cars.filter(c => !c.gone);
    for (const p of this.peds) {
      if (p.state === 'down') { // on the ground: slide to a halt, lie there, get up
        const k = Math.exp(-5 * dt), nx = p.x + p.vx * dt, ny = p.y + p.vy * dt; p.vx *= k; p.vy *= k;
        if (!ctx.blocked || !ctx.blocked(nx, ny)) { p.x = nx; p.y = ny; }
        if ((p.downT -= dt) <= 0) { p.state = 'getup'; p.getT = 1.3; }
        continue;
      }
      if (p.state === 'getup') { if ((p.getT -= dt) <= 0) { p.state = 'flee'; p.flee = 4; } continue; }
      if (p.wary > 0) p.wary -= dt;
      let near = ctx.commotion?.find(m => Math.hypot(m.x - p.x, m.y - p.y) < (m.r || 16));
      if (!near && p.wary > 0 && Math.hypot(P.x - p.x, P.y - p.y) < 7) near = {x: P.x, y: P.y}; // remembers the player: keeps a distance
      if (near && p.state !== 'flee') { p.state = 'flee'; p.flee = 3.5; p.from = near; p.act = null; }
      if (p.state === 'flee') {
        p.flee -= dt;
        const dx = p.x - p.from.x, dy = p.y - p.from.y, L = Math.hypot(dx, dy) || 1, nx = p.x + dx / L * 3.6 * dt, ny = p.y + dy / L * 3.6 * dt;
        if (!ctx.blocked || !ctx.blocked(nx, ny)) { p.x = nx; p.y = ny; }
        p.heading = Math.atan2(dy, dx);
        if (p.flee <= 0) { p.state = 'walk'; p.s = Math.max(0, Math.min(p.e.len, p.s)); Object.assign(p, along(p.e, p.s, p.side)); }
        continue;
      }
      if (p.state === 'board') { // walking to an open bus door
        const b = this.cars.find(c => c.id === p.bus);
        if (!b || b.state !== 'stop') { p.state = 'walk'; p.bus = null; Object.assign(p, along(p.e, p.s, p.side)); continue; }
        const dx = b.door.x - p.x, dy = b.door.y - p.y, L = Math.hypot(dx, dy);
        if (L < .8) { p.gone = true; b.riders++; this.boarded++; continue; }
        p.heading = Math.atan2(dy, dx); p.x += dx / L * Math.min(L, 1.7 * dt); p.y += dy / L * Math.min(L, 1.7 * dt);
        continue;
      }
      if (p.state === 'wait') { // at the kerb: with signals, cross on the walk phase; otherwise when no car is close
        const node = p.e.to, ctl = junction(node);
        const walk = ctl?.kind === 'signal' ? greenLeft(p.e, this.t) > PED_CLEAR : !this.cars.some(c => Math.hypot(c.x - node.x, c.y - node.y) < 16 && c.speed > .5);
        if (walk) { p.state = 'walk'; const n = this.nextEdge(p.e); if (n) { p.e = n; p.s = 0; } else p.s = 0; }
        continue;
      }
      // Pauses by personality: a phone call, a look in a shop window, a chat with someone passing.
      p.speed = (p.pace || 1.3) * (ctx.rain ? (p.persona === 'stroller' ? 1.45 : 1.2) : 1);
      if (p.act) {
        if ((p.actT -= dt) <= 0) { if (p.act === 'talk' && p.with) { const o = this.peds.find(q => q.id === p.with); if (o?.act === 'talk') o.actT = Math.min(o.actT, .5); } p.act = null; p.with = null; Object.assign(p, along(p.e, p.s, p.side)); }
        else if (p.act === 'talk') { const o = this.peds.find(q => q.id === p.with); if (!o || o.act !== 'talk') p.actT = 0; else p.heading = Math.atan2(o.y - p.y, o.x - p.x); }
        continue;
      }
      if (!ctx.rain && p.s > 4 && p.s < p.e.len - 10) for (const [act, perMin] of PERSONAS[p.persona]?.idle || []) {
        if (this.rand() > perMin / 60 * dt * 6) continue;
        if (act === 'talk') {
          const o = this.peds.find(q => q !== p && q.state === 'walk' && !q.act && Math.hypot(q.x - p.x, q.y - p.y) < 5);
          if (!o) continue;
          const T = 6 + this.rand() * 6; p.act = o.act = 'talk'; p.actT = o.actT = T; p.with = o.id; o.with = p.id;
          p.heading = Math.atan2(o.y - p.y, o.x - p.x); o.heading = Math.atan2(p.y - o.y, p.x - o.x);
        } else { p.act = act; p.actT = act === 'phone' ? 5 + this.rand() * 8 : 3 + this.rand() * 3; if (act === 'look') p.heading -= Math.PI / 2; } // shop windows are on the right
        break;
      }
      if (p.act) continue;
      p.s += p.speed * dt;
      if (p.s >= p.e.len - p.side) { p.state = 'wait'; continue; }
      Object.assign(p, along(p.e, p.s, p.side));
    }
    this.peds = this.peds.filter(p => !p.gone);
  }
}

// ---------------------------------------------------------------------------
// Weapons (fictional, non-lethal Rochester props) and the weapon wheel.

export const WEAPONS = [
  {id: 'unarmed', label: 'Unarmed', note: 'Hands free. Pets Ringo.'},
  {id: 'snowball', label: 'Lake-Effect Launcher', note: 'Lobs packed snowballs. 6 per load, arcs, splats.', mag: 6, reload: 1.6, rate: .45, speed: 24, kind: 'projectile'},
  {id: 'flash', label: 'Flashbulb Camera', note: 'Short-range dazzle in a cone. 3 bulbs, quick to swap.', mag: 3, reload: 2.4, rate: .8, range: 14, cone: .35, kind: 'cone'},
  {id: 'dart', label: 'Foam Dart Pistol', note: 'Point and click. 12 darts, quick reload. Mostly embarrassing to be hit by.', mag: 12, reload: 1.2, rate: .18, range: 60, kind: 'hitscan'},
  {id: 'paint', label: 'Paintball Marker', note: 'Fast, flat paintballs; 20 per hopper. Leaves art behind.', mag: 20, reload: 2.0, rate: .12, speed: 55, kind: 'projectile', paint: true},
];
export class Arsenal {
  constructor() { this.current = 'unarmed'; this.ammo = Object.fromEntries(WEAPONS.map(w => [w.id, w.mag || 0])); this.cool = 0; this.reloading = 0; }
  get weapon() { return WEAPONS.find(w => w.id === this.current); }
  equip(id) { if (WEAPONS.some(w => w.id === id)) { this.current = id; this.reloading = 0; this.cool = .2; } return this.current; }
  update(dt) {
    this.cool = Math.max(0, this.cool - dt);
    if (this.reloading > 0 && (this.reloading -= dt) <= 0) { this.reloading = 0; this.ammo[this.current] = this.weapon.mag; }
  }
  reload() { const w = this.weapon; if (!w.mag || this.reloading || this.ammo[w.id] === w.mag) return false; this.reloading = w.reload; return true; }
  fire() { // returns the weapon fired or null (cooling down, reloading, unarmed, or empty: starts a reload)
    const w = this.weapon; if (!w.mag || this.cool > 0 || this.reloading) return null;
    if (this.ammo[w.id] <= 0) { this.reload(); return null; }
    this.ammo[w.id]--; this.cool = w.rate; if (!this.ammo[w.id]) this.reload(); return w;
  }
}
// Wheel slots are spread clockwise from the top. dx right, dy down (screen); returns a slot index or -1 in the dead zone.
export function wheelPick(dx, dy, n = WEAPONS.length, dead = .35) {
  if (Math.hypot(dx, dy) < dead) return -1;
  const a = (Math.atan2(dx, -dy) + Math.PI * 2 + Math.PI / n) % (Math.PI * 2);
  return Math.floor(a / (Math.PI * 2 / n));
}
