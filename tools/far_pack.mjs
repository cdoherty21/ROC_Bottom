// The far landscape: what you see from the air and from the airfield beyond the streamed streets.
// Packs the already published map chunks (ground heights, road and parking surfaces, woods, water, building footprints)
// into light 2 km tiles under map/far/, plus one overview of the whole region. Nothing new is measured or invented here:
// building heights are the map's own (LiDAR downtown, placeholder estimates elsewhere); tree positions inside mapped woods are estimates.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {spanProjection} from '../road_grade_core.mjs';
export const TILE = 2048, CELL = 256, HN = 65, CN = 512, MAGIC = 0x46415231;
const PER = TILE / CELL, SS = 2, W = CN * SS, PX = TILE / W;
const gz = f => { try { return JSON.parse(zlib.gunzipSync(fs.readFileSync(f))); } catch { return null; } };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const LAKE = -75.8; // Lake Ontario, 74.2 m above sea level (heights are metres above 150 m)

// Even-odd scan fill of rings (metres from the tile corner) into a one byte per pixel raster.
export function fill(img, rings, v, w = W, px = PX) {
  let y0 = 1e9, y1 = -1e9; for (const r of rings) for (const p of r) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const a = Math.max(0, Math.floor(y0 / px)), b = Math.min(w - 1, Math.ceil(y1 / px)), xs = [];
  for (let j = a; j <= b; j++) { const y = (j + .5) * px; xs.length = 0;
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const p = r[i], q = r[k]; if (p[1] > y !== q[1] > y) xs.push((q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]); }
    xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) { const s = Math.max(0, Math.round(xs[i] / px)), e = Math.min(w, Math.round(xs[i + 1] / px)); if (e > s) img.fill(v, j * w + s, j * w + e); } }
}
export function stroke(img, pts, width, v, w = W, px = PX) {
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay); if (L < .01) continue; const ux = (bx - ax) / L * width / 2, uy = (by - ay) / L * width / 2;
    fill(img, [[[ax - uy - ux, ay + ux - uy], [bx - uy + ux, by + ux + uy], [bx + uy + ux, by - ux + uy], [ax + uy - ux, ay - ux - uy]]], v, w, px); }
}
// Tightest box around a footprint, tried along each of its walls.
export function box(ring) {
  let best = null; for (let i = 0; i < ring.length - 1 || i < 1; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1) continue; const c = (q[0] - p[0]) / L, s = (q[1] - p[1]) / L;
    let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const [x, y] of ring) { const u = x * c + y * s, v = -x * s + y * c; a = Math.min(a, u); b = Math.max(b, u); d = Math.min(d, v); e = Math.max(e, v); }
    const area = (b - a) * (e - d); if (!best || area < best.area - .01) { const u = (a + b) / 2, v = (d + e) / 2; best = {area, x: u * c - v * s, y: u * s + v * c, w: b - a, d: e - d, a: Math.atan2(s, c)}; } }
  if (best && best.d > best.w) { [best.w, best.d] = [best.d, best.w]; best.a += Math.PI / 2; } if (best) best.a = ((best.a % Math.PI) + Math.PI) % Math.PI; return best;
}
const ringArea = r => { let s = 0; for (let i = 0, k = r.length - 1; i < r.length; k = i++) s += r[k][0] * r[i][1] - r[i][0] * r[k][1]; return Math.abs(s / 2); };
const ringsOf = f => { const g = f.geometry; return !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; };
const linesOf = f => { const g = f.geometry; return !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []; };
const WIDE = {motorway: 12, trunk: 11, primary: 11, secondary: 10, tertiary: 9, motorway_link: 7, trunk_link: 7, primary_link: 7, residential: 7.5, unclassified: 7.5, service: 4.5, busway: 7, raceway: 9};

