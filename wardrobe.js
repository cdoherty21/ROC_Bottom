// Original clothing for the skinned people (our own design and code; no garment meshes from any pack or game).
// Garments are grown from the base body's own surface: every body vertex is classified by the bone that
// moves it most and by how far along that limb it lies, the vertices a garment covers are pushed out along
// the body's (welded) normal by the cloth thickness plus shape (quilting, cuffs, soles), and they keep the
// body's skin weights, so the clothes follow every animation clip exactly. The body under the clothes is cut
// away so it never pokes through. Fabric is drawn in the shader from the rest-pose position (so the weave
// stays on the cloth while it moves): knit ribs, denim twill, jersey, nylon, cotton twill and leather grain,
// with bump from screen-space derivatives and fade-out with distance (no shimmer). Detail zones (cuffs,
// waistbands, zippers, stitching, soles, belts, badges) are per-vertex part ids coloured per person.
// Rigid pieces (hood, drawstrings, beanie, ball cap, police cap) hang on bones.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';

// Parts: 0 cloth, 1 trim (ribbing, waistband), 2 metal (zip, buckle), 3 stitching, 4 sole, 5 badge, 6 belt/leather, 7 print
const PART = {cloth: 0, trim: 1, metal: 2, stitch: 3, sole: 4, badge: 5, belt: 6, print: 7};
const NEXT = {pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head',
  clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', hand_l: 'middle_01_l',
  clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', hand_r: 'middle_01_r',
  thigh_l: 'calf_l', calf_l: 'foot_l', foot_l: 'ball_l', ball_l: 'ball_leaf_l', thigh_r: 'calf_r', calf_r: 'foot_r', foot_r: 'ball_r', ball_r: 'ball_leaf_r'};

// ---- body analysis (once per body)
export function analyseBody(src, bodyVariant='standard') {
  const g = src.geometry, P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count;
  const bind = src.bindMatrix, nm = new THREE.Matrix3().getNormalMatrix(bind), names = src.boneNames;
  const bonePos = {}; names.forEach((b, i) => { bonePos[b] = new THREE.Vector3().setFromMatrixPosition(src.boneInverses[i].clone().invert()); });
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), v = new THREE.Vector3();
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(bind); pos.set([v.x, v.y, v.z], i * 3); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); }
  // Welded normals: seam duplicates share one averaged normal, so the offset surface has no cracks.
  const key = i => `${Math.round(pos[i * 3] * 4000)},${Math.round(pos[i * 3 + 1] * 4000)},${Math.round(pos[i * 3 + 2] * 4000)}`, acc = new Map();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += v.x; a[1] += v.y; a[2] += v.z; acc.set(k, a); }
  for (let i = 0; i < n; i++) { const a = acc.get(key(i)), L = Math.hypot(...a) || 1; nrm.set([a[0] / L, a[1] / L, a[2] / L], i * 3); }
  // Dominant bone and the position along that bone's segment (0 at the joint, 1 at the next joint).
  const bone = new Uint8Array(n), t = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w > bw) { bw = w; best = J.getComponent(i, k); } }
    bone[i] = best; const b = names[best], a = bonePos[b], c = bonePos[NEXT[b]];
    if (a && c) { const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1; t[i] = ((pos[i * 3] - a.x) * dx + (pos[i * 3 + 1] - a.y) * dy + (pos[i * 3 + 2] - a.z) * dz) / L2; }
  }
  const m = (maxY - minY) / 1.8; // bind units per metre (the bodies are about 1.8 m tall)
  const tri = g.index ? g.index.array : Array.from({length: n}, (_, i) => i);
  // Welded vertex ids and their neighbours (for the cloth drape pass).
  const wid = new Int32Array(n), ids = new Map(); let nw = 0;
  for (let i = 0; i < n; i++) { const k = key(i); if (!ids.has(k)) ids.set(k, nw++); wid[i] = ids.get(k); }
  const nb = Array.from({length: nw}, () => new Set());
  for (let k = 0; k < tri.length; k += 3) for (let e = 0; e < 3; e++) { const a = wid[tri[k + e]], b = wid[tri[k + (e + 1) % 3]]; if (a !== b) { nb[a].add(b); nb[b].add(a); } }
  const A = {src, n, pos, nrm, bone, t, names, bonePos, minY, maxY, m, tri, wid, nw, nb: nb.map(x => [...x]), cache: new Map(),bodyVariant};
  reshape(A,bodyVariant); return A;
}

// ---- build: the pack's bodies are superhero-muscular; reshape them into an everyday build before dressing.
// Limbs pull in toward their bones and the chest narrows (a displacement field, smoothed across the mesh so
// shoulders and hips blend), then a volume-keeping (Taubin) smoothing pass softens the muscle definition.
// Hands, head and feet stay exactly as modelled.
const BUILD = {upperarm: .72, forearm: .86, clavicle: .76, thigh: .9, calf: .93, spine_03: .87, spine_02: .9, spine_01: .95, pelvis: .99, neck_01: .93};
const BUILD_VARIANT={
  // Only named cast use these alternate bodies. Reduce exaggerated upper-arm
  // and shoulder muscles without moving the skeleton or altering contacts.
  slim:{upperarm:.43,forearm:.65,clavicle:.56,thigh:.80,calf:.86,spine_03:.76,spine_02:.82,spine_01:.91,pelvis:.95},
  average:{upperarm:.50,forearm:.72,clavicle:.61,thigh:.85,calf:.90,spine_03:.82,spine_02:.87,spine_01:.95,pelvis:.98},
  broad:{upperarm:.56,forearm:.76,clavicle:.67,thigh:.90,calf:.94,spine_03:.88,spine_02:.97,spine_01:1.06,pelvis:1.025},
};
function reshape(A,variant='standard') {
  const natural=variant.startsWith('natural-'),kind=variant.replace('natural-','');
  const anatomical={upperarm:.98,forearm:.99,clavicle:.98,thigh:.99,calf:.99,spine_03:.99,spine_02:1,spine_01:1,pelvis:1,neck_01:1};
  const fitted={slim:{upperarm:.91,forearm:.93,clavicle:.95,thigh:.93,calf:.96,spine_03:.93,spine_02:.94,spine_01:.95,pelvis:.96},average:{},broad:{upperarm:1.05,forearm:1.04,clavicle:1.02,thigh:1.05,calf:1.02,spine_03:1.04,spine_02:1.08,spine_01:1.12,pelvis:1.06}};
  const build=natural?{...anatomical,...fitted[kind]}:{...BUILD,...BUILD_VARIANT[variant]};
  const {pos, wid, nw, nb, names, bonePos} = A, n = A.n, rep = new Int32Array(nw).fill(-1);
  for (let i = 0; i < n; i++) if (rep[wid[i]] < 0) rep[wid[i]] = i;
  const D = new Float32Array(nw * 3), pin = new Uint8Array(nw), s = new Float32Array(nw);
  for (let w = 0; w < nw; w++) {
    const i = rep[w], b = names[A.bone[i]], key = b.replace(/_[lr]$/, ''), f = build[key];
    const reg = /^(upperarm|lowerarm)/.test(b) ? 'limb' : /^(thigh|calf|clavicle)/.test(b) ? 'limb' : f ? 'torso' : 'fixed';
    if (!f) { pin[w] = 1; continue; }
    s[w] = 1; const p = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const fk = /^lowerarm/.test(b) ? build.forearm : f;
    if (reg === 'limb') {
      const a = bonePos[b], c = bonePos[NEXT[b]]; if (!a || !c) continue;
      const ax = new THREE.Vector3().subVectors(c, a), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(ax) / ax.lengthSq()));
      const q = a.clone().addScaledVector(ax, t), r = p.clone().sub(q).multiplyScalar(fk - 1);
      D.set([r.x, r.y, r.z], w * 3);
    } else {
      const c = bonePos[b]; D.set([(p.x - c.x) * (fk - 1), 0, (p.z - c.z) * (fk - 1) * .7], w * 3);
    }
  }
  // Smooth the displacement field (pinned vertices hold zero), so different axes blend without seams.
  const T = new Float32Array(nw * 3);
  for (let it = 0; it < 16; it++) {
    for (let w = 0; w < nw; w++) { if (pin[w]) { T[w * 3] = T[w * 3 + 1] = T[w * 3 + 2] = 0; continue; }
      let x = 0, y = 0, z = 0; const L = nb[w]; for (const o of L) { x += D[o * 3]; y += D[o * 3 + 1]; z += D[o * 3 + 2]; }
      const k = L.length || 1; T[w * 3] = D[w * 3] * .5 + x / k * .5; T[w * 3 + 1] = D[w * 3 + 1] * .5 + y / k * .5; T[w * 3 + 2] = D[w * 3 + 2] * .5 + z / k * .5; }
    D.set(T);
  }
  // Smoothing strength fades to zero toward the pinned parts.
  for (let it = 0; it < 4; it++) { const S = s.slice(); for (let w = 0; w < nw; w++) if (!pin[w]) { let a = 0; for (const o of nb[w]) a += S[o]; s[w] = Math.min(S[w], a / (nb[w].length || 1)); } }
  const P = new Float32Array(nw * 3); for (let w = 0; w < nw; w++) for (let c = 0; c < 3; c++) P[w * 3 + c] = pos[rep[w] * 3 + c] + D[w * 3 + c];
  const Q = new Float32Array(nw * 3);
  for (let it = 0; it < (natural?10:40); it++) {
    const lam = it % 2 ? -.53 : .5;
    for (let w = 0; w < nw; w++) { const L = nb[w], k = L.length; let x = 0, y = 0, z = 0; for (const o of L) { x += P[o * 3]; y += P[o * 3 + 1]; z += P[o * 3 + 2]; }
      const g = k ? lam * s[w] : 0; Q[w * 3] = P[w * 3] + g * (x / (k || 1) - P[w * 3]); Q[w * 3 + 1] = P[w * 3 + 1] + g * (y / (k || 1) - P[w * 3 + 1]); Q[w * 3 + 2] = P[w * 3 + 2] + g * (z / (k || 1) - P[w * 3 + 2]); }
    P.set(Q);
  }
  for (let i = 0; i < n; i++) { const w = wid[i]; pos[i * 3] = P[w * 3]; pos[i * 3 + 1] = P[w * 3 + 1]; pos[i * 3 + 2] = P[w * 3 + 2]; }
  // New welded normals, and a body geometry carrying the new shape (mesh space).
  const acc = new Float32Array(nw * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let k = 0; k < A.tri.length; k += 3) {
    a.fromArray(pos, A.tri[k] * 3); b.fromArray(pos, A.tri[k + 1] * 3); c.fromArray(pos, A.tri[k + 2] * 3);
    b.sub(a); c.sub(a); b.cross(c); for (let e = 0; e < 3; e++) { const w = wid[A.tri[k + e]]; acc[w * 3] += b.x; acc[w * 3 + 1] += b.y; acc[w * 3 + 2] += b.z; }
  }
  for (let i = 0; i < n; i++) { const w = wid[i]; a.set(acc[w * 3], acc[w * 3 + 1], acc[w * 3 + 2]); if (a.lengthSq() > 1e-20) A.nrm.set(a.normalize().toArray(), i * 3); }
  const inv = new THREE.Matrix4().copy(A.src.bindMatrix).invert(), nm = new THREE.Matrix3().getNormalMatrix(inv);
  const mp = new Float32Array(n * 3), mn = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a.fromArray(pos, i * 3).applyMatrix4(inv); mp.set(a.toArray(), i * 3); a.fromArray(A.nrm, i * 3).applyMatrix3(nm).normalize(); mn.set(a.toArray(), i * 3); }
  const geo = A.src.geometry.clone(); geo.setAttribute('position', new THREE.BufferAttribute(mp, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(mn, 3));
  geo.computeBoundingSphere(); A.src = {...A.src, geometry: geo};
}

