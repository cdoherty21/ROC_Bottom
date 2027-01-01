// Draws the car bodies of car_core.mjs: clear-coated paint, tinted glass over a simple interior, LED lamps,
// alloy wheels, fictional plates and the liveries of the police SUV, the cab and the food van.
//
// The scene has no environment map in use, so paint and glass reflect a small analytic street instead: the
// weather's own sky colours above, a broken line of buildings at the horizon, dark asphalt below. It follows
// the time of day and slides over the panels as the car moves. Snow lies on flat panels in winter and road
// grime climbs the lower body (heavier with snow: salt). All of it is illustrative.
import * as THREE from '/vendor/three.module.min.js';
import {buildCar, buildWheel, buildDriver, roadShell, carWorker} from '/car_core.mjs';
import {FX} from '/facade_fx.js';
import {partitionPanel, doorVolumes} from '/action_core.mjs';
import {NIGHT, SNOW, WET} from '/weather.js';
import {photoSedanEnabled,decodePhotoSedan,PHOTO_SEDAN_TEXTURES} from '/photo_sedan.mjs';

let QUALITY_LOW = false;
export const setCarQuality = low => { QUALITY_LOW = !!low; };
const cache = new Map(), once = (key, make) => cache.get(key) || (cache.set(key, make()), cache.get(key));

function finish(m, kind) {
  m.userData.clean = true; // surface.js: keep the haze, skip the world-space street grime (it would swim over moving cars)
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {carSky: {value: FX.skyTop}, carHaze: {value: FX.skyHorizon}, carGround: {value: FX.ground}, carSnow: SNOW, carWet: WET, carNight: NIGHT});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarPos, vCarWorld, vCarUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 carW = vec4(transformed, 1.0); vec3 carN = objectNormal; vCarPos = transformed;
        #ifdef USE_INSTANCING
          carW = instanceMatrix * carW; carN = mat3(instanceMatrix) * carN;
        #endif
        vCarWorld = (modelMatrix * carW).xyz; vCarUp = mat3(modelMatrix) * carN;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCarPos, vCarWorld, vCarUp;
      uniform vec3 carSky, carHaze, carGround; uniform float carSnow, carWet, carNight;
      float carHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float carNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(carHash(i), carHash(i + vec2(1, 0)), f.x), mix(carHash(i + vec2(0, 1)), carHash(i + 1.), f.x), f.y); }
      // The street seen in direction r: soft = blurred (base coat), sharp = clear coat and glass.
      vec3 carStreet(vec3 r, float soft) {
        float a = atan(r.x, r.z) * 4.5 + dot(vCarWorld.xz, vec2(.045, .052));
        float roofs = .16 + .34 * carNoise(vec2(a, 3.)) , edge = mix(.03, .3, soft);
        vec3 sky = mix(carHaze, carSky, smoothstep(.0, .75, r.y)) * (1.0 + .25 * smoothstep(.55, 1., r.y));
        vec3 wall = mix(carGround, carHaze, .46) * (.68 + .5 * carNoise(vec2(a * 2.2, r.y * 5.)) * (1. - soft));
        vec3 road = carGround * .42;
        vec3 c = mix(wall, sky, smoothstep(roofs - edge, roofs + edge, r.y));
        return mix(road, c, smoothstep(-edge - .02, edge * .6, r.y));
      }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float carGrime = 0.;
        ${kind === 'paint' || kind === 'metal' || kind === 'trim' ? `{
          float up = 1.0 - smoothstep(${kind === 'paint' ? '.22, .95' : '.1, .8'}, vCarPos.y), n = carNoise(vCarPos.zy * vec2(5., 9.)) * .6 + carNoise(vCarPos.zy * vec2(19., 27.) + 7.) * .4;
          carGrime = up * (.35 + .9 * n) * mix(.26, .72, carSnow) * (1. - .45 * carWet);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13, .115, .095), vec3(.42, .41, .39), carSnow), clamp(carGrime, 0., .85));
        }` : ''}
        ${kind === 'paint' || kind === 'glass' ? `{
          float lie = smoothstep(.62, .9, normalize(vCarUp).y + .22 * (carNoise(vCarPos.xz * 7.) - .5)) * smoothstep(.25, .6, carSnow);
          diffuseColor = mix(diffuseColor, vec4(.86, .88, .92, 1.), lie); carGrime = max(carGrime, lie);
        }` : ''}`)
      .replace('#include <opaque_fragment>', `{
        vec3 wn = inverseTransformDirection(normal, viewMatrix), wv = normalize(vCarWorld - cameraPosition), wr = reflect(wv, wn);
        float nv = clamp(-dot(wv, wn), 0., 1.), fres = .05 + .95 * pow(1. - nv, 5.), clean = 1. - clamp(carGrime * 1.15, 0., 1.);
        ${kind === 'paint' ? `outgoingLight *= mix(1., .91 + .18 * nv, .75);
          outgoingLight += diffuseColor.rgb * carStreet(normalize(mix(wr, wn, .45)), 1.) * .42 * clean;
          outgoingLight = mix(outgoingLight, carStreet(wr, .12), min(1., fres * 1.45 + .04) * clean);` : ''}
        ${kind === 'metal' ? `outgoingLight += diffuseColor.rgb * carStreet(normalize(mix(wr, wn, .2)), .5) * 1.1 * clean;` : ''}
        ${kind === 'gloss' ? `outgoingLight += carStreet(wr, .1) * fres * .9;` : ''}
        ${kind === 'glass' || kind === 'dark' ? `vec3 see = carStreet(wr, .06) * min(1., fres * 1.5 + .02) * clean;
          ${kind === 'glass' ? `float cover = 1. - (1. - diffuseColor.a) * (1. - min(1., fres * 1.5));
          outgoingLight = (outgoingLight * diffuseColor.a + see) / cover; diffuseColor.a = cover;` : 'outgoingLight += see;'}` : ''}
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'roc-car-2:' + kind;
  return m;
}

