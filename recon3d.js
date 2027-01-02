// RealityScan building models (world_realityscan.py) in the browser game.
// Only models that passed the automated quality gate are listed by /api/recon/models (and none were rejected in
// visual review); every other building keeps its asset-matched / procedural look. Each model is a THREE.LOD:
// lod0 close up, lod1 from 60 m, lod2 from 160 m (Low quality never loads lod0). Models are in world metres with
// their pivot at the footprint centroid on the ground; collision stays the footprint prism play3d already uses.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {GLTFLoader} from './vendor/three_addons.js?v=5abae64f22';

export const RECON = {ids: new Set(), models: [], group: null};

// Small list fetched before chunks are built, so the fallback building is not drawn under a model.
export async function listReconstructions() {
  try {
    const data = await fetch('/api/recon/models').then(r => r.ok ? r.json() : null);
    RECON.models = Array.isArray(data?.models) ? data.models.filter(m => /^osm-(way|relation)-\d+(-part-\d+)?$/.test(m.id) &&
      Array.isArray(m.pivot) && m.pivot.length === 3 && m.pivot.every(Number.isFinite)) : [];
  } catch { RECON.models = []; }
  RECON.ids = new Set(RECON.models.map(m => m.id));
  return RECON.ids;
}

// Placement in three.js space: x east, y up (elevation - 150 m), z south.
export const reconPosition = pivot => [pivot[0], pivot[2], -pivot[1]];

export async function loadReconstructions(scene, {low = false} = {}) {
  if (!RECON.models.length) return RECON;
  const loader = new GLTFLoader(), group = new THREE.Group();
  group.name = 'realityscan-buildings';
  scene.add(group);
  RECON.group = group;
  const levels = low ? [[1, 0], [2, 120]] : [[0, 0], [1, 60], [2, 160]];
  await Promise.all(RECON.models.map(async m => {
    const lod = new THREE.LOD();
    lod.name = 'recon:' + m.id;
    lod.position.set(...reconPosition(m.pivot));
    for (const [level, distance] of levels) {
      try {
        const gltf = await loader.loadAsync(`/api/recon/asset?id=${encodeURIComponent(m.id)}&f=lod${level}.glb&k=${encodeURIComponent(m.key || '')}`);
        gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        lod.addLevel(gltf.scene, distance);
      } catch (e) { console.warn('RealityScan model level unavailable', m.id, level, e); }
    }
    if (lod.levels.length) group.add(lod);
  }));
  return RECON;
}
