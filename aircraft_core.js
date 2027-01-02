// Aircraft shapes (pure geometry, no three.js). Each type is a set of proportions taken from the published three-view
// dimensions of the real aircraft it is based on (flight_core.mjs TYPES has span and length); details are estimates.
// Body axes: x forward, y left, z up, metres from the centre of mass; the wheels stand at z = -h.
import {TYPES} from './flight_core.js?v=5abae64f22';
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;

// fus: half width w, half height hh, centre height zc; noseLen/tailLen as shares of the length; up = how far the tail cone rises.
// wing: z of the root, root/tip chord, sweep of the leading edge, dihedral, let = winglet height, x25 = where the quarter chord sits.
export const LOOKS = {
  skylark: {fus: {w: .52, hh: .62, zc: .12, nose: .2, tail: .55, up: .32, box: .7}, wing: {z: .86, root: 1.63, tip: 1.13, sweep: .5, dih: 1.7, kink: .5}, tail: {span: 3.4, root: 1.35, tip: .85, sweep: 6, z: .28, fin: 1.45, finRoot: 1.5, finTip: .75, finSweep: 38}, prop: {r: .95, blades: 2}, strut: true, windows: 0, high: true},
  comet: {fus: {w: .4, hh: .5, zc: .02, nose: .14, tail: .6, up: .1, box: .35}, wing: {z: -.18, root: 1.85, tip: .85, sweep: 3, dih: 0, kink: .5}, tail: {span: 3.2, root: 1.1, tip: .75, sweep: 8, z: .1, fin: 1.25, finRoot: 1.25, finTip: .7, finSweep: 18}, prop: {r: 1, blades: 3}, bubble: [-.35, 1.15, .36, .78], windows: 0},
  warbird: {fus: {w: .5, hh: .72, zc: .12, nose: .2, tail: .6, up: .25, box: .25}, wing: {z: -.35, root: 2.7, tip: 1.28, sweep: 3.5, dih: 5, kink: .3}, tail: {span: 4, root: 1.35, tip: .8, sweep: 7, z: .3, fin: 1.6, finRoot: 1.7, finTip: .75, finSweep: 26}, prop: {r: 1.7, blades: 4}, bubble: [-.35, 1.25, .37, 1.08], scoop: true, windows: 0},
  regent: {fus: {w: .74, hh: .82, zc: .35, nose: .23, tail: .4, up: .45}, wing: {z: -.3, root: 2.2, tip: .9, sweep: 3, dih: 6, kink: .35, let: .6}, tail: {span: 5.61, root: 1.6, tip: .95, sweep: 18, z: 'top', fin: 2.35, finRoot: 2.9, finTip: 1.7, finSweep: 36}, eng: {at: 'wingprop', y: 2.62, len: 3.9, r: .48}, prop: {r: 1.33, blades: 4}, windows: 7, winR: .17, cock: .86},
  envoy: {fus: {w: .81, hh: .86, zc: .22, nose: .24, tail: .36, up: .42}, wing: {z: -.62, root: 3.1, tip: 1, sweep: 14, dih: 3, kink: .3, let: .25}, tail: {span: 5.8, root: 1.7, tip: .85, sweep: 24, z: 'top', fin: 2.3, finRoot: 3.2, finTip: 1.75, finSweep: 45}, eng: {at: 'rear', x: -.22, y: 1.38, z: .55, len: 2.7, r: .47}, windows: 6, winR: .2, cock: .86},
  shuttle145: {nx: .527, fus: {w: 1.14, hh: 1.14, zc: .25, nose: .14, tail: .2, up: .5}, wing: {z: -.75, root: 4.3, tip: 1.25, sweep: 24, dih: 5, kink: .36}, tail: {span: 7.55, root: 2.1, tip: 1.2, sweep: 22, z: 'top', fin: 3.4, finRoot: 4.2, finTip: 2.7, finSweep: 40}, eng: {at: 'rear', x: -.3, y: 1.95, z: .45, len: 4.2, r: .72}, windows: 17, winR: .16, cock: .9},
  commuter900: {nx: .53, fus: {w: 1.35, hh: 1.35, zc: .22, nose: .12, tail: .2, up: .55}, wing: {z: -.95, root: 5.3, tip: 1.35, sweep: 28, dih: 3, kink: .33, let: 1.25}, tail: {span: 8.55, root: 2.7, tip: 1.6, sweep: 31, z: 'top', fin: 3.75, finRoot: 4.6, finTip: 3.1, finSweep: 41}, eng: {at: 'rear', x: -.29, y: 2.25, z: .5, len: 4.4, r: .82}, windows: 22, winR: .17, cock: .9},
  regional175: {fus: {w: 1.5, hh: 1.68, zc: .35, nose: .16, tail: .28, up: .75}, wing: {z: -.95, root: 5.7, tip: 1.6, sweep: 26, dih: 5, kink: .35, let: 1.5}, tail: {span: 10, root: 3.3, tip: 1.5, sweep: 33, z: .75, fin: 4.9, finRoot: 4.8, finTip: 1.75, finSweep: 40}, eng: {at: 'wing', y: 4.1, len: 3.7, r: .82}, windows: 19, winR: .19, cock: .9},
  narrow320: {fus: {w: 1.98, hh: 2.07, zc: .35, nose: .15, tail: .3, up: .85}, wing: {z: -1.05, root: 7.1, tip: 1.65, sweep: 27.5, dih: 5, kink: .37, let: 2.3}, tail: {span: 12.45, root: 4.1, tip: 1.6, sweep: 32, z: .9, fin: 5.9, finRoot: 6, finTip: 2.1, finSweep: 41}, eng: {at: 'wing', y: 5.75, len: 4.6, r: 1.13}, windows: 30, winR: .18, cock: .88},
  narrow738: {fus: {w: 1.88, hh: 2, zc: .3, nose: .14, tail: .3, up: .95}, wing: {z: -1.05, root: 7.8, tip: 1.6, sweep: 28.5, dih: 6, kink: .34, let: 2.4}, tail: {span: 14.35, root: 4.4, tip: 1.5, sweep: 35, z: .95, fin: 6.1, finRoot: 6.6, finTip: 1.95, finSweep: 40, fillet: true}, eng: {at: 'wing', y: 4.83, len: 4.4, r: 1.05, flat: true}, windows: 32, winR: .17, cock: .86},
  freighter757: {fus: {w: 1.88, hh: 2.02, zc: .3, nose: .12, tail: .27, up: .9}, wing: {z: -1.05, root: 8.8, tip: 1.75, sweep: 28, dih: 5, kink: .35}, tail: {span: 15.2, root: 4.9, tip: 1.75, sweep: 33, z: .9, fin: 7.4, finRoot: 7, finTip: 2.5, finSweep: 42}, eng: {at: 'wing', y: 6.5, len: 5.6, r: 1.32}, windows: 0, winR: .17, cock: .86},
};