// ---- coverage rules (A: analysis, i: vertex) — distances in metres via A.m
const nameOf = (A, i) => A.names[A.bone[i]];
const Y = (A, i) => A.pos[i * 3 + 1], X = (A, i) => A.pos[i * 3], X_ = X, Z = (A, i) => A.pos[i * 3 + 2];
const TORSO = /^(spine_0[123]|clavicle_[lr]|neck_01|pelvis)$/;
function region(A, i) {
  const b = nameOf(A, i);
  if (TORSO.test(b)) return 'torso';
  if (/^upperarm/.test(b)) return 'upperarm'; if (/^lowerarm/.test(b)) return 'forearm';
  if (/^(hand|index|middle|ring|pinky|thumb)/.test(b)) return 'hand';
  if (/^thigh/.test(b)) return 'thigh'; if (/^calf/.test(b)) return 'calf'; if (/^(foot|ball)/.test(b)) return 'foot';
  return 'head';
}
const levels = A => { const P = A.bonePos, m = A.m; return {
  waist: P.pelvis.y + .05 * m, hip: P.pelvis.y, collar: P.neck_01.y - .015 * m, chest: P.spine_03.y, foot: A.minY,
  ankle: A.minY + .11 * m, mid: (P.spine_01.y + P.spine_02.y) / 2 }; };

// Garment designs. cover(A, i, L) -> covered?; shape(A, i, L) -> extra offset (m); part(A, i, L) -> PART.
const TOPS = {
  hoodie: {thick: .016, hang: .97, ease: (A, i, L) => { const r = region(A, i); return r === 'upperarm' || r === 'forearm' ? .05 : .045; }, drape: 48, pattern: 'knit', hood: true, strings: true,
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i), t = A.t[i];
      if (r === 'torso') return y > L.hip - .01 * A.m && !(nameOf(A, i) === 'neck_01' && y > L.collar);
      return r === 'upperarm' || (r === 'forearm' && t < .97); },
    shape: (A, i, L) => { const r = region(A, i), y = Y(A, i), t = A.t[i];
      return (r === 'forearm' && t > .82 ? .006 : 0) + (r === 'torso' && y < L.hip + .03 * A.m ? .006 : 0); },
    part: (A, i, L) => { const r = region(A, i), y = Y(A, i), x = X(A, i), z = Z(A, i), t = A.t[i];
      if (r === 'forearm' && t > .84) return PART.trim; if (r === 'torso' && y < L.hip + .035 * A.m) return PART.trim;
      const pk = r === 'torso' && z > 0 && Math.abs(x) < .12 * A.m && y > L.hip - .01 * A.m && y < L.hip + .15 * A.m; // kangaroo pocket
      if (pk && (Math.abs(Math.abs(x) - .12 * A.m) < .012 * A.m || Math.abs(y - (L.hip + .15 * A.m)) < .01 * A.m)) return PART.stitch;
      return PART.cloth; } },
  tee: {thick: .008, hang: .86, ease: (A, i, L) => { const r = region(A, i); return r === 'upperarm' || r === 'forearm' ? .035 : .045; }, drape: 36, pattern: 'jersey',
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i);
      if (r === 'torso') return y > L.hip + .02 * A.m && !(nameOf(A, i) === 'neck_01' && y > L.collar - .02 * A.m);
      return r === 'upperarm' && A.t[i] < .5; },
    shape: () => 0,
    part: (A, i, L) => { const r = region(A, i), y = Y(A, i), x = X(A, i), z = Z(A, i);
      if (r === 'upperarm' && A.t[i] > .42) return PART.trim; if (r === 'torso' && y > L.collar - .05 * A.m && nameOf(A, i) === 'neck_01') return PART.trim;
      if (r === 'torso' && z > 0 && x > .04 * A.m && x < .09 * A.m && y > L.collar - .15 * A.m && y < L.collar - .1 * A.m) return PART.print; // small upper-left-chest logo
      return PART.cloth; } },
  crew: {thick: .011, hang: .9, ease: (A, i, L) => { const r = region(A, i); return r === 'upperarm' || r === 'forearm' ? .04 : .035; }, drape: 44, pattern: 'knit',
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i);
      if (r === 'torso') return y > L.hip + .005 * A.m && !(nameOf(A, i) === 'neck_01' && y > L.collar - .01 * A.m);
      return r === 'upperarm' || (r === 'forearm' && A.t[i] < .95); },
    shape: (A, i) => region(A, i) === 'forearm' && A.t[i] > .85 ? .004 : 0,
    part: (A, i, L) => { const r = region(A, i), y = Y(A, i);
      if ((r === 'forearm' && A.t[i] > .86) || (r === 'torso' && y < L.hip + .04 * A.m) || (nameOf(A, i) === 'neck_01')) return PART.trim; return PART.cloth; } },
  puffer: {thick: .028, hang: 1.0, ease: (A, i, L) => { const r = region(A, i); return r === 'upperarm' || r === 'forearm' ? .045 : .04; }, drape: 48, pattern: 'nylon', zip: true,
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i);
      if (r === 'torso') return y > L.hip - .025 * A.m && !(nameOf(A, i) === 'neck_01' && y > L.collar + .03 * A.m);
      return r === 'upperarm' || (r === 'forearm' && A.t[i] < .97); },
    shape: (A, i, L) => { const r = region(A, i), m = A.m; // quilted channels: bulge between stitched seams
      if (r === 'torso') return .014 * Math.pow(Math.abs(Math.sin(Math.PI * (Y(A, i) - L.hip) / (.085 * m))), .6) + (nameOf(A, i) === 'neck_01' ? .008 : 0);
      if (r === 'upperarm' || r === 'forearm') return .011 * Math.pow(Math.abs(Math.sin(Math.PI * (A.t[i] + (r === 'forearm' ? 1 : 0)) * 3.2)), .6);
      return 0; },
    part: (A, i, L) => { const r = region(A, i), x = X(A, i), z = Z(A, i);
      if (r === 'torso' && z > 0 && Math.abs(x) < .007 * A.m) return PART.metal;
      if (r === 'forearm' && A.t[i] > .9) return PART.trim; if (r === 'torso' && Y(A, i) < L.hip - .005 * A.m) return PART.trim; return PART.cloth; } },
  uniform: {thick: .01, hang: .88, ease: (A, i, L) => { const r = region(A, i); return r === 'upperarm' || r === 'forearm' ? .035 : .03; }, drape: 40, pattern: 'twill',
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i);
      if (r === 'torso') return y > L.hip + .01 * A.m && !(nameOf(A, i) === 'neck_01' && y > L.collar + .01 * A.m);
      return r === 'upperarm' || (r === 'forearm' && A.t[i] < .95); },
    shape: (A, i, L) => (nameOf(A, i) === 'neck_01' ? .006 : 0),
    part: (A, i, L) => { const r = region(A, i), x = X(A, i), y = Y(A, i), z = Z(A, i), m = A.m;
      if (r === 'torso' && z > 0 && Math.abs(x - .1 * m) < .025 * m && Math.abs(y - (L.chest - .02 * m)) < .03 * m) return PART.badge; // badge over the heart (body's left is +x)
      if (r === 'upperarm' && A.t[i] > .12 && A.t[i] < .32 && Math.abs(z) < .04 * m) return PART.print; // shoulder patch
      if (r === 'torso' && z > 0 && Math.abs(x) < .006 * m) return PART.stitch; // button placket
      return PART.cloth; } },
};
const BOTTOMS = {
  jeans: {thick: .007, ease: (A, i, L) => region(A, i) === 'torso' ? .003 : .024, drape: 16, pattern: 'denim',
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i);
      if (r === 'torso') return y < L.waist; return r === 'thigh' || (r === 'calf' && A.t[i] < .97); },
    shape: (A, i) => region(A, i) === 'calf' && A.t[i] > .8 ? .005 : 0,
    part: (A, i, L) => { const r = region(A, i), y = Y(A, i), x = X(A, i), z = Z(A, i), m = A.m;
      if (r === 'torso' && y > L.waist - .04 * m) return z > 0 && Math.abs(x) < .012 * m ? PART.metal : PART.trim; // waistband and button
      if (r === 'torso' && z < 0 && y > L.waist - .2 * m && y < L.waist - .05 * m && Math.abs(Math.abs(x) - .1 * m) < .055 * m) // back pockets
        return Math.abs(Math.abs(x) - .1 * m) > .042 * m || y < L.waist - .185 * m ? PART.stitch : PART.cloth;
            if (r === 'calf' && A.t[i] > .9) return PART.trim; // hem
      return PART.cloth; } },
  chinos: {thick: .007, ease: (A, i, L) => region(A, i) === 'torso' ? .003 : .028, drape: 16, pattern: 'twill', belt: true,
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i); if (r === 'torso') return y < L.waist; return r === 'thigh' || (r === 'calf' && A.t[i] < .97); },
    shape: (A, i, L) => region(A, i) === 'torso' && Y(A, i) > L.waist - .035 * A.m ? .004 : 0,
    part: (A, i, L) => { const r = region(A, i), y = Y(A, i), x = X(A, i), z = Z(A, i), m = A.m;
      if (r === 'torso' && y > L.waist - .035 * m) return z > 0 && Math.abs(x) < .025 * m ? PART.metal : PART.belt;
      if (r === 'calf' && A.t[i] > .92) return PART.trim; return PART.cloth; } },
  slacks: {thick: .007, ease: (A, i, L) => region(A, i) === 'torso' ? .003 : .028, drape: 16, pattern: 'twill', belt: true, // uniform trousers with a duty belt
    cover: (A, i, L) => { const r = region(A, i), y = Y(A, i); if (r === 'torso') return y < L.waist + .01 * A.m; return r === 'thigh' || (r === 'calf' && A.t[i] < .97); },
    shape: (A, i, L) => region(A, i) === 'torso' && Y(A, i) > L.waist - .05 * A.m ? .012 : 0,
    part: (A, i, L) => { const r = region(A, i), y = Y(A, i), x = X(A, i), z = Z(A, i), m = A.m;
      if (r === 'torso' && y > L.waist - .05 * m) return z > 0 && Math.abs(x) < .03 * m ? PART.metal : PART.belt;
      if ((r === 'thigh' || r === 'calf') && Math.abs(Math.abs(x) - Math.abs(A.bonePos[nameOf(A, i)].x)) > .06 * m && Math.abs(z - A.bonePos[nameOf(A, i)].z) < .01 * m) return PART.print; // trouser stripe
      return PART.cloth; } },
};
const FEET = {
  sneakers: {thick: .012, ease: .008, drape: 6, pattern: 'leather',
    cover: (A, i, L) => { const r = region(A, i); return r === 'foot' || (r === 'calf' && A.t[i] > .93); },
    shape: (A, i, L) => { const y = Y(A, i); return y < L.foot + .03 * A.m ? .01 : 0; },
    part: (A, i, L) => { const y = Y(A, i), z = Z(A, i) - A.bonePos[nameOf(A, i)].z, m = A.m;
      if (y < L.foot + .028 * m) return PART.sole; if (region(A, i) === 'calf') return PART.trim;
      if (nameOf(A, i).startsWith('foot') && y > L.foot + .06 * m && Math.abs(X(A, i) - A.bonePos[nameOf(A, i)].x) < .022 * m && z > .02 * m) return PART.stitch; // laces
      return PART.cloth; } },
  boots: {thick: .014, ease: .01, drape: 6, pattern: 'leather',
    cover: (A, i, L) => { const r = region(A, i); return r === 'foot' || (r === 'calf' && A.t[i] > .78); },
    shape: (A, i, L) => (Y(A, i) < L.foot + .03 * A.m ? .008 : 0) + (region(A, i) === 'calf' ? .005 : 0),
    part: (A, i, L) => { const y = Y(A, i), m = A.m; if (y < L.foot + .03 * m) return PART.sole; if (region(A, i) === 'calf' && A.t[i] < .81) return PART.trim; return PART.cloth; } },
};
TOPS.fleece = {...TOPS.hoodie, thick:.022, ease:.068, hang:1};
BOTTOMS.sweats = {
  ...BOTTOMS.chinos, pattern:'knit', belt:false,
  ease: (A, i) => region(A, i) === 'torso' ? .005 : .048,
  part: (A, i) => region(A, i) === 'calf' && A.t[i] > .88 ? PART.trim : PART.cloth,
};
BOTTOMS.shorts = {
  ...BOTTOMS.chinos,
  cover: (A, i, L) => region(A, i) === 'torso' ? Y(A, i) < L.waist : region(A, i) === 'thigh' && A.t[i] < .83,
};
TOPS.contrast = {
  ...TOPS.hoodie,
  part: (A, i, L) => region(A, i) === 'torso' ? TOPS.hoodie.part(A, i, L) : PART.trim,
};
TOPS.vest = {
  ...TOPS.puffer,
  shape: (A, i, L) => region(A, i) === 'torso' ? TOPS.puffer.shape(A, i, L) : 0,
  part: (A, i, L) => region(A, i) === 'torso' ? TOPS.puffer.part(A, i, L) : PART.trim,
};