export function paintMaterial(color, low = false) {
  return once('paint' + color + low, () => {
    const m = finish(low ? new THREE.MeshStandardMaterial({color, roughness: .27, metalness: .06})
      : new THREE.MeshPhysicalMaterial({color, roughness: .37, metalness: .13, clearcoat: 1, clearcoatRoughness: .09}), 'paint');
    m.userData.kitPaint = c => paintMaterial(c, low); return m; // parked cars: white paint tinted per instance
  });
}
const LAMPS = {on: [], off: []};
function photoTexture(role){
  return once('photo-sedan-texture:'+role,()=>{
    const t=new THREE.TextureLoader().load(PHOTO_SEDAN_TEXTURES[role]);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
    if(role==='photoGrille'){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(4,2);}
    return t;
  });
}
function material(role, low, parked) {
  return once(role + low + parked, () => {
    const std = o => new THREE.MeshStandardMaterial(o), decal = {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2};
    let m;
    if(role==='photoGrille')m=finish(std({map:photoTexture(role),color:0x707070,roughness:.83,metalness:.1}),'trim');
    else if(role==='photoWindow')m=finish(std({color:0x45545b,roughness:.07,transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide}),'glass');
    else if(role==='photoHead'||role==='photoTail'){const head=role==='photoHead',map=photoTexture(role);m=finish(std({map,color:head?0xfff6d8:0xb3121b,emissive:head?0xfff4e0:0xa00a10,emissiveMap:map,emissiveIntensity:0,roughness:.22,metalness:.2}),'gloss');LAMPS[parked?'off':'on'].push([m,head]);}
    else if (role === 'glass' && !low) { m = finish(std({color: 0x0d1412, roughness: .06, transparent: true, opacity: .52, depthWrite: false}), 'glass'); }
    else if (role === 'glass' && !parked) m = finish(std({color: 0x10161a, roughness: .07, transparent: true, opacity:.68, depthWrite:false}), 'glass');
    else if (role === 'glass' || role === 'privacy') m = finish(std({color: role === 'glass' ? 0x10161a : 0x07090b, roughness: .07}), 'dark');
    else if (role === 'interior') m = finish(std({vertexColors:true,roughness:.82,metalness:0}), 'cabin');
    else if (role === 'trim') m = finish(std({vertexColors: true, roughness: .82, ...decal}), 'trim');
    else if (role === 'gloss') m = finish(std({vertexColors: true, roughness: .16, ...decal}), 'gloss');
    else if (role === 'metal') m = finish(std({vertexColors: true, roughness: .34, metalness: .55, ...decal}), 'metal');
    else if (role === 'plate') m = plateMaterial();
    else { // head / tail: open_world.js finds the player's lamps by these two colours
      const head = role === 'head'; m = finish(std({color: head ? 0xfff6d8 : 0xb3121b, emissive: head ? 0xfff4e0 : 0xa00a10, emissiveIntensity: 0, roughness: .2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}), 'gloss');
      LAMPS[parked ? 'off' : 'on'].push([m, head]);
    }
    return m;
  });
}
// Running lamps in traffic: a daytime glow, full brightness after dark. Parked cars stay unlit.
export function tickCars() {
  for (const [m, head] of LAMPS.on) m.emissiveIntensity = head ? .75 + 2.6 * NIGHT.value : .35 + 1.5 * NIGHT.value;
}

