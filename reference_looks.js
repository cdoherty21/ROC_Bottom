// Hand-authored building looks for the Liberty Pole spawn view.
//
// These are ORIGINAL procedural textures painted by eye to resemble the real buildings,
// using street-level photos only as a visual reference. No photo pixels are used, so
// nothing here is photographic evidence: the game labels these walls "hand-matched".
// See docs/REFERENCE_LOOKS.md for what each look is based on and how to assign one.
//
// Each look paints one window bay x one storey into a 128 x 128 canvas tile.
// bay = [width, height] in metres of that tile on the wall.
// base = optional different ground floor (style name + height in metres).

const brickCourses = (g, r, base, hue = 10) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 128; x += 8) {
    g.fillStyle = `hsl(${hue + r() * 8},${42 + r() * 14}%,${27 + r() * 9}%)`; g.fillRect(x + .5, y + .5, 7, 3);
  }
};
const noise = (g, r, n = 700, a = .07) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(r() * 128, r() * 128, 2, 2); } };
const glass = (g, x, y, w, h, top = '#7d8f99', mid = '#3c4b54', end = '#1f2930') => {
  const grd = g.createLinearGradient(x, y, x + w, y + h); grd.addColorStop(0, top); grd.addColorStop(.45, mid); grd.addColorStop(1, end);
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(230,236,238,.18)'; g.fillRect(x + 1, y + 1, w - 2, 2);
};

export const LOOKS = {
  brick_arched: {
    label: 'Red brick, tall arched windows (Romanesque)', bay: [3.2, 4.3], roughness: .92,
    paint(g, r) {
      brickCourses(g, r, '#7d3626', 9);
      g.fillStyle = '#b9ab92'; g.fillRect(0, 118, 128, 6);                 // sandstone sill course
      g.fillStyle = '#a99a80'; g.beginPath(); g.arc(64, 52, 30, Math.PI, 0); g.lineTo(94, 116); g.lineTo(34, 116); g.closePath(); g.fill(); // stone surround
      g.save(); g.beginPath(); g.arc(64, 52, 24, Math.PI, 0); g.lineTo(88, 114); g.lineTo(40, 114); g.closePath(); g.clip();
      glass(g, 40, 28, 48, 86); g.restore();
      g.fillStyle = '#2a2422'; g.fillRect(62, 28, 4, 86); g.fillRect(40, 70, 48, 3); // mullions
      for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; g.fillStyle = '#8f8068'; g.fillRect(64 + Math.cos(a) * 28 - 1, 52 + Math.sin(a) * 28 - 1, 3, 3); } // voussoirs
    }},
  white_strips: {
    label: 'White stone piers with continuous black window strips', bay: [3.6, 3.6], roughness: .8,
    base: {style: 'lobby', h: 6.5},
    paint(g, r) {
      g.fillStyle = '#e9e8e3'; g.fillRect(0, 0, 128, 128); noise(g, r, 500, .05);
      g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(44, 0, 1, 128);             // panel joints
      g.fillStyle = '#c9c8c2'; g.fillRect(90, 0, 2, 128); g.fillRect(122, 0, 2, 128);
      glass(g, 92, 0, 30, 128, '#3a4148', '#15191d', '#0d1013');               // black glazing strip
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(92, 0, 30, 1); g.fillRect(106, 0, 1, 128);
    }},
  lobby: {
    label: 'Recessed dark lobby behind white columns', bay: [3.6, 6.5], roughness: .5, metalness: .2,
    paint(g) {
      glass(g, 0, 0, 128, 128, '#4a535a', '#262d33', '#14181c');
      g.fillStyle = '#efeee9'; g.fillRect(0, 0, 18, 128);                     // column
      g.fillStyle = '#c4c3bd'; g.fillRect(16, 0, 2, 128);
      g.fillStyle = '#e2e1db'; g.fillRect(0, 0, 128, 10);                     // soffit edge
    }},
  grey_punched: {
    label: 'Light grey precast with small evenly spaced windows', bay: [1.8, 3.3], roughness: .9,
    paint(g, r) {
      g.fillStyle = '#c3c7c9'; g.fillRect(0, 0, 128, 128); noise(g, r, 600, .05);
      g.fillStyle = '#d7dadb'; g.fillRect(24, 28, 80, 72);
      glass(g, 30, 34, 68, 60, '#6d7c86', '#34424b', '#1d262d');
      g.fillStyle = '#9fa5a8'; g.fillRect(24, 100, 80, 3);
    }},
  dark_tower: {
    label: 'Near-black tower with a tight window grid', bay: [1.6, 3.7], roughness: .55, metalness: .1,
    paint(g, r) {
      g.fillStyle = '#2b2725'; g.fillRect(0, 0, 128, 128); noise(g, r, 300, .04);
      glass(g, 18, 14, 92, 92, '#4b5459', '#23292e', '#14181b');
      g.fillStyle = '#4a4440'; g.fillRect(0, 0, 10, 128); g.fillRect(118, 0, 10, 128); // lighter vertical fins
    }},
  glass_podium: {
    label: 'Low dark green-grey glass curtain wall with grey spandrels', bay: [3.0, 4.2], roughness: .25, metalness: .3,
    paint(g) {
      glass(g, 0, 0, 128, 100, '#6f8584', '#3d5354', '#24302f');
      g.fillStyle = '#8e9596'; g.fillRect(0, 100, 128, 28);
      g.fillStyle = '#596263'; g.fillRect(0, 0, 4, 128); g.fillRect(62, 0, 3, 100);
    }},
  mint_glass: {
    label: 'Pale mint-grey ribbon glazing with light horizontal spandrel bands', bay: [3.0, 3.7], roughness: .3, metalness: .25,
    paint(g) {
      glass(g, 0, 0, 128, 84, '#b4c9c3', '#8ea7a2', '#6f8884');
      g.fillStyle = '#d5dad6'; g.fillRect(0, 84, 128, 44);                   // spandrel band
      g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 84, 128, 2);
      g.fillStyle = '#a3b2ae'; g.fillRect(0, 0, 3, 84); g.fillRect(63, 0, 2, 84);
    }},
  tan_brick: {
    label: 'Tan/buff brick with plain rectangular windows', bay: [3.0, 3.4], roughness: .92,
    paint(g, r) {
      g.fillStyle = '#ab8a66'; g.fillRect(0, 0, 128, 128); noise(g, r, 900, .06);
      g.fillStyle = '#c9b391'; g.fillRect(36, 34, 56, 5);
      glass(g, 40, 39, 48, 58, '#8b8a84', '#4f5553', '#343a3a');
      g.fillStyle = '#c9b391'; g.fillRect(36, 97, 56, 4);
    }},
};

