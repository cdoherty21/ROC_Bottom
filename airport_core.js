// The Rochester airport as a working place (pure logic, tested in node by tests/test_airport.mjs).
// shared_world/airport_roc.json holds the measured runways, taxiways, gates and ground (tools/airport/build.py).
// Here: the ground height the aircraft roll on, taxi routes along the real taxiway centre lines, and the traffic:
// approach, landing, taxi, gate, pushback, take-off, circuits. The timetable is invented; the runways and routes are real.
import {TYPES, stallSpeed, G} from './flight_core.js?v=5abae64f22';
import {vehiclePrism} from './collision_core.js?v=5abae64f22';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// Aircraft that stand on the ramps and can be taken. Spots are free apron in the municipal and OSM data; who parks there is made up.
export const PARKED = [['skylark', 'club', -5625, -3828, 1.99, 'N172RB'], ['skylark', 'club', -5602, -3816, 1.99, 'N585GP'], ['comet', 'club', -5576, -3814, 1.99, 'N300RB'], ['warbird', 'club', -5548, -3808, 1.99, 'N51GV'], ['skylark', 'club', -5650, -3851, 1.99, 'N716RB'],
  ['envoy', 'flour', -5312, -3640, 1.99, 'N14FC'], ['regent', 'flour', -5286, -3664, 1.99, 'N350FC'], ['freighter757', 'fredex', -6504, -2707, -.55, 'N757FX'], ['regent', 'genny', -6474, -2655, -.55, 'N90GC'], ['regent', 'genny', -6550, -2750, -.55, 'N91GC']];

// One continuous chassis covers the tractor, drawbars and three bins (-7.1 to +8.25 m).
const cartDims = {len: 15.35, width: 1.6, height: 2.2};
export function stepBaggageCart(stand, previous, aircraft, dt, top, blocker) {
  const target = aircraft?.state === 'parked' ? 12.6 + aircraft.T.len * .2 : 9;
  const start = previous?.distance ?? 9, step = 1.6 * clamp(dt, 0, .1);
  const distance = start + clamp(target - start, -step, step);
  if (previous && distance === start) return previous;
  const [c, s] = stand.out, x = stand.wall[0] + c * distance + s * 5.5, y = stand.wall[1] + s * distance - c * 5.5;
  const base = top(x, y);
  if (previous && blocker && blocker.z < base + cartDims.height + blocker.radius && blocker.z > base - 2) {
    const dx = blocker.x - x, dy = blocker.y - y, u = dx * c + dy * s - .575;
    if (u * (distance - start) >= 0 && Math.abs(u) < cartDims.len / 2 + blocker.radius &&
        Math.abs(dy * c - dx * s) < cartDims.width / 2 + blocker.radius) return previous;
  }
  const heading = Math.atan2(s, c);
  const pose = {x: x + .575 * c, y: y + .575 * s, heading, dims: cartDims, id: 'baggage-' + stand.id};
  const body = vehiclePrism(pose, cartDims, base);
  body.physicsPose = pose;
  return {x, y, base, heading, distance, body};
}

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }

// Parody airlines: the airlines that really serve Rochester fly here under made-up names and colours.
export const AIRLINES = {
  delto: {name: 'Delto', body: '#f2f4f6', tail: '#15305f', accent: '#c4122f', types: ['commuter900', 'regional175', 'narrow320', 'narrow738']},
  amerigo: {name: 'Amerigo', body: '#dfe3e8', tail: '#1f5fa8', accent: '#b5202c', types: ['regional175', 'commuter900', 'shuttle145', 'narrow320']},
  unity: {name: 'Unity Air', body: '#f4f5f6', tail: '#123a8c', accent: '#e8a13a', types: ['shuttle145', 'regional175', 'narrow320', 'narrow738']},
  southbest: {name: 'Southbest', body: '#2d4bb0', tail: '#d9402f', accent: '#f3b63a', types: ['narrow738']},
  bluejay: {name: 'BlueJay', body: '#f3f6fa', tail: '#0d2c78', accent: '#58a6e0', types: ['narrow320', 'regional175']},
  spirited: {name: 'Spirited', body: '#f5e236', tail: '#f5e236', accent: '#1b1b1b', types: ['narrow320']},
  fredex: {name: 'FredEx', body: '#f6f6f6', tail: '#4b1f86', accent: '#f0651e', types: ['freighter757'], cargo: true},
  genny: {name: 'Genny Cargo', body: '#eceff0', tail: '#1c6b45', accent: '#e4b23a', types: ['regent'], cargo: true},
  flour: {name: 'Flour City Charter', body: '#f4f1ea', tail: '#7a2230', accent: '#c9a45a', types: ['envoy', 'regent'], charter: true},
  club: {name: 'Garbage Plate Flying Club', body: '#f4f4f0', tail: '#b8322a', accent: '#2b5d8c', types: ['skylark', 'comet', 'warbird'], club: true},
};
const LANDING = {skylark: 34, comet: 40, warbird: 52, regent: 52, envoy: 55};
export const approachSpeed = type => LANDING[type] || clamp(1.3 * stallSpeed(TYPES[type], 1), 60, 72);

