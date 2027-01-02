// Gas stations and convenience stores: pure rules and geometry (tested in node by tests/test_stations.mjs).
// cloud/stations.json (tools/stations/build.py) holds the mapped facts: where each one is, its name, brand, address and outline.
// Everything here is the game's own estimate or rule: the shop's fittings, pump counts, prices, takings and the hold-up.
// Shop frame: u metres along the front wall, v metres inward from it. Heights are metres above the shop floor (site.z).

export const ROOM_H = 2.95, DOOR_H = 2.25, FRONT = .3, DOOR_HALF = .8, PUMP_REACH = 5.2, ROB_COOLDOWN = 900;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function hash(key) { let h = 2166136261; for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; }
export const unit = key => hash(key) / 4294967296;
export const inRing = (x, y, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
export const ringGap = (x, y, r) => { let best = Infinity; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const dx = r[i][0] - r[j][0], dy = r[i][1] - r[j][1], t = clamp(((x - r[j][0]) * dx + (y - r[j][1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); best = Math.min(best, Math.hypot(x - r[j][0] - dx * t, y - r[j][1] - dy * t)); } return best; };
export const boxOf = r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))];

/** World position of a shop-frame point, and back. */
export function frame(site) {
  const [a, b] = site.front, L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1], -d[0]];
  return {a, d, n, L, at: (u, v) => [a[0] + d[0] * u - n[0] * v, a[1] + d[1] * u - n[1] * v],
    local: (x, y) => [(x - a[0]) * d[0] + (y - a[1]) * d[1], -((x - a[0]) * n[0] + (y - a[1]) * n[1])]};
}
/** Is the point inside the shop room (not just the building)? */
export function inShop(site, x, y, pad = 0) { const [u, v] = frame(site).local(x, y), [u0, u1, dep] = site.room; return u > u0 - pad && u < u1 + pad && v > -pad && v < dep + pad; }

/** Fittings of one shop, as boxes {kind, u0, u1, v0, v1, h, z}. Solid ones are also collision. Deterministic per site. */
export function shopLayout(site) {
  const [u0, u1, v1, door] = site.room, v0 = FRONT, W = u1 - u0, D = v1 - v0, items = [], put = (kind, a, b, c, d, h, z = 0, solid = true) => { if (b - a > .2 && d - c > .15) items.push({kind, u0: a, u1: b, v0: c, v1: d, h, z, solid}); };
  let clerk, serve, free0 = u0, free1 = u1;
  const left = door - u0 > u1 - door, across = W < 4.6;
  if (across) { // a narrow corner shop: the counter runs across the back
    put('counter', u0, u1 - .85, v1 - 1.75, v1 - 1.2, 1.02); clerk = {u: (u0 + u1 - .85) / 2, v: v1 - .66, nu: 0, nv: -1}; serve = {u: clerk.u, v: v1 - 2.35}; put('tobacco', u0, u1 - .85, v1 - .2, v1, 1.1, 1.1);
    put('rack', u0, u0 + .42, v0 + .35, v1 - 2.9, 1.7); if (u1 - door > 1.25) put('cooler', u1 - .6, u1, v0 + 1.2, v1 - 3, 2.1);
  } else {
    const side = left ? u0 : u1, s = left ? 1 : -1, len = clamp(D - 2.9, 1.6, 3.4), c0 = v0 + .55, band = (a, b) => [Math.min(side + s * a, side + s * b), Math.max(side + s * a, side + s * b)];
    const [a, b] = band(1.15, 1.72); put('counter', a, b, c0, c0 + len, 1.02); const [t0, t1] = band(0, .24); put('tobacco', t0, t1, c0, c0 + len, 1.15, 1.05);
    clerk = {u: side + s * .68, v: c0 + len * .5, nu: s, nv: 0}; serve = {u: side + s * 2.3, v: clerk.v};
    if (left) free0 = u0 + 2.9; else free1 = u1 - 2.9;
    put('cooler', u0, u1, v1 - .75, v1, 2.15);
    const far = left ? u1 : u0, [k0, k1] = [Math.min(far, far - s * .6), Math.max(far, far - s * .6)]; if (Math.abs(far - door) > 1.75 && D > 4.6) put('coffee', k0, k1, v0 + .5, Math.min(v1 - 2, v0 + 3.1), .95);
    const g0 = v0 + 2.1, g1 = v1 - .75 - 1.35, span = free1 - free0 - .2 - (Math.abs(far - door) > 1.75 ? .7 : 0), from = left ? free0 : free1 - span; // rows of shelves, an aisle of 1.2 m round each
    if (g1 - g0 > 1.1) { const rows = Math.max(0, Math.floor((span - .3 + 1.25) / 2.15)), pitch = rows ? span / rows : 0; for (let i = 0; i < rows; i++) { const c = from + pitch * (i + .5); put('shelf', c - .45, c + .45, g0, g1, 1.45); } }
  }
  return {items, clerk, serve, across, register: {u: clerk.u + clerk.nu * .72, v: clerk.v + clerk.nv * .92}};
}

