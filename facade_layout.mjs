// Keep narrow returns on the masonry at the edge of a cell. A full-height
// bay squeezed onto a pilaster reads as a slit window and breaks the trim.
export function facadeLayout(length, rise, width, height, tile, phase) {
  const columns = length < width * .55 ? 0 : Math.max(1, Math.round(length / width));
  const rows = Math.max(1, Math.round(rise / height));
  const bay = columns ? length / columns : width;
  const storey = rise >= height * .6 ? rise / rows : height;
  const offset = phase % tile;
  const u0 = (offset + (columns ? 0 : .01)) / tile;
  const u1 = (offset + (columns || .075)) / tile;
  return {bay, storey, columns, u0, u1};
}

const MATERIAL = new Map([
  ['brick', 'brick'], ['stone', 'stone'], ['sandstone', 'stone'],
  ['concrete', 'concrete'], ['cement_block', 'concrete'], ['glass', 'glass']
]);
export function mappedWall(tags) {
  return MATERIAL.get(tags?.['building:material']?.trim?.().toLowerCase());
}

// Ring has the renderer's winding (outside to the right). Only facades
// facing a mapped street qualify. Never select a courtyard or a tiny return.
export function streetEntrance(ring, segments) {
  let result = -1, best = Infinity;
  for (let i = 0; i < ring.length; ++i) {
    const [x, y] = ring[i], [u, v] = ring[(i + 1) % ring.length];
    const len = Math.hypot(u - x, v - y);
    if (len < 5) continue;
    const mx = (x + u) / 2, my = (y + v) / 2;
    for (const [[ax, ay], [bx, by]] of segments) {
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1)));
      const rx = ax + t * dx - mx, ry = ay + t * dy - my, distance = Math.hypot(rx, ry);
      if (distance < 4 || distance > 35) continue;
      const facing = (rx * (v - y) - ry * (u - x)) / (len * distance);
      const score = distance + 16 * (1 - facing) - .12 * Math.min(len, 18);
      if (facing > .75 && score < best) { best = score; result = i; }
    }
  }
  return result;
}

// The nine reported levels include the street arcade and three upper storeys.
// Fit those divisions to the actual model height without moving its footprint.
export function powersBands(bottom, base, top) {
  const arcade = base + (top - base) * .16;
  const cornice = base + (top - base) * .66;
  return [['powers_base', bottom, arcade, base, 1], ['powers', arcade, cornice, arcade, 5],
    ['powers_upper', cornice, top, cornice, 3]];
}

// Approximate lantern visible over Main Street. All parts share the relief batch.
export function powersTower(cx, cy, top, add) {
  const angle = .244, stone = 0xb6ab94, slate = 0x4c4b48, glass = 0x28333e;
  const box = (z, width, height, color) => add({x: cx, y: cy, z: top + z,
    w: width, h: height, dep: width, rot: angle, color});
  box(6, 7.6, 12, stone);
  for (let face = 0; face < 4; face++) {
    const rot = angle + face * Math.PI / 2, dx = Math.cos(rot), dy = Math.sin(rot);
    for (const z of [2, 6, 10]) for (const u of [-2.25, 0, 2.25]) {
      const x = cx + dx * u + dy * 3.82, y = cy + dy * u - dx * 3.82;
      add({x, y, z: top + z, w: 1.22, h: 2.55, dep: .12, rot, color: glass});
      add({x, y, z: top + z - 1.25, w: 1.65, h: .17, dep: .4, rot, color: stone});
      add({x, y, z: top + z + .12, w: 1.3, h: .1, dep: .2, rot, color: slate});
    }
  }
  for (const z of [4, 8, 12]) {
    box(z - .24, 8.1, .28, slate);
    box(z, 8.65, .22, stone);
  }
  for (let k = 0; k < 8; k++) box(12.25 + k * .31, 8 - k * .4, .32, slate);
  box(14.77, 5.5, .26, stone);
  box(17.1, .11, 4.6, slate);
}