export function packFar(map, airportFile) {
  const dir = path.join(map, 'chunks'), out = path.join(map, 'far'); fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(out, {recursive: true});
  const have = new Map(); let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9;
  for (const f of fs.readdirSync(dir)) { const m = f.match(/^256_(-?\d+)_(-?\d+)\.json\.gz$/); if (!m) continue; const i = +m[1], j = +m[2]; have.set(i + ':' + j, f); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
  if (!have.size) return {skipped: 'no chunks'};
  const airport = airportFile && fs.existsSync(airportFile) ? JSON.parse(fs.readFileSync(airportFile, 'utf8')) : null, field = new Set((airport?.buildings || []).map(b => b.id));
  const air = airport && (() => { const g = airport.ground, b = Buffer.from(g.cm, 'base64'), cm = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return (x, y) => { const i = (x - g.x0) / g.grid, j = (y - g.y0) / g.grid; return i >= 0 && j >= 0 && i < g.nx && j < g.ny && i % 1 === 0 && j % 1 === 0 ? cm[j * g.nx + i] : null; }; })();
  // Heights first: every 32 m over the region, so tiles meet and gaps take the nearest known height.
  const t0 = [Math.floor(i0 / PER), Math.floor(j0 / PER)], t1 = [Math.floor(i1 / PER), Math.floor(j1 / PER)], nx = (t1[0] - t0[0] + 1) * 64 + 1, ny = (t1[1] - t0[1] + 1) * 64 + 1, H = new Int16Array(nx * ny).fill(-32768), known = new Uint8Array(nx * ny), top = new Map(), X0 = t0[0] * TILE, Y0 = t0[1] * TILE;
  for (const k of have.keys()) { const [i, j] = k.split(':').map(Number); top.set(i, Math.max(top.get(i) ?? -1e9, j)); }
  const decks = new Map(), trees = new Map(), landcover = new Map(), lidar = new Map(), big = gz(path.join(map, 'massing.json.gz'));
  for (const [k, f] of have) { const d = gz(path.join(map, 'detail', f)); if (!d?.terrain_cm) continue; const b = Buffer.from(d.terrain_cm, 'base64'), cm = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), st = 32 / d.grid, ox = (d.origin[0] - X0) / 32, oy = (d.origin[1] - Y0) / 32;
    for (let v = 0; v <= 8; v++) for (let u = 0; u <= 8; u++) { const q = (oy + v) * nx + ox + u; H[q] = cm[Math.min(d.n - 1, v * st) * d.n + Math.min(d.n - 1, u * st)]; known[q] = 1; }
    for (const b of d.hydro?.bridges || []) if (b.kind === 'road') { const xs = b.points.map(p => p[0]), ys = b.points.map(p => p[1]), m = b.width / 2 + 7; decks.set(b.id, {pts: b.points, half: m, box: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m]}); }
    if (d.trees?.length) trees.set(k, d.trees); if(d.landcover?.schema===1||d.landcover?.schema===2)landcover.set(k,{raw:Buffer.from(d.landcover.cells,"base64"),schema:d.landcover.schema}); if (!d.coarseTerrain && d.heights) lidar.set(k, d.heights); }
  for (const [k, list] of trees) { // laser points on the arches or railings of a road bridge are not trees
    const [i, j] = k.split(':').map(n => n * CELL), near = [...decks.values()].filter(b => b.box[0] < i + CELL + 8 && b.box[2] > i - 8 && b.box[1] < j + CELL + 8 && b.box[3] > j - 8);
    if (near.length) trees.set(k, list.filter(([x, y]) => !near.some(b => x > b.box[0] && x < b.box[2] && y > b.box[1] && y < b.box[3] && spanProjection(b, x, y).d < b.half)));
  }
  if (air) for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) { const h = air(X0 + u * 32, Y0 + v * 32); if (h != null) { H[v * nx + u] = h; known[v * nx + u] = 1; } }
  const north = (x, y) => { const t = top.get(Math.floor(x / CELL)); return y > 12000 && (t === undefined || y > (t + 1) * CELL - 1); };
  for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) if (!known[v * nx + u] && north(X0 + u * 32, Y0 + v * 32)) H[v * nx + u] = LAKE * 100;
  for (let pass = 0, more = true; more && pass < 4; pass++) { more = false; // carry the edge of the map outwards
    for (let v = 0; v < ny; v++) { for (let u = 1; u < nx; u++) if (H[v * nx + u] === -32768 && H[v * nx + u - 1] !== -32768) H[v * nx + u] = H[v * nx + u - 1]; for (let u = nx - 2; u >= 0; u--) if (H[v * nx + u] === -32768 && H[v * nx + u + 1] !== -32768) H[v * nx + u] = H[v * nx + u + 1]; }
    for (let u = 0; u < nx; u++) { for (let v = 1; v < ny; v++) if (H[v * nx + u] === -32768) H[v * nx + u] = H[(v - 1) * nx + u]; for (let v = ny - 2; v >= 0; v--) if (H[v * nx + u] === -32768) H[v * nx + u] = H[(v + 1) * nx + u]; }
    more = H.includes(-32768); }
  const ON = 512, OM = 12288, ox0 = X0 - OM, oy0 = Y0 - OM, span = Math.max(nx - 1, ny - 1) * 32 + 2 * OM, over = [0, 1, 2, 3].map(() => new Float32Array(ON * ON)), cnt = new Uint16Array(ON * ON), op = span / ON;
  const tiles = []; let bytes = 0, nb = 0, nt = 0; const seen = new Set();
  for (let tj = t0[1]; tj <= t1[1]; tj++) for (let ti = t0[0]; ti <= t1[0]; ti++) {
    const bx = ti * TILE, by = tj * TILE, pave = new Uint8Array(W * W), wood = new Uint8Array(W * W), wet = new Uint8Array(W * W), crop = new Uint8Array(W * W), observed = new Uint8Array(W * W), rows = [], tall = [], tree = [], rel = r => r.map(p => [p[0] - bx, p[1] - by]); let any = false;
    const late = [];
    for (let j = 0; j < PER; j++) for (let i = 0; i < PER; i++) {
      const ci = ti * PER + i, cj = tj * PER + j, key = ci + ':' + cj, f = have.get(key), sx = i * CELL, sy = j * CELL;
      if (!f) { if (north(bx + sx + 128, by + sy + 128)) fill(wet, [[[sx, sy], [sx + CELL, sy], [sx + CELL, sy + CELL], [sx, sy + CELL]]], 255); continue; }
      const c = gz(path.join(dir, f)); if (!c) continue; any = true; const hs = lidar.get(key) || {};
      for (const s of c.streets || []) if (s.kind === 'road' || s.kind === 'parking') fill(pave, s.rings.map(r => r.map(p => [p[0] + sx, p[1] + sy])), 255); else if (s.kind === 'sidewalk') fill(pave, s.rings.map(r => r.map(p => [p[0] + sx, p[1] + sy])), 130);
      for (const q of c.features) {
        if (q.kind === 'road') { const w = WIDE[q.tags?.highway]; if (w && q.tags.tunnel !== 'yes') for (const l of linesOf(q)) late.push([rel(l), w]); }
        else if (q.kind === 'vegetation') { if (/wood|forest/.test(q.tags?.natural || q.tags?.landuse || '')) for (const p of ringsOf(q)) fill(wood, p.map(rel), 255); }
        else if (q.kind === 'water') { for (const p of ringsOf(q)) fill(wet, p.map(rel), 255); const w = {river: 14, canal: 18, stream: 3}[q.tags?.waterway]; if (w && q.tags.tunnel !== 'culvert') for (const l of linesOf(q)) stroke(wet, rel(l), w, 255); }
        else if (q.kind === 'building' && !field.has(q.id) && !seen.has(q.id)) { seen.add(q.id); const lh = hs[q.id], h = Math.max(2.5, lh ? lh[0] : q.height_m || 6);
          for (const p of ringsOf(q)) { const r = rel(p[0]), ar = ringArea(r); if (ar < 24) continue; if (h > 17 || ar > 2600) { tall.push([Math.round(h * 10), hash(q.id) & 255, r.slice(0, -1).map(v => v.map(n => Math.round(n * 10)))]); continue; }
            const b = box(r); if (b) rows.push([b.x * 10, b.y * 10, b.w * 10, b.d * 10 * Math.max(.72, Math.min(1, ar / b.area)), b.a / Math.PI * 32000, (Math.round(Math.min(120, h) * 10)) | 0, (hash(q.id) & 255) | (ar < 330 && h < 11 ? 256 : 0)].map(Math.round)); } } }
      const landData=landcover.get(key),land=landData?.raw;
      if(land?.length===64*64*2)for(let v=0;v<64;v++)for(let u=0;u<64;u++){
        const k=(v*64+u)*2,kind=land[k],rawCanopy=land[k+1];if(rawCanopy===255)continue;
        const canopy=landData.schema===2?(rawCanopy&127):rawCanopy,tone=landData.schema===2?(kind>=128?(kind-128)/127:Math.max(0,(kind-64)/63)):(kind===2?.22:.65);
        for(let dv=0;dv<2;dv++)for(let du=0;du<2;du++){
          const p=(sy/PX+v*2+dv)*W+sx/PX+u*2+du;
          observed[p]=1;wood[p]=Math.round(canopy*2.55);crop[p]=kind?128+Math.round(tone*127):0;
        }
      }
      for (const [x, y, h, r] of trees.get(key) || []) tree.push([x - bx, y - by, h, r]);
    }
    for (const [l, w] of late) stroke(pave, l, w, 255);
    if (!any && !wet.some(v => v)) continue;
    const dry = (x, y) => { const p = Math.floor(y / PX) * W + Math.floor(x / PX); return !observed[p] && wood[p] && !pave[p] && !wet[p]; }, ran = k => (hash(ti + '/' + tj + '/' + k) % 1000) / 1000;
    for (let y = 8, k = 0; y < TILE; y += 15) for (let x = 8; x < TILE; x += 15, k++) { const X = x + (ran(k) - .5) * 13, Y = y + (ran(k + 'y') - .5) * 13; if (X > 0 && Y > 0 && X < TILE && Y < TILE && dry(X, Y)) tree.push([X, Y, 11 + ran(k + 'h') * 9, 4 + ran(k + 'r') * 2.6]); }
    for(let p=0;p<crop.length;p++)if(pave[p]||wet[p]){crop[p]=0;wood[p]=0;}
    const cover = Buffer.alloc(CN * CN * 4); [pave, wood, wet, crop].forEach((g, c) => { for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) { let s = 0; for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) s += g[(y * SS + v) * W + x * SS + u]; s = s / (SS * SS); cover[c * CN * CN + y * CN + x] = s & 0xf0 | s >> 4; const o = Math.floor((by + (y + .5) * 4 - oy0) / op) * ON + Math.floor((bx + (x + .5) * 4 - ox0) / op); over[c][o] += s; if (!c) cnt[o]++; } });
    const hh = new Int16Array(HN * HN), gx = (ti - t0[0]) * 64, gy = (tj - t0[1]) * 64; for (let v = 0; v < HN; v++) for (let u = 0; u < HN; u++) hh[v * HN + u] = H[(gy + v) * nx + gx + u];
    const text = Buffer.from(JSON.stringify(tall)), head = Buffer.from(new Int32Array([MAGIC, rows.length, tree.length, text.length]).buffer), bb = Buffer.from(new Int16Array(rows.flat()).buffer), tt = Buffer.from(new Int16Array(tree.flatMap(q => [q[0] * 10, q[1] * 10, q[2] * 10, q[3] * 10].map(Math.round))).buffer);
    const z = zlib.gzipSync(Buffer.concat([head, Buffer.from(hh.buffer), bb, tt, cover.subarray(0,CN*CN*3), text, cover.subarray(CN*CN*3)]), {level: 9}); fs.writeFileSync(path.join(out, ti + '_' + tj + '.bin.gz'), z); tiles.push([ti, tj]); bytes += z.length; nb += rows.length + tall.length; nt += tree.length;
  }
  const oc = Buffer.alloc(ON * ON * 4), oh = new Int16Array(129 * 129); for (let y = 0; y < ON; y++) for (let x = 0; x < ON; x++) { const o = y * ON + x, wy = oy0 + (y + .5) * op, wx = ox0 + (x + .5) * op; for (let c = 0; c < 4; c++) oc[c * ON * ON + o] = cnt[o] ? over[c][o] / cnt[o] : c === 2 && wy > 13500 && north(Math.max(X0, Math.min(X0 + (nx - 1) * 32 - 1, wx)), wy) ? 255 : 0; }
  for (let v = 0; v < 129; v++) for (let u = 0; u < 129; u++) { const x = (ox0 + u * span / 128 - X0) / 32, y = (oy0 + v * span / 128 - Y0) / 32; oh[v * 129 + u] = H[Math.max(0, Math.min(ny - 1, Math.round(y))) * nx + Math.max(0, Math.min(nx - 1, Math.round(x)))]; }
  fs.writeFileSync(path.join(out, 'overview.bin.gz'), zlib.gzipSync(Buffer.concat([Buffer.from(oh.buffer), oc]), {level: 9}));
  fs.writeFileSync(path.join(out, 'index.json.gz'), zlib.gzipSync(JSON.stringify({schema: 'roc-far/1', tile: TILE, tiles, overview: {x0: ox0, y0: oy0, span, n: 129, c: ON}, bounds: [i0 * CELL, j0 * CELL, (i1 + 1) * CELL, (j1 + 1) * CELL], cells: [i0, j0, i1, j1], note: 'Tree positions inside mapped woods are estimates; building heights outside downtown are placeholders.'})));
  return {tiles: tiles.length, buildings: nb, trees: nt, MB: +(bytes / 1048576).toFixed(1)};
}
