import {CELL,fictionalSewerLayout,createSewerPhysics} from './sewer_layout.mjs';
const DT=1/60,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function texture(T,kind){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const g=canvas.getContext('2d');let seed=kind==='brick'?817:251;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 g.fillStyle=kind==='brick'?'#746b61':'#666968';g.fillRect(0,0,512,256);
 if(kind==='brick')for(let j=0;j<8;j++)for(let i=-1;i<8;i++){
   const x=i*66+(j%2)*33,y=j*32,h=Math.floor(70+rnd()*33);
   g.fillStyle=`rgb(${h+20},${h+2},${h-8})`;g.fillRect(x+1,y+2,63,28);
   g.fillStyle='#c2a78733';g.fillRect(x+1,y+2,63,1);g.fillStyle='#30241d55';g.fillRect(x+1,y+29,63,1);
 }
 for(let i=0;i<7000;i++){const x=rnd()*512,y=rnd()*256;g.fillStyle=rnd()<.5?'#131a1a20':'#d8ccb31d';g.fillRect(x,y,.4+rnd()*3,.4+rnd()*2);}
 for(let i=0;i<35;i++){const x=rnd()*512,y=rnd()*256;const gr=g.createLinearGradient(x,0,x+5,0);gr.addColorStop(0,'#171e1c00');gr.addColorStop(.5,'#263b2f55');gr.addColorStop(1,'#171e1c00');g.fillStyle=gr;g.fillRect(x,y,4,12+rnd()*95);}
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;return t;
}
function createRoom(T,low){
 const layout=fictionalSewerLayout(),scene=new T.Scene();scene.background=new T.Color(0x141b1c);scene.fog=new T.FogExp2(0x141b1c,.036);
 const brickTex=texture(T,'brick'),concreteTex=texture(T,'concrete');brickTex.repeat.set(2.6,1.5);
 const materials={
  brick:new T.MeshStandardMaterial({color:0xd4c1aa,map:brickTex,roughness:.85}),
  floor:new T.MeshStandardMaterial({color:0x838989,map:concreteTex,roughness:.59}),
  concrete:new T.MeshStandardMaterial({color:0xa09b8e,map:concreteTex,roughness:.86}),
  seam:new T.MeshStandardMaterial({color:0x3b403e,roughness:.88}),
  rust:new T.MeshStandardMaterial({color:0x654b36,roughness:.77,metalness:.24}),
  metal:new T.MeshStandardMaterial({color:0x41494a,roughness:.58,metalness:.55}),
  water:new T.MeshStandardMaterial({color:0x293c38,roughness:.25,metalness:.28,transparent:true,opacity:.88}),
  light:new T.MeshBasicMaterial({color:0xf8db96}),
  black:new T.MeshStandardMaterial({color:0x17201e,roughness:.96})
 };
 const bins=new Map();
 const add=(g,name)=>{
   const src=g.index?g.toNonIndexed():g,arrays=bins.get(name)||[[],[],[]];
   arrays[0].push(...src.attributes.position.array);arrays[1].push(...src.attributes.normal.array);arrays[2].push(...src.attributes.uv.array);
   bins.set(name,arrays);if(src!==g)src.dispose();g.dispose();
 };
 const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d).translate(x,y,z),m);
 const cyl=(x,y,z,a,b,h,m,axis='y')=>{
   const g=new T.CylinderGeometry(a,b,h,low?9:16);
   if(axis==='x')g.rotateZ(Math.PI/2);if(axis==='z')g.rotateX(Math.PI/2);add(g.translate(x,y,z),m);
 };
 const arch=(tile)=>{
   const seg=low?14:24,positions=[],uv=[],indices=[],r=CELL/2-.12;
   for(let i=0;i<=seg;i++){const a=i/seg*Math.PI,side=Math.cos(a)*r,y=2.12+Math.sin(a)*r*.83;
     for(const along of [-CELL/2,CELL/2]){
       positions.push(tile.x+(tile.axis==='x'?along:side),y,tile.z+(tile.axis==='x'?side:along));uv.push(i/seg*1.5,along/CELL+0.5);
     }
   }
   for(let i=0;i<seg;i++){const a=i*2,b=a+1,c=a+2,d=c+1;indices.push(a,c,b,b,c,d);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
   materials.brick.side=T.DoubleSide;add(g,'brick');
   // Thick visual lining ribs at module joins; not operational specifications.
   for(const along of [-CELL/2+.1,CELL/2-.1])for(let i=0;i<seg;i++){
      const a=(i+.5)/seg*Math.PI,side=Math.cos(a)*(r-.055),y=2.12+Math.sin(a)*(r-.055)*.83;
      const g=new T.BoxGeometry(.15,.25,.30);if(tile.axis==='x')g.rotateX(a-Math.PI/2);else g.rotateZ(Math.PI/2-a);
      g.translate(tile.x+(tile.axis==='x'?along:side),y,tile.z+(tile.axis==='x'?side:along));add(g,'concrete');
   }
 };
 const waterTiles=[];
 for(const tile of layout.tiles){
   const {x,z,axis,index}=tile;
   box(x,-.14,z,CELL,.28,CELL,'floor');
   box(x,-.005,z,CELL-.12,.012,CELL-.12,'concrete');
   if(axis){
     arch(tile);
     // Shallow decorative damp channel, flanked by dry walking strips.
     const w=axis==='x'?CELL-.12:1.28,d=axis==='z'?CELL-.12:1.28;
     box(x,.009,z,w,.012,d,'black');
     waterTiles.push({x,z,w:w-.03,d:d-.03,axis});
     for(const side of [-1,1]){
       const xx=x+(axis==='z'?side*.73:0),zz=z+(axis==='x'?side*.73:0);
       box(xx,.035,zz,axis==='z'?.12:CELL-.12,.07,axis==='x'?.12:CELL-.12,'seam');
     }
     const pipe=layout.pipes.find(p=>p.tile===tile.id);
     if(pipe){
       const xx=pipe.x,zz=pipe.z;
       cyl(xx,1.23,zz,.125,.125,CELL-.25,'rust',axis);
       for(const along of [-1.4,1.4])cyl(xx+(axis==='x'?along:0),1.23,zz+(axis==='z'?along:0),.16,.16,.12,'metal',axis);
     }
   }else{
     box(x,4.35,z,CELL,.24,CELL,'concrete');
     // Broad fictional junction/chamber with a damp central feature.
     box(x,.009,z,2.35,.012,2.0,'black');waterTiles.push({x,z,w:2.3,d:1.95,axis:null});
     for(const side of [-1,1])box(x+side*1.75,4.11,z,.23,.22,CELL-.1,'concrete');
   }
   if(index%3===0){
     box(x,2.58,z,.50,.16,.28,'metal');box(x,2.485,z,.42,.025,.23,'light');
     if(index%6===0){const lamp=new T.PointLight(0xffd5a0,26,10,1.8);lamp.position.set(x,2.43,z);scene.add(lamp);}
   }
 }
 for(const wall of layout.walls){
   const {x,z,width,depth}=wall,vertical=width<depth,axis=vertical?'x':'z';
   box(x,1.03,z,width,2.15,depth,'brick');
   box(x,.16,z,width+.055,.32,depth+.055,'concrete');
   box(x,2.16,z,width+.055,.20,depth+.055,'concrete');
   // Full closure at a blind end; the room has no disguised real-world shaft.
   const tile=layout.tiles.find(t=>t.id===wall.tile),end=tile.axis!==null&&tile.axis!==axis;
   if(!tile.axis||!end)box(x,3.2,z,width,2.1,depth,'brick');
   if((tile.index+wall.side.length)%7===0){
     const dx=wall.side==='east'?-.15:wall.side==='west'?.15:0,dz=wall.side==='south'?-.15:wall.side==='north'?.15:0;
     cyl(x+dx,1.03,z+dz,.38,.38,.06,'metal',axis);cyl(x+dx*1.2,1.03,z+dz*1.2,.29,.29,.065,'black',axis);
     for(const k of [-.19,-.09,0,.09,.19])box(x+dx*1.5+(vertical?0:k),1.03,z+dz*1.5+(vertical?k:0),vertical?.045:.035,.52,vertical?.035:.045,'rust');
   }
 }
 // Modest animated ripples across separate decorative shallow pools.
 const waterMaterial=materials.water.clone();
 const rippleCanvas=document.createElement('canvas');rippleCanvas.width=128;rippleCanvas.height=128;
 const rg=rippleCanvas.getContext('2d');rg.fillStyle='#596c60';rg.fillRect(0,0,128,128);
 for(let y=0;y<128;y+=7){rg.strokeStyle='rgba(134,155,142,.28)';rg.beginPath();rg.moveTo(0,y);for(let x=0;x<=128;x+=8)rg.lineTo(x,y+Math.sin(x*.068+y*.12)*2);rg.stroke();}
 const ripple=new T.CanvasTexture(rippleCanvas);ripple.wrapS=ripple.wrapT=T.RepeatWrapping;ripple.colorSpace=T.SRGBColorSpace;ripple.repeat.set(3,2);waterMaterial.map=ripple;
 const waterGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),waters=new T.InstancedMesh(waterGeo,waterMaterial,waterTiles.length),dummy=new T.Object3D();
 waterTiles.forEach((t,i)=>{dummy.position.set(t.x,.021,t.z);dummy.scale.set(t.w,1,t.d);dummy.updateMatrix();waters.setMatrixAt(i,dummy.matrix);});waters.computeBoundingSphere();scene.add(waters);
 for(const [name,a] of bins){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a[0],3));g.setAttribute('normal',new T.Float32BufferAttribute(a[1],3));g.setAttribute('uv',new T.Float32BufferAttribute(a[2],2));g.computeBoundingSphere();const mesh=new T.Mesh(g,materials[name]);mesh.name='Fictional sewer gallery: '+name;scene.add(mesh);}
 scene.add(new T.HemisphereLight(0xd8dec9,0x46504c,.8));
 const head=new T.PointLight(0xe5e0d1,10,13,1.6);scene.add(head);
 return {layout,scene,head,ripple,dispose(){scene.traverse(o=>{o.geometry?.dispose();});for(const m of Object.values(materials))m.dispose();waterMaterial.dispose();brickTex.dispose();concreteTex.dispose();ripple.dispose();}};
}
export function createFictionalSewers(T,{R,renderer,canvas,low=false,reset=()=>{},canEnter=()=>true}){
 let active=null,held=new Set(),drag=null;
 const overlay=document.createElement('div');overlay.hidden=true;overlay.style.cssText='position:fixed;inset:0;z-index:99999;pointer-events:none;color:#f0ece3;font:600 14px system-ui;text-shadow:0 1px 3px #111';
 const card=document.createElement('div');card.style.cssText='position:absolute;top:18px;left:18px;background:#151b1ddd;padding:12px 16px;border:1px solid #81766b;border-radius:8px;max-width:calc(100vw - 110px)';
 card.innerHTML='<strong>BRICKWORKS GALLERIES</strong><br><small>Fictional underground game area · no real-world access</small><br><small>WASD / stick · explore &nbsp; Mouse / arrows · look</small>';
 const exit=document.createElement('button');exit.textContent='Return to city';exit.style.cssText='position:absolute;right:18px;top:18px;pointer-events:auto;background:#202628;color:#fff;border:1px solid #928476;border-radius:7px;padding:10px 14px;font:600 14px system-ui';
 const pad=document.createElement('div');pad.style.cssText='position:absolute;bottom:24px;left:24px;display:none;grid-template-columns:repeat(3,48px);gap:4px;pointer-events:auto';
 if(matchMedia('(pointer:coarse)').matches)pad.style.display='grid';
 for(const [k,label] of [['',''],['w','↑'],['',''],['a','←'],['s','↓'],['d','→']]){const b=document.createElement(k?'button':'span');b.textContent=label;if(k){b.style.cssText='height:48px;border-radius:9px;background:#182121b8;color:#fff;border:1px solid #79847c;font:24px system-ui;touch-action:none';b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);held.add(k);});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>held.delete(k));}pad.append(b);}
 overlay.append(card,exit,pad);document.body.append(overlay);
 function leave(){if(!active)return false;const old=active;active=null;overlay.hidden=true;canvas.style.zIndex=old.layer;delete canvas.dataset.interior;held.clear();drag=null;reset();if(document.pointerLockElement===canvas)document.exitPointerLock?.();old.physics.dispose();old.room.dispose();return true;}
 exit.onclick=leave;
 function enter(){
   if(active||canvas.dataset.interior||!canEnter())return false;
   const room=createRoom(T,low),physics=createSewerPhysics(R,room.layout);
   const camera=new T.PerspectiveCamera(65,canvas.clientWidth/Math.max(1,canvas.clientHeight),.06,65);
   active={room,physics,camera,yaw:room.layout.start.yaw,pitch:0,acc:0,time:0,steps:0,layer:canvas.style.zIndex,walked:0};
   reset();canvas.dataset.interior='fictional-sewer';canvas.style.zIndex='99998';overlay.hidden=false;return true;
 }
 addEventListener('keydown',e=>{if(!active||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();if(k==='escape'||k==='u'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)leave();return;}e.preventDefault();e.stopImmediatePropagation();if(['w','a','s','d','shift','arrowleft','arrowright','arrowup','arrowdown'].includes(k))held.add(k);},true);
 addEventListener('keyup',e=>{if(!active)return;held.delete(e.key.toLowerCase());e.stopImmediatePropagation();},true);
 addEventListener('blur',()=>{held.clear();drag=null;});
 const turn=(dx,dy)=>{if(active){active.yaw+=dx*.003;active.pitch=clamp(active.pitch-dy*.003,-1.1,1.1);}};
 addEventListener('mousemove',e=>{if(!active||document.pointerLockElement!==canvas)return;e.stopImmediatePropagation();turn(e.movementX,e.movementY);},true);
 canvas.addEventListener('pointerdown',e=>{if(!active)return;e.stopImmediatePropagation();if(e.pointerType==='touch'){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);}else canvas.requestPointerLock?.();},true);
 canvas.addEventListener('pointermove',e=>{if(!active||drag?.id!==e.pointerId)return;turn(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;},true);
 for(const e of ['pointerup','pointercancel'])canvas.addEventListener(e,()=>drag=null,true);
 for(const event of ['mousedown','mouseup','click','wheel','contextmenu'])addEventListener(event,e=>{if(active&&e.target===canvas){e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();}},{capture:true,passive:false});
 function step(input,dt){
   if(!active)return false;const a=active;a.acc+=clamp(dt,0,.12);
   while(a.acc+1e-9>=DT){
     a.acc=Math.max(0,a.acc-DT);a.steps++;a.time+=DT;
     const forward=clamp(input.forward||0,-1,1),side=clamp(input.side||0,-1,1),mag=Math.max(1,Math.hypot(forward,side)),stride=(input.run?4.2:2.7)*DT/mag;
     const dx=(Math.sin(a.yaw)*forward+Math.cos(a.yaw)*side)*stride,dz=(-Math.cos(a.yaw)*forward+Math.sin(a.yaw)*side)*stride;
     const moved=a.physics.step(dx,dz);a.walked+=moved.walked;
   }
   return true;
 }
 function draw(dt){
   if(!active)return false;const a=active,pad=[...(navigator.getGamepads?.()||[])].find(Boolean),axis=(pos,neg)=>Number(held.has(pos))-Number(held.has(neg));
   a.yaw+=axis('arrowright','arrowleft')*dt*2+(pad?.axes?.[2]||0)*dt*2;a.pitch=clamp(a.pitch+axis('arrowup','arrowdown')*dt+(pad?.axes?.[3]||0)*dt,-1.1,1.1);
   step({forward:axis('w','s')-(pad?.axes?.[1]||0),side:axis('d','a')+(pad?.axes?.[0]||0),run:held.has('shift')||pad?.buttons?.[10]?.pressed},dt);
   const p=a.physics.body.translation();a.camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);a.camera.updateProjectionMatrix();a.camera.position.set(p.x,p.y+.72,p.z);a.camera.rotation.set(a.pitch,-a.yaw,0,'YXZ');
   a.room.head.position.copy(a.camera.position);a.room.ripple.offset.x=(a.time*.035)%1;a.room.ripple.offset.y=(a.time*.012)%1;renderer.render(a.room.scene,a.camera);return true;
 }
 return {enter,leave,draw,step,get active(){return !!active;},stats(){const a=active;if(!a)return {active:false,fictional:true};const p=a.physics.body.translation();return {active:true,fictional:true,engine:'Rapier '+R.version(),name:a.room.layout.name,position:{x:p.x,y:p.y,z:p.z},steps:a.steps,walked:a.walked,tiles:a.room.layout.tiles.length,walls:a.room.layout.walls.length};}};
}
