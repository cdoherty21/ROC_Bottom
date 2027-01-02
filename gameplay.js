import {RingoAssist} from './ringo_assist.js?v=5abae64f22';
import {gregSnowActive,gregDrivewayCandidates,gregPosition,gregAdvance} from './greg_worker_core.js?v=5abae64f22';
import {trafficLaneOffsets,lanePoint,makeTrafficTurn,trafficTurnPoint,approachSpeed,trafficPose,angleDelta} from './traffic_motion.js?v=5abae64f22';
import {AmbientStops, shopStop, publicRoutineStops, activeAmbientVenues, visitDwell} from './ambient_stops.js?v=5abae64f22';
import {marketRoutineStops} from './market_hardstand.js?v=5abae64f22';
import {BLOCKS, PLACES} from './street_activity.js?v=5abae64f22';
import {personaFor, paceFor, PERSONAS} from './world_sim.js?v=5abae64f22';
import {TRAFFIC_COUNTS} from './traffic_counts.js?v=5abae64f22';
import {TRAFFIC_MIX} from './car_core.js?v=5abae64f22';
import {initialFuel,initializeFuel,consumeFuel} from './vehicle_fuel.js?v=5abae64f22';
import {matchCountySignals,polePlan,verifiedVehicleSite,observedAt} from './street_asset_core.js?v=5abae64f22';
import {MAPILLARY_SIGNAL_HEADS} from './mapillary_signal_heads.js?v=5abae64f22';
import {OSM_JUNCTION_CONTROLS} from './osm_junction_controls.js?v=5abae64f22';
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
  distract: 'making a distraction', pounce: 'distracting a rival', pet:'being petted', riding: 'riding in the car', unreachable: "can't find a way there"};

