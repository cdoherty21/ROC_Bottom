// Lightweight metre-scale meshes for photo-detected placements. Shapes and finishes
// are representative, not individual photogrammetric models. No photos at runtime.
import * as THREE from '/vendor/three.module.min.js';
import {GLTFLoader} from '/vendor/three_addons.js';
import {breakawayKey} from '/collision_core.mjs';
import {poleProfile} from './utility_visual_core.mjs';
import {closeFixtureSelection,transitLocal} from './street_fixture_style.mjs';

// GameAssets.co CC0 LOD2 PBR art, used only for the ordinary near fixtures.
// It must not replace the corridor-specific stone benches, lamps or poles.
// The imported art is fitted to the existing collision envelope, not vice versa.
const ART_FIT=Object.freeze({bench:[1.55,.88,.46],hydrant:[.38,.73,.38],stop_sign:[.76,2.72,.086]});
const art=new Map(),artLoader=new GLTFLoader();let artReady;
function editableGeometry(g){
 // The source uses normalized integer mesh attributes. Bake world transforms
 // into float attributes so applying a transform cannot clamp quantized data.
 const out=new THREE.BufferGeometry();
 for(const [name,a] of Object.entries(g.attributes)){
   const vals=new Float32Array(a.count*a.itemSize);
   for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)vals[i*a.itemSize+j]=a.getComponent(i,j);
   out.setAttribute(name,new THREE.BufferAttribute(vals,a.itemSize));
 }
 if(g.index)out.setIndex(g.index.clone());return out;
}
function prepareArt(kind,gltf){
 const parts=[],bounds=new THREE.Box3();gltf.scene.updateMatrixWorld(true);
 gltf.scene.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;
   const g=editableGeometry(o.geometry);g.applyMatrix4(o.matrixWorld);g.computeBoundingBox();bounds.union(g.boundingBox);
   parts.push([g,o.material]);
 });
 const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 if(!parts.length||![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>0))throw Error('Empty street fixture art');
 const [w,h,d]=ART_FIT[kind],fit=new THREE.Matrix4().makeScale(w/size.x,h/size.y,d/size.z);
 fit.multiply(new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
 // Both previous and new seat backs must face the same mapped direction.
 if(kind==='bench')fit.premultiply(new THREE.Matrix4().makeRotationY(Math.PI));
 for(const [g,m] of parts){g.applyMatrix4(fit);g.computeBoundingSphere();if(m.map)m.map.anisotropy=2;}
 return parts;
}
export function loadSurveyArt(){
 if(!artReady){
   artReady=Promise.all(Object.keys(ART_FIT).map(async kind=>{
     const url=new URL('./models/street/'+kind.replace('_','-')+'.glb',import.meta.url);
     const v=new URL(import.meta.url).searchParams.get('v');if(v)url.searchParams.set('v',v);
     // Optional visual data never prevents the street fallback or loading the game.
     let timeout;try{
       const gltf=await Promise.race([artLoader.loadAsync(url.href),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Street art timeout')),7000);})]);
       art.set(kind,prepareArt(kind,gltf));
       for(const set of detailSets){if(set.kind===kind&&!set.farMeshes&&(!set.live||set.group.parent))upgradeNearArt(set);}
     }catch{}finally{clearTimeout(timeout);}
   }));
 }
 return artReady;
}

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
// Original procedural PBR maps: weathering is representative and shared, not
// a photo of any individual object. Fine relief is millimetre-scale.
const materialTex=(kind)=>{
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 const noise=kind==='wood'?['#ae9a83','#796552','#c9bca1']:kind==='aggregate'?['#c1beb4','#777670','#e3e1d7']:['#bdbdbb','#6e6e6e','#e2e2dd'];
 g.fillStyle=noise[0];g.fillRect(0,0,128,128);
 let v=kind==='wood'?123:kind==='aggregate'?907:433;
 const n=()=>((v=Math.imul(v,1664525)+1013904223|0)>>>0)/4294967296;
 for(let i=0;i<1000;i++){g.fillStyle=noise[1+(i&1)];g.globalAlpha=.08+n()*.28;const x=n()*128,y=n()*128;
   if(kind==='wood'){g.fillRect(x,y,.4+n()*1.5,8+n()*45);}else{g.beginPath();g.ellipse(x,y,.5+n()*1.5,.4+n()*1.2,n()*6.28,0,6.28);g.fill();}
 }g.globalAlpha=1;const m=new THREE.CanvasTexture(c);m.colorSpace=THREE.SRGBColorSpace;m.wrapS=m.wrapT=THREE.RepeatWrapping;
 const b=new THREE.CanvasTexture(c);b.wrapS=b.wrapT=THREE.RepeatWrapping;
 return [m,b];
};
const [metalMap,metalBump]=materialTex('metal'),[benchMap,benchBump]=materialTex('wood'),[stoneMap,stoneBump]=materialTex('aggregate');
const coated=new THREE.MeshStandardMaterial({color:0x353b3b,map:metalMap,bumpMap:metalBump,bumpScale:.0013,roughness:.61,metalness:.28});
const galvanized=new THREE.MeshStandardMaterial({color:0x999e9f,map:metalMap,bumpMap:metalBump,bumpScale:.0006,roughness:.57,metalness:.56});
const hardwood=new THREE.MeshStandardMaterial({color:0x907251,map:benchMap,bumpMap:benchBump,bumpScale:.0025,roughness:.82});
const aggregate=new THREE.MeshStandardMaterial({color:0xbbb8aa,map:stoneMap,bumpMap:stoneBump,bumpScale:.006,roughness:.95});
const basalt=new THREE.MeshStandardMaterial({color:0x535353,map:stoneMap,bumpMap:stoneBump,bumpScale:.004,roughness:.94});
const hydrantPaint=new THREE.MeshStandardMaterial({color:0x9c3630,map:metalMap,bumpMap:metalBump,bumpScale:.0013,roughness:.62,metalness:.12});
const hydrantDark=new THREE.MeshStandardMaterial({color:0x71352d,map:metalMap,bumpMap:metalBump,bumpScale:.001,roughness:.72,metalness:.14});
const lathe=(profile,n,material,x=0,y=0,z=0)=>[new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),n).translate(x,y,z),material];
const tube=(points,r,n,material)=>[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(4,points.length*2),r,n,false),material];
const ellipse=(rx,ry,rz,x,y,z,material,n=12)=>[new THREE.SphereGeometry(1,n,8).scale(rx,ry,rz).translate(x,y,z),material];
const fasteners=(r,y,material,n=4)=>Array.from({length:n},(_,i)=>{const a=(i+.5)*6.283/n;return cyl(.014,.014,.012,6,r*Math.cos(a),y,r*Math.sin(a),material);});
const lampBase=(height,wide=.14)=>[
 lathe([[0,0],[wide,0],[wide,.055],[wide*.88,.07],[wide*.88,.14],[wide*.68,.18],[wide*.58,.35],[wide*.45,.52],[wide*.44,.55],[wide*.38,height],[0,height]],10,coated),
 box(.082,.18,.009,0,.37,.1,coated)
];
const lampTop=(x,y,z)=>[
 ellipse(.14,.072,.24,x,y+.02,z,coated),
 ellipse(.112,.027,.20,x,y-.035,z,lens),
];
const supportLamp=(kind)=>kind==='lamp_road'?[
 ...lampBase(6.78,.14),
 tube([[0,6.63,0],[0,6.89,.36],[0,6.96,.98],[0,6.93,1.55]],.052,8,coated),
 ...lampTop(0,6.945,1.55)
]:kind==='lamp_main'?[
 ...lampBase(4.61,.14),
 tube([[0,4.35,0],[0,4.64,.15],[0,4.73,.42],[0,4.71,.66]],.042,8,coated),
 ...lampTop(0,4.705,.66),
 box(.052,.052,.55,0,3.37,.26,coated),box(.052,.052,.32,0,4.05,.15,coated)
]:[
 ...lampBase(4.22,.13),
 lathe([[0,0],[.13,0],[.20,.07],[.19,.18],[.11,.32],[.05,.36],[0,.36]],12,lens,0,4.19,0),
 lathe([[.18,0],[.22,.025],[.11,.10],[.03,.14],[0,.17]],12,coated,0,4.49,0)
];
const stoneBench=()=>{
 const p=[box(1.55,.37,.46,0,.185,0,basalt),box(1.55,.045,.46,0,.397,0,aggregate)];
 for(let j=0;j<5;j++)p.push(box(1.52,.034,.072,0,.438,-.172+j*.082,hardwood));
 for(let i=0;i<4;i++)p.push(box(1.52,.072,.034,0,.57+i*.089,-.192,hardwood));
 for(const x of [-.64,.64])p.push(box(.035,.44,.04,x,.64,-.202,galvanized),tube([[x,.45,.16],[x,.61,.16],[x,.64,.08],[x,.64,-.16]],.018,6,galvanized));
 return p;
};
const aggregateBin=()=>[
 lathe([[0,0],[.225,0],[.246,.03],[.248,.50],[.252,.528],[.252,.55],[0,.55]],24,aggregate),
 lathe([[0,.53],[.253,.53],[.253,.58],[.24,.632],[.20,.677],[.13,.716],[.055,.736],[0,.738]],24,coated),
 // Shadowed aperture and rim are decorative, non-operational, and flush with the housing.
 box(.31,.112,.01,0,.593,.23,dark),
 box(.338,.014,.012,0,.531,.24,coated),box(.338,.014,.012,0,.657,.218,coated),
];
const hydrantBody=()=>[
 lathe([[0,0],[.18,0],[.19,.020],[.187,.040],[.158,.055],[.14,.078],[.125,.095],[.112,.19],[.106,.39],[.115,.47],[.14,.495],[.146,.535],[.13,.552],[0,.552]],24,hydrantPaint),
 lathe([[.138,.53],[.142,.55],[.135,.584],[.113,.62],[.083,.655],[.045,.668],[.035,.68],[0,.68]],24,hydrantPaint),
 cyl(.033,.038,.038,6,0,.70,0,hydrantDark),
 ...[-1,1].flatMap(i=>[
  cyl(.064,.083,.065,16,i*.108,.37,0,hydrantPaint,0,Math.PI/2),
  cyl(.079,.079,.047,20,i*.15,.37,0,hydrantPaint,0,Math.PI/2),
  cyl(.032,.039,.027,6,i*.17,.37,0,hydrantDark,0,Math.PI/2)
 ]),
 cyl(.085,.095,.075,20,0,.40,.12,hydrantPaint,Math.PI/2),
 cyl(.076,.076,.027,16,0,.40,.164,hydrantPaint,Math.PI/2),
 cyl(.042,.047,.027,6,0,.40,.181,hydrantDark,Math.PI/2)
];
const plans = {
  lamp_main:supportLamp('lamp_main'),lamp_road:supportLamp('lamp_road'),lamp_residential:supportLamp('lamp_residential'),
  bench_stone:stoneBench(),bin_aggregate:aggregateBin(),
  stop_sign: [
    cyl(.026,.032,2.72,8,0,1.36,0,steel),
    [new THREE.CircleGeometry(.38,8).rotateZ(Math.PI/8).rotateY(Math.PI).translate(0,2.34,-.013),steel],
    [new THREE.PlaneGeometry(.76,.76).translate(0,2.34,.018),stopFace]
  ],
  meter: [cyl(.034,.041,1.21,10,0,.605,0,steel),box(.19,.28,.12,0,1.27,0,iron),box(.145,.12,.012,0,1.32,.065,lens)],

  power_pole: poleParts(0),
  power_pole_v1: poleParts(1),
  power_pole_v2: poleParts(2),
  mailbox_home: [
    box(.10,.88,.10,0,.44,0,mat(0x766a51)),box(.24,.20,.43,0,.97,0,mat(0x363e42)),
    cyl(.12,.12,.43,12,0,1.05,0,mat(0x363e42),Math.PI/2),
    box(.018,.15,.075,.133,.98,.09,mat(0xb5342c)),box(.17,.016,.014,0,1.0,.226,galvanized)
  ],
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
  hydrant:hydrantBody(),
  bench: [
    ...[-.68,.68].flatMap(x => [box(.065,.46,.074,x,.23,-.17,iron),
      box(.065,.79,.074,x,.4,.19,iron), box(.06,.05,.46,x,.42,0,iron)]),
    ...[-.18,-.066,.048,.162].map(z=>box(1.55,.043,.092,0,.46,z,hardwood)),
    ...[.62,.73,.84].map(y=>box(1.55,.085,.035,0,y,.205,hardwood))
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

// Close-only physical details; no change to position, baseline envelope, or
// collision except the taller lamp's vertical envelope (supplied separately).
const details={
 lamp_main:[...fasteners(.093,.075,galvanized),box(.064,.112,.010,0,1.83,.055,steel),cyl(.059,.059,.042,12,0,4.58,0,coated)],
 lamp_road:[...fasteners(.093,.075,galvanized),box(.06,.12,.010,0,1.83,.061,steel),cyl(.064,.064,.035,12,0,6.70,0,galvanized)],
 lamp_residential:[...fasteners(.085,.075,galvanized),box(.06,.11,.01,0,1.83,.06,steel),...Array.from({length:4},(_,i)=>{const a=i*Math.PI/2;return cyl(.014,.014,.25,6,.166*Math.cos(a),4.39,.166*Math.sin(a),coated);})],
 lamp:[lathe([[.14,0],[.14,.04],[.12,.075],[.11,.19],[.09,.27],[.08,.34]],16,coated),...fasteners(.10,.042,galvanized),
   ...[-1,1].flatMap(i=>[lathe([[.065,0],[.13,.025],[.145,.075],[.105,.12],[.035,.16]],16,coated,i*.92,4.50,0),cyl(.034,.034,.035,8,i*.92,4.665,0,galvanized)])],
 hydrant:[...fasteners(.13,.548,hydrantDark,6),
   [new THREE.TorusGeometry(.073,.004,5,20).translate(0,.40,.181),hydrantDark],
   box(.046,.02,.008,0,.235,.112,hydrantDark)],
 bench:[...[-.68,.68].flatMap(x=>[tube([[x,.43,-.16],[x,.62,-.16],[x,.68,-.11],[x,.68,.15]],.019,8,coated),box(.10,.018,.11,x,.01,-.17,galvanized),box(.10,.018,.11,x,.01,.19,galvanized)]),
   ...[-.65,.65].flatMap(x=>[-.18,-.066,.048,.162].map(z=>cyl(.008,.008,.003,6,x,.484,z,galvanized)))],
 bench_stone:[...[-.64,.64].flatMap(x=>[...Array.from({length:4},(_,i)=>cyl(.007,.007,.003,6,x,.456,-.17+i*.082,galvanized))])],
 bin:[...Array.from({length:18},(_,i)=>{const a=i*6.283/18;return [new THREE.BoxGeometry(.014,.51,.014).rotateY(a).translate(.249*Math.sin(a),.36,.249*Math.cos(a)),coated];}),
   [new THREE.TorusGeometry(.229,.013,6,24).rotateX(Math.PI/2).translate(0,.11,0),coated],
   [new THREE.TorusGeometry(.235,.017,6,24).rotateX(Math.PI/2).translate(0,.67,0),coated]],
 bin_aggregate:[box(.295,.014,.013,0,.544,.246,galvanized),box(.039,.04,.008,.15,.43,.246,coated)],
 meter:[box(.105,.045,.008,0,1.25,.064,dark),box(.065,.02,.009,0,1.18,.065,steel),box(.12,.04,.025,0,1.09,.063,coated)],
 bike_rack:[...[-.33,.33].map(x=>cyl(.053,.053,.022,12,x,.012,0,galvanized)),...[-.33,.33].map(x=>cyl(.013,.013,.009,6,x,.028,.035,coated))],
 utility_box:[...[-1,1].map(a=>box(.028,.085,.025,a*.21,.7,.22,galvanized)),...Array.from({length:7},(_,i)=>box(.19,.008,.014,0,.17+.018*i,.228,coated))],
 post_box:[box(.43,.026,.017,0,.81,.306,galvanized),box(.064,.025,.02,.16,.64,.301,galvanized)],
 stop_sign:[box(.071,.022,.012,0,2.17,-.02,galvanized),box(.071,.022,.012,0,2.5,-.02,galvanized)]
};
// Combine same-material parts once. Each populated class emits a small fixed
// number of instanced draws per chunk, regardless of the number of detections.
const batchShapes=source=>new Map(Object.entries(source).map(([kind, parts]) => {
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

const shapes=batchShapes(plans),closeShapes=batchShapes(details);
// Ordinary public pole points have no known hardware style. Reuse the same
// wood and modest fitting silhouette, but batch the entire loaded region in
// only two material passes instead of per-chunk high-detail part groups.
const regionalPoleShapes=batchShapes({pole:[
 cyl(.10,.18,9.8,10,0,4.9,0,poleWood),
 box(1.65,.13,.16,0,9.18,0,poleWood),
 cyl(.18,.182,.23,10,0,.115,0,dark),
 box(.26,.13,.14,0,7.25,0,dark),
 ...[-.55,.55].map(x=>cyl(.045,.045,.12,6,x,9.31,0,dark)),
]}).get('pole');
export function regionalPoleMeshes(records){
 if(!records.length)return [];
 const transform=new THREE.Object3D();
 return regionalPoleShapes.map(([geo,material])=>{
   const mesh=new THREE.InstancedMesh(geo,material,records.length);
   records.forEach((f,i)=>{
     const profile=poleProfile(f);
     transform.position.set(f.x,f.z,-f.y);transform.rotation.y=Number.isFinite(f.rot)?f.rot:0;
     transform.scale.set(1,profile.scaleY,1);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
   });
   mesh.name='Mapped regional ordinary roadside poles';mesh.userData.featureIds=records.map(p=>p.id);
   mesh.userData.evidence='OpenStreetMap visible pole positions; generic representative hardware only';
   mesh.receiveShadow=true;mesh.castShadow=false;mesh.computeBoundingSphere();return mesh;
 });
}
const fallenMeters=new Map(),meterBatches=new Set();
function meterFallMatrix(matrix,angle){
 const base=new THREE.Vector3().setFromMatrixPosition(matrix),axis=new THREE.Vector3(-Math.sin(angle),0,-Math.cos(angle));
 return matrix.premultiply(new THREE.Matrix4().makeTranslation(base.x,base.y,base.z).multiply(new THREE.Matrix4().makeRotationAxis(axis,Math.PI*.46)).multiply(new THREE.Matrix4().makeTranslation(-base.x,-base.y,-base.z)));
}
export function tipMeter(x,y,angle){
 const key=breakawayKey('meter',x,y);if(fallenMeters.has(key))return;fallenMeters.set(key,angle);
 for(const batch of meterBatches){
   if(!batch.group.parent){meterBatches.delete(batch);continue;}
   for(let i=0;i<batch.keys.length;i++)if(batch.keys[i]===key){const m=new THREE.Matrix4();batch.mesh.getMatrixAt(i,m);batch.mesh.setMatrixAt(i,meterFallMatrix(m,angle));batch.mesh.instanceMatrix.needsUpdate=true;}
 }
 for(const set of detailSets)if(set.kind==='meter')for(const item of set.items)if(breakawayKey('meter',item.x,item.y)===key)meterFallMatrix(item.matrix,angle);
 dirty=true;
}
const detailSets=new Set();let lastDetail=0,lastX=1e9,lastY=1e9,dirty=false;
function nearMeshes(group,kind,parts,count,imported){
 return parts.map(([g,m])=>{const mesh=new THREE.InstancedMesh(g,m,count);mesh.name=(imported?'CC0 close street art: ':'Close street detail: ')+kind;mesh.count=0;mesh.visible=false;mesh.receiveShadow=true;mesh.frustumCulled=false;group.add(mesh);return mesh;});
}
function upgradeNearArt(set){
 // A successful lazy load upgrades already-streamed chunks; no boot blocker.
 for(const mesh of set.meshes){mesh.removeFromParent();mesh.dispose();}
 set.meshes=nearMeshes(set.group,set.kind,art.get(set.kind),set.items.length,true);
 set.farMeshes=set.baseMeshes;dirty=true;
}
export function tickSurveyObjects(camera,{low=true}={}){
 const now=performance.now();if(now-lastDetail<250&&!dirty)return;lastDetail=now;
 const x=camera.position.x,y=-camera.position.z;
 for(const b of meterBatches)if(!b.group.parent&&b.live)meterBatches.delete(b);else if(b.group.parent)b.live=true;
 const live=[];for(const set of detailSets){if(!set.group.parent){if(set.live)detailSets.delete(set);continue;}if(!set.live){set.live=true;dirty=true;}live.push(set);}
 if(!dirty&&Math.hypot(x-lastX,y-lastY)<1.4)return;dirty=false;lastX=x;lastY=y;
 const wanted=new Set(closeFixtureSelection(live.flatMap(s=>s.items),x,y,low));
 for(const s of live){const selected=s.items.filter(f=>wanted.has(f));
   const fill=(meshes,items)=>{for(const mesh of meshes){let n=0;for(const item of items)mesh.setMatrixAt(n++,item.matrix);mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;}};
   fill(s.meshes,selected);
   if(s.farMeshes)fill(s.farMeshes,s.items.filter(f=>!wanted.has(f)));
 }
}
export function surveyDetailStats(){return [...detailSets].reduce((r,s)=>({sets:r.sets+(s.live?1:0),visible:r.visible+(s.meshes[0]?.count||0)}),{sets:0,visible:0});}
export function addSurveyObjects(group, records, height) {
  const byKind = new Map(), accepted = [];
  for (const f of records) {
    if (!shapes.has(f.k) || !Number.isFinite(f.x) || !Number.isFinite(f.y)) continue;
    const z = height(f.x,f.y,f.k);
    if (!Number.isFinite(z)) continue;
    const profile=f.k==='power_pole'?poleProfile(f):null;
    const kind=profile?.variant?'power_pole_v'+profile.variant:(shapes.has(f.style)?f.style:f.k);
    // Regional poles are drawn once by UtilityStreetscape across loaded tiles.
    // Still retain the exact accepted record here for the identical fixture collider.
    if(!f.regionalPole){
      if (!byKind.has(kind)) byKind.set(kind,[]);
      byKind.get(kind).push([f,z,profile]);
    }
    accepted.push({...f,z,style:kind,...(f.k==='lamp'?{lampHeight:kind==='lamp_road'?7.02:kind==='lamp_main'?4.80:kind==='lamp_residential'?4.66:4.68}:{}),...(profile?{poleHeight:profile.height}:{} )});
  }
  group.userData.surveyObjects = [...(group.userData.surveyObjects||[]),...accepted];
  const xform = new THREE.Object3D(),baseMeshes=new Map();
  for (const [kind, items] of byKind) for (const [g, m] of shapes.get(kind)) {
    const mesh = new THREE.InstancedMesh(g,m,items.length);
    items.forEach(([f,z,profile],i) => {
      xform.position.set(f.x,z,-f.y);
      xform.rotation.y = Number.isFinite(f.rot) ? f.rot : 0;
      xform.scale.set(1,profile?.scaleY??1,1); // heading from nearest mapped street, not exact observed orientation
      xform.updateMatrix();
      if(kind==='meter'){const a=fallenMeters.get(breakawayKey('meter',f.x,f.y));if(a!==undefined)meterFallMatrix(xform.matrix,a);}
      mesh.setMatrixAt(i,xform.matrix);
    });
    mesh.name = 'Mapped street asset: ' + (kind.startsWith('power_pole')?'power_pole':kind);
    mesh.userData.featureIds = items.map(([f])=>f.id || f.src+'-'+f.k+'-'+f.x.toFixed(2)+'-'+f.y.toFixed(2));
    mesh.computeBoundingSphere(); mesh.receiveShadow = true;
    group.add(mesh);
    if(kind==='meter')meterBatches.add({group,mesh,keys:items.map(([f])=>breakawayKey('meter',f.x,f.y))});
    if(!baseMeshes.has(kind))baseMeshes.set(kind,[]);baseMeshes.get(kind).push(mesh);
  }
  for(const [kind,items] of byKind){
    const imported=art.get(kind),parts=imported||closeShapes.get(kind);if(!parts)continue;
    const rows=items.map(([f,z,profile])=>{xform.position.set(f.x,z,-f.y);xform.rotation.y=Number.isFinite(f.rot)?f.rot:0;xform.scale.set(1,profile?.scaleY??1,1);xform.updateMatrix();const matrix=xform.matrix.clone(),a=kind==='meter'?fallenMeters.get(breakawayKey('meter',f.x,f.y)):undefined;if(a!==undefined)meterFallMatrix(matrix,a);return {...f,matrix};});
    const meshes=nearMeshes(group,kind,parts,rows.length,imported);
    detailSets.add({group,kind,items:rows,meshes,baseMeshes:baseMeshes.get(kind),farMeshes:imported?baseMeshes.get(kind):null,live:false});dirty=true;
  }
  return accepted.length;
}


// Original public-facing street shelter art. It is not a copy of an
// individual real shelter; dimensions follow the accepted source footprint
// when available. Batched opaque, glass, sign and support-pad draws only.
const TRANSIT_BOX=new THREE.BoxGeometry(1,1,1),TRANSIT_FACE=new THREE.PlaneGeometry(1,1);
const TRANSIT_FRAME=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.63,metalness:.25});
const TRANSIT_WINDOW=new THREE.MeshStandardMaterial({color:0xafd0d7,roughness:.31,metalness:.08,transparent:true,opacity:.30,depthWrite:false,side:THREE.DoubleSide});
const TRANSIT_PAD=new THREE.MeshStandardMaterial({color:0xb5b5aa,roughness:.96});
let transitLabel;
function transitLabelMat(){
 if(transitLabel)return transitLabel;
 const cv=document.createElement('canvas');cv.width=384;cv.height=128;const c=cv.getContext('2d');
 c.fillStyle='#234958';c.fillRect(0,0,384,128);c.fillStyle='#73a35f';c.fillRect(0,0,384,9);
 c.fillStyle='#f1eeee';c.textAlign='center';c.textBaseline='middle';c.font='700 45px Arial, sans-serif';c.fillText('BUS STOP',192,52);c.font='600 20px Arial, sans-serif';c.fillText('ROC TRANSIT',192,94);
 const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 return transitLabel=new THREE.MeshStandardMaterial({map,roughness:.53,metalness:.06});
}
export function addTransitFurniture(group,plans,{low=false,addSupport=()=>{},disposables=[]}={}){
 if(!plans.length)return {colliders:[],built:[]};
 const opaque=[],glass=[],faces=[],colliders=[],padP=[],padN=[],built=[];
 const transformer=new THREE.Object3D(),colour=new THREE.Color();
 const matrix=(p,u,y,v,w,h,d)=>{const [x,Y]=transitLocal(p,u,v);transformer.position.set(x,p.z+y,-Y);
  transformer.rotation.set(0,p.rot,0);transformer.scale.set(w,h,d);transformer.updateMatrix();return transformer.matrix.clone();};
 function solid(p,u,y,v,w,h,d,kind){
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>transitLocal(p,u+a*w/2,v+b*d/2));
  const xs=ring.map(q=>q[0]),ys=ring.map(q=>q[1]);
  colliders.push({id:p.id+':'+kind+':'+u.toFixed(3)+':'+v.toFixed(3)+':'+y.toFixed(3),rings:[ring],box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],base:p.z+y-h/2,top:p.z+y+h/2});
 }
 const boxPart=(p,u,y,v,w,h,d,color,physical=null,isGlass=false)=>{
  (isGlass?glass:opaque).push({m:matrix(p,u,y,v,w,h,d),color});
  if(physical)solid(p,u,y,v,w,h,d,physical);
 };
 for(const p of plans){
  if(p.role==='stop'){
   boxPart(p,0,1.31,0,.062,2.62,.062,0x798183,'pole');
   boxPart(p,0,.035,0,.16,.07,.16,0x9b9d8f);
   boxPart(p,0,2.35,.055,.66,.27,.025,0xa9adb3);
   faces.push({m:matrix(p,0,2.35,.07,.64,.25,1)});
   built.push(p);continue;
  }
  const {w,d,h}=p,edge=w/2-.055,depth=d/2-.055,frame=0x364b50,trim=0x6f8589,roof=0x485d64,kick=0x788687;
  // Full source support, floor top registered with the normal pavement/
  // capsule height sampler. No floating or hidden collision floor.
  const thick=Math.max(.025,p.z-p.minZ+.012),pad=new THREE.BoxGeometry(w,thick,d),flat=pad.toNonIndexed();pad.dispose();
  flat.applyMatrix4(matrix(p,0,-thick/2,0,1,1,1));
  const P=flat.attributes.position.array,N=flat.attributes.normal.array;for(const x of P)padP.push(x);for(const x of N)padN.push(x);flat.dispose();
  if(p.apron){
   // Terrain-verified connecting apron, sloping from the shared shelter
   // slab to the measured sidewalk. Top and sides share physical vertices.
   const {xs,steps,ends,under,length}=p.apron;
   const A=(i,j,lower=false)=>{const [x,y]=transitLocal(p,xs[i],d/2+steps[j]);return [x,lower?under[i][j]-.01:p.z+(ends[i]-p.z)*steps[j]/length,-y];};
   const tri=(a,b,c,up=false)=>{let va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),vc=new THREE.Vector3(...c),n=vb.clone().sub(va).cross(vc.clone().sub(va)).normalize();if(up&&n.y<0){[b,c]=[c,b];n.negate();}padP.push(...a,...b,...c);for(let i=0;i<3;i++)padN.push(n.x,n.y,n.z);};
   for(let i=0;i<xs.length-1;i++)for(let j=0;j<steps.length-1;j++){const a=A(i,j),b=A(i+1,j),c=A(i+1,j+1),d0=A(i,j+1);tri(a,b,c,true);tri(a,c,d0,true);}
   // Visible tapered sides are rendering only; the physical index consumes
   // the same upward-facing surface triangles, not a buried collision wall.
   for(let j=0;j<steps.length-1;j++)for(const i of [0,xs.length-1]){const a=A(i,j),b=A(i,j+1),c=A(i,j+1,true),e=A(i,j,true);tri(a,b,c);tri(a,c,e);}
  }
  // Slender frames and flashing, one fully open face toward the public
  // walkway, one side opening, two translucent weather-shield sections.
  for(const u of [-edge,edge])for(const v of [-depth,depth]){
   boxPart(p,u,(h-.18)/2,v,.075,h-.18,.075,frame,'column');
   boxPart(p,u,.045,v,.16,.09,.16,kick);
  }
  for(const v of [-depth,depth]){
   boxPart(p,0,h-.20,v,w-.04,.105,.08,frame);
   boxPart(p,0,h-.255,v,w-.10,.025,.088,trim);
  }
  for(const u of [-edge,edge])boxPart(p,u,h-.20,0,.08,.105,d-.04,frame);
  boxPart(p,0,h-.115,0,w,.12,d,roof,'roof');
  boxPart(p,0,h-.045,0,w-.12,.065,d-.11,0x77888e);
  // Back wall, divided with mullions, glazed but physically solid.
  const paneH=h-.53,paneY=.23+paneH/2;
  boxPart(p,0,paneY,-depth,w-.18,paneH,.035,0xffffff,'back-glass',true);
  boxPart(p,0,.12,-depth,w-.16,.18,.055,kick,'rear-kick');
  boxPart(p,0,h-.29,-depth,w-.16,.055,.06,trim);
  for(const u of [-w/6,w/6])boxPart(p,u,paneY,-depth,.040,paneH,.065,frame);
  // One short end keeps wind out but the opposite end and whole front
  // remain physically open. An accessible passage is verified by the plan.
  const sideD=d*.73,sideV=-d*.11;
  boxPart(p,-edge,paneY,sideV,.036,paneH,sideD,0xffffff,'side-glass',true);
  boxPart(p,-edge,.12,sideV,.055,.18,sideD,kick,'side-kick');
  boxPart(p,-edge,paneY,sideV,.052,paneH,.043,frame);
  // Slim seating on the rear only; no obstruction across the opening.
  if(p.bench){
   const W=Math.min(2.05,w-.55),v=-d/2+.31;
   for(const u of [-W*.34,W*.34])boxPart(p,u,.235,v,.07,.43,.29,frame,'seat-leg');
   for(const offset of [-.11,0,.11])boxPart(p,0,.48,v+offset,W,.052,.105,0x746556);
   solid(p,0,.47,v,W,.08,.34,'seat');
   for(const y of [.74,.86])boxPart(p,0,y,-d/2+.11,W,.09,.045,0x746556);
  }
  const badgeW=Math.min(.92,w-.24),badgeH=.20,badgeY=h-.27;
  boxPart(p,0,badgeY,depth,badgeW+.03,badgeH+.02,.045,frame);
  faces.push({m:matrix(p,0,badgeY,depth+.026,badgeW,badgeH,1)});
  built.push(p);
 }
 if(padP.length){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(padP,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(padN,3));g.computeBoundingSphere();
  const m=new THREE.Mesh(g,TRANSIT_PAD);m.name='Mapped transit shelter pavement support';m.receiveShadow=true;group.add(m);disposables.push(g);addSupport(m,'sidewalk');
 }
 function batch(rows,geometry,material,name,coloured=false){
  if(!rows.length)return;
  const mesh=new THREE.InstancedMesh(geometry,material,rows.length);rows.forEach((r,i)=>{mesh.setMatrixAt(i,r.m);if(coloured)mesh.setColorAt(i,colour.set(r.color));});
  mesh.name=name;mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=!low&&coloured;group.add(mesh);
 }
 batch(opaque,TRANSIT_BOX,TRANSIT_FRAME,'Mapped transit shelter frame and seating',true);
 batch(glass,TRANSIT_BOX,TRANSIT_WINDOW,'Mapped transit shelter glazing');
 batch(faces,TRANSIT_FACE,transitLabelMat(),'Mapped transit shelter original signage');
 group.userData.transitShelters=(group.userData.transitShelters||[]).concat(built.map(({sourceRing,...p})=>p));
 group.userData.transitShelterDraws=(padP.length?1:0)+(opaque.length?1:0)+(glass.length?1:0)+(faces.length?1:0);
 group.userData.transitShelterTriangles=padP.length/9+12*(opaque.length+glass.length)+2*faces.length;
 group.userData.transitShelterColliders=colliders;
 return {colliders,built};
}