// CSS names from OSM often include separators, e.g. light_gray.
// Keep hex literals intact. Reject unfamiliar tokens instead of defaulting to white.
export function mappedColour(value, names) {
  if (typeof value !== 'string') return null;
  const raw = value.trim().toLowerCase();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(raw)) return raw;
  const key = raw.replace(/[ _-]/g, '');
  return Object.hasOwn(names, key) ? key : null;
}

// Evidence available for this footprint, independent of the active visual override.
export function finishEvidence(f) {
  const tags = f.tags || {};
  const wall = [tags['building:material'], tags['building:colour'] || f.color].filter(Boolean);
  const roof = tags['roof:colour'] ? 'mapped ' + tags['roof:colour']
    : f._house?.roof_colour === 'aerial photo sample' ? 'local aerial sample'
    : f.roof_swatch ? 'aerial estimate ' + f.roof_swatch : /^#[0-9a-f]{6}$/i.test(f.roof_photo_swatch||'') ? 'USGS NAIP color hint '+f.roof_photo_swatch+' (not a measured material)' : 'unknown';
  return ['Wall records · ' + (wall.length ? wall.join(' · ') : 'unknown'), 'Roof color · ' + roof];
}

// Sibley Square. Known corners of OSM way 108356292, in game metres.
// Use the photo-derived setback only for the intact footprint without LiDAR tiers.
export function sibleyParts(rings, base, height) {
  const near = (x,y) => rings[0].find(p => Math.hypot(p[0]-x,p[1]-y)<1);
  const a = near(-769.58,521.62), b = near(-734.13,530.48);
  const c = near(-710.18,584.55), d = near(-751.58,642.30);
  if (!a || !b || !c || !d || !near(-826.97,507.28) || height<30) return null;
  const wing = base + height * .49;
  const rear = c.map((v,i) => v + .48*(d[i]-v));
  return [{rs:rings,lo:null,top:wing,k:0}, {rs:[[a,b,c,rear,[-766,601]]],lo:wing,top:base+height,k:2}];
}

// World-locked registration keeps UVs continuous across split walls, chunks and tiers.
export function sibleyWall(a,b) {
  for (const [side,x,y,ex,ey,bays] of [
    ['east',-734.126,530.48,-710.176,584.551,10],
    ['south',-769.584,521.623,-734.126,530.48,4],
    ['clinton',-843.568,567.937,-826.967,507.279,10],
    ['main',-826.967,507.279,-769.584,521.623,10]
  ]) {
    const dx=ex-x, dy=ey-y, len=Math.hypot(dx,dy);
    const distance=([u,v]) => Math.abs((u-x)*dy-(v-y)*dx)/len;
    const along=([u,v]) => ((u-x)*dx+(v-y)*dy)/(len*len);
    const start=along(a), end=along(b);
    if (distance(a)<1.6 && distance(b)<1.6 && start>=-.02 && end<=1.02 && end>start)
      return {side,start,end,bays};
  }
  return null;
}

// Registered to the small set of photographed wall planes. Coordinates are
// local metres, ordered as seen from the street. Reject ambiguous side walls.
const bankTip = [-661.351,550.126];
const bankLeft = [-673.448,568.345], bankRight = [-647.678,554.603];
function setback(p) {
  const t = 3.1 / Math.hypot(p[0]-bankTip[0],p[1]-bankTip[1]);
  return p.map((n,i)=>bankTip[i]+(n-bankTip[i])*t);
}
const leftJamb = setback(bankLeft), rightJamb = setback(bankRight);
export function bankEntrance(ring) {
  const matches = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]) < .5;
  return ring.flatMap((p,i) => matches(p,bankTip) && matches(ring[(i+ring.length-1)%ring.length],bankLeft)
    && matches(ring[(i+1)%ring.length],bankRight) ? [leftJamb,rightJamb] : [p]);
}
const elevations = {
  'osm-way-127291703': [
    ['triangle',[-582.922,542.773],[-629.733,530.267],8],
    ['point',[-629.733,530.267],[-629.868,525.924],1]],
  'osm-way-555398506': [
    ['franklin',bankLeft,leftJamb,1],['door',leftJamb,rightJamb,1],['bank',rightJamb,bankRight,1]],
  'osm-way-608182368': [
    ['end',[-664.001,517.526],[-679.089,513.115],1],
    ['pier',[-679.089,513.115],[-668.652,477.662],10]]
};
export function libertyWall(id,a,b) {
  for (const [name,p,q,count] of elevations[id] || []) {
    const dx=q[0]-p[0], dy=q[1]-p[1], len=Math.hypot(dx,dy);
    const dist = r=>Math.abs((r[0]-p[0])*dy-(r[1]-p[1])*dx)/len;
    const at = r=>((r[0]-p[0])*dx+(r[1]-p[1])*dy)/(dx*dx+dy*dy);
    const u=at(a), v=at(b);
    if (dist(a)<.85 && dist(b)<.85 && u>=-.03 && v<=1.03 && v>u)
      return {name,from:u*count,to:v*count};
  }
  return null;
}

