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
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {GLTFLoader, SkeletonUtils} from './vendor/three_addons.js?v=5abae64f22';
import {analyseBody, dress, addWardrobeAccessories} from './wardrobe.js?v=5abae64f22';
import {reachArmTo} from './connor.js?v=5abae64f22';
import {castFaceLook} from './cast_face_profiles.js?v=5abae64f22';
import {humanSkinShape,humanSkinMaterial,humanNaturalBodyMaterial,humanEyeMaterial,humanBrows,humanHair,humanBodyTint,humanCollar,humanNeckPatch,humanHairFringe,humanHairMaterial,humanShortGroom,humanBrowFibers,humanEyeShape,humanBeardGroom,humanBaseballCap} from './human_cast.js?v=5abae64f22';
import {castFacePoint, castFaceNormal, nativeBlinkDelta} from './cast_face.js?v=5abae64f22';
import {resolveBones, resolveClips, motionProfile, motionBlend, stockGaitPhase, crossedGaitContact, gaitCyclesPerSecond, naturalBodyPitch, stockSeatDrop, shotEnvelope, PivotFootwork, supportedBlinkTargets, BlinkClock, validateAnimationPack, readPersonalAnimations, connorFacePoint, connorFaceNormal} from './character_rig.js?v=5abae64f22';

let base = null, people = null, characterRegistry = null;
const nativeAssets = new Map(), realisticAssets=new Map(),bodyAssets=new Map(),wardrobeAssets=new Map();
function referenceWardrobeAsset(key){
 if(!wardrobeAssets.has(key)){
  const url=localAsset('./models/cast/wardrobe/wardrobe-'+key+'.glb.gz');
  const promise=(async()=>{const response=await fetch(url);if(!response.ok)throw Error('Reference garment bundle unavailable');
   const bytes=new Uint8Array(await response.arrayBuffer());
   const data=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bytes.buffer;
   return new GLTFLoader().parseAsync(data,new URL('.',url).href);
  })().catch(error=>({error}));wardrobeAssets.set(key,promise);
 }return wardrobeAssets.get(key);
}
function naturalBodyAsset(key){
 if(!bodyAssets.has(key))bodyAssets.set(key,new GLTFLoader().loadAsync(localAsset('./models/cast/human-body-'+key+'.glb').href).catch(error=>({error})));
 return bodyAssets.get(key);
}
function realisticAsset(key){
 if(!realisticAssets.has(key))realisticAssets.set(key,new GLTFLoader().loadAsync(localAsset('./models/cast/human-head-'+key+'.glb').href).catch(error=>({error})));
 return realisticAssets.get(key);
}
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
    if (m.people) try { void nativeAsset('male');void realisticAsset('male');void nativeAsset('female');void realisticAsset('female');void naturalBodyAsset('male');void naturalBodyAsset('female');void referenceWardrobeAsset('male');void referenceWardrobeAsset('female'); people = await loadPeople(m.people, privateAnimationPacks); return true; } catch (e) { console.warn('Character pack failed, trying the mannequin', e); people = null; }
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
  if (people) {const cast=castFaceLook(look);return {...composePerson(cast, {height, shadows}),motion,expressionBaseline:cast.groom?.expression};}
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
      try{
       const human=await realisticAsset(key),rp=[];if(human.error)throw human.error;
       human.scene.traverse(o=>{if(!o.isSkinnedMesh)return;const p=skinSource(o,o.geometry);if(p.boneNames.length!==65||p.boneNames.some(n=>!out[key].bodySrc.boneNames.includes(n)))throw Error('Vitruvian rig mismatch');p.role=o.material.name;p.morphNames={...o.morphTargetDictionary};rp.push(p);});
       if(!['skin','sclera','iris','pupil','mouth','caruncle','neck-projection'].every(name=>rp.some(p=>p.role===name)))throw Error('Incomplete Vitruvian head');
       out[key].realistic=rp;
       try{
        const humanBody=await naturalBodyAsset(key);if(humanBody.error)throw humanBody.error;let bp=null;
        humanBody.scene.traverse(o=>{if(!o.isSkinnedMesh)return;const p=skinSource(o,o.geometry);if(p.boneNames.length!==65||p.boneNames.some(n=>!out[key].bodySrc.boneNames.includes(n)))throw Error('Natural body rig mismatch');p.role='skin';p.ref=refLum(p.material.map,p.geometry,0);bp=p;});
        if(bp)out[key].naturalBody=bp;
        try{
         const bundle=await referenceWardrobeAsset(key);if(bundle.error)throw bundle.error;
         const kits=new Map();
         bundle.scene.traverse(o=>{
          if(!o.isSkinnedMesh)return;const p=skinSource(o,o.geometry),[kit,role]=o.material.name.split(':');
          if(!kit||!['skin','hoodie','jeans','shoe'].includes(role)||p.boneNames.length!==65||p.boneNames.some(n=>!out[key].bodySrc.boneNames.includes(n)))throw Error('Reference wardrobe rig/role mismatch');
          p.role=role;p.ref=refLum(p.material.map,p.geometry,0);if(!kits.has(kit))kits.set(kit,new Map());kits.get(kit).set(role,p);
         });
         for(const [id,kit] of kits)if(!['skin','hoodie','jeans'].every(role=>kit.has(role)))throw Error('Incomplete wardrobe kit '+id);
         if(kits.size)out[key].referenceWardrobe=kits;
        }catch(e){console.warn('Optional reference wardrobe unavailable, preserving original animation-compatible outfit',key,e);}

       }catch(e){console.warn('Optional natural body unavailable; preserving original wardrobe fit',key,e);}
      }catch(e){console.warn('Optional human head unavailable; preserving prior anatomy',key,e);}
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


