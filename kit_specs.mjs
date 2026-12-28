// Landmark kit specs (kit_core.mjs), keyed by OSM ID. Zone 1: the modern skyline core (East Main / Clinton /
// Broad / Court). Each spec names LiDAR massing tiers (world_massing.py, USGS 3DEP 2018, 1 m) by index (`src`)
// and dresses them with the four kit modules. Heights come from the LiDAR; facade rhythm, colours and crowns
// were read from Mapillary 360 street photos (CC BY-SA 4.0, July 2026 and April 2025 captures, kept local)
// and NYS orthoimagery, cross-checked with the owner's brief (December 22, 2026). Where they disagree, the
// photos win and the note says so. Floor counts are published storey counts; bay widths, reveal depths,
// cornice profiles and rooftop units are estimates, never surveyed. See docs/LANDMARK_KIT.md.

const tops = (h, d = .12, back = .3, low = -.5) => [[0, low], [d, low], [d, h], [-back, h], [-back, 0]];

export const ZONE1 = {
  'osm-way-108356312': {
    id: 'osm-way-108356312', zone: 1, name: 'Innovation Square (former Xerox Tower), 100 S Clinton Ave',
    evidence: 'LiDAR: tower 130.1 m over a 9.1 m podium, penthouse to 133.8 m (439 ft; brief 443 ft). Photos (Jul 2026, ' +
      'six sides): dark brown-charcoal shaft, a tight grid of deeply set windows, rounded corners, a darker louvre ' +
      'band a few floors below the roof, two-storey ribbon-window podium. The brief\'s three cup-shaped base piers ' +
      'and narrow vertical slots are not visible in any photo and are not modelled.',
    palette: {
      wall: {tex: 'concrete', color: '#3e352e', rough: .86}, plinth: {tex: 'concrete', color: '#2f2a26', rough: .8},
      glass: {tex: 'glass', color: '#2c2721', rough: .07, metal: .55}, frame: {tex: 'metal', color: '#2b2622', rough: .45, metal: .6},
      trim: {tex: 'concrete', color: '#453b33', rough: .8}, louvre: {tex: 'metal', color: '#1f1c1a', rough: .55, metal: .4},
      base: {tex: 'granite', color: '#2a2827', rough: .35}, roof: {tex: 'roof', color: '#5b5955'}, apron: {tex: 'concrete', color: '#a8a49c'},
      ground: {tex: 'concrete', color: '#8d8984'}, metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, dark: {tex: 'metal', color: '#2a2a2a'},
    },
    plinth: {w: 3.1, h: 4.6, pier: .55, pz: .06, recess: 1.2, head: .8, mull: 1, transom: 3.4},
    bays: {
      podium: {w: 3.1, h: 4.5, pier: .3, pz: .05, sp: 1.3, hb: 1.2, reveal: .35, mull: 2, frameW: .06},
      shaft: {w: 1.55, h: 4.32, pier: .44, pz: .12, sp: 1.3, hb: .5, reveal: .32, sill: .04},
      louvre: {w: 1.55, h: 4.32, pier: .44, pz: .12, sp: .4, hb: .35, reveal: .25, mull: 0, wallMat: 'wall', spandrelMat: 'louvre'},
    },
    tiers: [
      {src: 0, shape: 'poly', plinth: true, floors: 1, bay: 'podium', cornice: tops(.35, .25, .2, -.9), hvac: 0},
      {src: 1, shape: 'rect', round: 3.2, seg: 4, floors: 28, bay: 'shaft', rows: [{at: -6, bay: 'louvre'}],
        cornice: tops(.6, .1, .35, -.6), hvac: 4,
        crowns: [{kind: 'penthouse', src: 2, shape: 'rect', h: 3.7, mat: 'louvre'}]},
    ],
  },

  'osm-way-108356306': {
    id: 'osm-way-108356306', zone: 1, name: 'Legacy Tower (former Bausch & Lomb Place), 1 Bausch & Lomb Pl',
    evidence: 'LiDAR: podium 12.7 m, lower shaft to 68.2 m, upper shaft to 99.6 m, a glazed volume to 21.2 m on the ' +
      'south-east (the Wintergarden). Photos (Jul 2026): rose-brown polished granite with paired punched windows, ' +
      'big rounded corners, a darker rusticated granite base, stepped top rising to a pointed peak with a small ' +
      'white frame. Pyramid and spire heights are estimated to reach the published 401 ft (122 m); not measured.',
    palette: {
      wall: {tex: 'granite', color: '#8c6c62', rough: .35}, plinth: {tex: 'granite', color: '#6c4a42', rough: .4},
      glass: {tex: 'glass', color: '#3e5662', rough: .05, metal: .5}, frame: {tex: 'metal', color: '#4a3f3a', rough: .4, metal: .6},
      trim: {tex: 'granite', color: '#7a5a51', rough: .4}, base: {tex: 'granite', color: '#4c3632', rough: .3},
      glassAtrium: {tex: 'glass', color: '#8fb1b4', rough: .04, metal: .3}, spire: {tex: 'metal', color: '#e8e9e6', rough: .35, metal: .7},
      glassTop: {tex: 'glass', color: '#4a6570', rough: .05, metal: .5}, roof: {tex: 'roof', color: '#625e5a'},
      apron: {tex: 'concrete', color: '#a8a49c'}, ground: {tex: 'granite', color: '#5a4a44'}, louvre: {tex: 'metal', color: '#3a3533'},
      metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, dark: {tex: 'metal', color: '#2a2a2a'},
    },
    plinth: {w: 3.0, h: 5.2, pier: .8, pz: .1, recess: .7, head: 1.1, mull: 1, base: {h: .6, d: .05}},
    bays: {
      base: {w: 3.0, h: 3.75, pier: .8, pz: .1, sp: 1.2, hb: .7, reveal: .35, mull: 1, sill: .05, wallMat: 'plinth'},
      shaft: {w: 3.0, h: 4.6, pier: .75, pz: .08, sp: 1.5, hb: .75, reveal: .32, mull: 1, sill: .05},
      upper: {w: 3.0, h: 5.2, pier: .75, pz: .08, sp: 1.6, hb: .9, reveal: .32, mull: 1, sill: .05},
    },
    tiers: [
      {src: 0, shape: 'poly', plinth: true, floors: 2, bay: 'base', skipInside: {src: 1, part: 1, shape: 'poly'},
        cornice: tops(.3, .2, .3, -.5)},
      {src: 1, part: 1, shape: 'poly', kind: 'greenhouse', greenhouse: {h0: 9, h1: 21.2}},
      {src: 2, shape: 'rect', round: 9, seg: 6, floors: 12, bay: 'shaft', belt: {at: -.2}},
      {src: 3, shape: 'rect', round: 7, seg: 5, floors: 6, bay: 'upper', cornice: tops(.8, .25, .3, -.9),
        crowns: [{kind: 'pyramid', h: 11, mat: 'glassTop', ribMat: 'trim', spire: {h: 11.5, w: 2.4}}]},
    ],
  },

  'osm-way-108280728': {
    id: 'osm-way-108280728', zone: 1, name: 'The Metropolitan (former Chase / Lincoln First Tower), 1 S Clinton Ave',
    evidence: 'LiDAR: shaft 45 x 45 m to 114.1 m; at its foot the building is 3.7 m wider on every side up to 14.9 m, ' +
      'and the perimeter rises to 118.3 m above the roof. Photos (Apr 2025, Jul 2026) and the aerial show close-set ' +
      'white ribs over dark slots, curving outward at the top; the base flare (sweeping arches) follows the brief and ' +
      'the LiDAR, no close street photo of it was available. Rib spacing 1.7 m from earlier photo matching.',
    palette: {
      wall: {tex: 'precast', color: '#eae8e3', rough: .6}, rib: {tex: 'precast', color: '#ecebe6', rough: .58},
      dark: {tex: 'metal', color: '#24231f', rough: .5, metal: .3}, glass: {tex: 'glass', color: '#1f2224', rough: .06, metal: .55},
      frame: {tex: 'metal', color: '#2a2724', rough: .45, metal: .6}, trim: {tex: 'precast', color: '#e3e1db', rough: .6},
      plinth: {tex: 'granite', color: '#2d2b29', rough: .35}, base: {tex: 'granite', color: '#262422', rough: .3},
      roof: {tex: 'roof', color: '#5f5d59'}, apron: {tex: 'concrete', color: '#aaa69e'}, ground: {tex: 'granite', color: '#3a3836'},
      metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, louvre: {tex: 'metal', color: '#3a3836'},
    },
    plinth: {w: 3.4, h: 6.2, pier: .25, pz: .02, recess: 1.4, head: 1.0, mull: 2, transom: 4.6, wallMat: 'plinth'},
    bays: {
      slot: {w: 1.7, h: 3.97, pier: .12, pz: 0, sp: .9, hb: .35, reveal: .2, rib: {w: .5, d: .85}, spandrelMat: 'dark', wallMat: 'dark'},
      slotTop: {w: 1.7, h: 3.97, pier: .12, pz: 0, sp: .9, hb: .35, reveal: .2, spandrelMat: 'dark', wallMat: 'dark'},
    },
    tiers: [
      {src: 1, shape: 'rect', from: 0, plinth: true, floors: 25, bay: 'slot', rows: [{at: -3, n: 3, bay: 'slotTop'}],
        cornice: tops(.4, .05, .3, -.3), corniceMat: 'dark', hvac: 3,
        crowns: [{kind: 'flareRibs', h: 14.9, out: 3.7, down: true, at: 0}, {kind: 'flareRibs', h: 10.5, out: 2.6, at: 114.1 - 10.5}]},
    ],
  },

  'osm-way-108356814': {
    id: 'osm-way-108356814', zone: 1, name: 'First Federal Plaza, 28 E Main St',
    evidence: 'LiDAR: a 12.3 m podium over the whole lot; the shaft to 81.5 m fills pi/4 of its 43.5 m bounding square, ' +
      'because it is square and turned 45 degrees (corrected December 28; the photographic model in photoreal/firstfed replaces this kit); the drum (former revolving restaurant) is a ' +
      '37.6 m circle to 92.4 m with a small mechanical top to 96.8 m (318 ft; brief 309 ft). The brief\'s buff ' +
      'precast tower is the podium only; the tower is bronze reflective glass.',
    palette: {
      wall: {tex: 'metal', color: '#4a3a2b', rough: .35, metal: .6}, glass: {tex: 'glass', color: '#6a5132', rough: .05, metal: .75},
      glassSpandrel: {tex: 'glass', color: '#3b2f24', rough: .08, metal: .7}, frame: {tex: 'metal', color: '#3a2e24', rough: .35, metal: .7},
      plinth: {tex: 'precast', color: '#bdb6a8', rough: .78}, podium: {tex: 'precast', color: '#bdb6a8', rough: .8},
      trim: {tex: 'precast', color: '#e6e3dc', rough: .6}, glassDrum: {tex: 'glass', color: '#1e2328', rough: .05, metal: .6},
      base: {tex: 'granite', color: '#5a554f', rough: .35}, roof: {tex: 'roof', color: '#5f5d59'}, apron: {tex: 'concrete', color: '#aaa69e'},
      ground: {tex: 'concrete', color: '#8a8680'}, louvre: {tex: 'metal', color: '#9a9a96', metal: .5},
      metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, dark: {tex: 'metal', color: '#2a2a2a'},
    },
    plinth: {w: 3.6, h: 4.8, pier: .8, pz: .1, recess: 2.4, head: 1.0, mull: 2, wallMat: 'plinth'},
    bays: {
      podium: {w: 3.6, h: 7.5, pier: .3, pz: .05, sp: 2.6, hb: 2.9, reveal: .4, mull: 3, wallMat: 'podium'},
      curtain: {w: 1.6, h: 4.07, pier: .1, pz: .07, sp: .95, hb: .25, reveal: .15, wallMat: 'frame', spandrelMat: 'glassSpandrel', frameW: .04},
    },
    tiers: [
      {src: 0, shape: 'poly', plinth: true, floors: 1, bay: 'podium', cornice: tops(.5, .3, .3, -.8), corniceMat: 'trim'},
      {src: 1, shape: 'circle', n: 40, floors: 17, bay: 'curtain', cornice: tops(.4, .08, .3, -.4), corniceMat: 'frame',
        crowns: [{kind: 'drum', src: 2, shape: 'circle', radius: 18.8, bands: [[.9, 'trim'], [6.6, 'glassDrum'], [3.4, 'trim']],
          rim: {h: .7, d: .9, mat: 'trim'}},
        {kind: 'penthouse', src: 3, shape: 'circle', n: 24, at: 92.4, h: 4.0, mat: 'louvre'}]},
    ],
  },

  'osm-way-108282592': {
    id: 'osm-way-108282592', zone: 1, name: 'Five Star Bank Plaza (former One HSBC Plaza), 100 Chestnut St',
    evidence: 'LiDAR: 46.3 x 35.1 m box to 86.7 m, penthouse to 91.9 m. Photos (Jul 2026, seven sides): a white precast ' +
      'grid of deeply set punched windows over near-black glass, softly rounded corners, a dark glazed top storey with ' +
      'the bank sign, recessed dark ground floor. The brief\'s dark anodised mullions and bronze glass are not what ' +
      'the photos show.',
    palette: {
      wall: {tex: 'precast', color: '#e7e3d9', rough: .62}, glass: {tex: 'glass', color: '#1b2024', rough: .06, metal: .55},
      frame: {tex: 'metal', color: '#2a2b2c', rough: .4, metal: .6}, trim: {tex: 'precast', color: '#ebe7de', rough: .6},
      plinth: {tex: 'precast', color: '#e2ded4', rough: .62}, base: {tex: 'granite', color: '#3a3836', rough: .3},
      dark: {tex: 'metal', color: '#1f2224', rough: .4, metal: .4}, roof: {tex: 'roof', color: '#626058'},
      apron: {tex: 'concrete', color: '#aaa69e'}, ground: {tex: 'concrete', color: '#8a8680'}, louvre: {tex: 'metal', color: '#c8c6c0', metal: .4},
      metal: {tex: 'metal', color: '#a4a6a6', metal: .6},
    },
    plinth: {w: 3.0, h: 5.4, pier: .7, pz: .08, recess: 1.6, head: .9, mull: 1, transom: 3.6},
    bays: {
      grid: {w: 1.5, h: 4.08, pier: .5, pz: .1, sp: 1.35, hb: .55, reveal: .36, sill: .03},
      topBand: {w: 1.5, h: 4.08, pier: .08, pz: 0, sp: .5, hb: .5, reveal: .2, spandrelMat: 'dark', wallMat: 'dark'},
    },
    tiers: [
      {src: 0, shape: 'rect', round: 4.5, seg: 5, plinth: true, floors: 20, bay: 'grid', rows: [{at: -1, bay: 'topBand'}],
        cornice: tops(.5, .1, .35, -.4), hvac: 3,
        crowns: [{kind: 'penthouse', src: 1, shape: 'rect', h: 5.2, mat: 'louvre'}]},
    ],
  },

  'osm-way-108359923': {
    id: 'osm-way-108359923', zone: 1, name: 'Hyatt Regency Rochester, 125 E Main St',
    evidence: 'LiDAR: tan podium to 17.5 m and 23.5 m, slab tower 30 x 34 m to 71.4 m, top storeys to 74.5 m and 81.3 m ' +
      '(267 ft; brief 271 ft). Photos (Apr 2025): buff stone podium with tall windows, a white precast tower with ' +
      'vertical strips of blue-grey windows. The Main Street skyway is a Zone 4 item and not part of this model.',
    palette: {
      wall: {tex: 'precast', color: '#e9e6df', rough: .66}, glass: {tex: 'glass', color: '#4f6573', rough: .06, metal: .45},
      frame: {tex: 'metal', color: '#6c6e70', rough: .4, metal: .6}, trim: {tex: 'precast', color: '#efece6', rough: .6},
      plinth: {tex: 'stone', color: '#b99d7d', rough: .66}, podium: {tex: 'stone', color: '#b99d7d', rough: .66},
      base: {tex: 'granite', color: '#5b4a3c', rough: .35}, roof: {tex: 'roof', color: '#625f59'}, apron: {tex: 'concrete', color: '#aaa69e'},
      ground: {tex: 'stone', color: '#9a8a78'}, louvre: {tex: 'metal', color: '#b0aea8', metal: .4}, stoneTrim: {tex: 'stone', color: '#c8b092', rough: .6},
      metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, dark: {tex: 'metal', color: '#2a2a2a'},
    },
    plinth: {w: 3.4, h: 5.6, pier: .9, pz: .1, recess: 1.0, head: 1.0, mull: 2, transom: 3.8, wallMat: 'plinth'},
    bays: {
      podium: {w: 3.4, h: 3.95, pier: .9, pz: .08, sp: 1.0, hb: .7, reveal: .3, mull: 1, sill: .05, wallMat: 'podium', sillMat: 'stoneTrim'},
      tower: {w: 2.4, h: 2.99, pier: .75, pz: .06, sp: .95, hb: .5, reveal: .26, mull: 1, sill: .03},
    },
    tiers: [
      {src: 0, shape: 'poly', plinth: true, floors: 3, bay: 'podium', cornice: tops(.6, .3, .3, -.7), corniceMat: 'stoneTrim'},
      {src: 1, shape: 'poly', floors: 2, bay: 'podium', cornice: tops(.4, .2, .3, -.5), corniceMat: 'stoneTrim'},
      {src: 2, shape: 'rect', round: 1.5, floors: 16, bay: 'tower', cornice: tops(.3, .08, .3, -.3)},
      {src: 3, shape: 'rect', round: 1.2, floors: 1, bay: 'tower', cornice: tops(.5, .15, .3, -.5), hvac: 2,
        crowns: [{kind: 'penthouse', src: 4, shape: 'rect', h: 6.8, mat: 'louvre'}]},
    ],
  },

  'osm-way-608174740': {
    id: 'osm-way-608174740', zone: 1, name: 'Tower 280 (former Midtown Tower), 280 E Broad St',
    evidence: 'LiDAR: podium 9.8 / 14.6 m, slab to 52.3 m, top storeys to 67.8 m, two rooftop bulkheads to 72 m. ' +
      'Photos (Jul 2026): light grey slab with a tight punched-window grid and a gently curved long face, glazed ' +
      'top storeys, a new glass podium with a rust-coloured band. Rooftop units estimated.',
    palette: {
      wall: {tex: 'precast', color: '#c8cac7', rough: .68}, glass: {tex: 'glass', color: '#3d5058', rough: .06, metal: .45},
      frame: {tex: 'metal', color: '#3c3f42', rough: .4, metal: .6}, trim: {tex: 'precast', color: '#d4d5d1', rough: .6},
      plinth: {tex: 'metal', color: '#3a3c3e', rough: .4, metal: .5}, podium: {tex: 'metal', color: '#3a3c3e', rough: .4, metal: .5},
      accent: {tex: 'stone', color: '#9a5a36', rough: .55}, glassTop: {tex: 'glass', color: '#3c5a5c', rough: .05, metal: .5},
      base: {tex: 'granite', color: '#3a3836', rough: .3}, roof: {tex: 'roof', color: '#605e59'}, apron: {tex: 'concrete', color: '#aaa69e'},
      ground: {tex: 'concrete', color: '#8a8680'}, louvre: {tex: 'metal', color: '#9c9e9c', metal: .4},
      metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, dark: {tex: 'metal', color: '#2a2a2a'},
    },
    plinth: {w: 3.0, h: 5.0, pier: .25, pz: .04, recess: .45, head: .8, mull: 2, transom: 3.6},
    bays: {
      glassPod: {w: 3.0, h: 4.8, pier: .15, pz: .03, sp: .5, hb: .6, reveal: .2, mull: 2, transom: 2.6, wallMat: 'podium'},
      slab: {w: 1.6, h: 3.77, pier: .55, pz: .06, sp: 1.15, hb: .5, reveal: .3, sill: .03},
      glassTop: {w: 1.6, h: 3.88, pier: .08, pz: .02, sp: .6, hb: .3, reveal: .15, wallMat: 'frame', spandrelMat: 'glassTop'},
    },
    tiers: [
      {src: 0, shape: 'poly', plinth: true, floors: 1, bay: 'glassPod', to: 9.8, cornice: tops(.6, .2, .3, -.8), corniceMat: 'accent'},
      {src: 1, shape: 'poly', floors: 1, bay: 'glassPod', cornice: tops(.5, .15, .3, -.6), corniceMat: 'accent'},
      {src: 2, shape: 'poly', straight: false, simplify: 2, floors: 10, bay: 'slab', cornice: tops(.3, .25, .3, -.6)},
      {src: 3, shape: 'poly', straight: false, simplify: 2, floors: 4, bay: 'glassTop', cornice: tops(.5, .1, .3, -.4), corniceMat: 'frame', hvac: 2,
        crowns: [{kind: 'penthouse', src: 4, part: 0, shape: 'rect', h: 4.2, mat: 'louvre'}, {kind: 'penthouse', src: 4, part: 1, shape: 'rect', h: 4.2, mat: 'louvre'}]},
    ],
  },

  'osm-way-108356301': {
    id: 'osm-way-108356301', zone: 1, name: 'Clinton Square, 120 S Clinton Ave',
    evidence: 'LiDAR: 69 x 35 m block to 47.2 m stepping in at both ends to 50.8, 54.7 and 59.8 m (196 ft; brief 200 ft). ' +
      'Photos (Jul 2026): tan-pink stone, big rounded corners, paired green-tinted windows, a two-storey base with ' +
      'arched entrances and round medallions. Arches, medallions, the plaza monument and the flag towers are not ' +
      'modelled yet (square openings stand in).',
    palette: {
      wall: {tex: 'stone', color: '#cbb9a4', rough: .62}, glass: {tex: 'glass', color: '#56726b', rough: .06, metal: .45},
      frame: {tex: 'metal', color: '#5c5852', rough: .4, metal: .6}, trim: {tex: 'stone', color: '#d4c4b0', rough: .6},
      plinth: {tex: 'granite', color: '#a8927e', rough: .4}, base: {tex: 'granite', color: '#3b3533', rough: .3},
      roof: {tex: 'roof', color: '#625f59'}, apron: {tex: 'concrete', color: '#aaa69e'}, ground: {tex: 'stone', color: '#a39582'},
      louvre: {tex: 'metal', color: '#a8a49c', metal: .4}, metal: {tex: 'metal', color: '#a4a6a6', metal: .6}, dark: {tex: 'metal', color: '#2a2a2a'},
    },
    plinth: {w: 3.2, h: 6.6, pier: 1.0, pz: .12, recess: .8, head: 1.6, mull: 1, transom: 4.4, base: {h: .7, d: .06}},
    bays: {
      office: {w: 3.2, h: 4.06, pier: .9, pz: .08, sp: 1.35, hb: .75, reveal: .32, mull: 1, sill: .05},
    },
    tiers: [
      {src: 0, shape: 'rect', round: 5.5, seg: 4, plinth: true, floors: 10, bay: 'office', belt: {at: 6.6}, cornice: tops(.5, .3, .3, -.7)},
      {src: 1, shape: 'rect', floors: 1, bay: 'office', cornice: tops(.5, .25, .3, -.6)},
      {src: 2, shape: 'rect', floors: 1, bay: 'office', cornice: tops(.5, .25, .3, -.6), hvac: 2},
      {src: 3, shape: 'rect', floors: 1, bay: 'office', cornice: tops(.7, .3, .3, -.7), hvac: 1},
    ],
  },
};