// Measured in normalized coordinates of the installed lp25 tiles (lower left
// origin). Depth, joinery thickness and hardware are visual estimates in metres.
// Each record is [left, right, bottom, top, inset, columns, rows, finish].
const apertures = {
  door: [
    [.158,.762,.024,.403,.46,1,1,'entry'],
    [.11,.246,.66,.84,.13,3,3,'sash'],
    [.32,.61,.66,.89,.15,5,4,'sash'],
    [.67,.81,.66,.84,.13,3,3,'sash']
  ],
  bank: [
    ...[.18,.385,.655,.91].map(u=>[u-.039,u+.039,.69,.91,.14,3,4,'sash']),
    [.125,.222,.035,.42,.18,3,4,'iron'],
    [.305,.512,.035,.42,.18,5,4,'iron'],
    [.576,.791,.035,.42,.18,5,4,'iron'],
    [.866,.965,.035,.42,.18,3,4,'iron']
  ],
  franklin: [
    ...[.12,.323,.526,.733,.944].map(u=>[u-.028,u+.028,.667,.884,.14,3,4,'sash']),
    [.064,.13,.034,.405,.18,3,4,'iron'],
    [.207,.374,.034,.405,.18,6,4,'iron'],
    [.454,.607,.034,.405,.18,5,4,'iron'],
    [.682,.845,.034,.405,.18,6,4,'iron'],
    [.915,.99,.034,.405,.18,3,4,'iron']
  ],
  triangle: [
    ...[.28,.52,.755].flatMap(u=>[
      [u-.084,u+.084,.408,.49,.16,1,2,'bronze'],
      [u-.084,u+.084,.57,.655,.16,1,2,'bronze'],
      [u-.076,u+.076,.74,.805,.16,1,2,'bronze']]),
    [.09,.905,.22,.34,.23,4,2,'bronze'],
    [.107,.895,.021,.145,.29,4,1,'shop']
  ]
};

// Only cut complete openings on a registered plane. A changed footprint or
// partial edge keeps the original photograph where the opening would straddle it.
export function photoOpenings(name,u0,u1,v0,v1) {
  const result=[];
  if(!Object.hasOwn(apertures,name))return result;
  for(let i=Math.floor(u0);i<Math.ceil(u1);i++){
    for(const [l,r,b,t,d,n,m,finish] of apertures[name]){
      if(l+i>=u0 && r+i<=u1 && b>=v0 && t<=v1)
        result.push({l:l+i,r:r+i,b,t,d,n,m,finish});
    }
  }
  return result;
}

// Split only at horizontal courses, then span the spaces between openings.
// Keeping the original UV coordinates avoids stretching the adjacent brick.
export function photoStrips(openings,u0,u1,v0,v1) {
  const heights=[...new Set([v0,v1,...openings.flatMap(o=>[o.b,o.t])])].sort((a,b)=>a-b);
  const out=[];
  for(let i=1;i<heights.length;i++){
    const b=heights[i-1],t=heights[i];
    let x=u0;
    for(const o of openings.filter(o=>o.b<=b && o.t>=t).sort((a,b)=>a.l-b.l)){
      if(x<o.l)out.push([x,o.l,b,t]);
      x=o.r;
    }
    if(x<u1)out.push([x,u1,b,t]);
  }
  return out;
}
