// 3D street trees: a few branching archetypes (tapered trunk, main limbs, twigs) with leaf clusters at the
// limb ends. Each archetype is one merged wood geometry and one merged leaf geometry, normalised to
// height 1 with natural proportions, then instanced per tree (scaled to the LiDAR height).
// Leaf normals point outward from the crown centre so the canopy shades as a volume, and inner leaves
// are darker (vertex colour), which reads as depth. Shapes are generic deciduous trees (maple / honey
// locust / linden silhouettes); species are unknown.
import * as THREE from '/vendor/three.module.min.js';
import {mergeGeometries} from '/vendor/three_addons.js';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917), (s >>>= 0) / 4294967296)); }

// Bark UVs: u goes twice around, v runs along the limb in tree-height units (x12, about one bark-texture
// repeat per 1.3 m on a 15 m tree), so the photo bark is neither stretched nor missing.
function limb(a, b, r0, r1, sides = 6, v0 = 0) {
  const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true); g.translate(0, len / 2, 0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, v0 + (1 - uv.getY(i)) * len * 12);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())); g.translate(a.x, a.y, a.z);
  return g;
}

// One archetype. shape: 'round' (maple), 'vase' (elm / zelkova), 'oval' (linden / pear).
function archetype(seed, shape) {
  const r = rng(seed), wood = [], leaves = [], tips = [];
  const trunkTop = shape === 'vase' ? .32 : .4, top = new THREE.Vector3((r() - .5) * .04, trunkTop, (r() - .5) * .04);
  // Trunk ~0.65 m across at the base of a 20 m tree: a root flare, then three segments with a gentle bend.
  const lean = new THREE.Vector3((r() - .5) * .03, 0, (r() - .5) * .03), at = f => new THREE.Vector3(0, trunkTop * f, 0).addScaledVector(lean, Math.sin(f * Math.PI * .8)).lerp(top, f * f);
  const ring = [0, .04, .38, .72, 1].map(at), rad = [.026, .017, .0155, .0135, .012];
  for (let i = 0; i < 4; i++) wood.push(limb(ring[i], ring[i + 1], rad[i], rad[i + 1], 10, ring[i].y * 12));
  const limbs = 4 + Math.floor(r() * 3);
  for (let i = 0; i < limbs; i++) {
    const ang = i / limbs * Math.PI * 2 + r() * .6, spread = shape === 'vase' ? .75 : shape === 'oval' ? .45 : .65;
    const up = shape === 'vase' ? .5 : .38 + r() * .2;
    const mid = top.clone().add(new THREE.Vector3(Math.cos(ang) * spread * .5, up * .55, Math.sin(ang) * spread * .5));
    const end = top.clone().add(new THREE.Vector3(Math.cos(ang) * spread, up + .1 + r() * .12, Math.sin(ang) * spread));
    wood.push(limb(top, mid, .016, .011), limb(mid, end, .011, .005, 5));
    tips.push(end, mid.clone().lerp(end, .5));
    for (let k = 0; k < 2; k++) { // twigs
      const a2 = ang + (r() - .5) * 1.6, t = mid.clone().lerp(end, .3 + r() * .4), e = t.clone().add(new THREE.Vector3(Math.cos(a2) * .25, .15 + r() * .15, Math.sin(a2) * .25));
      wood.push(limb(t, e, .006, .003, 4)); tips.push(e);
    }
  }
  tips.push(top.clone().add(new THREE.Vector3(0, shape === 'oval' ? .55 : .45, 0)));
  // Crown centre and size (normalised so the crown spans radius ~1 and the tree height ~1).
  const center = new THREE.Vector3(0, shape === 'oval' ? .66 : .62, 0);
  const card = new THREE.PlaneGeometry(1, 1), q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), s = new THREE.Vector3();
  const clusters = [];
  for (const tip of tips) for (let k = 0; k < 9; k++) clusters.push(tip.clone().add(new THREE.Vector3((r() - .5) * .42, (r() - .5) * .3, (r() - .5) * .42)));
  for (let k = 0; k < 70; k++) { // fill the crown volume
    const u = r() * Math.PI * 2, v = Math.acos(2 * r() - 1), rad = Math.cbrt(r()) * .8;
    clusters.push(center.clone().add(new THREE.Vector3(Math.sin(v) * Math.cos(u) * rad, Math.cos(v) * rad * .55, Math.sin(v) * Math.sin(u) * rad)));
  }
  for (const c of clusters) {
    for (let k = 0; k < 2; k++) { // two crossed cards per cluster, each a spray of leaves ~1.5-2.5 m across
      const g = card.clone(), size = .14 + r() * .08;
      e.set(r() * Math.PI, k * Math.PI / 2 + r(), r() * Math.PI); q.setFromEuler(e); m.compose(c, q, s.set(size, size, size)); g.applyMatrix4(m);
      // Normals point away from the crown centre; inner leaves are shaded darker.
      const n = g.attributes.normal, p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const d = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(center), L = d.length() || 1;
        n.setXYZ(i, d.x / L, d.y / L * .8 + .2, d.z / L);
        const shade = Math.min(1, .45 + L * .7 + (p.getY(i) - center.y) * .25); col.set([shade, shade, shade], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); leaves.push(g);
    }
  }
  const woodGeo = mergeGeometries(wood), leafGeo = mergeGeometries(leaves);
  // Normalise to height 1, keeping the natural crown proportions (scaling a tree into an arbitrary box
  // stretches every leaf card and reads as a weeping willow).
  leafGeo.computeBoundingBox(); const bb = leafGeo.boundingBox, H = bb.max.y, R = Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z);
  for (const g of [woodGeo, leafGeo]) g.scale(1 / H, 1 / H, 1 / H);
  woodGeo.computeVertexNormals();
  return {wood: woodGeo, leaves: leafGeo, trunkFrac: trunkTop, ratio: R / H};
}

