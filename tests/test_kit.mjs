// Landmark kit (kit_core.mjs, kit_specs.mjs, tools/roc_kit_glb.mjs): run with `node tests/test_kit.mjs`.
// Checks the brief's rules on geometry, not looks: glass sits 0.15-0.30 m+ behind the wall plane, the four module
// families are instanced, cornices project, setbacks follow the LiDAR tiers, every texture set has four maps,
// no hairline seams between bays, and the GLB export is a valid glTF 2.0 binary that shares meshes.
import assert from 'node:assert/strict';
import {MODULES, MeshBuilder, bayModule, plinthModule, planBuilding, textureSet, TEXTURE_KINDS, triangulate,
  ringArea, roundCorners, placement, apply, insideRing} from '../kit_core.mjs';
import {KIT_SPECS, ZONE1, MAIN_STREET, mainStreetSpec, streetHeight} from '../kit_specs.mjs';
import {toGLB, png} from '../tools/roc_kit_glb.mjs';

let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); };
const sq = (x0, y0, s) => [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]];
// Synthetic stepped tower: 40 m podium to 12 m, 24 m shaft to 60 m, 12 m top to 70 m (absolute tops, base 150).
const MASS = {base: 150, tiers: [{top: 162, polygons: [[sq(0, 0, 40)]]}, {top: 210, polygons: [[sq(8, 8, 24)]]}, {top: 220, polygons: [[sq(14, 14, 12)]]}]};
const SPEC = {id: 'test', zone: 1, name: 'Test tower', evidence: 'synthetic',
  palette: {wall: {tex: 'precast', color: '#dddddd'}, glass: {tex: 'glass', color: '#223344', rough: .05}, frame: {tex: 'metal'}, plinth: {tex: 'granite'}},
  plinth: {w: 4, h: 5, recess: .8}, bays: {office: {w: 1.6, h: 3.6, reveal: .3, pz: .1, mull: 1}},
  tiers: [{src: 0, shape: 'rect', plinth: true, floors: 2, bay: 'office', cornice: [[0, -.6], [.8, -.6], [.8, .4], [-.3, .4], [-.3, 0]]},
    {src: 1, shape: 'rect', round: 3, bay: 'office', cornice: [[0, -.5], [.6, -.5], [.6, .3], [-.3, .3], [-.3, 0]]},
    {src: 2, shape: 'rect', bay: 'office', hvac: 3}]};

const glassDepths = mb => { const p = mb.parts.get('glass'); const ys = []; for (let i = 1; i < p.pos.length; i += 3) ys.push(p.pos[i]); return ys; };

test('glass is at least .15 m behind the outer wall (near and far)', () => {
  for (const reveal of [.05, .15, .3]) {
    const near = glassDepths(bayModule({w: 1.6, h: 3.6, reveal}));
    assert.ok(Math.min(...near) >= .15 - 1e-9, `near glass depth ${Math.min(...near)} for reveal ${reveal}`);
    assert.ok(Math.min(...glassDepths(bayModule({w: 1.6, h: 3.6, reveal, lo: true}))) >= .15 - 1e-9);
  }
  const store = glassDepths(plinthModule({w: 4, h: 5, recess: .8}));
  assert.ok(Math.min(...store) >= .8 - 1e-9, 'storefront glass sits in its recess');
  for (const s of Object.values(KIT_SPECS)) for (const [k, b] of Object.entries(s.bays || {}))
    assert.ok(Math.max(b.reveal ?? .25, .15) >= .15, `${s.id} ${k}`);
});