// Fictional plates: 32 in one texture. Instanced (parked) cars pick theirs by where they stand.
const PLATES = 32;
function plateMaterial() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < PLATES; i++) {
    const x = i % 4 * 128, y = Math.floor(i / 4) * 128, L = 'OIQ', n = (i * 7919 + 1234) % 9000 + 1000, t = 'ROC' + L[i % 3];
    const gold = i % 2; // about half the plates in the 2026 street photos are the older gold ones
    g.fillStyle = gold ? '#e2a02c' : '#f0f1ee'; g.fillRect(x, y, 128, 128); g.fillStyle = '#15306b'; g.fillRect(x, y, 128, 26); g.fillStyle = gold ? '#e2a02c' : '#e4b53a'; g.fillRect(x, y + 104, 128, 24);
    g.fillStyle = '#ffffff'; g.font = 'bold 17px system-ui, sans-serif'; g.fillText('NEW YORK', x + 64, y + 14, 110);
    g.save(); g.translate(x + 64, y + 67); g.scale(1, 1.75); g.fillStyle = '#15306b'; g.font = 'bold 29px system-ui, sans-serif'; g.fillText(t + ' ' + n, 0, 0, 118); g.restore();
    g.fillStyle = '#15306b'; g.font = 'bold 11px system-ui, sans-serif'; g.fillText("ALL DOWNHILL FROM HERE", x + 64, y + 117, 120);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({map, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}); m.userData.clean = true;
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    #ifdef USE_INSTANCING
      float plate = floor(fract(sin(dot(floor(instanceMatrix[3].xz * 4.), vec2(12.9898, 78.233))) * 43758.5453) * 32.);
      vMapUv += vec2(mod(plate, 4.) * .25, -floor(plate / 4.) * .125);
    #endif`); };
  m.customProgramCacheKey = () => 'roc-plate-1';
  return m;
}
const plateUv = (u, v, i) => [(i % 4 + u) / 4, 1 - (Math.floor(i / 4) + 1 - v) / 8];

