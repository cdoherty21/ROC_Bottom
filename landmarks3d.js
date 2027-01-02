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
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {mergeGeometries} from './vendor/three_addons.js?v=5abae64f22';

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
export function updateCrowns(night) { enamel.light.emissiveIntensity=.15+9*night; enamel.dial.emissiveIntensity=.25+1.3*night; enamel.gold.emissiveIntensity=.45+4*night; enamel.warm.emissiveIntensity=.04+.75*night; GLOW.emissiveIntensity = .9 + 3.4 * night; WARM_GLOW.emissiveIntensity = .15 + 2.2 * night; const dark = Math.max(0, night - .45) / .55; TEAL_RIB.emissiveIntensity = 1.5 * dark; PYR_GLASS.emissiveIntensity = 1.3 * dark; }

// Eastman and Sibley. Estimated detailing on game-map coordinates. Group repeated
// masonry by material, so a thousand bays don't mean a thousand draw calls.
const finishes = {
  ash:0xc1b29a, ivory:0xeadcc3, shadow:0x675846, brick:0xb66b44, buff:0xc59772,
  slate:0x343943, copper:0x508d82, bronze:0x43352b, night:0x182330, sky:0x394e5e,
  warm:0xb18b64, dial:0xffefc8, ink:0x171b23, gold:0xffaf29, steel:0xc3cbd2, light:0xffedbc
};
const enamel = {};
for(const [key,color] of Object.entries(finishes)){
  const metal=['steel','copper','bronze'].includes(key), glass=['night','sky','warm'].includes(key);
  enamel[key]=new THREE.MeshStandardMaterial({color,roughness:metal?.32:glass?.18:.8,
    metalness:metal?.59:glass?.27:0,side:THREE.DoubleSide,
    emissive:({warm:0xffb060,dial:0xffedc3,gold:0xff630b,light:0xffcd78})[key]||0,emissiveIntensity:0});
}
function civicKit(){
  const root=new THREE.Group(), boxes=new Map(), parts=new Map(), obj=new THREE.Object3D();
  const add=(key,geo)=>{
    if(!parts.has(key)) parts.set(key,[]);
    parts.get(key).push(geo.index?geo.toNonIndexed():geo);
  };
  function box(k,x,h,z,w,H,d,angle=0,roll=0){
    if(!(w>0 && H>0 && d>0)) return;
    obj.position.set(x,h,z); obj.scale.set(w,H,d); obj.rotation.set(0,angle,roll,'YXZ'); obj.updateMatrix();
    if(!boxes.has(k))boxes.set(k,[]);
    boxes.get(k).push(obj.matrix.clone());
  }
  function wall(x,z,a){
    const c=Math.cos(a),s=Math.sin(a);
    return (k,u,y,out,w,h,d,r=0)=>box(k,x+c*u+s*out,y,z-s*u+c*out,w,h,d,a,r);
  }
  function rod(k,p,q,r,n=8){
    const v=q.clone().sub(p), m=p.clone().lerp(q,.5);
    const g=new THREE.CylinderGeometry(r,r,v.length(),n,1,true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));
    add(k,g.translate(m.x,m.y,m.z));
  }
  const drum=(k,y,r,R,h,n=32)=>add(k,new THREE.CylinderGeometry(R,r,h,n).translate(0,y,0));
  function finish(){
    for(const [key,ms] of boxes){
      const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),enamel[key],ms.length);
      ms.forEach((m,i)=>mesh.setMatrixAt(i,m)); mesh.computeBoundingSphere();root.add(mesh);
    }
    for(const [key,geos] of parts)root.add(new THREE.Mesh(mergeGeometries(geos),enamel[key]));
    for(const m of root.children)m.castShadow=m.receiveShadow=true;
    return root;
  }
  return {box,wall,rod,drum,add,finish};
}

