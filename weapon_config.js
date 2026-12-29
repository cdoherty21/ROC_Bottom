// Model origin at the grip, +Y up, muzzle along -Z. Distances in metres.
// rotationOffset uses XYZ degrees. Scale corrects the mesh after unit conversion.
// Markers are in the corrected weapon frame and move with positionOffset.
function mount(file, length, height, overrides = {}) {
  return {
    file, positionOffset: [0, 0, 0], rotationOffset: [0, 0, 0], scale: 1,
    muzzlePoint: [0, .065, -length], aimPoint: [0, height, 0],
    ...overrides,
  };
}

export const WEAPON_MODELS = {
  g17:    mount('pistol', .202, .097),
  '1911': mount('1911', .216, .097),
  eagle:  mount('eagle', .270, .097),
  paint:  mount('paint', .420, .12),
  snowball: mount('snowball', .500, .13),
  dart:   mount('dart', .190, .097),
  uzi:    mount('uzi', .278, .120),
  mp5:    mount('mp5', .410, .120),
  vector: mount('vector', .367, .120),
  m249:   mount('m249', .714, .155),
  ak:     mount('ak', .605, .120),
  m4:     mount('rifle', .555, .143),
  scar:   mount('scar', .650, .120),
  famas:  mount('famas', .512, .155),
  fal:    mount('fal', .785, .120),
  m24:    mount('m24', .795, .132),
  m82:    mount('m82', 1.10, .132),
  m590:   mount('shotgun', .715, .120),
  r870:   mount('r870', .810, .120),
  m79:    mount('m79', .422, .120),
};