// Light aircraft hulls are drawn through measured-by-eye stations: [x, half width, top z, bottom z].
const STA = {
  skylark: [[3.74, .1, .06, -.2], [3.62, .36, .2, -.4], [3.1, .47, .28, -.5], [2.2, .52, .33, -.55], [1.4, .54, .38, -.58], [1.0, .55, .66, -.59], [.6, .56, .9, -.6], [-.1, .56, .94, -.6], [-.75, .54, .92, -.58], [-1.3, .47, .74, -.52], [-1.9, .37, .54, -.42], [-3, .22, .42, -.16], [-4.3, .05, .34, .12]],
  comet: [[3.14, .12, .1, -.14], [3.04, .36, .24, -.34], [2.5, .44, .34, -.5], [1.6, .45, .4, -.56], [.8, .44, .43, -.56], [-.6, .4, .42, -.52], [-1.7, .3, .36, -.4], [-2.8, .16, .25, -.18], [-3.6, .05, .16, -.02]],
  warbird: [[4.46, .3, .3, -.3], [4.2, .4, .42, -.46], [3.2, .46, .56, -.62], [2, .48, .64, -.68], [1, .48, .66, -.72], [-.6, .46, .64, -.74], [-1.6, .4, .58, -.66], [-3, .27, .5, -.36], [-4.6, .12, .42, -.02], [-5.1, .04, .38, .14]],
};
const noseX = type => TYPES[type].len * (LOOKS[type].nx || .46), tailX = type => noseX(type) - TYPES[type].len * .96;
export {noseX, tailX};
const smoothstep = t => t * t * (3 - 2 * t);
export class Mesh { constructor() { this.p = []; this.uv = []; this.i = []; }
  v(x, y, z, u = 0, w = 0) { this.p.push(x, y, z); this.uv.push(u, w); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  grid(rows, closed = false) { for (let r = 1; r < rows.length; r++) for (let k = 0; k < rows[r].length - (closed ? 0 : 1); k++) { const m = (k + 1) % rows[r].length; this.quad(rows[r - 1][k], rows[r - 1][m], rows[r][m], rows[r][k]); } }
}
// Cross section of the fuselage at t (0 nose tip, 1 tail tip).
export function section(type, t) {
  const L = LOOKS[type], f = L.fus, len = TYPES[type].len, x = noseX(type) - t * len * .98, table = STA[type];
  if (table) { let i = 1; while (i < table.length - 1 && table[i][0] > x) i++; const a = table[i - 1], b = table[i], k = clamp((a[0] - x) / (a[0] - b[0]), 0, 1), q = i === 1 ? Math.sqrt(k) : k, v = j => mix(a[j], b[j], q); return {x, w: v(1), hh: (v(2) - v(3)) / 2, z: (v(2) + v(3)) / 2}; }
  const n = clamp(t / f.nose, 0, 1), q = clamp((t - 1 + f.tail) / f.tail, 0, 1), nose = Math.pow(1 - (1 - n) ** 2.1, .54), w = f.w * nose * (1 - .93 * q ** 1.55), hh = f.hh * nose * (1 - .9 * q ** 1.7);
  return {x, w, hh, z: f.zc - (1 - n) ** 1.7 * f.hh * .26 + q ** 1.35 * f.hh * f.up};
}
const power = type => { const f = LOOKS[type].fus; return f.box ? mix(1, .55, f.box) : 1; };
// Where a height above the ground plane of the body lies on the hull texture: 0 top, .25 side, .5 belly.
export function hullV(type, t, z) { const s = section(type, t), k = clamp((z - s.z) / Math.max(.01, s.hh), -1, 1); return Math.acos(Math.sign(k) * Math.abs(k) ** (1 / power(type))) / (2 * Math.PI); }
export function fuselage(type, rings = 40, sides = 24) {
  const f = LOOKS[type].fus, m = new Mesh(), rows = [], e = power(type), table = STA[type];
  for (let r = 0; r <= rings; r++) { const u0 = r / rings, t = table ? u0 < .15 ? u0 * .5 : .075 + (u0 - .15) / .85 * .925 : u0 < .3 ? (u0 / .3) ** 1.6 * f.nose : u0 < .5 ? mix(f.nose, 1 - f.tail, (u0 - .3) / .2) : mix(1 - f.tail, 1, (u0 - .5) / .5), s = section(type, t), row = [];
    for (let k = 0; k <= sides; k++) { const a = k / sides * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a), pw = v => Math.sign(v) * Math.abs(v) ** e; row.push(m.v(s.x, pw(n) * s.w, s.z + pw(c) * s.hh, t, k / sides)); } rows.push(row); } // k 0 = top, a quarter = left side
  m.grid(rows); return m;
}
const AIR = [[0, 0], [.012, .29], [.05, .58], [.14, .86], [.3, 1], [.5, .87], [.74, .5], [1, .015]]; // half thickness along the chord
// A lifting surface between two stations. st = {x (leading edge), y, z, c (chord)}, from..to = share of the chord drawn.
function panel(m, stations, thick, from = 0, to = 1, vertical = false) {
  const chord = [[from, thickAt(from)]]; for (const [u, h] of AIR) if (u > from + .001 && u < to - .001) chord.push([u, h]); chord.push([to, thickAt(to)]);
  const rows = stations.map((s, si) => { const row = [], h = s.c * thick, up = chord.map(([u, k]) => [u, k * h / 2 * 1.12]), dn = chord.map(([u, k]) => [u, -k * h / 2 * .82]).reverse(); for (const [u, d] of [...up, ...dn]) row.push(vertical ? m.v(s.x - u * s.c, s.y + d, s.z, u, si / Math.max(1, stations.length - 1)) : m.v(s.x - u * s.c, s.y, s.z + d, u, si / Math.max(1, stations.length - 1))); return row; });
  m.grid(rows, true); for (const row of [rows[0], rows.at(-1)]) { const n = row.length / 2; for (let k = 0; k < n - 1; k++) m.quad(row[k], row[k + 1], row[row.length - 2 - k], row[row.length - 1 - k]); } return m;
}
function thickAt(u) { for (let i = 1; i < AIR.length; i++) if (u <= AIR[i][0]) return mix(AIR[i - 1][1], AIR[i][1], (u - AIR[i - 1][0]) / (AIR[i][0] - AIR[i - 1][0])); return .015; }