const lettering={
 K:['04 00','24 02 20'], O:['01 03 14 23 21 10 01'], D:['00 04 14 23 21 10 00'],
 A:['00 14 20','02 22'], S:['24 04 02 22 20 00'], I:['04 24','14 10','00 20'],
 B:['00 04 14 23 12 02','12 21 10 00'], L:['04 00 20'], E:['24 04 00 20','02 22'],Y:['04 12 24','12 10']
};
function letters(face,text,x,y,out,size,spacing){
  [...text].forEach((ch,i)=>{
    const center=x+(i-(text.length-1)/2)*spacing;
    for(const stroke of lettering[ch]){
      const pts=stroke.split(' ').map(p=>[(+p[0]-1)*size*.31,(+p[1]-2)*size*.25]);
      for(let j=1;j<pts.length;j++){
        const [a,b]=pts[j-1],[c,d]=pts[j];
        face('gold',center+(a+c)/2,y+(b+d)/2,out,Math.hypot(c-a,d-b)+size*.08,size*.12,size*.09,Math.atan2(d-b,c-a));
      }
    }
  });
}

// Projecting front piers, split sashes, lintels, recessed shop bands and dentils.
function elevation(face,L,lo,hi,rows,n,mat,detail=true,store=false){
  const bw=L/n, fh=(hi-lo)/rows, stone=mat==='ash';
  face(mat,L/2,(lo+hi)/2,-.45,L,hi-lo,.9);
  for(let i=0;i<n;i++){
    const x=(i+.5)*bw, w=bw*(stone?.72:.78);
    face(mat,i*bw+bw*.05,(hi+lo)/2,.15,bw*.1,hi-lo,.32);
    for(let j=0;j<rows;j++){
      const y=lo+(j+.51)*fh, h=fh*(j===0&&store?.73:.64);
      const seed=Math.imul(i+1,72347)^Math.imul(j+3,53471)^Math.round(100*L);
      const lit=(Math.imul(seed^(seed>>>7),0x9e3779b1)>>>0)<0x2d000000;
      face(lit?'warm':(i*3+j)%5?'night':'sky',x,y,.03,w,h,.08);
      if(!detail)continue;
      face('ivory',x,y-h/2-.06,.17,w+.28,.15,.38);
      face('shadow',x,y+h/2+.06,.14,w+.23,.14,.31);
      face(stone?'bronze':'ash',x,y+h*.2,.115,w,.075,.12);
      const split=mat==='buff'?[0]:[-.245,.245];
      for(const f of split)face(stone?'bronze':'ivory',x+w*f,y,.118,.1,h,.14);
      if(!j && store) {
        face('ivory',i*bw+.27,y,.27,.6,fh,.58);
        face('bronze',x,y-h*.39,.15,w,.22,.2);
      }
    }
    if(detail) for(let t=0;t<5;t++)face('ivory',(i+(t+.5)/5)*bw,hi-.57,.32,.24,.34,.47);
  }
  for(const [off,d,h] of [[-.68,.4,.13],[-.29,.6,.25],[0,.85,.18]])
    face(stone?'ivory':off===0?'copper':'buff',L/2,hi+off,d*.4,L+.35,h,d);
  if(store)face('ash',L/2,lo+fh,.26,L,.48,.7);
}
function shell(k,ring,lo,hi,rows,mat,width,store,detail=true,omit=[]){
  const shape=new THREE.Shape(ring.map(([x,y])=>new THREE.Vector2(x,y)));
  k.add('slate',new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,hi,0));
  ring.forEach(([x,y],i)=>{
    const [X,Y]=ring[(i+1)%ring.length],L=Math.hypot(X-x,Y-y);
    if(L<.01||(typeof omit==='function'?omit([x,y],[X,Y]):omit.includes(i)))return;
    const f=k.wall(x,-y,Math.atan2(Y-y,X-x));
    if(L<3)f(mat,L/2,(hi+lo)/2,-.15,L,hi-lo,.3);
    else elevation(f,L,lo,hi,rows,Math.max(1,Math.round(L/width)),mat,detail,store);
    if(store)f('shadow',L/2,lo-2,-.12,L,4,.3);
  });
}
// Outline of the wing with extra corners where a wall runs along a side of the rectangle [x0,y0,x1,y1] and passes its corners.
const RECT_GAP=1.6;
function splitAt(ring,[x0,y0,x1,y1]){
  return ring.flatMap((p,i)=>{
    const q=ring[(i+1)%ring.length],L2=(q[0]-p[0])**2+(q[1]-p[1])**2,cuts=[];
    for(const c of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]]){
      const t=((c[0]-p[0])*(q[0]-p[0])+(c[1]-p[1])*(q[1]-p[1]))/(L2||1);
      if(t>.02 && t<.98 && Math.hypot(p[0]+(q[0]-p[0])*t-c[0],p[1]+(q[1]-p[1])*t-c[1])<RECT_GAP)cuts.push(t);
    }
    return [p,...cuts.sort((a,b)=>a-b).map(t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])];
  });
}
function onRect([ax,ay],[bx,by],[x0,y0,x1,y1]){
  const near=(u,v)=>Math.abs(u-v)<RECT_GAP, inX=Math.min(ax,bx)>x0-RECT_GAP && Math.max(ax,bx)<x1+RECT_GAP, inY=Math.min(ay,by)>y0-RECT_GAP && Math.max(ay,by)<y1+RECT_GAP;
  return inX && ((near(ay,y0)&&near(by,y0))||(near(ay,y1)&&near(by,y1))) || inY && ((near(ax,x0)&&near(bx,x0))||(near(ax,x1)&&near(bx,x1)));
}
export function eastmanHQ(outline){
  const k=civicKit(),x=-1942.096,y=864.29,a=.7455,c=Math.cos(a),s=Math.sin(a);
  const local=open(outline).map(([X,Y])=>[(X-x)*c+(Y-y)*s,(Y-y)*c-(X-x)*s]);
  // The headquarters footprint includes the entire connected State Street wing.
  // The tower stands on its corner: leave the wing wall out wherever the tower's own base wall takes its place.
  const cx=19.45,cz=-17.5,base=[cx-19.45,-cz-17.5,cx+19.45,-cz+17.5];
  shell(k,splitAt(local,base),0,26,7,'ash',4.3,true,false,(p,q)=>onRect(p,q,base));
  function tier(w,d,h,H,n,bays){
    shell(k,[[cx-w/2,-cz-d/2],[cx+w/2,-cz-d/2],[cx+w/2,-cz+d/2],[cx-w/2,-cz+d/2]],h,H,n,'ash',w/bays,h===0);
  }
  tier(38.9,35,0,26,6,10);tier(37,33,26,67,10,10);tier(35,31,67,79,3,9);
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2,r=j%2?17.5:15.5,w=j%2?31:35;
    const f=k.wall(cx+Math.sin(a)*r,cz+Math.cos(a)*r,a);
    for(let i=-4;i<=4;i++){
      const u=i*w/9;
      f('ivory',u,79.7,0,.56,2.3,.61);
      f('ash',u,81,0,.34,.5,.38);
      f('bronze',u,81.9,-1,.105,4,.15);
    }
    f('bronze',0,80.6,-1,w-.9,.16,.2);
    letters(f,'KODAK',0,82.45,-.8,2.85,5.12);
  }
  const cap=(key,y,b,t,h,scale=1,n=4)=>k.add(key,new THREE.CylinderGeometry(t*Math.SQRT1_2,b*Math.SQRT1_2,h,n,1,false,Math.PI/4).scale(1,1,scale).translate(cx,y,cz));
  cap('slate',84,34,12,10,.88);
  for(let i=-5;i<=5;i++) for(const side of [-1,1]){
    k.rod('bronze',new THREE.Vector3(cx+i*3.2,79,cz+side*15),new THREE.Vector3(cx+i*1.1,89,cz+side*5.35),.065);
  }
  cap('ash',90,9,9,3);cap('slate',91.6,10,10,.42);cap('shadow',95,6.4,6.4,6.6);
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2,f=k.wall(cx+3.21*Math.sin(a),cz+3.21*Math.cos(a),a);
    for(const u of [-2.8,-1.85,1.85,2.8])f('ash',u,95,.1,.46,6.7,.48);
    f('gold',0,96,.09,1.2,2.7,.13);
  }
  cap('ash',98,7.6,7.6,.55);cap('slate',101,7.4,.55,5.8);cap('steel',107.6,.41,.13,8,1,12);
  // Bronze entry canopy and recessed glazed transom on State Street.
  const door=k.wall(cx,0,0);
  door('bronze',0,2.5,.51,10,5,.4);
  for(let i=-2;i<=2;i++){
    door('sky',i*1.8,2,.74,1.65,3.8,.12);
    door('gold',i*1.8+.59,1.3,.86,.07,.75,.12);
    door('ash',i*1.8,5.72,.32,.55,1.8,.75);
  }
  door('slate',0,4.55,1.34,11,.41,3);
  door('gold',0,4.53,2.87,11,.075,.05);
  for(const u of [-6,6])door('ivory',u,3.1,.46,.85,6.2,.91);
  for(const [u,v] of [[20,74],[87,66],[82,30]]){
    k.box('shadow',u,27,-v,13,2,7);
    for(let i=-3;i<=3;i++)k.box('ash',u+i*1.8,28,-v,1.6,.22,6.7);
  }
  const g=k.finish();g.position.set(x,0,-y);g.rotation.y=a;return g;
}

