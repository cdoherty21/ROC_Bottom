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
  '1911': mount('1911', 0.1761, 0.0937, {
    positionOffset: [0, -0.006, 0], rotationOffset: [0, 90, 0], scale: 0.119,
    muzzlePoint: [0, 0.0690, -0.1761],
  }),
  eagle:  mount('eagle', 0.2594, 0.0967, {
    positionOffset: [0, -0.006, 0], rotationOffset: [0, 90, 0], scale: 0.123,
    muzzlePoint: [0, 0.0713, -0.2594],
  }),
  paint:  mount('paint', .420, .12),
  snowball: mount('snowball', .500, .13),
  dart:   mount('dart', .190, .097),
  uzi:    mount('uzi', 0.2759, 0.1044, {
    positionOffset: [0, -0.005, 0], rotationOffset: [0, 90, 0], scale: 0.13,
    muzzlePoint: [0, 0.0616, -0.2759],
  }),
  mp5:    mount('mp5', 0.3598, 0.1619, {
    positionOffset: [0, -0.02, 0], rotationOffset: [0, 90, 0], scale: 0.16,
    muzzlePoint: [0, 0.0907, -0.3598],
  }),
  vector: mount('vector', .367, .120),
  m249:   mount('m249', .714, .155),
  ak:     mount('ak', 0.6184, 0.1433, {
    positionOffset: [0, -0.02, 0], rotationOffset: [0, 90, 0], scale: 0.162,
    muzzlePoint: [0, 0.0936, -0.6184],
  }),
  m4:     mount('rifle', .555, .143, {
    positionOffset: [0, -.025, 0], rotationOffset: [0, 90, 0], scale: .15,
    muzzlePoint: [0, .098, -.541], aimPoint: [0, .165, 0],
  }),
  scar:   mount('scar', .650, .120),
  famas:  mount('famas', 0.3915, 0.1653, {
    positionOffset: [0, -0.04, 0], rotationOffset: [0, 90, 0], scale: 0.144,
    muzzlePoint: [0, 0.1172, -0.3915],
  }),
  fal:    mount('fal', .785, .120),
  m24:    mount('m24', 0.8139, 0.1119, {
    positionOffset: [0, 0.02, 0], rotationOffset: [0, 90, 0], scale: 0.155,
    muzzlePoint: [0, 0.0415, -0.8139],
  }),
  m82:    mount('m82', 0.8354, 0.2113, {
    positionOffset: [0, -0.03, 0], rotationOffset: [0, 90, 0], scale: 0.21,
    muzzlePoint: [0, 0.1174, -0.8354],
  }),
  m590:   mount('shotgun', .715, .120, {
    positionOffset: [0, .030, 0], rotationOffset: [0, 90, 0], scale: .166,
    muzzlePoint: [0, .035, -.715], aimPoint: [0, .067, 0],
  }),
  r870:   mount('r870', 0.7264, 0.0676, {
    positionOffset: [0, 0.03, 0], rotationOffset: [0, 90, 0], scale: 0.167,
    muzzlePoint: [0, 0.0362, -0.7264],
  }),
  revolver: mount('revolver', .225, .087, {
    positionOffset: [0, .005, 0], rotationOffset: [0, 90, 0], scale: .127,
    muzzlePoint: [0, .054, -.225],
  }),
  compact: mount('compact', .567, .080, {
    positionOffset: [0, .01, 0], rotationOffset: [0, 90, 0], scale: .14,
    muzzlePoint: [0, .056, -.567],
  }),
  aks: mount('aks', .612, .143, {
    positionOffset: [0, -.02, 0], rotationOffset: [0, 90, 0], scale: .16,
    muzzlePoint: [0, .093, -.612],
  }),
  scout: mount('scout', .818, .11, {
    positionOffset: [0, .026, 0], rotationOffset: [0, 90, 0], scale: .165,
    muzzlePoint: [0, .034, -.818],
  }),
  m79:    mount('m79', .422, .120),
};
