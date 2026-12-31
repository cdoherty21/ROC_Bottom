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
export function buildGregDepot(T,{bounds,ground,group,addSupport,disposables,colliders,roadMaterial,snowify,low}){
 const p=GREG_DEPOT,[a,b,c,d]=bounds;
 if(p.yard[0]>c||p.yard[2]<a||p.yard[1]>d||p.yard[3]<b)return;
 const owns=(x,y)=>x>=a&&x<c&&y>=b&&y<d;
 const bags=new Map(),mat=(color)=>{let m=bags.get(color);if(!m){m={boxes:[],cyl:[],material:new T.MeshStandardMaterial({color,roughness:.87})};bags.set(color,m);disposables.push(m.material);}return m;};
 const box=(x,y,z,w,h,l,color,rot=0)=>mat(color).boxes.push([x,y,z,w,h,l,rot]);
 const cylinder=(x,y,z,w,h,l,color)=>mat(color).cyl.push([x,y,z,w,h,l,0]);
 const slab=(x,y,w,l,h)=>{const r=rect(x,y,w,l),base=ground(x,y);colliders.push({f:{id:'greg-depot',kind:'building',tags:{}},rings:[r],box:[x-w/2,y-l/2,x+w/2,y+l/2],base:base-.1,top:base+h});};
 // A terrain-following pavement surface, clipped per regular streaming tile.
 // Grid follows rendered height and is registered as genuine walk/drive support.
 for(const r of [p.yard,p.drive]){
 const x0=Math.max(a,r[0]),y0=Math.max(b,r[1]),x1=Math.min(c,r[2]),y1=Math.min(d,r[3]);
 if(x1<=x0||y1<=y0)continue;
 const P=[],U=[],n=Math.ceil((x1-x0)/2),m=Math.ceil((y1-y0)/2);
 const v=(x,y)=>{P.push(x,ground(x,y)+.18,-y);U.push(x/4,y/4);};
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
 const X=x0+(x1-x0)*i/n,Y=y0+(y1-y0)*j/m,X1=x0+(x1-x0)*(i+1)/n,Y1=y0+(y1-y0)*(j+1)/m;
 v(X,Y);v(X1,Y);v(X1,Y1);v(X,Y);v(X1,Y1);v(X,Y1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.computeVertexNormals();
 const m0=new T.Mesh(g,roadMaterial);m0.name='greg-depot-pavement';m0.receiveShadow=true;group.add(m0);disposables.push(g);addSupport(m0,'parking');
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
 // Original robust fleet geometry assembled into material/shape batches. Each
 // cab, blade, beacon, chassis, tyres and dump box is distinguishable at street level.
 for(const [i,[x,y]] of p.rigs.entries())if(owns(x,y)){
 const z=g0(x,y),paint=i%2?0xc48c28:0xd0d2ce;
 box(x,y,z+.68,2.36,.48,5.65,0x383a38);
 box(x,y+1.1,z+1.58,2.17,1.65,2.25,paint);
 box(x,y+2.18,z+1.91,1.82,.72,.12,0x263c47);
 box(x,y+.68,z+1.92,1.82,.66,.12,0x263c47);
 for(const dx of [-1.1,1.1])box(x+dx,y+1.2,z+1.9,.055,.65,1.16,0x344e5a);
 box(x,y-1.32,z+1.25,2.15,1.12,2.9,0x79868c);
 for(let k=0;k<5;k++)for(const dx of [-1.09,1.09])box(x+dx,y-2.5+k*.53,z+1.25,.085,.94,.12,0x444d51);
 box(x,y-1.32,z+1.86,2,.11,2.72,0x99998c);
 box(x,y+2.4,z+.88,2.12,.43,.16,0x343a3e);
 for(const dx of [-.74,.74])box(x+dx,y+2.5,z+1.08,.42,.15,.07,0xe1e4db);
 box(x,y+1.1,z+2.53,.85,.18,.22,0xfab42b);
 for(const yy of [-1.83,1.72])for(const dx of [-1.05,1.05]){cylinder(x+dx,y+yy,z+.49,.43,1.02,1.02,0x24282a);cylinder(x+1.22*Math.sign(dx),y+yy,z+.49,.08,.51,.51,0x9da5a6);}
 // Broad curved plow face represented by 3 overlapping steel sections.
 box(x,y+3.05,z+.45,2.9,.14,.19,0x40474a);
 for(let k=0;k<3;k++)box(x,y+3.08+k*.11,z+.53+k*.24,2.9,.28,.14,0xe0a526);
 box(x,y+2.82,z+.65,.18,.64,.8,0x40474a);
 slab(x,y+.25,2.95,6.5,2.8);
 }
 for(const [x,y] of p.bins)if(owns(x,y)){
 const z=g0(x,y);box(x,y-2.7,z+1.15,10,2.3,.45,0xa9a098);
 for(const dx of [-4.75,4.75])box(x+dx,y,z+1.15,.46,2.3,5.8,0xa9a098);
 box(x,y-.2,z+.49,8.8,.98,4.6,0xbbb6a4);slab(x,y,10,5.8,2.4);
 }
 for(const [x,y] of p.attachments)if(owns(x,y)){const z=g0(x,y);for(let i=0;i<3;i++)box(x,y+i*.12,z+.25+i*.2,3.8,.25,.12,0xe0a526);box(x,y-.5,z+.32,.72,.3,.85,0x373d40);slab(x,y,4,.85,1);}
 for(let x=11254;x<=11306;x+=8)if(owns(x,-5363))for(let i=0;i<2;i++)box(x,-5363-i*7,g0(x,-5363-i*7)+.025,.1,.035,5.8,0xd8d1ae);
 // Capped batches by material and solid type, not hundreds of meshes.
 for(const {material,boxes,cyl} of bags.values())for(const [items,geometry] of [[boxes,new T.BoxGeometry(1,1,1)],[cyl,new T.CylinderGeometry(.5,.5,1,16).rotateZ(Math.PI/2)]]){
 if(!items.length){geometry.dispose();continue;}const mesh=new T.InstancedMesh(geometry,material,items.length),matrix=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
 for(const [i,[x,y,z,w,h,l,rot]] of items.entries()){matrix.compose(new T.Vector3(x,z,-y),q.setFromAxisAngle(up,rot),new T.Vector3(w,h,l));mesh.setMatrixAt(i,matrix);}
 mesh.name='greg-depot-detail';mesh.castShadow=!low;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);disposables.push(geometry);
 }
}