export function sibleySquare(wing,tower,wingH=25,height=51){
  const k=civicKit();
  // Stop the buff panels at the corner where the taller block reaches Main.
  const omit=[];
  wing.forEach(([x,y],i)=>{
    const [u,v]=wing[(i+1)%wing.length];
    if(tower.some(([a,b],j)=>Math.hypot(x-a,y-b)<.25 && Math.hypot(u-tower[(j+1)%tower.length][0],v-tower[(j+1)%tower.length][1])<.25))omit.push(i);
  });
  shell(k,wing,0,wingH,6,'buff',4.9,true,true,omit);
  shell(k,tower,0,height,12,'brick',4.9,true);
  for(const [x,y] of [[-808,540],[-798,543],[-789,573]]){
    k.box('shadow',x,wingH+1,-y,7,2,5,.245);
    k.box('ash',x,wingH+2,-y,7.4,.22,5.4,.245);
  }
  const f=k.wall(-792,-516,.245);
  f('bronze',0,3.68,1,15,.9,2.5);
  f('copper',0,4.17,1,15.3,.14,2.65);
  letters(f,'SIBLEY',0,3.7,2.34,.62,1.18);
  for(let i=-3;i<=3;i++)f('bronze',i*1.72,1.56,.49,.12,3.1,.25);
  k.box('brick',-746,height+1.5,-572,15,3,16,.245);
  k.box('slate',-746,height+3,-572,15.5,.25,16.5,.245);
  return k.finish();
}