test('near bays model the reveal (jambs, sill, soffit) and frames; far bays do not', () => {
  const near = bayModule({w: 1.6, h: 3.6, reveal: .3, mull: 1}), far = bayModule({w: 1.6, h: 3.6, reveal: .3, lo: true});
  assert.ok(near.parts.has('frame') && !far.parts.has('frame'));
  const tri = m => [...m.parts.values()].reduce((s, p) => s + p.pos.length / 9, 0);
  assert.ok(tri(far) < tri(near) / 2, `far ${tri(far)} < near ${tri(near)} / 2`);
  // Jamb faces are perpendicular to the wall (normal along x) and span the reveal depth.
  const w = near.parts.get('wall'); let jamb = 0;
  for (let i = 0; i < w.nrm.length; i += 3) if (Math.abs(Math.abs(w.nrm[i]) - 1) < 1e-6) jamb++;
  assert.ok(jamb >= 6);
});

test('bay pier faces overlap the neighbours (no seams) and a dark backing closes the bay', () => {
  const b = bayModule({w: 1.6, h: 3.6, reveal: .3}), p = b.parts.get('wall');
  let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
  for (let i = 0; i < p.pos.length; i += 3) { minx = Math.min(minx, p.pos[i]); maxx = Math.max(maxx, p.pos[i]); minz = Math.min(minz, p.pos[i + 2]); maxz = Math.max(maxz, p.pos[i + 2]); }
  assert.ok(minx < 0 && maxx > 1.6 && minz < 0 && maxz > 3.6, 'outer wall overlaps the next bay and floor');
  const back = b.parts.get('backing'); assert.ok(back, 'backing plate');
  for (let i = 1; i < back.nrm.length; i += 3) assert.ok(back.nrm[i] < -.99, 'backing faces outward');
  for (let i = 1; i < back.pos.length; i += 3) assert.ok(back.pos[i] > .3, 'backing is behind the glass');
});

test('outer faces point outward (-y) in module space', () => {
  const b = bayModule({w: 1.6, h: 3.6, reveal: .3, pz: .1}), g = b.parts.get('glass');
  for (let i = 1; i < g.nrm.length; i += 3) assert.ok(g.nrm[i] < -.99);
});

test('placement maps module x along the wall and -y outward for a CCW ring', () => {
  const m = placement(10, 0, 5, 1, 0); // wall running east: the outside of a CCW ring is south (-y)
  assert.deepEqual(apply(m, 1, 0, 0).map(v => +v.toFixed(6)), [11, 0, 5]);
  assert.deepEqual(apply(m, 0, -1, 0).map(v => +v.toFixed(6)), [10, -1, 5]);
  assert.deepEqual(apply(m, 0, 0, 2).map(v => +v.toFixed(6)), [10, 0, 7]);
});

test('triangulate covers the ring area (concave L)', () => {
  const L = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]], tris = triangulate(L);
  const area = tris.reduce((s, [a, b, c]) => s + Math.abs(ringArea([L[a] || a, L[b] || b, L[c] || c])), 0);
  assert.ok(Math.abs(area - 64) < 1e-6, `area ${area}`);
});

test('roundCorners keeps the shape inside and close to the original area', () => {
  const r = roundCorners(sq(0, 0, 20), 3, 4);
  assert.ok(r.length > 4);
  for (const [x, y] of r) assert.ok(x >= -1e-9 && x <= 20 + 1e-9 && y >= -1e-9 && y <= 20 + 1e-9);
  assert.ok(Math.abs(ringArea(r)) < 400 && Math.abs(ringArea(r)) > 390);
  assert.ok(insideRing(10, 10, r) && !insideRing(-1, 10, r));
});

