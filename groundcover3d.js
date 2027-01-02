// What the ground is made of, metre by metre, read from public-domain USDA aerial photographs (tools/ground/naip_ground.py).
//
// Every 256 m square has one small grey picture (258 x 388, a metre of overlap all round): how far the ground is paved or bare (1 m),
// how light it is and how warm (2 m), both as logarithms against the roads of the same photograph.
// The lawn between the streets, mapped lots and streets all read it, so a lot crumbles into the grass where it really does,
// grass is dry where it is dry, and patches of old and new asphalt lie where they lie. What a metre cannot show (the shape of the
// crumbling edge, tufts, stones) is generated; no cracks or potholes are drawn from it.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {GRAIN} from './pavement3d.js?v=5abae64f22';
import {turfScan} from './foliage3d.js?v=5abae64f22';
import {SNOW, WET} from './weather.js?v=5abae64f22';

export const SIDE = 258, ROWS = 388;
const NOFARM = new THREE.DataTexture(new Uint8Array(4), 1, 1); NOFARM.needsUpdate = true;
// Where the farm map has crops (4 m): kind, direction. Any kind counts as farmland.
export function farmland(raw) { const t = new THREE.DataTexture(raw, 64, 64, THREE.RGFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
let ready = null;
const base = () => new URL('map/ground/', document.baseURI);
const squares = () => ready ??= window.ROC?.web ? fetch(new URL('index.json', base())).then(r => r.ok ? r.json() : null).then(d => d && {v: d.version, has: new Set(d.squares)}).catch(() => null) : Promise.resolve(null);

// The picture of one square: {texture, paved(x, y)} or null. x, y are game metres.
export async function groundSquare(id) {
  const [, cx, cy] = id.split(':').map(Number), list = await squares(); if (!list?.has.has(cx + '_' + cy)) return null;
  try {
    const r = await fetch(new URL(`${cx}_${cy}.webp?v=${list.v}`, base())); if (!r.ok) return null;
    const image = await createImageBitmap(await r.blob(), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
    const c = document.createElement('canvas'); c.width = SIDE; c.height = ROWS; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(image, 0, 0); image.close?.();
    const rgba = g.getImageData(0, 0, SIDE, ROWS).data, data = new Uint8Array(SIDE * ROWS); for (let k = 0; k < data.length; k++) data[k] = rgba[4 * k];
    const texture = new THREE.DataTexture(data, SIDE, ROWS, THREE.RedFormat, THREE.UnsignedByteType); texture.unpackAlignment = 1; texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.colorSpace = THREE.NoColorSpace; texture.needsUpdate = true;
    const x0 = cx * 256, y0 = cy * 256;
    return {texture, x0, y0, paved: (x, y) => data[Math.min(257, Math.max(0, Math.floor(y - y0) + 1)) * SIDE + Math.min(257, Math.max(0, Math.floor(x - x0) + 1))] / 255};
  } catch { return null; }
}

const HEAD = `
  varying vec3 vGc; uniform sampler2D rocGc, rocGcGrain, rocGcTurf, rocGcFarm; uniform vec2 rocGcAt; uniform float rocGcSnow, rocGcWet;
  float gcHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float gcNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gcHash(i), gcHash(i + vec2(1., 0.)), f.x), mix(gcHash(i + vec2(0., 1.)), gcHash(i + 1.), f.x), f.y); }
  float gcField(vec2 xy) { return clamp(texture2D(rocGcFarm, clamp((xy - rocGcAt) / 256., 0., 1.)).r * 255., 0., 1.); }
  float gcPaved(vec2 xy){vec2 l=clamp(xy-rocGcAt,0.,256.);return texture2D(rocGc,(l+1.)/vec2(258.,388.)).r;}
  vec3 gcRead(vec2 xy) { // paved 0..1, ln light, ln warmth
    vec2 l = clamp(xy - rocGcAt, 0., 256.), h = (l + 2.) * .5;
    float p = texture2D(rocGc, (l + 1.) / vec2(${SIDE}., ${ROWS}.)).r;
    h = clamp(h, vec2(.5), vec2(128.5, 129.5));
    return vec3(p, (texture2D(rocGc, vec2(h.x, h.y + 258.) / vec2(${SIDE}., ${ROWS}.)).r * 255. - 128.) / 90., (texture2D(rocGc, vec2(h.x + 129., h.y + 258.) / vec2(${SIDE}., ${ROWS}.)).r * 255. - 128.) / 150.);
  }`;
// Colours are linear. The asphalt matches ROAD in play3d.js, so a lot and the street beside it agree.
const BODY = `
  vec2 gcXY = vec2(vGc.x, -vGc.z); vec3 gc = gcRead(gcXY); float gcRawPaved=gc.x;
  float gcFoot = max(length(dFdx(gcXY)), length(dFdy(gcXY))), gcNear = 1. - smoothstep(.15, .9, gcFoot);
  float gcN = mix(.5, gcNoise(gcXY * 1.1) * .36 + gcNoise(gcXY * 3.7) * .32 + gcNoise(gcXY * 13.) * .32, gcNear);
  // Real edges jump within a metre or two. A slow in-between value is ground hidden under crowns and shadows, filled in from around it:
  // that is a yard far more often than a lot, so it counts as paved only when nearly everything round it is.
  // A symmetric gradient avoids raster steps changing character depending
  // on which side of a road the source cell falls. Pure paved and natural
  // cells retain their evidence; only mixed edge pixels get art detail.
  float gcStep=max(abs(gcPaved(gcXY+vec2(.85,0.))-gcPaved(gcXY-vec2(.85,0.))),abs(gcPaved(gcXY+vec2(0.,.85))-gcPaved(gcXY-vec2(0.,.85))));
  gc.x = mix(smoothstep(.9, .995, gc.x), gc.x, smoothstep(.05, .2, gcStep));
  float gcEdge = 4. * gc.x * (1. - gc.x), gcFarm = gcField(gcXY);
  // The farm map has holes inside fields: warm bare ground with farmland close by is the same field.
  gcFarm = max(gcFarm, smoothstep(.02, .08, gc.z) * clamp(gcField(gcXY + vec2(30., 0.)) + gcField(gcXY - vec2(30., 0.)) + gcField(gcXY + vec2(0., 30.)) + gcField(gcXY - vec2(0., 30.)) + gcField(gcXY + vec2(55., 55.)) + gcField(gcXY - vec2(55., 55.)), 0., 1.));
  float gcIrregular=(gcN-.5)*mix(.28+1.35*gcEdge,.5+1.9*gcEdge,gcFarm)*step(.02,gcEdge);
  float gcThreshold=mix(mix(.33,.15,gcNear),mix(.3,.07,gcNear),gcFarm);
  float gcK=smoothstep(.5-gcThreshold,.5+gcThreshold,gc.x+gcIrregular);
  float gcFringe=smoothstep(.06,.38,gc.x)*(1.-smoothstep(.64,.96,gc.x))*smoothstep(.035,.28,gcStep)*(1.-gcFarm);
  float gcGrit = texture2D(rocGcGrain, gcXY * .5).r * 1.98, gcEarth = max(smoothstep(.13, .27, gc.z), gcFarm);
  vec3 gcWarm = exp(clamp(gc.z, -.3, .7) * vec3(.3, .02, -.36));
  vec3 gcStone = vec3(.131, .125, .121) * exp(clamp(gc.y, -.9, .75)) * gcWarm * mix(1., gcGrit, .8) * mix(1., .72 + .56 * gcNoise(gcXY * 7.), gcEarth * gcNear) * mix(1., .62, rocGcWet);
  // Plowed or harvested fields and bare dirt are brown, never asphalt.
  gcStone = mix(gcStone, vec3(.158, .112, .070) * exp(clamp(gc.y * .8, -.6, .45)) * mix(1., gcGrit, .45) * (.78 + .44 * gcN) * mix(1., .6, rocGcWet), gcEarth);`;
const GRASS = `
  float gcDry = smoothstep(.16, .5, gc.z) * (1. - gc.x * .4);
  vec3 gcTint = mix(vec3(1.), vec3(1.34, 1.06, .74), gcDry) * exp(clamp((gc.y + .55) * .55, -.42, .38));
  // Where the pavement ends the grass is thin and the earth shows through.
  float gcWorn = max(smoothstep(.1,.45,gc.x)*(1.-smoothstep(.38,.62,gcN))*.75,gcFringe*(.36+.48*gcN));
  vec3 gcSoil=vec3(.135,.105,.073)*(.70+.60*gcN)*mix(1.,gcGrit,.28)*mix(1.,.60,rocGcWet);`;
// Ground steeper than about 48 degrees holds no lawn: along the Genesee it is bedrock. Beds of shale and limestone run level through the cliffs,
// harder ones stand out paler, with ferns and grass on the ledges. Bed thickness and colour follow photographs of High Falls; where each bed lies is generated.
const CLIFF = `
  // Interpolated world normal is continuous over native terrain vertices.
  // The old derivative-normal threshold painted whole triangles concrete.
  #ifdef FLAT_SHADED
    vec3 gcUp = normalize(cross(dFdx(vGc),dFdy(vGc)));
  #else
    vec3 gcUp = inverseTransformDirection(normalize(vNormal),viewMatrix);
  #endif
  float gcSteep = 1. - smoothstep(.48,.76,abs(gcUp.y));
  if (gcSteep > .001) {
    float gcAlong = abs(gcUp.x) > abs(gcUp.z) ? vGc.z : vGc.x, gcPx = max(fwidth(vGc.y), .001), gcH = vGc.y + .5 * gcNoise(vec2(gcAlong * .045, 3.)) + .12 * gcNoise(vec2(gcAlong * .6, vGc.y * .4));
    float gcBed = floor(gcH / .85), gcIn = fract(gcH / .85), gcThin = gcNoise(vec2(gcAlong * .09, gcH * 5.5)), gcHard = step(.66, gcHash(vec2(gcBed, 7.)));
    float gcJoint = (1.-smoothstep(.0,.06, abs(fract(gcAlong * .31 + gcHash(vec2(gcBed, 2.)) * 9.) - .5))) * gcHard * (1. - smoothstep(.1, .5, gcPx));
    vec3 gcRock = mix(vec3(.105, .098, .088), vec3(.205, .186, .158), gcHard * .8 + .2 * gcHash(vec2(gcBed, 1.))) * (.72 + .56 * mix(.5, gcThin, 1. - smoothstep(.15, .8, gcPx)));
    gcRock *= 1. - .45 * (1.-smoothstep(.0,.16,gcIn)) * (1. - smoothstep(.3, 1.2, gcPx)) - .35 * gcJoint; gcRock *= mix(.78, 1.12, gcNoise(vec2(gcAlong * .05, vGc.y * .07)));
    gcRock = mix(gcRock, gcRock * vec3(1.18, .98, .80), .6 * gcNoise(vec2(gcAlong * .03 + 9., vGc.y * .11))); gcRock *= mix(1., .62, rocGcWet);
    float gcFern = smoothstep(.60, .76, gcNoise(vec2(gcAlong * .16, vGc.y * .34) + 4.)) * .7; 
    // No invented wall solely from latitude or slope: source ground pigment
    // controls the transition; actual mapped retaining walls have their own mesh.
    float gcTrench = smoothstep(.27,.72,gc.x)*(1.-gcFarm), gcPour = gcHash(vec2(floor(gcAlong / 4.9), 5.)), gcJ = min(fract(gcAlong / 4.9), 1. - fract(gcAlong / 4.9)) * 4.9, gcL = min(fract(vGc.y / 1.22), 1. - fract(vGc.y / 1.22)) * 1.22;
    vec3 gcWall = vec3(.335, .318, .285) * (.86 + .2 * gcPour) * (.84 + .3 * gcNoise(vec2(gcAlong * .5, vGc.y * .6)));
    gcWall *= 1. - .5 * (1. - smoothstep(.0, .035, gcJ)) * (1. - smoothstep(.1, .6, gcPx)) - .14 * (1. - smoothstep(.0, .03, gcL)) * (1. - smoothstep(.05, .3, gcPx));
    gcWall = mix(gcWall, vec3(.13, .122, .105), smoothstep(.52, .86, gcNoise(vec2(gcAlong * 2.3, vGc.y * .16))) * .55); gcWall = mix(gcWall, vec3(.43, .42, .39), smoothstep(.60, .9, gcNoise(vec2(gcAlong * 1.1 + 31., vGc.y * .22))) * .3) * mix(1., .6, rocGcWet);
    gcOut = mix(gcOut, mix(mix(gcRock, vec3(.050, .068, .026), gcFern), gcWall, gcTrench), gcSteep);
  }`;

// Runs after the wear of surface.js, whose green and straw tints are meant for plants, not for bare ground.
// kind: 'lawn' (everything between the streets), 'lot' (mapped parking: weeds where it is overgrown) or 'road' (light and patches only)
export function groundCover(m, square, kind) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey(), u = {rocGc: {value: square.texture}, rocGcAt: {value: new THREE.Vector2(square.x0, square.y0)}, rocGcGrain: GRAIN, rocGcTurf: turfScan, rocGcFarm: {value: square.farm || NOFARM}, rocGcSnow: SNOW, rocGcWet: WET};
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGc = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <metalnessmap_fragment>', `{ ${BODY}
      ${kind === 'lawn' ? GRASS + `
      vec3 gcOut=mix(mix(diffuseColor.rgb*gcTint,gcSoil,gcWorn),gcStone,gcK);
      // A mixed source pixel is a thin gravel/soil embankment, not abruptly
      // switching green lawn to perfect grey; grain follows the existing scan.
      vec3 gcShoulder=mix(gcSoil,gcStone,.34+.36*gcN);
      gcOut=mix(gcOut,gcShoulder,gcFringe*.52*(1.-gcFarm));
      ${CLIFF}
      diffuseColor.rgb = mix(gcOut, diffuseColor.rgb, clamp(rocGcSnow * .9, 0., 1.));`
      : kind === 'lot' ? GRASS + `
      // The generic yard shader remaps uncertain aerial pixels toward grass.
      // A mapped parking surface is stronger evidence: use unmodified aerial
      // pavement confidence here. Preserve coherent grass islands; mixed/shaded
      // points stay asphalt with the original colour and binder variation.
      float gcNatural=max(gcRawPaved,max(max(gcPaved(gcXY+vec2(.8,0.)),gcPaved(gcXY-vec2(.8,0.))),max(gcPaved(gcXY+vec2(0.,.8)),gcPaved(gcXY-vec2(0.,.8)))));
      float gcWeed = 1. - smoothstep(.14, .33, gcNatural);
      vec3 gcTurf = vec3(.118, .148, .066) * clamp(texture2D(rocGcTurf, gcXY * .5).rgb / vec3(.194, .212, .061), vec3(.5), vec3(1.6)) * gcTint;
      vec3 gcOut = mix(diffuseColor.rgb * exp(clamp(gc.y, -.75, .6)) * mix(vec3(1.), gcWarm, .8), mix(gcTurf, gcSoil, gcWorn), gcWeed);
      gcOut=mix(gcOut,mix(gcSoil,gcStone,.45+.23*gcN),gcFringe*.22*gcWeed*(1.-gcFarm));
      diffuseColor.rgb = mix(gcOut, diffuseColor.rgb, clamp(rocGcSnow * .9, 0., 1.));`
      : `
      diffuseColor.rgb *= mix(exp(clamp(gc.y, -.45, .4) * .85) * mix(vec3(1.), gcWarm, .6), vec3(1.), max(gPaveKnown, clamp(rocGcSnow, 0., 1.)));`} }
      #include <metalnessmap_fragment>`);
  };
  m.customProgramCacheKey = () => key + '|ground7-edge-transition' + kind; m.needsUpdate = true; return m;
}
