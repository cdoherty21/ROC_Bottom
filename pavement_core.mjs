// Pure parts of the measured pavement tone (pavement3d.js, world_pavement.py). Tested in tests/test_pavement.mjs.
export const N = 1024, M = 256, CHUNK = 256, REST = 128, PAINT_REST = 179; // 25 cm and 1 m cells per chunk side, chunk size (m), stored value of "typical asphalt" and of unmeasured paint (70 %)
export const slotsFor = low => low ? 3 : 5;     // atlas side in chunks: Low keeps 9 chunks loaded, Laptop 25
// Raw bytes from /api/detail/pavement, rows south to north: N*N tone, then M*M warmth and M*M paint left.
export function split(buffer) {
  const src = new Uint8Array(buffer), n = N * N, m = M * M;
  if (src.length !== n + 2 * m) throw Error('pavement map has the wrong size');
  const coarse = new Uint8Array(2 * m);
  for (let k = 0; k < m; k++) { coarse[2 * k] = src[n + k]; coarse[2 * k + 1] = src[n + m + k]; }
  return {tone: src.slice(0, n), coarse};
}