const patrolSleeve = (A,i,L) => region(A,i)==='upperarm' && A.t[i]<.59;
const patrolTorso = (A,i,L) => region(A,i)==='torso' && Y(A,i)>L.hip+.012*A.m &&
  !(nameOf(A,i)==='neck_01'&&Y(A,i)>L.collar);
const patrolPatch = (A,i) => region(A,i)==='upperarm'&&A.t[i]>.10&&A.t[i]<.32&&Math.abs(Z(A,i)-A.bonePos[nameOf(A,i)].z)<.045*A.m;
TOPS.cityPatrol = {...TOPS.uniform, hang:1.0,
  cover:(A,i,L)=>patrolTorso(A,i,L)||patrolSleeve(A,i,L),
  shape:(A,i,L)=>patrolTorso(A,i,L)&&Y(A,i)<L.collar-.035*A.m?.029:0,
  part:(A,i,L)=>{
    if(patrolPatch(A,i))return PART.print;
    if(region(A,i)==='upperarm'||Y(A,i)>L.collar-.04*A.m)return PART.trim;
    const y=Y(A,i),m=A.m, x=X(A,i);
    if(Math.abs(Math.abs(x)-.12*m)<.009*m||y<L.hip+.055*m)return PART.stitch;
    return PART.cloth;
  }};
TOPS.statePatrol = {...TOPS.uniform,
  cover:(A,i,L)=>patrolTorso(A,i,L)||patrolSleeve(A,i,L),
  shape:(A,i,L)=>region(A,i)==='torso'&&Y(A,i)>L.collar-.055*A.m?.013:0,
  part:(A,i,L)=>patrolPatch(A,i)?PART.print:TOPS.uniform.part(A,i,L)};
BOTTOMS.patrolSlacks={...BOTTOMS.slacks,thick:.018,ease:.060,drape:28,
  shape:(A,i,L)=>region(A,i)==='torso'&&Y(A,i)>L.waist-.05*A.m?.012:.004,
  part:(A,i,L)=>{const r=region(A,i),b=A.bonePos[nameOf(A,i)],m=A.m;
    if(r==='thigh'||r==='calf')return Math.abs(X(A,i))>Math.abs(b.x)+.025*m&&Math.abs(Z(A,i)-b.z)<.045*m?PART.print:PART.cloth;
    return BOTTOMS.slacks.part(A,i,L);}};

// Turnout gear is original visual-only clothing with bulky fitted cuts.
TOPS.turnoutCoat={...TOPS.uniform,thick:.031,hang:1.06,ease:(A,i)=>region(A,i)==='hand'?.001:.065,drape:46,pattern:'twill',
  cover:(A,i,L)=>region(A,i)==='torso'?Y(A,i)>L.hip-.055*A.m&&!(nameOf(A,i)==='neck_01'&&Y(A,i)>L.collar+.035*A.m):['upperarm','forearm','hand'].includes(region(A,i)),
  shape:(A,i,L)=>region(A,i)==='hand'?-.017:region(A,i)==='torso'&&Y(A,i)<L.hip-.025*A.m?.008:0,
  part:(A,i,L)=>region(A,i)==='hand'?PART.belt:Math.abs(X(A,i))<.012*A.m&&region(A,i)==='torso'&&Z(A,i)>A.bonePos.spine_03.z?PART.stitch:PART.cloth};
BOTTOMS.turnoutPants={...BOTTOMS.patrolSlacks,thick:.024,ease:.078,pattern:'twill',drape:36,
  part:(A,i,L)=>region(A,i)==='thigh'&&A.t[i]>.79||region(A,i)==='calf'&&A.t[i]<.17?PART.trim:PART.cloth,
  shape:(A,i,L)=>region(A,i)==='thigh'&&A.t[i]>.78||region(A,i)==='calf'&&A.t[i]<.18?.016:.009};
export const WARDROBE = {tops: Object.keys(TOPS), bottoms: Object.keys(BOTTOMS), feet: Object.keys(FEET), hats: ['beanie', 'cap', 'police', 'campaign', 'fireHelmet']};