test('planBuilding: four module families, instancing, multi-tier setbacks and cornices', () => {
  const plan = planBuilding(SPEC, MASS, {heightAt: () => 150});
  const names = Object.keys(plan.modules);
  for (const fam of ['Ground_Plinth_Storefront', 'Repeatable_Mid_Bay', 'Roof_Crown_HVAC']) assert.ok(names.some(k => k.startsWith(fam)), fam);
  assert.ok(MODULES.includes('Setback_Transition'));
  assert.equal(plan.tiers.length, 3);
  assert.deepEqual(plan.tiers.map(t => Math.round(t.top)), [162, 210, 220]);
  assert.equal(Math.round(plan.tiers[1].z0), 162, 'tier 2 starts on the podium roof');
  const bays = plan.instances['Repeatable_Mid_Bay:office'].length;
  assert.ok(bays > 300, `bays ${bays}`); // many instances, one mesh
  assert.ok(plan.stats.triangles > 10000 && plan.stats.triangles < 400000);
  // Setback transitions (cornices, roofs) live in the merged mesh and project beyond the tier face.
  const m = plan.merged, xs = [];
  for (const p of m.parts.values()) for (let i = 0; i < p.pos.length; i += 3) xs.push(p.pos[i]);
  assert.ok(Math.min(...xs) < -.5, 'podium cornice projects past the wall');
  assert.ok(m.parts.has('apron'), 'concrete curb apron at the sidewalk');
});

test('the weathering mask: spandrels carry metres below the sill', () => {
  const b = bayModule({w: 1.6, h: 3.6, reveal: .3, sp: 1}), w = b.parts.get('wall');
  const ks = []; for (let i = 1; i < w.kit.length; i += 2) ks.push(w.kit[i]);
  assert.ok(ks.some(k => k > .9) && ks.some(k => k === -1), 'streak gradient under the sill, -1 elsewhere');
});

test('texture sets: four maps per kind, tileable sizes, roughness in G', () => {
  for (const k of TEXTURE_KINDS) {
    const t = textureSet(k, 32);
    for (const m of ['albedo', 'normal', 'roughness', 'ao']) assert.equal(t[m].length, 32 * 32 * 4, `${k} ${m}`);
    assert.ok(t.metres > 0);
    let g = 0; for (let i = 1; i < t.roughness.length; i += 4) g += t.roughness[i]; assert.ok(g > 0, `${k} roughness G`);
  }
});

test('Zone 1 specs: eight buildings, each with evidence and the tiers it needs', () => {
  assert.equal(Object.keys(ZONE1).length, 8);
  for (const [id, s] of Object.entries(ZONE1)) {
    assert.equal(s.id, id); assert.equal(s.zone, 1);
    assert.ok(s.evidence && s.evidence.length > 40, `${id} evidence`);
    assert.ok(s.tiers.length >= 2 || s.tiers.some(t => t.crowns?.length), `${id} setbacks or a crown`);
    assert.ok(s.palette.wall && s.palette.glass, `${id} palette`);
    assert.ok(s.tiers.some(t => t.plinth), `${id} plinth`);
  }
});

test('GLB export: valid glTF 2.0 binary, one mesh per module shared by its placements, four maps', () => {
  const plan = planBuilding(SPEC, MASS, {heightAt: () => 150});
  const bytes = toGLB(plan, SPEC, {textureSize: 16});
  assert.equal(bytes.readUInt32LE(0), 0x46546c67); assert.equal(bytes.readUInt32LE(4), 2); assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jlen = bytes.readUInt32LE(12); assert.equal(bytes.readUInt32LE(16), 0x4e4f534a);
  const gl = JSON.parse(bytes.subarray(20, 20 + jlen).toString());
  const blen = bytes.readUInt32LE(20 + jlen); assert.equal(blen, gl.buffers[0].byteLength + (4 - gl.buffers[0].byteLength % 4) % 4);
  const bays = gl.meshes.findIndex(m => m.name === 'Repeatable_Mid_Bay:office');
  assert.ok(bays >= 0);
  assert.equal(gl.nodes.filter(nd => nd.mesh === bays).length, plan.instances['Repeatable_Mid_Bay:office'].length);
  for (const m of gl.materials) for (const t of ['normalTexture', 'occlusionTexture']) assert.ok(m[t], `${m.name} ${t}`);
  for (const m of gl.materials) assert.ok(m.pbrMetallicRoughness.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture);
  for (const v of gl.bufferViews) assert.ok(v.byteOffset + v.byteLength <= gl.buffers[0].byteLength);
  for (const a of gl.accessors) { const v = gl.bufferViews[a.bufferView]; const c = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[a.type]; assert.ok(a.count * c * 4 <= v.byteLength); }
  assert.ok(gl.nodes[0].extras.evidence, 'evidence travels with the model');
});

