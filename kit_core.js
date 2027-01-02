// Modular architecture kit: pure geometry, no three.js (node tests, GLB export and the browser share it).
//
// Every landmark is built from four reusable module families placed on its LiDAR tier outlines:
//   Ground_Plinth_Storefront  ground-floor bay: base course, recessed shop glazing, transom, kick plate
//   Repeatable_Mid_Bay        one storey x one bay: piers, spandrel, head band, deep window reveal (glass set back
//                             0.15-0.6 m), sill lip, mullions, optional full-height rib/fin
//   Setback_Transition        cornices, copings and belt courses mitred around each tier's top edge
//   Roof_Crown_HVAC           crowns (rib flares, drums, pyramids and spires, glass boxes, louvre bands),
//                             penthouses and rooftop air handlers
// Bays and air handlers are instanced (one mesh, many placements); the rest is merged per building.
// Coordinates: world metres, x east, y north, z up (play3d's elevation). Module space: x along the wall,
// y INTO the building (the outside face looks along -y), z up, so (along, inward, up) is right-handed.
// Every mesh: non-indexed triangles, attributes position, normal, uv (metres), ao (baked cavity 0..1),
// kit (x across the window opening 0..1, y metres below the sill; y < 0 where it does not apply),
// grouped by material key.

export const MODULES = ['Ground_Plinth_Storefront', 'Repeatable_Mid_Bay', 'Setback_Transition', 'Roof_Crown_HVAC'];

// ---------------------------------------------------------------------------------------------------------
// Mesh builder

export class MeshBuilder {
  constructor() { this.parts = new Map(); }
  part(mat) {
    let p = this.parts.get(mat);
    if (!p) this.parts.set(mat, p = {pos: [], nrm: [], uv: [], ao: [], kit: []});
    return p;
  }
  // Triangle with per-vertex uv/ao/kit; normal from the winding (counter-clockwise = front).
  tri(mat, a, b, c, uv = [[0, 0], [1, 0], [1, 1]], ao = [1, 1, 1], kit = null, n = null) {
    const p = this.part(mat);
    if (!n) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const L = Math.hypot(...n);
      if (L < 1e-12) return;
      n = n.map(v => v / L);
    }
    for (const [i, v] of [a, b, c].entries()) {
      p.pos.push(v[0], v[1], v[2]);
      const nn = Array.isArray(n[0]) ? n[i] : n;
      p.nrm.push(nn[0], nn[1], nn[2]);
      p.uv.push(uv[i][0], uv[i][1]);
      p.ao.push(ao[i]);
      p.kit.push(...(kit ? kit[i] : [0, -1]));
    }
  }
  // Parallelogram origin + s*U + t*V (s, t in 0..1); front side is U x V.
  // UVs are metres along U and V, offset by the origin so neighbouring faces continue the texture.
  rect(mat, o, U, V, ao = [1, 1, 1, 1], kit = null) {
    const Lu = Math.hypot(...U), Lv = Math.hypot(...V);
    if (Lu < 1e-6 || Lv < 1e-6) return;
    const u0 = (o[0] * U[0] + o[1] * U[1] + o[2] * U[2]) / Lu;
    const vertical = Math.abs(V[2]) > .9 * Lv;
    const v0 = vertical ? o[2] : (o[0] * V[0] + o[1] * V[1] + o[2] * V[2]) / Lv;
    const P = [o, add(o, U), add(add(o, U), V), add(o, V)];
    const T = [[u0, v0], [u0 + Lu, v0], [u0 + Lu, v0 + Lv], [u0, v0 + Lv]];
    const K = kit || [null, null, null, null];
    const k3 = (i, j, l) => kit ? [K[i], K[j], K[l]] : null;
    this.tri(mat, P[0], P[1], P[2], [T[0], T[1], T[2]], [ao[0], ao[1], ao[2]], k3(0, 1, 2));
    this.tri(mat, P[0], P[2], P[3], [T[0], T[2], T[3]], [ao[0], ao[2], ao[3]], k3(0, 2, 3));
  }
  // Axis-aligned box in module space. skip: faces to leave out ('x-','x+','y-','y+','z-','z+').
  box(mat, x0, x1, y0, y1, z0, z1, {skip = [], ao = null} = {}) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, s = new Set(skip), A = ao || [1, 1, 1, 1];
    if (!s.has('y-')) this.rect(mat, [x0, y0, z0], [dx, 0, 0], [0, 0, dz], A);           // outside face (-y)
    if (!s.has('y+')) this.rect(mat, [x1, y1, z0], [-dx, 0, 0], [0, 0, dz], A);
    if (!s.has('x-')) this.rect(mat, [x0, y1, z0], [0, -dy, 0], [0, 0, dz], A);
    if (!s.has('x+')) this.rect(mat, [x1, y0, z0], [0, dy, 0], [0, 0, dz], A);
    if (!s.has('z+')) this.rect(mat, [x0, y0, z1], [dx, 0, 0], [0, dy, 0], A);
    if (!s.has('z-')) this.rect(mat, [x0, y1, z0], [dx, 0, 0], [0, -dy, 0], A);
  }
  // Prism: a closed ring (counter-clockwise from above) extruded from z0 to z1, with optional caps.
  prism(mat, ring, z0, z1, {top = true, bottom = false, topMat = mat, ao = [1, 1, 1, 1]} = {}) {
    const r = ccw(ring);
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      this.rect(mat, [a[0], a[1], z0], [b[0] - a[0], b[1] - a[1], 0], [0, 0, z1 - z0], ao);
    }
    if (top) this.cap(topMat, r, z1, true);
    if (bottom) this.cap(mat, r, z0, false);
  }
  cap(mat, ring, z, up = true) {
    const r = ccw(ring);
    for (const [i, j, k] of triangulate(r)) {
      const a = [...r[i], z], b = [...r[j], z], c = [...r[k], z];
      if (up) this.tri(mat, a, b, c, [r[i], r[j], r[k]]); else this.tri(mat, a, c, b, [r[i], r[k], r[j]]);
    }
  }
  // Merge another builder's parts, transformed by a 4x4 column-major matrix (rotation part orthonormal-ish).
  append(other, m = null) {
    for (const [mat, q] of other.parts) {
      const p = this.part(mat);
      for (let i = 0; i < q.pos.length; i += 3) {
        const v = m ? apply(m, q.pos[i], q.pos[i + 1], q.pos[i + 2]) : [q.pos[i], q.pos[i + 1], q.pos[i + 2]];
        const n = m ? normalOf(m, q.nrm[i], q.nrm[i + 1], q.nrm[i + 2]) : [q.nrm[i], q.nrm[i + 1], q.nrm[i + 2]];
        p.pos.push(...v); p.nrm.push(...n);
      }
      p.uv.push(...q.uv); p.ao.push(...q.ao); p.kit.push(...q.kit);
    }
    return this;
  }
  // Flat typed arrays with one group per material, in key order.
  finish() {
    const keys = [...this.parts.keys()].filter(k => this.parts.get(k).pos.length).sort();
    let n = 0; for (const k of keys) n += this.parts.get(k).pos.length / 3;
    const out = {position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2),
      ao: new Float32Array(n), kit: new Float32Array(n * 2), groups: []};
    let v = 0;
    for (const k of keys) {
      const p = this.parts.get(k), c = p.pos.length / 3;
      out.position.set(p.pos, v * 3); out.normal.set(p.nrm, v * 3); out.uv.set(p.uv, v * 2);
      out.ao.set(p.ao, v); out.kit.set(p.kit, v * 2);
      out.groups.push({mat: k, start: v, count: c});
      v += c;
    }
    out.vertices = n; out.triangles = n / 3;
    return out;
  }
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export function apply(m, x, y, z) {
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
}
function normalOf(m, x, y, z) {
  // Inverse-transpose for the scale-only distortions used here (rotation x diagonal scale).
  const c0 = [m[0], m[1], m[2]], c1 = [m[4], m[5], m[6]], c2 = [m[8], m[9], m[10]];
  const s0 = c0[0] ** 2 + c0[1] ** 2 + c0[2] ** 2 || 1, s1 = c1[0] ** 2 + c1[1] ** 2 + c1[2] ** 2 || 1, s2 = c2[0] ** 2 + c2[1] ** 2 + c2[2] ** 2 || 1;
  const n = [c0[0] * x / s0 + c1[0] * y / s1 + c2[0] * z / s2, c0[1] * x / s0 + c1[1] * y / s1 + c2[1] * z / s2, c0[2] * x / s0 + c1[2] * y / s1 + c2[2] * z / s2];
  const L = Math.hypot(...n) || 1;
  return n.map(v => v / L);
}

// Column-major 4x4: module space (along d, inward, up) scaled by sx, sz, placed at (x, y, z).
export function placement(x, y, z, dx, dy, sx = 1, sz = 1, sy = 1) {
  // d = wall direction (unit); inward = left of d for a counter-clockwise ring = (-dy, dx).
  return [dx * sx, dy * sx, 0, 0, -dy * sy, dx * sy, 0, 0, 0, 0, sz, 0, x, y, z, 1];
}

// ---------------------------------------------------------------------------------------------------------
// Polygons (rings are [[x, y], ...] without a repeated closing point)

export function ringArea(r) { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }
export function ccw(r) {
  const q = r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r.slice(0, -1) : r;
  return ringArea(q) < 0 ? q.slice().reverse() : q;
}
export function centroid(r) {
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
  return a ? [x / (3 * a), y / (3 * a)] : r[0];
}

// Ear clipping (simple polygons, counter-clockwise). Returns index triples.
export function triangulate(r) {
  const n = r.length, idx = [...Array(n).keys()], out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => cross(a, b, p) > 1e-9 && cross(b, c, p) > 1e-9 && cross(c, a, p) > 1e-9;
  let guard = 0;
  while (idx.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length];
      const a = r[i0], b = r[i1], c = r[i2];
      if (cross(a, b, c) <= 1e-9) continue;
      if (idx.some(j => j !== i0 && j !== i1 && j !== i2 && inside(r[j], a, b, c))) continue;
      out.push([i0, i1, i2]); idx.splice(i, 1); cut = true; break;
    }
    if (!cut) idx.splice(0, 1); // degenerate remainder (collinear points): drop a vertex
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