export const KIT_SPECS = {...ZONE1};

// East Main pilot. The allowlist bounds memory on integrated GPUs. Levels and known
// finishes and openings are estimates. See docs/EAST_MAIN.md for photographic references.
// [mapped levels, surface, tint, frontage, placeholder height, glazing tint]
export const MAIN_STREET = {
  'osm-way-108356291': [17, 'stone', '#bdad99', 'alliance', null, '#334350'],
  'osm-way-608019952': [2, 'metal', '#715a4b', 'annex', 8],
  'osm-way-230270675': [12, 'stone', '#d7bb99', 'granite'],
  'osm-way-508444508': [6, 'precast', '#8e9090', 'atrium', null, '#32608a'],
  'osm-way-508444510': [7, 'metal', '#684836', 'bronze', 26, '#995e46'],
  'osm-way-290747645': [8, 'stone', '#bfb6a3', 'retail'],
  'osm-way-655507287': [7, 'brick', '#87503a', 'loft', 23],
  'osm-way-655507285': [4, 'precast', '#dc8c49', 'arcade', 16],
  'osm-way-290747647': [6, 'brick', '#ad5941', 'corner'],
  'osm-way-298002689': [6, 'brick', '#a36147'],
  'osm-way-508444507': [8, 'stone', '#cbbfae', 'hotel'],
};

