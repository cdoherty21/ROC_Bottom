// Police and the wanted level (pure logic, tested in node by tests/test_police.mjs).
// - Crimes need a witness: a pedestrian who saw it phones it in after a few seconds (unless scared off or
//   knocked down first); a police officer who sees it reports at once. Unseen crimes cost nothing.
// - Stars 1-5 escalate with what is reported and with how long the chase lasts; each star adds units.
// - While police can see the player, they know where the player is. Once they lose sight, they search a
//   circle around the last sighting that grows over time; staying out of it long enough clears the stars.
// - Busted: a police officer within reach while the player is slow or stopped (on foot or in a car) for a
//   moment; standing still with hands up near police for a few seconds surrenders (smaller fine).
// - Pursuit: police cars follow the road graph (A* over intersections) toward the player's nearest street,
//   then drive straight at the player when close and in sight; steering is pure pursuit for stepVehicle.
export const CRIMES = { // stars added (to at least `min`) and message
  assault: {heat: 1, min: 1, text: 'Assault reported'},
  hit_pedestrian: {heat: 1.5, min: 1, text: 'Hit and run reported'},
  vandalism: {heat: .6, min: 1, text: 'Vandalism reported'},
  reckless: {heat: .5, min: 1, text: 'Reckless driving reported'},
  hit_police_car: {heat: 1.5, min: 2, text: 'Ramming a police car'},
  assault_police: {heat: 2, min: 2, text: 'Assaulting an officer'},
  robbery: {heat: 2, min: 2, text: 'Armed robbery reported'},
  evading: {heat: 1, min: 1, text: 'Evading police'},
};
export const UNITS = [0, 1, 2, 3, 4, 5]; // police cars per star level
export const FOOT = [0, 0, 1, 2, 3, 4]; // officers on foot near the player
// Fictional fleet appearance only. No change to units, geography, behavior or physics.
// Stable cosmetic cycle: city SUV, city sedan, state SUV, state sedan.
export function patrolAppearance(serial = 0) {
  const variant = Math.floor(Math.max(0, Number.isFinite(serial) ? serial : 0)) % 4;
  return {variant, agency: variant < 2 ? 'city' : 'state'};
}

// Presentation only: light earned stars, and warn when heat or a visible chase
// approaches the existing next-level threshold. Never change police behavior.
export function wantedHUD({stars, heat, chaseT, seen}) {
  const level = Math.max(0, Math.min(5, Math.floor(stars)));
  const approaching = level < 5 && (heat >= level + .75 ||
    (level > 0 && seen && chaseT >= 45 * level * .8));
  return {level, next: approaching ? level + 1 : 0};
}

// Displayed integer percentage is the basis of the colour bands, so a
// rounded 75% never looks yellow and a rounded 25% never looks red.
export function healthHUD(health) {
  const percent = Math.min(100, Math.max(0, Math.round(Number(health) || 0)));
  return {percent, color: percent >= 75 ? '#45c268' : percent >= 25 ? '#e8cf42' : '#e5484d'};
}

