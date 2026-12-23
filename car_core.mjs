// Modern car bodies, built from numbers (pure geometry, no three.js, runs in node: tests/test_cars.mjs).
//
// What is measured and what is estimated:
// - The mix of body types and the colours come from New York State DMV registrations for Monroe County
//   (data.ny.gov dataset w4pv-hbkt, model year 2014 and newer, queried December 23, 2026): see DMV below.
// - The dataset has no model names, so the split of "suburban" registrations into crossovers, three-row SUVs,
//   wagons and minivans is an estimate from the makes.
// - Sizes are rounded published dimensions of the classes those makes sell (length, width, height, wheelbase,
//   tyre size). Shapes are our own generic designs: no make's grille, lamp signature, badge or name is copied.
//
// Frame: x across (+x is the car's left), y up from the road, z forward, metres, origin under the middle.
// A body is two "walls" swept round a rounded plan outline: the lower body (bumpers, wings, doors, wheel
// arches) and the cabin (windscreen, side glass, pillars), each closed by a crowned top.

export const DMV = {
  dataset: 'https://data.ny.gov/resource/w4pv-hbkt', queried: '2026-12-23', where: "county MONROE, record_type VEH, model_year >= 2014",
  body: {suburban: 256563, sedan: 79528, pickup: 49477, van: 12231, coupe: 3828}, // passenger + commercial classes
  color: {grey: 114063, black: 82331, white: 76325, blue: 47306, red: 32157, green: 9178, brown: 4095, tan: 3442, orange: 2156}, // passenger class
};
// Twenty paints in the DMV proportions (6 grey/silver, 4 black, 4 white, 3 blue, 2 red, 1 green).
export const PAINTS = [0x8d9195, 0x0c0d0f, 0xe6e7e6, 0x5a5e62, 0x1c3358, 0xb4b7ba, 0x7d1015, 0x101214, 0xdfe0dc, 0x3d4145,
  0x24508a, 0x9a9da1, 0x17181b, 0xeceded, 0x6c7074, 0x2b3d33, 0x0e1013, 0xe2e3e1, 0x2d3c50, 0x9c1a1c];
// Twenty-five traffic slots: 15 SUV-shaped, 5 cars, 3 pickups, 1 van, 1 taxi (the taxi is the game's, not the DMV's).
export const TRAFFIC_MIX = ['suv', 'sedan', 'suv', 'pickup', 'suv', 'suv', 'sedan', 'suv', 'suv', 'hatch', 'suv', 'suv', 'pickup', 'suv', 'sedan',
  'suv', 'suv', 'van', 'suv', 'suv', 'sedan', 'suv', 'pickup', 'suv', 'taxi'];
