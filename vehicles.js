// Vehicles: original low-poly models with smooth side profiles (extruded silhouettes, bevelled),
// glass, lights, chrome and rims. Names are parody; no real makes, models or badges.
import * as THREE from '/vendor/three.module.min.js';
import {kitCar} from '/car_kit.js';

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

// kind: {name, len, width, wheelR, track, axles [z...], profile, cabin (glass profile), extras(g, paint)}
export const KINDS = {
  hatch: {name: 'Lilac Hatch', len: 4.0, width: 1.78, wheelR: .33, axles: [1.3, -1.25],
    profile: [[-2, .3], [2, .3], [2.05, .62], [1.85, .82], [.9, .9], [-1.9, .92], [-2.02, .7]],
    cabin: [[.85, .9], [.15, 1.42], [-1.55, 1.44], [-1.92, .94]]},
  police: {name: 'Patrol Cruiser', len: 4.9, width: 1.9, wheelR: .35, axles: [1.55, -1.5], color: 0x16213a,
    profile: [[-2.45, .32], [2.45, .32], [2.5, .62], [2.3, .8], [1.1, .88], [-1.65, .9], [-2.4, .86], [-2.48, .62]],
    cabin: [[1.05, .88], [.3, 1.42], [-1.0, 1.44], [-1.65, .9]],
    extras(g) { // procedural fallback light bar (the kit model brings its own)
      const bar = {red: [], blue: []};
      for (const [x, c, k] of [[-.35, 0xff1a1a, 'red'], [.35, 0x1a4dff, 'blue']]) { const m = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: .2}); const o = new THREE.Mesh(new THREE.BoxGeometry(.6, .12, .22), m); o.position.set(x, 1.5, -.3); g.add(o); bar[k].push(m); }
      g.userData.lightbar = bar;
    }},
  sedan: {name: 'Ontario Sedan', len: 4.7, width: 1.82, wheelR: .34, axles: [1.5, -1.45],
    profile: [[-2.35, .32], [2.35, .32], [2.4, .62], [2.2, .8], [1.05, .88], [-1.6, .9], [-2.3, .86], [-2.38, .62]],
    cabin: [[1.0, .88], [.3, 1.4], [-.95, 1.42], [-1.6, .9]]},
  suv: {name: 'Seabreeze SUV', len: 4.8, width: 1.95, wheelR: .4, axles: [1.55, -1.5],
    profile: [[-2.4, .42], [2.4, .42], [2.45, .8], [2.25, 1.02], [1.3, 1.1], [-2.35, 1.12], [-2.42, .8]],
    cabin: [[1.25, 1.1], [.6, 1.78], [-2.2, 1.8], [-2.36, 1.14]]},
  pickup: {name: 'Plowmaster 2500', len: 5.6, width: 2.0, wheelR: .42, axles: [1.85, -1.9],
    profile: [[-2.8, .45], [2.8, .45], [2.85, .85], [2.6, 1.12], [1.25, 1.15], [1.2, 1.15], [-2.75, 1.15], [-2.8, .85]],
    cabin: [[1.2, 1.15], [.55, 1.85], [-.75, 1.87], [-.85, 1.15]],
    extras(g, paint) { // open bed: a dark floor inside the side walls
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, .05, 1.85), BLACK()); bed.position.set(0, 1.12, -1.8); g.add(bed);
    }},
  taxi: {name: 'Flower City Cab', len: 4.7, width: 1.82, wheelR: .34, axles: [1.5, -1.45], color: 0xf2c230,
    profile: [[-2.35, .32], [2.35, .32], [2.4, .62], [2.2, .8], [1.05, .88], [-1.6, .9], [-2.3, .86], [-2.38, .62]],
    cabin: [[1.0, .88], [.3, 1.4], [-.95, 1.42], [-1.6, .9]],
    extras(g) {
      const t = signTexture(['TAXI', 'cash · card · cat'], '#111', '#ffd84a');
      const s = new THREE.Mesh(new THREE.BoxGeometry(.9, .26, .3), [BLACK(), BLACK(), BLACK(), BLACK(), new THREE.MeshStandardMaterial({map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .5}), new THREE.MeshStandardMaterial({map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .5})]);
      s.position.set(0, 1.6, -.3); s.rotation.y = Math.PI / 2; g.add(s);
      const check = new THREE.Mesh(new THREE.BoxGeometry(1.86, .08, 3.4), mat('checker', () => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#111' : '#f2c230'; x.fillRect(i * 4, 0, 4, 4); x.fillStyle = i % 2 ? '#f2c230' : '#111'; x.fillRect(i * 4, 4, 4, 4); } const t2 = new THREE.CanvasTexture(c); t2.magFilter = THREE.NearestFilter; return new THREE.MeshStandardMaterial({map: t2, roughness: .4}); }));
      check.position.set(0, .66, 0); g.add(check);
    }},
  van: {name: 'Garbage Plate Express', len: 5.2, width: 2.0, wheelR: .38, axles: [1.75, -1.7], color: 0xf1ede4,
    profile: [[-2.6, .38], [2.6, .38], [2.65, .8], [2.45, 1.05], [1.6, 1.3], [1.1, 2.2], [-2.55, 2.25], [-2.62, .8]],
    cabin: [[1.62, 1.3], [1.15, 2.0], [.75, 2.0], [.8, 1.3]],
    extras(g) {
      const t = signTexture(['GARBAGE PLATE EXPRESS', 'Hot at 3 AM. Regret by 9.'], '#f1ede4', '#8a1c1c');
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.9, .72), new THREE.MeshStandardMaterial({map: t, roughness: .6})); p.position.set(s * 1.01, 1.55, -.8); p.rotation.y = s * Math.PI / 2; g.add(p); }
    }},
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
export const TRAFFIC_MIX = ['sedan', 'sedan', 'hatch', 'suv', 'suv', 'pickup', 'taxi', 'van', 'sedan', 'hatch'];

// variant picks between the kit models for a kind (car_kit.js) when downloaded; procedural otherwise.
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
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
    contactShapes.set(key,geo);
  }
  const shadow=mat('contact',()=>new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  car.add(new THREE.Mesh(contactShapes.get(key),shadow));
  return car;
}
export function vehicleModel(kindId, color, variant = 0) {
  const k = KINDS[kindId] || KINDS.sedan;
  const kitted = kitCar(KINDS[kindId] ? kindId : 'sedan', k.color ?? color, k, variant);
  if (kitted) {
    if (kindId === 'van') k.extras?.(kitted); // keep the parody livery on the side panels
    if (kindId === 'police' && !kitted.userData.lightbar) k.extras?.(kitted);
    kitted.userData.kind = kindId; kitted.userData.name = k.name; return grounded(kitted,kindId+':'+kitted.userData.kit);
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
