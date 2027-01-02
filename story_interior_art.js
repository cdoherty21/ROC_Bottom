// Original fictional mission set dressing. The physics layout owns every solid
// footprint; meshes decorate those bounds rather than inventing collision or
// surveyed building interiors. Coordinates and dimensions are metres.
const THEMES={
  home:{floor:'oak',wall:'cream',trim:'white',ceiling:'ceiling',light:0xffe5bf,fill:0xb8cddd,height:2.7},
  warehouse:{floor:'concrete',wall:'warehouse',trim:'steel',ceiling:'warehouse',light:0xeaf4ff,fill:0xa9c5dd,height:4.5},
  cleanout:{floor:'wornwood',wall:'sage',trim:'cream',ceiling:'ceiling',light:0xffe2b1,fill:0xb9cad4,height:2.7},
  basement:{floor:'concrete',wall:'block',trim:'darkwood',ceiling:'warehouse',light:0xffd398,fill:0xb8c4d7,height:2.55},
  casino:{floor:'carpet',wall:'casino',trim:'gold',ceiling:'casinoCeiling',light:0xffd3a0,fill:0xa6b5d0,height:3.5}
};
const PALETTE={
  oak:[0xa77a4b,.75],wornwood:[0x947556,.84],concrete:[0x9b9b92,.91],tile:[0xc4c0b4,.72],
  cream:[0xe2d9c6,.86],white:[0xe7e2db,.83],ceiling:[0xe2dfd8,.92],sage:[0xc4cbb7,.86],
  warehouse:[0xc8cac8,.86],block:[0x989087,.95],casino:[0x794353,.84],casinoCeiling:[0x494047,.92],
  darkwood:[0x593b29,.74],walnut:[0x77513a,.71],pine:[0xb48d60,.79],steel:[0x9da6ac,.39,.63],
  chrome:[0xb7c3c9,.27,.82],black:[0x252b2d,.81],gold:[0xb29861,.37,.58],rug:[0x806457,.96],
  fabric:[0x697c78,.94],cushion:[0xa89377,.95],felt:[0x245b49,.96],leather:[0x694c42,.72],redvelvet:[0x742936,.93],
  carpet:[0x67434d,.96],cardboard:[0xad8955,.93],paper:[0xe6decb,.93],glass:[0xa5b8bc,.32,.05],windowGlass:[0xc9d7d9,.44,0,0x9eadae],darkglass:[0x394c55,.4,.1],
  appliance:[0xc4c7c6,.38,.45],rubber:[0x363736,.97],green:[0x5c7352,.94],ceramic:[0xe0d6c5,.56],
  workRed:[0xb04632,.60,.25],safetyYellow:[0xcba438,.71],saltBag:[0xc9c3b3,.95],pegboard:[0x827b67,.95],
  light:[0xffe7bf,.38,0,0xffeac5],coollight:[0xe2f3ff,.38,0,0xcfeaff]
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rect=r=>r&&Number.isFinite(r.x)&&Number.isFinite(r.z)&&r.w>0&&r.d>0;
function keyFor(layout){
  const t=String(layout.theme||layout.id||'').toLowerCase();
  if(/warehouse|rsf|depot|freight/.test(t))return'warehouse';
  if(/casino|crown/.test(t))return'casino';
  if(/basement|irondequoit|estate/.test(t))return'basement';
  if(/pittsford|cleanout|junk/.test(t))return'cleanout';
  return'home';
}
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function colorRGB(hex){return[(hex>>16)&255,(hex>>8)&255,hex&255];}
function rgb(v){return 'rgb('+v.map(n=>Math.round(clamp(n,0,255))).join(',')+')';}
function canvasFor(w,h){if(typeof document!=='undefined'&&document.createElement){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}return null;}
// Small original tiling albedo maps generated locally; deterministic, no
// dependencies, network requests or per-building image downloads.
function surfaceTexture(T,name){
  const c=canvasFor(192,192);if(!c)return null;const ctx=c.getContext('2d');if(!ctx)return null;
  const rand=rng(hash(name));const base=colorRGB(PALETTE[name][0]);const N=c.width;
  ctx.fillStyle=rgb(base);ctx.fillRect(0,0,N,N);
  const tone=(d)=>rgb(base.map(v=>v+d));
  if(['cream','warehouse','sage'].includes(name)){
    for(let k=0;k<10;k++){const x=rand()*N,y=rand()*N,r=13+rand()*48;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(89,65,47,'+(name==='warehouse'?.075:rand()*.035)+')');g.addColorStop(1,'rgba(89,65,47,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
  }
  if(name==='oak'||name==='wornwood'||['walnut','pine','darkwood'].includes(name)){
    for(let i=0;i<7;i++){
      const y=i*N/7,h=N/7-1,shift=(rand()-.5)*25;
      ctx.fillStyle=tone(shift);ctx.fillRect(0,y,N,h);
      ctx.fillStyle=tone(-33);ctx.fillRect(0,y+h,N,1.2);
      const seam=(i%2?64:144)+(rand()-.5)*14;
      ctx.fillRect(seam,y,1.1,h);
      for(let k=0;k<15;k++){
        const p=y+rand()*h;ctx.strokeStyle=tone(shift+(rand()-.5)*22);ctx.lineWidth=.35+rand()*.55;
        ctx.beginPath();ctx.moveTo(0,p);ctx.bezierCurveTo(N*.3,p+(rand()-.5)*3,N*.64,p+(rand()-.5)*4,N,p+(rand()-.5)*2);ctx.stroke();
      }
    }
  } else if(name==='tile'){
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      ctx.fillStyle=tone((rand()-.5)*12);ctx.fillRect(i*48+1,j*48+1,46,46);
    }
    ctx.strokeStyle=tone(-36);ctx.lineWidth=1.4;
    for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(i*48,0);ctx.lineTo(i*48,N);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*48);ctx.lineTo(N,i*48);ctx.stroke();}
  } else if(name==='block'){
    for(let j=0;j<4;j++)for(let i=-1;i<4;i++){
      const x=i*64+(j%2)*32,y=j*48;
      ctx.fillStyle=tone((rand()-.5)*16);ctx.fillRect(x+1,y+1,62,46);
      ctx.strokeStyle=tone(19);ctx.strokeRect(x+.5,y+.5,63,47);
    }
  } else if(name==='carpet'||name==='rug'){
    ctx.strokeStyle=tone(15);ctx.lineWidth=1.2;
    for(let j=-1;j<=4;j++)for(let i=-1;i<=4;i++){
      const x=i*48+(j%2)*24,y=j*48;
      ctx.beginPath();ctx.ellipse(x,y,11,18,Math.PI/4,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='rgba(166,127,79,.43)';ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.closePath();ctx.stroke();
      ctx.strokeStyle=tone(15);
    }
  } else if(['fabric','cushion','felt','redvelvet','leather'].includes(name)){
    // Fine textile weave, intentionally shallow: not coarse procedural noise.
    for(let row=0;row<N;row+=2){ctx.fillStyle=tone((row%4?1:-1)*5);ctx.fillRect(0,row,N,1);}
    for(let col=0;col<N;col+=3){ctx.fillStyle='rgba(230,220,206,.07)';ctx.fillRect(col,0,1,N);}
  } else if(name==='concrete'){
    for(let k=0;k<22;k++){const x=rand()*N,y=rand()*N,r=5+rand()*27;
      let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(66,56,47,'+(rand()*.11)+')');g.addColorStop(1,'rgba(66,56,47,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
  }
  const im=ctx.getImageData(0,0,N,N),p=im.data;
  let amp=name==='carpet'?22:name==='concrete'?18:name==='block'?12:name==='tile'?5:9;
  for(let i=0;i<p.length;i+=4){const v=(rand()-.5)*amp;for(let k=0;k<3;k++)p[i+k]=clamp(p[i+k]+v,0,255);}
  ctx.putImageData(im,0,0);
  const tex=new T.CanvasTexture(c);tex.name='story-interior-'+name;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;
}

export function createStoryInteriorArt(T,layout){
  const group=new T.Group();group.name='story-interior-art-'+layout.id;
  group.userData.storyInterior=layout.id;
  group.userData.fictional=true;
  const themeKey=keyFor(layout),theme=THEMES[themeKey],materials=new Map(),textures=new Map(),batches=new Map();
  const cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,16),sphere=new T.SphereGeometry(1,12,7),shadowPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),disc=new T.CylinderGeometry(1,1,1,24).rotateX(Math.PI/2);
  const missionItems=new Map();group.userData.missionItems=missionItems;let activeItem=null;
  const tiled=new Set(['oak','wornwood','concrete','tile','block','carpet','cream','warehouse','sage','rug','walnut','pine','darkwood','fabric','cushion','felt','redvelvet','leather']);
  function mat(name){
    if(name==='shadow'){
      if(!materials.has(name)){
        const canvas=canvasFor(64,64),context=canvas?.getContext('2d');
        let map=null;
        if(context){const g=context.createRadialGradient(32,32,8,32,32,32);g.addColorStop(0,'rgba(37,30,27,.45)');g.addColorStop(.65,'rgba(37,30,27,.26)');g.addColorStop(1,'rgba(37,30,27,0)');context.fillStyle=g;context.fillRect(0,0,64,64);map=new T.CanvasTexture(canvas);}
        materials.set(name,new T.MeshBasicMaterial({color:map?0xffffff:0x514943,map,transparent:true,opacity:map ? .72 : .11,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false}));
      }
      return materials.get(name);
    }
    name=PALETTE[name]?name:'walnut';
    if(!materials.has(name)){
      const p=PALETTE[name],params={color:p[0],roughness:p[1],metalness:p[2]??0};
      if(tiled.has(name)){const map=surfaceTexture(T,name);if(map){params.map=map;params.color=0xffffff;textures.set(name,map);params.bumpMap=map;params.bumpScale=name==='block'||name==='concrete'?.009:name==='oak'||name==='wornwood'?.004:.0016;}}
      if(p[3]){params.emissive=p[3];params.emissiveIntensity=name==='windowGlass'?.10:.62;}
      materials.set(name,new T.MeshStandardMaterial(params));
    }
    return materials.get(name);
  }
  const obj=new T.Object3D();
  function shape(geo,x,y,z,w,h,d,m,ry=0){
    if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)return;
    const material=mat(m),key=(activeItem?.uuid||'main')+geo.uuid+material.uuid;if(!batches.has(key))batches.set(key,{geo,material,list:[],parent:activeItem||group});
    obj.position.set(x,y,z);obj.rotation.set(0,ry,0);obj.scale.set(w,h,d);obj.updateMatrix();
    batches.get(key).list.push(obj.matrix.clone());
  }
  const box=(x,y,z,w,h,d,m,ry)=>shape(cube,x,y,z,w,h,d,m,ry);
  const cylinder=(x,y,z,w,h,d,m)=>shape(cyl,x,y,z,w/2,h,d/2,m);
  const ball=(x,y,z,w,h,d,m)=>shape(sphere,x,y,z,w/2,h/2,d/2,m);
  // Repeating floor UVs are authored from real metres, not arbitrary box scale.
  function floorSurface(r,kind){
    const g=new T.PlaneGeometry(r.w,r.d),uv=g.attributes.uv;
    const scale=kind==='oak'||kind==='wornwood'?1.1:kind==='tile'?1.25:kind==='carpet'?1.4:2.6;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*r.w/scale,uv.getY(i)*r.d/scale);
    const mesh=new T.Mesh(g,mat(kind));mesh.name='room-floor';mesh.rotation.x=-Math.PI/2;mesh.position.set(r.x,r.y??0,r.z);mesh.receiveShadow=true;group.add(mesh);
    box(r.x,(r.y??0)-.085,r.z,r.w,.16,r.d,kind);
  }
  const floors=(layout.floors||[]).filter(rect);
  const useFloors=floors.length?floors:[{x:0,z:0,w:layout.width,d:layout.depth,y:layout.floorHeight??0}];
  const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2-.002&&Math.abs(a.z-b.z)<(a.d+b.d)/2-.002;
  // Respect the explicit floor kind when known. Otherwise use scenario
  // finishes, with any lower level finished as a utility slab.
  function floorKind(r){
    if(PALETTE[r.kind])return r.kind;
    if(/tile|kitchen|bath/.test(r.kind||''))return'tile';
    if(/concrete|utility|basement/.test(r.kind||'')||(r.y??0)<-.5)return'concrete';
    if(/wood|living/.test(r.kind||''))return themeKey==='cleanout'?'wornwood':'oak';
    if(themeKey==='basement'&&(r.y??0)>-.5)return'wornwood';
    return theme.floor;
  }
  for(const r of useFloors){floorSurface(r,floorKind(r));
    const y=r.y??0,h=r.ceilingHeight??layout.ceilingHeight??theme.height;
    // Never cover an open stair channel, nor draw a ceiling through a stair.
    if(r.ceiling!==false&&!((layout.stairs||[]).some(s=>rect(s)&&overlap(r,s)&&s.y+s.h>y-.08&&s.y<y+h))){
      // A continuous opaque ceiling is a deliberate enclosed room surface.
      box(r.x,y+h+.04,r.z,r.w,.08,r.d,theme.ceiling);
    }
  }
  if(themeKey==='home'||themeKey==='cleanout'){
    const r=useFloors[0],y=r.y??0;
    if(rect(r)&&r.w>4&&r.d>4){
      const w=Math.min(2.85,r.w*.32),d=Math.min(2.6,r.d*.53);
      box(r.x,y+.004,r.z+.15,w,.008,d,'rug');
      for(const u of [-1,1])box(r.x+u*(w/2-.035),y+.009,r.z+.15,.038,.004,d,'darkwood');
      for(const q of [-1,1])box(r.x,y+.009,r.z+.15+q*(d/2-.035),w,.004,.038,'darkwood');
    }
  }
  if(themeKey==='warehouse')for(const r of useFloors){
    const y=r.y??0;
    for(const u of [-1,1])box(r.x+u*r.w*.27,y+.004,r.z,.055,.006,r.d*.82,'gold');
    for(const q of [-1,1])box(r.x,y+.004,r.z+q*r.d*.41,r.w*.54,.006,.055,'gold');
  }
  for(const [i,r] of (layout.walls||[]).entries()){
    if(!rect(r)||!Number.isFinite(r.h)||r.h<=0)continue;
    const y=r.y??0,z=r.z,x=r.x;
    let wall=theme.wall;if(themeKey==='basement'&&y>-.5)wall='sage';if(r.type==='doorframe')wall=theme.trim;
    if(PALETTE[r.kind])wall=r.kind;
    box(x,y+r.h/2,z,r.w,r.h,r.d,wall);
    const outsideWall=(Math.abs(r.x)<.15||Math.abs(r.x-layout.width)<.15||Math.abs(r.z-layout.depth)<.15);
    const plausibleWindow=(themeKey==='home'||themeKey==='cleanout'||(themeKey==='basement'&&y>=0))&&outsideWall&&r.h>=2.4&&Math.max(r.w,r.d)>4.4;
    if((r.type==='windowwall'||plausibleWindow)&&r.h>=1.95&&Math.max(r.w,r.d)>1.25){
      // Fictional window dressing, opaque/frosted pane, inside the solid wall
      // envelope. Never invent an exterior view or introduce a pass-through.
      const long=r.w>r.d,span=Math.max(r.w,r.d),n=Math.min(plausibleWindow?2:4,Math.max(1,Math.floor(span/2.5)));
      const winW=Math.min(1.25,span/n*.82),winH=Math.min(1.14,r.h*.45),ww=long?winW:r.w+.018,dd=long?r.d+.018:winW,cy=y+.79+winH/2;
      for(let k=0;k<n;k++){const offset=((k+.5)/n-.5)*span,cx=x+(long?offset:0),cz=z+(long?0:offset);
        box(cx,cy,cz,ww,winH,dd,'white');
        box(cx,cy,cz,long?winW-.11:r.w+.024,winH-.11,long?r.d+.024:winW-.11,'windowGlass');
        box(cx,cy,cz,long?.038:r.w+.031,winH,long?r.d+.031:.038,'white');
        box(cx,cy,cz,ww,.038,dd+.006,'white');
        box(cx,cy-winH/2,cz,ww+.018,.05,dd+.025,'white');
        if(themeKey==='home'){
          // Thin interior fabric treatment at the sides of each framed window.
          // Existing solid envelope remains authoritative.
          const inward=long?(z<layout.depth/2?1:-1):(x<layout.width/2?1:-1);
          for(const side of [-1,1])for(let fold=0;fold<3;fold++){
            const off=side*(winW*.5-.03-fold*.055);
            const fx=long?cx+off:cx+inward*(r.w*.5+.028),fz=long?cz+inward*(r.d*.5+.028):cz+off;
            box(fx,cy,fz,long?.052:.026,winH+.10,long?.026:.052,'fabric');
          }
        }
      }
    }
    if(r.h>1.25){
      box(x,y+.058,z,r.w+.012,.116,r.d+.012,theme.trim);
      box(x,y+r.h-.045,z,r.w+.008,.09,r.d+.008,theme.trim);
      if(themeKey==='casino'){
        box(x,y+.49,z,r.w+.01,.98,r.d+.01,'darkwood');
        box(x,y+1.02,z,r.w+.015,.05,r.d+.015,'gold');
        // Tall framed panel breaks on long walls, flush trim only.
        const long=r.w>r.d,span=Math.max(r.w,r.d),n=Math.min(10,Math.floor(span/2.3));
        for(let k=0;k<n;k++){const t=((k+.5)/n-.5)*span;
          box(x+(long?t:0),y+1.91,z+(long?0:t),long?.038:r.w+.012,1.8,long?r.d+.012:.038,'gold');
        }
      }else if(themeKey==='warehouse'&&r.h>2){
        box(x,y+.45,z,r.w+.012,.9,r.d+.012,'concrete');
        box(x,y+.91,z,r.w+.014,.035,r.d+.014,'gold');
      }
    }
  }
  for(const r of layout.stairs||[]){
    if(!rect(r)||r.h<0)continue;
    const m=themeKey==='basement'?'darkwood':'oak',y=r.y??0;
    box(r.x,y-.075,r.z,r.w,.15,r.d,'concrete');
    if(r.h>0)box(r.x,y+r.h/2,r.z,r.w,r.h,r.d,m);
    box(r.x,y+r.h-.012,r.z,r.w,.024,r.d,themeKey==='basement'?'wornwood':'oak');
  }
  // Put each piece inside its authoritative blocking rectangle. The empty
  // spaces between legs/shelves retain conservative collision bounds.
  function furnishing(r,i){
    if(!rect(r)||!Number.isFinite(r.h)||r.h<=0)return;
    const kind=String(r.type||'').toLowerCase().replace(/[_-]/g,' '),X=r.x,Z=r.z,Y=r.y??0,H=r.h;
    const rotated=(r.d>r.w*1.25&&/sofa|shelf|rack|slotbank|booth|counter|bench/.test(kind))||(themeKey==='warehouse'&&/equipment|appliance/.test(kind));
    const W=rotated?r.d:r.w,D=rotated?r.w:r.d,ry=rotated?(X<layout.width/2?Math.PI/2:-Math.PI/2):0;
    const front=r.facing==='north'?-1:r.facing==='south'?1:rotated?1:Z>layout.depth/2?-1:1;
    const b=(u,v,q,w,h,d,m)=>{const px=u*W,pz=q*D;box(X+Math.cos(ry)*px+Math.sin(ry)*pz,Y+v*H,Z-Math.sin(ry)*px+Math.cos(ry)*pz,W*w,H*h,D*d,m,ry);};
    const legs=(height=.8)=>{for(const u of [-.39,.39])for(const q of [-.36,.36])b(u,height/2,q,.075,height,.075,'darkwood');};
    const body=(m='walnut')=>b(0,.5,0,1,1,1,m);
    const handles=(n=2,m='chrome')=>{for(let k=0;k<n;k++)b(0,(k+.5)/n,front*.485,.14,.022,.03,m);};
    if(r.id!=null){activeItem=new T.Group();activeItem.name='mission-item-'+r.id;missionItems.set(r.id,activeItem);group.add(activeItem);}
    shape(shadowPlane,X,Y+.006,Z,r.w,.01,r.d,'shadow');
    if(layout.id==='greg'&&kind.startsWith('greg ')){
      const B=(u,cy,q,w,h,d,m)=>b(u,cy/H,q,w,h/H,d,m);
      if(kind==='greg workbench'){
        for(const u of [-.46,.46])for(const q of [-.39,.39])B(u,.46,q,.055,.92,.08,'black');
        B(0,.94,0,1,.11,1,'steel');B(0,1.63,-front*.44,1,.98,.10,'pegboard');
        // Painted tool cabinet, vice, bins, spanners and handles mounted on the bench.
        B(-.30,.47,0,.34,.82,.85,'workRed');for(let k=0;k<5;k++)B(-.30,.20+.135*k,front*.44,.30,.035,.04,'chrome');
        B(.34,1.03,.22,.12,.15,.20,'steel');B(.34,1.15,.22,.19,.11,.25,'black');B(.34,1.21,.22,.05,.04,.26,'chrome');
        for(let j=0;j<Math.min(13,Math.floor(W/.38));j++){const u=-.43+(j+.5)*.86/Math.min(13,Math.floor(W/.38));B(u,1.55+(j%3)*.17,-front*.37,.025,.31,.04,'chrome');B(u,1.70+(j%3)*.17,-front*.37,.07,.065,.04,'black');}
        for(let j=0;j<4;j++){B(-.1+j*.12,1.03,-.29,.10,.12,.25,j%2?'workRed':'safetyYellow');B(-.1+j*.12,1.10,-.29,.08,.025,.23,'black');}
      }else if(kind==='greg tool cart'){
        B(0,.58,0,.95,.95,.91,'workRed');B(0,1.10,0,1,.12,1,'rubber');for(let j=0;j<6;j++)B(0,.22+j*.13,front*.462,.85,.03,.04,'chrome');
        for(const u of [-.41,.41])for(const q of [-.35,.35])B(u,.06,q,.12,.12,.12,'black');
        B(.3,1.19,-.17,.18,.08,.29,'steel');B(-.28,1.18,.26,.24,.06,.13,'gold');
      }else if(kind==='greg hydraulic'){
        B(0,.15,0,.96,.18,.94,'steel');
        for(const u of [-.38,.38])B(u,.72,0,.13,1.4,.68,'safetyYellow');
        B(0,1.38,0,.9,.14,.33,'steel');B(0,.80,.1,.46,.65,.66,'workRed');
        for(let i=0;i<4;i++)B(-.31+i*.21,.32,.38,.09,.23,.12,'black');
        for(let i=0;i<6;i++){B(.35,.35+i*.15,.34,.09,.08,.07,'chrome');}
      }else if(kind==='greg spare blade'){
        B(0,.13,-.24,.96,.24,.45,'black');B(0,.40,.18,1,.28,.11,'safetyYellow');B(0,.66,.27,1,.27,.10,'safetyYellow');B(0,.88,.35,1,.15,.09,'safetyYellow');
        B(0,.23,.13,.95,.11,.08,'steel');for(const u of [-.38,.38])B(u,.33,-.21,.14,.20,.6,'black');
      }else if(kind==='greg tire rack'){
        B(0,.10,0,1,.13,.96,'steel');for(const u of [-.48,.48])B(u,.55,0,.04,1.05,1,'steel');
        for(let j=0;j<3;j++){const u=-.31+j*.31,tx=X+u*W,ty=Y+.57,tz=Z;const rad=Math.min(.49,W*.145);shape(disc,tx,ty,tz,rad,rad,D*.72,'rubber');shape(disc,tx,ty,tz+front*D*.365,rad*.64,rad*.64,D*.045,'black');shape(disc,tx,ty,tz+front*D*.393,rad*.32,rad*.32,D*.025,'steel');}
        B(0,.92,-.40,1,.08,.13,'steel');
      }else if(kind==='greg salt pallet'){
        for(let k=0;k<5;k++)B(-.4+k*.20,.065,0,.18,.13,.9,'pine');for(const q of [-.38,.38])B(0,.15,q,1,.09,.10,'darkwood');
        for(let row=0;row<4;row++)for(let col=0;col<3;col++){const u=-.32+col*.32+(row%2?.025:0);B(u,.27+row*.24,0,.29,.22,.86,'saltBag');B(u,.28+row*.24,front*.435,.18,.045,.016,'safetyYellow');}
      }
    }else if(/sofa|couch|loveseat|sectional|bench|booth/.test(kind)){
      const m=themeKey==='casino'?'redvelvet':'fabric',w=Math.max(2,Math.min(4,Math.round(W/.7)));
      b(0,.19,0,1,.28,1,'darkwood');b(0,.36,0,.97,.28,.96,m);
      b(0,.71,-front*.39,.98,.55,.2,m);
      for(const u of [-.445,.445])b(u,.59,0,.11,.49,.91,m);
      for(let k=0;k<w;k++){const u=-.37+(k+.5)*.74/w;b(u,.48,front*.095,.71/w,.18,.64,m);b(u,.78,-front*.265,.7/w,.37,.15,m);}
      if(themeKey!=='casino'){b(-.31,.63,-front*.12,.16,.20,.20,'cushion');b(.31,.62,-front*.15,.14,.19,.18,'rug');}
    }else if(/coffee table|dining|table|desk|workbench|counter table|blackjack|poker/.test(kind)){
      const casino=/blackjack|poker/.test(kind)||themeKey==='casino',m=casino?'felt':themeKey==='warehouse'?'steel':'walnut';
      if(casino){ // Generic fictional gaming furniture, no operational layout.
        cylinder(X,Y+.93*H,Z,W,.14*H,D,'darkwood');cylinder(X,Y+.985*H,Z,W*.92,.03*H,D*.83,'felt');
        cylinder(X,Y+.41*H,Z,W*.27,.80*H,D*.4,'darkwood');cylinder(X,Y+.06*H,Z,W*.62,.12*H,D*.62,'darkwood');
        b(0,.995,-.34,.30,.018,.07,'gold');
      }else{
        legs(.82);b(0,.91,0,1,.18,1,m);
        if(/desk|workbench/.test(kind)){b(-.31,.43,0,.29,.74,.86,'walnut');for(let k=0;k<3;k++)b(-.31,.18+.23*k,front*.44,.12,.024,.03,'chrome');}
        if(/desk/.test(kind)){b(.25,.97,-.12,.20,.035,.23,'paper');}
      }
    }else if(/chair|stool|seat/.test(kind)){
      legs(.49);b(0,.48,0,.95,.16,.91,themeKey==='casino'?'redvelvet':'cushion');b(0,.77,-front*.40,.88,.45,.19,'darkwood');b(0,.80,-front*.34,.78,.34,.12,'fabric');
    }else if(/rack|shelf|shelves|bookcase|storage/.test(kind)){
      const industrial=themeKey==='warehouse'||themeKey==='basement',metal=industrial?'steel':'darkwood',wood=industrial?'steel':'walnut';
      for(const u of [-.46,.46])for(const q of [-.445,.445])b(u,.5,q,.055,1,.07,metal);
      const rows=Math.max(2,Math.min(5,Math.floor(H/.45)));
      for(let k=0;k<rows;k++){
        const v=(k+.05)/rows;b(0,v+.02,0,.92,.04,.92,wood);
        if(k<rows-1){const cols=Math.max(2,Math.min(5,Math.floor(W/.36)));
          for(let l=0;l<cols;l++)if((i+k+l)%5!==0){
            const cw=.77/cols,ux=-.40+(l+.5)*.8/cols,ph=(.50+.17*((i+k+l)%3))/rows;
            b(ux,v+.045+ph/2,((l%2)-.5)*.11,cw,ph,.70,industrial?'cardboard':['pine','paper','cushion'][l%3]);
            if(industrial)b(ux,v+.043+ph/2,front*.355,cw*.35,.07,.009,'paper');
          }
        }
      }
    }else if(/cabinet|cupboard|counter|vanity|dresser|bar/.test(kind)){
      const m=themeKey==='warehouse'?'steel':themeKey==='casino'?'darkwood':'walnut';
      b(0,.44,0,.98,.88,.98,m);b(0,.94,0,1,.12,1,themeKey==='casino'?'gold':'appliance');
      const n=Math.max(2,Math.min(7,Math.round(W/.55)));
      for(let k=0;k<n;k++){const u=-.48+(k+.5)*.96/n;b(u,.47,front*.485,.90/n,.78,.03,m);b(u,.74,front*.49,.25/n,.028,.02,'chrome');}
    }else if(/fridge|refrigerator|fryer|oven|stove|appliance|machine|commercial equipment|equipment|range|cooler|sink/.test(kind)){
      const m=themeKey==='warehouse'?'appliance':'white';
      b(0,.51,0,.98,.98,.98,m);b(0,.081,0,.94,.12,.96,'rubber');
      if(/wash/.test(kind)){
        b(0,.87,front*.485,.88,.18,.026,'steel');
        b(-.25,.87,front*.49,.30,.065,.016,'black');
        const dia=Math.min(W*.58,H*.52);
        shape(disc,X,Y+H*.48,Z+front*D*.46,dia/2,dia/2,D*.055,'chrome');
        shape(disc,X,Y+H*.48,Z+front*D*.476,dia*.40,dia*.40,D*.041,'darkglass');
      }else if(/fridge|cooler/.test(kind)||H>1.5){
        b(0,.5,front*.48,.91,.91,.035,m);b(0,.64,front*.487,.86,.025,.023,'darkwood');b(-.36,.47,front*.485,.035,.26,.024,'chrome');b(-.36,.81,front*.485,.035,.18,.024,'chrome');
      }else{
        b(0,.92,0,.94,.16,.94,'steel');b(0,.63,front*.48,.82,.16,.03,'black');b(0,.40,front*.48,.73,.32,.025,'darkglass');
        for(const u of [-.30,-.10,.10,.30])b(u,.67,front*.49,.065,.045,.02,'chrome');
      }
    }else if(/pallet|crate|box|junk|scrap|stack|carton|case/.test(kind)){
      const n=kind.includes('pallet')?5:3;
      if(kind.includes('pallet')){
        for(let k=0;k<n;k++)b(0,.05,-.42+(k+.5)*.84/n,.99,.1,.75/n,'pine');
        for(let k=0;k<3;k++)b(-.34+.34*k,.125,0,.14,.07,.95,'darkwood');
      }else{b(0,.05,0,.96,.10,.94,'darkwood');}
      const cols=Math.max(1,Math.min(3,Math.round(W/.48))),rows=Math.max(1,Math.min(3,Math.round(H/.38)));
      for(let k=0;k<rows;k++)for(let l=0;l<cols;l++){
        const u=-.46+(l+.5)*.92/cols,v=.17+(k+.5)*.80/rows;
        b(u,v,0,.87/cols,.75/rows,.90,'cardboard');
        b(u,v,front*.451,.22/cols,.14/rows,.012,'paper');
        b(u,.17+(k+.88)*.8/rows,0,.09/cols,.012,.91,'paper');
      }
    }else if(/hot tub|tub/.test(kind)){
      b(0,.37,0,1,.74,1,'darkwood');
      for(const u of [-.46,.46])b(u,.86,0,.08,.28,1,'ceramic');
      for(const q of [-.46,.46])b(0,.86,q,.84,.28,.08,'ceramic');
      b(0,.64,0,.85,.04,.84,'darkglass');
    }else if(/radiator|heater/.test(kind)){
      const n=Math.max(3,Math.min(16,Math.round(W/.10)));for(let k=0;k<n;k++)b(-.45+(k+.5)*.9/n,.53,0,.72/n,.82,.88,'appliance');
      b(0,.12,0,.96,.13,.94,'steel');b(0,.90,0,.94,.13,.94,'steel');
    }else if(/pool|plant/.test(kind)){
      cylinder(X,Y+.22*H,Z,W*.68,H*.44,D*.68,'ceramic');
      for(let k=0;k<5;k++){let a=k*Math.PI*2/5;ball(X+Math.cos(a)*W*.22,Y+H*(.62+(k%2)*.11),Z+Math.sin(a)*D*.22,W*.46,H*.30,D*.46,'green');}
    }else if(kind==='nightstand'){
      b(0,.29,0,.94,.58,.94,'walnut');b(0,.59,0,1,.1,1,'darkwood');b(0,.45,front*.48,.83,.22,.025,'walnut');b(0,.45,front*.496,.23,.026,.02,'chrome');
      // Integrated bedside lamp inside the collision footprint and height.
      cylinder(X,Y+.71*H,Z,W*.35,H*.16,D*.35,'darkwood');cylinder(X,Y+.83*H,Z,W*.10,H*.22,D*.10,'gold');cylinder(X,Y+.94*H,Z,W*.48,H*.12,D*.48,'light');
    }else if(/bed|mattress/.test(kind)){
      // A raised furniture frame with separately rounded pillows and a
      // softly folded textile surface. All dimensions stay inside authored bed footprint.
      for(const u of [-.405,.405])for(const q of [-.405,.405])b(u,.09,q,.09,.18,.09,'darkwood');
      b(0,.30,0,1,.30,1,'darkwood');b(0,.48,0,.94,.06,.94,'walnut');
      b(0,.65,0,.96,.28,.96,'paper');b(0,.77,-front*.46,1,.37,.08,'walnut');
      for(const u of [-.22,.22])ball(X+u*W,Y+.84*H,Z-front*.34*D,.40*W,.15*H,.235*D,'cream');
      const blanket=new T.PlaneGeometry(W*.955,D*.70,15,18).rotateX(-Math.PI/2),ba=blanket.attributes.position;
      for(let j=0;j<ba.count;j++){
        const x=ba.getX(j),z=ba.getZ(j),edge=Math.abs(x)/(W*.4775),hem=Math.abs(z)/(D*.35);
        const fold=.007*Math.sin(x*22+z*4)+.004*Math.cos(z*17-x*3),drape=.025*Math.max(0,(edge-.79)/.21)**2+.005*Math.max(0,(hem-.86)/.14)**2;
        ba.setY(j,fold-drape);
      }
      blanket.computeVertexNormals();const quilt=new T.Mesh(blanket,mat('fabric'));quilt.position.set(X,Y+.84*H,Z+front*.13*D);quilt.receiveShadow=true;group.add(quilt);
      // Tightly tucked side hem and decorative floor runner: no new collision or walk obstruction.
      b(0,.73,front*.13,.96,.12,.70,'fabric');
      box(X,Y+.005,Z+.4,W*1.22,.008,D*1.18,'rug');
    }else if(/television|tv|monitor/.test(kind)){
      b(0,.15,0,.98,.3,.96,'walnut');b(0,.61,-.10,.96,.77,.15,'black');b(0,.62,front*.004,.88,.68,.015,'darkglass');
    }else if(/slot|arcade/.test(kind)){
      const n=Math.max(1,Math.min(7,Math.floor(W/.68)));
      for(let k=0;k<n;k++){const u=-.5+(k+.5)/n;
        b(u,.51,0,.95/n,.98,.98,'darkwood');b(u,.87,front*.481,.82/n,.14,.035,'gold');
        b(u,.63,front*.481,.81/n,.31,.035,'darkglass');
        for(let j=0;j<3;j++)b(u+(j-1)*.23/n,.486,front*.49,.18/n,.035,.014,['gold','redvelvet','coollight'][(k+j)%3]);
        b(u,.31,front*.48,.81/n,.07,.035,'chrome');b(u,.11,0,.94/n,.08,.96,'black');
      }
    }else if(/cash|ledger|safe/.test(kind)){
      // Decorative fictional story prop only: no technical depiction.
      b(0,.5,0,1,1,1,'darkwood');
    }else{
      // Generic fixture fallback: plain furniture envelope with a separate
      // visible base and top; never fills an unregistered walkable area.
      const m=themeKey==='warehouse'?'steel':themeKey==='casino'?'darkwood':'walnut';
      b(0,.43,0,.97,.86,.96,m);b(0,.93,0,1,.14,1,m);
      if(H>.75)handles(2);
    }
    activeItem=null;
  }
  (layout.obstacles||[]).forEach(furnishing);
  if(Array.isArray(layout.props)){for(const [i,r] of layout.props.entries())if(r?.decorative===true&&rect(r)&&r.h>0&&(layout.obstacles||[]).some(o=>rect(o)&&Math.abs(r.x-o.x)+r.w/2<=o.w/2+.001&&Math.abs(r.z-o.z)+r.d/2<=o.d/2+.001&&(r.y??0)>=(o.y??0)+o.h-.03))furnishing(r,i);}
  // Concealed room lighting and modeled fixtures: bounded light count on Low.
  // Lamps are placed well above the playable capsule, with no new obstructions.
  const roomFloors=useFloors.filter(rect);
  const ambient=new T.HemisphereLight(theme.fill,0x8e8172,themeKey==='warehouse'?1.25:themeKey==='casino'?1.02:themeKey==='basement'?.86:1.13);ambient.name='room-diffuse';group.add(ambient);
  const maxLights=themeKey==='warehouse'?5:4;
  let lamps=0;
  for(const r of roomFloors){
    if(lamps>=maxLights)break;
    const y=r.y??0,h=r.ceilingHeight??layout.ceilingHeight??theme.height;
    const run=Math.min(maxLights-lamps,Math.max(1,Math.ceil((r.w*r.d)/65)));
    for(let i=0;i<run;i++){
      const cols=run===1?1:Math.min(3,Math.ceil(Math.sqrt(run*r.w/r.d))),rows=Math.ceil(run/cols);
      const x=r.x+(cols===1?0:((i%cols+.5)/cols-.5)*r.w*.78),z=r.z+(rows===1?0:((Math.floor(i/cols)+.5)/rows-.5)*r.d*.78);
      const height=y+h-.19;
      const home=themeKey==='home',light=new T.PointLight(home?0xffefd7:theme.light,themeKey==='warehouse'?25:themeKey==='casino'?42:themeKey==='basement'?18:home?17:19,Math.max(8,h*3.6),2);
      // The home windows are on the outer walls; keep the luminous practical
      // centered but the day's dominant illumination off-axis at window height.
      const lightX=home?Math.max(.55,r.x-r.w*.34):x;
      light.position.set(lightX,home?y+Math.min(2.1,h-.38):height,z);light.castShadow=false;group.add(light);lamps++;
      if(themeKey==='warehouse'){
        box(x,height+.11,z,1.5,.12,.40,'steel');box(x,height+.039,z,1.36,.027,.31,'coollight');
      }else if(themeKey==='casino'){
        cylinder(x,height+.10,z,.88,.12,.88,'gold');cylinder(x,height-.02,z,.74,.15,.74,'light');
        for(let k=0;k<5;k++){const a=k*Math.PI*2/5;ball(x+Math.cos(a)*.28,height-.09,z+Math.sin(a)*.28,.09,.18,.09,'gold');}
      }else{
        cylinder(x,height+.09,z,.46,.08,.46,'darkwood');cylinder(x,height,z,.39,.11,.39,'light');
      }
    }
  }
  // One original typographic sign, placed flush on a long authoritative
  // wall. No photographs or third-party fonts, no mapped-security details.
  function sign(text){
    const walls=(layout.walls||[]).filter(r=>rect(r)&&r.h>=2.1&&Math.max(r.w,r.d)>=2.4);
    if(!walls.length)return;
    const back=walls.filter(r=>r.w>r.d&&Math.abs(r.z-layout.depth)<.25);
    const candidates=back.length?back:walls;
    const r=candidates.reduce((a,b)=>Math.max(a.w,a.d)>Math.max(b.w,b.d)?a:b);
    const floor=useFloors.reduce((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)<Math.hypot(b.x-r.x,b.z-r.z)?a:b);
    const c=canvasFor(512,128);if(!c)return;const context=c.getContext('2d');if(!context)return;
    const casino=themeKey==='casino';context.fillStyle=casino?'#432733':themeKey==='warehouse'?'#293c46':'#49443b';context.fillRect(0,0,512,128);
    context.strokeStyle=casino?'#c9ad73':'#c2c4b7';context.lineWidth=3;context.strokeRect(8,8,496,112);
    context.fillStyle=casino?'#f2deab':'#eee8d9';context.textAlign='center';context.textBaseline='middle';context.font=casino?'bold 33px Georgia, serif':'bold 31px system-ui, sans-serif';context.fillText(text,256,64,465);
    const map=new T.CanvasTexture(c);if(T.SRGBColorSpace)map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(Math.min(2.65,Math.max(r.w,r.d)*.76),.51),new T.MeshStandardMaterial({map,roughness:.8,metalness:0,side:T.DoubleSide}));
    const long=r.w>r.d,dx=floor.x-r.x,dz=floor.z-r.z;
    mesh.position.set(r.x+(long?0:(Math.sign(dx)||1)*(r.w/2+.013)),(r.y??0)+Math.min(r.h-.29,themeKey==='warehouse'?3.34:2.16),r.z+(long?(Math.sign(dz)||1)*(r.d/2+.013):0));
    mesh.rotation.y=long?(dz>=0?0:Math.PI):(dx>=0?Math.PI/2:-Math.PI/2);group.add(mesh);
  }
  if(layout.id==='greg'){
    // Real workshop-scale bay demarcation and oil stains only on the
    // fictional floor. Central walk aisle (x15–21) remains open.
    for(const x of [5,13,23,31])box(x,.008,13.5,.105,.01,11.5,'safetyYellow');
    for(const x of [9,27])for(const z of [8.1,18.9])box(x,.009,z,7.9,.009,.105,'safetyYellow');
    for(const [x,z,w,d] of [[7,12.3,4.0,5.0],[28,13.2,3.9,4.1],[9,18,2.4,2.3],[25,7,2,1.5],[13,21,2.4,2.8]])shape(shadowPlane,x,.012,z,w,.01,d,'shadow');
    // Overhead air-line and electrical distribution remain well above
    // capsule height; no new collisions or expensive point lights.
    for(const x of [4.5,31.5]){box(x,4.96,13.5,.16,.16,25.7,'workRed');for(let z=3;z<26;z+=4){box(x,5.14,z,.25,.22,.15,'steel');box(x,4.69,z,.14,.46,.14,'steel');}}
    for(const z of [6,13.5,21])for(const x of [8,18,28]){box(x,5.63,z,2,.10,.47,'steel');box(x,5.55,z,1.84,.065,.34,'coollight');}
    // Original labels, one atlas shared by three wall signs.
    const c=canvasFor(768,128),cx=c?.getContext('2d');if(cx){
      const labels=['SERVICE BAY 01','PARTS & HYDRAULICS','SERVICE BAY 02'];
      for(let i=0;i<3;i++){cx.fillStyle=i===1?'#394d57':'#a47c32';cx.fillRect(i*256,0,256,128);cx.strokeStyle='#e6d8b0';cx.strokeRect(i*256+5,5,246,118);cx.fillStyle='#f4eee0';cx.font='bold 22px sans-serif';cx.textAlign='center';cx.fillText(labels[i],i*256+128,55,241);cx.font='14px sans-serif';cx.fillText('GREG’S PLOW PALACE',i*256+128,91);}
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const material=new T.MeshStandardMaterial({map:tex,roughness:.85});
      for(let i=0;i<3;i++){const g=new T.PlaneGeometry(3.2,1.0),uv=g.attributes.uv;for(let j=0;j<uv.count;j++)uv.setX(j,(uv.getX(j)+i)/3);const mesh=new T.Mesh(g,material);mesh.rotation.y=Math.PI;mesh.position.set([8,18,28][i],3.25,26.87);group.add(mesh);}
    }
  }
  // Fixture-scale visual details remain attached to solid walls and ceilings.
  // These are generic fictional finishes, not real-building surveys.
  if(themeKey==='warehouse'){
    const y=useFloors[0]?.y??0,height=useFloors[0]?.ceilingHeight??4.5;
    // Painted structural girts and fluorescent fixtures give the warehouse
    // recognizable industrial scale; the beam undersides are above reach.
    const n=Math.max(2,Math.min(5,Math.floor(layout.depth/4.5)));
    for(let i=0;i<n;i++)box(layout.width/2,y+height-.11,(i+.5)*layout.depth/n,layout.width-.2,.18,.16,'steel');
    const doorX=layout.width*.5,dW=Math.min(3.4,layout.width*.28),doorH=2.85,Z=layout.depth-.119;
    box(doorX,y+doorH/2,Z,dW+.13,doorH+.12,.016,'steel');
    for(let k=0;k<15;k++)box(doorX,y+(k+.5)*doorH/15,Z-.012,dW,doorH/15-.008,.018,k%4===0?'appliance':'steel');
    box(doorX,y+.13,Z-.024,dW,.14,.024,'rubber');
  } else if(themeKey==='home'||themeKey==='cleanout'||themeKey==='basement'){
    // A pair of small locally generated framed prints, flush on wall faces.
    // Original landscape shapes evoke western New York without copying a photo.
    const wallCandidates=(layout.walls||[]).filter(r=>rect(r)&&r.w>2&&r.w>r.d&&r.h>2&&r.z>.2&&r.z<layout.depth-.2&&(r.y??0)>=0);
    const printCanvas=canvasFor(256,192),ctx=printCanvas?.getContext('2d');
    if(ctx){
      const grad=ctx.createLinearGradient(0,0,0,192);grad.addColorStop(0,'#aabec2');grad.addColorStop(.54,'#e5d1ae');grad.addColorStop(.55,'#7e9277');grad.addColorStop(1,'#515d52');ctx.fillStyle=grad;ctx.fillRect(0,0,256,192);
      ctx.fillStyle='#758d9a';ctx.beginPath();ctx.moveTo(0,100);ctx.lineTo(64,95);ctx.lineTo(99,122);ctx.lineTo(256,127);ctx.lineTo(256,159);ctx.lineTo(108,151);ctx.lineTo(0,144);ctx.closePath();ctx.fill();
      const ra=rng(745);for(let i=0;i<11;i++){const x=ra()*256,h=14+ra()*28;ctx.fillStyle='#526554';ctx.beginPath();ctx.moveTo(x-7,104);ctx.lineTo(x,104-h);ctx.lineTo(x+8,104);ctx.fill();ctx.fillStyle='#786958';ctx.fillRect(x-1,103,2,7);}
      const tex=new T.CanvasTexture(printCanvas);if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;
      const artMat=new T.MeshStandardMaterial({map:tex,roughness:.88,side:T.DoubleSide});
      for(const r of wallCandidates.slice(0,2)){
        const W=Math.min(.75,r.w*.45),H=W*.68,Z=r.z-r.d/2-.016,Y=(r.y??0)+1.62;
        box(r.x,Y,Z+.005,W+.09,H+.09,.016,'darkwood');
        box(r.x,Y,Z-.005,W+.035,H+.035,.011,'paper');
        const print=new T.Mesh(new T.PlaneGeometry(W,H),artMat);print.position.set(r.x,Y,Z-.014);print.rotation.y=Math.PI;group.add(print);
        if(themeKey==='home'){
          const back=r.z+r.d/2+.016;box(r.x,Y,back-.005,W+.09,H+.09,.016,'darkwood');box(r.x,Y,back+.005,W+.035,H+.035,.011,'paper');
          const other=new T.Mesh(new T.PlaneGeometry(W,H),artMat);other.position.set(r.x,Y,back+.014);group.add(other);
        }
      }
      if(themeKey==='home'&&layout.id==='home'){
        for(const x of [4.0,5.0]){
          const z=layout.depth-.125,y=1.62,w=.66,h=.47;
          box(x,y,z,w+.075,h+.075,.025,'darkwood');box(x,y,z-.017,w+.025,h+.025,.009,'paper');
          const framed=new T.Mesh(new T.PlaneGeometry(w,h),artMat);framed.position.set(x,y,z-.023);framed.rotation.y=Math.PI;group.add(framed);
        }
      }
    }
  } else if(themeKey==='casino'){
    const y=useFloors[0]?.y??0;
    for(const x of [.115,layout.width-.115])for(let i=0;i<4;i++){
      const z=(i+.5)*layout.depth/4;box(x,y+2.3,z,.02,.51,.16,'gold');
      box(x,y+2.34,z,.034,.31,.23,'light');
      box(x,y+2.55,z,.048,.05,.27,'gold');box(x,y+2.13,z,.048,.05,.27,'gold');
    }
  }
  // Solid scenery door on the front wall. Gameplay portal is an explicit
  // interaction at entry; the door is decoration flush to its wall.
  if(layout.entry){
    const X=layout.entry.x,Y=layout.entry.y??0,Z=.111,doorW=themeKey==='warehouse'?1.5:1.22,doorH=2.13;
    box(X,Y+doorH/2,Z,doorW+.16,doorH+.10,.025,theme.trim);
    box(X,Y+doorH/2,Z+.018,doorW,doorH,.016,themeKey==='warehouse'?'steel':'darkwood');
    box(X,Y+doorH*.72,Z+.029,doorW*.76,doorH*.28,.006,themeKey==='warehouse'?'darkglass':'walnut');
    box(X,Y+doorH*.24,Z+.03,doorW*.76,doorH*.31,.006,themeKey==='warehouse'?'appliance':'walnut');
    box(X+doorW*.33,Y+.99,Z+.047,.085,.048,.035,'chrome');
    const c=canvasFor(256,80),ctx=c?.getContext('2d');
    if(ctx){ctx.fillStyle='#31583d';ctx.fillRect(0,0,256,80);ctx.strokeStyle='#d8ebd7';ctx.lineWidth=3;ctx.strokeRect(4,4,248,72);ctx.fillStyle='#eef4e7';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 34px system-ui, sans-serif';ctx.fillText('EXIT',128,40);
      const tex=new T.CanvasTexture(c);if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;
      const mesh=new T.Mesh(new T.PlaneGeometry(.56,.18),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false}));mesh.position.set(X,Y+2.35,Z+.02);group.add(mesh);
    }
  }
  if(themeKey==='warehouse')sign(layout.id==='greg'?'GREG’S PLOW PALACE  ·  WORKSHOP':layout.id==='freight'?'RECEIVING  ·  EQUIPMENT':'RSF  ·  COMMERCIAL FREIGHT');
  else if(themeKey==='casino')sign('GENESEE CROWN');
  // Group identical static geometries/materials into batched draw calls.
  for(const {geo,material,list,parent} of batches.values()){
    const mesh=new T.InstancedMesh(geo,material,list.length);mesh.name='interior-static-'+material.uuid;list.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=true;mesh.computeBoundingBox?.();mesh.computeBoundingSphere?.();parent.add(mesh);
  }
  group.userData.staticInstances=[...batches.values()].reduce((n,b)=>n+b.list.length,0);
  // Explicit dispose is available to scene owners on unload; shared resources
  // are only shared within one generated group.
  group.userData.dispose=()=>{const gs=new Set(),ms=new Set(),ts=new Set();
    group.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);if(m.map)ts.add(m.map);}}});
    for(const t of textures.values())ts.add(t);for(const g of gs)g.dispose();for(const m of ms)m.dispose();for(const t of ts)t.dispose();
  };
  return group;
}
