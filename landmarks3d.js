// Rooftop shapes of downtown Rochester landmarks, modelled by eye from the owner's reference photos
// (December 8, 2026; photos kept local, see docs/REFERENCE_PHOTOS.md). Original geometry, NOT surveyed:
// sizes and positions are estimates fitted to each building's mapped outline and measured height.
//
// makeCrown(kind, ring, top, groundY) -> THREE.Group in world space, or null.
//   kind  'wings' (Times Square Building's Wings of Progress), 'drum' (First Federal Plaza's round top),
//         'flare' (The Metropolitan's white ribs curving outward at the top, teal at night), 'pyramid'
//         (Legacy Tower / Bausch & Lomb Place's glass pyramid), 'crown_lights' (Xerox Tower's lit
//         crown), 'battlements' (Main Street Armory's crenellated parapet and corner turrets)
//   ring  outline of the building's highest part, game metres [[x, y], ...] (x east, y north)
//   top   roof height (metres, world)
// updateCrowns(night) brightens the lit crowns after dark.
import * as THREE from '/vendor/three.module.min.js';
import {mergeGeometries} from '/vendor/three_addons.js';

const V = (x, y, h) => new THREE.Vector3(x, h, -y);
const ALUMINIUM = new THREE.MeshStandardMaterial({color: 0x9aa0a5, metalness: .8, roughness: .38, side: THREE.DoubleSide});
const WHITE_RIB = new THREE.MeshStandardMaterial({color: 0xeeeeea, roughness: .55});
const CREAM = new THREE.MeshStandardMaterial({color: 0xdcd3bd, roughness: .7});
const BRONZE_GLASS = new THREE.MeshStandardMaterial({color: 0x3a2f28, metalness: .6, roughness: .22});
const GLOW = new THREE.MeshStandardMaterial({color: 0x1a0d10, emissive: 0xff3b62, emissiveIntensity: .4, roughness: .6});
const WARM_GLOW = new THREE.MeshStandardMaterial({color: 0x2a2418, emissive: 0xffd58a, emissiveIntensity: .2, roughness: .6});
const TEAL_RIB = new THREE.MeshStandardMaterial({color: 0xeeeeea, roughness: .55, emissive: 0x27e0cf, emissiveIntensity: 0});
const PYR_GLASS = new THREE.MeshStandardMaterial({color: 0x4a5866, metalness: .5, roughness: .16, emissive: 0xe77be0, emissiveIntensity: 0, side: THREE.DoubleSide});
const BRICK = new THREE.MeshStandardMaterial({color: 0x9a5236, roughness: .9});
const STONE_CAP = new THREE.MeshStandardMaterial({color: 0xcdbf9f, roughness: .85});

function centroid(ring) { let x = 0, y = 0; for (const p of ring) { x += p[0]; y += p[1]; } return [x / ring.length, y / ring.length]; }
function open(ring) { const r = ring.slice(); if (r.length > 1 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1]) r.pop(); return r; }
// Main axis of the outline (longest edge direction) and half sizes along it and across it.
function frame(ring) {
  let best = 0, ang = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const [cx, cy] = centroid(ring), c = Math.cos(ang), s = Math.sin(ang); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, y] of ring) { const u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  return {cx: cx + c * (u0 + u1) / 2 - s * (v0 + v1) / 2, cy: cy + s * (u0 + u1) / 2 + c * (v0 + v1) / 2, ang, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2};
}
// A box between two points along a wall (used for ribs, merlons).
function slab(a, b, w, d, out = [0, 0]) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length(), g = new THREE.BoxGeometry(w, len, d);
  g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate(a.x, a.y, a.z); return g;
}

