// Traffic lights and stop signs drawn at the junctions that Traffic (gameplay.js) controls: mapped
// municipal supports take priority, otherwise one representative post per
// approach, on the right-hand corner before the junction, facing oncoming traffic. Only junctions near
// the player are built (pooled by junction + approach); lamp states follow signalFor() every frame, so
// what the player sees is exactly what traffic obeys. Generic shapes and colours (US-style 3-lamp heads,
// red octagon stop signs); municipal pole positions are surveyed; unsupported head geometry is estimated. Street-name blades carry the
// OSM names of the streets that meet there (mast arms: the cross street, facing the driver; stop posts: both
// streets, crossed on top). Blue with a white border, as on the blade in the downtown reference view; the
// sign positions, sizes and lettering are estimates, not a survey of the real signs. Pedestrian heads (white
// walking figure, flashing orange hand with a countdown, steady hand) follow walkSignal(), the same phase the
// game's pedestrians cross on: one faces across the cross street, one across the approach. ONE WAY and DO NOT
// ENTER signs stand where OSM one-way streets meet a junction (onewaySigns()).
import * as THREE from '/vendor/three.module.min.js';
import {junction, signalFor, crossName, bladeText, walkSignal, axisOf, onewaySigns} from '/gameplay.js';
import {PROPS} from '/reference_looks.js';
import {observedAt} from '/street_asset_core.mjs';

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


const BLADE = new THREE.MeshStandardMaterial({color: 0x9ea2a6, metalness: .5, roughness: .5}); // plain aluminium back
const bladeMats = new Map();
// A blade of height h metres with `text`; returns {mat, w} (width fitted to the lettering, like real blades).
function bladeFace(text, h) {
  const w = Math.max(.6, Math.min(h > .3 ? 3.6 : 1.8, (.8 + .42 * text.length) * h)); // about one cap height per letter; mast-arm blades longer
  const key = text + '|' + w.toFixed(2);
  if (!bladeMats.has(key)) {
    const c = document.createElement('canvas'); c.height = 96; c.width = Math.min(2048, Math.round(96 * w / h)); const g = c.getContext('2d');
    g.fillStyle = '#1b4e9b'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 62; do { g.font = `600 ${size}px Arial, Helvetica, sans-serif`; size -= 2; } while (g.measureText(text).width > c.width - 30 && size > 24);
    g.fillText(text, c.width / 2, c.height / 2 + 3);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    bladeMats.set(key, new THREE.MeshStandardMaterial({map: t, roughness: .45, metalness: .1}));
  }
  return {mat: bladeMats.get(key), w};
}
// A blade group centred on its origin, lettering on local +z; double-sided shows the name on both faces.
function blade(text, h, double) {
  const g = new THREE.Group(), {mat, w} = bladeFace(text, h);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); front.position.z = .012; g.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), double ? mat : BLADE); back.position.z = -.012; back.rotation.y = Math.PI; g.add(back);
  g.userData.text = text; g.name = 'street-blade'; return g;
}