// Named-head meshes are clipped against one smooth overlap band at the neck.
// Preserve four normalized weights on interpolated edge vertices; all original
// garments, hands, shoes, bone transforms and animation clips remain unchanged.
const cutCache=new WeakMap(),headCache=new WeakMap(),faceCache=new WeakMap();
function skinCut(g,axis,limit,above){
  let cache=cutCache.get(g);if(!cache){cache=new Map();cutCache.set(g,cache);}
  const ck=axis+':'+limit+':'+above;if(cache.has(ck))return cache.get(ck);
  const names=['position','normal','uv','skinIndex','skinWeight'].filter(n=>g.attributes[n]),src=g.attributes,rows={},idx=[],remap=new Map(),edges=new Map(),n=src.position.count;
  for(const k of names)rows[k]=[];
  const value=i=>src.position.getComponent(i,axis),inside=i=>above?value(i)>=limit:value(i)<=limit;
  function row(i){return Object.fromEntries(names.map(k=>[k,Array.from({length:src[k].itemSize},(_,j)=>src[k].getComponent(i,j))]));}
  function append(r){const i=rows.position.length/3;for(const k of names)rows[k].push(...r[k]);return i;}
  function vertex(i){if(!remap.has(i))remap.set(i,append(row(i)));return remap.get(i);}
  function edge(a,b){
    const k=a<b?a+':'+b:b+':'+a;if(edges.has(k))return edges.get(k);
    const A=row(a),B=row(b),t=THREE.MathUtils.clamp((limit-value(a))/(value(b)-value(a)),0,1),r={};
    for(const n of names)if(n!=='skinIndex'&&n!=='skinWeight')r[n]=A[n].map((x,j)=>x+(B[n][j]-x)*t);
    if(r.normal){const q=new THREE.Vector3(...r.normal).normalize();r.normal=q.toArray();}
    r.position[axis]=limit;
    if(A.skinIndex){const w=new Map();for(const [q,f] of [[A,1-t],[B,t]])for(let j=0;j<4;j++){const i=q.skinIndex[j];w.set(i,(w.get(i)||0)+q.skinWeight[j]*f);}const top=[...w.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);while(top.length<4)top.push([0,0]);const total=top.reduce((s,p)=>s+p[1],0)||1;r.skinIndex=top.map(p=>p[0]);r.skinWeight=top.map(p=>p[1]/total);}
    const i=append(r);edges.set(k,i);return i;
  }
  const count=g.index?.count??n,at=i=>g.index?g.index.getX(i):i;
  for(let i=0;i<count;i+=3){const tri=[at(i),at(i+1),at(i+2)],poly=[];for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];if(inside(a))poly.push(vertex(a));if(inside(a)!==inside(b))poly.push(edge(a,b));}for(let k=1;k+1<poly.length;k++)idx.push(poly[0],poly[k],poly[k+1]);}
  const h=new THREE.BufferGeometry();for(const k of names){const data=k==='skinIndex'?new Uint16Array(rows[k]):new Float32Array(rows[k]);h.setAttribute(k,new THREE.BufferAttribute(data,src[k].itemSize));}h.setIndex(idx);h.computeBoundingBox();h.computeBoundingSphere();cache.set(ck,h);return h;
}
function neckSection(g,y){
 const p=g.attributes.position,idx=g.index,pts=[],v=i=>new THREE.Vector3().fromBufferAttribute(p,i);
 for(let i=0;i<(idx?.count??p.count);i+=3){const a=[v(idx?idx.getX(i):i),v(idx?idx.getX(i+1):i+1),v(idx?idx.getX(i+2):i+2)];if(a.some(v=>Math.abs(v.x)>.18))continue;for(let k=0;k<3;k++){const u=a[k],v=a[(k+1)%3];if((u.y-y)*(v.y-y)<0)pts.push(u.clone().lerp(v,(y-u.y)/(v.y-u.y)));}}
 if(!pts.length)return null;const b=new THREE.Box3().setFromPoints(pts),c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3());return {z:c.z,rx:s.x*.5,rz:s.z*.5};
}
function nativeHeadSource(s,sex){
  if(headCache.has(s))return headCache.get(s);
  const source=s.realistic?.find(p=>p.role==='skin')||s.native.find(p=>p.role==='skin'),lower=s.realistic?(sex==='female'?1.517:1.554):(sex==='female'?1.490:1.516);
  const native=neckSection(source.geometry,lower),old=neckSection(s.bodySrc.geometry,lower);
  if(!native||!old||!native.rx||!native.rz)return null;
  const h=s.realistic?source.geometry:skinCut(source.geometry,1,lower,true);
  const result={...source,geometry:h,neckCut:lower+.006,neckLower:lower,neckNative:native,neckOld:old};headCache.set(s,result);return result;
}
const oldNeckCache=new WeakMap();
function trimmedOldBody(body,head,baseBody){
 let cached=oldNeckCache.get(body);if(cached)return cached;
 const h=body.clone(),p=h.attributes.position,normal=h.attributes.normal,native=head.neckNative,lo=head.neckLower,old=neckSection(baseBody||body,lo)||head.neckOld;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<lo-.065||y>head.neckCut+.025||Math.abs(x)>.19)continue;
  let t=THREE.MathUtils.clamp((y-(lo-.065))/.065,0,1);t=t*t*(3-2*t);
  p.setXYZ(i,x*(1+t*(native.rx/old.rx*.985-1)),y,z+t*((z-old.z)*(native.rz/old.rz*.985-1)+native.z-old.z));
 }
 cached=skinCut(h,1,head.neckCut,false);
 const tmp=cached.clone();tmp.computeVertexNormals();const cn=cached.attributes.normal,cp=cached.attributes.position;
 for(let i=0;i<cp.count;i++){const y=cp.getY(i);if(y<lo-.065)continue;const t=THREE.MathUtils.clamp((y-(lo-.065))/.04,0,1),n=new THREE.Vector3().fromBufferAttribute(cn,i).lerp(new THREE.Vector3().fromBufferAttribute(tmp.attributes.normal,i),t).normalize();cn.setXYZ(i,...n.toArray());}
 tmp.dispose();h.dispose();cached.computeBoundingSphere();oldNeckCache.set(body,cached);return cached;
}
function shapedPart(src,look,sex){
  if(!look.shape||!['skin','hair','brows','beard'].includes(src.role))return src;
  let cache=faceCache.get(src.geometry);if(!cache){cache=new Map();faceCache.set(src.geometry,cache);}
  const key=look.characterId+':'+String(look.beard);if(cache.has(key))return cache.get(key);
  let g=src.geometry.clone(),p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=castFacePoint(src.role,x,y,z,sex,look.shape);if(q[0]===x&&q[1]===y&&q[2]===z)continue;p.setXYZ(i,...q);if(n)n.setXYZ(i,...castFaceNormal(src.role,x,y,z,n.getX(i),n.getY(i),n.getZ(i),sex,look.shape));}
  // A mustache is a small subset of the existing generic CC0 beard surface;
  // stubble is instead shaded on the skin, never a large chin shell.
  if(src.role==='beard'&&look.beard==='mustache'){
    g=skinCut(skinCut(skinCut(skinCut(skinCut(g,1,1.626,true),1,1.668,false),0,-.042,true),0,.042,false),2,.073,true);
  }
  if(src.role==='skin'){
    const pos=g.attributes.position,d=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++)d.set(nativeBlinkDelta(pos.getX(i),pos.getY(i),pos.getZ(i),sex),i*3);
    const blink=new THREE.BufferAttribute(d,3);blink.name='blink';g.morphTargetsRelative=true;g.morphAttributes.position=[blink];
  }
  g.computeBoundingBox();g.computeBoundingSphere();const result={...src,geometry:g};cache.set(key,result);return result;
}
function namedSkinPart(src,look,sex){
 const m=new THREE.MeshStandardMaterial({map:src.material.map,normalMap:src.material.normalMap||null,roughness:.69,roughnessMap:src.material.roughnessMap||null,metalness:0,side:src.material.side});
 m.userData.person='skin';const mode=look.beard===true?1:look.beard==='mustache'?2:look.beard==='stubble'?3:0;const u={rocSkinChroma:{value:look.hybridBody?0:.79},rocHybridTone:{value:look.hybridBody||look.hybridHead?1:0},rocSkinTint:{value:new THREE.Color(look.skin)},rocSkinRef:{value:Math.max(src.ref||.3,.001)},rocBeardMode:{value:mode},rocBeardTint:{value:new THREE.Color(look.beardColor??look.hair)},rocEyeY:{value:sex==='female'?1.656:1.69857}};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rocSkinRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nrocSkinRest=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 rocSkinRest; uniform vec3 rocSkinTint,rocBeardTint; uniform float rocSkinRef,rocBeardMode,rocEyeY,rocSkinChroma,rocHybridTone;').replace('#include <map_fragment>',`#ifdef USE_MAP
  vec4 tc=texture2D(map,vMapUv);float l=dot(tc.rgb,vec3(.2126,.7152,.0722));vec3 chroma=tc.rgb/max(l,.007);
  vec3 localColor=clamp(chroma/vec3(1.43,.92,.66),vec3(.40),vec3(1.7));
  float neckTone=mix(1.,smoothstep(-.185,-.115,rocSkinRest.y-rocEyeY),rocHybridTone);
  diffuseColor.rgb*=rocSkinTint*mix(vec3(1.),localColor,rocSkinChroma*neckTone)*mix(1.,clamp(pow(l/rocSkinRef,.78),.19,1.43),neckTone);
  #endif
  float dy=rocSkinRest.y-rocEyeY,ax=abs(rocSkinRest.x),z=rocSkinRest.z;
  // Visual beard colour on the anatomically continuous chin/cheek skin. No
  // disconnected shell or exaggerated under-chin geometry. Alpha is soft.
  float coverage=0.;
  if(rocBeardMode>.5){
   float front=smoothstep(-.021,.048,z),foot=smoothstep(-.139,-.118,dy),
     cheekTop=-.071+.039*smoothstep(.022,.065,ax),
     jaw=foot*(1.-smoothstep(cheekTop-.010,cheekTop+.012,dy))*front*(1.-smoothstep(.073,.093,ax));
   float mouthHole=(1.-smoothstep(.026,.036,ax))*smoothstep(-.091,-.081,dy)*(1.-smoothstep(-.068,-.060,dy))*smoothstep(.067,.089,z);
   float mustache=smoothstep(.002,.008,ax)*(1.-smoothstep(.032,.044,ax))*smoothstep(-.069,-.065,dy+.006*ax/.04)*(1.-smoothstep(-.056,-.051,dy+.006*ax/.04))*smoothstep(.067,.088,z);
   float sideburn=smoothstep(.049,.064,ax)*(1.-smoothstep(.082,.095,ax))*smoothstep(-.087,-.044,dy)*(1.-smoothstep(-.016,.012,dy))*smoothstep(-.029,.025,z);
   float hash=fract(sin(dot(floor(rocSkinRest*vec3(1350.,680.,1350.)),vec3(12.9898,78.233,36.43)))*43758.5453);
   float grain=.72+.28*hash;
   if(rocBeardMode<1.5)coverage=.88*max(jaw*(1.-mouthHole),max(mustache,sideburn))*grain;
   else if(rocBeardMode<2.5)coverage=.90*mustache*grain;
   else coverage=.34*max(jaw*(1.-mouthHole),mustache)*grain;
   diffuseColor.rgb=mix(diffuseColor.rgb,rocBeardTint*(.62+.8*hash),coverage);
  }`);};
 m.customProgramCacheKey=()=> 'roc-native-cast-skin-v1';return m;
}
function castHairMaterial(src,look,role){
 const m=src.material.clone();m.color.setHex(0xffffff);m.roughness=role==='brows'?.88:.77;m.metalness=0;m.userData.person='hair';const c=new THREE.Color(look.hair);
 if(role==='brows'&&c.getHex()>0x806040)c.multiplyScalar(.65);
 const u={rocHairTint:{value:c},rocHairRef:{value:Math.max(src.ref||.02,.001)}};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 rocHairTint; uniform float rocHairRef;').replace('#include <map_fragment>',`#ifdef USE_MAP
 vec4 hair=texture2D(map,vMapUv);float l=dot(hair.rgb,vec3(.2126,.7152,.0722));
 diffuseColor*=vec4(rocHairTint*clamp(pow(max(l,.0001)/rocHairRef,.76),.18,1.85),hair.a);
 #endif`);};m.customProgramCacheKey=()=> 'roc-native-cast-hair-v1';return m;
}
function castEyeMaterial(src,look){
 const m=eyeMaterial(src.material,look.iris??0x554331);m.color.setHex(0xece7df);m.roughness=.25;m.customProgramCacheKey=()=> 'roc-native-cast-eye-v1';return m;
}
function addHumanNeck(s,model,bones,look,sex,body,shadows){
 const head=nativeHeadSource(s,sex),projection=s.realistic?.find(p=>p.role==='neck-projection');
 if(!head||!projection)return;
 // Only the visible throat and collar opening, not the hands or shoulders.
 let g=skinCut(skinCut(skinCut(body,0,-.145,true),0,.145,false),1,head.neckLower-.155,true);
 if(!g.index?.count)return;
 const p=humanNeckPatch(g,projection,head,look,sex),mat=humanSkinMaterial(p,{...look,beard:false},sex);mat.normalScale.set(.12,.12);mat.normalMap=null;
 const mesh=rebind(p,bones,mat,shadows);mesh.name='native_skin_neck';model.add(mesh);
}
function addHumanHead(s,model,bones,look,sex,shadows,prefix='native_'){
 const base=s.realistic.find(p=>p.role==='skin'),skin=humanSkinShape(base,look);
 for(const source of s.realistic){
  if(source.role==='neck-projection')continue;
  const p=source.role==='skin'?skin:humanEyeShape(source,look),mat=source.role==='skin'?humanSkinMaterial(p,look,sex):humanEyeMaterial(p,look);
  const mesh=rebind(p,bones,mat,shadows&&source.role==='skin');mesh.name=prefix+source.role;model.add(mesh);
 }
 const brows=humanBrows(skin,look,sex,s.native.find(p=>p.role==='brows')),bm=rebind(brows,bones,brows.material,false);bm.name=prefix+'brows';model.add(bm);
 const fibers=humanBrowFibers(skin,look,sex),fm=rebind(fibers,bones,fibers.material.clone(),false);fm.name=prefix+'brow_hairs';model.add(fm);
 const beard=humanBeardGroom(skin,look,sex);if(beard){const b=rebind(beard,bones,beard.material.clone(),false);b.name=prefix+'facial_hair';model.add(b);}

 if(look.referenceCap){const cap=humanBaseballCap(skin,look);if(cap){const mat=cap.material.clone();mat.onBeforeCompile=cap.material.onBeforeCompile;mat.customProgramCacheKey=cap.material.customProgramCacheKey;const c=rebind(cap,bones,mat,shadows);c.name=prefix+'cap';model.add(c);}}

 if(!look.outfit?.hat){
  const groom=sex==='male'?humanShortGroom(skin,look):null;
  if(groom){const m=rebind(groom,bones,groom.material.clone(),shadows);m.material.onBeforeCompile=groom.material.onBeforeCompile;m.material.customProgramCacheKey=groom.material.customProgramCacheKey;m.name=prefix+'hair';model.add(m);}
  else{
  // Retain the better proven native groom silhouette; the decimated
  // experimental large cards failed visual inspection and are not shipped.
  const old=s.native.find(p=>p.role==='hair'),p=humanHair(shapedPart(old,look,sex),skin,look,sex),mat=castHairMaterial(p,look,'hair');humanHairMaterial(mat,look);
  const hm=rebind(p,bones,mat,shadows);hm.name=prefix+'hair';model.add(hm);
  const fringe=humanHairFringe(p,skin,look,sex);if(fringe){const f=rebind(fringe,bones,fringe.material,false);f.name=prefix+'hairline';model.add(f);}
  }
 }
 return skin;
}
function addCastHead(s,model,bones,look,sex,shadows){
 const head=nativeHeadSource(s,sex);if(!head)return null;
 if(s.realistic){addHumanHead(s,model,bones,look,sex,shadows,'native_cast_');return head;}
 const sourceList=[head,...s.native.filter(p=>['eyes','brows','hair','beard'].includes(p.role))];
 for(const source of sourceList){
   const role=source.role;if(role==='beard')continue;
   if(role==='hair'&&look.outfit?.hat)continue;
   const p=shapedPart(source,look,sex);if(!p.geometry.index?.count)continue;
   const mat=role==='skin'?namedSkinPart(p,{...look,hybridHead:true},sex):role==='eyes'?castEyeMaterial(p,look):castHairMaterial(p,look,role);
   const mesh=rebind(p,bones,mat,shadows&&role!=='brows');mesh.name='native_cast_'+role;model.add(mesh);
 }
 return head;
}

