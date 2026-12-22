// Cracks, sealed cracks and slab joints found in Mapillary street photos (world_defects.py).
//
// Every line drawn here was found in real photos from at least two separate captures (hours to
// months apart, so a shadow cannot pass for a crack) and in two views of each (see
// docs/STREET_RELIEF.md); none is invented.  Lines are thin ribbons laid on the walking
// surface, darker and glossier when wet (cracks hold water after rain).  Not on Low.
import * as THREE from '/vendor/three.module.min.js';
import {WET} from '/weather.js';
import {ribbons} from '/defects_core.mjs';
export {ribbons};

const KIND = {crack: {color: 0x1c1a18, alpha: .78}, seal: {color: 0x0c0c0d, alpha: .9}, joint: {color: 0x3a3833, alpha: .55}};

const materials = {};
function material(kind) {
  if (materials[kind]) return materials[kind];
  const k = KIND[kind] || KIND.crack;
  const m = new THREE.MeshStandardMaterial({color: k.color, roughness: kind === 'seal' ? .35 : .9, transparent: true, opacity: k.alpha, side: THREE.DoubleSide,
                                            depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4});
  m.onBeforeCompile = shader => {
    shader.uniforms.rocDefWet = WET;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rocDefWet; varying float vDefEdge;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, rocDefWet);')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(0., .5, 1. - abs(vDefEdge));');
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float defEdge; varying float vDefEdge;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDefEdge = defEdge;');
  };
  m.customProgramCacheKey = () => 'roc-defect-' + kind;
  return (materials[kind] = m);
}

// Pure: polylines (cm from the chunk corner) -> ribbon vertices.  Exported for tests.

export function build(group, doc, heightAt, V, disposables) {
  if (!doc?.lines?.length) return 0;
  const [size, cx, cy] = doc.chunk.split(':').map(Number);
  let n = 0;
  for (const [kind, o] of Object.entries(ribbons(doc.lines, cx * size, cy * size, heightAt, V))) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nrm, 3));
    g.setAttribute('defEdge', new THREE.Float32BufferAttribute(o.edge, 1));
    g.setIndex(o.idx);
    const mesh = new THREE.Mesh(g, material(kind));
    mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'defects-' + kind;
    mesh.userData.noAO = true;
    group.add(mesh); disposables.push(g); n += o.idx.length / 6;
  }
  return doc.lines.length;
}