export const PARK_MIX = TRAFFIC_MIX.filter(k => k !== 'taxi');

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const range = (a, b, n) => Array.from({length: n + 1}, (_, i) => a + (b - a) * i / n);
// Monotone cubic through [[x, y], ...] (no overshoot, so a belt line never bulges between its points).
export function curve(knots) {
  const k = [...knots].sort((a, b) => a[0] - b[0]), n = k.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => {
    if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

// --- body classes -----------------------------------------------------------------------------------------
// len, width, height, wb: published class sizes. over: front overhang. hood/belt/deck: [distance from the nose, height].
// cowl: windscreen base, header: windscreen top, tail: roof end, glassEnd: rear glass base (all from the nose).
const SPECS = {
  crossover: {label: 'compact crossover', len: 4.65, width: 1.86, height: 1.69, wb: 2.70, over: .93, wheelR: .362, tyre: .235, rim: .247, sill: .27, clad: true, rails: true,
    top: [[0, .90], [.25, .965], [1.15, 1.04], [1.9, 1.05], [3.4, 1.09], [4.65, 1.12]], cowl: 1.12, header: 1.98, tail: 4.24, glassEnd: 4.58, rear: 'hatch',
    windows: [[.03, .39], [.43, .76], [.80, .965]], privacy: 1, seams: [1.32, 2.42, 3.36], face: 'wide', tailStyle: 'corner'},
  suv3: {label: 'three-row SUV', len: 4.98, width: 1.99, height: 1.78, wb: 2.96, over: .92, wheelR: .385, tyre: .255, rim: .27, sill: .29, clad: false, rails: true,
    top: [[0, 1.0], [.2, 1.06], [1.2, 1.13], [1.9, 1.13], [3.6, 1.16], [4.98, 1.18]], cowl: 1.22, header: 2.02, tail: 4.62, glassEnd: 4.91, rear: 'hatch',
    windows: [[.03, .36], [.40, .70], [.735, .965]], privacy: 1, seams: [1.36, 2.46, 3.5], face: 'bold', tailStyle: 'bar'},
  wagon: {label: 'lifted wagon', len: 4.87, width: 1.875, height: 1.67, wb: 2.745, over: .96, wheelR: .362, tyre: .225, rim: .245, sill: .29, clad: true, rails: true,
    top: [[0, .87], [.25, .93], [1.2, 1.01], [2.0, 1.02], [3.6, 1.05], [4.87, 1.08]], cowl: 1.17, header: 2.06, tail: 4.42, glassEnd: 4.80, rear: 'hatch',
    windows: [[.03, .37], [.41, .70], [.74, .96]], privacy: 1, seams: [1.38, 2.46, 3.42], face: 'wide', tailStyle: 'corner'},
  minivan: {label: 'minivan', len: 5.18, width: 1.99, height: 1.75, wb: 3.06, over: .98, wheelR: .36, tyre: .235, rim: .24, sill: .23, clad: false, rails: false,
    top: [[0, .85], [.2, .92], [.98, 1.05], [1.8, 1.05], [3.8, 1.07], [5.18, 1.10]], cowl: .92, header: 1.92, tail: 4.88, glassEnd: 5.11, rear: 'hatch',
    windows: [[.03, .33], [.365, .66], [.69, .965]], privacy: 1, seams: [1.35, 2.38, 3.6], face: 'slim', tailStyle: 'bar'},
  sedanM: {label: 'midsize sedan', len: 4.89, width: 1.84, height: 1.445, wb: 2.825, over: .97, wheelR: .343, tyre: .235, rim: .252, sill: .2, clad: false, rails: false,
    top: [[0, .72], [.25, .79], [1.2, .925], [1.95, .94], [3.5, .98], [4.3, 1.02], [4.89, 1.0]], cowl: 1.15, header: 2.02, tail: 3.60, glassEnd: 4.46, rear: 'deck',
    windows: [[.03, .43], [.465, .80], [.82, .945]], privacy: 9, seams: [1.42, 2.46, 3.44], face: 'slim', tailStyle: 'slim'},
  sedanC: {label: 'compact sedan', len: 4.67, width: 1.80, height: 1.415, wb: 2.735, over: .91, wheelR: .327, tyre: .215, rim: .233, sill: .19, clad: false, rails: false,
    top: [[0, .71], [.25, .775], [1.12, .905], [1.85, .92], [3.4, .97], [4.1, 1.0], [4.67, .98]], cowl: 1.08, header: 1.92, tail: 3.48, glassEnd: 4.27, rear: 'deck',
    windows: [[.03, .43], [.465, .80], [.82, .94]], privacy: 9, seams: [1.34, 2.36, 3.3], face: 'wide', tailStyle: 'corner'},
  hatch: {label: 'compact hatchback', len: 4.33, width: 1.80, height: 1.46, wb: 2.65, over: .88, wheelR: .327, tyre: .215, rim: .233, sill: .2, clad: false, rails: false,
    top: [[0, .74], [.25, .805], [1.05, .935], [1.8, .95], [3.2, .99], [4.33, 1.02]], cowl: 1.02, header: 1.84, tail: 3.82, glassEnd: 4.25, rear: 'hatch',
    windows: [[.03, .46], [.50, .86]], privacy: 9, seams: [1.26, 2.32, 3.2], face: 'slim', tailStyle: 'corner'},
  pickup: {label: 'full-size crew-cab pickup', len: 5.89, width: 2.03, height: 1.95, wb: 3.69, over: .95, wheelR: .415, tyre: .275, rim: .275, sill: .42, clad: false, rails: false,
    top: [[0, 1.02], [.12, 1.10], [1.2, 1.24], [2.1, 1.25], [4.2, 1.26], [5.89, 1.27]], cowl: 1.3, header: 1.98, tail: 3.98, glassEnd: 4.12, rear: 'bed', bed: [4.26, 5.80],
    windows: [[.03, .47], [.51, .95]], privacy: 1, seams: [1.42, 2.62, 3.72], face: 'truck', tailStyle: 'post', boxy: true},
  midpickup: {label: 'midsize pickup', len: 5.40, width: 1.91, height: 1.80, wb: 3.23, over: .93, wheelR: .385, tyre: .255, rim: .245, sill: .40, clad: true, rails: false,
    top: [[0, .96], [.15, 1.04], [1.15, 1.14], [2.0, 1.15], [3.8, 1.17], [5.40, 1.18]], cowl: 1.2, header: 1.92, tail: 3.62, glassEnd: 3.80, rear: 'bed', bed: [3.94, 5.31],
    windows: [[.03, .48], [.52, .95]], privacy: 1, seams: [1.34, 2.42, 3.4], face: 'truck', tailStyle: 'post', boxy: true},
  van: {label: 'high-roof cargo van', len: 5.98, width: 2.06, height: 2.55, wb: 3.75, over: 1.02, wheelR: .355, tyre: .235, rim: .205, sill: .3, clad: true, rails: false,
    top: [[0, .92], [.15, 1.04], [.85, 1.30], [1.5, 1.28], [2.6, 1.28], [5.98, 1.28]], cowl: .78, header: 1.62, tail: 5.88, glassEnd: 5.94, rear: 'hatch', slab: true,
    windows: [[.035, .215]], privacy: 9, seams: [1.3, 2.22, 3.6], face: 'slim', tailStyle: 'post', boxy: true},
};
SPECS.police = {...SPECS.suv3, label: 'patrol SUV', rails: false, steel: true};
SPECS.taxi = {...SPECS.sedanM, label: 'taxi sedan'};
export const BODIES = SPECS;
// Game kind -> bodies with weights out of 20 (an estimate inside each DMV body type).
export const STYLES = {suv: [['crossover', 11], ['suv3', 4], ['wagon', 3], ['minivan', 2]], sedan: [['sedanM', 11], ['sedanC', 9]], hatch: [['hatch', 20]],
  pickup: [['pickup', 14], ['midpickup', 6]], van: [['van', 20]], police: [['police', 20]], taxi: [['taxi', 20]]};
export function bodyFor(kind, variant = 0) {
  const list = STYLES[kind]; if (!list) return null;
  let n = Math.abs(Math.imul((variant | 0) + 7, 2654435761 | 0) >>> 8) % 20;
  for (const [name, w] of list) if ((n -= w) < 0) return name;
  return list[0][0];
}

// --- mesh builder: triangles by material, smoothed across materials with a crease angle ---------------------
class Mesh {
  constructor() { this.tris = []; this.set = 0; }
  tri(a, b, c, hint, mat, color, uv) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n);
    if (L < 1e-8) return; // collapsed (a level clamped to the wheel arch, a fan's centre)
    const flip = hint && n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0;
    this.tris.push({p: flip ? [a, c, b] : [a, b, c], uv: uv ? (flip ? [uv[0], uv[2], uv[1]] : uv) : null, n: flip ? n.map(x => -x) : n, L, mat, color, set: this.set});
  }
  quad(a, b, c, d, hint, mat, color, uv) {
    this.tri(a, b, c, hint, mat, color, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, hint, mat, color, uv && [uv[0], uv[2], uv[3]]);
  }
  // Both sides of the car.
  quad2(a, b, c, d, h, mat, color) {
    this.quad(a, b, c, d, h, mat, color); const m = p => [-p[0], p[1], p[2]]; this.quad(m(a), m(b), m(c), m(d), h && m(h), mat, color);
  }
  box(cx, cy, cz, sx, sy, sz, mat, color, {taper = 0, lean = 0} = {}) { // taper: narrower top; lean: top shifted in z
    this.set++; const P = (i, j, k) => [cx + i * sx / 2 * (j > 0 ? 1 - taper : 1), cy + j * sy / 2, cz + k * sz / 2 + (j > 0 ? lean : 0)];
    for (const s of [-1, 1]) {
      this.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), [s, 0, 0], mat, color);
      this.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), [0, s, 0], mat, color);
      this.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), [0, 0, s], mat, color);
    }
  }
  // Rounded blob (superellipsoid) for mirrors and headrests.
  blob(cx, cy, cz, sx, sy, sz, mat, color, n = 10, e = .55) {
    this.set++; const f = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    const P = (a, b) => [cx + sx / 2 * f(Math.cos(b), e) * f(Math.cos(a), e), cy + sy / 2 * f(Math.sin(b), e), cz + sz / 2 * f(Math.cos(b), e) * f(Math.sin(a), e)];
    const A = range(0, Math.PI * 2, n), B = range(-Math.PI / 2, Math.PI / 2, Math.max(4, n >> 1));
    for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < n; i++) { const q = [P(A[i], B[j]), P(A[i + 1], B[j]), P(A[i + 1], B[j + 1]), P(A[i], B[j + 1])];
      this.quad(...q, [0, 1, 2].map(k => q.reduce((s, p) => s + p[k], 0) / 4 - [cx, cy, cz][k]), mat, color); }
  }
  // {material: {position, normal, uv, color}} as flat arrays.
  build(crease = 38) {
    const cos = Math.cos(crease * Math.PI / 180), at = new Map(), key = (p, s) => s + ':' + Math.round(p[0] * 5e3) + ',' + Math.round(p[1] * 5e3) + ',' + Math.round(p[2] * 5e3);
    for (const t of this.tris) for (const p of t.p) { const k = key(p, t.set); (at.get(k) || at.set(k, []).get(k)).push(t); }
    const out = {};
    for (const t of this.tris) {
      const o = out[t.mat] ||= {position: [], normal: [], uv: [], color: []};
      t.p.forEach((p, i) => {
        let x = 0, y = 0, z = 0;
        for (const q of at.get(key(p, t.set))) if ((q.n[0] * t.n[0] + q.n[1] * t.n[1] + q.n[2] * t.n[2]) / (q.L * t.L) > cos) { x += q.n[0]; y += q.n[1]; z += q.n[2]; }
        const L = Math.hypot(x, y, z) || 1; o.position.push(...p); o.normal.push(x / L, y / L, z / L); o.uv.push(...(t.uv ? t.uv[i] : [0, 0])); o.color.push(...(t.color || [1, 1, 1]));
      });
    }
    for (const o of Object.values(out)) for (const k of Object.keys(o)) o[k] = new Float32Array(o[k]);
    return out;
  }
}

// Vertex colours (linear) for the shared plastics and metal materials.
const C = {black: [.012, .012, .013], plastic: [.022, .023, .024], seam: [.006, .006, .006], tyre: [.016, .016, .017], cabin: [.03, .03, .032], seat: [.045, .044, .043], liner: [.16, .155, .15],
  well: [.007, .007, .007], silver: [.5, .51, .52], chrome: [.72, .73, .75], dark: [.045, .047, .05], disc: [.26, .26, .27], bedliner: [.018, .018, .018], lens: [.02, .022, .025], white: [.72, .73, .74], redLens: [.16, .006, .008]};