// Visvalingam: drop the vertex with the smallest triangle while under minArea (LiDAR staircases -> walls).
export function simplify(r, minArea = 1.5) {
  const pts = ccw(r).slice();
  const area = i => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; };
  while (pts.length > 4) {
    let best = -1, bestA = minArea;
    for (let i = 0; i < pts.length; i++) { const A = area(i); if (A < bestA) { bestA = A; best = i; } }
    if (best < 0) break;
    pts.splice(best, 1);
  }
  return pts;
}

// Minimum-area bounding rectangle (rotating the hull edges): {c, u, v, a, b} centre, axes, half sizes.
export function minRect(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-6) continue;
    const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], v = [-u[1], u[0]];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const s of r) { const a = s[0] * u[0] + s[1] * u[1], b = s[0] * v[0] + s[1] * v[1]; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area - 1e-6) {
      const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
      best = {area, u, v, a: (a1 - a0) / 2, b: (b1 - b0) / 2, c: [u[0] * ca + v[0] * cb, u[1] * ca + v[1] * cb]};
    }
  }
  return best;
}
export function rectRing({c, u, v, a, b}) {
  return ccw([[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t]));
}

// Round (fillet, n segments) or chamfer every corner sharper than minTurn degrees.
export function roundCorners(r, radius, n = 4, minTurn = 30, chamfer = false) {
  const R = ccw(r), out = [];
  for (let i = 0; i < R.length; i++) {
    const p = R[(i + R.length - 1) % R.length], c = R[i], q = R[(i + 1) % R.length];
    const d0 = norm2([c[0] - p[0], c[1] - p[1]]), d1 = norm2([q[0] - c[0], q[1] - c[1]]);
    const turn = Math.acos(Math.max(-1, Math.min(1, d0[0] * d1[0] + d0[1] * d1[1])));
    if (turn * 180 / Math.PI < minTurn) { out.push(c); continue; }
    const t = Math.min(radius * Math.tan(turn / 2), .45 * Math.hypot(c[0] - p[0], c[1] - p[1]), .45 * Math.hypot(q[0] - c[0], q[1] - c[1]));
    const a = [c[0] - d0[0] * t, c[1] - d0[1] * t], b = [c[0] + d1[0] * t, c[1] + d1[1] * t];
    if (chamfer) { out.push(a, b); continue; }
    // Quadratic arc through the corner tangents: good enough for building corners and exact at the ends.
    for (let k = 0; k <= n; k++) {
      const s = k / n, w0 = (1 - s) ** 2, w1 = 2 * s * (1 - s), w2 = s * s;
      out.push([a[0] * w0 + c[0] * w1 + b[0] * w2, a[1] * w0 + c[1] * w1 + b[1] * w2]);
    }
  }
  return out;
}
const norm2 = v => { const L = Math.hypot(v[0], v[1]) || 1; return [v[0] / L, v[1] / L]; };

// Mitred offset (positive = outward) of a counter-clockwise ring.
export function offsetRing(r, d) {
  const R = ccw(r), out = [];
  for (let i = 0; i < R.length; i++) {
    const p = R[(i + R.length - 1) % R.length], c = R[i], q = R[(i + 1) % R.length];
    const d0 = norm2([c[0] - p[0], c[1] - p[1]]), d1 = norm2([q[0] - c[0], q[1] - c[1]]);
    const n0 = [d0[1], -d0[0]], n1 = [d1[1], -d1[0]], m = norm2([n0[0] + n1[0], n0[1] + n1[1]]);
    const k = Math.max(.35, m[0] * n0[0] + m[1] * n0[1]);
    out.push([c[0] + m[0] * d / k, c[1] + m[1] * d / k]);
  }
  return out;
}

// Snap nearly-axis-parallel edges of a simplified LiDAR outline onto the building's own axes: each run of
// edges within `tol` degrees of an axis is replaced by one straight wall through its mean position.
export function straighten(r, tol = 12) {
  const R = ccw(r), rect = minRect(R);
  if (!rect) return R;
  const axes = [rect.u, rect.v, [-rect.u[0], -rect.u[1]], [-rect.v[0], -rect.v[1]]];
  const lines = []; // {dir, offset} per edge, or null to keep
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], d = norm2([b[0] - a[0], b[1] - a[1]]);
    const ax = axes.find(x => d[0] * x[0] + d[1] * x[1] > Math.cos(tol * Math.PI / 180));
    if (!ax) { lines.push(null); continue; }
    const n = [ax[1], -ax[0]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    lines.push({d: ax, off: m[0] * n[0] + m[1] * n[1], n, L: Math.hypot(b[0] - a[0], b[1] - a[1])});
  }
  // Merge consecutive edges on the same axis into one wall (length-weighted offset).
  const out = [];
  for (let i = 0; i < R.length; i++) {
    const prev = lines[(i + R.length - 1) % R.length], cur = lines[i];
    if (prev && cur && prev.d === cur.d) {
      const L = prev.L + cur.L, off = (prev.off * prev.L + cur.off * cur.L) / L;
      prev.off = cur.off = off; prev.L = cur.L = L;
    }
  }
  for (let i = 0; i < R.length; i++) {
    const prev = lines[(i + R.length - 1) % R.length], cur = lines[i];
    if (prev && cur && prev.d === cur.d) continue; // vertex inside a merged wall
    if (prev && cur) {
      // Intersection of the two walls.
      const [a1, b1, c1] = [prev.n[0], prev.n[1], prev.off], [a2, b2, c2] = [cur.n[0], cur.n[1], cur.off], det = a1 * b2 - a2 * b1;
      out.push(Math.abs(det) > 1e-6 ? [(c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det] : R[i]);
    } else if (cur) {
      const p = R[i], t = p[0] * cur.n[0] + p[1] * cur.n[1] - cur.off; out.push([p[0] - cur.n[0] * t, p[1] - cur.n[1] * t]);
    } else if (prev) {
      const p = R[i], t = p[0] * prev.n[0] + p[1] * prev.n[1] - prev.off; out.push([p[0] - prev.n[0] * t, p[1] - prev.n[1] * t]);
    } else out.push(R[i]);
  }
  return out.length >= 3 && Math.abs(ringArea(out)) > .5 * Math.abs(ringArea(R)) ? ccw(out) : R;
}

export function circleRing(c, radius, n = 32) {
  return [...Array(n).keys()].map(i => [c[0] + radius * Math.cos(2 * Math.PI * i / n), c[1] + radius * Math.sin(2 * Math.PI * i / n)]);
}

// ---------------------------------------------------------------------------------------------------------
// Modules (built once per building style, in module space; see the header for axes)

const SEAM = .03;
// A dark plate just behind the glass over the whole bay: whatever gap remains shows a dark interior, never sky.
function backing(g, w, h, depth) { g.rect('backing', [-SEAM, depth + .05, -SEAM], [w + 2 * SEAM, 0, 0], [0, 0, h + 2 * SEAM], [.4, .4, .4, .4]); }
// Palette entries every building gets unless its spec overrides them.
export const KIT_DEFAULTS = {backing: {tex: 'concrete', color: '#15171a', rough: .95}};

// Repeatable_Mid_Bay. p: {w, h, pier, sp (spandrel height), hb (head band), reveal (glass depth, >= .15),
// pz (pier projection), sill (lip projection), mull (vertical mullions), transom (bar height above sill or 0),
// rib: {w, d} (fin at x = 0), blank (no window), lo (far detail: no jambs, oversized glass)}
export function bayModule(p) {
  const g = new MeshBuilder(), {w, h} = p, pier = Math.min(p.pier ?? .4, w * .8), sp = p.sp ?? 1, hb = p.hb ?? .4;
  const r = Math.max(p.reveal ?? .25, .15), pz = p.pz ?? 0, xa = pier / 2, xb = w - pier / 2, za = sp, zb = h - hb;
  const wall = p.wallMat || 'wall';
  if (p.blank || xb - xa < .2 || zb - za < .2) {
    g.rect(wall, [-SEAM, 0, -SEAM], [w + 2 * SEAM, 0, 0], [0, 0, h + 2 * SEAM]);
    return g;
  }
  // Piers (projecting pz beyond the spandrel plane), spandrel, head band.
  // Pier faces overlap the next bay and floor by SEAM: placements meet edge to edge, and float round-off between
  // instances otherwise leaves hairline cracks that show the sky as white specks at a distance (seen in QA).
  const fy = -pz;
  g.rect(wall, [-SEAM, fy, -SEAM], [xa + SEAM, 0, 0], [0, 0, h + 2 * SEAM]);
  g.rect(wall, [xb, fy, -SEAM], [w - xb + SEAM, 0, 0], [0, 0, h + 2 * SEAM]);
  backing(g, w, h, r);
  if (pz > .005) { // pier returns down to the window plane
    g.rect(wall, [xa, fy, 0], [0, pz, 0], [0, 0, h], [1, .8, .8, 1]);
    g.rect(wall, [xb, 0, 0], [0, -pz, 0], [0, 0, h], [.8, 1, 1, .8]);
  }
  // Spandrel: kit.x across the opening, kit.y metres below the sill (water streaks in the shader).
  g.rect(p.spandrelMat || wall, [xa, 0, 0], [xb - xa, 0, 0], [0, 0, za], [1, 1, 1, 1], [[0, za], [1, za], [1, 0], [0, 0]]);
  g.rect(p.spandrelMat || wall, [xa, 0, zb], [xb - xa, 0, 0], [0, 0, h - zb], [.85, .85, 1, 1]);
  if (p.lo) {
    // Far detail: the glass plane is enlarged by the reveal depth so oblique views never see past it.
    g.rect('glass', [xa - r, r, za - r], [xb - xa + 2 * r, 0, 0], [0, 0, zb - za + 2 * r], [.7, .7, .9, .9]);
  } else {
    // Reveal: jambs, sill and head soffit run back to the glass; darker towards the glass (cavity AO).
    g.rect(wall, [xa, 0, za], [0, r, 0], [0, 0, zb - za], [1, .55, .55, 1]);
    g.rect(wall, [xb, 0, za], [0, 0, zb - za], [0, r, 0], [1, 1, .55, .55]);
    g.rect(wall, [xa, 0, za], [xb - xa, 0, 0], [0, r, 0], [1, 1, .6, .6]);
    g.rect(wall, [xa, r, zb], [xb - xa, 0, 0], [0, -r, 0], [.5, .5, .8, .8]);
    g.rect('glass', [xa, r, za], [xb - xa, 0, 0], [0, 0, zb - za], [.75, .75, .95, .95]);
    // Frame: a slim surround on the glass plane, mullions and an optional transom.
    const f = p.frameW ?? .05, fd = .05;
    g.box('frame', xa, xb, r - fd, r, za, za + f, {skip: ['y+', 'z-']});
    g.box('frame', xa, xb, r - fd, r, zb - f, zb, {skip: ['y+', 'z+']});
    g.box('frame', xa, xa + f, r - fd, r, za + f, zb - f, {skip: ['y+', 'x-']});
    g.box('frame', xb - f, xb, r - fd, r, za + f, zb - f, {skip: ['y+', 'x+']});
    const m = p.mull ?? 0;
    for (let k = 1; k <= m; k++) {
      const x = xa + (xb - xa) * k / (m + 1);
      g.box('frame', x - f / 2, x + f / 2, r - fd, r, za + f, zb - f, {skip: ['y+', 'z-', 'z+']});
    }
    if (p.transom) g.box('frame', xa + f, xb - f, r - fd, r, za + p.transom, za + p.transom + f, {skip: ['y+', 'x-', 'x+']});
    if (p.sill) g.box(p.sillMat || 'trim', xa - .04, xb + .04, -p.sill, 0, za - .07, za, {skip: ['y+'], ao: [.8, .8, 1, 1]});
  }
  if (p.rib) { // full-height fin centred on x = 0 (the next bay's fin closes the far side)
    const {w: rw, d: rd} = p.rib;
    g.box(p.ribMat || 'rib', -rw / 2, rw / 2, -rd - pz, -pz, 0, h, {skip: ['y+', 'z-', 'z+']});
  }
  return g;
}

