// What a building is for, and who is in it. Pure functions, no three.js: photographic buildings bring their own researched record
// (tools/photoreal/places.json); every other building in the county is read from its OpenStreetMap tags and the businesses mapped inside it.
// Nothing is made up: a building the map says nothing about is reported as "not recorded".
const USE = {apartments: 'Apartments', house: 'House', detached: 'House', semidetached_house: 'House', terrace: 'Row houses', residential: 'Homes', dormitory: 'Student housing', office: 'Offices', commercial: 'Commercial', retail: 'Shops', hotel: 'Hotel', industrial: 'Industrial', warehouse: 'Warehouse', garage: 'Garage', garages: 'Garages', parking: 'Parking garage', church: 'Church', chapel: 'Chapel', school: 'School', university: 'University', college: 'College', hospital: 'Hospital', government_office: 'Government offices', public: 'Public building', bank: 'Bank', stadium: 'Stadium', shed: 'Shed', service: 'Service building', bus_station: 'Bus station', roof: 'Canopy', greenhouse: 'Greenhouse'};
const KIND = {restaurant: 'Restaurant', fast_food: 'Fast food', cafe: 'Cafe', bar: 'Bar', pub: 'Pub', bank: 'Bank', theatre: 'Theatre', cinema: 'Cinema', library: 'Library', pharmacy: 'Pharmacy', clinic: 'Clinic', doctors: 'Doctor', dentist: 'Dentist', hospital: 'Hospital', school: 'School', university: 'University', college: 'College', kindergarten: 'Kindergarten', childcare: 'Childcare', place_of_worship: 'Place of worship', post_office: 'Post office', police: 'Police', fire_station: 'Fire station', courthouse: 'Courthouse', townhall: 'City hall', social_facility: 'Social services', community_centre: 'Community centre', events_venue: 'Event venue', nightclub: 'Nightclub', fuel: 'Gas station', parking: 'Parking', food_court: 'Food hall', ice_cream: 'Ice cream', veterinary: 'Vet', hotel: 'Hotel', museum: 'Museum', gallery: 'Gallery', attraction: 'Attraction', fitness_centre: 'Gym', brewery: 'Brewery'};
const SKIP = new Set(['parking_space', 'bench', 'bicycle_parking', 'post_box', 'waste_basket', 'drinking_water', 'fountain', 'atm', 'vending_machine', 'loading_dock', 'parking_entrance', 'waste_disposal', 'charging_station', 'toilets', 'clock', 'public_bookcase', 'mailroom', 'package_room', 'bicycle_rental', 'shelter', 'telephone', 'recycling', 'parking']);
const word = s => String(s).split(';')[0].replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
export function kindOf(t = {}) {
  if (t.shop && t.shop !== 'vacant') return t.shop === 'yes' ? 'Shop' : word(t.shop); const a = t.amenity; if (a && !SKIP.has(a)) return KIND[a] || word(a);
  if (t.tourism && !['artwork', 'information', 'viewpoint'].includes(t.tourism)) return KIND[t.tourism] || word(t.tourism); if (t.office) return t.office === 'yes' ? 'Offices' : 'Offices, '+word(t.office).toLowerCase(); if (t.craft) return word(t.craft); if (t.healthcare) return word(t.healthcare); if (t.leisure === 'fitness_centre' || t.leisure === 'bowling_alley') return KIND[t.leisure] || word(t.leisure); return '';
}
export const isBusiness = f => f.kind === 'infrastructure' && !!f.tags?.name && f.points?.length === 1 && !!kindOf(f.tags) && !f.tags.disused && !f.tags.abandoned;
export function inside(x, y, r) { let on = false; for (let i = 0, j = r.length-1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) on = !on; return on; }
export const sameAddress = (a = {}, b = {}) => !!a['addr:housenumber'] && a['addr:housenumber'] === b['addr:housenumber'] && a['addr:street'] === b['addr:street'];
export function useOf(t = {}, tenants = []) {
  const main = USE[t.building] || '', own = kindOf(t), homes = /Apartments|Homes|House|housing/.test(main), shops = tenants.length > 0;
  if (own && main && own !== main && !['Commercial', 'Shops', 'Offices'].includes(main)) return homes ? `${main} and ${own.toLowerCase()}` : own; if (own) return own;
  if (homes && shops) return main+' above shops'; if (main) return main; if (shops) return tenants.length === 1 ? tenants[0].kind : 'Businesses'; return 'Use not recorded on the map';
}
const same = s => s.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]/g, '');
/** How a building was made: from pictures of it, from public records without a picture, or invented for the story. Buildings with no mark are plain map shapes. */
export const BASIS = {photos: ['Built from real pictures', '#9fd46b'], records: ['Estimate: no picture yet', '#f0b252'], invented: ['Invented for the story', '#9db8ff'], '': ['Plain map shape: not built yet', '#a9b6bd']};
/** One record for the card: {name, use, address, about, tenants, evidence}. own = researched record or null, near = businesses inside. */
export function describe(f, own, near = []) {
  const t = f.tags || {}, list = (own?.tenants || []).slice(), known = new Set(list.map(q => same(q.name)));
  for (const b of near) { const n = b.tags.name; if (!known.has(same(n))) { known.add(same(n)); list.push({name: n, kind: kindOf(b.tags), status: 'open', from: 'map'}); } }
  const addr = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), units = t['addr:flats'] || t['building:flats'];
  if (own) return {name: own.name || f.name || t.name || addr, use: own.use, address: own.address || addr, about: own.about || '', built: own.built || '', tenants: list, evidence: own.evidence || '', checked: own.checked || '', basis: own.basis || ''};
  const name = f.name || t.name || ''; if (name && kindOf(t) && !known.has(same(name))) list.unshift({name, kind: kindOf(t), status: 'open', from: 'map'});
  return {name: name || addr || 'Building', use: useOf(t, near.map(b => ({kind: kindOf(b.tags)}))), address: name ? addr : '', about: units ? `Units: ${units}` : '', built: t.start_date || '', tenants: list, evidence: 'From OpenStreetMap; it may be out of date.', checked: '', basis: ''};
}
// Public-facing civic map recognition only. A former firehouse or restricted site is
// not relabeled as an active facility, and we never infer an agency from its shape.
export function civicExteriorKind(t = {}) {
  if (t.access === 'private' || t.access === 'no' || t.disused || t.abandoned || t.demolished ||
      t['disused:amenity'] || t['abandoned:amenity'] || t['demolished:amenity'] || t.building === 'demolished') return '';
  if (t.amenity === 'fire_station') return 'FIRE STATION';
  if (t.amenity === 'police') return 'POLICE DEPARTMENT';
  return '';
}

