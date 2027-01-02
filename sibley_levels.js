// Metres relative to the Mercantile floor. Storey spacing follows scene.py's
// tower (G - sidewalk offset, then FT). Plans and compromises in INTERIOR_PROGRESS.
export const decks=[0,6.69,10.45,14.21,17.97,21.73];
const base=11.98;
const titles=['BUSINESS LOBBY','MORTIMER • OFFICES','ST. JOE’S • OFFICES','SWBR • OFFICES','BANDWIDTH • LOFTS','NEXTCORPS'];
const colours=[0x154641,0x144762,0x913b29,0x4d5356,0x285460,0x164667];
// Public paths and representative rooms. Each rectangle shares a full or
// partial edge with another. Floor, walls, openings and movement use one plan.
const plans=[
 [[40,40,94,45],[44,45,49,51],[52,36,58,40],[70,36,90,40]],
 [[4,40,104,45],[4,45,28,49],[29,45,34,58],[34,54,48,58],[48,50,57,58],
  [57,45,62,58],[34,27,49,40],[49,32,56,40],[66,32,72,40],[85,30,95,40],[98,45,104,57]],
 [[38,40,94,45],[38,22,43,40],[57,22,62,40],[43,22,57,26],[62,33,70,40],[72,33,88,40],[88,45,94,56]],
 [[42,40,92,45],[42,28,54,40],[42,15,54,28],[59,45,69,51],[69,48,74,51],[86,25,92,40]],
 [[4,40,99,45],[35,26,47,40],[12,35,22,40],[52,32,64,40],[90,45,99,53],[95,32,99,40]],
 [[68,40,100,45],[68,45,74,63],[74,57,96,63],[91,45,96,57],[96,50,103,57],
  [68,30,89,40],[78,18,89,30],[92,32,98,40],[82,63,96,71]]
];
const inside=(rects,x,y)=>rects.some(([a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d);
const clamp=t=>Math.min(1,Math.max(0,t));
const closest=(z,heights=decks)=>heights.reduce((best,h,i)=>Math.abs(h-z)<Math.abs(heights[best]-z)?i:best,0);
const shaft=(x,y)=>x>=82&&x<=86&&y>=45&&y<=49;
const stairs=(x,y)=>x>=74&&x<=80&&y>=45&&y<=55;
function flight(x,y,z){
  const t=y>=52?.5:x<77?(y-45)/14:1-(y-45)/14;
  const heights=decks.slice(1).map((top,i)=>decks[i]+t*(top-decks[i]));
  return heights[closest(z,heights)];
}
export function sibleyLevels(T,hall,low){
  const box=new T.BoxGeometry(), pose=new T.Object3D(), levels=[], blocks=plans.map(()=>[]);
  const finish=new T.MeshBasicMaterial();
  finish.customProgramCacheKey=()=>'sibley-stone-2';
  // Tiled stone, near-wall shading, warm light pools and reflected ceiling strips.
  finish.onBeforeCompile=s=>{
    const vars='varying vec3 rp,rn,eye;\n';
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rp=(instanceMatrix*vec4(position,1.)).xyz;
      rn=normalize(mat3(instanceMatrix)*normal);
      eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-rp;`);
    s.fragmentShader=vars+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(rn),v=normalize(eye);
      vec2 uv=abs(n.y)>.6?rp.xz:abs(n.x)>.6?rp.zy:rp.xy;
      vec2 p=mod(rp.xz,4.)-2.;
      float pool=1./(1.+.58*dot(p,p));
      vec3 c=diffuseColor.rgb;
      float light=.57+.32*n.y+.12*n.x+.08*n.z;
      if(abs(n.y)<.6) light*=.56+.44*smoothstep(0.,.85,rp.y);
      bool oak=c.r>c.g*1.75&&c.g>.055;
      vec2 scale=oak?vec2(.39,5.5):vec2(.8,1.6);
      vec2 tile=abs(fract(uv*scale)-.5);
      float pat=1.-.14*smoothstep(.484,.50,max(tile.x,tile.y));
      vec2 q=floor(uv*scale);
      if(oak)pat+=.057*sin(uv.y*211.+sin(uv.x*2.+uv.y*39.));
      pat+=.045*sin(q.x*41.+q.y*97.);
      diffuseColor.rgb=c*light*pat*(vec3(.76,.81,.88)+vec3(.86,.68,.46)*pool);
      if(n.y>.8){
        vec3 r=reflect(-v,n);
        vec2 glint=mod(rp.xz+r.xz*3./max(.01,r.y),4.)-2.;
        diffuseColor.rgb+=vec3(.21,.18,.13)*exp(-dot(glint,glint)*3.)*(1.-v.y);
      }`);
  };
  const lamp=new T.MeshBasicMaterial({toneMapped:false}), wood=0x835336, trim=0xc7a365, cream=0xeee8dc, dark=0x262b2c;
  function batch(group){
    const sets=[[],[]];
    function add(x,y,h,w,d,z,color,lit=false,tilt=0){
      pose.position.set(x,h,-y);pose.scale.set(w,z,d);pose.rotation.x=tilt;pose.updateMatrix();
      sets[+lit].push([pose.matrix.clone(),color]);
    }
    function label(x,y,h,w,title,angle=0,bg='#163836'){
      const c=document.createElement('canvas');c.width=low?384:768;c.height=c.width/5;
      const g=c.getContext('2d'),W=c.width,H=c.height;
      g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle='#cea76a';g.lineWidth=3;
      g.strokeRect(5,5,W-10,H-10);g.fillStyle='#fff2d7';g.textAlign='center';
      g.font='bold '+H*.42+'px Georgia';g.fillText(title,W/2,H*.65,W-30);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      const m=new T.Mesh(new T.PlaneGeometry(w,w/5),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
      m.position.set(x,h,-y);m.rotation.y=angle;group.add(m);
    }
    function done(){
      sets.forEach((rows,k)=>{
        if(!rows.length)return;
        const m=new T.InstancedMesh(box,k?lamp:finish,rows.length);
        rows.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(c));});
        group.add(m);
      });
    }
    return {add,label,done};
  }
  const root=(name,h)=>{
    const g=new T.Group();g.name=name;g.position.y=h;hall.add(g);return g;
  };
  for(const [i,rects] of plans.entries()){
    const level=root('Sibley '+(i+1),decks[i]), {add,label,done}=batch(level);
    levels.push(level);
    const H=i===0?4.41:i===4?2.82:3.18, accent=colours[i];
    const open=(x,y)=>inside(rects,x,y)||shaft(x,y)||stairs(x,y)||(!i&&x<40&&y>40&&y<45);
    // Merge consecutive exposed metre-wide sections into one wall.
    function edge(x,y,dx,dy,len,nx,ny){
      let start=-1;
      for(let j=0;j<=len;j++){
        const gap=j===len||open(x+(j+.5)*dx+.1*nx,y+(j+.5)*dy+.1*ny);
        if(!gap&&start<0)start=j;
        if(!gap||start<0)continue;
        const l=j-start,X=x+(start+l/2)*dx,Y=y+(start+l/2)*dy;
        for(const [h,thick,t,c] of [[H/2,.14,H,cream],[.48,.18,.96,accent],[1,.21,.055,trim],[.09,.22,.18,dark],[H-.12,.25,.23,wood]]){
          add(X,Y,h,dx?l:thick,dy?l:thick,t,c);
        }
        for(let a=start+2;a<j-.6;a+=4){
          const px=x+a*dx,py=y+a*dy;
          add(px,py,1.86,dx?.37:.25,dy?.37:.25,1.2,wood);
          add(px-nx*.15,py-ny*.15,1.86,.13,.13,.83,0xffe8bd,true);
        }
        start=-1;
      }
    }
    for(const [a,b,c,d] of rects){
      const x=(a+c)/2,y=(b+d)/2,w=c-a,l=d-b;
      add(x,y,-.07,w,l,.14,i===5?0xc9c4b9:0xded4c6);
      add(x,y,H+.06,w,l,.12,cream);
      edge(a,b,1,0,w,0,-1);edge(a,d,1,0,w,0,1);
      edge(a,b,0,1,l,-1,0);edge(c,b,0,1,l,1,0);
      for(let u=a+2;u<c;u+=4){
        add(u,y,H-.09,.12,l,.18,dark);
        for(let v=b+2;v<d;v+=4)add(u,v,H-.2,.31,1.86,.07,0xffedca,true);
      }
    }
    const [left,,right]=rects[0];
    for(const y of [40.55,44.45])add((left+right)/2,y,.005,right-left,.045,.01,trim);
    // Open office suites with communal worktables and upholstered seats.
    function table(x,y){
      blocks[i].push([x-2.24,y-1.6,x+2.24,y+1.6]);
      add(x,y,.79,4,1.25,.1,wood);
      for(const side of [-1,1]){
        add(x+side*1.75,y,.37,.09,1.1,.74,dark);
        for(const off of [-1.36,0,1.36]){
          add(x+off,y+side*1.06,.46,.64,.61,.12,accent);
          add(x+off,y+side*1.32,.74,.64,.1,.63,accent);
          add(x+off,y+side*1.06,.21,.14,.14,.42,dark);
          add(x+off,y+side*.28,.85,.36,.24,.018,cream);
        }
      }
      add(x,y,2.26,3.4,.16,.1,0xffefc5,true);
      for(const s of [-1,1])add(x+s*1.4,y,(H+2.26)/2,.025,.025,H-2.26,dark);
    }
    const work=[[[80,38]],[[41,33],[90,35]],[[79,36]],[[48,21],[48,31]],[[41,32],[58,36]],[[83,35],[83,24],[87,67],[99,53]]];
    for(const p of work[i])table(...p);
    // Reception and the blue-seat break area use the architect's NextCorps
    // photography for finishes. Their locations within these suites are estimates.
    if(i===5){
      for(let k=0;k<34;k++)add(83.5,18.16+k*.33,.003,10.9,.016,.006,0x877f76);
      for(let k=0;k<6;k++)add(79.4+k*1.53,20+(k%3)*3,.009,.31,2.65,.01,0xfac82d);
      for(let j=0;j<13;j++){
        add(88.87,23.6,.12+j*.228,.09,10.5,.224,[0xaf7547,0x965f36,0xcb955e,0xbc844e][j%4]);
      }
      add(88.77,23.6,1.75,.12,2.84,1.62,dark);
      add(88.69,23.6,1.75,.05,2.72,1.48,0x143449);
      for(let j=0;j<7;j++){
        const x=71+j*1.11;
        add(x,31.05,.66,1.08,1.72,1.32,0xada69c);
        add(x,31.05,1.38,1.08,1.72,.07,0xf3f0e6);
        add(x,31.05,2.12,1.08,1.72,1.25,cream);
        add(x,31.05,1.56,1.08,1.76,.24,0x13638f);
        add(x,33.03,.86,.62,.63,.11,0x0088ca);
        add(x,33.33,1.12,.62,.08,.52,0x0088ca);
        for(const o of [-.25,.25])add(x+o,33.03,.41,.036,.49,.82,dark);
        add(x,32.23,2.63,.028,.028,1.1,dark);add(x,32.23,2.07,.14,.14,.12,0xffedc8,true);
      }
      add(74.34,32.09,1.11,7.88,1.31,.1,wood);
      blocks[i].push([70.2,30,78.3,33.5]);
      for(const x of [70,77,84]){
        add(x,39.4,1.59,.35,.38,3.18,cream);
        blocks[i].push([x-.34,39.04,x+.34,39.76]);
      }
      for(const y of [48,52,56]){
        add(71,y,.012,5.9,.35,.01,0xe2b634);
        add(68.16,y,1.64,.08,3.96,1.16,0x075d8f);
      }
    }
    if(i===0){
      add(90.98,42.47,.52,1.45,3.36,1.04,wood);
      add(90.98,42.47,1.07,1.63,3.58,.1,cream);
      for(let n=0;n<28;n++) add(90.24,40.9+n*.116,.53,.05,.04,.98,trim);
      add(91.13,42.47,1.33,.12,.15,.45,dark);
      add(91.13,42.47,1.55,.06,.91,.49,dark);
      label(93.86,42.5,2.28,4.1,'S I B L E Y   S Q U A R E',-Math.PI/2);
      blocks[i].push([90,40.52,91.96,44.42]);
    }
    if(i>0){
      for(const [x,y] of work[i]){
        for(const dx of [-1.36,1.36]){
          add(x+dx,y,1,.06,.09,.38,dark);
          add(x+dx,y,1.22,.67,.06,.42,dark);
          add(x+dx,y-.037,1.22,.62,.012,.37,0x567487,true);
        }
      }
    }
    const names=[
      [[55,36.13,'GALLERY'],[46.5,50.87,'BIKE STORAGE'],[90,44.85,'BUSINESS LOBBY']],
      [[41,27.14,'READY'],[90,30.14,'HALEY & ALDRICH'],[18,48.86,'MORTIMER STREET GARAGE']],
      [[80,33.14,'OFFICES'],[91,55.86,'LIBERTY LOFTS']],
      [[48,15.14,'SWBR'],[64,50.86,'LIBERTY LOFTS']],
      [[41,26.14,'BANDWIDTH'],[58,32.14,'LIBERTY LOFTS']],
      [[83,18.14,'NEXTCORPS'],[89,70.86,'MEETING ROOM']]
    ];
    for(const [x,y,name] of names[i])label(x,y,1.99,3.8,name,y<40?Math.PI:0);
    label(84,44.77,2.58,3.5,'0'+(i+1)+'   /   '+titles[i]);
    for(const x of [82.21,85.79])add(x,45,1.17,.45,.3,2.34,wood);
    add(84,45,(2.31+H)/2,4,.32,H-2.31,accent);
    for(const [x,t] of [[75.5,i<5?'UP  ↑':'06'],[78.5,i?'DOWN  ↓':'01']]){
      label(x,44.81,2.56,2.34,t);
      add(x,45,2.65,3,.23,.72,accent);
      if((x<77&&i===5)||(x>77&&!i))add(x,45,1.3,3,.16,2.6,cream);
    }
    for(let x=left+6;x<74;x+=18){
      label(x,42.5,2.38,3.7,'STAIRS   •   LIFT',-Math.PI/2);
      label(x+.04,42.5,2.38,3.7,i?'0'+(i+1)+'   /   '+titles[i]:'EAST MAIN   •   ATRIUM',Math.PI/2);
      add(x,42.5,(H+2.73)/2,.05,.05,H-2.73,dark);
    }
    done();
  }
  const stair=root('Business stairs',0), b=batch(stair), top=decks[5]+3.2;
  for(const x of [74,80])b.add(x,50,top/2,.15,10,top,0xd4ccbc);
  b.add(77,55,top/2,6,.18,top,cream);
  b.add(77,50,top,6,10,.14,cream);
  b.add(77,48.5,top/2,.16,7,top,0xd4ccbc);
  for(let i=0;i<5;i++){
    const h=decks[i],rise=(decks[i+1]-h)/2,n=Math.ceil(rise/.175),mid=h+rise;
    b.add(77,53.5,mid-.09,6,3,.18,0xd0c8bb);
    b.add(77,54.79,mid+2.65,2.7,.16,.1,0xfff2d8,true);
    b.label(77,54.88,mid+1.63,2.5,'0'+(i+1)+'    /    0'+(i+2));
    if(!i)b.add(77,45,4.84,6,.15,3.7,cream);
    for(const side of [-1,1]){
      const x=77+side*1.5;
      for(let j=0;j<n;j++){
        const y=48.5-side*((j+.5)/n-.5)*7,z=mid+(side<0?-rise:0)+(j+.5)*rise/n;
        b.add(x,y,z-.095,2.98,7/n+.005,.19,0xb2a998);
        b.add(x,y+side*(3.5/n-.04),z+.006,2.98,.08,.012,trim);
      }
      for(const offset of [-1.3,1.3])
        b.add(x+offset,48.5,mid+side*rise/2+.92,.085,Math.hypot(7,rise),.09,wood,false,-side*Math.atan(rise/7));
    }
  }
  b.done();
  const cab=root('Business elevator',0), car=batch(cab);
  car.add(84,47,-.08,4,4,.16,dark);car.add(84,47,2.86,4,4,.14,cream);
  car.add(84,47,2.76,3,2.9,.05,0xfff3db,true);
  car.add(84,49,1.4,4,.16,2.8,wood);
  car.label(84,48.84,1.65,3,'S I B L E Y   S Q U A R E');
  for(const side of [-1,1]){
    car.add(84+side*2,47,1.4,.18,4,2.8,wood);
    car.add(84+side*1.83,47,.95,.085,3.8,.085,trim);
    for(let k=0;k<8;k++)car.add(84+side*1.89,45.2+k*.5,1.4,.04,.035,2.8,trim);
  }
  car.done();
  const doors=[-1,1].map(()=>{
    const door=new T.Mesh(box,new T.MeshBasicMaterial({color:0x786757}));
    door.scale.set(2,2.87,.09);cab.add(door);return door;
  });
  let ride=null, occupied=-1, panel;
  function select(level){
    if(ride||occupied<0||!Number.isInteger(level)||level<0||level>=6||level===occupied)return false;
    ride={from:decks[occupied],to:decks[level],elapsed:0,duration:1.2+Math.abs(decks[level]-decks[occupied])/3};
    return true;
  }
  function controls(i){
    if(i===occupied)return;
    occupied=i;
    if(i<0){if(panel)panel.hidden=true;return;}
    if(!panel && globalThis.document?.body){
      panel=document.createElement('div');
      panel.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:16%;padding:8px;border:1px solid #bf995b;border-radius:9px;background:#152b2bf5;z-index:55;color:#fff1ce;text-align:center;font:13px Georgia;white-space:nowrap';
      panel.setAttribute('aria-label','Sibley Square elevator');
      panel.onpointerdown=e=>e.stopPropagation();
      document.body.appendChild(panel);
      window.addEventListener('keydown',e=>{
        if(occupied<0||e.repeat||e.ctrlKey||e.altKey||e.metaKey||!/^Digit[1-6]$/.test(e.code)||/INPUT|TEXTAREA/.test(e.target?.tagName))return;
        e.stopImmediatePropagation();e.preventDefault();select(Number(e.code.slice(-1))-1);
      },true);
    }
    if(!panel)return;
    panel.hidden=false;panel.replaceChildren('SIBLEY   /   '+titles[i],document.createElement('br'));
    decks.forEach((_,j)=>{
      const btn=document.createElement('button');btn.textContent=j+1;btn.title=titles[j];
      btn.style.cssText='width:36px;height:36px;border:1px solid #bc9c66;border-radius:50%;margin:7px 2px 0;color:white;background:'+(i===j?'#99612d':'#233e40');
      btn.onclick=()=>select(j);panel.appendChild(btn);
    });
  }
  function advance(x,y,me,dt){
    if(!shaft(x,y)||y<45.85||me.z<base-.4||me.z>base+24){
      controls(-1);ride=null;return false;
    }
    if(!ride){
      const i=closest(me.z-base);
      controls(me.grounded&&Math.abs(me.z-base-decks[i])<.12?i:-1);return false;
    }
    const r=ride;r.elapsed+=dt;
    const t=clamp((r.elapsed-.6)/r.duration);
    me.z=me.drawZ=r.height=base+r.from+(r.to-r.from)*t*t*(3-2*t);
    me.vx=me.vy=me.vz=me.speed=0;me.grounded=true;
    if(r.elapsed>=r.duration+1.2){ride=null;controls(closest(me.z-base));}
    return true;
  }
  function query(x,y,worldZ,solid){
    const z=worldZ===Infinity?0:worldZ-base;
    if(z< -1||z>24.75||x<3||x>105||y<14||y>72)return null;
    if(stairs(x,y)){
      if(solid)return x<74.21||x>79.79||y>54.7||(y<52.2&&Math.abs(x-77)<.23)||
        (y<52&&((x>77&&z<1.65)||(x<77&&z>decks[5]-.72)));
      return base+flight(x,y,z);
    }
    const i=closest(z), h=decks[i];
    if(shaft(x,y))return solid?Math.abs(x-84)>(y<45.38?1.31:1.7)||y>48.68:(ride?.height??base+h);
    if(i===0&&x<40)return null;
    const rooms=plans[i];
    if(!inside(rooms,x,y))return null;
    if(!solid)return base+h;
    const clear=(a,b)=>inside(rooms,a,b)||stairs(a,b)||shaft(a,b)||(!i&&a<40&&b>40&&b<45);
    return !clear(x-.24,y)||!clear(x+.24,y)||!clear(x,y-.24)||!clear(x,y+.24)||blocks[i].some(([a,b,c,d])=>x>a&&x<c&&y>b&&y<d);
  }
  function show(x,y,z){
    const h=z-base, i=closest(h), active=h>4||x>39;
    levels.forEach((g,j)=>g.visible=Math.abs(h-decks[j])<3.6||((stairs(x,y)||!!ride)&&Math.abs(h-decks[j])<6.8));
    stair.visible=active;
    cab.visible=active;
    cab.position.y=ride?h:decks[i];
    const shut=ride?clamp(Math.min(ride.elapsed,ride.duration+1.2-ride.elapsed)/.6):0;
    doors.forEach((d,k)=>{
      d.visible=shut>0;
      d.position.set(84+(k?1:-1)*(3-2*shut),1.415,-45.14);
    });
  }
  show(10,0,base);
  return {query,advance,show,select};
}