export function wingAt(type) { // station function along the half span, t 0 (centreline) .. 1 (tip)
  const T = TYPES[type], w = LOOKS[type].wing, half = T.b / 2, tan = Math.tan(w.sweep * RAD), dih = Math.tan(w.dih * RAD), kc = mix(w.root, w.tip, w.kink * 1.18);
  const chord = t => t < w.kink ? mix(w.root, kc, t / w.kink) : mix(kc, w.tip, (t - w.kink) / (1 - w.kink)), mac = .42, x0 = .25 * chord(mac) + mac * half * tan + (w.x || 0) + (T.tail ? .35 * 0 + T.main[0] * .25 : 0);
  return (t, side = 1) => ({x: x0 - t * half * tan, y: side * t * half, z: w.z + t * half * dih, c: chord(t)});
}
const HINGE = .73;
export function wings(type, side, low = false) { // {fixed, parts: [{name, mesh, a, b}]}: parts turn about the line a → b
  const L = LOOKS[type], w = L.wing, at = wingAt(type), fixed = new Mesh(), parts = [], th = TYPES[type].mass > 10000 ? .125 : .14, root = L.high ? 0 : .02;
  const ts = low ? [root, w.kink, 1] : [root, .12, w.kink, .6, .8, .97, 1]; panel(fixed, ts.map(t => at(t, side)), th, 0, low ? 1 : HINGE); if (low) { winglet(fixed, L, at, side); return {fixed, parts}; }
  panel(fixed, [.965, 1].map(t => at(t, side)), th, HINGE, 1);
  const add = (name, a, b, from = HINGE) => { const m = new Mesh(), A = at(a, side), B = at(b, side), pt = s => [s.x - from * s.c, s.y, s.z]; const o = pt(A); panel(m, [A, B].map(s => ({x: s.x - o[0], y: s.y - o[1], z: s.z - o[2], c: s.c})), th, from, 1); parts.push({name, mesh: m, a: o, b: pt(B), side}); };
  const inner = L.high || !L.fus.box ? .12 : .1; add('flap', inner, w.kink); add('flap', w.kink + .008, .7); add('aileron', .71, .96); winglet(fixed, L, at, side);
  if (TYPES[type].kind === 'jet') { const m = new Mesh(), A = at(.2, side), B = at(.62, side), from = .58, o = [A.x - from * A.c, A.y, A.z + A.c * th * .42]; const q = [A, B].flatMap(s => { const z = s.z + s.c * th * .40 - o[2]; return [m.v(s.x - from * s.c - o[0], s.y - o[1], z + .02), m.v(s.x - .7 * s.c - o[0], s.y - o[1], z - s.c * .017)]; }); m.quad(q[0], q[1], q[3], q[2]); m.quad(q[2], q[3], q[1], q[0]); parts.push({name: 'spoiler', mesh: m, a: o, b: [B.x - from * B.c, B.y, B.z + B.c * th * .42], side}); }
  return {fixed, parts};
}
function winglet(m, L, at, side) { const h = L.wing.let; if (!h) return; const s = at(1, side); const st = [0, .25, .6, 1].map(t => ({x: s.x - h * t * .75 - (t > 0 ? .05 : 0), y: s.y + side * (h * .28 * t ** .6), z: s.z + h * t ** 1.3, c: mix(s.c, s.c * .38, t)})); const rows = st.map(q => AIR.map(([u]) => m.v(q.x - u * q.c, q.y, q.z, u, 0))); m.grid(rows); const back = st.map(q => AIR.map(([u]) => m.v(q.x - u * q.c, q.y - side * .05, q.z, u, 0)).reverse()); m.grid(back); }
export function tailplane(type, side, low = false) {
  const L = LOOKS[type], T = TYPES[type], t = L.tail, half = t.span / 2, fx = finAt(type), z = t.z === 'top' ? fx.top - t.root * .03 : L.fus.zc + t.z, tan = Math.tan(t.sweep * RAD), xTE = t.z === 'top' ? fx.tipLE - t.root * .08 : tailX(type) + t.root + T.len * .02;
  const S = [0, 1].map(k => ({x: xTE - k * half * tan, y: side * k * half, z: z + (t.z === 'top' ? -.02 : k * half * .1), c: mix(t.root, t.tip, k)})), fixed = new Mesh(), parts = []; panel(fixed, S, .1, 0, low ? 1 : .68);
  if (!low) { const m = new Mesh(), P = S.map((s, k) => k ? s : {...s, y: side * half * .1, x: s.x - half * .1 * tan}), pt = s => [s.x - .68 * s.c, s.y, s.z], o = pt(P[0]); panel(m, P.map(s => ({x: s.x - o[0], y: s.y - o[1], z: s.z - o[2], c: s.c})), .1, .68, 1); parts.push({name: 'elevator', mesh: m, a: o, b: pt(P[1]), side}); } return {fixed, parts};
}
export function finAt(type) { const L = LOOKS[type], T = TYPES[type], t = L.tail, tan = Math.tan(t.finSweep * RAD), s = section(type, 1 - L.fus.tail * .42), base = s.z + s.hh * .55, rootLE = tailX(type) + t.finRoot + (t.z === 'top' ? T.len * .035 : T.len * .02); return {rootLE, tipLE: rootLE - t.fin * tan, base, top: base + t.fin}; }
export function fin(type, low = false) { const L = LOOKS[type], t = L.tail, f = finAt(type), S = [{x: f.rootLE + .35 * t.fin * .3, z: f.base - .3 * L.fus.hh, c: t.finRoot * 1.05}, {x: f.rootLE - t.fin * .06, z: f.base + t.fin * .08, c: t.finRoot * .97}, {x: f.tipLE, z: f.top, c: t.finTip}].map(s => ({...s, y: 0})), fixed = new Mesh(), parts = []; panel(fixed, S, .1, 0, low ? 1 : .7, true);
  for (let i = 0; i < fixed.p.length; i += 3) { fixed.uv[i / 3 * 2] = (f.rootLE - fixed.p[i]) / (t.finRoot + t.fin); fixed.uv[i / 3 * 2 + 1] = (fixed.p[i + 2] - f.base) / t.fin; }
  if (!low) { const m = new Mesh(), P = [S[1], S[2]].map((s, k) => k ? {...s, z: s.z - t.fin * .05} : s), pt = s => [s.x - .7 * s.c, 0, s.z], o = pt(P[0]); panel(m, P.map(s => ({x: s.x - o[0], y: 0, z: s.z - o[2], c: s.c})), .1, .7, 1, true); for (let i = 0; i < m.p.length; i += 3) { m.uv[i / 3 * 2] = (f.rootLE - m.p[i] - o[0]) / (t.finRoot + t.fin); m.uv[i / 3 * 2 + 1] = (m.p[i + 2] + o[2] - f.base) / t.fin; } parts.push({name: 'rudder', mesh: m, a: o, b: pt(P[1]), side: 1}); } return {fixed, parts}; }
