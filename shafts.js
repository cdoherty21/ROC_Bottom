// Light shafts: sunlight scattered by the air between the camera and what it sees, dark where a building, a tree or a
// bridge shades that air. The sun's own shadow map says which parts of each view ray are lit, so shafts always line up
// with the shadows on the street. Marched at a quarter of the resolution, then smoothed while keeping edges.
//
// Strength is not a style knob: it follows the visibility distance of the weather (optics.mjs DAYLIGHT) and the metered
// sun, so it is strong toward a low sun after rain, faint at noon and absent under cloud or at night. Never on Low.
//
// The sky dome is painted with the glow of fully lit air already in it. Over the sky the pass therefore only takes away
// the light of the shaded stretches; over buildings, trees and ground it adds the light of the lit ones.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {ShaderPass} from './vendor/three_addons.js?v=5abae64f22';

const vertexShader = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// Forward scattering of haze droplets (Henyey-Greenstein). Kept in JS too, so the strength can be tested.
export const G = .7;
export const SHARE = .4; // the material haze (surface.js) and the sky carry the rest of the scattered light
export const phase = mu => (1 - G * G) / (4 * Math.PI * Math.pow(1 + G * G - 2 * G * mu, 1.5));
// Below this the pass is skipped: rain, gloom, snow and night stay under it, a dusk after rain is just above.
export const VISIBLE = .045;
// Brightest value a fully lit ray can add, in scene units: used to skip the pass when nothing would be visible.
export const strongest = (sun, extinction, range) => SHARE * sun * phase(1) * (1 - Math.exp(-extinction * range));

const march = steps => ({
  defines: {STEPS: steps},
  uniforms: {zBuffer: {value: null}, sunMap: {value: null}, sunMatrix: {value: new THREE.Matrix4()}, view: {value: new THREE.Matrix4()}, unproject: {value: new THREE.Matrix4()},
    range: {value: new THREE.Vector3()}, sunDir: {value: new THREE.Vector3()}, sunCol: {value: new THREE.Color()}, extinction: {value: 0}},
  vertexShader,
  fragmentShader: `varying vec2 vUv;
    precision highp sampler2DShadow;
    uniform sampler2D zBuffer; uniform sampler2DShadow sunMap; uniform mat4 sunMatrix, view, unproject;
    uniform vec3 range, sunDir, sunCol; uniform float extinction; // range: near, far, longest march (m)
    void main() {
      vec4 q = unproject * vec4(vUv * 2. - 1., 1., 1.); vec3 ray = q.xyz / q.w; ray /= -ray.z; // one metre of depth along the ray
      float z = range.x * range.y / (range.y - texture2D(zBuffer, vUv).x * (range.y - range.x)), len = length(ray);
      float reach = min(z * len, range.z), stride = reach / float(STEPS);
      vec3 dir = mat3(view) * (ray / len), eye = view[3].xyz;
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), lit = 0., whole = 0.;
      for (int i = 0; i < STEPS; i++) {
        float t = (float(i) + jitter) * stride;
        vec3 c = (sunMatrix * vec4(eye + dir * t, 1.)).xyz;
        // Outside the shadow map nothing is known: count it as lit, like the materials do.
        float s = all(greaterThan(c, vec3(0.))) && all(lessThan(c, vec3(1.))) ? texture(sunMap, c) : 1.;
        float w = exp(-extinction * t); lit += s * w; whole += w;
      }
      float mu = dot(dir, sunDir), k = 1. + ${(G * G).toFixed(4)} - ${(2 * G).toFixed(4)} * mu;
      float ph = ${((1 - G * G) / (4 * Math.PI)).toFixed(6)} / (k * sqrt(k));
      float open = step(range.y * .98, z); // sky
      gl_FragColor = vec4(sunCol * ((lit - whole * open) * stride * extinction * ph * ${SHARE.toFixed(2)}), z);
    }`});
const blend = {
  uniforms: {tDiffuse: {value: null}, air: {value: null}, zBuffer: {value: null}, range: {value: new THREE.Vector3()}, texel: {value: new THREE.Vector2()}},
  vertexShader,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, air, zBuffer; uniform vec2 texel; uniform vec3 range;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      // 4 x 4 removes the march's dither pattern; samples at a different distance than this pixel do not bleed over edges.
      float z = range.x * range.y / (range.y - texture2D(zBuffer, vUv).x * (range.y - range.x)), n = 0.; vec3 sum = vec3(0.);
      for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
        vec4 a = texture2D(air, vUv + (vec2(x, y) - 1.5) * texel); float d = abs(a.a - z) / max(min(z, a.a), 1.), w = 1. / (1. + 400. * d * d);
        sum += a.rgb * w; n += w;
      }
      // Where every sample belongs to something else (a twig against the sky) fade out instead of guessing.
      c.rgb = max(c.rgb + sum / max(n, .2), c.rgb * .5);
      gl_FragColor = c;
    }`};

export class ShaftPass extends ShaderPass {
  // Goes straight after the RenderPass, whose target must carry a depthTexture. blocked(): true under water.
  constructor({sun, sunDir, camera, extinction, blocked = () => false, range = 110, steps = 10}) {
    super(blend);
    Object.assign(this, {sun, sunDir, camera, extinction, blocked, range, wanted: true});
    this.march = new ShaderPass(march(steps)); this.march.material.depthTest = this.march.material.depthWrite = false;
    this.air = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType, depthBuffer: false});
  }
  setSize(w, h) { this.air.setSize(Math.max(2, Math.ceil(w / 4)), Math.max(2, Math.ceil(h / 4))); this.uniforms.texel.value.set(1 / this.air.width, 1 / this.air.height); }
  // The sun is up, its light gets through the clouds and the shadow map exists.
  get active() {
    const s = this.sun.color, peak = Math.max(s.r, s.g, s.b) * this.sun.intensity;
    return !!(this.wanted && !this.blocked() && this.sun.shadow.map?.depthTexture?.compareFunction && this.sunDir.y > .02 && strongest(peak, this.extinction.value, this.range) > VISIBLE);
  }
  // Out of the chain when there is nothing to draw: call once per frame before composer.render().
  prepare() { this.enabled = this.active; return this.enabled; }
  render(renderer, write, read) {
    const u = this.march.uniforms, cam = this.camera;
    u.zBuffer.value = read.depthTexture; u.sunMap.value = this.sun.shadow.map.depthTexture; u.sunMatrix.value.copy(this.sun.shadow.matrix);
    u.view.value.copy(cam.matrixWorld); u.unproject.value.copy(cam.projectionMatrixInverse); u.range.value.set(cam.near, cam.far, this.range);
    u.sunDir.value.copy(this.sunDir); u.sunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity); u.extinction.value = this.extinction.value;
    this.march.render(renderer, this.air, read);
    this.uniforms.air.value = this.air.texture; this.uniforms.zBuffer.value = read.depthTexture; this.uniforms.range.value.copy(u.range.value);
    super.render(renderer, write, read);
  }
}
