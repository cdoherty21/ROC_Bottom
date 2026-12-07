// Hand-authored building looks for the Liberty Pole spawn view.
//
// These are ORIGINAL procedural textures painted by eye to resemble the real buildings,
// using street-level photos only as a visual reference. No photo pixels are used, so
// nothing here is photographic evidence: the game labels these walls "hand-matched".
// See docs/REFERENCE_LOOKS.md for what each look is based on and how to assign one.
//
// Each look paints one window bay x one storey into a 128 x 128 cell. paintTile() lays out
// TILE x TILE cells (bays x storeys) with per-window variation (blinds, reflections), so the
// wall does not repeat every bay.
// bay = [width, height] in metres of one cell on the wall.
// base = optional different ground floor (style name + height in metres).
// top = optional different top band, e.g. a cornice or a glazed top floor (style name + height).
// blinds = share of windows with a lowered blind (default .3); false = never (lobbies, shopfronts).

export const TILE = 4;
let cell = {blind: 0, sheen: 0};

const brickCourses = (g, r, base, hue = 10) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 128; x += 8) {
    g.fillStyle = `hsl(${hue + r() * 8},${42 + r() * 14}%,${27 + r() * 9}%)`; g.fillRect(x + .5, y + .5, 7, 3);
  }
};
const noise = (g, r, n = 700, a = .07) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(r() * 128, r() * 128, 2, 2); } };
const streaks = (g, r, n = 3, a = .05) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(70,66,60,${a * (.5 + r())})`; g.fillRect(r() * 128, r() * 40, 1 + r() * 3, 50 + r() * 78); } };
const glass = (g, x, y, w, h, top = '#7d8f99', mid = '#3c4b54', end = '#1f2930') => {
  const grd = g.createLinearGradient(x, y, x + w, y + h); grd.addColorStop(0, top); grd.addColorStop(.45, mid); grd.addColorStop(1, end);
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  if (cell.sheen) { g.fillStyle = cell.sheen > 0 ? `rgba(225,232,236,${cell.sheen})` : `rgba(0,0,0,${-cell.sheen})`; g.fillRect(x, y, w, h); }
  if (cell.blind) { // a partly lowered pale blind inside the window
    const bh = h * cell.blind; g.fillStyle = 'rgba(214,207,192,.88)'; g.fillRect(x, y, w, bh);
    g.fillStyle = 'rgba(0,0,0,.07)'; for (let s = y + 3; s < y + bh; s += 3) g.fillRect(x, s, w, .6);
    g.fillStyle = 'rgba(60,55,48,.35)'; g.fillRect(x, y + bh - 1, w, 1);
  }
  g.fillStyle = 'rgba(230,236,238,.18)'; g.fillRect(x + 1, y + 1, w - 2, 2);
};

// Paint TILE x TILE cells of a look; ctx units are 128 per cell.
export function paintTile(name, g, r) {
  const look = LOOKS[name];
  for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
    const blind = r() < (look.blinds === false ? 0 : look.blinds ?? .3) ? .12 + r() * .6 : 0;
    cell = {blind, sheen: (r() - .5) * .14};
    g.save(); g.translate(i * 128, j * 128); g.beginPath(); g.rect(0, 0, 128, 128); g.clip();
    look.paint(g, r, i, j); g.restore();
  }
  cell = {blind: 0, sheen: 0};
}

// Photo looks: `photo` names a local rectified photo tile (data/world/facades/tiles/<name>.jpg) cut from
// the owner's street-level walk-through video by tools/roc_video_facades.py. The tile spans TILE x TILE
// cells (bay x TILE metres wide). The painting is only the fallback when that local tile is missing.
const tripleWindow = (g, r, brick, sill) => { // brown brick bay with a grouped three-light window (fallback)
  brickCourses(g, r, brick, 16);
  g.fillStyle = sill; g.fillRect(10, 96, 108, 6);
  g.fillStyle = '#4a3a2e'; g.fillRect(12, 22, 104, 74);
  glass(g, 16, 26, 26, 68, '#6d7f8c', '#30404c', '#1c262e'); glass(g, 46, 26, 36, 68, '#90a2ac', '#4b5c66', '#28333a');
  glass(g, 86, 26, 26, 68, '#6d7f8c', '#30404c', '#1c262e');
  g.fillStyle = 'rgba(30,18,10,.25)'; g.fillRect(0, 0, 6, 128); g.fillRect(122, 0, 6, 128);
};

export const LOOKS = {
  sibley_tower: {
    label: 'Sibley Tower: brown brick, grouped three-light windows (video photo)', photo: 'sibley_tower_upper',
    bay: [4.0, 3.55], roughness: .9, blinds: .2,
    base: {style: 'sibley_base', h: 4.2}, top: {style: 'sibley_cornice', h: 1.6},
    // LiDAR massing tiers (low to high): store block, store block, tower. The last entry covers higher tiers.
    tiers: ['sibley_store', 'sibley_store', 'sibley_tower'],
    paint(g, r) { tripleWindow(g, r, '#8a5a3c', '#b49b7c'); }},
  sibley_store: {
    // Photo tile covers 2 bays x 1 storey (~12 x 3.9 m): photoCells tells the renderer how far it repeats.
    label: 'Sibley store block: red brick, three-window bays between pale piers (video photo)', photo: 'sibley_store_upper',
    bay: [6.0, 3.9], photoCells: [2, 1], roughness: .9, blinds: .2,
    base: {style: 'sibley_base', h: 4.2}, top: {style: 'sibley_cornice', h: 1.6},
    paint(g, r) { tripleWindow(g, r, '#a8644a', '#c9b48e'); }},
  sibley_base: {
    label: 'Sibley Tower ground floor: limestone piers, sign band, shop glass (video photo)', photo: 'sibley_tower_base',
    bay: [1.0, 1.05], roughness: .7, blinds: false,
    paint(g, r) { LOOKS.brick_shopfront.paint(g, r, 0); g.fillStyle = 'rgba(200,190,170,.55)'; g.fillRect(0, 0, 128, 30); }},
  sibley_cornice: {
    label: 'Brown brick parapet with a pale stone coping (estimated)', bay: [4.0, 1.6], roughness: .9, blinds: false,
    paint(g, r) {
      brickCourses(g, r, '#7f5236', 16);
      g.fillStyle = '#b8a688'; g.fillRect(0, 0, 128, 22); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 22, 128, 4);
      g.fillStyle = '#a99777'; g.fillRect(0, 112, 128, 8);
    }},

  brick_arched: {
    label: 'Red brick, tall arched windows (Romanesque)', bay: [3.2, 4.3], roughness: .92,
    base: {style: 'brick_shopfront', h: 5.2}, top: {style: 'brick_cornice', h: 2.2},
    paint(g, r, i, j) {
      brickCourses(g, r, '#7d3626', 9);
      g.fillStyle = 'rgba(40,12,6,.18)'; g.fillRect(0, 0, 8, 128); g.fillRect(120, 0, 8, 128); // brick piers between arches
      if (j % 2 === 0) { g.fillStyle = '#b3a489'; g.fillRect(0, 0, 128, 5); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, 5, 128, 1.5); } // string course
      g.fillStyle = '#b9ab92'; g.fillRect(0, 118, 128, 6);                 // sandstone sill course
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 124, 128, 1.5);
      g.save(); g.beginPath(); g.arc(64, 52, 24, Math.PI, 0); g.lineTo(88, 116); g.lineTo(40, 116); g.closePath(); g.clip();
      glass(g, 40, 28, 48, 88); g.restore();
      g.strokeStyle = '#a99a80'; g.lineWidth = 6; g.beginPath(); g.arc(64, 52, 27, Math.PI, 0); g.stroke(); // stone arch ring
      g.strokeStyle = 'rgba(70,58,44,.55)'; g.lineWidth = .8;
      for (let k = 0; k <= 10; k++) { const a = Math.PI + k * Math.PI / 10; g.beginPath(); g.moveTo(64 + Math.cos(a) * 24, 52 + Math.sin(a) * 24); g.lineTo(64 + Math.cos(a) * 30, 52 + Math.sin(a) * 30); g.stroke(); } // voussoir joints
      g.fillStyle = '#a99a80'; g.fillRect(34, 50, 6, 5); g.fillRect(88, 50, 6, 5); // impost blocks
      g.fillStyle = '#2a2422'; g.fillRect(62, 28, 4, 88); g.fillRect(40, 72, 48, 3); // mullion and transom
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(41, 75, 20, 40);
    }},
  brick_shopfront: {
    label: 'Ground-floor shopfronts: stone piers, dark sign band, display glass', bay: [3.2, 5.2], roughness: .7, blinds: false,
    paint(g, r, i) {
      g.fillStyle = '#4a3a33'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#9c8c74'; g.fillRect(0, 0, 14, 128); noise(g, r, 120, .06);          // stone pier
      g.fillStyle = '#857660'; g.fillRect(12, 0, 2, 128);
      g.fillStyle = i % 2 ? '#2f2a2a' : '#3c2c26'; g.fillRect(14, 4, 114, 22);            // sign band
      if (r() < .5) { g.fillStyle = ['#b45a3c', '#3f6a7c', '#6e5a8c'][Math.floor(r() * 3)]; g.fillRect(30 + r() * 30, 9, 40, 12); } // banner
      glass(g, 18, 30, 106, 80, '#7b8a90', '#38444a', '#1d2428');                        // display window
      g.fillStyle = '#231d1b'; g.fillRect(70, 30, 3, 80); g.fillRect(18, 52, 106, 2);
      g.fillStyle = '#6b5d50'; g.fillRect(14, 110, 114, 18);                              // bulkhead
    }},
  brick_cornice: {
    label: 'Brick corbel table with stone coping', bay: [3.2, 2.2], roughness: .9, blinds: false,
    paint(g, r) {
      brickCourses(g, r, '#7a3424', 9);
      g.fillStyle = '#a99a80'; g.fillRect(0, 0, 128, 20); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 20, 128, 3); // coping
      for (let x = 0; x < 128; x += 16) {                                                // small corbel arches
        g.fillStyle = 'rgba(30,10,5,.35)'; g.beginPath(); g.arc(x + 8, 46, 6, Math.PI, 0); g.lineTo(x + 14, 52); g.lineTo(x + 2, 52); g.fill();
        g.fillStyle = '#8a3c2a'; g.fillRect(x, 40, 2.5, 18);
      }
      g.fillStyle = '#b3a489'; g.fillRect(0, 110, 128, 6);
    }},
  white_strips: {
    label: 'White stone piers with continuous black window strips', bay: [3.6, 3.6], roughness: .8, blinds: .12,
    base: {style: 'lobby', h: 6.5, recess: 3, columns: 7.2},   // real recess: inset walls, soffit, 3D columns
    paint(g, r) {
      g.fillStyle = '#e9e8e3'; g.fillRect(0, 0, 128, 128); noise(g, r, 400, .04); streaks(g, r, 2, .05);
      g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(44, 0, 1, 128); g.fillRect(0, 127, 90, 1); // panel joints
      g.fillStyle = '#c9c8c2'; g.fillRect(90, 0, 2, 128); g.fillRect(122, 0, 2, 128);
      glass(g, 92, 0, 30, 96, '#3a4148', '#15191d', '#0d1013');                // black glazing strip
      g.fillStyle = '#1c2125'; g.fillRect(92, 96, 30, 32);                       // dark spandrel panel in the strip
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(92, 96, 30, 1); g.fillRect(106, 0, 1, 96);
    }},
  lobby: {
    label: 'Recessed dark glass lobby wall (columns and soffit are 3D)', bay: [3.6, 6.5], roughness: .5, metalness: .2, blinds: false,
    paint(g, r, i) {
      glass(g, 0, 0, 128, 128, '#4a535a', '#262d33', '#14181c');
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 128, 18);                       // shade under the soffit
      g.fillStyle = '#1a1e21'; g.fillRect(0, 0, 3, 128); g.fillRect(63, 18, 2, 110);    // mullions
      if (i === 1) { g.fillStyle = '#2b3236'; g.fillRect(70, 52, 52, 76); g.fillStyle = '#5d666b'; g.fillRect(95, 52, 2, 76); } // entrance doors
      g.fillStyle = '#9b9a94'; g.fillRect(0, 122, 128, 6);                              // threshold
    }},
  grey_punched: {
    label: 'Light grey precast with small evenly spaced windows', bay: [1.8, 3.3], roughness: .9,
    paint(g, r) {
      g.fillStyle = '#c3c7c9'; g.fillRect(0, 0, 128, 128); noise(g, r, 500, .05); streaks(g, r, 1, .04);
      g.fillStyle = '#d7dadb'; g.fillRect(24, 28, 80, 72);
      glass(g, 30, 34, 68, 60, '#6d7c86', '#34424b', '#1d262d');
      g.fillStyle = '#9fa5a8'; g.fillRect(24, 100, 80, 3);
    }},
  grey_capped: {
    label: 'Light grey precast windows with a dark glass top', bay: [1.8, 3.3], roughness: .9,
    top: {style: 'dark_band', h: 13},
    paint(g, r, i, j) { LOOKS.grey_punched.paint(g, r, i, j); }},
  dark_band: {
    label: 'Dark blue-grey glazed top floors', bay: [3.0, 3.3], roughness: .25, metalness: .35, blinds: false,
    paint(g) {
      glass(g, 0, 0, 128, 104, '#5d6f7d', '#33424e', '#1f2a33');
      g.fillStyle = '#2a343c'; g.fillRect(0, 104, 128, 24); g.fillRect(0, 0, 3, 128); g.fillRect(63, 0, 2, 104);
    }},
  dark_tower: {
    label: 'Near-black tower with a tight window grid', bay: [1.6, 3.7], roughness: .55, metalness: .1, blinds: .15,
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
  colonial_brick: {
    // Painted from video frame 292: Georgian-revival red brick, white multi-pane sash windows with black
    // shutters, pale stone storefront course. The East Main front itself uses a rectified video patch.
    label: 'Colonial revival: red brick, white sash windows, black shutters (painted from video)',
    bay: [3.6, 3.6], roughness: .9, blinds: false,
    base: {style: 'colonial_shop', h: 4.0},
    paint(g, r) {
      brickCourses(g, r, '#a4583c', 16);
      g.fillStyle = '#1d1f22'; g.fillRect(28, 30, 12, 64); g.fillRect(88, 30, 12, 64);
      g.fillStyle = '#eeeae2'; g.fillRect(40, 28, 48, 68);
      glass(g, 44, 32, 40, 60, '#8796a0', '#46545e', '#262f36');
      g.fillStyle = '#eeeae2'; g.fillRect(44, 60, 40, 3); g.fillRect(62, 32, 3, 60);
      g.fillStyle = '#d9cfbd'; g.fillRect(36, 96, 56, 5);
    }},
  colonial_shop: {
    label: 'Colonial revival storefront: pale stone piers, large multi-pane shop windows (painted from video)',
    bay: [3.6, 4.0], roughness: .75, blinds: false,
    paint(g, r) {
      g.fillStyle = '#a4583c'; g.fillRect(0, 0, 128, 128); noise(g, r, 500, .05);
      g.fillStyle = '#dcd2c0'; g.fillRect(0, 0, 128, 14);
      g.fillStyle = '#efece6'; g.fillRect(16, 26, 96, 92);
      glass(g, 20, 30, 88, 84, '#6d7d87', '#38454e', '#1e262c');
      g.fillStyle = '#efece6'; for (const x of [42, 64, 86]) g.fillRect(x, 30, 3, 84); g.fillRect(20, 70, 88, 3);
    }},
  temple_tower: {
    // Painted from video frame 292 (tower behind the Monroe County Savings Bank cupola): deep red-brown
    // brick shaft, two narrow 1-over-1 windows per pier bay, pale terracotta lower storeys. Not photographic.
    label: 'Temple Building: red-brown brick shaft, paired windows, pale terracotta base (painted from video)',
    bay: [3.2, 3.4], roughness: .9, blinds: .25,
    base: {style: 'temple_base', h: 16}, top: {style: 'sibley_cornice', h: 1.4},
    paint(g, r) {
      brickCourses(g, r, '#6b3a2a', 16);
      g.fillStyle = 'rgba(25,12,8,.35)'; g.fillRect(0, 0, 10, 128); g.fillRect(118, 0, 10, 128);
      for (const x of [22, 70]) {
        g.fillStyle = '#c8b79a'; g.fillRect(x - 3, 98, 42, 5);
        glass(g, x, 28, 36, 70, '#7d8e98', '#3b4a54', '#222c33');
        g.fillStyle = '#b9a88c'; g.fillRect(x, 62, 36, 3);
      }
    }},
  temple_base: {
    label: 'Temple Building lower storeys: pale terracotta piers with tall windows (painted from video)',
    bay: [3.2, 4.0], roughness: .75, blinds: false,
    paint(g, r) {
      g.fillStyle = '#d4c3a3'; g.fillRect(0, 0, 128, 128); noise(g, r, 700, .05);
      g.fillStyle = '#bfae8c'; g.fillRect(0, 0, 14, 128); g.fillRect(114, 0, 14, 128);
      glass(g, 26, 14, 76, 100, '#6f818c', '#34434d', '#1d262d');
      g.fillStyle = '#c9b796'; g.fillRect(26, 56, 76, 5); g.fillRect(62, 14, 4, 100);
    }},
  tan_brick: {
    label: 'Tan/buff brick with plain rectangular windows', bay: [3.0, 3.4], roughness: .92,
    paint(g, r) {
      g.fillStyle = '#ab8a66'; g.fillRect(0, 0, 128, 128); noise(g, r, 900, .06);
      g.fillStyle = '#c9b391'; g.fillRect(36, 34, 56, 5);
      glass(g, 40, 39, 48, 58, '#8b8a84', '#4f5553', '#343a3a');
      g.fillStyle = '#c9b391'; g.fillRect(36, 97, 56, 4);
    }},
  // Genesee Brewery, 445 St Paul St (Commons photos from the Pont de Rennes, Aug-Sep 2010; see docs/REFERENCE_LOOKS.md).
  brewery_limestone: {
    label: 'Buff rubble limestone with small punched windows (brewery mill block; approximate)', bay: [3.2, 3.6], roughness: .95, blinds: false,
    paint(g, r) {
      g.fillStyle = '#c9b48a'; g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 9 + r() * 4) for (let x = -r() * 20; x < 128; x += 14 + r() * 16) {
        g.fillStyle = `hsl(${38 + r() * 8},${28 + r() * 14}%,${62 + r() * 12}%)`; g.fillRect(x + 1, y + 1, 12 + r() * 14, 7 + r() * 3);
      }
      noise(g, r, 900, .06); streaks(g, r, 2, .06);
      g.fillStyle = '#b7a37c'; g.fillRect(44, 82, 40, 5);
      glass(g, 48, 44, 32, 38, '#5d625e', '#33393a', '#202528');
      g.fillStyle = 'rgba(230,226,214,.55)'; g.fillRect(48, 62, 32, 2); g.fillRect(63, 44, 2, 38);
    }},
  brewery_stucco: {
    label: 'Cream-painted industrial wall, sparse windows (brewery plant; approximate)', bay: [4.0, 4.2], roughness: .9, blinds: false,
    paint(g, r, i, j) {
      g.fillStyle = '#d8c48e'; g.fillRect(0, 0, 128, 128); noise(g, r, 700, .05); streaks(g, r, 3, .05);
      g.fillStyle = 'rgba(120,100,60,.18)'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128);
      if ((i + j) % 3 === 0) glass(g, 46, 40, 36, 44, '#7a7c76', '#3f4442', '#2a2e2e');
    }},
};

// Looks the number keys assign in the inspector (I): 1..8, 0 = back to automatic.
export const PICKABLE = ['brick_arched', 'white_strips', 'grey_punched', 'dark_tower', 'glass_podium', 'tan_brick', 'mint_glass', 'grey_capped'];

// Committed building assignments: OSM key (e.g. 'osm-way-123456') -> look name.
// Fill these from the list the in-game inspector copies (I, then C).
export const BUILDINGS = {
  'osm-way-108356292': 'sibley_tower',   // Sibley Square, 250 E Main St: 12-storey Sibley Tower Building + store (LiDAR tiers)
  'osm-way-127291703': 'brick_arched',   // Sibley Triangle Building, 335 E Main St (far left of the reference view)
  'osm-way-608182368': 'white_strips',   // One East Avenue (white tower on columns, east side of Andrew Langston Way)
  'osm-way-608168471': 'tan_brick',      // Richford Hotel, 65-67 Chestnut St (tan tower behind One East Avenue)
  'osm-way-608174740': 'grey_capped',    // Tower 280 at Midtown, 280 E Broad St (light grey block across the lawn)
  'osm-way-108356312': 'dark_tower',     // Xerox Tower, 100 S Clinton Ave (near-black tower behind Tower 280)
  'osm-way-1341562526': 'glass_podium',  // low glass building at the back of the Parcel 5 lawn
  'osm-way-293094659': 'grey_punched',   // Windstream, low light building with dark windows at the right edge (approximate)
  'osm-way-555398506': 'colonial_brick', // Monroe County Savings Bank colonial (cupola, clock gable) at E Main and Liberty Pole Plaza
  'osm-way-555364131': 'temple_tower',   // Temple Building, 14 Franklin St (brick tower behind the savings bank; painted, approximate)
  'osm-way-108282592': 'mint_glass',     // Five Star Bank Plaza (pale glass tower right of One East Avenue)
  'osm-way-531178945': 'brewery_limestone', // Genesee Brew House, 25 Cataract St: brewery-style stone, own facade NOT verified (no open photo)
  'osm-way-531178941': 'brewery_stucco',    // Genesee Brewery plant, 445 St Paul St (cream walls seen from the Pont de Rennes, 2010 photos)
};

// Committed props in game metres (x east, y north): {kind: 'i_love_roc', x, y, heading} or
// {kind: 'street_sign', x, y, heading, name, oneway}. heading: the prop's reading direction (+x) points
// along (cos heading, sin heading).
export const PROPS = [
  // The Liberty Pole in Liberty Pole Plaza (OSM way 108356338), east of the Sibley Tower Building. Position
  // estimated from the plaza outline and the bearing of the pole in the walk-through video at 5:09, from a camera
  // pose fitted to seven pier positions of the tower's east wall (RMS 3.7 px). Not surveyed.
  {kind: 'liberty_pole', x: -710, y: 549, height: 58, radius: 10.5, cables: 48},
  // I ♥ ROC letters on the Parcel 5 lawn, facing East Main St / Andrew Langston Way (position estimated from the reference view).
  {kind: 'i_love_roc', x: -700, y: 499, heading: 2.84},
  // Street-name blade + ONE WAY plate on the south-east corner of East Main St and Andrew Langston Way
  // (position estimated from the reference view; the arrow points along the one-way, south-south-east).
  {kind: 'street_sign', x: -687.5, y: 520, heading: -1.134, name: 'Andrew Langston Way', oneway: true},
];

export const lookKey = f => String(f.asset_key || f.source_id || f.id || '').replace(/@.*$/, '').replace(/-part-\d+$/, '');