// Half plan outline, front centre -> corner -> side -> corner -> rear centre. `sides`: fractions along the side.
function outline({F, B, W, wF, wR, bowF, bowR, rF, rR}, nEnd, nCorner, sides) {
  const pts = [], xa = wF - rF, xb = wR - rR, bez = (a, c, b, t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
  const end = (Z, s, bow, x0, w, r) => { // s = +1 front, -1 rear
    const za = Z - s * bow, c = [w, za - s * 2 * bow / x0 * r], e = [w, c[1] - s * r * 1.15];
    return {face: range(0, 1, nEnd).map(t => [x0 * t, Z - s * bow * t * t]), corner: range(0, 1, nCorner).slice(1).map(t => bez([x0, za], c, e, t)), e};
  };
  const f = end(F, 1, bowF, xa, wF, rF), r = end(B, -1, bowR, xb, wR, rR), side = [];
  for (const t of sides) { const z = lerp(f.e[1], r.e[1], t), x = t < .5 ? W - (W - wF) * (1 - 2 * t) ** 2 : W - (W - wR) * (2 * t - 1) ** 2; side.push([x, z]); }
  const inner = side.filter((_, i) => sides[i] > 1e-6 && sides[i] < 1 - 1e-6);
  for (const p of [...f.face, ...f.corner, ...inner, ...r.corner.slice().reverse(), ...r.face.slice().reverse()]) pts.push(p);
  const n = pts.length, front = nEnd + nCorner, rear = n - 1 - front;
  return {pts: pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    if (i === 0) { nx = 0; nz = 1; } if (i === n - 1) { nx = 0; nz = -1; } const L = Math.hypot(nx, nz) || 1; return {x, z, nx: nx / L, nz: nz / L};
  }), nEnd, nCorner, front, rear, zSide: [f.e[1], r.e[1]]};
}

// Lower-body section shapes: [height fraction, inset from the outline].
const SECTION = {
  side: curve([[0, .075], [.10, .03], [.20, .004], [.28, .010], [.42, .021], [.60, .013], [.72, .0], [.755, .005], [.79, .021], [.90, .025], [.96, .037], [1, .062]]),
  sideBoxy: curve([[0, .05], [.08, .018], [.2, .002], [.28, .008], [.45, .016], [.62, .011], [.72, .0], [.755, .004], [.79, .016], [.9, .019], [.965, .03], [1, .052]]),
  front: curve([[0, .085], [.12, .02], [.34, .0], [.5, .008], [.62, .022], [.82, .045], [.92, .065], [.97, .09], [1, .13]]),
  frontBoxy: curve([[0, .07], [.12, .01], [.32, .0], [.40, .03], [.9, .045], [.96, .07], [1, .12]]),
  rear: curve([[0, .09], [.14, .02], [.36, .0], [.44, .035], [.58, .055], [.92, .045], [.97, .055], [1, .085]]),
  rearDeck: curve([[0, .10], [.14, .02], [.42, .0], [.54, .035], [.75, .05], [.93, .012], [.97, .012], [1, .05]]),
};
const LEVELS = [0, .05, .1, .15, .2, .25, .32, .4, .47, .55, .63, .69, .72, .755, .79, .84, .9, .94, .97, .985, 1], LEVELS_LO = [0, .1, .2, .42, .72, .79, .97, 1];