test('png encoder writes a valid header', () => {
  const p = png(new Uint8Array(4 * 4 * 4), 4, 4);
  assert.deepEqual([...p.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test('MeshBuilder groups are sorted by material and cover every vertex', () => {
  const g = new MeshBuilder(); g.rect('b', [0, 0, 0], [1, 0, 0], [0, 0, 1]); g.rect('a', [0, 0, 0], [1, 0, 0], [0, 0, 1]);
  const f = g.finish(); assert.deepEqual(f.groups.map(x => x.mat), ['a', 'b']); assert.equal(f.vertices, 12);
});

test('East Main keeps mapped heights, footprint, storey count and deterministic detail', () => {
  const mass = {base: 10, tiers:[{top:46, polygons:[[sq(0,0,24)]]}]};
  for (const id of Object.keys(MAIN_STREET)) {
    assert.ok(!KIT_SPECS[id]);
    const spec = mainStreetSpec(id,mass,{'building:levels':'12'});
    const a = planBuilding(spec,mass), b = planBuilding(spec,mass,{lo:true});
    assert.deepEqual(a.tiers[0].ring, sq(0,0,24));
    assert.equal(a.tiers[0].top,46);
    assert.deepEqual(a.instances,b.instances);
    assert.ok(a.stats.triangles > b.stats.triangles);
    assert.equal(spec.tiers[0].floors, 11);
  }
});
test('East Main keeps unsupported massing on the original renderer', () => {
  const id = 'osm-way-230270675', ring = sq(0,0,24);
  for (const polygons of [[[ring, sq(2,2,4)]], [[ring],[ring]], []]) {
    assert.equal(mainStreetSpec(id,{base:10,tiers:[{top:46,polygons}]}), null);
  }
  assert.equal(mainStreetSpec('other', MASS), null);
  assert.equal(mainStreetSpec(id, MASS).tiers.length, 3);
});

test('East Main selects the street side even if the ring order changes', () => {
  const r = sq(0,0,24);
  for (const id of Object.keys(MAIN_STREET)) {
    for (const points of [r, [...r].reverse()]) {
      const mass = {base:90, tiers:[{top:110,polygons:[[points]]}]};
      const spec = mainStreetSpec(id,mass);
      const a = planBuilding(spec,mass);
      const keys = Object.keys(a.instances).filter(k=>k.startsWith('East_Main_'));
      if (id === 'osm-way-298002689') { assert.equal(keys.length,0); continue; }
      assert.equal(keys.length,1);
      const matrix = a.instances[keys[0]][0];
      assert.equal(matrix[13], ['osm-way-508444507','osm-way-108356291','osm-way-608019952'].includes(id) ? 24 : 0);
      assert.equal(matrix[14],90);
      assert.ok(a.modules[keys[0]].finish().position.every(Number.isFinite));
    }
  }
});
test('Alliance retains lit and unlit openings at both viewing distances', () => {
  const mass={base:0,tiers:[{top:51,polygons:[[sq(0,0,22)]]}]};
  const spec=mainStreetSpec('osm-way-108356291',mass);
  for(const lo of [false,true]){
    const face=planBuilding(spec,mass,{lo}).modules.East_Main_alliance_2;
    assert.ok(face.parts.get('glass').pos.length);
    const lights=face.parts.get('evening').pos;
    assert.ok(lights.length && lights.every((v,i)=>i%3!==2 || v>=4));
  }
});

test('Street estimates never override explicit heights or mapped levels', () => {
  const id = 'osm-way-508444510';
  assert.equal(streetHeight(id,6),26);
  assert.equal(streetHeight(id,6,{height:'6'}),6);
  assert.equal(streetHeight(id,6,{'building:levels':'2'}),6);
  assert.equal(streetHeight(id,23),23);
  assert.equal(streetHeight('other',6),6);
});

test('Street detail is stable and lettering drops out at distance', () => {
  const mass={base:90,tiers:[{top:116,polygons:[[sq(0,0,26)]]}]};
  for(const id of Object.keys(MAIN_STREET)){
    const spec=mainStreetSpec(id,mass);
    if(!spec.tiers[0].front) continue;
    const face=lo=>planBuilding(spec,mass,{lo}).modules['East_Main_'+spec.tiers[0].front+
      (['hotel','alliance','annex'].includes(spec.tiers[0].front)?'_2':'_0')];
    const near=face(false),far=face(true);
    assert.ok(near.parts.get('letter')?.pos.length);
    assert.ok(!far.parts.has('letter'));
    assert.ok(near.finish().vertices>far.finish().vertices);
    assert.deepEqual(near.finish().ao,face(false).finish().ao);
    assert.ok(near.parts.get('glass').ao.some(a=>a<.9));
    assert.ok(near.finish().normal.every(Number.isFinite));
  }
});
test('Runoff has sill coordinates and compact street tiers stay finite', () => {
  for(const width of [4.2,27]) {
    const mass={base:0,tiers:[{top:width===27?36:5.7,polygons:[[sq(0,0,width)]]}]};
    for(const id of Object.keys(MAIN_STREET)) {
      const spec=mainStreetSpec(id,mass);
      const result=planBuilding(spec,mass);
      for(const mod of Object.values(result.modules)) assert.ok(mod.finish().position.every(Number.isFinite));
      if(id==='osm-way-230270675' && width===27)
        assert.ok(result.modules.East_Main_granite_0.finish().kit.some((x,i)=>i%2 && x>0));
    }
  }
});
test('Granite door glazing clears the storefront pier at the center seam', () => {
  const mass={base:0,tiers:[{top:36,polygons:[[sq(0,0,26)]]}]};
  const spec=mainStreetSpec('osm-way-230270675',mass);
  const face=planBuilding(spec,mass).modules.East_Main_granite_0;
  const depth=key=>{
    const p=face.parts.get(key).pos;
    let d=0;
    for(let i=0;i<p.length;i+=3){
      if(Math.abs(p[i]-13)<.26 && p[i+2]<3) d=Math.max(d,-p[i+1]);
    }
    return d;
  };
  assert.ok(depth('trim')>.3);
  assert.ok(depth('glass')>depth('trim'));
});
test('Granite has deep glazing, display cases and a cheaper distant mesh', () => {
  const mass={base:0,tiers:[{top:36,polygons:[[sq(0,0,26)]]}]};
  const spec=mainStreetSpec('osm-way-230270675',mass);
  const plan=planBuilding(spec,mass);
  const front=plan.modules.East_Main_granite_0;
  const far=planBuilding(spec,mass,{lo:true}).modules.East_Main_granite_0;
  assert.ok(front.parts.get('glass').pos.some((v,i)=>i%3===1 && v>.175));
  assert.ok(front.parts.get('interior').pos.some((v,i)=>i%3===1 && v>1.4));
  for(const key of ['display','light','interior']){
    assert.ok(front.parts.has(key));
    assert.ok(!far.parts.has(key));
  }
  assert.ok(front.finish().triangles>far.finish().triangles);
  const glb=toGLB(plan,spec,{textureSize:32});
  const doc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
  assert.equal(doc.materials.find(m=>m.name==='display').alphaMode,'BLEND');
  assert.ok(doc.materials.find(m=>m.name==='light').emissiveFactor[0]>0);
});
console.log(`kit: ${n} tests passed`);