// ---- geometry
function garmentGeometry(A, kind, design) {
  const ck = kind; if (A.cache.has(ck)) return A.cache.get(ck);
  const L = levels(A), n = A.n, cov = new Uint8Array(n), pos = new Float32Array(n * 3), part = new Float32Array(n), m = A.m;
  for (let i = 0; i < n; i++) cov[i] = design.cover(A, i, L) ? 1 : 0;
  const inv = new THREE.Matrix4().copy(A.src.bindMatrix).invert(), v = new THREE.Vector3();
  // Drape: start on the body pushed out by the cloth thickness, then smooth the surface many times while
  // keeping it at least that far outside the body and at most `ease` further out. Cloth bridges the
  // valleys between muscles instead of following them; shape details (quilting, cuffs) go on afterwards.
  const NW = A.nw, rep = new Int32Array(NW).fill(-1), on = new Uint8Array(NW);
  for (let i = 0; i < n; i++) { const w = A.wid[i]; if (rep[w] < 0) rep[w] = i; if (cov[i]) on[w] = 1; }
  const P = new Float32Array(NW * 3), Q = new Float32Array(NW * 3), lo = design.thick * m, HI = new Float32Array(NW);
  for (let w = 0; w < NW; w++) HI[w] = (design.thick + (typeof design.ease === 'function' ? design.ease(A, rep[w], L) : design.ease ?? .02)*(A.bodyVariant!=='standard'&&kind==='tee'?.65:1)) * m;
  // Hang: below the chest a sweatshirt or jacket falls straight from the chest instead of following the
  // waist. Each torso vertex gets a minimum distance so its horizontal cross-section is at least `hang`
  // times the chest's (an ellipse measured from the body, front and back separately).
  const LO = new Float32Array(NW).fill(lo);
  if (design.hang) {
    const cz = A.bonePos.spine_03.z, cx = A.bonePos.spine_03.x; let X = 0, F = 0, B = 0;
    for (let i = 0; i < n; i++) if (region(A, i) === 'torso' && /^spine/.test(nameOf(A, i)) && Math.abs(Y(A, i) - L.chest + .04 * m) < .04 * m) {
      X = Math.max(X, Math.abs(X_(A, i) - cx)); const dz = Z(A, i) - cz; if (dz > 0) F = Math.max(F, dz); else B = Math.max(B, -dz); }
    for (let w = 0; w < NW; w++) {
      const i = rep[w]; if (!on[w] || region(A, i) !== 'torso') continue;
      const y = Y(A, i); if (y > L.chest - .04 * m || y < L.hip - .1 * m) continue;
      const dx = X_(A, i) - cx, dz = Z(A, i) - cz, r = Math.hypot(dx, dz) || 1e-6, ux = dx / r, uz = dz / r;
      const ez = dz > 0 ? F : B, re = design.hang / Math.sqrt((ux / (X || 1)) ** 2 + (uz / (ez || 1)) ** 2); // ellipse radius toward this vertex
      const fade = Math.min(1, (L.chest - .04 * m - y) / (.08 * m)); // blend in below the chest
      const need = (re - r) * fade; if (need <= 0) continue;
      const along = Math.max(.25, ux * A.nrm[i * 3] + uz * A.nrm[i * 3 + 2]); // horizontal gap -> distance along the normal
      LO[w] = Math.max(lo, Math.min(need / along, .09 * m)); HI[w] = Math.max(HI[w], LO[w] + .01 * m);
    }
  }
  // Bridge: woven or knit cloth spans hollows instead of following them, across the chest (between pecs or
  // breasts) and down from the chest to the stomach. The body's front profile is replaced by its upper convex
  // hull in horizontal slices and in vertical columns; each front vertex gets at least the gap to that hull.
  const DIR = new Float32Array(NW * 3); // direction the cloth stands off the body (the normal, or forward when bridging)
  for (let w = 0; w < NW; w++) { const i = rep[w]; DIR[w * 3] = A.nrm[i * 3]; DIR[w * 3 + 1] = A.nrm[i * 3 + 1]; DIR[w * 3 + 2] = A.nrm[i * 3 + 2]; }
  const bridge = design.bridge ?? 1;
  if (bridge > 0) {
    const cz = A.bonePos.spine_03.z, front = [], step = .01 * m;
    for (let w = 0; w < NW; w++) { const i = rep[w]; if (!on[w] || region(A, i) !== 'torso' || A.nrm[i * 3 + 2] < .2 || Z(A, i) < cz) continue; // hull input
      const y = Y(A, i); if (y > L.collar - .03 * m || y < L.hip) continue; front.push(w); }
    const need = new Float32Array(NW), hull = pts => { // upper hull of [u, z] sorted by u (monotone chain)
      const H = []; for (const p of pts) { while (H.length >= 2) { const [a, b] = [H[H.length - 2], H[H.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0) H.pop(); else break; } H.push(p); } return H; };
    const at = (H, u) => { for (let k = 1; k < H.length; k++) if (u <= H[k][0]) { const [a, b] = [H[k - 1], H[k]], t = (u - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; } return H[H.length - 1][1]; };
    for (const axis of [0, 1]) { // 0: horizontal slices (u = x), 1: vertical columns (u = y)
      const bins = new Map();
      for (const w of front) { const i = rep[w], key = Math.round((axis ? X(A, i) : Y(A, i)) / step); (bins.get(key) || bins.set(key, []).get(key)).push(w); }
      for (const list of bins.values()) {
        if (list.length < 3) continue;
        const pts = list.map(w => [axis ? Y(A, rep[w]) : X(A, rep[w]), Z(A, rep[w]), w]).sort((a, b) => a[0] - b[0]), H = hull(pts);
        for (const [u, z, w] of pts) need[w] = Math.max(need[w], at(H, u) - z);
      }
    }
    // Only cloth that faces forward is lifted (the lift is along the normal, so side-facing cloth would flare out);
    // the drape pass then blends the edge of the lifted area into the rest.
    // Lifted cloth moves straight forward (+z), not along the body normal: in a hollow the normals face each
    // other and would cross and fold. The lift fades out over 1.5 cm of hull gap at its edge.
    for (const w of front) { const i = rep[w]; if (need[w] < .002 * m) continue;
      const k = Math.min(1, (need[w] - .002 * m) / (.015 * m)), nx = A.nrm[i * 3] * (1 - k), ny = A.nrm[i * 3 + 1] * (1 - k), nz = A.nrm[i * 3 + 2] * (1 - k) + k, L2 = Math.hypot(nx, ny, nz);
      DIR[w * 3] = nx / L2; DIR[w * 3 + 1] = ny / L2; DIR[w * 3 + 2] = nz / L2;
      LO[w] = Math.max(LO[w], lo + Math.min(.05 * m, need[w] * bridge) / Math.max(.3, DIR[w * 3 + 2])); HI[w] = Math.max(HI[w], LO[w] + .006 * m); }
  }
  for (let w = 0; w < NW; w++) { const i = rep[w]; for (let c = 0; c < 3; c++) P[w * 3 + c] = A.pos[i * 3 + c] + DIR[w * 3 + c] * LO[w]; }
  for (let it = 0; it < (design.drape ?? 14); it++) {
    for (let w = 0; w < NW; w++) {
      const list = A.nb[w]; if (!on[w] || !list.length) { Q[w * 3] = P[w * 3]; Q[w * 3 + 1] = P[w * 3 + 1]; Q[w * 3 + 2] = P[w * 3 + 2]; continue; }
      let ax = 0, ay = 0, az = 0, k = 0; for (const o of list) if (on[o]) { ax += P[o * 3]; ay += P[o * 3 + 1]; az += P[o * 3 + 2]; k++; }
      if (!k) { Q[w * 3] = P[w * 3]; Q[w * 3 + 1] = P[w * 3 + 1]; Q[w * 3 + 2] = P[w * 3 + 2]; continue; }
      const i = rep[w]; let x = P[w * 3] * .4 + ax / k * .6, y = P[w * 3 + 1] * .4 + ay / k * .6, z = P[w * 3 + 2] * .4 + az / k * .6;
      const bx = A.pos[i * 3], by = A.pos[i * 3 + 1], bz = A.pos[i * 3 + 2], nx = DIR[w * 3], ny = DIR[w * 3 + 1], nz = DIR[w * 3 + 2];
      // Only the distance from the body changes (no sliding along the surface, so hems and cuffs stay put).
      const d = Math.min(HI[w], Math.max(LO[w], (x - bx) * nx + (y - by) * ny + (z - bz) * nz));
      Q[w * 3] = bx + nx * d; Q[w * 3 + 1] = by + ny * d; Q[w * 3 + 2] = bz + nz * d;
    }
    P.set(Q);
  }
  // The anatomical male chest is a real body under a tee, not two
  // isolated sculpted pecs. Bridge the fabric across the central chest
  // with a measured horizontal envelope; never penetrate the skin.
  if(A.bodyVariant.startsWith('natural-')&&['tee','crew'].includes(kind)){
    const front=[],z0=A.bonePos.spine_03.z,mid=L.chest-.035*m,rx=.185*m,bands=new Map();
    for(let w=0;w<NW;w++){const i=rep[w],x=X(A,i),y=Y(A,i),z=Z(A,i);if(!on[w]||region(A,i)!=='torso'||Math.abs(x)>rx||y<mid-.13*m||y>mid+.085*m||z<=z0+.01*m)continue;
      const k=Math.round(y/(.018*m));front.push([w,k]);bands.set(k,Math.max(bands.get(k)||0,P[w*3+2]-z0));}
    const chestPeak=Math.max(.04*m,...bands.values())+.004*m;
    for(const [w,k] of front){const i=rep[w],x=X(A,i),y=Y(A,i),z=Z(A,i),local=Math.max(bands.get(k)||0,(bands.get(k-1)||0)*.98,(bands.get(k+1)||0)*.98);
      const across=1-.22*(x/rx)**2,vertical=Math.sin(Math.PI*Math.max(0,Math.min(1,(y-(mid-.13*m))/(.215*m))));
      const peak=local+(chestPeak-local)*Math.min(1,vertical*1.7);
      const target=z0+peak*across,minimum=z+.008*m,t=Math.max(0,vertical)*1.00*Math.min(1,(rx-Math.abs(x))/(.035*m));
      P[w*3+2]=Math.max(minimum,P[w*3+2]+(Math.max(minimum,target)-P[w*3+2])*t);}
  }
  // Hems, cuffs and necklines: the cut follows mesh edges and zigzags, so straighten each opening by
  // relaxing its boundary vertices along the boundary (each toward the mean of its boundary neighbours).
  const edge = new Uint8Array(NW);
  for (let w = 0; w < NW; w++) if (on[w]) for (const o of A.nb[w]) if (!on[o]) { edge[w] = 1; break; }
  for (let it = 0; it < 12; it++) {
    Q.set(P);
    for (let w = 0; w < NW; w++) { if (!edge[w]) continue; let y = 0, k = 0;
      for (const o of A.nb[w]) if (edge[o]) { y += P[o * 3 + 1]; k++; }
      if (k >= 2) Q[w * 3 + 1] = P[w * 3 + 1] * .3 + y / k * .7; } // height only: the opening keeps its girth
    P.set(Q);
  }
  for (let i = 0; i < n; i++) {
    const w = A.wid[i], extra = (cov[i] ? design.shape(A, i, L) : 0) * m;
    v.set(P[w * 3] + A.nrm[i * 3] * extra, P[w * 3 + 1] + A.nrm[i * 3 + 1] * extra, P[w * 3 + 2] + A.nrm[i * 3 + 2] * extra).applyMatrix4(inv);
    pos.set([v.x, v.y, v.z], i * 3); part[i] = cov[i] ? design.part(A, i, L) : 0;
  }
  const keep = []; for (let k = 0; k < A.tri.length; k += 3) { const a = A.tri[k], b = A.tri[k + 1], c = A.tri[k + 2]; if (cov[a] && cov[b] && cov[c]) keep.push(a, b, c); }
  const src = A.src.geometry, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // Shading normals from the garment's own (draped) surface, welded across seams; the body's normals would
  // draw every muscle back onto the cloth.
  const acc = new Float32Array(A.nw * 3), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fa = new THREE.Vector3(), fb = new THREE.Vector3(), fc = new THREE.Vector3();
  for (let k = 0; k < keep.length; k += 3) {
    fa.fromArray(pos, keep[k] * 3); fb.fromArray(pos, keep[k + 1] * 3); fc.fromArray(pos, keep[k + 2] * 3);
    e1.subVectors(fb, fa); e2.subVectors(fc, fa); e1.cross(e2); // area-weighted face normal
    for (let e = 0; e < 3; e++) { const w = A.wid[keep[k + e]]; acc[w * 3] += e1.x; acc[w * 3 + 1] += e1.y; acc[w * 3 + 2] += e1.z; }
  }
  const nrm = new Float32Array(n * 3), nm = new THREE.Matrix3().getNormalMatrix(inv);
  for (let i = 0; i < n; i++) { const w = A.wid[i]; v.set(acc[w * 3], acc[w * 3 + 1], acc[w * 3 + 2]);
    if (v.lengthSq() < 1e-20) v.set(A.nrm[i * 3], A.nrm[i * 3 + 1], A.nrm[i * 3 + 2]).applyMatrix3(nm); nrm.set(v.normalize().toArray(), i * 3); }
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('skinIndex', src.attributes.skinIndex); geo.setAttribute('skinWeight', src.attributes.skinWeight);
  geo.setAttribute('rocRest', new THREE.BufferAttribute(A.pos, 3)); geo.setAttribute('rocRestN', new THREE.BufferAttribute(A.nrm, 3));
  geo.setAttribute('rocPart', new THREE.BufferAttribute(part, 1));
  geo.setIndex(keep); geo.computeBoundingSphere();
  const out = {geo, cov}; A.cache.set(ck, out); return out;
}
// The body with everything a set of garments covers cut away (cached per combination).
export function bodyUnder(A, kinds) {
  const ck = 'body:' + kinds.join('+'); if (A.cache.has(ck)) return A.cache.get(ck);
  const covered = new Uint8Array(A.n);
  for (const k of kinds) { const g = A.cache.get(k); if (g) for (let i = 0; i < A.n; i++) covered[i] |= g.cov[i]; }
  const keep = []; for (let k = 0; k < A.tri.length; k += 3) { const a = A.tri[k], b = A.tri[k + 1], c = A.tri[k + 2]; if (!(covered[a] && covered[b] && covered[c])) keep.push(a, b, c); }
  const src = A.src.geometry, h = new THREE.BufferGeometry();
  for (const [k, at] of Object.entries(src.attributes)) h.setAttribute(k, at);
  h.setIndex(keep); h.computeBoundingSphere(); A.cache.set(ck, h); return h;
}

// ---- fabric shader
const PATTERN = {knit: 0, denim: 1, jersey: 2, nylon: 3, twill: 4, leather: 5};
const FABRIC = {knit: {rough: .92, sheen: 0}, denim: {rough: .88}, jersey: {rough: .9}, nylon: {rough: .38}, twill: {rough: .8}, leather: {rough: .5}};
let clothMap;
function fabricMap() {
  if (!clothMap) {
    clothMap = new THREE.TextureLoader().load(new URL('./vendor/roc-cloth.jpg', import.meta.url).href, undefined, undefined,
      error => console.warn('Cloth texture unavailable', error));
    clothMap.wrapS = clothMap.wrapT = THREE.RepeatWrapping;
  }
  return clothMap;
}

export function fabricMaterial(pattern, colors, m) {
  const mat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: FABRIC[pattern]?.rough ?? .85, metalness: 0, side: THREE.DoubleSide});
  mat.userData.person = 'cloth';
  const u = {rocWear: {value: fabricMap()}, rocCol: {value: [0, 1, 2, 3, 4, 5, 6, 7].map(k => new THREE.Color(colors[k] ?? colors[0]))}, rocPat: {value: PATTERN[pattern] ?? 2}, rocM: {value: m}};
  // Recolour the already bound garment: the uniform objects stay alive even
  // after shader compilation, so no rig rebuild or material recompilation.
  mat.userData.setFabricPalette=next=>{for(let k=0;k<8;k++)u.rocCol.value[k].set(next[k]??next[0]);};
  mat.userData.fabricColor=()=>u.rocCol.value[0].getHex();
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rocRest; attribute vec3 rocRestN; attribute float rocPart; varying vec3 vRest; varying vec3 vRestN; varying vec4 vPartA, vPartB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rocRest; vRestN = rocRestN; vPartA = vec4(0.); vPartB = vec4(0.); int partId = int(rocPart + .5); if (partId < 4) vPartA[partId] = 1.; else vPartB[partId-4] = 1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D rocWear; uniform vec3 rocCol[8]; uniform float rocPat, rocM; varying vec3 vRest; varying vec3 vRestN; varying vec4 vPartA, vPartB;
      float rocHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rocNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(rocHash(i), rocHash(i + vec2(1, 0)), f.x), mix(rocHash(i + vec2(0, 1)), rocHash(i + vec2(1, 1)), f.x), f.y); }
      // One plane of the weave: a = across (metres), b = along the body's up axis (metres). Returns height 0-1.
      float rocWeave(vec2 q, float pat) {
        float a = q.x, b = q.y;
        if (pat < .5) { float rib = .5 + .5 * sin(a * 6.2832 / .0055); float row = .5 + .5 * sin(b * 6.2832 / .0045 + sin(a * 6.2832 / .011) * 1.6); return mix(rib, row, .45); }
        if (pat < 1.5) { float tw = .5 + .5 * sin((a + b) * 6.2832 / .0032); return tw * (.75 + .5 * rocNoise(vec2(a * 40., b * 900.))); }
        if (pat < 2.5) return .5 + .25 * sin(a * 6.2832 / .0018) * sin(b * 6.2832 / .0021) + .25 * rocNoise(q * 900.);
        if (pat < 3.5) return .5 + .15 * rocNoise(q * 300.);
        if (pat < 4.5) return .5 + .5 * sin((a * .6 + b) * 6.2832 / .0024);
        return rocNoise(q * 260.) * .7 + rocNoise(q * 900.) * .3;
      }
      float rocFabric(vec3 p, vec3 n, out float aa) {
        p /= rocM; vec3 w = pow(abs(normalize(n)), vec3(4.)); w /= (w.x + w.y + w.z);
        float h = rocWeave(p.zy, rocPat) * w.x + rocWeave(p.xz, rocPat) * w.y + rocWeave(p.xy, rocPat) * w.z;
        aa = clamp(1.3 - length(fwidth(p)) / .0025, 0., 1.); // fade the weave out before it can alias
        return mix(.5, h, aa);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rocAA; float rocH = rocFabric(vRest, vRestN, rocAA);
        // Vote by coverage. Interpolating numeric IDs creates unrelated metal stripes.
        int rocI = 0; float best = 0.;
        for (int k = 0; k < 4; k++) {
          if (vPartA[k] > best) { best = vPartA[k]; rocI = k; }
          if (vPartB[k] > best) { best = vPartB[k]; rocI = k + 4; }
        }
        vec3 rocC = rocCol[0];
        for (int k = 1; k < 8; k++) if (k == rocI) rocC = rocCol[k];
        vec2 clothUV = (vRest.xy + vec2(.63, .27) * vRest.z) / (rocM * .32);
        float wear = texture2D(rocWear, clothUV).r - .5;
        diffuseColor.rgb *= rocC * (.82 + .36 * rocH + (rocI < 2 ? wear * .85 : 0.));
        if (rocPat > .5 && rocPat < 1.5 && rocI == 0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .8, .85) * rocC * 2.2, .08 * rocNoise(vRest.xy / rocM * vec2(60., 6.)) * rocAA); // denim weft flecks
        if (!gl_FrontFacing) diffuseColor.rgb *= .35;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (rocI == 2) roughnessFactor = .28; else if (rocI == 5) roughnessFactor = .25; else if (rocI == 4) roughnessFactor = .7; else if (rocI == 6) roughnessFactor = .45;
        roughnessFactor = clamp(roughnessFactor + (rocH - .5) * .12, .05, 1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        if (rocI == 2 || rocI == 5) metalnessFactor = .85;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1); vec3 grad = sign(det) * (dFdx(rocH) * r1 + dFdy(rocH) * r2);
          float k = rocI == 4 ? .2 : rocPat > 2.5 && rocPat < 3.5 ? .3 : 1.;
          normal = normalize(abs(det) * normal - grad * .0007 * k * rocAA); }`);
  };
  mat.customProgramCacheKey = () => 'roc-fabric-v2';
  return mat;
}

// ---- rigid accessories on bones
// A rigid piece drawn with the fabric shader: bake its scale into the geometry, add rest attributes.
function fabricMesh(geo, scale, pattern, colors, m, part = 0) {
  geo = geo.toNonIndexed(); geo.scale(scale.x, scale.y, scale.z); geo.computeVertexNormals();
  geo.setAttribute('rocRest', geo.attributes.position.clone()); geo.setAttribute('rocRestN', geo.attributes.normal.clone());
  geo.setAttribute('rocPart', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(part), 1));
  return new THREE.Mesh(geo, fabricMaterial(pattern, colors, m));
}
function attach(model, bones, A, boneName, mesh, at) { // at: Matrix4 in bind space
  const i = A.names.indexOf(boneName), bone = bones[boneName]; if (i < 0 || !bone) return null;
  const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(A.src.boneInverses[i]).multiply(at); // the piece keeps its own scale inside
  holder.add(mesh); bone.add(holder); return holder;
}
function headFrame(A) {
  const L = {min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity)};
  for (let i = 0; i < A.n; i++) if (nameOf(A, i) === 'Head') { const p = new THREE.Vector3(A.pos[i * 3], A.pos[i * 3 + 1], A.pos[i * 3 + 2]); L.min.min(p); L.max.max(p); }
  return {c: L.min.clone().add(L.max).multiplyScalar(.5), s: L.max.clone().sub(L.min), top: L.max.y};
}
function hatMeshes(kind, A, colors) {
  const H = headFrame(A), m = A.m, out = [], r = Math.max(H.s.x, H.s.z) * .5 + .012 * m;
  const fab = (pattern, c) => { const mm = new THREE.MeshStandardMaterial({color: c, roughness: FABRIC[pattern].rough}); return mm; };
  if (kind === 'beanie') { // knit crown hugging the head, a folded cuff, a small pompom-free top
    const hc = colors.hat, h = (H.top - (H.c.y + .005 * m)) * 1.02;
    const crown = fabricMesh(new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.Vector3(r * .93, h, r * .99), 'knit', [hc], m);
    const cuff = fabricMesh(new THREE.CylinderGeometry(1.0, 1.02, 1, 30, 1, true), new THREE.Vector3(r * .95, .05 * m, r * 1.01), 'knit', [new THREE.Color(hc).multiplyScalar(.85)], m);
    cuff.position.y = .012 * m;
    const g = new THREE.Group(); g.add(crown, cuff); out.push([g, new THREE.Matrix4().makeTranslation(H.c.x, H.c.y + .065 * m, H.c.z - .006 * m)]);
  } else if(kind==='fireHelmet'){
    const g=new THREE.Group();g.name='fire-helmet';
    const shell=new THREE.MeshStandardMaterial({color:colors.hat,roughness:.43});
    const dark=new THREE.MeshStandardMaterial({color:0x25282b,roughness:.86,side:THREE.DoubleSide});
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1,32,14,0,Math.PI*2,0,Math.PI*.5),shell);
    dome.scale.set(r*1.04,.116*m,r*1.13);dome.position.y=.027*m;g.add(dome);
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(r*1.43,r*1.44,.012*m,36),dark);
    brim.scale.z=1.26;brim.position.z=-.02*m;g.add(brim);
    const crest=new THREE.Mesh(new THREE.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI*.47),shell);
    crest.scale.set(.024*m,.13*m,r*.99);crest.position.y=.031*m;g.add(crest);
    // Back neck curtain, no face covering. Generic blank shield on the front.
    const curtain=new THREE.Mesh(new THREE.CylinderGeometry(r*.98,r*1.07,.105*m,24,1,true,Math.PI*.6,Math.PI*.8),dark);
    curtain.position.y=-.051*m;g.add(curtain);
    const shield=new THREE.Mesh(new THREE.BoxGeometry(.063*m,.072*m,.012*m),new THREE.MeshStandardMaterial({color:0xd4d8d9,roughness:.56}));
    shield.position.set(0,.072*m,r*1.07);shield.rotation.x=-.16;g.add(shield);
    out.push([g,new THREE.Matrix4().makeTranslation(H.c.x,H.c.y+.075*m,H.c.z)]);
  } else if(kind==='campaign') {
    const g=new THREE.Group(), felt=fab('twill',0xb9a27a), bandMat=fab('twill',0x3a3035);
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(r*1.63,r*1.63,.009*m,40),felt);
    brim.scale.z=1.08;g.add(brim);
    const crown=new THREE.Mesh(new THREE.CylinderGeometry(r*.67,r*.98,.13*m,24),felt);
    crown.position.y=.065*m;g.add(crown);
    const band=new THREE.Mesh(new THREE.CylinderGeometry(r*1.02,r*1.04,.024*m,32),bandMat);
    band.position.y=.014*m;g.add(band);
    const dent=new THREE.Mesh(new THREE.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI*.5),felt);
    dent.scale.set(r*.65,.017*m,r*.65);dent.position.y=.13*m;g.add(dent);
    out.push([g,new THREE.Matrix4().makeTranslation(H.c.x,H.c.y+.075*m,H.c.z)]);
  } else {
    const police = kind === 'police', c = police ? 0x141c2e : colors.hat;
    const crown = fabricMesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.Vector3(r * .97, (H.top - H.c.y) * (police ? 1.25 : 1.02), r * 1.02), 'twill', [c], m);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * .95, r * .95, .008 * m, 24, 1, false, -Math.PI * .42, Math.PI * .84), new THREE.MeshStandardMaterial({color: police ? 0x0a0a0c : new THREE.Color(c).multiplyScalar(.75), roughness: police ? .3 : .7}));
    brim.scale.set(1, 1, 1.55); brim.position.set(0, .004 * m, r * .38); brim.rotation.x = .12;
    const g = new THREE.Group(); g.add(crown, brim);if(Number.isFinite(colors.hatScale))g.scale.setScalar(Math.max(.8,Math.min(1,colors.hatScale)));
    if (police) { // flat top band and a badge
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, .035 * m, 28, 1, true), new THREE.MeshStandardMaterial({color: 0x0b0b0d, roughness: .35})); band.position.y = .018 * m; g.add(band);
      const badge = new THREE.Mesh(new THREE.CircleGeometry(.018 * m, 6), new THREE.MeshStandardMaterial({color: 0xd4af37, metalness: .9, roughness: .25})); badge.position.set(0, (H.top - H.c.y) * .55, r * 1.0); g.add(badge);
    }
    out.push([g, new THREE.Matrix4().makeTranslation(H.c.x, H.c.y + .075 * m, H.c.z)]);
  }
  return out;
}
function hoodMeshes(A, color, m) {
  const P = A.bonePos, neck = P.neck_01, sp = P.spine_03, out = [];
  const hood = fabricMesh(new THREE.SphereGeometry(1, 22, 12, Math.PI, Math.PI, Math.PI * .15, Math.PI * .7), new THREE.Vector3(.15 * m, .085 * m, .1 * m), 'knit', [color], m); // back half of a squashed sphere: a hood lying on the shoulders
  out.push(['spine_03', hood, new THREE.Matrix4().makeTranslation(neck.x, neck.y - .015 * m, Math.min(neck.z, sp.z) - .05 * m)]);
  const cord = new THREE.MeshStandardMaterial({color: 0xe9e4d8, roughness: .8}), aglet = new THREE.MeshStandardMaterial({color: 0xbfc3c7, metalness: .8, roughness: .3});
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CylinderGeometry(.0035 * m, .0035 * m, .17 * m, 6), cord); g.userData.rocLooseCord=sx; c.position.y = -.085 * m; g.add(c);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(.0045 * m, .0045 * m, .02 * m, 6), aglet); tip.position.y = -.17 * m; g.add(tip);
    out.push(['spine_03', g, new THREE.Matrix4().makeTranslation(neck.x + sx * .035 * m, neck.y - .03 * m, neck.z + .07 * m)]);
  }
  return out;
}

// Useful with separately modeled reference wardrobe kits, without creating
// a duplicate body-derived top/bottom underneath the real garments.
export function addWardrobeAccessories(model,bones,A,look,eyes,{suppressHat=false}={}){
 if(eyes&&look.glasses)eyewear(model,bones,A,eyes,look.glasses,!!look.garmentKit);
 if(!suppressHat&&look.outfit?.hat)for(const [mesh,at] of hatMeshes(look.outfit.hat,A,{hat:look.hat??0x2b2b30,hatScale:look.hatScale})){
  mesh.traverse(o=>{if(o.isMesh)o.castShadow=true;});attach(model,bones,A,'Head',mesh,at);
 }
}

// ---- dress a person. look.outfit: {top, bottom, feet, hat}; colours from the look.
function eyewear(model, bones, A, eyes, style, anatomical=false) {
  // Eye vertices use a different bind transform from the body.
  const bounds = new THREE.Box3(), v = new THREE.Vector3(), pos = eyes.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) bounds.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(eyes.bindMatrix));
  const at = bounds.getCenter(v);
    let bridgeDepth=null,earSupports=null;
  if(anatomical){
    // Actual anatomical shell, not the old mannequin's fixed 26 mm offset.
    const skin=model.getObjectByName('native_cast_skin'),iris=model.getObjectByName('native_cast_iris');
    if(skin&&iris){
      const ib=new THREE.Box3(),ip=iris.geometry.attributes.position,q=new THREE.Vector3();
      for(let i=0;i<ip.count;i++)ib.expandByPoint(q.fromBufferAttribute(ip,i).applyMatrix4(iris.bindMatrix));
      at.y=(ib.min.y+ib.max.y)*.5;at.x=(ib.min.x+ib.max.x)*.5;
      const sp=skin.geometry.attributes.position;
      let nose=-Infinity;
      const ear=[null,null],score=[-Infinity,-Infinity];
      for(let i=0;i<sp.count;i++){
        q.fromBufferAttribute(sp,i).applyMatrix4(skin.bindMatrix);
        const dx=Math.abs(q.x-at.x),dy=q.y-at.y;
        if(dx<.023*A.m&&dy>-.021*A.m&&dy<.018*A.m)nose=Math.max(nose,q.z);
        if(dx>.062*A.m&&dy>-.024*A.m&&dy<.014*A.m&&q.z<ib.max.z-.069*A.m){
          const side=q.x<at.x?0:1,v=dx-Math.abs(dy+.004*A.m)*.65;
          if(v>score[side]){score[side]=v;ear[side]=q.clone();}
        }
      }
      at.z=Math.max(ib.max.z+.008*A.m,Number.isFinite(nose)?nose+.0045*A.m:ib.max.z+.016*A.m);
      bridgeDepth=Number.isFinite(nose)?Math.max(.004,(at.z-nose)/A.m):.012;
      earSupports=ear.map((q,i)=>q?q.sub(at).multiplyScalar(1/A.m):new THREE.Vector3((i*2-1)*.078,-.010,-.136));
    }else at.z=bounds.max.z+.020*A.m;
  }else at.z=bounds.max.z+.012*A.m;
  const frame = new THREE.Group(), round = style === 'red'||style==='metal-round', red=style==='red',tint = red || style === 'smoke'||style==='slim-smoke',metal=style==='metal'||style==='metal-round'||red;
  const rim = new THREE.MeshStandardMaterial({color:metal ? 0xb6a284 : 0x322b29, roughness:.4});
  const glass = new THREE.MeshStandardMaterial({color:red ? 0xb20f14 : style==='slim-smoke'?0x483529:0x26313b, transparent:true, opacity:tint ? .68 : .08, depthWrite:false});
  rim.userData.person = glass.userData.person = 'cloth';
  const add = (geo, mat, x, z) => {
    const part = new THREE.Mesh(geo, mat);
    part.position.set(x, 0, z);
    frame.add(part);
    return part;
  };
  const shape = new THREE.Shape();
  if (round) shape.absarc(0,0,style==='metal-round'?.024:.027,0,2*Math.PI);
  else if(style==='slim-smoke'){shape.moveTo(-.027,.012);shape.lineTo(.027,.012);shape.quadraticCurveTo(.029,.012,.025,-.011);shape.lineTo(-.025,-.011);shape.quadraticCurveTo(-.030,-.010,-.027,.012);}
  else {
    shape.moveTo(-.024,.018); shape.lineTo(.024,.018); shape.quadraticCurveTo(.031,.018,.026,-.012);
    shape.quadraticCurveTo(.026,-.022,-.022,-.018); shape.quadraticCurveTo(-.03,-.018,-.024,.018);
  }
  const path = new THREE.CatmullRomCurve3(shape.getPoints(12).map(p=>new THREE.Vector3(p.x,p.y,0)).slice(0,-1),true);
  const ring = new THREE.TubeGeometry(path,40,metal||style==='thin-square'||style==='slim-smoke' ? .0014 : .0024,5,true);
  const lens = new THREE.ShapeGeometry(shape), arm = new THREE.BoxGeometry(.003,.004,.109);
  for (const side of [-1,1]) {
    add(ring,rim,side*.035,0);
    add(lens,glass,side*.035,0);
    if(anatomical&&earSupports){
      // Real temples travel from the lens hinge to the actual ear top,
      // with a short downward curved hook behind the pinna.
      const end=earSupports[side<0?0:1].clone(),hinge=new THREE.Vector3(side*.067,0,-.001);
      end.x+=side*.002;end.y+=.003;
      const mid=hinge.clone().lerp(end,.56);mid.x+=side*.002;mid.y=.001;
      const hook=end.clone().add(new THREE.Vector3(-side*.002,-.017,-.016));
      const curve=new THREE.CatmullRomCurve3([hinge,mid,end,hook]);
      const temple=new THREE.Mesh(new THREE.TubeGeometry(curve,20,metal?.00155:.0019,5,false),rim);
      frame.add(temple);
    }else add(arm,rim,side*.069,-.054).rotation.y = -side*.14;
  }
  add(new THREE.BoxGeometry(.019,.004,.004),rim,0,0);
  if(anatomical&&bridgeDepth!=null){
    // Physical short nose-pad support bars make contact with the fitted
    // bridge rather than leaving the frames visibly suspended in profile.
    const padMat=new THREE.MeshStandardMaterial({color:metal?0xd7c7aa:0x5b5149,roughness:.62});
    for(const side of [-1,1]){
      const base=new THREE.Vector3(side*.010,-.002,-.001),tip=new THREE.Vector3(side*.012,-.010,-bridgeDepth);
      const d=tip.clone().sub(base),stem=new THREE.Mesh(new THREE.CylinderGeometry(.0011,.0011,d.length(),6),rim);
      stem.position.copy(base).addScaledVector(d,.5);stem.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());frame.add(stem);
      const pad=new THREE.Mesh(new THREE.SphereGeometry(1,8,5),padMat);pad.scale.set(.0024,.0042,.0017);pad.position.copy(tip);pad.rotation.z=side*.3;frame.add(pad);
    }
  }
  frame.scale.setScalar(A.m);
  attach(model,bones,A,'Head',frame,new THREE.Matrix4().makeTranslation(at.x,at.y,at.z));
}

function wardrobePalettes(look,top,bottom,feet){
  const C = c => new THREE.Color(c), dark = (c, k) => C(c).multiplyScalar(k);
  const topC = look.hoodie ?? 0x2f6f5e, botC = look.jeans ?? 0x33455e, shoeC = look.shoe ?? 0x1f1f22;
  if(top==='turnoutCoat')return {
    top:[topC,0x363b40,0x777f86,0x21262b,0x15191a,0x989ea0,0x191c20,0x242a2f],
    bottom:[botC,0x2b3035,0x777f86,0x20252a,0x15191a,0x989ea0,0x191c20,0x242a2f],
    feet:[shoeC,0x191d1d,0x8a9293,0x101415,0x141717,0x8a9293,0x101415,0xffffff]};
  if(top==='cityPatrol')return {
    top:[0x151b26,topC,0x9fa3ac,0x252d38,0xe5e6e6,0xbfc4cc,0x121316,0x244f88],
    bottom:[botC, dark(botC,.80),0x777d83,dark(botC,.6),0xe5e5e5,0xbfc4cc,0x111316,0x29384f],
    feet:[shoeC,dark(shoeC,.7),0x999da2,dark(shoeC,.6),look.sole??0x151719,0xc5c7c9,0x171718,0xffffff]};
  return {
    top: [topC, look.sleeves != null ? look.sleeves : top === 'tee' ? dark(topC, .85) : dark(topC, .78), 0xc9ccd1, dark(topC, .55), 0xeeeeee, top === 'statePatrol' ? 0xbfc4cc : 0xd4af37, 0x2a1c12, top === 'statePatrol' ? 0x313946 : top === 'uniform' ? 0xb98a2e : C(look.accent ?? 0xf2f0ea)],
    bottom: [botC, dark(botC, .8), 0xb08d57, bottom === 'jeans' ? C(0xa4824f).lerp(C(botC), .35) : dark(botC, .6), 0xeeeeee, 0xd4af37, (bottom === 'slacks'||bottom==='patrolSlacks') ? 0x0b0b0c : 0x3b2616, (bottom === 'slacks'||bottom==='patrolSlacks') ? (top === 'statePatrol' ? 0x30333b : 0x7a6a3a) : dark(botC, .7)],
    feet: [shoeC, dark(shoeC, .7), 0xc9ccd1, feet === 'sneakers' ? 0xf2f0ea : dark(shoeC, .6), look.sole ?? (feet === 'sneakers' ? 0xf2f0ea : 0x1a1410), 0xd4af37, 0x2a1c12, 0xffffff]};
}

const patrolTextures=new Map();
function patrolPanelTexture(state,back,fire=false){
  const id=fire?(fire==='coat'?'fire-coat':back?'fire-back':'fire-front'):state?'state':back?'city-back':'city-front';
  if(patrolTextures.has(id))return patrolTextures.get(id);
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const ctx=c.getContext('2d');ctx.clearRect(0,0,512,512);
  const box=(x,y,w,h,fill,stroke='#515861',lw=5)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.strokeRect(x,y,w,h);};
  const line=(pts,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
  const label=(x,y,w,h)=>{box(x,y,w,h,'#1c232c','#7b8089',5);ctx.fillStyle='#f2f3f6';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 62px sans-serif';ctx.fillText('POLICE',x+w/2,y+h/2,w-20);};
  if(fire==='coat'){
    line([[256,8],[256,505]],'#20282c',11);line([[265,8],[265,505]],'#52585c',4);
    for(let x of [30,343]){box(x,301,139,168,'rgba(32,38,43,.45)','#51595c',5);line([[x,321],[x+139,321]],'#171e22',8);}
    for(let y=110;y<485;y+=100){box(230,y,13,13,'#777d7e','#363c3e',2);}
  }else if(fire){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#e3e5d5';
    ctx.font='bold 78px sans-serif';ctx.fillText('FIRE RESCUE',256,70,470);
  }else if(!state){
    box(8,10,496,492,'#242d38','#424a54',7);
    if(back){label(65,53,382,98);for(let y=240;y<452;y+=42)line([[34,y],[478,y]],'#45505d',6);}
    else{
      label(60,151,392,90);
      for(let y=270;y<465;y+=42)line([[24,y],[488,y]],'#3a4653',6);
      for(let x=35;x<490;x+=54)line([[x,265],[x,470]],'#313b48',3);
      box(35,307,122,148,'#202a35','#4d5867',5);box(355,307,122,148,'#202a35','#4d5867',5);
      box(37,45,52,90,'#20252b','#646c77',4);
      for(let y=60;y<114;y+=10)line([[43,y],[83,y]],'#7f8993',3);
      ctx.fillStyle='#d6dbe0';ctx.beginPath();ctx.moveTo(395,47);ctx.lineTo(442,47);ctx.lineTo(449,81);ctx.lineTo(418,112);ctx.lineTo(387,81);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#767d87';ctx.lineWidth=4;ctx.stroke();
    }
  }else{
    line([[256,10],[256,506]],'#4d5257',7);
    for(let y=68;y<506;y+=83){ctx.fillStyle='#333a40';ctx.beginPath();ctx.arc(256,y,6,0,Math.PI*2);ctx.fill();}
    for(let x of [35,329]){
      box(x,143,148,132,'rgba(109,113,117,.23)','#515760',5);
      line([[x,143],[x+74,172],[x+148,143]],'#444a51',7);
      ctx.fillStyle='#363c44';ctx.beginPath();ctx.arc(x+74,169,6,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#60666d';for(let sx of [-1,1]){ctx.beginPath();ctx.moveTo(256+sx*31,0);ctx.lineTo(256+sx*130,0);ctx.lineTo(256+sx*80,82);ctx.closePath();ctx.fill();}
    ctx.fillStyle='#d3d6d8';ctx.beginPath();ctx.moveTo(357,72);ctx.lineTo(395,72);ctx.lineTo(402,96);ctx.lineTo(376,123);ctx.lineTo(351,96);ctx.closePath();ctx.fill();
  }
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;patrolTextures.set(id,tex);return tex;
}
// Sample actual dressed geometry in bind space and bind the overlay to the same
// nearest garment skin weights. This preserves its fit as chest and spine move.
function fittedPatrolPanel(model,bones,A,topGeo,rebindFn,shadows,state,back=false,fire=false){
  const m=A.m,L=levels(A),cx=A.bonePos.spine_03.x,sign=back?-1:1;
  const P=topGeo.attributes.position,J=topGeo.attributes.skinIndex,W=topGeo.attributes.skinWeight;
  const inv=A.src.bindMatrix.clone().invert(),v=new THREE.Vector3(),samples=[];
  const seen=new Set(topGeo.index.array);
  const cy=A.bonePos.spine_03.z;
  for(const i of seen){
    if(!patrolTorso(A,i,L))continue;
    v.fromBufferAttribute(P,i).applyMatrix4(A.src.bindMatrix);
    if((v.z-cy)*sign>0)samples.push({i,x:v.x,y:v.y,z:v.z});
  }
  if(!samples.length)return;
  const width=(fire==='coat'?.31:fire?.27:state?.25:.26)*m,centerY=fire==='coat'?L.chest-.20*m:fire?L.chest+.012*m:(state?L.chest-.04*m:L.chest-.11*m),height=(fire==='coat'?.24:fire?.09:state?.25:.265)*m;
  const ps=[],uv=[],sk=[],sw=[],idx=[],N=14;
  for(let row=0;row<=N;row++)for(let col=0;col<=N;col++){
    const x=cx+(col/N-.5)*width,y=centerY+(row/N-.5)*height;
    let near=null,best=Infinity,front=sign===1?-Infinity:Infinity;
    for(const a of samples){
      const d=(x-a.x)**2+(y-a.y)**2;
      if(d<best){best=d;near=a;}
      if(d<(.034*m)**2)front=sign===1?Math.max(front,a.z):Math.min(front,a.z);
    }
    const z=(Number.isFinite(front)?front:near.z)+sign*.022*m;
    v.set(x,y,z).applyMatrix4(inv);ps.push(...v.toArray());uv.push(back?1-col/N:col/N,row/N);
    for(let j=0;j<4;j++){sk.push(J.getComponent(near.i,j));sw.push(W.getComponent(near.i,j));}
    if(row<N&&col<N){const a=row*(N+1)+col,b=a+1,d=a+N+1,c=d+1;idx.push(a,b,d,b,c,d);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(sk,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=new THREE.MeshStandardMaterial({map:patrolPanelTexture(state,back,fire),transparent:state||fire,alphaTest:.03,roughness:.88,side:THREE.DoubleSide});
  const mesh=rebindFn({...A.src,geometry:geo},bones,mat,shadows);mesh.name=fire?'fire-rescue-patch':state?'trooper-shirt-trim':back?'patrol-back-panel':'patrol-label';model.add(mesh);
}

// Reflective textile bands are evaluated per fragment in rest coordinates,
// not sparse vertex paint. They remain sharp and follow the existing skin.
function applyTurnoutTape(material,geo,A,kind){
  const coat=kind==='turnoutCoat', L=levels(A),m=A.m,tape=[];
  for(let i=0;i<A.n;i++){
    const r=region(A,i),arm=r==='upperarm'||r==='forearm';
    const trunk=r==='torso'&&/^spine_0[123]$/.test(nameOf(A,i))&&Y(A,i)>L.hip+.11*m;
    const lowerLeg=r==='calf'&&Y(A,i)<L.foot+.32*m;
    tape.push(arm?A.t[i]+(r==='forearm'?1:0):0,arm?1:0,trunk?1:0,lowerLeg?1:0);
  }
  geo.setAttribute('rocTape',new THREE.Float32BufferAttribute(tape,4));
  const old=material.onBeforeCompile;
  material.onBeforeCompile=s=>{
    old(s);
    s.uniforms.rocFireChest={value:(L.chest-.10*m)/m};
    // Never paint the pelvis or the low coat edge. Place the second band on upper waist.
    s.uniforms.rocFireWaist={value:Math.max(L.hip+.17*m,L.chest-.205*m)/m};
    s.uniforms.rocFirePelvisGuard={value:(L.hip+.12*m)/m};
    s.uniforms.rocFireShinGuard={value:(L.foot+.32*m)/m};
    s.uniforms.rocFireLeg={value:(L.foot+.185*m)/m};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 rocTape; varying vec4 vFireTape;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFireTape=rocTape;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vFireTape; uniform float rocFireChest, rocFireWaist, rocFirePelvisGuard, rocFireLeg, rocFireShinGuard;').replace('if (!gl_FrontFacing) diffuseColor.rgb *= .35;',`
      float dTape=10., tapeWidth=.036, validTape=0.;
      ${coat?`if(vFireTape.y>.995){
        validTape=1.;dTape=min(abs(vFireTape.x-.56),abs(vFireTape.x-1.67));tapeWidth=.13;
      }else if(vFireTape.z>.995&&vRest.y/rocM>rocFirePelvisGuard){validTape=1.;dTape=min(abs(vRest.y/rocM-rocFireChest),abs(vRest.y/rocM-rocFireWaist));}`:`if(vFireTape.w>.995&&vRest.y/rocM<rocFireShinGuard){validTape=1.;dTape=abs(vRest.y/rocM-rocFireLeg);}`}
      float tapeAA=clamp(fwidth(dTape),.001,tapeWidth*.25);
      float tapeMask=validTape*(1.-smoothstep(tapeWidth-tapeAA,tapeWidth+tapeAA,dTape));
      float silver=1.-smoothstep(tapeWidth*.38-tapeAA,tapeWidth*.38+tapeAA,dTape);
      vec3 tapeColor=mix(vec3(.79,.94,.033),vec3(.72,.76,.73),silver);
      diffuseColor.rgb=mix(diffuseColor.rgb,tapeColor,tapeMask);
      if (!gl_FrontFacing) diffuseColor.rgb *= .35;`);
  };
  material.customProgramCacheKey=()=>coat?'roc-turnout-coat-v2':'roc-turnout-pants-v2';
}

export function dress(model, bones, A, look, rebindFn, shadows, eyes) {
  if (eyes && look.glasses) eyewear(model, bones, A, eyes, look.glasses);
  const o = look.outfit || {}, m = A.m, kinds = [], meshes = [];
  const top = TOPS[o.top] ? o.top : 'hoodie', bottom = BOTTOMS[o.bottom] ? o.bottom : 'jeans', feet = FEET[o.feet] ? o.feet : 'sneakers';
  const palettes=wardrobePalettes(look,top,bottom,feet),topC=look.hoodie??0x2f6f5e;
  let hoodMaterial=null;
  for (const [kind, design, pal] of [[bottom, BOTTOMS[bottom], palettes.bottom], [top, TOPS[top], palettes.top], [feet, FEET[feet], palettes.feet]]) {
    const {geo} = garmentGeometry(A, kind, design); kinds.push(kind);
    const material=fabricMaterial(design.pattern,pal,m);
    if(kind==='turnoutCoat'||kind==='turnoutPants')applyTurnoutTape(material,geo,A,kind);
    const mesh = rebindFn({...A.src, geometry: geo}, bones, material, shadows); mesh.name = 'garment:' + kind; meshes.push(mesh); model.add(mesh);
  }
  if(top==='cityPatrol'||top==='statePatrol'){
    fittedPatrolPanel(model,bones,A,meshes[1].geometry,rebindFn,shadows,top==='statePatrol');
    if(top==='cityPatrol')fittedPatrolPanel(model,bones,A,meshes[1].geometry,rebindFn,shadows,false,true);
  }
  if(top==='turnoutCoat'){
    fittedPatrolPanel(model,bones,A,meshes[1].geometry,rebindFn,shadows,false,false,true);
    fittedPatrolPanel(model,bones,A,meshes[1].geometry,rebindFn,shadows,false,false,'coat');
    fittedPatrolPanel(model,bones,A,meshes[1].geometry,rebindFn,shadows,false,true,true);
  }
  if (TOPS[top].hood && !o.hat) for (const [b, mesh, at] of hoodMeshes(A, topC, m)) { if(mesh.material?.userData?.setFabricPalette)hoodMaterial=mesh.material;mesh.castShadow = shadows; attach(model, bones, A, b, mesh, at); }
  else if (TOPS[top].strings) for (const [b, mesh, at] of hoodMeshes(A, topC, m).slice(1)) attach(model, bones, A, b, mesh, at);
  if (o.hat) for (const [mesh, at] of hatMeshes(o.hat, A, {hat: look.hat ?? 0x2b2b30,hatScale:look.hatScale})) { mesh.traverse(x => { if (x.isMesh) x.castShadow = shadows; }); attach(model, bones, A, 'Head', mesh, at); }
  return {body:bodyUnder(A,kinds),meshes,
    setWardrobeColors(palette){
      if(!palette||![palette.hoodie,palette.jeans,palette.shoe].every(Number.isInteger))return false;
      const colors=wardrobePalettes({...look,...palette},top,bottom,feet);
      // Mesh order and bind matrices are unchanged.
      meshes[0].material.userData.setFabricPalette(colors.bottom);
      meshes[1].material.userData.setFabricPalette(colors.top);
      meshes[2].material.userData.setFabricPalette(colors.feet);
      hoodMaterial?.userData.setFabricPalette([palette.hoodie]);return true;
    },
    wardrobeColors:()=>({hoodie:meshes[1].material.userData.fabricColor(),jeans:meshes[0].material.userData.fabricColor(),shoe:meshes[2].material.userData.fabricColor()})
  };
}