// Representative decorative civic facade panels. They are solid visual relief:
// no aperture, doorway, interior, security or access information is generated.
export function civicFacadePanels(kind, width, height) {
  if (!['FIRE STATION','POLICE DEPARTMENT'].includes(kind) || !Number.isFinite(width) ||
      !Number.isFinite(height) || width<7 || height<4.4 || height>22) return [];
  const fire=kind==='FIRE STATION', panels=[], center=width/2;
  // Symmetric invented civic composition, never an actual bay count or door layout.
  const w=Math.min(width*.54,fire?8:6), h=Math.min(height-.7,fire?3.3:2.55);
  const z=h/2+.24;
  const add=(t,z,w,h,depth,color)=>panels.push({t,z,w,h,depth,color});
  add(center,z,w+.32,h+.36,.19,0xb5aca0);
  add(center,z,w,h,.25,fire?0x77352e:0x495b67);
  add(center,z+h/2+.22,w+.55,.20,.31,0xc6b9a5);
  if(fire) {
    for(let j=1;j<5;j++) add(center,z-h/2+h*j/5,w-.08,.035,.28,0x57332d);
    add(center,z+h*.22,w-.32,h*.22,.29,0x41535a);
    add(center,z+h*.22,.09,h*.22,.31,0x8b6554);
  } else {
    add(center,z,w*.72,h*.58,.29,0x788b94);
    add(center,z,.08,h*.65,.31,0xb7b4a7);
    add(center,z,w*.74,.08,.31,0xb7b4a7);
  }
  for(const side of [-1,1])add(center+side*(w/2+.27),z,.19,h+.45,.31,0xbead97);
  return panels;
}

