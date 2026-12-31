// Skinned humanoids with real animation clips for Connor and pedestrians.
// People: Quaternius "Universal Base Characters" (realistic male and female bodies and faces), their
// hair and outfit meshes and the "Universal Animation Library" clips, all CC0 1.0 and on one skeleton,
// downloaded by ROC Studio (world_props.py). Each person is composed at runtime: an outfit, the head
// and neck cut from a base body (the rest of the body is under the clothes), eyes, brows and a hair
// style, all bound to the outfit's skeleton. The only free outfits are rustic shirt/trousers/boots
// sets, so their cloth is recoloured per person (shirt and trousers take the look's colours, leather
// keeps its own) to read as everyday clothes. Older fallback: the single-mesh animation-library
// mannequin painted per body region. Without either, the game keeps the procedural rig in connor.js.
//
// ClipAnimator blends the clips the way third-person games do (our own blend logic, no clips copied
// from any game): idle / walk / jog / sprint weighted by speed with their cycles kept in phase and
// played at the speed the character actually moves (no foot sliding); jump start, airborne and landing;
// swimming; aiming; a short hit reaction when running into something.
import * as THREE from '/vendor/three.module.min.js';
import {GLTFLoader, SkeletonUtils} from '/vendor/three_addons.js';
import {analyseBody, dress} from '/wardrobe.js';
import {reachArmTo} from '/connor.js';
import {resolveBones, resolveClips, motionProfile, motionBlend, stockGaitPhase, crossedGaitContact, gaitCyclesPerSecond, naturalBodyPitch, stockSeatDrop, supportedBlinkTargets, BlinkClock, validateAnimationPack, readPersonalAnimations, connorFacePoint, connorFaceNormal} from '/character_rig.mjs';

let base = null, people = null, characterRegistry = null;
const nativeAssets = new Map();
function nativeAsset(key){
  if(!nativeAssets.has(key)){
    const load=new GLTFLoader().loadAsync(localAsset('./models/people/native-'+key+'.glb').href).catch(error=>({error}));
    nativeAssets.set(key,load);
  }
  return nativeAssets.get(key);
}
const MODEL_HEIGHT = 1.83;
const localAsset = rel => {const url=new URL(rel,import.meta.url),v=new URL(import.meta.url).searchParams.get('v');if(v)url.searchParams.set('v',v);return url;};

export async function loadHumanoid({privateAnimationPacks=null}={}) {
  try {
    if(!privateAnimationPacks)try{privateAnimationPacks=readPersonalAnimations(localStorage);}catch{}
    const [m, registry, custom] = await Promise.all([fetch('/api/props').then(r=>r.json()), fetch(localAsset('./characters.json')).then(r=>r.ok?r.json():null).catch(()=>null), fetch(localAsset('./mocap/rigs/browser.json')).then(r=>r.ok?r.json():null).catch(()=>null)]);
    if(registry?.schemaVersion===1)characterRegistry=registry;
    if(custom?.schemaVersion===1&&typeof custom.url==='string'&&/^\/mocap\/rigs\/[a-zA-Z0-9_-]+\.glb$/.test(custom.url)&&!custom.url.includes('..'))try{base=await loadBakedHumanoid(localAsset('.'+custom.url).href,{...custom,preserveMaterials:true});people=null;return true;}catch(e){console.warn('Custom browser rig rejected, preserving standard character pack',e);}
    if (m.people) try { void nativeAsset('male'); people = await loadPeople(m.people, privateAnimationPacks); return true; } catch (e) { console.warn('Character pack failed, trying the mannequin', e); people = null; }
    if (!m.humanoid) return false;
    base = await loadBakedHumanoid(m.humanoid,m.humanoidRig||{});
    return true;
  } catch (e) { console.warn('Humanoid unavailable, using the procedural rig', e); return false; }
}
// An optional local, self-contained GLB can provide the same baked states on its own
// Mixamo/UE-style skeleton. Do not bind one rig's clips onto a different rest pose here.
export async function loadBakedHumanoid(url, profile={}) {
  const gltf=await new GLTFLoader().loadAsync(url);
  const known=resolveBones(gltf.scene);
  if(!known.head||!known.hips||!known.leftThigh||!known.rightThigh)throw Error('GLB lacks compatible humanoid bones');
  const roots=new Set(['root.position',...(Array.isArray(profile.rootTranslationTracks)?profile.rootTranslationTracks:[])]);
  for(const c of gltf.animations)c.tracks=c.tracks.filter(t=>!roots.has(t.name));
  const clips=resolveClips(gltf.animations,profile.clipMap||{});
  if(!LOCO.some(n=>clips[n]))throw Error('GLB lacks a recognized locomotion clip');
  const measured=new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3()).y;
  return {scene:gltf.scene,clips,profile,height:Number.isFinite(profile.heightM)&&profile.heightM>0?profile.heightM:(measured>.8&&measured<2.8?measured:MODEL_HEIGHT)};
}
export const humanoidReady = () => !!(people || base);

// look: {hoodie, jeans, skin, hair, shoe} colours (hex), optional female (bool) and hairStyle; height in metres.
export function makeSkinned(look, {height = 1.78, shadows = true} = {}) {
  const motion=motionProfile(characterRegistry,look);
  if (people) return {...composePerson(look, {height, shadows}),motion};
  const model = SkeletonUtils.clone(base.scene);
  const colors = {top: new THREE.Color(look.hoodie), legs: new THREE.Color(look.jeans), skin: new THREE.Color(look.skin),
    hair: new THREE.Color(look.hair), shoe: new THREE.Color(look.shoe)};
  const painted=[];
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.castShadow = shadows; o.receiveShadow = true; o.frustumCulled = false;
    if(base.profile.preserveMaterials){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();return;}
    o.geometry = o.geometry.clone(); paint(o, colors);painted.push(o);
    o.material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .78, metalness: 0}); o.material.userData.person = 'cloth';
  });
  model.rotation.y = base.profile.forward==='-z'?0:Math.PI; // game actors face local -z
  const root = new THREE.Group(); root.add(model); root.scale.setScalar(height / (base.profile.preserveMaterials?base.height:MODEL_HEIGHT));
  const mixer = new THREE.AnimationMixer(model);
  return {root,model,mixer,skinned:true,clips:base.clips,motion,
    ...(painted.length?{
      setWardrobeColors(palette){if(!palette||![palette.hoodie,palette.jeans,palette.shoe].every(Number.isInteger))return false;
        colors.top.setHex(palette.hoodie);colors.legs.setHex(palette.jeans);colors.shoe.setHex(palette.shoe);
        for(const mesh of painted)paint(mesh,colors);return true;},
      wardrobeColors:()=>({hoodie:colors.top.getHex(),jeans:colors.legs.getHex(),shoe:colors.shoe.getHex()})
    }:{})};
}