function referenceWardrobeMaterial(part,look,role){
 const material=tinted(part.material,look[role]??0x353334,0,part.ref,'cloth');
 const old=material.onBeforeCompile,pattern=look.garmentPattern;material.roughness=role==='shoe'?.77:look.garmentKit==='puffer'&&role==='hoodie'?.63:.84;
 material.onBeforeCompile=s=>{
  old?.(s);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 referenceRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nreferenceRest=position;');
  s.uniforms.referenceTint={value:new THREE.Color(look[role]??0x353334)};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 referenceRest;uniform vec3 referenceTint;');
  let extra='';
  if(look.garmentKit==='suit'&&role==='hoodie')extra=`#ifdef USE_MAP
   vec3 shirt=texture2D(map,vMapUv).rgb;float v=dot(shirt,vec3(.2126,.7152,.0722));diffuseColor.rgb=mix(diffuseColor.rgb,shirt,smoothstep(.15,.60,v)*.92);
   #endif`;
  if(pattern==='shirt-print'&&role==='hoodie')extra+=`#ifdef USE_MAP
   diffuseColor.rgb=mix(diffuseColor.rgb,referenceTint,.80);
   vec2 uv=vMapUv*vec2(12.,15.),cell=floor(uv),r=fract(uv)-.5;
   float seed=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
   float a=seed*2.4-.9;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*r;
   float line=(1.-smoothstep(.035,.065,abs(q.y)))*(1.-smoothstep(.22,.29,abs(q.x)));
   float dotMark=(1.-smoothstep(.045,.080,length(q-vec2(.18,.135))));
   diffuseColor.rgb*=1.-max(line,dotMark)*(.60+seed*.19);
   #endif`;
  if(role==='hoodie'&&['wes','lena'].includes(look.characterId))extra+='diffuseColor.rgb=mix(diffuseColor.rgb,referenceTint,.76);';
  if(pattern==='shorts-print'&&role==='jeans')extra+=`#ifdef USE_MAP
   vec2 c=fract(vMapUv*vec2(11.,16.))-.5;float p=sin(vMapUv.x*57.+vMapUv.y*42.);float little=(1.-smoothstep(.12,.20,length(c-vec2(p*.18,0))));diffuseColor.rgb*=.92+little*.27;
   #endif`;
  if(pattern==='contrast'&&role==='hoodie')extra+=`float border=smoothstep(1.19,1.207,referenceRest.y);diffuseColor.rgb*=mix(vec3(.13,.14,.15),vec3(1.),border);`;
  if(extra)s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+extra);
 };
 material.customProgramCacheKey=()=> 'roc-reference-wardrobe-0:'+look.garmentKit+':'+role+':'+(pattern??'');return material;
}
function composeReferenceWardrobe(s,model,bones,look,sex,height,shadows){
 const kit=s.referenceWardrobe?.get(look.garmentKit),head=nativeHeadSource(s,sex);
 if(!kit||!head||!s.realistic)return null;
 const old=[];model.traverse(o=>{if(o.isSkinnedMesh)old.push(o);});for(const o of old)o.removeFromParent();
 const cloth={};
 for(const role of ['hoodie','jeans','shoe','skin']){
  const source=kit.get(role)||(role==='shoe'?s.native.find(p=>p.role==='shoe'):null);if(!source)continue;
  const p=role==='skin'?{...source,geometry:trimmedOldBody(source.geometry,head,s.naturalBody?.geometry||s.bodySrc.geometry)}:source;
  const material=role==='skin'?humanNaturalBodyMaterial(p,look,sex,s.naturalBody?.material):referenceWardrobeMaterial(p,look,role);
  const mesh=rebind(p,bones,material,shadows);mesh.name=role==='skin'?'reference_body_skin':role==='shoe'?'native_shoe':'reference_'+role;
  model.add(mesh);if(role==='skin')addHumanNeck(s,model,bones,look,sex,p.geometry,shadows);else cloth[role]=material;
 }
 addHumanHead(s,model,bones,{...look,referenceCap:look.characterId==='brick'},sex,shadows,'native_cast_');
 const A=s.wardrobe,eyes=s.native.find(p=>p.role==='eyes');if(A)addWardrobeAccessories(model,bones,A,look,eyes,{suppressHat:look.characterId==='brick'});
 model.rotation.y=Math.PI;const root=new THREE.Group();root.add(model);root.scale.setScalar(height/s.height);
 if(look.build==='stocky'||look.bodyVariant==='broad')model.scale.multiply(new THREE.Vector3(1.045,1,1.055));
 else if(look.bodyVariant==='slim')model.scale.multiply(new THREE.Vector3(.97,1,.965));
 return {root,model,mixer:new THREE.AnimationMixer(model),skinned:true,nativeFace:true,realisticFace:true,naturalBody:true,referenceWardrobe:true,clips:s.clips,stockGait:s.stockGait,
 setWardrobeColors(palette){if(!palette||!['hoodie','jeans','shoe'].every(k=>Number.isInteger(palette[k])))return false;for(const [k,m] of Object.entries(cloth))m.userData.setPersonTint(palette[k]);return true;},
 wardrobeColors:()=>Object.fromEntries(Object.entries(cloth).map(([k,m])=>[k,m.userData.personTint()]))};
}