const geometry = (g, uv = false, tint = false) => {
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.position, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.normal, 3));
  if (uv) b.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); if (tint) b.setAttribute('color', new THREE.BufferAttribute(g.color, 3)); return b;
};
const TINTED = new Set(['trim', 'gloss', 'metal','interior']);
// Only the isolated showroom calls this. No other active cars share its buffers.
export function releaseShowroomCar(car){
  const name=car.userData.body;
  car.traverse(o=>{if(o.geometry)o.geometry.dispose()});
  for(const key of cache.keys()){
    if(['body','wheel','plate'].some(prefix=>key.startsWith(prefix+':'+name+':')))cache.delete(key);
  }
}
function prepareBody(car){
  const parts = [];
  for (const [role, g] of Object.entries(car.groups)) parts.push({role, geometry: geometry(g, role === 'plate', TINTED.has(role)), doorZones:g.doorZones});
  // Drop the raw channels once the used typed arrays belong to Three.js.
  const {groups,...metadata}=car;
  return {car:metadata, parts};
}
const bodyKey=(name,far)=>'body:'+name+':'+far;
function photoGeometry(p){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p.position,3));g.setAttribute('normal',new THREE.BufferAttribute(p.normal,3));g.setAttribute('uv',new THREE.BufferAttribute(p.uv,2));g.setAttribute('color',new THREE.BufferAttribute(p.color,3));g.setIndex(new THREE.BufferAttribute(p.index,1));return g;
}
function preparePhotoBody(name,far){
 const {groups,...car}=buildCar(name,{detail:far?0:1});
 const parts=decodePhotoSedan(far).map(p=>({role:p.role,door:p.door,geometry:photoGeometry(p)}));
 // Distant source LOD has no distinct plate surface; retain original fictional plate only.
 if(far&&groups.plate)parts.push({role:'plate',geometry:geometry(groups.plate,true)});
 return {car,parts,photo:true};
}
const bodies=(name,far)=>once(bodyKey(name,far),()=>photoSedanEnabled(name)?preparePhotoBody(name,far):prepareBody(buildCar(name,{detail:far?0:1})));
let builder;
const waiting=new Set();
function stopBuilder(){
  builder?.terminate();
  builder=false;
  waiting.clear();
}
// Return immediately with the road shell while the detailed geometry cooks.
// A blocked worker falls back to the synchronous builder as the car approaches.
export function requestBody(name,low){
  if(photoSedanEnabled(name)){for(const far of low?[true]:[true,false])bodies(name,far);return true;}
  if(builder===false||LIVERY[name])return true;
  let ready=true;
  for(const far of low?[true]:[true,false]){
    const key=bodyKey(name,far);
    if(cache.has(key))continue;
    ready=false;
    if(waiting.has(key))continue;
    try{
      if(!builder){
        builder=carWorker();
        builder.onerror=builder.onmessageerror=stopBuilder;
        builder.onmessage=({data:{name,far,car}})=>{
          const key=bodyKey(name,far);
          waiting.delete(key);
          once(key,()=>prepareBody(car));
        };
      }
      waiting.add(key);
      builder.postMessage({name,far});
    }catch{stopBuilder();return true;}
  }
  return ready;
}
const wheelParts = (name, style, far, side) => photoSedanEnabled(name)?once('wheel:'+name+':source:'+far+':'+side,()=>decodePhotoSedan(far,true,side).map(p=>({role:p.role,geometry:photoGeometry(p)}))):once(`wheel:${name}:${style}:${far}:${side}`, () => Object.entries(buildWheel(name, {detail: far ? 0 : 1, style})).map(([role, g]) => {
  if (side < 0) { // mirror across x and turn the triangles round again
    g = {...g, position: g.position.slice(), normal: g.normal.slice(), color: g.color.slice()};
    for (let i = 0; i < g.position.length; i += 3) { g.position[i] *= -1; g.normal[i] *= -1; }
    for (const a of [g.position, g.normal, g.color]) for (let t = 0; t < a.length; t += 9) for (let k = 0; k < 3; k++) { const v = a[t + 3 + k]; a[t + 3 + k] = a[t + 6 + k]; a[t + 6 + k] = v; }
  }
  return {role, geometry: geometry(g, false, true)};
}));