// ---------------------------------------------------------------------------------------------------
// Composed people (Universal Base Characters)
const HAIR = {male: ['Hair_SimpleParted', 'Hair_Buzzed'], female: ['Hair_Long', 'Hair_Buns', 'Hair_BuzzedFemale']};
const linLum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
const toLin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);

// Animation-only overlays can be supplied by a private game build. Never fetch or publish proprietary source clips by default.
export function applyAnimationPack(scene, existing, pack, targetSha256) {
  const known=new Set();scene.traverse(o=>{if(o.isBone)known.add(o.name);});
  const result={...existing};
  for(const c of validateAnimationPack(pack,targetSha256,known)){
    const clip=THREE.AnimationClip.parse(c); // JSON may omit UUID; mixer keys by UUID.
    clip.uuid=THREE.MathUtils.generateUUID();result[c.name]=clip;
  }
  return result;
}
async function loadPeople(urls, packs=null) {
  const loader = new GLTFLoader(), hashes={};
  const get = async rel => {
    const sex=rel==='outfits/Male_Peasant.glb'?'male':rel==='outfits/Female_Peasant.glb'?'female':null;
    if(!sex||!packs?.[sex])return loader.loadAsync(urls[rel]);
    try {
      const r=await fetch(urls[rel]);if(!r.ok)throw Error('Private overlay target asset unavailable');
      const bytes=await r.arrayBuffer();hashes[sex]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      return await loader.parseAsync(bytes,new URL('.',new URL(urls[rel],location.href)).href);
    }catch(e){delete hashes[sex];return loader.loadAsync(urls[rel]);}
  };
  const files = ['characters/Superhero_Male.glb', 'characters/Superhero_Female.glb', 'outfits/Male_Peasant.glb', 'outfits/Female_Peasant.glb', 'animations/UAL1.glb',
    ...[...HAIR.male, ...HAIR.female, 'Hair_Beard'].map(h => 'hair/' + h + '.glb')];
  const g = Object.fromEntries(await Promise.all(files.map(async f => [f.split('/')[1].replace('.glb', ''), await get(f)])));
  const ual = g.UAL1, ualPelvis = bonePos(ual.scene, 'pelvis');
  const sex = (bodyName, outfitName, key) => {
    const body = g[bodyName].scene, outfit = g[outfitName].scene;
    const height = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()).y;
    const parts = []; let bodySrc = null;
    body.traverse(o => { if (!o.isSkinnedMesh) return;
      const isBody = /Superhero|SuperHero/i.test(o.material.name); if (isBody) bodySrc = skinSource(o, o.geometry);
      parts.push({...skinSource(o, isBody ? headOnly(o) : o.geometry), role: isBody ? 'skin' : /Eyes/i.test(o.material.name) ? 'eyes' : 'brows'}); });
    const dress = [];
    outfit.traverse(o => { if (o.isSkinnedMesh) dress.push(o); });
    // Clips: rotations only (they fit any body on this skeleton) plus the pelvis height scaled to this body.
    const k = bonePos(outfit, 'pelvis').length() / Math.max(ualPelvis.length(), 1e-6), clips = {};
    for (const c of ual.animations) {
      const tracks = [];
      for (const t of c.tracks) {
        if (t.name.endsWith('.quaternion') && !t.name.startsWith('root.')) tracks.push(t);
        else if (t.name === 'pelvis.position') { const t2 = t.clone(); for (let i = 0; i < t2.values.length; i++) t2.values[i] *= k; tracks.push(t2); }
      }
      clips[c.name] = new THREE.AnimationClip(c.name, c.duration, tracks);
    }
    // The formal stock walk is a true relaxed walking cycle (less elbow
    // bend and pelvis bob than the original walk). Keep existing action slot.
    if(clips.Walk_Formal_Loop){
      const c=clips.Walk_Formal_Loop;
      clips.Walk_Loop=new THREE.AnimationClip('Walk_Loop',c.duration,c.tracks);
      clips.Walk_Loop.userData={sourceName:c.name};
    }
    for(const name of ['Jog_Fwd_Loop','Sprint_Loop']){
      const c=clips[name];if(!c)continue;
      const count=73;
      const tracks=c.tracks.map(track=>{
        const times=new Float32Array(count),size=track.getValueSize(),values=new Float32Array(count*size);
        const sampler=track.createInterpolant();
        for(let i=0;i<count;i++){
          const phase=i/(count-1);times[i]=phase*c.duration;
          values.set(sampler.evaluate(stockGaitPhase(name,phase)*c.duration),i*size);
        }
        return new track.constructor(track.name,times,values,track.getInterpolation());
      });
      clips[name]=new THREE.AnimationClip(name,c.duration,tracks);
      clips[name].userData={sourceName:c.name,retimed:true};
    }
    let wardrobe = null; try { if (bodySrc) wardrobe = analyseBody(bodySrc); } catch (e) { console.warn('Wardrobe unavailable, using the pack outfit', e); }
    let activeClips=clips; if(packs?.[key])try{activeClips=applyAnimationPack(outfit,clips,packs[key],hashes[key]);}catch(e){console.warn('Private animation overlay rejected; keeping default clips',e);}
    return {outfit, parts, dress, height, clips:activeClips, bodySrc, wardrobe, stockGait:activeClips===clips};
  };
  const hair = {};
  for (const h of [...HAIR.male, ...HAIR.female, 'Hair_Beard']) { const list = []; g[h].scene.traverse(o => { if (o.isSkinnedMesh) list.push(skinSource(o, o.geometry)); }); hair[h] = list; }
  const out = {male: sex('Superhero_Male', 'Male_Peasant','male'), female: sex('Superhero_Female', 'Female_Peasant','female'), hair};
  // Tint references: the average cloth / skin brightness each texture is recoloured against.
  for (const s of [out.male, out.female]) {
    for (const o of s.dress) o.userData.tint = tintRole(o);
    for (const p of s.parts) if (p.role !== 'eyes') p.ref = refLum(p.material.map, p.geometry, 0);
  }
  return out;
}
// The male template is fetched concurrently with the baseline pack from the
// title. Validate against the actual rig before committing any hero. The female
// template never delays the initial player; it remains independently optional.
export async function loadNativeHumanoids(){
  if(!people)return false;
  const out=people;
  // Optional anatomical templates are independently loaded; malformed or missing
  // assets do not prevent the original rig from working.
  const load=async key=>{
    try{
      const native=await nativeAsset(key),parts=[];if(native.error)throw native.error;
      native.scene.traverse(o=>{
        if(!o.isSkinnedMesh)return;
        const part=skinSource(o,o.geometry);
        if(part.boneNames.length!==65||part.boneNames.some(n=>!out[key].bodySrc.boneNames.includes(n)))throw Error('Native template bone mismatch');
        const role=o.material.name;
        part.role=role; part.ref=refLum(part.material.map,part.geometry,0);parts.push(part);
      });
      if(!['skin','hoodie','jeans','shoe','hair','eyes','brows'].every(role=>parts.some(p=>p.role===role)))throw Error('Incomplete native template');
      out[key].native=parts;
    }catch(e){console.warn('Optional native person unavailable; standard character preserved',key,e);}
  };
  await load('male');void load('female');
  return !!out.male.native;
}
function bonePos(scene, name) { let v = new THREE.Vector3(); scene.traverse(o => { if (o.isBone && o.name === name) v = o.position.clone(); }); return v; }
function skinSource(o, geometry) {
  return {geometry, material: o.material, boneNames: o.skeleton.bones.map(b => b.name), boneInverses: o.skeleton.boneInverses, bindMatrix: o.bindMatrix.clone()};
}
// Head and neck of a base body: triangles whose vertices all follow the head or neck bones.
function headOnly(o) {
  const g = o.geometry, idx = g.attributes.skinIndex, wt = g.attributes.skinWeight, bones = o.skeleton.bones.map(b => b.name), n = idx.count;
  const ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = wt.getComponent(i, k); if (w > bw) { bw = w; best = idx.getComponent(i, k); } } ok[i] = /^(Head|neck_01)$/.test(bones[best]) ? 1 : 0; }
  const src = g.index ? g.index.array : [...Array(n).keys()], keep = [];
  for (let t = 0; t < src.length; t += 3) if (ok[src[t]] && ok[src[t + 1]] && ok[src[t + 2]]) keep.push(src[t], src[t + 1], src[t + 2]);
  const h = g.clone(); h.setIndex(keep); return h;
}
// Which colour of the look an outfit mesh takes, and whether only its light cloth (not leather) is recoloured.
function tintRole(o) {
  const name = o.name + ' ' + (o.parent?.name || ''), skin = /Regular|Skin/i.test(o.material.name);
  if (skin) return {use: 'skin', mode: 0, ref: refLum(o.material.map, o.geometry, 0)};
  const use = /Legs/i.test(name) ? 'jeans' : /Feet/i.test(name) ? 'shoe' : 'hoodie';
  const mode = /Legs|Feet/i.test(name) || (/Body/i.test(name) && /Female/i.test(name)) ? 0 : 1;
  return use ? {use, mode, ref: refLum(o.material.map, o.geometry, mode)} : null;
}
const LIGHT = .025; // cloth (the shirt) is brighter than this and unsaturated; leather is saturated or darker
const pixelCache = new Map();
function refLum(tex, geometry, mode) {
  const img = tex?.image; if (!img) return .2;
  let px = pixelCache.get(img);
  if (!px) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0); px = {d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height}; pixelCache.set(img, px); }
  const uv = geometry.attributes.uv; if (!uv) return .2;
  const used = geometry.index ? new Set(geometry.index.array) : null;
  let sum = 0, n = 0;
  for (let i = 0; i < uv.count; i++) {
    if (used && !used.has(i)) continue;
    const x = Math.min(px.w - 1, Math.max(0, Math.floor((uv.getX(i) % 1 + 1) % 1 * px.w))), y = Math.min(px.h - 1, Math.max(0, Math.floor((uv.getY(i) % 1 + 1) % 1 * px.h))), j = (y * px.w + x) * 4;
    const c = [toLin(px.d[j] / 255), toLin(px.d[j + 1] / 255), toLin(px.d[j + 2] / 255)], l = linLum(c), mx = Math.max(...c), sat = mx ? (mx - Math.min(...c)) / mx : 0;
    if (mode === 1 && (l < LIGHT || sat > .5)) continue;
    sum += l; n++;
  }
  return n ? sum / n : .2;
}
// A recoloured copy of a textured material: the texture keeps its shading, the hue comes from `color`.
function tinted(src, color, mode, ref, part = 'cloth') {
  const m = new THREE.MeshStandardMaterial({map: src.map, normalMap: src.normalMap || null, roughness: part==='skin'?.57:.82, roughnessMap: src.roughnessMap||null, aoMap: src.aoMap||null, metalness: 0, side: src.side});
  m.userData.person = part; // surface.js: skin, cloth and hair catch the sun differently
  const u = {rocTint: {value: new THREE.Color(color)}, rocRef: {value: Math.max(ref, 1e-3)}, rocMode: {value: mode}};
  m.userData.setPersonTint=value=>u.rocTint.value.setHex(value);
  m.userData.personTint=()=>u.rocTint.value.getHex();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rocTint; uniform float rocRef, rocMode;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        { vec4 tc = texture2D(map, vMapUv); float l = dot(tc.rgb, vec3(.2126, .7152, .0722));
          float mx = max(tc.r, max(tc.g, tc.b)), sat = (mx - min(tc.r, min(tc.g, tc.b))) / max(mx, 1e-3);
          float w = rocMode < .5 ? 1. : smoothstep(${LIGHT.toFixed(3)} * .5, ${LIGHT.toFixed(3)}, l) * (1. - smoothstep(.45, .65, sat));
          diffuseColor.rgb *= mix(tc.rgb, rocTint * clamp(pow(l / rocRef, .6), .35, 1.5), w); }
        #endif`);
  };
  m.customProgramCacheKey = () => 'roc-person-tint-v2';
  return m;
}
function rebind(src, bones, material, shadows) {
  const mesh = new THREE.SkinnedMesh(src.geometry, material);
  mesh.bind(new THREE.Skeleton(src.boneNames.map(n => bones[n]), src.boneInverses), src.bindMatrix);
  mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
function eyeMaterial(source, iris) {
  const material = Object.assign(source.clone(), {roughness:.34, metalness:0});
  if (iris == null) return material;
  material.onBeforeCompile = shader => {
    shader.uniforms.irisColor = {value:new THREE.Color(iris)};
    shader.fragmentShader = 'uniform vec3 irisColor;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float eyeValue = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
      float ring = smoothstep(.003,.04,eyeValue) * (1. - smoothstep(.22,.48,eyeValue));
      diffuseColor.rgb = mix(diffuseColor.rgb, irisColor * (.55 + 4. * eyeValue), ring);`);
  };
  return material;
}

// One cached, player-only shape edit. All generic source meshes/materials,
// the 65 native bone bindings and outfit remain as before. No per-frame work.
const connorNativeFaces=new WeakMap();
function connorNativePart(src){
  if(!['skin','brows','hair'].includes(src.role))return src;
  let baked=connorNativeFaces.get(src.geometry);
  if(!baked){
    const g=src.geometry.clone(),p=g.attributes.position,n=g.attributes.normal;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=connorFacePoint(src.role,x,y,z);
      if(q[0]===x&&q[1]===y&&q[2]===z)continue;
      p.setXYZ(i,...q);if(n)n.setXYZ(i,...connorFaceNormal(src.role,x,y,z,n.getX(i),n.getY(i),n.getZ(i)));
    }
    g.computeBoundingBox();g.computeBoundingSphere();baked={...src,geometry:g};connorNativeFaces.set(src.geometry,baked);
  }
  return baked;
}

function composePerson(look, {height, shadows}) {
  const s = look.female ? people.female : people.male;
  const model = SkeletonUtils.clone(s.outfit), bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name] = o; });
  // Native models remain limited to matching casual outfits; specialist clothing,
  // shorts, hats and other accessories retain the existing wardrobe pipeline.
  // A 30k-triangle template is used for the player and a small subset of
  // suitable named actors, never unbounded generic traffic.
  const nativeEligible=!!s.native&&(look.characterId==='connor'||
    (look.female&&['lena','rae'].includes(look.characterId)&&!look.outfit?.hat));
  if(nativeEligible){
    const old=[];model.traverse(o=>{if(o.isSkinnedMesh)old.push(o);});for(const o of old)o.removeFromParent();
    const colors={hoodie:look.hoodie,jeans:look.jeans,shoe:look.shoe,skin:look.skin,hair:look.hair,brows:look.hair,beard:look.hair};
    const cloth={},personal=look.characterId==='connor'&&!look.female;
    for(const source of s.native){
      const role=source.role;if(role==='beard'&&(personal||!look.beard))continue;
      const p=personal?connorNativePart(source):source;
      let material;
      if(role==='eyes')material=eyeMaterial(p.material,look.iris);
      else if(['hair','brows','beard'].includes(role)){
        material=p.material.clone();
        // The source hair/brow images are already dark; multiplying by a
        // near-black tint turns them solid black. Restore visible dark-brown
        // strands for Connor only, without modifying their texture.
        material.color.setHex(personal&&role==='hair'?0xeadac5:personal&&role==='brows'?0xd7c7ad:colors[role]??0x342b26);
        material.userData.person='hair';
      }else{
        material=tinted(p.material,colors[role]??0x333333,0,p.ref,role==='skin'?'skin':'cloth');
        if(personal&&role==='skin')material.roughness=.72;
        if(['hoodie','jeans','shoe'].includes(role))cloth[role]=material;
      }
      const mesh=rebind(p,bones,material,shadows&&role!=='brows');mesh.name='native_'+role;model.add(mesh);
    }
    model.rotation.y=Math.PI;
    const root=new THREE.Group();root.add(model);root.scale.setScalar(height/s.height);
    if(look.build==='stocky')model.scale.multiply(new THREE.Vector3(1.025,1,1.04));
    return {root,model,mixer:new THREE.AnimationMixer(model),skinned:true,nativeAnatomy:true,clips:s.clips,stockGait:s.stockGait,
      setWardrobeColors(palette){if(!palette||!['hoodie','jeans','shoe'].every(k=>Number.isInteger(palette[k])))return false;
        for(const [key,mat] of Object.entries(cloth))mat.userData.setPersonTint(palette[key]);return true;},
      wardrobeColors:()=>Object.fromEntries(Object.entries(cloth).map(([key,mat])=>[key,mat.userData.personTint()]))};
  }
  // Our own clothes (wardrobe.js) when the body could be analysed; otherwise the pack's outfit, recoloured.
  const own = s.wardrobe && look.outfit !== false;
  const packMeshes = [],clothTints={hoodie:[],jeans:[],shoe:[]};let wardrobeControls=null; model.traverse(o => { if (o.isSkinnedMesh) packMeshes.push(o); });
  if (own) for (const o of packMeshes) o.parent.remove(o);
  else for (const o of packMeshes) {
    o.castShadow = shadows; o.receiveShadow = true; o.frustumCulled = false;
    const src = s.dress.find(d => d.name === o.name && d.material.name === o.material.name), t = src?.userData.tint;
    o.material = t ? tinted(o.material, look[t.use] ?? 0x1d1d1f, t.mode, t.ref) : Object.assign(o.material.clone(), {metalness: 0});
    if(clothTints[t?.use])clothTints[t.use].push(o.material);
  }
  const skinPart = s.parts.find(p => p.role === 'skin');
  if (own) {
    const d = dress(model, bones, s.wardrobe, look, rebind, shadows, s.parts.find(p => p.role === 'eyes'));
    wardrobeControls={setWardrobeColors:d.setWardrobeColors,wardrobeColors:d.wardrobeColors};
    model.add(rebind({...s.bodySrc, geometry: d.body}, bones, tinted(skinPart.material, look.skin, 0, skinPart.ref, 'skin'), shadows));
  }
  for (const p of s.parts) if (!(own && p.role === 'skin')) model.add(rebind(p, bones, p.role === 'skin' ? tinted(p.material, look.skin, 0, p.ref, 'skin') : p.role === 'brows' ? tinted(p.material, look.hair, 0, p.ref, 'hair') : eyeMaterial(p.material, look.iris), shadows && p.role === 'skin'));
  const styles = look.female ? HAIR.female : HAIR.male;
  const style = own && look.outfit?.hat ? (look.female ? 'Hair_BuzzedFemale' : 'Hair_Buzzed') : people.hair[look.hairStyle] ? look.hairStyle : styles[0];
  const hairMat = new THREE.MeshStandardMaterial({color: look.hair, roughness: .62, metalness: 0, side: THREE.DoubleSide}); hairMat.userData.person = 'hair';
  for (const h of [style, ...(look.beard && !look.female ? ['Hair_Beard'] : [])]) for (const p of people.hair[h] || []) model.add(rebind(p, bones, hairMat, shadows));
  model.rotation.y = Math.PI; // glTF faces +z; the game's characters face local -z
  const root = new THREE.Group(); root.add(model); root.scale.setScalar(height / s.height);
  if (look.build === 'stocky') model.scale.multiply(new THREE.Vector3(1.09, 1, 1.14));
  if(!own&&Object.values(clothTints).every(a=>a.length))wardrobeControls={
    setWardrobeColors(palette){if(!palette||![palette.hoodie,palette.jeans,palette.shoe].every(Number.isInteger))return false;
      for(const [part,materials] of Object.entries(clothTints))for(const mat of materials)mat.userData.setPersonTint(palette[part]);return true;},
    wardrobeColors:()=>Object.fromEntries(Object.entries(clothTints).map(([part,materials])=>[part,materials[0].userData.personTint()]))
  };
  return {root,model,mixer:new THREE.AnimationMixer(model),skinned:true,clips:s.clips,stockGait:s.stockGait,...(wardrobeControls||{})};
}
export const HAIR_STYLES = HAIR;

function paint(mesh, c) {
  const g = mesh.geometry, idx = g.attributes.skinIndex, wt = g.attributes.skinWeight, pos = g.attributes.position;
  const bones = mesh.skeleton.bones.map(b => b.name), n = pos.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = wt.getComponent(i, k); if (w > bw) { bw = w; best = idx.getComponent(i, k); } }
    const name = bones[best] || '', y = pos.getY(i);
    let color = c.top;
    if (/thigh|shin/.test(name) || (/hips/.test(name) && y < .98)) color = c.legs;
    else if (/foot|toe/.test(name)) color = c.shoe;
    else if (/hand|f_|thumb/.test(name)) color = c.skin;
    else if (/head/.test(name)) color = y > 1.7 || (y > 1.62 && pos.getZ(i) < -.02) ? c.hair : c.skin;
    else if (/neck/.test(name)) color = y > 1.5 ? c.skin : c.top;
    col.set([color.r, color.g, color.b], i * 3);
  }
  const old=g.attributes.color;if(old?.itemSize===3&&old.array instanceof Float32Array&&!old.normalized&&old.array.length===col.length){old.array.set(col);old.needsUpdate=true;}else g.setAttribute('color',new THREE.BufferAttribute(col,3));
}

const LOCO = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop'];
// Two-bone IK: move the ankle straight up by `lift` (world metres) by bending the knee and swinging the thigh.
const _H = new THREE.Vector3(), _K = new THREE.Vector3(), _A = new THREE.Vector3(), _T = new THREE.Vector3();
function worldTurn(bone, q) { // apply world-space rotation q to a bone
  const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion()), bw = bone.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pw.invert().multiply(q.clone().multiply(bw))); bone.updateMatrixWorld(true);
}
function twoBone(l, lift, dx=0, dz=0) {
  l.hip.getWorldPosition(_H); l.knee.getWorldPosition(_K); l.ankle.getWorldPosition(_A);
  _T.copy(_A); _T.y += lift; _T.x+=dx; _T.z+=dz;
  const ankleRotation=l.ankle.getWorldQuaternion(new THREE.Quaternion());
  const a = _K.distanceTo(_H), b = _A.distanceTo(_K), c = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, _T.distanceTo(_H)));
  const cur = _A.distanceTo(_H), ang = d => Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))); // knee interior angle
  const axis = new THREE.Vector3().subVectors(_K, _H).cross(new THREE.Vector3().subVectors(_A, _K));
  if (axis.lengthSq() < 1e-10) axis.set(1, 0, 0).applyQuaternion(l.hip.getWorldQuaternion(new THREE.Quaternion())); // straight leg: bend about the hip's side axis
  axis.normalize();
  worldTurn(l.knee, new THREE.Quaternion().setFromAxisAngle(axis, ang(cur) - ang(c)));
  l.ankle.getWorldPosition(_A);
  worldTurn(l.hip, new THREE.Quaternion().setFromUnitVectors(_A.sub(_H).normalize(), _T.clone().sub(_H).normalize()));
  // Preserve the clip's heel/toe roll when the leg is repositioned.
  l.ankle.quaternion.copy(l.ankle.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(ankleRotation));l.ankle.updateMatrixWorld(true);
}

export class ClipAnimator {
  constructor(rig, {seed = 0} = {}) {
    this.rig = rig; this.mixer = rig.mixer; this.a = {}; this.motion=rig.motion||motionProfile(null,null);this.seed=seed;this.characterId=null;
    for (const name of [...LOCO, 'Jump_Loop', 'Swim_Fwd_Loop', 'Swim_Idle_Loop', 'Pistol_Aim_Neutral', 'Driving_Loop', 'Sitting_Idle_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Death01', 'Idle_Talking_Loop', 'Idle_Looking_Around', 'Interact']) {
      const clip = rig.clips[name]; if (!clip) continue;
      const act = this.mixer.clipAction(clip); act.play(); act.setEffectiveWeight(0); this.a[name] = act;
    }
    this.once = {};
    for (const name of ['Jump_Start', 'Jump_Land', 'Hit_Chest', 'PickUp_Table', 'Roll', 'Punch_Jab', 'Punch_Cross']) {
      const clip = rig.clips[name]; if (!clip) continue;
      const act = this.mixer.clipAction(clip); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; this.once[name] = act;
    }
    if(this.a.Interact)this.a.Interact.timeScale=0; // sampled interaction gesture, no looping
    if (this.a.Death01) { this.a.Death01.setLoop(THREE.LoopOnce, 1); this.a.Death01.clampWhenFinished = true; }
    this.w = Object.fromEntries(Object.keys(this.a).map(k => [k, k === 'Idle_Loop' ? 1 : 0]));
    // Resolve once, compatible aliases for the known skeleton families. A missing bone
    // disables its procedural layer; never substitute an unrelated joint.
    const b=resolveBones(rig.model);
    this.bones={head:b.head,neck:b.neck,spine:b.spine};
    this.eyes=[b.leftEye,b.rightEye].filter(Boolean);
    this.blinkTargets=supportedBlinkTargets(rig.model);
    this.blinkClock=new BlinkClock(seed,this.motion.blinkSeconds);
    this.fingers=[];rig.model?.traverse(o=>{if(o.isBone && /^(index|middle|ring|pinky)_0[123]_[lr]$|^thumb_0[23]_[lr]$/.test(o.name))this.fingers.push([o,o.quaternion.clone()]);});
    this.arms=[b.leftArm,b.rightArm];
    this.reaching=['left','right'].map(k=>({upper:b[k+'Arm'],fore:b[k+'Forearm'],hand:b[k+'Hand']}));
    this.chest=b.chest;this.thighs=[b.leftThigh,b.rightThigh];this.clav=[b.leftClavicle,b.rightClavicle];
    this.calm=1;this.breath=(seed*.61)%1;
    this.legs=['left','right'].map(k=>({hip:b[k+'Thigh'],knee:b[k+'Calf'],ankle:b[k+'Foot'],ball:b[k+'Toe']})).filter(l=>l.hip&&l.knee&&l.ankle);
    const layerBones=[...Object.values(this.bones),...this.eyes,this.chest,...this.arms,...this.thighs,...this.clav,...this.fingers.map(([b])=>b),...this.legs.flatMap(l=>[l.hip,l.knee,l.ankle]),...this.reaching.flatMap(l=>[l.upper,l.fore,l.hand])];
    this.layerBase=[...new Set(layerBones.filter(Boolean))].map(b=>[b,b.quaternion.clone()]);
    this.layerApplied=false;
    this.blinkBase=this.blinkTargets.map(t=>t.mesh.morphTargetInfluences[t.index]);
    this.drop = 0; this.footOff = [0, 0]; this.lift = 0; this.soles = null; this.footLocks=[null,null]; this.motionSpeed=0; this.pitchLean=0; this.canAnchorFeet=false; this.seatedOffset=false;this.visualRestY=rig.root.position.y;
    this.durations=Object.fromEntries(LOCO.filter(n=>this.a[n]).map(n=>[n,this.a[n].getClip().duration]));
    this.lookYaw = 0; this.lookPitch = 0; this.lean = 0; this.wasAction = null;
    this.idleClock=0;this.phase = (seed * .37) % 1; this.air = 0; this.wasGrounded = true; this.minVz = 0; this.shot = null; this.shotT = 0; this.wasBlocked = false;
    this.a.Idle_Loop?.setEffectiveWeight(1);
  }
  setCharacterId(id){
    if(!id||id===this.characterId)return;
    this.characterId=id;
    this.motion=motionProfile(characterRegistry,{characterId:id});
    this.blinkClock=new BlinkClock(this.seed,this.motion.blinkSeconds);
  }
  play(name, dur) { const act = this.once[name]; if (!act) return; act.reset().play(); this.shot = act; this.shotT = dur ?? act.getClip().duration; }
  update(dt, o) {
    const speed = Math.max(0, o.speed || 0), target = Object.fromEntries(Object.keys(this.a).map(k => [k, 0]));
    // Air: jump start on take-off, loop while airborne, landing absorb scaled by the fall speed.
    if (!o.grounded && !o.swimming) { this.air += dt; this.minVz = Math.min(this.minVz, o.vz || 0); if (this.wasGrounded && (o.vz || 0) > 1.5) this.play('Jump_Start', .35); }
    else { if (!this.wasGrounded && this.air > .25 && this.minVz < -3) this.play('Jump_Land', Math.min(.7, .25 + -this.minVz * .05)); this.air = 0; this.minVz = 0; }
    this.wasGrounded = o.grounded || o.swimming;
    if (o.blocked && !this.wasBlocked && speed > 3) this.play('Hit_Chest', .45);
    this.wasBlocked = !!o.blocked;
    // Scripted moves from locomotion.js: knockdown (fall pose, held), get-up (blend back), stagger, vault, climb.
    const act = o.action || null;
    if (act !== this.wasAction) {
      if (act === 'knockdown') this.a.Death01?.reset().play();
      if (act === 'stagger') this.play('Hit_Chest', .55);
      if (act === 'vault' || act === 'climb') this.play('Jump_Start', .25);
    }
    this.wasAction = act;
    this.canAnchorFeet=!this.shot&&!act&&!o.swimming&&!o.carAction&&!o.driving&&!o.sitting&&!o.crouch&&!o.aiming&&o.grounded;
    if(!this.canAnchorFeet)this.footLocks.fill(null);
    this.idleClock=speed<.1&&o.grounded&&!o.talking&&!o.aiming&&!o.driving&&!o.sitting&&!o.crouch&&!act?this.idleClock+dt:0;
    let lead = null;
    if (act === 'knockdown') target.Death01 = 1;
    else if (act === 'getup') { target.Death01 = Math.max(0, 1 - (o.actionT || 0) * 1.3); target.Idle_Loop = 1 - target.Death01; }
    else if (act === 'vault' || act === 'climb') target.Jump_Loop = 1;
    else if (o.swimming) target[speed > .3 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop'] = 1;
    else if (o.carAction) {
      const c=o.carAction,seat=this.a.Sitting_Idle_Loop?Math.max(0,Math.min(1,c.seat||0)):0;
      const crouch=this.a.Crouch_Idle_Loop?Math.min(1-seat,((c.bend||0)*1.65+(c.step||0)*.5)*(1-seat)):0;
      target.Idle_Loop=Math.max(0,1-seat-crouch);
      if(this.a.Sitting_Idle_Loop)target.Sitting_Idle_Loop=seat;
      if(this.a.Crouch_Idle_Loop)target.Crouch_Idle_Loop=crouch;

    }
    else if (o.driving) target.Driving_Loop = 1;
    else if (o.sitting) target.Sitting_Idle_Loop = 1;
    else if (this.air > .12) target.Jump_Loop = 1;
    else if (o.aiming && speed < 1.2) target.Pistol_Aim_Neutral = 1;
    else if (o.talking && speed < .3 && this.a.Idle_Talking_Loop) target.Idle_Talking_Loop = 1;
    else if (this.a.Idle_Looking_Around&&this.idleClock>6&&(this.idleClock-6)%24<this.a.Idle_Looking_Around.getClip().duration){
      if(this.w.Idle_Looking_Around<.001)this.a.Idle_Looking_Around.reset().play();
      target.Idle_Looking_Around=1;
    }
    else if (o.crouch && this.a.Crouch_Idle_Loop) {
      const t = Math.min(1, speed / 1.3); target.Crouch_Idle_Loop = 1 - t; target.Crouch_Fwd_Loop = t;
      if (this.a.Crouch_Fwd_Loop) this.a.Crouch_Fwd_Loop.timeScale = Math.max(.5, speed / 1.3);
    }
    else {
      const blend=motionBlend(speed,n=>!!this.a[n],this.motion);
      Object.assign(target,blend.weights);lead=blend.lead;
    }
    // Missing optional state clips fall back to the available locomotion pose rather
    // than zeroing all animation weights. Keep the game mode/action state unchanged.
    if(!Object.keys(this.a).some(n=>target[n]>0)){
      const blend=motionBlend(0,n=>!!this.a[n],this.motion);Object.assign(target,blend.weights);
    }
    if(o.equipProgress!=null&&this.a.Interact&&!act&&!o.carAction&&!o.swimming&&!o.driving&&!this.shot&&o.grounded){
      const p=Math.max(0,Math.min(1,o.equipProgress)),w=Math.sin(Math.PI*p)*.72;
      for(const n of Object.keys(target))target[n]*=1-w;
      target.Interact=w;this.a.Interact.time=p*this.a.Interact.getClip().duration;
    }
    const k = 1 - Math.exp(-dt * 10);
    for (const name of Object.keys(this.a)) this.w[name] += (target[name] - this.w[name]) * (o.carAction?1:k); // scripted curves are already eased; lag puts head through roof
    // Locomotion cycles share one phase so feet stay in step while blending; playback speed follows real speed.
    this.footfall=false;
    if (lead) {
      const scale=this.rig.stockGait?this.rig.root.scale.y:0;
      const measured=Number.isFinite(o.travelled)&&dt>0?o.travelled/dt:speed;
      const advance=dt*gaitCyclesPerSecond(this.canAnchorFeet?Math.min(speed,measured):speed,this.w,this.durations,scale);
      this.footfall=!!(this.rig.stockGait&&this.canAnchorFeet&&measured>.3&&crossedGaitContact(this.phase,advance));
      this.phase=(this.phase+advance)%1;
      for (const n of ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']) if (this.a[n]) { this.a[n].time = this.phase * this.a[n].getClip().duration; this.a[n].timeScale = 0; }
    } else for (const n of ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']) if (this.a[n]) this.a[n].timeScale = 0;
    // One-shots override the base layers while they run, fading in and out.
    let shotW = 0;
    if (this.shot) { this.shotT -= dt; const d = this.shot.getClip().duration; shotW = Math.min(1, Math.max(0, this.shotT / .15), (d - this.shotT + .001) / .08); if (this.shotT <= 0) { this.shot.stop(); this.shot = null; shotW = 0; } else this.shot.setEffectiveWeight(shotW); }
    for (const name of Object.keys(this.a)) this.a[name].setEffectiveWeight(this.w[name] * (1 - shotW));
    // Restore last frame's pre-layer transforms before the mixer. Bones not keyed by
    // a sparse clip otherwise accumulate tiny procedural rotations every frame.
    if(this.layerApplied)for(const [b,q] of this.layerBase)b.quaternion.copy(q);
    for(let i=0;i<this.blinkTargets.length;i++){const t=this.blinkTargets[i];t.mesh.morphTargetInfluences[t.index]=this.blinkBase[i];}
    if(o.carAction&&this.rig.stockGait){
      this.rig.root.position.y=(this.baseY??this.visualRestY)-stockSeatDrop(o.carAction.seat)/(this.rig.root.parent?.getWorldScale(new THREE.Vector3()).y||1);
      this.seatedOffset=true;
    }else if(this.seatedOffset){this.rig.root.position.y=this.baseY??this.visualRestY;this.seatedOffset=false;}
    this.mixer.update(dt);
    for(const [b,q] of this.layerBase)q.copy(b.quaternion);
    for(let i=0;i<this.blinkTargets.length;i++){const t=this.blinkTargets[i];this.blinkBase[i]=t.mesh.morphTargetInfluences[t.index];}
    this.layerApplied=true;
    this.procedural(dt, o, act);
    if(o.carAction?.handle){
      const c=o.carAction;reachArmTo(this.reaching[1],c.handle,c.reach*(1-c.seat));reachArmTo(this.reaching[0],c.handle,c.pull);
    }
  }
  // Foot planting (call after the character is placed): on a slope or a kerb each foot reaches for the
  // ground under it. The hips drop by the lower foot's gap and a two-bone IK (thigh, calf) lifts the other
  // leg, so neither foot floats or sinks. ground(x, z) -> height in world (three.js) coordinates.
  plant(dt, ground, {moving = 0} = {}) {
    const root = this.rig.root; if (!ground || this.legs.length < 2 || !root.parent) return;
    if (this.baseY == null) this.baseY = root.position.y;
    root.position.y = this.baseY; root.updateMatrixWorld(true);
    const R = new THREE.Vector3(); root.getWorldPosition(R); const g0 = ground(R.x, R.z);
    const A = new THREE.Vector3(), gaps = this.legs.map(l => { l.ankle.getWorldPosition(A); const g = ground(A.x, A.z); return Number.isFinite(g) && Number.isFinite(g0) ? Math.max(-.35, Math.min(.35, g - g0)) : 0; });
    // While walking the clip lifts feet itself; plant fully when standing, half when moving.
    const w = Math.max(.35, 1 - Math.min(1, moving / 2.5)), k = 1 - Math.exp(-dt * 12);
    const drop = Math.min(0, ...gaps) * w; this.drop += (drop - this.drop) * k;
    root.position.y = this.baseY + this.drop / (root.parent.getWorldScale(new THREE.Vector3()).y || 1); root.updateMatrixWorld(true);
    this.legs.forEach((l, i) => { this.footOff[i] += (gaps[i] * w - this.footOff[i]) * k; const lift = this.footOff[i] - this.drop; if (Math.abs(lift) > .004) twoBone(l, lift); });
    // Small horizontal stance correction on the planted toe. Capture its
    // world contact while low, release on swing or a grade/position jump;
    // never pull the collider or force a planted foot across a kerb.
    if(this.canAnchorFeet&&moving>.24&&moving<8.1){
      const toe=new THREE.Vector3();
      this.legs.forEach((l,i)=>{
        if(!l.ball){this.footLocks[i]=null;return;}
        l.ball.getWorldPosition(toe);
        const h=ground(toe.x,toe.z),gap=toe.y-h;
        if(!Number.isFinite(h)||gap>.105||gap<-.16){this.footLocks[i]=null;return;}
        let a=this.footLocks[i];
        if(!a){if(gap<.085)this.footLocks[i]={x:toe.x,z:toe.z,h};return;}
        let dx=a.x-toe.x,dz=a.z-toe.z,d=Math.hypot(dx,dz);
        if(d>.28||Math.abs(h-a.h)>.10){this.footLocks[i]=gap<.085?{x:toe.x,z:toe.z,h}:null;return;}
        if(d>.105){const v=.105/d;dx*=v;dz*=v;a.x=toe.x+dx;a.z=toe.z+dz;}
        const w=Math.max(0,Math.min(1,(.105-gap)/.06));
        if(d>.003)twoBone(l,0,dx*w,dz*w);
      });
    }else this.footLocks.fill(null);
    // Soles: the clips hold the ankles a little low and shoe soles add thickness under the body's feet, so
    // the drawn sole can end up below the ground. Lift the whole body by the deepest penetration, measured on
    // a sample of the skinned foot vertices (shoe if worn) in this frame's pose.
    if (!this.soles) this.soles = this.soleSample();
    let pen = 0; const B = new THREE.Vector3();
    this.legs.forEach((l, i) => { const g = ground(l.ankle.getWorldPosition(A).x, A.z), S = this.soles[i]; if (!Number.isFinite(g) || !S) return;
      // Measure the actual heel, toe and lateral sole on their own terrain.
      // The ankle can be over asphalt while a toe is already on a higher curb.
      const low=[], corners=[null,null,null,null];let lo=Infinity;
      for (const j of S.idx) { S.mesh.getVertexPosition(j, B).applyMatrix4(S.mesh.matrixWorld);lo=Math.min(lo,B.y);low.push([B.x,B.y,B.z]); }
      for(const p of low){if(p[1]>lo+.09)continue;for(let j=0;j<4;j++){const axis=j<2?0:2,sign=j%2?1:-1;if(!corners[j]||p[axis]*sign>corners[j][axis]*sign)corners[j]=p;}}
      for(const p of corners.filter(Boolean)){const h=ground(p[0],p[2]);if(Number.isFinite(h))pen=Math.max(pen,h-p[1]);}
      pen = Math.max(pen, g - lo); });
    // Contact takes precedence over smoothing on an upward step. Relax on
    // descent to prevent visible one-frame floor penetration.
    pen = Math.min(pen, .36); this.lift = pen>this.lift?pen:this.lift+(pen-this.lift)*k;
    if (this.lift > .001) { root.position.y += this.lift / (root.parent.getWorldScale(B).y || 1); root.updateMatrixWorld(true); }
  }
  // Per leg: the skinned mesh reaching lowest under that foot (shoes before bare feet) and up to 160 of its
  // vertices carried mostly by the foot or ball bone.
  soleSample() {
    return this.legs.map(l => {
      const bones = new Set([l.ankle, l.ball].filter(Boolean)), P = new THREE.Vector3(); let best = null;
      this.rig.model?.updateMatrixWorld(true);
      this.rig.model?.traverse(m => {
        if (!m.isSkinnedMesh) return; const sk = m.skeleton, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, n = m.geometry.attributes.position.count; if (!si || !sw) return;
        const idx = []; let lo = Infinity;
        for (let i = 0; i < n; i++) { let bj = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bj = si.getComponent(i, c); } }
          if (!bones.has(sk.bones[bj])) continue; idx.push(i); m.getVertexPosition(i, P).applyMatrix4(m.matrixWorld); lo = Math.min(lo, P.y); }
        if (idx.length && (!best || lo < best.lo)) best = {mesh: m, idx, lo};
      });
      if (!best) return null; const step = Math.max(1, Math.ceil(best.idx.length / 160));
      return {mesh: best.mesh, idx: best.idx.filter((_, i) => i % step === 0)};
    });
  }
  // After the clips: turn the head toward a point of interest and lean into turns (small, clamped).
  procedural(dt, o, act) {
    const {head, neck, spine} = this.bones; if (!head || !this.rig.root.parent) return;
    const free = !act && !o.swimming;
    const blink=this.blinkClock.update(dt);
    for(const t of this.blinkTargets)t.mesh.morphTargetInfluences[t.index]=Math.max(t.mesh.morphTargetInfluences[t.index],blink);
    let yaw = 0, pitch = 0;
    if (free && o.look) {
      const p = new THREE.Vector3(); head.getWorldPosition(p);
      const dx = o.look.x - p.x, dz = o.look.z - p.z, d = Math.hypot(dx, dz);
      const bodyYaw = this.rig.root.parent.rotation.y + (this.rig.root.rotation?.y || 0);
      // World yaw of the target in three.js terms, relative to where the body faces (-z local).
      const rel = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - bodyYaw), Math.cos(Math.atan2(-dx, -dz) - bodyYaw));
      if (Math.abs(rel) < 1.9 && d > .3 && d<this.motion.lookAtRadiusM) { yaw = Math.max(-1.1, Math.min(1.1, rel)); pitch = Math.max(-.5, Math.min(.4, Math.atan2(o.look.y - p.y, d))); }
    }
    const k = 1 - Math.exp(-dt * 4);
    this.lookYaw += (yaw - this.lookYaw) * k; this.lookPitch += (pitch - this.lookPitch) * k;
    const leanMax=this.motion.leanDegrees*Math.PI/180;
    const leanT = free && (o.speed || 0) > 1 ? Math.max(-leanMax, Math.min(leanMax, -(o.turnRate || 0) * (o.speed || 0) * .03)) : 0;
    this.lean += (leanT - this.lean) * (1 - Math.exp(-dt * 6));
    const speed=Math.max(0,o.speed||0),accel=dt>0?(speed-this.motionSpeed)/dt:0;this.motionSpeed=speed;
    const pitchT=this.canAnchorFeet?naturalBodyPitch(accel,speed):0;
    this.pitchLean+=(pitchT-this.pitchLean)*(1-Math.exp(-dt*7));
    // Calm: idle and walking (not jogging, fighting, aiming, driving or in a scripted move).
    const calmT = free && !o.carAction && o.equipProgress==null && !o.aiming && !o.driving && !o.sitting && !o.crouch && !this.shot && (o.speed || 0) < 2.2 && this.air < .1 ? 1 : 0;
    this.calm += (calmT - this.calm) * (1 - Math.exp(-dt * 5)); this.breath = (this.breath + dt / 4.2) % 1;
    if (this.calm > .01) {
      const c = this.calm, idle = c * (this.w.Idle_Loop ?? 0);
      for (const [b, rest] of this.fingers) b.quaternion.slerp(rest, .6 * c);
      // Arms in toward the sides (bone-local roll found from the arm's direction, so it suits either side).
      for (const [k, arm] of this.arms.entries()) if (arm) arm.rotateOnAxis(new THREE.Vector3(0, 0, 1), (k ? 1 : -1) * (this.rig.nativeAnatomy?.16:.1) * idle);
      // The library idle stands wide like a boxer; bring the feet in under the hips.
      for (const [k, th] of this.thighs.entries()) if (th) th.rotateOnAxis(new THREE.Vector3(0, 0, 1), (k ? -1 : 1) * (this.rig.nativeAnatomy?.12:.09) * idle);
      const br = Math.sin(this.breath * Math.PI * 2);
      if (this.chest) this.chest.rotateX(-.018 * br * idle);
      for (const [k, cl] of this.clav.entries()) if (cl) cl.rotateOnAxis(new THREE.Vector3(0, 0, 1), (k ? 1 : -1) * .012 * br * idle);
    }
    if (Math.abs(this.lookYaw) + Math.abs(this.lookPitch) + Math.abs(this.lean)+Math.abs(this.pitchLean) < 1e-3) return;
    this.rig.root.parent.updateMatrixWorld(true);
    const up = new THREE.Vector3(0, 1, 0), turn = (bone, axis, angle) => {
      if (!bone?.parent) return;
      const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion()), bw = bone.getWorldQuaternion(new THREE.Quaternion());
      bone.quaternion.copy(pw.invert().multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(bw)));
      bone.updateMatrixWorld(true);
    };
    turn(neck, up, this.lookYaw * .4); turn(head, up, this.lookYaw * .6);
    const fwd = new THREE.Vector3(); this.rig.root.parent.getWorldDirection(fwd); fwd.negate(); // the body faces local -z
    const side = new THREE.Vector3().crossVectors(up, fwd).normalize();
    turn(head, side, -this.lookPitch * .7);
    for(const eye of this.eyes){turn(eye,up,Math.max(-.12,Math.min(.12,this.lookYaw*.13)));turn(eye,side,Math.max(-.08,Math.min(.08,-this.lookPitch*.2)));}
    turn(spine, fwd, this.lean);
    turn(spine,side,this.pitchLean);
  }
}
