// 3D street trees. Each archetype is grown: a trunk and leader, scaffold limbs, side branches and twigs, with a spray of real-sized
// leaves on every twig. Normalised to height 1, instanced per tree at the LiDAR height. Two versions: `near` for the trees around the
// camera (tickTrees picks them), a light `far` one for the rest of the street and a very light `dist` one beyond. Leaf normals point out of the crown so it shades as a volume.
// Shapes are generic (maple / linden / honey locust habit); species are unknown.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {treeLook,treeKey,barkRadius,nearTreeBudget,trunkScale,treeBarkTint} from './vegetation_core.js?v=5abae64f22';
import {breakawayKey} from './collision_core.js?v=5abae64f22';
import {TREE_INVENTORY} from './tree_inventory.js?v=5abae64f22';
import {mergeGeometries} from './vendor/three_addons.js?v=5abae64f22';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917), (s >>>= 0) / 4294967296)); }
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);

// Bark UVs: u goes twice around, v runs along the limb in tree-height units, so the photo bark is neither stretched nor missing.
function limb(a, b, r0, r1, sides = 6, v0 = 0) {
  const dir = V3().subVectors(b, a), len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true); g.translate(0, len / 2, 0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (sides > 6 ? 2 : 1), v0 + (1 - uv.getY(i)) * len * 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize())); g.translate(a.x, a.y, a.z);
  return g;
}

