// Lettering on the photographic buildings. The places come from the models (Wall.sign in tools/photoreal/scene.py), the words from places.json.
// Everything is drawn here on a small canvas when a building comes near, so a sign costs a line of text and no picture. Names are set in plain
// letters; nobody's logo is copied.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {NIGHT} from './weather.js?v=5abae64f22';
const FONT = {sans: '700 {}px "Helvetica Neue", Arial, "Liberation Sans", sans-serif', serif: '700 {}px Georgia, "Times New Roman", "Liberation Serif", serif', deco: '600 {}px Futura, "Century Gothic", "Avenir Next", "URW Gothic", "Josefin Sans", Verdana, sans-serif', script: 'italic 600 {}px "Snell Roundhand", "Brush Script MT", "Segoe Script", Georgia, cursive'};
const night = {get value() { return NIGHT.value; }}, font = (f, px) => (FONT[f] || FONT.sans).replace('{}', px.toFixed(1));

// Board signs carry a negative glow (their own colours, lamp-lit); free letters turn warm white after dark, as lit letters do; `neon: 'red'` turns them red.
// One line of text as large as its box allows.
function line(g, text, f, x, y, w, h, spacing = 0) {
  g.font = font(f, 100); if ('letterSpacing' in g) g.letterSpacing = spacing*100+'px'; const m = g.measureText(text), wide = m.width-spacing*100, tall = (m.actualBoundingBoxAscent+m.actualBoundingBoxDescent) || 75, k = Math.min(w/wide, h/tall);
  g.font = font(f, 100*k); if ('letterSpacing' in g) g.letterSpacing = spacing*100*k+'px'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(text, x+(w-wide*k)/2, y+(h-tall*k)/2+m.actualBoundingBoxAscent*k); return {w: wide*k, x: x+(w-wide*k)/2};
}
export function drawSign(g, s, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const parts = s.text.split('|'), space = s.font === 'deco' ? .06 : s.font === 'serif' ? .03 : 0; let pad = 0;
  if (s.style === 'box') { pad = Math.min(w, h)*.13; const c = s.cut ? Math.min(w, h)*.28 : 0; g.fillStyle = s.bg; g.beginPath(); g.moveTo(x+c, y); g.lineTo(x+w-c, y); g.lineTo(x+w, y+c); g.lineTo(x+w, y+h-c); g.lineTo(x+w-c, y+h); g.lineTo(x+c, y+h); g.lineTo(x, y+h-c); g.lineTo(x, y+c); g.closePath(); g.fill(); if (s.cut) { g.strokeStyle = s.fg; g.lineWidth = pad*.28; g.stroke(); } }
  g.fillStyle = s.fg;
  if (s.script) { line(g, parts[0], 'script', x, y, w*.21, h*.95); line(g, parts[1], s.font, x+w*.23, y+h*.42, w*.77, h*.5, space); }
  else if (s.style === 'stack') { line(g, parts[0], s.font, x+w*.2, y, w*.62, h); g.fillStyle = s.fg; line(g, s.side[0], 'sans', x, y+h*.6, w*.18, h*.2); line(g, s.side[1], 'sans', x+w*.84, y+h*.8, w*.16, h*.2); }
  else { const H = s.sub ? h*.68 : h; parts.forEach((t, i) => line(g, t, s.font, x+pad, y+pad+i*(H-2*pad)/parts.length+(i ? H*.04 : 0), w-2*pad, (H-2*pad)/parts.length*(parts.length > 1 ? .84 : 1), space)); if (s.sub) line(g, s.sub, s.font, x+w*.2, y+h*.76, w*.6, h*.2); }
  g.restore();
}
// Shelves on a canvas: [{x, y, w, h}] in pixels for signs measured in metres.
export function layout(signs, ppm, W) { let x = 0, y = 0, row = 0; const at = new Map(), out = signs.map(s => { const key = s.text+'|'+s.style+s.w+'x'+s.h; if (at.has(key)) return at.get(key); const k = Math.min(ppm, (W-4)/s.w), w = Math.max(8, Math.round(s.w*k)), h = Math.max(8, Math.round(s.h*k)); if (x+w+2 > W) { x = 0; y += row+2; row = 0; } const r = {x: x+1, y: y+1, w, h}; x += w+2; row = Math.max(row, h+2); at.set(key, r); return r; }); return {rects: out, height: y+row+2}; }

export async function loadSigns(e, {low}) { return e.meta.signs?.length ? signMesh(e.meta.signs, {low}) : null; }
export function signMesh(list, {low}) {
  const W = 1024, {rects, height} = layout(list, low ? 100 : 150, W), H = 2**Math.ceil(Math.log2(Math.max(32, height)));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), done = new Set(); list.forEach((s, i) => { const r = rects[i]; if (!done.has(r)) { done.add(r); drawSign(g, s, r.x, r.y, r.w, r.h); } });
  const P = [], N = [], U = [], L = [], I = [], up = new THREE.Vector3(0, 1, 0); list.forEach((s, i) => { const n = new THREE.Vector3(...s.n), r = new THREE.Vector3().crossVectors(up, n), o = new THREE.Vector3(...s.at), q = rects[i]; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = o.clone().addScaledVector(r, a*s.w/2).addScaledVector(up, b*s.h/2); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push((q.x+(a+1)/2*q.w)/W, 1-(q.y+(1-b)/2*q.h)/H); L.push(s.neon === 'red' ? 10 + (s.lit ?? 1) : (s.lit ?? 1)*(s.style === 'box' ? -1 : 1)); } const k = i*4; I.push(k, k+1, k+2, k, k+2, k+3); });
  const geo = new THREE.BufferGeometry(); for (const [k, v, m] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['glow', L, 1]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(v, m)); geo.setIndex(I); geo.computeBoundingSphere();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = low ? 4 : 8; const m = new THREE.MeshStandardMaterial({map: t, transparent: true, alphaTest: .06, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}); m.userData.clean = true;
  m.onBeforeCompile = p => { p.uniforms.sgNight = night; p.vertexShader = 'attribute float glow; varying float vGlow;\n'+p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;'); p.fragmentShader = 'uniform float sgNight; varying float vGlow;\n'+p.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= 1. + 1.9 * (1. - sgNight) * mix(1., .25, smoothstep(0., .5, dot(reflectedLight.directDiffuse, vec3(.33)) / max(.02, dot(diffuseColor.rgb, vec3(.33))))); // light from the street, as on the walls (BOUNCE in photoreal3d.js)').replace('#include <emissivemap_fragment>', 'if (vGlow > 9.) { totalEmissiveRadiance += vec3(1., .012, .008) * (vGlow - 10.) * .5 * sgNight; diffuseColor.rgb *= 1. - .94 * sgNight; } else totalEmissiveRadiance += (vGlow < 0. ? diffuseColor.rgb * 1.2 : mix(diffuseColor.rgb * 1.6, vec3(1., .86, .66), .62)) * abs(vGlow) * (vGlow < 0. ? .04 + sgNight : 1.5 * sgNight);'); }; m.customProgramCacheKey = () => 'roc-signs-4';
  const root = new THREE.Mesh(geo, m); root.name = 'signs'; root.renderOrder = 2; root.receiveShadow = !low; root.matrixAutoUpdate = false; const bytes = W*H*5.3;
  return {root, bytes, dispose() { geo.dispose(); m.dispose(); t.dispose(); c.width = c.height = 0; }};
}