// Ground_Plinth_Storefront. p: {w, h, pier, pz, recess (glass depth .3-1.5), base: {h, d} (granite kick course),
// transom (height of the transom bar), mull, head (head band height), canopy: {d, z} optional}
export function plinthModule(p) {
  const g = new MeshBuilder(), {w, h} = p, pier = Math.min(p.pier ?? .7, w * .6), pz = p.pz ?? .05;
  const r = Math.max(p.recess ?? .6, .15), head = p.head ?? .9, xa = pier / 2, xb = w - pier / 2, base = p.base ?? {h: .45, d: .04};
  const wall = p.wallMat || 'plinth';
  // Piers to full height, head band over the glazing, base course stone projecting at the bottom.
  g.rect(wall, [-SEAM, -pz, -SEAM], [xa + SEAM, 0, 0], [0, 0, h + 2 * SEAM]);
  g.rect(wall, [xb, -pz, -SEAM], [w - xb + SEAM, 0, 0], [0, 0, h + 2 * SEAM]);
  backing(g, w, h, r + .3);
  if (pz > .005) {
    g.rect(wall, [xa, -pz, 0], [0, pz, 0], [0, 0, h], [1, .8, .8, 1]);
    g.rect(wall, [xb, 0, 0], [0, -pz, 0], [0, 0, h], [.8, 1, 1, .8]);
  }
  g.rect(wall, [xa, 0, h - head], [xb - xa, 0, 0], [0, 0, head], [.8, .8, 1, 1]);
  if (base.h > 0) g.box('base', -.01, w + .01, -pz - base.d, -pz, 0, base.h, {skip: ['y+', 'z-', 'x-', 'x+'], ao: [.75, .75, 1, 1]});
  const zb = h - head;
  if (p.lo) {
    g.rect('glass', [xa - r, r, base.h - r], [xb - xa + 2 * r, 0, 0], [0, 0, zb - base.h + 2 * r], [.6, .6, .85, .85]);
    return g;
  }
  // Recess: jambs and soffit back to the storefront glass, a kick plate under it.
  g.rect(wall, [xa, 0, 0], [0, r, 0], [0, 0, zb], [1, .5, .5, 1]);
  g.rect(wall, [xb, 0, 0], [0, 0, zb], [0, r, 0], [1, 1, .5, .5]);
  g.rect(wall, [xa, r, zb], [xb - xa, 0, 0], [0, -r, 0], [.45, .45, .75, .75]);
  g.rect('ground', [xa, 0, .01], [xb - xa, 0, 0], [0, r, 0], [.9, .9, .6, .6]);
  const kick = .35;
  g.rect('frame', [xa, r, 0], [xb - xa, 0, 0], [0, 0, kick], [.6, .6, .7, .7]);
  g.rect('glass', [xa, r, kick], [xb - xa, 0, 0], [0, 0, zb - kick], [.7, .7, .9, .9]);
  const f = .07, fd = .08, m = p.mull ?? 1;
  g.box('frame', xa, xb, r - fd, r, zb - f, zb, {skip: ['y+', 'z+']});
  g.box('frame', xa, xb, r - fd, r, kick, kick + f, {skip: ['y+', 'z-']});
  for (let k = 0; k <= m + 1; k++) {
    const x = Math.min(xb - f, Math.max(xa, xa + (xb - xa) * k / (m + 1) - f / 2));
    g.box('frame', x, x + f, r - fd, r, kick + f, zb - f, {skip: ['y+', 'z-', 'z+']});
  }
  if (p.transom) g.box('frame', xa, xb, r - fd, r, p.transom, p.transom + f, {skip: ['y+', 'x-', 'x+']});
  if (p.canopy) g.box('frame', 0, w, -p.canopy.d, -pz, p.canopy.z, p.canopy.z + .18, {ao: [.7, .7, 1, 1]});
  return g;
}

// Roof_Crown_HVAC: a packaged air handler (louvred casing, fan disc) in module space, 1 m grid units.
export function hvacModule() {
  const g = new MeshBuilder(), L = 2.4, D = 1.5, H = 1.3;
  g.box('metal', 0, L, 0, D, 0, H, {skip: ['z-'], ao: [.7, .7, 1, 1]});
  for (let k = 0; k < 6; k++) { // louvre slats on the long sides
    const z = .25 + k * .15;
    g.box('dark', .15, L - .15, -.03, 0, z, z + .05, {skip: ['y+', 'x-', 'x+']});
    g.box('dark', .15, L - .15, D, D + .03, z, z + .05, {skip: ['y-', 'x-', 'x+']});
  }
  g.prism('dark', circleRing([L * .3, D / 2], .45, 12), H, H + .12);
  g.prism('dark', circleRing([L * .72, D / 2], .45, 12), H, H + .12);
  return g;
}

// Curved fin (rib flare) in module space: a rib of width w rising from (inward 0) and bending outward by
// `out` metres over its height `h` (circular quadrant), e.g. The Metropolitan's ribs over the top storeys.
// down: the flare is at the foot instead (a sweeping arch from the ground up into the straight rib).
export function flareFinModule({w = .35, d = .7, h = 22, out = 3.2, n = 8, down = false}) {
  const g = new MeshBuilder(), pts = [];
  for (let k = 0; k <= n; k++) {
    const a = k / n * Math.PI / 2;
    pts.push(down ? [-out * (1 - Math.sin(a)), h * (1 - Math.cos(a))] : [-out * (1 - Math.cos(a)), h * Math.sin(a)]);
  }
  for (let k = 0; k < n; k++) {
    const [y0, z0] = pts[k], [y1, z1] = pts[k + 1];
    // Outer face (front), two sides, inner face; outer surface sits d in front of the fin's root line.
    const o0 = [y0 - d, z0], o1 = [y1 - d, z1];
    g.rect('rib', [-w / 2, o0[0], o0[1]], [w, 0, 0], [0, o1[0] - o0[0], o1[1] - o0[1]]);
    g.rect('rib', [w / 2, o0[0], o0[1]], [0, y0 - o0[0], 0], [0, o1[0] - o0[0], o1[1] - o0[1]], [1, .85, .85, 1]);
    g.rect('rib', [-w / 2, y0, z0], [0, o0[0] - y0, 0], [0, y1 - y0, z1 - z0], [.85, 1, 1, .85]);
    g.rect('rib', [w / 2, y0, z0], [-w, 0, 0], [0, y1 - y0, z1 - z0], [.7, .7, .7, .7]);
  }
  const [yt, zt] = pts[n];
  if (!down) g.rect('rib', [-w / 2, yt - d, zt], [w, 0, 0], [0, d, 0]);
  return g;
}

// ---------------------------------------------------------------------------------------------------------
// Layout: spec + LiDAR tiers -> instanced modules and merged meshes

const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// The tier outline the spec asks for: rect (min-area rectangle), poly (straightened LiDAR outline) or circle,
// then optional inset, rounded or chamfered corners.
export function tierRing(mass, t) {
  const src = (mass.tiers[t.src]?.polygons || []).map(p => ccw(p[0])).sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[t.part ?? 0];
  if (!src) return null;
  let r;
  if (t.shape === 'rect') r = rectRing(minRect(src));
  else if (t.shape === 'circle') { const c = centroid(src); r = circleRing(c, t.radius ?? Math.sqrt(Math.abs(ringArea(src)) / Math.PI), t.n ?? 40); }
  else r = t.straight === false ? simplify(src, t.simplify ?? 3) : straighten(simplify(src, t.simplify ?? 3), t.tol ?? 12);
  if (t.scale) { const c = centroid(r); r = r.map(p => [c[0] + (p[0] - c[0]) * t.scale, c[1] + (p[1] - c[1]) * t.scale]); }
  if (t.inset) r = offsetRing(r, -t.inset);
  if (t.round) r = roundCorners(r, t.round, t.seg ?? 4, t.minTurn ?? 30);
  if (t.chamfer) r = roundCorners(r, t.chamfer, 1, t.minTurn ?? 30, true);
  return ccw(r);
}