// Continuous ring-loft for close trunks and primary branches. The older
// separate cylinders met with visible seams; shared rings supply a continuous
// silhouette/normal and continuous axial UVs for the existing bark material.
function barkTube(points,radii,sides,seed,flare=false){
  const pos=[],uv=[],index=[],q=new THREE.Quaternion(),turn=new THREE.Quaternion(),v=V3(),dir=V3(),last=V3();let along=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
    if(i)along+=a.distanceTo(prev);
    dir.subVectors(next,prev).normalize();
    // Transport the ring frame along the branch instead of re-projecting
    // from world-up at every bend (which twists the bark and seams).
    if(i)q.premultiply(turn.setFromUnitVectors(last,dir)).normalize();else q.setFromUnitVectors(UP,dir);
    last.copy(dir);
    for(let j=0;j<=sides;j++){
      const theta=j/sides*Math.PI*2,r=barkRadius(radii[i],theta,along,seed,flare?Math.exp(-a.y*44):0);
      v.set(Math.cos(theta)*r,0,Math.sin(theta)*r).applyQuaternion(q).add(a);
      pos.push(v.x,v.y,v.z);uv.push(j/sides*(sides>8?2:1),along*8);
    }
    if(i){const ring=(i-1)*(sides+1);for(let j=0;j<sides;j++){const k=ring+j,l=k+sides+1;index.push(k,l,k+1,k+1,l,l+1);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
  // Weld the normals at the duplicated UV seam without welding the UVs.
  const n=g.attributes.normal;for(let i=0;i<points.length;i++){const a=i*(sides+1),b=a+sides;v.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);}
  return g;
}

// habit: trunk = height of the first limb; crown(t) = half-width at height t (0 first limb, 1 top); rise = how steeply limbs climb.
const HABIT = {
  round: {trunk: .25, limbs: 11, rise: .65, crown: t => .43 * Math.sqrt(Math.max(.03, 1 - (t * 1.15 - .38) ** 2 * 1.25))},
  vase: {trunk: .33, limbs: 10, rise: 1.0, crown: t => .15 + .32 * Math.sqrt(t) * (1 - .65 * t * t), airy:true},
  oval: {trunk: .22, limbs: 13, rise: .86, crown: t => .29 * Math.sqrt(Math.max(.025, 1 - (t * 1.26 - .38) ** 2 * 1.65))},
  ornamental: {trunk:.19,limbs:10,rise:.57,crown:t=>.47*Math.sqrt(Math.max(.025,1-(t*1.28-.40)**2*1.4)),bloom:true},
  evergreen: {trunk:.075,limbs:18,rise:.12,crown:t=>.34*(1-t)**.88+.018,evergreen:true},
};
function archetype(seed, kind) {
  const r = rng(seed), hb = HABIT[kind], near = [], far = [], sprays = [], J = k => (r() - .5) * k;
  // Trunk with a root flare and a slight lean, carrying on as the leader through the crown.
  const lean = V3(J(.05), 0, J(.05)), axis = t => V3(lean.x * t + .012 * Math.sin(t * 9 + seed), t, lean.z * t + .012 * Math.cos(t * 7 + seed)), rad = t => .0205 * Math.pow(1 - t * .97, .85) + .002;
  const stops = [...new Set([0, .025, .1, hb.trunk * .6, hb.trunk, .42, .56, .70, .83, .93])].sort((a,b)=>a-b);
  const stemStops=[...stops,.0125,.055].sort((a,b)=>a-b);
  near.push(barkTube(stemStops.map(axis),stemStops.map(t=>rad(t)*(t===0?1.25:1)),12,seed,true));
  // Low buttress roots fade into the soil, independently seeded so neither
  // the established branch layout nor distant canopy changes.
  const roots=rng(seed*971+39);for(let i=0,n=hb.evergreen?4:5;i<n;i++){const a=i*2*Math.PI/n+(roots()-.5)*.48,d=V3(Math.cos(a),0,Math.sin(a)),len=.032+roots()*.037;const start=axis(.022).addScaledVector(d,.010),mid=axis(.008).addScaledVector(d,len*.5),end=axis(-.004).addScaledVector(d,len);near.push(barkTube([start,mid,end],[.017,.010,.0016],6,seed+i));}
  const nearStemCount=near.length;
  for (let i = 1; i < stops.length; i++) { const a = stops[i - 1], b = stops[i], k = a === 0 ? 1.55 : 1; if (i > 1) { if (i < 8) far.push(limb(axis(a), axis(b), rad(a), rad(b), i < 6 ? 6 : 4, a * 8)); } else far.push(limb(axis(0), axis(.1), rad(0) * 1.3, rad(.1), 6)); }
  const spray = (p, dir, size) => sprays.push({p, dir: dir.clone().normalize(), size});
  // Independent detail seed: never consume the crown RNG or move a leaf
  // spray, and keep the original far/dist skeleton and bounds unchanged.
  const detail=rng(seed*1571+71);let twigNo=0;
  const twig = (a, d, len, rr) => {
    const m = a.clone().addScaledVector(d, len * .5), e = m.clone().addScaledVector(d.clone().add(V3(J(.5), .12, J(.5))).normalize(), len * .5);
    near.push(barkTube([a,m,e],[rr,rr*.68,rr*.27],3,seed+twigNo));
    // Fine fork on one third of terminal shoots, kept within the existing
    // spray radius. Broadleaf winter silhouettes need smaller twigs, not
    // just a tree-shaped trunk. Needles keep their existing branch pattern.
    if(!hb.evergreen&&twigNo%3===0){
      const side=V3().crossVectors(d,UP).normalize();if(side.lengthSq()<.01)side.set(1,0,0);
      const f=detail()<.5?-1:1,origin=m.clone().lerp(e,.24+detail()*.24);
      const tip=origin.clone().addScaledVector(d,len*(.23+detail()*.28)).addScaledVector(side,f*len*(.29+detail()*.30)).add(V3(0,len*(.11+detail()*.18),0));
      near.push(limb(origin,tip,rr*.49,rr*.055,3));
    }
    twigNo++;
    spray(m, d.clone().add(V3(J(.9), J(.4), J(.9))), .105 + r() * .03); spray(e, d, .115 + r() * .035); return e;
  };
  for (let i = 0; i < hb.limbs; i++) {
    const t = i / (hb.limbs - 1), h = hb.trunk + (.90 - hb.trunk) * t * .95, ang = i * 2.39996 + J(.5), out = V3(Math.cos(ang), 0, Math.sin(ang)), reach = hb.crown(t) * (.77 + r() * .46), rise = hb.rise * (1 - .25 * t) * reach;
    const a = axis(h), r0 = rad(h) * .62, pts = [a]; for (let k = 1; k <= 3; k++) { const f = k / 3; pts.push(a.clone().addScaledVector(out, reach * f).add(V3(J(.035), rise * (f * .8 + .2 * f * f) , J(.035)))); }
    const collar=pts[0].clone().lerp(pts[1],.17);
    near.push(barkTube([pts[0],collar,...pts.slice(1)],[r0*.87,r0*.96,r0*.63,r0*.39,r0*.15],6,seed+i));
    far.push(limb(a, pts[2], r0, r0 * .4, 3));
    const side = V3(-out.z, 0, out.x), n = hb.evergreen ? 3 : 5;
    for (let k = 0; k < n; k++) {                                              // side branches left and right, then twigs off them
      const f = .34 + .62 * k / (n - 1), q = Math.min(2, Math.floor(f * 3)), b = pts[q].clone().lerp(pts[q + 1], f * 3 - q), s = k % 2 ? 1 : -1, L = reach * (.50 - .24 * f) * (.8 + r() * .5);
      const d = out.clone().multiplyScalar(.55).addScaledVector(side, s * (.75 + J(.3))).add(V3(0, (hb.evergreen ? .08 : .32) + J(.5), 0)).normalize(), e = b.clone().addScaledVector(d, L);
      // Tapered continuous bark on the smaller side limbs, with the
      // same four-sided section and triangle count as the original arm.
      near.push(barkTube([b,e],[r0*.32,r0*.14],4,seed+i*17+k)); twig(e, d, .05 + r() * .03, r0 * .13);
      for (let j = 0; j < 2; j++) twig(b.clone().lerp(e, .35 + .4 * j + J(.15)), d.clone().addScaledVector(side, (j ? 1 : -1) * .8).add(V3(J(.6), .25 + J(.5), J(.6))).normalize(), .045 + r() * .03, r0 * .11);
    }
    twig(pts[3], out.clone().add(V3(0, .6, 0)).normalize(), .06, r0 * .16);
  }
  for (let k = 0; k < 5; k++) twig(axis(.80 + k * .035), V3(Math.cos(k * 2.4), .9, Math.sin(k * 2.4)).normalize(), .06, .003);
  // Crown centre for the shading normals.
  const centre = V3(); let top = 0; for (const s of sprays) { centre.add(s.p); top = Math.max(top, s.p.y); } centre.divideScalar(sprays.length); const span = V3(); for (const s of sprays) { const d = s.p.clone().sub(centre); span.set(Math.max(span.x, Math.abs(d.x)), Math.max(span.y, Math.abs(d.y)), Math.max(span.z, Math.abs(d.z))); }
  const shadeGeo = (P, UVs, I, tones, varied=false) => {
    const n = P.length, nor = new Float32Array(n * 3), col = new Float32Array(n * 3), pos = new Float32Array(n * 3);
    P.forEach((p, i) => { const d = V3((p.x - centre.x) / span.x, (p.y - centre.y) / span.y, (p.z - centre.z) / span.z), L = d.length() || 1; pos.set([p.x, p.y, p.z], i * 3); nor.set(V3(d.x / L, d.y / L * .85 + .3, d.z / L).normalize().toArray(), i * 3); const s = Math.min(1.08, .33 + Math.min(1, L) * .60 + d.y * .19); const v=varied?.035*Math.sin(p.x*173+p.y*221+p.z*113+seed):0;col.set([s*(1+v),s*(1+v*.4),s*(1-v*.6)],i*3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UVs.flat()), 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // One stable seasonal sample per spray. Pack all three channels into
    // fewer bytes than the previous two float flags.
    const season = new Uint8Array(n * 3);
    for (let i = 0; i < n; i++) {
      season[i*3] = hb.evergreen ? 255 : 0;
      season[i*3+1] = hb.bloom ? 255 : 0;
      season[i*3+2] = tones[i];
    }
    g.setAttribute('rocSeason', new THREE.BufferAttribute(season, 3, true));
    g.setIndex(I); return g;
  };
  // Near: each spray is a card folded along its twig and drooping at the tip. Left half of the leaf atlas.
  const P = [], U = [], I = [], tones = [];let sprayIndex=0;
  const palette = rng(seed * 4099);
  for (const spray of sprays) spray.tone = Math.floor(palette() * 256);
  for (const {p, dir, size, tone} of sprays) {
    const s = V3().crossVectors(dir, V3(J(1.6), 1, J(1.6))).normalize(), up = V3().crossVectors(s, dir).normalize(), w = size * (hb.airy?.49:hb.evergreen?.40:.63), b = P.length, fold = size * .16;
    for (let j = 0; j <= 2; j++) for (let i = -1; i <= 1; i++) { const f = j / 2; P.push(p.clone().addScaledVector(dir, size * (f - .12)).addScaledVector(s, w * i).addScaledVector(up, (i ? fold : 0)).add(V3(0, -size * .22 * f * f, 0))); U.push([.25 + i * .248, (hb.evergreen?0:.5)+.003+f*.494]); }
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = b + j * 3 + i; I.push(k, k + 1, k + 4, k, k + 4, k + 3); }
    // A smaller off-axis spray on every fifth twig disrupts the obvious
    // single-card silhouettes without increasing the far/distant meshes.
    if(!hb.evergreen&&sprayIndex++%5===0){const n=P.length,a=dir.clone().addScaledVector(s,.65).normalize(),side=V3().crossVectors(a,up).normalize();
      for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){P.push(p.clone().addScaledVector(dir,size*.18).addScaledVector(a,v*size*.57).addScaledVector(side,u*size*.29).addScaledVector(up,.015+v*size*.10));U.push([.002+(u+1)*.249,.503+v*.494]);}I.push(n,n+1,n+2,n,n+2,n+3);}
    while (tones.length < P.length) tones.push(tone);
  }
  // Far: groups of sprays drawn as one clump. Right half of the atlas. The distant version has fewer, larger clumps covering about the same area.
  const clumps = (every, grow) => {
    const Pf = [], Uf = [], If = [], Tf = [], picks = sprays.filter((_, i) => i % every === 0);
    for (const {p, size, tone} of picks) {
      Tf.push(tone,tone,tone,tone);
      // Broadleaf crowns have more depth than almost-horizontal cards.
      // Rotate each source spray around a distinct azimuth, with a modest
      // tilt in both axes; keep twig centres and measured instance scales.
      const origS=V3(J(2),J(.7),J(2)).normalize(),origUp=V3().crossVectors(origS,V3(J(1),J(.5),J(1)).normalize()).normalize();
      const az=tone*.02454369+seed*.21,tilt=(tone%19-9)*.045;
      const s=hb.evergreen?origS:V3(Math.cos(az),tilt,Math.sin(az)).normalize();
      const up=hb.evergreen?origUp:V3().crossVectors(s,V3(-Math.sin(az),.50*Math.sin(az*2.3),Math.cos(az))).normalize();
      const w=grow*size*(hb.airy?1.13:hb.evergreen?1.05:1.26),b=Pf.length;
      for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){Pf.push(p.clone().addScaledVector(s,w*i).addScaledVector(up,w*j));Uf.push([.75+i*.247,(hb.evergreen?.25:.75)+j*.247]);}
      If.push(b,b+1,b+2,b,b+2,b+3);
    }
    return shadeGeo(Pf, Uf, If, Tf);
  };
  const out = {near: {wood: mergeGeometries(near.slice(nearStemCount)), stem:mergeGeometries(near.slice(0,nearStemCount)), leaves: shadeGeo(P, U, I, tones, true)}, far: {wood: mergeGeometries(far), leaves: clumps(hb.evergreen?5:4, 1)}, dist: {wood: mergeGeometries([limb(axis(0), axis(hb.trunk), rad(0) * 1.2, rad(hb.trunk), 3), limb(axis(hb.trunk), axis(.8), rad(hb.trunk), rad(.8), 3)]), leaves: clumps(hb.evergreen?30:20, 1.75)}};
  let R = 0; for (const s of sprays) R = Math.max(R, Math.hypot(s.p.x, s.p.z)); const H = top + .05;
  for (const v of [out.near, out.far, out.dist]) for (const g of [v.wood, v.stem, v.leaves].filter(Boolean)) g.scale(1 / H, 1 / H, 1 / H);
  // Bound the maximum local displacement in weather.js before applying
  // each instance's rotation and scale. Include wind in all LOD tests.
  for (const {leaves} of [out.near, out.far, out.dist]) {
    leaves.computeBoundingBox(); leaves.computeBoundingSphere();
    const gust = 1.33 * Math.hypot(.006, .004) * leaves.boundingBox.max.y ** 2;
    leaves.boundingBox.expandByScalar(gust);
    leaves.boundingSphere.radius += gust;
  }
  return {...out, ratio: (R + .03) / H, normalizer:H};
}

