import {Footsteps,soundCue} from './sfx.js?v=5abae64f22';
import {interiorTheme} from './architecture_core.js?v=5abae64f22';
import {mercantileDoor} from './sibley.js?v=5abae64f22';
// Local county suites. Match the intended lobby to a loaded exterior, never a parked car.
// The fitted rectangle has no surveyed street side. Prefer the original
// lobby, then try the other sides when it faces a blockage or setback.
const anchors = new WeakMap();
function sides(s) {
  if (!anchors.has(s)) {
    const [x,y]=s.center, dx=x-s.front[0], dy=y-s.front[1];
    const k=s.width/(2*Math.hypot(dx,dy));
    anchors.set(s,[s.front,[x+dx,y+dy],[x-dy*k,y+dx*k],[x+dy*k,y-dx*k]]);
  }
  return anchors.get(s);
}

export function entrance(s, building, inside, clear) {
  const [x,y] = s.center, ring = building.rings[0];
  if (building.parked || !inside(x,y,ring) ||
      building.rings.slice(1).some(h => inside(x,y,h))) return null;
  for (const side of sides(s)) {
    const match=matchEdge(s,side,ring,inside,clear);
    if (match) return {...match, theme:interiorTheme(building.f)};
  }
  return null;
}

function matchEdge(s,[fx,fy],ring,inside,clear) {
  let best = null;
  for (let i=0; i<ring.length; i++) {
    const [a,b] = ring[i], [c,d] = ring[(i+1)%ring.length];
    const len = Math.hypot(c-a,d-b);
    if (len<2) continue;
    const u=(c-a)/len, v=(d-b)/len;
    const t=Math.max(1,Math.min(len-1,(fx-a)*u+(fy-b)*v));
    const px=a+t*u, py=b+t*v, dist=Math.hypot(px-fx,py-fy);
    if (dist>12 || dist>= (best?.dist ?? Infinity)) continue;
    const sign=inside(px-v*.1,py+u*.1,ring) ? -1 : 1;
    const nx=-v*sign, ny=u*sign;
    if (clear(px+nx,py+ny)) best={s,px,py,nx,ny,dist};
  }
  return best;
}

export function canWalk(s,x,y) {
  const r=.35;
  return x>=r && x<=s.width-r && y>=r && y<=s.depth-r &&
    !s.parts.some(([kind,l,b,h,t]) => kind!=='floor' && x>l-r && x<h+r && y>b-r && y<t+r);
}