export const LIFT = {runway: .09, taxi: .07, apron: .05, shoulder: .03};
export const RUNWAY_RENDER_MARGIN=1.5,RUNWAY_RENDER_END=4,HELIPAD_LIFT=.06;
export function createAirport(data) {
  const g = data.ground, N = g.nx, M = g.ny, cm = decode(g.cm);
  const at = (i, j) => cm[clamp(j, 0, M - 1) * N + clamp(i, 0, N - 1)] / 100;
  // Height on the same two triangles per 32 m cell the drawn ground uses, so wheels touch what is seen.
  const ground = (x, y) => { const u = clamp((x - g.x0) / g.grid, 0, N - 1.001), v = clamp((y - g.y0) / g.grid, 0, M - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, p = at(i, j), r = at(i + 1, j + 1); return a > b ? p + (at(i + 1, j) - p) * a + (r - at(i + 1, j)) * b : p + (at(i, j + 1) - p) * b + (r - at(i, j + 1)) * a; };
  const inside = (x, y) => x > g.x0 && y > g.y0 && x < g.x0 + (N - 1) * g.grid && y < g.y0 + (M - 1) * g.grid;
  const runways = data.runways.map(r => { const [a, b] = r.ends, d = [b.p[0] - a.p[0], b.p[1] - a.p[1]], L = hyp(...d); return {id: r.id, width: r.width, length: L, a: a.p, dir: [d[0] / L, d[1] / L], ends: r.ends, zone: r.id.startsWith('07') ? 'ga' : 'main'}; });
  const along = (r, x, y) => (x - r.a[0]) * r.dir[0] + (y - r.a[1]) * r.dir[1], across = (r, x, y) => -(x - r.a[0]) * r.dir[1] + (y - r.a[1]) * r.dir[0];
  // One direction of a runway: the end you start from, the way you roll, where you may touch down.
  const direction = name => { for (const r of runways) for (const k of [0, 1]) if (r.ends[k].name === name) { const s = k ? -1 : 1, e = r.ends[k]; return {name, runway: r, p: e.p, dir: [r.dir[0] * s, r.dir[1] * s], heading: Math.atan2(r.dir[1] * s, r.dir[0] * s), displaced: e.displaced || 0, length: r.length, zone: r.zone}; } };
  const polys = []; for (const k of ['taxi', 'apron', 'shoulder']) for (const p of data.paving[k]) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } polys.push({k, p, b: [x0, y0, x1, y1]}); }
  const surface = (x, y) => { if (!inside(x, y)) return null; for (const r of runways) if (Math.abs(across(r, x, y)) < r.width / 2) { const s = along(r, x, y); if (s > -5 && s < r.length + 5) return 'runway'; } for (const q of polys) if (x > q.b[0] && x < q.b[2] && y > q.b[1] && y < q.b[3] && inRing(x, y, q.p[0]) && !q.p.slice(1).some(h => inRing(x, y, h))) return q.k; return 'grass'; };
  const zoneAt = (x, y) => { for (const r of runways) { const s = along(r, x, y); if (s > -70 && s < r.length + 70 && Math.abs(across(r, x, y)) < (r.zone === 'ga' ? 40 : 58)) return r.zone; } return ''; };
  // Height of the drawn top surface: paving is laid a few centimetres over the bare ground (airport3d.js draws it with the same LIFT).
  const lift = (x,y)=>{
    if(!inside(x,y))return 0;
    // Physical support includes the drawn paved shoulder of the runway.
    // Keep nominal surface()/traffic classification unchanged; select the
    // uppermost actual mesh wherever asphalt, apron or helipad overlap.
    for(const r of runways){const s=along(r,x,y);if(Math.abs(across(r,x,y))<=r.width/2+RUNWAY_RENDER_MARGIN&&s>=-RUNWAY_RENDER_END&&s<=r.length+RUNWAY_RENDER_END)return LIFT.runway;}
    let h=0;for(const q of polys)if(x>=q.b[0]&&x<=q.b[2]&&y>=q.b[1]&&y<=q.b[3]&&inRing(x,y,q.p[0])&&!q.p.slice(1).some(r=>inRing(x,y,r))){h=LIFT[q.k];break;}
    if(h<HELIPAD_LIFT&&data.helipad?.length&&inRing(x,y,data.helipad))h=HELIPAD_LIFT;
    return h;
  }, top = (x, y) => ground(x, y) + lift(x, y);
  // How an aircraft stands on that surface: height under its centre, and the nose-up and bank angles its three wheels take.
  const stand = (T, x, y, h) => { const c = Math.cos(h), s = Math.sin(h), [m, w] = T.main, n = top(x + c * T.nose, y + s * T.nose), l = top(x + c * m - s * w, y + s * m + c * w), r = top(x + c * m + s * w, y + s * m - c * w), k = (n - (l + r) / 2) / (T.nose - m); return {z: (l + r) / 2 - k * m, pitch: Math.atan(k), bank: Math.atan((l - r) / (2 * w))}; };
  const A = {data, ground, lift, top, stand, inside, runways, direction, surface, zoneAt, along, across, names: runways.flatMap(r => r.ends.map(e => e.name))};
  buildGraph(A); return A;
}
function decode(b64) { const s = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary'), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); }

// ---- Taxi routes ----
function buildGraph(A) {
  const {nodes, edges} = A.data.taxi, P = nodes.map(n => [...n]), adj = P.map(() => []), names = new Map();
  const link = (a, b, tag = {}) => { const L = hyp(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (a === b || L < .01) return; adj[a].push({to: b, L, ...tag}); adj[b].push({to: a, L, ...tag}); };
  const node = (x, y) => { P.push([x, y]); adj.push([]); return P.length - 1; };
  for (const [a, b, ref, lane] of edges) if (!lane) link(a, b, {ref});
  // Joins a point to the nearest taxiway line by splitting that line, optionally only on lines that run along `dir`.
  const attach = (x, y, tag) => { let best = null; for (let a = 0; a < nodes.length; a++) for (const e of adj[a]) if (e.to > a && !e.alley && !e.rwy) { const p = P[a], q = P[e.to], t = clamp(((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / (e.L * e.L), 0, 1), X = mix(p[0], q[0], t), Y = mix(p[1], q[1], t), d = hyp(X - x, Y - y); if (!best || d < best.d) best = {a, b: e.to, X, Y, d, ref: e.ref, t}; }
    const near = best.t < .02 ? best.a : best.t > .98 ? best.b : -1; if (near >= 0) return near;
    const n = node(best.X, best.Y); for (const [u, v] of [[best.a, best.b], [best.b, best.a]]) adj[u] = adj[u].filter(e => e.to !== v || e.rwy); link(best.a, n, {ref: best.ref}); link(n, best.b, {ref: best.ref}); return n; };
  const line = (pts, tag) => { let last = -1; const ids = []; for (const p of pts) { const n = typeof p === 'number' ? p : node(...p); if (last >= 0) link(last, n, tag); last = n; ids.push(n); } return ids; };
  // Runway centre lines join the taxiways that touch them.
  for (const r of A.runways) { const on = []; for (let i = 0; i < nodes.length; i++) if (Math.abs(A.across(r, ...P[i])) < 9) { const s = A.along(r, ...P[i]); if (s > -20 && s < r.length + 20) on.push([s, i]); } on.sort((a, b) => a[0] - b[0]); r.nodes = on; for (let i = 1; i < on.length; i++) link(on[i - 1][1], on[i][1], {rwy: r.id}); }
  // Gates. Three alleys between the concourses; one aircraft moves in an alley at a time.
  const stands = [], gate = Object.fromEntries(A.data.gates.map(q => [q.ref, q]));
  const alley = (id, mouth, up, refs, end) => {
    const L = hyp(up[0] - mouth[0], up[1] - mouth[1]), d = [(up[0] - mouth[0]) / L, (up[1] - mouth[1]) / L], m = attach(...mouth), items = [];
    for (const [ref, big] of refs) { const q = gate[ref]; if (!q) continue; const den = q.out[0] * d[1] - q.out[1] * d[0], t = ((mouth[0] - q.wall[0]) * d[1] - (mouth[1] - q.wall[1]) * d[0]) / den, F = [q.wall[0] + q.out[0] * t, q.wall[1] + q.out[1] * t]; items.push({ref, big, q, s: (F[0] - mouth[0]) * d[0] + (F[1] - mouth[1]) * d[1], F, reach: t}); }
    const stops = items.flatMap(i => [{s: i.s, i, k: 'foot'}, {s: Math.min(end, i.s + 46), i, k: 'back'}]).sort((a, b) => a.s - b.s); let last = m;
    for (const s of stops) { const n = node(mouth[0] + d[0] * s.s, mouth[1] + d[1] * s.s); link(last, n, {alley: id}); s.i[s.k] = n; last = n; }
    for (const i of items) stands.push({id: i.ref, kind: 'gate', alley: id, big: i.big, wall: i.q.wall, out: i.q.out, foot: i.foot, back: i.back, reach: i.reach});
  };
  alley('A-west', [-6029, -2907], [-5893, -2683], [['A3', 28], ['A7', 25], ['A11', 25]], 262);
  alley('bay', [-5725, -2905], [-5725, -2705], [['A2', 36], ['A6', 36], ['B1', 36], ['B5', 36], ['A8', 0], ['B7', 0]].filter(r => r[1]), 185);
  alley('B-east', [-5427, -2905], [-5548, -2683], [['B4', 36], ['B8', 36], ['B2', 0]].filter(r => r[1]), 262);
  // Ramps where an aircraft drives through: in at one side, parked parallel to the taxiway, out at the other.
  const ramp = (id, kind, alleyId, a, b, h, depth, big) => { // a → b along the taxiway, depth away from it (right-hand side when h = -1)
    const d = [(b[0] - a[0]), (b[1] - a[1])], L = hyp(...d); d[0] /= L; d[1] /= L; const n = [d[1] * h, -d[0] * h], ia = attach(...a), ib = attach(...b), p = [(P[ia][0] + P[ib][0]) / 2 + n[0] * depth, (P[ia][1] + P[ib][1]) / 2 + n[1] * depth], w = hyp(P[ia][0] - P[ib][0], P[ia][1] - P[ib][1]) / 2, tag = {alley: alleyId, stand: id};
    const c1 = node(p[0] - d[0] * w, p[1] - d[1] * w), c2 = node(p[0] + d[0] * w, p[1] + d[1] * w), s = node(...p); link(ia, c1, tag); link(c1, s, tag); link(s, c2, tag); link(c2, ib, tag); stands.push({id, kind, alley: alleyId, big, park: s, p, heading: Math.atan2(d[1], d[0])}); };
  const at = (t, o = 0) => [mix(-5800, -4993, t), mix(-3741, -3377, t) + o]; // along taxiway F, south side of runway 7/25
  ramp('FX1', 'cargo', 'fx', [-5043, -3400], [-5157, -3451], -1, 72, 40);
  ramp('GA1', 'ga', 'ga1', [-5385, -3554], [-5423, -3571], -1, 88, 16); ramp('GA2', 'ga', 'ga2', [-5443, -3580], [-5478, -3596], -1, 60, 12);
  ramp('GA3', 'ga', 'ga3', [-5830, -3857], [-5868, -3857], -1, 36, 18); ramp('GA4', 'ga', 'ga4', [-5900, -3857], [-5936, -3862], -1, 36, 18);
  A.P = P; A.adj = adj; A.stands = stands; void names; void at;
}
// Cheapest way along the lines, as directed steps. `closed(a, b)` forbids a step; no turn is sharper than a nose wheel can make.
export function route(A, from, to, {heading = null, closed = null, alleys = [], stand = null, rwyCost = 6} = {}) {
  const {P, adj} = A, best = new Map(), heap = [], push = (c, v) => { heap.push([c, v]); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
  const shut = new Map(), blocked = closed && ((a, b) => { const k = a * 8192 + b; let v = shut.get(k); if (v === undefined) shut.set(k, v = closed(a, b)); return v; });
  for (const f of Array.isArray(from) ? from : [{n: from, c: 0}]) push(f.c, {n: f.n, h: heading, prev: null}); const goal = to instanceof Map ? to : new Map([[to, 0]]);
  while (heap.length) { const [c, v] = pop(), key = v.n * 4096 + (v.prev ? v.prev.n : 4095); if (!v.done) { if (best.has(key)) continue; best.set(key, 1); }
    if (v.done || goal.get(v.n) === 0) { const out = []; for (let q = v; q; q = q.prev) out.push(q.n); return {nodes: out.reverse(), cost: c}; }
    if (goal.has(v.n)) push(c + goal.get(v.n), {...v, done: true});
    for (const e of adj[v.n]) { if (v.prev && e.to === v.prev.n) continue; if (e.alley && !alleys.includes(e.alley)) continue; if (e.stand && e.stand !== stand) continue; if (blocked?.(v.n, e.to)) continue;
      const h = Math.atan2(P[e.to][1] - P[v.n][1], P[e.to][0] - P[v.n][0]), turn = v.h == null ? 0 : Math.abs(wrap(h - v.h)); if (turn > 2.05 && e.L > 4) continue;
      push(c + e.L * (e.rwy ? rwyCost : 1) + turn * 25, {n: e.to, h: e.L > 3 || v.h == null ? h : v.h, prev: v}); } }
  return null;
}
// Points every 4 m with rounded corners, and how fast an aircraft may be going at each.
export function makePath(pts, {radius = 26, top = 11, curve = 5, dec = .9, step = 4} = {}) {
  const src = pts.filter((p, i) => !i || hyp(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > .5), R = [src[0]];
  for (let i = 1; i < src.length - 1; i++) { const a = src[i - 1], b = src[i], c = src[i + 1], la = hyp(b[0] - a[0], b[1] - a[1]), lc = hyp(c[0] - b[0], c[1] - b[1]), turn = Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])));
    if (turn < .06) { R.push(b); continue; } const cut = Math.min(la * .5, lc * .5, radius * Math.tan(Math.min(1.35, turn / 2))), p = [b[0] + (a[0] - b[0]) * cut / la, b[1] + (a[1] - b[1]) * cut / la], q = [b[0] + (c[0] - b[0]) * cut / lc, b[1] + (c[1] - b[1]) * cut / lc], n = Math.max(3, Math.ceil(turn * 8)); for (let k = 0; k <= n; k++) { const t = k / n; R.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } }
  if (src.length > 1) R.push(src.at(-1)); const x = [R[0][0]], y = [R[0][1]]; let left = step;
  for (let i = 1; i < R.length; i++) { let ax = R[i - 1][0], ay = R[i - 1][1]; const bx = R[i][0], by = R[i][1]; let d = hyp(bx - ax, by - ay); while (d >= left) { ax += (bx - ax) * left / d; ay += (by - ay) * left / d; d -= left; x.push(ax); y.push(ay); left = step; } left -= d; }
  if (left < step * .98) { x.push(R.at(-1)[0]); y.push(R.at(-1)[1]); }
  const n = x.length, s = new Float64Array(n), v = new Float64Array(n), h = new Float64Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + hyp(x[i] - x[i - 1], y[i] - y[i - 1]);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); h[i] = Math.atan2(y[b] - y[a], x[b] - x[a]); }
  for (let i = 0; i < n; i++) { const k = Math.abs(wrap(h[Math.min(n - 1, i + 2)] - h[Math.max(0, i - 2)])) / (4 * step); v[i] = k > .012 ? curve : k > .004 ? mix(top, curve, .5) : top; }
  return finish({x, y, s, v, h, n, length: s[n - 1]}, dec);
}
function finish(p, dec) { p.v[p.n - 1] = Math.min(p.v[p.n - 1], .6); for (let i = p.n - 2; i >= 0; i--) p.v[i] = Math.min(p.v[i], Math.sqrt(p.v[i + 1] ** 2 + 2 * dec * (p.s[i + 1] - p.s[i]))); return p; }
export function sample(p, s, out = {}) { s = clamp(s, 0, p.length); let i = clamp(Math.floor(s / p.length * (p.n - 1)) - 2, 0, p.n - 2); while (i > 0 && p.s[i] > s) i--; while (i < p.n - 2 && p.s[i + 1] < s) i++; const t = p.s[i + 1] > p.s[i] ? (s - p.s[i]) / (p.s[i + 1] - p.s[i]) : 0; out.i = i; out.x = mix(p.x[i], p.x[i + 1], t); out.y = mix(p.y[i], p.y[i + 1], t); out.h = p.h[i] + wrap(p.h[i + 1] - p.h[i]) * t; out.v = mix(p.v[i], p.v[i + 1], t); return out; }