export function streetHeight(id, height, tags = {}) {
  const estimate = MAIN_STREET[id]?.[4];
  return estimate && height === 6 && !tags.height && !tags['building:levels'] ? estimate : height;
}

export function mainStreetSpec(id, mass, tags = {}) {
  if (!Object.hasOwn(MAIN_STREET, id) || !Number.isFinite(mass?.base) || !mass.tiers?.length) return null;
  const [levels, tex, color, front, , glass = '#345168'] = MAIN_STREET[id], stone = tex === 'stone';
  const tiers = [];
  let last = mass.base;
  for (const [src, layer] of mass.tiers.entries()) {
    // Let the regular renderer keep courtyards, disjoint roofs and offset subvolumes.
    const polys = layer.polygons, ring = polys?.[0]?.[0], h = layer.top - last;
    if (!Number.isFinite(h) || h <= 0 || (!src && h < 5.6) || h > 90 ||
        polys?.length !== 1 || polys[0].length !== 1 || !ring || ring.length < 3 ||
        ring.some(([x,y]) => !Number.isFinite(x) || !Number.isFinite(y)) ||
        (layer.lows?.[0] != null && Math.abs(layer.lows[0] - last) > .1)) return null;
    const count = mass.tiers.length === 1 ? Number(tags['building:levels']) || levels : null;
    const floors = Number.isInteger(count) && h/count >= 2.5 && h/count <= 5 ? count : Math.round(h/3.3);
    const t = {src, straight:false, simplify:0, plinth:src === 0, bay:'street',
      floors:Math.max(1, floors - (src === 0 ? 1 : 0)), hvac:src === mass.tiers.length - 1 ? 2 : 0};
    if (src && h < 2.6) t.kind = 'solid';
    if (!src) t.belt = {at:Math.min(4.3, h*.54), profile:[[0,-.24],[.21,-.24],[.21,-.12],[.29,-.12],[.29,0],[0,0]]};
    if (!src && front) t.front = front;
    tiers.push(t);
    last = layer.top;
  }
  const w = stone ? 2.65 : tex === 'brick' ? 3.75 : 3.15;
  return {id, name:'East Main ' + id, evidence:front ? 'Photo-guided East Main frontage ('+front+'), estimated dimensions and returns' : 'Estimated street architecture on mapped geometry',
    apron:false, tiers,
    palette:{wall:{tex,color}, roof:{tex:'roof',color:'#615f5c'}, base:{tex:'granite',color:'#565353'},
      metal:{tex:'metal',color:'#9b9e9d',metal:.4}, dark:{tex:'metal',color:'#2a2a2a'},
      trim:{tex:'stone',color:stone?'#e1d3b6':'#bfa98a'},
      plinth:{tex:'stone',color:stone?'#c5ad8b':'#ad9980'},
      display:{tex:'glass',color:'#90aab7',opacity:.29,metal:.35,rough:.1},
      interior:{tex:'stone',color:'#975833',emit:[.085,.041,.016]},
      light:{tex:'precast',color:'#ffe4aa',emit:[1,.64,.28]},
      enamel:{tex:'metal',color:'#174943',rough:.52}, wine:{tex:'metal',color:'#752d30'},
      letter:{tex:'precast',color:'#ffedbe'}, blind:{tex:'precast',color:'#887e6e'},
      rose:{tex:'brick',color:'#c88877'}, copper:{tex:'metal',color:'#709788'},
      evening:{tex:'glass',color:glass,rough:.16,metal:.28,emit:[.72,.39,.15]},
      glass:{tex:'glass',color:glass,rough:.16,metal:.28}, frame:{tex:'metal',color:'#403a35'}},
    plinth:{w:stone?w*1.5:w,h:tiers[0].belt.at,pier:.68,pz:.11,recess:.58,head:.62,mull:2,transom:tiers[0].belt.at*.68},
    bays:{street:{w,h:3.25,pier:stone?1.02:.84,pz:stone ? .13 : .065,sp:.76,hb:.53,
      reveal:.31,mull:stone?0:2,frameW:.075,sill:.12}},
    cornice:[[0,-.68],[.18,-.68],[.18,-.49],[.32,-.49],[.32,-.26],[.5,-.26],[.5,-.08],[.58,-.08],[.58,.19],[-.22,.19],[-.22,0]]};
}
