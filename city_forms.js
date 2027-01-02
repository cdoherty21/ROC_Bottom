// 3D forms for building families that are not flat-roofed boxes: churches, parking garages, canopies, low shops and barns, plus
// street entrances for painted buildings (docks, porticoes, lobbies). Pure geometry on kit_core's MeshBuilder (x east, y north,
// z up), so node tests, the browser (forms3d.js) and a GLB export can share it.
// Real: the footprint, position, and the height given by the caller. Estimated: everything else, seeded by the building id.
import {MeshBuilder, ccw, ringArea, minRect, simplify, offsetRing, circleRing, insideRing, hvacModule, placement, signLetters} from './kit_core.js?v=5abae64f22';
import {hashId, pick} from './city_families.js?v=5abae64f22';

// Shared materials: one small set for the whole city, so a chunk never needs more draws than this list.
export const FORM_PALETTE = {
  brickRed: {tex: 'brick', color: '#8d4a37', rough: .92}, brickBuff: {tex: 'brick', color: '#b0926c', rough: .92}, stucco: {tex: 'precast', color: '#cfc3a9', rough: .9},
  block: {tex: 'concrete', color: '#a29c90', rough: .92}, stone: {tex: 'stone', color: '#b9ad95', rough: .86}, trim: {tex: 'stone', color: '#dad0ba', rough: .8},
  concrete: {tex: 'concrete', color: '#a9a69e', rough: .9}, white: {tex: 'metal', color: '#e4e4df', rough: .5}, metal: {tex: 'metal', color: '#9da2a3', rough: .4, metal: .4},
  dark: {tex: 'metal', color: '#2a2c2e', rough: .55}, frame: {tex: 'metal', color: '#34312d', rough: .5}, glass: {tex: 'glass', color: '#48606b', rough: .12, metal: .25},
  stained: {tex: 'glass', color: '#2b3547', rough: .3}, slate: {tex: 'concrete', color: '#4a4c50', rough: .85}, roof: {tex: 'roof', color: '#6c6964', rough: .95},
  wood: {tex: 'concrete', color: '#7a3227', rough: .9}, door: {tex: 'metal', color: '#5c4334', rough: .6}, copper: {tex: 'metal', color: '#6c9584', rough: .6},
  signRed: {tex: 'metal', color: '#a5342b', rough: .5}, signBlue: {tex: 'metal', color: '#28507f', rough: .5}, signGreen: {tex: 'metal', color: '#2f6b4c', rough: .5},
  letter: {tex: 'precast', color: '#f3ead0', rough: .5, emit: [.5, .45, .33]}, light: {tex: 'precast', color: '#fff0cf', emit: [1, .82, .5]},
};
const TENANTS = ['WHITE HOTS', 'BAGELS', 'NAILS', 'LAUNDRY', 'DOLLAR DEN', 'DELI', 'BARBER', 'FLOWERS', 'COFFEE', 'RECORDS', 'WINES', 'TAILOR'];
const rngFor = text => { let s = hashId(text) || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; }; };
const unit = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return {L, d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]}; };

