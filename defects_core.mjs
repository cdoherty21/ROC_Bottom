// Photo-found cracks, pure part (no three.js): line records -> ribbon vertex arrays.
// Records come from world_defects.py (/api/detail/defects): {k, w mm, p: cm ints from the chunk's SW corner}.
// The photos resolve about 3 cm on the ground, so a measured width is the width of the dark band they show,
// an upper bound for a crack: ribbons are drawn no wider than MAX for their kind.
export const KINDS = {crack: {min: .006, max: .022}, seal: {min: .02, max: .1}, joint: {min: .005, max: .012}};
export const LIFT = .006;   // m above the walk surface (polygon offset does the rest)

export function halfWidth(line) {
  const k = KINDS[line.k] || KINDS.crack;
  return Math.min(Math.max((line.w || 10) / 1000, k.min), k.max) / 2;
}

export function ribbons(lines, x0, y0, heightAt, V) {
  const out = {};
  for (const line of lines || []) {
    const k = KINDS[line.k] ? line.k : 'crack', p = line.p || [];
    if (p.length < 4) continue;
    const half = halfWidth(line);
    const pts = [];
    for (let i = 0; i < p.length; i += 2) pts.push([x0 + p[i] / 100, y0 + p[i + 1] / 100]);
    const o = (out[k] ||= {pos: [], nrm: [], edge: [], idx: []});
    const base = o.pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      const [x, y] = pts[i], h = heightAt(x, y) + LIFT;
      for (const s of [-1, 1]) {
        const v = V(x - ty * half * s, y + tx * half * s, h);
        o.pos.push(v[0], v[1], v[2]); o.nrm.push(0, 1, 0); o.edge.push(s);
      }
      if (i) { const j = base + 2 * i; o.idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
    }
  }
  return out;
}
