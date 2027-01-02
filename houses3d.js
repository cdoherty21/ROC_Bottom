// ROC Bottom house kit: ordinary houses, porches and garages fitted to real OSM footprints.
// Original procedural geometry and textures (no imported models). One small set of styles is reused everywhere:
//   victorian  2 storeys, steep gable (about 40 deg), full-width front porch, clapboard
//   colonial   2 storeys, side gable (about 32 deg), small portico over the door, shutters
//   cape       1.5 storeys, steep gable (about 45 deg), stoop with a little roof
//   ranch      1 storey, low hip roof (about 22 deg), stoop
//   garage     1 storey, low gable, wide door toward the street
// What is real: the footprint, its position and setback, the LiDAR height (sets storeys and roof pitch) and the
// roof colour (sampled from the local aerial photo). What is estimated: style family, siding colour, porch,
// door and window layout. planHouse() records this in plan.evidence; nothing here is a verified reconstruction.
import * as THREE from './vendor/three.module.min.js';
import {decorativeFacadeCable} from './utility_visual_core.mjs';
import {fitHeight, frontageDetails} from './medium_building_core.mjs';
import {mediumPhotoSurface} from './medium_building_photo.js';
import {faceWeather,wearVertex} from './facade_weathering_core.mjs';

const D = Math.PI / 180;
export const FAMILIES = {
  victorian: {storeys: 2, pitch: 40, roof: 'gable', porch: 'full', siding: 'clapboard',
    palette: ['#e8e0cc', '#c7d2c4', '#b7c5ce', '#e1cca2', '#d6b6a1', '#9daf9f', '#e6d7b8', '#c9b9cf']},
  colonial: {storeys: 2, pitch: 32, roof: 'gable', porch: 'portico', siding: 'clapboard', shutters: true,
    palette: ['#f0eee7', '#d7d5ce', '#e3dbc9', '#c3c8c8', '#e8dec4', '#b9c4cc']},
  cape: {storeys: 1.5, pitch: 45, roof: 'gable', porch: 'stoop', siding: 'shingle',
    palette: ['#efece3', '#ced4d7', '#e1d5bb', '#b6c1af', '#d9cdb5']},
  ranch: {storeys: 1, pitch: 22, roof: 'hip', porch: 'stoop', siding: 'vinyl',
    palette: ['#d6ccb7', '#c1c7c3', '#eee8db', '#b7a489', '#cfd6d2', '#e0d3b8']},
  bungalow: {storeys: 1, pitch: 30, roof: 'gable', porch: 'full', siding: 'clapboard',
    palette: ['#d9d0bb','#ccd2c5','#dbd9c9','#b5c5c9','#d9c0a5']},
  garage: {storeys: .9, pitch: 24, roof: 'gable', porch: null, siding: 'vinyl', palette: ['#d9d4c8', '#c9cdc9', '#e6e0d2']},
};
const HOUSE_TAGS = ['house', 'detached', 'semidetached_house', 'residential', 'bungalow', 'farm', 'cabin', 'terrace'];
const GARAGE_TAGS = ['garage', 'garages', 'shed', 'carport'];

const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const ringArea = r => { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return a / 2; };

/** True for footprints the kit should draw (small residential buildings and garages). */
export function isHouse(f, height) {
  const b = f.tags?.building;
  if (!b || f.tags?.['roof:shape'] === 'flat' || f.tags?.['building:part']) return false;
  const kit = HOUSE_TAGS.includes(b) || GARAGE_TAGS.includes(b) || (b === 'yes' && f._smallLot);
  return kit && (height == null || height < 14);
}

/** Minimum-area oriented box: {cx, cy, ux, uy (long axis), hl (half long), hs (half short)}. */
export function orientedBox(ring) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, by - ay);
    if (L < .3) continue;
    const ux = (bx - ax) / L, uy = (by - ay) / L;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of ring) { const a = x * ux + y * uy, b = -x * uy + y * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) best = {area, ux, uy, a0, a1, b0, b1};
  }
  if (!best) return null;
  let {ux, uy, a0, a1, b0, b1} = best;
  if (b1 - b0 > a1 - a0) { [ux, uy] = [-uy, ux]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; } // long axis first
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
  return {cx: ca * ux - cb * uy, cy: ca * uy + cb * ux, ux, uy, hl: (a1 - a0) / 2, hs: (b1 - b0) / 2, area: best.area};
}

/** Family for a block (houses sharing a street side): from median storeys and footprint size there. */
export function blockFamily(members) {
  const med = a => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1] ?? 0; };
  const st = med(members.map(m => m.storeys)), area = med(members.map(m => m.area));
  if (st >= 1.9) return area < 175 ? 'victorian' : 'colonial';
  if (st >= 1.4) return 'cape';
  return 'ranch';
}

/** Storeys from the LiDAR height (top of roof above ground) and footprint. */
export function storeysFor(height, area) {
  if (height == null) return area > 150 ? 2 : 1.5;
  return height >= 8.3 ? 2 : height >= 6.6 ? 1.5 : 1;
}

/**
 * Plan one house (pure; node tests use it). ring: outer footprint [[x, y]...] in game metres; base: ground height;
 * height: LiDAR top or explicit source height above base, or null; front: unit vector toward the street (or null); family: from blockFamily;
 * key: block key for the siding palette; roofColour: '#rrggbb' from the aerial photo or null.
 */
