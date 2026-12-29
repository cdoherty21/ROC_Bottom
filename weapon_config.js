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
  // CC0 Quaternius decorative models use un-applied export axes and units.
  // Correct them for the existing in-game grip socket. These are generic
  // visual props, not manufacturer replicas. Provenance: models/weapons/LICENSES-CC0.md.
  g17:    mount('pistol', .202, .097, {
    positionOffset: [0, -.010, 0], rotationOffset: [0, 90, 0], scale: .14,
    muzzlePoint: [0, .078, -.203], aimPoint: [0, .105, 0],
  }),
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
  m4:     mount('rifle', .555, .143, {
    positionOffset: [0, -.025, 0], rotationOffset: [0, 90, 0], scale: .15,
    muzzlePoint: [0, .098, -.541], aimPoint: [0, .165, 0],
  }),
  scar:   mount('scar', .650, .120),
  famas:  mount('famas', .512, .155),
  fal:    mount('fal', .785, .120),
  m24:    mount('m24', .795, .132),
  m82:    mount('m82', 1.10, .132),
  m590:   mount('shotgun', .715, .120, {
    positionOffset: [0, .030, 0], rotationOffset: [0, 90, 0], scale: .166,
    muzzlePoint: [0, .035, -.715], aimPoint: [0, .067, 0],
  }),
  r870:   mount('r870', .810, .120),
  m79:    mount('m79', .422, .120),
};