let ARCH = null;
export function treeArchetypes() {
  if (!ARCH) ARCH = [archetype(11, 'round'), archetype(23, 'vase'), archetype(37, 'oval'), archetype(53, 'ornamental'), archetype(71, 'evergreen')];
  return ARCH;
}

// LiDAR crowns against a tall wall take the wall's height: a 24 m "tree" 3 m wide in front of Sibley is a 9 m street tree.
// Where a building at least that tall stands within 6 m of the trunk, a crown much taller than it is wide gets the height a street tree
// of that width has. Trees in the open keep what was measured. wallNear(x, y, d) = height above ground of the tallest building within d metres.
export function settleHeights(trees, wallNear) {
  return trees.map(t => { const [x, y, h, r] = t, own = 2.6 + 2.0 * Math.max(1.6, r || 0); return h > own * 1.25 && wallNear(x, y, 6) > h * .6 ? [x, y, own, ...t.slice(3)] : t; });
}

// The square opening in the paving round a street tree: soil inside a thin granite edge, set square to the grid. Size is typical, not surveyed.
let pit = null;
export function treePits(trees, group, {groundAt}) {
  if (!trees.length) return;
  if (!pit) { const soil = new THREE.PlaneGeometry(1.36, 1.36).rotateX(-Math.PI / 2).translate(0, .012, 0), edge = []; for (const [x, z, w, d] of [[0, .73, 1.56, .1], [0, -.73, 1.56, .1], [.73, 0, .1, 1.36], [-.73, 0, .1, 1.36]]) edge.push(new THREE.BoxGeometry(w, .05, d).translate(x, .005, z));
    pit = [[soil, new THREE.MeshStandardMaterial({color: 0x3b2f25, roughness: 1})], [mergeGeometries(edge), new THREE.MeshStandardMaterial({color: 0x8d8a83, roughness: .85})]]; }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(UP, .2697), one = V3(1, 1, 1);
  for (const [g, mat] of pit) { const o = new THREE.InstancedMesh(g, mat, trees.length); trees.forEach(([x, y], i) => o.setMatrixAt(i, m.compose(V3(x, groundAt(x, y), -y), q, one))); o.receiveShadow = true; o.computeBoundingSphere(); group.add(o); }
}

