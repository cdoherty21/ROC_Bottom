// Traffic lights and stop signs drawn at the junctions that Traffic (gameplay.js) controls: one post per
// approach, on the right-hand corner before the junction, facing oncoming traffic. Only junctions near
// the player are built (pooled by junction + approach); lamp states follow signalFor() every frame, so
// what the player sees is exactly what traffic obeys. Generic shapes and colours (US-style 3-lamp heads,
// red octagon stop signs); the real downtown signal positions are not surveyed.
import * as THREE from '/vendor/three.module.min.js';
import {junction, signalFor} from '/gameplay.js';

const POLE = new THREE.MeshStandardMaterial({color: 0x2b2e31, metalness: .6, roughness: .45});
const HOUSING = new THREE.MeshStandardMaterial({color: 0x1d1f12, roughness: .6});
const LAMP = {red: [0xff2a1a, 0x3a0b08], yellow: [0xffb020, 0x3a2a08], green: [0x2dff8a, 0x08301c]};
const lampMat = {};
for (const [k, [on, off]] of Object.entries(LAMP)) {
  lampMat[k + 'On'] = new THREE.MeshStandardMaterial({color: on, emissive: on, emissiveIntensity: 3.2, roughness: .3});
  lampMat[k + 'Off'] = new THREE.MeshStandardMaterial({color: off, emissive: 0x000000, roughness: .3});
}
const STOP = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#b5121b'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); } g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 38px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const stopMat = new THREE.MeshStandardMaterial({map: STOP, transparent: true, alphaTest: .5, roughness: .5, side: THREE.DoubleSide});
const GEO = {pole: new THREE.CylinderGeometry(.07, .09, 1, 8), arm: new THREE.CylinderGeometry(.05, .05, 1, 6), head: new THREE.BoxGeometry(.34, 1.0, .26), lamp: new THREE.CircleGeometry(.12, 14), sign: new THREE.PlaneGeometry(.76, .76)};

function signalPost(armLen) {
  const g = new THREE.Group(), pole = new THREE.Mesh(GEO.pole, POLE); pole.scale.y = 5.6; pole.position.y = 2.8; g.add(pole);
  const arm = new THREE.Mesh(GEO.arm, POLE); arm.scale.y = armLen; arm.rotation.z = Math.PI / 2; arm.position.set(-armLen / 2, 5.4, 0); g.add(arm);
  const lamps = {};
  for (const [x, y] of [[0, 2.2], [-armLen + .3, 5.1]]) { // a head on the pole and one over the lane
    const head = new THREE.Mesh(GEO.head, HOUSING); head.position.set(x, y, 0); g.add(head);
    ['red', 'yellow', 'green'].forEach((k, i) => { const l = new THREE.Mesh(GEO.lamp, lampMat[k + 'Off']); l.position.set(x, y + .3 - i * .3, .135); g.add(l); (lamps[k] ||= []).push(l); });
  }
  for (const o of g.children) o.castShadow = true;
  g.userData.lamps = lamps; return g;
}
function stopPost() {
  const g = new THREE.Group(), pole = new THREE.Mesh(GEO.pole, POLE); pole.scale.set(.6, 2.4, .6); pole.position.y = 1.2; g.add(pole);
  const s = new THREE.Mesh(GEO.sign, stopMat); s.position.set(0, 2.25, .06); g.add(s); return g;
}

export class Junctions3D {
  constructor(root, {groundAt, low = false} = {}) { this.root = root; this.groundAt = groundAt; this.low = low; this.pool = new Map(); this.t = 0; }
  // graph: the traffic road graph; clock: Traffic.t (seconds); at: {x, y} of the player.
  update(dt, graph, clock, at) {
    this.t -= dt;
    if (this.t <= 0) { // rebuild the set near the player twice a second
      this.t = .5; const R = this.low ? 70 : 130, live = new Set();
      for (const n of graph.nodes.values()) {
        if (Math.abs(n.x - at.x) > R || Math.abs(n.y - at.y) > R) continue;
        const ctl = junction(n); if (!ctl) continue;
        for (const e of n.in) {
          const key = n.k + '|' + e.id; live.add(key); if (this.pool.has(key)) continue;
          const a = e.pts.at(-2), b = e.pts.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / L, fy = (b[1] - a[1]) / L;
          const back = Math.max(...n.out.map(o => o.half), e.half) + .8, side = e.oneway ? e.half + .6 : e.half + .6; // right-hand corner, before the crossing
          const x = b[0] - fx * back + fy * side, y = b[1] - fy * back - fx * side;
          const post = ctl.kind === 'signal' ? signalPost(Math.min(5.5, e.oneway ? e.half : e.half * .6 + 1)) : stopPost();
          post.position.set(x, this.groundAt(x, y), -y); post.rotation.y = Math.atan2(-fx, fy); // lamps (local +z) face oncoming traffic; the arm (local -x) reaches over the lane
          post.userData.edge = e; this.root.add(post); this.pool.set(key, post);
        }
      }
      for (const [k, p] of this.pool) if (!live.has(k)) { this.root.remove(p); this.pool.delete(k); }
    }
    for (const p of this.pool.values()) {
      const lamps = p.userData.lamps; if (!lamps) continue;
      const st = signalFor(p.userData.edge, clock); if (st === p.userData.st) continue; p.userData.st = st;
      for (const k of ['red', 'yellow', 'green']) for (const l of lamps[k]) l.material = lampMat[k + (k === st ? 'On' : 'Off')];
    }
  }
}