// ---- Traffic ----
export const GAP = hour => hour >= 6 && hour < 23 ? 92 : 110; // seconds between airline movements, day and night (busier than the real airport)
export function createTraffic(A, {seed = 7, hour = 12} = {}) {
  const rand = rng(seed), planes = [], events = []; let time = 0, nextId = 1, nextArr = 5, nextDep = 25, nextGA = 10, config = null, configUntil = 0, wind = [2.5, 1.2];
  const lock = {main: null, ga: null}, alleyLock = {}, standOf = {}, T = {planes, events, lock, alleyLock, get time() { return time; }, get config() { return config; }, stats: {landings: 0, takeoffs: 0, goArounds: 0, circuits: 0, maxWait: 0}, blockers: []};
  const pick = a => a[Math.floor(rand() * a.length) % a.length], free = s => !standOf[s.id];
  const say = (p, what, extra = {}) => { events.push({t: time, what, id: p.id, call: p.call, type: p.type, ...extra}); if (events.length > 60) events.shift(); };
  const make = (airline, type) => { const l = AIRLINES[airline], p = {id: nextId++, airline, type, T: TYPES[type], call: l.club ? 'N' + (100 + Math.floor(rand() * 900)) + 'RB' : l.name + ' ' + (100 + Math.floor(rand() * 3900)), x: 0, y: 0, z: 0, h: 0, pitch: 0, bank: 0, v: 0, s: 0, gear: 1, flaps: 0, onGround: true, engine: 1, spool: .1, state: 'parked', t: 0, wait: 0, tail: 'N' + (100 + Math.floor(rand() * 899)) + 'RC'}; p.rest = p.T.h; planes.push(p); return p; };
  const setConfig = () => { if (config && time < configUntil) return; if (planes.some(p => ['approach', 'takeoff', 'climb', 'around', 'pattern', 'lineup'].includes(p.state)) && config) return; const west = rand() < .78, night = hour < 6 || hour >= 22; config = west ? {name: 'west', arr: night ? '28' : '22', dep: ['22', '28'], ga: '25'} : {name: 'east', arr: '04', dep: ['04', '10'], ga: '07'}; if (!west) config.dep = ['10', '04']; const a = west ? 3.6 : .5; wind = [Math.cos(a) * -4 * (west ? -1 : 1), Math.sin(a) * 2]; configUntil = time + 5400 + rand() * 5400; T.wind = wind; };
  // Where a stand's aircraft sits, and the way in.
  const parkPose = (st, t) => { if (st.kind !== 'gate') return {x: st.p[0], y: st.p[1], h: st.heading}; const L = 8 + t.len * .5; return {x: st.wall[0] + st.out[0] * L, y: st.wall[1] + st.out[1] * L, h: Math.atan2(-st.out[1], -st.out[0])}; };
  const fits = (st, type) => { const t = TYPES[type]; return st.big >= t.b && (st.kind === 'gate') === (t.kind === 'jet' && t.mass > 10000 && !t.cargo); };
  // A taxi line is one-way while somebody is using it: no route may run against the rest of another aircraft's path.
  const opposed = me => { const cells = new Map(), C = 12; for (const p of planes) { const path = p.state === 'push' ? p.out : p.state === 'parked' ? null : p.path || p.plan?.path; if (p === me || !path || !p.route) continue; const s0 = p.state === 'push' || p.state === 'approach' ? 0 : p.s - p.T.len; for (let i = 0; i < path.n; i += 2) if (path.s[i] > s0) { const k = Math.floor(path.x[i] / C) * 4096 + Math.floor(path.y[i] / C); (cells.get(k) || cells.set(k, []).get(k)).push(path.h[i]); } }
    return (a, b) => { const p = A.P[a], q = A.P[b], L = hyp(q[0] - p[0], q[1] - p[1]), h = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let d = Math.min(6, L / 2); d < L; d += 10) { const x = Math.floor(mix(p[0], q[0], d / L) / C), y = Math.floor(mix(p[1], q[1], d / L) / C); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const g of cells.get((x + i) * 4096 + y + j) || []) if (Math.cos(g - h) < -.5) return true; } return false; }; };
  const annotate = (path, nodes, alleyId) => { // hold lines, alley mouth, and which directed step is where
    path.zone = Array.from({length: path.n}, (_, i) => A.zoneAt(path.x[i], path.y[i])); path.alley = alleyId || null; let j = 0; const r = []; for (const n of nodes) { let best = 1e9, bi = j; for (let i = j; i < path.n; i++) { const d = hyp(path.x[i] - A.P[n][0], path.y[i] - A.P[n][1]); if (d < best) { best = d; bi = i; } else if (d > best + 260) break; } j = bi; r.push({n, s: path.s[bi]}); } return r; };
  function taxiIn(p, from, heading, st, closed = opposed(p)) { // from a runway node to a stand
    const target = st.kind === 'gate' ? st.foot : st.park, r = route(A, from, target, {heading, closed, alleys: [st.alley], stand: st.id, rwyCost: 14}); if (!r) return null; const pts = r.nodes.map(n => A.P[n]); if (st.kind === 'gate') { const q = parkPose(st, p.T); pts.push([q.x, q.y]); } return {pts, nodes: r.nodes, cost: r.cost}; }
  function arrivalPlan(p, dir, st) { // land, brake, leave at the best exit, taxi to the stand
    const v = approachSpeed(p.type), D = A.direction(dir), aim = D.displaced + (p.T.mass > 10000 ? 300 : 120), brake = p.T.mass > 10000 ? 2.1 : 2, need = aim + (v * v - 81) / (2 * brake) + 60; let best = null;
    const sgn = D.dir[0] * D.runway.dir[0] + D.dir[1] * D.runway.dir[1] > 0, exits = []; for (const [s0, n] of D.runway.nodes) { const s = sgn ? s0 : D.length - s0; if (s > need && s < D.length + 10) exits.push({n, c: s * .7, s}); }
    { const r = exits.length && taxiIn(p, exits, D.heading, st); if (r) best = {s: exits.find(e => e.n === r.nodes[0]).s, r}; }
    if (!best) return null; const start = [D.p[0] + D.dir[0] * aim, D.p[1] + D.dir[1] * aim], pts = [start, ...best.r.pts], path = makePath(pts, {radius: p.T.mass > 10000 ? 28 : 14, top: p.T.mass > 10000 ? 11 : 8});
    for (let i = 0; i < path.n; i++) if (path.s[i] < best.s - aim - 25) path.v[i] = 90; finish(path, brake); const taxi = makePath(pts, {radius: p.T.mass > 10000 ? 28 : 14, top: p.T.mass > 10000 ? 11 : 8}); for (let i = 0; i < path.n; i++) if (path.s[i] >= best.s - aim - 25) path.v[i] = taxi.v[i]; for (let i = path.n - 2; i >= 0; i--) path.v[i] = Math.min(path.v[i], Math.sqrt(path.v[i + 1] ** 2 + 2 * brake * (path.s[i + 1] - path.s[i])));
    return {path, nodes: best.r.nodes, aim, D, v};
  }
  const setLane = (p, plan, st) => { p.path = plan.path; p.route = annotate(plan.path, plan.nodes, st.alley); p.stand = st; standOf[st.id] = p; p.wantAlley = st.alley; p.alleyAt = null; const M = plan.nodes, k = M.findIndex((n, i) => i && A.adj[M[i - 1]].some(e => e.to === n && e.alley)); if (k > 0) p.alleyAt = p.route[k - 1].s; };
  function arrive(airline, type, dist = 12000, dirName = null) {
    const t = type || pick(AIRLINES[airline].types), spots = A.stands.filter(s => free(s) && fits(s, t) && (s.kind !== 'cargo' || AIRLINES[airline].cargo)); if (!spots.length) return null; const p = make(airline, t), st = pick(spots), D = A.direction(dirName || (AIRLINES[airline].club ? config.ga : config.arr));
    p.state = 'approach'; p.dir = D.name; p.left = dist; p.onGround = false; p.stand = st; standOf[st.id] = p; p.v = approachSpeed(t); p.gear = 0; p.aim = D.displaced + (p.T.mass > 10000 ? 300 : 120); p.wob = rand() * 9; flyApproach(p, 0); return p; }
  function flyApproach(p, dt) { // `left` = metres of flight before the wheels touch
    const D = A.direction(p.dir), v = approachSpeed(p.type), far = clamp((p.left - 3000) / 7000, 0, 1); p.v = v * (1 + .35 * far); p.left -= p.v * dt; const d = p.left, slope = p.T.mass > 10000 ? .0524 : .062, F = p.T.mass > 10000 ? 260 : 130, z0 = A.ground(D.p[0] + D.dir[0] * p.aim, D.p[1] + D.dir[1] * p.aim) + p.rest;
    // Straight glide, then the flare: the slope eases to almost nothing over the last F metres.
    const h = d > F ? slope * (d - F * .5) : slope * d * d / (2 * F), w = Math.sin(time * .45 + p.wob) * clamp(h / 90, 0, 1); p.x = D.p[0] + D.dir[0] * (p.aim - d) - D.dir[1] * w * 1.6; p.y = D.p[1] + D.dir[1] * (p.aim - d) + D.dir[0] * w * 1.6; p.z = z0 + h; p.agl = h;
    p.h = D.heading + .035 * clamp(h / 15, 0, 1); p.bank = Math.cos(time * .45 + p.wob) * .02 * clamp(h / 60, 0, 1); p.pitch = mix(.035, .085, clamp(1 - d / F, 0, 1)); p.gear = clamp((5200 - d) / 500, 0, 1); p.flaps = clamp((8500 - d) / 4500, 0, 1); p.spool = d < F * .7 ? .12 : .42; }
  const eta = zone => { let e = 1e9; for (const p of planes) if (p.state === 'approach' && A.direction(p.dir).zone === zone) e = Math.min(e, (p.left - 200) / p.v); return e; };
  const waiting = z => planes.some(p => p.lineup && p.onGround && lock[z] !== p && A.direction(p.dir).zone === z); // lined up behind the one that is just leaving
  const zoneBlocked = zone => T.blockers.some(b => b.z - A.ground(b.x, b.y) < 40 && A.zoneAt(b.x, b.y) === zone);
  function goAround(p, why) { p.state = 'around'; p.t = 0; if (standOf[p.stand?.id] === p) delete standOf[p.stand.id]; p.stand = null; p.route = null; T.stats.goArounds++; say(p, 'go-around', {why}); }
  function depart(p) { // gate → pushback; ramp → straight out
    const st = p.stand; if (alleyLock[st.alley] && alleyLock[st.alley] !== p) return false; if (planes.some(q => q !== p && q.wantAlley === st.alley && q.path && q.alleyAt != null && q.state === 'landed' && q.alleyAt - q.s < 420)) return false;
    const club = AIRLINES[p.airline].club, names = club ? [config.ga] : config.dep, from = st.kind === 'gate' ? st.back : st.park, h = st.kind === 'gate' ? Math.atan2(A.P[st.foot][1] - A.P[st.back][1], A.P[st.foot][0] - A.P[st.back][0]) : st.heading;
    const closed = opposed(p); for (const name of rand() < .7 ? names : [...names].reverse()) { if (planes.filter(q => q.dir === name && q.state === 'taxi').length >= 2) continue; const D = A.direction(name), r = D.runway, sgn = D.dir[0] * r.dir[0] + D.dir[1] * r.dir[1] > 0; let best = null;
      const ends = new Map(), sAt = new Map(); for (const [s0, n] of r.nodes) { const s = sgn ? s0 : r.length - s0; if (s > 420 || s < -20) continue; ends.set(n, Math.max(1, s * 3 + 60)); sAt.set(n, s); }
      const q = route(A, from, ends, {heading: h, closed, alleys: [st.alley], stand: st.id, rwyCost: 30}); if (q) best = {q, s: sAt.get(q.nodes.at(-1))};
      if (!best) continue; const pts = best.q.nodes.map(n => A.P[n]), s1 = Math.max(best.s, 0) + 55; if (st.kind !== 'gate') pts[0] = [p.x, p.y]; pts.push([D.p[0] + D.dir[0] * s1, D.p[1] + D.dir[1] * s1]);
      p.out = makePath(pts, {radius: p.T.mass > 10000 ? 28 : 14, top: p.T.mass > 10000 ? 11 : 8}); p.outNodes = best.q.nodes; p.dir = name; alleyLock[st.alley] = p; p.route = annotate(p.out, p.outNodes, st.alley); p.s = 0; p.t = 0; p.engine = 1;
      if (st.kind === 'gate') { const F = A.P[st.foot], B = A.P[st.back]; p.push = makePath([[p.x, p.y], F, B], {radius: 20, top: 2.2, curve: 1.6, dec: .4}); p.state = 'push'; } else { p.state = 'taxi'; p.path = p.out; }
      const M = p.outNodes, k = M.findLastIndex((n, i) => i && A.adj[M[i - 1]].some(e => e.to === n && e.alley)); p.alleyOut = k > 0 ? p.route[k].s : 0; say(p, 'departing', {dir: name}); return true; }
    return false; }

  // Who must wait for whom on the ground.
  const q1 = {}, q2 = {};
  function clearAhead(p) { // metres along the path that are free of other aircraft
    let lim = 1e9, by = null; const L = p.path.length;
    for (const o of planes) { if (o === p || !o.onGround || o.state === 'parked') continue; const d0 = hyp(o.x - p.x, o.y - p.y); if (d0 > 190) continue;
      const myTurn = (o.state === 'landed') === (p.state === 'landed') ? p.id < o.id : p.state === 'landed', oPath = o.state === 'push' ? null : o.path, rr = (p.T.len + o.T.len) / 2 + (myTurn ? 1 : 16); let iAmAhead = false; if (o.by === p && p.by === o && (myTurn && p.wait > 12 && d0 > (p.T.len + o.T.len) * .4 || p.wait > 100)) continue;
      if (oPath) for (let d = 10; d < 150; d += 10) { if (o.s + d > oPath.length) break; sample(oPath, o.s + d, q2); if (hyp(q2.x - p.x, q2.y - p.y) < 14) { iAmAhead = true; break; } }
      let near = d0; for (let d = 4; d < 170; d += 8) { if (p.s + d > L) break; sample(p.path, p.s + d, q1); const e = hyp(q1.x - o.x, q1.y - o.y); if (e < rr && e < near - .5) { if ((!(iAmAhead && myTurn) || e < (p.T.len + o.T.len) * .4) && d - 4 < lim) { lim = d - 4; by = o; } break; } near = Math.min(near, e);
        if (oPath && !iAmAhead && !myTurn && (o.v > .3 || o.clearSoon)) { let hit = false; for (let k = 10; k < 130; k += 12) { if (o.s + k > oPath.length) break; sample(oPath, o.s + k, q2); if (hyp(q1.x - q2.x, q1.y - q2.y) < rr * .8 && d0 > rr) { hit = true; break; } } if (hit) { const stop = Math.max(0, d - 12); if (stop < lim) { lim = stop; by = o; } break; } } } }
    for (const b of T.blockers) { const rr = p.T.len / 2 + 14; if (hyp(b.x - p.x, b.y - p.y) > 150 || b.z - p.z > 15) continue; for (let d = 4; d < 110; d += 6) { sample(p.path, p.s + d, q1); if (hyp(q1.x - b.x, q1.y - b.y) < rr) { if (d - 6 < lim) { lim = d - 6; by = b; } break; } } }
    p.by = by; return Math.max(0, lim); }
  function roll(p, dt, acc = .7) { // along p.path, obeying speed limits, hold lines and others
    let lim = clearAhead(p); const nose = p.T.len * .5 + 4, P = p.path, now = sample(P, p.s, q1), i0 = now.i, vmax = now.v; p.clearSoon = true;
    // Hold lines: stop before a runway until it is ours.
    if (p.wait > 25 && typeof p.by === 'object' && !P.zone[i0]) for (const k of ['main', 'ga']) if (lock[k] === p) { lock[k] = null; p.lineup = false; } // held up on the way: let others use the runway
    const have = P.zone[i0]; let need = null; for (let i = i0; i < P.n && P.s[i] - p.s < 130; i++) { const z = P.zone[i]; if (z && z !== have && lock[z] !== p && !(p.lineup && P.open === z)) { need = [z, P.s[i] - p.s]; break; } }
    if (need) { const [z, d] = need, last = p.state === 'taxi' && P.length - p.s - d < 230 && A.direction(p.dir).zone === z; const o = lock[z], gone = o && (o.state === 'landed' && o.dir === p.dir && o.s > 500 || o.state === 'takeoff' && (!o.onGround || o.dir === p.dir && o.sx > 700)); if (d < 55 && lim > d + 20 && (!o || last && gone) && !waiting(z) && !zoneBlocked(z) && eta(z) > (last ? 62 : 26)) { if (!o) { lock[z] = p; p.lockAt = time; } if (last) p.lineup = true; P.open = z; } else { const stop = d - nose; if (stop < lim + 15) { lim = Math.max(0, stop); p.by = z; } p.clearSoon = false; } }
    // The alley between the concourses.
    if (p.state === 'landed' && p.alleyAt != null && alleyLock[p.wantAlley] !== p) { const d = p.alleyAt - p.s; if (d < 260 && !alleyLock[p.wantAlley]) alleyLock[p.wantAlley] = p; else if (d - 85 < lim) { lim = Math.max(0, d - 85); p.by = 'alley'; } }
    const v = Math.min(vmax, Math.sqrt(2 * .9 * Math.max(0, lim - 1))); const fast = p.v > 14; p.v += clamp(v - p.v, -(fast ? 3.4 : 2.2) * dt, acc * dt); if (lim < 1 && p.v < 1) p.v = 0; p.s = Math.min(P.length, p.s + p.v * dt); sample(P, p.s, q1); p.x = q1.x; p.y = q1.y; p.h = q1.h; p.z = A.ground(p.x, p.y) + p.rest; p.agl = 0; p.bank = 0; p.pitch += (0 - p.pitch) * Math.min(1, dt * .7); p.spool += ((p.v < v ? .3 : .14) - p.spool) * Math.min(1, dt); p.wait = p.v < .1 ? p.wait + dt : 0; if (p.by && typeof p.by === 'object') T.stats.maxWait = Math.max(T.stats.maxWait, p.wait);
    const z = P.zone[q1.i]; for (const k of ['main', 'ga']) if (lock[k] === p && !p.lineup) { let ahead = z === k; for (let i = q1.i; !ahead && i < P.n && P.s[i] - p.s < 60; i++) if (P.zone[i] === k) ahead = true; for (let i = q1.i; !ahead && i >= 0 && p.s - P.s[i] < p.T.len * .5; i--) if (P.zone[i] === k) ahead = true; if (!ahead) lock[k] = null; } }
  function circuit(p) { // a left-hand circuit round runway 7/25, back to the same threshold
    const D = A.direction(p.dir), f = D.dir, l = p.dir === '25' ? [-f[1], f[0]] : [f[1], -f[0]], P = (a, b) => [D.p[0] + f[0] * a + l[0] * b, D.p[1] + f[1] * a + l[1] * b], out = D.length + 260, w = 900 + rand() * 250; // keeps south-east of the field, clear of the big runways
    const pts = [P(p.aim, 0), P(out, 0), P(out, w), P(-900, w), P(-900, 0), P(p.aim, 0)]; const c = makePath(pts, {radius: 330, top: 50, curve: 50, dec: 9, step: 12}); p.loop = c; p.s = 0; }
  function step(dt, now = hour, env = {}) {
    hour = now; T.blockers = env.blockers || []; const n = Math.max(1, Math.ceil(dt / .25)); for (let i = 0; i < n; i++) tick(dt / n); }
  function tick(dt) {
    time += dt; setConfig();
    if (time > nextArr && config && planes.some(p => p.onGround && p.by === 'main' && p.wait > 150)) nextArr = time + 15; // too many waiting: space the arrivals
    if (time > nextArr && config) { const quiet = hour < 5, a = quiet && rand() < .35 ? 'fredex' : rand() < .1 ? 'genny' : rand() < .16 ? 'flour' : pick(['delto', 'delto', 'amerigo', 'amerigo', 'unity', 'southbest', 'bluejay', 'spirited']); nextArr = arrive(a) ? time + GAP(hour) * 2 * (.86 + rand() * .28) : time + 6; }
    if (time > nextDep) { const ready = planes.filter(p => p.state === 'parked' && p.t > p.stay && !AIRLINES[p.airline].club && !p.held).sort((a, b) => b.t - b.stay - a.t + a.stay); nextDep = time + 5; for (const p of ready) if (depart(p)) { nextDep = time + GAP(hour) * 2 * (.8 + rand() * .3); break; } }
    if (time > nextGA) { nextGA = time + 20; const club = planes.filter(p => AIRLINES[p.airline].club), day = hour >= 7 && hour < 21, up = club.filter(p => p.state !== 'parked'); if (day && up.length < 2) { const w = club.find(p => p.state === 'parked' && p.t > p.stay && !p.held); if (w && depart(w)) { w.circuits = 1 + Math.floor(rand() * 5); nextGA = time + 80; } else if (club.length < 2 && arrive('club', pick(['skylark', 'skylark', 'comet', 'warbird']), 7000)) nextGA = time + 160; } }
    for (const p of [...planes]) { p.t += dt;
      if (p.state === 'approach') { flyApproach(p, dt); const D = A.direction(p.dir), z = D.zone, s = (p.left - 200) / p.v; if (lock[z] !== p) { if (!lock[z] && !zoneBlocked(z) && s < 16 && !waiting(z)) { lock[z] = p; p.lockAt = time; } else if (s < 4) { goAround(p, 'runway busy'); continue; } } else if (zoneBlocked(z) && p.left > 150) { lock[z] = null; goAround(p, 'runway blocked'); continue; }
        if (!p.plan && s < 95) { p.planTry = (p.planTry || 0) - dt; if (p.planTry <= 0) { p.planTry = 2; let pl = arrivalPlan(p, p.dir, p.stand); if (!pl) for (const st of A.stands) if (free(st) && fits(st, p.type) && st.kind === p.stand.kind && (pl = arrivalPlan(p, p.dir, st))) { delete standOf[p.stand.id]; p.stand = st; standOf[st.id] = p; break; } if (pl) { p.plan = pl; setLane(p, pl, p.stand); p.s = 0; } } } if (!p.plan && s < 4) { if (lock[z] === p) lock[z] = null; goAround(p, 'no way in'); continue; }
        if (p.left <= 0) { p.state = 'landed'; p.t = 0; p.s = Math.max(0, -p.left); p.v = p.plan.v; p.onGround = true; T.stats.landings++; say(p, 'landed', {dir: p.dir}); } }
      else if (p.state === 'landed') { roll(p, dt); p.flaps = clamp(p.flaps - dt * .02, 0, 1); if (p.t < 6) p.pitch = .08 * (1 - ease(p.t / 4)); p.reverse = p.t > 1.5 && p.v > 28; if (p.reverse) p.spool = .7; if (p.s > p.path.length - .4) park(p); }
      else if (p.state === 'parked') { p.v = 0; p.spool = 0; p.engine = 0; p.flaps = clamp(p.flaps - dt * .1, 0, 1); if (alleyLock[p.stand.alley] === p && p.t > 6) delete alleyLock[p.stand.alley]; }
      else if (p.state === 'push') { const c = p.t < 20 ? 0 : Math.min(2.1, sample(p.push, p.s, q1).v); p.v += clamp(c - p.v, -dt * .5, dt * .25); p.s = Math.min(p.push.length, p.s + p.v * dt); sample(p.push, p.s, q1); p.x = q1.x; p.y = q1.y; p.h = wrap(q1.h + Math.PI); p.z = A.ground(p.x, p.y) + p.rest; p.spool = clamp((p.t - 25) / 60, 0, .14); if (p.s >= p.push.length - .3) { p.v = 0; p.back = (p.back || 0) + dt; if (p.back > 14) { p.back = 0; p.state = 'taxi'; p.path = p.out; p.s = 0; p.t = 0; if (standOf[p.stand.id] === p) delete standOf[p.stand.id]; } } }
      else if (p.state === 'taxi') { p.flaps = clamp(p.flaps + dt * .03, 0, .45); roll(p, dt); if (standOf[p.stand?.id] === p && p.s > 45) delete standOf[p.stand.id]; if (alleyLock[p.stand?.alley] === p && p.s > p.alleyOut + p.T.len * .7) delete alleyLock[p.stand.alley]; if (p.s > p.path.length - .5) { p.state = 'lineup'; p.t = 0; p.route = null; if (alleyLock[p.stand?.alley] === p) delete alleyLock[p.stand.alley]; } }
      else if (p.state === 'lineup') { p.v = 0; const z = A.direction(p.dir).zone; if (lock[z] !== p) { if (!lock[z]) lock[z] = p; else p.t = Math.min(p.t, 2.5); } p.spool = Math.min(1, p.spool + dt * .3); const D = A.direction(p.dir); p.h += wrap(D.heading - p.h) * Math.min(1, dt * 2); if (p.t > 4 && lock[z] === p) { p.state = 'takeoff'; p.t = 0; p.lineup = false; p.sx = (p.x - D.p[0]) * D.dir[0] + (p.y - D.p[1]) * D.dir[1]; p.offY = -(p.x - D.p[0]) * D.dir[1] + (p.y - D.p[1]) * D.dir[0]; p.vz = 0; say(p, 'takeoff', {dir: p.dir}); } }
      else if (p.state === 'takeoff' || p.state === 'climb' || p.state === 'around') climb(p, dt);
      else if (p.state === 'pattern') pattern(p, dt); }
    for (let i = planes.length - 1; i >= 0; i--) if (planes[i].state === 'gone') { const p = planes[i]; for (const k in lock) if (lock[k] === p) lock[k] = null; for (const k in alleyLock) if (alleyLock[k] === p) delete alleyLock[k]; for (const k in standOf) if (standOf[k] === p) delete standOf[k]; planes.splice(i, 1); } }
  function park(p) { p.state = 'parked'; p.t = 0; p.stay = (AIRLINES[p.airline].club ? 60 : 300) + rand() * 420; p.v = 0; p.route = null; p.path = null; p.plan = null; p.alleyAt = null; p.lineup = false; for (const k in lock) if (lock[k] === p) lock[k] = null; const q = parkPose(p.stand, p.T); p.x = q.x; p.y = q.y; p.h = q.h; p.z = A.ground(p.x, p.y) + p.rest; say(p, 'parked', {stand: p.stand.id}); }
  function climb(p, dt) { const D = A.direction(p.dir), big = p.T.mass > 10000, vr = Math.max(p.T.vr, LANDING[p.type] ? 0 : 62); p.route = null;
    if (p.state === 'takeoff') { p.v += (big ? 2.35 : p.T.kind === 'jet' ? 2.9 : 2.2) * dt; p.spool = 1; p.sx += p.v * dt; p.offY *= Math.exp(-dt * .3); p.x = D.p[0] + D.dir[0] * p.sx - D.dir[1] * p.offY; p.y = D.p[1] + D.dir[1] * p.sx + D.dir[0] * p.offY; const g = A.ground(p.x, p.y) + p.rest; if (p.onGround) { p.z = g; if (p.v > vr) { p.pitch = Math.min(p.pitch + dt * .05, .17); if (p.pitch > .13) { p.onGround = false; p.vz = 0; p.t = 0; T.stats.takeoffs++; } } } else { p.pitch = Math.min(p.pitch + dt * .035, big ? .22 : .17); p.vz += clamp(p.v * (big ? .11 : .1) - p.vz, -2 * dt, 2 * dt); p.z += p.vz * dt; p.agl = p.z - g; if (p.t > 4) p.gear = p.T.fixedGear ? 1 : clamp(p.gear - dt * .16, 0, 1); if (p.v > (big ? 84 : 62)) p.v = big ? 84 : 62; if (AIRLINES[p.airline].club && p.v > 46) p.v = 46;
        if (p.t > 9) { if (lock[D.zone] === p) lock[D.zone] = null; if (AIRLINES[p.airline].club && p.circuits > 0) { p.aim = 120; circuit(p); p.s = p.sx - p.aim; p.state = 'pattern'; p.topped = p.z; } else { p.state = 'climb'; p.t = 0; const t = (rand() - .5) * 2.4; p.want = D.heading + (Math.abs(t) < .3 ? .3 * Math.sign(t || 1) : t); if (AIRLINES[p.airline].club) p.want = D.heading + (p.dir === '25' ? .9 : -.9); p.turnAt = 14 + rand() * 25; } } } return; }
    if (p.state === 'around') { if (p.want == null) { p.want = D.heading + .45; p.turnAt = 45; p.vz = -3; } p.vz += clamp(6 - p.vz, -2 * dt, 2.4 * dt); p.gear = p.T.fixedGear ? 1 : clamp(p.gear - dt * .1, 0, 1); p.spool = 1; p.pitch += (.16 - p.pitch) * dt * .8; } else { p.vz += clamp(p.v * .085 - p.vz, -dt, dt); p.pitch += (.14 - p.pitch) * dt * .3; }
    p.flaps = clamp(p.flaps - dt * .02, 0, 1); p.v = Math.min(p.v + dt * .6, big ? 118 : 70); const err = p.t > (p.turnAt || 0) ? wrap(p.want - p.h) : 0, b = clamp(-err * 2, -.4, .4); p.bank += clamp(b - p.bank, -.12 * dt, .12 * dt); p.h += -G * Math.tan(p.bank) / p.v * dt; p.x += Math.cos(p.h) * p.v * dt; p.y += Math.sin(p.h) * p.v * dt; p.z = Math.min(p.z + p.vz * dt, 1900); p.agl = p.z - 15; if (hyp(p.x + 6333, p.y + 3592) > 13500) p.state = 'gone'; }
  function pattern(p, dt) { const c = p.loop, D = A.direction(p.dir), L = c.length; p.s += p.v * dt; const left = L - p.s; sample(c, p.s, q1); p.x = q1.x; p.y = q1.y; const turn = wrap(q1.h - p.h) / dt; p.h = q1.h; p.bank += (clamp(-Math.atan(p.v * turn / G), -.6, .6) - p.bank) * Math.min(1, dt * 1.2);
    const z0 = A.ground(...[D.p[0] + D.dir[0] * p.aim, D.p[1] + D.dir[1] * p.aim]) + p.rest, F = 130, dn = left > F ? .068 * (left - F / 2) : .068 * left * left / (2 * F), up = p.topped - z0 + Math.max(0, p.s - (p.s0 ??= p.s)) * .085, h = Math.min(up, dn, 245); p.vz = 0; const old = p.z; p.z = z0 + h; p.agl = h; const cl = (p.z - old) / Math.max(1e-3, p.v * dt); p.pitch += (cl * .8 + (left < F ? .07 : .02) - p.pitch) * Math.min(1, dt * 1.5); p.spool = cl > .02 ? .95 : left < F ? .05 : cl < -.02 ? .35 : .6; const want = left < 1500 ? approachSpeed(p.type) : 46; p.v += clamp(want - p.v, -1.2 * dt, 1.2 * dt); p.gear = p.T.fixedGear ? 1 : clamp(left < 2600 ? p.gear + dt * .3 : p.gear - dt * .1, 0, 1);
    if (left < 700 && lock.ga !== p) { if (!lock.ga && !zoneBlocked('ga')) lock.ga = p; else if (left < 320) { p.topped = p.z; p.s0 = null; const more = p.z; circuit(p); p.s = 0; p.s0 = 0; p.topped = more; T.stats.goArounds++; const start = [D.p[0] + D.dir[0] * p.aim, D.p[1] + D.dir[1] * p.aim]; void start; p.s = -left; return; } }
    if (left <= 1) { p.circuits--; T.stats.landings++; T.stats.circuits++; const sts = A.stands.filter(s => free(s) && fits(s, p.type) && s.kind === 'ga'), stop = p.circuits <= 0 && sts.length ? sts[0] : null, pl = stop && arrivalPlan(p, p.dir, stop); say(p, 'landed', {dir: p.dir}); if (pl) { setLane(p, pl, stop); p.state = 'landed'; p.t = 0; p.s = 0; p.onGround = true; p.v = pl.v; p.s0 = null; } else { p.state = 'takeoff'; p.onGround = true; p.t = 0; p.s0 = null; p.pitch = .02; p.sx = p.aim; p.offY = 0; p.vz = 0; p.circuits = Math.max(1, p.circuits); } } }
  // Fill the gates so the place is alive from the first second.
  setConfig(); { const fleet = ['delto', 'amerigo', 'unity', 'southbest', 'bluejay', 'delto', 'spirited']; let k = 0; for (const s of A.stands) { let a = s.kind === 'gate' ? fleet[k++ % fleet.length] : s.id.startsWith('FX') ? 'fredex' : k++ % 2 ? 'club' : 'flour', t = AIRLINES[a].types.filter(t => fits(s, t)); if (!t.length) { a = 'delto'; t = AIRLINES[a].types.filter(q => fits(s, q)); } if (!t.length || s.kind === 'gate' && rand() < .25) continue; const p = make(a, a === 'club' ? pick(['skylark', 'warbird', 'comet']) : pick(t)); if (!fits(s, p.type)) { planes.pop(); continue; } p.stand = s; standOf[s.id] = p; park(p); p.t = rand() * 500; p.stay = 120 + rand() * 500; } }
  T.step = step; T.arrive = arrive; T.remove = p => { p.gone = true; p.state = 'gone'; }; /* Immediately invisible/non-collidable, even before next traffic tick. */ T.hold = p => { p.held = true; }; T.parkPose = parkPose; T.standOf = standOf; T.zoneBlocked = zoneBlocked; T.hour = () => hour; return T;
}
