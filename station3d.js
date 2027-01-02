// Gas stations and convenience stores you can walk into: shop shell, fitted room, canopy, pumps, price sign and paved lot.
// Where each one stands, its outline, name and brand come from cloud/stations.json (see docs/STATIONS.md). Fittings, colours, pump counts and
// prices are the game's estimates. Names are set in plain letters in the colours of the trade, never a logo. Goods, floor, ceiling and pump fronts are openly licensed photographs.
import * as THREE from '/vendor/three.module.min.js';
import {frame, shopLayout, pumpsOf, columnsOf, colliders as stationColliders, clipBox, pricePerGallon, hash, unit, ownGround, ROOM_H, DOOR_H, DOOR_HALF, FRONT} from '/station_core.mjs';
import {signMesh} from '/signs3d.js';
import {snowify} from '/weather.js';

// Fascia, band and letter colours per brand: [board, letters, stripe]. An approximation of what each chain paints its canopies.
const BRAND = {Sunoco: ['#1d3c86', '#ffe14a', '#f2c500'], Mobil: ['#f4f5f4', '#1b4fa0', '#c8202c'], Exxon: ['#f4f5f4', '#c8202c', '#1b4fa0'], Valero: ['#0f6f7c', '#ffffff', '#f0b81e'], 'Kwik Fill': ['#f4f5f4', '#c8202c', '#20469b'],
  Speedway: ['#b8202a', '#ffffff', '#f4f5f4'], Fastrac: ['#1c4f9a', '#ffffff', '#d8292f'], Marathon: ['#f4f5f4', '#1b3f8c', '#c8202c'], Citgo: ['#f4f5f4', '#1c3f94', '#e0702a'], Gulf: ['#f4f5f4', '#1c3f94', '#e8742c'], Shell: ['#f6cf2f', '#b8202a', '#b8202a'],
  'Delta Sonic': ['#15356f', '#ffffff', '#d8292f'], Costco: ['#f4f5f4', '#c8202c', '#1b57a0'], "BJ's": ['#f4f5f4', '#b8202a', '#b8202a'], Walmart: ['#1b57a0', '#ffffff', '#f2c13a'], Tops: ['#b8202a', '#ffffff', '#f4f5f4'], Mirabito: ['#1f5a35', '#ffffff', '#f0b81e'],
  'Byrne Dairy': ['#f4f1e6', '#1d4a86', '#1d4a86'], "Quicklee's": ['#1f6b3a', '#ffffff', '#f2c13a'], '7-Eleven': ['#f4f5f4', '#1f6b45', '#e0702a']};
const PLAIN = [['#7a1f24', '#ffffff', '#f4f5f4'], ['#1f5137', '#ffffff', '#f0d36a'], ['#1e3d6e', '#ffffff', '#d9dde2'], ['#f1ede0', '#7a1f24', '#7a1f24'], ['#f0c93a', '#1c1c1c', '#1c1c1c'], ['#2a2a2c', '#f3e9cf', '#b98f3e']];
// Shop walls: [tint, surface, metres per picture]. Which shop has which is the game's choice until street photos say otherwise.
const WALLS = [[0xffffff, 'brick-red', 2], [0xffffff, 'brick-dark', 1.6], [0xffffff, 'block', 4], [0xf2e8d2, 'render', 2], [0xd9d2c3, 'render', 2], [0xfaf6ec, 'render', 2], [0xe8d3bb, 'block', 4]];
export const livery = site => BRAND[site.brand] || (/7.?eleven/i.test(site.name) ? BRAND['7-Eleven'] : PLAIN[hash(site.id) % PLAIN.length]);