// Lathe along x: profile [[x, r], ...]. squash flattens the bottom (the 737's nacelles).
export function lathe(m, cx, cy, cz, profile, sides = 18, squash = 1) { const rows = profile.map(([x, r]) => Array.from({length: sides + 1}, (_, k) => { const a = k / sides * 2 * Math.PI, z = Math.cos(a) * r; return m.v(cx + x, cy + Math.sin(a) * r, cz + (z < 0 ? z * squash : z), k / sides, x); })); m.grid(rows); return m; }
export function engines(type) { // [{x, y, z, r, len, kind}] with x at the intake lip
  const L = LOOKS[type], T = TYPES[type], e = L.eng; if (!e) return []; const at = wingAt(type); return [1, -1].map(side => { if (e.at === 'rear') return {x: T.len * (e.x + (L.nx || .46) - .46) + e.len * .5, y: side * e.y, z: L.fus.zc + e.z, r: e.r, len: e.len, side, kind: 'rear'}; const s = at(e.y / (T.b / 2), side); return e.at === 'wingprop' ? {x: s.x + e.len * .42, y: side * e.y, z: s.z + .1, r: e.r, len: e.len, side, kind: 'prop'} : {x: s.x + e.len * .62, y: side * e.y, z: s.z - e.r * 1.02, r: e.r, len: e.len, side, kind: 'wing', flat: e.flat}; });
}
export const eyePoint = type => { const L = LOOKS[type]; if (type === 'skylark') return [.32, .24, .62]; if (L.bubble) return [L.bubble[0] - .2, 0, L.bubble[3] - .1]; const s = section(type, L.fus.nose * .6); return [s.x - .3, .42 * Math.min(1, L.fus.w), s.z + s.hh * .5]; };
