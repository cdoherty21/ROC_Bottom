#!/usr/bin/env node
// PROVING GROUND: runs the unmodified browser game on a small SYNTHETIC world, with no downloads and no Python packages.
// Use it on machines without the real map (CI, cloud sessions) to check rendering code, landmarks and performance changes.
//
//   node tools/roc_proving_ground.mjs [--port 8765]        then: ROC_VIEWS=qa/proving_views.json node tools/roc_shot.js shot <view>
//
// This is NOT Rochester. Streets, trees and every way id from 900000000 up are invented test buildings, one or more per
// architectural family. Three things are real: the Sibley outline, the approximate Kodak outline, and the Liberty Pole position,
// all copied from this repository (facade_layout.mjs, tests/test_civic.mjs, reference_looks.js).
// A screenshot taken here must be labelled "proving ground"; it is never evidence of how a Rochester street looks.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const SIZE = 256, SNAP = 'proving-ground', SPAWN = [-692.5, 499.5], BASE = 4;

const features = [], streets = [];
let next = 900000001;
const polygon = pts => ({type: 'Polygon', coordinates: [[...pts, pts[0]]]});
export function building(pts, tags = {}, h = null, id = `osm-way-${next++}`, name = null) {
  features.push({id, asset_key: id, kind: 'building', name, tags: {building: 'yes', ...tags}, points: [...pts, pts[0]], geometry: polygon(pts), height_m: h ?? 6, test_height: h});
}
const rect = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
function road(name, a, b, width = 10, walk = 4) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20));
  const points = Array.from({length: n + 1}, (_, i) => a.map((v, k) => v + (b[k] - v) * i / n));
  features.push({id: `osm-way-${next++}`, kind: 'road', name, tags: {highway: 'secondary', name}, points});
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const band = (lo, hi) => [[a, lo], [b, lo], [b, hi], [a, hi]].map(([p, o]) => [p[0] - uy * o, p[1] + ux * o]);
  streets.push(['road', band(-width / 2, width / 2)], ['yellow', band(-.18, -.06)], ['yellow', band(.06, .18)],
    ['sidewalk', band(width / 2, width / 2 + walk)], ['sidewalk', band(-width / 2 - walk, -width / 2)]);
}

// ---- Real outlines kept in the repository -------------------------------------------------------------------------------
const SIBLEY = [[-826.967, 507.279], [-769.584, 521.623], [-734.126, 530.48], [-710.176, 584.551], [-751.58, 642.3], [-843.568, 567.937]];
building(SIBLEY, {building: 'commercial'}, 51, 'osm-way-108356292', 'Sibley Square');
building([[-2017, 940], [-1942.096, 864.29], [-1913, 891], [-1879, 930], [-1927, 1025]], {building: 'office'}, 111.6, 'osm-way-108352105', 'Kodak Tower');
road('East Main (test)', [-1000, 447], [-560, 566]);
road('State (test)', [-2080, 860], [-1960, 746]);
road('State (test)', [-1960, 746], [-1800, 905]);