// Build one car body. detail 1 = near, 0 = far/Low. Returns {groups, wheel, wheels, dims, lamps, plates, bar, name}.
export function buildCar(name, {detail = 1} = {}) {
  const S = SPECS[name]; if (!S) throw new Error('no car body ' + name);
  const m = new Mesh(), hi = detail > 0, N = S.len / 2, Z = d => N - d, half = S.width / 2, R = S.wheelR, arch = R + (S.boxy ? .06 : .042);
  const axles = [Z(S.over), Z(S.over + S.wb)], topAt = curve(S.top.map(([d, y]) => [Z(d), y])), boxy = !!S.boxy;
  const sec = {side: boxy ? SECTION.sideBoxy : SECTION.side, front: boxy ? SECTION.frontBoxy : SECTION.front, rear: S.rear === 'deck' ? SECTION.rearDeck : SECTION.rear};
  const body = {F: N, B: -N, W: half, wF: half - (boxy ? .035 : .065), wR: half - (boxy ? .02 : .05), bowF: boxy ? .10 : .15, bowR: boxy ? .035 : .085, rF: boxy ? .2 : .30, rR: boxy ? .1 : .24};
  const nEnd = hi ? 8 : 3, nCorner = hi ? 7 : 3;
  // side columns: dense round the wheel arches, sparse along the doors
  const probe = outline(body, 2, 2, [0, 1]).zSide, frac = z => (z - probe[0]) / (probe[1] - probe[0]), cols = new Set([0, 1]);
  for (const a of axles) for (const t of range(0, Math.PI, hi ? 20 : 8)) cols.add(frac(a + arch * Math.cos(t)));
  for (const t of range(0, 1, hi ? 14 : 4)) cols.add(t);
  const raw = [...cols].filter(t => t >= 0 && t <= 1).sort((a, b) => a - b), exact = new Set(axles.flatMap(a => range(0, Math.PI, hi ? 20 : 8).map(t => frac(a + arch * Math.cos(t)))));
  const sides = raw.filter((t, i) => exact.has(t) || t === 0 || t === 1 || !raw.some((u, j) => j !== i && exact.has(u) && Math.abs(u - t) < .012));
  const O = outline(body, nEnd, nCorner, sides), bottom = (p) => S.sill + (p.nz > 0 ? -.02 : .05) * p.nz * p.nz;
  // Section insets, straight between the mesh's own levels, so trim laid on the wall never sinks into it.
  const L = hi ? LEVELS : LEVELS_LO, flatL = f => { const e = L.map(f); return v => { let k = 0; while (k < L.length - 2 && v > L[k + 1]) k++; return lerp(e[k], e[k + 1], (v - L[k]) / (L[k + 1] - L[k])); }; };
  for (const k of Object.keys(sec)) sec[k] = flatL(sec[k]);
  const inset = (p, v) => p.nx * p.nx * sec.side(v) + p.nz * p.nz * (p.nz > 0 ? sec.front(v) : sec.rear(v));
  // Surface point of the lower body at outline point p and height y (NaN-free above and below the wall).
  const wall = (p, y, off = 0) => {
    const topIn = inset(p, 1), T = topAt(p.z - p.nz * topIn), b = bottom(p), v = clamp((y - b) / (T - b)), d = inset(p, v) - off;
    return [p.x - p.nx * d, y, p.z - p.nz * d];
  };
  const topOf = p => topAt(p.z - p.nz * inset(p, 1));
  const archY = z => { for (const a of axles) if (Math.abs(z - a) < arch) return R + Math.sqrt(arch * arch - (z - a) ** 2); return 0; };
  const inArch = p => p.nx > .9 && archY(p.z) > 0;

  // lower wall
  m.set++; const bodySet = m.set;
  const ring = O.pts.map(p => { const T = topOf(p), b = bottom(p), a = p.nx > .6 ? archY(p.z) : 0; return L.map(v => wall(p, Math.max(lerp(b, T, v), a))); });
  for (let i = 0; i < O.pts.length - 1; i++) { const p = O.pts[i], q = O.pts[i + 1], h = [p.nx + q.nx, 0, p.nz + q.nz];
    for (let k = 0; k < L.length - 1; k++) m.quad2(ring[i][k], ring[i + 1][k], ring[i + 1][k + 1], ring[i][k + 1], h, 'paint'); }

  // cabin outlines (base at the belt, top at the roof), matching point for point
  const baseW = half - (boxy ? .055 : .085), tumble = S.slab ? .10 : boxy ? .13 : S.height < 1.5 ? .20 : .17, roofW = half - (boxy ? .055 : .085) - tumble;
  const wins = S.windows, cabCols = [...new Set([0, 1, ...wins.flat(), ...range(0, 1, hi ? 16 : 4).filter(t => !wins.flat().some(w => Math.abs(w - t) < .025))])].sort((a, b) => a - b);
  const deck = S.rear === 'deck', bed = S.rear === 'bed';
  const base = outline({F: Z(S.cowl), B: Z(S.glassEnd), W: baseW, wF: baseW - .03, wR: baseW - (deck ? .13 : boxy ? .0 : .045), bowF: S.boxy && !S.slab ? .16 : .24, bowR: bed || S.slab ? .02 : deck ? .16 : .07, rF: .075, rR: bed || S.slab ? .07 : .12}, nEnd, nCorner, cabCols);
  const [r0, r1] = [Z(S.header) - .2, Z(S.tail) + .15], [b0, b1] = base.zSide, roofT = []; // side fractions along the roof: end pillars rake, centre pillars stand
  for (const t of cabCols) { const up = clamp((r0 - (lerp(b0, b1, t) - .05)) / (r0 - r1)), w = smooth(.08, .36, t) * (1 - smooth(.74, .97, t)); roofT.push(t <= 0 ? 0 : t >= 1 ? 1 : Math.min(.999, Math.max(lerp(t, up, w), (roofT.at(-1) || 0) + .004))); }
  const roof = outline({F: Z(S.header), B: Z(S.tail), W: roofW, wF: roofW - .05, wR: roofW - (deck ? .06 : boxy ? .0 : .05), bowF: .10, bowR: bed || S.slab ? .015 : .05, rF: .075, rR: bed || S.slab ? .07 : .12}, nEnd, nCorner, roofT);
  const z0 = Z(S.header), z1 = Z(S.tail), roofAt = S.slab || bed ? curve([[z1, S.height - .02], [lerp(z0, z1, .5), S.height - .005], [z0, S.height - .06]]) : curve([[z1, S.height - (deck ? .065 : .07)], [lerp(z0, z1, .62), S.height - .012], [lerp(z0, z1, .28), S.height], [z0, S.height - .055]]);
  const rail = .045, cabin = (i, v, off = 0) => {
    const a = base.pts[i], b = roof.pts[i], ya = topAt(a.z) - .025, yb = roofAt(b.z) - rail, bulge = (S.slab ? .02 : .035) * 4 * v * (1 - v) + off, nx = lerp(a.nx, b.nx, v), nz = lerp(a.nz, b.nz, v);
    return [lerp(a.x, b.x, v) + nx * bulge, lerp(ya, yb, v), lerp(a.z, b.z, v) + nz * bulge * .6];
  };
  const VW = hi ? [0, .06, .2, .4, .6, .8, .92, 1] : [0, .06, .5, .92, 1], last = base.pts.length - 1;
  const cabMat = i => { // material of the cabin column between points i and i + 1: [glass?, material]
    if (i < base.nEnd) return 'glass';
    if (i >= last - base.nEnd) return bed ? 'privacy' : S.slab ? 'paint' : S.privacy < 9 ? 'privacy' : 'glass';
    if (i < base.front || i >= base.rear) return 'paint';
    const t = (cabT[i - base.front] + cabT[i - base.front + 1]) / 2, k = wins.findIndex(([a, b]) => t > a && t < b);
    if (k >= 0) return k >= S.privacy ? 'privacy' : 'glass';
    return !S.slab && t > wins[0][1] - .001 && t < wins.at(-1)[0] + .001 ? 'pillar' : 'paint';
  };
  const cabT = cabCols, railRing = base.pts.map((_, i) => { const p = roof.pts[i], y = roofAt(p.z), s = (k, d) => [p.x - p.nx * k, y - d, p.z - p.nz * k];
    return hi ? [cabin(i, 1), s(.012, .026), s(.035, .010), s(.075, 0)] : [cabin(i, 1), s(.03, .012), s(.075, 0)]; });
  m.set++; const cabinSet = m.set, inner = [];
  for (let i = 0; i < last; i++) {
    const a = base.pts[i], b = base.pts[i + 1], h = [a.nx + b.nx, .3, a.nz + b.nz], mat = cabMat(i), side = i >= base.front && i < base.rear;
    for (let k = 0; k < VW.length - 1; k++) {
      const v = (VW[k] + VW[k + 1]) / 2, q = [cabin(i, VW[k]), cabin(i + 1, VW[k]), cabin(i + 1, VW[k + 1]), cabin(i, VW[k + 1])];
      const glassy = mat === 'glass' || mat === 'privacy', edge = v < .06 || v > .92;
      if (mat === 'paint' || (glassy && v > .92 && side)) m.quad2(...q, h, 'paint');
      else if (glassy && !edge) { m.quad2(...q, h, mat); continue; }
      else m.quad2(...q, h, 'gloss', C.black);
      inner.push([q, h]);
    }
    for (let k = 0; k < railRing[0].length - 1; k++) { const q = [railRing[i][k], railRing[i + 1][k], railRing[i + 1][k + 1], railRing[i][k + 1]]; m.quad2(...q, [h[0], 2, h[2]], 'paint'); inner.push([q.map(p => [p[0], p[1] - .012, p[2]]), [h[0], 2, h[2]]]); }
  }

  // Crowned top between a closed ring of outer points: a Coons patch from the ring to the centre line.
  const cap = (pts, o, height, keep, mat, set, both = null, lines = null) => {
    const M = o.nEnd + (o.nCorner >> 1), i0 = M, i1 = pts.length - 1 - M, rows = i1 - i0, xc = [pts[i0], pts[i1]], grid = [];
    m.set = set;
    for (let r = 0; r <= rows; r++) {
      const s = pts[i0 + r], row = [], tz = (s[2] - xc[0][2]) / (xc[1][2] - xc[0][2]), cz = lerp(pts[0][2], pts[pts.length - 1][2], tz);
      for (let k = 0; k <= M; k++) {
        const f = pts[k], b = pts[pts.length - 1 - k], u = lerp(f[0] / xc[0][0], b[0] / xc[1][0], tz);
        const x = u * s[0] + (1 - tz) * (f[0] - u * xc[0][0]) + tz * (b[0] - u * xc[1][0]);
        const z = (1 - u) * cz + u * s[2] + (1 - tz) * (f[2] - ((1 - u) * pts[0][2] + u * xc[0][2])) + tz * (b[2] - ((1 - u) * pts[pts.length - 1][2] + u * xc[1][2]));
        row.push(k === M ? s : r === 0 ? f : r === rows ? b : [x, height(z, u), z]);
      }
      grid.push(row);
    }
    if (lines) lines(grid);
    for (let r = 0; r < rows; r++) for (let k = 0; k < M; k++) { const q = [grid[r][k], grid[r][k + 1], grid[r + 1][k + 1], grid[r + 1][k]]; if (keep && !keep(q)) continue; m.quad2(...q, [0, 1, 0], mat); both?.(q); }
  };
  const crown = z => .035 * smooth(0, .3, N - z) * smooth(0, .25, z + N), zc = Z(S.cowl) - .10, ze = Z(S.glassEnd) + .1;
  const crease = u => .010 * (smooth(.5, .62, u) - smooth(.84, .98, u)); // raised hood edges
  cap(ring.map(r => r[r.length - 1]), O, (z, u) => topAt(z) + crown(z) * (1 - u * u) + (z > zc ? crease(u) * smooth(0, .25, N - z) : 0),
    q => { const z = q.reduce((s, p) => s + p[2], 0) / 4, x = q.reduce((s, p) => s + p[0], 0) / 4;
      if (bed && z < Z(S.bed[0]) && z > Z(S.bed[1]) && x < half - .13) return false;
      return !(q.every(p => p[2] < zc - .2 && p[2] > ze) && x < baseW - .12); }, 'paint', bodySet, null, hi && (grid => { // bonnet shut lines
      const keep = m.set, k = nEnd - 1; m.set = -1; for (let r = 1; r < grid.length - 1; r++) { const a = grid[r][k], b = grid[r + 1][k]; if (b[2] < zc - .02) break; const l = (p, d) => [p[0] + d, p[1] + .003, p[2]]; m.quad2(l(a, -.004), l(a, .004), l(b, .004), l(b, -.004), [0, 1, 0], 'trim', C.seam); } m.set = keep; }));
  const roofQuads = [];
  cap(railRing.map(r => r[r.length - 1]), roof, (z, u) => roofAt(z) + .028 * (1 - u * u), null, 'paint', cabinSet, q => roofQuads.push(q));

  // Evaluate the wall anywhere: q = distance along the half outline from the nose; negative q = the other side.
  const fine = O.pts, arc = [0]; for (let i = 1; i < fine.length; i++) arc.push(arc[i - 1] + Math.hypot(fine[i].x - fine[i - 1].x, fine[i].z - fine[i - 1].z));
  const total = arc[arc.length - 1], at = (q, y, off = 0) => {
    const s = Math.sign(q) || 1, d = clamp(Math.abs(q), 0, total); let lo = 0, up = arc.length - 1; while (up - lo > 1) { const c = (lo + up) >> 1; arc[c] <= d ? lo = c : up = c; }
    const t = (d - arc[lo]) / (arc[up] - arc[lo] || 1), a = fine[lo], b = fine[up], nx = lerp(a.nx, b.nx, t), nz = lerp(a.nz, b.nz, t), l = Math.hypot(nx, nz), p = {x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), nx: nx / l, nz: nz / l}, w = wall(p, y, off);
    return {p: [w[0] * s, w[1], w[2]], n: [p.nx * s, 0, p.nz], b: bottom(p)};
  };
  const cross = (from, step, get, want) => { let i = from; while (fine[i + step] && get(fine[i + step]) < want) i += step; const a = fine[i], b = fine[i + step]; if (!b) return arc[i]; return lerp(arc[i], arc[i + step], clamp((want - get(a)) / (get(b) - get(a) || 1))); };
  const qF = x => cross(0, 1, p => p.x, x), qR = x => cross(fine.length - 1, -1, p => p.x, x), qS = z => cross(nEnd, 1, p => -p.z, -z);
  // A patch lying on the wall between two q values and two heights (functions of 0..1 along it).
  const patch = (q0, q1, lo, up, mat, color, {n = 6, rows = 1, off = .004, mirror = true, uv = false} = {}) => {
    if (!hi) { n = Math.max(1, Math.round(n / 3)); rows = 1; }
    m.set++; const f = v => typeof v === 'function' ? v : () => v, a = f(lo), b = f(up), one = s => {
      // sample at the mesh's own columns too, or a straight strip would cut through a rounded corner
      const T = range(0, 1, n), d = q1 - q0; for (const c of arc) for (const e of [c, -c]) { const t = (e - q0) / d; if (t > .002 && t < .998 && !T.some(u => Math.abs(u - t) < .004)) T.push(t); }
      T.sort((x, y) => x - y); let tall = 0;
      const ends = T.map(t => { const q = s * lerp(q0, q1, t), y0 = lo === null ? at(q, 1).b + .001 : a(t), y1 = b(t); tall = Math.max(tall, y1 - y0); return [q, y0, y1]; }), k = Math.max(rows, hi ? Math.ceil(tall / .05) : rows);
      const g = ends.map(([q, y0, y1]) => range(0, 1, k).map(r => at(q, lerp(y0, y1, r), off)));
      for (let i = 0; i < T.length - 1; i++) for (let r = 0; r < k; r++) m.quad(g[i][r].p, g[i + 1][r].p, g[i + 1][r + 1].p, g[i][r + 1].p, g[i][r].n, mat, color, uv && [[T[i], r / k], [T[i + 1], r / k], [T[i + 1], (r + 1) / k], [T[i], (r + 1) / k]]);
    };
    one(1); if (mirror) one(-1);
  };
  const frontH = topAt(N), rearH = topAt(-N), sill = S.sill, c = half * .5;

  // wheel arches: lip, well and (crossovers, trucks) black cladding
  for (const a of axles) {
    m.set++; const T = range(-.12, Math.PI + .12, hi ? 24 : 8), w = S.clad ? .062 : .022, lift = S.clad ? .014 : .006;
    const P = (t, r, off) => { const z = a + r * Math.cos(t), y = Math.max(R + r * Math.sin(t), sill - .01); const e = at(qS(z), y, off); return [e.p[0], y, z]; };
    for (let i = 0; i < T.length - 1; i++) {
      const [t, u] = [T[i], T[i + 1]], o = [.8, Math.sin(t) * .1, Math.cos(t) * .1], mat = S.clad ? 'trim' : 'paint', col = S.clad ? C.plastic : undefined;
      m.quad2(P(t, arch - .004, lift), P(u, arch - .004, lift), P(u, arch + w * .75, lift), P(t, arch + w * .75, lift), o, mat, col);
      m.quad2(P(t, arch + w * .75, lift), P(u, arch + w * .75, lift), P(u, arch + w, -.002), P(t, arch + w, -.002), o, mat, col);
      const I = (s, r) => { const p = P(s, r, lift); return [p[0] - .06, p[1], p[2]]; };
      m.quad2(P(t, arch - .004, lift), P(u, arch - .004, lift), I(u, arch - .004), I(t, arch - .004), [0, -Math.sin(t), -Math.cos(t)], mat, col);
    }
    m.set++; for (const [t, u] of T.slice(0, -1).map((t, i) => [t, T[i + 1]])) { // the dark well behind the wheel
      const W = (s, x) => [x, R + (arch + .004) * Math.sin(s), a + (arch + .004) * Math.cos(s)], xo = half - .05, xi = half - .42;
      m.quad2(W(t, xo), W(u, xo), W(u, xi), W(t, xi), [0, -Math.sin(t), -Math.cos(t)], 'trim', C.well);
      m.quad2(W(t, xi), W(u, xi), [xi, R, a], [xi, R, a], [1, 0, 0], 'trim', C.well);
    }
  }
  // floor, so the road never shows through the arches
  m.set++; m.quad([-half + .16, sill + .03, N - .3], [half - .16, sill + .03, N - .3], [half - .16, sill + .03, -N + .25], [-half + .16, sill + .03, -N + .25], [0, -1, 0], 'trim', C.well);

  // lower cladding: rockers and bumper undersides
  const between = [axles[0] - arch - .03, axles[1] + arch + .03], lowH = S.clad ? .15 : .055;
  patch(qS(between[0]), qS(between[1]), sill + .001, sill + lowH, 'trim', C.plastic, {n: 6, rows: 2, off: S.clad ? .012 : .005});
  patch(0, qS(axles[0] + arch + (S.clad ? .05 : .02)), null, sill + lowH + .02, 'trim', C.plastic, {n: 14, rows: 2, off: .006});
  patch(qS(axles[1] - arch - (S.clad ? .05 : .02)), total, null, sill + lowH + (S.clad ? .12 : .1), 'trim', C.plastic, {n: 14, rows: 2, off: .006});

  // shut lines: doors, fuel door, bonnet edge, boot
  const gap = (z, y0, y1, lean = 0) => { m.set++; const rows = hi ? 8 : 3, w = .0045, e = range(y0, y1, rows).map(y => { const zz = z + lean * smooth(y0, y1, y); return [at(qS(zz + w), y, .0025).p, at(qS(zz - w), y, .0025).p]; });
    for (let i = 0; i < rows; i++) m.quad2(e[i][0], e[i][1], e[i + 1][1], e[i + 1][0], [1, 0, 0], 'trim', C.seam); };
  const beltY = z => topAt(z) - .02, rearArchTop = z => Math.max(sill + lowH, archY(z) + (S.clad ? .075 : .03));
  S.seams.forEach((d, i) => gap(Z(d), rearArchTop(Z(d)), beltY(Z(d)), i === 0 ? -.03 : i === 2 && !S.slab ? -.06 : 0));
  if (hi) { patch(qS(Z(S.seams[0])), qS(Z(S.seams.at(-1))), sill + lowH + .035, sill + lowH + .041, 'trim', C.seam, {n: 8, off: .0025});
    const fd = Z(S.seams.at(-1) + .42), fy = beltY(fd) - .17; for (const [q0, q1, a, b] of [[fd + .085, fd - .085, fy - .08, fy - .075], [fd + .085, fd - .085, fy + .075, fy + .08], [fd + .087, fd + .081, fy - .08, fy + .08], [fd - .081, fd - .087, fy - .08, fy + .08]]) patch(qS(q0), qS(q1), a, b, 'trim', C.seam, {n: 2, off: .0025, mirror: false}); }
  // handles
  const doors = S.slab ? [S.seams[1] - .16] : [S.seams[1] - .12, S.seams[2] - .14];
  for (const d of doors) { const z = Z(d), y = beltY(z) - (boxy ? .13 : .115); patch(qS(z + .12), qS(z - .08), y - .03, y + .022, 'gloss', C.black, {n: 3, off: .003}); patch(qS(z + .115), qS(z - .075), y - .008, y + .02, 'paint', undefined, {n: 3, off: .026}); }

  // --- face: grille, intake, lamps
  const yF = f => lerp(sill, frontH, f), lampOut = qS(N - (boxy ? .30 : .52)), HX = {slim: .47, wide: .45, bold: .52, truck: .60}[S.face] * half / .93;
  const bars = (x0, x1, y0, y1, n, col = C.dark) => { for (let i = 1; i <= n; i++) { const y = lerp(y0, y1, i / (n + 1)); patch(-qF(x1), qF(x1), y - .007, y + .007, 'metal', col, {n: 10, off: .014, mirror: false}); } };
  const mesh = (x, y0, y1, taper = 0) => patch(-qF(x), qF(x), t => y0 + taper * Math.abs(2 * t - 1) ** 3, y1, 'gloss', C.black, {n: 16, rows: 2, off: .006, mirror: false});
  let lampLo, lampHi;
  if (S.face === 'truck') {
    mesh(HX - .02, yF(.42), yF(.90)); if (hi) bars(0, HX - .06, yF(.42), yF(.90), 4, C.silver); lampLo = t => yF(.52) + .02 * t; lampHi = () => yF(.90);
    patch(0, lampOut, yF(.10), yF(.34), 'metal', name === 'pickup' ? C.chrome : C.dark, {n: 14, rows: 2, off: .02}); mesh(.42, yF(.13), yF(.27));
  } else if (S.face === 'bold') {
    mesh(HX - .02, yF(.52), yF(.90), .04); if (hi) bars(0, HX - .08, yF(.52), yF(.90), 3, C.silver); lampLo = t => yF(.68) + .03 * t; lampHi = t => yF(.88) + .015 * t; mesh(.62, yF(.12), yF(.34), .05);
  } else if (S.face === 'wide') {
    mesh(HX - .03, yF(.48), yF(.84), .10); if (hi) bars(0, HX - .10, yF(.52), yF(.84), 4); lampLo = t => yF(.70) + .05 * t; lampHi = t => yF(.90) + .02 * t; mesh(.58, yF(.10), yF(.33), .05);
  } else {
    mesh(HX - .02, yF(.76), yF(.84), .015); lampLo = t => yF(.72) + .055 * t; lampHi = t => yF(.89) + .035 * t; mesh(.66, yF(.12), yF(.52), .16); if (hi) bars(0, .52, yF(.2), yF(.5), 3);
  }
  const q0 = qF(HX), lamp = (a, b, f0, f1, mat, col, off, n = 6) => patch(lerp(q0, lampOut, a), lerp(q0, lampOut, b), t => lerp(lampLo(lerp(a, b, t)), lampHi(lerp(a, b, t)), f0), t => lerp(lampLo(lerp(a, b, t)), lampHi(lerp(a, b, t)), f1), mat, col, {n, off});
  lamp(0, 1, 0, 1, 'gloss', C.lens, .007, hi ? 14 : 7);
  lamp(.03, .97, .78, .93, 'head', undefined, .010, hi ? 12 : 6);                              // running-light strip
  if (S.face !== 'slim') lamp(.03, S.face === 'wide' ? .07 : .10, .1, .78, 'head', undefined, .010, 2);
  for (const a of [.16, .36]) lamp(a, a + .13, .18, .62, 'head', undefined, .010, 2);          // projector modules
  // fog/air vents at the bumper corners
  if (S.face !== 'truck') patch(qF(half * .72), qS(N - .42), t => yF(.32) + .01 * t, t => yF(.50) - .04 * t, 'gloss', C.black, {n: 6, off: .006});

  // --- tail: lamps, plate recess, badge bar, exhaust-side reflectors
  const yR = f => lerp(sill, rearH, f), qOut = qS(-N + (S.tailStyle === 'post' ? .10 : .34)), tl = {corner: [.62, .74, .94], bar: [.60, .78, .92], slim: [.52, .70, .90], post: [.80, .48, .93]}[S.tailStyle], qIn = qR(half * tl[0]);
  const tLo = t => yR(tl[1]) + (S.tailStyle === 'slim' ? .03 : .05) * (1 - t) * (S.tailStyle === 'post' ? 0 : 1), tHi = yR(tl[2]), led = (a, b, f0, f1, n = 6) => patch(lerp(qOut, qIn, a), lerp(qOut, qIn, b), t => lerp(tLo(lerp(a, b, t)), tHi, f0), t => lerp(tLo(lerp(a, b, t)), tHi, f1), 'tail', undefined, {n, off: .013});
  patch(qOut, qIn, tLo, tHi, 'gloss', C.redLens, {n: hi ? 12 : 6, rows: 2, off: .009});
  led(.05, .95, .80, .92); // light guides behind the dark red lens
  if (S.tailStyle === 'post') { led(.12, .88, .08, .16); led(.10, .26, .16, .80, 2); led(.74, .90, .16, .80, 2); } else { led(.05, .13, .12, .80, 2); led(.05, .74, .10, .22); }
  if (S.tailStyle === 'bar') { patch(qIn, total, yR(.835), yR(.92), 'gloss', C.redLens, {n: 6, off: .009}); patch(qIn, total, yR(.865), yR(.89), 'tail', undefined, {n: 6, off: .013}); }
  if (S.tailStyle === 'slim') patch(qIn, total, yR(.80), yR(.86), 'gloss', C.black, {n: 6, off: .008});
  patch(qR(half * .80), qR(half * .62), yR(.20), yR(.24), 'gloss', C.redLens, {n: 2, off: .012}); // bumper reflectors
  patch(lerp(qOut, qIn, .78), lerp(qOut, qIn, .96), t => yR(tl[1]) + .02, t => yR(tl[1]) + .055, 'metal', C.white, {n: 2, off: .013});
  if (!deck) { m.set++; patch(qR(half * .30), total, yR(.70), yR(.715), 'metal', C.chrome, {n: 4, off: .012}); }
  if (S.rear === 'hatch' || bed) gapRing(yR(.45)); else gapRing(yR(.60));
  function gapRing(y) { patch(qR(half * .86), total, y, y + .007, 'trim', C.seam, {n: 8, off: .003}); for (const x of [.86]) patch(qR(half * (x + .006)), qR(half * x), y, yR(.985), 'trim', C.seam, {n: 1, rows: 6, off: .003}); }

  // --- plates (NY requires one at each end): quads with their own material
  const plate = (z, y, s) => ({y, z: z + s * .012, s}), midF = at(0, 0).p; void midF;
  const pf = yF(S.face === 'truck' ? .23 : .30), pr = yR(S.rear === 'deck' ? .40 : boxy ? .24 : .60), plates = [plate(at(0, pf, .01).p[2] + .012, pf, 1), plate(at(total, pr, .008).p[2] - .008, pr, -1)];
  for (const p of plates) { m.set++; m.box(0, p.y, p.z - p.s * .008, .33, .175, .012, 'trim', C.black); m.set++; const w = .152, h = .076, x = p.s; m.quad([-x * w, p.y - h, p.z], [x * w, p.y - h, p.z], [x * w, p.y + h, p.z], [-x * w, p.y + h, p.z], [0, 0, p.s], 'plate', undefined, [[0, 0], [1, 0], [1, 1], [0, 1]]); }

  // mirrors, wipers, aerial fin, roof rails, spoiler
  const mz = Z(S.cowl + (S.boxy ? .58 : .62)), my = topAt(mz) + (boxy ? .15 : .105), mh = boxy ? .24 : .15;
  for (const s of [-1, 1]) { m.blob(s * (half + .075), my, mz, .22, mh, .13, 'paint', undefined, hi ? 14 : 6); m.box(s * (half - .03), my - .055, mz + .005, .13, .035, .07, 'trim', C.black);
    m.set++; const x = s * (half + .075); m.quad([x - .09, my - mh * .36, mz - .0665], [x + .09, my - mh * .36, mz - .0665], [x + .09, my + mh * .36, mz - .0665], [x - .09, my + mh * .36, mz - .0665], [0, 0, -1], 'metal', C.chrome); }
  if (!bed && !S.slab) m.box(0, roofAt(z1 + .22) + .055, z1 + .22, .035, .055, .13, 'paint', undefined, {taper: .5, lean: -.03});
  if (S.rails) for (const s of [-1, 1]) { const x = s * (roofW - .09), a = z0 - .28, b = z1 + .22, k = 8, zs = range(a, b, k); m.set++;
    for (let i = 0; i < k; i++) { const Q = z => { const e = Math.min(1, Math.min(a - z, z - b) / .1); return roofAt(z) + .012 + .042 * e; }, w = .017, [u, v] = [zs[i], zs[i + 1]];
      m.quad([x - w, Q(u), u], [x + w, Q(u), u], [x + w, Q(v), v], [x - w, Q(v), v], [0, 1, 0], 'trim', C.plastic); for (const e of [-1, 1]) m.quad([x + e * w, Q(u), u], [x + e * w, Q(v), v], [x + e * w, Q(v) - .028, v], [x + e * w, Q(u) - .028, u], [e, 0, 0], 'trim', C.plastic); } }
  if (S.rear === 'hatch' && !S.slab) { // spoiler: grows out of the roof, following its crown and curved rear edge
    m.set++; const w = roofW - .11, n = hi ? 10 : 4, U = range(-1, 1, n), y = roofAt(z1) - .012, P = (u, d, dy) => { const z = z1 + d + .05 * (1 - u * u) * -1 + .05; return [u * w, roofAt(Math.max(z, z1)) + .028 * (1 - (u * w / roofW) ** 2) + dy, z]; };
    for (let i = 0; i < n; i++) { const [u, v] = [U[i], U[i + 1]], strip = (p, q, hint, mat, col) => m.quad(P(u, ...p), P(v, ...p), P(v, ...q), P(u, ...q), hint, mat, col);
      strip([.16, -.004], [.03, .008], [0, 1, 0], 'paint'); strip([.03, .008], [-.12, -.012], [0, 1, 0], 'paint'); strip([-.12, -.012], [-.108, -.042], [0, 0, -1], 'gloss', C.black); strip([-.108, -.042], [.05, -.05], [0, -1, 0], 'gloss', C.black); }
    m.box(0, y + .004, z1 - .122, .22, .012, .008, 'tail'); }

  // bed of a pickup: liner floor, inner walls, rail caps
  if (bed) { m.set++; const [a, b] = [Z(S.bed[0]), Z(S.bed[1])], x = half - .13, f = sill + .38, y = z => topAt(z) + .004, col = C.bedliner;
    m.quad([-x, f, a], [x, f, a], [x, f, b], [-x, f, b], [0, 1, 0], 'trim', col);
    for (const s of [-1, 1]) m.quad([s * x, f, a], [s * x, f, b], [s * x, y(b), b], [s * x, y(a), a], [-s, 0, 0], 'trim', col);
    m.quad([-x, f, a], [x, f, a], [x, y(a) + .03, a], [-x, y(a) + .03, a], [0, 0, -1], 'trim', col); m.quad([-x, f, b], [x, f, b], [x, y(b) + .03, b], [-x, y(b) + .03, b], [0, 0, 1], 'trim', col);
    for (const s of [-1, 1]) m.box(s * (x + .035), y((a + b) / 2) + .004, (a + b) / 2, .085, .022, a - b, 'trim', C.plastic);
    for (const s of [-1, 1]) m.box(s * (x - .1), f + .1, axles[1], .2, .2, .9, 'trim', col, {taper: .05}); }

  // interior: seen through the glass (seats, dash, headliner)
  m.set++; const fy = topAt(Z(S.cowl + .9)) - .22, zf = Z(S.cowl + .1), zb = Z(S.glassEnd - .08), xi = baseW - .03;
  m.quad([-xi, fy, zf], [xi, fy, zf], [xi, fy, zb], [-xi, fy, zb], [0, 1, 0], 'trim', C.cabin);
  for (const s of [-1, 1]) m.quad([s * xi, fy, zf - .1], [s * xi, fy, zb], [s * xi, topAt(zb) - .01, zb], [s * xi, topAt(zf) - .01, zf - .1], [-s, 0, 0], 'trim', C.cabin);
  m.box(0, topAt(Z(S.cowl)) - .06, Z(S.cowl + .52), 2 * xi - .1, .16, .55, 'trim', C.cabin, {taper: .02, lean: -.02});
  const row = (d, xs, w) => { const y = topAt(Z(d)) - .06, roomy = roofAt(clamp(Z(d), z1, z0)) - y; for (const x of xs) { m.box(x, y + .02, Z(d), w, .5, .13, 'trim', C.seat, {taper: .12, lean: -.1}); m.blob(x, y + Math.min(.40, roomy - .16), Z(d) - .1, .25, .17, .1, 'trim', C.seat, hi ? 8 : 4); } };
  row(S.cowl + 1.42, [-.37, .37], .5); if (!S.slab) row(S.cowl + 2.32, [-.36, .36], .56); if (['suv3', 'police', 'minivan'].includes(name)) row(S.cowl + 3.05, [-.32, .32], .5);
  if (hi) { m.set++; const sx = .37, sy = topAt(Z(S.cowl)) + .04, sz = Z(S.cowl + .86), T = range(0, Math.PI * 2, 32), P = (t, r, k) => [sx + r * Math.cos(t), sy + r * Math.sin(t) * .92, sz + r * Math.sin(t) * .38 + k];
    for (let i = 0; i < 32; i++) { m.quad(P(T[i], .165, 0), P(T[i + 1], .165, 0), P(T[i + 1], .19, 0), P(T[i], .19, 0), [0, .4, -1], 'trim', C.black); m.quad(P(T[i], .165, 0), P(T[i + 1], .165, 0), P(T[i + 1], .19, 0), P(T[i], .19, 0), [0, -.4, 1], 'trim', C.black); } }
  m.set++; for (const [q, h] of inner) { const k = q.map(p => [p[0] * .985, p[1], p[2]]); m.quad2(...k, h.map(v => -v), 'trim', C.liner); }
  for (const q of roofQuads) m.quad2(...q.map(p => [p[0], p[1] - .02, p[2]]), [0, -1, 0], 'trim', C.liner);

  const wheels = []; for (const z of axles) for (const s of [1, -1]) wheels.push({x: s * (half - S.tyre / 2 - .022), y: R, z, s});
  const on = (q, y, off = .016) => { const e = at(q, y, off); return e.p; };
  const doorPanel = [Z(S.seams[0]) - .03, Z(S.seams[1]) + .03];
  return {name, label: S.label, groups: m.build(), wheels, axles, dims: {len: S.len, width: S.width, height: S.height, wheelR: R}, plates,
    lamps: {turnF: on(lerp(q0, lampOut, .86), (lampLo(.86) + lampHi(.86)) / 2), turnR: on(lerp(qOut, qIn, .35), yR(tl[1]) + .05), reverse: on(lerp(qOut, qIn, .86), yR(tl[1]) + .04), headZ: N, headY: (lampLo(.3) + lampHi(.3)) / 2},
    roof: {y: roofAt(lerp(z0, z1, .3)), z: lerp(z0, z1, .3), half: roofW},
    // A lettering panel on the side: rows of points, bottom to top, front to back (left side; mirror x for the right).
    panel: (za, zb, y0, y1, n = 6, rows = 4, off = .006) => range(0, 1, n).map(t => range(0, 1, rows).map(r => { const z = lerp(za, zb, t), y = lerp(y0, y1, r);
      if (y < topAt(z) - .02) return at(qS(z), y, off).p; const tt = clamp((z - base.zSide[0]) / (base.zSide[1] - base.zSide[0])); let i = base.front; while (i < base.rear - 1 && cabT[i - base.front + 1] < tt) i++;
      const f = clamp((tt - cabT[i - base.front]) / (cabT[i - base.front + 1] - cabT[i - base.front] || 1)), yb = roofAt(z) - rail, ya = topAt(z) - .025, v = clamp((y - ya) / (yb - ya)); return [lerp(cabin(i, v, off)[0], cabin(i + 1, v, off)[0], f), y, z]; })),
    eye: [.37, Math.min(topAt(Z(S.cowl) - 1.28) + .34, S.height - .22), Z(S.cowl) - 1.14], doorPanel, belt: topAt};
}