export function planHouse({id, ring, base, height, front, family, key, roofColour, garage, wallColour, wallMaterial, roofSource, roofShape, preserveHeight=false, heightEvidence=null, wallMaterialSource=null, weatherFeature=null, sourceSiding=null,roofOrientation=null,roofDirection=null,visualProtected=false}) {
  const fam = FAMILIES[garage ? 'garage' : family] || FAMILIES.ranch;
  const box = orientedBox(ring); if (!box) return null;
  const area = Math.abs(ringArea(ring));
  let storeys = fam.storeys;
  const foundation = preserveHeight && Number.isFinite(height) ? Math.min(garage ? .15 : .55,height*.18) : garage ? .15 : .55;
  let eave = base + foundation + storeys * 2.75;
  // Roof rise: the LiDAR top when it is plausible for this footprint, else the family pitch.
  const span = box.hs + .35, maxRise = span * Math.tan(52 * D), minRise = span * Math.tan(14 * D);
  const famRise = span * Math.tan(fam.pitch * D);
  const baselineRoof = roofShape === 'hipped' ? 'hip' : roofShape === 'gabled' ? 'gable' : fam.roof;
  const isMeanHeight = /Microsoft ML height estimate/i.test(heightEvidence || '');
  // Microsoft reports mean predicted height over the source polygon, not ridge.
  // A rectangular gable averages half its rise; an ideal hip averages 1/3–1/2.
  // Irregular footprints retain this representative approximation.
  const roofMeanFraction = isMeanHeight ? (baselineRoof === 'hip' ? .5 - Math.min(1,box.hs/box.hl)/6 : .5) : 1;
  let rise = famRise, source = 'family pitch (estimated)';
  if (height != null && !isMeanHeight) { const r = base + height - eave; if (r >= minRise && r <= maxRise) { rise = r; source = 'LiDAR roof height'; } }
  if (preserveHeight && Number.isFinite(height)) { ({eave,rise,storeys}=fitHeight({height,foundation,eave,base,rise,storeys,garage,roofMeanFraction})); source=heightEvidence || 'source height estimate'; }
  const n = hashStr(id + '|' + key), pal = fam.palette;
  const masonry = ['brick', 'stone', 'concrete'].includes(wallMaterial);
  const siding = wallColour || (masonry ? {brick:'#914933',stone:'#b7aa91',concrete:'#aaa7a0'}[wallMaterial] : null) || pal[(hashStr(key) + (preserveHeight ? n % pal.length : n % 3)) % pal.length];
  // Front: the footprint edge facing the street most (outward normal, length-weighted).
  const ccw = ringArea(ring) > 0;
  let frontEdge = null;
  if (front) for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, by - ay); if (L < 1.5) continue;
    const nx = (ccw ? by - ay : ay - by) / L, ny = (ccw ? ax - bx : bx - ax) / L, s = (nx * front[0] + ny * front[1]) * Math.min(L, 12);
    if (s > .5 && (!frontEdge || s > frontEdge.score)) frontEdge = {i, ax, ay, bx, by, nx, ny, L, score: s};
  }
  if (preserveHeight && !frontEdge) for(let i=0;i<ring.length;i++){const [ax,ay]=ring[i],[bx,by]=ring[(i+1)%ring.length],L=Math.hypot(bx-ax,by-ay);if(L>=1.65&&(!frontEdge||L>frontEdge.L)){frontEdge={i,ax,ay,bx,by,L,nx:(ccw?by-ay:ay-by)/L,ny:(ccw?ax-bx:bx-ax)/L,score:0,estimated:true};}}
  const forms={'half-hipped':'halfhip','gambrel':'gambrel','mansard':'mansard','skillion':'skillion','saltbox':'saltbox','pyramidal':'pyramid'};
  const roof=visualProtected?baselineRoof:(forms[roofShape]||baselineRoof),roofBox=visualProtected?box:sourceRoofBox(box,ring,roof,roofOrientation,roofDirection);
  return {id, ring, base, eave, rise, box, roofBox, area, storeys, foundation, preserveHeight, visualProtected, weatherFeature, garage: !!garage, family: garage ? 'garage' : family, roof,
    overhang: .35, siding, sidingKind: masonry ? wallMaterial : ['vinyl','clapboard','shingle'].includes(sourceSiding)?sourceSiding:fam.siding, shutters: !!fam.shutters, roofColour: roofColour || ['#4a4a4c', '#5a4f46', '#41464b', '#665f55', '#34373b'][n % 5],
    porch: frontEdge && fam.porch ? fam.porch : null, frontEdge,
    evidence: {footprint: 'OpenStreetMap', visualProtected:!!visualProtected, height: source, roof_colour: roofSource || (roofColour ? 'aerial photo sample' : 'estimated'),
      style: 'estimated from block (storeys, footprint size)', roof_shape: !visualProtected&&(forms[roofShape]||['hipped','gabled'].includes(roofShape))?'OSM roof:shape (representative geometry)':'estimated', roof_orientation:!visualProtected&&roofBox!==box?'OSM roof:orientation/direction':'estimated', siding: wallColour ? 'OSM building:colour' : 'estimated', material: masonry ? (wallMaterialSource || 'OSM building:material') : sourceSiding?'Exterior record; representative material':'estimated', porch: 'estimated', windows: 'estimated'}};
}

// ---------------------------------------------------------------------------
// Roof surface: z(p) piecewise linear over regions separated by crease lines; meshes are cut along them exactly.