// ---- Test Street: ordinary buildings, tagged the way OpenStreetMap usually tags them -----------------------------------
// [tags, frontage, depth, height or null, gap after]
const ROW = {
  north: [
    [{shop: 'clothes'}, 9, 24, 11.5, 0], [{}, 7.5, 24, 14.5, 0], [{shop: 'books'}, 12, 26, 10.8, 0], [{amenity: 'bar'}, 8, 22, 8.2, 0], [{}, 15, 28, 18.5, 0], [{}, 10, 24, 12, 6],
    [{building: 'office'}, 34, 30, 62, 12], [{building: 'office', start_date: '1931'}, 26, 26, 74, 14],
    [{building: 'industrial', start_date: '1902'}, 44, 26, 19.5, 8], [{building: 'warehouse'}, 40, 30, 8, 12],
    [{building: 'apartments'}, 38, 17, 13, 10], [{building: 'parking', 'building:levels': '5'}, 46, 32, 15.5, 12],
    [{building: 'church'}, 17, 38, 14, 12], [{building: 'school'}, 58, 22, 11.5, 14],
  ],
  south: [
    [{building: 'retail'}, 62, 20, 6, 10], [{amenity: 'fuel'}, 16, 10, 4.5, 14], [{amenity: 'restaurant'}, 18, 15, 5.5, 12],
    [{building: 'hospital'}, 64, 34, 27, 12], [{building: 'civic'}, 34, 26, 15, 12],
    [{building: 'house'}, 8.5, 13, 8.8, 5], [{building: 'house'}, 8, 14, 9.4, 5], [{building: 'semidetached_house'}, 12, 15, 9.2, 5], [{building: 'house'}, 9, 13, 8.4, 5],
    [{building: 'yes', abandoned: 'yes'}, 22, 20, 12, 10], [{building: 'hotel'}, 30, 18, 38, 12], [{building: 'barn'}, 12, 20, 8, 14], [{building: 'roof', amenity: 'fuel'}, 18, 11, 5.4, 12], [{building: 'mosque', religion: 'muslim'}, 24, 24, 11, 10],
  ],
};
const STREET_Y = 160;
road('Test Street', [-1010, STREET_Y], [-430, STREET_Y]);
for (const [side, list] of Object.entries(ROW)) {
  let x = -980;
  for (const [tags, w, d, h, gap] of list) {
    const setback = /house/.test(tags.building || '') ? 14 : tags.amenity === 'fuel' || tags.building === 'barn' ? 18 : 9.2;
    building(rect(x, side === 'north' ? STREET_Y + setback : STREET_Y - setback - d, w, d), tags, h);
    x += w + gap;
  }
}

// ---- Trees and a pond in the empty field south of Test Street: for leaves lit from behind, light shafts and shallow water. Invented.
const TREES = [];
for (let i = 0; i < 9; i++) TREES.push([-742 + i * 13 + (i % 3) * 1.7, 84 + (i % 2) * 6, 10 + (i * 7) % 5, 3.4 + (i % 3) * .5]);
const POND = {x: -655, y: 42, rx: 46, ry: 24, level: BASE - .1, deep: 2.2, shelf: 16};
// Depth below the surface: a gentle beach from the shore over `shelf` metres, then level.
function pondDepth(x, y) {
  const q = Math.hypot((x - POND.x) / POND.rx, (y - POND.y) / POND.ry), inside = (1 - q) * Math.min(POND.rx, POND.ry);
  return inside <= 0 ? 0 : Math.max(.06, POND.deep * Math.min(1, inside / POND.shelf) ** 1.5);
}

// ---- Chunks -------------------------------------------------------------------------------------------------------------
const ids = new Set(), key = (i, j) => `${SIZE}:${i}:${j}`;
for (const [cx, cy, r] of [[-700, 330, 3], [-1940, 900, 2]])
  for (let i = Math.floor(cx / SIZE) - r; i <= Math.floor(cx / SIZE) + r; i++) for (let j = Math.floor(cy / SIZE) - r; j <= Math.floor(cy / SIZE) + r; j++) ids.add(key(i, j));
const boxOf = pts => [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
const cellOf = id => { const [s, i, j] = id.split(':').map(Number); return [i * s, j * s, (i + 1) * s, (j + 1) * s]; };
const meets = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function clip(ring, [x0, y0, x1, y1]) {
  let out = ring;
  for (const [axis, at, keep] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) {
    const src = out; out = [];
    src.forEach((p, i) => {
      const q = src[(i + src.length - 1) % src.length], a = keep * (q[axis] - at) >= 0, b = keep * (p[axis] - at) >= 0;
      if (a !== b) { const t = (at - q[axis]) / (p[axis] - q[axis]); out.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]); }
      if (b) out.push(p);
    });
    if (!out.length) break;
  }
  return out;
}
const membership = id => features.filter(f => meets(boxOf(f.points), cellOf(id)));
const chunk = id => { const c = cellOf(id);
  return {id, features: membership(id).map(({test_height, ...f}) => f), streets: streets.flatMap(([kind, ring]) => { const r = clip(ring, c); return r.length > 2 ? [{kind, rings: [r.map(([x, y]) => [x - c[0], y - c[1]])]}] : []; })}; };