// Alloy or steel wheel, axle along x, outer face at +x (mirror for the other side). Groups: trim (tyre) and metal.
export function buildWheel(name, {detail = 1, style = 0} = {}) {
  const S = SPECS[name], m = new Mesh(), hi = detail > 0, n = hi ? 36 : 14, R = S.wheelR, w = S.tyre / 2, r = S.rim, T = range(0, Math.PI * 2, n);
  const lathe = (prof, mat, col, set = true) => { if (set) m.set++; for (let i = 0; i < n; i++) for (let k = 0; k < prof.length - 1; k++) {
    const P = (t, [x, q]) => [x, q * Math.cos(t), q * Math.sin(t)], [a, b] = [prof[k], prof[k + 1]], t = (T[i] + T[i + 1]) / 2, dx = b[0] - a[0], dr = b[1] - a[1]; // outward = left of the profile direction
    m.quad(P(T[i], a), P(T[i + 1], a), P(T[i + 1], b), P(T[i], b), [dr, -dx * Math.cos(t), -dx * Math.sin(t)], mat, Array.isArray(col[0]) ? col[k] : col); } };
  // tyre from the inner bead round the tread to the outer bead (x decreasing = outward normal away from the axle)
  if (!hi) lathe([[w * .9, r], [w, lerp(r, R, .55)], [w * .85, R], [-w * .85, R], [-w, lerp(r, R, .5)]], 'trim', C.tyre);
  else lathe([[w * .86, r - .004], [w * .98, r + .03], [w, lerp(r, R, .55)], [w * .93, R - .022], [w * .80, R - .004], [w * .30, R], [w * .28, R - .007], [w * .22, R - .007], [w * .2, R], [-w * .2, R], [-w * .22, R - .007], [-w * .28, R - .007], [-w * .3, R], [-w * .8, R - .004], [-w * .93, R - .022], [-w, lerp(r, R, .55)], [-w * .9, r]], 'trim', C.tyre);
  const face = w * .80, black = S.steel || style % 4 === 3, col = S.steel ? C.dark : black ? C.dark : style % 4 === 1 ? [.33, .34, .35] : C.silver;
  lathe([[face - .012, r - .016], [face + .008, r - .006], [face + .004, r + .004], [w * .84, r + .004]], 'metal', col);   // rim lip
  lathe([[-w * .7, r - .03], [face - .012, r - .016]], 'metal', C.dark); // barrel
  m.set++; for (let i = 0; i < n; i++) m.tri([-w * .1, 0, 0], [-w * .1, r * .99 * Math.cos(T[i]), r * .99 * Math.sin(T[i])], [-w * .1, r * .99 * Math.cos(T[i + 1]), r * .99 * Math.sin(T[i + 1])], [1, 0, 0], 'trim', C.well);
  if (hi || !S.steel) lathe([[w * .12, r * .30], [w * .12, r * .80], [-w * .08, r * .80]], 'metal', C.disc); // brake disc (a far steel wheel hides it)
  // spokes: tapered, dished towards the hub, with sides
  const spoke = (a, w0, w1, twist = 0) => { m.set++; const seg = hi ? 4 : 1, g = range(0, 1, seg).map(t => { const q = lerp(.035, r - .012, t), th = a + twist * t, hw = lerp(w0, w1, t), x = face - .034 * (1 - t) ** 1.5 - .004, c = Math.cos(th), s = Math.sin(th);
      const at = (o, d) => [x - d, q * c - o * s, q * s + o * c]; return [at(-hw, .006), at(-hw * .55, 0), at(hw * .55, 0), at(hw, .006), at(-hw, .04), at(hw, .04)]; });
    for (let i = 0; i < seg; i++) { const A = g[i], B = g[i + 1], s = [Math.sin(a), Math.cos(a)]; if (!hi) { m.quad(A[0], A[3], B[3], B[0], [1, 0, 0], 'metal', col); continue; } for (let k = 0; k < 3; k++) m.quad(A[k], A[k + 1], B[k + 1], B[k], [1, 0, 0], 'metal', col);
      if (hi) m.quad(A[0], A[4], B[4], B[0], [0, s[0], -s[1]], 'metal', C.dark); if (hi) m.quad(A[3], A[5], B[5], B[3], [0, -s[0], s[1]], 'metal', C.dark); } };
  const k = S.steel ? 0 : style % 3, tau = Math.PI * 2;
  if (S.steel) lathe(hi ? [[face - .035, .0001], [face - .03, r * .34], [face - .045, r * .5], [face - .03, r * .72], [face - .012, r - .012]] : [[face - .035, .0001], [face - .045, r * .5], [face - .012, r - .012]], 'metal', C.dark);
  else if (k === 0) for (let i = 0; i < 5; i++) for (const d of [-.16, .16]) spoke(i * tau / 5 + d, .017, .021, d * .25);
  else if (k === 1) for (let i = 0; i < 5; i++) spoke(i * tau / 5, .032, .046);
  else for (let i = 0; i < 10; i++) spoke(i * tau / 10, .015, .022, .12);
  lathe([[face - .02, .062], [face - .008, .052], [face - .002, .034], [face, .0001]].reverse(), 'metal', col);
  if (hi) for (let i = 0; i < 5; i++) { const t = i * tau / 5 + .3; m.box(face - .02, .048 * Math.cos(t), .048 * Math.sin(t), .012, .016, .016, 'metal', C.dark); }
  return m.build(50);
}

