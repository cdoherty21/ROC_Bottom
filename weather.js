import {illuminate} from '/optics.mjs';
// Weather and seasons for the browser build: sun, gloom, rain and snow (falling particles, wet streets,
// snow cover on ground and roofs), four seasons for the trees (lilac spring, green summer, red-orange fall,
// bare winter) and time of day (day, golden hour, dusk). Auto weather changes every few minutes, weighted
// by season the way Rochester weather is (gloomy). Purely visual estimates.
import * as THREE from '/vendor/three.module.min.js';

export const SNOW = {value: 0};
export const SIGHT = {value: new THREE.Vector3()}; // player's chest in world space (play3d.js): leaves in the line of sight dissolve        // snow cover 0..1, read by the ground and roof shaders
export const WET = {value: 0};         // wet streets 0..1
// Shared linear sky radiance for Low measured puddle response. No additional render pass.
export const WET_SKY_TOP={value:new THREE.Color(0x6fa3dc)},WET_SKY_HORIZON={value:new THREE.Color(0xd3dde6)};
export const NIGHT = {value: 0};       // 0 day .. 1 night: street lamps, lit windows, neon
export const SEASON = {tint: {value: new THREE.Color(1, 1, 1)}, mix: {value: 0}, fall: {value: 0}, blossom: {value: 0}};

const TREE_WIND={value:0}, TREE_WINTER={value:0};
const SKIES = { // [sky top, haze, fog factor]
  sun: [0x6fa3dc, 0xd3dde6, 1], gloom: [0x8b949c, 0xaab2b8, .62],
  rain: [0x66717b, 0x8b949a, .4], wet: [0x5f86b8, 0xd8c3a8, .85], snow: [0xaab6c1, 0xd5dbe0, .45]};
const CLOUDS = {sun: [.42, 0], gloom: [.9, .55], rain: [1, .85], wet: [.6, .2], snow: [.95, .35]}; // [cover, darkness]
const TIMES = { // sun direction, sun colour, sky tint, exposure
  day: [[-.45, .8, .4], 0xfff5e6, 0xffffff, 1.02], golden: [[-.8, .28, .5], 0xffc27a, 0xffd2a1, .9], dusk: [[-.85, .1, .5], 0xff9a5c, 0x9c86b8, .74], night: [[-.35, .75, .45], 0x8fa6d8, 0x2c3a66, .88]};
const WEIGHTS = {spring: {sun: 4, gloom: 3, rain: 3, wet: 2, snow: .3}, summer: {sun: 7, gloom: 2, rain: 2, wet: 2, snow: 0}, fall: {sun: 2, gloom: 3, rain: 3, wet: 4, snow: .5}, winter: {sun: 2, gloom: 4, rain: .5, snow: 5}};

export function calendarSeason(d = new Date()) { const m = d.getMonth(); return m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'fall'; }
export function pickWeather(season, r = Math.random()) {
  const w = WEIGHTS[season], total = Object.values(w).reduce((a, b) => a + b, 0); let x = r * total;
  for (const [k, v] of Object.entries(w)) { if ((x -= v) <= 0) return k; } return 'sun';
}