export function sibleyClock(){
  const k=civicKit();
  k.box('brick',0,2,0,10.5,8,10.5);
  k.box('brick',0,11.55,0,8,11.1,8);
  for(const [y,w,h] of [[5.7,11,.6],[6.2,9,.32],[16.9,8.6,.35],[17.38,9,.52]])
    k.box('ivory',0,y,0,w,h,w);
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2,f=k.wall(0,0,a);
    for(const side of [-1,1]){
      f('ivory',3.58*side,11.55,4,.54,10.7,.45);
      f('copper',2.38*side,10.28,4,.22,7.8,.42);
      f('ash',4.75*side,2.8,5.27,.56,5.6,.3);
      for(let r=0;r<12;r++)f('ash',3.57*side,6.7+r*.85,4.15,.73,.31,.22);
    }
    f('night',0,9.86,4.01,3.95,6.6,.08);
    for(let i=-2;i<=2;i++)f('ash',i*.75,9.6,4.11,.23,6,.23);
    f('night',0,2.1,5.26,3.2,3,.12);
    for(let i=0;i<=16;i++){
      const t=i*Math.PI/16;
      f('ivory',Math.cos(t)*1.7,3.5+Math.sin(t)*1.7,5.33,.38,.38,.44,t);
    }
    const front=(d,y)=>new THREE.Vector3(Math.sin(a)*d,y,Math.cos(a)*d);
    for(const [d,r,mat] of [[4.14,2.49,'ash'],[4.22,2.22,'copper'],[4.29,2,'ink'],[4.37,1.83,'dial']]){
      k.rod(mat,front(d-.12,13.85),front(d,13.85),r,48);
      k.add(mat,new THREE.CircleGeometry(r,48).rotateY(a).translate(...front(d,13.85).toArray()));
    }
    for(let i=0;i<60;i++){
      const t=i*Math.PI/30;
      f('ink',1.6*Math.cos(t),13.85+1.6*Math.sin(t),4.4,i%5?.1:.39,i%5?.045:.13,.05,t);
    }
    for(const [t,l] of [[.53,1.39],[2.52,1.11]])f('ink',l*.5*Math.cos(t),13.85+l*.5*Math.sin(t),4.47,l,.16,.1,t);
    f('gold',0,13.85,4.54,.22,.22,.1);
    f('night',0,18.7,3.11,2.2,1.36,.16);
  }
  k.box('brick',0,18.65,0,6.2,2.1,6.2);
  k.drum('copper',19.87,4.65,4.65,.51);
  const curve=[];
  for(let i=0;i<=16;i++){
    const t=i*Math.PI/32;
    curve.push(new THREE.Vector2(4.28*Math.cos(t),20+4.75*Math.sin(t)));
  }
  k.add('copper',new THREE.LatheGeometry(curve,48));
  for(let j=0;j<12;j++){
    const t=j*Math.PI/6;
    const pts=curve.map(p=>new THREE.Vector3(p.x*Math.cos(t),p.y,p.x*Math.sin(t)));
    k.add('bronze',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),18,.065,5));
  }
  k.drum('bronze',25,.68,.6,1.2);k.drum('copper',26,.88,.06,1.1);
  k.drum('gold',27,.1,.04,1.5);
  return k.finish();
}
export function plazaMast(p,low=false){
  const k=civicKit(),h=p.height||58,r=p.radius||10.5,n=low?24:p.cables||48;
  k.drum('ash',.22,1.82,1.76,.44);k.drum('shadow',.62,1.48,1.26,.4);
  k.drum('steel',h/2,.53,.095,h); k.drum('gold',h+.19,.135,.015,.38);
  for(let i=1;i<=9;i++){
    const radius=.56-.044*i;
    k.drum('steel',i*h/10,radius,radius,.13);
  }
  for(const [radius,y,depth,key] of [[r,.21,.205,'ash'],[r,.46,.063,'steel'],[1.63,.47,.06,'bronze']])
    k.add(key,new THREE.TorusGeometry(radius,depth,8,96).rotateX(Math.PI/2).translate(0,y,0));
  const bulb=new THREE.OctahedronGeometry(.085);
  for(let i=0;i<n;i++){
    const t=i*2*Math.PI/n;
    const point=u=>{
      const distance=.18+(r-.18)*u;
      return new THREE.Vector3(distance*Math.sin(t),.51+(h-2.1)*(1-u)*(1-.58*u),distance*Math.cos(t));
    };
    const seg=low?4:12;
    for(let j=0;j<seg;j++)k.rod('steel',point(j/seg),point((j+1)/seg),low?.033:.021,4);
    const pin=point(1);
    k.box('bronze',pin.x,.52,pin.z,.18,.28,.22,t);
    const count=low?22:62;
    for(let j=1;j<count;j++){
      const q=point((j+(i%2)*.44)/count);
      k.add('light',bulb.clone().translate(q.x,q.y,q.z));
    }
  }
  const g=k.finish();
  for(const mesh of g.children)if(mesh.material===enamel.light)mesh.castShadow=false;
  return g;
}
