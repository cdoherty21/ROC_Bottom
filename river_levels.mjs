// The height survey could not see the river under a bridge: near the abutments it hit the deck, and the water map took that for water ten metres up,
// which then poured down as a waterfall. A "fall" whose top lies at a bridge deck is no fall: the river runs on below it at the level at its foot.
export const REACH = 16;
// Where the mapped river polygon laps over the foot of a cliff the survey saw the cliff: no water comes down there.
export const DRY = [[-1325.6, 1041.3], [-1514.2, 845]];
const near = (pts, x, y) => { let best = null; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); if (!best || d < best.d) best = {d, z: a[2] + (b[2] - a[2]) * t}; } return best; };
export const deckFall = (f, bridges) => DRY.some(([x, y]) => Math.hypot(f.x - x, f.y - y) < 12) || f.top - f.bottom > 2 && bridges.some(b => { const q = near(b.points, f.x, f.y); return q && q.d < b.width / 2 + 6 && Math.abs(q.z - f.top) < 1.8; });
export function calmUnderBridges(h) {
  const wrong = h.falls.filter(f => deckFall(f, h.bridges)); if (!wrong.length) return h;
  h.falls = h.falls.filter(f => !wrong.includes(f)); h.plunges = h.plunges.filter(p => !wrong.some(f => Math.hypot(f.x - p[0], f.y - p[1]) < 30));
  if (!h.level) return h;
  for (let j = 0; j < h.n; j++) for (let i = 0; i < h.n; i++) {
    const k = j * h.n + i; if (!(h.level[k] === h.level[k])) continue;
    const x = h.x0 + i * h.grid, y = h.y0 + j * h.grid; if (wrong.some(f => DRY.some(([a, b]) => Math.hypot(f.x - a, f.y - b) < 12)) && DRY.some(([a, b]) => Math.hypot(a - x, b - y) < 58)) h.foam[k] = Math.min(h.foam[k], .12);
    const f = wrong.find(f => Math.hypot(f.x - x, f.y - y) < (DRY.some(([a, b]) => Math.hypot(f.x - a, f.y - b) < 12) ? 46 : REACH + 8) && h.level[k] > f.bottom + .25); if (!f) continue;
    h.level[k] = f.bottom; h.bed[k] = Math.min(h.bed[k], f.bottom - 1.4); h.foam[k] = Math.min(h.foam[k], .12); if (h.steep) h.steep[k] = 0;
  }
  return h;
}
