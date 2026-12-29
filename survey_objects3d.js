// Lightweight metre-scale meshes for photo-detected placements. Shapes and finishes
// are representative, not individual photogrammetric models. No photos at runtime.
import * as THREE from '/vendor/three.module.min.js';
import {poleProfile} from './utility_visual_core.mjs';

const mat = (color, roughness = .83, metalness = .12) =>
  new THREE.MeshStandardMaterial({color, roughness, metalness});
const cast = mat(0x454746), rim = mat(0x73736f), dark = mat(0x26292a);
const iron = mat(0x292d2e), steel = mat(0x676e71, .66, .28);
const red = mat(0x7e3430), cap = mat(0x8a5040), cedar = mat(0x6a5040, .93, 0);
const box = (w,h,d,x,y,z,material) => [new THREE.BoxGeometry(w,h,d).translate(x,y,z),material];
const cyl = (a,b,h,n,x,y,z,material,rx=0,rz=0) =>
  [new THREE.CylinderGeometry(a,b,h,n).rotateX(rx).rotateZ(rz).translate(x,y,z),material];
const lens = mat(0xc7bca1, .64, 0);
const grain=document.createElement('canvas');grain.width=96;grain.height=256;
const gc=grain.getContext('2d');gc.fillStyle='#655344';gc.fillRect(0,0,96,256);let seed=21;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
for(let i=0;i<100;i++){const x=rand()*96;gc.strokeStyle=rand()<.5?'#322b26':'#917762';gc.globalAlpha=.10+rand()*.19;gc.lineWidth=.5+rand()*1.8;gc.beginPath();gc.moveTo(x,0);gc.bezierCurveTo(x+(rand()-.5)*4,85,x+(rand()-.5)*4,170,x+(rand()-.5)*3,256);gc.stroke();}
gc.globalAlpha=1;
for(const [x,y] of [[26,71],[75,162],[43,218]]){gc.strokeStyle='#49372a88';for(let i=1;i<5;i++){gc.beginPath();gc.ellipse(x,y,i*1.4,i*3,.1,0,Math.PI*2);gc.stroke();}}
const woodMap=new THREE.CanvasTexture(grain);woodMap.colorSpace=THREE.SRGBColorSpace;woodMap.wrapS=THREE.RepeatWrapping;woodMap.wrapT=THREE.RepeatWrapping;
const poleWood=new THREE.MeshStandardMaterial({color:0xddd6ca,map:woodMap,roughness:.95});
const paleWood=new THREE.MeshStandardMaterial({color:0xb6ae95,map:woodMap,roughness:.95});
const porcelain=mat(0xa6a79d,.38,.03),coal=mat(0x343433,.9,0),weatherBase=mat(0x4c463e,.96,0);
const poleParts=(variant)=>[
 cyl(.102,.18,9.8,12,0,4.9,0,variant===2?paleWood:poleWood),
 cyl(.18,.182,.25,12,0,.125,0,weatherBase),
 box(variant===1?1.5:1.85,.13,.16,0,9.18,0,poleWood),
 ...[-.68,.68].flatMap(x=>[cyl(.055,.062,.12,8,x,9.32,0,porcelain),cyl(.075,.075,.055,8,x,9.37,0,porcelain)]),
 box(.08,.35,.17,-.09,8.85,0,iron),box(.08,.35,.17,.09,8.85,0,iron),
 // Decorative dark attachment; no electrical model or specific hardware type.
 cyl(.124,.124,.12,12,0,7.25,0,coal),
 box(.31,.13,.15,.03,7.25,0,dark),
 [new THREE.TorusGeometry(.19,.018,6,16).scale(.72,1.1,1).translate(.12,6.98,.08),coal],
 ...(variant===1?[box(.13,.4,.07,.15,6.65,0,iron)]:[]),
 ...(variant===2?[box(.14,.26,.07,.15,5.95,0,steel)]:[]),
 box(.075,.14,.015,.10,1.75,.139,steel)
];
const stopCanvas=document.createElement('canvas');stopCanvas.width=stopCanvas.height=128;
const sc=stopCanvas.getContext('2d');sc.fillStyle='#bb101b';sc.beginPath();
for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4;sc.lineTo(64+Math.cos(a)*60,64+Math.sin(a)*60);}sc.closePath();sc.fill();sc.strokeStyle='#fff';sc.lineWidth=5;sc.stroke();sc.fillStyle='#fff';sc.font='bold 39px Arial';sc.textAlign='center';sc.textBaseline='middle';sc.fillText('STOP',64,66);
const stopTexture=new THREE.CanvasTexture(stopCanvas);stopTexture.colorSpace=THREE.SRGBColorSpace;
const stopFace=new THREE.MeshStandardMaterial({map:stopTexture,roughness:.5,transparent:true,alphaTest:.5});
const plans = {
  stop_sign: [
    cyl(.026,.032,2.72,8,0,1.36,0,steel),
    [new THREE.CircleGeometry(.38,8).rotateZ(Math.PI/8).rotateY(Math.PI).translate(0,2.34,-.013),steel],
    [new THREE.PlaneGeometry(.76,.76).translate(0,2.34,.018),stopFace]
  ],
  meter: [cyl(.034,.041,1.21,10,0,.605,0,steel),box(.19,.28,.12,0,1.27,0,iron),box(.145,.12,.012,0,1.32,.065,lens)],

  power_pole: poleParts(0),
  power_pole_v1: poleParts(1),
  power_pole_v2: poleParts(2),
  post_box: [
    box(.56,.82,.58,0,.53,0,mat(0x24466c)),cyl(.28,.28,.58,14,0,.94,0,mat(0x24466c),Math.PI/2),
    ...[-.19,.19].map(x=>box(.07,.22,.40,x,.11,0,steel)),box(.44,.075,.018,0,.91,.30,dark)
  ],
  utility_box: [box(.63,1.08,.42,0,.57,0,steel),box(.67,.08,.46,0,.04,0,cast),
    box(.51,.86,.015,0,.6,.218,iron),box(.035,.12,.03,.2,.64,.235,steel)],
  lamp: [
    cyl(.085,.14,.31,12,0,.155,0,iron), cyl(.045,.065,4.1,12,0,2.33,0,iron),
    ...[-1,1].flatMap(side => [
      cyl(.035,.039,.48,8,side*.17,4.42,0,iron,0,side*.94),
      cyl(.033,.033,.62,8,side*.60,4.56,0,iron,0,Math.PI/2),
      cyl(.105,.14,.10,10,side*.92,4.51,0,iron),
      cyl(.08,.095,.069,10,side*.92,4.435,0,lens)
    ])
  ],
  manhole: [
    cyl(.356,.356,.018,20,0,.004,0,rim), cyl(.319,.319,.012,20,0,.012,0,cast),
    ...[-.16,-.08,0,.08,.16].map(z => box(.45,.006,.014,0,.02,z,rim)),
    ...[-.12,0,.12].map(x => box(.012,.006,.38,x,.021,0,rim)),
    box(.077,.007,.031,.15,.022,.12,dark),[new THREE.TorusGeometry(.338,.011,5,32).rotateX(-Math.PI/2).translate(0,.018,0),rim],
    ...Array.from({length:16},(_,i)=>{const a=i*Math.PI/8;return [new THREE.BoxGeometry(.035,.006,.014).rotateY(-a).translate(.27*Math.cos(a),.021,.27*Math.sin(a)),rim];})
  ],
  drain: [box(.47,.018,.60,0,.007,0,rim),box(.41,.009,.53,0,.016,0,dark),...[-.17,-.085,0,.085,.17].map(x=>box(.036,.009,.52,x,.022,0,cast)),...[-.19,0,.19].map(z=>box(.4,.008,.025,0,.024,z,rim))],
  hydrant: [
    cyl(.16,.19,.07,12,0,.035,0,red), cyl(.10,.12,.49,12,0,.29,0,red),
    cyl(.145,.145,.057,12,0,.54,0,cap), cyl(.095,.132,.10,12,0,.61,0,red),
    cyl(.031,.039,.047,6,0,.68,0,cap), cyl(.088,.092,.09,10,0,.41,.13,cap,Math.PI/2),
    cyl(.07,.074,.058,10,.122,.39,0,cap,0,Math.PI/2),
    cyl(.07,.074,.058,10,-.122,.39,0,cap,0,Math.PI/2)
  ],
  bench: [
    ...[-.68,.68].flatMap(x => [box(.065,.46,.074,x,.23,-.17,iron),
      box(.065,.79,.074,x,.4,.19,iron), box(.06,.05,.46,x,.42,0,iron)]),
    ...[-.18,-.066,.048,.162].map(z=>box(1.55,.043,.092,0,.46,z,cedar)),
    ...[.62,.73,.84].map(y=>box(1.55,.085,.035,0,y,.205,cedar))
  ],
  bin: [
    cyl(.255,.205,.65,14,0,.355,0,iron),cyl(.265,.265,.055,14,0,.697,0,steel),
    cyl(.16,.16,.008,14,0,.728,0,dark),
    ...Array.from({length:12},(_,i) => {
      const a=i*Math.PI/6;
      return [new THREE.BoxGeometry(.034,.57,.023).rotateY(a).translate(.238*Math.sin(a),.36,.238*Math.cos(a)),steel];
    })
  ],
  bike_rack: [
    cyl(.028,.028,.71,8,-.33,.355,0,steel),
    cyl(.028,.028,.71,8,.33,.355,0,steel),
    [new THREE.TorusGeometry(.33,.028,6,14,Math.PI).translate(0,.71,0),steel]
  ],
};