// Looks the number keys assign in the inspector (I): 1..7, 0 = back to automatic.
export const PICKABLE = ['brick_arched', 'white_strips', 'grey_punched', 'dark_tower', 'glass_podium', 'tan_brick', 'mint_glass'];

// Committed building assignments: OSM key (e.g. 'osm-way-123456') -> look name.
// Fill these from the list the in-game inspector copies (I, then C).
export const BUILDINGS = {
  'osm-way-127291703': 'brick_arched',   // Sibley Triangle Building, 335 E Main St (far left of the reference view)
  'osm-way-608182368': 'white_strips',   // One East Avenue (white tower on columns, east side of Andrew Langston Way)
  'osm-way-608168471': 'tan_brick',      // Richford Hotel, 65-67 Chestnut St (tan tower behind One East Avenue)
  'osm-way-608174740': 'grey_punched',   // Tower 280 at Midtown, 280 E Broad St (light grey block across the lawn)
  'osm-way-108356312': 'dark_tower',     // Xerox Tower, 100 S Clinton Ave (near-black tower behind Tower 280)
  'osm-way-1341562526': 'glass_podium',  // low glass building at the back of the Parcel 5 lawn
  'osm-way-293094659': 'grey_punched',   // Windstream, low light building with dark windows at the right edge (approximate)
  'osm-way-108282592': 'mint_glass',     // Five Star Bank Plaza (pale glass tower right of One East Avenue)
};

// Committed props in game metres (x east, y north): {kind: 'i_love_roc', x, y, heading} or
// {kind: 'street_sign', x, y, heading, name, oneway}. heading: the prop's reading direction (+x) points
// along (cos heading, sin heading).
export const PROPS = [
  // I ♥ ROC letters on the Parcel 5 lawn, facing East Main St / Andrew Langston Way (position estimated from the reference view).
  {kind: 'i_love_roc', x: -700, y: 499, heading: 2.84},
  // Street-name blade + ONE WAY plate on the south-east corner of East Main St and Andrew Langston Way
  // (position estimated from the reference view; the arrow points along the one-way, south-south-east).
  {kind: 'street_sign', x: -687.5, y: 520, heading: -1.134, name: 'Andrew Langston Way', oneway: true},
];

export const lookKey = f => String(f.asset_key || f.source_id || f.id || '').replace(/@.*$/, '').replace(/-part-\d+$/, '');