// Lay modules along each wall: n = round(L / w) bays of equal width; walls shorter than half a bay get a blank.
// skip(i) leaves a wall out (e.g. where a glazed atrium stands in front of the podium).
function layRow(ring, z, h, bay, out, key, blankKey, skip = null) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < .05 || skip?.(i)) continue;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const n = L < bay.w * .4 ? 0 : Math.max(1, Math.round(L / bay.w)); // short curve facets get one narrow bay
    if (!n) { out[blankKey].push(placement(a[0], a[1], z, d[0], d[1], L / bay.w, h / bay.h)); continue; }
    const bw = L / n;
    for (let k = 0; k < n; k++) out[key].push(placement(a[0] + d[0] * bw * k, a[1] + d[1] * bw * k, z, d[0], d[1], bw / bay.w, h / bay.h));
  }
}

// Corner posts: at every corner turning more than `minTurn` degrees, a prism wrapping the corner by the pier
// projection, so projecting piers of the two walls meet without a slot.
function cornerPosts(g, ring, z0, z1, pz, size, mat) {
  for (let i = 0; i < ring.length; i++) {
    const p = ring[(i + ring.length - 1) % ring.length], c = ring[i], q = ring[(i + 1) % ring.length];
    const d0 = norm2([c[0] - p[0], c[1] - p[1]]), d1 = norm2([q[0] - c[0], q[1] - c[1]]);
    const cr = d0[0] * d1[1] - d0[1] * d1[0], turn = Math.acos(Math.max(-1, Math.min(1, d0[0] * d1[0] + d0[1] * d1[1]))) * 180 / Math.PI;
    if (turn < 35 || cr < 0) continue; // only convex corners
    const n0 = [d0[1], -d0[0]], n1 = [d1[1], -d1[0]], e = pz + .02, s = size / 2;
    const m = norm2([n0[0] + n1[0], n0[1] + n1[1]]), k = Math.max(.35, m[0] * n0[0] + m[1] * n0[1]);
    const ring2 = [[c[0] - d0[0] * s, c[1] - d0[1] * s], [c[0] - d0[0] * s + n0[0] * e, c[1] - d0[1] * s + n0[1] * e],
      [c[0] + m[0] * e / k, c[1] + m[1] * e / k], [c[0] + d1[0] * s + n1[0] * e, c[1] + d1[1] * s + n1[1] * e], [c[0] + d1[0] * s, c[1] + d1[1] * s]];
    g.prism(mat, ring2, z0, z1, {top: false});
  }
}

// Setback_Transition: a profile [[out, z], ...] (out > 0 projects beyond the wall, z relative to the tier top)
// swept around the ring with mitred corners, closed by a roof-side return.
function sweepProfile(g, ring, ztop, profile, mat) {
  const R = ccw(ring), rings = profile.map(([o, z]) => ({r: offsetRing(R, o), z: ztop + z}));
  for (let j = 0; j < rings.length - 1; j++) {
    const A = rings[j], B = rings[j + 1];
    for (let i = 0; i < R.length; i++) {
      const i2 = (i + 1) % R.length;
      const a0 = [...A.r[i], A.z], a1 = [...A.r[i2], A.z], b0 = [...B.r[i], B.z], b1 = [...B.r[i2], B.z];
      const ao = B.z < A.z ? [.7, .7, .9, .9] : [1, 1, 1, 1];
      // Wind so the face points away from the building (outward/up for the profile's outside).
      g.tri(mat, a0, a1, b1, [[0, A.z], [1, A.z], [1, B.z]], [ao[0], ao[1], ao[2]]);
      g.tri(mat, a0, b1, b0, [[0, A.z], [1, B.z], [0, B.z]], [ao[0], ao[2], ao[3]]);
    }
  }
}

function hvacSpots(ring, n, rnd, margin = 3) {
  const R = ccw(ring), rect = minRect(R), out = [];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const s = (rnd() * 2 - 1) * rect.a, t = (rnd() * 2 - 1) * rect.b;
    const x = rect.c[0] + rect.u[0] * s + rect.v[0] * t, y = rect.c[1] + rect.u[1] * s + rect.v[1] * t;
    if (!insideRing(x, y, R) || edgeDistance(x, y, R) < margin) continue;
    if (out.some(o => Math.hypot(o[0] - x, o[1] - y) < 3.4)) continue;
    out.push([x, y, rect.u]);
  }
  return out;
}
export function insideRing(x, y, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function edgeDistance(x, y, r) {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L2));
    best = Math.min(best, Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t));
  }
  return best;
}

// Crown builders (Roof_Crown_HVAC). Each receives the merged builder, the tier ring, its top, the crown spec
// and the instance table; returns the height it adds above the roof (for bounds).
const CROWNS = {
  // A full-height flare of every rib over the top `h` metres (instanced fins along each wall).
  flareRibs(g, ring, top, c, inst, mods, bay) {
    const key = c.down ? 'Roof_Crown_HVAC:flareFoot' : 'Roof_Crown_HVAC:flare';
    mods[key] = flareFinModule({w: bay.rib?.w ?? .35, d: (bay.rib?.d ?? .6) + (bay.pz ?? 0), h: c.h, out: c.out, down: c.down});
    inst[key] = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < bay.w * .4) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = Math.max(1, Math.round(L / bay.w)), bw = L / n;
      for (let k = 0; k < n; k++) inst[key].push(placement(a[0] + d[0] * bw * k, a[1] + d[1] * bw * k, top - c.h, d[0], d[1]));
    }
    return 0;
  },
  // Round drum: wall bands [[height, material]] stacked from the roof, a projecting rim, a flat roof.
  drum(g, ring, top, c) {
    const cen = c.center || centroid(ring), R = c.radius, n = 48;
    let z = top;
    for (const [hh, mat, inset = 0] of c.bands) { g.prism(mat, circleRing(cen, R - inset, n), z, z + hh, {top: false}); z += hh; }
    if (c.rim) sweepProfile(g, circleRing(cen, R, n), z, [[0, -c.rim.h], [c.rim.d, -c.rim.h], [c.rim.d, 0], [-.3, 0]], c.rim.mat || 'trim');
    g.cap('roof', circleRing(cen, R - .3, n), z, true);
    return z - top;
  },
  // Hipped glass pyramid over the tier ring with stone hips, and an optional open-frame spire.
  pyramid(g, ring, top, c) {
    const R = ccw(ring), cen = centroid(R), apex = [cen[0], cen[1], top + c.h];
    for (let i = 0; i < R.length; i++) {
      const a = [...R[i], top], b = [...R[(i + 1) % R.length], top];
      g.tri(c.mat || 'glass', a, b, apex, [[0, 0], [1, 0], [.5, 1]], [.9, .9, 1]);
    }
    const ringT = offsetRing(R, .25);
    for (let i = 0; i < R.length; i++) { // hip ribs: thin prisms from each corner to the apex
      const p = [...ringT[i], top], d = [apex[0] - p[0], apex[1] - p[1], apex[2] - p[2]];
      const L = Math.hypot(d[0], d[1]) || 1, s = [-d[1] / L * .18, d[0] / L * .18, 0];
      g.rect(c.ribMat || 'trim', [p[0] - s[0], p[1] - s[1], p[2] + .15], [2 * s[0], 2 * s[1], 0], [d[0], d[1], d[2]]);
    }
    if (c.spire) spire(g, apex, c.spire);
    return c.h + (c.spire?.h || 0);
  },
  // A glass box (Tower 280's top floors) on part of the roof, with mullion lines from the glass texture.
  glassBox(g, ring, top, c) {
    const r = c.inset ? offsetRing(ring, -c.inset) : ring;
    g.prism('glassTop', r, top, top + c.h, {topMat: 'roof'});
    sweepProfile(g, r, top + c.h, [[0, 0], [.25, 0], [.25, .6], [-.2, .6]], 'trim');
    return c.h + .6;
  },
  // Mechanical penthouse with louvres on a LiDAR-measured roof part.
  penthouse(g, ring, top, c) {
    g.prism(c.mat || 'louvre', ring, top, top + c.h, {topMat: 'roof'});
    sweepProfile(g, ring, top + c.h, [[0, 0], [.2, 0], [.2, .35], [-.2, .35]], c.capMat || 'trim');
    return c.h + .35;
  },
};

function spire(g, base, s) {
  // Four-legged open frame: legs converge to a mast; horizontal rings every few metres.
  const {h, w = 2.2, mast = .25, mat = 'spire'} = s, rings = Math.max(2, Math.round(h / 3));
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (k, t) => { const f = (1 - t) * w / 2 + t * mast; return [base[0] + legs[k][0] * f, base[1] + legs[k][1] * f, base[2] + t * h * .75]; };
  for (let k = 0; k < 4; k++) strut(g, at(k, 0), at(k, 1), .09, mat);
  for (let j = 1; j <= rings; j++) { const t = j / (rings + 1); for (let k = 0; k < 4; k++) strut(g, at(k, t), at((k + 1) % 4, t), .05, mat); }
  strut(g, [base[0], base[1], base[2] + h * .75], [base[0], base[1], base[2] + h], .08, mat);
}
// Square strut between two points.
function strut(g, a, b, r, mat) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
  if (L < 1e-6) return;
  const t = d.map(v => v / L), up = Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0];
  let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
  const Lu = Math.hypot(...u); u = u.map(v => v / Lu * r);
  const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [u[0] * p + v[0] * q, u[1] * p + v[1] * q, u[2] * p + v[2] * q]);
  for (let k = 0; k < 4; k++) {
    const p = c[k], q = c[(k + 1) % 4];
    g.rect(mat, add(a, p), [q[0] - p[0], q[1] - p[1], q[2] - p[2]], d);
  }
}

