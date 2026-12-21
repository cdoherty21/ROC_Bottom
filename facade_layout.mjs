// Keep narrow returns on the masonry at the edge of a cell. A full-height
// bay squeezed onto a pilaster reads as a slit window and breaks the trim.
export function facadeLayout(length, rise, width, height, tile, phase) {
  const columns = length < width * .55 ? 0 : Math.max(1, Math.round(length / width));
  const rows = Math.max(1, Math.round(rise / height));
  const bay = columns ? length / columns : width;
  const storey = rise >= height * .6 ? rise / rows : height;
  const offset = phase % tile;
  const u0 = (offset + (columns ? 0 : .01)) / tile;
  const u1 = (offset + (columns || .075)) / tile;
  return {bay, storey, columns, u0, u1};
}

const MATERIAL = new Map([
  ['brick', 'brick'], ['stone', 'stone'], ['sandstone', 'stone'],
  ['concrete', 'concrete'], ['cement_block', 'concrete'], ['glass', 'glass']
]);
export function mappedWall(tags) {
  return MATERIAL.get(tags?.['building:material']?.trim?.().toLowerCase());
}

// Ring has the renderer's winding (outside to the right). Only facades
// facing a mapped street qualify. Never select a courtyard or a tiny return.
export function streetEntrance(ring, segments) {
  let result = -1, best = Infinity;
  for (let i = 0; i < ring.length; ++i) {
    const [x, y] = ring[i], [u, v] = ring[(i + 1) % ring.length];
    const len = Math.hypot(u - x, v - y);
    if (len < 5) continue;
    const mx = (x + u) / 2, my = (y + v) / 2;
    for (const [[ax, ay], [bx, by]] of segments) {
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1)));
      const rx = ax + t * dx - mx, ry = ay + t * dy - my, distance = Math.hypot(rx, ry);
      if (distance < 4 || distance > 35) continue;
      const facing = (rx * (v - y) - ry * (u - x)) / (len * distance);
      const score = distance + 16 * (1 - facing) - .12 * Math.min(len, 18);
      if (facing > .75 && score < best) { best = score; result = i; }
    }
  }
  return result;
}
