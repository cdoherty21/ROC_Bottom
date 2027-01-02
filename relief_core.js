// Pure parts of the measured street relief (relief3d.js): atlas slot bookkeeping, the chunk table index,
// decoding /api/detail/relief and the CPU lookup that mirrors the shader. Tested in tests/test_relief.mjs.
export const N = 512, CELL = .5, CHUNK = 256, SLOTS = 5, TAB = 64;

export const tabIndex = (cx, cy) => (((cy % TAB) + TAB) % TAB) * TAB + (((cx % TAB) + TAB) % TAB);

// Pure slot bookkeeping (tested in tests/test_relief.mjs): nearest chunks keep their maps.
export class SlotTable {
  constructor(slots = SLOTS * SLOTS) { this.free = [...Array(slots).keys()].reverse(); this.used = new Map(); }
  // dist(id) gives the current distance of a chunk from the player; returns {slot, evicted} or null.
  claim(id, dist) {
    if (this.used.has(id)) return {slot: this.used.get(id), evicted: null};
    if (this.free.length) { const slot = this.free.pop(); this.used.set(id, slot); return {slot, evicted: null}; }
    let far = null, farD = dist(id);
    for (const other of this.used.keys()) { const d = dist(other); if (d > farD) { far = other; farD = d; } }
    if (far === null) return null;
    const slot = this.used.get(far); this.used.delete(far); this.used.set(id, slot);
    return {slot, evicted: far};
  }
  release(id) { const slot = this.used.get(id); if (slot === undefined) return null; this.used.delete(id); this.free.push(slot); return slot; }
}

// Raw bytes from /api/detail/relief: N*N int8 relief (mm) then N*N uint8 pond depth (mm), rows south to north.
export function interleave(buffer) {
  const src = new Uint8Array(buffer);
  if (src.length < 2 * N * N) throw Error('relief map too short');
  const out = new Uint8Array(2 * N * N);
  for (let k = 0; k < N * N; k++) { out[2 * k] = (src[k] + 128) & 255; out[2 * k + 1] = src[N * N + k]; } // int8 -> +128
  return out;
}
// Same lookup as the shader (bilinear omitted): {relief, pond} in metres at a game position.
export function sample(rg, x0, y0, x, y) {
  const i = Math.max(0, Math.min(N - 1, Math.floor((x - x0) / CELL))), j = Math.max(0, Math.min(N - 1, Math.floor((y - y0) / CELL)));
  const k = 2 * (j * N + i);
  return {relief: (rg[k] - 128) / 1000, pond: rg[k + 1] / 1000};
}