// Wintergarden: a sloped glass greenhouse on a ring, walls of glass with a mullion grid and a mono-pitch roof
// rising from `h0` at the low side to `h1`.
function greenhouse(g, ring, base, w) {
  const R = ccw(ring), rect = minRect(R), lo = base + w.h0, hi = base + w.h1;
  const zAt = (x, y) => { const t = ((x - rect.c[0]) * rect.v[0] + (y - rect.c[1]) * rect.v[1]) / (2 * rect.b) + .5; return lo + (hi - lo) * Math.max(0, Math.min(1, t)); };
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length], za = zAt(...a), zb = zAt(...b);
    g.tri('glassAtrium', [...a, base], [...b, base], [...b, zb]);
    g.tri('glassAtrium', [...a, base], [...b, zb], [...a, za]);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.8));
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; strut(g, [x, y, base], [x, y, zAt(x, y)], .06, 'frame'); }
    for (const z of [base + 3, base + 6.5]) if (z < Math.min(za, zb)) strut(g, [...a, z], [...b, z], .05, 'frame');
  }
  for (const [i, j, k] of triangulate(R)) g.tri('glassAtrium', [...R[i], zAt(...R[i])], [...R[j], zAt(...R[j])], [...R[k], zAt(...R[k])]);
  for (let s = -rect.a; s <= rect.a; s += 1.8) { // roof glazing bars across the slope
    const p = [rect.c[0] + rect.u[0] * s - rect.v[0] * rect.b, rect.c[1] + rect.u[1] * s - rect.v[1] * rect.b];
    const q = [rect.c[0] + rect.u[0] * s + rect.v[0] * rect.b, rect.c[1] + rect.u[1] * s + rect.v[1] * rect.b];
    if (insideRing((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, R)) strut(g, [...p, zAt(...p) + .06], [...q, zAt(...q) + .06], .05, 'frame');
  }
}

// planBuilding(spec, mass, {lo, heightAt}) -> {modules: {name: MeshBuilder}, instances: {name: [matrix16]},
// merged: MeshBuilder, base, top, stats}. mass = {base, tiers: [{top, polygons}]} (LiDAR massing).
// heightAt(x, y) gives the ground for the concrete curb apron (defaults to the LiDAR base).
// Pick the outward-facing East Main frontage in local east/north metres.
// Only replace edges with a clear street orientation.
export const facesNorth = style => ['hotel','alliance','annex'].includes(style);

export function streetEdges(ring, opposite = false) {
  const sign = opposite ? -1 : 1;
  const edges = [];
  for (let i=0; i<ring.length; i++) {
    const [x,y] = ring[i], b = ring[(i+1)%ring.length];
    const dx = b[0]-x, dy = b[1]-y, len = Math.hypot(dx,dy);
    if (len < 1 || sign*(.964*dx+.267*dy) < .92*len) continue;
    edges.push({i,x,y,len,dx:dx/len,dy:dy/len,depth:sign*(.267*x-.964*y)});
  }
  const front = Math.max(...edges.map(e=>e.depth));
  return edges.filter(e=>front-e.depth < 1.5 && e.len >= 4);
}

// A compact stroke alphabet for the fictional shop signs. Local units are
// one half-cap-height. Each pair of digits denotes one x,y coordinate.
const SIGN_STROKES = {
  A:'00 14 20/02 22', B:'00 04 23 12 02/12 21 20 00', C:'24 04 00 20',
  D:'00 04 14 23 21 10 00', E:'24 04 00 20/02 22', F:'00 04 24/02 22',
  G:'24 04 00 20 22 12', H:'00 04/20 24/02 22', I:'04 24/14 10/00 20',
  K:'00 04/24 02 20', L:'04 00 20', M:'00 04 12 24 20', N:'00 04 20 24',
  O:'00 04 24 20 00', P:'00 04 24 22 02', R:'00 04 24 22 02/12 20',
  S:'24 04 02 22 20 00', T:'04 24/14 10', U:'04 00 20 24', V:'04 10 24',
  W:'04 00 12 20 24', Y:'04 12 24/12 10', '0':'00 04 24 20 00',
  '1':'03 14 10/00 20', '2':'04 24 22 02 00 20', '3':'04 24 20 00/02 22',
  '4':'04 02 22/24 20', '5':'24 04 02 22 20 00', '9':'20 24 04 02 22'
};

export function signLetters(g, label, center, z, depth, width, height) {
  const scale = Math.min(height/4, width/(4*label.length-2));
  const left = center - (2*label.length-1)*scale;
  [...label].forEach((ch,i)=>{
    if (ch === ' ') return;
    for (const path of SIGN_STROKES[ch].split('/')) {
      const points=path.split(' ');
      for (let j=1;j<points.length;j++) {
        const [x,y]=[...points[j-1]].map(Number), [u,v]=[...points[j]].map(Number);
        const dx=u-x, dy=v-y, r=.17/Math.hypot(dx,dy);
        const a=[left+scale*(4*i+x-r*dx+r*dy),-depth,z+scale*(y-2-r*dy-r*dx)];
        g.rect('letter',a,[scale*dx*(1+2*r),0,scale*dy*(1+2*r)],[-2*r*dy*scale,0,2*r*dx*scale]);
      }
    }
  });
}