// Wings of Progress: four tall aluminium wings, two facing each way along the building's axis, leaning out.
function wings(ring, top) {
  const f = frame(ring), g = new THREE.Group(), s = new THREE.Shape();
  // Wing profile (metres): narrow root, widest about a third of the way up, curving to a point ~13 m up.
  s.moveTo(-.6, 0); s.bezierCurveTo(-2.6, 3.5, -2.4, 8, -.2, 13); s.bezierCurveTo(.6, 9, 1.2, 4, .6, 0); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {depth: .35, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 1, curveSegments: 10});
  geo.translate(0, 0, -.175);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(Math.min(7, f.hu * 1.2), 3, Math.min(7, f.hv * 1.2)), CREAM); shaft.position.y = 1.5; g.add(shaft);
  for (const [du, dv, flip] of [[-1.3, -1.3, 1], [1.3, -1.3, -1], [-1.3, 1.3, 1], [1.3, 1.3, -1]]) {
    const w = new THREE.Mesh(geo, ALUMINIUM); w.position.set(du, 2.8, dv);
    w.rotation.y = dv < 0 ? Math.PI / 2 : -Math.PI / 2; w.rotation.z = flip * .1; w.scale.x = flip; w.castShadow = true; g.add(w);
  }
  const spike = new THREE.Mesh(new THREE.ConeGeometry(.25, 9, 6), ALUMINIUM); spike.position.y = 2.8 + 4.5; g.add(spike);
  g.position.copy(V(f.cx, f.cy, top)); g.rotation.y = f.ang; return g;
}

// First Federal Plaza: a round drum (former revolving restaurant) overhanging the square tower.
function drum(ring, top) {
  const f = frame(ring), R = Math.max(f.hu, f.hv) * 1.08, g = new THREE.Group();
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(R * .96, R * .9, 1.2, 48), CREAM, .6);                    // underside lip
  add(new THREE.CylinderGeometry(R, R, 3.6, 48, 1, true), BRONZE_GLASS, 3);               // glazed restaurant band
  add(new THREE.CylinderGeometry(R * .99, R * .99, .5, 48), WARM_GLOW, 2.2);              // lit band seen at dusk
  add(new THREE.CylinderGeometry(R * 1.02, R * 1.02, 1.6, 48), CREAM, 5.6);               // cream fascia ring
  add(new THREE.CylinderGeometry(R * .6, R * .98, 1.4, 48), new THREE.MeshStandardMaterial({color: 0x6f6a63, roughness: .8}), 7.1);
  add(new THREE.CylinderGeometry(.08, .08, 6, 6), ALUMINIUM, 10.8);                       // mast
  g.position.copy(V(f.cx, f.cy, top)); return g;
}

// Legacy Tower: white vertical ribs on every face that curve outward over the top storeys.
function flare(ring, top, rise = 22, reach = 2.4, every = 1.7) {
  const parts = [], r = open(ring);
  const [cx, cy] = centroid(r);
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3) continue;
    let nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; } // outward
    const n = Math.max(1, Math.round(L / every));
    for (let k = 0; k <= n; k++) {
      const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; let prev = null;
      for (let j = 0; j <= 5; j++) {
        const t = j / 5, o = .25 + reach * t * t, p = V(x + nx * o, y + ny * o, top - rise + rise * t + (j === 5 ? 1.2 : 0));
        if (prev) parts.push(slab(prev, p, .42, .7)); prev = p;
      }
    }
  }
  if (!parts.length) return null;
  const m = new THREE.Mesh(mergeGeometries(parts), TEAL_RIB); m.castShadow = true; m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}

// Legacy Tower (former Bausch & Lomb Place): a hipped glass pyramid over the top floor, a stone band and a
// finial; washed pink-violet after dark in the photos.
function pyramid(ring, top) {
  const f = frame(ring), g = new THREE.Group(), hu = f.hu * .98, hv = f.hv * .98, h = Math.min(hu, hv) * 1.15;
  const band = new THREE.Mesh(new THREE.BoxGeometry(hu * 2 + .4, 1.2, hv * 2 + .4), STONE_CAP); band.position.y = .6; g.add(band);
  const geo = new THREE.ConeGeometry(Math.SQRT2, 1, 4, 1); geo.rotateY(Math.PI / 4); geo.translate(0, .5, 0); geo.scale(hu, h, hv); geo.computeVertexNormals();
  const pyr = new THREE.Mesh(geo, PYR_GLASS); pyr.position.y = 1.2; pyr.castShadow = true; g.add(pyr);
  // Ribs down the four hips catch the light like the mullions in the photos.
  for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(new THREE.Mesh(slab(new THREE.Vector3(su * hu, 1.2, sv * hv), new THREE.Vector3(0, 1.2 + h, 0), .3, .3), ALUMINIUM));
  const fin = new THREE.Mesh(new THREE.ConeGeometry(.22, 7, 6), ALUMINIUM); fin.position.y = 1.2 + h + 3.5; g.add(fin);
  g.position.copy(V(f.cx, f.cy, top)); g.rotation.y = f.ang; return g;
}

