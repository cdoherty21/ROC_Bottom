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
// Window mask (facade_fx.js): while set, every glass() pane is also painted into this context, white for
// clear glass and grey where a blind is lowered, with the same transform as the colour painting.
let maskCtx = null;
export function paintMask(ctx) { maskCtx = ctx; }

const brickCourses = (g, r, base, hue = 10) => {
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 128; x += 8) {
    g.fillStyle = `hsl(${hue + r() * 8},${42 + r() * 14}%,${27 + r() * 9}%)`; g.fillRect(x + .5, y + .5, 7, 3);
  }
};
// Brick courses jittered around the given base colour (brickCourses above keeps its classic red range).
const hexHsl = hex => {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255);
  const mx = Math.max(...c), mn = Math.min(...c), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  return [(h * 60 + 360) % 360, s * 100, l * 100];
};
const brickFrom = (g, r, base, mortar) => {
  const [h, s, l] = hexHsl(base);
  g.fillStyle = mortar || `hsl(${h},${s * .5}%,${Math.min(88, l + 14)}%)`; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 128; x += 8) {
    g.fillStyle = `hsl(${h - 4 + r() * 8},${s - 6 + r() * 12}%,${l - 6 + r() * 10}%)`; g.fillRect(x + .5, y + .5, 7, 3);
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
  if (maskCtx) {
    maskCtx.setTransform(g.getTransform()); maskCtx.fillStyle = '#fff'; maskCtx.fillRect(x, y, w, h);
    if (cell.blind) { maskCtx.fillStyle = '#808080'; maskCtx.fillRect(x, y, w, h * cell.blind); }
  }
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
const chicagoWindow = (g, r, brick, sill) => { // Chicago window: narrow-wide-narrow lights, brick mullions, recessed
  brickFrom(g, r, brick);
  g.fillStyle = 'rgba(40,18,6,.28)'; g.fillRect(10, 14, 108, 80);                 // shadow of the deep reveal
  glass(g, 14, 18, 22, 74, '#748692', '#34434d', '#1d262d'); glass(g, 42, 18, 44, 74, '#8da0aa', '#45565f', '#242e35');
  glass(g, 92, 18, 22, 74, '#748692', '#34434d', '#1d262d');
  g.fillStyle = 'rgba(232,226,212,.55)'; g.fillRect(14, 52, 22, 2); g.fillRect(92, 52, 22, 2);   // pale sash rails
  g.fillStyle = sill; g.fillRect(8, 94, 112, 5);                                    // stone sill course
  g.fillStyle = 'rgba(70,35,15,.2)'; g.fillRect(0, 100, 128, 3); g.fillRect(0, 0, 4, 128); g.fillRect(124, 0, 4, 128);
};

const pairedWindow = (g, r, brick, sill) => { // buff brick bay with two white-framed windows between brick piers (fallback)
  brickFrom(g, r, brick);
  g.fillStyle = 'rgba(60,30,15,.22)'; g.fillRect(0, 0, 8, 128); g.fillRect(120, 0, 8, 128);   // piers
  for (const x of [16, 68]) {
    g.fillStyle = sill; g.fillRect(x - 2, 96, 48, 6);
    glass(g, x, 26, 44, 70, '#7d8f99', '#3a4952', '#1f2930');
    g.fillStyle = '#e8e2d4'; g.fillRect(x + 20, 26, 3, 70); g.fillRect(x, 58, 44, 3);   // white sash frames
  }
};

export const LOOKS = {
  // Main and State. Original painting from current colour and historic architectural
  // references. The number of bays on the unobserved rear walls is estimated.
  powers: {
    label: 'Powers Building • ashlar and cast iron', bay: [2.62, 3.25], roughness: .82, res: 1024,
    paint(g,r) {
      const fill = (c,...a) => {g.fillStyle=c;g.fillRect(...a);};
      fill('#645e57',0,0,128,128);
      for(let y=0;y<128;y+=8) for(let x=(y%16?-18:0);x<128;x+=36) {
        const l=43+r()*16;
        fill(`hsl(34,10%,${l}%)`,x+.7,y+.8,35.2,7.1);
        fill('rgba(255,250,235,.19)',x+1,y+1,34,1);
      }
      noise(g,r,850,.16);
      for(const [radius,width,color] of [[34,10,'#50483f'],[34,6,'#c7bba3'],[28,6,'#84796a'],[24,4,'#353334']]) {
        g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(64,43,radius,Math.PI,2*Math.PI);g.stroke();
      }
      fill('#2f3337',39,42,50,72);
      g.beginPath();g.arc(64,43,22,Math.PI,2*Math.PI);g.fillStyle='#424d54';g.fill();
      glass(g,42,43,44,66,'#78818a','#35404c','#242429');
      fill('#302d2a',42,71,44,4);fill('#443c37',62,21,3,88);
      for(const x of [30,89]) {
        fill('#615650',x,40,9,72);fill('#b1a48e',x,42,5,67);
        fill('#c5baa3',x-4,40,16,4);fill('#6b6152',x-3,45,14,3);
      }
      fill('#d6c9ac',58,5,12,13);fill('#504841',26,114,76,5);fill('#cfc2ab',25,109,78,6);
      fill('#433c33',0,124,128,4);fill('#b5a992',0,120,128,4);
    }},
  powers_upper: {
    label: 'Powers • upper bays', bay: [3.6,3.3], res: 1024, roughness:.74,
    paint(g,r) {
      g.fillStyle='#9c958b';g.fillRect(0,0,128,128);
      for(let x=0;x<128;x+=8) {g.fillStyle='rgba(45,39,34,.24)';g.fillRect(x,0,1,128);}
      noise(g,r,500,.1);
      for(const x of [16,66]) {
        g.fillStyle='#524a40';g.fillRect(x,23,46,97);
        glass(g,x+5,30,36,80);
        g.fillStyle='#383736';g.fillRect(x+5,62,36,4);
        g.fillStyle='#ded2bc';g.fillRect(x-3,22,52,5);g.fillRect(x+1,28,3,82);g.fillRect(x-2,110,50,6);
        g.beginPath();g.moveTo(x-5,21);g.lineTo(x+23,8);g.lineTo(x+51,21);g.fill();
      }
    }},
  powers_base: {
    label:'Powers • street arcade', bay:[3.28,4.1],roughness:.52,
    paint(g,r) {
      g.fillStyle='#373c3b';g.fillRect(0,0,128,128);
      glass(g,12,32,104,84,'#5e747b','#263238','#18242b');
      g.fillStyle='#292c2c';g.fillRect(61,32,5,84);g.fillRect(12,52,104,4);
      g.fillStyle='#afa58f';g.fillRect(0,0,128,5);g.fillRect(0,26,128,3);
      g.fillStyle='#868272';g.fillRect(1,28,8,100);g.fillRect(119,28,8,100);
      g.strokeStyle='#766e60';g.strokeRect(12,9,104,13);
    }},

  // Sibley Square (250 E Main St). Painted fallbacks match Wikimedia Commons reference photos (2010, 2019;
  // looked at only, no pixels used): orange brick 12-storey block with three-light Chicago windows and
  // brick mullions, lighter buff-tan 6-storey store wings with paired white-framed windows, dentil cornices
  // with copper trim, pale stone ground floor with recessed shops. Checked side by side against the 2019
  // Parcel 5 view (docs/SHARED_WORLD.md).
  // The owner's local video tiles (photo: ...) replace the paintings when present.
  sibley_tower: {
    label: 'Sibley Tower block: orange brick, three-light Chicago window in each bay (video photo)', photo: 'sibley_tower_upper',
    bay: [5.0, 3.55], roughness: .9, blinds: .2,
    base: {style: 'sibley_base', h: 4.2, recess: .9, columns: 5.0, pier: '#cdbfa6', pierShape: 'box'}, top: {style: 'sibley_cornice', h: 1.6},
    // LiDAR massing tiers (low to high): store wing, store wing, tower block, roof bulkheads.
    tiers: ['sibley_store', 'sibley_store', 'sibley_tower', 'sibley_bulkhead'],
    paint(g, r) { chicagoWindow(g, r, '#c07e4f', '#d8c4a2'); }},
  sibley_store: {
    // Photo tile covers 2 bays x 1 storey (~12 x 3.9 m): photoCells tells the renderer how far it repeats.
    label: 'Sibley store wing: buff-tan brick, paired white-framed windows between brick piers (video photo)', photo: 'sibley_store_upper',
    bay: [6.0, 3.9], photoCells: [2, 1], roughness: .9, blinds: .2,
    base: {style: 'sibley_base', h: 4.2, recess: .9, columns: 6.0, pier: '#cdbfa6', pierShape: 'box'}, top: {style: 'sibley_cornice', h: 1.6},
    paint(g, r) { pairedWindow(g, r, '#c39c7c', '#d9c8aa'); }},
  sibley_base: {
    label: 'Sibley ground floor: pale stone, sign band, recessed shop glass (video photo)', photo: 'sibley_tower_base',
    bay: [4.0, 4.2], photoCells: [1, 1], roughness: .7, blinds: false,
    paint(g, r) {
      g.fillStyle = '#cfc4ae'; g.fillRect(0, 0, 128, 128); noise(g, r, 300, .05);
      g.fillStyle = '#b9ad95'; g.fillRect(0, 0, 128, 22);                                  // stone sign band
      glass(g, 6, 28, 116, 84, '#6f7f86', '#34424a', '#1c252b');                           // shop glass (set back in 3D)
      g.fillStyle = '#2a2622'; g.fillRect(62, 28, 3, 84); g.fillRect(6, 50, 116, 2);
      g.fillStyle = '#a99d86'; g.fillRect(0, 112, 128, 16);                                 // granite bulkhead
    }},
  sibley_cornice: {
    label: 'Dentil brick cornice with a copper (verdigris) edge (estimated)', bay: [4.0, 1.6], roughness: .9, blinds: false,
    paint(g, r) {
      brickFrom(g, r, '#b07a55');
      g.fillStyle = '#5f9b86'; g.fillRect(0, 0, 128, 16); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 16, 128, 4); // copper edge
      for (let x = 2; x < 128; x += 10) { g.fillStyle = '#b8a688'; g.fillRect(x, 26, 6, 12); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 38, 6, 3); } // dentils
      g.fillStyle = '#a99777'; g.fillRect(0, 112, 128, 8);
    }},
  sibley_bulkhead: {
    label: 'Plain brick roof bulkhead with narrow slit windows (estimated)', bay: [4.0, 3.6], roughness: .95, blinds: false,
    paint(g, r, i) {
      brickFrom(g, r, '#b8794c');
      if (i % 2 === 0) glass(g, 58, 20, 12, 60, '#5d666a', '#2d3438', '#1b2023');
      g.fillStyle = '#c5b394'; g.fillRect(0, 0, 128, 8);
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

  // Five Star Bank Plaza, 100 Chestnut St: painted from the drone tour (Dec 13, 2026, local reference only).
  // White horizontal spandrel bands about a quarter of each floor, thin white mullions about 1.5 m apart,
  // near-black glass, and a dark glazed top storey band (the real sign is not reproduced). Spacing estimated
  // by counting windows in the footage; colours are painted albedo, not measured reflectance.
  // Photo tile (drone tour 4:52, used with the creator's permission; local only): 8 bays x 4 storeys, bay ~1.4 m
  // from the footage's mullion pitch. The painting is the fallback when the tile has not been built.
  fivestar_grid: {
    label: 'Five Star Bank Plaza: white spandrel bands and mullions over near-black glass (drone photo)', photo: 'fivestar_grid',
    bay: [1.4, 3.7], photoCells: [8, 4], roughness: .45, metalness: .15, blinds: .1,
    top: {style: 'fivestar_top', h: 5.5},
    paint(g, r) {
      glass(g, 0, 0, 128, 128, '#55545b', '#2c2b30', '#18171b');
      g.fillStyle = '#e6e4de'; g.fillRect(0, 88, 128, 40); noise(g, r, 120, .03);              // spandrel band (about 30% of a floor)
      g.fillStyle = '#dedcd6'; g.fillRect(0, 0, 13, 88); g.fillRect(115, 0, 13, 88);           // mullion (split across the bay edge)
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(14, 0, 100, 3);                               // shadow under the band
    }},
  fivestar_top: {
    label: 'Five Star Bank Plaza: dark glazed top storey band', bay: [1.4, 5.5], roughness: .3, metalness: .3, blinds: false,
    paint(g) {
      glass(g, 0, 0, 128, 128, '#2a3038', '#151a20', '#0b0e12');
      g.fillStyle = '#2e2e30'; g.fillRect(0, 0, 10, 128); g.fillStyle = '#d6d4ce'; g.fillRect(0, 120, 128, 8);
    }},

  // Blue Cross Arena at the War Memorial, 100 Exchange Blvd: painted from the drone tour (Dec 13, 2026, local
  // reference only). Its Broad St side is dark green glass between close vertical green-grey fins; the red-brick
  // corner towers and the curved pale roof bowl are NOT modelled yet (one look covers every wall). Estimated.
  arena_glass: {
    label: 'Blue Cross Arena: dark green glass curtain wall with vertical fins (corner brick towers not modelled)', bay: [1.8, 4.0], roughness: .3, metalness: .3, blinds: false,
    paint(g, r) {
      glass(g, 0, 0, 128, 128, '#4d6a62', '#2a3d38', '#17221f');
      g.fillStyle = '#7d8f88'; g.fillRect(0, 0, 12, 128);                                       // vertical fin
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(12, 0, 6, 128);                                // fin shadow
      g.fillStyle = '#5f706a'; g.fillRect(0, 124, 128, 4);                                      // floor transom
    }},

  // ---- Skyline landmarks painted by eye from the owner's reference photos (Dec 8, 2026; photos local only,
  // docs/REFERENCE_PHOTOS.md). Original paintings, not photographic; window counts are approximate.
  white_ribs: {
    label: 'The Metropolitan (former Chase Tower): close-set white vertical ribs with dark glass slots', bay: [1.7, 3.7], roughness: .6, blinds: .08,
    paint(g, r) {
      g.fillStyle = '#d3d1cc'; g.fillRect(0, 0, 128, 128); noise(g, r, 900, .06);          // speckled grey granite ribs (drone close-up, #cdcbc7)
      glass(g, 46, 0, 36, 128, '#5c605f', '#3a3e3e', '#222525');                 // bronze-grey glazing slot between ribs
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(40, 0, 6, 128); g.fillRect(82, 0, 3, 128); // rib shadows
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(8, 0, 4, 128);           // rib highlight
      g.fillStyle = '#20262b'; g.fillRect(46, 104, 36, 24);                       // spandrel
    }},
  legacy_granite: {
    label: 'Legacy Tower (former Bausch & Lomb Place): rose-grey granite, deep punched windows', bay: [3.0, 3.7], roughness: .6, metalness: .1, blinds: .15,
    // Colours re-measured on the drone tour (Dec 13, 2026, local reference only): sunlit granite #b39f9e, windows near-black.
    paint(g, r) {
      g.fillStyle = '#b39f9e'; g.fillRect(0, 0, 128, 128); noise(g, r, 220, .035);
      glass(g, 16, 14, 44, 86, '#6c7178', '#33373c', '#1b1d20'); glass(g, 68, 14, 44, 86, '#6c7178', '#33373c', '#1b1d20');
      g.fillStyle = '#a28d8c'; g.fillRect(60, 14, 8, 86); g.fillRect(0, 104, 128, 6);           // mullion pier, spandrel line
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(16, 14, 96, 4);                                 // window head shadow (deep reveals)
    }},
  bronze_glass: {
    label: 'First Federal Plaza: dark bronze reflective glass, fine mullions', bay: [1.5, 3.6], roughness: .25, metalness: .35, blinds: .05,
    paint(g) {
      glass(g, 0, 0, 128, 128, '#7a6656', '#3e3027', '#1e1712');
      g.fillStyle = '#2a211b'; g.fillRect(0, 0, 4, 128); g.fillRect(0, 100, 128, 5);
      g.fillStyle = 'rgba(255,220,180,.06)'; g.fillRect(4, 0, 30, 100);
    }},
  deco_limestone: {
    label: 'Times Square Building: buff Art Deco limestone, recessed window columns between piers', bay: [2.2, 3.6], roughness: .85, blinds: .25,
    top: {style: 'auto_cornice_stone', h: 1.4},
    paint(g, r) {
      g.fillStyle = '#d9ceb4'; g.fillRect(0, 0, 128, 128); noise(g, r, 500, .045); streaks(g, r, 3, .06);
      g.fillStyle = '#b9ad93'; g.fillRect(30, 0, 68, 128);                        // recessed column between piers
      glass(g, 40, 18, 48, 74, '#788891', '#3b4850', '#1f282e');
      g.fillStyle = '#a39780'; g.fillRect(36, 96, 56, 20);                        // carved spandrel
      g.fillStyle = 'rgba(0,0,0,.1)'; for (let x = 40; x < 88; x += 8) g.fillRect(x, 98, 2, 16);
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(26, 0, 4, 128); g.fillRect(98, 0, 3, 128);
    }},
  hotel_grid: {
    label: 'Hyatt Regency: pale grey precast grid with deep blue-grey windows', bay: [2.4, 3.1], roughness: .7, blinds: .35,
    paint(g, r) {
      g.fillStyle = '#d9dbdc'; g.fillRect(0, 0, 128, 128); noise(g, r, 300, .03);
      glass(g, 22, 22, 84, 78, '#6f8eab', '#3d5a77', '#22364a');
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(22, 22, 84, 3); g.fillRect(104, 22, 2, 78);
    }},
  armory_brick: {
    label: 'Main Street Armory: red-brown brick, narrow arched windows, stone banding', bay: [3.0, 4.2], roughness: .9, blinds: false,
    paint(g, r) {
      brickFrom(g, r, '#8f4a30'); g.fillStyle = '#c7b48e'; g.fillRect(0, 112, 128, 7); g.fillRect(0, 8, 128, 4);
      g.fillStyle = '#c7b48e'; g.beginPath(); g.arc(64, 40, 17, Math.PI, 0); g.fill();
      glass(g, 50, 40, 28, 62, '#5f6b70', '#2f383d', '#1a2024');
      g.fillStyle = '#1d2327'; g.beginPath(); g.arc(64, 40, 14, Math.PI, 0); g.fill();
    }},
  // ---- Downtown variety (procedural, NOT matched to a specific building): small 512 px textures shared by
  // every building that has no hand-matched look, so blocks are not identical boxes. Chosen by height and a
  // hash of the building id in play3d.js (autoLook). Treat as placeholders.
  auto_brick_red: {
    label: 'Generic downtown red brick, stone lintels (placeholder)', bay: [3.2, 3.5], roughness: .92, res: 512,
    base: {style: 'auto_shop_dark', h: 4.4}, top: {style: 'auto_cornice', h: 1.1},
    paint(g, r) { brickCourses(g, r, '#8a3f2c', 8); g.fillStyle = '#cbbd9f'; g.fillRect(34, 24, 60, 6); g.fillRect(34, 98, 60, 5); glass(g, 38, 30, 52, 68); g.fillStyle = '#e8e2d6'; g.fillRect(62, 30, 3, 68); }},
  auto_brick_brown: {
    label: 'Generic downtown brown brick, paired windows (placeholder)', bay: [4.2, 3.6], roughness: .92, res: 512,
    base: {style: 'auto_shop_stone', h: 4.6}, top: {style: 'auto_cornice', h: 1.1},
    paint(g, r) { brickCourses(g, r, '#6e4430', 18); for (const x of [18, 70]) { g.fillStyle = '#b9a586'; g.fillRect(x - 2, 98, 44, 5); glass(g, x, 30, 40, 68); } }},
  auto_brick_buff: {
    label: 'Generic downtown buff brick, three-light windows (placeholder)', bay: [5.0, 3.7], roughness: .92, res: 512,
    base: {style: 'auto_shop_stone', h: 4.6}, top: {style: 'auto_cornice', h: 1.1},
    paint(g, r) { brickCourses(g, r, '#b08a62', 28); g.fillStyle = '#5b4535'; g.fillRect(12, 24, 104, 74); glass(g, 16, 28, 28, 66); glass(g, 48, 28, 32, 66, '#90a2ac', '#4b5c66', '#28333a'); glass(g, 84, 28, 28, 66); g.fillStyle = '#d6c7a6'; g.fillRect(10, 98, 108, 5); }},
  auto_stone_cream: {
    label: 'Generic downtown limestone, tall windows (placeholder)', bay: [3.6, 4.0], roughness: .85, res: 512,
    base: {style: 'auto_shop_stone', h: 5.0}, top: {style: 'auto_cornice_stone', h: 1.4},
    paint(g, r) { g.fillStyle = '#d2c5a8'; g.fillRect(0, 0, 128, 128); noise(g, r, 600, .05); g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 128, 1); glass(g, 36, 22, 56, 84); g.fillStyle = '#e0d5bc'; g.fillRect(32, 106, 64, 6); }},
  auto_concrete_bands: {
    label: 'Generic light precast with ribbon windows (placeholder)', bay: [3.0, 3.6], roughness: .85, res: 512,
    paint(g, r) { g.fillStyle = '#cfccc4'; g.fillRect(0, 0, 128, 128); noise(g, r, 400, .04); glass(g, 0, 34, 128, 54, '#6c7a82', '#36444c', '#202a30'); g.fillStyle = '#a7a49c'; g.fillRect(0, 34, 128, 2); g.fillRect(63, 34, 2, 54); }},
  // Democrat & Chronicle, 245 E Main St (osm-way-530960616): its long north wall carries a Mapillary photo
  // slice from 3.5 m up (Orthofacade, saved with --above 3.5 to leave out the parked cars in front). The
  // ground floor below it is brick in the photo's pier colour (median of the piers, about #6c4e3d) under a
  // light precast sill; base.h must stay 3.5 so the brick meets the photo's bottom edge. The body is still
  // the generic precast placeholder on the walls without a photo (the real building is brick piers and glass).
  dc_concrete_bands: {
    label: 'Democrat & Chronicle: light precast, ribbon windows, brick ground floor (placeholder body)', bay: [3.0, 3.6], roughness: .85, res: 512,
    base: {style: 'dc_brick_base', h: 3.5},
    paint(g, r, i, j) { LOOKS.auto_concrete_bands.paint(g, r, i, j); }},
  dc_brick_base: {
    label: 'Democrat & Chronicle ground floor: brown-red brick, precast sill (estimated from the photo slice)', bay: [3.6, 3.5], roughness: .9, blinds: false, res: 512,
    paint(g, r) {
      brickFrom(g, r, '#6c4e3d', '#857565');
      g.fillStyle = '#b5ada0'; g.fillRect(0, 0, 128, 9); noise(g, r, 60, .05);                    // precast sill under the glazing
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 9, 128, 2);
      g.fillStyle = 'rgba(25,15,10,.28)'; g.fillRect(0, 116, 128, 12);                             // darker plinth course
    }},
  // ---- Architectural families (city_families.json), procedural and NOT matched to a specific building -------------
  fam_arched: {
    label: 'Generic Victorian commercial brick, arched windows (placeholder)', bay: [2.7, 3.9], roughness: .92, res: 512,
    base: {style: 'auto_shop_dark', h: 4.4}, top: {style: 'auto_cornice', h: 1.3},
    paint(g, r) {
      brickFrom(g, r, '#7d3b2c'); g.fillStyle = '#c9b48f'; g.beginPath(); g.arc(64, 44, 32, Math.PI, 0); g.fill(); g.fillRect(32, 106, 64, 6);
      g.fillStyle = '#efe7d6'; g.fillRect(38, 40, 52, 66); g.beginPath(); g.arc(64, 44, 26, Math.PI, 0); g.fill();
      glass(g, 42, 44, 44, 58); g.fillStyle = '#efe7d6'; g.fillRect(62, 24, 4, 80); g.fillRect(42, 72, 44, 3);
    }},
  fam_deco: {
    label: 'Generic Art Deco limestone, piers and dark spandrels (placeholder)', bay: [2.4, 3.7], roughness: .85, res: 512, blinds: .25,
    base: {style: 'auto_shop_stone', h: 5.4}, top: {style: 'auto_cornice_stone', h: 2.2},
    paint(g, r) {
      g.fillStyle = '#d3c6a9'; g.fillRect(0, 0, 128, 128); noise(g, r, 500, .045); streaks(g, r, 3, .07);
      g.fillStyle = '#5d4f3f'; g.fillRect(32, 0, 64, 128); glass(g, 36, 10, 56, 78);
      g.fillStyle = '#6f5e49'; g.fillRect(36, 90, 56, 36); g.fillStyle = '#8f7b5e';
      for (let k = 0; k < 4; k++) g.fillRect(40 + k * 13, 94 + Math.abs(k - 1.5) * 5, 8, 30 - Math.abs(k - 1.5) * 5);
      g.fillStyle = '#463b30'; g.fillRect(62, 10, 4, 78); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(28, 0, 4, 128); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(96, 0, 3, 128);
    }},
  ...Object.fromEntries([['red', '#8b4331'], ['buff', '#a98a63']].map(([tone, brick]) => ['fam_mill_' + tone, {
    label: `Generic ${tone} brick mill, large steel sash (placeholder)`, bay: [4.6, 4.3], roughness: .93, res: 512, blinds: .06,
    top: {style: 'auto_cornice', h: .9},
    paint(g, r) {
      brickFrom(g, r, brick); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(12, 0, 3, 128); g.fillRect(113, 0, 3, 128); streaks(g, r, 4, .12);
      g.fillStyle = 'rgba(60,30,20,.5)'; g.beginPath(); g.ellipse(64, 30, 48, 15, 0, Math.PI, 0); g.fill(); g.fillStyle = '#bdb09a'; g.fillRect(18, 104, 92, 6);
      glass(g, 20, 28, 88, 76, '#8b9a96', '#53625f', '#2d3836');
      g.fillStyle = '#2f3a38'; for (let x = 20; x <= 108; x += 14.6) g.fillRect(x - 1, 28, 2, 76); for (let y = 28; y <= 104; y += 12.6) g.fillRect(20, y - 1, 88, 2);
      for (let k = 0; k < 5; k++) if (r() < .5) { g.fillStyle = r() < .5 ? '#a9b0a4' : '#39433f'; g.fillRect(21 + 14.6 * Math.floor(r() * 6), 29 + 12.6 * Math.floor(r() * 6), 12.6, 10.6); }
    }}])),
  fam_metal_panel: {
    label: 'Generic ribbed metal plant wall (placeholder)', bay: [6, 6], roughness: .6, metalness: .1, res: 512, blinds: false,
    paint(g, r) {
      g.fillStyle = '#a9adaa'; g.fillRect(0, 0, 128, 128);
      for (let x = 0; x < 128; x += 4) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 1.3, 128); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 1.3, 0, 1, 128); }
      streaks(g, r, 6, .2); for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(122,72,40,${.06 + r() * .12})`; g.fillRect(r() * 120, 34 + r() * 60, 2 + r() * 4, 20 + r() * 40); }
      glass(g, 8, 14, 112, 17, '#a7b4b3', '#75847f', '#4a5753'); g.fillStyle = '#6f7673'; for (let x = 8; x < 121; x += 14) g.fillRect(x, 14, 2, 17);
    }},
  fam_school: {
    label: 'Generic school, brick with wide window banks (placeholder)', bay: [7.4, 3.9], roughness: .9, res: 512, blinds: .4,
    top: {style: 'auto_cornice_stone', h: .8},
    paint(g, r) {
      brickFrom(g, r, '#8a5540'); g.fillStyle = '#d8cfba'; g.fillRect(10, 22, 108, 5); g.fillRect(10, 100, 108, 6);
      g.fillStyle = '#eceae2'; g.fillRect(13, 27, 102, 73); for (let k = 0; k < 5; k++) glass(g, 15 + k * 20, 30, 17.5, 48);
      g.fillStyle = ['#7f97a4', '#8d8a62', '#96a29b'][Math.floor(r() * 3)]; g.fillRect(15, 81, 98, 17);
    }},
  fam_hospital: {
    label: 'Generic hospital, pale panels and ribbon glazing (placeholder)', bay: [4.8, 4.2], roughness: .6, res: 512, blinds: .45,
    paint(g, r) {
      g.fillStyle = '#d9d5ca'; g.fillRect(0, 0, 128, 128); noise(g, r, 300, .03); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 0, 1.5, 128); g.fillRect(0, 24, 128, 1.5); g.fillRect(64, 86, 1.5, 42);
      g.fillStyle = '#8e9598'; g.fillRect(0, 27, 128, 58); for (let k = 0; k < 4; k++) glass(g, 2 + k * 32, 30, 28, 52, '#8fa9b4', '#4f6975', '#2c3f49');
    }},
  fam_civic: {
    label: 'Generic civic limestone, tall windows (placeholder)', bay: [3.8, 4.6], roughness: .85, res: 512, blinds: .2,
    top: {style: 'auto_cornice_stone', h: 1.5},
    paint(g, r) {
      g.fillStyle = '#cdc3ab'; g.fillRect(0, 0, 128, 128); noise(g, r, 500, .05); streaks(g, r, 3, .08);
      g.fillStyle = 'rgba(0,0,0,.09)'; for (let y = 0; y < 128; y += 16) { g.fillRect(0, y, 128, 1); for (let x = (y / 16) % 2 ? 0 : 20; x < 128; x += 40) g.fillRect(x, y, 1, 16); }
      g.fillStyle = '#e2d9c3'; g.fillRect(30, 12, 68, 104); g.fillRect(26, 8, 76, 7); glass(g, 38, 22, 52, 88); g.fillStyle = '#4c4a42'; g.fillRect(62, 22, 4, 88); g.fillRect(38, 46, 52, 4);
    }},
  fam_boarded: {
    label: 'Generic vacant brick building, boarded windows (placeholder)', bay: [3.3, 3.6], roughness: .95, res: 512, blinds: false,
    paint(g, r) {
      brickFrom(g, r, '#754a3a'); streaks(g, r, 9, .3); for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(190,178,160,${.05 + r() * .12})`; g.fillRect(r() * 100, r() * 110, 10 + r() * 28, 6 + r() * 16); }
      g.fillStyle = '#b7aa92'; g.fillRect(34, 100, 60, 5); g.fillStyle = '#2b2622'; g.fillRect(36, 28, 56, 72);
      if (r() < .82) { g.fillStyle = `hsl(${32 + r() * 8},${26 + r() * 14}%,${44 + r() * 14}%)`; g.fillRect(38, 30, 52, 68); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(38, 63, 52, 1.5); streaks(g, r, 2, .1); for (const x of [42, 85]) for (const y of [34, 60, 92]) g.fillRect(x, y, 2, 2); }
      else glass(g, 38, 30, 52, 68, '#4a5052', '#1d2224', '#0e1213');
    }},
  // Side and party walls without windows, in the tone of the look they belong to (AUTO_BLANK).
  ...Object.fromEntries([['red', '#7d3a29'], ['brown', '#694532'], ['buff', '#a2805a']].map(([tone, brick]) => ['fam_blank_' + tone, {
    label: `Generic ${tone} brick side wall without windows (placeholder)`, bay: [4, 4], roughness: .95, res: 512, blinds: false,
    paint(g, r) { brickFrom(g, r, brick); streaks(g, r, 5, .16); for (let k = 0; k < 2; k++) { g.fillStyle = `rgba(200,188,168,${r() * .09})`; g.fillRect(r() * 90, r() * 100, 14 + r() * 24, 5 + r() * 16); } }}])),
  auto_glass_blue: {
    label: 'Generic blue-grey curtain wall (placeholder)', bay: [3.0, 3.8], roughness: .25, metalness: .3, res: 512, blinds: .15,
    paint(g) { glass(g, 0, 0, 128, 108, '#8aa3b8', '#55708a', '#344a5e'); g.fillStyle = '#5c6b77'; g.fillRect(0, 108, 128, 20); g.fillRect(0, 0, 3, 128); g.fillRect(63, 0, 2, 108); }},
  auto_glass_dark: {
    label: 'Generic dark bronze glass tower (placeholder)', bay: [3.0, 3.8], roughness: .3, metalness: .3, res: 512, blinds: .1,
    paint(g) { glass(g, 0, 0, 128, 110, '#6b625a', '#3b342f', '#211d1a'); g.fillStyle = '#2e2925'; g.fillRect(0, 110, 128, 18); g.fillRect(0, 0, 4, 128); }},
  auto_shop_dark: {
    label: 'Generic shopfronts: dark frames and fascia (placeholder)', bay: [3.2, 4.4], roughness: .7, blinds: false, res: 512,
    paint(g, r, i) {
      g.fillStyle = '#2d2b2a'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#25312d'; g.fillRect(0, 4, 128, 22); g.fillStyle = '#a08a55'; g.fillRect(0, 24, 128, 1.5); // one fascia per building, not a new colour every bay
      glass(g, 8, 32, 112, 80, '#7b8a90', '#38444a', '#1d2428'); g.fillStyle = '#1b1918'; g.fillRect(62, 32, 3, 80);
      if (i % 3 === 1) { g.fillStyle = '#3b2b22'; g.fillRect(84, 40, 30, 72); }                       // door
      g.fillStyle = '#5d5650'; g.fillRect(0, 112, 128, 16);
    }},
  auto_shop_stone: {
    label: 'Generic shopfronts: stone piers, display windows (placeholder)', bay: [3.6, 4.6], roughness: .7, blinds: false, res: 512,
    paint(g, r, i) {
      g.fillStyle = '#bfb29a'; g.fillRect(0, 0, 128, 128); noise(g, r, 300, .05);
      g.fillStyle = '#a59880'; g.fillRect(0, 0, 128, 20);
      if (r() < .6) { g.fillStyle = ['#7a2e2a', '#23415a', '#2c5d4a', '#6a4a2a'][Math.floor(r() * 4)]; g.fillRect(16, 4, 96, 13); }
      glass(g, 14, 26, 100, 88, '#6f7f86', '#34424a', '#1c252b'); g.fillStyle = '#2a2622'; g.fillRect(62, 26, 3, 88);
      if (i % 4 === 2) { g.fillStyle = '#2d241d'; g.fillRect(70, 40, 36, 74); }
      g.fillStyle = '#9a8d76'; g.fillRect(0, 114, 128, 14);
    }},
  auto_cornice: {
    label: 'Generic brick corbel cornice (placeholder)', bay: [3.2, 1.1], roughness: .9, blinds: false, res: 512,
    paint(g, r) { brickCourses(g, r, '#6d3a2a', 12); g.fillStyle = '#b2a389'; g.fillRect(0, 0, 128, 26); for (let x = 0; x < 128; x += 16) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 4, 34, 8, 20); } }},
  auto_cornice_stone: {
    label: 'Generic stone cornice (placeholder)', bay: [3.6, 1.4], roughness: .85, blinds: false, res: 512,
    paint(g, r) { g.fillStyle = '#d8ccb1'; g.fillRect(0, 0, 128, 128); noise(g, r, 300, .05); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 40, 128, 6); for (let x = 2; x < 128; x += 12) g.fillRect(x, 52, 6, 16); }},
};