const cols = new Map(), C = hex => { let c = cols.get(hex); if (!c) { const k = new THREE.Color(hex); cols.set(hex, c = [k.r, k.g, k.b]); } return c; };
// One picture for everything inside. Goods, coolers and the pump's front are photographs (tools/stations/photos.py, credits in cloud/stations/credits.json);
// menu boards and posters are the game's own. Until the photos have arrived the shelves are plain dark.
const W = 2048, H = 2300, ROWS = {bags: [16, 180], snacks: [204, 170], boxes: [382, 160], tins: [550, 170], cans: [728, 170], bottles: [906, 230], small: [1144, 170], packs: [1322, 150], candy: [1480, 150]};
const CELLS = {menu: i => [780 + i * 317, 1650, 313, 150], poster: i => [780 + i * 158, 1810, 156, 210], console: () => [1, 1651, 358, 187], front: () => [368, 1652, 356, 322], steel: () => [2, 1845, 356, 185], wood: () => [0, 2050, W, 250]};
function picture(url, done) { new THREE.ImageLoader().load(new URL(url + new URL(import.meta.url).search, import.meta.url).href, done, undefined, () => {}); }
function atlas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#3a342e'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, 12); g.fillStyle = '#8b9092'; g.fillRect(0, 1644, 768, 404); g.fillStyle = '#a98a66'; g.fillRect(0, 2048, W, 252); g.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) { const [x, y, w, h] = CELLS.menu(i); g.fillStyle = ['#7c2d1e', '#2d4a3a', '#6b4a1e', '#27405e'][i]; g.fillRect(x, y, w, h); g.fillStyle = '#f6ecd2'; g.font = '700 42px Arial, sans-serif'; g.fillText(['HOT COFFEE', 'COLD SUBS', 'DONUTS', 'PIZZA SLICE'][i], x + 22, y + 52, w - 44); g.font = '600 27px Arial, sans-serif'; g.fillText(['any size  $2', 'made today  $7', 'two for $3', 'ask at the counter'][i], x + 22, y + 110, w - 44); }
  [['COLD POP', '#b8202a'], ['ICE', '#1b6ea8'], ['OPEN', '#1f6b3a'], ['LOTTERY', '#6b2f86'], ['MILK & EGGS', '#1d4a86'], ['COFFEE', '#6b3a1e'], ['ATM INSIDE', '#1c1c1c'], ['SALT CITY? NO.', '#9a5a14']].forEach(([t, k], i) => { const [x, y, w, h] = CELLS.poster(i); g.fillStyle = k; g.fillRect(x, y, w, h); g.strokeStyle = '#f6ecd2'; g.lineWidth = 5; g.strokeRect(x + 10, y + 10, w - 20, h - 20); g.fillStyle = '#f6ecd2'; g.font = '800 37px Arial, sans-serif'; g.textAlign = 'center'; t.split(' ').forEach((q, j, a) => g.fillText(q, x + w / 2, y + h / 2 + (j - (a.length - 1) / 2) * 44, w - 30)); g.textAlign = 'left'; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  picture('./stations/goods.webp', im => { g.drawImage(im, 0, 12, W, 1628, 0, 12, W, 1628); t.needsUpdate = true; }); picture('./stations/pump.webp', im => { g.drawImage(im, 0, 0, 970, 512, 0, 1650, 727.5, 384); t.needsUpdate = true; }); picture('./stations/wood.webp', im => { g.drawImage(im, 0, 2050); t.needsUpdate = true; }); return t;
}
function tiles() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#8f8b83'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const k = 190 + r() * 14 | 0; g.fillStyle = `rgb(${k},${k - 3},${k - 9})`; g.fillRect(i * 128 + 1, j * 128 + 1, 126, 126); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < .5 ? '60,54,46' : '240,236,226'},${.05 + r() * .12})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** A drawn stand-in that turns into the photograph once it is here. */
function photoTile(stand, url, size = 512) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.drawImage(stand, 0, 0, size, size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; picture(url, im => { g.drawImage(im, 0, 0, size, size); t.needsUpdate = true; }); return t; }
const plain = col => { const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 8, 8); return c; };
let M = null;
/** Shared by every shop in the city and kept for the whole game. */
export function stationMaterials(low) {
  if (M) return M; const map = atlas(), two = {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1};
  M = {lit: new THREE.MeshBasicMaterial({map, vertexColors: true}), trim: new THREE.MeshStandardMaterial({map, vertexColors: true, roughness: .68}), walls: Object.fromEntries([['brick-red', '#9a5f45'], ['brick-dark', '#6b4a44'], ['block', '#a08a78'], ['render', '#dedede']].map(([k, c]) => [k, new THREE.MeshStandardMaterial({map: photoTile(plain(c), `./stations/${k}.webp`, 1024), vertexColors: true, roughness: .92})])), floor: new THREE.MeshBasicMaterial({map: photoTile(tiles().image, './stations/floor.webp'), color: 0xd2cec6, ...two}),
    ceiling: new THREE.MeshBasicMaterial({map: photoTile(plain('#d6d4ce'), './stations/ceiling.webp'), vertexColors: true}), shade: new THREE.MeshBasicMaterial({side: THREE.DoubleSide, vertexColors: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}),
    step: new THREE.MeshStandardMaterial({color: 0x9b978e, roughness: .95, ...two}), glass: new THREE.MeshStandardMaterial({color: 0x9fb4b8, roughness: .08, metalness: .1, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4}), hose: new THREE.MeshStandardMaterial({color: 0x17181a, roughness: .6})};
  M.trim.name = 'station-trim'; snowify(M.step, .5); M.glass.userData.clean = M.lit.userData.clean = M.ceiling.userData.clean = M.shade.userData.clean = M.floor.userData.clean = true; return M;
}
// Quads in world space. a, b, c, d run anticlockwise seen from the side that shows; the lit kind bakes its own light.
class Mesher {
  constructor(lit) { this.p = []; this.n = []; this.c = []; this.uv = []; this.lit = lit; }
  quad(a, b, c, d, col, t = null, k = null, fade = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    const s0 = this.lit ? k ?? .8 + .2 * Math.max(0, n[1]) - .3 * Math.max(0, -n[1]) + .07 * (n[0] * .6 + n[2] * .8) : 1, [u0, v0, u1, v1] = t || [.5, .996, .5, .996];
    for (const [q, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]]) { const s = q === c || q === d ? s0 * fade : s0; this.p.push(q[0], q[1], q[2]); this.n.push(...n); this.c.push(col[0] * s, col[1] * s, col[2] * s); this.uv.push(u, v); }
  }
  box(P, u0, u1, v0, v1, z0, z1, col, skip = '', front = null) {
    if (!skip.includes('f')) this.quad(P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1), front ? C('#fff') : col, front); if (!skip.includes('b')) this.quad(P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1), front && skip.includes('2') ? C('#fff') : col, skip.includes('2') ? front : null);
    if (!skip.includes('r')) this.quad(P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1), col); if (!skip.includes('l')) this.quad(P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1), col);
    if (!skip.includes('t')) this.quad(P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1), col); if (!skip.includes('u')) this.quad(P(u0, v1, z0), P(u1, v1, z0), P(u1, v0, z0), P(u0, v0, z0), col);
  }
  /** Four upright sides of a cabinet, clad in the wood picture (8 m of it, 1 m high). */
  clad(P, u0, u1, v0, v1, z0, z1, col) { const [x0, y0, x1, y1] = cell('wood'), k = (x1 - x0) / 8, top = y0 + (y1 - y0) * Math.min(1, z1 - z0), c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], l = Math.min(7.9, Math.hypot(b[0] - a[0], b[1] - a[1])), o = x0 + k * (i % 2); this.quad(P(...a, z0), P(...b, z0), P(...b, z1), P(...a, z1), col, [o, y0, Math.min(x1, o + l * k), top]); } }
  tri(a, b, c, col) { const e1 = b.map((v, i) => v - a[i]), e2 = c.map((v, i) => v - a[i]), n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1; for (const q of [a, b, c]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); this.uv.push(.5, .996); } }
  mesh(material, name) { if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.name = name; return m; }
}
const strip = (k, seed, len) => { const [y, h] = ROWS[k], w = Math.min(.98, len / 3.6), u = unit(seed) * (1 - w); return [u, 1 - (y + h) / H, u + w, 1 - y / H]; }; // 3.6 m of shelf per picture row
const cell = (k, i = 0) => { const [x, y, w, h] = CELLS[k](i); return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H]; };
/** Spread goods over a face from (a) to (b) in pieces the picture can fill. face(s0, s1) gives the four corners. */
const spread = (m, kind, seed, len, face, k = null) => { const n = Math.max(1, Math.ceil(len / 3.4)); for (let i = 0; i < n; i++) m.quad(...face(len * i / n, len * (i + 1) / n), C('#fff'), strip(kind, seed + i, len / n), k, .5); }; // darker toward the shelf above

