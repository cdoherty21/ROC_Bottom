import * as THREE from './vendor/three.module.min.js';
import {BoatPractice,supportedBoatActivities} from './boat_practice.mjs';
export {supportedBoatActivities};
const css=`
.roc-boat{position:fixed;inset:0;display:grid;place-items:center;padding:12px;background:#08141aef;color:#f0f5f2;z-index:2147481500;font:14px/1.4 system-ui,sans-serif;overflow:auto}
.roc-boat section{width:min(900px,100%);box-sizing:border-box;margin:auto;background:#18262e;border:1px solid #607a80;border-radius:14px;padding:clamp(10px,2vw,20px);box-shadow:0 18px 64px #000}
.roc-boat h2{font-size:clamp(22px,4vw,30px);margin:0;color:#f4d7a2}.roc-boat p{margin:5px 0 10px;color:#c2d2d2}
.roc-boat .viewport{position:relative;width:100%;height:min(48vh,400px);min-height:175px;background:#173f51;overflow:hidden;border:1px solid #74979f;border-radius:7px}
.roc-boat canvas{display:block;width:100%;height:100%}.roc-boat .badge{position:absolute;top:10px;left:10px;padding:5px 8px;background:#10202bbd;color:#f4d7a2;border-radius:4px;font-size:12px;pointer-events:none}
.roc-boat .status{margin:9px 0 5px;min-height:2.7em;font-variant-numeric:tabular-nums;font-weight:600}.roc-boat .controls{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:8px 0}
.roc-boat button{font:inherit;min-height:39px;color:#eef4f1;background:#28434a;border:1px solid #77989a;border-radius:6px;cursor:pointer;touch-action:none}
.story-device .roc-boat button:hover,.story-device .roc-boat button:focus-visible,.roc-boat button[data-held="1"]{outline:2px solid #f4d7a2;background:#36545c;color:#eef4f1}.story-device .roc-boat button.primary,.roc-boat .primary{background:#ebcf99;color:#17252a;font-weight:700}.story-device .roc-boat button.primary:hover,.story-device .roc-boat button.primary:focus-visible{background:#ffe4b2;color:#17252a}.roc-boat .actions{display:flex;gap:7px;flex-wrap:wrap}.roc-boat .actions button{padding:6px 12px}
@media(max-width:520px){.roc-boat{padding:5px;font-size:12px}.roc-boat .viewport{height:36vh}.roc-boat button{padding:4px}.roc-boat .actions button{padding:5px}}
`;
const pos=(x,y,z)=>new THREE.Vector3(x,z,-y);
function createView(host){
 const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(1.25,globalThis.devicePixelRatio||1));renderer.setSize(800,400,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
 host.prepend(renderer.domElement);
 renderer.domElement.setAttribute('aria-label','3D fictional buoy course');
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x97bfce);scene.fog=new THREE.Fog(0x97bfce,80,240);
 const cam=new THREE.PerspectiveCamera(65,2,.1,280);
 scene.add(new THREE.HemisphereLight(0xcde2e6,0x65786b,2.1));
 const sun=new THREE.DirectionalLight(0xffedd0,2);sun.position.set(-30,60,25);scene.add(sun);
 const mat=(color,roughness=.7)=>new THREE.MeshStandardMaterial({color,roughness});
 const white=mat(0xe9eee8,.33),blue=mat(0x204f6d,.5),dark=mat(0x1e323a),tan=mat(0xd2b28a),red=mat(0xe76542,.4),yellow=mat(0xf1c05c,.45),green=mat(0x5eca86,.4);
 function mesh(parent,g,m,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
 const waterMaterial=new THREE.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:`
 varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec2 p;uniform float t;void main(){float a=sin(p.x*1.7+p.y*.9+t*1.2)*sin(p.y*2.3-p.x*.7-t*.8);float b=pow(max(0.,a),9.);float c=sin(p.y*.28+p.x*.19+t*.5);vec3 col=mix(vec3(.055,.21,.28),vec3(.15,.40,.44),.5+.35*c);col+=vec3(.18,.24,.23)*b;gl_FragColor=vec4(col,1.);}`});
 const water=mesh(scene,new THREE.PlaneGeometry(220,320),waterMaterial,0,-.04,-60);water.rotation.x=-Math.PI/2;
 // Non-geographic distant decorative shore silhouettes. No real geography,
 // depth or launch hardware is inferred from the incomplete regional map.
 const land=mat(0x627a60),rock=mat(0x798885);
 for(let i=0;i<16;i++){
  const x=i%2===0?-57:57,z=-i*12+24;
  mesh(scene,new THREE.CylinderGeometry(8+(i%3)*3,15,2+(i%4),7),land,x,.4,z);
  mesh(scene,new THREE.CylinderGeometry(2.5,7,1,6),rock,x+(x<0?10:-10),.1,z+3);
 }
 const boat=new THREE.Group();scene.add(boat);
 // Tapered lengthwise hull profile with a recognizable bow, open cockpit and seats.
 const hullShape=new THREE.Shape();hullShape.moveTo(-.95,-2.05);hullShape.lineTo(.95,-2.05);hullShape.lineTo(1.0,.5);hullShape.lineTo(.67,1.7);hullShape.lineTo(0,2.6);hullShape.lineTo(-.67,1.7);hullShape.lineTo(-1,.5);hullShape.closePath();
 const hull=new THREE.ExtrudeGeometry(hullShape,{depth:.36,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.12,bevelThickness:.08});
 hull.rotateX(-Math.PI/2);
 mesh(boat,hull,blue,0,-.14,0);
 mesh(boat,hull.clone(),white,0,.16,0).scale.set(.94,.68,.94);
 mesh(boat,new THREE.BoxGeometry(1.5,.09,2.7),tan,0,.44,.22);
 mesh(boat,new THREE.BoxGeometry(1.4,.48,.24),dark,0,.68,1.38);
 for(const x of [-.42,.42])mesh(boat,new THREE.BoxGeometry(.64,.44,.67),dark,x,.61,.33);
 mesh(boat,new THREE.BoxGeometry(1.62,.17,.70),white,0,.52,-1.37);
 mesh(boat,new THREE.BoxGeometry(.58,.64,.48),dark,0,.29,2.16);
 const windMat=new THREE.MeshStandardMaterial({color:0x82b7c4,transparent:true,opacity:.38,roughness:.16,side:THREE.DoubleSide});
 const screen=mesh(boat,new THREE.BoxGeometry(1.55,.46,.045),windMat,0,.94,-.7);screen.rotation.x=-.28;
 const gateMeshes=[],course=new BoatPractice().course;
 for(const g of course.gates){
  const pair=[];
  for(const side of [-1,1]){
   const buoy=new THREE.Group();buoy.position.copy(pos(g.x+side*g.half,g.y,0));scene.add(buoy);
   mesh(buoy,new THREE.CylinderGeometry(.48,.55,.28,12),side<0?red:green,0,.08,0);
   mesh(buoy,new THREE.CylinderGeometry(.24,.41,1.08,10),side<0?red:green,0,.75,0);
   const light=mesh(buoy,new THREE.SphereGeometry(.19,8,6),yellow,0,1.37,0);
   pair.push({buoy,light,x:g.x+side*g.half,y:g.y});
  }gateMeshes.push(pair);
 }
 const finish=mesh(scene,new THREE.RingGeometry(4.6,5,36).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x66e78b,transparent:true,opacity:.75,side:THREE.DoubleSide}),0,.04,-course.finish.y);
 const bounds=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([
 pos(-32,-10,.17),pos(32,-10,.17),pos(32,-10,.17),pos(32,130,.17),
 pos(32,130,.17),pos(-32,130,.17),pos(-32,130,.17),pos(-32,-10,.17)]),new THREE.LineBasicMaterial({color:0xc4e3db,transparent:true,opacity:.55}));scene.add(bounds);
 // Existing wave-following state is shared with visuals. Wake is only visual.
 const wakes=[];
 for(let i=0;i<14;i++){const m=new THREE.MeshBasicMaterial({color:0xe1f0e6,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});wakes.push(mesh(scene,new THREE.PlaneGeometry(.17,1.9).rotateX(-Math.PI/2),m,0,.05,0));}
 let lastW=0,lastH=0;
 function draw(b,onboard=false){
  const w=host.clientWidth||800,h=host.clientHeight||400;
  if(w!==lastW||h!==lastH){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();lastW=w;lastH=h;}
  waterMaterial.uniforms.t.value=b.time;
  const c=Math.cos(b.heading),s=Math.sin(b.heading);boat.position.copy(pos(b.x,b.y,b.heave));boat.rotation.set(b.pitch,b.heading-Math.PI/2,b.roll,'YXZ');
  for(let i=0;i<gateMeshes.length;i++)for(const q of gateMeshes[i]){q.buoy.position.y=b.wave(q.x,q.y);q.light.visible=i===b.stage;}
  finish.visible=b.stage===course.gates.length;
  for(let i=0;i<wakes.length;i++){
   const d=2.6+Math.floor(i/2)*.83,side=i%2===0?-1:1,offset=side*(.64+d*.19);
   wakes[i].position.copy(pos(b.x-c*d-s*offset,b.y-s*d+c*offset,.045));wakes[i].rotation.y=b.heading-Math.PI/2+side*.24;wakes[i].material.opacity=Math.min(.48,b.speed*.08)*(1-i/wakes.length);
  }
  if(onboard){cam.position.copy(pos(b.x+.1*c,b.y+.1*s,b.heave+1.32));cam.lookAt(pos(b.x+20*c,b.y+20*s,1.82));}
  else{cam.position.copy(pos(b.x-8.7*c,b.y-8.7*s,b.heave+4.2));cam.lookAt(pos(b.x+5*c,b.y+5*s,.45));}
  renderer.render(scene,cam);
 }
 function dispose(){
  const geos=new Set(),mats=new Set();scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material);});
  geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
 }
 return {draw,dispose};
}
export function openBoatActivity(id,{host=document.body,onFinish=()=>{},onCancel=()=>{}}={}){
 if(!supportedBoatActivities.has(id)||!host?.append)return null;
 const d=host.ownerDocument||document,w=d.defaultView||window,modal=d.createElement('div');modal.className='roc-outdoor roc-boat';modal.role='dialog';modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Float Your Boat');
 modal.innerHTML='<style>'+css+'</style><section><h2>Float Your Boat</h2><p>Fictional 3D buoy practice • Irondequoit Bay encounter. Pass all five buoy pairs, then stop inside the green circle. Not full-map boating or real navigation.</p><div class="viewport"><span class="badge">CHASE CAMERA</span></div><div class="status" aria-live="polite"></div><div class="controls"><button data-control="left">◀ Steer</button><button data-control="forward">▲ Throttle</button><button data-control="reverse">▼ Reverse</button><button data-control="right">Steer ▶</button><button data-control="brake">Brake</button></div><p>W/S or ↑/↓ accelerate/reverse · A/D or ←/→ steer · Space brake · V view · touch or gamepad supported.</p><div class="actions"><button class="primary start">Start practice</button><button class="retry" hidden>Retry</button><button class="primary claim" hidden>Return with score</button><button class="camera">Onboard view</button><button class="cancel">Leave</button></div></section>';
 const $=s=>modal.querySelector(s),prior=d.activeElement;
 host.append(modal);
 let view;try{view=createView($('.viewport'));}catch(e){modal.remove();throw new Error('Boat practice requires WebGL.',{cause:e});}
 let b=new BoatPractice(),frame=0,running=false,closed=false,focus=true,last=null,onboard=false,claimed=false,previousView=false;
 const keys=new Set(),pointers=new Map(),buttons=[...modal.querySelectorAll('[data-control]')],mapping={w:'forward',arrowup:'forward',s:'reverse',arrowdown:'reverse',a:'left',arrowleft:'left',d:'right',arrowright:'right',' ':'brake'};
 const active=k=>keys.has(k)||[...pointers.values()].includes(k);
 function clear(){keys.clear();pointers.clear();for(const button of buttons)delete button.dataset.held;last=null;previousView=false;}
 function toggleView(){onboard=!onboard;$('.camera').textContent=onboard?'Chase view':'Onboard view';$('.badge').textContent=onboard?'ONBOARD CAMERA':'CHASE CAMERA';view.draw(b,onboard);}
 function read(){let pad=null;try{pad=Array.from(w.navigator?.getGamepads?.()||[]).find(x=>x?.connected&&x.mapping==='standard');}catch{}
  const val=i=>pad?.buttons?.[i]?.value||0,axis=pad?.axes?.[0]||0,v=val(2)>.6;if(v&&!previousView)toggleView();previousView=v;
  return {forward:active('forward')?1:val(7),reverse:active('reverse')?1:val(6),steer:active('left')?1:active('right')?-1:Math.abs(axis)>.13?-axis:0,brake:active('brake')||val(0)>.6};}
 function close(){if(closed)return;closed=true;running=false;clear();w.cancelAnimationFrame(frame);d.removeEventListener('keydown',down,true);d.removeEventListener('keyup',up,true);d.removeEventListener('visibilitychange',clear);w.removeEventListener('blur',pause);w.removeEventListener('focus',resume);view.dispose();modal.remove();if(prior?.isConnected)prior.focus();}
 function cancel(){if(closed)return;close();onCancel();}
 function down(e){const k=e.key.toLowerCase(),a=mapping[k];if(k==='escape'){e.preventDefault();e.stopImmediatePropagation();cancel();return;}
  if(!running&&k===' '&&e.target?.tagName==='BUTTON')return;
  if(a||k==='v'){e.preventDefault();e.stopImmediatePropagation();if(a)keys.add(a);else if(!e.repeat)toggleView();}
 }
 function up(e){const a=mapping[e.key.toLowerCase()];if(a){keys.delete(a);e.preventDefault();e.stopImmediatePropagation();}}
 function pause(){focus=false;clear();}function resume(){focus=true;clear();}
 for(const button of buttons){const a=button.dataset.control;button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,a);button.dataset.held='1';});for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{pointers.delete(e.pointerId);delete button.dataset.held;});}
 function begin(){b=new BoatPractice();running=true;claimed=false;focus=true;clear();$('.start').hidden=true;$('.retry').hidden=true;$('.claim').hidden=true;modal.tabIndex=-1;modal.focus();}
 $('.start').onclick=$('.retry').onclick=begin;$('.camera').onclick=toggleView;$('.cancel').onclick=cancel;
 $('.claim').onclick=()=>{if(closed||claimed||!b.finished?.success)return;claimed=true;const result=b.finished;close();onFinish(result);};
 function loop(now){if(closed)return;const dt=last===null?0:Math.min(.1,Math.max(0,(now-last)/1000));last=now;const wasRunning=running;if(running&&focus&&!d.hidden)b.tick(dt,read());
  if(b.finished&&running){running=false;clear();$('.retry').hidden=false;$('.claim').hidden=!b.finished.success;}
  const target=b.target,dy=target.y+(b.stage<b.course.gates.length?3:0)-b.y,dx=target.x-b.x,angle=Math.atan2(Math.sin(Math.atan2(dy,dx)-b.heading),Math.cos(Math.atan2(dy,dx)-b.heading));
  // Read-only HUD telemetry (no control or position mutation API). This also
  // gives browser input tests the same steering cue a player sees.
  const status=$('.status');status.dataset.gate=String(b.stage);status.dataset.headingError=String(angle);status.dataset.targetDistance=String(Math.hypot(dx,dy));
  const guide=Math.abs(angle)<.18?'straight':angle>0?'left':'right',s=b.finished?b.finished.reason+' Score '+b.finished.score+'.': 'Gates '+b.stage+'/5 · '+Math.round(b.speed*2.23694)+' MPH · '+Math.ceil(Math.max(0,b.course.limit-b.time))+'s · '+b.contacts+' contacts · Target '+Math.round(Math.hypot(target.x-b.x,target.y-b.y)*3.28084)+' ft '+guide+'. '+b.goal;
  if(status.textContent!==s)status.textContent=s;if(wasRunning)view.draw(b,onboard);frame=w.requestAnimationFrame(loop);
 }
 d.addEventListener('keydown',down,true);d.addEventListener('keyup',up,true);d.addEventListener('visibilitychange',clear);w.addEventListener('blur',pause);w.addEventListener('focus',resume);
 try{view.draw(b);}catch(e){close();throw e;}$('.start').focus();frame=w.requestAnimationFrame(loop);return {close};
}
