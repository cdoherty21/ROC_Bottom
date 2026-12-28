// Concrete sidewalk: flags about 1.5 m square with tooled joints, laid square to the street grid. Drawn in the shader so nothing repeats.
// The joint spacing and the slight tone difference between pours are typical, not surveyed. No cracks, gum or stains are invented:
// those come only from defects3d.js (Mapillary) and relief3d.js (LiDAR).
export const GRID = 15.45 * Math.PI / 180; // East Main Street and Clinton Avenue
// Joint direction of one paved surface: the downtown grid, unless its own edges clearly run another way (East Avenue).
export function flagAngle(rings) {
  let c = 0, s = 0;
  for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 3) continue; const t = Math.atan2(dy, dx) * 4; c += Math.cos(t) * L; s += Math.sin(t) * L; }
  if (!c && !s) return GRID;
  const a = Math.atan2(s, c) / 4, off = ((a - GRID + Math.PI * 2.25) % (Math.PI / 2)) - Math.PI / 4;
  return Math.abs(off) < .1 ? GRID : GRID + Math.round(off / .0436) * .0436;
}
// Texture coordinates in units of 4 m (as every ground surface here), turned to the joints.
export const flagUV = (x, y, a = GRID) => { const c = Math.cos(a), s = Math.sin(a); return [(x * c + y * s) / 4, (y * c - x * s) / 4]; };

const GLSL = `
float swHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float swNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(swHash(i), swHash(i + vec2(1., 0.)), f.x), mix(swHash(i + vec2(0., 1.)), swHash(i + 1.), f.x), f.y); }
`;
export function flagstones(m, {size = 1.52, tone = [.315, .300, .272]} = {}) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = function (s, r) {
    prev.call(this, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <map_fragment>', `
      vec2 swP = vMapUv * 4., swC = swP / ${size.toFixed(3)}, swI = floor(swC), swF = abs(fract(swC) - .5); float swW = max(length(dFdx(swP)), length(dFdy(swP)));
      { float e = (.5 - max(swF.x, swF.y)) * ${size.toFixed(3)}; // metres to the nearest joint
        float pour = swHash(floor(swC / vec2(3., 2.)) + 7.) - .5, flag = swHash(swI) - .5, far = smoothstep(.02, .12, swW);
        vec3 c = vec3(${tone.map(v => v.toFixed(3)).join(', ')}) * (1. + .22 * pour + .13 * flag);
        float grit = (texture2D(map, vMapUv * 5.3).r - .82) * (1. - far); c *= 1. + grit * 2.6 + .16 * (swNoise(swP * .55) - .5) + .10 * (swNoise(swP * 2.9) - .5);
        float half_ = .004, joint = 1. - smoothstep(half_ - swW * .5, half_ + swW * .5 + .004, e); joint *= min(1., .014 / max(swW, 1e-4));
        float tool = smoothstep(.075, .068, e) * smoothstep(.006, .012, e) * (1. - far); // the smooth margin left by the edging tool
        c *= 1. + tool * .055; c = mix(c, vec3(.10, .092, .082), joint * .7);
        diffuseColor.rgb *= c / .82; }
      #include <map_fragment>`); // the include stays: the grain map, puddles (wet_reflect.js) and snow (weather.js) attach to it
  };
  m.customProgramCacheKey = () => key() + '|flags-5:' + size + tone; m.needsUpdate = true; return m;
}
