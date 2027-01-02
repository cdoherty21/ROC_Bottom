// Original orange-and-white domestic shorthair, built in metre-scale and
// animated by the existing companion controller. No external photo textures.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const UP=V(0,1,0),TAU=Math.PI*2;
const color=new THREE.Color(),GINGER=new THREE.Color(0xc67a3b),GOLD=new THREE.Color(0xe3a061),TABBY=new THREE.Color(0x8d4e27),WHITE=new THREE.Color(0xf1ede1);
function rgbaNoise(){
 const s=64,data=new Uint8Array(s*s*4);let seed=13279;
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){seed=(seed*1664525+1013904223)>>>0;const i=(y*s+x)*4;
  const strand=Math.sin(x*4.7+Math.sin(y*.31)*.9)*9;const c=clamp(128+strand+(seed>>>24)/4-30,0,255);data.set([c,c,c,255],i);}
 const tex=new THREE.DataTexture(data,s,s,THREE.RGBAFormat);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(3,3);
 tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
function paint(g,fn){const p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const v=fn(p.getX(i),p.getY(i),p.getZ(i));c.push(v.r,v.g,v.b);}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2));return g;}
function furColor(x,y,z,kind='body'){
 const ax=Math.abs(x);let white=0,stripe=0;
 if(kind==='body'){
  const bib=smooth(.07,.21,z)*(1-smooth(.22,.32,y));white=Math.max(bib,1-smooth(.15,.215,y));
  stripe=(.5+.5*Math.sin(z*79+1.8*Math.sin(y*22)+.65*Math.sin(x*44)))*smooth(.035,.083,ax);
  stripe=Math.max(smooth(.06,.94,stripe),.50*(1-smooth(.015,.065,ax))*smooth(.27,.37,y));
 } else if(kind==='head'){
  white=Math.max(smooth(.035,.074,z)*(1-smooth(-.019,.012,y)),.88*smooth(.006,.026,z)*(1-smooth(-.063,-.040,y)));
  const flank=smooth(.035,.062,ax)*smooth(-.02,.035,y);stripe=smooth(.62,.94,.5+.5*Math.sin(y*125+z*37+ax*23))*flank;
  const forehead=smooth(.024,.067,y)*smooth(.00,.050,z);stripe=Math.max(stripe,smooth(.68,.94,.5+.5*Math.cos(x*112+2.6*Math.abs(z)))*forehead);
 } else if(kind==='upper'){
  stripe=smooth(.55,.94,.5+.5*Math.sin(y*18+z*14))*.72;
 } else if(kind==='leg'){
  white=1-smooth(-.26,.03,y);stripe=smooth(.55,.94,.5+.5*Math.sin(y*18+z*14))*.65;
 } else if(kind==='tail'){stripe=smooth(.5,.93,.5+.5*Math.cos(z*80));}
 const shade=.97+.055*Math.sin(87*x+32*y+67*z)+.027*Math.sin(197*x-133*y+93*z);
 return color.copy(GINGER).lerp(GOLD,.30+.27*Math.sin(y*13)).lerp(TABBY,clamp(stripe*.70,0,.75)).lerp(WHITE,clamp(white,0,1)).multiplyScalar(shade).clone();
}
// Profile rings are sampled smoothly: the spine, shoulders and haunches form
// one continuous surface instead of overlapping toy spheres.
function loft(points,n,m,fn){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>V(p[0],p[1],p[2])),false,'centripetal');
 const width=new THREE.CatmullRomCurve3(points.map(p=>V(p[0],p[3],0)),false,'centripetal');
 const p=[],uv=[],idx=[];
 for(let i=0;i<=n;i++){const t=i/n,a=curve.getPoint(t),b=width.getPoint(t),rx=Math.max(.001,a.z),ry=Math.max(.001,b.y);
  for(let j=0;j<=m;j++){const q=j/m*TAU;p.push(rx*Math.sin(q),a.y+ry*Math.cos(q),a.x);uv.push(j/m,t);}}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){let a=i*(m+1)+j,b=a+m+1;idx.push(a,b,a+1,b,b+1,a+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return paint(g,fn);
}
function ellipsoid(x,y,z,sx,sy,sz,c,r=12,h=8){const g=new THREE.SphereGeometry(1,r,h);g.scale(sx,sy,sz);g.translate(x,y,z);return paint(g,typeof c==='function'?c:()=>new THREE.Color(c));}
function mergeGeometries(list){
 const n=list.reduce((a,g)=>a+g.attributes.position.count,0),ic=list.reduce((a,g)=>a+(g.index?.count??g.attributes.position.count),0),idx=new Uint16Array(ic),o=new THREE.BufferGeometry();
 for(const [name,size]of [['position',3],['normal',3],['uv',2],['color',3]]){const a=new Float32Array(n*size);let off=0;for(const g of list){a.set(g.attributes[name].array,off);off+=g.attributes[name].array.length;}o.setAttribute(name,new THREE.BufferAttribute(a,size));}
 let vo=0,io=0;for(const g of list){const a=g.index?.array??Array.from({length:g.attributes.position.count},(_,i)=>i);for(const i of a)idx[io++]=i+vo;vo+=g.attributes.position.count;}o.setIndex(new THREE.BufferAttribute(idx,1));list.forEach(g=>g.dispose());return o;
}
function mkMesh(parent,geo,material,shadow=true){const m=new THREE.Mesh(geo,material);m.castShadow=shadow;parent.add(m);return m;}
function earGeo(side){
 const points=[[-.037,0,0],[.025,-.007,-.009],[.026,.026,-.009],[.003,.086,-.015],[-.019,.060,-.013],[-.032,.021,.001]];
 const p=[],idx=[],col=[];const orange=new THREE.Color(0xc38148),inside=new THREE.Color(0xd7a18c);
 for(const v of points){p.push(v[0]*side,v[1],v[2]);col.push(orange.r,orange.g,orange.b);}
 const tip=points.length;p.push(-.004*side,.035,-.018);col.push(orange.r,orange.g,orange.b);
 for(let i=0;i<points.length;i++)idx.push(i,(i+1)%points.length,tip);
 // Inset pinna, closed back; a real cup with softly rounded outer rim.
 for(let i=0;i<points.length;i++){const v=points[i];p.push((v[0]*.73-.003)*side,v[1]*.73+.009,v[2]+.007);col.push(inside.r,inside.g,inside.b);}
 const centre=p.length/3;p.push(-.003*side,.025,-.001);col.push(.68,.37,.30);
 for(let i=0;i<points.length;i++){const a=tip+1+i,b=tip+1+(i+1)%points.length;idx.push(a,b,centre);idx.push(i,a,b,i,b,(i+1)%points.length);}
 if(side<0)for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function noseGeo(){
 const p=[-.016,.006,.0,.016,.006,0,0,-.012,.004,0,.006,.005,-.010,-.001,.004,.010,-.001,.004];
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));g.setIndex([0,3,4,3,5,4,3,1,5,4,5,2,0,4,2,5,1,2]);g.computeVertexNormals();g.translate(0,-.020,.105);return paint(g,()=>new THREE.Color(0xc78f87));
}
function makeTail(body,material){
 const n=12,m=8,idx=[],uv=[],colors=[],p=new Float32Array((n+1)*(m+1)*3);
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){uv.push(j/m,i/n);const c=furColor(0,0,i/n*.38,'tail');if(i===n)c.lerp(TABBY,.5);colors.push(c.r,c.g,c.b);}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;idx.push(a,b,a+1,b,b+1,a+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const mesh=mkMesh(body,g,material,false);mesh.frustumCulled=false;return{mesh,n,m,points:Array.from({length:n+1},()=>V()),tangent:V(),normal:V(),binormal:V()};
}
function tailPose(tail,t,mode,speed){
 const {points,n,m,mesh,tangent,normal,binormal}=tail,tailBase=V(0,.273,-.244);
 points[0].copy(tailBase);
 const walk=mode==='walk'||mode==='trot'||mode==='sprint',sit=mode==='sit'||mode==='lick'||mode==='pet';
 for(let i=1;i<=n;i++){
  const f=i/n,v=walk?Math.sin(t*4.2-f*3)*.20:Math.sin(t*1.5-f*2.5)*.20,
    // raised when relaxed, out behind in a run, curling down at the end
    y=sit?.55+.52*Math.sin(f*Math.PI):walk?.24+.28*Math.sin(f*2.4):.65+.36*Math.sin(f*3.2);
  const a=V(v*(.6+.6*f),y-.55*smooth(.72,1,f),-1+.56*smooth(.35,1,f)).normalize();
  points[i].copy(points[i-1]).addScaledVector(a,.0305);
 }
 const p=mesh.geometry.attributes.position;
 for(let i=0;i<=n;i++){
  tangent.copy(points[Math.min(n,i+1)]).sub(points[Math.max(0,i-1)]).normalize();normal.crossVectors(tangent,V(1,0,0)).normalize();if(normal.lengthSq()<.01)normal.set(0,1,0);binormal.crossVectors(tangent,normal).normalize();
  const r=.024*(1-.68*i/n);
  for(let j=0;j<=m;j++){let a=j/m*TAU,q=points[i].clone().addScaledVector(normal,Math.cos(a)*r).addScaledVector(binormal,Math.sin(a)*r);p.setXYZ(i*(m+1)+j,q.x,q.y,q.z);}
 }p.needsUpdate=true;mesh.geometry.computeVertexNormals();
}
export function ringoModel(){
 const furMap=rgbaNoise(),fur=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,bumpMap:furMap,bumpScale:.0007,side:THREE.DoubleSide});
 const skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,side:THREE.DoubleSide});
 const eyeRim=new THREE.MeshStandardMaterial({color:0x493b2b,roughness:.42}),iris=new THREE.MeshStandardMaterial({color:0xa6ae49,roughness:.24,metalness:0});
 const pupil=new THREE.MeshStandardMaterial({color:0x13120d,roughness:.16});const root=new THREE.Group(),body=new THREE.Group();root.name='ringo-cat';root.add(body);
 const profile=[[-.276,.258,.003,.004],[-.247,.255,.070,.093],[-.18,.26,.103,.107],[-.06,.267,.091,.095],[.06,.272,.095,.111],[.16,.279,.106,.117],[.22,.304,.073,.091],[.285,.335,.05,.065],[.33,.335,.008,.012]];
 mkMesh(body,loft(profile,28,22,(x,y,z)=>furColor(x,y,z,'body')),fur);
 const head=new THREE.Group();head.position.set(0,.363,.275);body.add(head);
 const headProfile=[[-.083,.002,.002,.003],[-.07,.005,.050,.052],[-.025,.005,.085,.076],[.027,.001,.083,.072],[.062,-.009,.065,.049],[.085,-.025,.037,.027],[.103,-.022,.017,.013],[.108,-.025,.002,.002]];
 const headGeo=loft(headProfile,24,22,(x,y,z)=>furColor(x,y,z,'head'));
 const pads=[ellipsoid(-.025,-.029,.076,.035,.022,.032,0xf2ebdb),ellipsoid(.025,-.029,.076,.035,.022,.032,0xf2ebdb),ellipsoid(0,-.048,.061,.041,.022,.039,0xece7da)];
 mkMesh(head,mergeGeometries([headGeo,...pads]),fur);
 mkMesh(head,noseGeo(),skin,false);
 const ears=[],eyes=[];
 for(const s of [-1,1]){
  const ear=new THREE.Group();ear.position.set(s*.052,.046,-.027);ear.rotation.z=-s*.10;ear.rotation.y=s*.22;head.add(ear);mkMesh(ear,earGeo(s),skin);ears.push(ear);
  const e=new THREE.Group();e.position.set(s*.048,.020,.057);e.rotation.y=s*.52;e.rotation.z=-s*.13;head.add(e);
  const ball=new THREE.SphereGeometry(1,14,9);let o=mkMesh(e,ball,eyeRim,false);o.scale.set(.022,.016,.009);
  o=mkMesh(e,ball,iris,false);o.position.z=.003;o.scale.set(.018,.013,.006);
  o=mkMesh(e,ball,pupil,false);o.position.z=.008;o.scale.set(.0035,.012,.0018);eyes.push(e);
 }
 const wh=[];for(const s of [-1,1])for(let k=0;k<5;k++){
  const a=V(s*(.041+.002*(k%2)),-.024-.0045*k,.099-.003*k),b=V(s*(.084+.005*(k%2)),-.021-.006*k,.116-.004*k),c=V(s*.125,-.019-.008*k,.100-.006*k);
  wh.push(...a.toArray(),...b.toArray(),...b.toArray(),...c.toArray());
 }
 const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wh,3));head.add(new THREE.LineSegments(wg,new THREE.LineBasicMaterial({color:0xe3dcc8,transparent:true,opacity:.59})));
 // Each joint has a separate tapered anatomy mesh and a true planted paw.
 const legGeo=loft([[-.5,0,.019,.019],[-.40,0,.027,.027],[0,0,.034,.035],[.48,0,.028,.028],[.5,0,.009,.009]],10,12,(x,y,z)=>furColor(x,-z,y,'upper'));legGeo.rotateX(-Math.PI/2);
 const lowerGeo=loft([[-.5,0,.022,.022],[-.22,0,.026,.023],[.25,0,.018,.017],[.5,0,.013,.013]],10,12,(x,y,z)=>furColor(x,-z,y,'leg'));lowerGeo.rotateX(-Math.PI/2);
 const pawGeo=mergeGeometries([ellipsoid(0,.003,.011,.031,.025,.044,0xede6d8),ellipsoid(-.018,-.001,.031,.016,.018,.022,0xf5eee0),ellipsoid(0,-.001,.033,.017,.018,.022,0xf5eee0),ellipsoid(.018,-.001,.031,.016,.018,.022,0xf5eee0)]);
 const legs=[];for(const [i,[x,z]]of [[-.067,.167],[.067,.167],[-.078,-.175],[.078,-.175]].entries()){
  legs.push({i,x,z,hip:V(x,i<2?.261:.257,z),upper:mkMesh(body,legGeo,fur),lower:mkMesh(body,lowerGeo,fur),paw:mkMesh(body,pawGeo,fur)});
 }
 const tail=makeTail(body,fur);root.userData={body,head,legs,tail,ears,eyes,t:0,phase:0,pose:'idle',lastPaws:[],visStats:null};
 animateRingo(root,'idle',0,0);return root;
}
function bonePart(mesh,a,b){const d=b.clone().sub(a);mesh.position.copy(a).addScaledVector(d,.5);mesh.quaternion.setFromUnitVectors(UP,d.clone().normalize());mesh.scale.set(1,d.length(),1);}
function knee(hip,foot,front){
 const d=foot.clone().sub(hip),len=d.length(),mid=hip.clone().addScaledVector(d,.5),a=front?.140:.145;
 const bend=Math.sqrt(Math.max(.00001,a*a-Math.min(len*.5,a-.00001)**2));
 const n=V(0,-d.z,d.y).normalize();if((front?n.z<0:n.z>0)===false)n.negate();
 return mid.addScaledVector(n,bend);
}
export function animateRingo(model,anim,speed,dt,opts={}){
 const u=model.userData;if(!u.legs)return;const {body,head,legs,tail,ears,eyes}=u;dt=clamp(dt||0,0,.1);u.t+=dt;let t=u.t;
 const walking=['walk','trot','sprint'].includes(anim),sit=['sit','lick','pet','loiter'].includes(anim),crouch=anim==='crouch',air=['pounce','scratch','land'].includes(anim),stride=speed>5.5?.72:speed>2.5?.48:.32;
 if(walking)u.phase=(u.phase+speed*dt/stride)%1;
 const wantPitch=crouch?.10:anim==='pounce'?-.40:anim==='scratch'?-.80:anim==='land'?.22:sit?-.30:0;
 const wantY=crouch?-.071:sit?-.033:walking?.012*Math.cos(u.phase*TAU):0,s=1-Math.exp(-12*dt);
 body.rotation.x=mix(body.rotation.x,wantPitch,dt?s:1);body.position.y=mix(body.position.y,wantY,dt?s:1);body.updateMatrix();const inv=body.matrix.clone().invert();
 u.lastPaws=[];
 for(const l of legs){
  const i=l.i,phase=(u.phase+([0,.5,.5,0][i]))%1,front=i<2;let z=l.z,y=.025;
  if(walking){const stance=.60;z+=phase<stance?mix(stride*.42,-stride*.42,phase/stance):mix(-stride*.42,stride*.42,(phase-stance)/(1-stance));if(phase>=stance)y+=Math.sin((phase-stance)/(1-stance)*Math.PI)*(speed>3?.065:.042);}
  if(sit&&!front)z+=.095;
  if(crouch)z+=front?.035:-.045;
  if(anim==='lick'&&i===1){y=.20+.025*Math.sin(t*8);z=.265;}
  if(anim==='swat'&&i===0){y=.18+.040*Math.sin(t*16);z=.32;}
  if(anim==='pounce'){y=front?.16:.08;z+=front?.16:-.12;}
  if(anim==='scratch'){y=front?.23+.045*Math.sin(t*18+i*Math.PI):.03;z+=front?.16:-.07;}
  if(anim==='land'){y=front?.045:.04;z+=front?.10:-.055;}
  if(!air&&!(anim==='lick'&&i===1)&&!(anim==='swat'&&i===0)&&typeof opts.ground==='function'){
   const c=Math.cos(model.rotation.y),s=Math.sin(model.rotation.y),x=model.position.x+l.x*c+z*s,wy=-(model.position.z-l.x*s+z*c);
   const floor=opts.ground(x,wy);if(Number.isFinite(floor))y+=clamp(floor-model.position.y,-.10,.10);
  }
  const f=V(l.x,y,z).applyMatrix4(inv),hip=l.hip,k=knee(hip,f,front);bonePart(l.upper,hip,k);bonePart(l.lower,k,f);
  l.paw.position.copy(f);l.paw.rotation.x=-body.rotation.x+(air?.25:0);u.lastPaws.push(V(l.x,y-.025,z));
 }
 head.rotation.x=anim==='lick'?.32+.07*Math.sin(t*8):anim==='pet'?-.09:anim==='scratch'?.20:walking?-.04:sit?.12:Math.sin(t*.8)*.045;
 head.rotation.y=anim==='lick'?.24:walking||air?0:Math.sin(t*.43)*.24;
 for(const [i,e] of ears.entries())e.rotation.y=(i?1:-1)*(.22+.13*Math.sin(t*1.7+i*1.7));
 const blink=(t+2.3)%6.7,blinkScale=blink<.18?Math.max(.055,Math.abs(Math.cos(blink/.18*Math.PI))):1;for(const e of eyes)e.scale.y=blinkScale;
 tailPose(tail,t,anim,speed);u.pose=anim;
}