function detail(id) {
  const c = cellOf(id), grid = 2, n = SIZE / grid + 1, cm = new Int16Array(n * n).fill(BASE * 100);
  const heights = Object.fromEntries(membership(id).filter(f => f.kind === 'building' && f.test_height).map(f => [f.id, [f.test_height, BASE]]));
  const b64 = a => Buffer.from(a.buffer).toString('base64'), out = {origin: [c[0], c[1]], grid, n, terrain_cm: b64(cm), heights, trees: TREES.filter(([x, y]) => x >= c[0] && x < c[2] && y >= c[1] && y < c[3])};
  if (meets(c, [POND.x - POND.rx, POND.y - POND.ry, POND.x + POND.rx, POND.y + POND.ry])) {
    const level = new Int16Array(n * n).fill(-32768), bed = new Int16Array(n * n).fill(-32768), flow = new Int8Array(n * n * 2), foam = new Uint8Array(n * n), steep = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = pondDepth(c[0] + i * grid, c[1] + j * grid), k = j * n + i;
      if (d) { level[k] = Math.round(POND.level * 100); bed[k] = Math.round((POND.level - d) * 100); flow[2 * k] = 2; } }
    out.hydro = {origin: out.origin, grid, n, water: {level_cm: b64(level), bed_cm: b64(bed), flow: b64(flow), foam: b64(foam), steep: b64(steep)}, falls: [], plunges: [], bridges: []};
  }
  return out;
}
export const world = () => ({id: SNAP, size: SIZE, spawn: SPAWN, chunks: [...ids].map(id => { const [, x, y] = id.split(':').map(Number); return {id, x, y, count: membership(id).length}; })});

const text = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
// Same static routes as Studio, read from studio.py so the two can never drift apart.
const routes = new Map([...text('studio.py').matchAll(/"(\/[\w./-]+)":\s*\("([\w./-]+)",\s*"([^"]+)"\)/g)].map(m => [m[1], [m[2], m[3]]]));
for (const f of ['world.js', 'controls.js', 'controls-menu.js']) routes.set('/' + f, [f, 'application/javascript; charset=utf-8']);

export function serve(port) {
  // ?massing=1 on the page (kept in a cookie-free global) is replaced by ROC_PG_MASSING=1: test landmarks as if LiDAR tiers were installed.
  const massing = process.env.ROC_PG_MASSING ? {'osm-way-108356292': {base: BASE, tiers: [
    {top: BASE + 26, polygons: [[SIBLEY]]}, {top: BASE + 52, polygons: [[[[-769.584, 521.623], [-734.126, 530.48], [-710.176, 584.551], [-730, 612], [-766, 601]]]]}]}} : {};
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x'), id = url.searchParams.get('id');
    const json = (v, code = 200) => { res.writeHead(code, {'Content-Type': 'application/json'}); res.end(JSON.stringify(v)); };
    if (url.pathname === '/play/latest') { res.writeHead(303, {Location: '/play3d' + url.search}); return res.end(); }
    if (routes.has(url.pathname)) { const [f, mime] = routes.get(url.pathname); res.writeHead(200, {'Content-Type': mime, 'Cache-Control': 'no-store'}); return res.end(fs.readFileSync(path.join(ROOT, f))); }
    switch (url.pathname) {
      case '/api/snapshot': return json({world: world(), spawn3d: SPAWN, relief: null, defects: null,
        detail: {chunks: [...ids], area: 'proving-ground', label: 'Proving ground (synthetic)', stats: {ground_median: BASE}, elev_ref: 0, lidar: {year: 'none: synthetic'}, ortho: {credit: 'none'}}});
      case '/api/chunk': return ids.has(id) ? json(chunk(id)) : json({error: 'Missing chunk'}, 404);
      case '/api/detail/chunk': return ids.has(id) ? json(detail(id)) : json({error: 'No detail'}, 404);
      case '/api/massing': return json({buildings: massing});
      case '/api/facades': case '/api/interiors': return json([]);
      case '/api/game-buildings': return json({ids: [], materials: []});
      case '/api/health': return json({status: 'ok', proving_ground: true});
      default: return json({error: 'Not in the proving ground'}, 404);
    }
  });
  return new Promise(done => server.listen(port, '127.0.0.1', () => done(server)));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(arg('port') || 8765); await serve(port);
  console.log(`Proving ground (synthetic, not Rochester): http://127.0.0.1:${port}/play/latest?start=0&fresh`);
}
