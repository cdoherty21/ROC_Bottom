import {sibleyLevels} from './sibley_levels.js?v=5abae64f22';
// Streets use east/north. Inside, x runs across the hall and y runs away from Main.
// See docs/INTERIOR_PROGRESS.md for sources and where the fit is approximate.
export function mercantileDoor() {
  const angle=Math.atan2(530.48-507.279,-734.126+826.967);
  const nx=Math.sin(angle), ny=-Math.cos(angle);
  return {px:-826.967-11.05*ny,py:507.279+11.05*nx,nx,ny,
    s:{id:'sibley',width:40,depth:45.3,parts:[]}};
}

export function furnishSibley(T,scene,s,street=false,low=false) {
  s.parts=[];
  const brass=0xc58a48, black=0x252628, walnut=0x865130, cream=0xf7ebd6, teal=0x136d69;
  const box=new T.BoxGeometry(), drum=new T.CylinderGeometry(.5,.5,1,low?10:32);
  const ball=new T.SphereGeometry(.5,low?6:16,low?5:10), batches=new Map(), pose=new T.Object3D();
  function part(shape,x,y,h,w,d,z,color,angle=0,lit=false) {
    const key=shape.id+':'+lit;
    if(!batches.has(key)) batches.set(key,{shape,lit,rows:[]});
    pose.position.set(x,h,-y); pose.scale.set(w,z,d); pose.rotation.y=angle; pose.updateMatrix();
    batches.get(key).rows.push([pose.matrix.clone(),color]);
  }
  const small=new T.CylinderGeometry(.5,.5,1,low?5:12);
  const B=(...a)=>part(box,...a), C=(...a)=>part(a[3]<.36?small:drum,...a);
  const solid=(x,y,w,d)=>s.parts.push(['solid',x-w/2,y-d/2,x+w/2,y+d/2]);
  function panel(x,y,h,w,z,angle,paint) {
    const c=document.createElement('canvas'); c.width=low&&w>3?512:1024;c.height=Math.round(c.width*z/w);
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
  // Pale stone, brass inlays and a narrower, double-height clock court.
  if(low)B(16,20,-.05,32,40,.1,0xe3dacf);
  else for(let x=0;x<32;x++) for(let y=0;y<40;y++)
    B(x+.5,y+.5,-.05,.995,.995,.1,[0xdfd5c7,0xe6ded2,0xded6c9][(x*17+y*11+x*y)%3]);
  for(const x of [12,20]) B(x,20,.004,.045,40,.008,brass);
  for(const side of [-1,1]) {
    const x=16+side*12;
    B(16+side*16,13,3,.3,26,6,cream);
    if(side<0){B(x,33,6,8,14,12,cream);solid(x,33,8,14);}
    else B(x,33,8.6,8,14,6.8,cream);
    B(16+side*10.95,20,5.7,10.18,40,.5,cream);
    for(let j=0;j<4;j++) {
      const a=16+side*6.1,h=6+j*3.4;
      B(a,28,h+1.5,.15,24,3.2,0x577073);
      for(let i=16;i<=40;i+=2) B(a-side*.12,i,h+1.5,.1,.07,3.2,black);
      B(a-side*.2,28,h,.4,24,.55,cream);
      B(a-side*.27,28,h+.36,.15,24,.08,brass);
      for(let j=16;j<40;j+=low?.28:.14) B(a-side*.37,j,h+.69,.022,.022,.94,0x54493c);
      B(a-side*.37,28,h+1.13,.07,24,.07,0x5b4434);
      for(let j=17;j<40;j+=3)B(a-side*.115,j,h+2.65,.07,1.13,.26,0xfff6da,0,true);
    }
    for(const y of [7.8,13,19,26,33,39]) {
      const a=16+side*(y<16?6.9:5.7),H=y<16?5.5:19.6;
      C(a,y,H/2,.67,.67,H,cream);
      C(a,y,.66,.68,.68,1.23,0xc1beb2);
      for(let z=.11;z<1.3;z+=low?.24:.09)C(a,y,z,.69,.69,.006,0x918e84);solid(a,y,.67,.67);
      for(const h of [.11,5.25,H-.24]) C(a,y,h,.71,.71,.13,h<1?0x999a96:cream);
    }
  }
  B(16,8,5.7,12,16,.5,cream);B(16,16,12.5,12,.25,14.1,0x596b6f);
  B(16,40,12,16,.25,15.2,cream);B(16,28,19.6,12,24,.18,0xfffcf1,0,true);
  for(let j=16;j<=40;j+=2) B(16,j,19.4,12,.1,.25,black);
  for(let j=10;j<=22;j+=2) B(j,28,19.4,.1,24,.25,black);
  // The baked entrance runs from the sidewalk to the inner sliding doors.
  const doors=[];
  for(const side of [-1,1]) {
    const w=side<0?7.85:19.85;
    B(10+side*(2.15+w/2),0,2.8,w,.22,5.6,cream);
    B(10+side*1.68,0,1.23,.94,.12,2.46,0x414848);
    B(10+side*1.21,-.02,1.24,.1,.19,2.48,black);
    const leaf=new T.Group();scene.add(leaf);doors.push({leaf,side});
    const glass=new T.Mesh(box,new T.MeshBasicMaterial({color:0x87b3b5,transparent:true,opacity:.16,depthWrite:false}));
    glass.scale.set(1.2,2.42,.022);leaf.add(glass);
    const rails=new T.InstancedMesh(box,new T.MeshBasicMaterial({color:0x594737}),5);
    [[-.57,0,.06,2.42],[.57,0,.06,2.42],[0,1.17,1.2,.08],[0,-1.1,1.2,.2],[0,-.16,1.2,.09]].forEach(([x,y,w,h],i)=>{
      rails.setMatrixAt(i,new T.Matrix4().makeScale(w,h,.08).setPosition(x,y,0));
    });
    leaf.add(rails);
    leaf.position.set(10+side*.6,1.21,.06);
  }
  B(10,0,3.96,4.3,.24,3.12,0x393531);
  sign(10,.15,2.91,3.6,'EXIT    /    EAST MAIN',Math.PI);
  B(10,-2.1,-.055,4.3,4.22,.11,0xb3a899);
  for(let j=0;j<7;j++)for(let i=0;i<8;i++) {
    C(8.26+i*.495,-.48-j*.52,3.30,.09,.09,.13,black);
    part(ball,8.26+i*.495,-.48-j*.52,3.20,.115,.115,.125,0xffebb8,0,true);
  }
  // Ceramic tile strip and blue soffit from the Main Street approach.
  B(10,2.7,4.92,9,5.4,.21,0x09536a);
  for(const x of [7,10,13])for(const y of [1.3,3.8])C(x,y,4.78,.38,.38,.14,0xfff7dd,0,true);
  for(let i=0;i<8;i++)for(let j=0;j<19;j++)
    B(8.6+i*.4,.2+j*.4,.009,.282,.282,.012,(i+j)%2?0x3e4142:0x232627,Math.PI/4);
  sign(10,5.55,4.43,6.2,'T H E    M E R C A N T I L E');
  for(const x of [7.3,12.7])B(x,5.55,4.99,.025,.025,.5,black);
  // Cross-hall north of the clock and the parallel business entrance passage.
  // In hall coordinates the west facade is x=-1.05 and Main is y=-4.2.
  const bronze=0x775233, stone=0xd1bda0, ink=0x19363b, milk=0xfff2d0;
  function wall(x,y,w,d,colour=cream) {
    B(x,y,2.29,w,d,4.58,colour);
    B(x,y,.13,w+.03,d+.03,.26,bronze);
    B(x,y,3.64,w+.06,d+.06,.08,brass);
    solid(x,y,w,d);
  }
  function passage(x,y,w,d){
    B(x,y,-.055,w,d,.11,0xe3dacf);
    B(x,y,4.52,w,d,.22,cream);
  }
  passage(19.475,42.65,41.05,5.3);
  passage(36,18.65,8,42.7);
  passage(34.6,-3.45,4.3,1.5);
  // Continuous stone wainscot and bronze reveals along the business arcade.
  wall(39.9,18.65,.18,42.7,stone);
  wall(32,-1.35,.18,2.7);
  wall(32,32.95,.18,14.1);
  wall(19.5,45.2,41,.18,stone);
  wall(38.36,-2.7,3.28,.16);
  wall(32.23,-2.7,.46,.16);
  wall(-.71,44.62,.65,1.32);
  wall(-.71,40.06,.65,.24);
  wall(3.5,40,9,.2);
  wall(29.2,40,5.6,.2);
  // The opening to the art space faces the cross-hall.
  B(28,33,4.56,8,14,.18,cream);
  wall(24,33,.18,14);
  wall(28,26,8,.18);
  B(28,33,.014,7.8,13.8,.022,0xbc976f);
  for(let i=0;i<15;i++)B(24.5+i*.5,33,.026,.012,13.8,.004,walnut);
  sign(26.5,40.14,3.1,4.6,'CITY ART SPACE',Math.PI);
  sign(16,40.2,3.35,7,'THE MERCANTILE',Math.PI);
  sign(16,39.78,3.35,7,'←  CLINTON     •     LOBBY  →');
  for(const x of [12.8,19.2])B(x,40,3.93,.03,.03,.64,bronze);
  // Original geometric prints on lit gallery walls, plus a centre bench.
  const colours=[0x124853,0xce6c40,0xe2b769,0x3f5871,0x782f3c];
  for(let i=0;i<4;i++){
    const y=28+i*3.16;
    for(const side of [-1,1]){
      const x=28+side*3.81;
      B(x,y,1.85,.10,2.12,2.44,black);
      B(x-side*.055,y,1.85,.035,2.02,2.34,0xfdf5e8);
      for(let j=0;j<6;j++) {
        const h=.42+((j*17+i*23+side*5+10)%13)/9;
        B(x-side*.086,y-.7+j*.28,1+h/2,.035,.275,h,colours[(i+j+side+5)%5]);
      }
      B(x-side*.15,y,3.24,.28,1.7,.07,milk,0,true);
    }
    B(28,y,4.41,6,.08,.12,black);
    for(const x of [25,31])C(x,y,4.28,.22,.22,.22,milk,0,true);
  }
  B(28,33,.52,1,4,.15,walnut);solid(28,33,1,4);
  for(const y of [31.4,34.6])B(28,y,.24,.76,.19,.48,bronze);
  // Framed storefronts and light strips keep each end of the passage legible.
  for(const x of [32.8,38.9]){
    B(x,18.7,.007,.045,42.6,.014,brass);
    B(x,18.7,4.38,.13,42.6,.045,milk,0,true);
  }
  for(const y of [40.55,44.63]) {
    B(19.5,y,.008,40.9,.036,.016,brass);
    B(19.5,y,4.38,40.9,.11,.05,milk,0,true);
  }
  for(let i=0;i<9;i++){
    const y=.65+i*4.42;
    // Stone piers, bronze sconces and a fluted timber dado opposite the benches.
    B(32.18,y,2.2,.16,.47,4.4,stone);
    B(32.27,y,2.38,.08,.24,1.14,bronze);
    C(32.37,y,2.38,.14,.14,.83,milk,0,true);
    B(32.18,y+2.2,.61,.08,4,.94,walnut);
    B(32.23,y+2.2,1.09,.14,4,.045,brass);
    for(let j=0;j<16;j++)B(32.23,y+.33+j*.25,.61,.04,.024,.94,bronze);
    B(39.74,y,1.92,.12,3.95,3.28,ink);
    for(const j of [-1.9,0,1.9]) B(39.63,y+j,1.94,.15,.065,3.32,bronze);
    B(39.64,y,2.78,.1,3.95,.07,brass);
    for(const x of [33.5,37.6]) C(x,y,4.34,.31,.31,.1,milk,0,true);
    B(36,y,4.27,7.85,.13,.24,walnut);
    if(i%2===0){
      B(38.9,y,.49,.8,2.7,.14,walnut);solid(38.9,y,.8,2.7);
      for(const j of [-1,1]) B(38.9,y+j,.23,.65,.14,.46,black);
    }
  }
  for(const x of [3,7,11,15,19,23,27,31,35,39]){
    B(x,42.65,4.33,.08,5.2,.16,bronze);
    C(x,42.65,4.18,.46,.46,.13,milk,0,true);
    B(x,45,2,.28,.25,4,cream);
  }
  // The business bank is farther east along the cross-hall.
  B(35,44.98,1.93,7.2,.14,2.72,walnut);
  for(let j=0;j<36;j++)B(31.5+j*.2,44.89,1.93,.035,.06,2.72,brass);
  sign(35,44.81,2.17,6.7,'BUSINESS LOBBY   •   LIFTS   →');
  sign(34.6,2,3.18,4.3,'260   EAST MAIN',Math.PI);
  sign(35,37.6,3.18,5.5,'←  ATRIUM    •    LIFTS →');
  sign(5,42.4,3.18,4,'N  CLINTON   AVE',Math.PI/2);
  sign(4,40.2,3.18,5,'THE COMMISSARY',Math.PI);
  for(const [x,y] of [[34.6,2],[35,37.6],[5,42.4]])B(x,y,4,.04,.04,.84,bronze);
  panel(32.24,29.38,1.94,3.15,2.28,Math.PI/2,(g,w,h)=>{
    g.fillStyle='#112f31';g.fillRect(0,0,w,h);
    g.fillStyle='#e4bb82';g.font='48px Georgia';g.fillText('S I B L E Y    S Q U A R E',58,103);
    g.font='26px sans-serif';g.fillText('01    /    GROUND FLOOR',60,173);
    g.fillStyle='#fff4e1';g.font='43px sans-serif';
    ['Business Lobby','City Art Space','Clock Atrium','The Mercantile','N Clinton Avenue','East Main Street'].forEach((name,i)=>{
      g.fillText(name,62,275+i*76);g.fillText(i===5?'←':'→',882,275+i*76);
    });
  });
  // Doors are instanced from a common pair, each with its own proximity trigger.
  const extra=[];
  for(const [x,y,angle,label] of [[34.6,-2.7,0,'EAST MAIN'],[-.62,42.075,-Math.PI/2,'N CLINTON']]){
    const frame=new T.Group();frame.name=label;frame.position.set(x,0,-y);frame.rotation.y=angle;scene.add(frame);
    for(const {leaf,side} of doors){
      const copy=leaf.clone();copy.position.set(side*.6,1.21,0);frame.add(copy);
      extra.push({leaf:copy,side,x,y});
      const off=side*1.63;
      B(x+off*Math.cos(angle),y+off*Math.sin(angle),1.23,.86,.16,2.46,ink,angle);
    }
    B(x,y,3.38,4.18,.19,1.91,bronze,angle);
    sign(x-Math.sin(angle)*.13,y+Math.cos(angle)*.13,2.92,3.7,'EXIT   /   '+label,angle+Math.PI);
    sign(x+Math.sin(angle)*.14,y-Math.cos(angle)*.14,2.9,3.7,angle?'SIBLEY SQUARE':'BUSINESS LOBBY',angle);
  }
  // Walnut worktops and teal fluted counter fronts.
  for(const side of [-1,1]) for(const y of [7,19]) {
    const x=16+side*12;
    solid(x,y,7,9);
    const oak=y===7&&side>0;
    B(x,y,.55,7,9,1.1,oak?walnut:teal);B(x,y,1.13,7.2,9.2,.12,0x342e2a);
    for(let i=-4.4;i<4.5;i+=.25) B(x-side*3.51,y+i,.56,.06,.045,.94,oak?0xaa714a:0x104942);
    for(const h of [1.25,3.75]) B(x-side*3.3,y,h,.09,9,.09,brass);
    for(const i of [-4,0,4]) B(x-side*3.3,y+i,2.48,.075,.075,2.6,black);
    for(let i=-4;i<=4;i++) {
      B(x-side*2.6,y+i,1.38,.3,.3,.38,black);
      C(x-side*3,y+i,1.29,.22,.22,.2,cream);
    }
    if(side<0&&y===7)sign(x+3.38,y,3.19,5,'THE DUKE',Math.PI/2);
    else {
      // Black overhead service grid with globe lights and porcelain stacks.
      for(const h of [2.75,3.76])for(const dx of [1.8,3.4])B(x-side*dx,y,h,.035,9,.035,black);
      for(let i=-4;i<=4;i++){
        B(x-side*1.8,y+i,3.25,.035,.035,1.03,black);
        B(x-side*2.6,y+i,2.75,1.6,.035,.035,black);
        C(x-side*2.6,y+i,2.55,.024,.024,.4,black);
        part(ball,x-side*2.6,y+i,2.26,.24,.24,.24,0xffefd1,0,true);
        for(let j=0;j<5;j++)C(x-side*2.91,y+i+.34,1.2+j*.03,.25,.25,.021,cream);
      }
    }
  }
  function table(x,y,long=false) {
    const d=long?5:1.1;
    solid(x,y,2.32,d);
    
    (long?B:C)(x,y,.78,1.15,d,.1,long?walnut:cream);
    for(let j=long?-2:0;j<=d/2;j++) {
      C(x,y+j,.36,.12,.12,.72,black);C(x,y+j,.05,.55,.55,.06,black);
      for(const a of [-1,1]) {
        const u=x+a*.93;
        B(u,y+j,.46,.46,.48,.08,walnut);B(u+a*.21,y+j,.88,.042,.43,.2,0x4d4946);
        for(const offset of [-.19,.19])B(u+a*.21,y+j+offset,.67,.025,.025,.46,black);
        for(const b of [-.18,.18]) for(const c of [-.18,.18]) B(u+b,y+j+c,.23,.035,.035,.46,black);
      }
    }
  }
  for(const y of [5,10,16,23,31,36]) table(12.9,y,y===31);
  for(const y of [4,9,15,20,25,31,37]) table(19.1,y,y===15||y===31);
  for(const y of [7,15,22])table(22.8,y);
  for(const x of [10.5,21.5])table(x,29);
  for(const x of [13,19]) for(let y=7;y<16;y+=4) {
    const h=y>=16&&x>10&&x<22?19.6:5.5;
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
    for(const y of [13,25,38]) {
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
  // Rolled copper case, turned collars and the pendant below the clock.
  const copper=0xa4592c;
  C(16,27,13.3,.16,.16,12,copper);
  const shell=new T.SphereGeometry(.5,low?32:64,low?20:48);
  const coords=shell.attributes.position;
  for(let i=0;i<coords.count;i++){
    const clamp=v=>Math.max(-.375,Math.min(.375,v));
    coords.setXYZ(i,clamp(coords.getX(i)),coords.getY(i),clamp(coords.getZ(i)));
  }
  part(shell,16,27,6.25,2.94,2.94,3.12,copper,Math.PI/4);
  for(const [h,w,d] of [[4.48,.28,.3],[4.67,.46,.12],[4.8,.72,.2],[4.93,1.04,.11],
      [5.05,1.35,.14],[7.47,1.5,.14],[7.60,1.17,.12],[7.76,.82,.26],[7.93,.58,.1],[8.1,.35,.31]]) {
    C(16,27,h,w,w,d,copper);
    C(16,27,h+d/2,w+.055,w+.055,.034,brass);
  }
  C(16,27,4.25,.18,.18,.23,0xffe4a3,0,true);
  part(ball,16,27,4.12,.23,.23,.18,copper);
  dial.geometry=new T.CircleGeometry(.994,96);
  const rim=new T.TorusGeometry(1,.056,low?5:12,low?40:80);
  const metal=new T.MeshMatcapMaterial({color:0xd29258});
  const hands=[];
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2,frame=new T.Group();scene.add(frame);
    frame.position.set(16,6.25,-27);frame.rotation.y=a+Math.PI/4;
    const face=i?dial.clone():dial;frame.add(face);face.position.set(0,0,1.125);
    for(const scale of [1,1.056]){
      const ring=new T.Mesh(rim,metal);ring.position.z=1.122;ring.scale.setScalar(scale);frame.add(ring);
    }
    for(const length of [.51,.78]) {
      const pivot=new T.Group();frame.add(pivot);hands.push(pivot);
      const bar=new T.Mesh(box,new T.MeshBasicMaterial({color:black}));
      bar.scale.set(length<.6?.074:.044,length,.02);bar.position.set(0,length/2,1.15+length*.04);pivot.add(bar);
    }
  }
  // A local light field keeps the fixtures lit without adding dozens of
  // punctual lights to the city's forward renderer. UVs are in metres.
  // Bake contact shadows from the same furniture transforms as the meshes.
  // All chairs, legs and counter plinths share this 640 x 900 single channel map.
  const W=840,H=1020,occlusion=new Uint8Array(W*H).fill(255);
  function shade(x,y,w,d,r,strength) {
    const cx=(x+1.5)*20,cy=(y+5)*20,sx=w*10,sy=d*10,k=r*20;
    const x1=Math.max(0,Math.floor(cx-sx-k)),x2=Math.min(W,Math.ceil(cx+sx+k));
    const y1=Math.max(0,Math.floor(cy-sy-k)),y2=Math.min(H,Math.ceil(cy+sy+k));
    for(let j=y1;j<y2;j++)for(let i=x1;i<x2;i++){
      const dx=Math.max(0,Math.abs(i-cx)-sx),dy=Math.max(0,Math.abs(j-cy)-sy);
      occlusion[j*W+i]*=1-strength*Math.max(0,1-Math.sqrt(dx*dx+dy*dy)/k)**2;
    }
  }
  for(const [,a,b,c,e] of s.parts)shade((a+c)/2,(b+e)/2,c-a,e-b,1.65,.24);
  for(const {rows} of batches.values())for(const [matrix] of rows) {
    const m=matrix.elements,y=m[13];
    if(y<=.015||y>1.4)continue;
    const w=Math.hypot(m[0],m[2]),d=Math.hypot(m[8],m[10]);
    shade(m[12],-m[14],w,d,.17+y*1.1,.14);
    if(y-m[5]/2<.1)shade(m[12],-m[14],w,d,.24,.52);
  }
  const ao=new T.DataTexture(occlusion,W,H,T.RedFormat);
  ao.minFilter=ao.magFilter=T.LinearFilter;ao.needsUpdate=true;
  const finish=new T.MeshBasicMaterial();
  finish.customProgramCacheKey=()=>low?'hall-lite':'hall-full';
  finish.onBeforeCompile=shader=>{
    const vars='varying vec3 roomP; varying vec3 roomN; varying vec3 roomEye;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      roomP=(instanceMatrix*vec4(position,1.)).xyz;
      roomN=normalize(mat3(instanceMatrix)*normal);
      roomEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-roomP;
    `);
    shader.uniforms.contact={value:ao};
    if(low) {
      // Reuse the baked contact map and compute the broad skylight falloff
      // without the high frequency material noise and reflection passes.
      shader.fragmentShader=vars+'uniform sampler2D contact;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=roomP;
        vec2 offset=p.xz-vec2(16.,-27.);
        float light=.67+max(0.,1.-dot(offset,offset)*.004)*.55;
        float contactLight=texture2D(contact,vec2((p.x+1.5)/42.,(5.-p.z)/51.)).r;
        vec3 n=normalize(roomN);
        // Soft pools from the passage fixtures, no dynamic point lights.
        if(p.x>32. || p.z< -40.){
          vec2 delta=p.x>32. && p.z> -40.
            ? vec2(min(abs(p.x-33.5),abs(p.x-37.6)),mod(-p.z+1.56,4.42)-2.21)
            : vec2(mod(p.x-1.,4.)-2.,p.z+42.65);
          light+=.66/(1.+dot(delta,delta)*.68);
        }
        light*=.78+.22*smoothstep(0.,1.15,p.y)+.22*max(n.y,0.);
        diffuseColor.rgb*=vec3(1.,.91,.79)*light*(.73+.32*n.y+.13*n.x-.09*n.z)
          *mix(.37+.63*contactLight,1.,smoothstep(.035,.62,p.y));
        if(abs(p.y)<.001 && n.y>.9){
          vec3 r=reflect(-normalize(roomEye),n);
          vec2 glass=p.xz+r.xz*9./max(.04,r.y)-vec2(16.,-27.);
          float atrium=max(0.,1.-dot(glass,glass)*.006);
          diffuseColor.rgb+=vec3(.094,.114,.132)*atrium;
          diffuseColor.rgb*=.965+.045*sin(dot(floor(p.xz),vec2(73.,19.)));
          vec2 edge=abs(fract(p.xz)-.5);
          diffuseColor.rgb*=1.-.085*smoothstep(.485,.5,max(edge.x,edge.y));
        }
      `);
      return;
    }
    shader.fragmentShader='uniform sampler2D contact;\n'+vars+`
      float grainAt(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float cloudAt(vec2 p) {
        vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(grainAt(a),grainAt(a+vec2(1,0)),f.x),mix(grainAt(a+vec2(0,1)),grainAt(a+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=roomP,n=normalize(roomN),v=normalize(roomEye);
      vec2 uv=abs(n.y)>.6?p.xz:abs(n.x)>.6?p.zy:p.xy;
      vec3 albedo=diffuseColor.rgb;
      bool wood=albedo.r>albedo.g*1.7 && albedo.g>.038;
      float relief=cloudAt(uv*2.)*.072+cloudAt(uv*28.)*.058+cloudAt(uv*140.)*.085;
      if(wood)relief+=.26*cloudAt(uv*vec2(4.,105.)+cloudAt(uv*5.))-.18;
      float day=exp(-.012*dot(p.xz-vec2(16,-27),p.xz-vec2(16,-27)));
      float entry=exp(-.05*dot(p.xz-vec2(10,0),p.xz-vec2(10,0)));
      float up=max(n.y,0.);
      float side=.55+.28*dot(n,normalize(vec3(.48,.83,-.37)))+.19*up;
      vec2 lamp=mod(p.xz+vec2(1.,1.),4.)-2.;
      float pool=exp(-dot(lamp,lamp)*.68);
      vec3 bounce=vec3(1.,.79,.59)*(.45+pool*.34)+vec3(.95,1.,1.08)*(.26+day*.62+entry*.6);
      float edge=1.-.44*exp(-max(p.y,0.)*4.)*(1.-up);
      vec3 r=reflect(-v,n);
      vec3 highlight=vec3(0.);
      if(r.y>.02) {
        vec2 at=p.xz+r.xz*(13.-p.y)/r.y;
        highlight+=vec3(.72,.85,1.)*exp(-.029*dot(at-vec2(16,-27),at-vec2(16,-27)));
        vec2 l=mod(p.xz+r.xz*(3.5-p.y)/r.y+1.,4.)-2.;
        highlight+=vec3(1.,.72,.4)*exp(-4.*dot(l,l));
      }
      diffuseColor.rgb=albedo*(.89+relief)*bounce*side*edge+
        highlight*(.018+.16*pow(1.-abs(dot(n,v)),3.)+(wood?.19:0.));
      float occ=texture2D(contact,vec2((p.x+1.5)/42.,(5.-p.z)/51.)).r;
      diffuseColor.rgb*=mix(.37+.63*occ,1.,smoothstep(.035,.62,p.y));
    `);
  };
  for(const {shape,lit,rows} of batches.values()) {
    const mesh=new T.InstancedMesh(shape,lit?new T.MeshBasicMaterial({toneMapped:false}):finish,rows.length);
    rows.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});scene.add(mesh);
  }
  const clock=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'numeric',hourCycle:'h23',timeZone:'America/New_York'});
  let minute=-1;
  return (distance=Infinity,u=0,v=0,a=0,b=0)=>{
    for(const {leaf,side,x,y} of extra) {
      const near=Math.min(Math.hypot(u-x,v-y),Math.hypot(a-x,b-y));
      leaf.position.x=side*(.6+1.22*Math.max(0,Math.min(1,(3.65-near)/1.65)));
    }
    const open=street?Math.max(0,Math.min(1,(3.65-distance)/1.65)):0;
    for(const {leaf,side} of doors)leaf.position.x=10+side*(.6+open*1.22);
    const now=Math.floor(Date.now()/60000);
    if(now===minute)return;
    minute=now;
    const [h,m]=clock.format(new Date()).split(':').map(Number);
    hands.forEach((hand,i)=>hand.rotation.z=-Math.PI*(i%2?m/30:(h+m/60)/6));
  };
}