// Snow cover for flat surfaces (lawns, plazas, roofs, plowed roads): blends towards snow by SNOW * amount,
// with a little noise so it reads as drifts, not paint. Chains any existing shader patch.
export function snowify(m, amount = .85) {
  if (!m || m.userData.snowy) return; m.userData.snowy = true;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (shader, r) => {
    prev?.call(m, shader, r);
    shader.uniforms.rocSnowCover = SNOW; shader.uniforms.rocSnowAmt = {value: amount};
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnowW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnowW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rocSnowCover, rocSnowAmt; varying vec3 vSnowW;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { float n = fract(sin(dot(floor(vSnowW.xz * 1.7), vec2(12.9898, 78.233))) * 43758.5453);
          float k = clamp(rocSnowCover * rocSnowAmt * (.85 + .3 * n), 0., 1.);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90, .92, .96) * (.94 + .06 * n), k); }`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|snow' + amount; m.needsUpdate = true;
}

export class Weather {
  // api: {scene, camera, renderer, sun, sunDir, probe, air, sky (ShaderMaterial with top/bottom), fog, haze (Color), fx (facade sky colours), crown, road, walk, low}
  constructor(api) {
    this.api = api; this.season = 'summer'; this.kind = 'sun'; this.time = 'day'; this.auto = true; this.next = 240; this.blend = 1;
    const n = api.low ? 1500 : 4000;
    // Rain: short streaks; snow: soft flakes. Both live in a box that follows the camera.
    const rp = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 70, y = Math.random() * 40, z = (Math.random() - .5) * 70; rp.set([x, y, z, x + .05, y - .9, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({color: 0xaebac4, transparent: true, opacity: .45, depthWrite: false}));
    const sp = new Float32Array(n * 3); for (let i = 0; i < n; i++) sp.set([(Math.random() - .5) * 70, Math.random() * 40, (Math.random() - .5) * 70], i * 3);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const flake = document.createElement('canvas'); flake.width = flake.height = 32; const g = flake.getContext('2d');
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, '#fff'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({size: .32, map: new THREE.CanvasTexture(flake), transparent: true, depthWrite: false, opacity: .9}));
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; api.scene.add(o); }
    this.road0 = {color: api.road.color.clone(), rough: api.road.roughness};
    this.walk0 = {color: api.walk.color.clone(), rough: api.walk.roughness};
    this.patchCrown(api.crown);
    for (const [m, k] of api.snowy || []) snowify(m, k);
  }
  // Trees: recolour the foliage per season (each tree gets its own red, orange or yellow in fall; some lilac in spring).
  patchCrown(m) {
    const prev = m.onBeforeCompile;
    // Alpha-to-coverage smooths leaves only on a multisampled attachment.
    // The composer uses MSAA, but direct review, the water mirror and other
    // single-sample passes don't. Keep the exact atlas, geometry and MSAA
    // shader; use ordinary opaque alpha-test on a single-sample target.
    const leafMSAA={value:0},defaultMSAA=new WeakMap(),prevDraw=m.onBeforeRender;
    if(m.alphaToCoverage)m.onBeforeRender=function(renderer,...args){
      prevDraw?.call(this,renderer,...args);
      const rt=renderer.getRenderTarget();
      if(rt)leafMSAA.value=rt.samples>1?1:0;
      else{
        if(!defaultMSAA.has(renderer))defaultMSAA.set(renderer,!!renderer.getContext().getContextAttributes()?.antialias);
        leafMSAA.value=defaultMSAA.get(renderer)?1:0;
      }
    };
    m.onBeforeCompile = (shader, r) => {
      prev?.(shader, r);
      Object.assign(shader.uniforms, {sSight: SIGHT, sTint: SEASON.tint, sMix: SEASON.mix, sFall: SEASON.fall, sBloom: SEASON.blossom, sSnow: SNOW,sWind:TREE_WIND,sWinter:TREE_WINTER,sLeafMSAA:leafMSAA});
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rocSeason; uniform float sWind; varying vec3 vSeason; varying vec3 vTreePos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTreePos = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz;\nvSeason=rocSeason;\nfloat breeze=sin(sWind*1.3+dot(vTreePos.xz,vec2(.17,.11)))+.33*sin(sWind*2.7+vTreePos.x*.28);\ntransformed.xz+=vec2(.006,.004)*breeze*pow(max(0.,position.y),2.);\nvLeafW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;')
        .replace('varying vec3 vTreePos;', 'varying vec3 vTreePos; varying vec3 vLeafW;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sTint, sSight; uniform float sMix, sFall, sBloom, sSnow,sWinter,sLeafMSAA; varying vec3 vTreePos; varying vec3 vLeafW; varying vec3 vSeason;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          if(sWinter>.5 && vSeason.x<.5) discard;
          { // leaves near the camera or between it and the player dissolve (dithered) so the view stays clear
            vec3 ab = sSight - cameraPosition; float t = clamp(dot(vLeafW - cameraPosition, ab) / max(dot(ab, ab), 1e-3), 0., 1.);
            float off = distance(vLeafW, cameraPosition + ab * t), dc = distance(vLeafW, cameraPosition);
            float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            float keep = min((dc - 2.) / 3., t < .97 ? (off - 1.2) / 2.2 : 1.);
            if (n > keep) discard; }
          { float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11)); float h = fract(sin(dot(floor(vTreePos.xz), vec2(12.9898,78.233))) * 43758.5453);
            vec3 red = vec3(.56,.11,.06), orange = vec3(.76,.31,.07), gold = vec3(.82,.54,.13), green = vec3(.30,.36,.11);
            // The spray keeps its hue as the wind bends it. Offset repeated crowns by tree.
            float turn = fract(vSeason.z + h), late = fract(h * 7.3);
            vec3 fall = h < .30 ? mix(red, orange, turn * .55) : h < .66 ? mix(orange, turn < .5 ? red : gold, turn * .5) : mix(gold, orange, turn * .4); fall = mix(fall, green, step(.72, turn) * late * .75);
            vec3 bloom = h < .4 ? vec3(.74,.5,.9) : h < .6 ? vec3(.98,.76,.88) : vec3(.55,.85,.35);
            float lit = clamp(lum * 7., .35, 1.35); vec3 c = mix(diffuseColor.rgb * sTint, lit * fall, sFall*(1.-vSeason.x)); c = mix(c, lit * bloom, sBloom*vSeason.y*smoothstep(.42,.8,turn));
            c = mix(c, vec3(.93,.95,.98), sSnow * .35 * step(.5, lum * 5.));
            diffuseColor.rgb = mix(diffuseColor.rgb * 1.25, c, sMix); }`)
        .replace('#include <alphatest_fragment>', `#if defined(USE_ALPHATEST) && defined(ALPHA_TO_COVERAGE)
          if (sLeafMSAA < .5) {
            if (diffuseColor.a < alphaTest) discard;
            diffuseColor.a = 1.0;
          } else {
            #include <alphatest_fragment>
          }
          #else
          #include <alphatest_fragment>
          #endif`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); // both faces of a leaf card belong to the same crown surface
    };
    m.customProgramCacheKey = () => 'roc-crown-season-v9'; m.needsUpdate = true;
    this.crownMat = m;
  }
  set(settings) {
    this.season = settings.season === 'auto' || !settings.season ? calendarSeason() : settings.season;
    this.auto = settings.weather === 'auto';
    if (!this.auto) this.kind = SKIES[settings.weather] ? settings.weather : 'sun'; else if (!this.started) this.kind = pickWeather(this.season); // an unknown name (old or hand-edited setting) must not stop the game
    if (!TIMES[settings.time]) settings = {...settings, time: 'day'};
    this.started = true; this.time = settings.time || 'day';
    this.apply();
  }
  // Continuous clock (world_sim.skyAt): blend between two time presets. sky = {a, b, t}.
  setSky(sky) { this.sky = sky; this.time = sky.t < .5 ? sky.a : sky.b; this.apply(); }
  apply() {
    const a = this.api, [top, haze, fogK] = SKIES[this.kind];
    // Everything that depends on the time preset, computed for one preset and blended between two.
    // Urban skyglow is a diffuse-light estimate, not bright moonlight or a surveyed
    // photometric measurement. Preserve the subdued night sky and the existing
    // direct sunlight level, but allow reflected city light to reveal streets
    // and silhouettes; the same meter and shaders still handle every preset.
    const look = time => {
      const [dir, sunC, skyTint, exposure] = TIMES[time], tint = new THREE.Color(skyTint);
      const topC = new THREE.Color(top).multiply(tint), hazeC = new THREE.Color(haze).lerp(new THREE.Color(skyTint), time === 'day' ? 0 : .35);
      if (time === 'dusk') { topC.multiplyScalar(.55); hazeC.multiplyScalar(.8); }
      if (time === 'night') { topC.multiplyScalar(.16); hazeC.multiplyScalar(.22); }
      return {dir: new THREE.Vector3(...dir).normalize(), sunC: new THREE.Color(sunC), tint, exposure, topC, hazeC, dark: {day: 0, golden: .15, dusk: .75, night: 1}[time] ?? 0,
        sunK: {golden:.34,dusk:.002,night:.000001}[time] ?? 1, skyK: {golden:.46,dusk:.028,night:.000045}[time] ?? 1};
    };
    const sky = this.sky && this.sky.a !== this.sky.b ? this.sky : null, A = look(sky ? sky.a : this.time), B = sky ? look(sky.b) : A, t = sky ? sky.t : 0, mix = (x, y) => x + (y - x) * t;
    const topC = A.topC.clone().lerp(B.topC, t), hazeC = A.hazeC.clone().lerp(B.hazeC, t), tint = A.tint.clone().lerp(B.tint, t), exposure = mix(A.exposure, B.exposure);
    this.targetNight = mix(A.dark, B.dark);
    a.sky.uniforms.top.value.copy(topC); a.sky.uniforms.bottom.value.copy(hazeC);
    if (a.sky.uniforms.cover) { a.sky.uniforms.cover.value = CLOUDS[this.kind][0]; a.sky.uniforms.cloudDark.value = CLOUDS[this.kind][1]; } a.haze.copy(hazeC); a.fog.color.copy(hazeC);
    a.fog.near = a.viewDistance * .18 * fogK; a.fog.far = a.viewDistance * (.5 + .45 * fogK); // soft aerial haze from ~50 m: depth like the references
    a.fx.skyTop.copy(topC); a.fx.skyHorizon.copy(hazeC); WET_SKY_TOP.value.copy(topC); WET_SKY_HORIZON.value.copy(hazeC);
    a.sunDir.copy(A.dir.clone().lerp(B.dir, t).normalize()); a.sun.color.copy(A.sunC.clone().lerp(B.sunC, t));
    illuminate(a,this.kind,mix(A.sunK,B.sunK),mix(A.skyK,B.skyK),topC.clone().lerp(hazeC,.38),exposure);
    if (a.renderer.shadowMap) a.renderer.shadowMap.needsUpdate = true;
    // Seasons for trees and ground.
    const s = this.season;
    SEASON.mix.value = s === 'summer' ? 0 : 1; SEASON.fall.value = s === 'fall' ? 1 : 0; SEASON.blossom.value = s === 'spring' ? .85 : 0;
    SEASON.tint.value.set(s === 'spring' ? 0xc9f0a0 : 0xffffff);
    TREE_WINTER.value = s === 'winter' ? 1 : 0; this.crownMat.visible = true; // deciduous leaves hidden; evergreens remain
    this.targetSnow = this.kind === 'snow' ? 1 : s === 'winter' ? .7 : 0;
    this.targetWet = this.kind === 'rain' || this.kind === 'wet' ? 1 : this.kind === 'snow' ? .4 : 0; // wet: just after rain, puddles and reflections without falling rain
    this.rain.visible = this.kind === 'rain'; this.snow.visible = this.kind === 'snow';
  }
  tick(dt) {
    const a = this.api, c = a.camera.position; TREE_WIND.value=(TREE_WIND.value+Math.min(.1,dt))%4096;
    if (this.auto && (this.next -= dt) <= 0) { this.next = 180 + Math.random() * 240; const k = pickWeather(this.season); if (k !== this.kind) { this.kind = k; this.apply(); a.onChange?.(k); } }
    SNOW.value += ((this.targetSnow ?? 0) - SNOW.value) * Math.min(1, dt * .25);
    WET.value += ((this.targetWet ?? 0) - WET.value) * Math.min(1, dt * .3);
    NIGHT.value += ((this.targetNight ?? 0) - NIGHT.value) * Math.min(1, dt * .5);
    // Wet asphalt: darker and glossy, so lamps and sky reflect in it; sidewalks darken a little.
    a.road.roughness = this.road0.rough + (.47 - this.road0.rough) * WET.value; a.road.color.copy(this.road0.color).multiplyScalar(1 - .19 * WET.value);
    a.walk.roughness = this.walk0.rough + (.58 - this.walk0.rough) * WET.value; // damp, not mirror-like
    a.walk.color.copy(this.walk0.color).multiplyScalar(1 - .2 * WET.value).lerp(new THREE.Color(.95, .96, .98), SNOW.value * .5);
    if (this.rain.visible) { this.rain.position.set(c.x, c.y - 20, c.z); const p = this.rain.geometry.attributes.position, arr = p.array;
      for (let i = 0; i < arr.length; i += 6) { arr[i + 1] -= 22 * dt; arr[i + 4] -= 22 * dt; if (arr[i + 4] < 0) { arr[i + 1] += 40; arr[i + 4] += 40; } } p.needsUpdate = true; }
    if (this.snow.visible) { this.snow.position.set(c.x, c.y - 20, c.z); const p = this.snow.geometry.attributes.position, arr = p.array, t = performance.now() / 1000;
      for (let i = 0; i < arr.length; i += 3) { arr[i + 1] -= 1.3 * dt; arr[i] += Math.sin(t + i) * .4 * dt; if (arr[i + 1] < 0) arr[i + 1] += 40; } p.needsUpdate = true; }
  }
  get label() { return {sun: 'Sunny', gloom: 'Gloomy', rain: 'Rain', wet: 'After the rain', snow: 'Snow'}[this.kind] + ' · ' + this.season[0].toUpperCase() + this.season.slice(1); }
}
