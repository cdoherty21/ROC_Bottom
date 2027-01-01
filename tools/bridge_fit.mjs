// Makes every mapped bridge meet the streets round it, once, for the whole published map (the last step on the map files).
//
// The map draws the sidewalks of a bridge as footbridges of their own. Laid on top of the road deck as 7 m wide slabs with a railing on both sides they
// blocked the street. And a deck ends where the map's bridge line ends, which can be metres short of the bank, or higher than the street.
//   1. A footbridge that lies on a road deck, or crosses a street at the same height, is not a bridge there: that part goes; what is left keeps clear of the deck.
//   2. The free ends of every road deck run on along the same street until they reach solid ground, and ramp down (or up) to it.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import {fileURLToPath} from 'node:url';
import {deckStripHeight} from '../road_grade_core.mjs';
const NONE = -32768, DRIVE = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)(_link)?$/;
const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f))), lerp = (a, b, t) => a + (b - a) * t, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const half = t => { const w = Number(t?.width), l = Number(t?.lanes); return (w > 0 && w <= 20 ? w : l > 0 && l <= 10 ? l * 3.3 : 6.6) / 2; };
function resample(pts, step) { const out = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(dist(a, b) / step)); for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push(a.map((v, j) => lerp(v, b[j], k / n))); } return out; }

export function terrainReader(tiles) { // tiles: 'cx_cy' -> {h, wet, n, grid}; height in metres, null where unknown, river = true over mapped water
  return (x, y) => {
    const cx = Math.floor(x / 256), cy = Math.floor(y / 256), t = tiles(cx, cy); if (!t) return null;
    const fx = (x - cx * 256) / t.grid, fy = (y - cy * 256) / t.grid, i = Math.min(t.n - 2, Math.floor(fx)), j = Math.min(t.n - 2, Math.floor(fy)), u = fx - i, v = fy - j, k = j * t.n + i;
    return {z: lerp(lerp(t.h[k], t.h[k + 1], u), lerp(t.h[k + t.n], t.h[k + t.n + 1], u), v) / 100, river: !!t.wet && [k, k + 1, k + t.n, k + t.n + 1].some(q => t.wet[q] !== NONE)};
  };
}

// Where a deck runs under a higher one the survey saw the upper deck: those points take the height of the clear stretches on either side.
export function underpasses(bridges) {
  const lay = b => Number(b.layer) || 0, CLEAR = 4.3; let fixed = 0;
  for (const b of bridges) {
    if (b.kind === 'rail') continue; const over = bridges.filter(o => o !== b && lay(o) > lay(b)); if (!over.length) continue;
    const bad = b.points.map(p => over.some(o => { for (let i = 1; i < o.points.length; i++) { const a = o.points[i - 1], c = o.points[i]; if (Math.min(a[0], c[0]) - 40 > p[0] || Math.max(a[0], c[0]) + 40 < p[0] || Math.min(a[1], c[1]) - 40 > p[1] || Math.max(a[1], c[1]) + 40 < p[1]) continue; const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]) < o.width / 2 + 5 && p[2] > a[2] + (c[2] - a[2]) * t - CLEAR && p[2] < a[2] + (c[2] - a[2]) * t + 1.5) return true; } return false; }));
    if (!bad.some(Boolean) || bad.every(Boolean)) continue;
    b.points = b.points.map((p, i) => { if (!bad[i]) return p; let l = i, r = i; while (l >= 0 && bad[l]) l--; while (r < bad.length && bad[r]) r++; const L = b.points[l], R_ = b.points[r]; return [p[0], p[1], +(L && R_ ? lerp(L[2], R_[2], (i - l) / (r - l)) : (L || R_)[2]).toFixed(2)]; }); fixed++;
  }
  return fixed;
}