// Architectural studies from street photographs. Distances are estimates in
// metres. No photographic pixels are embedded. The back and sides retain bays.
function streetFace(style, w, h, lo) {
  const g = new MeshBuilder();
  const slab = (mat,x,X,z,Z,d=.08,back=0) => {
    if (X>x && Z>z) g.box(mat,x,X,-d,-back,z,Z,{skip:['y+']});
  };
  // Offset the doors behind a projecting surround. Keep the existing walkable
  // footprint and gameplay entrance coordinates independent of visual details.
  const entry=(center,width,height,label,finish='enamel',canopy=false)=>{
    if (lo || width<1.9 || height<2.55) return;
    const a=center-width/2, b=center+width/2;
    const top=Math.min(2.65,height-.6), door=Math.min(1.05,width*.41);
    slab('dark',a,b,.02,top+.18,.35);
    for(const side of [-1,1]) {
      const u=center+side*door/2;
      slab('glass',u-door/2+.05,u+door/2-.05,.18,top-.08,.365,.35);
      slab('metal',u-door/2+.05,u+door/2-.05,.04,.19,.383,.35);
      const handle=center+side*.14;
      slab('letter',handle-.022,handle+.022,.82,1.37,.46,.39);
      for(const z of [.85,1.31]) slab('metal',handle-.021,handle+.021,z,z+.03,.44,.36);
    }
    for(const u of [a,b-.15]) slab(finish,u,u+.15,0,top+.15,.55,.2);
    slab(finish,a,b,top,top+.56,.56,.2);
    signLetters(g,label,center,top+.28,.574,width*.88,.285);
    if(canopy) {
      slab(finish,a-.14,b+.14,top+.56,top+.69,1.2,.15);
      slab('metal',a-.15,b+.15,top+.55,top+.59,1.22,1.19);
    }
  };
  const awning=(a,b,z,label,mat)=>{
    if (lo || b-a<1.4 || z<2.55) return;
    const width=b-a;
    // Barrel-shaped fabric canopy with a scalloped hem and radial end caps.
    const arc=(x,t)=>[x,-.21-.91*Math.cos(t),z+.6*Math.sin(t)];
    for(let k=0;k<10;k++){
      const t=k*Math.PI/20,u=(k+1)*Math.PI/20;
      const P=arc(a,t), Q=arc(a,u);
      g.rect(mat,P,[width,0,0],[0,Q[1]-P[1],Q[2]-P[2]]);
      g.tri(mat,[a,-.21,z],P,Q);
      g.tri(mat,[b,-.21,z],arc(b,u),arc(b,t));
    }
    const folds=Math.ceil(width/.28);
    for(let i=0;i<folds;i++){
      const x=a+width*(i+.5)/folds;
      const hem=t=>[x-width*.5/folds*Math.cos(t),-1.118,z-.28-.085*Math.sin(t)];
      for(let j=0;j<5;j++) g.tri(mat,[x,-1.118,z-.28],hem(j*Math.PI/5),hem((j+1)*Math.PI/5));
    }
    slab(mat,a,b,z-.28,z,1.12,1.05);
    slab('letter',a,b,z-.29,z-.265,1.13,1.1);
    signLetters(g,label,(a+b)/2,z-.13,1.14,width*.85,.175);
    for(const x of [a+.04,b-.04]) slab('frame',x-.025,x+.025,z-.02,z+.02,1.075,.14);
  };
  const noise=mulberry(hashStr(style));
  const grid = (x,X,z,Z,n,m,mat='glass',bars='frame',depth=.11) => {
    // Choose entire openings, consistently across both levels of detail.
    const pane=mat==='glass' && z>=4 && n===1 &&
      hashStr(style+':'+x.toFixed(2)+':'+z.toFixed(2))%10<3 ? 'evening' : mat;
    if (lo || mat!=='glass') slab(pane,x,X,z,Z,depth);
    else {
      // Separate panes, with shared materials. A slight change in plane angle
      // breaks up HDR reflections across the mullions without extra draws.
      const dx=(X-x)/n, dz=(Z-z)/m;
      for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
        const t=.62+.38*noise(), tilt=(noise()-.5)*Math.min(.016,dx*.022);
        g.rect(pane,[x+i*dx,-depth-tilt/2,z+j*dz],[dx,tilt,0],[0,0,dz],
          [.69*t,.69*t,t,t]);
      }
    }
    const r=lo ? .045 : .033;
    for(let k=0;k<=n;k++) {
      const u=x+(X-x)*k/n;
      slab(bars,u-r,u+r,z,Z,depth+.044,depth);
    }
    for(let k=0;k<=m;k++) {
      const v=z+(Z-z)*k/m;
      slab(bars,x,X,v-r,v+r,depth+.045,depth);
    }
  };
  // A segmented arch with an inner return, individual stone joints and
  // a projecting keystone. The glass sits behind the masonry.
  const archTrim=(c,z,rx,ry)=>{
    const band=Math.min(.16,rx*.25), count=13;
    const point=(angle,add,depth)=>[c+(rx+add)*Math.cos(angle),-depth,z+(ry+add)*Math.sin(angle)];
    for(let i=0;i<count;i++){
      const a=Math.PI*i/count,b=Math.PI*(i+1)/count, key=i===6;
      const d=key ? .285 : .195, outer=band*(key?1.45:1);
      const A=point(a,0,d),B=point(b,0,d),C=point(b,outer,d),D=point(a,outer,d);
      const E=point(a,0,-.21),F=point(b,0,-.21);
      g.tri('trim',A,D,C,undefined,[.92,1,1]);
      g.tri('trim',A,C,B,undefined,[.92,1,.89]);
      g.tri('trim',A,B,F,undefined,[.87,.87,.42]);
      g.tri('trim',A,F,E,undefined,[.87,.42,.42]);
      if(key) for(const [u,v] of [[A,D],[C,B]]){
        const p=[u[0],-.17,u[2]],q=[v[0],-.17,v[2]];
        g.tri('trim',u,p,q); g.tri('trim',u,q,v);
      }
      if(i>0) strut(g,A,D,.009,'base');
    }
  };
  // A shallow display case rather than a painted pane. The frame, shelves,
  // pendant lights and back wall move relative to one another as the player walks.
  const display=(a,b,z,i)=>{
    const span=b-a,mid=(a+b)/2;
    const box=(mat,x,X,y,Y,l,h)=>g.box(mat,x,X,y,Y,l,h);
    box('interior',a,b,1.48,1.54,.35,z);
    box('frame',a,b,-.1,1.5,.33,.41);
    box('frame',a,b,-.1,1.5,z-.22,z);
    for(const x of [a,b-.055]) box('frame',x,x+.055,-.1,1.5,.36,z);
    const top=Math.min(z-.38,2.75);
    for(let j=0;j<3;j++){
      const level=.7+j*.43;
      box('trim',a+.11,b-.11,.85,1.43,level,level+.055);
      for(let k=0;k<5;k++){
        const c=a+span*(.16+k*.17);
        const ht=.13+.19*noise();
        box(['enamel','letter','wine','blind'][(j+k+i)%4],c-.105,c+.105,1,1.22,level+.055,level+.055+ht);
      }
    }
    for(const x of [mid-span*.24,mid+span*.24]) {
      strut(g,[x,.49,z-.2],[x,.49,top],.014,'frame');
      g.prism('metal',circleRing([x,.49],.16,10),top-.1,top);
      g.prism('light',circleRing([x,.49],.13,10),top-.17,top-.095);
    }
    g.rect('display',[a,-.11,.4],[span,0,0],[0,0,z-.6]);
    slab('frame',mid-.032,mid+.032,.4,z,.16,.09);
    slab('frame',a,b,top-.04,top+.035,.16,.09);
  };
  const windows = (x,X,z,Z,n,m,mat,ratio=.55,arch=false) => {
    const bw=(X-x)/n, fh=(Z-z)/m;
    if(lo) slab(mat,x,X,z,Z,.015,-.22);
    else slab('dark',x,X,z,Z,-.24,-.28);
    for(let j=0;j<m;j++) for(let i=0;i<n;i++) {
      const c=x+(i+.5)*bw, a=c-ratio*bw/2,b=c+ratio*bw/2;
      const low=z+(j+.16)*fh, top=z+(j+.86)*fh;
      const radius=arch?Math.min((b-a)/2,fh*.32):0;
      const face=lo ? .035 : -.19;
      if(!lo) {
        const left=x+i*bw, right=left+bw, bottom=z+j*fh;
        const block=(u,v,l,r)=>slab(mat,u,v,l,r,.015,-.245);
        block(left,a,bottom,bottom+fh); block(b,right,bottom,bottom+fh);
        block(a,b,bottom,low); block(a,b,top,bottom+fh);
        if(arch) {
          // Spandrel above the curved opening, cut to the same arc as the fanlight.
          const arc=t=>[c+(b-a)*.5*Math.cos(t),-.015,top-radius+radius*Math.sin(t)];
          for(let k=0;k<12;k++){
            const P=arc(k*Math.PI/12),Q=arc((k+1)*Math.PI/12);
            const U=[P[0],-.015,top],V=[Q[0],-.015,top];
            g.tri(mat,P,U,V);g.tri(mat,P,V,Q);
          }
          archTrim(c,top-radius,(b-a)/2,radius);
          for(const v of [-.72,0,.72]) strut(g,[c,.14,top-radius],[c+v*(b-a)/2,.14,top-radius+radius*Math.sqrt(1-v*v)],.022,'frame');
        } else {
          slab('trim',a-.1,b+.1,top,top+.1,.17,.014);
          slab(mat,a-.16,b+.16,top+.1,top+.15,.23,.014);
        }
        for(const u of [a-.09,b]) slab('trim',u,u+.09,low,top-radius,.16,.01);
      }
      grid(a,b,low,top-radius,1,lo?1:2,'glass','frame',face);
      if(arch) for(let k=0;k<12;k++) {
        const point=t=>[c+(b-a)*.5*Math.cos(t),-face-.001,top-radius+radius*Math.sin(t)];
        g.tri('glass',[c,-face-.001,top-radius],point(k*Math.PI/12),point((k+1)*Math.PI/12));
      }
      if(!lo) {
        slab('trim',a-.08,b+.08,low-.1,low,.24);
        // Runoff below the sill. AO also survives GLB export without shaders.
        const drop=Math.min(.76,fh*.15), shade=.64+noise()*.19;
        if(drop>.11) g.rect(mat,[a,-.019,low-drop],[b-a,0,0],[0,0,drop-.1],
          [1,1,shade,shade],[[0,drop],[1,drop],[1,0],[0,0]]);
        if(!arch && noise()<.38) {
          const blind=(top-low)*(.18+noise()*.44);
          slab('blind',a+.055,b-.055,top-blind,top-.045,-.175,-.185);
        }
      }
    }
    for(let i=0;i<=n;i++) {
      const c=x+i*bw, r=bw*(1-ratio)*.34;
      slab(mat,Math.max(x,c-r),Math.min(X,c+r),z,Z,.16,.015);
    }
  };
  const shop=(x,X,z,n,mat='trim')=>{
    const show=!lo && z>=3.35 && (X-x)/n>2.55 && ['granite','corner','loft','hotel','alliance','annex'].includes(style);
    if(!show) grid(x,X,0,z,n*2,2);
    else for(let i=0;i<n;i++){
      const width=(X-x)/n, a=x+i*width, b=a+width;
      if(Math.abs(i+.5-n/2)<1) grid(a,b,0,z,2,2);
      else display(a+.235,b-.235,z,i);
    }
    for(let k=0;k<=n;k++){
      const u=x+(X-x)*k/n;
      slab(mat,Math.max(x,u-.24),Math.min(X,u+.24),0,z,.32);
    }
    slab(mat,x,X,z-.34,z,.41);
    if(!lo) {
      const bay=(X-x)/n;
      for(let i=0;i<n;i++) {
        const a=x+i*bay+.24,b=x+(i+1)*bay-.24;
        slab('base',a,b,0,.37,.22);
        slab('metal',a,b,.37,.41,.25);
      }
    }
  };
  const ground=Math.min(4.5,h*.32);
  switch(style) {
    case 'granite': {
      const podium=h*.32;
      shop(0,w,h*.16,6);
      if(!lo && w>12 && h>18) {
        for(const i of [0,1,2,4,5,6]){
          const u=.22+(w-.44)*i/6;
          for(const [r,l,v] of [[.34,0,.46],[.29,.46,.62],[.24,.62,h*.16-.78],[.29,h*.16-.78,h*.16-.61],[.36,h*.16-.61,h*.16-.38]])
            g.prism('trim',circleRing([u,-.25],r,14),l,v);
        }
        for(let i=0;i<24;i++){
          const u=w*(i+.5)/24;
          slab('trim',u-.14,u+.14,h-.96,h-.22,.47);
          slab('wall',u-.18,u+.18,h-.52,h-.27,.63);
        }
      }
      windows(0,w,h*.16,podium,10,2,'trim',.62,true);
      windows(0,w,podium,h*.9,11,7,'wall',.48);
      windows(0,w,h*.9,h,13,1,'wall',.49,true);
      for (const z of [podium,.81*h,.9*h]) slab('trim',0,w,z-.22,z+.08,.46);
      for(let k=0;k<32;k++) slab('trim',k*w/32,(k+.5)*w/32,.9*h-.51,.9*h-.22,.37);
      break;
    }
    case 'atrium':
      slab('wall',0,w,0,h);
      grid(.045*w,.27*w,0,h,3,6);
      if(!lo && w>=10){
        const r=w*.1125;
        for(let i=0;i<20;i++){
          const p=t=>[w*.1575+r*Math.cos(t),-.15,h+.52+1.45*Math.sin(t)];
          const P=p(i*Math.PI/20),Q=p((i+1)*Math.PI/20);
          g.tri('glass',[w*.1575,-.15,h+.52],P,Q);
          strut(g,P,Q,.066,'metal');
        }
        for(const u of [.045,.1575,.27]) strut(g,[u*w,-.215,ground],[u*w,-.215,h+(u===.1575?1.96:.54)],.055,'metal');
      }
      grid(.32*w,.96*w,ground,h-.45,8,6);
      shop(0,w,ground,3,'wall');
      for(const u of [0,.27,.96]) slab('wall',u*w,(u+.04)*w,0,h,.38);
      break;
    case 'bronze':
      grid(0,w,0,h,Math.max(1,Math.round(w/1.8)),Math.max(3,Math.round(h/1.85)));
      grid(w*.42,w*.58,0,ground,4,2,'dark','metal',.2);
      slab('dark',w*.4,w*.6,ground-.35,ground,.65);
      break;
    case 'retail':
      slab('wall',0,w,0,h);
      shop(0,w,ground,6,'dark');
      slab('dark',0,w,ground-.68,ground+1,.48);
      for(let k=0;k<6;k++) slab('trim',w*(.18+.12*k),w*(.2+.12*k),ground+1,h-.56,.22);
      break;
    case 'loft':
      shop(0,w,ground,3,'dark');
      grid(0,w,ground,h,6,6);
      for(let k=0;k<7;k++) {
        const z=ground+(h-ground)*k/6;
        slab('dark',0,w,z-.41,z,.23);
      }
      for(const u of [0,.945]) slab('dark',w*u,w*(u+.055),0,h,.28);
      break;
    case 'arcade':
      slab('wall',0,w,0,h);
      grid(.31*w,.69*w,0,h-.4,8,7,'glass','metal');
      if(!lo && w>=10) for(let j=0;j<3;j++){
        const cx=w*(.375+j*.125), z=h*.74;
        for(let i=0;i<24;i++){
          const P=t=>[cx+.055*w*Math.cos(t),-.21,z+.055*w*Math.sin(t)];
          strut(g,P(i*Math.PI/12),P((i+1)*Math.PI/12),.046,'metal');
        }
      }
      for(const u of [.16,.72]) {
        slab('trim',u*w,(u+.12)*w,ground,h,.17);
        for(const offset of [.015,.052,.089]) slab('metal',(u+offset)*w,(u+offset+.012)*w,ground,h,.21);
      }
      slab('metal',0,w,ground-.45,ground,1.1);
      grid(.37*w,.63*w,0,ground-.46,6,2,'glass','frame',.23);
      break;
    case 'corner':
      shop(0,w,ground,5);
      windows(0,w*.27,ground,h,3,3,'trim',.66);
      windows(w*.27,w*.62,ground,h,3,3,'wall');
      windows(w*.62,w,ground,h,3,3,'rose');
      slab('copper',w*.62,w,h-.45,h,.55);
      break;
    case 'alliance': {
      const belt=h*.235, crown=h*.82;
      shop(0,w,ground,5);
      grid(w*.16,w*.84,ground,belt,9,3);
      for(const x of [0,w*.84]) windows(x,x+w*.16,ground,belt,1,2,'wall',.42);
      for(const i of [1,2]){
        const u=w*(.16+.68*i/3);
        slab('trim',u-.38,u+.38,ground,belt,.4);
      }
      for(let i=0;i<5;i++){
        const x=w*i/5, X=w*(i+1)/5;
        windows(x,X, belt,crown,2,10,'wall',.63);
        windows(x,X,crown,h,2,3,'trim',.65);
        if(!lo) for(let j=0;j<8;j++){
          const u=x+(j+.5)*(X-x)/8;
          slab('wall',u-.065,u+.065,h-.54,h-.24,.47);
        }
      }
      for(const z of [belt,belt+h*.06,crown,h]){
        slab('trim',0,w,z-.24,z,.58);
        slab('wall',0,w,z-.36,z-.24,.32);
      }
      break;
    }
    case 'annex':
      shop(0,w,ground,3);
      slab('wall',0,w,ground,h,.14);
      if(!lo) for(let i=0;i<36;i++) {
        const x=w*i/36;
        slab('metal',x,x+.035,ground,h,.21,.14);
      }
      slab('trim',0,w,h-.17,h,.32);
      break;
    case 'hotel':
      shop(0,w,ground,4);
      windows(0,w,ground,h,5,4,'wall',.7);
      for(let k=1;k<4;k++) {
        const u=w*k/5;
        slab('dark',u+.24,u+w/5-.24,ground+.2,h-.36,.18);
        grid(u+.38,u+w/5-.38,ground+.32,h-.6,1,4,'glass','metal',.2);
      }
      slab('metal',0,w,ground-.15,ground,1.15);
      break;
    default: throw new Error('Unknown street face '+style);
  }
  if (!lo && w>=6) {
    const bay=w/6;
    switch(style) {
      case 'granite':
        entry(w*.5,Math.min(4.1,w*.3),h*.16,'130 MAIN','dark',true);
        awning(.22,bay*2-.22,3.1,'FLOUR CITY','enamel');
        awning(4*bay+.22,w-.22,3.1,'COFFEE','enamel');
        break;
      case 'atrium': entry(w*.157,w*.216,ground,'ATRIUM','dark'); break;
      case 'bronze': entry(w*.5,w*.155,ground,'150','dark'); break;
      case 'retail':
        entry(w*.5,bay*.94,ground,'MARKET','dark');
        signLetters(g,'MAIN STREET MARKET',w*.5,ground+.19,.5,w*.78,.77);
        break;
      case 'loft': entry(w*.5,w*.31,ground,'190','enamel',true); break;
      case 'arcade':
        entry(w*.5,w*.25,ground,'200 EAST','dark');
        slab('dark',w*.845,w*.995,h-1.55,h-.41,.15);
      signLetters(g,'200',w*.92,h-.96,.17,w*.12,.73);
        break;
      case 'corner':
        entry(w*.5,w*.18,ground,'DELI','enamel');
        awning(.2,w*.27,3,'RECORDS','wine');
        awning(w*.62,w-.2,3,'BAKERY','enamel');
        break;
      case 'alliance': entry(w*.5,w*.245,ground,'ALLIANCE','dark',true); break;
      case 'annex': entry(w*.5,w*.32,ground,'155 MAIN','enamel',true); break;
      case 'hotel': entry(w*.5,w*.34,ground,'EAST MAIN HOTEL','dark',true); break;
    }
  }
  return g;
}

