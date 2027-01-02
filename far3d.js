// The far landscape (tools/far_pack.mjs): the whole region out to the horizon while you fly or stand on the airfield.
// It never replaces the real streets: every map block that has streamed in hides its far copy, block by block.
// Game axes: x east, y north, heights in metres above 150 m; three.js is [x, height, -y].
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {NIGHT, SNOW, SEASON} from './weather.js?v=5abae64f22';
import {FX} from './facade_fx.js?v=5abae64f22';
import {SEEN, loadSeenFar, seenFar} from './ground_far.js?v=5abae64f22';
const CELL = 256, HN = 65, CN = 512;
const NOISE = `float fHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float fNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fHash(i),fHash(i+vec2(1,0)),f.x),mix(fHash(i+vec2(0,1)),fHash(i+1.),f.x),f.y);}`;

export function createFar({scene, low, grass}) {
  const root = new THREE.Group(); root.name = 'far-landscape'; root.visible = false; scene.add(root);
  const tiles = new Map(), U = {mask: {value: null}, box: {value: new THREE.Vector4()}, grass: {value: grass}, night: NIGHT, snow: SNOW, fall: SEASON.fall, winter: {value: 0}, sky: {value: FX.skyTop}, time: {value: 0}, eye: {value: new THREE.Vector3()}};
  const reach = low ? {ground: 4200, build: 2300, tree: 0} : {ground: 8200, build: 4700, tree: 2900};
  let index = null, mask = null, loading = 0, on = false, asked = false, wait = 0, over = null, failed = false;
  const listed = new Set(), key = (i, j) => i + '_' + j;
  const MASK = `uniform sampler2D fMask;uniform vec4 fBox;vec2 fCell(vec2 p){return texture2D(fMask,(p/256.-fBox.xy)/fBox.zw).rg;}`;
  const std = (o, vs, fs, name) => { const m = new THREE.MeshStandardMaterial({roughness: .95, ...o}); m.userData.clean = true; m.onBeforeCompile = s => { Object.assign(s.uniforms, {fMask: U.mask, fBox: U.box, fGrass: U.grass, fNight: U.night, fSnow: U.snow, fFall: U.fall, fWinter: U.winter, fSky: U.sky, fTime: U.time, ...seenFar, ...(m.userData.u || {})}); vs(s); fs(s); }; m.customProgramCacheKey = () => 'far-3' + name; return m; };

  // ---- Ground: grass, pavement, woods and water by coverage; lamps glow along the streets after dark.
  const groundMat = (cover, x0, y0, span, overview) => { const m = std({}, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=vec2(position.x,-position.z);vH=position.y;'); }, s => {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vP;varying float vH;uniform sampler2D fCover;uniform vec3 fAt,fGrass,fSky;uniform float fNight,fSnow,fFall,fWinter;float fWet=0.,fPave=0.;${MASK}${NOISE}${SEEN}`)
        .replace('#include <color_fragment>', `${overview ? 'if(fCell(vP).g>.5)discard;' : 'if(min(min(fCell(vP+vec2(3.,3.)).r,fCell(vP+vec2(-3.,3.)).r),min(fCell(vP+vec2(3.,-3.)).r,fCell(vP-3.).r))>.5)discard;'}
          vec4 cv=texture2D(fCover,(vP-fAt.xy)/fAt.z);float big=fNoise(vP/310.),mid=fNoise(vP/47.),fine=fNoise(vP/6.);
          vec3 g=fGrass*(.80+.22*big+.16*mid+.10*fine);g=mix(g,g*vec3(1.18,1.04,.72),smoothstep(.55,.85,fNoise(vP/520.+7.))*.6);
          vec3 leaf=mix(vec3(.045,.072,.024),mix(vec3(.22,.105,.028),vec3(.13,.115,.03),mid),fFall);leaf=mix(leaf,vec3(.10,.085,.065),fWinter);
          vec3 snow=vec3(.86,.89,.93);g=mix(g,snow,fSnow*.93);leaf=mix(leaf,snow,fSnow*.38);
          vec3 road=mix(vec3(.135,.133,.130)*(.88+.24*mid),snow,fSnow*.22);
          vec3 field=mix(vec3(.09,.135,.05),vec3(.16,.115,.045),smoothstep(.53,.97,cv.a))*(.87+.24*mid);g=mix(g,mix(field,snow,fSnow*.86),smoothstep(.12,.56,cv.a));g=seenGround(g,seenAt(vP),fSnow);vec3 c=mix(g,leaf*(.7+.6*fine),smoothstep(.15,.7,cv.g));fPave=smoothstep(.08,.8,cv.r);c=mix(c,road,fPave);fWet=smoothstep(.3,.75,cv.b);
          diffuseColor.rgb=mix(c,vec3(.042,.041,.027),fWet);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,fWet);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif(fWet>.01){float nv=clamp(dot((viewMatrix*vec4(0.,1.,0.,0.)).xyz,normalize(vViewPosition)),0.,1.);float lane=fNoise(vec2(vP.x/90.,vP.y/160.));totalEmissiveRadiance+=fSky*fWet*(.02+.78*pow(1.-nv,5.))*(.62+.3*lane);} // open water mirrors the sky like the near river does\n{vec2 q=vP/41.,c=floor(q)+.5+(vec2(fHash(floor(q)),fHash(floor(q)+9.))-.5)*.5;float d=length(q-c);float far=${overview ? '1.' : '0.'};totalEmissiveRadiance+=vec3(1.,.66,.32)*fNight*fPave*(1.-fWet)*(mix(exp(-d*d*26.)*.42,.05,far)+.012);}`); }, overview ? 'over' : 'ground');
    m.userData.u = {fCover: {value: cover}, fAt: {value: new THREE.Vector3(x0, y0, span)}}; return m; };
  const coverTexture = (u8, at, n, extra=at+3*n*n) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = u8[at + i]; d[i * 4 + 1] = u8[at + n * n + i]; d[i * 4 + 2] = u8[at + 2 * n * n + i]; d[i * 4 + 3] = u8.length>=extra+n*n ? u8[extra+i] : 0; } const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 2 : 8; t.needsUpdate = true; return t; };
  const plane = (n, step, x0, y0, h, sink) => { const p = new Float32Array(n * n * 3), idx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.set([x0 + i * step, h(j * n + i) - sink, -(y0 + j * step)], (j * n + i) * 3); for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };

  // ---- Buildings: one box with a pitched or flat roof, drawn many times. Windows light up at night.
  const WALLS = `vec3 fWall(float s){float k=fract(s*7.13);return k<.24?vec3(.62,.60,.55):k<.4?vec3(.50,.52,.53):k<.54?vec3(.55,.47,.36):k<.66?vec3(.36,.42,.46):k<.84?vec3(.33,.17,.12):vec3(.44,.40,.33);}
    vec3 fRoof(float s,float flatRoof){float k=fract(s*3.77);return flatRoof>.5?mix(vec3(.17,.17,.17),vec3(.50,.49,.46),k*k):mix(vec3(.075,.072,.07),vec3(.19,.14,.11),k);}`;
  const PANES = `{float up=vN.y;vec3 c=up>.3?fRoof(vS,vF):fWall(vS);float snowy=up>.3?fSnow*.92:0.;c*=.92+.12*fNoise(vL*.7);
      if(up<=.3){vec2 cell=vF>.5?vec2(3.2,3.5):vec2(2.9,2.8),q=vL/cell,f=fract(q);vec2 id=floor(q);float win=step(.24,f.x)*step(f.x,.76)*step(.3,f.y)*step(f.y,.8)*step(.4,vL.y)*step(vL.y,vT-.5);float fade=smoothstep(900.,250.,length(vWorld.xz-cameraPosition.xz));
        c=mix(c,vec3(.045,.055,.065),win*mix(.35,.85,fade));float lit=step(vF>.5?.55:.66,fHash(id+vS*91.));fLit=win*lit*fNight;}
      diffuseColor.rgb=mix(c,vec3(.86,.89,.93),snowy);}`;
  const houseGeo = (() => { const P = [], N = [], K = [], q = (a, b, c, d, n, k) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); N.push(...n); K.push(k); } }, h = .5;
    q([-h, 0, h], [h, 0, h], [h, 1, h], [-h, 1, h], [0, 0, 1], 0); q([h, 0, -h], [-h, 0, -h], [-h, 1, -h], [h, 1, -h], [0, 0, -1], 0); q([h, 0, h], [h, 0, -h], [h, 1, -h], [h, 1, h], [1, 0, 0], 0); q([-h, 0, -h], [-h, 0, h], [-h, 1, h], [-h, 1, -h], [-1, 0, 0], 0);
    for (const s of [1, -1]) { const v = s > 0 ? [[h, 1, h], [h, 1, -h], [h, 2, 0]] : [[-h, 1, -h], [-h, 1, h], [-h, 2, 0]]; for (const p of v) { P.push(...p); N.push(s, 0, 0); K.push(0); } }
    q([-h, 1, h], [h, 1, h], [h, 2, 0], [-h, 2, 0], [0, 1, 1], 1); q([h, 1, -h], [-h, 1, -h], [-h, 2, 0], [h, 2, 0], [0, 1, -1], 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1)); return g; })();
  const FH = `#include <common>\nvarying vec3 vN,vWorld;varying vec2 vL;varying float vS,vF,vT;uniform float fNight,fSnow;float fLit=0.;${NOISE}${WALLS}`;
  const paneFrag = s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', FH).replace('#include <color_fragment>', PANES).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.72,.40)*fLit*.55;'); };
  const HIDE = 'fCell(vec2(%).xy).r>.5';
  const houseMat = std({}, s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aKind;attribute vec4 iA,iB;varying vec3 vN,vWorld;varying vec2 vL;varying float vS,vF,vT;${MASK}`)
    .replace('#include <beginnormal_vertex>', `float w=iB.x,d=iB.y,ht=iB.z,sd=fract(iB.w),pitched=floor(iB.w),rise=pitched*min(d*.33,4.2);vec3 n0=normal;if(aKind>.5)n0=normalize(vec3(0.,d*.5,sign(normal.z)*rise));float ca=cos(iA.w),sa=sin(iA.w);
      vec3 objectNormal=vec3(n0.x*ca+n0.z*sa,n0.y,-n0.x*sa+n0.z*ca);vN=objectNormal;`)
    .replace('#include <begin_vertex>', `float eave=pitched*step(.5,aKind)*.45;vec3 l=vec3(position.x*(w+eave*1.4),position.y<.5?-3.:position.y<1.5?ht-eave*rise/max(.1,d*.5):ht+rise,position.z*(d+eave*2.));
      vec3 transformed=vec3(l.x*ca+l.z*sa,l.y,-l.x*sa+l.z*ca)+iA.xyz;vL=vec2(abs(normal.x)>.5?l.z:l.x,l.y);vS=sd;vF=1.-pitched;vT=ht;vWorld=transformed;if(fCell(vec2(iA.x,-iA.z)).r>.5)transformed=vec3(0.,-9e4,0.);`); }, paneFrag, 'house');
  const tallMat = std({}, s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aL,aC;attribute vec2 aS;varying vec3 vN,vWorld;varying vec2 vL;varying float vS,vF,vT;${MASK}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvN=normal;vL=aL;vS=aS.x;vF=1.;vT=aS.y;vWorld=transformed;if(fCell(aC).r>.5)transformed=vec3(0.,-9e4,0.);'); }, paneFrag, 'tall');
  // ---- Trees inside mapped woods (and LiDAR crowns downtown). Bare grey crowns in winter.
  const treeGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - .25 * y), y, p.getZ(i) * (1 - .25 * y)); } g.computeVertexNormals(); return g; })();
  const treeMat = std({}, s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iT;attribute float iR;varying float vR,vY;varying vec3 vWorld;${MASK}`).replace('#include <begin_vertex>', `float k=iT.w*.5;vec3 transformed=vec3(position.x*iR,position.y*k*.82+k*1.1,position.z*iR)+iT.xyz;vY=position.y;vR=fract(iT.x*.317+iT.z*.713);vWorld=transformed;vec2 to=iT.xz-cameraPosition.xz;if(dot(to,to)<900.||fCell(vec2(iT.x,-iT.z)).b_>.5)transformed=vec3(0.,-9e4,0.);`.replace('.b_>.5', '.r>.75')); }, s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vR,vY;varying vec3 vWorld;uniform float fFall,fWinter,fSnow;${NOISE}`).replace('#include <color_fragment>', `float m=fNoise(vWorld.xz*.9+vWorld.y*.7);if(fWinter>.5&&fHash(floor(gl_FragCoord.xy))>.62)discard;vec3 gr=mix(vec3(.050,.082,.026),vec3(.085,.115,.038),vR),fl=vR<.3?vec3(.33,.12,.025):vR<.6?vec3(.36,.22,.04):vR<.8?vec3(.22,.05,.025):gr;
      vec3 c=mix(gr,fl,fFall);c=mix(c,vec3(.13,.11,.09),fWinter);c*=(.55+.45*smoothstep(-1.,.6,vY))*(.8+.4*m);diffuseColor.rgb=mix(c,vec3(.8,.83,.87),fSnow*smoothstep(.1,.9,vY)*.5);`); }, 'tree');

  const get = async f => { const r = await fetch('/api/far?file=' + f); if (!r.ok) throw Error(f); return r; };
  async function begin() {
    asked = true; loadSeenFar(); try { index = await (await get('index.json')).json(); if (index.schema !== 'roc-far/1') throw Error('version'); } catch { failed = true; return; }
    const [i0, j0, i1, j1] = index.cells, w = i1 - i0 + 1, h = j1 - j0 + 1; mask = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); mask.magFilter = mask.minFilter = THREE.NearestFilter; mask.wrapS = mask.wrapT = THREE.ClampToEdgeWrapping; mask.needsUpdate = true; U.mask.value = mask; U.box.value.set(i0, j0, w, h); for (const [i, j] of index.tiles) listed.add(key(i, j));
    try { const b = await (await get('overview.bin')).arrayBuffer(), o = index.overview, hh = new Int16Array(b, 0, o.n * o.n), t = coverTexture(new Uint8Array(b), o.n * o.n * 2, o.c), m = new THREE.Mesh(plane(o.n, o.span / (o.n - 1), o.x0, o.y0, k => hh[k] / 100, 5), groundMat(t, o.x0, o.y0, o.span, true)); m.frustumCulled = false; root.add(m); over = {h: hh, ...o}; } catch (e) { console.warn('Far overview unavailable', e); }
  }
  async function load(i, j) {
    const k = key(i, j), t = {i, j, x0: i * index.tile, y0: j * index.tile}; tiles.set(k, t); loading++;
    try { const b = await (await get(k + '.bin')).arrayBuffer(); if (tiles.get(k) !== t) return; const [magic, nb, nt, nj] = new Int32Array(b, 0, 4); if (magic !== 0x46415231) throw Error('format'); let at = 16;
      t.h = new Int16Array(b, at, HN * HN); at += HN * HN * 2; t.b = new Int16Array(b, at, nb * 7); at += nb * 14; t.t = new Int16Array(b, at, nt * 4); at += nt * 8; const cover = coverTexture(new Uint8Array(b), at, CN, at+CN*CN*3+nj); at += CN * CN * 3; t.tall = JSON.parse(new TextDecoder().decode(new Uint8Array(b, at, nj)));
      t.group = new THREE.Group(); const g = new THREE.Mesh(plane(HN, 32, t.x0, t.y0, q => t.h[q] / 100, .22), groundMat(cover, t.x0, t.y0, index.tile, false)); g.receiveShadow = false; t.group.add(g); t.cover = cover; t.ground = g; root.add(t.group);
      for (let ci = 0; ci < 8; ci++) for (let cj = 0; cj < 8; cj++) flag(i * 8 + ci, j * 8 + cj, 1, 255);
    } catch (e) { if (tiles.get(k) === t) { t.bad = true; } } finally { loading--; }
  }
  const at = (t, x, y) => { const u = Math.max(0, Math.min(63.999, (x - t.x0) / 32)), v = Math.max(0, Math.min(63.999, (y - t.y0) / 32)), a = u | 0, b = v | 0, p = u - a, q = v - b, H = t.h, k = b * HN + a; return (p > q ? H[k] + (H[k + 1] - H[k]) * p + (H[k + HN + 1] - H[k + 1]) * q : H[k] + (H[k + HN] - H[k]) * q + (H[k + HN + 1] - H[k + HN]) * p) / 100; };
  function buildings(t) { // boxes and tall outlines, made when the tile comes near
    const n = t.b.length / 7, A = new Float32Array(n * 4), B = new Float32Array(n * 4); t.grid = new Map(); const put = (x, y, r, o) => { for (let a = Math.floor((x - r) / 64); a <= Math.floor((x + r) / 64); a++) for (let b = Math.floor((y - r) / 64); b <= Math.floor((y + r) / 64); b++) { const k = a * 4096 + b; (t.grid.get(k) || t.grid.set(k, []).get(k)).push(o); } };
    for (let i = 0; i < n; i++) { const [px, py, w, d, a, h, s] = t.b.subarray(i * 7, i * 7 + 7), x = t.x0 + px / 10, y = t.y0 + py / 10, g = at(t, x, y), an = a / 32000 * Math.PI; A.set([x, g, -y, an], i * 4); B.set([w / 10, d / 10, h / 10, (s & 256 ? 1 : 0) + (s & 255) / 256], i * 4); put(x, y, Math.hypot(w, d) / 20, {x, y, c: Math.cos(an), s: Math.sin(an), w: w / 20, d: d / 20, top: g + h / 10 + (s & 256 ? 1.5 : 0)}); }
    const geo = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aKind']) geo.setAttribute(k, houseGeo.attributes[k]); geo.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); geo.instanceCount = n; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x0 + 1024, at(t, t.x0 + 1024, t.y0 + 1024), -(t.y0 + 1024)), 1540); const out = new THREE.Group(); if (n) out.add(new THREE.Mesh(geo, houseMat));
    const P = [], N = [], L = [], C = [], S = []; for (const [h10, seed, pts] of t.tall) { const r = pts.map(p => [t.x0 + p[0] / 10, t.y0 + p[1] / 10]); let cx = 0, cy = 0, area = 0; r.forEach((p, i) => { cx += p[0] / r.length; cy += p[1] / r.length; const q = r[(i + 1) % r.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) r.reverse(); const g = at(t, cx, cy), h = h10 / 10, s = seed / 256; let run = 0, rad = 0;
      for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < .01) continue; const nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len; for (const [e, z] of [[p, -3], [q, -3], [q, h], [p, -3], [q, h], [p, h]]) { P.push(e[0], g + z, -e[1]); N.push(nx, 0, -ny); L.push(run + (e === q ? len : 0), z); C.push(cx, cy); S.push(s, h); } run += len; rad = Math.max(rad, Math.hypot(p[0] - cx, p[1] - cy)); }
      try { for (const f of THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(...p)), [])) { const T = f.map(k => r[k]); if ((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[1][1] - T[0][1]) * (T[2][0] - T[0][0]) < 0) T.reverse(); for (const e of T) { P.push(e[0], g + h, -e[1]); N.push(0, 1, 0); L.push(e[0], e[1]); C.push(cx, cy); S.push(s, h); } } } catch {} put(cx, cy, rad, {ring: r, top: g + h}); }
    if (P.length) { const g = new THREE.BufferGeometry(); for (const [k, v, m] of [['position', P, 3], ['normal', N, 3], ['aL', L, 2], ['aC', C, 2], ['aS', S, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, m)); g.computeBoundingSphere(); out.add(new THREE.Mesh(g, tallMat)); }
    t.built = out; t.group.add(out);
  }
  function trees(t) { const n = t.t.length / 4, A = new Float32Array(n * 4), R = new Float32Array(n); for (let i = 0; i < n; i++) { const x = t.x0 + t.t[i * 4] / 10, y = t.y0 + t.t[i * 4 + 1] / 10; A.set([x, at(t, x, y), -y, t.t[i * 4 + 2] / 10], i * 4); R[i] = t.t[i * 4 + 3] / 10; } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', treeGeo.attributes.position); g.setAttribute('normal', treeGeo.attributes.normal); g.setAttribute('iT', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(R, 1)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x0 + 1024, at(t, t.x0 + 1024, t.y0 + 1024), -(t.y0 + 1024)), 1540); t.trees = n ? new THREE.Mesh(g, treeMat) : new THREE.Object3D(); t.group.add(t.trees); }
  function drop(t) { tiles.delete(key(t.i, t.j)); if (!t.group) return; root.remove(t.group); t.cover.dispose(); t.ground.material.dispose(); t.group.traverse(o => { if (o.geometry && o.geometry !== houseGeo) o.geometry.dispose(); }); for (let ci = 0; ci < 8; ci++) for (let cj = 0; cj < 8; cj++) flag(t.i * 8 + ci, t.j * 8 + cj, 1, 0); }
  let dirty = false; function flag(i, j, c, v) { const [i0, j0, i1, j1] = index.cells; if (i < i0 || j < j0 || i > i1 || j > j1) return; const k = ((j - j0) * (i1 - i0 + 1) + i - i0) * 4 + c, d = mask.image.data; if (d[k] !== v) { d[k] = v; dirty = true; } }
  const near = (t, x, y) => Math.hypot(Math.max(t.x0 - x, 0, x - t.x0 - 2048), Math.max(t.y0 - y, 0, y - t.y0 - 2048));
  let covered = new Set();
  return {
    root, get on() { return on; }, get failed() { return failed; }, get ready() { return !!index && [...tiles.values()].filter(t => t.group).length > 3; }, tiles,
    set(v) { if (v && !asked) begin(); on = v && !failed; root.visible = on; },
    // chunks: the streamed map blocks (hide the far copy underneath); x, y: where the player is.
    tick(dt, x, y, chunks, season) {
      if (!index || !on) return; U.time.value += dt; U.winter.value = season === 'winter' ? 1 : 0;
      const now = new Set(); for (const [id, c] of chunks) if (c.group) { now.add(id); const [, i, j] = id.split(':').map(Number); flag(i, j, 0, c.coarseTerrain ? 160 : 255); } for (const id of covered) if (!now.has(id)) { const [, i, j] = id.split(':').map(Number); flag(i, j, 0, 0); } covered = now;
      if ((wait -= dt) <= 0) { wait = .25; const T = index.tile, r = reach.ground, want = []; for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((y - r) / T); j <= Math.floor((y + r) / T); j++) if (listed.has(key(i, j))) { const d = near({x0: i * T, y0: j * T}, x, y); if (d < r) want.push([d, i, j]); } want.sort((a, b) => a[0] - b[0]);
        for (const [, i, j] of want) if (loading < 3 && !tiles.has(key(i, j))) load(i, j); let made = 0; for (const t of tiles.values()) { const d = near(t, x, y); if (d > r + 1400) { drop(t); continue; } if (!t.group) continue; const b = d < reach.build, w = d < reach.tree; if (b && !t.built && !made++) buildings(t); if (w && !t.trees && !made++) trees(t); if (t.built) t.built.visible = d < reach.build + 500; if (t.trees) t.trees.visible = d < reach.tree + 400; } }
      if (dirty) { dirty = false; mask.needsUpdate = true; }
    },
    height(x, y) { const t = index && tiles.get(key(Math.floor(x / 2048), Math.floor(y / 2048))); if (t?.h) return at(t, x, y); if (over) { const s = over.span / (over.n - 1), i = Math.max(0, Math.min(over.n - 1, Math.round((x - over.x0) / s))), j = Math.max(0, Math.min(over.n - 1, Math.round((y - over.y0) / s))); return over.h[j * over.n + i] / 100; } return null; },
    water(x, y) { const t = index && tiles.get(key(Math.floor(x / 2048), Math.floor(y / 2048))); if (!t?.cover) return false; const d = t.cover.image.data, i = Math.min(CN - 1, (x - t.x0) / 4 | 0), j = Math.min(CN - 1, (y - t.y0) / 4 | 0); return d[(j * CN + i) * 4 + 2] > 150; },
    solid(x, y, z) { const t = index && tiles.get(key(Math.floor(x / 2048), Math.floor(y / 2048))); for (const o of t?.grid?.get(Math.floor(x / 64) * 4096 + Math.floor(y / 64)) || []) { if (z > o.top) continue; if (o.ring) { let c = false; const r = o.ring; for (let i = 0, k = r.length - 1; i < r.length; k = i++) if (r[i][1] > y !== r[k][1] > y && x < (r[k][0] - r[i][0]) * (y - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]) c = !c; if (c) return true; } else { const dx = x - o.x, dy = y - o.y; if (Math.abs(dx * o.c + dy * o.s) < o.w && Math.abs(-dx * o.s + dy * o.c) < o.d) return true; } } return false; },
  };
}