export class Wanted {
  constructor() { this.stars = 0; this.heat = 0; this.reports = []; this.lastSeen = null; this.seen = false; this.unseenT = 0; this.searchR = 0; this.bustT = 0; this.chaseT = 0; this.events = []; this.surrenderT = 0; }
  // A crime at (x, y). witnesses: [{id, x, y, sees: bool}] (sees = line of sight to the crime), police: same for officers.
  crime(kind, x, y, {witnesses = [], police = []} = {}) {
    const c = CRIMES[kind]; if (!c) return false;
    if (police.some(p => p.sees)) { this.report(kind, x, y); return true; }
    const w = witnesses.filter(p => p.sees).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!w) return false;
    this.reports.push({kind, x, y, by: w.id, t: 3 + (Math.hypot(w.x - x, w.y - y) % 3)}); // dialling takes a moment
    return true;
  }
  report(kind, x, y) {
    const c = CRIMES[kind]; this.heat += c.heat;
    const before = this.stars; this.stars = Math.min(5, Math.max(this.stars, c.min, Math.floor(this.heat)));
    this.lastSeen = {x, y}; this.unseenT = 0; this.searchR = 40;
    this.events.push({type: 'reported', kind, text: c.text, stars: this.stars, up: this.stars > before});
  }
  // Witness reports in flight; a witness who is knocked down or loses the phone (cancel(id)) does not call.
  cancel(id) { this.reports = this.reports.filter(r => r.by !== id); }
  // ctx: {player {x, y, speed, driving}, seen (any officer has line of sight now), nearestCop (metres, on foot or car), handsUp}
  update(dt, ctx) {
    for (const r of this.reports) if ((r.t -= dt) <= 0) this.report(r.kind, r.x, r.y);
    this.reports = this.reports.filter(r => r.t > 0);
    if (!this.stars) { this.bustT = 0; this.chaseT = 0; return; }
    const P = ctx.player;
    this.chaseT += dt;
    if (this.chaseT > 45 * this.stars && this.stars < 5 && ctx.seen) { this.heat = Math.max(this.heat, this.stars + 1); this.stars++; this.chaseT = 0; this.events.push({type: 'escalated', stars: this.stars}); }
    this.seen = !!ctx.seen;
    if (this.seen) { this.lastSeen = {x: P.x, y: P.y}; this.unseenT = 0; this.searchR = 40; }
    else {
      this.unseenT += dt; this.searchR = Math.min(260, 40 + this.unseenT * 6);
      const outside = !this.lastSeen || Math.hypot(P.x - this.lastSeen.x, P.y - this.lastSeen.y) > this.searchR;
      if (outside && this.unseenT > 10 + this.stars * 5) { this.clear('escaped'); return; }
    }
    // Busted: an officer within reach while the player is (nearly) stopped.
    const slow = P.driving ? P.speed < 1.2 : P.speed < 1.6;
    if (ctx.nearestCop < (P.driving ? 5 : 2.2) && slow) this.bustT += dt; else this.bustT = Math.max(0, this.bustT - dt * 2);
    if (ctx.handsUp && ctx.nearestCop < 18 && P.speed < .3) this.surrenderT += dt; else this.surrenderT = 0;
    if (this.bustT > (P.driving ? 2.5 : 1.2)) { this.clear('busted'); return; }
    if (this.surrenderT > 2.5) { this.clear('surrendered'); return; }
  }
  clear(why) { const s = this.stars; this.stars = 0; this.heat = 0; this.reports = []; this.bustT = 0; this.surrenderT = 0; this.chaseT = 0; this.searchR = 0; this.lastSeen = null; this.events.push({type: why, stars: s}); }
}