export function planBuilding(spec, mass, {lo = false, heightAt = null} = {}) {
  const base = mass.base, modules = {}, instances = {}, merged = new MeshBuilder(), rnd = mulberry(hashStr(spec.id || spec.name || 'kit'));
  const tiers = [];
  let top = base, chain = base;
  for (const t of spec.tiers) {
    const ring = tierRing(mass, t);
    if (!ring) continue;
    // Tiers stack: each starts on the previous one's roof unless it names its own start (greenhouses stand apart).
    const z0 = t.from != null ? base + t.from : t.kind === 'greenhouse' ? base : chain;
    const z1 = t.to != null ? base + t.to : mass.tiers[t.src].top;
    tiers.push({t, ring, z0, top: z1});
    if (t.kind !== 'greenhouse') chain = z1;
    top = Math.max(top, z1);
  }
  const bayOf = name => {
    const p = spec.bays[name];
    if (!p) throw new Error(`kit spec ${spec.id}: no bay '${name}'`);
    const key = `Repeatable_Mid_Bay:${name}`, blank = `Repeatable_Mid_Bay:${name}:blank`;
    if (!modules[key]) {
      modules[key] = bayModule({...p, lo}); instances[key] = [];
      modules[blank] = bayModule({...p, blank: true}); instances[blank] = [];
    }
    return {p, key, blank};
  };
  for (const {t, ring, z0, top: z1} of tiers) {
    if (t.kind === 'greenhouse') { greenhouse(merged, ring, base, t.greenhouse); continue; }
    if (t.kind === 'solid') { // plain stone or concrete mass (podium walls without windows)
      merged.prism(t.mat || 'wall', ring, z0 - (z0 === base ? 3 : 0), z1, {topMat: 'roof'});
      if (t.cornice) sweepProfile(merged, ring, z1, t.cornice, t.corniceMat || 'trim');
      continue;
    }
    let z = z0;
    const keep = t.skipInside && tierRing(mass, t.skipInside), grown = keep && offsetRing(keep, 1);
    const custom = new Set();
    if (t.front) {
      for (const e of streetEdges(ring, facesNorth(t.front))) {
        const key = 'East_Main_' + t.front + '_' + e.i;
        modules[key] = streetFace(t.front, e.len, z1-z0, lo);
        instances[key] = [placement(e.x,e.y,z0,e.dx,e.dy)];
        custom.add(e.i);
      }
    }
    const inside = grown ? i => { const a = ring[i], b = ring[(i + 1) % ring.length]; return insideRing((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, grown); } : null;
    const skip = i => custom.has(i) || inside?.(i);
    // Walls start below grade so sloping streets never show a gap under the building.
    const below = z0 === base ? 3 : 0;
    if (below) merged.prism(t.plinth ? spec.plinth.wallMat || 'plinth' : 'wall', ring, z0 - below, z0, {top: false});
    if (t.plinth) {
      const p = spec.plinth, key = 'Ground_Plinth_Storefront';
      if (!modules[key]) { modules[key] = plinthModule({...p, lo}); instances[key] = []; modules[key + ':blank'] = bayModule({w: p.w, h: p.h, blank: true, wallMat: p.wallMat || 'plinth'}); instances[key + ':blank'] = []; }
      layRow(ring, z, p.h, p, instances, key, key + ':blank', skip);
      cornerPosts(merged, ring, z - below, z + p.h, p.pz ?? .05, p.pier ?? .7, p.wallMat || 'plinth');
      z += p.h;
    }
    const floors = Math.max(1, t.floors || Math.round((z1 - z) / 3.8));
    const fh = (z1 - z) / floors;
    for (let k = 0; k < floors; k++) {
      const rowName = (t.rows || []).find(r => { const i = r.at < 0 ? floors + r.at : r.at; return k >= i && k < i + (r.n || 1); })?.bay || t.bay;
      const b = bayOf(rowName);
      layRow(ring, z + k * fh, fh, b.p, instances, b.key, b.blank, skip);
    }
    const mid = spec.bays[t.bay];
    cornerPosts(merged, ring, z, z1, mid.pz ?? 0, mid.pier ?? .4, mid.cornerMat || mid.wallMat || 'wall');
    // Roof slab, then the Setback_Transition profile at the tier's top edge.
    merged.cap('roof', ring, z1 - .02, true);
    sweepProfile(merged, ring, z1, t.cornice || spec.cornice || [[0, -.6], [.12, -.6], [.12, .5], [-.3, .5]], t.corniceMat || spec.corniceMat || 'trim');
    if (t.belt) for (const at of [].concat(t.belt.at)) sweepProfile(merged, ring, (at < 0 ? z1 : z0) + at, t.belt.profile || [[0, -.25], [.15, -.25], [.15, 0], [0, 0]], t.belt.mat || 'trim');
    for (const c of t.crowns || []) {
      const cr = c.src != null ? tierRing(mass, c) : ring;
      if (!cr) continue;
      top = Math.max(top, z1 + (CROWNS[c.kind](merged, cr, c.at != null ? base + c.at : z1, c, instances, modules, mid) || 0));
    }
    // Air handlers on the roof (positions estimated; seeded by the building ID so they never move).
    if (t.hvac) {
      if (!modules.Roof_Crown_HVAC) { modules.Roof_Crown_HVAC = hvacModule(); instances.Roof_Crown_HVAC = []; }
      for (const [x, y, u] of hvacSpots(t.hvacRing ? tierRing(mass, t.hvacRing) : ring, t.hvac, rnd)) {
        const flip = rnd() < .5 ? 1 : -1;
        instances.Roof_Crown_HVAC.push(placement(x, y, z1 + .3, u[0] * flip, u[1] * flip));
      }
    }
  }
  // Concrete curb apron where the ground tier meets the sidewalk: a 0.6 m strip following the ground.
  if (spec.apron !== false && tiers.length) {
    const r0 = tiers[0].ring, r1 = offsetRing(r0, spec.apronWidth ?? .6), hg = heightAt || (() => base);
    for (let i = 0; i < r0.length; i++) {
      const i2 = (i + 1) % r0.length, a = r0[i], b = r0[i2], c = r1[i2], d = r1[i];
      const za = hg(a[0], a[1]) + .03, zb = hg(b[0], b[1]) + .03, zc = hg(c[0], c[1]) + .02, zd = hg(d[0], d[1]) + .02;
      merged.tri('apron', [...a, za], [...d, zd], [...c, zc], [a, d, c], [.7, 1, 1]);
      merged.tri('apron', [...a, za], [...c, zc], [...b, zb], [a, c, b], [.7, 1, .7]);
    }
  }
  const stats = {instances: Object.fromEntries(Object.entries(instances).map(([k, v]) => [k, v.length])), triangles: 0};
  for (const [k, m] of Object.entries(modules)) stats.triangles += countTris(m) * instances[k].length;
  stats.triangles += countTris(merged);
  return {id: spec.id, name: spec.name, modules, instances, merged, base, top, tiers: tiers.map(t => ({ring: t.ring, z0: t.z0, top: t.top})), stats};
}
export const countTris = m => [...m.parts.values()].reduce((s, p) => s + p.pos.length / 9, 0);

// ---------------------------------------------------------------------------------------------------------
// Procedural PBR texture sets (tileable): albedo, normal, roughness and ambient occlusion from one height
// field per surface kind. Albedo is a neutral variation around white; the material colour tints it.

function lattice(period, seed) {
  const r = mulberry(seed), v = new Float32Array(period * period);
  for (let i = 0; i < v.length; i++) v[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const s = t => t * t * (3 - 2 * t), at = (i, j) => v[((j % period + period) % period) * period + ((i % period + period) % period)];
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1), sx = s(fx), sy = s(fy);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function fbm(size, base, octaves, seed, stretch = [1, 1]) {
  const out = new Float32Array(size * size), layers = [];
  for (let o = 0; o < octaves; o++) layers.push(lattice(base << o, seed + o * 101));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0, a = 1, t = 0;
    for (let o = 0; o < octaves; o++) { const p = base << o; s += a * layers[o](x / size * p * stretch[0], y / size * p * stretch[1]); t += a; a *= .5; }
    out[y * size + x] = s / t;
  }
  return out;
}

// metres: tile size in metres (uv are metres). Kinds and their character:
//   concrete  bush-hammered / board-formed precast (pits, horizontal board marks)
//   precast   smooth light precast panel with fine pores
//   granite   polished speckled granite (crystals of three tones)
//   stone     limestone / tan stone with soft clouding and fine bedding
//   metal     brushed aluminium (fine horizontal brushing)
//   glass     float glass with a very faint roller wave
//   roof      membrane with seams and grit
export const TEXTURE_KINDS = ['brick', 'concrete', 'precast', 'granite', 'stone', 'metal', 'glass', 'roof'];
export function textureSet(kind, size = 256) {
  const N = size * size, h = new Float32Array(N), col = new Float32Array(N * 3).fill(1), rough = new Float32Array(N);
  const seed = hashStr(kind), n1 = fbm(size, 4, 5, seed), n2 = fbm(size, 16, 3, seed + 7), r = mulberry(seed + 3);
  let metres = 2, baseRough = .7, roughVar = .15, normalStrength = 2;
  for (let i = 0; i < N; i++) {
    const x = i % size, y = (i / size) | 0;
    switch (kind) {
      case 'brick': {
        // Nine stretchers by 24 courses per repeating two-metre tile.
        const v = y / size * 24, row = Math.floor(v), u = x / size * 9 + .5 * (row % 2);
        const mortar = v % 1 < .11 || u % 1 < .045;
        const cell = (Math.floor(u) % 9) + 9 * row;
        const tone = .91 + .085 * Math.sin(cell * 51.41) + .12 * (n2[i] - .5);
        h[i] = mortar ? .15 : .49 + .05 * n1[i];
        col[i*3] = mortar ? .85 : tone;
        col[i*3+1] = mortar ? 1.12 : tone * .97;
        col[i*3+2] = mortar ? 1.18 : tone * .94;
        rough[i] = .86 + .08 * (n1[i] - .5); normalStrength = 1.4; break;
      }
      case 'concrete': {
        const board = Math.abs(((y / size * 13) % 1) - .5) < .03 ? -.5 : 0; // form-board joints every ~15 cm
        const pit = r() < .012 ? -1 : 0;
        h[i] = .45 * n1[i] + .35 * n2[i] + .25 * board + .4 * pit;
        const c = .86 + .22 * (n1[i] - .5) + .1 * (n2[i] - .5) + .1 * pit;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
        rough[i] = .85 + .1 * (n2[i] - .5) - .05 * pit; metres = 2; normalStrength = 3; break;
      }
      case 'precast': {
        const pore = r() < .006 ? -.8 : 0;
        h[i] = .3 * n1[i] + .2 * n2[i] + pore;
        const c = .95 + .08 * (n1[i] - .5) + .04 * pore;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
        rough[i] = .62 + .1 * (n2[i] - .5); metres = 3; normalStrength = 1.2; break;
      }
      case 'granite': {
        const g = r(), tone = g < .14 ? .55 : g < .3 ? 1.22 : g < .34 ? .3 : 1;
        h[i] = .15 * n2[i] + .05 * (tone - 1);
        const c = .92 * tone + .06 * (n1[i] - .5);
        col[i * 3] = c * 1.03; col[i * 3 + 1] = c; col[i * 3 + 2] = c * .97;
        rough[i] = .33 + .08 * (g - .5); metres = .6; normalStrength = .6; break;
      }
      case 'stone': {
        const bed = .04 * Math.sin((y / size) * Math.PI * 2 * 7 + 3 * n1[i]);
        h[i] = .4 * n1[i] + .2 * n2[i] + bed;
        const c = .93 + .14 * (n1[i] - .5) + bed;
        col[i * 3] = c * 1.01; col[i * 3 + 1] = c; col[i * 3 + 2] = c * .98;
        rough[i] = .66 + .08 * (n2[i] - .5); metres = 2.5; normalStrength = 1.5; break;
      }
      case 'metal': {
        const brush = fbmRow(x, y);
        h[i] = .1 * brush; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = .9 + .1 * brush;
        rough[i] = .28 + .1 * brush; metres = 1; normalStrength = .4; break;
      }
      case 'glass': {
        h[i] = .03 * Math.sin((y / size) * Math.PI * 2 * 3 + 2 * n1[i]);
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = .97 + .03 * n1[i];
        rough[i] = .06 + .03 * n2[i]; metres = 4; normalStrength = .5; break;
      }
      default: { // roof membrane
        const seam = (x % (size / 4)) < 2 ? .5 : 0;
        h[i] = .3 * n2[i] + seam; const c = .9 + .12 * (n1[i] - .5) + .05 * seam;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
        rough[i] = .9; metres = 4; normalStrength = 1.5;
      }
    }
  }
  function fbmRow(x, y) { return n2[y * size + ((x * 7) % size)] - .5 + .5 * (n1[y * size] - .5); }
  const albedo = new Uint8Array(N * 4), normal = new Uint8Array(N * 4), rgh = new Uint8Array(N * 4), ao = new Uint8Array(N * 4);
  const H = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let i = 0; i < N; i++) {
    const x = i % size, y = (i / size) | 0;
    const dx = (H(x + 1, y) - H(x - 1, y)) * normalStrength, dy = (H(x, y + 1) - H(x, y - 1)) * normalStrength;
    const L = Math.hypot(dx, dy, 1);
    normal[i * 4] = Math.round((-dx / L * .5 + .5) * 255); normal[i * 4 + 1] = Math.round((-dy / L * .5 + .5) * 255);
    normal[i * 4 + 2] = Math.round((1 / L * .5 + .5) * 255); normal[i * 4 + 3] = 255;
    // Cavity AO: lower than the local average darkens.
    const avg = (H(x - 2, y) + H(x + 2, y) + H(x, y - 2) + H(x, y + 2)) / 4, occ = Math.max(.55, Math.min(1, 1 - 1.6 * (avg - h[i])));
    for (let c = 0; c < 3; c++) albedo[i * 4 + c] = Math.max(0, Math.min(255, Math.round(col[i * 3 + c] * 200)));
    albedo[i * 4 + 3] = 255;
    // glTF metallicRoughness layout: G = roughness, B = metalness (the material's factor scales it).
    rgh[i * 4] = 255; rgh[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, rough[i])) * 255); rgh[i * 4 + 2] = 255; rgh[i * 4 + 3] = 255;
    ao[i * 4] = ao[i * 4 + 1] = ao[i * 4 + 2] = Math.round(occ * 255); ao[i * 4 + 3] = 255;
  }
  return {kind, size, metres, albedo, normal, roughness: rgh, ao, baseRough, roughVar};
}
// Albedo is stored at 200/255 of the neutral so a tint of 1.0 reads 0.78: material colours are given as the
// real surface colour and the material multiplies by 255/200 (ALBEDO_GAIN).
export const ALBEDO_GAIN = 255 / 200;