// This group stays resident from startup. One transform serves rendering, camera,
// character and floor queries. The existing recessed arcade is 4.2 m deep.
export function mountSibley(T,world,low=false) {
  const d=mercantileDoor(), hall=new T.Group(), s=d.s;
  hall.name='Sibley • Mercantile';
  hall.rotation.y=Math.atan2(d.nx,-d.ny);
  hall.position.set(d.px,11.98,-d.py);
  hall.translateX(-10);hall.translateZ(-4.2);
  world.add(hall);
  const update=furnishSibley(T,hall,s,true,low);
  const local=(x,y)=>[10-(x-d.px)*d.ny+(y-d.py)*d.nx,-4.2-(x-d.px)*d.nx-(y-d.py)*d.ny];
  // Local rectangles meet at open thresholds. Return null outside the public
  // rooms so the normal street and building colliders keep their authority.
  function area(u,v){
    return (u>=0&&u<=32&&v>=0&&v<=40) ||
      (u>=32&&u<=40&&v>=-2.7&&v<=40) ||
      (u>=-1.05&&u<=40&&v>=40&&v<=45.3) ||
      (v>=-4.2&&v<=0&&Math.abs(u-10)<2.15) ||
      (v>=-4.2&&v<=-2.7&&Math.abs(u-34.6)<2.15);
  }
  const streetMeshes=hall.children.slice();
  const levels=sibleyLevels(T,hall,low);
  function hit(x,y,z=11.98) {
    const [u,v]=local(x,y);
    const level=levels.query(u,v,z,true);
    if(level!==null)return level;
    if(z>16.6)return null;
    if(v< -4.65||v>45.7||u< -2.8||u>40.4)return null;
    // The simplified collision footprint slopes past the vertical Clinton facade.
    if(u<-.15 && Math.abs(v-42.075)<1.92) return Math.abs(v-42.075)>.83;
    if(v<.4 && u<32){
      if(Math.abs(u-10)>1.76)return v< -4.2?null:true;
      return v>-.46 && Math.abs(u-10)>.86;
    }
    if(v< -2.24 && u>=32){
      if(Math.abs(u-34.6)>1.76)return v< -4.2?null:true;
      return v> -3.16 && Math.abs(u-34.6)>.86;
    }
    if(!area(u,v))return null;
    if(u<.52&&v<40.4 || u<-.17 || v>44.3 || (u>39.32&&(v<40.42||v>44.3)))return true;
    if(u<32.5&&u>31.48&&v<40.38)return true;
    if(v>39.5&&v<40.5&&u>23.5&&u<24.44)return true;
    return s.parts.some(([,a,b,c,e])=>u>a-.36&&u<c+.36&&v>b-.36&&v<e+.36);
  }
  const mouths=[[10,-4.2],[34.6,-4.2],[-1.05,42.075]].map(([u,v])=>{
    const center=new T.Vector3(u,1.65,-v);
    return new T.Sphere(hall.localToWorld(center),3.5);
  });
  const clip=new T.Matrix4(), frustum=new T.Frustum();
  function visible(camera,a,b) {
    if(b>=-5.5 && b<=46 && a>=-2 && a<=41 && camera.position.y<32)return true;
    if(!mouths.some(m=>camera.position.distanceToSquared(m.center)<115*115))return false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    return mouths.some(m=>frustum.intersectsSphere(m));
  }
  return {hit,local,select:levels.select,advance(me,dt){
    const [u,v]=local(me.x,me.y);
    return levels.advance(u,v,me,dt);
  },height(x,y,z){
    const [u,v]=local(x,y);
    return levels.query(u,v,z,false)??((z<16.6||z===Infinity)&&area(u,v)?11.98:null);
  },floor(x,y) {
    return area(...local(x,y));
  },tick(camera,me) {
    const [u,v]=local(me.x,me.y);
    const [a,b]=local(camera.position.x,-camera.position.z);
    const z=me.z??11.98;
    hall.visible=visible(camera,a,b)||(u>=3&&u<=105&&v>=14&&v<=72&&z<37);
    for(const mesh of streetMeshes)mesh.visible=z<16.6&&u<105;
    levels.show(u,v,z);
    if(hall.visible) {

      update(Math.min(Math.hypot(u-10,v),Math.hypot(a-10,b)),u,v,a,b);
    }
  }};
}