function sign(lines, bg, fg, w = 1024, h = 192) {
  return once('sign' + lines.join('|') + bg, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * (lines[1] ? .52 : .8)}px system-ui, sans-serif`; g.fillText(lines[0], w / 2, h * (lines[1] ? .36 : .54), w * .96);
    if (lines[1]) { g.font = `600 ${h * .22}px system-ui, sans-serif`; g.fillText(lines[1], w / 2, h * .78, w * .96); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  });
}
// Flat colour or lettering laid on the side of the body, on both sides, reading front-to-back correctly.
function panel(car, za, zb, y0, y1, mat, n = 8, rows = 5) {
  const grid = car.panel(za, zb, y0, y1, n, rows), pos = [], uv = [];
  for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) for (const [a, b] of s < 0 ? [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] : [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]]) {
    const p = grid[i + a][r + b]; pos.push(p[0] * s, p[1], p[2]); const u = (i + a) / n; uv.push(s > 0 ? u : 1 - u, (r + b) / rows); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
const lettering = (lines, fg) => once('letters' + lines.join('|'), () => { const m = new THREE.MeshStandardMaterial({map: sign(lines, null, fg), transparent: true, depthWrite: false, roughness: .4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6}); m.userData.clean = true; return m; });
const flat = (color, o = {}) => once('flat' + color, () => { const m = finish(new THREE.MeshStandardMaterial({color, roughness: .4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...o}), 'paint'); return m; });
const box = (g, w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };

const LIVERY = {
  police(g, car) { // generic patrol livery, not Rochester's own
    const [a, b] = car.doorPanel;
    g.add(panel(car, a, b, .46, 1.13, flat(0xe4e6e8))); g.add(panel(car, a - .06, b + .06, .70, .92, lettering(['POLICE'], '#16213a')));
    const y = car.roof.y + .035, z = car.roof.z - .1, dark = flat(0x0b0c0e), bar = {red: [], blue: []};
    box(g, 1.18, .035, .26, 0, y + .012, z, dark); for (const s of [-1, 1]) box(g, .06, .05, .2, s * .5, y - .012, z, dark);
    for (let i = 0; i < 8; i++) { const red = i < 4, c = red ? 0xff1a1a : 0x1a4dff; // per car, so each bar flashes on its own
      const m = bar[red ? 'red' : 'blue'][0] || new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: .2, roughness: .25}); bar[red ? 'red' : 'blue'][0] = m; box(g, .128, .06, .24, -.5 + i * .143, y + .056, z, m); }
    const f = car.dims.len / 2; box(g, .72, .05, .05, 0, .86, f + .09, dark); box(g, .72, .05, .05, 0, .52, f + .09, dark); for (const s of [-1, 1]) box(g, .05, .52, .07, s * .3, .68, f + .07, dark); // push bar
    g.userData.lightbar = bar;
  },
  taxi(g, car) {
    const y = car.roof.y, z = car.roof.z, t = sign(['TAXI'], '#15130c', '#ffd84a', 512, 128), lit = once('taxisign', () => new THREE.MeshStandardMaterial({map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .6, roughness: .4})), dark = flat(0x0b0c0e);
    const s = new THREE.Mesh(new THREE.BoxGeometry(.62, .17, .2), [dark, dark, dark, dark, lit, lit]); s.position.set(0, y + .13, z - .1); g.add(s); box(g, .5, .04, .14, 0, y + .035, z - .1, dark);
    const [a, b] = [car.doorPanel[0], car.doorPanel[0] - 1.9]; g.add(panel(car, a, b, .56, .80, lettering(['FLOWER CITY CAB', 'cash · card · cat'], '#15130c'), 14, 3));
  },
  bus(g, car) { // parody lettering on the city's colours; the destination sign is lit
    const f = car.dims.len / 2, t = sign(['TRANSIT CENTER'], '#07080a', '#ffb31a', 1024, 128), lit = once('bussign', () => new THREE.MeshStandardMaterial({map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .8, roughness: .3}));
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.75, .24), lit); d.position.set(0, 2.71, f - .19); d.rotation.x = -.14; g.add(d);
    g.add(panel(car, 2.4, -1.2, 2.56, 2.86, lettering(['ROC TRANSIT', 'Running late since 1969.'], '#ffffff'), 4, 1));
  },
  plow(g, car) { const f = car.dims.len / 2; g.add(panel({panel: (za, zb, y0, y1, n, r) => Array.from({length: n + 1}, (_, i) => Array.from({length: r + 1}, (_, k) => [1.252, y0 + (y1 - y0) * k / r, za + (zb - za) * i / n]))}, f - 3.6, f - 6.3, 1.72, 2.2, lettering(['LAKE EFFECT', 'Salt first. Questions later.'], '#ffffff'), 2, 1)); },
  van(g, car) {
    const f = car.dims.len / 2; g.add(panel(car, f - 2.5, f - 5.7, 1.45, 2.12, lettering(['GARBAGE PLATE EXPRESS', 'Hot at 3 AM. Regret by 9.'], '#8a1c1c'), 14, 4));
  },
};

// Only the player's currently controlled car gets an articulated driver door.
// Use the original mesh while shut (including shadows, texture and draw count);
// allocate the two clipped pieces only on the first animation of this car.
function driverDoor(car, shell, profile){
  const hinge=new THREE.Group();hinge.name='driver-door-hinge';hinge.position.set(profile.width*.5-.055,0,profile.front);hinge.visible=false;car.add(hinge);
  let cut=null, rest=null;
  const clone=(mesh,channels)=>{
    const geo=new THREE.BufferGeometry();
    for(const [k,arr] of Object.entries(channels))geo.setAttribute(k,new THREE.BufferAttribute(arr,mesh.geometry.attributes[k].itemSize));
    const out=new THREE.Mesh(geo,mesh.material);out.castShadow=mesh.castShadow;out.receiveShadow=mesh.receiveShadow;out.renderOrder=mesh.renderOrder;
    return out;
  };
  const build=()=>{
    const volumes=doorVolumes(profile);cut=[];rest=new THREE.Group();rest.name='opened-car-shell';car.add(rest);
    for(const mesh of shell){
      const attrs=mesh.geometry.attributes;
      if(mesh.geometry.index||!attrs.position||attrs.position.count%3!==0)continue;
      const channel=Object.fromEntries(Object.entries(attrs).filter(([k])=>['position','normal','uv','color'].includes(k)).map(([k,a])=>[k,a.array]));
      const pieces=partitionPanel(channel,volumes,mesh.userData.doorZones);
      if(!pieces.moving.position.length)continue;
      const fixed=clone(mesh,pieces.fixed),moving=clone(mesh,pieces.moving);rest.add(fixed);hinge.add(moving);moving.position.copy(hinge.position).negate();cut.push(mesh);
      // The lower outer door already has an inner wall in the model but
      // some body sections were intentionally single sided. Use the same
      // existing surface from the inner side, not a second exterior skin.
      if(mesh.material.side!==THREE.DoubleSide){const inside=mesh.material.clone();inside.side=THREE.BackSide;
        inside.color?.multiplyScalar(mesh.material.transparent ? .92 : .47);const back=new THREE.Mesh(moving.geometry,inside);back.position.copy(moving.position);back.renderOrder=moving.renderOrder;back.userData.doorInner=true;back.userData.doorInnerPaint=!!mesh.material.userData.kitPaint;hinge.add(back);}
    }
  };
  car.userData.doorProfile=profile;
  car.userData.setDoor=(open)=>{
    const on=open>.001;
    if(on&&!cut)build();
    if(cut){for(const mesh of cut)mesh.visible=!on;rest.visible=on;}
    hinge.visible=on;hinge.rotation.y=-1.03*open;
  };
  car.userData.disposeDoor=()=>{
    const owned=new Set();for(const group of [rest,hinge])group?.traverse(o=>{if(o.isMesh){owned.add(o.geometry);if(o.userData.doorInner)o.material.dispose();}});
    for(const geo of owned)geo.dispose();
  };
}
const LOD_FAR = 32; // m: beyond this, traffic uses the light body (about 5,000 triangles instead of 26,000)

// A car facing local +z, wheels in userData.wheels (spin about x, steer about y), real size.
export function carModel(name, color, variant = 0, {low = QUALITY_LOW, parked = false, driver = null, far = low && driver !== 'player'} = {}) {
  const g = new THREE.Group(), id = Math.abs(variant | 0), wheels = [], shell=[], style = parked ? name.length : id;
  // Traffic swaps to the light body beyond LOD_FAR; the player's car, parked cars (tickParked swaps those) and cars on Low use one level.
  const levels = far ? [[true, 0]] : driver === 'player' || parked ? [[false, 0]] : [[false, 0], [true, LOD_FAR]], {car} = bodies(name, levels[0][0]);
  const sourceDoor=photoSedanEnabled(name)&&driver==='player'&&!far?new THREE.Group():null,sourceClosed=[];
  if(sourceDoor){sourceDoor.name='driver-door-hinge';sourceDoor.visible=false;sourceDoor.userData.nativeSource=true;sourceDoor.position.set(.86,.66*(1.445/1.45),.895);g.add(sourceDoor);}
  const nest = (into, fill) => { if (levels.length === 1) return fill(into, levels[0][0]); const lod = new THREE.LOD(); for (const [light, d] of levels) { const o = new THREE.Group(); fill(o, light); lod.addLevel(o, d, .1); } into.add(lod); };
  nest(g, (into, light) => { for (const p of bodies(name, light).parts) {
    const m = p.role === 'paint' ? paintMaterial(color, low) : material(p.role, low, p.role === 'head' || p.role === 'tail' || p.role==='photoHead'||p.role==='photoTail'||p.role==='photoWindow'||p.role==='glass' ? parked : false);
    let geo = p.geometry;
    if (p.role === 'plate') geo = once(`plate:${name}:${light}:${id % PLATES}`, () => { const c = p.geometry.clone(), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, ...plateUv(uv.getX(i), uv.getY(i), parked ? 0 : id % PLATES)); return c; });
    const o = new THREE.Mesh(geo, m); o.castShadow = ['paint', 'trim', 'privacy'].includes(p.role); o.receiveShadow = p.role !== 'glass'; if (p.role === 'glass'||p.role==='photoWindow') o.renderOrder = 1; if(sourceDoor&&p.door){into.add(o);sourceClosed.push(o);const moving=o.clone();sourceDoor.add(moving);moving.position.copy(sourceDoor.position).negate();}else into.add(o); if(driver==='player'&&p.role!=='plate'&&!sourceDoor){o.userData.doorZones=p.doorZones;shell.push(o);}
  } });
  for (const w of car.wheels) {
    const h = new THREE.Group(); h.position.set(w.x, w.y, w.z); h.rotation.order = 'YXZ';
    nest(h, (into, light) => { for (const p of wheelParts(name, style % 12, light, w.s)) { const o = new THREE.Mesh(p.geometry, material(p.role, low, false)); o.castShadow = p.role === 'trim'; o.receiveShadow = true; into.add(o); } });
    g.add(h); wheels.push(h);
  }
  const liveryStart=g.children.length;
  LIVERY[name]?.(g, car);
  if(sourceDoor){g.userData.doorProfile=car.doorProfile;g.userData.setDoor=open=>{const on=open>.001;for(const o of sourceClosed)o.visible=!on;sourceDoor.visible=on;sourceDoor.rotation.y=-1.03*open;};g.userData.disposeDoor=()=>{};g.userData.photoSource=true;}
  else if(driver==='player'&&car.doorProfile){
    for(const o of g.children.slice(liveryStart))if(o.isMesh&&!o.position.lengthSq()&&!o.rotation.x&&!o.rotation.y&&!o.rotation.z&&!o.geometry.index)shell.push(o);
    driverDoor(g,shell,car.doorProfile);
  }
  if (!parked) { // close traffic and player cars always have a seated figure; distant shells remain driver-free
    const geo = once(`driver:${name}:${driver ? 'player' : id % 6}`, () => { const o = buildDriver(name, driver ? 5 : id % 6, driver==='player'); return geometry(o.trim, false, true); });
    const o = new THREE.Mesh(geo, material('trim', low, false)); g.add(o); g.userData.driver = o;
  }
  Object.assign(g.userData, {wheels, body: name, dims: car.dims, lamps: car.lamps, eye: car.eye});
  return g;
}

// One shell per shape, shared by every distant traffic instance. No driver,
// shadow pass or wheel animation at this range. Preserve the actual paint.
export function distantCar(name,color,low) {
  const meshes=once('road:'+name,()=>Object.entries(roadShell(name)).map(([role,g])=>[role,geometry(g,false,role==='trim')]));
  const group=new THREE.Group();
  for(const [role,geo] of meshes)group.add(new THREE.Mesh(geo,role==='paint'?paintMaterial(color,low):material(role,low,false)));
  return group;
}