// Every map square keeps two instanced sets per tree shape: `far` for trees within MID metres and `dist` (about a fifth of the triangles) beyond.
// The few closest trees come from the shared detailed pool. sort() deals each tree to exactly one of the three.
const planted = new Set(); // one record per chunk: {group, buckets: [{k, trees: [{matrix, x, z, k, color}], far: {wood, leaves}, dist: {wood, leaves}}]}
// trees [[x, y, h, r], ...] -> adds instanced wood and leaves per archetype to `group`. groundAt(x, y) in metres.
// leafMat should have vertexColors on (CROWN in play3d.js); instance colours vary the foliage per tree.
const fallenTrees=new Map();
function treeFallMatrix(matrix,angle){
 const base=new THREE.Vector3().setFromMatrixPosition(matrix),axis=V3(-Math.sin(angle),0,-Math.cos(angle));
 return matrix.premultiply(new THREE.Matrix4().makeTranslation(base.x,base.y,base.z).multiply(new THREE.Matrix4().makeRotationAxis(axis,Math.PI*.45)).multiply(new THREE.Matrix4().makeTranslation(-base.x,-base.y,-base.z)));
}
export function tipTree(x,y,angle){
 const key=breakawayKey('sapling',x,y);if(fallenTrees.has(key))return;
 fallenTrees.set(key,angle);
 for(const rec of planted)for(const B of rec.buckets)for(const t of B.trees)if(t.key===key){treeFallMatrix(t.matrix,angle);treeFallMatrix(t.stem,angle);t.farBounds=null;B.farBounds=null;B.farDirty=true;}
 // Force the existing instance pools to reflect the fallen pose on their
 // next bounded refresh, even if the camera is stationary.
 lastWinter=null;lastTime=0;
}
export function plantTrees(trees, group, {groundAt, woodMat, leafMat, seed = 1, shadows = true}) {
  const arch = treeArchetypes(), lists = arch.map(() => []), rec = {group, buckets: []};
  trees.forEach(t => {const [x,y,h,r]=t; const source=t[5]||TREE_INVENTORY[treeKey(x,y)],look=treeLook(x,y,h,r||h*.3,source);lists[look.k].push({t,look,record:t[5],bark:treeBarkTint(x,y,source)});});
  const q = new THREE.Quaternion(), s = V3(), p = V3();
  lists.forEach((list, k) => {
    if (!list.length) return;
    const B = {k, farDirty:true, culled:false, trees: list.map(({t:[x,y,h,r],look,record,bark}) => {
      // Height from LiDAR; the crown width follows the measured radius but only within 25-30 % of the archetype's own shape.
      const hh = Math.max(4, h), rr = Math.max(1.6, Math.min(7, r || hh * .3)), sxz = hh * Math.max(.75, Math.min(1.3, rr / (hh * arch[k].ratio)));
      const matrix=new THREE.Matrix4().compose(p.set(x, groundAt(x,y,record)-.02,-y),q.setFromAxisAngle(UP,look.angle),s.set(sxz*look.width,hh,sxz*look.depth));
      const scale=trunkScale(hh,sxz*Math.sqrt(look.width*look.depth),record,arch[k].normalizer);
      const stem=matrix.clone().scale(V3(scale,1,scale));
      const key=breakawayKey('sapling',x,y);
      if(fallenTrees.has(key)){treeFallMatrix(matrix,fallenTrees.get(key));treeFallMatrix(stem,fallenTrees.get(key));}
      return {matrix,stem,key,x,z:-y,k,color:look.color,bark,level:1};
    })};
    for (const lod of ['far', 'dist']) {
      const g = arch[k][lod], wood = new THREE.InstancedMesh(g.wood, woodMat, list.length), leaves = new THREE.InstancedMesh(g.leaves, leafMat, list.length); leaves.setColorAt(0, new THREE.Color(1, 1, 1)); wood.setColorAt(0,new THREE.Color(1,1,1));
      wood.castShadow = leaves.castShadow = shadows; leaves.receiveShadow = true; wood.name='roc-tree-'+lod+'-wood';leaves.name='roc-tree-'+lod+'-leaves';group.add(wood, leaves); B[lod] = {wood, leaves};
    }
    deal(B); rec.buckets.push(B);
  });
  planted.add(rec);
}
const tint = new THREE.Color();
function deal(B, winter = false, cull = false) {
  for (const [lod, level] of [['far', 1], ['dist', 0]]) {
    const {wood, leaves} = B[lod]; let n = 0;
    for (const t of B.trees) if (t.level === level && (!cull || t.farInView)) { wood.setMatrixAt(n, t.matrix); wood.setColorAt(n,tint.setRGB(...t.bark)); leaves.setMatrixAt(n, t.matrix); leaves.setColorAt(n, tint.setRGB(...t.color)); n++; }
    wood.count = leaves.count = n;
    // The active subset changes with LOD and when a tree falls.
    wood.frustumCulled=leaves.frustumCulled=!cull;
    if(n&&!cull){wood.computeBoundingSphere();leaves.computeBoundingSphere();}
    wood.visible = n > 0; leaves.visible = n > 0 && (!winter || B.k === 4); wood.instanceMatrix.needsUpdate = wood.instanceColor.needsUpdate = leaves.instanceMatrix.needsUpdate = leaves.instanceColor.needsUpdate = true;
  }
  B.culled=cull;B.farDirty=false;
}