function sourceRoofBox(box,ring,roof,orientation,direction){
  // Shape and direction are source tags, not invented guesses. Keep the
  // exact baseline eave/ridge heights and footprint; only the roof surface changes.
  if(roof==='skillion'&&direction!=null){
    const compass={N:0,NE:45,E:90,SE:135,S:180,SW:225,W:270,NW:315},q=String(direction).trim().toUpperCase(),degrees=q in compass?compass[q]:/^[-+]?\d+(?:\.\d+)?$/.test(q)?Number(q):NaN;
    if(Number.isFinite(degrees)){
      const ang=degrees*D,ux=Math.cos(ang),uy=-Math.sin(ang);
      let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;
      for(const [x,y] of ring){const a=x*ux+y*uy,b=-x*uy+y*ux;a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b);}
      const a=(a0+a1)/2,b=(b0+b1)/2;return {cx:a*ux-b*uy,cy:a*uy+b*ux,ux,uy,hl:(a1-a0)/2,hs:(b1-b0)/2,area:(a1-a0)*(b1-b0)};
    }
  }
  if(orientation==='across'&&['gable','gambrel','saltbox','halfhip'].includes(roof))return {...box,ux:-box.uy,uy:box.ux,hl:box.hs,hs:box.hl};
  return box;
}
export function houseRoofSurface(p) {
  const {eave,rise,overhang}=p,box=p.roofBox||p.box,slope=rise/(box.hs+overhang);
  const local = (x, y) => { const dx = x - box.cx, dy = y - box.cy; return [dx * box.ux + dy * box.uy, -dx * box.uy + dy * box.ux]; };
  const top = eave + rise,span=box.hs+overhang,long=box.hl+overhang;
  const line=(ka,kb,c)=>({ka,kb,c});
  const broken=t=>t<=.48?1-.28*t/.48:.72*(1-t)/.52;
  if(p.roof==='skillion')return {z:(x,y)=>top-rise*(local(x,y)[1]+span)/(2*span),creases:[],local};
  if(p.roof==='saltbox'){
    const shift=span*.20;
    return {z:(x,y)=>{const b=local(x,y)[1];return top-rise*Math.abs(b-shift)/(b<shift?span+shift:span-shift);},creases:[line(0,1,shift)],local};
  }
  if(p.roof==='pyramid')return {z:(x,y)=>{const [a,b]=local(x,y);return top-rise*Math.max(Math.abs(a)/long,Math.abs(b)/span);},creases:[line(1/long,-1/span,0),line(1/long,1/span,0)],local};
  if(p.roof==='gambrel')return {z:(x,y)=>eave+rise*broken(Math.abs(local(x,y)[1])/span),creases:[line(0,1,-.48*span),line(0,1,0),line(0,1,.48*span)],local};
  if(p.roof==='mansard'){
    const d=Math.max(0,box.hl-box.hs),c=.48*span;
    return {z:(x,y)=>{const [a,b]=local(x,y);return eave+rise*broken(Math.max(Math.abs(b),Math.abs(a)-d)/span);},creases:[line(0,1,0),line(1,-1,d),line(1,1,d),line(1,1,-d),line(1,-1,-d),line(0,1,c),line(0,1,-c),line(1,0,d+c),line(1,0,-d-c)],local};
  }
  if (p.roof === 'hip'||p.roof==='halfhip') {
    const d = p.roof==='halfhip'?Math.max(0,box.hl-.45*box.hs):box.hl-box.hs;
    return {z: (x, y) => { const [a, b] = local(x, y); return top - slope * Math.max(Math.abs(b), Math.abs(a) - d); },
      creases: [[0, 1, 0], [1, -1, d], [1, 1, d], [1, 1, -d], [1, -1, -d]].map(([ka, kb, c]) => ({ka, kb, c})), local};
  }
  return {z: (x, y) => top - slope * Math.abs(local(x, y)[1]), creases: [{ka: 0, kb: 1, c: 0}], local};
}
// Split a polygon (world xy) by the line ka*a + kb*b = c in box-local coordinates.
function splitPoly(poly, line, local) {
  const f = q => { const [a, b] = local(q[0], q[1]); return line.ka * a + line.kb * b - line.c; };
  const A = [], B = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
    if (fp >= 0) A.push(p); if (fp <= 0) B.push(p);
    if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) { const t = fp / (fp - fq), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(m); B.push(m); }
  }
  return [A, B].filter(r => r.length >= 3 && Math.abs(ringArea(r)) > 1e-4);
}
function offsetRing(ring, d) {
  const ccw = ringArea(ring) > 0, n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = ring[(i + n - 1) % n], c = ring[i], q = ring[(i + 1) % n];
    const e1 = [c[0] - p[0], c[1] - p[1]], e2 = [q[0] - c[0], q[1] - c[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = ccw ? [e1[1] / l1, -e1[0] / l1] : [-e1[1] / l1, e1[0] / l1], n2 = ccw ? [e2[1] / l2, -e2[0] / l2] : [-e2[1] / l2, e2[0] / l2];
    const bx = n1[0] + n2[0], by = n1[1] + n2[1], bl = Math.hypot(bx, by) || 1, cos = Math.max(.35, (bx * n1[0] + by * n1[1]) / bl);
    out.push([c[0] + bx / bl * d / cos, c[1] + by / bl * d / cos]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Textures (procedural, original): siding with windows, shingles, garage door.

const texCache = new Map();
function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t); return t;
}
// One tile = 2.6 m of wall x one 2.75 m storey. Siding is near-white so vertex colours tint it.
function sidingTex(kind, shutters) {
  return canvasTex('siding:' + kind + shutters, 208, 220, (g, w, h) => {
    g.fillStyle = '#eae9e4'; g.fillRect(0, 0, w, h);
    const masonry = ['brick', 'stone', 'concrete'].includes(kind);
    if (masonry) {
      const row = kind === 'brick' ? 7 : kind === 'stone' ? 22 : 110;
      const width = kind === 'brick' ? 16 : kind === 'stone' ? 52 : 104;
      for (let y = 0; y < h; y += row) for (let x = -((y / row) % 2) * width / 2; x < w; x += width) {
        const tone = 182 + hashStr(kind + x + ',' + y) % 68;
        g.fillStyle = 'rgb(' + tone + ',' + tone + ',' + tone + ')';
        g.fillRect(x + .5, y + .5, width - 1, row - 1);
      }
    }
    const reveal = kind === 'shingle' ? 11 : kind === 'vinyl' ? 14 : 13;
    if (!masonry) for (let y = 0; y < h; y += reveal) {
      // The lower board sits proud of the board beneath: a shaded lap, fine
      // exposed edge, and thin highlight with non-repeating board tints.
      const value=219+hashStr(kind+'board'+y)%30;
      const board=g.createLinearGradient(0,y,0,y+reveal);
      board.addColorStop(0,'rgb('+[value-29,value-30,value-32].join(',')+')');
      board.addColorStop(.17,'rgb('+[value+5,value+4,value+2].join(',')+')');
      board.addColorStop(.31,'rgb('+[value,value-1,value-3].join(',')+')');
      board.addColorStop(1,'rgb('+[value-6,value-7,value-9].join(',')+')');
      g.fillStyle=board;g.fillRect(0,y,w,reveal);
      g.fillStyle='rgba(45,43,37,.24)';g.fillRect(0,y,w,1);
      if (kind === 'shingle') for (let x = (y / reveal % 2) * 9; x < w; x += 18) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(x, y, 1.5, reveal); }
    }
    // Window: 0.85 x 1.45 m, sill 0.85 m above the floor (tile bottom = floor), white trim, 6 lights.
    const px = 80, wx = (w - .85 * px) / 2, wy = h - (0.85 + 1.45) * px, ww = .85 * px, wh = 1.45 * px;
    if(shutters)for(const X of [wx-24,wx+ww+6]){
      g.fillStyle='#26332e';g.fillRect(X,wy,18,wh);
      for(let Y=wy+4;Y<wy+wh-4;Y+=5){g.fillStyle='#46564d';g.fillRect(X+2,Y,14,1.5);}
      g.fillStyle='rgba(0,0,0,.26)';g.fillRect(X+15,wy,3,wh);
    }
    // Real casing reads as several steps, not a flat white rectangle.
    g.fillStyle='rgba(51,47,42,.45)';g.fillRect(wx-8,wy-8,ww+17,wh+18);
    g.fillStyle='#deded7';g.fillRect(wx-7,wy-8,ww+14,wh+16);
    g.fillStyle='#fffdf3';g.fillRect(wx-6,wy-7,ww+12,3);g.fillRect(wx-6,wy-7,2,wh+14);
    g.fillStyle='#928f86';g.fillRect(wx+ww+3,wy-5,3,wh+11);g.fillRect(wx-6,wy+wh+4,ww+12,3);
    g.fillStyle='#333a3b';g.fillRect(wx-1,wy-1,ww+2,wh+2);
    const glass=g.createLinearGradient(0,wy,0,wy+wh);glass.addColorStop(0,'#627785');glass.addColorStop(.45,'#3b505d');glass.addColorStop(1,'#19262c');
    g.fillStyle=glass;g.fillRect(wx,wy,ww,wh);
    for(const yy of [wy+wh/4,wy+wh/2,wy+wh*3/4]){
      g.fillStyle='#b2b5b0';g.fillRect(wx,yy-2,ww,4);
      g.fillStyle='#f3f3e8';g.fillRect(wx,yy-2,ww,1.6);
    }
    g.fillStyle='#d8dedb';g.fillRect(wx+ww/2-2,wy,4,wh);
    g.fillStyle='#fafaf0';g.fillRect(wx+ww/2-2,wy,1.6,wh);
    // A slightly projecting sill catches daylight, then casts a narrow shadow.
    g.fillStyle='#d9d7c9';g.fillRect(wx-9,wy+wh+6,ww+18,2);
    g.fillStyle='rgba(32,30,25,.27)';g.fillRect(wx-9,wy+wh+8,ww+18,2);
  });
}
function shingleTex() {
  return canvasTex('shingle', 128, 128, (g, w, h) => {
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < h; y += 8) for (let x = -((y / 8) % 2) * 8; x < w; x += 16) {
      const v = 170 + r() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1, y + 1, 15, 7);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 7, 16, 1.5);
    }
  });
}
// One shared texture for instanced entry doors, including Low quality.
function entryTex() {
  return canvasTex('entry', 128, 256, g => {
    const rect = (color, ...args) => { g.fillStyle = color; g.fillRect(...args); };
    rect('#523d33', 0, 0, 128, 256);
    for (const x of [11, 67]) {
      for (const y of [113, 177]) {
        rect('#2d201e', x, y, 50, 57);
        rect('#96755a', x + 2, y + 3, 47, 54);
        rect('#46302b', x + 4, y + 4, 42, 48);
        rect('#6b5041', x + 7, y + 7, 36, 42);
      }
    }
    rect('#282222', 10, 10, 108, 93);
    const glass = g.createLinearGradient(0, 12, 15, 100);
    glass.addColorStop(0, '#b7cedc'); glass.addColorStop(1, '#32424a');
    rect(glass, 14, 15, 100, 84);
    for (const x of [45, 79]) rect('#5c493e', x, 15, 4, 84);
    rect('#5c493e', 14, 54, 100, 4);
    rect('#93795b', 4, 241, 120, 12);
    for (const [y, r, color] of [[141, 7, '#261f1d'], [139, 6, '#d0af6d'], [137, 3, '#ffedbc']]) {
      g.fillStyle = color; g.beginPath(); g.arc(110, y, r, 0, Math.PI * 2); g.fill();
    }
  });
}