/** Fuel islands under the canopy rectangle [cx, cy, ux, uy, half length, half width]: [{x, y, ux, uy}] one dispenser each. */
export function pumpsOf(site) {
  if (!site.canopy) return []; const [cx, cy, ux, uy, a, b] = site.canopy.r, rows = b >= 4.9 ? [-b * .5, b * .5] : [0], n = clamp(Math.round(a * 2 / 7), 1, 6), out = [], f = frame(site);
  const clear = p => { if (inRing(p.x, p.y, site.ring) || ringGap(p.x, p.y, site.ring) < 2) return false; const [u, v] = f.local(p.x, p.y); return !(Math.abs(u - site.room[3]) < 2.2 && v < 0 && v > -3.4); }; // never in the wall or the doorway
  for (const t of rows) for (let i = 0; i < n; i++) { const s = -a + 2 * a * (i + .5) / n; const p = {x: cx + ux * s - uy * t, y: cy + uy * s + ux * t, ux, uy, n: out.length + 1}; if (clear(p)) out.push(p); }
  return out;
}
const oriented = (x, y, ux, uy, a, b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + ux * s * a - uy * t * b, y + uy * s * a + ux * t * b]);
/** Collision prisms. ground(x, y) is the drawn ground; top is the roof height of the building. */
export function colliders(site, {ground, top, shell = true}) {
  const f = frame(site), z = site.z, out = [], add = (ring, base, t, tag) => out.push({rings: [ring], box: boxOf(ring), base, top: t, station: site.id, tag});
  if (shell) for (const r of site.solid) add(r, z - 2.5, top, 'wall');
  const [u0, u1, dep, door] = site.room; add([[u0, FRONT], [u1, FRONT], [u1, dep], [u0, dep]].map(q => f.at(...q)), z + ROOM_H, Math.max(top, z + ROOM_H + .3), 'ceiling');
  add([[door - DOOR_HALF, 0], [door + DOOR_HALF, 0], [door + DOOR_HALF, FRONT], [door - DOOR_HALF, FRONT]].map(q => f.at(...q)), z + DOOR_H, Math.max(top, z + ROOM_H + .3), 'lintel');
  for (const i of shopLayout(site).items) if (i.solid) add([[i.u0, i.v0], [i.u1, i.v0], [i.u1, i.v1], [i.u0, i.v1]].map(q => f.at(...q)), z + i.z, z + i.z + i.h, i.kind);
  for (const p of pumpsOf(site)) { const g = ground(p.x, p.y); add(oriented(p.x, p.y, p.ux, p.uy, .48, .3), g - .3, g + 1.95, 'pump'); }
  for (const p of columnsOf(site)) { const g = ground(p.x, p.y); add(oriented(p.x, p.y, p.ux, p.uy, .17, .17), g - .3, g + 4.6, 'column'); }
  if (site.sign) { const [x, y, ux, uy] = site.sign, g = ground(x, y); add(oriented(x, y, ux, uy, .9, .14), g - .3, g + 4.9, 'sign'); }
  return out;
}
/** Canopy columns: beside the dispensers, at the ends of the islands. */
export function columnsOf(site) { return pumpsOf(site).map(p => ({...p, x: p.x + p.ux * 1.15, y: p.y + p.uy * 1.15})); }

/** Ground heights the site carries itself (only where its lot crosses into the next map square); null elsewhere. */
export function ownGround(site, x, y) {
  if (!site.gnd) return null; const [x0, y0, g, nx, h] = site.gnd, ny = h.length / nx, i = clamp(Math.floor((x - x0) / g), 0, nx - 2), j = clamp(Math.floor((y - y0) / g), 0, ny - 2), u = clamp((x - x0) / g - i, 0, 1), v = clamp((y - y0) / g - j, 0, 1), k = j * nx + i;
  return ((h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v) / 100;
}
/** Clip a polygon to an axis-aligned box; shops and lots that straddle two map squares are drawn by both. */
export function clipBox(ring, [x0, y0, x1, y1]) {
  let p = ring; for (const [k, b, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + p.length - 1) % p.length], A = (a[k] - b) * s >= 0, C = (c[k] - b) * s >= 0; if (A !== C) { const t = (b - c[k]) / (a[k] - c[k]); q.push(a.map((v, j) => c[j] + (v - c[j]) * t)); } if (A) q.push(a); } p = q; if (!p.length) break; } return p;
}