// Xerox Tower: a lit band around the crown (pink-red after dark in the photos).
function crownLights(ring, top) {
  const r = open(ring), [cx, cy] = centroid(r);
  // Horizontal strips: build as thin boxes along each edge.
  // Two lit bands under the roofline (the red crown seen across the skyline at night).
  const strips = [];
  for (const [h, z] of [[1.6, top - 1.1], [.9, top - 3.6]]) r.forEach((a, i) => { const b = r[(i + 1) % r.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1) return;
    const g = new THREE.BoxGeometry(len + .3, h, .3);
    g.rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = m[0] - cx, dy = m[1] - cy, L = Math.hypot(dx, dy) || 1;
    g.translate(m[0] + dx / L * .25, z, -(m[1] + dy / L * .25)); strips.push(g); });
  const m = new THREE.Mesh(mergeGeometries(strips), GLOW), g = new THREE.Group(); g.add(m);
  for (const p of r) { const beacon = new THREE.Mesh(new THREE.SphereGeometry(.35, 8, 6), GLOW); beacon.position.copy(V(p[0], p[1], top + .6)); g.add(beacon); }
  return g;
}

// Main Street Armory: crenellated brick parapet with stone caps and taller square corner turrets.
function battlements(ring, top) {
  const parts = [], caps = [], r = open(ring), up = 1.1, gap = 2.1;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    parts.push(slab(V(a[0], a[1], top), V(a[0], a[1], top + .9), .5, .5)); // corner pier
    for (let t = gap / 2; t < L - .5; t += gap) {
      const x = a[0] + ux * t, y = a[1] + uy * t, m = new THREE.BoxGeometry(1.1, up, .55);
      m.rotateY(Math.atan2(uy, ux)); m.translate(x, top + .9 + up / 2, -y); parts.push(m);
      const c = new THREE.BoxGeometry(1.25, .14, .7); c.rotateY(Math.atan2(uy, ux)); c.translate(x, top + .9 + up + .07, -y); caps.push(c);
    }
    const wall = new THREE.BoxGeometry(L, .9, .5); wall.rotateY(Math.atan2(uy, ux)); wall.translate((a[0] + b[0]) / 2, top + .45, -(a[1] + b[1]) / 2); parts.push(wall);
  }
  const g = new THREE.Group();
  if (parts.length) { const m = new THREE.Mesh(mergeGeometries(parts), BRICK); m.castShadow = m.receiveShadow = true; g.add(m); }
  if (caps.length) g.add(new THREE.Mesh(mergeGeometries(caps), STONE_CAP));
  // Corner turrets at the four outermost corners of the outline.
  const f = frame(r), c = Math.cos(f.ang), s = Math.sin(f.ang);
  for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const u = su * (f.hu - 1.6), v = sv * (f.hv - 1.6), x = f.cx + u * c - v * s, y = f.cy + u * s + v * c;
    const t = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.5, 3.4), BRICK); t.position.copy(V(x, y, top + 2.25)); t.rotation.y = f.ang; t.castShadow = true; g.add(t);
    for (const [du, dv] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3], [0, -1.3], [0, 1.3], [-1.3, 0], [1.3, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(.8, 1, .8), BRICK); const xx = x + du * c - dv * s, yy = y + du * s + dv * c; m.position.copy(V(xx, yy, top + 5)); m.rotation.y = f.ang; g.add(m);
    }
  }
  return g;
}

