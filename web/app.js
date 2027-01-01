import * as THREE from './three.module.min.js';
import {VERT, FRAG, SKYV, SKYF, CARV, CARF} from './shaders.js';
import {buildCar, buildWheel} from './car_core.js';
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), BASE = './sibley/';
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = $('#c'), gl = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot')});
gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping; gl.autoClear = false; gl.info.autoReset = false;
let done = 0, total = 24; const tick = () => { $('#bar i').style.width = Math.min(100, ++done/total*100)+'%'; };
const fail = e => { console.error(e); $('#msg').textContent = 'The scene did not load. Check your connection and reload the page.'; };
const tl = new THREE.TextureLoader(), aniso = Math.min(touch ? 4 : 8, gl.capabilities.getMaxAnisotropy());
async function tex(n, {wrap = true, mip = true} = {}) {
  const t = await tl.loadAsync(BASE+n); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (mip) { t.anisotropy = aniso; } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } tick(); return t;
}
async function gz(n) { const r = await fetch(BASE+n); if (!r.ok) throw Error(n+' '+r.status); const b = new Uint8Array(await r.arrayBuffer()); tick();
  // some hosts already unpack .gz on the way
  return b[0] === 31 && b[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.buffer; }

const cam = new THREE.PerspectiveCamera(58, 1, .08, 900); cam.up.set(0, 0, 1);
const scene = new THREE.Scene(), U = {}; scene.matrixWorldAutoUpdate = false;
const me = {x: -13, y: -17.4, yaw: .66, pitch: .16, fov: 0, z: 1.68};
const VIEWS = {
  corner: {name: 'Corner', x: -10.2, y: -28.0, yaw: 42.3, pitch: 0, fov: 60, lens: [753.5, 588, 719]},   // solved from the reference photograph
  street: {name: 'Main Street', x: 3.2, y: -3.6, yaw: 8, pitch: 9, fov: 62},
  windows: {name: 'Windows', x: 13.6, y: -9.5, yaw: 97, pitch: 38, fov: 38},
  clock: {name: 'Clock', x: 12.5, y: -19.5, yaw: 50, pitch: 46, fov: 34},
};
let mats = [], ready = false, meta, tour = null, tourT = 0, clock = 0;

async function init() {
  meta = await (await fetch(BASE+'scene.json')).json(); tick();
  const names = ['brick', 'stone', 'concrete', 'asphalt', 'copper', 'plain'];
  const [mesh, light, vis, sky, macro, dial, flag, ...pairs] = await Promise.all([gz('mesh.bin.gz'), tex('light.png', {wrap: false, mip: false}), tex('vis.png', {wrap: false, mip: false}),
    tex('sky.jpg'), tex('macro.png'), tex('dial_c.jpg', {wrap: false}), tex('flag_c.jpg', {wrap: false}), ...names.flatMap(n => [tex(n+'_c.jpg'), tex(n+'_n.jpg')])]);
  light.flipY = vis.flipY = false; light.needsUpdate = vis.needsUpdate = true; sky.wrapT = THREE.ClampToEdgeWrapping; sky.anisotropy = 1;
  const T = {}; names.forEach((n, i) => T[n] = [pairs[2*i], pairs[2*i+1]]); T.dial = [dial, T.plain[1]]; T.flag = [flag, T.plain[1]];
  const nq = meta.quads, nv = nq*4, dv = new DataView(mesh), pos = new Float32Array(nv*3), uv = new Float32Array(nv*2), n = new Int8Array(nv*4), t = new Int8Array(nv*4), l = new Uint16Array(nv*2), x = new Uint8Array(nv*4);
  const u8 = new Uint8Array(mesh);
  for (let i = 0, o = 0; i < nv; i++, o += 36) {
    for (let k = 0; k < 3; k++) pos[i*3+k] = dv.getFloat32(o+k*4, true);
    uv[i*2] = dv.getFloat32(o+12, true); uv[i*2+1] = dv.getFloat32(o+16, true);
    for (let k = 0; k < 4; k++) { n[i*4+k] = u8[o+20+k]; t[i*4+k] = u8[o+24+k]; x[i*4+k] = u8[o+32+k]; }
    l[i*2] = dv.getUint16(o+28, true); l[i*2+1] = dv.getUint16(o+30, true);
  }
  // The historic checked-in Sibley mesh predates the corrected flag authoring UVs.
  // Correct just that material group; new packs carry flagUVVersion.
  if (!meta.flagUVVersion) for (const g of meta.groups) if (g.mat === 'flag')
    for (let i = g.start*4; i < (g.start+g.count)*4; i++) uv[i*2+1] = 1-uv[i*2+1];
  const attrs = {position: new THREE.BufferAttribute(pos, 3), uv: new THREE.BufferAttribute(uv, 2), normal: new THREE.BufferAttribute(n, 4, true), tangent4: new THREE.BufferAttribute(t, 4, true), luv: new THREE.BufferAttribute(l, 2, true), extra: new THREE.BufferAttribute(x, 4)};
  const size = touch ? 3072 : 4096, dead = new THREE.DataTexture(new Uint8Array(4), 1, 1); dead.needsUpdate = true;
  Object.assign(U, {tMacro: {value: macro}, tLight: {value: light}, tVis: {value: vis}, tSky: {value: sky}, tShadow: {value: null}, tRS: {value: dead}, tRN: {value: dead}, tRW: {value: dead}, tRE: {value: dead},
    shadowM: {value: new THREE.Matrix4()}, sunDir: {value: new THREE.Vector3(...meta.sun)}, sunCol: {value: new THREE.Vector3(...meta.sunColor)}, lightMax: {value: meta.lightMax}, skyMax: {value: meta.skyMax},
    time: {value: 0}, final: {value: 1}, capture: {value: 0}, shadowTexel: {value: 1/size}, exposure: {value: +(Q.get('ev') || 1.5)}, toneMappingExposure: {value: 1}});
  const SPEC = {   // texture, tile (m), defines, roughness, metal
    brick: ['brick', [4.88, 3.2], 'BRICK WEATHER'], orange: ['brick', [4.88, 3.2], 'BRICK WEATHER', 0, 0, [1.30, 1.06, .74]], stone: ['stone', [4.8, 3.2], 'WEATHER'], concrete: ['concrete', [6, 6], 'WALK'], asphalt: ['asphalt', [1.45, 1.45], 'ROAD'],
    copper: ['copper', [3, 3], ''], dial: ['dial', [1, 1], 'DIALM'], flag: ['flag', [1, 1], 'FLAG'], glass: ['plain', [1, 1], 'GLASS'], cornice: ['plain', [2.5, 2.5], 'PLAIN', .55, .0], frame: ['plain', [2.5, 2.5], 'PLAIN', .52], tan: ['plain', [2.5, 2.5], 'PLAIN WEATHER', .8],
    black: ['plain', [2.5, 2.5], 'PLAIN NOTEX', .38], steel: ['plain', [2.5, 2.5], 'PLAIN NOTEX', .45, .3], white: ['plain', [2.5, 2.5], 'PLAIN WHITE', .6], yellow: ['plain', [2.5, 2.5], 'PLAIN', .4], paint: ['plain', [2.5, 2.5], 'PLAIN PAINT', .7], green: ['plain', [2.5, 2.5], 'PLAIN PAINT', .8],
    red: ['plain', [2.5, 2.5], 'PLAIN WEATHER', .85], stucco: ['plain', [2.5, 2.5], 'PLAIN WEATHER', .85], granite: ['plain', [1.1, 1.1], 'PLAIN', .7], roof: ['plain', [2.5, 2.5], 'PLAIN', .9], dark: ['plain', [2.5, 2.5], 'PLAIN', .7], bark: ['plain', [.6, .6], 'PLAIN NOTEX', .9]};
  const casters = new THREE.Scene(); casters.matrixWorldAutoUpdate = false; const depth = new THREE.ShaderMaterial({vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: THREE.DoubleSide, colorWrite: false});
  for (const g of meta.groups) {
    const s = SPEC[g.mat], geo = new THREE.BufferGeometry(); for (const k in attrs) geo.setAttribute(k, attrs[k]);
    const ix = new Uint32Array(g.count*6); for (let i = 0; i < g.count; i++) { const a = (g.start+i)*4; ix.set([a, a+1, a+2, a, a+2, a+3], i*6); } geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const defines = {GLASSF: g.mat === 'glass' ? 1 : 0}; s[2].split(' ').filter(Boolean).forEach(d => defines[d] = 1);
    const m = new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, defines, toneMapped: false, transparent: /paint|green|yellow/.test(g.mat) && g.mat !== 'yellow', side: /flag|bark/.test(g.mat) ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: {...U, tC: {value: T[s[0]][0]}, tN: {value: T[s[0]][1]}, tile: {value: new THREE.Vector2(...s[1])}, tint: {value: new THREE.Vector3(...(s[5] || meta.tint[g.mat] || [1, 1, 1]))}, roughBase: {value: s[3] ?? .8}, metal: {value: s[4] || 0}}});
    const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.name = g.mat; o.renderOrder = /paint|green/.test(g.mat) ? 10 : g.mat === 'asphalt' || g.mat === 'concrete' ? 3 : 2; scene.add(o); mats.push(m);
    if (!/glass|asphalt|paint|green|yellow/.test(g.mat)) { const c = new THREE.Mesh(geo, depth); c.frustumCulled = false; casters.add(c); }
  }
  { // the game's own car bodies, merged into one mesh
    const ps = [], ns = [], cs = [], role = {paint: 0, gloss: 1, glass: 2, privacy: 2, trim: 3, interior: 3, metal: 4, head: 5, tail: 5, plate: 1}, to = c => Math.round(255*Math.pow(Math.max(0, Math.min(1, c)), 1/2.2));
    const put = (g, r, paint, M, flip) => { const nq = g.position.length/3; for (let i = 0; i < nq; i++) { const j = flip ? i-i%3+[0, 2, 1][i%3] : i, X = g.position[j*3]*(flip ? -1 : 1), Y = g.position[j*3+1], Z = g.position[j*3+2], A = g.normal[j*3]*(flip ? -1 : 1), B = g.normal[j*3+1], C = g.normal[j*3+2];
      const [ox, oy, c, s, wx, wy, wz] = M, x = X+wx, y = Y+wy, z = Z+wz; ps.push(ox+z*c+(x)*-s*1, oy+z*s+x*c, y); ns.push(C*c-A*s, C*s+A*c, B);
      const k = role[r]; let col = k === 0 ? paint : k === 5 ? (r === 'head' ? [225, 228, 226] : [150, 16, 20]) : r === 'plate' ? [214, 206, 176] : k === 2 ? [10, 12, 12] : [to(g.color[j*3]), to(g.color[j*3+1]), to(g.color[j*3+2])]; cs.push(col[0], col[1], col[2], k*32); } };
    const memo = {}, once = (k, f) => memo[k] ??= f();
    for (const c of meta.cars) { const d = c.x < 50 ? 1 : 0, a = c.deg*Math.PI/180, M = [c.x, c.y, Math.cos(a), Math.sin(a)], car = once(c.body+d, () => buildCar(c.body, {detail: d, photoAppearance: false})), paint = [c.paint >> 16, c.paint >> 8 & 255, c.paint & 255];
      for (const r in car.groups) if (r in role) put(car.groups[r], r, paint, [...M, 0, 0, 0]);
      const wh = once('w'+c.body+c.wheel+d, () => buildWheel(c.body, {detail: d, style: c.wheel})); for (const w of car.wheels) for (const r in wh) put(wh[r], r, paint, [...M, w.x, w.y, w.z], w.s < 0); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); geo.setAttribute('col', new THREE.BufferAttribute(new Uint8Array(cs), 4, true));
    const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({vertexShader: CARV, fragmentShader: CARF, uniforms: U, toneMapped: false, side: THREE.DoubleSide})); o.frustumCulled = false; o.renderOrder = 1; o.name = 'cars'; scene.add(o); const k = new THREE.Mesh(geo, depth); k.frustumCulled = false; casters.add(k); tick();
  }
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({vertexShader: SKYV, fragmentShader: SKYF, uniforms: U, depthWrite: false, toneMapped: false})); sm.frustumCulled = false; sm.renderOrder = 9; sm.name = 'sky'; scene.add(sm);
  // the sun never moves, so its shadow is drawn once
  const sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sun.up.set(0, 0, 1); sun.position.set(...meta.sun).multiplyScalar(200).add(new THREE.Vector3(40, 10, 0)); sun.lookAt(40, 10, 0); sun.updateMatrixWorld();
  const inv = sun.matrixWorldInverse.copy(sun.matrixWorld).invert(), b = new THREE.Box3(); for (const X of [-34, 112]) for (const Y of [-34, 62]) for (const Z of [0, 54]) b.expandByPoint(new THREE.Vector3(X, Y, Z).applyMatrix4(inv));
  Object.assign(sun, {left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: -b.max.z-90, far: -b.min.z+10}); sun.updateProjectionMatrix();
  const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.magFilter = dt.minFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(size, size, {depthTexture: dt}); gl.setRenderTarget(rt); gl.clear(); gl.render(casters, sun); U.tShadow.value = dt; U.shadowM.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
  // the four street walls, drawn once from the scene itself, are what the windows reflect
  sm.visible = false; U.final.value = 0; U.capture.value = 1; const caps = {};
  const cap = (key, px, py, lx, ly, u0, u1, W) => {
    const c = new THREE.OrthographicCamera(u0, u1, 56, 0, .1, 70); c.up.set(0, 0, 1); c.position.set(px, py, 0); c.lookAt(px+lx, py+ly, 0); c.updateMatrixWorld();
    const r = new THREE.WebGLRenderTarget(W, 512, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4}); gl.setClearColor(0, 0); gl.setRenderTarget(r); gl.clear(); cam.position.copy(c.position); gl.render(scene, c); caps[key] = r.texture; };
  cap('tRS', 0, -25.6, 0, -1, -150, 60, 2048); cap('tRN', 0, -4.8, 0, 1, -60, 150, 2048); cap('tRW', -16, 0, -1, 0, -60, 70, 1024); cap('tRE', -4.2, 0, 1, 0, -70, 60, 1024);
  for (const k in caps) U[k].value = caps[k]; sm.visible = true; U.final.value = 1; U.capture.value = 0; gl.setRenderTarget(null);
  size_(); go(Q.get('view') || 'corner'); ready = true; ui(); $('#load').classList.add('off'); document.body.dataset.ready = 1; if (!Q.has('shot')) { hint(touch ? 'Left thumb walks, right thumb looks' : 'Drag to look. W A S D to walk, Shift to run'); requestAnimationFrame(loop); }
}
let scale = Math.min(devicePixelRatio, touch ? 1.75 : 1.5), slow = 0, fast = 0, W = 1, H = 1;
function size_() { W = innerWidth; H = innerHeight; gl.setPixelRatio(Q.has('shot') ? +(Q.get('dpr') || 1) : scale); gl.setSize(W, H, false); cam.aspect = W/H; }
addEventListener('resize', size_);
function go(k) { const v = VIEWS[k] || VIEWS.corner; Object.assign(me, {x: v.x, y: v.y, yaw: v.yaw*Math.PI/180, pitch: v.pitch*Math.PI/180, fov: v.fov, lens: v.lens || null, z: ground(v.x, v.y)+1.68}); }
const ground = (x, y) => (y < -5.35 && y > -22.45) || (x < -4.75 && x > -15.45) ? 0 : .146;
const hit = (x, y) => meta.cars.some(c => { const a = c.deg*Math.PI/180, dx = x-c.x, dy = y-c.y; return Math.abs(dx*Math.cos(a)+dy*Math.sin(a)) < 2.75 && Math.abs(dy*Math.cos(a)-dx*Math.sin(a)) < 1.25; });
const free = (x, y) => !(hit(x, y) && !hit(me.x, me.y)) && ((y > -29.5 && y < -.75 && x > -19.4 && x < 146) || (x > -19.4 && x < -.75 && y > -29.5 && y < 58));
// leaving the straightened view: keep looking at the same thing with a normal lens
function unlens() { if (!me.lens) return; me.lens = null; me.pitch = .31; me.yaw = .80; me.fov = 60; }
function draw() {
  // keep the horizontal view wide enough on a phone held upright
  let f = me.fov || 58; if (W < H) f = 2*Math.atan(Math.tan(f*Math.PI/360)*Math.min(1.35, 1.0/Math.sqrt(W/H)))*180/Math.PI; cam.fov = f;
  const cp = Math.cos(me.pitch); cam.position.set(me.x, me.y, me.z); cam.lookAt(me.x+Math.cos(me.yaw)*cp, me.y+Math.sin(me.yaw)*cp, me.z+Math.sin(me.pitch)); cam.updateProjectionMatrix();
  if (me.lens) { // shifted lens, like the straightened photograph (1051 x 789 px frame)
    const [f, cx, cy] = me.lens, a = W/H, k = Math.max(1, 1051/789/a), h = 789*k, w = h*a, e = cam.projectionMatrix.elements; e[0] = 2*f/w; e[5] = 2*f/h; e[8] = 1-2*(cx+(w-1051)/2)/w; e[9] = 2*(cy+(h-789)*.42)/h-1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  cam.updateMatrixWorld();
  U.time.value = clock; gl.info.reset(); gl.setRenderTarget(null); gl.clear(); gl.render(scene, cam);
}
// a recorded walk: x, y, yaw, pitch, fov, seconds to get there
const PATH = [[-10.5, -27.6, 47, 17, 60, 0], [-9.5, -18, 46, 19, 60, 5], [-3.4, -4.3, 30, 14, 60, 6], [5, -3.4, 16, 10, 58, 5], [11.5, -5.0, 78, 34, 46, 5], [15.8, -9.6, 92, 40, 40, 5], [17.5, -17.5, 48, 40, 44, 6], [13, -19.5, 50, 45, 32, 5], [22, -17.5, 70, 22, 58, 5], [36, -9.4, 122, 17, 60, 6], [27, -3.4, 172, 12, 60, 6], [8, -4.0, 168, 13, 58, 7], [-9, -19, 52, 17, 64, 7]];
const TOUR = PATH.reduce((a, p) => a+p[5], 0);
function tourAt(t) {
  let i = 1, a = 0; while (i < PATH.length-1 && t > a+PATH[i][5]) a += PATH[i++][5]; const u = Math.min(1, (t-a)/PATH[i][5]), g = k => PATH[Math.max(0, Math.min(PATH.length-1, k))];
  const [p0, p1, p2, p3] = [g(i-2), g(i-1), g(i), g(i+1)], c = j => { const d1 = p2[5] || 5, m1 = i < 2 ? 0 : (p2[j]-p0[j])/(d1+(p1[5] || 5))*d1, m2 = i > PATH.length-2 ? 0 : (p3[j]-p1[j])/(d1+(p3[5] || 5))*d1, u2 = u*u, u3 = u2*u; return (2*u3-3*u2+1)*p1[j]+(u3-2*u2+u)*m1+(-2*u3+3*u2)*p2[j]+(u3-u2)*m2; };
  Object.assign(me, {lens: null, x: c(0), y: c(1), yaw: c(2)*Math.PI/180, pitch: c(3)*Math.PI/180, fov: c(4), z: 1.80+Math.sin(t*7)*.006});
}
const keys = {}, move = {x: 0, y: 0}; let last = 0, look = null, stick = null;
function loop(now) {
  const dt = Math.min(.05, (now-last)/1000 || .016); last = now; clock += dt;
  if (tour) { tourT += dt; tourAt(tourT); if (tourT > TOUR) stopTour(); }
  else {
    let fx = (keys.KeyD || keys.ArrowRight ? 1 : 0)-(keys.KeyA || keys.ArrowLeft ? 1 : 0)+move.x, fy = (keys.KeyW || keys.ArrowUp ? 1 : 0)-(keys.KeyS || keys.ArrowDown ? 1 : 0)+move.y, k = Math.hypot(fx, fy);
    if (k > .05) { unlens(); const s = (keys.ShiftLeft ? 5.5 : 2.4)*Math.min(1, k)/k*dt, c = Math.cos(me.yaw), z = Math.sin(me.yaw), dx = (c*fy+z*fx)*s, dy = (z*fy-c*fx)*s; if (free(me.x+dx, me.y)) me.x += dx; if (free(me.x, me.y+dy)) me.y += dy; me.fov += (60-me.fov)*Math.min(1, dt*2); }
    me.z += (ground(me.x, me.y)+1.68-me.z)*Math.min(1, dt*9);
  }
  draw();
  // trade resolution for smoothness on weak graphics
  if (dt > .030) { slow++; fast = 0; } else if (dt < .0175) { fast++; slow = Math.max(0, slow-1); }
  if (slow > 24 && scale > .6) { scale = Math.max(.6, scale*.85); slow = 0; size_(); } else if (fast > 500 && scale < Math.min(devicePixelRatio, 1.5)) { scale = Math.min(scale*1.1, Math.min(devicePixelRatio, 1.5)); fast = 0; size_(); }
  requestAnimationFrame(loop);
}
function hint(t) { const h = $('#hint'); h.textContent = t; h.classList.remove('off'); clearTimeout(h.t); h.t = setTimeout(() => h.classList.add('off'), 5000); }
function stopTour() { tour = null; $('#tour')?.setAttribute('aria-pressed', false); }
function ui() {
  const box = $('#views'), b = document.createElement('button'); b.id = 'tour'; b.textContent = 'Tour'; b.setAttribute('aria-pressed', false); b.onclick = () => { if (tour) return stopTour(); tour = 1; tourT = 0; b.setAttribute('aria-pressed', true); }; box.append(b);
  for (const k in VIEWS) { const e = document.createElement('button'); e.textContent = VIEWS[k].name; e.onclick = () => { stopTour(); go(k); }; box.append(e); }
  $('#info').onclick = () => $('#about').showModal(); $('#close').onclick = () => $('#about').close();
  addEventListener('keydown', e => { if (e.target.tagName === 'BUTTON' && /Space|Enter/.test(e.code)) return; keys[e.code] = 1; if (/^(Key[WASD]|Arrow)/.test(e.code)) { stopTour(); e.preventDefault(); } }); addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); stopTour(); if (e.pointerType === 'touch' && e.clientX < W*.45 && !stick) { stick = {id: e.pointerId, x: e.clientX, y: e.clientY}; Object.assign($('#stick').style, {display: 'block', left: e.clientX+'px', top: e.clientY+'px'}); } else if (!look) look = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
  canvas.addEventListener('pointermove', e => {
    if (look?.id === e.pointerId) { unlens(); const s = (cam.fov/60)*.0042*(e.pointerType === 'touch' ? 1.2 : 1); me.yaw += (e.clientX-look.x)*s; me.pitch = Math.max(-1.2, Math.min(1.45, me.pitch+(e.clientY-look.y)*s)); look.x = e.clientX; look.y = e.clientY; }
    if (stick?.id === e.pointerId) { let x = e.clientX-stick.x, y = e.clientY-stick.y, l = Math.hypot(x, y), k = Math.min(1, 46/Math.max(l, 1)); x *= k; y *= k; move.x = x/46; move.y = -y/46; $('#stick i').style.transform = `translate(${x}px,${y}px)`; } });
  const up = e => { if (look?.id === e.pointerId) look = null; if (stick?.id === e.pointerId) { stick = null; move.x = move.y = 0; $('#stick').style.display = 'none'; $('#stick i').style.transform = ''; } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
}
if (Q.has('shot')) document.body.classList.add('bare');
window.app = {me, go, draw, tourAt, TOUR, VIEWS, PATH, info: () => ({...gl.info.render}), set: o => { me.lens = null; Object.assign(me, o); if (o.deg) { me.yaw = o.deg[0]*Math.PI/180; me.pitch = o.deg[1]*Math.PI/180; } }, time: t => clock = t, free};
init().catch(fail);