// A box on a wall: o = wall start, d = along it. u along, out = outward (negative goes into the building), z up.
export function wallBox(g, mat, o, d, u0, u1, out0, out1, z0, z1, ao = [1, 1, 1, 1]) {
  if (u1 - u0 < 1e-3 || out1 - out0 < 1e-3 || z1 - z0 < 1e-3) return;
  const P = (u, w, z) => [o[0] + d[0] * u + d[1] * w, o[1] + d[1] * u - d[0] * w, z];
  const along = u => [d[0] * u, d[1] * u, 0], outward = w => [d[1] * w, -d[0] * w, 0], H = [0, 0, z1 - z0], U = u1 - u0, W = out1 - out0;
  g.rect(mat, P(u0, out1, z0), along(U), H, ao); g.rect(mat, P(u1, out0, z0), along(-U), H, ao);
  g.rect(mat, P(u0, out0, z0), outward(W), H, ao); g.rect(mat, P(u1, out1, z0), outward(-W), H, ao);
  g.rect(mat, P(u0, out1, z1), along(U), outward(-W)); g.rect(mat, P(u0, out0, z0), along(U), outward(W), [.6, .6, .8, .8]);
}
// A wall from z0 up to topAt(u) with real openings cut in it: reveals `depth` deep, glass at the back, frames and mullions.
// openings: {u0, u1, z0, z1, rise (arch height), pointed, depth, fill, cols, rows, surround}
export function wall(g, mat, a, b, z0, topAt, openings = []) {
  const {L, d} = unit(a, b), P = (u, z, into = 0) => [a[0] + d[0] * u - d[1] * into, a[1] + d[1] * u + d[0] * into, z];
  const face = (u0, u1, lo0, lo1, hi0, hi1) => { // trapezium between two heights
    if (u1 - u0 < 1e-4 || (hi0 - lo0 < 1e-4 && hi1 - lo1 < 1e-4)) return;
    g.tri(mat, P(u0, lo0), P(u1, lo1), P(u1, hi1), [[u0, lo0], [u1, lo1], [u1, hi1]]); g.tri(mat, P(u0, lo0), P(u1, hi1), P(u0, hi0), [[u0, lo0], [u1, hi1], [u0, hi0]]);
  };
  let at = 0;
  for (const o of [...openings].sort((p, q) => p.u0 - q.u0)) {
    if (o.u0 < at + .05 || o.u1 > L - .05 || o.z1 + (o.rise || 0) > Math.min(topAt(o.u0), topAt(o.u1)) - .1) continue;
    face(at, o.u0, z0, z0, topAt(at), topAt(o.u0)); face(o.u0, o.u1, z0, z0, o.z0, o.z0);
    const n = o.rise ? 10 : 1, half = (o.u1 - o.u0) / 2, mid = o.u0 + half, r = o.depth ?? .25, fill = o.fill === undefined ? 'glass' : o.fill; // null leaves the opening free: the caller puts a shop room there
    const arch = t => { const k = Math.abs(2 * t - 1); return o.z1 + (o.rise || 0) * (o.pointed ? 1 - Math.pow(k, 1.6) : Math.sqrt(1 - k * k)); };
    const pts = Array.from({length: n + 1}, (_, i) => [o.u0 + 2 * half * i / n, o.rise ? arch(i / n) : o.z1]);
    for (let i = 0; i < n; i++) {
      const [p, q] = [pts[i], pts[i + 1]]; face(p[0], q[0], p[1], q[1], topAt(p[0]), topAt(q[0]));
      const A = P(...p), B = P(...q), C = P(...q, r), D = P(...p, r); g.tri(mat, A, B, C, undefined, [.8, .8, .5]); g.tri(mat, A, C, D, undefined, [.8, .5, .5]);
      const lo = P(p[0], o.z0, r), hi = P(q[0], o.z0, r); if (fill) g.tri(fill, lo, hi, C, [[p[0], o.z0], [q[0], o.z0], q], [.75, .75, .95]); if (fill) g.tri(fill, lo, C, D, [[p[0], o.z0], q, p], [.75, .95, .95]);
    }
    const edge = (p, q, ao) => g.rect(mat, P(...p), sub(P(...q), P(...p)), sub(P(...p, r), P(...p)), ao);
    edge([o.u0, o.z1], [o.u0, o.z0], [1, 1, .55, .55]); edge([o.u0, o.z0], [o.u1, o.z0], [1, 1, .6, .6]); edge([o.u1, o.z0], [o.u1, o.z1], [1, 1, .55, .55]);
    const bar = o.bar ?? .06, frame = o.frame || 'frame';
    for (let k = 0; k <= (o.cols ?? 1); k++) { const u = o.u0 + 2 * half * k / (o.cols ?? 1), top = o.rise ? arch(k / (o.cols ?? 1)) : o.z1; wallBox(g, frame, a, d, Math.max(o.u0, u - bar / 2), Math.min(o.u1, u + bar / 2), -r, -r + .06, o.z0, top); }
    for (let k = 0; k <= (o.rows ?? 1); k++) { const z = o.z0 + (o.z1 - o.z0) * k / (o.rows ?? 1); wallBox(g, frame, a, d, o.u0, o.u1, -r, -r + .06, Math.max(o.z0, z - bar / 2), z + bar / 2); }
    if (o.surround) {
      const w = .16, s = o.surround; wallBox(g, s, a, d, o.u0 - .12, o.u1 + .12, 0, .14, o.z0 - .16, o.z0);
      for (let i = 0; i < n; i++) { const [p, q] = [pts[i], pts[i + 1]], out = v => [mid + (v[0] - mid) * (1 + w / half), v[1] + (o.rise ? w : 0)], F = (v, e) => P(v[0], v[1], -e), p2 = out(p), q2 = out(q);
        if (!o.rise) { p2[1] += w; q2[1] += w; } g.tri(s, F(p, .07), F(q, .07), F(q2, .07)); g.tri(s, F(p, .07), F(q2, .07), F(p2, .07)); g.tri(s, F(p2, .07), F(q2, .07), F(q2, 0), undefined, [1, 1, .8]); g.tri(s, F(p2, .07), F(q2, 0), F(p2, 0), undefined, [1, .8, .8]); }
      for (const [u0, u1] of [[o.u0 - w, o.u0], [o.u1, o.u1 + w]]) wallBox(g, s, a, d, u0, u1, 0, .07, o.z0, o.z1);
    }
    at = o.u1;
  }
  face(at, L, z0, z0, topAt(at), topAt(L));
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

// ---- Pitched roofs over any footprint -------------------------------------------------------------------------------
// The roof height depends only on the distance v from the long axis: creases [[|v|/half, height above the eave], ...].
function pitched(ring, front, creases) {
  const R = minRect(ring); let {u, v, a, b, c} = R;
  if (b > a) [u, v, a, b] = [v, [-u[0], -u[1]], b, a];
  if (front && u[0] * front[0] + u[1] * front[1] < 0) { u = [-u[0], -u[1]]; v = [-v[0], -v[1]]; }
  const across = p => (p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1], along = p => (p[0] - c[0]) * u[0] + (p[1] - c[1]) * u[1];
  const rise = t => { const k = Math.min(1, Math.abs(t) / b); for (let i = 1; i < creases.length; i++) if (k <= creases[i][0]) { const [k0, h0] = creases[i - 1], [k1, h1] = creases[i]; return h0 + (h1 - h0) * (k - k0) / (k1 - k0 || 1); } return creases.at(-1)[1]; };
  const lines = [0, ...creases.slice(1, -1).flatMap(([k]) => [k * b, -k * b])].sort((p, q) => p - q);
  return {u, v, a, b, c, across, along, rise, lines};
}
const cut = (poly, f) => poly.flatMap((p, i) => { const q = poly[(i + 1) % poly.length], s = f(p), t = f(q); return [...(s >= 0 ? [p] : []), ...((s > 0 && t < 0) || (s < 0 && t > 0) ? [p.map((x, k) => x + (q[k] - x) * s / (s - t))] : [])]; });
function pitchedRoof(g, mat, ring, eave, S, over = .35) {
  const outer = offsetRing(ring, over), bounds = [-1e6, ...S.lines, 1e6];
  for (let i = 1; i < bounds.length; i++) {
    const strip = cut(cut(outer, p => S.across(p) - bounds[i - 1]), p => bounds[i] - S.across(p)); if (strip.length < 3 || Math.abs(ringArea(strip)) < .02) continue;
    const z = p => eave + S.rise(S.across(p)), g2 = new MeshBuilder(); g2.cap(mat, strip, 0, true);
    for (const [m, q] of g2.parts) for (let k = 0; k < q.pos.length; k += 9) { const t = [0, 3, 6].map(o => [q.pos[k + o], q.pos[k + o + 1], z([q.pos[k + o], q.pos[k + o + 1]])]); g.tri(m, ...t, t.map(p => [S.along(p), S.across(p) * 1.2])); g.tri(m, t[0], t[2], t[1], t.map(p => [p[0], p[1]]), [.5, .5, .5]); }
  }
}
// Every wall edge, split where it crosses a crease so its top follows the roof.
function pitchedWalls(g, mat, ring, base, eave, S, openingsFor) {
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], W = unit(a, b); if (W.L < .05) return;
    const sa = S.across(a), sb = S.across(b), top = u => eave + S.rise(sa + (sb - sa) * u / W.L), cuts = S.lines.map(l => (l - sa) / (sb - sa)).filter(t => t > .001 && t < .999).sort((p, q) => p - q);
    const list = openingsFor(a, b, W, top, i); let from = 0;
    if (cuts.length && list.length) { // an opening may sit across the ridge: treat the crease as a kink by sampling the top at each cut
      const us = [0, ...cuts.map(t => t * W.L), W.L];
      for (let k = 1; k < us.length; k++) { const p = P(a, W, us[k - 1]), q = P(a, W, us[k]); wall(g, mat, p, q, base - 3, u => top(us[k - 1] + u), list.filter(o => o.u0 >= us[k - 1] && o.u1 <= us[k]).map(o => ({...o, u0: o.u0 - us[k - 1], u1: o.u1 - us[k - 1]}))); }
      return;
    }
    for (const t of [...cuts, 1]) { const u0 = from * W.L, u1 = t * W.L; wall(g, mat, P(a, W, u0), P(a, W, u1), base - 3, u => top(u0 + u), from === 0 && t === 1 ? list : []); from = t; }
  });
}
const P = (a, W, u) => [a[0] + W.d[0] * u, a[1] + W.d[1] * u];
const evenly = (L, step, margin) => { const n = Math.max(0, Math.floor((L - 2 * margin) / step)); return Array.from({length: n}, (_, i) => margin + (L - 2 * margin) * (i + .5) / n); };