// ---- fuel
export const GALLON = 3.785411784, FLOW = 2.4; // litres a second: about four times a real pump, so a tank takes half a minute
/** Price a gallon, in cents. A game price, not today's price at that station. */
export const pricePerGallon = site => 289 + hash((site.brand || site.id) + ':price') % 9 * 4;
/** One visit to a pump. Money is whole dollars in the wallet, so the sale is settled on hanging up, and the pump stops at what you can pay. */
export class Pumping {
  constructor(site, pump, {tank, litres, cash}) { Object.assign(this, {site, pump, tank, start: litres, litres, cents: 0, state: 'pumping', why: ''}); this.price = pricePerGallon(site); this.limit = Math.max(0, cash) * 100; if (this.limit <= 0) this.stop('no cash'); else if (litres >= tank - .05) this.stop('full'); }
  /** Returns the litres added this step. */
  update(dt) {
    if (this.state !== 'pumping' || !(dt > 0)) return 0; let add = Math.min(FLOW * Math.min(dt, .25), this.tank - this.litres); const room = (this.limit - this.cents) / this.price * GALLON; if (add >= room) { add = Math.max(0, room); this.stop('cash'); }
    this.litres += add; this.cents += add / GALLON * this.price; if (this.litres >= this.tank - 1e-6) { this.litres = this.tank; this.stop('full'); } return add;
  }
  stop(why = 'hung up') { if (this.state === 'pumping') { this.state = 'done'; this.why = why; } return this; }
  get gallons() { return (this.litres - this.start) / GALLON; }
  get due() { return Math.min(Math.floor(this.limit / 100), Math.ceil(this.cents / 100 - 1e-6)); }
}
/** Nearest dispenser to a point over the given sites: {site, pump, d} or null. */
export function pumpNear(sites, x, y, reach = PUMP_REACH) { let best = null; for (const site of sites) for (const pump of site._pumps ||= pumpsOf(site)) { const d = Math.hypot(pump.x - x, pump.y - y); if (d < (best?.d ?? reach)) best = {site, pump, d}; } return best; }

// ---- the shop
export const GOODS = [{id: 'coffee', label: 'Coffee', price: 2, heal: 8, line: 'Hot, burnt and necessary.'}, {id: 'sub', label: 'Cold sub', price: 7, heal: 35, line: 'Lunch, more or less.'}, {id: 'pop', label: 'Bottle of pop', price: 3, heal: 12, line: 'Around here it is pop.'}, {id: 'kit', label: 'First aid kit', price: 18, heal: 100, line: 'Good as new.'}];