// Pedestrian signal faces: one canvas per shown state ('walk', 'dont', 'off', or a countdown number with the hand).
const pedMats = new Map();
function pedFace(key) {
  if (pedMats.has(key)) return pedMats.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#0b0b0a'; g.fillRect(0, 0, 128, 128);
  const n = Number(key), hand = key === 'dont' || n > 0, walk = key === 'walk';
  if (walk) { // walking figure, lunar white
    g.fillStyle = '#eef3f2'; g.beginPath(); g.arc(64, 26, 10, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#eef3f2'; g.lineCap = 'round'; g.lineWidth = 11;
    g.beginPath(); g.moveTo(62, 42); g.lineTo(58, 76); g.moveTo(58, 76); g.lineTo(42, 108); g.moveTo(58, 76); g.lineTo(76, 106); g.moveTo(61, 50); g.lineTo(42, 70); g.moveTo(61, 50); g.lineTo(82, 66); g.stroke();
  }
  if (n < 0) { g.fillStyle = '#ff7a1a'; g.font = 'bold 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(-n), 94, 68); } // countdown while the hand blinks off
  else if (hand) { // raised hand, Portland orange; the countdown beside it when flashing
    const x = n > 0 ? 34 : 64; g.fillStyle = '#ff7a1a';
    g.beginPath(); g.roundRect(x - 20, 52, 40, 46, 10); g.fill();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(x - 20 + i * 10.5, 22 + (i === 0 || i === 3 ? 8 : 0), 8.5, 40, 4); g.fill(); }
    g.beginPath(); g.roundRect(x + 14, 58, 18, 9, 4); g.fill();
    if (n > 0) { g.font = 'bold 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 94, 68); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const lit = key !== 'off'; // the face texture is its own glow (black where unlit)
  const m = new THREE.MeshStandardMaterial({map: t, emissiveMap: lit ? t : null, emissive: lit ? 0xffffff : 0, emissiveIntensity: lit ? 1.6 : 0, roughness: .4});
  pedMats.set(key, m); return m;
}
const PED_HOUSING = new THREE.BoxGeometry(.36, .36, .2), PED_FACE = new THREE.PlaneGeometry(.3, .3);
function pedHead(g, y, rotY) {
  const h = new THREE.Group(); h.rotation.y = rotY;
  const box = new THREE.Mesh(PED_HOUSING, HOUSING); box.position.z = .25; h.add(box);
  const face = new THREE.Mesh(PED_FACE, pedFace('off')); face.position.z = .352; h.add(face);
  h.position.y = y; g.add(h); return face;
}

// ONE WAY (black plate, white arrow, arrow = local +x) and DO NOT ENTER (red disc, white bar), drawn once.
const regMats = {};
// Committed one-way plates (reference_looks.js PROPS, placed from a reference view) win over generated ones nearby.
const PLACED_ONEWAY = PROPS.filter(p => p.kind === 'street_sign' && p.oneway);
const nearPlaced = sg => sg.kind === 'one_way' && PLACED_ONEWAY.some(p => Math.hypot(p.x - sg.x, p.y - sg.y) < 6);
function regMat(kind) {
  if (regMats[kind]) return regMats[kind];
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (kind === 'do_not_enter') {
    c.width = c.height = 128; g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#c8102e'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.fillRect(20, 56, 88, 16); g.font = 'bold 15px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('DO NOT', 64, 42); g.fillText('ENTER', 64, 97);
  } else { // one_way_r: arrow to the right; one_way_l: to the left (the back face, so both point the same way in the world)
    c.width = 256; c.height = 86; g.fillStyle = '#111'; g.fillRect(0, 0, 256, 86); g.fillStyle = '#fff';
    g.save(); if (kind === 'one_way_l') { g.translate(256, 0); g.scale(-1, 1); }
    g.beginPath(); g.moveTo(10, 24); g.lineTo(186, 24); g.lineTo(186, 8); g.lineTo(248, 43); g.lineTo(186, 78); g.lineTo(186, 62); g.lineTo(10, 62); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#111'; g.font = 'bold 31px Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ONE WAY', kind === 'one_way_l' ? 140 : 116, 44);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return regMats[kind] = new THREE.MeshStandardMaterial({map: t, roughness: .45, metalness: .1});
}
const collarGeometry=new THREE.CylinderGeometry(.86,1,.135,12);
const concrete=new THREE.MeshStandardMaterial({color:0x87857c,roughness:.87});
function collar(group,radius){
  const seat=new THREE.Mesh(collarGeometry,concrete);
  seat.scale.set(radius,1,radius);
  seat.receiveShadow=true;
  group.add(seat);
}
const REG = {pole: new THREE.CylinderGeometry(.035, .035, 1, 6), oneway: new THREE.PlaneGeometry(.9, .3), dne: new THREE.CircleGeometry(.38, 24)};
// sign: one of onewaySigns(); returns a group placed in three.js space.
function regSign(sign, groundAt) {
  const g = new THREE.Group(), pole = new THREE.Mesh(REG.pole, POLE); pole.scale.y = 2.6; pole.position.y = 1.3; g.add(pole); collar(g,.12);
  if (sign.kind === 'one_way') {
    const f = new THREE.Mesh(REG.oneway, regMat('one_way_r')); f.position.set(0, 2.35, .03); g.add(f);
    const b = new THREE.Mesh(REG.oneway, regMat('one_way_l')); b.position.set(0, 2.35, -.03); b.rotation.y = Math.PI; g.add(b);
    g.rotation.y = sign.heading;                                       // local +x (the arrow) along the one-way
  } else {
    const f = new THREE.Mesh(REG.dne, regMat('do_not_enter')); f.position.set(0, 2.2, .03); g.add(f);
    const b = new THREE.Mesh(REG.dne, BLADE); b.position.set(0, 2.2, -.03); b.rotation.y = Math.PI; g.add(b);
    g.rotation.y = Math.atan2(Math.cos(sign.heading), -Math.sin(sign.heading)); // local +z (the face) looks along heading
  }
  for (const o of g.children) o.castShadow = true;
  g.position.set(sign.x, groundAt(sign.x, sign.y), -sign.y); g.name = sign.kind; return g;
}
function signalPost(armLen, cross = '') {
  const g = new THREE.Group(), pole = new THREE.Mesh(GEO.pole, POLE); pole.scale.y = 5.6; pole.position.y = 2.8; g.add(pole); collar(g,.255);
  const arm = new THREE.Mesh(GEO.arm, POLE); arm.scale.y = armLen; arm.rotation.z = Math.PI / 2; arm.position.set(-armLen / 2, 5.4, 0); g.add(arm);
  const lamps = {};
  for (const [x, y] of [[0, 2.2], [-armLen + .3, 5.1]]) { // a head on the pole and one over the lane
    const head = new THREE.Mesh(GEO.head, HOUSING); head.position.set(x, y, 0); g.add(head);
    ['red', 'yellow', 'green'].forEach((k, i) => { const l = new THREE.Mesh(GEO.lamp, lampMat[k + 'Off']); l.position.set(x, y + .3 - i * .3, .135); g.add(l); (lamps[k] ||= []).push(l); });
  }
  if (cross) { const b = blade(cross, .42, false); b.position.set(-Math.min(armLen * .45, 2.2), 5.82, .04); g.add(b); } // on the mast arm, facing the driver
  // Pedestrian heads: local -z looks across the cross street (people walking along this approach), -x across the approach.
  g.userData.ped = [pedHead(g, 2.75, Math.PI), pedHead(g, 2.75, -Math.PI / 2)];
  for (const o of g.children) o.castShadow = true;
  g.userData.lamps = lamps; return g;
}
function stopPost(own = '', cross = '') {
  const g = new THREE.Group(), pole = new THREE.Mesh(GEO.pole, POLE); pole.scale.set(.6, 2.4, .6); pole.position.y = 1.2; g.add(pole); collar(g,.145);
  const s = new THREE.Mesh(GEO.sign, stopMat); s.position.set(0, 2.25, .06); g.add(s);
  if (own || cross) { pole.scale.y = 3.1; pole.position.y = 1.55; }
  if (cross) { const b = blade(cross, .22, true); b.position.y = 2.88; g.add(b); }                         // faces the approach: the street ahead
  if (own) { const b = blade(own, .22, true); b.position.y = 3.13; b.rotation.y = Math.PI / 2; g.add(b); }  // along the approach: this street
  return g;
}

// Code-built municipal signal models. Survey fixes support positions and mounting type;
// height, exact wire sag, head arrangement and finish remain representative.
const surveySteel=new THREE.MeshStandardMaterial({color:0x777d7b,roughness:.53,metalness:.67});
const surveyBlack=new THREE.MeshStandardMaterial({color:0x262b2a,roughness:.7,metalness:.3});
const surveyYellow=new THREE.MeshStandardMaterial({color:0xb69531,roughness:.61,metalness:.15});
const mastStem=new THREE.CylinderGeometry(.075,.145,1,12);
const spanStem=new THREE.CylinderGeometry(.12,.235,1,12);
const sleeve=new THREE.CylinderGeometry(.155,.18,.45,12);
const bolt=new THREE.CylinderGeometry(.026,.026,.055,6);
const yAxis=new THREE.Vector3(0,1,0);
const visorGeo=new THREE.CylinderGeometry(.14,.14,.16,16,1,true,0,Math.PI*1.23).rotateX(Math.PI/2).rotateZ(-Math.PI*.115);
const plateGeo=new THREE.BoxGeometry(.57,1.25,.035);
const basePlateGeo=new THREE.BoxGeometry(.44,.055,.44);
const armCap=new THREE.SphereGeometry(.065,8,6);
function segment(g, a, b, radius, material=surveySteel){
 const v=b.clone().sub(a),L=v.length();if(L<.001)return;
 const m=new THREE.Mesh(GEO.arm,material);m.scale.set(radius/.05,L,radius/.05);m.position.copy(a).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(yAxis,v.normalize());g.add(m);
}
function surveyedHead(g,x,y,z,heading,backplate,edge,ctl,headInches=12){
 const h=new THREE.Group(),scale=headInches*.0254/.24;
 h.scale.setScalar(scale);
 h.position.set(x,y-.85*scale,z);h.rotation.y=heading;g.add(h);
 if(backplate){const bp=new THREE.Mesh(plateGeo,surveyBlack);bp.position.z=-.155;h.add(bp);}
 const housing=new THREE.Mesh(GEO.head,surveyYellow);h.add(housing);
 const lamps={};
 ['red','yellow','green'].forEach((k,i)=>{
   const yy=.3-i*.3,l=new THREE.Mesh(GEO.lamp,lampMat[k+'Off']);l.position.set(0,yy,.136);h.add(l);lamps[k]=[l];
   const visor=new THREE.Mesh(visorGeo,surveyBlack);visor.position.set(0,yy,.21);h.add(visor);
 });
 const hanger=new THREE.Mesh(GEO.arm,surveySteel);hanger.scale.set(.7,.34,.7);hanger.position.y=.68;h.add(hanger);
 h.userData={lamps,edge,axis:axisOf(ctl,edge),ped:[],headInches,placement:'estimated'};return h;
}
function surveyedJunction(plan,groundAt,ctl){
 const g=new THREE.Group();g.name='County signal '+plan.site.name;g.userData.sourceId=plan.site.id;
 g.userData.heads=[];
 const anchors=new Map();
 for(const p of plan.poles){
   const h=p.type==='wire'?7.4:6.0,ground=groundAt(p.x,p.y),stem=new THREE.Mesh(p.type==='wire'?spanStem:mastStem,surveySteel);
   stem.scale.y=h;stem.position.set(p.x,ground+h*.5,-p.y);stem.name='County support '+p.id;stem.userData={sourceId:p.id,mountType:p.type};g.add(stem);
   const base=new THREE.Mesh(basePlateGeo,surveySteel);base.position.set(p.x,ground+.045,-p.y);g.add(base);
   const foot=new THREE.Mesh(sleeve,surveySteel);foot.position.set(p.x,ground+.24,-p.y);g.add(foot);
   for(const dx of [-.14,.14])for(const dz of [-.14,.14]){const b=new THREE.Mesh(bolt,surveyBlack);b.position.set(p.x+dx,ground+.095,-p.y+dz);g.add(b);}
   anchors.set(p.id,new THREE.Vector3(p.x,ground+h,-p.y));
 }
 const cableAt=t=>{const [a,b]=plan.wire.map(p=>anchors.get(p.id));const pt=a.clone().lerp(b,t);pt.y-=.85*4*t*(1-t);return pt;};
 if(plan.wire.length===2){
   for(let i=0;i<12;i++)segment(g,cableAt(i/12),cableAt((i+1)/12),.033,surveyBlack); // readable at Low resolution
 }
 for(const head of plan.heads){
   let point, extra;
   if(head.kind==='wire'){
     point=cableAt(head.t);
     if(head.repeatPoint)extra=cableAt(head.repeatPoint.t);
   } else {
     const a=anchors.get(head.pole.id),end=head.armEnd||head;
     const tip=new THREE.Vector3(end.x,a.y-.08,-end.y),shoulder=a.clone().lerp(tip,.27);shoulder.y+=.22;
     segment(g,a,shoulder,.085);segment(g,shoulder,tip,.053);
     const cap=new THREE.Mesh(armCap,surveySteel);cap.position.copy(tip);g.add(cap);
     // Keep every head hanging from the actual rendered arm, including a
     // second head on the same arm; no floating or sidewalk-mounted repeats.
     const armPoint=p=>{
       const L2=(tip.x-a.x)**2+(tip.z-a.z)**2;
       const t=Math.max(0,Math.min(1,((p.x-a.x)*(tip.x-a.x)+(-p.y-a.z)*(tip.z-a.z))/L2));
       return t<=.27?a.clone().lerp(shoulder,t/.27):shoulder.clone().lerp(tip,(t-.27)/.73);
     };
     point=armPoint(head);
     if(head.repeatPoint)extra=armPoint(head.repeatPoint);
   }
   const measured=head.kind==='wire'?plan.wire.find(p=>p.headInches&&(p.heads||0)>0)||head.pole:head.pole;
   const add=(pt,placement)=>{
     const h=surveyedHead(g,pt.x,pt.y,pt.z,head.heading,measured.backplate,head.e,ctl,measured.headInches||12);
     h.userData.poleId=head.pole.id;h.userData.placement=placement.placement;h.userData.evidenceId=placement.evidenceId||null;g.userData.heads.push(h);return h;
   };
   add(point,head);if(extra)add(extra,head.repeatPoint);
 }
 // Pedestrian housings also use the actual mapped support base. Associate
 // their game phases with the nearest compatible incoming edge.
 for(const p of plan.poles){
   if(!(p.pedestrians>0))continue;
   const possible=plan.heads.filter(h=>h.pole.id===p.id||h.kind==='wire'&&p.type==='wire')
     .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
   const head=possible.find(h=>g.userData.heads.some(v=>v.userData.edge===h.e&&!v.userData.ped.length));
   if(!head)continue;
   const target=g.userData.heads.find(h=>h.userData.edge===head.e&&!h.userData.ped.length);
   if(!target)continue;
   const pg=new THREE.Group(),ground=groundAt(p.x,p.y);pg.position.set(p.x,ground,-p.y);pg.rotation.y=head.heading;g.add(pg);
   target.userData.ped=[pedHead(pg,2.75,Math.PI)];
   if(p.pedestrians>1)target.userData.ped.push(pedHead(pg,2.75,-Math.PI/2));
 }

 return g;
}

export class Junctions3D {
  constructor(root, {groundAt, low = false} = {}) { this.root = root; this.groundAt = groundAt; this.low = low; this.pool = new Map(); this.t = 0; this.graph = null; }
  // graph: the traffic road graph; clock: Traffic.t (seconds); at: {x, y} of the player.
  update(dt, graph, clock, at) {
    this.t -= dt;
    if (this.t <= 0) { // rebuild the set near the player twice a second
      this.t = .5; if(this.graph!==graph){this.graph=graph;
        for(const p of this.pool.values())this.root.remove(p);this.pool.clear();}
      const R = this.low ? 70 : 130, live = new Set();
      for (const n of graph.nodes.values()) {
        if (Math.abs(n.x - at.x) > R || Math.abs(n.y - at.y) > R) continue;
        const ctl = junction(n);
        onewaySigns(n).forEach((sg, i) => { if (nearPlaced(sg)) return; const key = n.k + '|ow' + i + sg.kind; live.add(key); if (!this.pool.has(key)) { const g = regSign(sg, this.groundAt); this.root.add(g); this.pool.set(key, g); } });
        if (!ctl) continue;
        const plan=ctl.kind==='signal'?(n.signalPlan||null):null;
        if(plan){const key=n.k+'|survey';live.add(key);if(!this.pool.has(key)){const g=surveyedJunction(plan,this.groundAt,ctl);this.root.add(g);this.pool.set(key,g);}continue;}
        for (const e of n.in) {
          const key = n.k + '|' + e.id; live.add(key); if (this.pool.has(key)) continue;
          const a = e.pts.at(-2), b = e.pts.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / L, fy = (b[1] - a[1]) / L;
          const back = Math.max(...n.out.map(o => o.half), e.half) + .8, side = e.oneway ? e.half + .6 : e.half + .6; // right-hand corner, before the crossing
          const x = b[0] - fx * back + fy * side, y = b[1] - fy * back - fx * side;
          if(ctl.kind==='stop'&&observedAt(x,y,7,'stop_sign').length)continue;
          const cross = crossName(e), own = bladeText(e.name);
          const post = ctl.kind === 'signal' ? signalPost(Math.min(5.5, e.oneway ? e.half : e.half * .6 + 1), cross) : stopPost(own, cross);
          post.position.set(x, this.groundAt(x, y), -y); post.rotation.y = Math.atan2(-fx, fy); // lamps (local +z) face oncoming traffic; the arm (local -x) reaches over the lane
          post.userData.edge = e; post.userData.axis = axisOf(ctl, e); this.root.add(post); this.pool.set(key, post);
        }
      }
      for (const [k, p] of this.pool) if (!live.has(k)) { this.root.remove(p); this.pool.delete(k); }
    }
    const blink = (clock % 1) < .55;
    for (const group of this.pool.values()) for (const p of group.userData.heads || [group]) {
      const lamps = p.userData.lamps; if (!lamps) continue;
      p.userData.ped.forEach((face, i) => {
        const w = walkSignal(p.userData.edge.to, i ? 1 - p.userData.axis : p.userData.axis, clock);
        const key = !w ? 'off' : w.state === 'flash' ? String(blink ? w.count : -w.count) : w.state; // the hand blinks, the count stays
        if (face.userData.key !== key) { face.userData.key = key; face.material = pedFace(key); }
      });
      const st = signalFor(p.userData.edge, clock); if (st === p.userData.st) continue; p.userData.st = st;
      for (const k of ['red', 'yellow', 'green']) for (const l of lamps[k]) l.material = lampMat[k + (k === st ? 'On' : 'Off')];
    }
  }
}