// Use only the already-streamed public civic feature and its existing host footprint.
// One generic fictional sign per host, no dispatch, entry, unit-number or resource record.
export function civicExteriorBoards(features, hosts, bounds, ground, limit=24) {
  const [x0,y0,x1,y1]=bounds;
  const selected=[], used=new Set();
  for(const f of features) {
    const label=civicExteriorKind(f.tags);
    if(!label || !['building','infrastructure'].includes(f.kind) || !f.points?.length)continue;
    const pts=f.points;
    const x=pts.reduce((s,p)=>s+p[0],0)/pts.length,y=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<x0||x>=x1||y<y0||y>=y1)continue;
    const host=hosts.find(h=>h.id!=null&&h.id===f.id)||hosts.find(h=>inside(x,y,h.ring));
    if(!host || host.skip || used.has(host) || ['private','no'].includes(host.tags?.access) ||
        host.tags?.disused || host.tags?.abandoned || (host.tags?.amenity && civicExteriorKind(host.tags)!==label))continue;
    used.add(host);
    // This makes an ordinary decorative plaque, not an assertion of the real sign position.
    const board=boards([{kind:'infrastructure',points:[[x,y]],tags:{name:label,amenity:f.tags.amenity}}],
      [host],ground,1);
    if(board.length){Object.assign(board[0],{font:'sans',fg:'#f5f3e9',bg:label==='FIRE STATION'?'#752e2b':'#263e58',lit:0.15});selected.push(board[0]);}
    if(selected.length>=limit)break;
  }
  return selected;
}
const STYLE = [['serif', '#f4eedd', '#23302b'], ['sans', '#ffffff', '#1f3e63'], ['deco', '#f2ead6', '#2b2422'], ['sans', '#fdf6e4', '#7c2a25'], ['serif', '#23272b', '#e9e2d0'], ['sans', '#f5f3ee', '#2f3336'], ['deco', '#fff4dc', '#3b5238']];
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** Name boards for the businesses in ordinary buildings: the wall nearest the mapped spot that faces open ground. Lettering, colour and size are ours; the name is real. */
export function boards(businesses, buildings, ground, limit = 24) {
  const out = [], used = [];
  for (const b of businesses) {
    const [x, y] = b.points[0], host = buildings.find(h => inside(x, y, h.ring)) || buildings.find(h => h.tags && sameAddress(h.tags, b.tags)) || buildings.find(h => h.ring.some((p, i) => { const q = h.ring[(i+1)%h.ring.length], L = Math.hypot(q[0]-p[0], q[1]-p[1]) || 1, u = Math.max(0, Math.min(1, ((x-p[0])*(q[0]-p[0])+(y-p[1])*(q[1]-p[1]))/L/L)); return Math.hypot(p[0]+(q[0]-p[0])*u-x, p[1]+(q[1]-p[1])*u-y) < 4; })); if (!host || host.skip) continue;
    let r = host.ring; if (r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r = r.slice(0, -1); const ccw = r.reduce((s, p, i) => { const q = r[(i+1)%r.length]; return s+p[0]*q[1]-q[0]*p[1]; }, 0) > 0; let best = null;
    r.forEach((p, i) => { const q = r[(i+1)%r.length], L = Math.hypot(q[0]-p[0], q[1]-p[1]); if (L < 2.4) return; const t = [(q[0]-p[0])/L, (q[1]-p[1])/L], n = ccw ? [t[1], -t[0]] : [-t[1], t[0]], want = Math.min(L-.5, Math.max(1.8, b.tags.name.length*.27+.4)), u = Math.max(want/2+.25, Math.min(L-want/2-.25, (x-p[0])*t[0]+(y-p[1])*t[1])), c = [p[0]+t[0]*u, p[1]+t[1]*u], o = [c[0]+n[0]*4, c[1]+n[1]*4];
      const cost = Math.hypot(c[0]-x, c[1]-y)+(buildings.some(h => inside(o[0], o[1], h.ring)) ? 60 : 0); if (!best || cost < best.cost) best = {cost, c, n, w: Math.min(want, 5.5)}; });
    if (!best || best.cost > 60) continue; let z = ground(best.c[0]+best.n[0], best.c[1]+best.n[1])+3.95; while (used.some(q => Math.hypot(q[0]-best.c[0], q[1]-best.c[1]) < (q[3]+best.w)/2 && Math.abs(q[2]-z) < .6)) z += .68; if (z > host.top-.4) continue; used.push([...best.c, z, best.w]);
    const [font, fg, bg] = STYLE[hash(b.tags.brand || b.tags.name)%STYLE.length]; out.push({text: b.tags.name.replace(/\|/g, ' '), style: 'box', font, fg, bg, lit: .5, w: +best.w.toFixed(2), h: .56, at: [best.c[0]+best.n[0]*.14, z, -(best.c[1]+best.n[1]*.14)], n: [best.n[0], 0, -best.n[1]]}); if (out.length >= limit) break;
  }
  return out;
}