// A seated driver (left seat): head, hair, shoulders and arms to the wheel, enough to read through tinted glass.
export function buildDriver(name, look = 0) {
  const S = SPECS[name], m = new Mesh(), N = S.len / 2, topAt = curve(S.top.map(([d, y]) => [N - d, y])), z = N - S.cowl - 1.28, y = topAt(z), x = .37, head = Math.min(y + .36, S.height - .24);
  const skin = [[.42, .24, .16], [.16, .085, .05], [.55, .35, .25], [.28, .16, .10], [.5, .3, .21], [.45, .28, .2]][look], hair = [[.02, .015, .012], [.01, .01, .01], [.18, .10, .04], [.03, .02, .015], [.3, .29, .28], [.05, .03, .02]][look];
  const coat = [[.05, .07, .12], [.15, .03, .03], [.09, .09, .1], [.03, .07, .05], [.2, .18, .15], [.06, .06, .07]][look];
  m.blob(x, head, z, .16, .23, .19, 'trim', skin, 12, .85); m.blob(x, head + .045, z - .018, .175, .18, .2, 'trim', hair, 12, .85); m.blob(x, head - .15, z - .01, .11, .14, .11, 'trim', skin, 8, .9);
  m.blob(x, head - .40, z - .03, .44, .42, .24, 'trim', coat, 12, .75);
  for (const s of [-1, 1]) { m.blob(x + s * .19, head - .40, z + .12, .11, .12, .42, 'trim', coat, 8, .8); m.blob(x + s * .15, head - .36, z + .36, .07, .08, .1, 'trim', skin, 8, .9); }
  return m.build(70);
}
