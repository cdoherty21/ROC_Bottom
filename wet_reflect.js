// Wet-street reflections: buildings, lamps and sky mirrored in puddles, like the rainy references.
// Each frame (only while the ground is wet, never on Low) the scene is rendered once more at half
// resolution from a camera mirrored in the horizontal plane at the player's ground height; ground
// materials patched with addPuddles() blend that image in through a puddle mask and a thin wet sheen
// everywhere else. Puddles stand only where the 2017 County LiDAR measured a dip that holds water, and the
// measured relief tilts the shading (relief3d.js, world_relief.py); unmeasured chunks stay evenly damp.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {WET,WET_SKY_TOP,WET_SKY_HORIZON} from './weather.js?v=5abae64f22';
import {RELIEF, RELIEF_GLSL} from './relief3d.js?v=5abae64f22';

const BLANK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLANK.needsUpdate = true;
// on: mirror pass running (it is switched off when the frame rate drops); wet: how wet the street is. Puddles
// follow `wet`, so they stay (dark, glossy, reflecting the sky light) when the mirror pass is off.
export const REFL = {tex: {value: BLANK}, mat: {value: new THREE.Matrix4()}, on: {value: 0}, wet: {value: 0}};
const mirror = new THREE.PerspectiveCamera(), size = new THREE.Vector2(), dir = new THREE.Vector3(), up = new THREE.Vector3();
const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
let rt = null;

// groundY: height of the street around the player (metres). Call before the main render.
export function updateReflection(renderer, scene, camera, groundY, enabled = true) {
  REFL.wet.value = WET.value > .05 ? WET.value : 0;
  const wet = enabled ? WET.value : 0;
  REFL.on.value = wet > .05 ? wet : 0;
  if (!REFL.on.value) return;
  renderer.getDrawingBufferSize(size);
  const w = Math.max(2, Math.floor(size.x / 2)), h = Math.max(2, Math.floor(size.y / 2));
  if (!rt) rt = new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType});
  else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  // Mirror the camera in the plane y = groundY.
  mirror.copy(camera, false); mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  camera.getWorldDirection(dir); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  mirror.position.set(camera.position.x, 2 * groundY - camera.position.y, camera.position.z);
  mirror.up.set(up.x, -up.y, up.z);
  mirror.lookAt(mirror.position.x + dir.x, mirror.position.y - dir.y, mirror.position.z + dir.z);
  mirror.updateMatrixWorld(true);
  REFL.mat.value.copy(BIAS).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
  // Only what stands above the street is reflected (the ground itself and anything below is clipped).
  clip.constant = -(groundY + .3);
  const prevRT = renderer.getRenderTarget(), prevClip = renderer.clippingPlanes, prevShadow = renderer.shadowMap.autoUpdate;
  REFL.tex.value = BLANK; // never sample the target while drawing into it
  renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [clip];
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirror);
  renderer.setRenderTarget(prevRT); renderer.clippingPlanes = prevClip; renderer.shadowMap.autoUpdate = prevShadow;
  REFL.tex.value = rt.texture;
}