const FORMS = {
  church({g, id, ring, base, height, peak, front, lo}) {
    const body = pick(id, 'wall', ['brickRed', 'stone', 'brickBuff', 'stone']), S0 = minRect(ring), half = Math.min(S0.a, S0.b);
    const rise = Math.min(height * .55, half * 1.25), eave = base + height - rise, S = pitched(ring, front, [[0, rise], [1, 0]]);
    const facade = W => W.n[0] * S.u[0] + W.n[1] * S.u[1] > .85, wallH = eave - base;
    pitchedWalls(g, body, ring, base, eave, S, (a, b, W, top) => {
      if (facade(W) && W.L > 5) { const m = W.L / 2 - (S.across(a) + (S.across(b) - S.across(a)) / 2) * 0; // two lancets beside the door; the door sits in front of the wall
        return W.L > 9 ? [m - W.L * .3, m + W.L * .3].map(c => ({u0: c - .55, u1: c + .55, z0: base + 2, z1: base + wallH * .62, rise: 1, pointed: true, depth: .35, fill: 'stained', cols: lo ? 1 : 2, surround: lo ? null : 'trim'})) : []; }
      if (W.L < 6 || wallH < 3.2) return [];
      for (const c of evenly(W.L, 4.2, .8).slice(0, -1).map((c, i, all) => c + ((all[1] ?? c + 4.2) - all[0]) / 2)) { wallBox(g, body, a, W.d, c - .3, c + .3, 0, .75, base - 1, base + wallH * .5); wallBox(g, body, a, W.d, c - .26, c + .26, 0, .42, base + wallH * .5, base + wallH * .8); wallBox(g, 'trim', a, W.d, c - .34, c + .34, 0, .8, base + wallH * .5, base + wallH * .5 + .14); }
      return evenly(W.L, 4.2, .8).map(c => ({u0: c - .7, u1: c + .7, z0: base + 1.6, z1: base + wallH * .66, rise: Math.min(1.3, wallH * .16), pointed: true, depth: .35, fill: 'stained', cols: lo ? 1 : 2, rows: lo ? 1 : 3, surround: lo ? null : 'trim'}));
    });
    pitchedRoof(g, 'slate', ring, eave, S);
    // West front: portal, rose window and gable cross on the wall facing the street.
    const i = ring.findIndex((a, k) => { const W = unit(a, ring[(k + 1) % ring.length]); return facade(W) && W.L > 5 && S.along(a) > S.a - 1.5; });
    if (i >= 0) {
      const a = ring[i], W = unit(a, ring[(i + 1) % ring.length]), m = W.L * (0 - S.across(a)) / (S.across(ring[(i + 1) % ring.length]) - S.across(a) || 1), dw = Math.min(1.5, W.L * .14);
      if (m > 2 && m < W.L - 2) {
        const at = (u, out, z) => [a[0] + W.d[0] * u + W.n[0] * out, a[1] + W.d[1] * u + W.n[1] * out, z];
        const poly = (mat, pts, out) => pts.slice(1, -1).forEach((_, k) => g.tri(mat, at(...[pts[0][0], out, pts[0][1]]), at(pts[k + 1][0], out, pts[k + 1][1]), at(pts[k + 2][0], out, pts[k + 2][1])));
        const lancet = (w, h, r) => [[m - w, base - .3], [m + w, base - .3], [m + w, base + h], [m + w * .55, base + h + r * .68], [m, base + h + r], [m - w * .55, base + h + r * .68], [m - w, base + h]];
        wallBox(g, 'trim', a, W.d, m - dw - .5, m - dw, 0, .6, base - .3, base + 2.7); wallBox(g, 'trim', a, W.d, m + dw, m + dw + .5, 0, .6, base - .3, base + 2.7);
        poly('trim', lancet(dw + .5, 2.7, 2.1), .14); poly('door', lancet(dw, 2.6, 1.6), .2); wallBox(g, 'dark', a, W.d, m - .03, m + .03, .2, .24, base, base + 3.6);
        for (const s of [-1, 1]) wallBox(g, 'copper', a, W.d, m + s * .22 - .03, m + s * .22 + .03, .2, .3, base + .9, base + 1.35);
        const rr = Math.min(1.7, rise * .26), rz = Math.min(eave + rise * .3, base + height - rr * 2.2), disc = (r, n = lo ? 14 : 28) => Array.from({length: n}, (_, k) => [m + r * Math.cos(2 * Math.PI * k / n), rz + r * Math.sin(2 * Math.PI * k / n)]);
        if (rz - rr > base + 5) { poly('trim', disc(rr + .28), .1); poly('stained', disc(rr), .14); if (!lo) for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4, c = Math.cos(t), s = Math.sin(t), w = .045; g.tri('trim', at(m - s * w, .19, rz + c * w), at(m + s * w, .19, rz - c * w), at(m + c * rr, .19, rz + s * rr)); } }
        for (let k = 0; k < 3; k++) wallBox(g, 'stone', a, W.d, m - dw - 1.2 + k * .2, m + dw + 1.2 - k * .2, 0, 1.3 - k * .38, base - .4, base + .14 + k * .15);
      }
    }
    // Bell tower at a front corner (estimated: the map does not say where a steeple stands).
    const w = Math.max(3.4, Math.min(5.6, S.b * .56)), side = hashId(id) % 2 ? 1 : -1, tc = [S.a - w / 2 + .4, side * (S.b - w / 2 + .4)], at = [S.c[0] + S.u[0] * tc[0] + S.v[0] * tc[1], S.c[1] + S.u[1] * tc[0] + S.v[1] * tc[1]];
    if (S.b < 4 || !insideRing(...at, ring)) return;
    const sq = (h, k = 0) => ccw([[-h, -h], [h, -h], [h, h], [-h, h]].map(([p, q]) => [at[0] + S.u[0] * p + S.v[0] * q, at[1] + S.u[1] * p + S.v[1] * q])), spire = w * 1.75, top = peak > base + height + 3 ? Math.max(base + height + .6, peak - spire * .4) : base + height + 2.2, belfry = Math.min(4, (top - base) * .24), T = sq(w / 2);
    T.forEach((a, k) => { const b = T[(k + 1) % 4]; wall(g, body, a, b, base - 3, () => top, [{u0: w / 2 - .75, u1: w / 2 + .75, z0: top - belfry - .3, z1: top - 1.7, rise: 1, pointed: true, depth: .5, fill: 'dark', cols: 1, rows: lo ? 1 : 7, bar: .16, frame: 'slate', surround: lo ? null : 'trim'}]); });
    for (const z of [base + (top - base) * .42, top - belfry - .9, top - .1]) g.prism('trim', sq(w / 2 + .16), z, z + .24);
    for (const c of T) g.prism('trim', circleRing([c[0], c[1]], .34, 6), top - .2, top + 1.1);
    const e = circleRing(at, w * .56, 8), tip = [...at, top + spire];
    g.cap('slate', sq(w / 2), top + .14, true); e.forEach((p, k) => { const q = e[(k + 1) % 8]; g.tri(pick(id, 'spire', ['slate', 'copper', 'slate']), [...p, top + .14], [...q, top + .14], tip, [[0, 0], [2, 0], [1, 6]]); });
    g.prism('metal', circleRing(at, .05, 5), top + spire - .3, top + spire + 1.3);
  },

  garage({g, id, ring, base, height, front, tags, lo}) {
    const said = Number(tags['building:levels']), n = Math.max(1, Math.min(12, Number.isInteger(said) && said > 0 && height / said > 2.2 && height / said < 4.5 ? said : Math.round(height / 3.15))), fh = (height - 1.05) / n;
    const edges = ring.map((a, i) => ({a, i, ...unit(a, ring[(i + 1) % ring.length])})), street = front ? edges.filter(e => e.L > 14 && e.n[0] * front[0] + e.n[1] * front[1] > .75).sort((p, q) => q.L - p.L)[0] : null;
    for (let k = 1; k <= n; k++) { const z = base + k * fh; g.cap('concrete', ring, z, true); g.cap('concrete', ring, z - .3, false); }
    g.cap('concrete', ring, base + .06, true);
    for (const e of edges) {
      if (e.L < .3) continue;
      for (let k = 0; k <= n; k++) {
        const z = base + k * fh, box = (u0, u1) => { wallBox(g, 'concrete', e.a, e.d, u0, u1, -.18, .04, z - (k ? .32 : 1.5), z + 1.05); if (!lo && k) { wallBox(g, 'trim', e.a, e.d, u0, u1, .04, .08, z + .9, z + 1.05); wallBox(g, 'dark', e.a, e.d, u0, u1, .04, .06, z - .06, z); } };
        if (!k && e === street) { box(0, e.L / 2 - 4); box(e.L / 2 + 4, e.L); } else box(0, e.L);
      }
      const bays = Math.max(1, Math.round(e.L / 8.4)); for (let k = 0; k <= bays; k++) { const u = Math.min(e.L - .3, Math.max(.3, e.L * k / bays)); wallBox(g, 'concrete', e.a, e.d, u - .3, u + .3, -.6, .1, base - 1.5, base + height - 1.05); }
    }
    const R = minRect(ring);
    for (let s = -R.a + 8; s < R.a - 4; s += 9) for (let t = -R.b + 7; t < R.b - 4; t += 10) { const p = [R.c[0] + R.u[0] * s + R.v[0] * t, R.c[1] + R.u[1] * s + R.v[1] * t]; if (insideRing(...p, ring)) { g.prism('concrete', circleRing(p, .38, 4), base, base + n * fh - .3, {top: false}); if (!lo) for (let k = 1; k <= n; k++) g.prism('light', circleRing([p[0] + R.u[0] * 4, p[1] + R.u[1] * 4], .5, 4), base + k * fh - .42, base + k * fh - .32, {top: false, bottom: true}); } }
    if (street) { // entrance and stair tower on the street side
      const {a, d, L} = street, z = base + 2.45, q = [a[0] + d[0] * .4, a[1] + d[1] * .4];
      wallBox(g, 'signBlue', a, d, L / 2 - 4, L / 2 + 4, .02, .3, z, z + .95); label(g, 'PARK', a, d, L / 2, z + .48, .33, 6, .62);
      wallBox(g, 'signRed', a, d, L / 2 - .08, L / 2 + .08, -3, -2.8, base, base + 1.1);
      const sw = Math.min(5.4, L * .2); wallBox(g, 'brickRed', q, d, 0, sw, -5, .5, base - 2, base + height + 2.3); wallBox(g, 'glass', q, d, sw * .3, sw * .7, .5, .56, base + 2.8, base + height + 1.2);
      for (let k = 1; k <= n; k++) wallBox(g, 'frame', q, d, sw * .28, sw * .72, .5, .62, base + 2.8 + (height - 1.6) * k / (n + .001) - .06, base + 2.8 + (height - 1.6) * k / (n + .001) + .06);
      wallBox(g, 'door', q, d, sw * .32, sw * .68, .5, .58, base, base + 2.3); wallBox(g, 'trim', q, d, -.1, sw + .1, -5.1, .6, base + height + 2.3, base + height + 2.55);
    }
  },

  // An open roof on columns. Pumps only where the map says fuel.
  canopy({g, id, ring, base, height, tags, columns}) {
    const h = Math.max(2.6, Math.min(height, 7)), fuel = tags.amenity === 'fuel' || /fuel|gas/.test(tags.description || ''), deep = fuel ? .95 : .35, z = base + h - deep, R = minRect(ring);
    g.prism(fuel ? 'white' : 'metal', ring, z, base + h, {bottom: true, topMat: 'roof'});
    if (fuel) g.prism(pick(id, 'brand', ['signRed', 'signGreen', 'signBlue']), offsetRing(ring, .05), z + .28, z + .72, {top: false});
    const place = (s, t) => [R.c[0] + R.u[0] * s + R.v[0] * t, R.c[1] + R.u[1] * s + R.v[1] * t], ns = Math.max(2, Math.round(R.a * 2 / 7.5)), rows = R.b * 2 > 9 ? [-R.b * .5, R.b * .5] : [0];
    for (let i = 0; i < ns; i++) for (const t of rows) {
      const s = -R.a + 2 * R.a * (i + .5) / ns, p = place(s, t); if (!insideRing(...p, ring)) continue;
      const c = circleRing(p, .2, 6); g.prism('white', c, base - 1, z, {top: false}); columns.push(c);
      g.prism('light', circleRing(place(s + 1.6, t), .32, 4), z - .06, z, {top: false, bottom: true});
      if (fuel) { const o = place(s - 1.8, t), P2 = [R.u[0], R.u[1]]; wallBox(g, 'concrete', o, P2, -.4, 4, -.5, .5, base, base + .16); for (const u of [.2, 2.9]) { wallBox(g, 'signRed', o, P2, u, u + .75, -.28, .28, base + .16, base + 1.75); wallBox(g, 'dark', o, P2, u + .1, u + .65, -.31, .31, base + 1.05, base + 1.5); } }
    }
  },

  // Strip malls, gas station shops and stand-alone restaurants: glazed street front, sign band, blank sides, roof units.
  shopbox({g, id, ring, base, height, front, family, lo, rooms}) {
    const top = base + Math.max(3.6, height), r = rngFor(id), body = pick(id, 'wall', family === 'restaurant' ? ['brickRed', 'stucco', 'brickBuff'] : ['stucco', 'brickBuff', 'block', 'brickRed']), shopH = Math.min(3, (top - base) * .58), hue = ['signRed', 'signBlue', 'signGreen'];
    let tenant = Math.floor(r() * TENANTS.length);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], W = unit(a, b); if (W.L < .05) return;
      const street = front && W.L > 4 && W.n[0] * front[0] + W.n[1] * front[1] > .75, n = street ? Math.max(1, Math.round(W.L / 5.6)) : 0, bw = W.L / (n || 1), z = base + shopH;
      const doors = !street && W.L > 9 ? evenly(W.L, 11, 1.4).map(c => ({u0: c - .5, u1: c + .5, z0: base + .02, z1: base + 2.1, depth: .1, fill: 'door'})) : [];
      wall(g, body, a, b, base - 3, () => top, street ? Array.from({length: n}, (_, k) => ({u0: k * bw + .38, u1: (k + 1) * bw - .38, z0: base + .32, z1: z, depth: .42, fill: rooms ? null : 'glass', cols: Math.max(2, Math.round(bw / 1.5)), rows: lo ? 1 : 2})) : doors);
      if (rooms) for (let k = 0; k < n; k++) { const at = u => [a[0] + W.d[0] * u - W.n[0] * .42, a[1] + W.d[1] * u - W.n[1] * .42]; rooms.push({a: at(k * bw + .38), b: at((k + 1) * bw - .38), lo: base + .32, hi: z, id: `${id}:${i}:${Math.floor(k / 2)}`}); }
      wallBox(g, 'trim', a, W.d, -.05, W.L + .05, -.25, .07, top - .02, top + .14);
      if (!street) { if (!lo) for (const u of evenly(W.L, 12, .4)) { wallBox(g, 'metal', a, W.d, u - .06, u + .06, 0, .12, base, top - .3); wallBox(g, 'metal', a, W.d, u - .18, u + .18, 0, .2, top - .55, top - .25); } return; }
      wallBox(g, 'metal', a, W.d, 0, W.L, 0, family === 'strip_mall' ? 1.9 : .8, z + .1, z + .34); wallBox(g, 'light', a, W.d, .3, W.L - .3, .3, .5, z + .07, z + .1);
      if (family === 'strip_mall') for (let k = 0; k <= n; k++) { const u = Math.min(W.L - .15, Math.max(.15, k * bw)); wallBox(g, 'trim', a, W.d, u - .15, u + .15, 1.45, 1.75, base - .5, z + .1); }
      const units = family === 'strip_mall' ? Math.max(1, Math.round(W.L / 11)) : 1, uw = W.L / units;
      for (let k = 0; k < units; k++) {
        const c = (k + .5) * uw, w = Math.min(uw * .74, 8), s0 = z + .5, s1 = Math.min(top + .5, s0 + Math.max(.8, Math.min(1.5, top - s0)));
        if (units === 1 || k % 3 === hashId(id) % 3) { wallBox(g, body, a, W.d, c - uw * .46, c + uw * .46, -.3, .12, top - .1, top + 1); wallBox(g, 'trim', a, W.d, c - uw * .47, c + uw * .47, -.34, .17, top + 1, top + 1.14); }
        wallBox(g, hue[(tenant + k) % 3], a, W.d, c - w / 2, c + w / 2, .02, .16, s0, s1); if (!lo) label(g, family === 'gas_station' ? 'MART' : TENANTS[(tenant + k) % TENANTS.length], a, W.d, c, (s0 + s1) / 2, .18, w * .86, (s1 - s0) * .5);
        const dc = Math.floor((k + .5) * uw / bw) * bw + bw / 2; if (rooms) for (const [u0, u1, z0, z1] of [[-.62, -.5, 0, 2.35], [.5, .62, 0, 2.35], [-.62, .62, 2.25, 2.35], [-.05, .05, 0, 2.3], [-.6, .6, 0, .25]]) wallBox(g, 'frame', a, W.d, dc + u0, dc + u1, -.42, -.3, base + z0, base + z1); else wallBox(g, 'frame', a, W.d, dc - .62, dc + .62, -.42, -.3, base, base + 2.35); for (const s of [-1, 1]) { if (!rooms) wallBox(g, 'glass', a, W.d, dc + s * .29 - .24, dc + s * .29 + .24, -.31, -.28, base + .25, base + 2.2); wallBox(g, 'metal', a, W.d, dc + s * .07 - .02, dc + s * .07 + .02, -.29, -.2, base + .9, base + 1.3); }
      }
    });
    g.cap('roof', ring, top - .35, true);
    if (!lo) { const R = minRect(ring), unitMesh = hvacModule(), count = Math.min(5, Math.floor(Math.abs(ringArea(ring)) / 180)); for (let k = 0; k < count; k++) { const s = (r() - .5) * R.a * 1.5, t = (r() - .5) * R.b, p = [R.c[0] + R.u[0] * s + R.v[0] * t, R.c[1] + R.u[1] * s + R.v[1] * t]; if (insideRing(...p, offsetRing(ring, -2.2))) g.append(rename(unitMesh), placement(p[0], p[1], top - .33, R.u[0], R.u[1])); } }
  },

  barn({g, id, ring, base, height, front, lo}) {
    const R = minRect(ring), half = Math.min(R.a, R.b), rise = Math.min(height * .55, half * 1.1), eave = base + height - rise, S = pitched(ring, front, [[0, rise], [.62, rise * .62], [1, 0]]), body = pick(id, 'wall', ['wood', 'wood', 'white', 'block']);
    pitchedWalls(g, body, ring, base, eave, S, (a, b, W) => W.L > 6 && Math.abs(W.n[0] * S.u[0] + W.n[1] * S.u[1]) < .3 ? evenly(W.L, 4, 1).map(c => ({u0: c - .4, u1: c + .4, z0: base + 1.3, z1: base + 2.1, depth: .12, frame: 'white', cols: lo ? 1 : 2, rows: lo ? 1 : 2})) : []);
    pitchedRoof(g, 'metal', ring, eave, S, .45);
    ring.forEach((a, i) => { // a pair of sliding doors with crossed braces on each gable end
      const W = unit(a, ring[(i + 1) % ring.length]); if (W.L < 6 || Math.abs(W.n[0] * S.u[0] + W.n[1] * S.u[1]) < .85) return;
      const w = Math.min(4.4, W.L * .4), h = Math.min(3.8, eave - base - .2), m = W.L / 2; wallBox(g, body, a, W.d, m - w / 2, m + w / 2, .02, .1, base, base + h);
      for (const [u0, u1, z0, z1] of [[m - w / 2 - .1, m + w / 2 + .1, h - .16, h + .06], [m - w / 2, m - w / 2 + .16, 0, h], [m + w / 2 - .16, m + w / 2, 0, h], [m - .08, m + .08, 0, h], [m - w / 2, m + w / 2, h * .5 - .08, h * .5 + .08]]) wallBox(g, 'white', a, W.d, u0, u1, .1, .16, base + z0, base + z1);
      wallBox(g, 'dark', a, W.d, m - .6, m + .6, .02, .08, eave + rise * .2, eave + rise * .2 + 1.2);
    });
  },
};
function rename(m) { const out = new MeshBuilder(); out.parts = new Map([...m.parts].map(([k, v]) => [FORM_PALETTE[k] ? k : 'metal', v])); return out; }
function label(g, text, a, d, u, z, out, width, height) { const s = new MeshBuilder(); signLetters(s, text, 0, 0, 0, width, height); g.append(s, placement(a[0] + d[0] * u + d[1] * out, a[1] + d[1] * u - d[0] * out, z, d[0], d[1])); }

