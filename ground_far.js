// The region in natural colour at 8 m (public-domain USDA aerial photographs, tools/ground/naip_ground.py), for ground seen from far off or from the air:
// pavement, dry and green grass and the patchwork of fields lie where they really lie. Without the picture the distant ground keeps its plain colours.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const none = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); none.needsUpdate = true;
export const seenFar = {rocSeen: {value: none}, rocSeenBox: {value: new THREE.Vector4(0, 0, 0, 0)}};
let asked = false;
export async function loadSeenFar() {
  if (asked || !window.ROC?.web) return; asked = true;
  try {
    const at = new URL('map/ground/', document.baseURI), d = await (await fetch(new URL('index.json', at))).json(), o = d.overview; if (!o) return;
    const t = await new THREE.TextureLoader().loadAsync(new URL('overview.webp?v=' + d.version, at).href); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    seenFar.rocSeen.value = t; seenFar.rocSeenBox.value.set(o.origin[0], o.origin[1], o.size[0] * o.metres, o.size[1] * o.metres);
  } catch { /* plain colours stay */ }
}
// seenAt(game x, y): paved 0..1, dry 0..1, light against the usual grass (1 = the same), and whether there is a picture here.
export const SEEN = `uniform sampler2D rocSeen;uniform vec4 rocSeenBox;
  vec4 seenAt(vec2 p){if(rocSeenBox.z<1.)return vec4(0.,0.,1.,0.);vec2 u=(p-rocSeenBox.xy)/rocSeenBox.zw;if(min(u.x,u.y)<.001||max(u.x,u.y)>.999)return vec4(0.,0.,1.,0.);
    vec3 s=texture2D(rocSeen,u).rgb;float l=dot(s,vec3(.3,.45,.25));if(l<.02)return vec4(0.,0.,1.,0.);float warm=log((s.r+.02)/(s.b+.02)),green=s.g-max(s.r,s.b);
    return vec4(smoothstep(.05,0.,green)*smoothstep(.2,.09,warm)*smoothstep(.22,.38,l),smoothstep(.12,.3,warm)*smoothstep(.07,.0,green),clamp(l/.37,.62,1.45),1.);}
  // Grass and fields take the lightness and dryness of the photograph, bare ground its grey.
  vec3 seenGround(vec3 g,vec4 q,float snow){g*=mix(1.,q.z,.7);g=mix(g,vec3(.185,.145,.072)*q.z,q.y*.78);return mix(g,vec3(.135,.13,.124)*mix(1.,q.z,.6),q.x*.82*(1.-snow*.8));}`;