// Downtown variety for buildings without a matched look (see auto_* above).
export const AUTO_LOOKS = {
  tall: ['auto_glass_blue', 'auto_glass_dark', 'auto_concrete_bands', 'auto_stone_cream'],
  mid: ['auto_brick_buff', 'auto_stone_cream', 'auto_concrete_bands', 'auto_brick_brown', 'auto_brick_red'],
  low: ['auto_brick_red', 'auto_brick_brown', 'auto_brick_buff', 'auto_stone_cream', 'auto_brick_red'],
};

// Automatic looks: chosen by the program, so their window bays are fitted to each wall (matched looks keep their own registration).
export const FITTED = new Set(Object.keys(LOOKS).filter(k => /^(auto|fam)_/.test(k)));
// Windowless wall to use where a building touches, or stands against, its neighbour.
export const AUTO_BLANK = {auto_brick_red: 'fam_blank_red', fam_arched: 'fam_blank_red', fam_mill_red: 'fam_blank_red', auto_brick_brown: 'fam_blank_brown',
  fam_boarded: 'fam_blank_brown', auto_brick_buff: 'fam_blank_buff', fam_mill_buff: 'fam_blank_buff', auto_stone_cream: 'fam_blank_buff'};

// Looks the number keys assign in the inspector (I): 1..8, 0 = back to automatic.
export const PICKABLE = ['brick_arched', 'white_strips', 'grey_punched', 'dark_tower', 'glass_podium', 'tan_brick', 'mint_glass', 'grey_capped'];