// Nearest point on an edge's polyline to p: {x, y, d, s (metres along the edge)}.
export function project(e, p) {
  let best = null, acc = 0;
  for (let j = 0; j + 1 < e.pts.length; j++) {
    const [ax, ay] = e.pts[j], [bx, by] = e.pts[j + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (L * L))), x = ax + dx * t, y = ay + dy * t, d = Math.hypot(p.x - x, p.y - y);
    if (!best || d < best.d) best = {x, y, d, s: acc + t * L};
    acc += L;
  }
  return best;
}
// Shortest route over the road graph (A*) from the node nearest `from` to the street point nearest `to`:
// a list of edges whose last one holds that point (route.goal = {x, y, s} on the last edge). [] when none.
export function roadRoute(graph, from, to, maxNodes = 4000) {
  const nodes = [...graph.nodes.values()]; if (!nodes.length) return [];
  const near = p => nodes.reduce((b, n) => Math.hypot(n.x - p.x, n.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? n : b);
  const a = near(from), goal = near(to);
  // Final leg: the street leaving the goal junction that passes closest to the target.
  const finish = route => {
    const last = goal.out.map(e => ({e, pr: project(e, to)})).sort((x, y) => x.pr.d - y.pr.d)[0];
    if (last && last.pr.d < Math.hypot(goal.x - to.x, goal.y - to.y) - 1) { route.push(last.e); route.goal = last.pr; }
    else if (route.length) { const e = route.at(-1); route.goal = {x: goal.x, y: goal.y, s: e.len}; }
    return route;
  };
  if (a === goal) return finish([]);
  const g = new Map([[a.k, 0]]), came = new Map(), open = [{n: a, f: Math.hypot(a.x - goal.x, a.y - goal.y)}], done = new Set();
  while (open.length && done.size < maxNodes) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const {n} = open.splice(bi, 1)[0]; if (done.has(n.k)) continue; done.add(n.k);
    if (n === goal) { const path = []; let k = n.k; while (came.has(k)) { const e = came.get(k); path.unshift(e); k = e.from.k; } return finish(path); }
    for (const e of n.out) {
      const cost = g.get(n.k) + e.len; if (cost >= (g.get(e.to.k) ?? Infinity)) continue;
      g.set(e.to.k, cost); came.set(e.to.k, e); open.push({n: e.to, f: cost + Math.hypot(e.to.x - goal.x, e.to.y - goal.y)});
    }
  }
  return [];
}
// Pure pursuit: inputs for stepVehicle to drive a car (v: {x, y, heading, vx}) toward `target` {x, y}.
// cruise: wanted speed (m/s). Slows for sharp turns and when arriving within `stopAt` metres.
export function pursue(v, target, cruise = 16, stopAt = 0, dt = 1 / 60) {
  const dx = target.x - v.x, dy = target.y - v.y, d = Math.hypot(dx, dy);
  const ang = Math.atan2(Math.sin(Math.atan2(dy, dx) - v.heading), Math.cos(Math.atan2(dy, dx) - v.heading)), sp = v.vx;
  // Target well behind: slow down, then back up with opposite lock until the nose points at it (hysteresis
  // in v._rev so it does not rock back and forth); at speed, a handbrake turn instead.
  if (v._revBlock > 0) v._revBlock -= dt;
  if (v._rev) { if (Math.abs(ang) < .7 || v._revT > 4) { v._rev = false; v._revBlock = 2; } }
  else if (Math.abs(ang) > 1.9 && d > 2 && !(v._revBlock > 0)) { if (Math.abs(sp) < 4) { v._rev = true; v._revT = 0; } else return {throttle: 0, brake: .4, steer: Math.sign(ang), handbrake: sp > 9}; }
  if (v._rev) { v._revT = (v._revT || 0) + dt; return {throttle: 0, brake: sp > .3 ? 1 : .8, steer: -Math.sign(ang), handbrake: false}; }
  const want = Math.min(cruise * (1 - Math.min(.7, Math.abs(ang) / 2.2)), stopAt ? Math.max(0, (d - stopAt) * 1.2) : Infinity);
  const steer = Math.max(-1, Math.min(1, ang * 1.8));
  return {throttle: sp < want ? Math.min(1, (want - sp) / 4 + .3) : 0, brake: sp > want + 1.5 ? Math.min(1, (sp - want) / 6) : 0, steer, handbrake: Math.abs(ang) > 1.3 && sp > 9};
}
// Next point to drive at along a route of edges (look ahead `ahead` metres from the car).
export function routeTarget(route, v, ahead = 14) {
  let best = null, bd = Infinity, bi = 0, bj = 0; // nearest point on any segment (edge i, segment j -> j+1)
  route.forEach((e, i) => { for (let j = 0; j + 1 < e.pts.length; j++) {
    const [ax, ay] = e.pts[j], [bx, by] = e.pts[j + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((v.x - ax) * dx + (v.y - ay) * dy) / L2)), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(px - v.x, py - v.y);
    if (d < bd - 1e-9) { bd = d; best = [px, py]; bi = i; bj = j + 1; }
  } });
  if (!best) return null;
  const end = route.goal, last = route.length - 1;
  let left = ahead, [px, py] = best;
  for (let i = bi; i < route.length; i++) {
    const pts = route[i].pts; let acc = 0; for (let j = 1; j < (i === bi ? bj : 1); j++) acc += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
    if (i === bi) acc += Math.hypot(px - pts[bj - 1][0], py - pts[bj - 1][1]);
    for (let j = i === bi ? bj : 1; j < pts.length; j++) {
      const L = Math.hypot(pts[j][0] - px, pts[j][1] - py);
      if (i === last && end && acc + Math.min(L, left) >= end.s) return {x: end.x, y: end.y, end: true}; // do not drive past the target's street point
      if (L >= left) { const t = left / L; return {x: px + (pts[j][0] - px) * t, y: py + (pts[j][1] - py) * t}; }
      left -= L; acc += L; [px, py] = pts[j];
    }
  }
  return end ? {x: end.x, y: end.y, end: true} : {x: px, y: py};
}