// ---- the hold-up. No blood: the game's weapons are foam, paint and snow, and the clerk just hands over the drawer.
/** What is in the drawer: whole dollars, the same for a given shop and visit number. */
export function takings(site, visit = 0) { const r = unit(site.id + ':till:' + visit); return site.kind === 'gas' ? 140 + Math.round(r * 340) : 90 + Math.round(r * 240); }
/** How this clerk behaves: seconds until the silent alarm, and how fast they fill the bag. */
export function nerve(site, visit = 0) { const r = unit(site.id + ':nerve:' + visit); return {alarm: 3 + r * 6, seconds: 7 + unit(site.id + ':hands:' + visit) * 5, kind: r < .33 ? 'quick' : r < .7 ? 'steady' : 'frozen'}; }
const LINES = {start: ['"Okay, okay! Take it easy!"', '"For this job? Seriously? Fine."', '"They do not pay me enough to argue. Take it."'], alarm: ['You hear a click under the counter.', 'The clerk\'s knee touches something.'], done: ['"That is everything. Please leave."', '"The safe is on a timer. Go."'], left: ['"Yeah, keep walking!"']};
export class Holdup {
  constructor(site, visit = 0) { Object.assign(this, {site, visit, t: 0, state: 'hands', got: 0, alarmed: false, away: 0, events: []}); this.total = takings(site, visit); Object.assign(this, nerve(site, visit)); this.say('start'); }
  say(k) { const l = LINES[k]; this.events.push({type: k, line: l[hash(this.site.id + k + this.visit) % l.length]}); }
  /** ctx: {inside, near (metres to the clerk)}. Money arrives in `got`; the caller pays out the difference. */
  update(dt, {inside, near}) {
    if (this.over) return; this.t += dt;
    if (!this.alarmed && this.t >= this.alarm) { this.alarmed = true; this.say('alarm'); }
    if (!inside) { if (this.state !== 'done') this.say('left'); this.finish(); return; }
    if (this.state === 'hands') { if (this.t > 1.4) this.state = 'bagging'; return; }
    if (this.state === 'bagging') { if (near > 5.5) { this.away += dt; return; } this.got = Math.min(this.total, this.got + this.total * dt / this.seconds); if (this.got >= this.total - 1e-6) { this.got = this.total; this.state = 'done'; this.say('done'); } }
  }
  finish() { this.over = true; if (!this.alarmed) { this.alarmed = true; this.say('alarm'); } }
  get progress() { return this.total ? this.got / this.total : 1; }
}
/** Which shops were robbed and when (real seconds), kept in the browser. A shop serves and holds cash again after ROB_COOLDOWN. */
export class Ledger {
  constructor(store, now = () => Date.now() / 1000) { this.store = store; this.now = now; this.at = {}; try { const v = JSON.parse(store?.getItem('roc.stations.v1') || '{}'); if (v && typeof v === 'object') for (const [k, q] of Object.entries(v)) if (Number.isFinite(q?.t) && Number.isFinite(q?.n)) this.at[k] = {t: q.t, n: q.n}; } catch { /* unreadable: start clean */ } }
  visit(id) { return this.at[id]?.n || 0; }
  wait(id) { const q = this.at[id]; return q ? Math.max(0, Math.min(ROB_COOLDOWN, q.t + ROB_COOLDOWN - this.now())) : 0; }
  robbed(id) { this.at[id] = {t: this.now(), n: this.visit(id) + 1}; try { this.store?.setItem('roc.stations.v1', JSON.stringify(this.at)); } catch { /* private window */ } }
  get count() { return Object.keys(this.at).length; }
}
/** Lookups by map square, by building and by position. */
export class StationIndex {
  constructor(sites = [], size = 256) {
    this.sites = sites; this.size = size; this.hosts = new Map(); this.canopies = new Map(); this.cells = new Map(); this.byId = new Map();
    for (const s of sites) { this.byId.set(s.id, s); if (s.host) this.hosts.set(s.host, s); if (s.canopy?.id) this.canopies.set(s.canopy.id, s); const b = boxOf([...s.ring, ...(s.lot || []), s.front[0], s.front[1], ...(s.sign ? [s.sign] : []), [s.x, s.y], ...(s.canopy ? oriented(...s.canopy.r.slice(0, 4), s.canopy.r[4] + 1, s.canopy.r[5] + 1) : [])]); s.box = [b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8];
      for (let i = Math.floor(s.box[0] / size); i <= Math.floor(s.box[2] / size); i++) for (let j = Math.floor(s.box[1] / size); j <= Math.floor(s.box[3] / size); j++) { const k = i + ':' + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(s); } }
  }
  at(x, y) { return this.cells.get(Math.floor(x / this.size) + ':' + Math.floor(y / this.size)) || []; }
  cell(i, j) { return this.cells.get(i + ':' + j) || []; }
  owner(s) { return [Math.floor(s.x / this.size), Math.floor(s.y / this.size)]; }
  near(x, y, r) { const out = []; for (let i = Math.floor((x - r) / this.size); i <= Math.floor((x + r) / this.size); i++) for (let j = Math.floor((y - r) / this.size); j <= Math.floor((y + r) / this.size); j++) for (const s of this.cell(i, j)) if (!out.includes(s) && x > s.box[0] - r && x < s.box[2] + r && y > s.box[1] - r && y < s.box[3] + r) out.push(s); return out; }
  /** Trees, poles and grass keep off the lot, the shop, the door and the pumps. */
  covers(x, y) { for (const s of this.at(x, y)) { if (x < s.box[0] || x > s.box[2] || y < s.box[1] || y > s.box[3]) continue; if (!s.photo && inRing(x, y, s.ring) || s.lot && inRing(x, y, s.lot) || Math.hypot(x - s.x, y - s.y) < 2.4) return true; if (s.canopy) { const [cx, cy, ux, uy, a, b] = s.canopy.r, p = (x - cx) * ux + (y - cy) * uy, q = (y - cy) * ux - (x - cx) * uy; if (Math.abs(p) < a + .6 && Math.abs(q) < b + .6) return true; } if (s.sign && Math.hypot(x - s.sign[0], y - s.sign[1]) < 1.6) return true; } return false; }
}
