// Vehicles. Cars, SUVs, pickups and vans are modern generic bodies built by car_core.mjs in the proportions and
// colours registered in Monroe County (NY DMV); car3d.js gives them paint, glass, lamps and plates. The bus and
// the plow are simple extruded shapes below. Names are parody; no real makes, models or badges.
import * as THREE from '/vendor/three.module.min.js';
import {TRAFFIC_MIX, bodyFor, BODIES} from '/car_core.mjs';
import {carModel} from '/car3d.js';

const M = {};
const mat = (key, make) => M[key] || (M[key] = make());
const paintMat = c => mat('paint' + c, () => new THREE.MeshStandardMaterial({color: c, roughness: .28, metalness: .45}));
const GLASS = () => mat('glass', () => new THREE.MeshStandardMaterial({color: 0x16202a, roughness: .05, metalness: .6}));
const BLACK = () => mat('black', () => new THREE.MeshStandardMaterial({color: 0x141414, roughness: .85}));
const TYRE = () => mat('tyre', () => new THREE.MeshStandardMaterial({color: 0x1a1a1a, roughness: .95}));
const CHROME = () => mat('chrome', () => new THREE.MeshStandardMaterial({color: 0xd6d9dc, roughness: .2, metalness: .95}));
const HEAD = () => mat('head', () => new THREE.MeshStandardMaterial({color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: .7, roughness: .2}));
const TAIL = () => mat('tail', () => new THREE.MeshStandardMaterial({color: 0xb3121b, emissive: 0x8a0a10, emissiveIntensity: .6, roughness: .3}));

// Side silhouette [z (forward +), y] points, extruded across the width with a bevel.
function body(profile, width, m) {
  const sh = new THREE.Shape(); profile.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
  const g = new THREE.ExtrudeGeometry(sh, {depth: width - .16, bevelEnabled: true, bevelThickness: .08, bevelSize: .06, bevelSegments: 3, curveSegments: 4});
  g.translate(0, 0, -(width - .16) / 2); g.rotateY(-Math.PI / 2); // shape x -> forward (+z), extrusion -> across (x)
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o;
}
function wheel(r, w) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), TYRE()); t.rotation.z = Math.PI / 2; t.castShadow = true; g.add(t);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .62, w + .02, 10), CHROME()); rim.rotation.z = Math.PI / 2; g.add(rim);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(w + .04, r * .9, .06), BLACK()); g.add(hub); const hub2 = hub.clone(); hub2.rotation.x = Math.PI / 2; g.add(hub2);
  return g;
}
function signTexture(lines, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.fillStyle = fg; g.textAlign = 'center'; g.font = 'bold 54px system-ui, sans-serif'; g.fillText(lines[0], 256, 62, 490);
  if (lines[1]) { g.font = '28px system-ui, sans-serif'; g.fillText(lines[1], 256, 106, 490); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Cars: size comes from the body that a kind and variant pick (bodyDims); len/width here are the kind's usual size.
// Bus and plow: {profile, cabin (glass profile), extras(g, paint)}.
export const KINDS = {
  hatch: {name: 'Lilac Hatch', len: 4.33, width: 1.80, wheelR: .32},
  police: {name: 'Patrol Cruiser', len: 4.98, width: 1.99, wheelR: .385, color: 0x16213a},
  sedan: {name: 'Ontario Sedan', len: 4.89, width: 1.84, wheelR: .335},
  suv: {name: 'Seabreeze SUV', len: 4.65, width: 1.86, wheelR: .362},
  pickup: {name: 'Plowmaster 2500', len: 5.89, width: 2.03, wheelR: .415},
  taxi: {name: 'Flower City Cab', len: 4.89, width: 1.84, wheelR: .335, color: 0xf2b61c},
  van: {name: 'Garbage Plate Express', len: 5.98, width: 2.06, wheelR: .355, color: 0xf1ede4},
  plow: {name: 'Lake-Effect Plow', len: 6.6, width: 2.4, wheelR: .55, axles: [1.9, -2.0], color: 0xe2731d,
    profile: [[-3.0, .55], [2.7, .55], [2.75, 1.2], [2.5, 1.5], [1.3, 1.55], [1.2, 1.6], [-3.0, 1.9], [-3.05, 1.0]],
    cabin: [[2.4, 1.55], [2.1, 2.55], [.95, 2.6], [.95, 1.6]],
    extras(g) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(3.2, .9, .2), mat('blade', () => new THREE.MeshStandardMaterial({color: 0xd8d8d8, metalness: .7, roughness: .4}))); blade.position.set(0, .55, 3.55); blade.rotation.y = .25; blade.castShadow = true; g.add(blade);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, .12, .3), mat('amber', () => new THREE.MeshStandardMaterial({color: 0xffa21a, emissive: 0xff8a00, emissiveIntensity: .9}))); bar.position.set(0, 2.7, 1.7); g.add(bar);
    }},
  // City bus (12 m, low floor). Parody livery; doors on the right (curb) side, front and middle.
  bus: {name: 'ROC Transit bus', len: 12.2, width: 2.55, wheelR: .5, axles: [3.9, -3.3], color: 0xf4f2ec,
    profile: [[-6.1, .42], [6.1, .42], [6.12, 1.0], [6.05, 2.9], [5.8, 3.1], [-6.0, 3.1], [-6.12, 2.9], [-6.12, 1.0]],
    cabin: [[6.0, 1.15], [5.95, 2.75], [-5.7, 2.8], [-5.9, 1.2]],
    extras(g) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.58, .32, 12.1), mat('busband', () => new THREE.MeshStandardMaterial({color: 0x1d5fa8, roughness: .5}))); band.position.set(0, .82, 0); g.add(band);
      const t = signTexture(['ROC TRANSIT', 'Running late since 1969.'], '#1d5fa8', '#ffffff');
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .5), new THREE.MeshStandardMaterial({map: t, roughness: .6})); p.position.set(s * 1.29, 3.05 - .32, -1.4); p.rotation.y = s * Math.PI / 2; g.add(p); }
      const dest = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .3), new THREE.MeshStandardMaterial({map: signTexture(['TRANSIT CENTER'], '#111', '#ffb31a'), emissive: 0xffffff, emissiveMap: signTexture(['TRANSIT CENTER'], '#111', '#ffb31a'), emissiveIntensity: .8})); dest.position.set(0, 2.88, 6.13); g.add(dest);
      const doorM = mat('busdoor', () => new THREE.MeshStandardMaterial({color: 0x1a2630, metalness: .3, roughness: .2}));
      for (const z of [4.9, .2]) { const d = new THREE.Mesh(new THREE.BoxGeometry(.04, 2.2, 1.2), doorM); d.position.set(-1.29, 1.55, z); g.add(d); } // local -x is the curb side
    }},
};
export {TRAFFIC_MIX};
const NAMES = {suv3: 'Irondequoit Three-Row', wagon: 'Finger Lakes Wagon', minivan: 'Carpool Lane Minivan', sedanC: 'Park Ave Compact', midpickup: 'Charlotte Pickup'};
export function bodyDims(kind, variant = 0) { const b = BODIES[bodyFor(kind, variant)]; return b ? {len: b.len, width: b.width, wheelR: b.wheelR} : KINDS[kind] || KINDS.sedan; }

