// Rooftop equipment for ordinary flat roofs: which pieces a building of this kind usually has, where they fit, and their shapes.
// Estimated, never surveyed: the outline and roof height are mapped, the pieces are typical for the building's use and size and
// seeded by its id. Roofs read off the State aerial photographs are in tools/photoreal/roofs.json (hand-built models only).
// Pure code (x east, y north, z up); play3d.js draws the result as one mesh per chunk.
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const random = seed => { let s = hash(seed) || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; }; };
const inside = (x, y, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const gap = (x, y, r) => { let best = Infinity; for (let i = 0; i < r.length; i++) { const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return best; };
export const ringArea = r => Math.abs(r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0)) / 2;
export function longestEdge(r) { let best = 0, a = 0; for (let i = 0; i < r.length; i++) { const [x, y] = r[i], [u, v] = r[(i + 1) % r.length], l = Math.hypot(u - x, v - y); if (l > best) { best = l; a = Math.atan2(v - y, u - x); } } return a; }

export function rooftopKind(tags = {}, height = 6) {
  const b = tags.building || '';
  if (/industrial|warehouse|hangar|manufacture/.test(b)) return 'industrial';
  if (/apartments|dormitory|hotel|residential/.test(b)) return height > 6.5 ? 'housing' : 'shop';
  return height > 10 ? 'office' : 'shop';
}
// Pieces: {kind, x, y, w, d, h, a}; w runs along the building's longest wall. rings = [outline, ...holes], blocked = taller parts.
export function rooftopUnits({id, rings, blocked = [], tags, height, low = false}) {
  const ring = rings[0], area = ringArea(ring); if (area < 160 || height < 3) return [];
  const rnd = random(id + '|rooftop'), a = longestEdge(ring), c = Math.cos(a), s = Math.sin(a), out = [], kind = rooftopKind(tags, height);
  const L = ring.map(([x, y]) => [x * c + y * s, -x * s + y * c]), u0 = Math.min(...L.map(p => p[0])), u1 = Math.max(...L.map(p => p[0])), v0 = Math.min(...L.map(p => p[1])), v1 = Math.max(...L.map(p => p[1])), W = u1 - u0, D = v1 - v0;
  const put = (k, u, v, w, d, h) => {
    for (const [i, j] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = u + i * w / 2, q = v + j * d / 2, x = p * c - q * s, y = p * s + q * c;
      if (!inside(x, y, ring) || gap(x, y, ring) < .9 || rings.slice(1).some(r => inside(x, y, r) || gap(x, y, r) < .8) || blocked.some(r => inside(x, y, r) || gap(x, y, r) < .8)) return false;
    }
    if (out.some(o => Math.abs(o.u - u) < (o.w + w) / 2 + .7 && Math.abs(o.v - v) < (o.d + d) / 2 + .7)) return false;
    out.push({kind: k, u, v, x: u * c - v * s, y: u * s + v * c, w, d, h, a}); return true;
  };
  const row = (k, n, t, size, jitter = .12) => { for (let i = 0; i < n; i++) { const [w, d, h] = size(); put(k, u0 + W * ((i + .5) / n + (rnd() - .5) * jitter / Math.max(1, n / 3)), v0 + D * (t + (rnd() - .5) * .06), w, d, h); } };
  const loose = (k, n, size) => { for (let made = 0, tries = 0; made < n && tries < n * 9; tries++) { const [w, d, h] = size(); if (put(k, u0 + W * (.08 + .84 * rnd()), v0 + D * (.08 + .84 * rnd()), w, d, h)) made++; } };
  const ac = (m = 1) => [(2 + rnd() * 1.1) * m, (1.4 + rnd() * .5) * m, (1.05 + rnd() * .35) * Math.min(1.35, m)], pipe = () => [.32 + rnd() * .3, .4, .55 + rnd() * .5], cut = low ? .5 : 1;
  // Big roofs repeat their rows about every 17 m, up to a fixed number of pieces.
  const lanes = n => { const k = Math.max(1, Math.min(low ? 4 : 8, Math.round(D / n))); return Array.from({length: k}, (_, i) => (i + .5) / k); }, most = low ? 26 : 60, along = (n, cap) => Math.max(1, Math.min(low ? Math.ceil(cap * .6) : cap, Math.round(W / n)));
  if (kind === 'industrial') {
    const T = lanes(17); T.forEach((t, i) => { if (out.length > most) return; if (area > 500 && i % 2 === 0) row('skylight', along(9, 14), t, () => [2.6, 1.3, .45], .02); else row(i % 4 === 1 ? 'fan' : 'ac', along(19, 7), t, () => i % 4 === 1 ? [1.2, 1.2, .9] : ac(1.25), .1); });
    if (T.length < 2) row('fan', along(13, 6), .8, () => [1.1, 1.1, .8], .1); loose('ac', Math.min(4, 1 + Math.floor(area / 900)), () => ac(1.2));
  } else if (kind === 'shop') {
    const n = Math.min(low ? 14 : 30, Math.max(1, Math.round(area / 270))), T = D > 24 ? lanes(20) : [D > 16 ? .62 : .5]; for (const t of T) row('ac', Math.max(1, Math.round(n / T.length)), t, () => ac());
    loose('fan', Math.min(6, area > 300 ? 2 + Math.floor(area / 1500) : 1), () => [.8, .8, .7]); loose('pipe', Math.min(9, 1 + Math.floor(area / 300)) * cut, pipe);
  } else {
    if (area > 220) loose('head', Math.min(4, 1 + Math.floor(area / 1400)), () => [3 + rnd() * 2.2, 2.8 + rnd() * 1.6, 2.7 + rnd() * .5]);
    if (kind === 'office') { loose('ac', Math.min(low ? 9 : 18, Math.max(1, Math.floor(area / 420))), () => ac(1.45)); loose('fan', Math.min(7, 2 + Math.floor(area / 1200)), () => [1, 1, .8]); }
    else for (const t of D > 30 ? lanes(20) : [.5]) row('ac', Math.min(low ? 6 : 12, Math.max(2, Math.round(W / 7))), t, () => [.95, .85, .85], .04);
    loose('pipe', Math.min(9, 2 + Math.floor(area / 400)) * cut, pipe);
  }
  return out;
}

const TONE = {curb: [.21, .21, .2], casing: [.6, .62, .61], grille: [.17, .18, .19], fan: [.09, .1, .1], tin: [.55, .57, .57], dome: [.62, .7, .73], head: [.52, .49, .45], lip: [.36, .35, .33], door: [.27, .28, .29]}; for (const k in TONE) TONE[k] = TONE[k].map(v => v ** 2.2); // written as seen, stored linear
// Triangles of all pieces standing on their roofs: units = [{...piece, top}], tint = optional [r, g, b] for a stair house in the wall's colour.
export function rooftopMesh(units) {
  const position = [], normal = [], color = [];
  const face = (p, col) => { const [a, b, c] = p, n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])], l = Math.hypot(...n) || 1;
    for (let i = 1; i + 1 < p.length; i++) for (const q of [p[0], p[i], p[i + 1]]) { position.push(q[0], q[2], -q[1]); normal.push(n[0] / l, n[2] / l, -n[1] / l); color.push(...col); } };
  for (const o of units) {
    const c = Math.cos(o.a), s = Math.sin(o.a), P = (u, v, z) => [o.x + u * c - v * s, o.y + u * s + v * c, o.top + z], w = o.w / 2, d = o.d / 2, h = o.h, warm = 1 + ((hash(o.x.toFixed(1)) % 17) - 8) / 90, tone = k => TONE[k].map(v => v * warm);
    const box = (a, b, e, f, z0, z1, col, lid = true) => { const q = [[a, e], [b, e], [b, f], [a, f]]; q.forEach(([u, v], i) => { const [m, n] = q[(i + 1) % 4]; face([P(u, v, z0), P(m, n, z0), P(m, n, z1), P(u, v, z1)], col); }); if (lid) face(q.map(([u, v]) => P(u, v, z1)), col); };
    const disc = (u, v, z, r, col, n = 8) => face(Array.from({length: n}, (_, i) => P(u + r * Math.cos(i * 2 * Math.PI / n), v + r * Math.sin(i * 2 * Math.PI / n), z)), col);
    const drum = (r, z0, z1, col, n = 6) => { for (let i = 0; i < n; i++) { const t = i * 2 * Math.PI / n, k = (i + 1) * 2 * Math.PI / n; face([P(r * Math.cos(t), r * Math.sin(t), z0), P(r * Math.cos(k), r * Math.sin(k), z0), P(r * Math.cos(k), r * Math.sin(k), z1), P(r * Math.cos(t), r * Math.sin(t), z1)], col); } disc(0, 0, z1, r, col, n); };
    if (o.kind === 'ac') {
      const z = Math.min(.25, h * .2); box(-w * .94, w * .94, -d * .94, d * .94, 0, z, tone('curb'), false); box(-w, w, -d, d, z, h, tone('casing'));
      for (const g of [-1, 1]) { const y = g * (d + .012), q = [P(-w * .86 * g * -1, y, z + h * .12), P(w * .1 * g * -1, y, z + h * .12), P(w * .1 * g * -1, y, h * .9), P(-w * .86 * g * -1, y, h * .9)]; face(g > 0 ? q : [q[0], q[1], q[2], q[3]], TONE.grille); }
      const r = Math.min(d * .72, w * .42), at = o.w > 2.6 ? [-w * .5, w * .45] : [w * .4 * (o.w > 1.3)]; for (const u of at) { disc(u, 0, h + .015, r, tone('tin')); disc(u, 0, h + .03, r * .82, TONE.fan); }
    } else if (o.kind === 'fan') { box(-w, w, -d, d, 0, .22, tone('curb')); drum(w * .72, .22, h * .72, tone('tin'), 8); drum(w * .95, h * .72, h, tone('tin'), 8); }
    else if (o.kind === 'pipe') { drum(w * .55, 0, h, tone('tin')); disc(0, 0, h + .01, w * .4, TONE.fan, 6); }
    else if (o.kind === 'skylight') { box(-w, w, -d, d, 0, h * .55, tone('curb'), false); const z = h * .55, q = [[-w, -d], [w, -d], [w, d], [-w, d]], m = [P(-w * .55, 0, h), P(w * .55, 0, h)], b = q.map(([u, v]) => P(u, v, z)); face([b[0], b[1], m[1], m[0]], TONE.dome); face([b[1], b[2], m[1]], TONE.dome); face([b[2], b[3], m[0], m[1]], TONE.dome); face([b[3], b[0], m[0]], TONE.dome); }
    else if (o.kind === 'head') { const wall = o.tint || TONE.head; box(-w, w, -d, d, 0, h, wall, false); box(-w - .12, w + .12, -d - .12, d + .12, h - .1, h + .1, tone('lip')); face([P(-.5, -d - .015, .05), P(.5, -d - .015, .05), P(.5, -d - .015, 2.1), P(-.5, -d - .015, 2.1)], TONE.door); }
  }
  return {position, normal, color, triangles: position.length / 9};
}