function interior(site, m, glass, ceil, shade) {
  const f = frame(site), z = site.z, P = (u, v, h) => { const [x, y] = f.at(u, v); return [x, z + h, -y]; }, [u0, u1, dep, door] = site.room, L = shopLayout(site), [board, , stripe] = livery(site), wall = C('#d9d4c6'), low = C(stripe === '#f4f5f4' ? board : stripe), white = C('#fff'), steel = C('#9aa0a2'), dark = C('#2b2c2e'), F = FRONT;
  // walls with a coloured band, ceiling with light panels
  const band = (a, b) => { for (const [h0, h1, c] of [[0, .95, C('#b9b2a2')], [.95, 1.05, low], [1.05, 2.3, wall], [2.3, 2.5, low], [2.5, ROOM_H, wall]]) m.quad(P(...a, h0), P(...b, h0), P(...b, h1), P(...a, h1), c); };
  band([u0, dep], [u1, dep]); band([u0, F], [u0, dep]); band([u1, dep], [u1, F]);
  ceil.quad(P(u0, dep, ROOM_H), P(u1, dep, ROOM_H), P(u1, F, ROOM_H), P(u0, F, ROOM_H), C('#fff'), [u0 / 1.22, dep / .61, u1 / 1.22, F / .61], .95);
  // soft contact shadows: around every fitting and along the foot of the walls
  const skirt = (a, b, c, d, r, k, h = .006) => { const A = [[a, c], [b, c], [b, d], [a, d]], B = [[a - r, c - r], [b + r, c - r], [b + r, d + r], [a - r, d + r]].map(([u, v]) => [Math.min(u1, Math.max(u0, u)), Math.min(dep, Math.max(F, v))]), g = C('#fff'); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; shade.quad(P(...B[i], h), P(...B[j], h), P(...A[j], h), P(...A[i], h), g, null, 1, k); } };
  const edge = .5; for (const [p, q, r, t] of [[[u0, dep], [u1, dep], [u1, dep - edge], [u0, dep - edge]], [[u0, F], [u0, dep], [u0 + edge, dep], [u0 + edge, F]], [[u1, dep], [u1, F], [u1 - edge, F], [u1 - edge, dep]]]) shade.quad(P(...t, .005), P(...r, .005), P(...q, .005), P(...p, .005), C('#fff'), null, 1, .62);
  for (const i of L.items) if (!i.z) skirt(i.u0, i.u1, i.v0, i.v1, .38, .42);
  for (let u = u0 + 1.3; u < u1 - .5; u += 2.4) for (let v = F + 1.2; v < dep - .5; v += 2.4) m.quad(P(u - .3, v + .6, ROOM_H - .02), P(u + .3, v + .6, ROOM_H - .02), P(u + .3, v - .6, ROOM_H - .02), P(u - .3, v - .6, ROOM_H - .02), white, null, 1.25);
  // inside of the front wall: sill, head, mullions; posters on the glass
  const glazed = !site.photo; for (const [a, b] of [[u0, door - DOOR_HALF], [door + DOOR_HALF, u1]]) { if (b - a < .05) continue; if (!glazed || b - a < .5) { m.quad(P(b, F, 0), P(a, F, 0), P(a, F, ROOM_H), P(b, F, ROOM_H), wall); continue; } m.quad(P(b, F, 0), P(a, F, 0), P(a, F, .5), P(b, F, .5), C('#b9b2a2')); m.quad(P(b, F, 2.6), P(a, F, 2.6), P(a, F, ROOM_H), P(b, F, ROOM_H), wall); m.quad(P(a, .1, .5), P(b, .1, .5), P(b, F, .5), P(a, F, .5), white); m.quad(P(a, F, 2.6), P(b, F, 2.6), P(b, .1, 2.6), P(a, .1, 2.6), wall); }
  m.quad(P(door + DOOR_HALF, F, DOOR_H), P(door - DOOR_HALF, F, DOOR_H), P(door - DOOR_HALF, F, ROOM_H), P(door + DOOR_HALF, F, ROOM_H), wall);
  m.quad(P(door - DOOR_HALF, 0, 0), P(door - DOOR_HALF, F, 0), P(door - DOOR_HALF, F, DOOR_H), P(door - DOOR_HALF, 0, DOOR_H), steel); m.quad(P(door + DOOR_HALF, F, 0), P(door + DOOR_HALF, 0, 0), P(door + DOOR_HALF, 0, DOOR_H), P(door + DOOR_HALF, F, DOOR_H), steel); m.quad(P(door - DOOR_HALF, F, DOOR_H), P(door + DOOR_HALF, F, DOOR_H), P(door + DOOR_HALF, 0, DOOR_H), P(door - DOOR_HALF, 0, DOOR_H), steel);
  L.items.forEach((i, n) => { const {u0: a, u1: b, v0: c, v1: d, h} = i, id = site.id + n;
    if (i.kind === 'counter') { const long = d - c > b - a, toward = L.clerk.nu || 0;
      m.clad(P, a, b, c, d, 0, .96, C('#e6d2b8')); m.box(P, a - .03, b + .03, c - .03, d + .03, .96, 1.02, C('#3b3a3a'), ''); // customer side: candy rack
      if (long) { const u = toward > 0 ? b + .012 : a - .012, [s, e] = toward > 0 ? [c, d] : [d, c]; for (const h0 of [.12, .5]) spread(m, 'candy', id + h0, d - c, (p, q) => { const A = s + Math.sign(e - s) * p, B = s + Math.sign(e - s) * q; return [P(u, A, h0), P(u, B, h0), P(u, B, h0 + .3), P(u, A, h0 + .3)]; }); }
      else for (const h0 of [.12, .5]) spread(m, 'candy', id + h0, b - a, (p, q) => [P(a + p, c - .012, h0), P(a + q, c - .012, h0), P(a + q, c - .012, h0 + .3), P(a + p, c - .012, h0 + .3)]);
      const R = L.register; m.box(P, R.u - .2, R.u + .2, R.v - .2, R.v + .2, 1.02, 1.14, dark, 'u'); m.box(P, R.u - .15, R.u + .15, R.v - .04, R.v + .04, 1.14, 1.42, dark, 'u'); const t = long ? [R.u, R.v + .65] : [R.u + .7, R.v]; if (t[1] < d - .1 && t[0] < b - .1) m.box(P, t[0] - .12, t[0] + .12, t[1] - .12, t[1] + .12, 1.02, 1.3, C('#c8202c'), 'u'); }
    else if (i.kind === 'tobacco') { const z0 = i.z, z1 = i.z + h; m.box(P, a, b, c, d, z0, z1, C('#4a4640')); if (d - c > b - a) { const toward = L.clerk.nu > 0, u = toward ? b + .01 : a - .01; for (let k = 0; k < 3; k++) spread(m, ['packs', 'boxes', 'candy'][k], id + k, d - c, (p, q) => toward ? [P(u, c + p, z0 + .06 + k * .35), P(u, c + q, z0 + .06 + k * .35), P(u, c + q, z0 + .36 + k * .35), P(u, c + p, z0 + .36 + k * .35)] : [P(u, d - p, z0 + .06 + k * .35), P(u, d - q, z0 + .06 + k * .35), P(u, d - q, z0 + .36 + k * .35), P(u, d - p, z0 + .36 + k * .35)], 1); }
      else for (let k = 0; k < 3; k++) spread(m, ['packs', 'boxes', 'candy'][k], id + k, b - a, (p, q) => [P(a + p, c - .01, z0 + .06 + k * .35), P(a + q, c - .01, z0 + .06 + k * .35), P(a + q, c - .01, z0 + .36 + k * .35), P(a + p, c - .01, z0 + .36 + k * .35)], 1); }
    else if (i.kind === 'cooler') { m.box(P, a, b, c, d, 0, h, C('#3c4144'), 'u'); const long = b - a > d - c, len = long ? b - a : d - c, side = !long && a > (u0 + u1) / 2, n = Math.max(1, Math.round(len / .8)), at = (s, o, h) => long ? P(a + s, c - o, h) : side ? P(a - o, d - s, h) : P(b + o, c + s, h);
      for (let k = 0; k < 4; k++) spread(m, ['bottles', 'small', 'bottles', 'cans'][k], id + k, len, (p, q) => [at(p, .012, .2 + k * .46), at(q, .012, .2 + k * .46), at(q, .012, .6 + k * .46), at(p, .012, .6 + k * .46)], 1.1);
      for (let k = 0; k <= n; k++) { const s = Math.min(len - .03, Math.max(.03, len * k / n)); m.quad(at(s - .03, .03, .1), at(s + .03, .03, .1), at(s + .03, .03, h - .05), at(s - .03, .03, h - .05), steel); if (k < n) m.quad(at(s + .07, .05, .9), at(s + .1, .05, .9), at(s + .1, .05, 1.4), at(s + .07, .05, 1.4), white); } m.quad(at(0, .02, h - .12), at(len, .02, h - .12), at(len, .02, h), at(0, .02, h), low, null, 1.1); }
    else if (i.kind === 'coffee') { m.clad(P, a, b, c, d, 0, h, C('#a88a70')); m.box(P, a, b, c, d, h - .05, h + .002, C('#3b3a3a'), 'u'); const near = a < (u0 + u1) / 2, u = near ? a + .2 : b - .2; for (let v = c + .35; v < d - .2; v += .5) { m.box(P, u - .13, u + .13, v - .13, v + .13, h, h + .48, v % 1 < .5 ? dark : steel, 'u'); } const s = near ? a + .02 : b - .02, [p, q] = near ? [c, d] : [d, c]; for (let k = 0, n = Math.max(1, Math.round((d - c) / 1.3)); k < n; k++) m.quad(P(s, p + (q - p) * k / n, 1.6), P(s, p + (q - p) * (k + 1) / n, 1.6), P(s, p + (q - p) * (k + 1) / n, 2.2), P(s, p + (q - p) * k / n, 2.2), white, cell('menu', (k + hash(id)) % 4), 1); }
    else if (i.kind === 'rack') { m.box(P, a, b, c, d, 0, h, C('#5b5852'), 'u'); for (let k = 0; k < 4; k++) spread(m, ['tins', 'bags', 'snacks', 'boxes'][k], id + k, d - c, (p, q) => [P(b + .01, c + p, .12 + k * .4), P(b + .01, c + q, .12 + k * .4), P(b + .01, c + q, .46 + k * .4), P(b + .01, c + p, .46 + k * .4)]); }
    else { const mid = (a + b) / 2; m.box(P, a, b, c, d, 0, .12, C('#55524c'), 'u'); m.box(P, mid - .03, mid + .03, c, d, .12, h, C('#6b675f'), 'u'); // gondola: four shelves each side, goods set back a little
      for (let k = 0; k < 4; k++) { const h0 = .14 + k * .33, out = .42 - k * .035; for (const s of [-1, 1]) { const u = mid + s * out; if (k) m.box(P, Math.min(mid, u), Math.max(mid, u), c, d, h0 - .03, h0, C('#c9c6bd'), s < 0 ? 'r' : 'l'); const kind = ['bags', 'boxes', 'tins', 'snacks', 'candy'][(hash(id) + k + (s > 0 ? 2 : 0)) % 5]; spread(m, kind, id + k + s, d - c, (p, q) => s > 0 ? [P(u - .02, c + p, h0), P(u - .02, c + q, h0), P(u - .02, c + q, h0 + .27), P(u - .02, c + p, h0 + .27)] : [P(u + .02, d - p, h0), P(u + .02, d - q, h0), P(u + .02, d - q, h0 + .27), P(u + .02, d - p, h0 + .27)]); } }
      for (let k = 0; k < 4; k++) { const h0 = .14 + k * .33; if (k) m.box(P, a + .06, b - .06, c - .1, c, h0 - .03, h0, C('#c9c6bd'), 'b'); m.quad(P(a + .08, c - .01, h0), P(b - .08, c - .01, h0), P(b - .08, c - .01, h0 + .29), P(a + .08, c - .01, h0 + .29), white, strip(['bags', 'snacks', 'candy', 'bags'][(k + hash(id)) % 4], id + 'end' + k, .74), null, .5); } }
  });
  if (glazed) { let n = 0; for (const [a, b] of [[u0, door - DOOR_HALF], [door + DOOR_HALF, u1]]) for (let u = a + .5; u + .55 < b; u += 2.3) if (unit(site.id + 'p' + n++) < .6) { const t = cell('poster', hash(site.id + n) % 8); m.quad(P(u, .05, 1.05), P(u + .55, .05, 1.05), P(u + .55, .05, 1.78), P(u, .05, 1.78), white, t, 1); m.quad(P(u + .55, .13, 1.05), P(u, .13, 1.05), P(u, .13, 1.78), P(u + .55, .13, 1.78), white, null, .8); } }
}
/** How the mapped building meets the shop: replaced by a one-storey shop, kept above a new ground floor, or a hand-built exterior that only gets a doorway. */
export const LIFT = ROOM_H + .4;
export function hostPlan(site, {top, measured, house, photo = site.photo}) {
  if (photo) return {mode: 'photo', top}; const h = top - site.z;
  if (measured && h > 6.9 && !(house && h < 8)) return {mode: 'upper', top, from: site.z + LIFT};
  const quad = site.ring.length === 4 && house; return {mode: 'shell', top: site.z + (measured ? Math.max(3.7, Math.min(quad ? 4.4 : 6.6, h)) : 4.5), gable: quad ? Math.max(1.2, Math.min(3.4, h - 4.4)) : 0};
}
const wallOf = site => WALLS[hash(site.id + 'w') % WALLS.length];
function shell(site, plan, trim, wall, lit, glass, signs) {
  const f = frame(site), z = site.z, P = (u, v, h) => { const [x, y] = f.at(u, v); return [x, z + h, -y]; }, [u0, u1, , door] = site.room, L = f.L, [board, ink, stripe] = livery(site), [tone, , wide] = wallOf(site), col = C(tone), top = plan.mode === 'upper' ? LIFT : plan.top - z, out = wall, r = site.ring, base = -1.6;
  const face = (a, b, h0, h1, off = 0) => { const q = (p, h) => [p[0], z + h, -p[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > .02 && h1 > h0) out.quad(q(a, h0), q(b, h0), q(b, h1), q(a, h1), col, [off / wide, h0 / wide, (off + l) / wide, h1 / wide]); };
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], [p, , ] = [f.local(...a)], q = f.local(...b);
    if (Math.abs(p[1]) < .06 && Math.abs(q[1]) < .06 && p[0] < u0 && q[0] > u1) { // the shop front
      face(a, f.at(u0, 0), base, top); face(f.at(u1, 0), b, base, top); face(f.at(u0, 0), f.at(u1, 0), 2.6, top); face(f.at(u0, 0), f.at(u1, 0), base, .02);
      for (const [s, e] of [[u0, door - DOOR_HALF], [door + DOOR_HALF, u1]]) { if (e - s < .05) continue; if (e - s < .5) { face(f.at(s, 0), f.at(e, 0), 0, 2.6); continue; } face(f.at(s, 0), f.at(e, 0), 0, .5); const n = Math.max(1, Math.round((e - s) / 1.5)); for (let k = 0; k <= n; k++) { const u = Math.min(e - .03, Math.max(s + .03, s + (e - s) * k / n)); trim.box(P, u - .03, u + .03, .02, .12, .5, 2.6, C('#4a4e50')); } trim.box(P, s, e, -.04, .12, .46, .52, C('#8f9290')); glass.quad(P(s, .08, .5), P(e, .08, .5), P(e, .08, 2.6), P(s, .08, 2.6), C('#fff')); }
      trim.box(P, door - DOOR_HALF - .06, door - DOOR_HALF, -.03, .14, 0, 2.6, C('#4a4e50')); trim.box(P, door + DOOR_HALF, door + DOOR_HALF + .06, -.03, .14, 0, 2.6, C('#4a4e50')); trim.box(P, door - DOOR_HALF, door + DOOR_HALF, -.03, .14, DOOR_H, 2.6, C('#4a4e50'));
      for (const s of [-1, 1]) { const c = door + s * (DOOR_HALF + .44); if (c - .4 > u0 && c + .4 < u1) { trim.box(P, c - .4, c + .4, -.07, -.04, .03, DOOR_H, C('#4a4e50'), 'fbtu'); glass.quad(P(c - .4, -.05, .03), P(c + .4, -.05, .03), P(c + .4, -.05, DOOR_H), P(c - .4, -.05, DOOR_H), C('#fff')); } } // the sliding leaves stand open
      const hi = Math.min(top - .05, 3.75), lo = hi - .82, s0 = Math.max(.02, u0 - .25), s1 = Math.min(L - .02, u1 + .25); trim.box(P, s0, s1, -.16, 0, lo, hi, C(board), 'b'); trim.box(P, s0 - .01, s1 + .01, -.175, -.16, lo, lo + .12, C(stripe), 'b');
      const w = Math.min(s1 - s0 - .4, 7.5), [x, y] = f.at((s0 + s1) / 2, -.185); signs.push({text: site.name, style: 'free', font: 'sans', fg: ink, bg: board, w, h: .52, at: [x, z + lo + .46, -y], n: [f.n[0], 0, -f.n[1]], lit: .8});
      for (let u = s0 + .8; u < s1 - .4; u += 2.4) trim.box(P, u - .1, u + .1, -.34, -.16, hi - .02, hi + .06, C('#3a3c3e')); } // hooded lamps over the board
    else { face(a, b, base, top); if (plan.mode === 'shell') { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); if (l > 1.2) { const k = [d[1] / l * .02, -d[0] / l * .02], q = h => [[a[0] + k[0], z + h, -a[1] - k[1]], [b[0] + k[0], z + h, -b[1] - k[1]]]; for (const [h0, h1, c] of [[-1, .35, '#8a857b'], [top - .28, top, '#d6d1c4']]) { const A = q(h0), B = q(h1); trim.quad(A[0], A[1], B[1], B[0], C(c)); } } } }
  }
  if (plan.mode !== 'shell') return; const pts = r.map(p => new THREE.Vector2(...p)), roof = C(0x5d5b57), at = (p, h) => [p[0], z + h, -p[1]];
  if (plan.gable) { // house-shaped shops keep a pitched roof: ridge along the long side
    const e = i => Math.hypot(r[(i + 1) % 4][0] - r[i][0], r[(i + 1) % 4][1] - r[i][1]), k = e(0) >= e(1) ? 1 : 0, A = r[k], B = r[k + 1], c = r[(k + 2) % 4], D = r[(k + 3) % 4], mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m0 = mid(A, B), m1 = mid(c, D), g = top + plan.gable, shingle = C([0x4b4a4a, 0x5a4a40, 0x44504b][hash(site.id) % 3]);
    trim.tri(at(A, top), at(B, top), at(m0, g), col); trim.tri(at(c, top), at(D, top), at(m1, g), col); trim.quad(at(B, top), at(c, top), at(m1, g), at(m0, g), shingle); trim.quad(at(D, top), at(A, top), at(m0, g), at(m1, g), shingle); return; }
  for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) { const [a, b, c] = t.map(i => r[i]), up = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0; trim.tri(at(a, top - .3), at(up ? b : c, top - .3), at(up ? c : b, top - .3), roof); }
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; trim.quad(at(b, top - .3), at(a, top - .3), at(a, top), at(b, top), col); } // back of the parapet
  if (L > 7 && site.room[2] > 6) trim.box(P, (u0 + u1) / 2 - 1, (u0 + u1) / 2 + 1, 3.2, 4.8, top - .3, top + .75, C('#a7aaa8'), 'u');
}
function forecourt(site, ground, trim, lit, signs, low) {
  const [board, ink, stripe] = livery(site), steel = C('#c9cccb'), dark = C('#26282a'), name = (site.brand || site.name).toUpperCase(); let top = null;
  const on = (cx, cy, ux, uy, z) => (u, v, h) => [cx + ux * u - uy * v, z + h, -(cy + uy * u + ux * v)];
  if (site.canopy) { const [cx, cy, ux, uy, a, b] = site.canopy.r, g = Math.max(...[[-a, -b], [a, -b], [a, b], [-a, b], [0, 0]].map(([s, t]) => ground(cx + ux * s - uy * t, cy + uy * s + ux * t))), P = on(cx, cy, ux, uy, g); top = g + 5.4;
    trim.box(P, -a, a, -b, b, 4.6, 5.4, C(board), 'u'); trim.box(P, -a - .02, a + .02, -b - .02, b + .02, 4.62, 4.78, C(stripe), 'tu'); lit.quad(P(-a, b, 4.6), P(a, b, 4.6), P(a, -b, 4.6), P(-a, -b, 4.6), C('#d5d8d6'), null, .8);
    const nu = Math.max(1, Math.round(a / 2.1)), nv = Math.max(1, Math.round(b / 2)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = -a + 2 * a * (i + .5) / nu, v = -b + 2 * b * (j + .5) / nv; lit.quad(P(u - .3, v + .3, 4.58), P(u + .3, v + .3, 4.58), P(u + .3, v - .3, 4.58), P(u - .3, v - .3, 4.58), C('#fff'), null, 1.5); }
    const w = Math.min(2 * a - .6, 4.6); if (w > 1.6) for (const s of [-1, 1]) { const q = P(0, s * (b + .03), 5.1); signs.push({text: name, style: 'free', font: 'sans', fg: ink, bg: board, w, h: .46, at: q, n: [-uy * s, 0, -ux * s], lit: .9}); } }
  for (const c of columnsOf(site)) trim.box(on(c.x, c.y, c.ux, c.uy, ground(c.x, c.y)), -.15, .15, -.15, .15, -.3, Math.max(3, (top || 0) - .7 - ground(c.x, c.y)), C('#e4e5e2'), 'tu');
  for (const p of pumpsOf(site)) { const P = on(p.x, p.y, p.ux, p.uy, ground(p.x, p.y));
    trim.box(P, -1.5, 1.5, -.5, .5, -.3, .13, C('#b5b1a6'), 'u'); trim.box(P, -.45, .45, -.27, .27, .13, 1.62, steel, 'u'); trim.box(P, -.47, .47, -.29, .29, 1.62, 1.95, C(board), 'u'); trim.box(P, -.46, .46, -.28, .28, .13, .42, C(stripe), 'tu');
    for (const s of [-1, 1]) { const q = (u, h) => P(s * u, s * .285, h); lit.quad(q(.45, 1.15), q(-.45, 1.15), q(-.45, 1.62), q(.45, 1.62), C('#fff'), cell('console'), .95); trim.quad(q(.45, .34), q(-.45, .34), q(-.45, 1.15), q(.45, 1.15), C(board), cell('front')); { const e = .455 * s; trim.quad(P(e, -.26 * s, .44), P(e, .26 * s, .44), P(e, .26 * s, 1.6), P(e, -.26 * s, 1.6), C('#e8eaea'), cell('steel')); }
      for (const u of low ? [-.3] : [-.3, -.4]) { const k = s * u; trim.box(P, k - .035, k + .035, Math.min(s * .27, s * .36), Math.max(s * .27, s * .36), .95, 1.22, C(u === -.3 ? '#1f6b3a' : '#26282a')); }
      if (!low) { let a = [s * -.3, s * .34, .98]; for (const b of [[s * -.36, s * .42, .55], [s * -.42, s * .40, .32], [s * -.46, s * .33, .6], [s * -.47, s * .3, 1.55]]) { const t = .018; trim.quad(P(a[0] - t, a[1], a[2]), P(a[0] + t, a[1], a[2]), P(b[0] + t, b[1], b[2]), P(b[0] - t, b[1], b[2]), dark); trim.quad(P(a[0] + t, a[1], a[2]), P(a[0] - t, a[1], a[2]), P(b[0] - t, b[1], b[2]), P(b[0] + t, b[1], b[2]), dark); trim.quad(P(a[0], a[1] - t, a[2]), P(a[0], a[1] + t, a[2]), P(b[0], b[1] + t, b[2]), P(b[0], b[1] - t, b[2]), dark); trim.quad(P(a[0], a[1] + t, a[2]), P(a[0], a[1] - t, a[2]), P(b[0], b[1] - t, b[2]), P(b[0], b[1] + t, b[2]), dark); a = b; } } }
    const n = P(0, 0, 1.79); for (const s of [-1, 1]) signs.push({text: String(p.n), style: 'free', font: 'sans', fg: ink, bg: board, w: .3, h: .22, at: [n[0] - p.uy * s * .3, n[1], n[2] - p.ux * s * .3], n: [-p.uy * s, 0, -p.ux * s], lit: .7}); }
  if (site.sign) { const [x, y, ux, uy] = site.sign, g = ground(x, y), P = on(x, y, ux, uy, g), price = (pricePerGallon(site) / 100).toFixed(2);
    for (const u of [-.7, .7]) trim.box(P, u - .07, u + .07, -.07, .07, -.3, 2.2, C('#8b8f90'), 'u'); trim.box(P, -.95, .95, -.13, .13, 2.2, 4.9, C(board)); trim.box(P, -.97, .97, -.14, .14, 3.5, 3.6, C(stripe)); trim.box(P, -.85, .85, -.14, .14, 2.32, 3.42, dark);
    for (const s of [-1, 1]) { const n = [-uy * s, 0, -ux * s], at = h => { const q = P(0, s * .15, h); return q; }; signs.push({text: name.length > 11 && name.includes(' ') ? name.replace(/ (?=\S+$)/, '|') : name, style: 'free', font: 'sans', fg: ink, bg: board, w: 1.7, h: 1.05, at: at(4.22), n, lit: .9}, {text: 'REGULAR', style: 'free', font: 'sans', fg: '#f3efe4', bg: '#26282a', w: 1.5, h: .24, at: at(3.24), n, lit: .8}, {text: price, style: 'free', font: 'sans', fg: '#ffb03a', bg: '#26282a', w: 1.5, h: .68, at: at(2.72), n, lit: 1}); } }
}
/** Lay a flat polygon on the drawn ground: cut by the ground's own triangles, so nothing pokes through. */
function drape(ring, box, step, ground, lift, out) {
  const pts = ring.map(p => new THREE.Vector2(...p)), x0 = box[0], y0 = box[1];
  for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) { let t = f.map(i => ring[i]); if ((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]) < 0) t = [t[0], t[2], t[1]]; t = clipBox(t, box); if (t.length < 3) continue;
    const xs = t.map(p => p[0]), ys = t.map(p => p[1]); for (let i = Math.floor((Math.min(...xs) - x0) / step); i * step + x0 < Math.max(...xs); i++) for (let j = Math.floor((Math.min(...ys) - y0) / step); j * step + y0 < Math.max(...ys); j++) { const ax = x0 + i * step, ay = y0 + j * step, q = clipBox(t, [ax, ay, ax + step, ay + step]); if (q.length < 3) continue;
      for (const s of [1, -1]) { const p = []; for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + q.length - 1) % q.length], A = s * ((a[0] - ax) - (a[1] - ay)), B = s * ((b[0] - ax) - (b[1] - ay)); if (A >= 0 !== B >= 0) { const w = B / (B - A); p.push([b[0] + (a[0] - b[0]) * w, b[1] + (a[1] - b[1]) * w]); } if (A >= 0) p.push(a); } for (let k = 1; k + 1 < p.length; k++) for (const v of [p[0], p[k], p[k + 1]]) out.push([v[0], v[1], ground(...v) + lift]); } } }
}
// The ramp up to a door starts on the game's own ground, so its length follows the real step: about 1 in 4, at least 0.9 m.
export function rampOf(s, ground) {
  const f = frame(s), d = s.room[3], low = len => Math.min(...[-1, 0, 1].map(k => ground(...f.at(d + k, -len)))); let len = .9, foot = low(len);
  for (let i = 0; i < 4; i++) { len = Math.min(3.4, Math.max(.9, (s.z - foot) * 3.8)); foot = low(len); }
  return [len, Math.min(foot, s.z) + .1]; // the paving lies .09 above the ground
}
const flat = (ring3, out) => { for (let k = 1; k + 1 < ring3.length; k++) out.push(ring3[0], ring3[k], ring3[k + 1]); };
/** Everything of these sites that belongs to one map square. Floors and paving are cut at its edge (each square answers for its own ground); the rest is drawn by the square that holds the door. */
export function buildStations({bounds, owns, sites, plans, ground, step, group, addSupport, disposables, colliders, low, lotMaterial, slabMaterial}) {
  if (!sites.length) return; const mats = stationMaterials(low), list = group.userData.stations = [];
  const lay = (verts, material, kind, name, uv = 1) => { if (verts.length < 3) return; const g = new THREE.BufferGeometry(), p = [], t = []; for (const [x, y, h] of verts) { p.push(x, h, -y); t.push(x / uv, y / uv); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); m.name = name; m.receiveShadow = true; group.add(m); disposables.push(g); addSupport(m, kind); };
  const near = s => (x, y) => x >= bounds[0] && x <= bounds[2] && y >= bounds[1] && y <= bounds[3] ? ground(x, y) : ownGround(s, x, y) ?? ground(x, y);
  const floors = [], ramps = [], lots = [], slabs = [];
  for (const s of sites) { const f = frame(s), [u0, u1, dep, door] = s.room, at = (u, v, h) => [...f.at(u, v), h], cut = r => { const q = clipBox(r, bounds); if (q.length > 2) return q; return null; };
    for (const r of [[at(u0, FRONT, s.z), at(u1, FRONT, s.z), at(u1, dep, s.z), at(u0, dep, s.z)], [at(door - DOOR_HALF, 0, s.z), at(door + DOOR_HALF, 0, s.z), at(door + DOOR_HALF, FRONT, s.z), at(door - DOOR_HALF, FRONT, s.z)]]) { const q = cut(r); if (q) flat(q, floors); }
    const [len, foot] = rampOf(s, near(s)), q = cut([at(door - 1.15, -len, foot - .02), at(door + 1.15, -len, foot - .02), at(door + 1.15, 0, s.z), at(door - 1.15, 0, s.z)]); if (q) flat(q, ramps);
    if (s.lot) drape(s.lot, bounds, step, ground, .09, lots); if (s.canopy) { const [cx, cy, ux, uy, a, b] = s.canopy.r; drape([[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => [cx + ux * p - uy * q, cy + uy * p + ux * q]), bounds, step, ground, .11, slabs); }
  }
  lay(floors, mats.floor, 'plaza', 'station-floor', 1.22); lay(ramps, mats.step, 'sidewalk', 'station-ramp'); lay(lots, lotMaterial, 'parking', 'station-lot', 4); lay(slabs, slabMaterial, 'parking', 'station-slab', 4);
  for (const s of sites) { if (!owns(s)) continue; const plan = plans.get(s.id) || hostPlan(s, {top: s.z + 4.5, measured: false}), here = near(s), trim = new Mesher(false), wall = new Mesher(false), lit = new Mesher(true), inside = new Mesher(true), ceil = new Mesher(true), shade = new Mesher(true), glass = new Mesher(false), signs = [];
    interior(s, inside, glass, ceil, shade); if (plan.mode === 'photo') { const f = frame(s), P = (u, v, h) => { const [x, y] = f.at(u, v); return [x, s.z + h, -y]; }, d = s.room[3], [board, ink] = livery(s), [x, y] = f.at(d, -.3); trim.box(P, d - 1, d - DOOR_HALF, -.16, FRONT, -.6, 2.75, C('#3a3c3e')); trim.box(P, d + DOOR_HALF, d + 1, -.16, FRONT, -.6, 2.75, C('#3a3c3e')); trim.box(P, d - DOOR_HALF, d + DOOR_HALF, -.16, FRONT, DOOR_H, 2.75, C('#3a3c3e')); trim.box(P, d - 1.3, d + 1.3, -.28, -.16, 2.3, 2.78, C(board)); signs.push({text: s.name, style: 'free', font: 'sans', fg: ink, bg: board, w: 2.4, h: .32, at: [x, s.z + 2.54, -y], n: [f.n[0], 0, -f.n[1]], lit: .8}); }
    else shell(s, plan, trim, wall, lit, glass, signs); { const f = frame(s), P = (u, v, h) => { const [x, y] = f.at(u, v); return [x, h, -y]; }, d = s.room[3], [len, foot] = rampOf(s, here), c = C('#8d897f'), lo = foot - .6; for (const k of [-1, 1]) { const a = P(d + k * 1.15, 0, lo), b = P(d + k * 1.15, -len, lo), e = P(d + k * 1.15, -len, foot - .02), g = P(d + k * 1.15, 0, s.z); k > 0 ? trim.quad(b, a, g, e, c) : trim.quad(a, b, e, g, c); } }
    if (s.kind === 'gas') forecourt(s, here, trim, lit, signs, low);
    const own = new THREE.Group(); own.name = 'station:' + s.id; const put = (m, shadow) => { if (!m) return null; m.castShadow = shadow && !low; m.receiveShadow = shadow; own.add(m); disposables.push(m.geometry); return m; };
    put(trim.mesh(mats.trim, 'station-trim'), true); put(wall.mesh(mats.walls[wallOf(s)[1]], 'station-wall'), true); put(lit.mesh(mats.lit, 'station-lights'), false); const room = put(inside.mesh(mats.lit, 'station-room'), false), pane = put(glass.mesh(mats.glass, 'station-glass'), false); if (pane) pane.renderOrder = 3; put(ceil.mesh(mats.ceiling, 'station-ceiling'), false); const soft = put(shade.mesh(mats.shade, 'station-shade'), false); if (soft) soft.renderOrder = 1;
    const words = signMesh(signs, {low}); own.add(words.root); disposables.push(words); group.add(own); list.push({site: s, ground: here, group: own, room, words: words.root});
    for (const c of stationColliders(s, {ground: here, top: plan.mode === 'upper' ? plan.from : plan.top, shell: true})) colliders.push({f: {id: s.id, kind: ['wall', 'ceiling', 'lintel'].includes(c.tag) ? 'building' : 'barrier', tags: {}}, rings: c.rings, box: c.box, base: c.base, top: c.top, station: s.id});
  }
}
/** Six planes that cut the doorway out of a hand-built facade: only what lies inside all of them disappears. */
export function doorwayPlanes(site) {
  const f = frame(site), d = site.room[3], n = new THREE.Vector3(f.n[0], 0, -f.n[1]), u = new THREE.Vector3(f.d[0], 0, -f.d[1]), p = (a, v, h) => { const [x, y] = f.at(a, v); return new THREE.Vector3(x, site.z + h, -y); }, pl = (dir, at) => new THREE.Plane().setFromNormalAndCoplanarPoint(dir, at);
  const neg = v => v.clone().negate(), up = new THREE.Vector3(0, 1, 0); return [pl(neg(u), p(d - 1, 0, 0)), pl(u, p(d + 1, 0, 0)), pl(neg(n), p(d, 1.6, 0)), pl(n, p(d, -1.3, 0)), pl(up, p(d, 0, 2.75)), pl(neg(up), p(d, 0, -.9))];
}
