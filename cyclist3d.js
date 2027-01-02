import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const mat=(color,opt={})=>new THREE.MeshStandardMaterial({color,roughness:.77,...opt});
const tire=mat(0x22262a),metal=mat(0x8d969b,{metalness:.6}),dark=mat(0x282a29),cloth=mat(0x343840),skin=mat(0xb88b73),white=mat(0xe8e5e0),rear=mat(0xa43430,{emissive:0x68160d,emissiveIntensity:.6});
const Y=new THREE.Vector3(0,1,0),A=new THREE.Vector3(),B=new THREE.Vector3();
function segment(o,a,b){A.fromArray(a);B.fromArray(b);o.position.copy(A).add(B).multiplyScalar(.5);const d=B.sub(A);o.quaternion.setFromUnitVectors(Y,d.clone().normalize());o.scale.y=d.length();}
const rodGeo=new THREE.CylinderGeometry(1,1,1,7),ballGeo=new THREE.SphereGeometry(1,10,7);
function rod(parent,a,b,r,m){const o=new THREE.Mesh(rodGeo,m);o.scale.set(r,1,r);segment(o,a,b);parent.add(o);return o;}
function ball(parent,p,s,m){const o=new THREE.Mesh(ballGeo,m);o.position.fromArray(p);o.scale.fromArray(s);parent.add(o);return o;}
// Merge rigid pieces sharing material into a single draw call. Moving wheels and
// rider limbs remain separate groups; no new textures or heavyweight skeleton.
function batch(parent){
  const by=new Map();parent.updateMatrixWorld(true);
  for(const o of [...parent.children])if(o.isMesh){
    o.updateMatrix();const src=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    src.applyMatrix4(o.matrix);const key=o.material;let data=by.get(key);if(!data)by.set(key,data={p:[],n:[]});
    data.p.push(...src.attributes.position.array);data.n.push(...src.attributes.normal.array);src.dispose();parent.remove(o);
  }
  for(const [m,d] of by){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(d.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(d.n,3));geo.computeBoundingSphere();parent.add(new THREE.Mesh(geo,m));}
}
const colors=[0x3b6f82,0xbd5840,0x6a7561,0xa8a6a1,0x444a58].map(c=>mat(c,{metalness:.3}));
const jerseys=[0x9b7339,0x6b8790,0x4b574d,0x985a48,0xb9b7a7].map(c=>mat(c));
export function makeBike(i=0){
  const g=new THREE.Group(),body=new THREE.Group(),frame=colors[i%colors.length],shirt=jerseys[i%jerseys.length];
  g.add(body);
  // Standard 700C commuter silhouette, two real wheels 1.10m apart.
  const back=[0,.345,-.55],front=[0,.345,.55],bb=[0,.37,-.13],saddle=[0,.86,-.32],head=[0,.78,.36];
  for(const [a,b,r] of [[back,bb,.023],[back,saddle,.023],[bb,saddle,.032],[saddle,head,.028],[bb,head,.032],[head,front,.027]])rod(body,a,b,r,frame);
  rod(body,[0,.72,.39],[0,.93,.31],.022,metal);rod(body,[-.24,.94,.31],[.24,.94,.31],.019,dark);
  rod(body,[0,.85,-.32],[0,.94,-.32],.018,metal);ball(body,[0,.945,-.33],[.10,.025,.16],dark);
  ball(body,[0,.77,-.49],[.03,.027,.032],rear);ball(body,[0,.86,.44],[.028,.028,.025],white);
  const wheels=[];
  for(const z of [-.55,.55]){
    const w=new THREE.Group();w.position.set(0,.345,z);g.add(w);
    for(const [rad,thick,m] of [[.322,.024,tire],[.296,.009,metal]]){
      const o=new THREE.Mesh(new THREE.TorusGeometry(rad,thick,6,24),m);o.rotation.y=Math.PI/2;w.add(o);
      // Baked torus no longer needed after batch.
    }
    for(let k=0;k<8;k++){const a=k*Math.PI/4;rod(w,[0,0,0],[0,Math.cos(a)*.29,Math.sin(a)*.29],.0035,metal);}
    rod(w,[-.045,0,0],[.045,0,0],.022,metal);batch(w);wheels.push(w);
  }
  // Head and shoulders lean into the bars; the limbs actually track pedals.
  const pelvis=[0,1,-.31],shoulder=[0,1.43,.045],neck=[0,1.49,.07],headCenter=[0,1.60,.12];
  rod(body,pelvis,shoulder,.125,shirt);ball(body,pelvis,[.145,.11,.115],cloth);
  ball(body,neck,[.055,.075,.055],skin);ball(body,headCenter,[.084,.105,.086],skin);
  ball(body,[0,1.655,.09],[.102,.077,.121],dark);ball(body,[0,1.64,.17],[.085,.018,.04],dark);
  for(const s of [-1,1]){
    const sh=[s*.145,1.40,.055],el=[s*.19,1.18,.18],hand=[s*.21,.94,.31];
    rod(body,sh,el,.043,shirt);rod(body,el,hand,.034,skin);ball(body,hand,[.042,.032,.038],skin);
  }
  batch(body);
  const legs=[];
  for(const s of [-1,1]){
    const thigh=rod(g,[s*.11,1,-.31],[s*.13,.67,.04],.056,cloth),shin=rod(g,[s*.13,.67,.04],[s*.13,.35,-.13],.042,cloth);
    const shoe=ball(g,[s*.13,.35,-.08],[.065,.04,.11],dark);
    const pedal=ball(g,[s*.13,.31,-.13],[.065,.011,.043],metal);legs.push({s,thigh,shin,shoe,pedal});
  }
  g.userData={wheels,legs,body};return g;
}
export function poseBike(g,b){
  const phase=b.travel/.55,spin=b.travel/.345;
  for(const w of g.userData.wheels)w.rotation.x=spin;
  const stopped=b.speed<.12;
  for(const l of g.userData.legs){
    const a=phase+(l.s<0?Math.PI:0),hip=[l.s*.115,1,-.31];
    const foot=stopped&&l.s<0?[l.s*.20,.05,-.19]:[l.s*.13,.37+Math.cos(a)*.15,-.13+Math.sin(a)*.15];
    const dx=foot[2]-hip[2],dy=foot[1]-hip[1],len=Math.hypot(dx,dy)||1;
    const bend=Math.sqrt(Math.max(0,.445*.445-Math.min(len,.89)**2/4)),knee=[l.s*.13,(hip[1]+foot[1])/2-dx/len*bend,(hip[2]+foot[2])/2-dy/len*bend];
    segment(l.thigh,hip,knee);segment(l.shin,knee,foot);l.shoe.position.set(foot[0],foot[1]+.015,foot[2]+.055);
    l.pedal.position.set(l.s*.13,.35+Math.cos(a)*.15,-.13+Math.sin(a)*.15);
  }
}
