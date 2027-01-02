// Photographic buildings: modelled facades with baked sky light (tools/photoreal/gamepack.py), streamed by location.
//
//   cells/<i>_<j>.json   what stands in one 1024 m square: ids, outlines for collision, mean colour. Loaded a square at a time, before its streets are built.
//   block                the outline in the wall's mean colour: there at once, so the skyline never has a gap while a model loads.
//   far.bin.gz           everything you can make out from down the street. Loaded within the view distance.
//   near.bin.gz          sills, mouldings, sash bars. Loaded within REACH, dropped when you walk away.
// Pictures (brick, stone ...) are shared by all buildings, counted, and freed when nothing on screen uses them.
// Everything that depends on the hour or the weather comes from the game. Shapes are read from photographs and LiDAR; the rooms behind the glass are invented.
import * as THREE from '/vendor/three.module.min.js';
import {FX, FX_SKY} from '/facade_fx.js';
import {NIGHT} from '/weather.js';
import {loadSigns} from '/signs3d.js';
import {shrubMesh} from '/shrub3d.js';
const BASE = new URL('./photoreal/', import.meta.url).href, V = new URL(import.meta.url).search /* the web build's version */;
const state = new Map(), entries = new Set(), cells = new Map(), shared = {}, night = {get value() { return NIGHT.value; }}; // state: osm id -> entry; one entry may stand on several outlines
let gpu = '', index = null, low = false, scene = null, changed = () => {}, view = 500, active = null, white = null;
const REACH = () => low ? 55 : 130;