// Choose detail by distance on the normal streaming cadence. On Low (no
// shadow or mirror passes), also check the selected trees on every turn.
// Keep the full selection for other cameras and for offscreen shadow casters.
let pool = null, lastAt = V3(1e9, 0, 0), lastTime = -Infinity, lastWinter = null;
let selected = [], farViewCull=true, farWasCulled=false;
// Diagnostics used by the matched-camera regression; disabling this does not
// disable the older near-tree or native Three mesh-frustum culling.
export function setFarTreeCullingEnabled(enabled,refresh=false){
 farViewCull=!!enabled;
 // Review harness may force the normal LOD update before a matched pair.
 // Production never passes refresh; its distance/cadence is unchanged.
 if(refresh){lastTime=-Infinity;lastAt.set(1e9,0,0);}
}
export function treeCullingStats(){
 let resident=0,farSelected=0,farDrawn=0,buckets=0,culledBuckets=0,nearDrawn=0;
 for(const r of planted)if(r.group.parent)for(const B of r.buckets){
   buckets++;resident+=B.trees.length;farSelected+=B.trees.reduce((n,t)=>n+(t.level!==2?1:0),0);
   farDrawn+=B.far.wood.count+B.dist.wood.count;if(B.culled)culledBuckets++;
 }
 if(pool)for(const B of pool)nearDrawn+=B.w.count;
 return {resident,farSelected,farDrawn,nearSelected:selected.length,nearDrawn,buckets,culledBuckets,hidden:farSelected-farDrawn};
}
const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
const partBox = new THREE.Box3();
function nearBounds(t, geometry) {
  const box = t.bounds ||= new THREE.Box3();
  box.makeEmpty();
  for (const part of ['wood', 'stem', 'leaves']) {
    const g = geometry[part];
    if (!g.boundingBox) g.computeBoundingBox();
    box.union(partBox.copy(g.boundingBox).applyMatrix4(part === 'stem' ? t.stem : t.matrix));
  }
  return box.expandByScalar(.01);
}

