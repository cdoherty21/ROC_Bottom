// Ambient life: gulls circling over downtown, pigeons that scatter when you get close, a dog on its walk,
// a plane on approach to the airport, and the ROC 585 news helicopter circling the river. Original low-poly.
import * as THREE from '/vendor/three.module.min.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .8, ...o});
function bird(color, span = .5) {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), mat(color)); body.scale.set(1, .8, 2); g.add(body);
  const wing = new THREE.BoxGeometry(span, .01, .12), wl = new THREE.Mesh(wing, mat(color)), wr = wl.clone();
  wl.geometry = wing.clone().translate(-span / 2, 0, 0); wr.geometry = wing.clone().translate(span / 2, 0, 0); g.add(wl, wr); g.userData = {wl, wr};
  return g;
}
function dog() {
  const g = new THREE.Group(), fur = mat(0x8a5a2b), dark = mat(0x2b1d12);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .4, 4, 8), fur); body.rotation.x = Math.PI / 2; body.position.y = .42; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), fur); head.position.set(0, .58, .32); g.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(.08, .07, .12), dark); snout.position.set(0, .55, .44); g.add(snout);
  const legs = [[-.08, .18], [.08, .18], [-.08, -.18], [.08, -.18]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, .36, z); const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .36, 6), fur); m.position.y = -.18; l.add(m); g.add(l); return l; });
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.02, .03, .25, 6), fur); tail.position.set(0, .52, -.32); tail.rotation.x = -.8; g.add(tail);
  g.userData = {legs, tail};
  for (const o of g.children) o.castShadow = true;
  return g;
}
function plane() {
  const g = new THREE.Group(), w = mat(0xe8ecef, {metalness: .4, roughness: .4});
  const f = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 36, 12), w); f.rotation.x = Math.PI / 2; g.add(f);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34, .4, 5), w); g.add(wing);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.4, 6, 4), mat(0x2a5d9f)); tail.position.set(0, 3.5, -16); g.add(tail);
  const ht = new THREE.Mesh(new THREE.BoxGeometry(12, .3, 3), w); ht.position.z = -16; g.add(ht);
  return g;
}
function heli() {
  const g = new THREE.Group(), red = mat(0xc1272d, {metalness: .3, roughness: .5}), dark = mat(0x1c1f22);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), red); cab.scale.set(1, .9, 1.6); g.add(cab);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x223344, {metalness: .6, roughness: .1})); glass.position.set(0, .2, .9); glass.rotation.x = Math.PI / 2.4; g.add(glass);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(.25, .12, 6, 8), red); boom.rotation.x = Math.PI / 2; boom.position.z = -4.5; g.add(boom);
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(11, .06, .35), dark); rotor.position.y = 1.5; g.add(rotor);
  const rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2; rotor.add(rotor2); rotor2.position.set(0, 0, 0);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.06, 2, .2), dark); tr.position.set(.3, .3, -7.4); g.add(tr);
  for (const s of [-1, 1]) { const skid = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.2, 6), dark); skid.rotation.x = Math.PI / 2; skid.position.set(s * .9, -1.4, 0); g.add(skid); }
  g.userData = {rotor, tr};
  return g;
}