// One soft contact mesh per vehicle, independent of wheel rotation.
const contactShapes=new Map();
function grounded(car,key) {
  if(!contactShapes.has(key)){
    const pos=[],rgba=[];
    for(const {position:{x,z}} of car.userData.wheels){
      for(let i=0;i<12;i++){
        pos.push(x,.014,z);rgba.push(0,0,0,.76);
        for(const j of [i,i+1]){
          const a=j*Math.PI/6;
          pos.push(x+.33*Math.cos(a),.014,z+.48*Math.sin(a));rgba.push(0,0,0,0);
        }
      }
    }
    const d=car.userData.dims;
    if(d){ // soft occlusion under the whole body: dark in the middle, gone just past the bumpers
      const X=[-1.12,-.8,0,.8,1.12].map(v=>v*d.width/2),Z=[-1.07,-.86,0,.86,1.07].map(v=>v*d.len/2);
      const dark=(i,j)=>(i===0||i===4||j===0||j===4)?0:.62;
      for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(const [a,b] of [[0,0],[1,1],[1,0],[0,0],[0,1],[1,1]]){pos.push(X[i+a],.012,Z[j+b]);rgba.push(0,0,0,dark(i+a,j+b));}
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
    contactShapes.set(key,geo);
  }
  const shadow=mat('contact',()=>new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  car.add(new THREE.Mesh(contactShapes.get(key),shadow));
  return car;
}
// kind + variant pick the body; opts: {low, parked (lamps off), far (fewer triangles)}.
export function vehicleModel(kindId, color, variant = 0, opts = {}) {
  const k = KINDS[kindId] || KINDS.sedan, name = bodyFor(KINDS[kindId] ? kindId : 'sedan', variant);
  if (name) {
    const car = carModel(name, k.color ?? color, variant, opts);
    car.userData.kind = kindId; car.userData.name = NAMES[name] || k.name; return grounded(car, 'body:' + name);
  }
  const g = new THREE.Group(), paint = paintMat(k.color ?? color);
  g.add(body(k.profile, k.width, paint));
  const cab = body(k.cabin, k.width - .14, GLASS()); g.add(cab);
  // roof skin over the glasshouse (paint), slightly inset
  const top = Math.max(...k.cabin.map(p => p[1])), zs = k.cabin.filter(p => p[1] > top - .05).map(p => p[0]);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(k.width - .2, .06, Math.abs(zs[0] - zs.at(-1)) + .1), paint);
  roof.position.set(0, top + .04, (zs[0] + zs.at(-1)) / 2); roof.castShadow = true; g.add(roof);
  // pillars between door glass
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(k.width - .1, (top - k.cabin[0][1]) * .9, .1), paint); pillar.position.set(0, (top + k.cabin[0][1]) / 2, (k.cabin[0][0] + k.cabin.at(-1)[0]) / 2 - .1); g.add(pillar);
  const front = Math.max(...k.profile.map(p => p[0])), back = Math.min(...k.profile.map(p => p[0]));
  const hl = k.profile.find(p => p[0] === front)[1];
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(.38, .14, .06), HEAD()); h.position.set(s * (k.width / 2 - .3), hl + .05, front + .06); g.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .06), TAIL()); t.position.set(s * (k.width / 2 - .28), hl + .12, back - .06); g.add(t);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .12), paint); mirror.position.set(s * (k.width / 2 + .06), k.cabin[0][1] + .08, k.cabin[0][0] - .25); g.add(mirror);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(k.width * .45, .2, .05), BLACK()); grille.position.set(0, hl - .02, front + .07); g.add(grille);
  for (const z of [front + .1, back - .1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(k.width + .02, .14, .14), z > 0 ? CHROME() : BLACK()); b.position.set(0, k.profile[0][1] + .08, z); g.add(b); }
  const wheels = [];
  for (const z of k.axles) for (const s of [-1, 1]) { const w = wheel(k.wheelR, .26); w.position.set(s * (k.width / 2 - .08), k.wheelR, z); g.add(w); wheels.push(w); }
  k.extras?.(g, paint);
  g.userData.wheels = wheels; g.userData.kind = kindId; g.userData.name = k.name;
  return grounded(g,kindId);
}