export class Companion {
  constructor(store, start = {x: 0, y: 0}) {
    this.store = store; this.x = start.x; this.y = start.y; this.heading = 0; this.speed = 0;
    const pref = load(store, RINGO.prefKey, {});
    if(pref.position&&[pref.position.x,pref.position.y].every(v=>Number.isFinite(v)&&Math.abs(v)<80000)){this.x=pref.position.x;this.y=pref.position.y;}
    this.mode = pref.mode === 'stay' ? 'stay' : 'follow';
    this.anim = 'idle'; this.idle = 0; this.path = null; this.goal = null; this.task = null; this.carrying = null;
    this.assist=new RingoAssist();this.visualZ=null;this.petTime=0;
    this.events = []; this.stuck = 0; this.lastProgress = 0; this.replans = 0; this.wait = 0; this.message = '';
  }
  persist(){const mode=this.mode==='stay'?'stay':'follow',p=this.assist.action?.plan?.from||this;if([p.x,p.y].every(Number.isFinite))save(this.store,RINGO.prefKey,{mode,position:{x:p.x,y:p.y}});}
  get status() { return this.task?.failed ? STATUS.unreachable : STATUS[this.mode] || this.mode; }
  emit(type, extra = {}) { this.events.push({type, mode: this.mode, ...extra}); }
  // Commands from the companion menu. Returns {ok, message}; every command cancels the current task.
  command(cmd, arg = null, w = null) {
    if(cmd==='pounce') {const r=this.assist.begin(this,arg,w);if(r.ok){this.carrying=null;this.persist();}return r;}
    if(this.assist.action){if(cmd==='cancel'||cmd==='come'){this.assist.cancel(this);return{ok:true,message:'Ringo, come back!'};}return{ok:false,message:'Let Ringo land first.'};}
    if(cmd==='pet'){
      if(!w?.player||dist(this,w.player)>2.2||this.mode==='riding')return{ok:false,message:'Get closer to Ringo first.'};
      this.petTime=2.0;this.petMode=this.mode==='stay'?'stay':'follow';this.mode='pet';this.task=null;this.path=null;this.speed=0;this.anim='pet';return{ok:true,message:'Ringo enjoys a little attention.'};
    }
    this.path = null; this.goal = null; this.replans = 0; this.stuck = 0; this.wait = 0; this.lastProgress = 0;
    if (this.mode === 'riding' && cmd !== 'exitCar') return {ok: false, message: 'Ringo is riding in the car.'};
    if (cmd === 'follow' || cmd === 'stay') {
      if (this.task?.kind === 'fetch' && this.carrying) this.emit('dropped', {item: this.carrying});
      this.carrying = null; this.task = null; this.mode = cmd; this.persist();
      return {ok: true, message: cmd === 'stay' ? 'Ringo sits. Ringo stays. (For now.)' : 'Ringo trots after you.'};
    }
    if (cmd === 'come' || cmd === 'cancel') { this.task = null; this.carrying = null; this.mode = 'come'; this.persist(); return {ok: true, message: 'Ringo! Here, Ringo!'}; }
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
  enterCar() { this.assist.reset(this);this.petTime=0;this.saved = this.mode === 'riding' ? this.saved : this.mode; this.mode = 'riding'; this.path = null; this.task = null; this.carrying = null; this.emit('boarded'); }
  exitCar(car, nav) {
    // Hop out on the kerb side if there is room, otherwise wherever is walkable next to the car.
    const side = [car.x + Math.cos(car.heading + Math.PI / 2) * 2.2, car.y + Math.sin(car.heading + Math.PI / 2) * 2.2];
    const p = nav?.nearestWalkable(side[0], side[1], 10) || {x: car.x, y: car.y};
    this.x = p.x; this.y = p.y; this.mode = this.saved === 'stay' ? 'stay' : 'follow'; this.emit('exited');
  }
  // w = {player:{x,y,heading,speed,inCar}, nav, viewer:{x,y,dirX,dirY} (camera, for out-of-view catch-up)}
  update(dt, w) {
    const P = w.player;
    if(this.assist.update(this,dt,w))return;
    if(this.petTime>0){this.petTime=Math.max(0,this.petTime-dt);this.speed=0;this.anim='pet';if(!this.petTime)this.mode=this.petMode||'follow';return;}
    if (this.failTime > 0 && (this.failTime -= dt) <= 0 && this.task?.failed) this.task = null;
    if (this.mode === 'riding') { this.x = P.x; this.y = P.y; this.anim = 'sit'; return; }
    const d = dist(this, P);
    let goal = null, speed = RINGO.walk;
    if (this.mode === 'follow' || this.mode === 'come') {
      if (d > RINGO.catchUp) { this.catchUp(w); return; }
      const come = this.mode === 'come', near = come ? 1.6 : RINGO.gap + .8, gap = come ? 1.0 : RINGO.gap;
      if (d > near) {
        // Choose a reachable side of the same sidewalk, never a point across a
        // wall merely because the destination itself happens to be walkable.
        for(const offset of [.8,-.8,1,.5,-.5]){
          const angle=P.heading+Math.PI*offset,q={x:P.x+Math.cos(angle)*gap,y:P.y+Math.sin(angle)*gap};
          if(w.nav.walkable(q.x,q.y)&&w.nav.clear(P.x,P.y,q.x,q.y)){goal=q;break;}
        }
        if(!goal)goal=w.nav.walkable(P.x,P.y)?{x:P.x,y:P.y}:w.nav.nearestWalkable(P.x,P.y,4);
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
        this.speed=0;this.anim='idle';return;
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
      if (this.mode === 'follow' || this.mode === 'come') {if(dist(this,P)>RINGO.catchUp)this.catchUp(w);else{this.speed=0;this.anim='idle';}} else this.fail();
    }
  }
  // Stranded: reappear near the player where the camera is not looking (or right beside them if nowhere is hidden).
  catchUp(w) {
    const P = w.player, v = w.viewer, cand = [];
    for (const r of [3, 4.5, 6, 6.5]) for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r;
      if (!w.nav.walkable(x, y)) continue;
      const hidden = v ? (x - v.x) * v.dirX + (y - v.y) * v.dirY < 0 : true;
      cand.push({x, y, score: (hidden ? 0 : 100) + r});
    }
    cand.sort((a, b) => a.score - b.score);
    const p=cand.find(c=>c.score<100);if(!p){this.speed=0;this.anim='sit';return false;}
    this.x = p.x; this.y = p.y; this.path = null; this.stuck = 0; this.lastProgress = 0;
    if (this.mode === 'come') this.mode = 'follow';
    this.emit('caughtUp', {hidden:true});return true;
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
    if(ev.target?.missionClue)return []; // clue only, never advance the independent token mission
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
const controlCells=new Map(),controlKey=(x,y)=>Math.floor(x/64)+':'+Math.floor(y/64);
for(const p of [...OSM_JUNCTION_CONTROLS,...MAPILLARY_SIGNAL_HEADS.map(p=>({...p,kind:'head'}))]){
 const k=controlKey(p.x,p.y);if(!controlCells.has(k))controlCells.set(k,[]);controlCells.get(k).push(p);
}
// The speed cars keep on a street, metres per second: the posted limit where the map has one; otherwise typical limits for its kind
// (New York's city limit is 30 mph; main roads well outside Rochester run faster). An estimate wherever no sign is mapped.
export function roadLimit(r) {
  const t = r.driveTags || {}, kind = String(r.highway || '').replace('_link', ''), posted = parseInt(t.maxspeed), mph = posted > 4 && posted < 70 ? posted : 0, p = r.points?.[0], out = p ? Math.hypot(p[0] + 700, p[1] - 550) : 0, rural = out > 9000;
  const typical = {primary: rural ? 45 : out > 5500 ? 35 : 30, secondary: rural ? 40 : 30, tertiary: rural ? 35 : 30, unclassified: 30, residential: 27, living_street: 15, service: 11, trunk: 50, motorway: 55}[kind] || 25;
  return (mph || typical) * .44704 * (/_link$/.test(r.highway) ? .75 : 1);
}
export function roadGraph(roads,{controlPoints=[]}={}) {
  const key = ([x, y]) => `${Math.round(x)}:${Math.round(y)}`, nodes = new Map(), edges = [];
  const node = p => { const k = key(p); if (!nodes.has(k)) nodes.set(k, {k, x: p[0], y: p[1], out: [], in: []}); return nodes.get(k); };
  // Split ways where they share a vertex with another way (OSM intersections), so cars can turn there.
  const uses = new Map(), drivable = roads.filter(r => DRIVABLE.has(r.highway) && r.points.length >= 2);
  for (const r of drivable) for (const p of new Set(r.points.map(key))) uses.set(p, (uses.get(p) || 0) + 1);
  const pieces = [];
  for (const r0 of drivable) {
    const r={...r0, aadt:verifiedAADT(r0)};
    let start = 0;
    for (let i = 1; i < r.points.length; i++) if (i === r.points.length - 1 || uses.get(key(r.points[i])) > 1) { pieces.push({...r, points: r.points.slice(start, i + 1)}); start = i; }
  }
  for (const r of pieces) {
    const a = node(r.points[0]), b = node(r.points.at(-1)), pts = r.points;
    const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    if (len < 4) continue;
    const base = {road: r.id, aadt:r.aadt, name: r.name || '', highway: r.highway, speed: roadLimit(r), classSpeed: ROAD_SPEED[r.highway.replace('_link', '')] || 8, half: ROAD_HALF[r.highway] || 4.5, len, oneway: !!r.oneway, driveTags:r.driveTags};
    const e1 = {...base, id: edges.length, from: a, to: b, pts};
    edges.push(e1); a.out.push(e1); b.in.push(e1);
    if (!r.oneway) { const e2 = {...base, id: edges.length, from: b, to: a, pts: pts.slice().reverse(),reversed:true}; edges.push(e2); b.out.push(e2); a.in.push(e2); }
  }
  const graph={nodes,edges};
  // Source evidence, not road class, determines the presence of a signal.
  // Preserve surveyed support positions where every approach can be aligned.
  // Incomplete but explicit multi-direction inventory still warrants a generic
  // signal representation; pedestrian-only or ambiguous records do not.
  const matched=matchCountySignals(graph,n=>junction(n)?{kind:'signal'}:null);
  for(const [k,site] of matched){
    const n=nodes.get(k),plan=polePlan(site,n);
    const dirs=new Set(site.poles.flatMap(p=>p.dirs||[]));
    const hasVehicle=!/\b(PED|SCHOOL|RRFB|FLASHER)\b/i.test(site.name||'')&&site.poles.some(p=>Number(p.heads)>0)&&
       (dirs.has('NB')||dirs.has('SB'))&&(dirs.has('EB')||dirs.has('WB'));
    if(verifiedVehicleSite(plan)||hasVehicle){
      n.ctl={...junction(n),kind:'signal',source:'county'};
      if(plan)n.signalPlan=plan;
    }
  }
  // Existing Mapillary triangulated head evidence must uniquely match an
  // at-grade junction; multiple nearby observations avoid one noisy detection.
  const claims=new Map(),nearPoints=new Set(controlPoints),nodeCells=new Map();
  for(const n of nodes.values()){
    if(!junction(n))continue;
    const k=controlKey(n.x,n.y);if(!nodeCells.has(k))nodeCells.set(k,[]);nodeCells.get(k).push(n);
    for(let x=Math.floor((n.x-32)/64);x<=Math.floor((n.x+32)/64);x++)for(let y=Math.floor((n.y-32)/64);y<=Math.floor((n.y+32)/64);y++)for(const p of controlCells.get(x+':'+y)||[])nearPoints.add(p);
  }
  const approachMarks=new Map();
  for(const p of nearPoints){
    const range=p.kind==='signal'?24:p.kind==='head'?22:p.all?6:32;
    const eligible=[];
    for(let x=Math.floor((p.x-range)/64);x<=Math.floor((p.x+range)/64);x++)for(let y=Math.floor((p.y-range)/64);y<=Math.floor((p.y+range)/64);y++)for(const n of nodeCells.get(x+':'+y)||[]){
      const d=Math.hypot(n.x-p.x,n.y-p.y);if(d<=range)eligible.push([d,n]);
    }
    eligible.sort((a,b)=>a[0]-b[0]);
    if(!eligible.length||eligible[1]&&eligible[1][0]-eligible[0][0]<4)continue;
    const n=eligible[0][1];if(n.ctl?.source==='county')continue;
    if(p.kind==='signal')n.ctl={...junction(n),kind:'signal',source:p.source||'mapped'};
    else if(p.kind==='head')claims.set(n,(claims.get(n)||0)+1);
    else if(p.kind==='stop'||p.kind==='yield'){
      const marks=approachMarks.get(n)||new Map();
      if(p.all&&p.kind==='stop')for(const e of n.in)marks.set(e.id,'stop');
      else if(eligible[0][0]>=3){
        // A stop/yield node generally lies on the approach centreline, behind
        // the actual junction. Assign only a unique compatible incoming edge.
        const hits=[];for(const e of n.in){
          let walked=0,best=Infinity;for(let i=e.pts.length-1;i>0&&walked<34;i--){
            const a=e.pts[i],b=e.pts[i-1],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<.01)continue;
            const u=Math.min(L,Math.max(0,((p.x-a[0])*dx+(p.y-a[1])*dy)/L));if(walked+u<=34)best=Math.min(best,Math.hypot(p.x-a[0]-dx*u/L,p.y-a[1]-dy*u/L));walked+=L;
          }
          if(best<=3)hits.push([best,e]);
        }
        hits.sort((a,b)=>a[0]-b[0]);
        if(hits.length&&(!hits[1]||hits[1][0]-hits[0][0]>1))marks.set(hits[0][1].id,p.kind);
      }
      if(marks.size)approachMarks.set(n,marks);
    }
  }
  for(const [n,count] of claims)if(count>=2&&n.ctl?.kind!=='signal')n.ctl={...n.ctl,kind:'signal',source:'mapillary-heads'};
  for(const [n,marks] of approachMarks)if(n.ctl?.kind!=='signal')n.ctl={...n.ctl,kind:'stop',source:'osm-priority',approaches:new Set(marks.keys()),marks};
  return graph;
}
// Public mapped ground-level footpaths are a separate graph: never drivable.
export function footGraph(paths) {
  const nodes=new Map(),edges=[],uses=new Map();
  const key=p=>Math.round(p[0]*2)+':'+Math.round(p[1]*2);
  for(const r of paths) for(const k of new Set(r.points.map(key)))uses.set(k,(uses.get(k)||0)+1);
  const node=p=>{const k=key(p);if(!nodes.has(k))nodes.set(k,{k:'walk:'+k,x:p[0],y:p[1],out:[],in:[],ctl:null});return nodes.get(k);};
  for(const r of paths){
    let start=0;
    for(let i=1;i<r.points.length;i++){
      if(i!==r.points.length-1&&uses.get(key(r.points[i]))<2)continue;
      const pts=r.points.slice(start,i+1);start=i;
      const len=pts.slice(1).reduce((a,p,k)=>a+Math.hypot(p[0]-pts[k][0],p[1]-pts[k][1]),0);
      if(len<.6)continue;
      const a=node(pts[0]),b=node(pts.at(-1)),base={road:r.id,name:r.name||'',highway:'footway',walkway:true,half:1,speed:1.4,len,oneway:false};
      for(const [from,to,points] of [[a,b,pts],[b,a,pts.slice().reverse()]]){
        const e={...base,id:'walk'+edges.length,from,to,pts:points};edges.push(e);from.out.push(e);to.in.push(e);
      }
    }
  }
  return {nodes,edges};
}
// A modeled playable population rather than a real-time headcount. Downtown
// stays active into the evening, while quiet small hours and rural blocks do not.
export function crowdDemand({cap,density,activity,network,hour,park,commerce,homes,rain=false}) {
  const evening=hour>=18&&hour<23, late=hour>=23||hour<6;
  const venue=Math.min(1,.7*park+.65*commerce+.35*homes);
  const richness=Math.min(1,Math.max(0,.50*activity+.32*network+.32*venue));
  const nightScale=late?.48:1;
  const nightBase=evening?.21*venue:0;
  const factor=Math.min(1,(density*.82+nightBase+.08)*(.45+.7*richness)*nightScale*(rain?.78:1));
  return Math.min(cap,Math.max(1,Math.round(cap*factor)));
}

// Slow devices lose only surplus ambient actors, gradually and off-camera.
// Sample sustained frame time, not a single loading frame or quality switch.
export class CrowdBudget {
  constructor(){this.t=0;this.average=.032;this.reduction=0;}
  sample(dt,active=true){
    if(!active||!Number.isFinite(dt)||dt<=0){this.t=0;return this.reduction;}
    const d=Math.min(.1,dt);this.average+=(d-this.average)*(1-Math.exp(-d/2));this.t+=d;
    if(this.t>=4){this.t=0;if(this.average>.052)this.reduction=Math.min(4,this.reduction+1);
      else if(this.average<.035)this.reduction=Math.max(0,this.reduction-1);}
    return this.reduction;
  }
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
// Junction control. Where three or more streets meet: explicit source evidence grants signals,
// otherwise use observed stops or estimated minor-road priority. Signals alternate between two axes, grouping approaches by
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
  const rank=e=>({primary:4,secondary:3,tertiary:2,primary_link:2,secondary_link:2,tertiary_link:1,residential:1,unclassified:1,living_street:1,service:0})[e.highway]??1;
  const max=Math.max(...[...node.out,...inn].map(rank)), observed=new Set();
  for(const e of inn){
    const a=e.pts.at(-2),b=e.pts.at(-1),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,fx=(b[0]-a[0])/L,fy=(b[1]-a[1])/L;
    const back=Math.max(...node.out.map(o=>o.half),e.half)+.8,side=e.half+.6;
    if(observedAt(b[0]-fx*back+fy*side,b[1]-fy*back-fx*side,7,'stop_sign').length)observed.add(e.id);
  }
  const approaches=observed.size?observed:new Set(inn.filter(e=>rank(e)<max).map(e=>e.id));

  const offset = Math.abs(Math.round(node.x * 7.3 + node.y * 3.1)) % CYCLE;
  return node.ctl = {kind:observed.size?'stop':'priority',approaches,source:observed.size?'observed-stop':'estimated-priority',ref:bearingIn(inn[0]),offset};
}
// Pedestrian signal shown to people crossing parallel to axis `axis` (0/1, see axisOf) at a signal junction:
// {state: 'walk' | 'flash' | 'dont', count}. WALK while pedestrians start to cross (more than 5 s of green left, the
// rule Traffic's pedestrians follow), then a flashing hand counting down to the end of yellow, then a steady hand.
export function stopsApproach(ctl,e){return (ctl?.kind==='stop'||ctl?.kind==='priority')&&(!ctl.approaches||ctl.approaches.has(e.id));}
export function approachControl(ctl,e){return stopsApproach(ctl,e)?ctl.marks?.get(e.id)||(ctl.kind==='priority'?'yield':'stop'):null;}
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

// Approximate traffic demand by mapped OSM road class; not measured vehicle counts.
const TRAFFIC_DEMAND = {primary: .74, secondary: .66, tertiary: .52, residential: .25,
  unclassified: .30, service: .12, living_street: .15, primary_link: .72, secondary_link: .62, tertiary_link: .49};
// Reconfirm the full mapped way before carrying a historical count to its split
// edges. A changed/reused OSM ID must not inherit stale data.
export function trafficGeometrySignature(points){
  if(!Array.isArray(points)||points.length<2||points.some(p=>!Array.isArray(p)||!p.slice(0,2).every(Number.isFinite)||p.length<2))return null;
  const terms=points.map(([x,y])=>Math.round(x*100)+','+Math.round(y*100));
  const forward=terms.join(';'),reverse=terms.reverse().join(';');return forward<reverse?forward:reverse;
}
export function verifiedAADT(road){
  const row=Object.hasOwn(TRAFFIC_COUNTS,road.id)?TRAFFIC_COUNTS[road.id]:null;
  return row&&row[4]===trafficGeometrySignature(road.points)?row[0]:null;
}
export function demandFor(e) {
  const aadt = e.aadt;
  // Historical two-direction AADT informs relative demand only; the game does not
  // simulate exact hourly counts. Square-root compresses extremes on limited budgets.
  return aadt ? Math.max(.1, Math.min(1, Math.sqrt(aadt / 22000))) : TRAFFIC_DEMAND[e.highway] ?? .48;
}
// Counted traffic × hourly share × seconds on this road / seconds per hour.
// Two directed edges represent one combined-direction counter.
// NY 31, station 004341. Monday starts the simulated week.
const weekday = [49.0, 24.97, 16.02, 22.98, 63.98, 145.21, 394.66, 955.75, 1114.85, 988.31, 1054.83, 1214.57, 1277.76, 1227.76, 1230.83, 1315.1, 1357.57, 1350.9, 1002.74, 746.61, 541.89, 329.64, 177.6, 108.93];
const weekend = [81.84, 42.63, 29.75, 25.76, 46.15, 57.26, 130.62, 247.93, 471.32, 756.16, 990.09, 1150.85, 1197.63, 1176.22, 1129.02, 1079.8, 1020.97, 904.79, 736.78, 577.23, 421.51, 289.01, 187.42, 121.47];
const annualDaily = weekday.reduce((sum,v,i) => sum + (261*v + 104*weekend[i])/365, 0);
export function hourlyShare(hour, day = 0) {
  const start = Math.floor(hour), blend = hour - start;
  const sample = h => ((day + Math.floor(h/24))%7 >= 5 ? weekend : weekday)[h%24];
  return (sample(start)*(1-blend) + sample(start+1)*blend) / annualDaily;
}
export function vehicleLoad(edge, metres, intensity) {
  const daily = edge.aadt ?? 22000 * demandFor(edge) ** 2;
  const travelSeconds = metres / (.75 * edge.speed);
  return daily * intensity * travelSeconds / 3600 / (edge.oneway ? 1 : 2);
}

export function streetLife(x, y, hour, rain = false, day = 0) {
  const bx = Math.floor(x/200), by = Math.floor(y/200);
  const i = Math.floor(x/20), j = Math.floor(y/20);
  let residents = 0, jobs = 0, park = 0, shops = 0, parking = 0;
  for (let dx=-1; dx<=1; dx++) for (let dy=-1; dy<=1; dy++) {
    const block = BLOCKS[(bx+dx)+':'+(by+dy)];
    if (block) {
      residents += block[0];
      jobs += block[1];
    }
  }
  // A park attracts people to the sidewalk outside its boundary too.
  for (let dx=-2; dx<=2; dx++) for (let dy=-2; dy<=2; dy++) {
    const kind = PLACES[(i+dx)+':'+(j+dy)];
    if (kind === 1) park++;
    if (kind === 2) parking++;
    if (kind === 3) shops++;
  }
  const work = Math.max(0, Math.min(1,(hour-6)/3,(20-hour)/3));
  const light = Math.max(0, Math.min(1,(hour-5)/3,(22-hour)/3));
  const recreation = Math.min(1,park/6) * light * (rain ? .28 : 1);
  const retail = Math.min(1,shops/5) * (hour>=8 && hour<22 ? 1 : .12);
  const homes = Math.min(1,Math.sqrt(residents/1800));
  const offices = Math.min(1,Math.sqrt(jobs/2500)) * work * (day%7 >= 5 ? .38 : 1);
  const lot = PLACES[i+':'+j] === 2;
  const access = lot ? .12 : Math.max(.27,1-parking/25);
  const activity = (.25 + .41*homes + .56*offices + .8*recreation + .45*retail) * access;
  return {activity, recreation, lot, residents, jobs, park:Math.min(1,park/6),commerce:Math.min(1,shops/5),homes};
}

const SPAWN_CELL = 100, SPAWN_MARGIN = 12, SPAWN_STEP = 20;
const cellKey = (x, y) => Math.floor(x / SPAWN_CELL) + ':' + Math.floor(y / SPAWN_CELL);
const laneFor = (e,c=0) => {
  const offsets=e.driveOffsets||(e.driveOffsets=trafficLaneOffsets(e,LANE));
  const i=typeof c==='number'?c:c.bus?offsets.length-1:c.laneIndex||0;
  return offsets[Math.max(0,Math.min(offsets.length-1,i))];
};
// Use graph revision data, not player-centred random road selection on every frame.
// Index finite legal lane slots by cell; each slot represents an equal-sized stretch
// of carriageway. Short stretches get proportionately less demand.
function carSpawnIndex(graph, regional) {
  const index = new Map();
  for (const e of graph.edges) {
    const margin = Math.max(SPAWN_MARGIN, e.half + 5), len = e.len - margin * 2;
    if (len < 4) continue;
    const n = Math.ceil(len / SPAWN_STEP), step = len / n;
    for (let i = 0; i < n; i++) {
      const s = margin + (i + .5) * step, offsets=e.driveOffsets||(e.driveOffsets=trafficLaneOffsets(e,LANE));
      for(let li=0;li<offsets.length;li++){
        const p=lanePoint(e,s,offsets[li],along),key=cellKey(p.x,p.y);
        if(!index.has(key))index.set(key,[]);
        index.get(key).push({e,s,p,step:step/offsets.length,laneIndex:li,weight:(regional?vehicleLoad(e,e.len/n,1):demandFor(e)*step)/offsets.length});
      }
    }
  }
  return index;
}
function weightedPick(a, total, rand) {
  let r = rand() * total;
  for (const s of a) { r -= s.weight; if (r <= 0) return s; }
  return a.at(-1);
}
const BUS_EXTRA = 6; // bus riders may briefly push the crowd this far over maxPeds
// Fictional daily service windows, not actual organizations' routes or timetables.
// Service windows and roles are invented for the game. They are not a
// representation of a real institution's schedules or operations.
export const CITY_SERVICE={
 school:{kind:'bus',label:'School bus',dwell:6},mail:{kind:'van',label:'Postal carrier',dwell:13,worker:'mailCarrier'},
 refuse:{kind:'plow',label:'Municipal collection',dwell:13,worker:'cityWorker'},
 parcel:{kind:'van',label:'Parcel courier',dwell:13,worker:'parcelCarrier'},
 supply:{kind:'van',label:'Restaurant supply',dwell:13,worker:'parcelCarrier'},
 construction:{kind:'pickup',label:'Construction crew',dwell:14,worker:'workCrew'},
 utility:{kind:'van',label:'Utility crew',dwell:14,worker:'workCrew'},
 landscaping:{kind:'pickup',label:'Landscaping crew',dwell:14,worker:'gardenWorker'},
 parks:{kind:'pickup',label:'Park maintenance',dwell:14,worker:'gardenWorker'},
 tow:{kind:'pickup',label:'Roadside assistance',dwell:11,worker:'cityWorker'},
 ambulance:{kind:'van',label:'Medical response',dwell:11},fire:{kind:'plow',label:'Fire response',dwell:11,worker:'firefighter'},
 sweeper:{kind:'plow',label:'Street sweeping',dwell:0},leaf:{kind:'plow',label:'Leaf collection',dwell:12,worker:'gardenWorker'},
 salt:{kind:'plow',label:'Winter road treatment',dwell:0}
};
// Explicit phone-only role, not part of ambient municipal service family enumeration.
Object.defineProperty(CITY_SERVICE,'police-assist',{value:Object.freeze({kind:'police',label:'Police assistance',dwell:11,worker:'policeOfficer'})});
export function serviceOnDuty(role,h,season,weather){
  return role==='school'?h>=7&&h<9||h>=14&&h<16:role==='mail'?h>=9&&h<16:
    role==='refuse'?h>=7&&h<15:role==='parcel'?h>=8&&h<18:role==='supply'?h>=7&&h<16:
    role==='sweeper'?h>=5&&h<12&&season==='spring':role==='parks'?h>=8&&h<17&&season==='summer':
    role==='leaf'?h>=8&&h<16&&season==='fall':role==='salt'?season==='winter'&&['snow','sleet'].includes(weather):
    role==='landscaping'?h>=8&&h<17&&season!=='winter':
    ['construction','utility'].includes(role)?h>=8&&h<17:true;
}
export function serviceRoadEligible(e){
  const t=e?.driveTags||{},denied=['private','no','permit','restricted','military','customers','destination'];
  return !!e&&['residential','tertiary','unclassified','living_street'].includes(e.highway)&&e.len>=40&&!(t.bridge&&t.bridge!=='no')&&!(t.tunnel&&t.tunnel!=='no')&&![t.access,t.vehicle,t.motor_vehicle].some(v=>denied.includes(v));
}
export function serviceWalkClear(a,b,ctx){
  if(!a||!b)return false;const len=Math.hypot(a.x-b.x,a.y-b.y);
  if(len<.5||len>7)return false;const n=Math.max(1,Math.ceil(len/.4));
  for(let i=0;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n;if(ctx.sidewalk?.(x,y)!==true||ctx.blocked?.(x,y))return false;}
  return true;
}
export function serviceRoleAt(e,p,hour,sites=[],active=[],world={}){
  const h=Number(hour);if(!Number.isFinite(h)||!serviceRoadEligible(e)||active.filter(Boolean).length>=2)return null;
  if(world.incident&&Math.hypot(p.x-world.incident.x,p.y-world.incident.y)<100){const response=world.incident.shaken>4?(world.serial%2?'ambulance':'fire'):'tow';if(!active.includes(response))return response;}
  const near=kind=>sites.some(s=>s.kind===kind&&Math.hypot(p.x-s.x,p.y-s.y)<180);
  if(!active.includes('school')&&((h>=7&&h<9)||(h>=14&&h<16))&&near('school'))return 'school';
  if(!active.includes('mail')&&h>=9&&h<16&&e.highway==='residential'&&near('home'))return 'mail';
  // Other work vehicles occupy existing traffic slots, with varied fictional
  // service activity by environment and season. Never infer real routes.
  if(world.serial==null||world.serial%3!==0)return null;
  const roles=[];
  if(h>=7&&h<15&&near('home'))roles.push('refuse');
  if(h>=8&&h<18&&near('home'))roles.push('parcel');
  if(h>=7&&h<16&&near('commerce'))roles.push('supply');
  if(h>=8&&h<17)roles.push('construction','utility');
  if(h>=8&&h<17&&near('home')&&world.season!=='winter')roles.push('landscaping');
  if(h>=8&&h<17&&near('park')&&world.season==='summer')roles.push('parks');
  if(h>=5&&h<12&&world.season==='spring')roles.push('sweeper');
  if(h>=8&&h<16&&world.season==='fall')roles.push('leaf');
  if(world.season==='winter'&&['snow','sleet'].includes(world.weather))roles.push('salt');
  if(world.serial%9===0)roles.push('tow');
  if(world.serial%15===0)roles.push('ambulance','fire');
  const eligible=roles.filter(r=>!active.includes(r));return eligible.length?eligible[Math.floor(world.serial/3)%eligible.length]:null;
}
export function serviceStopAt(e,s){return Math.min(e.len-20,s+18);}
export function serviceGreeting(role){
  return ({mail:'Morning! Just making my rounds.',school:'Everyone stay safe out there.',refuse:'Collection day. We are just about finished here.',parcel:'A few stops left before lunch.',supply:'The dinner rush does not wait.',construction:'Just finishing up the work area.',utility:'Making sure everything stays in good shape.',landscaping:'These leaves are keeping us busy.',parks:'Thanks for looking after the park.',tow:'Helping somebody get rolling again.',ambulance:'Give us a little room, please.',fire:'Everything is under control.','police-assist':'We are here to help.',sweeper:'Keeping the street clean.',leaf:'It is leaf season again.',salt:'Stay warm, and watch your footing.'}[role]||'Good to see you out here.');
}
export class Traffic {
  // busHub {x, y}: the bus station. Buses start there, loop through nearby streets, stop every few hundred
  // metres (and at the hub) to let pedestrians off and on, and turn back toward the hub when far away.
  constructor(graph, {maxCars = 10, maxPeds = 16, seed = 7, busHub = null, maxBuses = 2, regional = false} = {}) {
    this.regional = regional;
    this.fuelSeed=seed;this.ambientStops=new AmbientStops();this.venueSites=[];this.venueRevision=0;
    this.busHub = busHub; this.maxBuses = maxBuses; this.boarded = 0; this.alighted = 0;
    this.g = graph; this.foot=footGraph([]); this.maxCars = maxCars; this.maxPeds = maxPeds; this.cars = []; this.peds = []; this.nextId = 1; this.t = 0; this.events = [];
    let s = seed; this.rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    // Car arrivals/routes must not change pedestrian personality or conversation streams.
    let carSeed = (seed * 48271) % 2147483647 || 1;
    this.carRand = () => ((carSeed = (carSeed * 16807) % 2147483647) / 2147483647);
  }
  get g() { return this._g; }
  set g(graph) { // the road graph grows as chunks stream in: recompute the edges arriving at the bus hub
    this._g = graph; const H = this.busHub;
    this.carSpawnGrid = carSpawnIndex(graph, this.regional); this.carLocal = null;this.pedSlotCache=null;
    this.hubEdges = H ? graph.edges.filter(e => e.len > 25 && Math.hypot(e.pts.at(-1)[0] - H.x, e.pts.at(-1)[1] - H.y) < 90) : [];
  }
  set ambientVenues(sites){this.venueSites=sites;this.venueRevision++;}
  set footPaths(graph){this.foot=graph;this.pedSlotCache=null;this.pedActivityCache=null;}
  localPedSlots(P){
    const key=Math.floor(P.x/25)+':'+Math.floor(P.y/25);
    if(this.pedSlotCache?.key===key)return this.pedSlotCache.slots;
    const slots=[],center={x:(Math.floor(P.x/25)+.5)*25,y:(Math.floor(P.y/25)+.5)*25};
    const edges=[...this.g.edges,...this.foot.edges];
    for(const e of this.g.edges)if(!e.to.out.some(n=>n.to===e.from&&n.road===e.road))
      edges.push({...e,from:e.to,to:e.from,pts:e.pts.slice().reverse()});
    for(const e of edges){
      if(Math.min(Math.hypot(e.from.x-center.x,e.from.y-center.y),Math.hypot(e.to.x-center.x,e.to.y-center.y))>e.len+115)continue;
      const margin=e.walkway?Math.min(1,e.len*.15):Math.min(e.len*.35,e.half+2);
      if(e.len< (e.walkway?3:12))continue;
      const length=e.len-margin*2,n=Math.max(1,Math.ceil(length/9));
      for(let i=0;i<n;i++){
        const s=margin+(i+.5)*length/n,q=along(e,s),d=Math.hypot(q.x-center.x,q.y-center.y);
        if(d<115)slots.push({e,s,q,ahead:along(e,Math.min(e.len,s+13))});
      }
    }
    this.pedSlotCache={key,slots};return slots;
  }
  pickNearbyPed(P,ctx){
    const slots=this.localPedSlots(P);if(!slots.length)return null;
    // Sample several nearby legal candidates; favor walking toward the player's
    // neighborhood from the edge of view, rather than spawning a full grid away.
    let best=null;
    // A cheap geometry-only shortlist catches narrow portrait approaches
    // which a random sample of all neighborhood slots would rarely hit.
    // Exact frustum, painted pavement and collision checks still decide spawn.
    const forward=ctx.viewer;
    const halfWidth=Math.tan((forward?.fov||62)*Math.PI/360)*(forward?.aspect||1);
    const approaches=forward?slots.filter(({q,ahead})=>{
      const dx=q.x-P.x,dy=q.y-P.y,d=Math.hypot(dx,dy);
      if(d<15||d>88)return false;
      const x=ahead.x-P.x,y=ahead.y-P.y,front=x*forward.x+y*forward.y;
      return front>4&&front<78&&Math.abs(x*forward.y-y*forward.x)<halfWidth*front+3;
    }):[];
    for(let i=0;i<20;i++){
      const sample=i<12&&approaches.length?approaches:slots;
      const slot=sample[Math.floor(this.rand()*sample.length)],{e,s}=slot;
      const p=this.pedPoint(e,s,(this.rand()<.5?-1:1)*(e.half+2.2),ctx,true);
      if(!p||ctx.sidewalk?.(p.x,p.y)!==true||!ctx.hidden(p.x,p.y))continue;
      const d=Math.hypot(p.x-P.x,p.y-P.y);
      if(d<17||d>85||this.peds.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<2.2))continue;
      // Keep a small natural spread, not a line of people on one narrow path.
      if(this.peds.filter(o=>o.e?.road===e.road&&Math.hypot(o.x-p.x,o.y-p.y)<12).length>=3)continue;
      const local=streetLife(p.x,p.y,this.hour,this.rain,this.day);if(local.lot)continue;
      const approach=(Math.cos(p.heading)*(P.x-p.x)+Math.sin(p.heading)*(P.y-p.y))/d;
      const front=ctx.viewer?(ctx.viewer.x*(p.x-P.x)+ctx.viewer.y*(p.y-P.y))/d:0;
      // Prefer a real approach which soon enters the view, not an actor
      // placed in sight. If no such continuation exists, retain ordinary trips.
      let arrives=false;
      for(const advance of [6,12,18]){const q=along(e,Math.min(e.len,s+advance),p.side);if(ctx.hidden(q.x,q.y)||ctx.sidewalk?.(q.x,q.y)!==true||ctx.blocked?.(q.x,q.y))continue;
        // Require paved support at each intermediate offset, not a straight
        // chord across yards or a step into an unverified market interior.
        let clear=true;for(let k=2;k<advance;k+=2){const mid=along(e,Math.min(e.len,s+k),p.side);if(ctx.sidewalk?.(mid.x,mid.y)!==true||ctx.blocked?.(mid.x,mid.y)){clear=false;break;}}
        if(clear){arrives=true;break;}}
      const score=local.activity+Math.max(0,approach)*.8+Math.max(-.25,front)*.4+(e.walkway?.4:0)-Math.abs(d-30)/80+(arrives?2.4:0);
      if(!best||score>best.score)best={e,s,p,score};
    }
    return best;
  }
  get buses() { return this.cars.filter(c => c.bus); }
  // Recompute only when the player moves into a new 25 m cell or the streamed roads change.
  localCarDemand(P) {
    const key = Math.floor(P.x / 25) + ':' + Math.floor(P.y / 25);
    if (this.carLocal?.key === key) return this.carLocal;
    const x = (Math.floor(P.x / 25) + .5) * 25, y = (Math.floor(P.y / 25) + .5) * 25;
    const slots = []; let weight = 0, len = 0;
    for (let gx = Math.floor((x - 220) / SPAWN_CELL); gx <= Math.floor((x + 220) / SPAWN_CELL); gx++)
      for (let gy = Math.floor((y - 220) / SPAWN_CELL); gy <= Math.floor((y + 220) / SPAWN_CELL); gy++)
        for (const slot of this.carSpawnGrid.get(gx + ':' + gy) || []) {
          const d = Math.hypot(slot.p.x - x, slot.p.y - y);
          if (d < 220) { slots.push(slot); weight += slot.weight; len += slot.step; }
        }
    // Sparse residential lanes support fewer active cars than a network of main streets.
    // Rendering caps remain unchanged on Low and High.
    const factor = this.regional ? Math.min(1,weight*hourlyShare(17)/Math.max(1,this.maxCars)) : len ? Math.min(1, (.45 + 1.4 * weight / len) * Math.min(1, .7 + len / 2400)) : 0;
    return this.carLocal = {key, slots, weight, factor};
  }
  carSpawnClear(p, ctx, spacing = 12) {
    if (!ctx.hidden(p.x, p.y) || (ctx.carSpawnAllowed && !ctx.carSpawnAllowed(p.x, p.y))) return false;
    return !this.cars.some(c => Math.hypot(c.x - p.x, c.y - p.y) < spacing)
      && !(ctx.obstacles || []).some(o => Math.hypot(o.x - p.x, o.y - p.y) < 5 + (o.r || 0));
  }
  // Sample the real connected lane ahead, including the most natural single
  // continuation at a nearby intersection. This is a spawn ranking only;
  // the same AI subsequently chooses and drives its own actual legal route.
  carFeederScore(slot,P,ctx) {
    if(!this.regional||!ctx.viewer)return 0;
    const {e,s,laneIndex}=slot,remaining=e.len-s;
    let next=null,best=-Infinity;
    if(remaining<43){
      const incoming=bearingIn(e);
      for(const q of e.to.out){
        if(q.to===e.from||q.len<4)continue;
        const turn=Math.cos(along(q,0).heading-incoming),score=turn+((q.name&&q.name===e.name)?.8:0);
        if(score>best){best=score;next=q;}
      }
    }
    let rank=0;
    for(const [distance,bonus] of [[12,1],[26,.92],[42,.72]]){
      const q=distance<=remaining?lanePoint(e,s+distance,laneFor(e,laneIndex),along):next?lanePoint(next,Math.min(next.len,distance-remaining),laneFor(next,laneIndex),along):null;
      if(!q||Math.hypot(q.x-P.x,q.y-P.y)>100||ctx.hidden(q.x,q.y))continue;
      if(ctx.carPathAllowed?.(q.x,q.y,q.heading,false)===false)continue;
      rank=Math.max(rank,bonus);
    }
    return rank;
  }
  pickCarSpot(P, ctx) {
    const {slots, weight} = this.localCarDemand(P);
    if(!weight)return null;
    if(!this.regional||!ctx.viewer){
      for(let k=0;k<10;k++){const slot=weightedPick(slots,weight,this.carRand),d=Math.hypot(slot.p.x-P.x,slot.p.y-P.y);if(d>(this.regional?30:45)&&d<(this.regional?119:200)&&this.carSpawnClear(slot.p,ctx))return slot;}
      return null;
    }
    const view=ctx.viewer,angle=Math.round(Math.atan2(view.y,view.x)*12/Math.PI),key=this.carLocal.key+':'+angle;
    if(this.feederCache?.slots!==slots||this.feederCache?.key!==key){
      // Cheap view-cone prefilter. Do not run visibility/ground tests over
      // every local road on every frame; those remain bounded per arrival.
      const candidates=slots.filter(({p})=>{
        const dx=p.x-P.x,dy=p.y-P.y,d=Math.hypot(dx,dy);if(d<31||d>118)return false;
        const ax=dx+Math.cos(p.heading)*30,ay=dy+Math.sin(p.heading)*30,forward=ax*view.x+ay*view.y,lateral=Math.abs(ax*view.y-ay*view.x);
        return forward>2&&forward<105&&lateral<forward*1.12+12;
      });
      this.feederCache={slots,key,candidates,weight:candidates.reduce((n,q)=>n+q.weight,0)};
    }
    const feed=this.feederCache;let fallback=null,bestSlot=null,bestScore=-Infinity;
    for(let k=0;k<16;k++){
      const useFeed=k<10&&feed.weight>0,slot=weightedPick(useFeed?feed.candidates:slots,useFeed?feed.weight:weight,this.carRand);
      if(!slot)continue;const {p}=slot,d=Math.hypot(p.x-P.x,p.y-P.y);
      if(d<=30||d>=119||!this.carSpawnClear(p,ctx))continue;
      // A whole ordinary body (including a long pickup) must begin hidden;
      // this never deliberately fills the view using invisible teleportation.
      if(![-3.2,3.2].every(v=>ctx.hidden(p.x+Math.cos(p.heading)*v,p.y+Math.sin(p.heading)*v)))continue;
      fallback ||=slot;
      const score=this.carFeederScore(slot,P,ctx)*2.7-Math.abs(d-47)/100;
      if(score>bestScore){bestScore=score;bestSlot=slot;}
      if(bestScore>2.5)break;
    }
    return bestSlot||fallback;
  }
  // Service arrivals use a bounded shortlist of the same public-road slots,
  // rather than hoping a regular AADT-weighted arterial arrival is suitable.
  pickServiceSpot(P,ctx){
    if(!this.regional||(!ctx.emergencyRequest&&this.cars.filter(c=>c.service).length>=2))return null;
    const anchor=ctx.emergencyRequest||P;
    const active=this.cars.map(c=>c.service),{slots}=this.localCarDemand(anchor),sites=(this.serviceSites||[]).filter(q=>Math.hypot(q.x-P.x,q.y-P.y)<320);
    const incident=this.cars.find(c=>!c.bus&&!c.hw&&!c.service&&!c.gregJob&&(c.fuelLitres<=0||c.shaken>1.4)&&Math.hypot(c.x-P.x,c.y-P.y)<160);
    let best=null,planChecks=0;
    for(const slot of slots){
      const {p,e,s}=slot,d=Math.hypot(p.x-anchor.x,p.y-anchor.y);
      if(d<32||d>119||s<9||s>e.len-9)continue;
      const role=ctx.emergencyRequest?.role||serviceRoleAt(e,p,this.hour,sites,active,{serial:this.nextId,season:ctx.season,weather:ctx.weather,incident});
      if(!role||!this.carSpawnClear(p,ctx,role==='school'?15:12))continue;
      const half=CITY_SERVICE[role].kind==='bus'?6.2:CITY_SERVICE[role].kind==='plow'?3.35:3.1;
      if(![-half,half].every(offset=>{const x=p.x+Math.cos(p.heading)*offset,y=p.y+Math.sin(p.heading)*offset;return ctx.hidden(x,y)&&ctx.carSpawnAllowed?.(x,y)!==false&&ctx.carPathAllowed?.(x,y,p.heading,role==='school')!==false;}))continue;
      const ahead=lanePoint(e,Math.min(e.len,s+25),laneFor(e,slot.laneIndex),along),score=(ctx.hidden(ahead.x,ahead.y)?0:30)-Math.abs(d-65);
      if(best&&score<=best.score)continue;if(ctx.emergencyRequest&&++planChecks>24)break;
      const plan=ctx.emergencyRequest?this.serviceStopPlan({e,s,x:p.x,y:p.y,service:role},ctx):null;if(ctx.emergencyRequest&&!plan)continue;
      if(!best||score>best.score)best={...slot,role,score,plan,request:ctx.emergencyRequest?.id,incident:!!ctx.emergencyRequest||!!incident&&['tow','ambulance','fire'].includes(role)&&Math.hypot(p.x-incident.x,p.y-incident.y)<100};
    }
    return best;
  }
  // Choose a short, entirely verified sidewalk approach; prefer nearby
  // rendered curb fixtures without claiming their estimates are surveyed.
  serviceStopPlan(c,ctx){
    if(!serviceRoadEligible(c.e))return null;
    const fixtureKind=c.service==='mail'?new Set(['mailbox_home','post_box']):c.service==='refuse'?new Set(['bin']):null;
    const fixtures=fixtureKind?(ctx.serviceFixtures?.(c.x,c.y,55)||[]).filter(f=>fixtureKind.has(f.k)):[];
    let best=null;
    for(const delay of [18,12,24,30]){
      const s=Math.min(c.e.len-20,c.s+delay);if(s<c.s+9)continue;
      const start=this.pedPoint(c.e,s,c.e.half+2.2,ctx);
      for(const distance of [5,4,6]){
        const end=this.pedPoint(c.e,s+distance,c.e.half+2.2,ctx);
        if(!serviceWalkClear(start,end,ctx))continue;
        const fixture=fixtures.filter(f=>Math.hypot(f.x-end.x,f.y-end.y)<4.5).sort((a,b)=>Math.hypot(a.x-end.x,a.y-end.y)-Math.hypot(b.x-end.x,b.y-end.y))[0]||null;
        const score=(fixture?20-Math.hypot(fixture.x-end.x,fixture.y-end.y):0)-Math.abs(delay-18)*.1-Math.abs(distance-5)*.1;
        if(!best||score>best.score)best={e:c.e,s,start,end,fixture:fixture?{x:fixture.x,y:fixture.y,k:fixture.k}:null,score};
      }
    }
    return best;
  }
  // Through routes favour the same street and main roads. Service alleys are
  // occasional destinations, not the default path. Existing pedestrian routing is separate.
  nextCarEdge(e) {
    const routes = e.to.out.filter(n => n.to !== e.from);
    if (!routes.length) return e.to.out.length === 1 ? e.to.out[0] : null;
    const a = bearingIn(e), choices = routes.map(n => {
      const b = along(n, 0).heading, straight = Math.max(0, Math.cos(b - a));
      return {edge: n, weight: (.3 + demandFor(n)) * (1 + 2.2 * straight + (e.name && e.name === n.name ? 1.8 : 0))};
    });
    return weightedPick(choices, choices.reduce((sum, n) => sum + n.weight, 0), this.carRand).edge;
  }
  // Bus: pick the next edge, turning toward the hub once more than 320 m from it.
  busEdge(e) {
    const out = e.to.out.filter(n => n.to !== e.from || e.to.out.length === 1); if (!out.length) return null;
    const H = this.busHub, far = Math.hypot(e.to.x - H.x, e.to.y - H.y) > 320;
    if (!far) return out[Math.floor(this.rand() * out.length)];
    return out.reduce((b, n) => Math.hypot(n.to.x - H.x, n.to.y - H.y) < Math.hypot(b.to.x - H.x, b.to.y - H.y) ? n : b);
  }
  busStop(c, ctx = {}) {
    const riderCap=Math.min(this.maxPeds,ctx.pedCap??this.maxPeds,this.populationTarget?.peds??this.maxPeds)+BUS_EXTRA;
    c.state = 'stop'; c.dwell = 7; c.toStop = 230 + this.rand() * 140;
    const door = along(c.e, c.s, c.e.half + 1.6); c.door = {x: door.x, y: door.y};
    // Riders step off onto the sidewalk.
    const off = c.atHub ? 2 + Math.floor(this.rand() * 3) : Math.floor(this.rand() * 3);
    for (let i = 0; i < off && this.peds.length < riderCap; i++) {
      const s=Math.max(0,c.s-i*1.0),q=this.pedPoint(c.e,s,c.e.half+2.2,ctx);
      if(!q||this.peds.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<.7))continue;
      this.peds.push(this.person({id: 'ped' + this.nextId++, e: c.e, s, state: 'walk', flee: 0, look: Math.floor(this.rand() * 128), ...q, fromBus: c.id},ctx));
      this.alighted++;
    }
    // At the hub, a few people are already waiting on the platform.
    if (c.atHub) for (let i = 0, n = 1 + Math.floor(this.rand() * 3); i < n && this.peds.length < riderCap; i++) {
      const s=Math.min(c.e.len,c.s+5+i*2.5),q=this.pedPoint(c.e,s,c.e.half+2.2,ctx);
      if(!q||!this.pedTrace(q,c.door,ctx)||this.peds.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<.7))continue;
      this.peds.push(this.person({id: 'ped' + this.nextId++, e: c.e, s, state: 'board', bus: c.id, flee: 0, look: Math.floor(this.rand() * 128), ...q},ctx));
    }
    // Waiting pedestrians nearby walk to the door.
    for (const p of this.peds) if (p.state === 'walk' && !p.cross && !p.visit && !p.fromBus && Math.hypot(p.x - c.door.x, p.y - c.door.y) < 22 && this.pedTrace(p,c.door,ctx) && this.rand() < .7) { p.state = 'board'; p.bus = c.id; }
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
  // Enumerate actual route approach slots near the existing stall, instead
  // of hoping an arbitrary citywide random road happens to reach its sidewalk.
  // Cached by graph revision and bounded in both sampling and clearance checks.
  pickShopArrival(shop,ctx) {
    if(this.shopSlotGraph!==this.g||this.shopSlotFoot!==this.foot){this.shopSlotGraph=this.g;this.shopSlotFoot=this.foot;this.shopSlotCache=new Map();}
    const key=shop.id+':'+shop.x+':'+shop.y;
    if(!this.shopSlotCache.has(key)){
      // Public routines reuse the bounded player-local approach cache (9m
      // spacing). Existing kiosks keep their denser 4m approach search.
      const slots=shop.routine?this.localPedSlots(ctx.player).filter(({q})=>Math.hypot(q.x-shop.x,q.y-shop.y)<34).map(({e,s,q})=>({e,s,d:Math.hypot(q.x-shop.x,q.y-shop.y)})):[];
      for(const e of shop.routine?[]:[...this.g.edges,...this.foot.edges]){
        if(Math.min(...[e.pts[0],e.pts.at(-1)].map(q=>Math.hypot(q[0]-shop.x,q[1]-shop.y)))>e.len+36)continue;
        const margin=e.walkway?Math.min(1,e.len*.15):Math.min(e.len*.35,e.half+2);
        if(e.len<(e.walkway?3:12))continue;
        for(let s=margin;s<e.len-margin;s+=4){
          const q=along(e,s),d=Math.hypot(q.x-shop.x,q.y-shop.y);
          if(d<34)slots.push({e,s,d});
        }
      }
      slots.sort((a,b)=>a.d-b.d);
      if(this.shopSlotCache.size>=48)this.shopSlotCache.delete(this.shopSlotCache.keys().next().value);
      this.shopSlotCache.set(key,slots.slice(0,120));
    }
    const slots=this.shopSlotCache.get(key),offset=Math.floor(this.rand()*Math.max(1,slots.length));
    for(let i=0;i<Math.min(shop.routine?10:24,slots.length);i++){
      const {e,s}=slots[(offset+i)%slots.length];
      for(const side of [-1,1]){
        const p=this.pedPoint(e,s,side*(e.half+2.2),ctx);
        if(!p||Math.hypot(p.x-ctx.player.x,p.y-ctx.player.y)<12||!ctx.hidden(p.x,p.y)||
          this.peds.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<1.2))continue;
        const visitPoint=shopStop(shop,p,ctx,this.peds);
        if(visitPoint&&(!shop.routine||!ctx.hidden(visitPoint.x,visitPoint.y)))return {e,s,p,visitPoint};
      }
    }
    return null;
  }
  // Bounded local activity estimate: road length and real connected junctions
  // within a walkable neighborhood, plus the mapped transit center. The factor
  // shapes the existing crowd budget; it is not a measured Rochester headcount.
  pedActivity(P,ctx) {
    if(!ctx.sidewalk)return 1; // callers without the mapped surface layer
    const cached=this.pedActivityCache;
    if(cached?.graph===this.g&&cached?.foot===this.foot&&Math.hypot(P.x-cached.x,P.y-cached.y)<35)return cached.factor;
    const R=135, seen=new Set();let length=0,majorLength=0,junctions=0;
    for(const e of [...this.g.edges,...this.foot.edges]){
      const id=e.road+':'+[e.from.k,e.to.k].sort().join('|');if(seen.has(id))continue;seen.add(id);
      for(let i=1;i<e.pts.length;i++){
        const [ax,ay]=e.pts[i-1],[bx,by]=e.pts[i],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
        if(L<.01)continue;
        const px=ax-P.x,py=ay-P.y,b=(px*dx+py*dy)/L,disc=b*b-(px*px+py*py-R*R);
        if(disc<=0)continue;
        const root=Math.sqrt(disc),span=Math.max(0,Math.min(L,-b+root)-Math.max(0,-b-root));
        length+=span;majorLength+=span*(e.classSpeed>=11?1:e.classSpeed>=10?.65:0);
      }
    }
    for(const n of this.g.nodes.values()){
      if(Math.hypot(n.x-P.x,n.y-P.y)>R)continue;
      if(new Set([...n.out.map(e=>e.to.k),...n.in.map(e=>e.from.k)]).size>=3)junctions++;
    }
    const H=this.busHub,transit=H?Math.max(0,1-Math.hypot(H.x-P.x,H.y-P.y)/260):0;
    // A dense residential grid is not automatically as busy on foot as the
    // downtown main-street network. These are conservative activity proxies.
    const score=Math.max(.35*Math.min(1,length/1000)+.35*Math.min(1,majorLength/400)+.30*Math.min(1,junctions/8),transit>.15?1:0);
    const factor=.34+.66*score;
    this.pedActivityCache={graph:this.g,foot:this.foot,x:P.x,y:P.y,factor};return factor;
  }
  pedestrianPersona(ctx={}) {
    if(!Number.isFinite(ctx.hour))return personaFor(this.rand());
    const h=((ctx.hour%24)+24)%24,rush=h>=7&&h<10||h>=16&&h<18.7,lunch=h>=11&&h<15;
    const evening=h>=17.5&&h<21&&!ctx.rain&&(this.localLife?.commerce??0)>.15;
    const weights=[['commuter',rush?8:lunch||evening?3:4],['stroller',ctx.rain?1:lunch||evening?5:2],['phone',2],['talker',ctx.rain?1:lunch||evening?4:2],['jogger',h>=6&&h<9?2:evening?.65:1]];
    let n=this.rand()*weights.reduce((sum,[,w])=>sum+w,0);
    for(const [k,w] of weights){n-=w;if(n<0)return k;}return 'commuter';
  }
  // Pedestrians use either side of a street regardless of motor-vehicle one-way restrictions.
  // A journey retains its chosen consecutive streets until arrival; these are simulated trips,
  // not claims about real Rochester commuters or businesses.
  pedOut(e) {
    const node = e.to, out = [...node.out];
    for (const n of node.in || []) if (!out.some(o => o.to === n.from && o.road === n.road)) {
      out.push({...n, from: node, to: n.from, pts: n.pts.slice().reverse()});
    }
    return out.filter(n => n.len > (e.walkway?.6:9));
  }
  pedJourney(p) {
    const route = []; let e = p.e;
    for (let i = 0, count = 2 + Math.floor(this.rand() * 4); i < count; i++) {
      const out = this.pedOut(e), forward = out.filter(n => n.to !== e.from && !route.some(q => q.from === n.to));
      const choices = forward.length ? forward : out; if (!choices.length) break;
      if (this.regional && choices.length > 1) {
        const options = choices.map(edge => {
          const place = streetLife(edge.to.x,edge.to.y,this.hour,this.rain,this.day);
          return {edge,weight:place.activity * (edge.highway === 'service' ? .15 : 1)};
        });
        e = weightedPick(options,options.reduce((sum,q)=>sum+q.weight,0),this.rand).edge;
      } else e = choices[Math.floor(this.rand() * choices.length)];
      route.push(e);
    }
    p.journey = route; p.destination = route.at(-1)?.to.k || p.e.to.k;
  }
  // Choose an offset on a mapped sidewalk rather than assuming a fixed road width.
  // An unavailable sidewalk layer permits the old roadside estimate; a mapped road
  // or mapped non-sidewalk surface never counts as a pavement.
  pedPoint(e, s, side, ctx, both = false) {
    if(e.walkway){
      const sign=Math.sign(side)||1;
      for(const off of [sign*.38,sign*.22,0]){
        const q=along(e,s,off);
        if(ctx.sidewalk?.(q.x,q.y)===true&&!ctx.blocked?.(q.x,q.y))return {...q,side:off};
      }
      return null;
    }
    const sign = Math.sign(side) || 1, w = Math.abs(side) || e.half + 2.2;
    const offsets = [w, w - .55, w + .55, e.half + 1.1, e.half + 2.9, e.half - .8, e.half - 1.8, e.half + 4.2].filter(v => v > 1);
    for (const direction of both ? [sign, -sign] : [sign]) for (const off of offsets) {
      const q = along(e, s, direction * off);
      if (ctx.blocked?.(q.x, q.y) || ctx.sidewalk?.(q.x,q.y) === false) continue;
      return {...q, side: direction * off};
    }
    return null;
  }
  pedTrace(a, b, ctx) {
    const L = Math.hypot(b.x-a.x,b.y-a.y), n = Math.ceil(L/.55);
    for(let i=1;i<=n;i++) if(ctx.blocked?.(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;
    return true;
  }
  // Cross from a real corner to a reachable pavement, using a continuous walking
  // segment. No one teleports from the end of one street to the next.
  pedTurn(p, ctx) {
    if (!p.journey?.length) this.pedJourney(p);
    const wanted=p.journey?.[0], alternatives=this.pedOut(p.e);
    const options=wanted?[wanted,...alternatives.filter(e=>e.to!==wanted.to)]:alternatives;
    for (const e of options) {
      const s=Math.min(e.len*.45,e.walkway?.65:Math.max(3,Math.abs(p.side)));
      const points=[this.pedPoint(e,s,p.side,ctx),this.pedPoint(e,s,-p.side,ctx)].filter(Boolean).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
      for(const q of points) {
        const L=Math.hypot(q.x-p.x,q.y-p.y);
        if(L>25 || !this.pedTrace(p,q,ctx))continue;
        if(e.walkway||p.e.walkway){
          // Continuous paved corner; never cut a grass/lawn corner or a road.
          const n=Math.max(1,Math.ceil(L/.3));let clear=true;
          for(let i=0;i<=n;i++)if(ctx.sidewalk?.(p.x+(q.x-p.x)*i/n,p.y+(q.y-p.y)*i/n)!==true){clear=false;break;}
          if(!clear)continue;
          if(e===wanted)p.journey.shift();else p.journey=[];
          p.cross={...q,e,s,tripEnd:!p.journey.length,detour:true};p.state='walk';return true;
        }
        // The safe straight-through signal phase protects crossings of the
        // intersecting street; other turns still give approaching cars priority.
        const a=along(p.e,p.e.len-.01), b=along(e,.01), turn=Math.abs(Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading)));
        if (turn>1.0 && turn<2.15 && L<6) { /* same corner, no carriageway crossing */ }
        else if (this.cars.some(c=>{
          if(c.speed>.5&&Math.hypot(c.x-p.e.to.x,c.y-p.e.to.y)<12)return true;
          const dx=q.x-p.x,dy=q.y-p.y,d2=dx*dx+dy*dy||1,u=Math.max(0,Math.min(1,((c.x-p.x)*dx+(c.y-p.y)*dy)/d2));
          return Math.hypot(c.x-p.x-u*dx,c.y-p.y-u*dy)<(c.bus?3.5:2.6);
        })) continue;
        if(e===wanted) p.journey.shift(); else p.journey=[];
        p.cross={...q,e,s,tripEnd:!p.journey.length}; p.state='walk'; return true;
      }
    }
    return false;
  }
  // Walking motion is rate-limited and clearance-checked on every step, including
  // after a conversation, a turn, a bus ride or fleeing. The renderer uses the
  // distance actually travelled, not a constant guessed speed.
  pedMove(p, q, speed, dt, ctx, sidewalk=false) {
    const dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy);
    if(L<.0001)return true;
    // A walker takes a step or two to get going, and slows to let someone by instead of stopping dead.
    const near=sidewalk?this.peds.reduce((m,o)=>{if(o===p)return m;const ox=o.x-p.x,oy=o.y-p.y,f=(ox*dx+oy*dy)/L;return f>.1&&f<1.9&&Math.abs(ox*dy-oy*dx)/L<.5?Math.min(m,f):m;},9):9;
    p.v=Math.min(speed*(near<1.9?.35+.34*near:1),(p.movedAt>this.t-.12?p.v||0:0)+2.4*dt+(p.movedAt>this.t-.12?0:.25));p.movedAt=this.t;
    const step=Math.min(L,p.v*dt), nx=p.x+dx/L*step,ny=p.y+dy/L*step;
    if(ctx.blocked?.(nx,ny) || sidewalk && ctx.sidewalk?.(nx,ny)===false) return false;
    // A car stopped on the actual crosswalk is not empty space. Ordinary
    // cars already see pedestrians as obstacles; both sides now yield.
    if(p.cross&&!p.cross.detour&&this.cars.some(c=>{
      const dx=nx-c.x,dy=ny-c.y,f=dx*Math.cos(c.heading)+dy*Math.sin(c.heading),side=-dx*Math.sin(c.heading)+dy*Math.cos(c.heading);
      return Math.abs(f)<(c.bus?5.8:2.65)&&Math.abs(side)<(c.bus?1.55:1.2);
    }))return false;
    // Yield only when approaching someone; a person already squeezed close can
    // step apart rather than both getting permanently stuck.
    if(sidewalk && this.peds.some(o=>o!==p&&Math.hypot(o.x-nx,o.y-ny)<.53&&Math.hypot(o.x-nx,o.y-ny)<Math.hypot(o.x-p.x,o.y-p.y)-.005))return false;
    p.x=nx;p.y=ny;p.motion=dt>0?step/dt:0;
    const h=Math.atan2(dy,dx), d=Math.atan2(Math.sin(h-p.heading),Math.cos(h-p.heading));
    p.heading+=Math.max(-dt*9,Math.min(dt*9,d));
    return step>=L-.0001;
  }
  // Returning from a reaction follows a nearby point on the original sidewalk;
  // it cannot instantly snap the actor back to the pre-reaction location.
  pedRejoin(p,ctx) {
    if(!p.e)return false;
    const candidates=[];
    for(let ds of [0,-3,3,-6,6,-10,10,-16,16]) {
      const s=Math.max(0,Math.min(p.e.len,p.s+ds)),q=this.pedPoint(p.e,s,p.side,ctx);
      if(q)candidates.push({...q,s,e:p.e});
    }
    const q=candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).find(q=>{
      if(!this.pedTrace(p,q,ctx))return false;
      if(!p.e.walkway)return true;
      const n=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/.3));
      for(let i=1;i<=n;i++)if(ctx.sidewalk?.(p.x+(q.x-p.x)*i/n,p.y+(q.y-p.y)*i/n)!==true)return false;
      return true;
    });
    if(q){p.cross={...q,detour:!!p.e.walkway};p.state='walk';return true;}return false;
  }
  // Personality (world_sim.PERSONAS): walking pace and what they do when they pause.
  person(p,ctx={}) {
    p.persona = this.pedestrianPersona(ctx);
    if(this.regional){
      const place=streetLife(p.x,p.y,this.hour,this.rain,this.day);
      if(p.e.walkway&&!ctx.rain&&place.park>.25&&this.hour>=7&&this.hour<23&&this.rand()<.55)
        p.persona=this.rand()<.5?'stroller':'talker';
      else if(this.rand()<place.recreation*.75)p.persona=this.rand()<.35?'jogger':'stroller';
    }
    p.pace = paceFor(p.persona) * (.9 + this.rand() * .2); p.speed = p.pace; p.act = null; p.actT = 0; p.wary = 0; p.motion = 0; this.pedJourney(p); return p; }
  // The player talks to a pedestrian: they stop, turn to face the player, and listen for a few seconds.
  talkTo(p, at) { if (!['walk', 'wait','service'].includes(p.state)||p.serviceRole&&p.socialCooldown>0) return false; if(p.serviceRole)p.socialCooldown=9; p.act = 'listen'; p.actT = 4; p.heading = Math.atan2(at.y - p.y, at.x - p.x); return true; }
  // A pedestrian hit by a car or knocked over: falls, slides a little, lies there, gets up and runs off.
  knock(p, fromX, fromY, strength = 5) {
    if (p.state === 'down') return false;
    p.visit=null;
    const dx = p.x - fromX, dy = p.y - fromY, L = Math.hypot(dx, dy) || 1, push = Math.min(7, strength * .5);
    Object.assign(p, {cross: null, act: null, motion: 0, state: 'down', downT: Math.min(9, 3 + strength * .25), getT: 0, vx: dx / L * push, vy: dy / L * push, from: {x: fromX, y: fromY}, heading: Math.atan2(-dy, -dx)});
    this.events.push({type: 'knocked', id: p.id, x: p.x, y: p.y, strength}); return true;
  }
  // A traffic car hit by the player: stops dead, the driver is shaken, then leans on the horn.
  bump(c, strength = 5) { if (this.t < (c.bumpFree || 0)) return; c.bumpFree = this.t + 7; /* shoved again and again it still gets to drive off */
    if (c.hw) { c.speed *= strength > 9 ? .25 : .75; c.shaken = Math.min(3, strength > 9 ? 2.5 : .4); c.wait = 0; this.events.push({type: 'bumped', id: c.id, x: c.x, y: c.y, strength}); return; } // at highway speed a tap does not stop a car dead
    c.speed = 0; c.shaken = Math.min(4, 1 + strength * .15); c.wait = 0; this.events.push({type: 'bumped', id: c.id, x: c.x, y: c.y, strength}); }
  nextEdge(e) {
    const out = e.to.out.filter(n => n.to !== e.from || e.to.out.length === 1);
    return out.length ? out[Math.floor(this.rand() * out.length)] : null;
  }
  // ctx = {player:{x,y}, obstacles:[{x,y,r}], hidden(x,y) -> true when out of the camera's view, commotion:[{x,y,t}]}
  update(dt, ctx) {
    const P = ctx.player; this.t += dt;
    this.hour = ctx.hour ?? 12;
    this.day = ctx.day ?? 0;
    this.rain = ctx.rain;
    if (this.regional) {
      const key = [Math.floor(P.x/20), Math.floor(P.y/20), Math.floor(this.hour*4), this.day, !!ctx.rain].join(':');
      if (this.localLife?.key !== key) this.localLife = {key,...streetLife(P.x,P.y,this.hour,ctx.rain,this.day)};
      const routineKey=key+':'+Math.floor(this.hour*60)+':'+this.venueRevision;
      if(this.routineCache?.key!==routineKey){
        const recorded=activeAmbientVenues(this.venueSites,P,this.day,this.hour);
        const estimated=publicRoutineStops(PLACES,P,this.hour,ctx.rain).filter(q=>!recorded.some(v=>Math.hypot(v.x-q.x,v.y-q.y)<18));
        const market=marketRoutineStops(P,this.hour,ctx.sidewalk);
        this.routineCache={key:routineKey,sites:[...market,...recorded,...estimated].slice(0,7)};
      }
      if(ctx.sidewalk)ctx={...ctx,ambientShops:[...(ctx.ambientShops||[]),...this.routineCache.sites]};
    }
    // Spawn out of view, despawn far away: populations stay capped around the player.
    this.cars = this.cars.filter(c => c.hw || Math.hypot(c.x - P.x, c.y - P.y) < (c.bus ? 420 : 260)); // c.hw: expressway cars are run by highway_traffic.mjs
    const dens = ctx.density || {cars: 1, peds: 1};
    const busTarget = dens.cars < .25 ? 0 : dens.cars < .6 ? Math.ceil(this.maxBuses / 2) : this.maxBuses;
    const excessBus = this.buses.length > busTarget && this.buses.find(c => c.state !== 'stop' && Math.hypot(c.x - P.x, c.y - P.y) > 90 && ctx.hidden(c.x, c.y));
    if (excessBus) this.cars.splice(this.cars.indexOf(excessBus), 1);
    if (this.busHub && this.buses.length < busTarget && Math.hypot(P.x - this.busHub.x, P.y - this.busHub.y) < 700 && this.hubEdges.length) {
      const e = this.hubEdges[Math.floor(this.rand() * this.hubEdges.length)], s = Math.max(0, e.len - 30), p = lanePoint(e,s,laneFor(e,{bus:true}),along);
      if (Math.hypot(p.x - P.x, p.y - P.y) > 20 && this.carSpawnClear(p, ctx, 16)) {const id='bus'+this.nextId++;this.cars.push({id,bus:true,kind:'bus',fuelLitres:initialFuel('bus',this.fuelSeed+':'+id),e,s,speed:0,wait:0,...p,color:0,state:'drive',toStop:20,riders:6,dwell:0});}
    }
    this.peds = this.peds.filter(p => Math.hypot(p.x - P.x, p.y - P.y) < 170 || p.state === 'down');
    if (this.events.length > 50) this.events.splice(0, this.events.length - 50);
    const local = this.localCarDemand(P);
    const target = this.regional ? local.weight * hourlyShare(this.hour,ctx.day)*1.28
      : this.maxCars * dens.cars * local.factor;
    // A fractional overnight target should produce occasional arrivals, not an empty street.
    const interval = Math.floor(this.t / 35);
    if (this.regional && interval !== this.arrivalInterval) {
      this.arrivalInterval = interval;
      this.arrivalPhase = this.carRand();
    }
    const maxCars = Math.max(0, Math.min(ctx.carCap??this.maxCars,
      this.regional ? Math.floor(target + this.arrivalPhase) : Math.round(target)));
    const network = this.pedActivity(P,ctx);
    const activity = this.regional ? Math.min(1, (.45 + .55*network) * this.localLife.activity) : network;
    const pedCap=Math.min(ctx.pedCap??this.maxPeds,this.maxPeds);
    const maxPeds=this.regional?crowdDemand({cap:pedCap,density:dens.peds,activity:this.localLife.activity,network,hour:this.hour,
      park:this.localLife.park,commerce:this.localLife.commerce,homes:this.localLife.homes,rain:ctx.rain}):
      Math.min(this.maxPeds,Math.max(1,Math.round(this.maxPeds*dens.peds*activity)));
    this.populationTarget={cars:maxCars,peds:maxPeds};
    let carCount = this.cars.reduce((n, c) => n + (!c.bus && !c.hw), 0);
    if(this.regional&&gregSnowActive(ctx)&&ctx.gregDriveAllowed&&carCount<Math.max(1,ctx.carCap??this.maxCars)&&this.t>=(this.gregNext||0)){
      this.gregNext=this.t+15+this.carRand()*23;
      const active=this.cars.filter(c=>c.gregJob),cap=Math.min(2,ctx.gregCap??1);
      if(active.length<cap){
        const candidates=gregDrivewayCandidates(this.g,P,ctx.gregDriveAllowed),options=candidates.filter(j=>!active.some(c=>c.gregJob.key===j.key)&&!this.gregDone?.has(j.key)&&this.carSpawnClear({x:j.start[0],y:j.start[1]},ctx,15));this.gregDebug={eligible:candidates.length,available:options.length,active:active.length};
        if(options.length){
          const j=options[Math.floor(this.carRand()*options.length)],p=gregPosition(j,0),id='greg-plow-'+this.nextId++,kind=j.compact?'pickup':'plow';
          this.cars.push({id,kind,e:j.e,s:0,...p,speed:0,wait:0,color:0,fuelLitres:initialFuel(kind,id),gregJob:{...j,s:0,phase:'forward',dwell:0}});carCount++;
        }
      }
    }
    if(this.gregDay!==this.day){this.gregDone?.clear();this.gregDay=this.day;}

    // Population responds to time of day even if the player waits in one place.
    // Never remove a car the player can see, or remove them all on one frame.
    if (!ctx.emergencyRequest&&(carCount > maxCars || this.regional&&carCount>=maxCars) && this.maxCars > 0 && this.t >= (this.nextRetire || 0)) {
      this.nextRetire=this.t+.5;
      const retiring = this.cars.find(c=>!c.bus&&!c.gregJob&&c.service&&!serviceOnDuty(c.service,this.hour,ctx.season,ctx.weather)&&!c.serviceDwell&&Math.hypot(c.x-P.x,c.y-P.y)>65&&ctx.hidden(c.x,c.y))||this.cars.find(c => !c.bus && !c.hw && !c.gregJob && Math.hypot(c.x - P.x, c.y - P.y) > (carCount>maxCars?100:165) && ctx.hidden(c.x, c.y));
      if (retiring) { this.cars.splice(this.cars.indexOf(retiring), 1); this.nextRetire = this.t + 1.2; }
    } else if ((carCount < maxCars || ctx.emergencyRequest&&carCount<maxCars+1) && this.t >= (this.nextCarSpawn || 0)) {
      this.nextCarSpawn = this.t + .35;
      const spot = this.pickServiceSpot(P,ctx)||(carCount<maxCars&&this.pickCarSpot(P, ctx));
      if (spot) {
        const {e, s, p, laneIndex} = spot;
        const serial=this.nextId++,id='car'+serial,service=spot.role||null,kind=service?CITY_SERVICE[service].kind:TRAFFIC_MIX[serial%TRAFFIC_MIX.length];
        const unit={id,kind,service,serviceIncident:!!spot.incident,serviceNext:this.t+8,fuelLitres:initialFuel(kind,this.fuelSeed+':'+id),e,s,laneIndex,speed:Math.min(5,e.speed*.5),
          pace: .9 + this.carRand() * .2, wait: 0, ...p, color: Math.floor(this.carRand() * 20)};
        if(spot.request){unit.serviceStop=spot.plan;unit.emergencyRequest=spot.request;ctx.onEmergencySpawn?.(unit,spot.plan.end);}
        this.cars.push(unit);
      }
    }
    this.pedRetireT=Math.max(0,(this.pedRetireT||0)-dt);
    if((this.peds.length>maxPeds||this.regional&&this.peds.length>=maxPeds)&&this.pedRetireT===0&&ctx.sidewalk){
      this.pedRetireT=.6;
      const underserved=this.regional&&this.peds.filter(p=>Math.hypot(p.x-P.x,p.y-P.y)<65&&!ctx.hidden(p.x,p.y)).length<Math.min(3,Math.ceil(maxPeds*.18));
      const retireRadius=this.peds.length>maxPeds?75:underserved?55:105;
      const p=this.peds.find(p=>p.state==='walk'&&!p.cross&&!p.act&&!p.visit&&!p.fromBus&&Math.hypot(p.x-P.x,p.y-P.y)>retireRadius&&ctx.hidden(p.x,p.y));
      if(p){this.peds=this.peds.filter(q=>q!==p);this.pedRetireT=1.5;}
    }
    const allowArrival = !this.regional || this.t >= (this.nextPedSpawn || 0);
    if (allowArrival && this.regional) this.nextPedSpawn = this.t + .22;
    for (let tries = 0; allowArrival && this.peds.length < maxPeds-(this.cars.some(c=>CITY_SERVICE[c.service]?.worker)&&!this.peds.some(p=>p.state==='service')?1:0) && tries < (this.regional?2:3); tries++) {
      // Existing actor budget, existing hidden/sidewalk checks. One ordinary
      // arrival can have an open public destination, otherwise a normal trip.
      const destinations=tries===0&&this.t>=(this.nextShopArrival||0)&&!ctx.rain&&ctx.ambientShops?.filter(sh=>
        Math.hypot(P.x-sh.x,P.y-sh.y)<50&&this.peds.filter(p=>p.visit).length<2&&
        !this.peds.some(p=>p.visit?.shop===sh.id||Math.hypot(p.x-sh.x,p.y-sh.y)<16));
      let destination=null,planned=null;
      if(destinations?.length){
        this.shopRotation=((this.shopRotation||0)+1)%destinations.length;
        destination=destinations[this.shopRotation];
        this.nextShopArrival=this.t+(destination.routine?1.8:.7);
        planned=this.pickShopArrival(destination,ctx);
      }
      const nearby=!planned&&this.regional&&ctx.sidewalk&&this.pickNearbyPed(P,ctx);
      const spot=planned||nearby||this.pickSpot(P,20,140);if(!spot)continue;
      const {e,s}=spot;
      if(!e.walkway&&(e.len<12||s<Math.min(e.len*.35,e.half+2)||s>e.len-Math.min(e.len*.35,e.half+2)))continue;
      const p=planned?.p||nearby?.p||this.pedPoint(e,s,(this.rand()<.5?-1:1)*(e.half+2.2),ctx,true);
      // Keep a full human-width margin outside the player's frustum. A center
      // point one pixel outside the border is not a hidden actor spawn.
      if(!p||!ctx.hidden(p.x,p.y)||this.regional&&[[.65,0],[-.65,0],[0,.65],[0,-.65]].some(([dx,dy])=>!ctx.hidden(p.x+dx,p.y+dy))||
        this.peds.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<1.2))continue;
      const visitPoint=planned?.visitPoint;
      if (this.regional&&!visitPoint&&!nearby) {
        const place = streetLife(p.x,p.y,this.hour,ctx.rain,this.day);
        const preference = place.activity * (e.highway === 'service' ? .1 : 1);
        if (place.lot || this.rand()*1.9 > preference) continue;
      }
      const pedestrian=this.person({id:'ped'+this.nextId++,e,s,state:'walk',flee:0,look:Math.floor(this.rand()*128),...p},ctx);
      if(visitPoint&&this.peds.filter(q=>q.visit).length<2){
        pedestrian.visit={shop:destination.id,...visitPoint,phase:'approach',routine:destination.routine,left:visitDwell(destination,pedestrian,ctx.rain,ctx.hour),timeout:Math.hypot(p.x-visitPoint.x,p.y-visitPoint.y)/.8+6};
        pedestrian.visitBack=this.t+35;
      }
      this.peds.push(pedestrian);
    }
    const obstacles = [...ctx.obstacles, ...this.peds.map(p => ({x: p.x, y: p.y, r: .4})), ...this.cars.map(c => ({x: c.x, y: c.y, r: c.bus||c.service==='school' ? 3 : 1.6, id: c.id, heading: c.heading, vehicle: true, speed: c.speed, bus: c.bus||c.service==='school'}))];
    // Reserve a mapped junction while a car is physically traversing its
    // connector. Conflicting approaches wait outside the intersection instead
    // of meeting nose-to-nose on mutually blocking curves.
    const turnOwners=new Map();
    for(const c of this.cars)if(c.turning&&c.plan?.curve&&!turnOwners.has(c.e.to.k))turnOwners.set(c.e.to.k,c.id);
    for (const c of this.cars) {
      if (c.hw) continue;
      if(c.gregJob){
        const j=c.gregJob,prior={...c};
        // If the snow stops, cancel the forward pass and back safely out.
        if(!gregSnowActive(ctx)&&j.phase==='forward')j.phase='reverse';
        if(j.phase==='done'){if(ctx.hidden(c.x,c.y))c.gone=true;continue;}
        const event=gregAdvance(c,dt,(next,from)=>{
          if(!ctx.gregDriveAllowed?.(next.x,next.y,next.heading,!!j.compact))return false;
          if(obstacles.some(o=>o.id!==c.id&&Math.hypot(next.x-o.x,next.y-o.y)<(o.r||.5)+5&&Math.hypot(next.x-o.x,next.y-o.y)<Math.hypot(from.x-o.x,from.y-o.y)+.01))return false;
          return !ctx.carMotionAllowed||ctx.carMotionAllowed({...c,...next},from);
        });
        if(event&&(!j.lastMark||Math.hypot(c.x-j.lastMark.x,c.y-j.lastMark.y)>.85)){
          j.lastMark={x:c.x,y:c.y};this.events.push({type:'greg-plow',x:c.x,y:c.y,heading:c.heading,compact:!!j.compact});
        }
        if(j.phase==='done'){this.events.push({type:'greg-job-complete',key:j.key});(this.gregDone??=new Set()).add(j.key);if(this.gregDone.size>100)this.gregDone.delete(this.gregDone.values().next().value);}
        trafficPose(c,prior,dt);continue;
      }
      c.kind ||= c.bus?'bus':TRAFFIC_MIX[(Number(String(c.id).replace(/\D/g,''))||0)%TRAFFIC_MIX.length];
      initializeFuel(c,this.fuelSeed+':'+c.id);const beforeSpeed=c.speed;
      const lane=laneFor(c.e,c),remaining=c.e.len-c.s;
      if((!c.plan&&remaining<Math.max(25,12+c.speed+c.speed*c.speed/5))||(c.plan&&!c.plan.curve&&c.plan.next&&this.t>=c.plan.retry)){
        const preferred=c.plan?.next||(c.bus?this.busEdge(c.e):this.nextCarEdge(c.e));
        // A mapped turn can legitimately be unsuitable for the chosen lane
        // (narrow curb, bike strip, unloaded tile). Prefer a feasible through
        // continuation or another real outgoing edge rather than block the
        // whole queue until the invalid turn becomes visible/distant.
        const out=c.e.to.out.filter(n=>n.to!==c.e.from||c.e.to.out.length===1),heading=along(c.e,c.e.len-.01).heading;
        const alternatives=out.filter(n=>n!==preferred).sort((a,b)=>
          Math.abs(angleDelta(along(a,0).heading,heading))-Math.abs(angleDelta(along(b,0).heading,heading)));
        const options=[preferred,...alternatives].filter(Boolean).slice(0,4);
        let chosen=null,curve=null;
        for(const next of options){
          curve=makeTrafficTurn(c.e,next,lane,laneFor(next,c),along,(c.bus||c.service==='school'),ctx.carPathAllowed);
          if(curve&&curve.startS<c.s)curve=makeTrafficTurn(c.e,next,lane,laneFor(next,c),along,(c.bus||c.service==='school'),ctx.carPathAllowed,c.s);
          if(curve){chosen=next;break;}
        }
        c.plan={next:chosen||preferred||null,curve:chosen?curve:null,retry:this.t+2};
      }
      const curve=c.plan?.curve;
      const junctionKey=c.e.to.k,owner=turnOwners.get(junctionKey),reserved=!!curve&&!c.turning&&owner!==undefined&&owner!==c.id;
      const holdS=curve?Math.min(curve.startS-.4,c.e.len-(c.e.to.out.reduce((m,o)=>Math.max(m,o.half),0)+1.5)-(c.bus?5:2.2)):c.e.len-1;
      // Look ahead along the lane: stop for anything in a 2.4 m corridor up to 10 m ahead.
      const ahead = 6 + Math.max(4, c.speed * 1.3 + c.speed * c.speed / 5.6), fx = Math.cos(c.heading), fy = Math.sin(c.heading);
      let block = Infinity, leadSpeed = 0;
      for (const o of obstacles) {
        if (o.id === c.id) continue;
        const dx = o.x - c.x, dy = o.y - c.y, f = dx * fx + dy * fy, side = Math.abs(-dx * fy + dy * fx);
        // Parallel, opposing traffic belongs to the other lane; don't brake
        // for its body diagonally ahead unless it actually intrudes into our lane.
        const parallel = (o.vehicle||o.bike) && Math.abs(Math.cos(o.heading - c.heading)) > .85;
        const halfWidth = o.bike?.38:o.bus ? 1.4 : 1.05;
        if (f > 1 && f < ahead + 2.5 && side < (parallel ? 1.1 + halfWidth : 1.2 + (o.r || 0)))
          if (f - (o.r || 0) < block) { block = f - (o.r || 0); leadSpeed = o.vehicle || o.bike ? Math.max(0, (o.speed || 0) * Math.cos((o.heading || 0) - c.heading)) : 0; }
      }
      if(curve){
        const aheadS=c.turning?c.turnS:Math.max(0,c.s-curve.startS),pre=c.turning?0:Math.max(0,curve.startS-c.s);
        for(let d=2.5;d<Math.min(curve.len-aheadS,Math.min(ahead+2.5,Math.max(5,c.speed*1.1+3))-pre);d+=2.5){
          const p=trafficTurnPoint(curve,aheadS+d);
          for(const o of obstacles){
            if(o.id===c.id||Math.hypot(p.x-o.x,p.y-o.y)>=1.15+(o.r||0))continue;
            // A distant parallel vehicle on another lane should not veto the
            // entire upcoming intersection; the short-range swept checks
            // and conventional headway still stop for genuine conflicts.
            const parallel=(o.vehicle||o.bike)&&Math.abs(Math.cos(o.heading-p.heading))>.85;
            if(parallel&&Math.abs((o.x-p.x)*Math.sin(p.heading)-(o.y-p.y)*Math.cos(p.heading))>1.2+(o.bike?.23:o.bus?.65:.35))continue;
            if(pre+d-(o.r||0)<block){block=pre+d-(o.r||0);leadSpeed=0;}
          }
        }
      }
      if(c.service&&c.serviceDwell>0){
        c.speed=0;c.held=true;c.serviceDwell-=dt;consumeFuel(c,{dt,engine:c.fuelLitres>0,rain:ctx.rain});
        if(c.serviceDwell<=0){
          const worker=this.peds.find(p=>p.state==='service'&&p.serviceTask?.vehicle===c.id);
          // A brief conversation can delay the worker. Give them a bounded
          // return window, rather than immediately leaving them at the curb.
          if(worker&&(c.serviceWait||0)<6){c.serviceWait=(c.serviceWait||0)+.3;c.serviceDwell=.3;}
          else {c.serviceNext=this.t+28;c.serviceStop=null;c.serviceWait=0;}
        }
        continue;
      }
      if(CITY_SERVICE[c.service]?.dwell&&serviceOnDuty(c.service,this.hour,ctx.season,ctx.weather)&&(!['ambulance','fire'].includes(c.service)||c.serviceIncident)&&!c.turning&&!c.plan&&this.t>=c.serviceNext&&c.s>12&&c.s<c.e.len-40&&!c.serviceStop){
        c.serviceStop=this.serviceStopPlan(c,ctx);
        if(!c.serviceStop)c.serviceNext=this.t+12;
      }
      if(c.serviceStop?.e!==c.e||c.turning||c.serviceStop&&c.s>c.serviceStop.s+1)c.serviceStop=null;
      if(c.serviceStop&&Math.abs(c.s-c.serviceStop.s)<1&&c.speed<.55){
        c.speed=0;c.serviceDwell=CITY_SERVICE[c.service].dwell;c.serviceWait=0;c.held=true;
        if(CITY_SERVICE[c.service].worker&&this.peds.length<maxPeds&&!this.peds.some(p=>p.state==='service')&&!this.peds.some(p=>Math.hypot(p.x-c.serviceStop.start.x,p.y-c.serviceStop.start.y)<1.4)){
          const {start,end,fixture}=c.serviceStop;
          const p=this.person({id:'ped'+this.nextId++,e:c.e,s:c.s,state:'service',flee:0,look:Math.floor(this.rand()*128),...start},ctx);
          p.persona=CITY_SERVICE[c.service].worker;p.serviceRole=c.service;p.serviceTask={vehicle:c.id,start,end,fixture,phase:'out',left:15};this.peds.push(p);
        }
        continue;
      }
      if (c.bus && c.state === 'stop') { // doors open: wait, then pull away
        c.speed = Math.max(0, c.speed - 9 * dt); c.dwell -= dt;
        consumeFuel(c,{dt,engine:c.fuelLitres>0,rain:ctx.rain});
        if (c.dwell <= 0 && !this.peds.some(p => p.state === 'board' && p.bus === c.id && Math.hypot(p.x - c.door.x, p.y - c.door.y) < 6)) { c.state = 'drive'; c.atHub = false; }
        continue;
      }
      if (c.bus) {
        const nearHub = Math.hypot(c.x - this.busHub.x, c.y - this.busHub.y) < 70;
        c.toStop -= c.speed * dt;
        if (nearHub && !c.servedHub) { c.servedHub = true; c.atHub = true; c.toStop = 0; }
        if (!nearHub) c.servedHub = false;
        if (!c.turning&&c.toStop <= 0 && c.speed < 6 && c.s > 12 && c.s < c.e.len - 15) { this.busStop(c, ctx); continue; }
      }
      const cruise = c.e.speed * (c.pace || 1) * (ctx.rain ? .86 : 1);
      const clearance = (c.bus||c.service==='school' ? 7 : 4) + c.speed * (this.regional ? (ctx.rain ? 1.65 : 1.1) : (ctx.rain ? .75 : .45));
      let want = c.bus ? Math.min(cruise, c.toStop < 30 ? Math.max(4, Math.sqrt(2 * 1.3 * Math.max(0, c.toStop))) : cruise * .93) : cruise;
      if(c.serviceStop){want=Math.min(want,approachSpeed(c.serviceStop.s-c.s,0,3));c.held=true;}
      if (block < Infinity) want = Math.min(want, block > clearance ? Math.sqrt(leadSpeed * leadSpeed + 2 * 2.6 * (block - clearance)) : Math.max(0, leadSpeed + (block - clearance) * .7)); // follow at about a second's distance, close in gently
      if(curve){
        const turnSpeed=curve.maxSpeed*(ctx.rain?.78:1);
        want=Math.min(want,c.turning?turnSpeed:approachSpeed(curve.startS-c.s,turnSpeed,c.bus?2:3));
      }else if(c.plan)want=Math.min(want,approachSpeed(remaining-1,0,3));
      if(reserved)want=Math.min(want,approachSpeed(holdS-c.s,0,3));
      // Braking for a bend within a mapped way is also based on its actual
      // heading change, rather than an arbitrary sharp steering input.
      if(!c.turning){
        const look=Math.min(c.e.len,c.s+Math.max(4,c.speed*1.25)),q=lanePoint(c.e,look,lane,along),k=Math.abs(angleDelta(q.heading,c.heading))/Math.max(2,look-c.s);
        if(k>.018)want=Math.min(want,Math.sqrt((c.bus?1.8:2.8)/k));
      }
      // Junction ahead: stop at the line for red (and for yellow when there is room to stop), and come to a
      // full stop at stop signs, then go when the junction is clear (first come, first served).
      const ctl = junction(c.e.to), line = c.e.len - c.s - (c.e.to.out.reduce((m, o) => Math.max(m, o.half), 0) + 1.5) - (c.bus||c.service==='school' ? 5 : 2.2);
      c.held = reserved||!!c.serviceStop;
      if (!c.turning&&ctl && line > -1 && line < 110) {
        let stop = false;
        if (ctl.kind === 'signal') { const st = signalFor(c.e, this.t); stop = st === 'red' || (st === 'yellow' && c.speed * c.speed / 7.6 + c.speed * .5 < line); }
        else if (stopsApproach(ctl,c.e)&&!c.stopDone) {
          const yieldOnly=approachControl(ctl,c.e)==='yield';
          const busy = this.cars.some(o => o !== c && o.speed > 1 && Math.hypot(o.x - c.e.to.x, o.y - c.e.to.y) < 13);
          stop = !yieldOnly||busy;
          if(yieldOnly&&!busy&&line<4)c.stopDone=true;
          if (line < 2.5 && c.speed < .4) {
            c.stopWait = (c.stopWait || 0) + dt;
            if (c.stopWait > .9 && !busy) { c.stopDone = true; stop = false; }
          }
        }
        if (stop) { want = Math.min(want, Math.sqrt(Math.max(0, 2 * 2.9 * Math.max(0, line)))); c.held = line < 8; }
      }
      // Emergency vehicles with sirens nearby: pull over to the kerb and stop until they pass.
      const siren = !c.bus && ctx.sirens?.some(sv => Math.hypot(sv.x - c.x, sv.y - c.y) < 32);
      c.pull = Math.max(0, Math.min(1, (c.pull || 0) + (siren ? dt * .9 : -dt * .5)));
      if (siren) { want = Math.min(want, c.pull < .9 ? 3 : 0); c.held = true; }
      if(curve&&!c.turning&&c.pull>.04)want=Math.min(want,approachSpeed(curve.startS-c.s-.3,0,2));
      if (c.shaken > 0) { c.shaken -= dt; want = 0; c.held = true; if (c.shaken <= 0) this.events.push({type: 'honk', id: c.id, x: c.x, y: c.y}); }
      // Blocked by the player for a while: horn.
      if (!c.held && block < 8 && c.speed < .5) { c.honkT = (c.honkT || 0) + dt; if (c.honkT > 2.5) { c.honkT = -4; this.events.push({type: 'honk', id: c.id, x: c.x, y: c.y}); } } else if (c.honkT > 0) c.honkT = 0;
      if(c.fuelLitres<=0)want=0;
      const prior={x:c.x,y:c.y,heading:c.heading,s:c.s,e:c.e,stopDone:c.stopDone,stopWait:c.stopWait,turning:c.turning,turnS:c.turnS,plan:c.plan,speed:c.speed};
      // Ordinary drivers accelerate and brake progressively; retain service-
      // brake authority for close obstacles and the existing traffic signal.
      const desired=Math.min(want,c.e.speed*1.12),difference=desired-c.speed;
      const pull=c.bus?1.15:c.service?1.5:2.5*(1-.62*Math.min(1,c.speed/Math.max(6,cruise))); // brisk off the line, easing toward cruising speed
      const brake=block<4+c.speed*.45?8.5:c.bus?3:4.2;
      c.speed+=Math.max(-brake*dt,Math.min(pull*dt,difference));
      c.wait = c.speed < .2 && !c.held ? c.wait + dt : 0;
      let travel=Math.max(0,c.speed*dt);if(c.serviceStop)travel=Math.min(travel,Math.max(0,c.serviceStop.s-c.s));
      if(curve&&(c.turning||!reserved&&c.pull<=.04&&travel>0&&c.s+travel>=curve.startS)){
        if(!c.turning){travel=Math.max(0,travel-(curve.startS-c.s));c.s=curve.startS;c.turning=true;c.turnS=0;turnOwners.set(junctionKey,c.id);}
        c.turnS=Math.min(curve.len,(c.turnS||0)+travel);
        Object.assign(c,trafficTurnPoint(curve,c.turnS));
        if(c.turnS>=curve.len-1e-5){
          const extra=Math.max(0,travel-(curve.len-(prior.turning?prior.turnS:0)));
          c.e=curve.next;c.s=Math.min(c.e.len,curve.endS+extra);
          c.turning=false;c.turnS=0;c.plan=null;c.stopDone=false;c.stopWait=0;turnOwners.delete(junctionKey);
          Object.assign(c,lanePoint(c.e,c.s,laneFor(c.e,c),along));
        }
      }else{
        c.s=Math.min(reserved?Math.max(c.s,holdS):curve&&!c.turning?curve.startS:c.e.len,c.s+travel);
        if(reserved&&c.s>=holdS-.01)c.speed=0;
        const off=lane+(c.pull||0)*Math.max(0,c.e.half-1.1-lane);
        Object.assign(c,lanePoint(c.e,c.s,off,along));
        if(!curve&&c.plan&&c.s>=c.e.len-.95)c.speed=0;
      }
      if(ctx.carMotionAllowed&&!ctx.carMotionAllowed(c,prior)){
        if(!prior.turning&&c.turning&&turnOwners.get(junctionKey)===c.id)turnOwners.delete(junctionKey);
        if(prior.turning&&!c.turning)turnOwners.set(junctionKey,c.id);
        Object.assign(c,prior);c.speed=0;c.held=true;
      }
      // Fuel and body pose now follow accepted continuous travel; lookahead
      // failures cannot charge phantom kilometres or produce a snap in yaw.
      const travelled=Math.hypot(c.x-prior.x,c.y-prior.y);
      consumeFuel(c,{dt,distance:travelled,speed:c.speed,load:dt>0?Math.max(0,(c.speed-beforeSpeed)/(3*dt))*.85+.15:0,engine:c.fuelLitres>0,rain:ctx.rain});
      trafficPose(c,prior,dt);
      // No pile-ups: a car stuck for a long time quietly leaves when nobody is looking.
      if (c.wait > (c.bus ? 30 : 9) && ctx.hidden(c.x, c.y)) c.gone = true;
    }
    this.cars = this.cars.filter(c => !c.gone);
    this.ambientStops.schedule(this.t,this.peds,ctx);
    for (const p of this.peds) {
      p.motion=0;
      if (p.state === 'down') { // on the ground: slide to a halt, lie there, get up
        const k = Math.exp(-5 * dt), nx = p.x + p.vx * dt, ny = p.y + p.vy * dt; p.vx *= k; p.vy *= k;
        if (!ctx.blocked || !ctx.blocked(nx, ny)) { p.x = nx; p.y = ny; }
        if ((p.downT -= dt) <= 0) { p.state = 'getup'; p.getT = 1.3; }
        continue;
      }
      if (p.state === 'getup') { if ((p.getT -= dt) <= 0) { p.state = 'flee'; p.flee = 4; } continue; }
      if (p.wary > 0) p.wary -= dt;
      p.socialCooldown=Math.max(0,(p.socialCooldown||0)-dt);
      let near = ctx.commotion?.find(m => Math.hypot(m.x - p.x, m.y - p.y) < (m.r || 16));
      if (!near && p.wary > 0 && Math.hypot(P.x - p.x, P.y - p.y) < 7) near = {x: P.x, y: P.y}; // remembers the player: keeps a distance
      if (near && p.state !== 'flee') { p.visit=null; p.state = 'flee'; p.flee = 3.5; p.from = near; p.act = null; p.cross = null; }
      if (p.state === 'flee') {
        p.flee -= dt;
        const dx = p.x - p.from.x, dy = p.y - p.from.y, L = Math.hypot(dx, dy) || 1, nx = p.x + dx / L * 3.6 * dt, ny = p.y + dy / L * 3.6 * dt;
        if (!ctx.blocked || !ctx.blocked(nx, ny)) { p.x = nx; p.y = ny; p.motion = 3.6; }
        p.heading = Math.atan2(dy, dx);
        if (p.flee <= 0) { p.state = 'walk'; if(!this.pedRejoin(p,ctx)) {p.state='recover';p.retry=1;} }
        continue;
      }
      if(p.state==='service'){
        const job=p.serviceTask;
        if(p.actT>0){p.actT-=dt;if(p.actT<=0)p.act=null;continue;}
        job.left-=dt;
        if(job.phase==='out'&&this.pedMove(p,job.end,1.25,dt,ctx,true)){job.phase='wait';job.dwell=['construction','utility'].includes(p.serviceRole)?3:['landscaping','parks','leaf'].includes(p.serviceRole)?2:1;if(job.fixture)p.heading=Math.atan2(job.fixture.y-p.y,job.fixture.x-p.x);}
        else if(job.phase==='wait'&&(job.dwell-=dt)<=0)job.phase='back';
        if(job.phase==='back'&&this.pedMove(p,job.start,1.25,dt,ctx,true)){p.gone=true;continue;}
        if(job.left<=0||!this.cars.some(c=>c.id===job.vehicle)){p.state='walk';p.serviceTask=null;if(!this.pedRejoin(p,ctx)){p.state='recover';p.retry=1;}}
        continue;
      }
      if (p.state === 'board') { // walking to an open bus door
        const b = this.cars.find(c => c.id === p.bus);
        if (!b || b.state !== 'stop') { p.state = 'walk'; p.bus = null; if(!this.pedRejoin(p,ctx)){p.state='recover';p.retry=1;} continue; }
        const dx = b.door.x - p.x, dy = b.door.y - p.y, L = Math.hypot(dx, dy);
        if (L < .8) { p.gone = true; b.riders++; this.boarded++; continue; }
        this.pedMove(p,b.door,1.7,dt,ctx);
        continue;
      }
      if (p.state === 'wait') { // at the kerb: with signals, cross on the walk phase; otherwise when no car is close
        const node = p.e.to, ctl = junction(node);
        const walk = p.e.walkway || (ctl?.kind === 'signal' ? greenLeft(p.e, this.t) > PED_CLEAR : !this.cars.some(c => Math.hypot(c.x - node.x, c.y - node.y) < 16 && c.speed > .5));
        if (walk && (p.turnRetry||0)<=0) { if(!this.pedTurn(p,ctx))p.turnRetry=.8; } else p.turnRetry=Math.max(0,(p.turnRetry||0)-dt);
        continue;
      }
      if(p.state==='recover') {
        if((p.retry-=dt)<=0){p.retry=1;if(!this.pedRejoin(p,ctx)&&ctx.hidden(p.x,p.y))p.gone=true;}
        continue;
      }
      if(p.visit&&this.ambientStops.tick(p,this.t,dt,ctx,this.pedMove.bind(this),this.pedRejoin.bind(this)))continue;
      if(p.cross){
        const q=p.cross, pace=Math.max(1.1,p.pace||1.3);
        if(this.pedMove(p,q,pace,dt,ctx,!!q.detour)){
          p.e=q.e;p.s=q.s;p.side=q.side;p.cross=null;p.stuck=0;
          if(q.tripEnd){p.act=p.persona==='phone'?'phone':'look';p.actT=2+this.rand()*4;}
        }else if(!p.motion){
          p.stuck=(p.stuck||0)+dt;
          if(p.stuck>3){p.cross=null;p.state='recover';p.retry=.5;}
        }
        continue;
      }
      // Pauses by personality: a phone call, a look in a shop window, a chat with someone passing.
      p.speed = (p.pace || 1.3) * (ctx.rain ? (p.persona === 'stroller' ? 1.45 : 1.2) : 1);
      if (p.act) {
        if ((p.actT -= dt) <= 0) { if (p.act === 'talk' && p.with) { const o = this.peds.find(q => q.id === p.with); if (o?.act === 'talk') o.actT = Math.min(o.actT, .5); p.socialCooldown=20; } p.act = null; p.with = null; }
        else if (p.act === 'talk') { const o = this.peds.find(q => q.id === p.with); if (!o || o.act !== 'talk') p.actT = 0; else p.heading = Math.atan2(o.y - p.y, o.x - p.x); }
        continue;
      }
      if (!ctx.rain && (p.e.walkway?p.s>2&&p.s<p.e.len-2:p.s>4&&p.s<p.e.len-10)) for (const [act, perMin] of PERSONAS[p.persona]?.idle || []) {
        if (act === 'talk') {
          if(p.socialCooldown>0)continue;
          // Social people pause when they actually encounter someone within
          // speaking distance, not randomly shout across the carriageway.
          const o=this.peds.find(q=>q!==p&&q.state==='walk'&&!q.act&&!q.cross&&!(q.socialCooldown>0)&&
            Math.hypot(q.x-p.x,q.y-p.y)<3.5&&ctx.sidewalk?.((q.x+p.x)/2,(q.y+p.y)/2)!==false&&this.pedTrace(p,q,ctx));
          if(!o||this.rand()>1-Math.exp(-perMin*1.2*dt))continue;
          const T = 6 + this.rand() * 6; p.act = o.act = 'talk'; p.actT = o.actT = T; p.with = o.id; o.with = p.id;
          p.heading = Math.atan2(o.y - p.y, o.x - p.x); o.heading = Math.atan2(p.y - o.y, p.x - o.x);
        } else {
          if(this.rand()>perMin/60*dt*6)continue;
          p.act=act;p.actT=act==='phone'?5+this.rand()*8:3+this.rand()*3;if(act==='look')p.heading-=Math.sign(p.side)*Math.PI/2;
        }
        break;
      }
      if (p.act) continue;
      const stop=Math.max(0,p.e.len-Math.min(p.e.len*.42,Math.abs(p.side)));
      const next=Math.min(stop,p.s+p.speed*dt);
      if(p.s>=stop){p.state='wait';continue;}
      const q=this.pedPoint(p.e,next,p.side,ctx);
      if(q&&(!p.e.walkway||ctx.sidewalk?.(q.x,q.y)===true)&&this.pedMove(p,q,p.speed,dt,ctx,true)){p.s=next;p.side=q.side;p.stuck=0;}
      else if(!p.motion){
        p.stuck=(p.stuck||0)+dt;
        // If a fixture or another walker obstructs the lane, try the inner or
        // outer part of the same pavement; never walk through the obstruction.
        if(p.stuck>.6)for(const side of [p.side-Math.sign(p.side)*.65,p.side+Math.sign(p.side)*.65]){
          const alt=this.pedPoint(p.e,next,side,ctx);
          if(alt&&Math.abs(alt.side-p.side)>.25&&this.pedTrace(p,alt,ctx)){
            p.cross={...alt,e:p.e,s:next,detour:true};p.stuck=0;break;
          }
        }
        if(p.stuck>5){p.state='recover';p.retry=.5;if(ctx.hidden(p.x,p.y))p.gone=true;}
      }
    }
    this.peds = this.peds.filter(p => !p.gone);
  }
}