// Committed building assignments: OSM key (e.g. 'osm-way-123456') -> look name.
// Fill these from the list the in-game inspector copies (I, then C).
export const BUILDINGS = {
  'osm-way-108360405': 'powers',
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
  'osm-way-108282606': 'arena_glass',    // Blue Cross Arena (green glass and fins on Broad St; drone tour Dec 13, 2026)
  'osm-way-108282592': 'fivestar_grid',  // Five Star Bank Plaza (white grid on dark glass; drone tour Dec 13, 2026)
  'osm-way-531178945': 'brewery_limestone', // Genesee Brew House, 25 Cataract St: brewery-style stone, own facade NOT verified (no open photo)
  'osm-way-531178941': 'brewery_stucco',    // Genesee Brewery plant, 445 St Paul St (cream walls seen from the Pont de Rennes, 2010 photos)
  // From the owner's reference photos (Dec 8, 2026): painted by eye, approximate.
  'osm-way-108280728': 'white_ribs',     // The Metropolitan, former Chase Tower (white ribs flaring at the top, lit teal at night)
  'osm-way-108356306': 'legacy_granite', // Legacy Tower, former Bausch & Lomb Place (stepped, glass pyramid top)
  'osm-way-108356814': 'bronze_glass',   // First Federal Plaza (dark bronze glass, round top by the river)
  'osm-way-108360410': 'deco_limestone', // Times Square Building (Art Deco, Wings of Progress on top)
  'osm-way-108359923': 'hotel_grid',     // Hyatt Regency, E Main St (pale grid, blue windows)
  'osm-way-134651777': 'armory_brick',   // Main Street Armory, 900 E Main St (brick castle)
};

// Rooftop landmark shapes (landmarks3d.js), drawn on the building's highest part. Estimates from photos.
export const CROWNS = {
  'osm-way-555398506': 'savingsBank',
  'osm-way-108360410': 'wings',          // Times Square Building: four aluminium Wings of Progress
  'osm-way-108356814': 'drum',           // First Federal Plaza: round former revolving-restaurant drum
  'osm-way-108280728': 'flare',          // The Metropolitan: ribs curving outward over the top storeys, teal after dark
  'osm-way-108356306': 'pyramid',        // Legacy Tower (Bausch & Lomb Place): hipped glass pyramid with a finial
  'osm-way-108356312': 'crown_lights',   // Xerox Tower: lit crown band (pink-red after dark)
  'osm-way-134651777': 'battlements',    // Main Street Armory: crenellated parapet, corner turrets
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