export function houseBays(length, entry) {
  if (length < 1.65) return 0;
  let n = Math.round(length / 2.6);
  // A centre door needs a masonry pier or a fully covered centre window.
  if (entry && n % 2 && n > 1) n += length / n >= 2.6 ? 1 : -1;
  return n;
}

function garageDoorTex() {
  return canvasTex('garagedoor', 128, 96, (g, w, h) => {
    g.fillStyle = '#efefec'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 24) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 2); for (let x = 4; x < w; x += 31) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, y + 5, 27, 15); } }
  });
}

// ---------------------------------------------------------------------------
// Mesh building

class Geo {
  constructor() { this.p = []; this.uv = []; this.c = []; this.wear=[]; this.home=[]; }
  tri(a, b, c, ua, ub, uc, col) { this.p.push(...a, ...b, ...c); this.uv.push(...ua, ...ub, ...uc); for (let k = 0; k < 3; k++) this.c.push(col.r, col.g, col.b); if(this.homeSeed!==undefined)this.home.push(this.homeSeed,this.homeSeed,this.homeSeed); if(this.weather||this.wear.length){if(!this.wear.length)this.wear=new Array((this.p.length/3-3)*4).fill(0);for(const v of [a,b,c])this.wear.push(...wearVertex(this.weather,v));} }
  quad(a, b, c, d, ua, ub, uc, ud, col) { this.tri(a, b, c, ua, ub, uc, col); this.tri(a, c, d, ua, uc, ud, col); }
  build() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if(this.home.length===this.p.length/3)g.setAttribute('rocHomeSeed',new THREE.Float32BufferAttribute(this.home,1)); if(this.wear.length===this.p.length/3*4)g.setAttribute('rocWear',new THREE.Int16BufferAttribute(this.wear,4)); g.computeVertexNormals(); return g;
  }
}
const MATS = {};
function mats(low=false,lighting={skyTop:{value:new THREE.Color(0x7fa6d3)},skyHorizon:{value:new THREE.Color(0xd3dde6)},night:{value:0}}) {
  if (MATS.wall) return MATS;
  MATS.wall = {};
  for (const kind of ['clapboard', 'vinyl', 'shingle', 'brick', 'stone', 'concrete']) for (const sh of [false, true]) {
    const wall = new THREE.MeshStandardMaterial({map: sidingTex(kind, sh), vertexColors: true, roughness: .8, side: THREE.DoubleSide});
    // Keep siding paint out of the window and casing. The rectangle matches
    // the 208 x 220 siding texture after the canvas texture's vertical flip.
    wall.onBeforeCompile = shader => {
      // Stable per-façade window interiors and reflection, no extra map,
      // geometry, render pass or invented observation of residents.
      Object.assign(shader.uniforms,{homeSkyTop:lighting.skyTop,homeSkyHorizon:lighting.skyHorizon,homeNight:lighting.night});
      shader.vertexShader='attribute float rocHomeSeed; varying float homeSeed,homeProtected; varying vec3 homeWorld,homeNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhomeProtected=step(rocHomeSeed,-.5);homeSeed=rocHomeSeed<0.?-rocHomeSeed-1.:rocHomeSeed;homeWorld=(modelMatrix*vec4(transformed,1.)).xyz;homeNormal=normalize(mat3(modelMatrix)*objectNormal);');
      shader.fragmentShader='uniform vec3 homeSkyTop,homeSkyHorizon; uniform float homeNight; varying float homeSeed,homeProtected; varying vec3 homeWorld,homeNormal;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
        // Keep all twelve material bins; stable edge seed varies sash width
        // and height without extra geometry. Protect blank strips and
        // reviewed neighborhood appearances; anchor the original sill.
        vec2 homeCellPx=fract(vMapUv)*vec2(208.,220.);
        float homeVariant=min(3.,floor(homeSeed*4.));
        float homeSX=homeVariant<.5?.86:homeVariant<1.5?1.:homeVariant<2.5?1.15:1.03;
        float homeSY=homeVariant<.5?.86:homeVariant<1.5?1.:homeVariant<2.5?1.04:.92;
        float homeWarp=(1.-homeProtected)*step(0.,vMapUv.y)*smoothstep(25.,43.,homeCellPx.x)*(1.-smoothstep(165.,188.,homeCellPx.x));
        vec2 homeWarped=vec2(104.+(homeCellPx.x-104.)/homeSX,60.+(homeCellPx.y-60.)/homeSY);
        vec2 homeMappedPx=mix(clamp(mix(homeCellPx,homeWarped,homeWarp),vec2(.001),vec2(207.999,219.999)),homeCellPx,homeProtected);
        #ifdef USE_MAP
          diffuseColor*=texture2D(map,mix(floor(vMapUv)+homeMappedPx/vec2(208.,220.),vMapUv,homeProtected));
        #endif
      `).replace('#include <color_fragment>', `
        vec2 cellPx = homeMappedPx;
        float trim=step(63.,cellPx.x)*step(cellPx.x,145.)*step(60.,cellPx.y)*step(cellPx.y,192.);
        diffuseColor.rgb*=mix(vColor.rgb,vec3(1.),trim);
        float hNear=1.-smoothstep(40.,105.,length(vViewPosition));
        float homePane=step(70.5,cellPx.x)*step(cellPx.x,137.5)*step(69.,cellPx.y)*step(cellPx.y,183.);
        float oldGlass=homePane*smoothstep(1.9,2.8,abs(cellPx.x-104.))*smoothstep(1.8,2.8,abs(cellPx.y-126.))*smoothstep(1.3,2.1,min(abs(cellPx.y-97.),abs(cellPx.y-155.)));
        // Four common sash styles, still anonymous representative windows.
        float central=1.-smoothstep(1.5,2.5,abs(cellPx.x-104.));
        float meeting=1.-smoothstep(1.5,2.5,abs(cellPx.y-126.));
        float six=1.-smoothstep(1.2,2.1,min(abs(cellPx.y-97.),abs(cellPx.y-155.)));
        float muntin=homeVariant<.5?max(meeting,central*step(126.,cellPx.y)):homeVariant<1.5?max(meeting,central):homeVariant<2.5?max(central,max(meeting,six)):central;
        float homeGlass=mix(homePane*(1.-muntin),oldGlass,homeProtected);
        float homeKind=fract(sin(dot(floor(vMapUv)+vec2(homeSeed*97.,homeSeed*131.),vec2(23.71,61.23)))*43758.5453);
        float homeBlind=step(.56,homeKind)*smoothstep(137.+homeKind*22.,140.+homeKind*22.,cellPx.y);
        float homeCurtain=step(.81,homeKind)*(1.-smoothstep(12.,22.,min(cellPx.x-70.5,137.5-cellPx.x)));
        float homeSlat=.94+.06*smoothstep(.35,.70,fract(cellPx.y*.32));
        vec3 homeInterior=mix(vec3(.030,.038,.041),vec3(.078,.070,.056),homeKind);
        homeInterior=mix(homeInterior,vec3(.23,.21,.17)*homeSlat,max(homeBlind,homeCurtain*.72));
        float paneEdge=smoothstep(0.,5.,min(min(cellPx.x-70.5,137.5-cellPx.x),min(cellPx.y-69.,183.-cellPx.y)));
        vec3 deepInterior=homeInterior*mix(.55,1.,paneEdge);
        // Replace only the painted glass/muntin region nearby. Existing
        // trim, siding colour and far-distance compact texture stay intact.
        vec3 sash=mix(deepInterior,vec3(.64,.62,.57),muntin);
        diffuseColor.rgb=mix(diffuseColor.rgb,sash,homePane*hNear*.95*(1.-homeProtected));
        diffuseColor.rgb=mix(diffuseColor.rgb,homeInterior,homeGlass*hNear*.85*homeProtected);
        // The negative wall UV is the separate exposed concrete foundation,
        // not siding painted grey. Block joints and a dark grade splash.
        float homeBase=1.-smoothstep(-.035,0.,vMapUv.y);
        float homeMasonryX=abs(homeNormal.x)>.6?homeWorld.z:homeWorld.x;
        float homeCourse=homeWorld.y/.205;
        float homeMortar=max(1.-smoothstep(.025,.085,min(fract(homeCourse),1.-fract(homeCourse))),1.-smoothstep(.015,.048,abs(fract(homeMasonryX/.41+floor(homeCourse)*.5)-.5)));
        vec3 homeConcrete=vec3(.24,.23,.205)*(.86+.23*homeKind)*mix(1.,.67,homeMortar*hNear);
        diffuseColor.rgb=mix(diffuseColor.rgb,homeConcrete,homeBase*.83);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.27,homeGlass*hNear);
      `).replace('#include <opaque_fragment>',`
        vec3 homeView=normalize(cameraPosition-homeWorld),homeN=normalize(homeNormal);
        homeN*=dot(homeN,homeView)<0.?-1.:1.;
        vec3 homeRay=reflect(-homeView,homeN);
        vec3 homeSky=mix(homeSkyHorizon,homeSkyTop,smoothstep(.02,.65,homeRay.y));
        homeSky=mix(vec3(.037,.042,.035),homeSky,smoothstep(-.20,.18,homeRay.y));
        float homeFresnel=.16+.45*pow(1.-clamp(dot(homeView,homeN),0.,1.),4.);
        vec3 homeRoomGlow=vec3(.60,.38,.16)*step(.87,homeKind)*homeNight;
        outgoingLight=mix(outgoingLight,outgoingLight+homeRoomGlow+homeSky*homeFresnel*(1.-homeNight*.88)*(1.-homeBlind*.55),homeGlass*hNear*.75);
        #include <opaque_fragment>`);
    };
    mediumPhotoSurface(wall,kind,{mode:"house",shutters:sh,gain:1.15,low});
    MATS.wall[kind + sh] = wall;
  }
  MATS.roof = mediumPhotoSurface(new THREE.MeshStandardMaterial({map: shingleTex(), vertexColors: true, roughness: .92, side: THREE.DoubleSide}),"aggregate",{mode:"roof",gain:.95,low});
  MATS.trim = new THREE.MeshStandardMaterial({color: 0xf4f2ec, roughness: .6});
  MATS.door = new THREE.MeshStandardMaterial({map: entryTex(), roughness: .55});
  MATS.garageDoor = new THREE.MeshStandardMaterial({map: garageDoorTex(), roughness: .6});
  MATS.porch = new THREE.MeshStandardMaterial({color: 0x8f8a80, roughness: .9});
  return MATS;
}
const WHITE = new THREE.Color(1, 1, 1);

