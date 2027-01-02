// Original 5.1 m fictional recreational runabout, built by explicit hull
// and cockpit stations. It uses the existing practice boat coordinate system
// (+x starboard, +y up, -z forward) and unchanged rounded collision envelope.
// All art is local, no manufacturer branding, external models or textures.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
class Batch{
 constructor(){this.p=[];this.n=[];this.i=[];}
 tri(a,b,c){const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),k=this.p.length/3;for(const v of [a,b,c]){this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);}this.i.push(k,k+1,k+2);}
 quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d);}
 add(g,at=V(0,0,0),scale=V(1,1,1),q=new THREE.Quaternion()){
  g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,base=this.p.length/3,normal=new THREE.Vector3(),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).multiply(scale).applyQuaternion(q).add(at);normal.fromBufferAttribute(n,i).divide(scale).applyQuaternion(q).normalize();this.p.push(...v.toArray());this.n.push(...normal.toArray());}
  if(g.index)for(const idx of g.index.array)this.i.push(base+idx);else for(let i=0;i<p.count;i++)this.i.push(base+i);
 }
 geometry(smooth=false){const g=new THREE.BufferGeometry();if(smooth){const sums=new Map();for(let i=0;i<this.p.length;i+=3){const key=this.p.slice(i,i+3).map(n=>n.toFixed(5)).join(',');const n=sums.get(key)||new THREE.Vector3();n.add(V(this.n[i],this.n[i+1],this.n[i+2]));sums.set(key,n);}for(let i=0;i<this.p.length;i+=3){const key=this.p.slice(i,i+3).map(n=>n.toFixed(5)).join(','),n=sums.get(key).clone().normalize();this.n[i]=n.x;this.n[i+1]=n.y;this.n[i+2]=n.z;}}g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setIndex(this.i);g.computeBoundingSphere();return g;}
}
const qx=a=>new THREE.Quaternion().setFromAxisAngle(V(1,0,0),a);
const qy=a=>new THREE.Quaternion().setFromAxisAngle(V(0,1,0),a);
const qz=a=>new THREE.Quaternion().setFromAxisAngle(V(0,0,1),a);
const tube=(batch,a,b,r=.014)=>{const d=b.clone().sub(a),len=d.length();if(len<.001)return;const g=new THREE.CylinderGeometry(r,r,len,8,1);batch.add(g,a.clone().addScaledVector(d,.5),V(1,1,1),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.dispose();};
const sphere=(batch,at,s)=>{const g=new THREE.SphereGeometry(1,14,8);batch.add(g,at,s);g.dispose();};
const box=(batch,at,s,q)=>{const g=new THREE.BoxGeometry(...s.toArray());batch.add(g,at,V(1,1,1),q);g.dispose();};
const disk=(batch,at,r,depth,q)=>{const g=new THREE.CylinderGeometry(r,r,depth,18);batch.add(g,at,V(1,1,1),q);g.dispose();};
const torus=(batch,at,r,t,q)=>{const g=new THREE.TorusGeometry(r,t,6,24);batch.add(g,at,V(1,1,1),q);g.dispose();};
export const RUNABOUT_STATIONS=Object.freeze([
 // [local z, half beam, sheer top, chine height, keel]
 [2.06,.86,.47,-.03,-.26],[1.85,1.01,.49,-.04,-.31],[1.40,1.07,.51,-.07,-.34],
 [.65,1.08,.53,-.07,-.35],[0,1.06,.54,-.065,-.34],[-.65,1.01,.56,-.035,-.28],
 [-1.17,.86,.60,.04,-.19],[-1.62,.68,.64,.12,-.06],[-2.03,.46,.69,.22,.11],
 [-2.32,.25,.73,.37,.27],[-2.54,.035,.76,.57,.51]
]);
export function buildRunabout(){
 const root=new THREE.Group();root.name='ROC handcrafted runabout';const batches=Object.fromEntries(['hull','gelcoat','stripe','deck','vinyl','leather','chrome','black','wood','glass','gauge'].map(k=>[k,new Batch()]));
 const S=RUNABOUT_STATIONS,outer=(s,d,side)=>{const [z,w,top,chine,keel]=s;
   // Sculpted flare, chine and V bottom, not extruded footprint.
   if(d===0)return V(side*w,top,z);
   if(d===1)return V(side*w*.985,top-.075,z);
   if(d===2)return V(side*w*.965,top-.16,z);
   if(d===3)return V(side*w*.90,chine,z);
   if(d===4)return V(side*w*.64,keel+(chine-keel)*.35,z);
   return V(0,keel,z);
 };
 for(const side of [-1,1])for(let i=1;i<S.length;i++){
   const a=S[i-1],b=S[i];
   for(let d=0;d<5;d++){
     const material=d===0?'gelcoat':d===1?'stripe':d===2?'gelcoat':'hull';
     const q=[outer(a,d,side),outer(b,d,side),outer(b,d+1,side),outer(a,d+1,side)];
     if(side===1)batches[material].quad(q[0],q[1],q[2],q[3]);else batches[material].quad(q[3],q[2],q[1],q[0]);
   }
   tube(batches.chrome,outer(a,0,side),outer(b,0,side),.018);
 }
 // Sculpted curved transom; deck platform and stern hatch remain within the
 // existing bow/stern capsule. Floor and side gunwales enclose real open space.
 for(const side of [-1,1])for(let d=0;d<5;d++){
  const s=S[0],a=outer(s,d,side),b=outer(s,d+1,side),c=V(0,b.y,s[0]),e=V(0,a.y,s[0]);batches.gelcoat.quad(a,b,c,e);
 }
 const interiorWidth=[.52,.69,.75,.77,.75,.68,.53,.35,.12,0,0];
 for(let i=1;i<S.length;i++)for(const side of [-1,1]){
   const a=S[i-1],b=S[i],p=outer(a,0,side),q=outer(b,0,side),r=V(side*interiorWidth[i],b[2]-.026,b[0]),s=V(side*interiorWidth[i-1],a[2]-.026,a[0]);
   batches.deck.quad(p,q,r,s);batches.gelcoat.quad(s,r,V(r.x,.32,r.z),V(s.x,.32,s.z));
 }
 // Bow and stern distinct shaped panels; no oversized solid block.
 for(let i=8;i<S.length;i++){const a=S[i-1],b=S[i];batches.deck.quad(V(-a[1]*.72,a[2]-.03,a[0]),V(a[1]*.72,a[2]-.03,a[0]),V(b[1]*.72,b[2]-.03,b[0]),V(-b[1]*.72,b[2]-.03,b[0]));}
 box(batches.wood,V(0,.325,.32),V(1.26,.07,2.83));
 // Individually laid nonslip plank lines and drain trim on the deck.
 for(let i=0;i<11;i++)box(batches.black,V(-.58+i*.116,.365,.32),V(.008,.004,2.79));
 for(const side of [-1,1]){
   // Aft bench/captain's chairs: separate soft upholstery, embossed seam
   // and curved backs; bow cushions follow the hull, not blue boxes.
   const x=.39*side;
   sphere(batches.vinyl,V(x,.485,.54),V(.32,.12,.29));
   sphere(batches.vinyl,V(x,.72,.79),V(.31,.31,.12));
   sphere(batches.leather,V(x,.64,.696),V(.255,.22,.035));
   for(const t of [-.12,.12])tube(batches.chrome,V(x+t,.37,.49),V(x+t,.46,.49),.017);
   sphere(batches.vinyl,V(side*.40,.51,1.51),V(.39,.115,.33));
   sphere(batches.vinyl,V(side*.39,.70,1.80),V(.40,.24,.13));
   sphere(batches.leather,V(side*.43,.57,-1.28),V(.34,.13,.60));
   sphere(batches.vinyl,V(side*.22,.60,-1.88),V(.25,.12,.38));
   tube(batches.black,V(side*.94,.55,1.75),V(side*.94,.55,1.05),.018);
   tube(batches.chrome,V(side*.65,.52,-1.95),V(side*.82,.59,-1.44),.014);
   for(const z of [-1.9,1.76]){const w=z<0?.37:.86;const a=V(side*w,.70,z),b=V(side*(w+.05),.71,z+.14);tube(batches.chrome,a,b,.022);tube(batches.chrome,a,V(a.x,.62,a.z),.015);}
 }
 // Two curved glass windshield panels with stainless wrap frames.
 const pts=[V(-.86,.65,-.56),V(-.60,1.05,-.77),V(0,1.13,-.94),V(.60,1.05,-.77),V(.86,.65,-.56)];
 for(let k=1;k<pts.length;k++){const a=pts[k-1],b=pts[k],c=V(b.x,.61,b.z-.05),d=V(a.x,.61,a.z-.05);batches.glass.quad(a,b,c,d);tube(batches.chrome,a,b,.015);tube(batches.chrome,c,d,.014);}
 tube(batches.chrome,pts[2],V(0,.61,-.99),.013);
 // Driver console: molded instrument bezel, analogue dial faces and
 // steering wheel. Geometry is decorative; simulation inputs are unchanged.
 sphere(batches.gelcoat,V(.40,.61,-.44),V(.32,.24,.29));
 sphere(batches.black,V(.40,.78,-.30),V(.29,.14,.16));
 for(const [x,r] of [[.27,.075],[.46,.08],[.60,.035]]){
   const at=V(x,.82,-.175);disk(batches.chrome,at,r,.025,qx(Math.PI/2));disk(batches.gauge,V(x,.82,-.155),r*.83,.018,qx(Math.PI/2));
   tube(batches.black,V(x,.82,-.141),V(x+r*.43,.82+r*.45,-.141),.003);
 }
 const steering=V(.40,.67,-.065);
 torus(batches.black,steering,.148,.016,new THREE.Quaternion());
 for(let k=0;k<3;k++){const a=k*2*Math.PI/3;tube(batches.chrome,steering,V(steering.x+Math.cos(a)*.135,steering.y+Math.sin(a)*.135,steering.z),.009);}
 disk(batches.black,steering,.042,.026,qx(Math.PI/2));
 // Sculpted stern drive/outboard cowling and swim ladder. All surfaces
 // remain inside the same 2.6m capsule longitudinal envelope.
 sphere(batches.black,V(0,.55,2.25),V(.27,.34,.22));
 sphere(batches.gelcoat,V(0,.65,2.24),V(.274,.20,.225));
 sphere(batches.black,V(0,.16,2.25),V(.105,.35,.11));
 box(batches.chrome,V(0,-.14,2.36),V(.37,.035,.19));
 for(const s of [-1,1]){tube(batches.chrome,V(s*.52,.44,2.0),V(s*.52,.44,2.40),.019);tube(batches.chrome,V(s*.52,.44,2.40),V(s*.52,.22,2.43),.018);}
 tube(batches.chrome,V(-.52,.25,2.43),V(.52,.25,2.43),.018);
 const mats={
  hull:new THREE.MeshStandardMaterial({color:0x153d50,roughness:.38,metalness:.08,side:THREE.DoubleSide}),
  gelcoat:new THREE.MeshStandardMaterial({color:0xf6f7f4,roughness:.30,metalness:.08,side:THREE.DoubleSide}),
  stripe:new THREE.MeshStandardMaterial({color:0x203b53,roughness:.35,metalness:.12,side:THREE.DoubleSide}),
  deck:new THREE.MeshStandardMaterial({color:0xd7ddd9,roughness:.74,side:THREE.DoubleSide}),
  vinyl:new THREE.MeshStandardMaterial({color:0xeee9df,roughness:.64}),
  leather:new THREE.MeshStandardMaterial({color:0xa9adb0,roughness:.74}),
  chrome:new THREE.MeshStandardMaterial({color:0xcdd5d7,roughness:.26,metalness:.65,side:THREE.DoubleSide}),
  black:new THREE.MeshStandardMaterial({color:0x1a2226,roughness:.62}),
  wood:new THREE.MeshStandardMaterial({color:0x9d7754,roughness:.77}),
  glass:new THREE.MeshStandardMaterial({color:0x9fc9d6,roughness:.13,metalness:.20,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}),
  gauge:new THREE.MeshStandardMaterial({color:0x232f35,roughness:.4,emissive:0x111d24,emissiveIntensity:.3})
 };
 for(const [k,b] of Object.entries(batches)){if(!b.i.length)continue;const m=new THREE.Mesh(b.geometry(k==='hull'||k==='stripe'),mats[k]);m.name='runabout-'+k;if(k==='glass')m.renderOrder=10;root.add(m);}
 root.userData.visualOnly=true;root.userData.triangles=root.children.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);
 return root;
}