export class Life {
  // api: {scene, groundAt(x,y), player(): {x,y}, low, anchor: {x,y} (Liberty Pole), commotion: [] }
  constructor(api) {
    this.api = api; this.root = new THREE.Group(); this.root.name = 'life'; api.scene.add(this.root); this.t = 0;
    const A = api.anchor;
    this.gulls = Array.from({length: api.low ? 4 : 9}, (_, i) => { const b = bird(0xf2f2ef, .9); this.root.add(b); return {b, r: 40 + i * 9, h: 45 + (i % 3) * 12, w: .12 + (i % 4) * .02, a: i}; });
    this.pigeons = Array.from({length: api.low ? 5 : 12}, (_, i) => { const b = bird(0x7b7f88, .45); this.root.add(b);
      const x = A.x + 14 + Math.cos(i) * 5, y = A.y + 6 + Math.sin(i * 1.7) * 5; return {b, x, y, home: [x, y], up: 0, vy: 0, a: i}; });
    this.dog = dog(); this.root.add(this.dog); this.dogT = 0;
    this.plane = plane(); this.root.add(this.plane); this.planeT = 40;
    this.heli = heli(); this.root.add(this.heli);
  }
  tick(dt) {
    const a = this.api, A = a.anchor, P = a.player(); this.t += dt; const t = this.t;
    for (const g of this.gulls) { const ang = t * g.w + g.a; g.b.position.set(A.x + Math.cos(ang) * g.r, g.h + Math.sin(t + g.a) * 3, -(A.y + Math.sin(ang) * g.r)); g.b.rotation.y = -ang; const f = Math.sin(t * 6 + g.a) * .35; g.b.userData.wl.rotation.z = f; g.b.userData.wr.rotation.z = -f; }
    for (const p of this.pigeons) { // peck around; scatter when you come within 4 m (or anything loud happens)
      const near = Math.hypot(P.x - p.x, P.y - p.y) < 4 || a.commotion?.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 15);
      if (near && p.up <= 0) { p.up = 6 + Math.random() * 3; p.vy = 4; p.dir = Math.random() * Math.PI * 2; }
      const g = a.groundAt(p.x, p.y);
      if (p.up > 0) { p.up -= dt; p.x += Math.cos(p.dir) * 5 * dt; p.y += Math.sin(p.dir) * 5 * dt; p.alt = (p.alt || 0) + p.vy * dt; p.vy = Math.max(-.5, p.vy - dt * 1.5);
        if (p.up <= 0) { [p.x, p.y] = p.home; p.alt = 0; } const f = Math.sin(t * 22 + p.a) * .7; p.b.userData.wl.rotation.z = f; p.b.userData.wr.rotation.z = -f; }
      else { p.alt = 0; p.b.userData.wl.rotation.z = p.b.userData.wr.rotation.z = -.1; p.b.rotation.x = Math.sin(t * 4 + p.a * 3) > .7 ? .5 : 0; if (Math.random() < dt * .3) { p.x += (Math.random() - .5) * .6; p.y += (Math.random() - .5) * .6; } }
      p.b.position.set(p.x, g + .12 + (p.alt || 0), -p.y); p.b.rotation.y = p.up > 0 ? -p.dir + Math.PI / 2 : p.a;
    }
    // The dog walks a loop around the Liberty Pole plaza.
    this.dogT += dt * .05; const da = this.dogT, dx = A.x + 18 + Math.cos(da) * 14, dy = A.y + 2 + Math.sin(da) * 9;
    this.dog.position.set(dx, a.groundAt(dx, dy), -dy); this.dog.rotation.y = -da; const sw = Math.sin(t * 9) * .5;
    this.dog.userData.legs.forEach((l, i) => { l.rotation.x = i % 3 ? sw : -sw; }); this.dog.userData.tail.rotation.z = Math.sin(t * 12) * .5;
    // Plane on approach (every ~2 minutes), high over downtown heading south-west.
    this.planeT += dt; const pt = (this.planeT % 120) / 40;
    this.plane.visible = pt < 1; if (this.plane.visible) { this.plane.position.set(A.x + 1500 - pt * 3000, 420 - pt * 80, -(A.y + 900 - pt * 1800)); this.plane.rotation.y = Math.atan2(-3000, 1800) + Math.PI; }
    // News helicopter circling downtown.
    const ha = t * .05; this.heli.position.set(A.x - 150 + Math.cos(ha) * 260, 140, -(A.y + 150 + Math.sin(ha) * 260)); this.heli.rotation.y = -ha; this.heli.rotation.z = .12;
    this.heli.userData.rotor.rotation.y = t * 30; this.heli.userData.tr.rotation.x = t * 40;
  }
}