/**
 * Meshes for planned houses. V(x, y, h) maps game coordinates to three.js; ground(x, y) is the walk surface.
 * Returns {group, colliders: [{rings, top, base}], disposables}.
 */
export function buildHouses(plans, {V, ground, low = false,lighting}) {
  const M = mats(low,lighting), group = new THREE.Group(); group.name = 'houses';
  const walls = {}, roof = new Geo(), trim = [], doors = [], gdoors = [], porches = [], colliders = [], facadeCable=[];
  const box = (list, x, y, z, w, h, dep, rot, pitch=0) => list.push({x, y, z, w, h, dep, rot, pitch});
  const foundation = new THREE.Color(0x928e86); let detailBudget=low?120:480;
  for (const p of plans) {
    const R = houseRoofSurface(p), wcol = new THREE.Color(p.siding), rcol = new THREE.Color(p.roofColour);
    const key = p.sidingKind + p.shutters, wg = walls[key] ||= new Geo();
    const bottom = p.base - 1.2;
    // Walls: each edge cut where it crosses a crease, so the top follows the roof (gable ends rise to the ridge).
    const ring = p.ring;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
      const edgeSeed=hashStr(String(p.id)+'|'+i)/4294967295;wg.homeSeed=p.visualProtected?-1-edgeSeed:edgeSeed;
      wg.weather=faceWeather(p.weatherFeature||{id:p.id},{family:p.family,style:p.sidingKind,a,b,base:p.base,height:p.eave-p.base,street:p.frontEdge?.i===i,allowIvy:!p.garage&&p.frontEdge?.i!==i});
      const ts = [0, 1];
      for (const cr of R.creases) {
        const [aa, ab] = R.local(...a), [ba, bb] = R.local(...b), fa = cr.ka * aa + cr.kb * ab - cr.c, fb = cr.ka * ba + cr.kb * bb - cr.c;
        if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) ts.push(fa / (fa - fb));
      }
      ts.sort((m, n) => m - n);
      for (let k = 1; k < ts.length; k++) {
        const t0 = ts[k - 1], t1 = ts[k]; if (t1 - t0 < 1e-4) continue;
        const P = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], Q = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        const zp = R.z(...P), zq = R.z(...Q), floor = p.base + p.foundation;
        const entry = p.frontEdge?.i === i, bays = houseBays(L, entry);
        const solid = !bays || (entry && (p.garage || bays === 1));
        const courses = Math.max(1, Math.floor(p.storeys));
        const lintel = floor + Math.max(.02,Math.min(2.75 * courses, p.eave - floor));
        const strip = (lo, left, right, u, v, color) => {
          wg.quad(V(...P, lo), V(...Q, lo), V(...Q, right), V(...P, left),
            [u(t0), v(lo)], [u(t1), v(lo)], [u(t1), v(right)], [u(t0), v(left)], color);
        };
        // Keep the texture's unglazed margin on foundations, knee walls and gables.
        const blank = t => .015 + .10 * t, siding = z => (z - floor) / 2.75;
        strip(bottom, floor, floor, blank, siding, foundation);
        strip(floor, lintel, lintel, solid ? blank : t => bays * t,
          z => courses * (z - floor) / (lintel - floor), wcol);
        if (zp > lintel || zq > lintel) strip(lintel, zp, zq, blank, siding, wcol);
      }
    }
    // Roof: overhanging footprint cut along every crease into planar pieces.
    roof.homeSeed=p.visualProtected?-1:0;
    const over = offsetRing(ring, p.overhang);
    let pieces = [over];
    for (const cr of R.creases) pieces = pieces.flatMap(q => splitPoly(q, cr, R.local));
    for (const q of pieces) {
      const pts = q.map(([x, y]) => V(x, y, R.z(x, y)));
      const tris = THREE.ShapeUtils.triangulateShape(q.map(([x, y]) => new THREE.Vector2(x, y)), []);
      let uvs=q.map(([x,y])=>{const [a,b]=R.local(x,y);return [a/2.2,b/2.2];});
      if(!p.visualProtected&&tris.length){
        // True plane metres keep the shingle courses parallel to the eave
        // on hips/gables instead of skewing them across the sloped roof.
        const [a,b,c]=tris[0].map(i=>new THREE.Vector3(...pts[i])),normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        if(normal.y<0)normal.negate();
        const tangent=new THREE.Vector3(0,1,0).cross(normal);
        if(tangent.lengthSq()>.001){tangent.normalize();const slope=normal.clone().cross(tangent).normalize(),anchor=new THREE.Vector3(...V(p.box.cx,p.box.cy,p.eave));
          uvs=pts.map(v=>{const d=new THREE.Vector3(...v).sub(anchor);return [d.dot(tangent)/2.2,d.dot(slope)/2.2];});}
      }
      for (const [i, j, k] of tris) roof.tri(pts[i], pts[j], pts[k], uvs[i], uvs[j], uvs[k], rcol);
    }
    // Fascia board under the eaves (thin trim strip around the overhang edge).
    for (let i = 0; i < over.length; i++) {
      const a = over[i], b = over[(i + 1) % over.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .2) continue;
      // Trace the same piecewise roof surface as the wall and roof mesh.
      // Gable edges cross the ridge: one chord would cut below the roof.
      const ts=[0,1], [aa,ab]=R.local(...a), [ba,bb]=R.local(...b);
      for(const cr of R.creases){
        const fa=cr.ka*aa+cr.kb*ab-cr.c,fb=cr.ka*ba+cr.kb*bb-cr.c;
        if(fa*fb<0)ts.push(fa/(fa-fb));
      }
      ts.sort((a,b)=>a-b);
      for(let j=1;j<ts.length;j++){
        const t0=ts[j-1],t1=ts[j],len=L*(t1-t0);if(len<.025)continue;
        const P=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0],Q=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1];
        const za=R.z(...P),zb=R.z(...Q);
        box(trim,(P[0]+Q[0])/2,(P[1]+Q[1])/2,(za+zb)/2-.06,Math.hypot(len,zb-za),.13,.07,Math.atan2(b[1]-a[1],b[0]-a[0]),Math.atan2(zb-za,len));
      }
    }
    colliders.push({rings: [ring], top: p.eave + p.rise, base: p.base});
    // Front: door (and porch) on the street-facing edge.
    const fe = p.frontEdge;
    const cable=decorativeFacadeCable(p);
    // Facade-local only, no source pole and no outward cross-property wire.
    // Batched with the shared streetscape line; low tier capped at 20 motifs per chunk.
    if(cable&&facadeCable.length<(low?20:50)*30){
      const pts=cable.points;
      for(let k=1;k<pts.length;k++)facadeCable.push(...V(...pts[k-1]),...V(...pts[k]));
    }
    if (fe && p.eave-p.base-p.foundation>.65) {
      const mx = (fe.ax + fe.bx) / 2, my = (fe.ay + fe.by) / 2, rot = Math.atan2(fe.by - fe.ay, fe.bx - fe.ax), floor = p.base + p.foundation;
      const doorH=Math.min(2.1,Math.max(.35,p.eave-floor-.1));
      if (p.garage) { const w = Math.min(fe.L - .8, fe.L > 6.5 ? 5 : 2.6); box(gdoors, mx + fe.nx * .04, my + fe.ny * .04, floor + doorH/2, Math.max(.2,w), doorH, .08, rot); }
      else {
        box(doors, mx + fe.nx * .05, my + fe.ny * .05, floor + doorH/2, Math.min(.95,fe.L*.58), doorH, .1, rot);
        box(trim, mx + fe.nx * .04, my + fe.ny * .04, floor + (doorH+.15)/2, Math.min(1.25,fe.L*.7), Math.min(doorH+.20,p.eave-floor), .07, rot);
        if(detailBudget>0)for(const d of frontageDetails(p,houseBays(fe.L,true),Math.min(8,detailBudget))){box(trim,d.x,d.y,d.z,d.w,d.h,d.depth,d.rot);detailBudget--;}
        const landing = low || !p.porch ? .8 : p.porch === 'full' ? 2.2 : p.porch === 'portico' ? 1.6 : 1.3;
        const grade = ground(mx + fe.nx * landing, my + fe.ny * landing);
        const rise = floor - grade;
        if (rise > .04 && (low || !p.porch)) {
          box(porches, mx + fe.nx * landing / 2, my + fe.ny * landing / 2,
            floor - rise / 2, 1.42, rise, landing, rot);
        }
        const steps = Math.min(6, Math.ceil(rise / .18));
        for (let j = 1; j < steps; j++) {
          const run = landing + (j - .5) * .28, h = rise * (1 - j / steps);
          box(porches, mx + fe.nx * run, my + fe.ny * run, grade + h / 2, 1.32, h, .28, rot);
        }
        if (low && p.preserveHeight && p.porch && p.porch!=="stoop" && p.eave-floor>2.4 && detailBudget>=3 && !fe.estimated) {
          const w=Math.min(fe.L*.8,p.porch==="full"?3.4:1.9), z=Math.min(p.eave-.13,floor+2.45);
          box(trim,mx+fe.nx*.18,my+fe.ny*.18,z,w,.13,.42,rot);
          box(trim,mx+fe.nx*.19+Math.cos(rot)*(w*.45),my+fe.ny*.19+Math.sin(rot)*(w*.45),z-.24,.12,.44,.20,rot);
          box(trim,mx+fe.nx*.19-Math.cos(rot)*(w*.45),my+fe.ny*.19-Math.sin(rot)*(w*.45),z-.24,.12,.44,.20,rot); detailBudget-=3;
        }
        if (!low && p.porch && p.eave-floor>2.4) {
          const depth = landing;
          const w = p.porch === 'full' ? Math.min(fe.L * .92, 12) : p.porch === 'portico' ? 2.6 : 1.8;
          const cx = mx + fe.nx * depth / 2, cy = my + fe.ny * depth / 2, g = ground(cx + fe.nx * depth / 2, cy + fe.ny * depth / 2);
          box(porches, cx, cy, (floor + g) / 2 - .05, w, Math.max(.2, floor - g + .1), depth, rot); // deck / stoop
          if (p.porch !== 'stoop' || p.family === 'cape') {
            const roofZ = floor + (p.porch === 'full' ? 2.75 : 2.5), posts = p.porch === 'full' ? Math.max(2, Math.round(w / 2.4) + 1) : 2;
            box(porches, cx + fe.nx * .1, cy + fe.ny * .1, roofZ + .08, w + .4, .16, depth + .4, rot); // porch roof slab
            for (let k = 0; k < posts; k++) {
              const t = posts === 1 ? 0 : -w / 2 + .2 + (w - .4) * k / (posts - 1), dx = Math.cos(rot), dy = Math.sin(rot);
              if (Math.abs(t) < .65) continue;
              box(trim, mx + fe.nx * (depth - .2) + dx * t, my + fe.ny * (depth - .2) + dy * t, (floor + roofZ) / 2, .16, roofZ - floor, .16, rot);
            }
            if (p.porch === 'full' && w > 2.1) {
              const side = (w - 1.4) / 2;
              for (const sign of [-1, 1]) {
                const offset = sign * (.7 + side / 2);
                const x = mx + fe.nx * (depth - .2) + Math.cos(rot) * offset;
                const y = my + fe.ny * (depth - .2) + Math.sin(rot) * offset;
                for (const z of [.18, .9]) box(trim, x, y, floor + z, side, .08, .08, rot);
                const n = Math.ceil(side / .16);
                for (let k = 0; k < n; k++) {
                  const t = ((k + .5) / n - .5) * side;
                  box(trim, x + Math.cos(rot) * t, y + Math.sin(rot) * t, floor + .54, .045, .72, .045, rot);
                }
              }
            }
          }
        }
      }
    }
  }
  const disposables = [];
  const add = (geo, mat, cast = true) => { if (!geo) return; const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); disposables.push(geo); };
  for (const [key, g] of Object.entries(walls)) add(g.build(), M.wall[key]);
  add(roof.build(), M.roof);
  const unit = new THREE.BoxGeometry(1, 1, 1); disposables.push(unit);
  const inst = (list, mat) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(unit, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((b, i) => { const [x, y, z] = V(b.x, b.y, b.z); e.set(0, b.rot, b.pitch||0,'YXZ'); q.setFromEuler(e); m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(b.w, b.h, b.dep)); im.setMatrixAt(i, m); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im);
  };
  inst(trim, M.trim); inst(doors, M.door); inst(gdoors, M.garageDoor); inst(porches, M.porch);
  return {group, colliders, disposables, facadeCable};
}

/** Median colour (#rrggbb) of the aerial photo inside a ring; sample(x, y) returns [r, g, b] 0-255 or null. */
export function roofColourFrom(ring, sample) {
  const box = orientedBox(ring); if (!box) return null;
  const got = [];
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
    const a = i / 2.6 * box.hl, b = j / 1.8 * box.hs, x = box.cx + a * box.ux - b * box.uy, y = box.cy + a * box.uy + b * box.ux;
    const c = sample(x, y); if (c) got.push(c);
  }
  if (got.length < 4) return null;
  const med = k => { const s = got.map(c => c[k]).sort((p, q) => p - q); return s[s.length >> 1]; };
  // Aerial roofs read bright and slightly blue: pull toward a neutral shingle tone and darken.
  const mix = (v, n) => Math.round(Math.min(255, (v * .55 + n * .45) * .78));
  const [r, g, b] = [mix(med(0), 96), mix(med(1), 92), mix(med(2), 88)];
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}