// Monroe County Savings Bank, photographed from Main and Franklin in April 2025.
// Estimate the roof pitch and lantern height from the street silhouette.
function savingsBank(ring,top) {
  const g=new THREE.Group(), batches=new Map();
  const place=(geo,material,x,y,h,angle=0)=>{
    if (!batches.has(material)) batches.set(material,[]);
    geo.rotateY(angle); geo.translate(x,h,-y); batches.get(material).push(geo.index ? geo.toNonIndexed() : geo.clone());
    geo.dispose();
  };
  const center=centroid(ring), ridge=ring.map(p=>p.map((v,i)=>v*.62+center[i]*.38));
  const faces=[];
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length,a=ring[i],b=ring[j];
    const A=V(...a,top),B=V(...b,top),C=V(...ridge[j],top+2.6),D=V(...ridge[i],top+2.6);
    faces.push(A,B,C,C,D,A,D,C,V(...center,top+2.6));
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]), angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const at=(geo,mat,t,z,inset=0)=>place(geo,mat,a[0]+dx*t-dy*inset,a[1]+dy*t+dx*inset,top+z,angle);
    if (Math.hypot((a[0]+b[0])/2+660.74,(a[1]+b[1])/2-551.9)<1.1 && L<6){
      const section=new THREE.Shape();
      section.moveTo(-L/2-.3,0); section.lineTo(0,2.55); section.lineTo(L/2+.3,0); section.closePath();
      const geo=new THREE.ExtrudeGeometry(section,{depth:3,bevelEnabled:false});
      geo.translate(0,0,-2.8); at(geo,BRICK,L/2,0);
      at(new THREE.CylinderGeometry(.39,.39,.21,18).rotateX(Math.PI/2),CREAM,L/2,.94,-.25);
      for (const sign of [-1,1]) {
        const half=L/2+.4;
        at(new THREE.BoxGeometry(Math.hypot(half,2.6),.2,3.3).rotateZ(-sign*Math.atan2(2.6,half)),CREAM,L/2+sign*half/2,1.3,1.13);
      }
    } else if (L>8 && (dx>0 || dy<0)) {
      const n=Math.round(L/3.5);
      for (let k=0;k<n;k++) {
        const t=L*(k+.5)/n;
        at(new THREE.BoxGeometry(1.35,1.6,2),CREAM,t,1.1,1.85);
        at(new THREE.BoxGeometry(.82,.97,.09),BRONZE_GLASS,t,1.18,.83);
        at(new THREE.ConeGeometry(1.14,.72,4).rotateY(Math.PI/4),CREAM,t,2.25,1.56);
      }
    }
  }
  const roof=new THREE.BufferGeometry().setFromPoints(faces);roof.computeVertexNormals();
  const m=new THREE.Mesh(roof,ALUMINIUM);m.castShadow=m.receiveShadow=true;g.add(m);
  const x=-662,y=557;
  for(const [h,r1,r2,z,mat] of [[1.15,1.65,1.65,3,CREAM],[.23,1.88,1.88,3.65,STONE_CAP],
      [1.8,1.17,1.17,4.64,CREAM],[.18,1.39,1.39,5.61,CREAM],[.98,.16,1.4,6.16,ALUMINIUM],[1.2,.045,.1,7.18,BRONZE_GLASS]]) {
    place(new THREE.CylinderGeometry(r1,r2,h,12),mat,x,y,top+z);
  }
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    place(new THREE.BoxGeometry(.42,1.16,.12),BRONZE_GLASS,x+1.16*Math.sin(angle),y-1.16*Math.cos(angle),top+4.62,angle);
  }
  for(const [mat,parts] of batches){
    const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
    mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
    parts.forEach(p=>p.dispose());
  }
  return g;
}

const MAKERS = {savingsBank, wings, drum, flare, pyramid, crown_lights: crownLights, battlements};
export function makeCrown(kind, ring, top) {
  const r = open(ring || []); if (r.length < 3 || !Number.isFinite(top) || !MAKERS[kind]) return null;
  const g = MAKERS[kind](r, top); if (g) g.userData.crown = kind; return g;
}
export function updateCrowns(night) { GLOW.emissiveIntensity = .9 + 3.4 * night; WARM_GLOW.emissiveIntensity = .15 + 2.2 * night; const dark = Math.max(0, night - .45) / .55; TEAL_RIB.emissiveIntensity = 1.5 * dark; PYR_GLASS.emissiveIntensity = 1.3 * dark; }