// Patch a ground material (MeshStandardMaterial) to show puddles. amount: how puddly this surface gets.
export function addPuddles(m, amount = 1) {
  if (!m || m.userData.puddles) return; m.userData.puddles = true;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (shader, r) => {
    prev?.call(m, shader, r);
    Object.assign(shader.uniforms, {rocRefl: REFL.tex, rocReflMat: REFL.mat, rocReflOn: REFL.on, rocPudWet: REFL.wet, rocPudAmt: {value: amount},
      rocReliefTex: RELIEF.atlas, rocReliefTab: RELIEF.table});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 rocReflMat; varying vec4 vReflUv; varying vec3 vPudW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 wp = modelMatrix * vec4(transformed, 1.); vPudW = wp.xyz; vReflUv = rocReflMat * wp; }');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D rocRefl; uniform float rocReflOn, rocPudWet, rocPudAmt; varying vec4 vReflUv; varying vec3 vPudW; float gPuddle, rim; vec2 gTilt;
      ${RELIEF_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { // Measured relief (mm-scale dips, gutters, crowns): water stands where the survey says the surface
          // holds more than a few mm, with a darker damp fringe; the slope of the relief tilts the shading.
          vec2 xy = vec2(vPudW.x, -vPudW.z);
          vec3 r0 = rocRelief(xy);
          float e = .5, hx = rocRelief(xy + vec2(e, 0.)).x, hy = rocRelief(xy + vec2(0., e)).x;
          gTilt = r0.z * vec2(-(hx - r0.x), hy - r0.x) / e;
          float th = mix(.007, .003, clamp(rocPudAmt, 0., 1.));
          gPuddle = smoothstep(th, th + .003, r0.y) * rocPudWet * r0.z;
          rim = smoothstep(th * .2, th, r0.y) * (1. - gPuddle) * rocPudWet * r0.z;
          diffuseColor.rgb *= (1. - .3 * gPuddle) * (1. - .22 * rim); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(gTilt.x, 0., gTilt.y, 0.)).xyz * (1. - gPuddle));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .03, gPuddle); roughnessFactor = min(roughnessFactor, mix(1., .55, rim));`)
      .replace('#include <opaque_fragment>', `{
          vec3 V = normalize(cameraPosition - vPudW); float fr = .04 + .96 * pow(1. - clamp(V.y, 0., 1.), 5.);
          vec2 ruv = vReflUv.xy / vReflUv.w + gTilt * .25 * (1. - gPuddle); // reflections wobble with the measured surface
          vec3 refl = texture2D(rocRefl, ruv).rgb;
          float k = rocReflOn * mix(.06 * rocPudAmt + .1 * rim, .85, gPuddle / max(rocPudWet, 1e-3)) * mix(.45, 1., fr);
          outgoingLight = mix(outgoingLight, refl, clamp(k, 0., .95)); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|puddles4' + amount; m.needsUpdate = true;
}

// Low quality: measured relative terrain detail and puddle colour/roughness,
// without the expensive mirror pass. One relief lookup and no additional draws.
export function addLowRelief(m,amount=1){
  if(!m||m.userData.puddles)return;
  m.userData.puddles=true;
  const prev=m.onBeforeCompile,key=m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile=(shader,r)=>{
    prev?.call(m,shader,r);
    Object.assign(shader.uniforms,{rocReliefTex:RELIEF.atlas,rocReliefTab:RELIEF.table,rocLowRain:WET,rocLowAmt:{value:amount},rocLowSky:WET_SKY_TOP,rocLowHorizon:WET_SKY_HORIZON});
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 rocLowXY;').replace('#include <begin_vertex>','#include <begin_vertex>\n{vec4 wp=modelMatrix*vec4(transformed,1.);rocLowXY=vec2(wp.x,-wp.z);}');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 rocLowXY; uniform float rocLowRain,rocLowAmt; uniform vec3 rocLowSky,rocLowHorizon; float rocPool,rocRim;\n'+RELIEF_GLSL)
      .replace('#include <map_fragment>',`#include <map_fragment>
       {vec3 rel=rocRelief(rocLowXY);float th=mix(.007,.003,rocLowAmt);
       rocPool=smoothstep(th,th+.003,rel.y)*rocLowRain*rel.z;
       rocRim=smoothstep(th*.2,th,rel.y)*(1.-rocPool)*rocLowRain*rel.z;
       // Subtle measured relative relief: low spots shade slightly darker.
       diffuseColor.rgb *= (1.+clamp(rel.x*2.,-.10,.10))*(1.-.30*rocPool)*(1.-.22*rocRim);}`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,rocPool);roughnessFactor=min(roughnessFactor,mix(1.,.55,rocRim));')
      .replace('#include <opaque_fragment>',`// Sky-only Fresnel for Low wet film/verified puddles: no invented mirror buildings,
      // no extra pass or texture lookup; dry surfaces are bit-identical.
      if(rocLowRain>.001){
        // The actual view-space surface normal captures terrain slope.
        float facing=max(0.,dot(normalize(vViewPosition),normal));
        float fresnel=.04+.96*pow(1.-clamp(facing,0.,1.),5.);
        vec3 skyRadiance=mix(rocLowHorizon,rocLowSky,clamp(facing*1.4,0.,1.));
        // Unmeasured chunks are simply damp: no synthetic standing water.
        float film=rocLowRain*clamp(rocLowAmt,0.,1.)*.16;
        outgoingLight=mix(outgoingLight,skyRadiance,max(film,rocPool*.38)*fresnel);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> (key?key():'')+'|measuredLowRelief2:'+amount;
  m.needsUpdate=true;
}