// ---- pictures
const TILE = {rockface: [4.8, 3.2], rubble: [4.8, 3.2], brick: [4.88, 3.2], stone: [4.8, 3.2], pale: [4.8, 3.3], buff: [4.88, 3.2], copper: [3, 3], dial: [1, 1], flag: [1, 1], plain: [2.5, 2.5], flaked: [4.88, 3.25], osb: [1.22, 1.22], rust: [3, 3], painted: [2.44, 1.625], common: [2.44, 1.625]};
const NORMAL = {painted: 'common', flaked: 'common', dial: null, flag: null}, SHRINK = {stone: 1024, pale: 1024, flaked: 1024, rubble: 1024, rockface: 1024}; // ordinary, painted and flaking brick share one set of joints; Low loads some pictures at half size
const pictures = new Map(); // file -> {use, pending, promise, tex, idle}
const RETRY_LIMIT = 5;
const retryDelay = fails => Math.min(30000,2000*2**Math.max(0,fails-1));
async function picture(file, srgb, width = 0) {
  let p = pictures.get(file);
  if (!p) { p = {use: 0, pending: 0, idle: performance.now()}; pictures.set(file, p); p.promise = (async () => {
    if (gpu && (srgb || low) && !/macro|detail/.test(file)) try { // packed for the graphics card in the worker: an eighth of the memory
      const format=gpu, d = await unpack('picture', BASE+'tex/'+file+V, width, format), t = new THREE.CompressedTexture(d.mips, d.width, d.height, format === 's3tc' ? THREE.RGB_S3TC_DXT1_Format : THREE.RGB_ETC2_Format); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = low ? 4 : 16; t.userData.bytes = d.mips.reduce((s, m) => s+m.data.length, 0); t.needsUpdate = true; p.tex = t; p.idle=performance.now(); return t;
    } catch (e) { gpu = ''; console.info('Pictures are used unpacked', e.message); }
    const r = await fetch(BASE+'tex/'+file+V); if (!r.ok) throw Error(file+' '+r.status); const blob = await r.blob(), opt = {imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none'};
    let bmp = await createImageBitmap(blob, opt); if (width && bmp.width > width) { const h = Math.round(bmp.height*width/bmp.width); bmp.close(); bmp = await createImageBitmap(blob, {...opt, resizeWidth: width, resizeHeight: h, resizeQuality: 'high'}); }
    const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = low ? 4 : 16; t.needsUpdate = true; t.userData.bytes = bmp.width*bmp.height*4*1.33; p.tex = t; p.idle=performance.now(); return t; })().catch(e => { if(pictures.get(file)===p)pictures.delete(file); throw e; }); }
  p.idle=performance.now();return p.promise;
}
// Hold the exact record during async fetch, decoding, material creation and
// the next draw. A freshly loaded texture may arrive after 45 seconds on a
// slow laptop; no active decode or material dependency is eligible for GC.
function holdPicture(...args) {
  const promise=picture(...args),record=pictures.get(args[0]);record.pending++;
  return {promise,record,release(){record.pending--;record.idle=performance.now();}};
}
function sharedPictures() {
  if(shared.ready)return shared.ready;
  const leases=[holdPicture('macro.webp',false),holdPicture('detail.webp',false)];
  const request=Promise.all(leases.map(l=>l.promise)).then(([a,b])=>{
    shared.macro=a;shared.detail=b;
    for(const lease of leases)lease.record.use++;
    shared.fails=0;shared.retryAt=0;
  }).catch(err=>{
    if(shared.ready===request)shared.ready=null;
    shared.fails=(shared.fails||0)+1;shared.retryAt=performance.now()+retryDelay(shared.fails);
    throw err;
  }).finally(()=>leases.forEach(l=>l.release()));
  shared.ready=request;return request;
}
function prunePictures(now) {
  for(const [f,p] of pictures)if(p.tex&&p.pending===0&&p.use<=0&&now-p.idle>45000){
    p.tex.dispose();if(!p.tex.isCompressedTexture)p.tex.image?.close?.();pictures.delete(f);
  }
}
const filesOf = name => { const n = name in NORMAL ? NORMAL[name] : name; return [[name+'_c.webp', true, low ? SHRINK[name] : 0], ...(n ? [[n+'_n.jpg', false, 0]] : [])]; };
const count = (names, by) => { for (const n of names) for (const [f] of filesOf(n)) { const p = pictures.get(f); if (p) { p.use += by; p.idle = performance.now(); } } };

// ---- walls: one material per picture and building; paint colour, roughness, weathering and metal travel with each vertex
const WALL_V = `attribute vec4 paint; varying vec3 prTint, prKind;\nvarying float prHeight;\n`, WALL_V2 = `#include <begin_vertex>
  prHeight = position.y;
  prTint = paint.rgb * paint.rgb * 2.6; { float a = floor(paint.a * 255. + .5), metal = step(127.5, a); a -= metal * 128.; float w = floor(a / 32.); prKind = vec3((a - w * 32.) / 31., w < .5 ? 0. : w < 1.5 ? .45 : w < 2.5 ? .7 : 1., metal * .45); }`;
const WALL_PARS = `uniform sampler2D prMacro, prDetail; uniform vec2 prTile; uniform float prBounce, prNight, prBias; varying vec3 prTint, prKind; vec3 prGrain; float prClose;\nvarying float prHeight;\n`;
const WALL = `
{ vec4 texel = texture2D(map, vMapUv, prBias); 
#ifdef PR_PLAIN
  float prSmooth = prKind.y < .1 && prKind.x < .62 ? .85 : 0.; texel.rgb = mix(texel.rgb, vec3(.227), prSmooth);
#else
  const float prSmooth = 0.;
#endif
  diffuseColor.rgb *= texel.rgb * prTint; vec2 m = vMapUv * prTile; float sky = texture2D(aoMap, vAoMapUv).r, prWeather = prKind.y; vec3 a = texture2D(prMacro, m * .043).rgb, b = texture2D(prMacro, m * .0113 + .37).rgb;
  // fine grain up close: sand, pinholes, tool marks. Two scales, so no wall goes soft when you walk up to it.
  prClose = 1. - smoothstep(3., 22., length(vViewPosition)); prGrain = prClose > .001 ? mix(texture2D(prDetail, m * .55).rgb, texture2D(prDetail, m * 2.4).rgb, .62) - .5 : vec3(0.); diffuseColor.rgb *= 1. + prGrain.r * .62 * prClose;
  diffuseColor.rgb *= mix(.80 + .26 * a.r + .14 * b.r, 1., prSmooth); prGrain *= 1. - .7 * prSmooth;
  if (prWeather > .1) { // soot where the sky cannot reach, rain streaks, and the paler and darker patches of an old wall
    float streak = texture2D(prMacro, vec2(m.x * .16, m.y * .012)).g, soot = 1. - smoothstep(.20, .80, sky);
    diffuseColor.rgb *= mix(1., .50 + .30 * streak, soot * .8 * prWeather); diffuseColor.rgb *= 1. - .16 * smoothstep(.55, .85, streak);
    float pale = smoothstep(.60, .74, texture2D(prMacro, m * .019 + .11).r), dark = prWeather * smoothstep(.62, .78, texture2D(prMacro, m * vec2(.031, .024) + .6).r);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + .018, pale * .7) * (1. - .16 * dark); } }`;
const BOUNCE = `
#include <aomap_fragment>
{ float sunny = smoothstep(.0, .5, dot(reflectedLight.directDiffuse, vec3(.33)) / max(.02, dot(diffuseColor.rgb, vec3(.33))));
  reflectedLight.indirectDiffuse *= 1. + prBounce * (1. - prNight) * mix(1., .25, sunny) * vec3(1.0, .93, .82);
  // At night the light comes from the street: walls fall dark above the lamps (amount judged by eye against the owner's dusk photographs).
  reflectedLight.indirectDiffuse *= 1. - prNight * mix(.12, .62, smoothstep(5., 24., prHeight)); reflectedLight.indirectSpecular *= 1. - .5 * prNight;
#ifdef PR_METROPOLITAN
  // Painted fins, not the glass/arch: a faint local wash largely falling away up the tower.
  // Its teal hue follows the model's photo references; intensity and reach are estimates.
  float wash = mix(.25, 1., 1. - smoothstep(2., 46., max(0., prHeight)));
  if (prKind.x < .01) reflectedLight.indirectDiffuse += diffuseColor.rgb * prNight * wash * vec3(.014, .048, .040);
#endif
#ifdef PR_CROWN
  vec3 lamp = vec3(0.); PR_CROWN_LIGHT
  reflectedLight.indirectDiffuse += lamp * smoothstep(.25, .9, prNight);
#endif
}`; // sunlit pavement and the buildings opposite light the shaded side; the game's sky probe does not know about them
// Night lighting of four towers, drawn from the owner's dusk photographs: colours and where it falls are from the pictures, strength is an estimate.
// prAt is the building's own frame: x along the front, y up, z away from the back (minus the model's y). It costs nothing on other buildings.
const CROWNS = {
  // Legacy Tower: the gables under the folded roof glow orange
  legacy: `if (prAt.y > 90.3 && prAt.y < 98.6 && prKind.x > .01) { float c = min(abs(prAt.x - 49.), abs(-prAt.z + 23.)); lamp = vec3(1., .30, .055) * (.34 + .5 * smoothstep(99., 90., prAt.y)) * (.55 + .45 * smoothstep(17., 2., c)); }`,
  // Times Square Building: floodlights at the foot of the cube shine up the stone fins and the wings
  timessq: `if (prAt.y > 46. && length(prAt.xz - vec2(41., -8.6)) < 10.) { float h = prAt.y - 49.; lamp = diffuseColor.rgb * vec3(1.45, 1.22, .50) * mix(1.5, .34, smoothstep(0., 17., h)) * smoothstep(-3., 1., h) * (.6 + .4 * (1. - abs(prUp))) + step(64., prAt.y) * vec3(.10, .10, .065) * smoothstep(80., 64., prAt.y); }`,
  // First Federal Plaza: a blue ring under the brim of the round top
  firstfed: `{ float q = length(prAt.xz - vec2(36.4, -39.7)); if (q < 18.2 && prAt.y > 79.5 && prAt.y < 84.3) lamp = vec3(.025, .13, 1.) * mix(.12, 1.25, smoothstep(79.5, 82.6, prAt.y)) * mix(1., .45, smoothstep(14.2, 17.7, q)); }`,
  // Kodak Tower: floodlights behind the parapet on the metal roof and the lantern, a little on the loggia (amount estimated)
  kodak: `if (prAt.y > 75. && abs(prAt.x - 18.75) < 20. && abs(-prAt.z - 13.45) < 15.) lamp = diffuseColor.rgb * vec3(1.35, 1.1, .72) * (prAt.y > 97. ? 1.5 : prAt.y > 86. ? .5 * smoothstep(97., 86., prAt.y) + .1 : .5);`,
  // Aqueduct Building: a blue line along the roof edge and a floodlit Mercury
  aqueduct: `if (prAt.y > 31.03 && prAt.y < 31.36) lamp = vec3(.03, .16, 1.) * 1.3; else if (prAt.y > 42. && length(prAt.xz - vec2(33.25, -46.25)) < 3.6) lamp = diffuseColor.rgb * vec3(1.3, 1.1, .66) * (prAt.y > 50. ? 4.2 : .5);`,
  // Tower 280: warm lines of light along the eaves, the glass top and the framed box
  tower280: `{ float w = .11 + fwidth(prAt.y) * .7, l = max(1. - smoothstep(w, w * 1.6, abs(prAt.y - 52.38)), 1. - smoothstep(w, w * 1.6, abs(prAt.y - 67.84))); if (-prAt.z < 13.8 && prAt.x > -6.2) { l = max(l, 1. - smoothstep(w, w * 1.6, abs(prAt.y - 55.75))); if (prAt.y > 51.4) l = max(l, 1. - smoothstep(w, w * 1.6, min(abs(prAt.x + 5.9), abs(prAt.x - 20.3)))); } lamp = vec3(1.5, 1.02, .36) * l * step(51.3, prAt.y); }`,
};
const SHADE = `
{ float open = texture2D(aoMap, vAoMapUv).r; reflectedLight.directDiffuse *= smoothstep(.12, .50, open); reflectedLight.directSpecular *= smoothstep(.12, .50, open); }`; // Low has no sun shadows: deep corners still go dark
// The authored American flag meshes use u=0 at the hoist and v=1
// at the top (see tests/test_flag_orientation.py). The pole is a separate
// steel material; flags with no unambiguous cloth material are not animated.
// One shared clock, no CPU vertex rebuild. Both faces receive exactly the
// same displacement (no normal-direction sign flip on the reverse face).
const FLAG_WIND_GLSL = `
  float fly = clamp(uv.x, 0., 1.);
  float wave = (sin(prFlagTime*2.15-fly*9.3+uv.y*2.9) + .38*sin(prFlagTime*3.67-fly*17.1+uv.y*5.1));
  float weight = fly*fly;
  transformed += vec3(.065,.021,-.045)*wave*weight;
`;
function applyFlagWind(p) {
  p.uniforms.prFlagTime=clock;
  p.vertexShader='uniform float prFlagTime;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+FLAG_WIND_GLSL);
}
let flagDepth;
function flagShadowMaterial(){
  if(!flagDepth){
    flagDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
    flagDepth.defines={USE_UV:''};
    flagDepth.onBeforeCompile=applyFlagWind;flagDepth.customProgramCacheKey=()=> 'roc-flag-wind-depth-v1';
  }
  return flagDepth;
}
function wallMaterial(name, ao, metropolitan = false, crown = '') {
  const [c, n] = filesOf(name).map(([f]) => pictures.get(f).tex), flaked = name === 'flaked', flag = name === 'flag';
  const m = new THREE.MeshStandardMaterial({map: c, normalMap: n || null, aoMap: ao, roughness: 1, metalness: 1, side: name === 'flag' ? THREE.DoubleSide : THREE.FrontSide}); m.userData.clean = true; m.normalScale.setScalar(name === 'plain' ? .5 : 1);
  if (name === 'plain') m.defines.PR_PLAIN = 1;
  if (metropolitan) m.defines.PR_METROPOLITAN = 1; if (crown) m.defines.PR_CROWN = 1;
  m.onBeforeCompile = p => {
    p.uniforms.prMacro = {value: shared.macro}; p.uniforms.prDetail = {value: shared.detail}; p.uniforms.prTile = {value: new THREE.Vector2(...TILE[name])}; p.uniforms.prBounce = {value: 2.3}; p.uniforms.prNight = night; p.uniforms.prBias = {value: low ? -.5 : -.75};
    if (crown) { p.vertexShader = 'varying vec3 prAt; varying float prUp;\n'+p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nprAt = position; prUp = normal.y;'); p.fragmentShader = 'varying vec3 prAt; varying float prUp;\n'+p.fragmentShader; }
    p.vertexShader = WALL_V+p.vertexShader.replace('#include <begin_vertex>', WALL_V2+(flaked ? '\nvNormalMapUv *= 2.;' : '')); if(flag)applyFlagWind(p);
    p.fragmentShader = WALL_PARS+p.fragmentShader.replace('#include <map_fragment>', WALL).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp((prKind.x < .01 ? .5 : prKind.x) - prGrain.r * .3 * prClose, .05, 1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = prKind.z;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef USE_NORMALMAP_TANGENTSPACE\nnormal = normalize(normal + tbn * vec3(prGrain.gb * .95 * prClose, 0.));\n#endif').replace('#include <aomap_fragment>', BOUNCE.replace('PR_CROWN_LIGHT', crown ? CROWNS[crown] : '')+(low ? SHADE : '')); };
  m.customProgramCacheKey = () => 'roc-photoreal-12'+low+flaked+metropolitan+crown+flag; return m;
}
const GLASS = `
#include <emissivemap_fragment>
{ vec3 Nw = normalize(prN), V = normalize(prP - cameraPosition), T = normalize(cross(vec3(0., 1., 0.), Nw)); float id = floor(prX.x + .5), kind = floor(prX.y + .5); bool blue = kind > 19.5; if (blue) kind -= 14.; bool shop = kind > 1.5 && kind < 3.5; float lit = mod(kind, 2.);
  float h0 = prH(id), h2 = prH(id + 5.); lit = max(lit, prNight * step(h2, shop ? .85 : .36)) * prLived;
  vec2 q = prUv + id * 3.1; vec2 b = vec2(sin(q.x * 2.3 + 1.7 * sin(q.y * 1.1 + id)), sin(q.y * 2.7 + 1.5 * sin(q.x * 1.4 + id * 2.))) * .0009; vec3 n = normalize(Nw + T * (b.x + (h0 - .5) * .007) + vec3(0., b.y + (prH(id + 7.) - .5) * .007, 0.));
  vec3 R = reflect(V, n); float c = clamp(-dot(V, n), 0., 1.), F = .20 + .80 * pow(1. - c, 5.); vec3 sky = fxSky(R); float day = clamp(dot(fxSkyHorizon, vec3(.33)), 0., 1.2);
  // the room: a box behind each window, ceiling lights, a back wall, dark furniture
  vec3 W = shop ? vec3(7.2, 5.3, 9.) : vec3(5.6, 3.5, 7.), r = vec3(dot(V, T), V.y, -dot(V, Nw)), p = vec3(clamp(prUv.x, .02, W.x - .02), clamp(prUv.y, .02, W.y - .02), 0.), far = mix(vec3(0.), W, step(0., r)), t3 = (far - p) / (abs(r) + 1e-5) * sign(r + 1e-9);
  float t = min(min(t3.x, t3.y), t3.z); vec3 h = p + r * t; vec3 lamp = mix(vec3(1., mix(.93, .84, prNight), mix(.82, .58, prNight)), vec3(1., .74, .46), shop ? .7 : step(.6, prH(id * 1.7))), wall = mix(vec3(.60, .58, .53), vec3(.50, .45, .38), h0), col, em = vec3(0.);
  if (t == t3.y) { if (r.y > 0.) { col = vec3(.6); vec2 g = fract(vec2(h.x / 1.85, h.z / 2.6)); em = lamp * smoothstep(.42, .44, g.x) * smoothstep(.58, .56, g.x) * smoothstep(.12, .14, g.y) * smoothstep(.88, .86, g.y) * lit * 1.4; } else col = vec3(.22, .19, .16); }
  else if (t == t3.z) { float x = fract(h.x / W.x + h0); col = mix(wall, vec3(.1, .08, .07), step(.3, x) * step(x, .47) * step(h.y, 2.2)); } else col = wall * .9;
  vec3 room = col * ((.012 + lit * .15) + day * .09 * exp(-h.z / 2.)) * mix(vec3(1.), lamp, lit * .7) + em;
  float burn = 1. + prNight * lit * (shop ? 1.6 : 3.2); room *= burn; // the eye opens up at night: rooms read far brighter than walls
  for (int i = 0; i < 2; i++) { float z = i == 0 ? 1.25 + h0 : 3.4 + h0, tt = z / max(r.z, 1e-4); if (tt > 0. && tt < t) { vec3 k = p + r * tt; float s = k.x / (shop ? .8 : 1.1) + float(i) * 3.7, cell = floor(s), top = (shop ? .9 : .72) + prH(cell + id) * (shop ? 1. : .55); if (k.y < top && fract(s) > .12 && prH(cell * 3.1 + id) > .3) { room = mix(vec3(.07), vec3(.32, .26, .2), prH(cell + 9.) * .8) * burn * (.012 + lit * .15 + day * .1 * exp(-z / 2.)); t = tt; } } }
  // coated office glass (4 bronze, 6 smoke, 8 the dark panel between floors, 20 blue mirror): mostly mirror, every pane a slightly different batch
  vec3 coat = vec3(1.), through = vec3(.86, .93, .90); if (kind > 3.5) { bool bronze = kind < 5.5, panel = kind > 7.5; F = (panel ? .2 : bronze ? .56 : blue ? .62 : .34) + (panel ? .5 : .4) * pow(1. - c, 5.);
    coat = panel ? vec3(.50, .53, .52) : bronze ? (h0 < .09 ? vec3(.40, .47, .52) : h0 < .27 ? vec3(.86, .60, .68) : vec3(.70, .60, .63) * (.9 + .2 * h2)) : (blue ? vec3(.30, .50, .74) : vec3(.72, .74, .71)) * (.92 + .16 * h0); through = blue ? vec3(.12, .20, .30) : bronze ? vec3(.42, .33, .28) : vec3(.40, .43, .43); if (panel) room = vec3(.05, .056, .056) * (day + .02); }
  float cover = kind > 3.5 ? 0. : prX.z / 255.; vec3 cloth = vec3(.60, .57, .50) * (day * .62 + lit * prNight * .22) * (.9 + .2 * h2); room = mix(room, cloth, cover > .01 ? smoothstep(-.004, .004, prX.w / 255. - 1. + cover) * .96 : 0.);
  totalEmissiveRadiance += room * through * (1. - F) + sky * coat * F * mix(1., .55, smoothstep(0., .25, .25 - R.y) * .5);
  // the metal bars of a glass skin, filtered to the size of a pixel
  if (kind > 3.5) { vec2 e = prX.zw / 255., hw = vec2(.036, .022), f = max(fwidth(e), vec2(1e-4)), a = mix(clamp((hw - min(e, 1. - e)) / f + .5, 0., 1.), 2. * hw, smoothstep(.3, .9, f)); totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(.03) * day, 1. - (1. - a.x) * (1. - a.y)); } }`;
// Casino lights share the glass material, so they cost no extra draw: kind 10 chasing bulbs, 11 neon, 12 video wall, 13 polished gold, 14 jewel, 15 running tower light,
// 16 the gaming hall behind the doors (a drawn room, like the shop windows), 17 polished floor that mirrors the bulbs overhead.
// extra = (number, kind, colour 0-5, bulb spacing in cm or phase). Nothing blinks faster than about twice a second, and it stands still for people who ask for less motion.
const LIGHTS = `
#include <emissivemap_fragment>
if (prX.y > 21.5) { // kind 22: water falling from an outlet, uv = metres, v = 0 at the river. Three layers of strands sliding down over a dark opening
  float s = 0., day = clamp(dot(fxSkyHorizon, vec3(.33)), 0., 1.2); for (int i = 0; i < 3; i++) { float k = float(i), c = prUv.x * (7. + 6. * k) + prX.x + .25 * sin(prUv.y * 1.7 + k), id = floor(c), f = fract(c), v = prUv.y * (.55 + .3 * k) + prClock * (1.5 + .45 * k) + prH(id + k * 17.) * 9., u = fract(v), n = mix(prH(floor(v) + id * 3.1), prH(floor(v) + 1. + id * 3.1), u * u * (3. - 2. * u));
    s += mix(n * smoothstep(0., .4, f) * smoothstep(1., .6, f) * 1.6, .5, smoothstep(.9, 2.4, fwidth(c))); }
  float a = clamp(.52 * s - .02 + .5 * smoothstep(.7, 0., prUv.y), 0., 1.) * smoothstep(3.6, 2.9, prUv.y + .3 * sin(prUv.x * 6.3 + prX.x) + .15 * sin(prUv.x * 17.)); totalEmissiveRadiance += mix(vec3(.018, .022, .022), vec3(.60, .66, .67), a) * (day * .62 + .035); } else
if (prX.y > 9.5 && prX.y < 19.5) { float mode = floor(prX.y + .5) - 10., hue = floor(prX.z + .5), day = clamp(dot(fxSkyHorizon, vec3(.33)), 0., 1.2), glow = mix(.95, 1.35, prNight); vec3 N = normalize(prN), V = normalize(prP - cameraPosition), R = reflect(V, N), e = vec3(0.);
  vec3 au = vec3(1., .60, .15), ruby = vec3(1., .03, .06), pink = vec3(1., .08, .48), c = hue < .5 ? au : hue < 1.5 ? ruby : hue < 2.5 ? pink : hue < 3.5 ? vec3(1., .60, .24) : hue < 4.5 ? vec3(.04, .85, .32) : vec3(.10, .28, 1.);
  if (mode < .5) { vec2 g = prUv / (max(prX.w, 4.) * .01), id = floor(g), f = fract(g) - .5; float w = fwidth(g.x) + fwidth(g.y), r = length(f), on = mod(id.x + id.y - floor(prClock * 2.), 3.) < .5 ? .22 : 1.; e = c * .03 * (day + .1) + c * glow * mix((1. - smoothstep(.28, .32 + max(.06, w), r)) * on * (.8 + 1.3 * (1. - smoothstep(0., .24, r))), .34, smoothstep(.5, 1.4, w)); }
  else if (mode < 1.5) e = c * glow * (.88 + .12 * sin(prClock * 1.3 + prX.w));
  else if (mode < 2.5) { vec2 q = (floor(prUv / .11) + .5) * .11, l = abs(fract(prUv / .11) - .5); float a = atan(q.y, q.x), r = length(q), n = mod(prClock / 7., 3.), k = smoothstep(.86, 1., fract(n));
    vec3 s0 = mix(ruby * .45, au, smoothstep(.3, .7, .5 + .5 * sin(a * 16. + prClock * .9))) * (.62 + .38 * sin(r * 1.3 - prClock * 1.8)); vec2 d = abs(fract(q / 1.7 + vec2(0., prClock * .2)) - .5); vec3 s1 = mix(vec3(.09, 0., .15), au, smoothstep(.37, .31, d.x + d.y)) + pink * .5 * smoothstep(.16, .12, d.x + d.y);
    float w = sin(q.x * .55 + prClock * .8 + 1.5 * sin(q.y * .7 + prClock * .5)); vec3 s2 = mix(vec3(.20, 0., .30), vec3(1., .10, .30), .5 + .5 * w) + au * smoothstep(.9, 1., w); vec3 p = n < 1. ? mix(s0, s1, k) : n < 2. ? mix(s1, s2, k) : mix(s2, s0, k);
    e = p * mix(.75, 1.35, prNight) * mix(1.15 - .8 * smoothstep(.30, .5, max(l.x, l.y)), .85, smoothstep(.05, .16, fwidth(prUv.x) + fwidth(prUv.y))); }
  else if (mode < 3.5) { float f = pow(1. - clamp(-dot(V, N), 0., 1.), 4.), open = mix(.78, 1., texture2D(aoMap, vAoMapUv).r); vec3 g = mix(vec3(1., .52, .10), vec3(1., .86, .55), f), k = fxSky(R); k *= .35 + .75 * dot(k, vec3(.33)); e = g * open * (k * .8 + day * (.09 + .55 * pow(max(dot(N, vec3(-.45, .62, .64)), 0.), 2.)) + prNight * (.20 + .26 * abs(N.x) + .30 * max(-N.y, 0.) + .22 * f)); }
  else if (mode < 4.5) e = c * mix(.40, 1.15, prNight) * (.72 + .28 * sin(prClock * 1.6 + prX.x)) + fxSky(R) * (.12 + .5 * pow(1. - clamp(-dot(V, N), 0., 1.), 3.));
  else if (mode > 6.5) { bool rug = hue > 1.5; vec3 base = rug ? vec3(.24, .012, .02) : hue > .5 ? vec3(.42, .34, .23) : vec3(.035, .027, .03); float open = texture2D(aoMap, vAoMapUv).r, near = smoothstep(19., 5., length((prUv - vec2(23.5, 10.)) * vec2(.85, 1.)));
    e = base * (day * (.16 + .62 * open) + prNight * (.05 + .75 * near) * vec3(1., .72, .42) + day * near * .10); float t = 4.7 / max(R.y, .08); vec2 g = (prP.xz + R.xz * t) / .7, h = fract(g) - .5; float w = fwidth(g.x) + fwidth(g.y), F = rug ? 0. : .06 + .5 * pow(1. - clamp(-dot(V, N), 0., 1.), 4.);
    vec2 at = abs(prP.xz + R.xz * t - prP.xz); float under = near * smoothstep(16., 6., length(at) + length(prUv - vec2(23.5, 12.)) * .6); vec3 seen = mix(fxSky(R) * .8, vec3(1., .60, .24) * glow * mix(1. - smoothstep(.26, .36 + w, length(h)), .33, smoothstep(.5, 1.4, w)), under); e += seen * F * (rug ? 0. : 1.); }
  else if (mode > 5.5) { vec3 T = normalize(cross(vec3(0., 1., 0.), N)), W = vec3(21.6, 3.9, 11.), r = vec3(dot(V, T), V.y, -dot(V, N)), p = vec3(prUv, 0.), t3 = (mix(vec3(0.), W, step(0., r)) - p) / (abs(r) + 1e-5) * sign(r + 1e-9); float t = min(min(t3.x, t3.y), t3.z); vec3 h = p + r * t; float m = .62;
    if (t == t3.y) { if (r.y > 0.) { vec2 g = h.xz / .9, f = fract(g) - .5; e = vec3(.10, .045, .012) + vec3(1., .66, .30) * 1.5 * (1. - smoothstep(.16, .26, length(f))); } else { vec2 g = abs(fract(h.xz / 1.6) - .5); e = mix(vec3(.20, .012, .02), vec3(.42, .22, .05), smoothstep(.36, .30, g.x + g.y)) * .9; } } else { e = mix(vec3(.30, .14, .03), vec3(.52, .30, .09), step(.5, fract(h.x + h.z))) * (.5 + .22 * h.y); if (t == t3.z) e += vec3(1., .60, .24) * smoothstep(.12, .0, abs(h.y - 3.2)); }
    for (int i = 0; i < 3; i++) { float z = 2.6 + 2.9 * float(i), tt = z / max(r.z, 1e-4); vec3 k = p + r * tt; float q = k.x / .95 + float(i) * 7.3, c = floor(q), f = fract(q); if (tt > 0. && tt < t && k.y < 1.95 && abs(f - .5) < .43 && mod(c, 6.) > .5) { float n = prH(c + floor(prClock * .8 + prH(c)) * 3.7 + float(i) * 31.), d = max(abs(f - .5) * 2.6, abs(k.y - 1.32) * 2.6); vec3 u = n < .25 ? au : n < .5 ? pink : n < .75 ? vec3(.12, .45, 1.) : vec3(.10, .9, .45);
      e = d < 1. ? u * (.55 + .7 * step(.35, fract(k.y * 7. + n * 5.))) : k.y > 1.78 ? u * 1.3 : vec3(.055, .03, .035) + vec3(.35, .2, .05) * step(.39, abs(f - .5)); t = tt; } }
    e *= mix(.75, 1., prNight); e = mix(e, fxSky(R) * .5, .08 + .5 * pow(1. - clamp(-dot(V, N), 0., 1.), 5.)); }
  else { float t = fract(prUv.y / 34. - prClock * .15 + prX.w / 255.); e = mix(c, pink, .5 + .5 * sin(prClock * .2 + prUv.y * .035)) * glow * (.20 + 1.1 * smoothstep(.55, 1., t)); }
  totalEmissiveRadiance += e; } else
`;
const clock = {value: 0}, still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function glassMaterial(ao, dark) {
  const m = new THREE.MeshStandardMaterial({color: 0x050607, roughness: .06, metalness: 0, emissive: 0xffffff, envMapIntensity: 0, aoMap: ao}); m.userData.clean = true;
  m.onBeforeCompile = p => { Object.assign(p.uniforms, {fxSkyTop: {value: FX.skyTop}, fxSkyHorizon: {value: FX.skyHorizon}, fxGround: {value: FX.ground}, prNight: night, prClock: clock, prLived: {value: dark ? 0 : 1}});
    p.vertexShader = 'attribute vec4 extra; varying vec3 prP, prN; varying vec4 prX; varying vec2 prUv;\n'+p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nprP = (modelMatrix * vec4(position, 1.)).xyz; prN = mat3(modelMatrix) * normal; prX = extra; prUv = uv;');
    p.fragmentShader = 'varying vec3 prP, prN; varying vec4 prX; varying vec2 prUv; uniform float prNight, prLived, prClock; float prH(float n) { return fract(sin(n * 127.1) * 43758.5453); }\n'+FX_SKY+p.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vec3(0.);').replace('#include <emissivemap_fragment>', LIGHTS+GLASS.replace('#include <emissivemap_fragment>', '')); };
  m.customProgramCacheKey = () => 'roc-photoreal-glass-9'; return m;
}

// ---- files, unpacked in a worker
let worker = null, plain = null, calls = 0; const waiting = new Map();
function start() { if (worker !== null) return; try { worker = new Worker(new URL('./photoreal_decode.js', import.meta.url).href+V, {type: 'module'}); worker.onmessage = ({data: {n, r, error}}) => { const w = waiting.get(n); waiting.delete(n); if (w) error ? w.no(Error(error)) : w.ok(r); }; worker.onerror = e => { e.preventDefault?.(); worker = false; for (const w of waiting.values()) w.redo(); waiting.clear(); }; } catch { worker = false; } }
async function unpack(kind, ...args) {
  start(); const here = async () => { plain ||= import('/photoreal_decode.js'); return (await plain)[{part: 'loadPart', shade: 'loadShade', picture: 'loadPicture'}[kind]](...args); };
  return worker ? new Promise((ok, no) => { const n = ++calls; waiting.set(n, {ok, no, redo: () => here().then(ok, no)}); worker.postMessage({n, kind, args}); }) : here();
}
const url = (e, f) => `${BASE}${e.key}/${f}?v=${e.meta.v}`;

// ---- geometry: every quad in the city uses the same index list
let quads = null; const indexFor = n => { if (!quads || quads.count < n*6) { const N = Math.max(n, 16384, quads ? quads.count/3 : 0) | 0, a = new Uint32Array(N*6); for (let i = 0; i < N; i++) { const k = i*4, o = i*6; a[o] = k; a[o+1] = k+1; a[o+2] = k+2; a[o+3] = k; a[o+4] = k+2; a[o+5] = k+3; } quads = new THREE.BufferAttribute(a, 1); } return quads; };
// Open the Mercantile, business lobby and Clinton arcade in both exterior meshes.
// Each source quad has four private vertices. Collapse before upload so the shared
// index, UV/lighting atlas and both levels of detail stay in sync.
function openMercantile(p) {
  for(let i=0;i<p.length;i+=12) {
    const mid=k=>(p[i+k]+p[i+k+3]+p[i+k+6]+p[i+k+9])*.25;
    const x=mid(0),h=mid(1),z=mid(2);
    if(h>3.61||h<0)continue;
    const business=x>33.48&&x<37.82&&z< -1.26&&z> -1.51;
    const clinton=z< -44.31&&z> -48.24&&x>.08&&x<.45;
    const mercantile=x>=8.89&&x<=13.21&&
      ((z< -4 && z> -4.21) || (z< -.30 && z> -.40 && h<1.04));
    if(business||clinton||mercantile)
      for(let j=3;j<12;j++)p[i+j]=p[i+j%3];
  }
}
// A shop you can walk into: a box cut out of the facade where its door is (station3d.js gives the planes, in world space).
const doorways = new Map();
export function openDoorway(id, planes) { doorways.set(id, planes); }
function cutDoorway(e, m) { if (e.cut === undefined) e.cut = doorways.get(e.meta.id) || (e.meta.also || []).map(id => doorways.get(id)).find(Boolean) || null; if (e.cut && !m.clippingPlanes) { m.clippingPlanes = e.cut; m.clipIntersection = true; m.clipShadows = true; } return m; }
function meshes(e, part, d) {
  if(e.key==='sibley')openMercantile(d.position);
  const g = new THREE.Group(); g.name = part; let at = 0; d.bytes = 0;
  for (const [name, n] of e.meta[part].groups) {
    const geo = new THREE.BufferGeometry(), a = at*4, b = (at+n)*4, cut = (v, k) => { const c = v.slice(a*k, b*k); d.bytes += c.byteLength; return c; }; at += n;
    geo.setAttribute('position', new THREE.BufferAttribute(cut(d.position, 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(cut(d.normal, 4), 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(cut(d.uv, 2), 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(cut(d.uv1, 2), 2, true));
    geo.setAttribute(name === 'glass' ? 'extra' : 'paint', new THREE.BufferAttribute(cut(d.extra, 4), 4, name !== 'glass')); geo.setIndex(indexFor(n)); geo.setDrawRange(0, n*6); geo.computeBoundingSphere();
    for (const at of Object.values(geo.attributes)) at.onUpload(function () { if (this !== geo.attributes.position) this.array = null; }); // the graphics card has it now
    const o = new THREE.Mesh(geo, e.materials[name] ||= name === 'glass' ? glassMaterial(e.ao, e.meta.dark) : wallMaterial(name, e.ao, e.key === 'metropolitan', e.key in CROWNS ? e.key : '')); cutDoorway(e, o.material); o.name = name; if(name==='flag'){geo.boundingSphere.radius+=.13;o.customDepthMaterial=flagShadowMaterial();} o.castShadow = !low && name !== 'glass' && part === 'far'; o.receiveShadow = true; o.matrixAutoUpdate = false; g.add(o);
  }
  return g;
}
function drop(e, part) { const g = e[part]; if (!g) return; e[part] = null; e.body.remove(g); for (const o of g.children) { o.geometry.index = null; o.geometry.dispose(); } e.bytes[part] = 0; }
function setShrubs(e,near) {
  if(!e.meta.shrubs?.length || e.shrubs?.userData.near===near)return;
  const o=shrubMesh(e.meta.shrubs,near,low);if(!o)return;
  if(e.shrubs){e.body.remove(e.shrubs);e.shrubs.geometry.dispose();}
  e.shrubs=o;e.body.add(o);
}
function release(e) { if(e.shrubs){e.body.remove(e.shrubs);e.shrubs.geometry.dispose();e.shrubs=null;} drop(e, 'near'); drop(e, 'far'); e.signs?.dispose(); if (e.signs) { e.body.remove(e.signs.root); e.signs = null; } for (const m of Object.values(e.materials)) m.dispose(); e.materials = {}; e.ao?.dispose(); e.ao = null; count(e.names, -1); e.level = 0; e.block.visible = true; }
const wait = () => new Promise(r => setTimeout(r));
async function loadFar(e) {
  const names=e.names,leases=names.flatMap(filesOf).map(f=>holdPicture(...f));
  try{
    const [d,ao]=await Promise.all([unpack('part',url(e,'far.bin.gz'),e.meta.far.quads,e.meta.atlas),unpack('shade',url(e,'ao.webp')),sharedPictures(),...leases.map(l=>l.promise)]);
    if(e.gone)return;const t=new THREE.DataTexture(ao.data,ao.width,ao.height,THREE.RedFormat);t.unpackAlignment=1;t.minFilter=t.magFilter=THREE.LinearFilter;t.channel=1;t.needsUpdate=true;e.ao=t;e.bytes.ao=ao.data.length;
    await wait();e.far=meshes(e,'far',d);e.bytes.far=d.bytes;e.body.add(e.far);count(names,1);e.block.visible=false;e.level=1;setShrubs(e,false);
    loadSigns(e,{low,BASE,V}).then(s=>{if(s&&e.level){e.signs=s;e.body.add(s.root);}else s?.dispose();}).catch(err=>console.warn('Signs unavailable',e.key,err));
  }catch(err){
    // A partially built far mesh never owns permanent picture references.
    if(!e.level){drop(e,'far');for(const m of Object.values(e.materials))m.dispose();e.materials={};e.ao?.dispose();e.ao=null;e.bytes.ao=0;}
    throw err;
  }finally{leases.forEach(l=>l.release());}
}
async function loadNear(e) { const d = await unpack('part', url(e, 'near.bin.gz'), e.meta.near.quads, e.meta.atlas); if (e.level < 1) return; await wait(); e.near = meshes(e, 'near', d); e.bytes.near = d.bytes; e.body.add(e.near); e.level = 2; setShrubs(e,true); }

// ---- what stands where
function blockOf(meta) {                                          // plain prisms from the collision outlines
  const P = [], N = [], C = []; const push = (a, b, c, n) => { P.push(...a, ...b, ...c); N.push(...n, ...n, ...n); C.push(...meta.tone, ...meta.tone, ...meta.tone); };
  for (const {top, ring, low: under} of meta.solids) {
    const r = ring.slice(0, -1), area = r.reduce((s, p, i) => { const q = r[(i+1)%r.length]; return s+p[0]*q[1]-q[0]*p[1]; }, 0), o = area > 0 ? r : r.slice().reverse(), z0 = meta.base+(under ?? -1.5), z1 = meta.base+top;
    o.forEach((p, i) => { const q = o[(i+1)%o.length], L = Math.hypot(q[0]-p[0], q[1]-p[1]) || 1, n = [(q[1]-p[1])/L, 0, (q[0]-p[0])/L], A = [p[0], z0, -p[1]], B = [q[0], z0, -q[1]], D = [q[0], z1, -q[1]], E = [p[0], z1, -p[1]]; push(A, B, D, n); push(A, D, E, n); });
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o.map(p => new THREE.Vector2(...p)), [])) push([o[a][0], z1, -o[a][1]], [o[b][0], z1, -o[b][1]], [o[c][0], z1, -o[c][1]], [0, 1, 0]);
  }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); white ||= new THREE.MeshStandardMaterial({vertexColors: true, roughness: .9, side: THREE.DoubleSide});
  const o = new THREE.Mesh(g, white); o.name = 'block'; o.castShadow = !low; o.receiveShadow = true; return o;
}
// Registered photographic solids are immutable. A conservative cell index
// removes distant buildings from every tree/lamppost/foliage query while
// preserving the circle gate, polygon test, clear rings and exact margin.
const COVERAGE_CELL=128,COVERAGE_MARGIN=.8,coverageBins=new Map(),coverageOverflow=[];
function addCoverage(e){
  e.reach=Math.max(e.r,...(e.meta.clear||[]).flat().map(([u,v])=>Math.hypot(u-e.x,v-e.y)));
  const reach=e.reach+COVERAGE_MARGIN+1e-7;
  if(!Number.isFinite(reach)||!Number.isFinite(e.x)||!Number.isFinite(e.y)||reach>4096){coverageOverflow.push(e);return;}
  for(let i=Math.floor((e.x-reach)/COVERAGE_CELL);i<=Math.floor((e.x+reach)/COVERAGE_CELL);i++)for(let j=Math.floor((e.y-reach)/COVERAGE_CELL);j<=Math.floor((e.y+reach)/COVERAGE_CELL);j++){
    const key=i+':'+j;let bin=coverageBins.get(key);if(!bin)coverageBins.set(key,bin=[]);bin.push(e);
  }
}
function coverageCandidates(x,y,margin){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(margin)||margin<0||margin>COVERAGE_MARGIN)return entries;
  const bin=coverageBins.get(Math.floor(x/COVERAGE_CELL)+':'+Math.floor(y/COVERAGE_CELL))||[];
  return coverageOverflow.length?bin.concat(coverageOverflow):bin;
}
function register(meta) {
  if (state.has(meta.id)) return; const xs = meta.solids.flatMap(s => s.ring.map(p => p[0])), ys = meta.solids.flatMap(s => s.ring.map(p => p[1])), x = (Math.min(...xs)+Math.max(...xs))/2, y = (Math.min(...ys)+Math.max(...ys))/2;
  const e = {key: meta.key, meta, x, y, r: Math.max(...xs.map((v, i) => Math.hypot(v-x, ys[i]-y))), names: [...new Set([...meta.far.groups, ...meta.near.groups].map(g => g[0]))].filter(n => n !== 'glass'), level: 0, busy: false, fails: 0, materials: {}, bytes: {}, root: new THREE.Group(), body: new THREE.Group(), block: blockOf(meta)};
  e.body.position.set(meta.origin[0], meta.base, -meta.origin[1]); e.body.rotation.y = meta.deg*Math.PI/180; e.root.name = 'photoreal '+meta.name; e.root.add(e.block, e.body); e.root.visible = !!meta.landmark; /* part of the skyline: shown before its own streets are loaded */ scene.add(e.root); entries.add(e);addCoverage(e); for (const id of [meta.id, ...meta.also]) state.set(id, e); changed(e);
}
function cell(k) { if (!index?.has(k)) return null; if (!cells.has(k)) cells.set(k, (async () => { const r = await fetch(`${BASE}cells/${k}.json${V}`); if (!r.ok) throw Error('Buildings of '+k+' unavailable'); (await r.json()).forEach(register); })().catch(e => { console.warn(e.message); cells.delete(k); })); return cells.get(k); }
// Streets call this before they build a square of map, so they know which buildings to leave out.
export async function photorealAround(x, y, reach = 200) { if (!index) return; const C = index.cell, all = []; for (let i = Math.floor((x-reach)/C); i <= Math.floor((x+reach)/C); i++) for (let j = Math.floor((y-reach)/C); j <= Math.floor((y+reach)/C); j++) all.push(cell(i+'_'+j)); await Promise.all(all); }
// A packed picture that this device draws wrongly would turn walls black.
// The same probe runs off the main thread if (and only if) its reported GPU
// matches the game renderer. Fail closed onto the original direct test.
function workerTrust(format){
  // A separate short-lived worker uses the same decode module. On timeout,
  // retire it before the original direct fallback so two probes never compete.
  return new Promise((resolve,reject)=>{
    const w=new Worker(new URL('./photoreal_decode.js',import.meta.url).href+V,{type:'module'});
    const finish=(err,result)=>{clearTimeout(timer);w.terminate();err?reject(err):resolve(result);};
    const timer=setTimeout(()=>finish(Error('GPU probe timed out')),30000);
    w.onmessage=({data})=>{if(data.n===1)finish(data.error?Error(data.error):null,data.r);};
    w.onerror=e=>{e.preventDefault?.();finish(Error('GPU probe worker unavailable'));};
    w.postMessage({n:1,kind:'trust',args:[format]});
  });
}
export async function trusted(format, context, probe=workerTrust){
  try{
    const D=await (plain ||= import('/photoreal_decode.js'));
    const fingerprint=context?D.textureProbeFingerprint(context):null;
    if(fingerprint&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
      try{const result=await probe(format);if(result?.good===true&&result.fingerprint===fingerprint)return true;}catch{}
    }
    return D.probePackedPicture(format).good;
  }catch{return false;}
}
export async function initPhotoreal(s,{low:l=false,changed:c=()=>{},viewDistance=500,at=null,extensions=null,context=null}={}){
  gpu=extensions?.has('WEBGL_compressed_texture_s3tc_srgb')&&extensions.has('WEBGL_compressed_texture_s3tc')?'s3tc':extensions?.has('WEBGL_compressed_texture_etc')?'etc':'';
  if(new URLSearchParams(location.search).has('pack'))gpu=new URLSearchParams(location.search).get('pack');
  // The registry read is independent of the GPU probe. Neither permits early
  // chunk construction: callers await this entire method as before.
  const indexReady=fetch(BASE+'index.json'+V).then(r=>r.ok?r.json():null).catch(()=>null);
  if(gpu&&!await trusted(gpu,context)){console.info('Packed pictures not trusted here:',gpu);gpu='';}
  scene=s;low=l;changed=c;view=viewDistance;const d=await indexReady;
  if(d?.format!==2)return;index=new Set(d.cells);index.cell=d.cell;index.landmarks=d.landmarks||[];
  if(at)await photorealAround(at[0],at[1],view);
}
// Which outlines the loaded streets contain: only those buildings are drawn.
export function photorealActive(ids) {
  active=ids;for(const e of entries){const on=ids.has(e.meta.id)||!!e.meta.landmark;if(on&&!e.root.visible){e.fails=0;e.retryAt=0;}e.root.visible=on;}
}

let last = 0, running = 0;
export function tickPhotoreal(camera) {
  const now = performance.now(); if (!still) clock.value = now/1000%4200; if (!index || now-last < 200) return; last = now; const x = camera.position.x, y = -camera.position.z, up = camera.position.y, near = REACH(), jobs = [];
  for (const k of index.landmarks) { const [i, j] = k.split('_').map(Number); if (Math.hypot((i+.5)*index.cell-x, (j+.5)*index.cell-y) < view*2.4+index.cell) cell(k); }
  const homes = []; for (const e of entries) if (e.meta.place?.basis === 'records' && e.root.visible) homes.push(Math.max(0, Math.hypot(e.x-x, e.y-y)-e.r)); homes.sort((a, b) => a-b); const most = low ? 24 : 60, crowd = homes.length > most ? Math.max(90, homes[most]) : Infinity;   // dense city streets: detail for the nearest blocks, plain shapes behind them
  for (const e of entries) {
    const d = Math.max(0, Math.hypot(e.x-x, e.y-y)-e.r, up-e.meta.base-Math.max(...e.meta.solids.map(s => s.top))); e.d = d; if (e.busy) continue;
    const on = e.root.visible, reach = e.meta.place?.basis === 'records' ? Math.min(view, low ? 300 : view, crowd) : e.meta.landmark ? view*2.4 : view; // whole neighborhoods: phones keep only the nearer streets in memory
    if (e.level && (d > reach+(reach < view ? 90 : 240) || !on && d > view*.5 && !e.meta.landmark)) { release(e); continue; }
    if (e.level === 2 && d > near*1.4+25) { drop(e, 'near'); e.level = 1; setShrubs(e,false); }
    if(e.fails>=RETRY_LIMIT||now<(e.retryAt||0))continue;
    if(on&&e.level===0&&d<reach+(reach<view?0:60)&&now>=(shared.retryAt||0))jobs.push([d,e,loadFar]);else if(e.level===1&&d<near)jobs.push([d*.5,e,loadNear]);
  }
  jobs.sort((a, b) => a[0]-b[0]);
  for (const [, e, job] of jobs) { if (running >= 2) break; running++; e.busy = true; job(e).then(() => {e.fails=0;e.retryAt=0;changed(e);}, err => {console.warn('Photographic building',e.key,err.message);e.fails++;e.retryAt=performance.now()+retryDelay(e.fails);}).finally(() => { e.busy = false; running--; last = 0; }); }
  prunePictures(now);
}
export const photoreal = id => state.get(id) || null;
// Finished buildings the street map does not know, as map buildings of one square, so collision, names and drawing work as for any other.
export function photorealUnmapped(id) { const [size, i, j] = id.split(':').map(Number); return [...entries].filter(e => e.meta.unmapped && Math.floor(e.x/size) === i && Math.floor(e.y/size) === j).map(e => ({id: e.meta.id, asset_key: e.meta.id, kind: 'building', name: e.meta.name, points: e.meta.solids[0].ring, height_m: e.meta.solids[0].top, tags: {building: 'yes'}})); }
// Skyline landmarks are drawn from far off, so the plain distant city leaves their place free.
export function photorealLandmark(x, y) { for (const e of entries) if (e.meta.landmark && Math.hypot(e.x-x, e.y-y) < e.r) for (const {ring: r} of e.meta.solids) { let q = false; for (let i = 0, j = r.length-1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) q = !q; if (q) return true; } return false; }
// Paved forecourts round finished buildings, as sidewalk outlines of one map square.
export function photorealPaving(id) { return [...entries].flatMap(e => (e.meta.paved?.[id] || []).map(rings => ({kind: 'sidewalk', rings, forecourt: true}))); }
// Does (x, y) lie in a finished building, or closer to its wall than the margin? The LiDAR counts some roofs the map does not know as trees.
export function photorealCovers(x, y, margin = .8) {
  for (const e of coverageCandidates(x,y,margin)) {
    e.reach ??= Math.max(e.r, ...(e.meta.clear || []).flat().map(([u, v]) => Math.hypot(u-e.x, v-e.y))); if (Math.hypot(e.x-x, e.y-y) > e.reach+margin) continue;
    for (const ring of [...e.meta.solids.map(s => s.ring), ...(e.meta.clear || [])]) { let inside = false; for (let i = 1; i < ring.length; i++) { const [ax, ay] = ring[i-1], [bx, by] = ring[i], dx = bx-ax, dy = by-ay, t = Math.max(0, Math.min(1, ((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy || 1))); if (Math.hypot(ax+t*dx-x, ay+t*dy-y) < margin) return true; if (ay > y !== by > y && x < ax+(y-ay)*dx/dy) inside = !inside; } if (inside) return true; }
  }
  return false;
}
export const photorealModels = () => [...state.entries()];
export function photorealStats() { const o = {known: entries.size, block: 0, far: 0, near: 0, geometryMB: 0, shadeMB: 0, pictureMB: 0, pictures: 0, loading: running}; for (const e of entries) { if (e.root.visible) o[['block', 'far', 'near'][e.level]]++; o.geometryMB += ((e.bytes.far || 0)+(e.bytes.near || 0))/1e6; o.shadeMB += e.level ? (e.bytes.ao || 0)/1e6 : 0; } for (const p of pictures.values()) if (p.tex) { o.pictures++; o.pictureMB += p.tex.userData.bytes/1e6; } for (const k of ['geometryMB', 'shadeMB', 'pictureMB']) o[k] = +o[k].toFixed(1); return o; }