// ---------------------------------------------------------------------------
// Weapons (non-lethal game effects) and the weapon wheel.

export const WEAPONS = [
  {id: 'unarmed', label: 'Unarmed', note: 'Hands free. Pets Ringo.'},
  {id: 'snowball', label: 'Lake-Effect Launcher', note: 'Lobs packed snowballs. 6 per load, arcs, splats.', mag: 6, reload: 1.6, rate: .45, speed: 24, kind: 'projectile'},
  {id: 'flash', label: 'Flashbulb Camera', note: 'Short-range dazzle in a cone. 3 bulbs, quick to swap.', mag: 3, reload: 2.4, rate: .8, range: 14, cone: .35, kind: 'cone'},
  {id: 'dart', label: 'Foam Dart Pistol', note: 'Point and click. 12 darts, quick reload. Mostly embarrassing to be hit by.', mag: 12, reload: 1.2, rate: .18, range: 60, kind: 'hitscan'},
  {id: 'paint', label: 'Paintball Marker', note: 'Fast, flat paintballs; 20 per hopper. Leaves art behind.', mag: 20, reload: 2.0, rate: .12, speed: 55, kind: 'projectile', paint: true},
  {id:'bat',label:'Baseball bat',kind:'melee',reach:2.3},
  {id:'grenade',label:'Paint grenade',kind:'projectile',mag:3,reload:2,rate:.7,speed:15,paint:true},
  {id:'smoke',label:'Smoke grenade',kind:'projectile',mag:2,reload:2,rate:.7,speed:14},
  ...[
    ['m249','M249',100,4,.082,150, 714,270,141,'belt'],
    ['m24','M24',5,2.65,1.05,310, 795,285,111,'scope'],
    ['m82','Barrett M82',10,3.4,.75,390, 1100,292,139,'scope'],
    ['m590','Mossberg 590A1',8,3,.76,42, 715,290,0,'pump'],
    ['r870','Remington 870',5,2.45,.83,48, 810,301,0,'pump'],
    ['m79','M79',1,2.4,.9,72, 422,310,0,'launcher'],
    ['g17','Glock 17',17,1.35,.16,55, 202,0,0, 'polymer'],
    ['1911','M1911',7,1.25,.2,60, 216,0,0,'walnut'],
    ['eagle','Desert Eagle',7,1.65,.34,82, 270,0,0,'silver'],
    ['uzi','Uzi',32,1.8,.10,70, 278,190,0,'wire'],
    ['mp5','MP5',30,1.85,.075,85, 410,238,112,'fixed'],
    ['vector','Vector',25,1.7,.06,65, 367,240,92,'sand'],
    ['ak','AK-47',30,2.3,.10,145, 605,265,133,'wood'],
    ['m4','M4',30,1.95,.08,135, 555,246,126,'carbine'],
    ['scar','SCAR-H',20,2.15,.115,165, 650,274,135,'sand'],
    ['famas','FAMAS',25,2,.068,120, 512,245,-124,'bullpup'],
    ['fal','FAL',20,2.25,.19,190, 785,285,135,'fixed'],
    ['revolver','Trail Revolver',6,2.35,.41,75, 225,0,0,'walnut'],
    ['compact','Short Stock 12',4,1.95,.72,32, 567,60,0,'pump'],
    ['aks','AKS-47',30,2.15,.105,130, 612,266,147,'wood'],
    ['scout','Scout Rifle',5,2.1,.86,265, 818,227,0,'scope'],
  ].map(([id,label,mag,reload,rate,range,length,stock,well,finish]) => ({
    id,label,mag,reload,rate,range,length,stock,well,finish,kind:id==='m79'?'projectile':'hitscan',speed:id==='m79'?38:undefined,paint:id==='m79',
    auto:rate < .15, note: !stock ? 'Sidearm' : length < 450 ? 'Submachine gun' : 'Rifle',
  })),
];