// AABB classification without allocating corners. Use complete geometry bounds,
// which already include the maximum wind displacement. A subtree completely
// outside the live camera contributes no Low-mode draw, while all world data,
// LOD selection, transforms, collisions and simulation remain resident.
export function treeBoxClass(frustum,box){
  let inside=true;
  for(const p of frustum.planes){
    const {x,y,z}=p.normal,a=box.min,b=box.max;
    const hi=x*(x>=0?b.x:a.x)+y*(y>=0?b.y:a.y)+z*(z>=0?b.z:a.z)+p.constant;
    if(hi<0)return -1;
    const lo=x*(x>=0?a.x:b.x)+y*(y>=0?a.y:b.y)+z*(z>=0?a.z:b.z)+p.constant;
    if(lo<0)inside=false;
  }
  return inside?1:0;
}
function farBounds(B){
  if(B.farBounds)return B.farBounds;
  const arch=treeArchetypes()[B.k],bounds=new THREE.Box3().makeEmpty();
  for(const t of B.trees){
    if(!t.farBounds){
      const box=new THREE.Box3().makeEmpty();
      for(const lod of ['far','dist'])for(const part of ['wood','leaves']){
        const g=arch[lod][part];if(!g.boundingBox)g.computeBoundingBox();
        box.union(partBox.copy(g.boundingBox).applyMatrix4(t.matrix));
      }
      t.farBounds=box.expandByScalar(.06);
    }
    bounds.union(t.farBounds);
  }
  return B.farBounds=bounds;
}
function showFar(cull,winter,lowCamera){
  if(!cull&&!lowCamera&&!farWasCulled)return;
  farWasCulled=cull;
  for(const rec of planted){
    if(!rec.group.parent)continue;
    for(const B of rec.buckets){
      if(!cull){if(B.culled||B.farDirty)deal(B,winter,false);continue;}
      const mode=treeBoxClass(frustum,farBounds(B));
      // Whole-tree groups inside/outside don't require individual tests.
      // On a camera turn, compact only batches whose visible subset changed.
      let dirty=B.farDirty||!B.culled||B.viewMode!==mode;
      if(mode===0||dirty){
        for(const t of B.trees){
          const visible=mode===1||mode===0&&frustum.intersectsBox(t.farBounds);
          if(t.farInView!==visible){t.farInView=visible;dirty=true;}
        }
      }
      B.viewMode=mode;
      if(dirty)deal(B,winter,true);
    }
  }
}
function showNear(camera, cull, refresh) {
  if (!pool) return;
  if (cull) {
    camera.updateWorldMatrix(true, false);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  showFar(cull&&farViewCull,lastWinter??false,cull);
  for (const t of selected) {
    const visible = !cull || frustum.intersectsBox(t.bounds);
    if (visible !== t.inView) { t.inView = visible; pool[t.k].dirty = true; }
  }
  for (let k = 0; k < pool.length; k++) {
    const batch = pool[k];
    if (!refresh && !batch.dirty) continue;
    batch.dirty = false;
    const {w, stem, l} = batch;
    let n = 0;
    for (const t of selected) if (t.k === k && t.inView) {
      w.setMatrixAt(n, t.matrix); stem.setMatrixAt(n, t.stem); l.setMatrixAt(n, t.matrix);
      w.setColorAt(n, tint.setRGB(...t.bark)); stem.setColorAt(n, tint);
      l.setColorAt(n, tint.setRGB(...t.color)); n++;
    }
    for (const mesh of [w, stem, l]) {
      mesh.count = n;
      mesh.visible = n > 0 && (mesh !== l || !lastWinter || k === 4);
      if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }
}

export function tickTrees(scene, camera, {woodMat, leafMat, low = false, shadows = true,winter=false}) {
  const cull=low&&!shadows;
  const now = performance.now();
  if (now - lastTime < 350) return showNear(camera, cull, false);
  lastTime = now;
  const cap = nearTreeBudget(low), range = low ? 42 : 70, mid = low ? 85 : 150, c = camera.position, arch = treeArchetypes();
  if (!pool) { pool = arch.map(a => { const g = new THREE.Group(), w = new THREE.InstancedMesh(a.near.wood, woodMat, cap), stem=new THREE.InstancedMesh(a.near.stem,woodMat,cap), l = new THREE.InstancedMesh(a.near.leaves, leafMat, cap); w.count = stem.count = l.count = 0; w.frustumCulled = stem.frustumCulled = l.frustumCulled = false; w.castShadow = stem.castShadow = l.castShadow = shadows; l.receiveShadow = true; l.setColorAt(0, new THREE.Color(1, 1, 1)); w.setColorAt(0,new THREE.Color(1,1,1));stem.setColorAt(0,new THREE.Color(1,1,1)); g.add(w, stem, l); stem.name='Inventory DBH stems'; g.name = 'near trees'; scene.add(g); return {w, stem, l}; }); }
  let fresh = false; for (const rec of planted) { if (!rec.group.parent) { if (rec.live) { planted.delete(rec); fresh = true; } continue; } if (!rec.live) { rec.live = true; fresh = true; } }
  if (!fresh && winter === lastWinter && c.distanceTo(lastAt) < 2.5) return showNear(camera, cull, false);
  const near = [], turned = winter !== lastWinter; lastWinter = winter; lastAt.copy(c);
  for (const rec of planted) if (rec.live) for (const B of rec.buckets) for (const t of B.trees) { t.d = Math.hypot(t.x - c.x, t.z - c.z); if (t.d < range) near.push(t); }
  near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, cap); const next = new Set(near);
  for (const rec of planted) if (rec.live) for (const B of rec.buckets) { let moved = turned; for (const t of B.trees) { const l = next.has(t) ? 2 : t.d < mid + (t.level ? 8 : -8) ? 1 : 0; if (l !== t.level) { t.level = l; moved = true; } } if(moved){if(cull)B.farDirty=true;else deal(B,winter);} }
  selected = near;
  if (cull) for (const t of selected) nearBounds(t, arch[t.k].near);
  showNear(camera, cull, true);
}

// Leaf atlas, 1024 x 1024: left = twig, right = clump; top = broadleaf, bottom = needles.
// Paint a fallback immediately; the optional CC0 photographic broadleaf atlas replaces only the top half.
// Transparent texels keep a leaf colour (no dark outlines) and each smaller mip keeps the same leaf area (crowns do not thin out).
let sharedLeafAtlas = null;
export function leafTexture() {
  if (sharedLeafAtlas) return sharedLeafAtlas;
  const W = 1024, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', {willReadFrequently: true}), r = rng(831);
  const leaf = (x, y, a, sz, light) => {
    g.save(); g.translate(x, y); g.rotate(a); const hue = 84 + r() * 16, sat = 34 + r() * 12, L = light + (r() - .5) * 9;
    const form=r(),noise=n=>{const t=Math.sin(x*12.9898+y*78.233+a*37.719+n*19.19)*43758.5453;return t-Math.floor(t);};
    const shape=()=>{
      g.beginPath();g.moveTo(0,0);
      if(form<.43){
        // Slightly asymmetric oval/linden-like edge with tiny serrations;
        // shape and venation are illustrative, not an identified species.
        const edge=(t,side)=>{const w=sz*.57*Math.pow(Math.sin(Math.PI*t),.84)*(1+(side>0?.045:-.045)*Math.sin(t*5));return [side*w*(1+(Math.round(t*26)%2?.035:-.022)), -sz*1.08*t];};
        for(let i=1;i<=26;i++)g.lineTo(...edge(i/26,1));
        for(let i=25;i>=0;i--)g.lineTo(...edge(i/26,-1));
      }else{
        const lobes=[[0,0],[.30,.10],[.62,.02],[.46,.30],[.74,.52],[.40,.58],[.30,.82],[0,1.08]];
        const outline=[...lobes,...lobes.slice(1,-1).reverse().map(([u,v])=>[-u,v]),[0,0]];
        for(let i=1;i<outline.length;i++){
          const [u,v]=outline[i-1],[q,w]=outline[i],dx=q-u,dy=w-v,L=Math.hypot(dx,dy)||1;
          for(let j=1;j<=4;j++){const f=j/4,tooth=j===4?0:(j%2?.014:-.010);g.lineTo(sz*(u+dx*f-dy/L*tooth),-sz*(v+dy*f+dx/L*tooth));}
        }
      }
      g.closePath();
    };
    const grd=g.createLinearGradient(-sz*.6,0,sz*.6,0);grd.addColorStop(0,`hsl(${hue},${sat}%,${L-6}%)`);grd.addColorStop(.35,`hsl(${hue+2},${sat}%,${L-1}%)`);grd.addColorStop(.50,`hsl(${hue},${sat}%,${L+4}%)`);grd.addColorStop(.73,`hsl(${hue-2},${sat}%,${L+1}%)`);grd.addColorStop(1,`hsl(${hue},${sat}%,${L-4}%)`);
    shape();g.fillStyle=grd;g.fill();g.lineJoin='round';g.strokeStyle=`hsla(${hue},${sat}%,${L-11}%,.55)`;g.lineWidth=Math.max(.65,sz*.013);g.stroke();
    g.save();g.clip();
    // Subtle mottled mesophyll and secondary veins (clip to silhouette).
    // Independent hash preserves the established twig positions and palette RNG.
    for(let i=0;i<30;i++){g.fillStyle=i%3===0?`hsla(${hue-18},35%,${L-12}%,.10)`:`hsla(${hue+8},30%,${L+16}%,.08)`;g.beginPath();g.ellipse((noise(i*3+1)-.5)*sz*1.25,-noise(i*3+2)*sz*1.08,sz*(.014+noise(i*3+3)*.026),sz*.016,noise(i+74)*6.28,0,Math.PI*2);g.fill();}
    g.strokeStyle=`hsla(${hue-12},28%,${L+13}%,.72)`;g.lineWidth=Math.max(.65,sz*.018);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(sz*.035,-sz*.55,0,-sz*1.04);g.stroke();
    g.lineWidth=Math.max(.5,sz*.010);g.beginPath();
    if(form<.43){for(let i=0;i<6;i++){const t=.13+i*.12,w=Math.sin(Math.PI*t)*sz*.52;for(const side of [-1,1]){g.moveTo(0,-sz*t);g.quadraticCurveTo(side*w*.50,-sz*(t+.075),side*w,-sz*(t+.16));}}}
    else for(const [u,v] of [[.58,.06],[-.58,.06],[.70,.52],[-.70,.52],[.29,.81],[-.29,.81]]){g.moveTo(0,0);g.quadraticCurveTo(sz*u*.35,-sz*v*.5,sz*u,-sz*v);}
    g.stroke();g.restore();g.restore();
  };
  const twig = (x0, y0, x1, y1, n, sz, light) => { const bx = (x1 - x0), by = (y1 - y0), a0 = Math.atan2(bx, -by); g.strokeStyle = 'hsl(32,24%,24%)'; g.lineCap = 'round'; g.lineWidth = Math.max(1.5, sz * .07); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + bx * .5 + by * .05, y0 + by * .5, x1, y1); g.stroke(); for (let i = 0; i < n; i++) { const f = (i + .6) / n, x = x0 + bx * f, y = y0 + by * f, s = i % 2 ? 1 : -1, a = a0 + s * (.95 - .55 * f) + (r() - .5) * .5, L = sz * (.28 + r() * .15); const px = x + Math.sin(a) * L, py = y - Math.cos(a) * L; g.lineWidth = Math.max(1, sz * .03); g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); leaf(px, py, a + (r() - .5) * .5, sz * (.8 + r() * .35), light + (r() - .5) * 8); } leaf(x1, y1, a0, sz, light + 4); };
  g.save(); g.beginPath(); g.rect(0, 0, 512, 512); g.clip();
  twig(256, 500, 120, 190, 5, 74, 31); twig(256, 500, 400, 205, 5, 74, 32); twig(256, 512, 256, 96, 9, 84, 36); g.restore();
  g.save(); g.beginPath(); g.rect(514, 0, 510, 512); g.clip();
  for (let i = 0; i < 46; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 165, x = 768 + Math.cos(a) * d, y = 262 + Math.sin(a) * d, b = Math.atan2(y - 262, x - 768) + (r() - .5) * 1.2, L = 40 + r() * 30; twig(x, y, x + Math.cos(b) * L, y + Math.sin(b) * L, 4, 30, 27 + i / 46 * 9 - (y - 262) * .018); } g.restore();
  // Needle sprays for representative evergreen forms. Same atlas and draw calls.
  const needles=(a,b,c,d,w)=>{
    const dx=c-a,dy=d-b,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
    g.lineCap='round';g.lineWidth=Math.max(2,w*.065);g.strokeStyle='#74684a';g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();
    const n=Math.max(12,Math.round(len/6));
    for(let i=1;i<=n;i++){const t=i/n,x=a+dx*t,y=b+dy*t;for(const sign of [-1,1]){
      const l=w*(.75+.24*r())*(.58+.42*Math.sin(t*Math.PI));g.strokeStyle=`hsl(${100+r()*23},${25+r()*22}%,${22+r()*15}%)`;g.lineWidth=1.7+r()*1.8;g.beginPath();g.moveTo(x,y);g.lineTo(x+nx*l*sign+dx*.12,y+ny*l*sign+dy*.12);g.stroke();
    }}
  };
  g.save();g.beginPath();g.rect(0,514,512,510);g.clip();
  needles(256,1008,256,564,70);for(let j=0;j<5;j++){const y=945-j*70;needles(256,y,75+j*24,y-90,44);needles(256,y,436-j*24,y-90,44);}g.restore();
  g.save();g.beginPath();g.rect(514,514,510,510);g.clip();
  for(let i=0;i<34;i++){const a=r()*6.283,d=Math.sqrt(r())*148,x=768+Math.cos(a)*d,y=768+Math.sin(a)*d,L=75+r()*48;needles(x,y,x+Math.cos(a)*L,y+Math.sin(a)*L,20+r()*12);}g.restore();
  const src = g.getImageData(0, 0, W, H).data, px = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 4, al = src[a + 3]; if (al > 8) { px[b] = src[a]; px[b + 1] = src[a + 1]; px[b + 2] = src[a + 2]; } else { px[b] = 92; px[b + 1] = 108; px[b + 2] = 58; } px[b + 3] = al; }
  const mips=coverageMips(px,W,H);
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; sharedLeafAtlas = t; queuePhotoBroadleaf(t); return t;
}

