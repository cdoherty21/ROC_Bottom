// Streets use east/north. Inside, x runs across the hall and y runs away from Main.
// See docs/INTERIOR_PROGRESS.md for sources and where the fit is approximate.
export function mercantileDoor() {
  const angle=Math.atan2(530.48-507.279,-734.126+826.967);
  const nx=Math.sin(angle), ny=-Math.cos(angle);
  return {px:-826.967-11.05*ny,py:507.279+11.05*nx,nx,ny,
    s:{id:'sibley',width:32,depth:40,parts:[]}};
}

export function furnishSibley(T,scene,s) {
  s.parts=[];
  const brass=0xc58a48, black=0x252628, walnut=0x865130, cream=0xf7ebd6, teal=0x136d69;
  const box=new T.BoxGeometry(), drum=new T.CylinderGeometry(.5,.5,1,32);
  const ball=new T.SphereGeometry(.5,16,10), batches=new Map(), pose=new T.Object3D();
  function part(shape,x,y,h,w,d,z,color,angle=0,lit=false) {
    const key=shape.id+':'+lit;
    if(!batches.has(key)) batches.set(key,{shape,lit,rows:[]});
    pose.position.set(x,h,-y); pose.scale.set(w,z,d); pose.rotation.y=angle; pose.updateMatrix();
    batches.get(key).rows.push([pose.matrix.clone(),color]);
  }
  const B=(...a)=>part(box,...a), C=(...a)=>part(drum,...a);
  const solid=(x,y,w,d)=>s.parts.push(['solid',x-w/2,y-d/2,x+w/2,y+d/2]);
  function panel(x,y,h,w,z,angle,paint) {
    const c=document.createElement('canvas'); c.width=1024;c.height=Math.round(1024*z/w);
    paint(c.getContext('2d'),c.width,c.height);
    const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace;
    const face=new T.Mesh(new T.PlaneGeometry(w,z),new T.MeshBasicMaterial({map,toneMapped:false}));
    face.position.set(x,h,-y);face.rotation.y=angle;scene.add(face);return face;
  }
  function sign(x,y,h,w,name,angle=0) {
    panel(x,y,h,w,.84,angle,(g,W,H)=>{
      g.fillStyle='#143530';g.fillRect(0,0,W,H);g.strokeStyle='#c6995c';g.lineWidth=4;
      g.strokeRect(8,8,W-16,H-16);g.fillStyle='#fff0ca';g.font='bold '+H*.47+'px Georgia';
      g.textAlign='center';g.fillText(name,W/2,H*.66,W-56);
    });
  }
  scene.background=new T.Color(0xfff3da);
  scene.add(new T.HemisphereLight(0xfff5ec,0xffdfc1,1.53));
  const sun=new T.DirectionalLight(0xfff4de,1.35);sun.position.set(4,12,6);scene.add(sun);
  for(const y of [7,20,32]) {
    const lamp=new T.PointLight(0xffdfae,42,19);lamp.position.set(16,5,-y);scene.add(lamp);
  }
  // Pale stone, brass inlays and a narrower, double-height clock court.
  for(let x=0;x<32;x++) for(let y=0;y<40;y++)
    B(x+.5,y+.5,-.05,.995,.995,.1,[0xdfd5c7,0xe6ded2,0xded6c9][(x*17+y*11+x*y)%3]);
  for(const x of [12,20]) B(x,20,.004,.045,40,.008,brass);
  for(const side of [-1,1]) {
    const x=16+side*12;
    B(16+side*16,13,3,.3,26,6,cream);
    B(x,33,6,8,14,12,cream);solid(x,33,8,14);
    B(16+side*10.95,20,5.7,10.18,40,.5,cream);
    for(let j=0;j<2;j++) {
      const a=16+side*6.1,h=6+j*3.4;
      B(a,28,h+1.5,.15,24,3.2,0x577073);
      for(let i=16;i<=40;i+=2) B(a-side*.12,i,h+1.5,.1,.07,3.2,black);
      B(a-side*.2,28,h,.4,24,.55,cream);
      B(a-side*.27,28,h+.36,.15,24,.08,brass);
    }
    for(const y of [5,12,19,26,33,39]) {
      const a=16+side*5.7,H=y<16?5.5:13;
      C(a,y,H/2,.67,.67,H,cream);solid(a,y,.67,.67);
      for(const h of [.16,5.23,H-.24]) C(a,y,h,.85,.85,.22,brass);
    }
  }
  B(16,8,5.7,12,16,.5,cream);B(16,16,9,12,.25,7,0x596b6f);
  B(16,40,6.5,16,.25,13,cream);B(16,28,13,12,24,.18,0xfffcf1,0,true);
  for(let j=16;j<=40;j+=2) B(16,j,12.8,12,.1,.25,black);
  for(let j=10;j<=22;j+=2) B(j,28,12.8,.1,24,.25,black);
  for(let i=0;i<32;i+=2) {
    B(i+1,0,2.7,2,.15,5.5,0x638289);B(i,.12,2.7,.1,.1,5.5,black);
    B(i+1,.12,2.8,2,.1,.1,black);
  }
  sign(16,.23,3.4,5,'EAST MAIN   ·   EXIT',Math.PI);
  sign(16,15.82,4.97,9,'T H E   M E R C A N T I L E');
  sign(16,39.8,3.2,6,'S I B L E Y   S Q U A R E');
  for(const x of [12,14,16,18,20]) {
    B(x,39.74,1.25,1.85,.1,2.5,0x304949);B(x,39.65,1.22,.07,.1,2.44,brass);
  }
  // Walnut worktops and teal fluted counter fronts.
  for(const side of [-1,1]) for(const y of [7,19]) {
    const x=16+side*12;
    solid(x,y,7,9);
    B(x,y,.55,7,9,1.1,teal);B(x,y,1.13,7.2,9.2,.12,walnut);
    for(let i=-4.4;i<4.5;i+=.25) B(x-side*3.51,y+i,.56,.06,.045,.94,0x104942);
    for(const h of [1.25,3.75]) B(x-side*3.3,y,h,.09,9,.09,brass);
    for(const i of [-4,0,4]) B(x-side*3.3,y+i,2.48,.075,.075,2.6,black);
    for(let i=-4;i<=4;i++) {
      B(x-side*2.6,y+i,1.38,.3,.3,.38,black);
      C(x-side*3,y+i,1.29,.22,.22,.2,cream);
    }
    sign(x-side*3.38,y,3.19,6,side<0&&y===7?'THE DUKE':'MERCANTILE   /   MAIN',-side*Math.PI/2);
  }
  function table(x,y,long=false) {
    const d=long?5:1.1;
    solid(x,y,2.32,d);
    C(x,y,.012,2.85,d+.63,.012,0xc4b6a2);
    (long?B:C)(x,y,.78,1.15,d,.1,long?walnut:cream);
    for(let j=long?-2:0;j<=d/2;j++) {
      C(x,y+j,.36,.12,.12,.72,black);C(x,y+j,.05,.55,.55,.06,black);
      for(const a of [-1,1]) {
        const u=x+a*.93;
        B(u,y+j,.46,.46,.48,.08,walnut);B(u+a*.21,y+j,.76,.06,.46,.54,black);
        for(const b of [-.18,.18]) for(const c of [-.18,.18]) B(u+b,y+j+c,.23,.035,.035,.46,black);
      }
    }
  }
  for(const x of [12.9,19.1]) for(const y of [5,10,16,23,31,36]) table(x,y,y===16||y===31);
  for(const x of [9,12.9,19.1,23]) for(let y=3;y<26;y+=4) {
    const h=y>=16&&x>10&&x<22?13:5.5;
    C(x,y,(3.65+h)/2,.035,.035,h-3.65,black);
    C(x,y,3.68,.29,.29,.21,brass);part(ball,x,y,3.37,.54,.54,.54,0xffebbf,0,true);
  }
  // Recessed-looking perimeter bays and planting at the court corners.
  for(const side of [-1,1]) {
    for(const y of [28.5,33,37.5]) {
      const x=16+side*7.96;
      B(x,y,2.15,.18,4.25,4.3,0x294044);
      for(const j of [-2,-1,0,1,2]) B(x-side*.12,y+j,2.15,.12,.06,4.3,brass);
      for(const h of [.22,3.2,4.3]) B(x-side*.18,y,h,.16,4.28,.12,black);
      B(x-side*.23,y,4.59,.58,4.28,.16,walnut);
    }
    for(const y of [3,7,11,15,19,23]) {
      const x=16+side*15.79;
      B(x,y,2.55,.22,3.75,3.6,0x39332c);
      for(const h of [1.7,2.52,3.34]) {
        B(x-side*.16,y,h,.34,3.72,.09,walnut);
        for(let i=-5;i<=5;i++) {
          const z=.28+.08*((i+6+y)%4);
          C(x-side*.18,y+i*.31,h+z/2,.16,.16,z,[teal,brass,cream][(i+6+y)%3]);
        }
      }
    }
    for(const y of [2,13,25,38]) {
      const x=16+side*5;
      solid(x,y,1,1); C(x,y,.41,1,1,.82,0x354340);C(x,y,.8,1.04,1.04,.06,brass);
      for(let i=0;i<15;i++){
        const a=i*2.4,r=.14+.031*i;
        part(ball,x+r*Math.cos(a),y+r*Math.sin(a),1.47-r,.43,.32,1.25-r,[0x426946,0x739348,0x264d37][i%3],a);
      }
    }
  }
  for(let x=10;x<=22;x+=1.5) {
    B(x,8,5.42,.085,16,.14,walnut);
    B(x,39.84,7.6,.1,.14,7.3,brass);
  }
  for(const h of [4,7.6,11.2])B(16,39.76,h,15.8,.32,.16,walnut);
  // Four faces share a hand-painted dial. Hands follow local time in Rochester.
  const dial=panel(16,25.87,6.25,2.18,2.18,0,(g,W)=>{
    g.translate(W/2,W/2);g.fillStyle='#ab7138';g.fillRect(-512,-512,W,W);
    g.fillStyle='#fff6db';g.beginPath();g.arc(0,0,477,0,7);g.fill();g.fillStyle='#221c18';
    g.textAlign='center';g.font='bold 88px Georgia';
    for(let i=0;i<60;i++) {
      g.fillRect(-5,-462,10,i%5?18:37);
      if(i%5===0)g.fillText(String(i/5||12),0,-334);
      g.rotate(Math.PI/30);
    }
    g.font='36px Georgia';g.fillText('S I B L E Y',0,-154);
  });
  C(16,27,10,.14,.14,6,brass);B(16,27,6.25,2.24,2.24,2.24,0xa6662f,Math.PI/4);
  for(const h of [5.08,7.42]) C(16,27,h,3.24,3.24,.18,brass);
  part(ball,16,27,4.86,.44,.44,.52,brass);
  const hands=[];
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2,frame=new T.Group();scene.add(frame);
    frame.position.set(16,6.25,-27);frame.rotation.y=a+Math.PI/4;
    const face=i?dial.clone():dial;frame.add(face);face.position.set(0,0,1.13);
    for(const length of [.51,.78]) {
      const pivot=new T.Group();frame.add(pivot);hands.push(pivot);
      const bar=new T.Mesh(box,new T.MeshBasicMaterial({color:black}));
      bar.scale.set(length<.6?.074:.044,length,.02);bar.position.set(0,length/2,1.15+length*.04);pivot.add(bar);
    }
  }
  for(const {shape,lit,rows} of batches.values()) {
    const mesh=new T.InstancedMesh(shape,lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial(),rows.length);
    rows.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});scene.add(mesh);
  }
  const clock=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'numeric',hourCycle:'h23',timeZone:'America/New_York'});
  let minute=-1;
  return ()=>{
    const now=Math.floor(Date.now()/60000);
    if(now===minute)return;
    minute=now;
    const [h,m]=clock.format(new Date()).split(':').map(Number);
    hands.forEach((hand,i)=>hand.rotation.z=-Math.PI*(i%2?m/30:(h+m/60)/6));
  };
}