export const WHEEL = [
  ['Handguns', 'g17', '1911', 'eagle', 'dart', 'flash', 'revolver'],
  ['Machine guns', 'uzi', 'mp5', 'vector', 'm249'],
  ['Assault rifles', 'ak', 'm4', 'scar', 'famas', 'fal', 'paint', 'aks'],
  ['Sniper rifles', 'm24', 'm82', 'scout'],
  ['Unarmed & melee', 'unarmed', 'bat'],
  ['Shotguns', 'm590', 'r870', 'compact'],
  ['Heavy weapons', 'm79', 'snowball'],
  ['Throwables', 'grenade', 'smoke'],
].map(([name,...ids]) => ({name, weapons:ids.map(id=>WEAPONS.find(w=>w.id===id))}));

export class Loadout {
  constructor() { this.indices = WHEEL.map(()=>0); }
  selected(slot) { return WHEEL[slot].weapons[this.indices[slot]]; }
  focus(weapon) {
    const slot = WHEEL.findIndex(category=>category.weapons.includes(weapon));
    this.indices[slot] = WHEEL[slot].weapons.indexOf(weapon);
    return slot;
  }
  cycle(slot, direction) {
    const n = WHEEL[slot].weapons.length;
    this.indices[slot] = (this.indices[slot]+direction+n)%n;
    return this.selected(slot);
  }
}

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
export function wheelPick(dx, dy, n = WHEEL.length, dead = .35) {
  if (Math.hypot(dx, dy) < dead) return -1;
  const a = (Math.atan2(dx, -dy) + Math.PI * 2 + Math.PI / n) % (Math.PI * 2);
  return Math.floor(a / (Math.PI * 2 / n));
}
