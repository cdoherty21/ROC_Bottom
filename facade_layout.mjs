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