function composePerson(look, {height, shadows}) {
  const s = look.female ? people.female : people.male;
  const model = SkeletonUtils.clone(s.outfit), bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name] = o; });
  if(look.garmentKit&&s.referenceWardrobe&&s.realistic){const reference=composeReferenceWardrobe(s,model,bones,look,look.female?'female':'male',height,shadows);if(reference)return reference;}
  // Native models remain limited to matching casual outfits; specialist clothing,
  // shorts, hats and other accessories retain the existing wardrobe pipeline.
  // A 30k-triangle template is used for the player and a small subset of
  // suitable named actors, never unbounded generic traffic.
  const nativeEligible=!!s.native&&(look.characterId==='connor'||
    (look.female&&['lena','rae'].includes(look.characterId)&&!look.outfit?.hat));
  if(nativeEligible){
    const old=[];model.traverse(o=>{if(o.isSkinnedMesh)old.push(o);});for(const o of old)o.removeFromParent();
    const colors={hoodie:look.hoodie,jeans:look.jeans,shoe:look.shoe,skin:look.skin,hair:look.hair,brows:look.hair,beard:look.hair};
    const cloth={},personal=look.characterId==='connor'&&!look.female,sex=look.female?'female':'male',real=!!(s.realistic&&look.shape&&nativeHeadSource(s,sex));
    for(const source of s.native){
      const role=source.role;if(role==='beard'&&(personal||!look.beard))continue;if(role==='beard'&&look.shape)continue;
      if(real&&['eyes','brows','hair'].includes(role))continue;
      const p=real&&role==='skin'?{...source,geometry:trimmedOldBody(source.geometry,nativeHeadSource(s,sex),source.geometry)}:look.shape?shapedPart(source,look,sex):personal?connorNativePart(source):source;
      let material;
      if(look.shape&&role==='eyes')material=castEyeMaterial(p,look);
      else if(look.shape&&['hair','brows','beard'].includes(role))material=castHairMaterial(p,look,role);
      else if(look.shape&&role==='skin')material=real?humanNaturalBodyMaterial(p,look,sex,s.naturalBody?.material):namedSkinPart(p,look,sex);
      else if(role==='eyes')material=eyeMaterial(p.material,look.iris);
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
      const mesh=rebind(p,bones,material,shadows&&role!=='brows');mesh.name=real&&role==='skin'?'native_body_skin':'native_'+role;model.add(mesh);if(real&&role==='skin')addHumanNeck(s,model,bones,look,sex,p.geometry,shadows);
    }
    if(real)addHumanHead(s,model,bones,look,sex,shadows);
    model.rotation.y=Math.PI;
    const root=new THREE.Group();root.add(model);root.scale.setScalar(height/s.height);
    if(look.build==='stocky')model.scale.multiply(new THREE.Vector3(1.025,1,1.04));
    return {root,model,mixer:new THREE.AnimationMixer(model),skinned:true,nativeAnatomy:true,realisticFace:real,clips:s.clips,stockGait:s.stockGait,
      setWardrobeColors(palette){if(!palette||!['hoodie','jeans','shoe'].every(k=>Number.isInteger(palette[k])))return false;
        for(const [key,mat] of Object.entries(cloth))mat.userData.setPersonTint(palette[key]);return true;},
      wardrobeColors:()=>Object.fromEntries(Object.entries(cloth).map(([key,mat])=>[key,mat.userData.personTint()]))};
  }
  // Our own clothes (wardrobe.js) when the body could be analysed; otherwise the pack's outfit, recoloured.
  const own = s.wardrobe && look.outfit !== false;
  const sex=look.female?'female':'male',hybrid=!!(own&&s.native&&look.shape&&nativeHeadSource(s,sex));
  let wardrobe=s.wardrobe;
  if(hybrid&&look.bodyVariant){
   const type=s.naturalBody?'natural-'+look.bodyVariant:look.bodyVariant;
   s.castWardrobes??=new Map();if(!s.castWardrobes.has(type))s.castWardrobes.set(type,analyseBody(s.naturalBody||s.bodySrc,type));wardrobe=s.castWardrobes.get(type);
  }
  const packMeshes = [],clothTints={hoodie:[],jeans:[],shoe:[]};let wardrobeControls=null; model.traverse(o => { if (o.isSkinnedMesh) packMeshes.push(o); });
  if (own) for (const o of packMeshes) o.parent.remove(o);
  else for (const o of packMeshes) {
    o.castShadow = shadows; o.receiveShadow = true; o.frustumCulled = false;
    const src = s.dress.find(d => d.name === o.name && d.material.name === o.material.name), t = src?.userData.tint;
    o.material = t ? tinted(o.material, look[t.use] ?? 0x1d1d1f, t.mode, t.ref) : Object.assign(o.material.clone(), {metalness: 0});
    if(clothTints[t?.use])clothTints[t.use].push(o.material);
  }
  const skinPart = hybrid&&s.naturalBody?s.naturalBody:s.parts.find(p => p.role === 'skin');
  if (own) {
    const d = dress(model, bones, wardrobe, look, rebind, shadows, hybrid?s.native.find(p=>p.role==='eyes'):s.parts.find(p => p.role === 'eyes'));
    wardrobeControls={setWardrobeColors:d.setWardrobeColors,wardrobeColors:d.wardrobeColors};
    // Anatomical body fits the same CC0 native footwear mesh: no foot-shaped
    // 'toe boots'. Keep original body-under coverage and wardrobe color API.
    if(hybrid&&s.naturalBody&&look.bodyVariant){
      const shoes=s.native.find(p=>p.role==='shoe');
      if(shoes&&d.meshes?.[2]){
        const material=tinted(shoes.material,look.shoe??0x38291f,0,shoes.ref,'cloth'),mesh=rebind(shoes,bones,material,shadows);
        mesh.name='native_shoe';d.meshes[2].removeFromParent();model.add(mesh);
        wardrobeControls={setWardrobeColors(palette){if(!d.setWardrobeColors(palette))return false;material.userData.setPersonTint(palette.shoe);return true;},wardrobeColors:d.wardrobeColors};
      }
    }
    const body=hybrid?trimmedOldBody(d.body,nativeHeadSource(s,sex),wardrobe.src.geometry):d.body;
    model.add(rebind({...wardrobe.src, geometry: body}, bones, hybrid?(s.naturalBody?humanNaturalBodyMaterial({...wardrobe.src,ref:skinPart.ref},look,sex,s.naturalBody.material):namedSkinPart({...wardrobe.src,ref:skinPart.ref},{...look,skin:s.realistic?humanBodyTint(look):look.skin,beard:false,hybridBody:true},sex)):tinted(skinPart.material, look.skin, 0, skinPart.ref, 'skin'), shadows));
    if(hybrid&&s.realistic)addHumanNeck(s,model,bones,look,sex,body,shadows);
  }
  if(hybrid){const head=addCastHead(s,model,bones,look,sex,shadows);if(s.realistic&&head&&!s.naturalBody){const c=humanCollar(head,look,sex);if(c){const mesh=rebind(c,bones,c.material,false);mesh.name='human_collar';model.add(mesh);}}}
  else for (const p of s.parts) if (!(own && p.role === 'skin')) model.add(rebind(p, bones, p.role === 'skin' ? tinted(p.material, look.skin, 0, p.ref, 'skin') : p.role === 'brows' ? tinted(p.material, look.hair, 0, p.ref, 'hair') : eyeMaterial(p.material, look.iris), shadows && p.role === 'skin'));
  const styles = look.female ? HAIR.female : HAIR.male;
  const style = own && look.outfit?.hat ? (look.female ? 'Hair_BuzzedFemale' : 'Hair_Buzzed') : people.hair[look.hairStyle] ? look.hairStyle : styles[0];
  const hairMat = new THREE.MeshStandardMaterial({color: look.hair, roughness: .62, metalness: 0, side: THREE.DoubleSide}); hairMat.userData.person = 'hair';
  if(!hybrid)for (const h of [style, ...(look.beard===true && !look.female ? ['Hair_Beard'] : [])]) for (const p of people.hair[h] || []) model.add(rebind(p, bones, hairMat, shadows));
  model.rotation.y = Math.PI; // glTF faces +z; the game's characters face local -z
  const root = new THREE.Group(); root.add(model); root.scale.setScalar(height / s.height);
  if (look.build === 'stocky') model.scale.multiply(new THREE.Vector3(1.09, 1, 1.14));
  if(!own&&Object.values(clothTints).every(a=>a.length))wardrobeControls={
    setWardrobeColors(palette){if(!palette||![palette.hoodie,palette.jeans,palette.shoe].every(Number.isInteger))return false;
      for(const [part,materials] of Object.entries(clothTints))for(const mat of materials)mat.userData.setPersonTint(palette[part]);return true;},
    wardrobeColors:()=>Object.fromEntries(Object.entries(clothTints).map(([part,materials])=>[part,materials[0].userData.personTint()]))
  };
  return {root,model,mixer:new THREE.AnimationMixer(model),skinned:true,nativeFace:hybrid,realisticFace:!!(hybrid&&s.realistic),naturalBody:!!(hybrid&&s.naturalBody&&look.bodyVariant),clips:s.clips,stockGait:s.stockGait,...(wardrobeControls||{})};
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
    for (const name of [...LOCO, 'Jump_Loop', 'Swim_Fwd_Loop', 'Swim_Idle_Loop', 'Pistol_Aim_Neutral', 'Driving_Loop', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Death01', 'Idle_Talking_Loop', 'Idle_Looking_Around', 'Interact']) {
      const clip = rig.clips[name]; if (!clip) continue;
      const act = this.mixer.clipAction(clip); act.play(); act.setEffectiveWeight(0); this.a[name] = act;
    }
    // Sample selected native transitions under authored game state progress,
    // on separate AnimationActions so gameplay one-shots never share them.
    for(const name of ['Sitting_Enter','Sitting_Exit','PickUp_Table','Fixing_Kneeling','Jump_Start','Jump_Land']){
      const c=rig.clips[name];if(!c)continue;const clip=new THREE.AnimationClip('Sample_'+name,c.duration,c.tracks);
      const a=this.mixer.clipAction(clip);a.play();a.setEffectiveWeight(0);a.timeScale=0;this.a['Sample_'+name]=a;
    }
    this.once = {};
    for (const name of ['Jump_Start', 'Jump_Land', 'Hit_Chest','Hit_Head', 'Roll', 'Punch_Jab', 'Punch_Cross']) {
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
    this.expressionTargets=[];rig.model?.traverse(m=>{if(m.isSkinnedMesh&&m.morphTargetDictionary?.socialSmile!==undefined)this.expressionTargets.push({m,smile:m.morphTargetDictionary.socialSmile,concern:m.morphTargetDictionary.concern});});
    this.expression={smile:0,concern:0,time:seed*.013};
    this.fingers=[];rig.model?.traverse(o=>{if(o.isBone && /^(index|middle|ring|pinky)_0[123]_[lr]$|^thumb_0[23]_[lr]$/.test(o.name))this.fingers.push([o,o.quaternion.clone()]);});
    this.arms=[b.leftArm,b.rightArm];
    this.reaching=['left','right'].map(k=>({upper:b[k+'Arm'],fore:b[k+'Forearm'],hand:b[k+'Hand']}));
    this.chest=b.chest;this.thighs=[b.leftThigh,b.rightThigh];this.clav=[b.leftClavicle,b.rightClavicle];
    this.calm=1;this.breath=(seed*.61)%1;
    this.legs=['left','right'].map(k=>({hip:b[k+'Thigh'],knee:b[k+'Calf'],ankle:b[k+'Foot'],ball:b[k+'Toe']})).filter(l=>l.hip&&l.knee&&l.ankle);
    const layerBones=[...Object.values(this.bones),...this.eyes,this.chest,...this.arms,...this.thighs,...this.clav,...this.fingers.map(([b])=>b),...this.legs.flatMap(l=>[l.hip,l.knee,l.ankle]),...this.reaching.flatMap(l=>[l.upper,l.fore,l.hand])];
    this.layerBase=[...new Set(layerBones.filter(Boolean))].map(b=>[b,b.quaternion.clone()]);
    this.layerApplied=false;
    this.cords=[];rig.model?.traverse(o=>{if(o.userData?.rocLooseCord)this.cords.push([o,o.rotation.clone(),o.userData.rocLooseCord]);});
    this.cordX=0;this.cordZ=0;this.cordSpeed=0;
    this.blinkBase=this.blinkTargets.map(t=>t.mesh.morphTargetInfluences[t.index]);
    this.drop = 0; this.footOff = [0, 0]; this.lift = 0; this.soles = null; this.footLocks=[null,null]; this.motionSpeed=0; this.pitchLean=0; this.canAnchorFeet=false; this.seatedOffset=false;this.visualRestY=rig.root.position.y;
    this.durations=Object.fromEntries(LOCO.filter(n=>this.a[n]).map(n=>[n,this.a[n].getClip().duration]));
    this.lookYaw = 0; this.lookPitch = 0; this.lean = 0; this.wasAction = null;
    this.idleClock=0;this.phase = (seed * .37) % 1; this.air = 0; this.wasGrounded = true; this.minVz = 0; this.shot = null; this.shotT = 0; this.shotDuration=0;this.shotElapsed=0;this.shotWeight=0;this.fadingShot=null;this.pivot=new PivotFootwork();this.turnRate=0;this.wasBlocked = false;
    this.a.Idle_Loop?.setEffectiveWeight(1);
  }
  setCharacterId(id){
    if(!id||id===this.characterId)return;
    this.characterId=id;
    this.motion=motionProfile(characterRegistry,{characterId:id});
    this.blinkClock=new BlinkClock(this.seed,this.motion.blinkSeconds);
  }
  stopShots(){
    this.shot?.stop();this.fadingShot?.act.stop();this.shot=null;this.fadingShot=null;this.shotWeight=0;this.shotT=0;
  }
  play(name,dur){
    const act=this.once[name];if(!act)return;
    // Rapid retrigger of an identical clip must not leave a second binding.
    if(this.shot===act&&this.shotElapsed<.10)return;
    this.fadingShot?.act.stop();this.fadingShot=null;
    if(this.shot&&this.shot!==act&&this.shotWeight>.0001)this.fadingShot={act:this.shot,weight:this.shotWeight,t:0};
    else this.shot?.stop();
    act.reset().play();act.timeScale=0;act.setEffectiveWeight(0);
    this.shot=act;this.shotDuration=Math.max(.10,Math.min(8,Number.isFinite(dur)?dur:act.getClip().duration));
    this.shotT=this.shotDuration;this.shotElapsed=0;this.shotWeight=0;
  }
  sample(name,p,target,w){
    const a=this.a['Sample_'+name];if(!a||!(w>0))return;
    w=Math.min(1,Math.max(0,w));for(const n of Object.keys(target))target[n]*=1-w;
    target['Sample_'+name]=w;a.time=Math.min(1,Math.max(0,p))*a.getClip().duration;
  }
  update(dt, o) {
    const speed = Math.max(0, o.speed || 0), target = Object.fromEntries(Object.keys(this.a).map(k => [k, 0]));
    // Air: jump start on take-off, loop while airborne, landing absorb scaled by the fall speed.
    if (!o.grounded && !o.swimming) { this.air += dt; this.minVz = Math.min(this.minVz, o.vz || 0); if (this.wasGrounded && (o.vz || 0) > 1.5) this.play('Jump_Start', .35); }
    else { if (!this.wasGrounded && this.air > .16 && this.minVz < -2.25) this.play('Jump_Land', Math.min(.68, .20 + -this.minVz * .05)); this.air = 0; this.minVz = 0; }
    this.wasGrounded = o.grounded || o.swimming;
    if (o.blocked && !this.wasBlocked && speed > 3) this.play('Hit_Chest', .45);
    this.wasBlocked = !!o.blocked;
    // Scripted moves from locomotion.js: knockdown (fall pose, held), get-up (blend back), stagger, vault, climb.
    const act = o.action || null;
    if (act !== this.wasAction) {
      if (act === 'knockdown'){this.stopShots();this.a.Death01?.reset().play();}
      if (act === 'stagger') this.play('Hit_Chest', .55);
      if(act==='vault'||act==='climb')this.stopShots();
    }
    this.wasAction = act;
    if(o.carAction||o.driving||o.sitting||o.swimming){if(this.shot||this.fadingShot)this.stopShots();}
    this.turnRate=Number.isFinite(o.turnRate)?o.turnRate:0;
    this.canAnchorFeet=!this.shot&&!this.fadingShot&&!act&&!o.swimming&&!o.carAction&&!o.driving&&!o.sitting&&!o.crouch&&!o.aiming&&o.grounded;
    if(!this.canAnchorFeet){this.footLocks.fill(null);this.pivot.reset();}
    this.idleClock=speed<.1&&o.grounded&&!o.talking&&!o.aiming&&!o.driving&&!o.sitting&&!o.crouch&&!act?this.idleClock+dt:0;
    let lead = null;
    if (act === 'knockdown') target.Death01 = 1;
    else if (act === 'getup') { target.Death01 = Math.max(0, 1 - (o.actionT || 0) * 1.3); target.Idle_Loop = 1 - target.Death01; }
    else if(act==='vault'||act==='climb'){
      const p=Math.min(1,Math.max(0,o.actionT||0));
      target.Jump_Loop=1;
      const rise=act==='vault'?.30:.43,settle=act==='vault'?.76:.83;
      if(p<rise)this.sample('Jump_Start',.15+.85*p/rise,target,Math.min(1,(rise-p)/.10));
      else if(p>settle)this.sample('Jump_Land',(p-settle)/(1-settle),target,Math.min(1,(p-settle)/.09));
      // Match the capsule's real lift and transfer. Native jump transition
      // poses are blended with a shoulder/hand brace at the real lip.
    }
    else if (o.swimming) target[speed > .3 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop'] = 1;
    else if (o.carAction) {
      const c=o.carAction,seat=this.a.Sitting_Idle_Loop?Math.max(0,Math.min(1,c.seat||0)):0;
      const crouch=this.a.Crouch_Idle_Loop?Math.min(1-seat,((c.bend||0)*1.65+(c.step||0)*.5)*(1-seat)):0;
      target.Idle_Loop=Math.max(0,1-seat-crouch);
      if(this.a.Sitting_Idle_Loop)target.Sitting_Idle_Loop=seat;
      if(this.a.Crouch_Idle_Loop)target.Crouch_Idle_Loop=crouch;
      if(Number.isFinite(c.workProgress)){
        const p=Math.min(1,Math.max(0,c.workProgress));
        const origin=this.rig.root.parent?.getWorldPosition(new THREE.Vector3());
        const low=!c.handle||!origin||c.handle.y-origin.y<.85;
        // The table clip is explicitly an upright pickup. Use the native
        // kneeling work motion for low scrap and fixtures, preserving the
        // authored bend and two solved hands.
        this.sample(low?'Fixing_Kneeling':'PickUp_Table',p,target,.70*Math.sin(Math.PI*p));
      }else if(Number.isFinite(c.boardingProgress)){
        const p=Math.min(1,Math.max(0,c.boardingProgress));
        // Weight the real seat transition only during the authored bend.
        // Keep the solved door hand and existing roof-safe seat offset.
        const exit=c.boardingKind==='exit',u=exit?1-p:p;
        this.sample(exit?'Sitting_Exit':'Sitting_Enter',Math.min(1,Math.max(0,((exit?p:u)-.23)/.58)),target,.30*Math.sin(Math.PI*u));
      }
    }
    else if (o.driving) target.Driving_Loop = 1;
    else if (o.sitting) target[o.talking&&this.a.Sitting_Talking_Loop?'Sitting_Talking_Loop':'Sitting_Idle_Loop'] = 1;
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
      // The library's jog is a long, low sprinter's stride. People jog at about 165 steps a minute whatever their speed, so a slow jog takes shorter, quicker
      // steps (trim), and the hips ride higher over straighter legs (rise).
      const jogW=this.rig.stockGait?(this.w.Jog_Fwd_Loop||0)/Math.max(1e-3,(this.w.Walk_Loop||0)+(this.w.Jog_Fwd_Loop||0)+(this.w.Sprint_Loop||0)):0;
      this.trim=1-(1-Math.max(.70,Math.min(1,speed/(3.56+.9*Math.min(1,Math.max(0,speed-3)))) ))*jogW;this.jogW=jogW;
      const advance=dt*gaitCyclesPerSecond(this.canAnchorFeet?Math.min(speed,measured):speed,this.w,this.durations,scale)/this.trim;
      this.footfall=!!(this.rig.stockGait&&this.canAnchorFeet&&measured>.3&&crossedGaitContact(this.phase,advance));
      this.phase=(this.phase+advance)%1;
      for (const n of ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']) if (this.a[n]) { this.a[n].time = this.phase * this.a[n].getClip().duration; this.a[n].timeScale = 0; }
    } else { this.trim=1;this.jogW=0; for (const n of ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']) if (this.a[n]) this.a[n].timeScale = 0; }
    // A bounded crossfade, including an interrupted gesture, always sums
    // to one. Advance to the requested wall-time phase explicitly.
    let shotW=0,fadeW=0;
    if(this.fadingShot){
      const f=this.fadingShot;f.t+=dt;fadeW=f.weight*(1-Math.min(1,f.t/.12))**2;
      if(fadeW<=1e-5){f.act.stop();this.fadingShot=null;fadeW=0;}else f.act.setEffectiveWeight(fadeW);
    }
    if(this.shot){
      this.shotElapsed+=dt;this.shotT=Math.max(0,this.shotDuration-this.shotElapsed);
      const q=shotEnvelope(this.shotElapsed,this.shotDuration);
      if(q.done){this.shot.stop();this.shot=null;this.shotWeight=0;}
      else{
        this.shot.time=q.phase*this.shot.getClip().duration;
        shotW=q.weight*(1-fadeW);this.shotWeight=shotW;this.shot.setEffectiveWeight(shotW);
      }
    }
    const total=Object.values(this.w).reduce((sum,v)=>sum+Math.max(0,v),0)||1;
    const baseWeight=Math.max(0,1-shotW-fadeW);
    for(const name of Object.keys(this.a))this.a[name].setEffectiveWeight(Math.max(0,this.w[name])*baseWeight/total);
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
    // A short damped swing only on existing authored loose drawstrings.
    // The anchors stay fixed, and neither the rig nor collider is scaled.
    if(this.cords.length){
      const acc=dt>0?(speed-this.cordSpeed)/dt:0;this.cordSpeed=speed;
      const free=!act&&!o.swimming&&!o.carAction&&!o.driving&&!o.sitting;
      const k=-Math.expm1(-dt*8),bend=free?Math.min(.16,Math.max(-.12,.025*acc+.012*speed)):0;
      const bank=free?Math.min(.10,Math.max(-.10,(o.turnRate||0)*speed*.015)):0;
      this.cordX+=(bend-this.cordX)*k;this.cordZ+=(bank-this.cordZ)*k;
      for(const [cord,rest,side] of this.cords){
        cord.rotation.x=rest.x+this.cordX+(free?.025*Math.min(1,speed/3)*Math.sin(this.phase*Math.PI*2+side*.35):0);
        cord.rotation.z=rest.z+this.cordZ;
      }
    }
    if(o.carAction?.feet&&this.legs.length===2){
      this.rig.root.parent?.updateMatrixWorld(true);const A=new THREE.Vector3();
      this.legs.forEach((l,i)=>{const f=o.carAction.feet[i];if(!(f?.hold>.01))return;l.ankle.getWorldPosition(A);twoBone(l,(f.y+.095-A.y)*f.hold,(f.x-A.x)*f.hold,(f.z-A.z)*f.hold);});
    }
    if(o.carAction?.handle){
      const c=o.carAction;reachArmTo(this.reaching[1],c.handle,c.reach*(1-c.seat));reachArmTo(this.reaching[0],c.handle,c.pull);
    }
  }
  traverseGrip(action,heading){
    const lip=action?.lip;if(!lip||!Number.isFinite(lip.z))return;
    const p=Math.min(1,Math.max(0,action.t/action.dur)),climbing=action.kind==='climb',t=climbing?.94:.78;
    const w=Math.max(0,Math.min(1,p/.14,(t-p)/.17))*.86;
    if(w<.01)return;
    const c=Math.cos(heading),s=Math.sin(heading);
    for(let i=0;i<2;i++){
      const side=i===0?.19:-.19,target=new THREE.Vector3(lip.x-s*side+c*.025,lip.z+.045,-lip.y-c*side-s*.025),arm=this.reaching[i];
      // Use existing bounded two-bone IK; no skeletal scaling or root motion.
      if(!arm?.upper)continue;
      const shoulder=arm.upper.getWorldPosition(new THREE.Vector3());
      // Once the lip is below shoulder reach, transition to a compact
      // forward/downward balance posture rather than holding the jump
      // loop's outstretched arms. No forced hand placement beyond reach.
      const brace=shoulder.distanceTo(target)<.70&&p<(climbing?.56:.46);
      const hand=brace?target:shoulder.clone().add(new THREE.Vector3(c*.28-s*side*.22,-.39,-s*.28-c*side*.22));
      reachArmTo(arm,hand,w);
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
    // A jogger's hips travel nearly level. The clip sinks deep after each landing and springs high in the air, so most of that
    // swing is taken out around a height of 1.1 leg lengths; the weight-bearing knee then bends like a runner's, not a squat.
    let need=0;if(this.jogW>.02){const H=new THREE.Vector3(),K=new THREE.Vector3(),F=new THREE.Vector3();let y=0,len=0;for(const l of this.legs){l.hip.getWorldPosition(H);l.knee.getWorldPosition(K);l.ankle.getWorldPosition(F);y+=H.y/this.legs.length;len+=(H.distanceTo(K)+K.distanceTo(F))/this.legs.length;}need=Math.max(-.08,Math.min(.14,(R.y+1.095*len-y)*.7));}
    this.riseW=(this.riseW||0)+((this.jogW||0)-(this.riseW||0))*(1-Math.exp(-dt*10));this.rise=need*this.riseW;
    const rise=this.rise;root.position.y = this.baseY + (this.drop+rise) / (root.parent.getWorldScale(new THREE.Vector3()).y || 1); root.updateMatrixWorld(true);
    this.legs.forEach((l, i) => { this.footOff[i] += (gaps[i] * w - this.footOff[i]) * k; const lift = this.footOff[i] - this.drop - rise; let dx=0,dz=0;if((this.trim??1)<.995){const h=l.hip.getWorldPosition(new THREE.Vector3()),a=l.ankle.getWorldPosition(new THREE.Vector3());dx=(h.x-a.x)*(1-this.trim);dz=(h.z-a.z)*(1-this.trim);} if (Math.abs(lift) > .004||dx||dz) twoBone(l, lift, dx, dz); });
    // Small horizontal stance correction on the planted toe. Capture its
    // world contact while low, release on swing or a grade/position jump;
    // never pull the collider or force a planted foot across a kerb.
    let pivot=null;
    if(this.canAnchorFeet&&moving<=.65){
      const pivotFeet=this.legs.map(l=>{const p=(l.ball||l.ankle).getWorldPosition(A);return {x:p.x,z:p.z,h:ground(p.x,p.z)};});
      pivot=this.pivot.update(dt,{feet:pivotFeet,speed:moving,turnRate:this.turnRate});
    }else if(this.pivot.active||this.pivot.previous)this.pivot.reset();
    if(pivot){this.footLocks.fill(null);this.legs.forEach((l,i)=>{const p=pivot[i];twoBone(l,p.lift,p.dx,p.dz);});}
    else if(this.canAnchorFeet&&moving>.24&&moving<8.1){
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
        const idx = [], used=m.geometry.index?new Set(m.geometry.index.array):null; let lo = Infinity;
        // Garments retain shared vertex buffers after coverage clipping.
        // Unindexed foot vertices in a jacket are not rendered soles.
        for (let i = 0; i < n; i++) { if(used&&!used.has(i))continue;let bj = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bj = si.getComponent(i, c); } }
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
    if(this.expressionTargets.length){
     const e=this.expression;e.time+=dt;
     const mood=o.emotion==='tense'?'tense':o.emotion==='warm'?'warm':'neutral';
     const neutral=Number(this.rig.expressionBaseline??.16),talking=o.talking?(.12+.07*Math.sin(e.time*2.5)):0;
     const sm=mood==='tense'?.025:mood==='warm'?Math.min(.85,neutral+.35+talking):Math.min(.50,neutral+talking);
     const co=mood==='tense'?.72:0,k=1-Math.exp(-dt*3.2);
     e.smile+=(sm-e.smile)*k;e.concern+=(co-e.concern)*k;
     for(const t of this.expressionTargets){t.m.morphTargetInfluences[t.smile]=e.smile;t.m.morphTargetInfluences[t.concern]=e.concern;}
    }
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
      if (this.chest) {this.chest.rotateX(-.018 * br * idle);this.chest.rotateZ(.019*Math.sin(this.breath*Math.PI)*idle);}
      if(spine)spine.rotateZ(-.011*Math.sin(this.breath*Math.PI)*idle);
      for (const [k, cl] of this.clav.entries()) if (cl) cl.rotateOnAxis(new THREE.Vector3(0, 0, 1), (k ? 1 : -1) * .012 * br * idle);
    }
    if (Math.abs(this.lookYaw) + Math.abs(this.lookPitch) + Math.abs(this.lean)+Math.abs(this.pitchLean) < 1e-3 && !(this.w.Walk_Loop+this.w.Jog_Fwd_Loop+this.w.Sprint_Loop>.01)) return;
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
    // Life in the walk: the library walk holds the arms and chest still. Each arm swings against the leg on its own side, the shoulders
    // turn against the hips, and a run stands taller than the library's hunched sprint.
    // Nobody walks alike: each person has their own arm swing, hip sway, slouch and head carriage (from their seed), and shifts weight while standing.
    const me=this.manner??=(()=>{let s=(this.mannerSeed??Math.floor(Math.random()*9999))*7919+13;const r=()=>((s=(s*16807)%2147483647)/2147483647);return {arms:.55+r()*.75,sway:.02+r()*.05,slouch:-.03+r()*.12,nod:r()*.06,hold:r(),beat:r()*9};})();
    if(free&&o.manner&&!this.wasAction&&!o.carAction){
      const still=this.w.Idle_Loop||0,go=this.w.Walk_Loop||0,t=(this.standing=(this.standing||0)+dt)*.55+me.beat,shift=Math.sin(t)*Math.min(1,Math.abs(Math.sin(t*.37))*1.6),roll=Math.sin(this.phase*Math.PI*2)*me.sway*go;
      turn(spine,side,me.slouch*(still+go));turn(neck,side,-me.slouch*.8*(still+go)-me.nod*go*Math.abs(Math.sin(this.phase*Math.PI*2)));
      turn(spine,fwd,roll+.035*shift*still);turn(neck,fwd,-roll*.7-.03*shift*still);turn(head,up,.10*Math.sin(t*.61)*still);
    }
    const swing=o.manner?me.arms:1;
    if(free&&this.canAnchorFeet&&!o.talking&&!this.wasAction){
      const stroll=(this.w.Walk_Loop||0),jog=(this.w.Jog_Fwd_Loop||0),dash=(this.w.Sprint_Loop||0),A=new THREE.Vector3(),B=new THREE.Vector3();
      const reach=this.legs.map(l=>{l.hip.getWorldPosition(A);l.knee.getWorldPosition(B);B.sub(A);return Math.atan2(B.dot(fwd),-B.y);});
      if(reach.length===2){
        for(let i=0;i<2;i++){turn(this.arms[i],side,(reach[i]-(reach[0]+reach[1])/2)*(.85*stroll+.12*jog)*(o.manner&&o.busyArm===i?.15:swing));}
        const twist=(reach[0]-reach[1])*(.13*stroll+.1*jog);turn(this.chest,up,twist);turn(neck,up,-twist);
      }
      if(dash+jog>.01){const tall=.17*dash+.15*jog;turn(this.chest,side,-tall);turn(neck,side,tall*.45);}
    }
    turn(spine,side,this.pitchLean);
  }
}
