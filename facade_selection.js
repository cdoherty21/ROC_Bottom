// Shared, offline Browser façade decisions. Tags describe the mapped exterior,
// never the actual window layout. Unknowns remain explicitly estimated.
const value = v => typeof v === 'string' ? v.trim().toLowerCase() : '';
const MATERIALS = new Map([
  ['brick', 'auto_brick_red'], ['stone', 'auto_stone_cream'], ['limestone', 'auto_stone_cream'],
  ['sandstone', 'auto_stone_cream'], ['concrete', 'auto_punched_concrete'], ['plaster', 'auto_punched_concrete'],
  ['stucco', 'auto_punched_concrete'], ['glass', 'auto_glass_blue'],
  ['metal', 'auto_workshop'], ['steel', 'auto_workshop'], ['concrete_block', 'auto_workshop'],
]);
export const isServiceBuilding = t => ['warehouse','industrial','service','garages','garage','shed','barn','storage_tank','hangar'].includes(value(t.building));
export const isCommercialBuilding = t => ['retail','commercial','supermarket','kiosk'].includes(value(t.building)) ||
  !!value(t.shop) && !['no', 'vacant'].includes(value(t.shop));
const COLOURS = new Map(Object.entries({white:'#f1eee5', grey:'#a7a6a1', gray:'#a7a6a1', brown:'#8b6a57',
  black:'#464746', red:'#9e584b', beige:'#cfb799', yellow:'#e2cb91', blue:'#8096a9', green:'#8a9a7d', tan:'#c8ac88'}));
export function mappedColour(v) {
  const c = value(v);
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  return COLOURS.get(c) || null;
}
export function estimateFacade(feature, height, seed) {
  const t = feature.tags || {};
  const material = MATERIALS.get(value(t['building:material']));
  const service = isServiceBuilding(t), commercial = !service && isCommercialBuilding(t);
  const mapped = material && (!service || material === 'auto_brick_red' || material === 'auto_workshop') || mappedColour(t['building:colour'] || feature.color);
  const requestedLevels = Number(t['building:levels']);
  const hasLevels = Number.isInteger(requestedLevels) && requestedLevels > 0 && requestedLevels <= 100;
  const count = hasLevels ? requestedLevels : Math.max(1, Math.round(height / 3.35));
  const role = service ? 'service' : commercial ? 'commercial' : 'other';
  let style = material;
  if (service) style = material === 'auto_brick_red' ? 'auto_workshop_brick' : 'auto_workshop';
  if (!style) {
    const choices = commercial ? ['auto_brick_red','auto_brick_buff','auto_stone_cream','auto_punched_concrete']
      : height > 45 ? ['auto_glass_blue','auto_punched_concrete','auto_stone_cream']
      : ['auto_brick_red','auto_brick_brown','auto_brick_buff','auto_stone_cream','auto_punched_concrete'];
    style = choices[(seed >>> 0) % choices.length];
  }
  return {style, role, count, hasLevels, evidence: mapped ? 'mapped material or colour; layout estimated' : 'estimated from building type, height and footprint'};
}

// Positions of full pier centres: never cap the corner or add masonry on a registered photo.
export function pierCentres(length, phase, {spacing, width, cornerClearance}, spans) {
  if (!(length > width + 2 * cornerClearance && spacing > width)) return [];
  const margin = width / 2 + cornerClearance;
  const first = ((phase % spacing) + spacing) % spacing;
  const centres = [];
  for (let x = first; x <= length - margin && centres.length < 64; x += spacing) {
    if (x >= margin && !spans.some(([a,b]) => x + width / 2 > a && x - width / 2 < b)) centres.push(x);
  }
  return centres;
}