// The ground survey took the sides of some bridges for hills: a street that goes under one met a wall of earth as high as the deck. Every street is followed
// under every deck; where it is well below the deck on both sides, the ground in between runs straight from one side to the other, with a steep bank beside it.
// Returns the corridors to cut: {path: [[x, y, z]], half}.
export function underpassCuts(bridges, roads, ground) {
  const cuts = [], R = 40, cells = new Map(); for (const b of bridges) { const p = resample(b.points, 2); for (const q of p) { const k = Math.floor(q[0] / R) + ':' + Math.floor(q[1] / R); (cells.get(k) || cells.set(k, []).get(k)).push([q[0], q[1], q[2], b]); } }
  for (const r of roads) {
    if (r.tags?.tunnel && r.tags.tunnel !== 'no' || r.tags?.bridge && r.tags.bridge !== 'no' || !r.points.some(p => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (cells.has(Math.floor(p[0] / R) + i + ':' + (Math.floor(p[1] / R) + j))) return true; return false; }) && dist(r.points[0], r.points.at(-1)) < 40) continue;
    const P = resample(r.points, 1), over = P.map(p => { let low = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [x, y, z, b] of cells.get(Math.floor(p[0] / R) + i + ':' + (Math.floor(p[1] / R) + j)) || []) if (Math.hypot(x - p[0], y - p[1]) < b.width / 2 + 2.5 && !b.id.split('+').includes(r.id)) low = low === null ? z : Math.min(low, z); return low; });
    for (let i = 0; i < P.length; i++) {
      if (over[i] === null) continue; let e = i, deck = over[i]; for (let gap = 0, k = i; k < P.length && gap < 14; k++) if (over[k] !== null) { e = k; gap = 0; deck = Math.min(deck, over[k]); } else gap++;
      let a = Math.max(0, i - 7), c = Math.min(P.length - 1, e + 7); const g = k => ground(P[k][0], P[k][1]), steep = (k, s) => { const u = g(k), v = g(Math.max(0, Math.min(P.length - 1, k + 2 * s))); return u && v && u.z - v.z > .3; };
      for (let n = 0; n < 14 && a > 0 && steep(a, -1); n++) a--; for (let n = 0; n < 14 && c < P.length - 1 && steep(c, 1); n++) c++; const A = g(a), C = g(c); i = e;
      if (!A || !C || A.river || C.river || a === 0 && A.z > deck - 3.4 || c - a > 90 || A.z > deck - 3.4 || C.z > deck - 3.4) continue;
      const line = []; let worst = 0; for (let k = a; k <= c; k++) { const z = lerp(A.z, C.z, (k - a) / (c - a)), q = g(k); if (q?.river) { worst = 0; break; } worst = Math.max(worst, q ? q.z - z : 0); line.push([P[k][0], P[k][1], z]); }
      if (worst > .35) cuts.push({path: line, half: half(r.tags), id: r.id, worst});
    }
  }
  return cuts;
}