// Combine same-material parts once. Each populated class emits a small fixed
// number of instanced draws per chunk, regardless of the number of detections.
const shapes = new Map(Object.entries(plans).map(([kind, parts]) => {
  const byMaterial = new Map();
  for (const [indexed, m] of parts) {
    const geometry = indexed.index ? indexed.toNonIndexed() : indexed;
    const arrays = byMaterial.get(m) || [[], [], []];
    arrays[0].push(...geometry.attributes.position.array);
    arrays[1].push(...geometry.attributes.normal.array);
    arrays[2].push(...geometry.attributes.uv.array);
    byMaterial.set(m, arrays);
    geometry.dispose();
    if (geometry !== indexed) indexed.dispose();
  }
  return [kind, [...byMaterial].map(([m,[positions,normals,uvs]]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.computeBoundingSphere();
    return [g,m];
  })];
}));

export function addSurveyObjects(group, records, height) {
  const byKind = new Map(), accepted = [];
  for (const f of records) {
    if (!shapes.has(f.k) || !Number.isFinite(f.x) || !Number.isFinite(f.y)) continue;
    const z = height(f.x,f.y,f.k);
    if (!Number.isFinite(z)) continue;
    const profile=f.k==='power_pole'?poleProfile(f):null;
    const kind=profile?.variant?'power_pole_v'+profile.variant:f.k;
    if (!byKind.has(kind)) byKind.set(kind,[]);
    byKind.get(kind).push([f,z,profile]);
    accepted.push({...f,z,...(profile?{poleHeight:profile.height}:{} )});
  }
  group.userData.surveyObjects = [...(group.userData.surveyObjects||[]),...accepted];
  const xform = new THREE.Object3D();
  for (const [kind, items] of byKind) for (const [g, m] of shapes.get(kind)) {
    const mesh = new THREE.InstancedMesh(g,m,items.length);
    items.forEach(([f,z,profile],i) => {
      xform.position.set(f.x,z,-f.y);
      xform.rotation.y = Number.isFinite(f.rot) ? f.rot : 0;
      xform.scale.set(1,profile?.scaleY??1,1); // heading from nearest mapped street, not exact observed orientation
      xform.updateMatrix(); mesh.setMatrixAt(i,xform.matrix);
    });
    mesh.name = 'Mapped street asset: ' + (kind.startsWith('power_pole')?'power_pole':kind);
    mesh.userData.featureIds = items.map(([f])=>f.id || f.src+'-'+f.k+'-'+f.x.toFixed(2)+'-'+f.y.toFixed(2));
    mesh.computeBoundingSphere(); mesh.receiveShadow = true;
    group.add(mesh);
  }
  return accepted.length;
}