// Entrances added to painted buildings, on the wall that faces the street. room = free metres in front of that wall.
export function entrance(g, kind, {id, a, b, base, top, room = 2, lo = false}) {
  const W = unit(a, b), m = W.L / 2; if (W.L < 6) return false;
  const box = (mat, u0, u1, o0, o1, z0, z1) => wallBox(g, mat, a, W.d, u0, u1, o0, o1, base + z0, base + z1);
  const doors = (c, w, h, mat = 'glass') => { box('frame', c - w / 2 - .12, c + w / 2 + .12, .02, .16, 0, h + .14); const n = Math.max(2, Math.round(w / 1)); for (let k = 0; k < n; k++) { const u0 = c - w / 2 + w * k / n; box(mat, u0 + .06, u0 + w / n - .06, .16, .19, .16, h); box('metal', u0 + (k % 2 ? .12 : w / n - .16), u0 + (k % 2 ? .16 : w / n - .12), .19, .27, .9, 1.35); } };
  const reach = Math.min(room, 2.6);
  if (kind === 'docks') {
    for (const c of evenly(W.L, 6.5, 2).slice(0, 5)) { box('concrete', c - 1.75, c + 1.75, .01, .2, 0, 3.9); box('metal', c - 1.45, c + 1.45, .2, .26, 1.05, 3.7); if (!lo) for (let z = 1.3; z < 3.6; z += .3) box('dark', c - 1.45, c + 1.45, .26, .28, z, z + .03); for (const s of [-1, 1]) box('dark', c + s * 1.05 - .16, c + s * 1.05 + .16, .2, .42, .55, .95); }
  } else if (kind === 'lobby') {
    const w = Math.min(7, W.L * .4); doors(m, w * .62, 2.7); box('dark', m - w / 2, m + w / 2, .02, Math.max(.6, Math.min(reach, 1.9)), 3.2, 3.5); box('light', m - w / 2 + .2, m + w / 2 - .2, .2, .5, 3.17, 3.2); for (const s of [-1, 1]) box('stone', m + s * w / 2 - .3, m + s * w / 2 + .3, .02, .3, 0, 3.5);
  } else if (kind === 'canopy') {
    box('brickBuff', m - 4, m + 4, .01, .35, 0, Math.min(5, top - base - .4)); box('glass', m - 3, m + 3, .35, .4, .2, 3.9); doors(m, 3.6, 2.4); for (let k = 0; k <= 4; k++) box('frame', m - 3 + k * 1.5 - .05, m - 3 + k * 1.5 + .05, .4, .46, .2, 3.9);
    box('concrete', m - 4.2, m + 4.2, .3, .3 + reach, 2.95, 3.2); for (const s of [-1, 1]) box('metal', m + s * 3.8 - .09, m + s * 3.8 + .09, .1 + reach, .28 + reach, -.3, 2.95); if (!lo) label(g, 'SCHOOL', a, W.d, m, base + 4.4, .37, 5, .55);
  } else if (kind === 'portecochere') {
    const w = Math.min(12, W.L * .5); box('glass', m - w / 2, m + w / 2, .02, .1, .1, 3.7); for (let u = m - w / 2; u <= m + w / 2 + .01; u += w / 6) box('white', u - .06, u + .06, .1, .16, .1, 3.7); doors(m, 3.4, 2.5); box('white', m - w / 2 - .4, m + w / 2 + .4, 0, reach, 3.9, 4.5); box('signRed', m - 3.2, m + 3.2, reach, reach + .1, 3.95, 4.45); if (!lo) label(g, 'EMERGENCY', a, W.d, m, base + 4.2, reach + .12, 5.4, .3);
    for (const s of [-1, 1]) if (reach > 1.2) box('white', m + s * w * .44 - .22, m + s * w * .44 + .22, reach - .6, reach - .16, -.4, 3.9);
  } else if (kind === 'portico') {
    const w = Math.min(13, W.L * .55), h = Math.min(8.5, (top - base) * .72), n = 4 + (w > 9 ? 2 : 0), deep = Math.max(.7, reach), col = Math.max(.24, h * .052);
    for (let k = 0; k < 4; k++) box('stone', m - w / 2 - .5 + k * .12, m + w / 2 + .5 - k * .12, 0, deep + .75 - k * .25, -.6, .14 + k * .14);
    doors(m, 2.6, 3, 'door'); box('trim', m - 1.75, m + 1.75, .02, .3, 3.3, 3.7);
    for (let k = 0; k < n; k++) { const u = m - w / 2 + .5 + (w - 1) * k / (n - 1), c = [a[0] + W.d[0] * u + W.n[0] * (deep - .4), a[1] + W.d[1] * u + W.n[1] * (deep - .4)]; g.prism('trim', circleRing(c, col, lo ? 8 : 14), base + .9, base + h - .35, {top: false}); g.prism('trim', circleRing(c, col * 1.4, 4), base + .5, base + .9); g.prism('trim', circleRing(c, col * 1.45, 4), base + h - .35, base + h); }
    box('trim', m - w / 2 - .2, m + w / 2 + .2, 0, deep, h, h + .8); box('stone', m - w / 2 - .35, m + w / 2 + .35, 0, deep + .15, h + .8, h + 1);
    const F = (u, out, z) => [a[0] + W.d[0] * u + W.n[0] * out, a[1] + W.d[1] * u + W.n[1] * out, base + z], L = m - w / 2 - .3, Rr = m + w / 2 + .3, z0 = h + 1, z1 = h + 1 + w * .13; // pediment
    g.tri('trim', F(L, deep, z0), F(Rr, deep, z0), F(m, deep, z1)); for (const [p, q] of [[F(m, 0, z1), F(m, deep, z1)]]) { g.tri('slate', F(L, 0, z0), F(L, deep, z0), q); g.tri('slate', F(L, 0, z0), q, p); g.tri('slate', F(Rr, deep, z0), F(Rr, 0, z0), p); g.tri('slate', F(Rr, deep, z0), p, q); }
  } else if (kind === 'boarded') {
    box('trim', m - 1, m + 1, .02, .16, 0, 2.7); box('stucco', m - .8, m + .8, .16, .2, 0, 2.5); if (!lo) for (const z of [.6, 1.4]) box('door', m - .95, m + .95, .2, .24, z, z + .16);
  } else return false;
  return true;
}

/** Build one form. rooms: true = leave shop windows open and return them as `rooms`. Returns {mesh, solids, rooms} or null when this footprint does not suit it (the caller keeps its box).
 *  solids: rings to collide with, null for the whole footprint. */
export function buildForm(form, {id, ring, base, height, peak = 0, front = null, tags = {}, family = null, lo = false, rooms = false}) {
  const make = FORMS[form], clean = make && ring?.length >= 3 ? simplify(ccw(ring), .3) : null;
  if (!clean || !(height > 2) || ![base, height, ...clean.flat()].every(Number.isFinite) || Math.abs(ringArea(clean)) < 12) return null;
  const R = minRect(clean), fill = Math.abs(ringArea(clean)) / (4 * R.a * R.b);
  if ((form === 'church' || form === 'barn') && (fill < .5 || Math.min(R.a, R.b) < 2.5)) return null; // a pitched roof over a courtyard plan would be nonsense
  const g = new MeshBuilder(), columns = [], open = rooms ? [] : null;
  make({g, id, ring: clean, base, height, peak, front, tags, family, lo, columns, rooms: open});
  return g.parts.size ? {mesh: g, solids: form === 'canopy' ? columns : null, rooms: open || []} : null;
}