export function fitBridges(bridges, roads, ground) {
  bridges = bridges.map(b => ({...b})); const under = underpasses(bridges);
  const road = bridges.filter(b => b.kind === 'road').map(b => ({...b, points: b.points.map(p => [...p])})), stats = {ends: 0, ramps: 0, dropped: 0, cut: 0, kept: 0, under, moved: 0, removed: 0};
  // ---- 2. ends of road decks
  const ends = new Map(), key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1); for (const r of roads) for (const e of [0, 1]) { const p = r.points[e ? r.points.length - 1 : 0], k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push({r, e}); }
  for (const b of road) for (const end of [0, 1]) {
    const P = end ? b.points : b.points.slice().reverse(), q = P[P.length - 1], before = P.slice().reverse().find(p => dist(p, q) > 1) || P[0]; if (before === q) continue;
    if (road.some(o => o !== b && o.points.some(p => dist(p, q) < .8)) || road.some(o => o !== b && inside(o, q[0], q[1], q[2], 0))) continue;       // it runs on as another deck
    const L = dist(before, q), d = [(q[0] - before[0]) / L, (q[1] - before[1]) / L], ids = b.id.split('+');
    // the street that carries on: the way whose own line leaves this point most nearly straight ahead
    let line = null, best = .5; for (const {r, e} of ends.get(key(q)) || []) { if (ids.includes(r.id)) continue; const w = e ? r.points.slice().reverse() : r.points, n = w.find(p => dist(p, q) > .5); if (!n) continue; const c = ((n[0] - q[0]) * d[0] + (n[1] - q[1]) * d[1]) / dist(n, q); if (c > best) { best = c; line = w; } }
    const far = line ? resample(line.map(p => [p[0], p[1]]), 1) : [...Array(26)].map((_, i) => [q[0] + d[0] * i, q[1] + d[1] * i]), at = []; let run = 0;
    for (let i = 0; i < far.length && run < 25; i++) { if (i) run += dist(far[i], far[i - 1]); at.push([far[i][0], far[i][1], run]); }
    const solid = i => { const p = at[i], o = at[Math.min(i + 1, at.length - 1)], a = at[Math.max(0, i - 1)], l = dist(a, o) || 1, n = [-(o[1] - a[1]) / l, (o[0] - a[0]) / l]; let z = 0; for (const s of [-1, 0, 1]) { const g = ground(p[0] + n[0] * s * b.width * .32, p[1] + n[1] * s * b.width * .32); if (!g || g.river) return null; if (!s) z = g.z; } return z; };
    let first = -1; for (let i = 0; i < at.length; i++) { const z = solid(i); if (z !== null && Math.abs(z - q[2]) < 2.2) { first = i; break; } } if (first < 0) continue;
    // on solid ground keep going until the slope to the street is gentle (1 in 12)
    let stop = first, z = solid(first); for (let i = first; i < at.length; i++) { const g = solid(i); if (g === null) break; stop = i; z = g; if (Math.abs(g - q[2]) <= at[i][2] / 12 + .05) break; }
    if (at[stop][2] < .6) continue;
    const add = at.slice(1, stop + 1).filter((_, i, a) => i === a.length - 1 || i % 3 === 2).map(p => [+p[0].toFixed(2), +p[1].toFixed(2), +lerp(q[2], z + .03, p[2] / at[stop][2]).toFixed(2)]);
    b.points = end ? [...b.points, ...add] : [...add.slice().reverse(), ...b.points]; if (first) stats.ends++; else stats.ramps++;
  }
  // ---- 1. footbridges
  const cells = new Map(); for (const r of roads) for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1], c = r.points[i]; for (let x = Math.floor(Math.min(a[0], c[0]) / 32) - 1; x <= Math.floor(Math.max(a[0], c[0]) / 32) + 1; x++) for (let y = Math.floor(Math.min(a[1], c[1]) / 32) - 1; y <= Math.floor(Math.max(a[1], c[1]) / 32) + 1; y++) { const k = x + ':' + y; (cells.get(k) || cells.set(k, []).get(k)).push([a, c, half(r.tags), r]); } }
  const onStreet = (x, y, z) => { for (const [a, c, h, r] of cells.get(Math.floor(x / 32) + ':' + Math.floor(y / 32)) || []) { if (r.tags?.bridge && r.tags.bridge !== 'no' || r.tags?.tunnel && r.tags.tunnel !== 'no') continue; const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < h + .4) { const g = ground(x, y); if (g && Math.abs(g.z - z) < 1.8) return true; } } return false; };
  const out = [...road];
  for (const b of bridges) {
    if (b.kind === 'road') continue; if (b.kind !== 'path') { out.push(b); continue; }
    const p = resample(b.points, 1), bad = p.map(q => road.some(o => inside(o, q[0], q[1], q[2], 0)) || onStreet(...q));
    // how wide can it be before it lies on the deck beside it?
    let room = b.width / 2; p.forEach((q, i) => { if (bad[i]) return; const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = dist(a, c) || 1, n = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; for (const s of [-1, 1]) for (let h = .6; h < room; h += .2) if (road.some(o => inside(o, q[0] + n[0] * h * s, q[1] + n[1] * h * s, q[2], 0))) { room = Math.min(room, Math.max(1, h - .1)); break; } });
    if (!bad.some(Boolean) && room === b.width / 2) { out.push(b); stats.kept++; continue; }
    const pieces = []; let cur = []; p.forEach((q, i) => { if (bad[i]) { if (cur.length) pieces.push(cur); cur = []; } else cur.push(q); }); if (cur.length) pieces.push(cur);
    const good = pieces.filter(c => c.length > 2 && dist(c[0], c[c.length - 1]) > 2); if (good.length) stats.cut++; else stats.dropped++;
    good.forEach((c, i) => out.push({...b, id: good.length > 1 ? b.id + '#' + i : b.id, width: +Math.min(b.width, 2 * room).toFixed(1), points: c.filter((_, k) => k === c.length - 1 || k % 3 === 0).map(q => q.map(v => +v.toFixed(2))), piers: (b.piers || []).filter(f => c.some(q => dist(q, f) < 2))}));
  }
  // ---- 3. supports: none stands in a street. One that does moves along its deck to the nearest clear spot, or goes.
  const at = (pts, s) => { for (let i = 1; i < pts.length; i++) { const l = dist(pts[i - 1], pts[i]); if (s <= l || i === pts.length - 1) return pts[i - 1].map((v, k) => lerp(v, pts[i][k], Math.max(0, Math.min(1, l ? s / l : 0)))); s -= l; } };
  for (const b of out) {
    if (!b.piers?.length) continue; const total = b.points.slice(1).reduce((t, p, i) => t + dist(p, b.points[i]), 0), ids = b.id.split('#')[0].split('+'), lay = Number(b.layer) || 0, r = /trestle/.test(b.style || '') ? b.width / 2 + 1 : 1.9;
    const inStreet = (x, y) => (cells.get(Math.floor(x / 32) + ':' + Math.floor(y / 32)) || []).some(([a, c, h, w]) => { if (ids.includes(w.id) || w.tags?.bridge && w.tags.bridge !== 'no' && (Number(w.tags.layer) || 1) >= lay) return false; const dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < h + r + .8; });
    const kept = []; for (const f of b.piers) {
      let s = 0, best = Infinity, run = 0; for (let i = 1; i < b.points.length; i++) { const a = b.points[i - 1], c = b.points[i], dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((f[0] - a[0]) * dx + (f[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + dx * t - f[0], a[1] + dy * t - f[1]), l = Math.hypot(dx, dy); if (d < best) { best = d; s = run + l * t; } run += l; }
      if (!inStreet(f[0], f[1])) { kept.push([f[0], f[1], f[2], +s.toFixed(1)]); continue; }
      let moved = null; for (let o = 1; o <= 13 && !moved; o++) for (const sg of [1, -1]) { const q = s + o * sg; if (q < 3 || q > total - 3) continue; const p = at(b.points, q), g = ground(p[0], p[1]); if (!g || inStreet(p[0], p[1]) || g.z > p[2] - 2.5) continue; moved = [+p[0].toFixed(2), +p[1].toFixed(2), +Math.min(g.z, f[2] + 3).toFixed(2), +q.toFixed(1)]; break; }
      if (moved) { kept.push(moved); stats.moved++; } else stats.removed++;
    }
    b.piers = kept;
  }
  return {bridges: out, stats};
}
const strip = new WeakMap(); function inside(b, x, y, z, pad) { let s = strip.get(b.points); if (!s) strip.set(b.points, s = {half: b.width / 2 + pad, pts: b.points}); const h = deckStripHeight(s, x, y); return h !== null && Math.abs(h - z) < 1.8; }

export function packBridges(map) {
  const D = path.join(map, 'detail'), C = path.join(map, 'chunks'), cache = new Map(), i16 = s => { const b = Buffer.from(s, 'base64'); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const tiles = (x, y) => { const k = x + '_' + y; if (cache.has(k)) return cache.get(k); const f = path.join(D, `256_${k}.json.gz`); let t = null; if (fs.existsSync(f)) { const d = gz(f); if (d.terrain_cm && d.n) t = {h: i16(d.terrain_cm), n: d.n, grid: d.grid, wet: d.hydro?.water?.level_cm ? i16(d.hydro.water.level_cm) : null}; if (t && t.h.length !== t.n * t.n) t = null; if (t?.wet && t.wet.length !== t.h.length) t.wet = null; } cache.set(k, t); return t; };
  const all = new Map(), holders = []; for (const f of fs.readdirSync(D)) { if (!f.startsWith('256_') || !f.endsWith('.gz')) continue; const raw = zlib.gunzipSync(fs.readFileSync(path.join(D, f))); if (!raw.includes('"bridges"')) continue; const list = JSON.parse(raw).hydro?.bridges; if (!list?.length) continue; holders.push([f, list.map(b => b.id)]); for (const b of list) if (!all.has(b.id)) all.set(b.id, b); }
  if (!all.size) return {bridges: 0};
  const near = new Set(); for (const b of all.values()) for (const p of b.points) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) near.add(`256_${Math.floor(p[0] / 256) + i}_${Math.floor(p[1] / 256) + j}.json.gz`);
  const roads = new Map(); for (const f of near) { const q = path.join(C, f); if (fs.existsSync(q)) for (const r of gz(q).features || []) if (r.kind === 'road' && DRIVE.test(r.tags?.highway || '')) roads.set(r.id, r); }
  const read = terrainReader(tiles), dirty = new Map(), cuts = underpassCuts([...all.values()], [...roads.values()], read);
  for (const {path: line, half: h} of cuts) { // every survey point of the corridor comes down to the street; the bank beside it rises 1.5 to 1
    const out = new Map(), W = h + 1.6, reach = W + 5; for (let i = 1; i < line.length; i++) { const a = line[i - 1], c = line[i]; for (let x = Math.floor((a[0] - reach) / 2) * 2; x <= a[0] + reach + 2; x += 2) for (let y = Math.floor((a[1] - reach) / 2) * 2; y <= a[1] + reach + 2; y += 2) { const dx = c[0] - a[0], dy = c[1] - a[1], u = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1); if (u < 0 || u > 1) { if (i > 1 && i < line.length - 1 ? u < -.5 || u > 1.5 : true) continue; } const t = Math.max(0, Math.min(1, u)), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); if (d > reach) continue; const z = lerp(a[2], c[2], t) + Math.max(0, d - W) * 1.5, k = x + ',' + y; if (!out.has(k) || out.get(k) > z) out.set(k, z); } }
    for (const [k, z] of out) { const [x, y] = k.split(',').map(Number), on = []; let ok = true;
      for (const cx of new Set([Math.floor(x / 256), Math.ceil(x / 256) - 1])) for (const cy of new Set([Math.floor(y / 256), Math.ceil(y / 256) - 1])) { const t = tiles(cx, cy); if (!t || t.grid !== 2) { ok = false; break; } const i = (x - cx * 256) / 2, j = (y - cy * 256) / 2; if (i >= 0 && j >= 0 && i < t.n && j < t.n) on.push([t, j * t.n + i, cx + '_' + cy]); }
      if (!ok) continue; for (const [t, n, id] of on) if (!(t.wet && t.wet[n] !== NONE) && t.h[n] > z * 100) { t.h[n] = Math.round(z * 100); dirty.set(id, t); } }
  }
  const {bridges, stats} = fitBridges([...all.values()], [...roads.values()], read), by = new Map(); stats.underpasses = cuts.length; for (const b of bridges) { const k = b.id.split('#')[0]; (by.get(k) || by.set(k, []).get(k)).push(b); }
  // every chunk a bridge passes lists it; one that grew into a neighbour is added there
  const want = new Map(holders.map(([f, ids]) => [f, new Map(ids.flatMap(id => by.get(id) || []).map(b => [b.id, b]))]));
  for (const b of bridges) for (const p of b.points) { const f = `256_${Math.floor(p[0] / 256)}_${Math.floor(p[1] / 256)}.json.gz`; if (!want.has(f)) { if (!fs.existsSync(path.join(D, f))) continue; want.set(f, new Map()); } want.get(f).set(b.id, b); }
  for (const [f, list] of want) { const q = path.join(D, f), d = gz(q); if (!d.hydro) { if (!list.size || !d.origin) continue; d.hydro = {version: 2, n: d.n, grid: d.grid, origin: d.origin, water: null, falls: [], plunges: [], bridges: []}; } d.hydro.bridges = [...list.values()]; fs.writeFileSync(q, zlib.gzipSync(JSON.stringify(d), {level: 9, mtime: 0})); }
  for (const [id, t] of dirty) { const q = path.join(D, `256_${id}.json.gz`), d = gz(q); d.terrain_cm = Buffer.from(t.h.buffer, t.h.byteOffset, t.h.byteLength).toString('base64'); fs.writeFileSync(q, zlib.gzipSync(JSON.stringify(d), {level: 9, mtime: 0})); }
  return {bridges: all.size, ...stats};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(packBridges(process.argv[2]));
