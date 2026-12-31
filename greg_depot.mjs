// Authored fictional depot within owner's outlined Fairport yard. Local UTM
// metres. The neighboring mapped structures, Whitney Road and CSX stay intact.
export const GREG_DEPOT=Object.freeze({
 name:"Greg’s Plow Palace", road:[11327.799,-5278.105], entrance:[11230,-5336],
 bounds:[11204,-5400,11325,-5328], warehouse:[11212,-5366,11248,-5339],
 yard:[11205,-5397,11318,-5332], drive:[11310,-5349,11325,-5338],
 rigs:[[11260,-5370],[11268,-5370],[11276,-5370],[11284,-5370],[11292,-5370],[11300,-5370]],
 bins:[[11256,-5388],[11268,-5388],[11280,-5388]], attachments:[[11254,-5380],[11264,-5380]]
});
export const contains=(r,x,y)=>x>=r[0]&&x<=r[2]&&y>=r[1]&&y<=r[3];
export const depotCleared=(x,y)=>contains(GREG_DEPOT.yard,x,y)||contains(GREG_DEPOT.drive,x,y);
export const gregDoorNear=(x,y)=>Math.hypot(x-GREG_DEPOT.entrance[0],y-GREG_DEPOT.entrance[1])<2.6;
const rect=(x,y,w,d)=>[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]];
// Original, authored weathering for the fictional lot only. Existing
// photographic asphalt grain and normal detail are still applied by pave().
// One world-aligned texture is shared across all four depot chunks.
const yardMats=new Map();
function yardWearTexture(T){
 const c=document.createElement('canvas');c.width=1024;c.height=768;const ctx=c.getContext('2d');
 const x0=GREG_DEPOT.bounds[0],x1=GREG_DEPOT.bounds[2],y0=GREG_DEPOT.bounds[1],y1=GREG_DEPOT.bounds[3];
 const X=x=>(x-x0)/(x1-x0)*c.width,Y=y=>(y1-y)/(y1-y0)*c.height;
 const sx=c.width/(x1-x0),sy=c.height/(y1-y0);
 let seed=5728;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 ctx.fillStyle='#b2b1ad';ctx.fillRect(0,0,c.width,c.height);
 // Irregular layered aggregate/repair tone, never tiled repeating wear.
 for(let i=0;i<210;i++){
  const x=r()*c.width,y=r()*c.height,rad=18+r()*100;
  const g=ctx.createRadialGradient(x,y,0,x,y,rad);
  g.addColorStop(0,i%3?'rgba(82,79,70,.085)':'rgba(242,235,218,.10)');g.addColorStop(1,'rgba(128,128,128,0)');
  ctx.fillStyle=g;ctx.fillRect(x-rad,y-rad,2*rad,2*rad);
 }
 const stain=(x,y,w,d,color)=>{ctx.save();ctx.translate(X(x),Y(y));ctx.scale(sx*w,sy*d);const g=ctx.createRadialGradient(0,0,.04,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'rgba(120,110,90,0)');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();};
 // Patch boundaries, input/output ruts and worn pavement bands.
 for(const [x,y,w,d] of [[11237,-5342,9,5],[11283,-5345,13,7],[11307,-5358,9,8],[11248,-5384,13,8]]){
  ctx.fillStyle='rgba(80,78,76,.12)';ctx.beginPath();ctx.moveTo(X(x-w/2),Y(y-d/2));ctx.lineTo(X(x+w/2),Y(y-d*.39));ctx.lineTo(X(x+w*.42),Y(y+d/2));ctx.lineTo(X(x-w*.4),Y(y+d*.48));ctx.closePath();ctx.fill();
 }
 for(const off of [-.93,.93]){
  ctx.strokeStyle='rgba(54,57,58,.13)';ctx.lineWidth=sx*.55;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(X(11317),Y(-5343+off));ctx.bezierCurveTo(X(11302),Y(-5344+off),X(11278),Y(-5344+off),X(11254),Y(-5344+off));ctx.stroke();
  ctx.beginPath();ctx.moveTo(X(11305+off),Y(-5343));ctx.bezierCurveTo(X(11300+off),Y(-5350),X(11291+off),Y(-5359),X(11291+off),Y(-5374));ctx.stroke();
  for(const [x,y] of GREG_DEPOT.rigs){
   ctx.strokeStyle='rgba(53,51,48,.11)';ctx.lineWidth=sx*.27;ctx.beginPath();ctx.moveTo(X(x+off),Y(y+4));ctx.lineTo(X(x+off),Y(y-4));ctx.stroke();
  }
 }
 for(const [x,y] of GREG_DEPOT.rigs)stain(x,y+1.7,1.1,1.6,'rgba(45,45,43,.31)');
 for(const [x,y] of GREG_DEPOT.bins){
  stain(x,y+1,6,4,'rgba(250,241,218,.40)');
  for(let i=0;i<90;i++){ctx.fillStyle=i%2?'rgba(247,243,228,.23)':'rgba(135,120,91,.20)';ctx.fillRect(X(x+(r()-.5)*9),Y(y+(r()-.5)*5),1+r()*3,1+r()*3);}
 }
 // Faded yellow parking guides remain paint, not raised obstacles.
 ctx.strokeStyle='rgba(225,200,102,.62)';ctx.lineWidth=sx*.12;ctx.setLineDash([10,3,16,2]);
 for(let x=11256;x<=11308;x+=8){ctx.beginPath();ctx.moveTo(X(x),Y(-5365));ctx.lineTo(X(x),Y(-5375));ctx.stroke();}ctx.setLineDash([]);
 for(const x of [11219.5,11238.5]){ctx.strokeStyle='rgba(235,230,206,.46)';ctx.lineWidth=sx*.13;ctx.beginPath();ctx.moveTo(X(x-3.5),Y(-5337));ctx.lineTo(X(x-3.5),Y(-5332.6));ctx.moveTo(X(x+3.5),Y(-5337));ctx.lineTo(X(x+3.5),Y(-5332.6));ctx.stroke();}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
export function buildGregDepot(T,{bounds,ground,group,addSupport,disposables,colliders,roadMaterial,snowify,low,makePlow,makeYardMaterial}){
 const p=GREG_DEPOT,[a,b,c,d]=bounds;
 if(p.yard[0]>c||p.yard[2]<a||p.yard[1]>d||p.yard[3]<b)return;
 const owns=(x,y)=>x>=a&&x<c&&y>=b&&y<d;
 if(!yardMats.has(low))yardMats.set(low,makeYardMaterial?makeYardMaterial(yardWearTexture(T)):roadMaterial);const yardMaterial=yardMats.get(low);
 const bags=new Map(),mat=(color)=>{let m=bags.get(color);if(!m){m={boxes:[],cyl:[],cones:[],spheres:[],material:new T.MeshStandardMaterial({color,roughness:.87})};if(color===0x323c44)snowify?.(m.material,.95);bags.set(color,m);disposables.push(m.material);}return m;};
 const box=(x,y,z,w,h,l,color,rot=0)=>mat(color).boxes.push([x,y,z,w,h,l,rot]);
 const cylinder=(x,y,z,w,h,l,color)=>mat(color).cyl.push([x,y,z,w,h,l,0]);
 const heap=(x,y,z,w,h,l,color)=>mat(color).cones.push([x,y,z,w,h,l,0]);
 const mound=(x,y,z,w,h,l,color)=>mat(color).spheres.push([x,y,z,w,h,l,0]);
 const slab=(x,y,w,l,h)=>{const r=rect(x,y,w,l),base=ground(x,y);colliders.push({f:{id:'greg-depot',kind:'building',tags:{}},rings:[r],box:[x-w/2,y-l/2,x+w/2,y+l/2],base:base-.1,top:base+h});};
 // A terrain-following pavement surface, clipped per regular streaming tile.
 // Grid follows rendered height and is registered as genuine walk/drive support.
 for(const r of [p.yard,p.drive]){
 const x0=Math.max(a,r[0]),y0=Math.max(b,r[1]),x1=Math.min(c,r[2]),y1=Math.min(d,r[3]);
 if(x1<=x0||y1<=y0)continue;
 const P=[],U=[],n=Math.ceil((x1-x0)/2),m=Math.ceil((y1-y0)/2);
 const v=(x,y)=>{P.push(x,ground(x,y)+.18,-y);U.push((x-p.bounds[0])/(p.bounds[2]-p.bounds[0]),(y-p.bounds[1])/(p.bounds[3]-p.bounds[1]));};
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
 const X=x0+(x1-x0)*i/n,Y=y0+(y1-y0)*j/m,X1=x0+(x1-x0)*(i+1)/n,Y1=y0+(y1-y0)*(j+1)/m;
 v(X,Y);v(X1,Y);v(X1,Y1);v(X,Y);v(X1,Y1);v(X,Y1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.computeVertexNormals();
 const m0=new T.Mesh(g,yardMaterial);m0.name='greg-depot-pavement';m0.receiveShadow=true;group.add(m0);disposables.push(g);addSupport(m0,'parking');
 }
 const g0=(x,y)=>ground(x,y)+.18;
 const [l,s,r,n]=p.warehouse,wx=(l+r)/2,wy=(s+n)/2;
 if(owns(wx,wy)){
 const samples=[l,wx,r].flatMap(x=>[s,wy,n].map(y=>ground(x,y))),base=Math.min(...samples)-.12,z=Math.max(...samples)+.18,w=r-l,len=n-s;
 box(wx,wy,(z+base)/2,w,z-base,len,0x918b7d);
 box(wx,wy,z+3,w,6,len,0x536575);colliders.push({f:{id:'greg-workshop',kind:'building',tags:{}},rings:[rect(wx,wy,w,len)],box:[l,s,r,n],base,top:z+6.35});
 box(wx,wy,z+6.15,w+.7,.38,len+.7,0x323c44);
 box(wx,wy,z+.35,w+.04,.7,len+.04,0x918b7d);
 // Ribbed standing-seam siding, roll-up corrugation, yellow protective bollards.
 for(let x=l+.3;x<r;x+=.65)for(const yy of [s-.055,n+.055])box(x,yy,z+3.35,.08,5.1,.11,0x697985);
 for(let y=s+.3;y<n;y+=.65)for(const xx of [l-.055,r+.055])box(xx,y,z+3.35,.11,5.1,.08,0x697985);
 for(const x of [11219.5,11238.5]){
 box(x,n+.18,z+2.2,6.6,4.4,.25,0x343e43);
 for(let h=.3;h<4.4;h+=.22)box(x,n+.35,z+h,6.3,.13,.07,0xa9b0b3);
 for(const dx of [-3.6,3.6])box(x+dx,n+.7,z+.65,.22,1.3,.22,0xd8a824);
 box(x,n+.28,z+4.7,1.1,.18,.4,0xdbcdb1);
 }
 box(11230,n+.21,z+1.13,1.22,2.26,.16,0x29333a);
 box(11230,n+.31,z+1.54,.78,.58,.04,0x51717b);
 const sign=document.createElement('canvas');sign.width=512;sign.height=96;const ctx=sign.getContext('2d');ctx.fillStyle='#20303b';ctx.fillRect(0,0,512,96);ctx.fillStyle='#e5bc49';ctx.font='bold 44px sans-serif';ctx.textAlign='center';ctx.fillText('GREG’S PLOW PALACE',256,55);ctx.font='16px sans-serif';ctx.fillStyle='#e3e6e7';ctx.fillText('WINTER SERVICE  •  EQUIPMENT  •  REPAIRS',256,79);
 const tex=new T.CanvasTexture(sign);tex.colorSpace=T.SRGBColorSpace;const sm=new T.MeshBasicMaterial({map:tex}),sg=new T.PlaneGeometry(8,1.5),so=new T.Mesh(sg,sm);so.rotation.y=Math.PI;so.position.set(wx,z+5.1,-n-.23);group.add(so);disposables.push(tex,sm,sg);
 for(const x of [11219,11241]){box(x,wy,z+6.5,2.1,.8,1.7,0x9a9d99);box(x,wy,z+6.95,2.2,.12,1.8,0x444a4d);}
 }
 // The existing detailed snowplow model includes real cab glass, mirrors,
 // wheel arches, tyres, amber beacons, steel dump body, curved blade and
 // push arms. Reuse shared mesh/material buffers instead of toy block trucks.
 // Each parked rig is seated on the actual rendered wheel-support grade.
 const fleetBatches=new Map();group.userData.gregRigs=[];
 for(const [i,[x,y]] of p.rigs.entries())if(owns(x,y)){
  const paint=i%2?0xcb972f:0xd8dcde,rig=makePlow(paint,i),radius=rig.userData.dims.wheelR;
  const samples=rig.userData.wheels.map(w=>({lx:w.position.x,lz:w.position.z,h:g0(x-w.position.x,y+w.position.z)}));
  const mean=(v,k)=>v.reduce((sum,o)=>sum+o[k],0)/v.length;
  const ahead=samples.filter(w=>w.lz>0),rear=samples.filter(w=>w.lz<0),left=samples.filter(w=>w.lx>0),right=samples.filter(w=>w.lx<0);
  const front=mean(ahead,'h'),back=mean(rear,'h'),sx=(mean(left,'h')-mean(right,'h'))/(mean(left,'lx')-mean(right,'lx')),sz=(front-back)/(mean(ahead,'lz')-mean(rear,'lz'));
  const z=mean(samples,'h')-sx*mean(samples,'lx')-sz*mean(samples,'lz');
  const roll=Math.atan(sx),pitch=-Math.atan(sz),q=new T.Quaternion().setFromEuler(new T.Euler(pitch,Math.PI,roll,'YXZ'));
  const world=new T.Matrix4().compose(new T.Vector3(x,z,-y),q,new T.Vector3(1,1,1));
  rig.updateMatrixWorld(true);const contacts=rig.userData.wheels.map(w=>{const v=w.position.clone();v.y-=radius;v.applyMatrix4(world);return v.y-g0(v.x,-v.z);});
  group.userData.gregRigs.push({x,y,contacts});
  rig.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;
   const key=o.geometry.uuid+'|'+o.material.uuid;
   if(!fleetBatches.has(key))fleetBatches.set(key,{geometry:o.geometry,material:o.material,matrices:[]});
   fleetBatches.get(key).matrices.push(new T.Matrix4().multiplyMatrices(world,o.matrixWorld));
  });
  const box=rect(x,y+.53,3.55,8.2),base=Math.min(front,back)-.26;
  colliders.push({f:{id:'greg-plow-rig-'+i,kind:'barrier',tags:{}},rings:[box],box:[x-1.775,y+.53-4.1,x+1.775,y+.53+4.1],base,top:Math.max(front,back)+3.2});
 }
 for(const {geometry,material,matrices} of fleetBatches.values()){
  const mesh=new T.InstancedMesh(geometry,material,matrices.length);
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=!low;mesh.name='greg-depot-fleet';group.add(mesh);
  // Car geometry and materials belong to the existing vehicle cache, not to this streamed chunk.
 }
 for(const [x,y] of p.bins)if(owns(x,y)){
 const z=g0(x,y);box(x,y-2.7,z+1.15,10,2.3,.45,0xa9a098);
 for(const dx of [-4.75,4.75])box(x+dx,y,z+1.15,.46,2.3,5.8,0xa9a098);
 mound(x-.65,y-.45,z+.08,8.5,2.6,4.9,0xb0a997);
  mound(x+2.1,y+.45,z+.14,4.4,1.55,3.25,0xc0b9a7);heap(x-1.5,y-.7,z+.72,3.5,1.35,2.6,0xc2bbac);slab(x,y,10,5.8,2.4);
 }
 for(const [x,y] of p.attachments)if(owns(x,y)){const z=g0(x,y);for(let i=0;i<3;i++)box(x,y+i*.12,z+.25+i*.2,3.8,.25,.12,0xe0a526);box(x,y-.5,z+.32,.72,.3,.85,0x373d40);slab(x,y,4,.85,1);}
 // Service inventory stays along the walls and southern perimeter, leaving
 // the central apron and both winter sweep lanes completely unobstructed.
 for(const [x,y] of [[11208,-5349],[11208,-5360],[11283,-5381],[11313,-5380]])if(owns(x,y)){
  const z=g0(x,y);for(let i=0;i<5;i++)box(x-.8+i*.4,y,z+.10,.3,.16,1.5,0x8f7657);
  for(const dy of [-.55,.55])box(x,y+dy,z+.22,2.1,.12,.2,0x615543);
  for(let i=0;i<4;i++){box(x,y+i*.11-.18,z+.40+i*.20,2.65,.23,.18,i%2?0xb37c30:0xc48f26);box(x,y-.4,z+.38+i*.2,.24,.12,.7,0x424341);}
  slab(x,y,2.9,1.65,1.2);
 }
 // Stacks of spare tyres and an outdoor service reel.
 for(const [x,y] of [[11208,-5376],[11285,-5384]])if(owns(x,y)){
  const z=g0(x,y);for(let i=0;i<4;i++){mound(x,y,z+.16+i*.25,1.05,.36,1.05,0x303333);mound(x,y,z+.19+i*.25,.56,.15,.56,0x535657);}
  slab(x,y,1.1,1.1,1.15);
 }
 // Low steel perimeter rail on the south edge only, never on public roads.
 for(let x=11208;x<=11288;x+=5)if(owns(x,-5395)){
  const y=-5395,z=g0(x,y);box(x,y,z+.87,.11,1.74,.11,0x7e8485);
  if(x<11288){const z2=g0(x+5,y);for(const h of [.25,1.46])box(x+2.5,y,(z+z2)/2+h,5.0,.075,.075,0x9a9d9c);slab(x+2.5,y,5,.16,1.55);}
 }
 for(const [x,y] of [[11208,-5390],[11315,-5378]])if(owns(x,y)){
  const z=g0(x,y);box(x,y,z+2.5,.19,5,.19,0x626b70);box(x,y,z+.44,.28,.88,.28,0xd6a530);
  box(x+.45,y,z+4.95,1,.17,.35,0x51585c);box(x+.63,y,z+4.82,.45,.09,.25,0xe6dcc6);slab(x,y,.3,.3,5);
 }
 // Capped batches by material and solid type, not hundreds of meshes.
 for(const {material,boxes,cyl,cones,spheres} of bags.values())for(const [items,geometry] of [[boxes,new T.BoxGeometry(1,1,1)],[cyl,new T.CylinderGeometry(.5,.5,1,16).rotateZ(Math.PI/2)],[cones,new T.ConeGeometry(.5,1,12)],[spheres,new T.SphereGeometry(.5,12,7)]]){
 if(!items.length){geometry.dispose();continue;}const mesh=new T.InstancedMesh(geometry,material,items.length),matrix=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
 for(const [i,[x,y,z,w,h,l,rot]] of items.entries()){matrix.compose(new T.Vector3(x,z,-y),q.setFromAxisAngle(up,rot),new T.Vector3(w,h,l));mesh.setMatrixAt(i,matrix);}
 mesh.name='greg-depot-detail';mesh.castShadow=!low;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);disposables.push(geometry);
 }
}
