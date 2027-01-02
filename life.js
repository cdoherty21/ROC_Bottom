// Ambient life: gulls circling over downtown, pigeons that scatter when you get close, a dog on its walk,
// and the ROC 585 news helicopter circling the river. Original low-poly.
import {birdStep,parkFlockSite,parkDogLoop} from './ambient_stops.js?v=5abae64f22';
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .8, ...o});
function bird(color, span = .5) {
  const g=new THREE.Group(), plumage=mat(color), body=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),plumage);
  body.scale.set(1,.8,2);g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.061,8,6),plumage);head.position.set(0,.055,.15);g.add(head);
  const beak=new THREE.Mesh(new THREE.ConeGeometry(.021,span>.6?.075:.038,5),mat(span>.6?0xd3a744:0x494a49));beak.rotation.x=Math.PI/2;beak.position.set(0,.055,.211);g.add(beak);
  // Hand-shaped tapered wing (rather than a rectangular plank), hinged at
  // the shoulder. Five triangles and a body/head give a legible silhouette.
  function wing(sign){
    const p=[[0,0,.035],[sign*span*.42,0,.09],[sign*span,0,-.015],[sign*span*.62,0,-.12],[0,0,-.09]];
    const geo=new THREE.BufferGeometry(),v=[];
    for(const i of [0,1,2,0,2,3,0,3,4])v.push(...p[i]);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.computeVertexNormals();
    return new THREE.Mesh(geo,mat(color,{side:THREE.DoubleSide}));
  }
  const wl=wing(-1),wr=wing(1);g.add(wl,wr);g.userData={wl,wr};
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
    const A = api.anchor;this.pigeonAnchor={x:A.x+14,y:A.y+6};this.habitatT=0;
    this.gulls = Array.from({length: api.low ? 4 : 9}, (_, i) => { const b = bird(0xf2f2ef, .9); this.root.add(b); return {b, r: 40 + i * 9, h: 45 + (i % 3) * 12, w: .12 + (i % 4) * .02, a: i}; });
    this.pigeons = Array.from({length: api.low ? 5 : 12}, (_, i) => { const b = bird(0x7b7f88, .45); this.root.add(b);
      const x = A.x + 14 + Math.cos(i) * 5, y = A.y + 6 + Math.sin(i * 1.7) * 5; return {b, x, y, home: [x, y], up: 0, vy: 0, a: i}; });
    this.dog=dog();this.dog.name='ambient-park-dog';this.dog.visible=false;this.root.add(this.dog);this.dogRoute=null;this.dogCheck=0;this.dogT=0;
    this.heli = heli(); this.root.add(this.heli);
  }
  tick(dt) {
    const a = this.api, A = a.anchor, P = a.player(); this.t += dt; const t = this.t;
    const dist=Math.hypot(P.x-A.x,P.y-A.y);
    for (const g of this.gulls) {
      g.b.visible=dist<350;if(!g.b.visible)continue;
      const ang=t*g.w+g.a;g.b.position.set(A.x+Math.cos(ang)*g.r,g.h+Math.sin(t+g.a)*3,-(A.y+Math.sin(ang)*g.r));g.b.rotation.y=-ang;
      const f=Math.sin(t*6+g.a)*.35;g.b.userData.wl.rotation.z=f;g.b.userData.wr.rotation.z=-f;
    }
    // Keep the original flock/cap. When the player has travelled well away
    // and its old members are unseen, use a verified loaded public park.
    const H=this.pigeonAnchor,hd=Math.hypot(P.x-H.x,P.y-H.y),hour=a.hour?.()??12;
    if((this.habitatT-=dt)<=0){
      this.habitatT=3;
      if(hd>150&&hour>=6&&hour<21&&a.parks&&a.hidden&&a.safe&&this.pigeons.every(p=>!p.b.visible)){
        const site=parkFlockSite(a.parks(),P,this.pigeons.length,a.hidden,a.safe);
        if(site){this.pigeonAnchor=site;this.pigeons.forEach((p,i)=>{
          const [x,y]=site.homes[i];Object.assign(p,{x,y,home:[x,y],alt:0,flight:null,dir:i*2.4});p.b.position.set(x,(a.birdGroundAt||a.groundAt)(x,y)+.12,-y);
        });}
      }
    }
    const nearFlock=Math.hypot(P.x-this.pigeonAnchor.x,P.y-this.pigeonAnchor.y)<145;
    for (const p of this.pigeons) {
      p.b.visible=nearFlock;if(!p.b.visible)continue;
      const disturbance=!!a.commotion?.some(c=>Math.hypot(c.x-p.x,c.y-p.y)<15);
      const flying=birdStep(p,(!p.flight&&!disturbance&&Math.hypot(P.x-p.x,P.y-p.y)>4&&(hour<6||hour>=21))?dt*.2:dt,P,disturbance);
      const f=flying?Math.sin(t*22+p.a)*.7:-.1;
      p.fold=(p.fold??1)+((flying?0:1)-(p.fold??1))*Math.min(1,dt*7);
      p.b.userData.wl.rotation.z=f;p.b.userData.wr.rotation.z=flying?-f:f;
      p.b.userData.wl.rotation.y=-p.fold*1.25;p.b.userData.wr.rotation.y=p.fold*1.25;
      p.b.userData.wl.scale.x=p.b.userData.wr.scale.x=1-.58*p.fold;
      p.b.rotation.x=flying?0:Math.sin(t*4+p.a*3)>.7?.5:0;
      p.b.rotation.y=-(p.dir??p.a)+Math.PI/2;
      p.b.position.set(p.x,(a.birdGroundAt||a.groundAt)(p.x,p.y)+.12+(p.alt||0),-p.y);
    }
    // Reuse the one existing dog, but choose a safe park loop rather than
    // orbiting Liberty Pole through whatever buildings/roads are there.
    if((this.dogCheck-=dt)<=0){
      this.dogCheck=4;
      const old=this.dogRoute, far=old&&Math.hypot(P.x-old.x,P.y-old.y)>145;
      if(far||(old&&(hour<7||hour>=21)&&a.hidden?.(old.x+Math.cos(old.phase)*old.radius,old.y+Math.sin(old.phase)*old.radius))){this.dog.visible=false;this.dogRoute=null;}
      if(!this.dogRoute&&hour>=7&&hour<21&&a.parks&&a.hidden&&a.safe){
        this.dogRoute=parkDogLoop(a.parks(),P,a.hidden,(x,y)=>a.safe(x,y)&&a.surface?.(x,y)!=='vehicle');this.dogT=0;
      }
    }
    const route=this.dogRoute;
    if(route){
      // Brief sniff breaks between continuous short trots. Remain in place
      // if newly streamed collision data invalidates the next step.
      this.dogT+=dt;const sniff=this.dogT%17>14,angle=route.phase+(sniff?0:dt*1.35/route.radius);
      const dx=route.x+Math.cos(angle)*route.radius,dy=route.y+Math.sin(angle)*route.radius;
      const move=a.safe?.(dx,dy)!==false&&a.surface?.(dx,dy)!=='vehicle';
      if(move)route.phase=angle;
      const h=route.phase,x=route.x+Math.cos(h)*route.radius,y=route.y+Math.sin(h)*route.radius;
      this.dog.visible=true;
      if(this.dog.visible){
        this.dog.position.set(x,(a.birdGroundAt||a.groundAt)(x,y),-y);this.dog.rotation.y=Math.PI+h;
        const sw=sniff||!move?0:Math.sin(t*9)*.5;
        this.dog.userData.legs.forEach((l,i)=>{l.rotation.x=i%3?sw:-sw;});
        this.dog.userData.tail.rotation.z=Math.sin(t*12)*.4;
      }
    }
    // News helicopter circling downtown.
    this.heli.visible=dist<900;if(!this.heli.visible)return;
    const ha = t * .05; this.heli.position.set(A.x - 150 + Math.cos(ha) * 260, 140, -(A.y + 150 + Math.sin(ha) * 260)); this.heli.rotation.y = -ha; this.heli.rotation.z = .12;
    this.heli.userData.rotor.rotation.y = t * 30; this.heli.userData.tr.rotation.x = t * 40;
  }
}
