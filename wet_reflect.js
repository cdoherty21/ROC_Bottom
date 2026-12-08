// Wet-street reflections: buildings, lamps and sky mirrored in puddles, like the rainy references.
// Each frame (only while the ground is wet, never on Low) the scene is rendered once more at half
// resolution from a camera mirrored in the horizontal plane at the player's ground height; ground
// materials patched with addPuddles() blend that image in through a puddle mask (procedural noise,
// so puddle positions are invented, not surveyed) and a thin wet sheen everywhere else.
import * as THREE from '/vendor/three.module.min.js';
import {WET} from '/weather.js';

const BLANK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLANK.needsUpdate = true;
export const REFL = {tex: {value: BLANK}, mat: {value: new THREE.Matrix4()}, on: {value: 0}};
const mirror = new THREE.PerspectiveCamera(), size = new THREE.Vector2(), dir = new THREE.Vector3(), up = new THREE.Vector3();
const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
let rt = null;

// groundY: height of the street around the player (metres). Call before the main render.
export function updateReflection(renderer, scene, camera, groundY, enabled = true) {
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
    Object.assign(shader.uniforms, {rocRefl: REFL.tex, rocReflMat: REFL.mat, rocReflOn: REFL.on, rocPudAmt: {value: amount}});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 rocReflMat; varying vec4 vReflUv; varying vec3 vPudW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 wp = modelMatrix * vec4(transformed, 1.); vPudW = wp.xyz; vReflUv = rocReflMat * wp; }');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D rocRefl; uniform float rocReflOn, rocPudAmt; varying vec4 vReflUv; varying vec3 vPudW; float gPuddle, rim;
      float pudN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = fract(sin(dot(i + vec2(1., 0.), vec2(127.1, 311.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0., 1.), vec2(127.1, 311.7))) * 43758.5453), d = fract(sin(dot(i + vec2(1., 1.), vec2(127.1, 311.7))) * 43758.5453);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { // Puddles collect in a few low patches (roads ~10 %, sidewalks less), each with a ragged edge and a
          // darker damp rim; the rest of the surface is only damp.
          float n = pudN(vPudW.xz * .3) * .55 + pudN(vPudW.xz * 1.1 + 3.7) * .3 + pudN(vPudW.xz * 3.6) * .15;
          float th = mix(.74, .685, clamp(rocPudAmt, 0., 1.));
          gPuddle = smoothstep(th, th + .025, n) * rocReflOn;
          rim = smoothstep(th - .07, th, n) * (1. - gPuddle) * rocReflOn;
          diffuseColor.rgb *= (1. - .3 * gPuddle) * (1. - .22 * rim); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .03, gPuddle); roughnessFactor = min(roughnessFactor, mix(1., .55, rim));`)
      .replace('#include <opaque_fragment>', `{
          vec3 V = normalize(cameraPosition - vPudW); float fr = .04 + .96 * pow(1. - clamp(V.y, 0., 1.), 5.);
          vec2 ruv = vReflUv.xy / vReflUv.w + (vec2(pudN(vPudW.xz * 4.), pudN(vPudW.zx * 4. + 7.)) - .5) * .006 * (1. - gPuddle);
          vec3 refl = texture2D(rocRefl, ruv).rgb;
          float k = rocReflOn * mix(.06 * rocPudAmt + .1 * rim, .85, gPuddle / max(rocReflOn, 1e-3)) * mix(.45, 1., fr);
          outgoingLight = mix(outgoingLight, refl, clamp(k, 0., .95)); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|puddles' + amount; m.needsUpdate = true;
}