function coverageMips(px,W,H){
  const cover = (d, k) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] * k > 115) n++; return n / (d.length / 4); }, want = cover(px, 1), mips = [{data: px, width: W, height: H}];
  for (let w = W, h = H, prev = px; w > 1 || h > 1;) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), d = new Uint8Array(nw * nh * 4); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let R = 0, G = 0, B = 0, A = 0, S = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = (Math.min(h - 1, y * 2 + j) * w + Math.min(w - 1, x * 2 + i)) * 4, a = prev[k + 3] + 1; R += prev[k] * a; G += prev[k + 1] * a; B += prev[k + 2] * a; S += a; A += prev[k + 3]; } const o = (y * nw + x) * 4; d[o] = R / S; d[o + 1] = G / S; d[o + 2] = B / S; d[o + 3] = A / 4; }
    prev = d; w = nw; h = nh; let lo = .5, hi = 6; for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; if (cover(d, k) < want) lo = k; else hi = k; } const o = new Uint8Array(d); for (let i = 3; i < o.length; i += 4) o[i] = Math.min(255, o[i] * hi); mips.push({data: o, width: w, height: h});
  }
  return mips;
}

// Atlas pixels use bottom-up GL rows. Preserve the entire evergreen half
// at every mip >= 2x2, not merely the full-resolution image.
function applyPhotoBroadleaf(t,a){
  if(a.length!==1024*512*4)return false;
  const px=new Uint8Array(t.image.data);
  for(let y=0;y<512;y++)for(let x=0;x<1024;x++){const i=(y*1024+x)*4,j=((1023-y)*1024+x)*4,al=a[i+3];px[j]=al>8?a[i]:92;px[j+1]=al>8?a[i+1]:108;px[j+2]=al>8?a[i+2]:58;px[j+3]=al;}
  const mips=coverageMips(px,1024,1024);
  for(let k=1;k<mips.length-1;k++){const d=mips[k].data;d.set(t.mipmaps[k].data.subarray(0,d.length/2),0);}
  t.image.data=px;t.mipmaps=mips;t.userData.rocPhotoBroadleaf=true;t.needsUpdate=true;
  return true;
}