export function interiors(T, world, renderer, canvas, inside, clear, ground, reset, prepare = () => {}) {
  let suites=[], active=null, door=null, last=-Infinity, x,y,yaw,pitch;
  if (inside) fetch('/api/interiors').then(r=>r.ok?r.json():[]).then(rows=>{suites=rows;}).catch(()=>{});
  const held=new Set(), camera=new T.PerspectiveCamera(74,1,.04,300);
  const cube=new T.BoxGeometry(), materials=new Map();
  const colors={floor:0xb39a7b,wall:0xe4decd,desk:0x965d37,leg:0x423932,seat:0x236463,
    back:0x236463,door:0x145355,trim:0xd3ab69,ceiling:0xf5f3ef};
  materials.set('light',new T.MeshBasicMaterial({color:0xfff9df}));
  function block(group,kind,l,b,r,t,lo,hi,theme=null) {
    const color=theme?.colors?.[kind], key=color===undefined?kind:kind+'-'+color;
    if (!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({color:color??colors[kind],roughness:kind==='floor'?.84:.72}));
    const m=new T.Mesh(cube,materials.get(key));
    m.scale.set(r-l,hi-lo,t-b);
    m.position.set((l+r)/2,(lo+hi)/2,-(b+t)/2);
    group.add(m);
  }
  const marker=new T.Group();
  block(marker,'trim',-.93,-.06,.93,.06,0,2.5);
  block(marker,'door',-.83,-.09,.83,.09,0,2.4);
  block(marker,'trim',.54,-.15,.61,.15,.86,1.25);
  world.add(marker);
  marker.visible=false;
  const hint=document.createElement('div');
  hint.id='roc-interior-prompt';
  hint.style.cssText='position:fixed;bottom:14%;left:50%;transform:translateX(-50%);background:#10282eee;color:white;padding:9px 16px;border-radius:6px;z-index:99999;font:15px system-ui;pointer-events:none';
  hint.hidden=true;
  document.body.append(hint);
  const merc=mercantileDoor();

  const touch=matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
  hint.style.pointerEvents='auto';
  hint.style.cursor='pointer';
  hint.onclick=()=>dispatchEvent(new KeyboardEvent('keydown',{key:active?'Escape':'j'}));
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{
    if(active && e.pointerType!=='mouse' && e.clientX>=innerWidth*.45)
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!active || drag?.id!==e.pointerId)return;
    yaw+=(e.clientX-drag.x)*.005;
    pitch=Math.max(-1.3,Math.min(1.3,pitch-(e.clientY-drag.y)*.005));
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const k of ['pointerup','pointercancel']) canvas.addEventListener(k,e=>{if(drag?.id===e.pointerId)drag=null;});
  const interiorSteps=new Footsteps();let stepDistance=0;
  function enter() {
    soundCue('room-door',{gain:.8});stepDistance=0;
    canvas.dataset.interior='1';
    const s=door.s, room=new T.Scene();
    room.background=new T.Color(0xefe9da);
    // Use the ceiling fixture locations. Keep the light count bounded in deep suites.
    const count=Math.max(1,Math.ceil((s.depth-2.5)/3.5));
    const stride=Math.ceil(count/6);
    // One diffuse return from the pale walls, scaled by fixture density.
    const bounce=new T.LightProbe();
    const reflected=Math.min(.9,count*6/(s.width*s.depth));
    bounce.sh.coefficients[0].set(1,.90,.74).multiplyScalar(reflected/.886227);
    room.add(bounce);
    for (const part of s.parts) {
      block(room,...part,door.theme);
      const [kind,l,b,r,t]=part;
      if (kind==='wall') block(room,'leg',l-.01,b-.01,r+.01,t+.01,0,.14);
      // Decorative wall trim only, within existing collision envelope.
      if(kind==='wall'&&door.theme?.old) block(room,'trim',l-.002,b-.002,r+.002,t+.002,1.02,1.07,door.theme);
    }
    const mid=s.width/2;
    block(room,'seat',mid-.84,.15,mid+.84,s.depth-.17,0,.008);
    for (const edge of [mid-.8,mid+.76])
      block(room,'trim',edge,.15,edge+.04,s.depth-.17,.008,.01);
    for (let i=0;i<count;i++) {
      const z=1+i*3.5;
      if(i%stride===0){
        const fixtures=Math.min(stride,count-i);
        const lamp=new T.PointLight(0xfff3db,10*fixtures,12,2);
        lamp.position.set(mid,3.08,-(z+.65+1.75*(fixtures-1)));
        room.add(lamp);
      }
      block(room,'leg',mid-.35,z,mid+.35,z+1.3,3.15,3.2);
      block(room,'light',mid-.31,z+.04,mid+.31,z+1.26,3.13,3.15);
    }
    block(room,'ceiling',0,0,s.width,s.depth,3.2,3.3);
    x=s.width/2; y=1.35; yaw=0; pitch=0;
    block(room,'door',x-1,0,x+1,.12,0,3.2);
    block(room,'trim',x-.72,.12,x-.65,.2,.86,1.25);
    prepare(room);
    reset(); active={room,s,theme:door.theme,layer:canvas.style.zIndex}; canvas.style.zIndex='99998';
  }
  const atExit=()=>Math.hypot(x-active.s.width/2,y)<2.25;
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if (!active && (k!=='j'||hint.hidden||!door||e.target?.tagName==='INPUT')) return;
    if (e.ctrlKey||e.metaKey||e.altKey) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (!active) enter();
    else if (k==='escape'||(k==='j'&&atExit())) {
      soundCue('room-door',{gain:.7});delete canvas.dataset.interior; canvas.style.zIndex=active.layer; active=null; drag=null; held.clear(); reset(); hint.hidden=true; last=-Infinity;
    } else held.add(k);
  },true);
  addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
  addEventListener('blur',()=>held.clear());
  addEventListener('mousemove',e=>{
    if (!active || document.pointerLockElement!==canvas) return;
    e.stopImmediatePropagation();
    yaw+=e.movementX*.0025;
    pitch=Math.max(-1.3,Math.min(1.3,pitch-e.movementY*.0025));
  },true);
  return {
    street(now,me,chunks,enabled) {

      if (now-last>350) {
        last=now; door=null;
        let nearest=35;
        for (const s of suites) {
          if (!sides(s).some(([x,y])=>Math.hypot(me.x-x,me.y-y)<=48)) continue;
          for (const chunk of chunks.values()) for (const b of chunk.colliders||[]) {
            const [l,bottom,r,t]=b.box;
            if (s.center[0]<l||s.center[0]>r||s.center[1]<bottom||s.center[1]>t) continue;
            const p=entrance(s,b,inside,clear);
            if (!p) continue;
            const dist=Math.hypot(me.x-p.px,me.y-p.py);
            if (dist<nearest) {door=p; nearest=dist;}
          }
        }
        const distance=Math.hypot(me.x-merc.px,me.y-merc.py);
        // Keep the generic suite marker away from the open arcade.
        if(distance<6)door=null;
        marker.visible=!!door;
        if (door) {
          const {px,py,nx,ny}=door;
          marker.position.set(px+.1*nx,ground(px+nx,py+ny),-py-.1*ny);
          marker.rotation.y=Math.atan2(nx,-ny);
        }
      }
      hint.hidden=!enabled||!door||Math.hypot(me.x-door.px,me.y-door.py)>2.4||
        (me.x-door.px)*door.nx+(me.y-door.py)*door.ny<0||Math.abs(me.z-marker.position.y)>1.5;
      if (!hint.hidden) hint.textContent=(touch?'Tap':'J')+'  ·  Enter building'+(door.theme?' · Fictional interior':'');
    },
    draw(dt) {
      if (!active) return false;
      const axis=(a,b)=>Number(held.has(a))-Number(held.has(b));
      yaw+=axis('arrowright','arrowleft')*dt*2;
      const f=axis('w','s'), side=axis('d','a'),oldX=x,oldY=y;
      const steps=Math.max(1,Math.ceil(dt*30)), stride=3*dt/steps/Math.max(1,Math.hypot(f,side));
      const dx=(Math.sin(yaw)*f+Math.cos(yaw)*side)*stride;
      const dy=(Math.cos(yaw)*f-Math.sin(yaw)*side)*stride;
      for(let i=0;i<steps;i++) {
        if(canWalk(active.s,x+dx,y)) x+=dx;
        if(canWalk(active.s,x,y+dy)) y+=dy;
      }
      stepDistance+=Math.hypot(x-oldX,y-oldY);if(stepDistance>.75){stepDistance%=.75;interiorSteps.play('concrete',.55);}
      camera.aspect=canvas.clientWidth/canvas.clientHeight;
      camera.updateProjectionMatrix();
      camera.position.set(x,1.62,-y);
      camera.rotation.set(pitch,-yaw,0,'YXZ');
      renderer.render(active.room,camera);
      hint.hidden=false;
      hint.textContent=touch?'Tap to return outside':atExit()?'J  ·  Return outside':'WASD  ·  Move     ← →  ·  Turn     Esc  ·  Return outside';
      return true;
    }
  };
}