let ARCH = null;
export function treeArchetypes() {
  if (!ARCH) ARCH = [archetype(11, 'round'), archetype(23, 'vase'), archetype(37, 'oval'), archetype(53, 'round')];
  return ARCH;
}

// trees [[x, y, h, r], ...] -> adds instanced wood and leaves per archetype to `group`. groundAt(x, y) in metres.
// leafMat should have vertexColors on (CROWN in play3d.js); instance colours vary the foliage per tree.
export function plantTrees(trees, group, {groundAt, woodMat, leafMat, seed = 1, shadows = true}) {
  const arch = treeArchetypes(), buckets = arch.map(() => []);
  trees.forEach((t, i) => buckets[(Math.floor(Math.abs(t[0] * 7.3 + t[1] * 3.1)) + seed) % arch.length].push(t));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  buckets.forEach((list, k) => {
    if (!list.length) return;
    const wood = new THREE.InstancedMesh(arch[k].wood, woodMat, list.length), leaves = new THREE.InstancedMesh(arch[k].leaves, leafMat, list.length);
    list.forEach(([x, y, h, r], i) => {
      // Height from LiDAR; the crown width follows the measured radius but only within 20-25 % of the
      // archetype's own shape, so leaves stay leaf-shaped.
      const hh = Math.max(4, h), rr = Math.max(1.6, Math.min(6.5, r || hh * .3)), rot = ((x * 13.7 + y * 7.9) % 6.283);
      const sxz = hh * Math.max(.8, Math.min(1.25, rr / (hh * arch[k].ratio)));
      m.compose(p.set(x, groundAt(x, y), -y), q.setFromAxisAngle(up, rot), s.set(sxz, hh, sxz));
      wood.setMatrixAt(i, m); leaves.setMatrixAt(i, m);
      const v = Math.abs(Math.sin(x * 12.9898 + y * 78.233)) % 1;
      c.setRGB(.78 + v * .22, .78 + v * .22, .78 + v * .22); leaves.setColorAt(i, c); // brightness only: the season shader picks each tree's hue
    });
    wood.castShadow = leaves.castShadow = shadows; leaves.receiveShadow = true;
    wood.computeBoundingSphere(); leaves.computeBoundingSphere();
    group.add(wood, leaves);
  });
}

// Fallen leaves (fall only; the caller hides the material in other seasons): flat clumps scattered under
// each crown, thicker toward the drip line, as instanced cards with red / orange / yellow / brown colours.
// Instance tints stay near white: the leaves' own colours are painted in litterTexture().
const LITTER_COLORS = [0xffffff, 0xf2e6da, 0xe6dccf, 0xfff4e0, 0xd9d2c8];
// Fallen leaves, wet and flat: a sparse scatter of individual leaves (maple-like lobed and long oval
// shapes, 5-10 cm on a 0.7 m card) in muted rust, ochre, tan and brown with darker veins.
export function litterTexture(seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(seed);
  const hues = [[14, 55, 30], [24, 60, 34], [36, 62, 40], [30, 35, 26], [8, 45, 24], [44, 50, 46], [20, 30, 20]];
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 105, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, sz = 9 + r() * 12;
    const [h, sat, l] = hues[Math.floor(r() * hues.length)], L = l + (r() - .5) * 8;
    g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2); g.scale(1, .75 + r() * .3);
    g.fillStyle = `hsl(${h + (r() - .5) * 8},${sat}%,${L}%)`; g.beginPath();
    if (r() < .55) { // lobed (maple-like): five points
      for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI * 2 - Math.PI / 2, rr = sz * (k % 2 ? .45 : 1) * (k === 5 ? .6 : 1); g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); }
    } else g.ellipse(0, 0, sz, sz * .42, 0, 0, Math.PI * 2);
    g.closePath(); g.fill();
    g.strokeStyle = `hsla(${h},${sat}%,${L - 14}%,.7)`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, sz * .9); g.lineTo(0, -sz * .8); g.stroke(); // midrib and stem
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(-sz * .5, -sz * .3, sz * .4, sz * .15);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let litterGeo = null;
export function leafLitter(trees, group, {groundAt, material, seed = 1}) {
  if (!trees.length) return null;
  if (!litterGeo) { litterGeo = new THREE.PlaneGeometry(1, 1); litterGeo.rotateX(-Math.PI / 2); }
  const r = rng(seed * 977 + 5), per = 60, mesh = new THREE.InstancedMesh(litterGeo, material, trees.length * per);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  for (const [x, y, h, rad] of trees) {
    const R = Math.max(1.6, Math.min(6.5, rad || h * .3)) * 1.15;
    for (let k = 0; k < per; k++) {
      const a = r() * Math.PI * 2, d = R * Math.sqrt(r()) * (.35 + .65 * r()), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, size = .55 + r() * .35;
      m.compose(p.set(px, groundAt(px, py) + .02 + r() * .01, -py), q.setFromAxisAngle(up, r() * 6.283), s.set(size, 1, size));
      mesh.setMatrixAt(n, m); mesh.setColorAt(n, c.setHex(LITTER_COLORS[Math.floor(r() * LITTER_COLORS.length)])); n++;
    }
  }
  mesh.count = n; mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
  return mesh;
}