// Keep the exact existing texture, material, geometry, evergreen pixels and
// seasonal shader. Optional download and deferred replacement, never awaited
// by the game startup or tile streaming pipeline. Failed loads retain the art.
function queuePhotoBroadleaf(t){
  if(typeof Image==='undefined'||typeof window==='undefined')return;
  const load=()=>{
    const img=new Image();img.onload=()=>{
      const apply=()=>{try{
        if(img.naturalWidth!==1024||img.naturalHeight!==512)return;
        const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d',{willReadFrequently:true});
        // Compose more, smaller leaf sprays from the already licensed
        // photographic atlas. This is atlas synthesis, not a flat canopy
        // color: source leaf silhouettes and transparent holes remain.
        // Each quadrant retains its original UV bounds.
        const paint=(quarter,crops)=>{
          ctx.save();ctx.beginPath();ctx.rect(quarter*512,0,512,512);ctx.clip();
          for(const [src,x,y,size,angle,brightness] of crops){
            ctx.save();ctx.translate(quarter*512+x,y);ctx.rotate(angle*Math.PI/180);
            ctx.filter='brightness('+brightness+')';
            ctx.drawImage(img,src*512,0,512,512,-size/2,-size/2,size,size);
            ctx.restore();
          }
          ctx.restore();
        };
        paint(0,[
          [0,173,225,320,-27,.76],[0,349,237,300,28,.83],
          [0,261,270,425,2,.94],[0,143,325,218,-42,.95],
          [0,340,325,235,39,1.02],[0,230,141,210,-13,1.04],
          [0,282,322,215,18,1.10]
        ]);
        paint(1,[
          [1,256,256,508,0,.87],
          [0,182,174,233,-55,.77],[0,327,172,219,47,.88],
          [0,251,274,245,1,1.04],[0,157,334,202,-68,.93],
          [0,352,329,200,66,.98],[0,280,101,170,9,1.08],
          [0,214,389,154,-24,.88]
        ]);
        const a=ctx.getImageData(0,0,1024,512).data;
        applyPhotoBroadleaf(t,a);
      }catch(e){/* optional art keeps its painted fallback */}};
      if(typeof requestIdleCallback==='function')requestIdleCallback(apply,{timeout:3000});else setTimeout(apply,0);
    };img.src=new URL('./models/trees/broadleaf-photo.webp',import.meta.url).href;
  };setTimeout(load,3000);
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
