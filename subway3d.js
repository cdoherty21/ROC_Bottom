import {soundCue,sceneAudio,Footsteps} from '/sfx.js';
import {STATIONS,closestStop,SubwayTrip,smooth,legDuration,STAIR,subwayWalk,subwayFloor,DOOR_Z} from './subway_core.mjs';

// Isolated fictional restored transit. No city collision/geometry mutation;
// return to surface is routed through the existing validated fast travel path.
export function createSubway(T,renderer,canvas,gps,api){
 const steps=new Footsteps();let stride=0;
 let lastSign=-1,trip=null,room=null,camera=null,train=null,platform=null,tunnel=null,doors=[],stationSigns=[],sceneTextures=[],chosen=0,held=new Set(),yaw=0,look=0,px=4.2,pz=5,py=2.58,drag=null,origin=-1,portal=null,portalRetry=0,priorDoor=null;
 const root=document.createElement('section');root.id='roc-subway';root.hidden=true;root.setAttribute('aria-label','Restored Rochester Subway');
 root.innerHTML='<button id="subway-view" aria-expanded="true" aria-label="Hide or show route panel">Hide route</button><aside><header><small>ROC BOTTOM · HERITAGE TRANSIT</small><h2 id="subway-station"></h2><p id="subway-status" role="status" aria-live="polite"></p></header><div class="subway-route" aria-label="Historical route"></div><label for="subway-destination">Travel to</label><select id="subway-destination"></select><div class="subway-actions"><button id="subway-board">Boarding directions</button><button id="subway-alight">Alighting directions</button><button id="subway-exit">Find stairs</button><button id="subway-return">Route back to entry</button></div><small>WASD walk · left/right arrows turn · drag to look. Walk through the open door to board or alight. Fictional restored service; historic stop names, not present-day access points.</small></aside><div class="subway-walk" role="group" aria-label="Platform movement"><button data-key="a" aria-label="Walk left">←</button><button data-key="w" aria-label="Walk forward">↑</button><button data-key="s" aria-label="Walk backward">↓</button><button data-key="d" aria-label="Walk right">→</button></div><div id="subway-tag">ROCHESTER SUBWAY <span>HERITAGE LINE</span></div>';
 const css=document.createElement('style');css.textContent=`
 #roc-subway{position:fixed;inset:0;z-index:100002;pointer-events:none;font:14px system-ui;color:#eae6dd}
 #roc-subway[hidden]{display:none}body[data-subway] :is(#hud,#nav,#prompt,#minimap,#help,#detailHint,#gps-hud,#ow-status,#ow-wanted,#ow-vitals,#ow-ringo-btn,#ow-cross,#ow-talk,#ow-hurt,#tc-act,#tc-top,#tc-ring,#roc-interior-prompt){visibility:hidden!important}#roc-subway aside{position:absolute;top:14px;right:14px;width:min(340px,calc(100vw - 28px));max-height:calc(100% - 28px);overflow:auto;background:#112128ee;border:1px solid #b69c67;padding:16px;box-sizing:border-box;box-shadow:0 8px 28px #0007;pointer-events:auto}
 #subway-view{position:absolute;top:14px;left:14px;pointer-events:auto;z-index:1}#roc-subway aside[hidden]{display:none}#roc-subway h2{margin:6px 0;font-size:25px;letter-spacing:.02em}#roc-subway small{font-size:11px;color:#cbb990;letter-spacing:.06em}#roc-subway p{margin:7px 0 12px;min-height:2.6em;color:#ccded9}#roc-subway label{display:block;margin:11px 0 4px;color:#e6d2ac}
 #roc-subway button,#roc-subway select{color:#eee;background:#1b353f;border:1px solid #55706e;border-radius:3px;padding:9px;font:inherit;min-height:40px}#roc-subway select{width:100%}#roc-subway button:not(:disabled){cursor:pointer}#roc-subway button:disabled{opacity:.38}
 #roc-subway .subway-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0}#roc-subway .subway-route{display:grid;max-height:25vh;overflow:auto;grid-template-columns:1fr 1fr;gap:3px}#roc-subway .subway-route button{padding:3px 6px;min-height:28px;text-align:left;font-size:11px;border-color:#334c4d}#roc-subway .subway-route .here{border-color:#f2ca7c;background:#315e5c;color:#fff}#roc-subway .subway-route .target{border-color:#caad76}
 #subway-tag{position:absolute;left:18px;bottom:20%;font-size:20px;letter-spacing:.15em;text-shadow:0 2px 4px #000}#subway-tag span{display:block;color:#dfcc98;font-size:11px}
 #roc-subway .subway-walk{display:none;position:absolute;left:12px;top:28%;gap:4px;pointer-events:auto}#roc-subway .subway-walk button{touch-action:none;padding:6px;min-width:40px} @media(pointer:coarse){#roc-subway .subway-walk{display:flex}}
 @media(max-width:680px){#roc-subway aside{top:auto;bottom:8px;right:8px;max-height:48%;width:calc(100vw - 16px);padding:10px}#roc-subway .subway-route{max-height:75px}#subway-tag{top:14px;bottom:auto;font-size:16px}}
 `;document.head.append(css);document.body.append(root);const $=id=>root.querySelector('#subway-'+id);
 const rail=root.querySelector('.subway-route');
 $('view').onclick=()=>{const panel=root.querySelector('aside');panel.hidden=!panel.hidden;$('view').textContent=panel.hidden?'Show route':'Hide route';$('view').setAttribute('aria-expanded',String(!panel.hidden));};
 root.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(b.dataset.key);};for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>held.delete(b.dataset.key));});
 STATIONS.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=s.name;$('destination').append(o);const b=document.createElement('button');b.textContent=(i+1)+'. '+s.name;b.dataset.stop=s.id;b.onclick=()=>{if(!trip.seated){chosen=i;$('destination').value=i;refresh();}};rail.append(b);});
 $('destination').onchange=()=>{chosen=Number($('destination').value);refresh();};
 const button=document.createElement('button');button.id='gps-subway';button.textContent='Find Heritage Subway';button.title='Navigate to a fictional heritage station entrance';gps.box.querySelector('header').insertBefore(button,gps.box.querySelector('#gps-close'));button.onclick=()=>{const p=api.position(),s=STATIONS[closestStop(p.x,p.y)];gps.navigate(s.point,s.name+' · Heritage entrance');};
 // Mark only broad fictional service zones, never historic access points.
 gps.transitStops=STATIONS.map(s=>({id:'heritage:'+s.id,name:s.name+' · Heritage Subway',area:'Fictional heritage line',point:s.point,kind:'subway'}));
 gps.subwayOverlay=(ctx,project,scale)=>{if(scale<.016)return;ctx.save();ctx.fillStyle='#edc47d';ctx.strokeStyle='#203536';ctx.font='11px system-ui';ctx.lineWidth=2;STATIONS.forEach(s=>{const [x,y]=project(s.point);ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.stroke();if(scale>.065){ctx.strokeText(s.name,x+8,y+4);ctx.fillText(s.name,x+8,y+4);}});ctx.restore();};
 function resetMotion(){held.clear();yaw=0;look=0;drag=null;api.reset();}
 function disposePortal(){if(!portal)return;portal.group.removeFromParent();const gs=new Set(),ms=new Set();portal.group.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});for(const g of gs)g.dispose();for(const m of ms){m.map?.dispose();m.dispose();}portal=null;priorDoor=null;}
 function createPortal(index,a){
   const group=new T.Group(),box=new T.BoxGeometry(1,1,1);
   const mat=(color,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
   const brick=mat(0x9c7458),green=mat(0x254943,.46,.18),stone=mat(0xb6ad92,.72),bronze=mat(0xa78b57,.46,.55),tile=mat(0xd4c6a9),slab=mat(0x8d8b7e),roof=mat(0x314a45,.57,.15);
   const glow=new T.MeshStandardMaterial({color:0xffebba,emissive:0xe9bf80,emissiveIntensity:.62,roughness:.62});
   function detail(m,base,kind){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,128,128);let seed=343;
     for(let i=0;i<2300;i++){seed=Math.imul(seed,1664525)+1013904223|0;const n=(seed>>>0)/4294967296;seed=Math.imul(seed,1664525)+1013904223|0;g.fillStyle=i%2?'#ffffff13':'#0000000f';g.fillRect(n*128,(seed>>>0)/4294967296*128,1+i%3,1+i%2);}
     const h=kind==='brick'?16:32,w=32;g.lineWidth=1.3;g.strokeStyle=kind==='brick'?'#6a5042ba':'#817967a0';
     for(let y=0;y<128;y+=h)for(let x=kind==='brick'&&y/h%2?-w/2:0;x<128;x+=w)g.strokeRect(x,y,w,h);
     const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=3;m.color.set(0xffffff);m.map=tex;
   }
   detail(brick,'#987051','brick');detail(tile,'#cfbf9d','tile');
   const add=(mat,x,y,z,w,h,d)=>{const m=new T.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;};
   const beam=(mat,P,Q,width=.045)=>{const A=new T.Vector3(...P),B=new T.Vector3(...Q),q=add(mat,0,0,0,width,width,A.distanceTo(B));q.position.copy(A).add(B).multiplyScalar(.5);q.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),B.sub(A).normalize());return q;};
   // Original period-inspired little station house: brick pilasters, stone
   // plinth, enameled green framing, warm glazed tile and a shallow pitched
   // metal roof. The open vestibule shows its landing and sloping handrails.
   for(const sign of [-1,1]){
     const x=sign*1.18;
     add(brick,x,1.17,-1.06,.20,2.34,2.12);
     add(stone,x,.19,-1.06,.28,.38,2.18);
     add(tile,sign*1.075,1.24,-1.04,.025,2.25,1.95);
     add(green,x,1.30,-.02,.25,2.60,.23);
     add(brick,x,1.21,.035,.31,2.30,.12);
     add(stone,x,.25,.07,.37,.47,.18);add(stone,x,2.15,.06,.37,.13,.18);
     for(const y of [.52,1.12,1.72])add(stone,x,y,.102,.31,.035,.025);
     beam(bronze,[sign*.97,1.12,-.18],[sign*.97,.78,-1.80],.055);
     for(const z of [-.3,-1.06,-1.78])add(bronze,sign*.97,.61,z,.045,.72,.045);
     add(glow,sign*.99,2.18,-.88,.10,.25,.19);
   }
   // Warm back wall and visible tiered vestibule threshold. The full descent
   // begins in the matching local room immediately beyond the street threshold.
   add(tile,0,1.28,-2.12,2.26,2.53,.13);
   add(brick,0,.22,-2.04,2.25,.44,.10);
   add(green,0,2.31,-2.025,2.25,.14,.10);
   add(slab,0,.035,-.45,2.17,.07,.90);
   for(let i=0;i<4;i++){const top=.066-i*.013;add(slab,0,top/2,-1.01-i*.27,2.15,top,.272);add(bronze,0,Math.max(.01,top),-0.88-i*.27,2.14,.008,.025);}
   add(glow,0,2.37,-1.26,.82,.045,.27);
   add(green,0,2.51,-1.03,2.65,.16,2.35);add(stone,0,2.63,-1.03,2.76,.075,2.44);
   for(const sign of [-1,1]){const pitch=add(roof,sign*.67,2.82,-1.03,1.48,.12,2.46);pitch.rotation.z=-sign*.16;add(green,sign*1.33,2.64,-1.03,.10,.14,2.5);}
   add(roof,0,2.96,-1.03,.12,.12,2.50);
   add(stone,0,2.34,.045,2.77,.09,.23);add(green,0,2.49,.05,2.58,.26,.19);
   for(const x of [-.83,.83]){add(bronze,x,2.33,.18,.075,.20,.07);add(stone,x,2.18,.156,.12,.075,.12);}
   const c=document.createElement('canvas');c.width=768;c.height=144;const g=c.getContext('2d');g.fillStyle='#254943';g.fillRect(0,0,768,144);g.strokeStyle='#c5aa70';g.lineWidth=7;g.strokeRect(8,8,752,128);g.fillStyle='#f5e5bd';g.textAlign='center';g.font='bold 50px serif';g.fillText(STATIONS[index].name.toUpperCase(),384,64,730);g.font='26px serif';g.fillText('HERITAGE LINE · STAIRS TO TRAINS',384,111,700);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
   const sign=new T.Mesh(new T.PlaneGeometry(2.35,.36),new T.MeshBasicMaterial({map:tex}));sign.position.set(0,2.48,.158);group.add(sign);
   const c2=document.createElement('canvas');c2.width=384;c2.height=256;const q=c2.getContext('2d');q.fillStyle='#254943';q.fillRect(0,0,384,256);q.strokeStyle='#ceb782';q.lineWidth=6;q.strokeRect(7,7,370,242);q.fillStyle='#f5e5bd';q.textAlign='center';q.font='bold 38px serif';q.fillText('TO TRAINS',192,61);q.lineWidth=18;q.strokeStyle='#f5e5bd';q.beginPath();q.moveTo(192,86);q.lineTo(192,202);q.lineTo(145,158);q.moveTo(192,202);q.lineTo(239,158);q.stroke();const t2=new T.CanvasTexture(c2);t2.colorSpace=T.SRGBColorSpace;const q2=new T.Mesh(new T.PlaneGeometry(1.05,.70),new T.MeshBasicMaterial({map:t2}));q2.position.set(0,1.48,-2.035);group.add(q2);
   group.position.set(a.x,a.z,-a.y);group.rotation.y=a.heading-Math.PI/2;api.worldScene.add(group);portal={index,a,group};priorDoor=null;
 }
 function portalLocal(a,x,y){const dx=x-a.x,dy=y-a.y;return {along:dx*Math.cos(a.heading)+dy*Math.sin(a.heading),side:-dx*Math.sin(a.heading)+dy*Math.cos(a.heading)};}
 function worldSolid(x,y,z){if(!portal||z<portal.a.z-.25||z>portal.a.z+2.6)return false;const p=portalLocal(portal.a,x,y),w=Math.abs(p.side);return p.along>=-.1&&p.along<2.45&&(w>.88&&w<1.65||p.along>1.95&&w<1.55);}
 // Camera rays use the body's real wall/roof envelope, not a visual-only
 // pavilion that can swallow the third-person boom at the arrival threshold.
 function worldPointSolid(x,y,z,r=.0){
   if(!portal)return false;
   const p=portalLocal(portal.a,x,y),w=Math.abs(p.side),h=z-portal.a.z;
   if(h<-.07-r||h>3.02+r||p.along<-.24-r||p.along>2.24+r||w>1.44+r)return false;
   return (w>1.06-r&&h<2.64+r)||(p.along>2.04-r&&h<2.56+r)||(h>2.34-r&&p.along<.10+r)||(h>2.56-r);
 }
 function worldTick(dt){
   if(trip)return;
   portalRetry=Math.max(0,portalRetry-dt);const p=api.position();if(!p.ready)return;
   const index=closestStop(p.x,p.y),s=STATIONS[index],distance=Math.hypot(p.x-s.point[0],p.y-s.point[1]);
   if(portal&&portal.index!==index||portal&&distance>145)disposePortal();
   if(!portal&&distance<130&&portalRetry===0){portalRetry=1;const a=api.anchor(s);if(a)createPortal(index,a);}
   if(!portal)return;
   const q=portalLocal(portal.a,p.x,p.y),moving=(p.vx||0)*Math.cos(portal.a.heading)+(p.vy||0)*Math.sin(portal.a.heading);
   if(api.canEnter()&&Math.abs(q.side)<.66&&q.along>=-.06&&q.along<.92&&(priorDoor!==null&&priorDoor<-.06||moving>.32)){
      enter(portal.index,q.side);return;
   }
   priorDoor=q.along;
 }
 function enter(index,side=0){
   root.querySelector('aside').hidden=true;$('view').textContent='Show route';$('view').setAttribute('aria-expanded','false');gps.close();api.before();trip=new SubwayTrip(index);origin=index;chosen=index===STATIONS.length-1?index-1:index+1;build();resetMotion();
   px=STAIR.x+Math.max(-.60,Math.min(.60,side));pz=STAIR.entry-.04;py=subwayFloor(px,pz)+1.66;root.hidden=false;document.body.dataset.subway='1';$('destination').value=chosen;refresh();document.activeElement?.blur();
 }
 function exit(){
   if(!trip||trip.seated)return false;const s=STATIONS[trip.station],a=api.anchor(s);if(!a||!api.surface(a)){return false;}
   trip=null;root.hidden=true;delete document.body.dataset.subway;document.activeElement?.blur();resetMotion();dispose();disposePortal();portalRetry=0;api.after?.();return true;
 }
 function guide(message){$('status').textContent=message;document.activeElement?.blur();}
 $('board').onclick=()=>guide('Walk through an open vestibule door at either end of the train to board.');
 $('alight').onclick=()=>guide('Walk to a vestibule and through the open door to step onto the platform.');
 $('exit').onclick=()=>guide('Follow the EXIT TO STREET sign to the stairs at the end of the platform.');
 $('return').onclick=()=>{if(!trip.seated&&trip.station!==origin){chosen=origin;$('destination').value=chosen;refresh();guide('Route back to your entry selected. Walk onto the train.');}};
 for(const type of ['keydown','keyup','mousedown','mouseup','mousemove','wheel','click','pointerdown','pointermove','pointerup','contextmenu']){
  addEventListener(type,e=>{if(!trip||root.contains(e.target))return;e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();
   if(type==='keydown'){held.add(e.key.toLowerCase());if(e.key==='Escape'&&root.querySelector('aside').hidden){$('view').click();}else if(e.key==='Escape')$('view').click();}
   if(type==='keyup')held.delete(e.key.toLowerCase());
   if(type==='pointerdown')drag={x:e.clientX,y:e.clientY};
   if(type==='pointerup')drag=null;
   if(type==='pointermove'&&drag){yaw-=(e.clientX-drag.x)*.004;look=Math.max(-.65,Math.min(.65,look-(e.clientY-drag.y)*.004));drag={x:e.clientX,y:e.clientY};}
  },{capture:true,passive:false});
 }
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&root.querySelector('aside').hidden)$('view').click();else if(e.key==='Escape')$('view').click();if(!['SELECT','BUTTON'].includes(e.target.tagName))held.add(e.key.toLowerCase());});
 for(const event of ['keyup','pointerdown','pointermove','pointerup','mousedown','mouseup','mousemove','click','wheel','contextmenu'])root.addEventListener(event,e=>e.stopPropagation());
 addEventListener('blur',()=>{held.clear();drag=null;});
 function refresh(){if(!trip)return;const s=STATIONS[trip.station],next=STATIONS[trip.next];
 $('station').textContent=s.name;
 const status={platform:'Walk to the train vestibule to board, or to the stairs to leave.',closing:'Doors closing · '+STATIONS[trip.destination].name,moving:'Next stop · '+next.name,opening:'Arriving at '+s.name,dwell:'Doors open · departure shortly',arrived:'Destination reached · doors open'};
 $('status').textContent=status[trip.phase];root.querySelector('.subway-walk').style.visibility='visible';$('destination').disabled=trip.seated;
 $('board').disabled=trip.seated||chosen===trip.station;
 $('alight').disabled=!['arrived','dwell'].includes(trip.phase);
 $('return').disabled=trip.seated||trip.station===origin;$('exit').disabled=trip.seated;
 $('exit').title='Walk up the stairs to the public game entrance. If a street landing is not ready, wait safely inside.';
 [...rail.children].forEach((b,i)=>{b.classList.toggle('here',i===trip.station);b.classList.toggle('target',i===chosen);b.disabled=trip.seated;});
 updateSigns(s);
 }
 function updateSigns(s){for(const sign of stationSigns){const c=sign.image,g=c.getContext('2d');g.fillStyle='#142f31';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#d5b775';g.lineWidth=7;g.strokeRect(10,10,c.width-20,c.height-20);g.fillStyle='#e9dbb7';g.font='42px sans-serif';g.textAlign='center';g.fillText(s.name.toUpperCase(),c.width/2,68,c.width-30);g.font='18px sans-serif';g.fillText('ROCHESTER SUBWAY • HERITAGE SERVICE',c.width/2,98);sign.needsUpdate=true;}
 }
 function build(){
 room=new T.Scene();room.background=new T.Color(0x12191d);room.fog=new T.Fog(0x182125,28,82);camera=new T.PerspectiveCamera(69,1,.05,110);
 room.add(new T.HemisphereLight(0xf9e7cf,0x7a7770,1.75),new T.AmbientLight(0xd6dfd2,.65));
 const key=new T.DirectionalLight(0xffe6c8,1.65);key.position.set(6,8,5);room.add(key);
 const fill=new T.DirectionalLight(0xc3e0e0,.75);fill.position.set(-3,2,-7);room.add(fill);
 const make=(color,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const stone=make(0x78766b),concrete=make(0x383b3b),tile=make(0xb6ad92,.71),trim=make(0x254943,.4,.15),steel=make(0x777c77,.44,.25),iron=make(0x34383a,.48,.15),wood=make(0x664034,.7),yellow=make(0xbd923a),body=make(0x7b392b,.30,.24),belt=make(0x4b271f,.48,.15),gold=make(0xc29b57,.56,.18),cream=make(0xe6d6b0,.52,.12),seat=make(0x563d32,.86),black=make(0x181b1a),roof=make(0x3c3734,.9),rubber=make(0x201c1a,.9),brass=make(0xa88a4f,.38,.34),brick=make(0x9a7257),floor=make(0x514d43),white=make(0xe3e0c9),glass=make(0x91b1b5,.12,.05);
 const light=new T.MeshBasicMaterial({color:0xffeed1}),red=new T.MeshBasicMaterial({color:0xd55a36});
 glass.transparent=true;glass.opacity=.24;glass.depthWrite=false;glass.side=T.DoubleSide;
 // Original procedural wall and floor finishes, UV-mapped at a physical metre
 // scale so grain is NEVER stretched across a whole wall. Only five 128px maps.
 function textured(mat,base,kind){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  g.fillStyle=base;g.fillRect(0,0,128,128);let seed=145827;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<2200;i++){const x=rand()*128,y=rand()*128,b=rand();g.fillStyle=b>.5?'#ffffff12':'#00000016';g.fillRect(x,y,1+rand()*2,1+rand()*2);}
  if(kind==='tile'||kind==='brick'){const brickwork=kind==='brick';const step=brickwork?32:64;for(let row=0;row<128/step;row++){const offset=brickwork&&row%2?32:0;for(let x=-offset;x<128;x+=64){const y=row*step;g.fillStyle='rgba(255,245,215,'+(rand()*.12)+')';g.fillRect(x+2,y+2,60,step-4);g.strokeStyle=brickwork?'#584e43a0':'#746b5b92';g.lineWidth=3;g.strokeRect(x,y,64,step);g.strokeStyle='#fff3d643';g.lineWidth=1;g.strokeRect(x+2,y+2,60,step-4);}}}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;sceneTextures.push(t);mat.color.set(0xffffff);mat.map=t;
 }
 {const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');const grad=g.createLinearGradient(0,0,0,128);grad.addColorStop(0,'#756452');grad.addColorStop(.36,'#b6a28b');grad.addColorStop(.52,'#3f3b34');grad.addColorStop(1,'#232220');g.fillStyle=grad;g.fillRect(0,0,256,128);for(let i=0;i<4;i++){g.fillStyle='#e4d7b2';g.fillRect(10+i*64,25,26,5);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;sceneTextures.push(t);room.environment=t;room.environmentIntensity=.55;}
 {const c=document.createElement('canvas');c.width=128;c.height=128;const g=c.getContext('2d');const grad=g.createLinearGradient(0,0,0,128);grad.addColorStop(0,'#c0bbb3');grad.addColorStop(.22,'#f3efe9');grad.addColorStop(.40,'#e1d8d0');grad.addColorStop(.73,'#f0e3d7');grad.addColorStop(1,'#918981');g.fillStyle=grad;g.fillRect(0,0,128,128);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;sceneTextures.push(t);body.map=t;}
 textured(stone,'#929085','stone');textured(tile,'#c3b8a2','tile');textured(concrete,'#5f6260','stone');textured(brick,'#a1785b','brick');textured(floor,'#655d4c','stone');
 const shape=new T.Shape();shape.moveTo(-.43,-.23);shape.lineTo(.43,-.23);shape.lineTo(.43,.23);shape.lineTo(-.43,.23);shape.closePath();const cushion=new T.ExtrudeGeometry(shape,{depth:.1,bevelEnabled:true,bevelSize:.045,bevelThickness:.035,bevelSegments:2,steps:1,curveSegments:1});cushion.translate(0,0,-.05);
 const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,16),group=p=>{const o=new T.Group();p.add(o);return o;};
 function solid(p,m,x,y,z,w,h,d,geo=box){const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);p.add(mesh);return mesh;}
 // Dedicated physical-sized UV geometry for the handful of large surfaces.
 function surface(p,m,x,y,z,w,h,d,repeat=1){const geo=new T.BoxGeometry(w,h,d),u=geo.attributes.uv;const sizes=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let face=0;face<6;face++)for(let i=0;i<4;i++){const k=face*4+i;u.setXY(k,u.getX(k)*sizes[face][0]/repeat,u.getY(k)*sizes[face][1]/repeat);}u.needsUpdate=true;return solid(p,m,x,y,z,1,1,1,geo);}
 function tube(p,m,x,y,z,r,length,axis='y'){const q=solid(p,m,x,y,z,r,length,r,cyl);if(axis==='x')q.rotation.z=Math.PI/2;if(axis==='z')q.rotation.x=Math.PI/2;return q;}
 function label(p,text,x,y,z,w,h,angle=0,bg='#2b2320',color='#e4d1a4'){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);g.strokeStyle=color;g.lineWidth=4;g.strokeRect(7,7,498,114);g.fillStyle=color;g.textAlign='center';g.font='bold 50px serif';g.fillText(text,256,81,472);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;sceneTextures.push(map);const q=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));q.position.set(x,y,z);q.rotation.y=angle;p.add(q);return q;}
 function batch(p){ // GPU instancing for repeated rigid details, preserving moving door subgroups.
  const sets=new Map();for(const q of [...p.children])if(q.isMesh&&!q.isInstancedMesh&&(q.geometry===box||q.geometry===cyl||q.geometry===cushion)){const k=q.geometry.uuid+q.material.uuid;if(!sets.has(k))sets.set(k,[]);sets.get(k).push(q);}
  for(const set of sets.values()){if(set.length<3)continue;const instance=new T.InstancedMesh(set[0].geometry,set[0].material,set.length);for(let i=0;i<set.length;i++){set[i].updateMatrix();instance.setMatrixAt(i,set[i].matrix);p.remove(set[i]);}p.add(instance);instance.instanceMatrix.needsUpdate=true;}
  for(const child of p.children)if(child.isGroup)batch(child);
 }
 tunnel=group(room);platform=group(room);train=group(room);
 const track=group(room);
 for(let i=0;i<100;i++){const z=i*.8-40;solid(track,wood,0,.03,z,2.45,.14,.23);for(const x of [-.74,.74])solid(track,iron,x,.1,z,.28,.06,.25);}
 for(const x of [-.74,.74]){solid(track,iron,x,.115,0,.16,.12,100);solid(track,steel,x,.195,0,.075,.045,100);}
 surface(room,concrete,0,-.11,0,13,.3,100,1.25);
 // Fictional rail-tunnel scenery; deliberately does not model real access or
 // infrastructure. Ceiling bands and warm lamps are repeated on moving loops.
 for(let z=-42;z<=42;z+=7){for(const x of [-3.2,3.2]){surface(tunnel,brick,x,2.7,z,.5,5.4,7.05,.8);solid(tunnel,iron,x*.93,2.7,z,.24,5.2,.33);}surface(tunnel,concrete,0,5.3,z,6.6,.4,7.05,1.1);solid(tunnel,iron,0,5.03,z,6.1,.22,.32);solid(tunnel,light,2.8,3.8,z,.18,.11,.7);}
 // Platform with individually scaled terrazzo seams, tiled dado, freestanding
 // cast-metal columns, enamel station signs, and restored lighting.
 surface(platform,stone,4.55,.46,0,6.1,.92,48,1.25);surface(platform,trim,1.55,.49,0,.13,.78,48,.8);
 solid(platform,yellow,1.78,.955,0,.43,.035,48);for(let z=-23.7;z<23.8;z+=.24){solid(platform,gold,1.66,.98,z,.07,.03,.06);solid(platform,gold,1.87,.98,z,.07,.03,.06);}
 for(let z=-23;z<=23;z+=1.25)solid(platform,concrete,4.83,.934,z,5.48,.012,.014);
 for(let x=2.4;x<7.5;x+=1.25)solid(platform,concrete,x,.933,0,.013,.01,48);
 surface(platform,brick,7.68,3.22,0,.24,4.5,48,.85);surface(platform,tile,7.50,2.45,0,.12,2.9,48,.62);
 surface(platform,trim,7.40,1.23,0,.12,.58,48,.65);solid(platform,gold,7.35,1.55,0,.045,.065,48);solid(platform,trim,7.38,3.91,0,.13,.16,48);
 surface(platform,concrete,-3.2,2.7,0,.4,5.4,48,1.25);surface(platform,brick,-2.95,2.38,0,.11,2.85,48,.85);
 surface(platform,concrete,0,5.25,0,15.4,.4,48,1.3);
 for(const z of [-24]){surface(platform,brick,4.8,3,z,5.65,4.15,.2,.8);surface(platform,tile,4.8,2.0,z*.994,5.5,2.1,.07,.65);solid(platform,trim,4.8,3.09,z*.989,5.5,.19,.07);}for(const [x,w] of [[2.74,1.76],[6.73,1.61]]){surface(platform,brick,x,3,24,w,4.15,.2,.8);surface(platform,tile,x,2,23.88,w,2.1,.07,.65);}
 for(let z=-20;z<=20;z+=4){
  solid(platform,iron,1.4,4.87,z,11.8,.37,.23);solid(platform,steel,1.4,4.66,z,11.8,.07,.47);
  for(const x of [-2.62,6.65]){solid(platform,trim,x,2.78,z,.29,3.7,.32);solid(platform,iron,x,1.15,z,.56,.37,.56);solid(platform,iron,x,4.48,z,.62,.23,.62);solid(platform,steel,x,2.78,z,.055,3.45,.36);}
  solid(platform,iron,4.84,4.52,z,2.78,.15,.29);solid(platform,light,4.84,4.425,z,2.5,.07,.15);
  if(z%8===0){const lod=new T.LOD();lod.position.set(6.82,1.16,z+1.7);const near=new T.Group(),far=new T.Group();
   for(const zz of [-.67,.67]){solid(near,iron,0,0,zz,.09,.47,.12);solid(near,iron,.27,.30,zz,.09,.74,.12);solid(far,iron,0,0,zz,.09,.47,.12);}
   for(let i=0;i<5;i++){solid(near,wood,-.03+(i-2)*.095,.27,0,.085,.055,1.95);solid(near,wood,.25,.48+i*.086,0,.055,.073,1.95);}
   for(const zz of [-.92,.92])solid(near,iron,-.18,.52,zz,.27,.06,.055);
   solid(far,wood,-.03,.27,0,.48,.075,1.95);solid(far,wood,.25,.64,0,.07,.46,1.95);
   batch(near);lod.addLevel(near,0);lod.addLevel(far,16);platform.add(lod);}
 }
 // Points of warm light near the signage and restored wall finish.
 for(const z of [-8,8]){const l=new T.PointLight(0xffddaa,5.5,12,2);l.position.set(4.8,4.3,z);platform.add(l);}
 for(const z of [-14,0,14]){const c=document.createElement('canvas');c.width=768;c.height=120;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;stationSigns.push(tex);const m=new T.Mesh(new T.PlaneGeometry(4,.64),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.rotation.y=-Math.PI/2;m.position.set(7.34,3.19,z);platform.add(m);}
 {const sign=new T.Mesh(new T.PlaneGeometry(3.75,.62),new T.MeshBasicMaterial({map:stationSigns[1],side:T.DoubleSide}));sign.position.set(4.6,4.08,2);platform.add(sign);for(const x of [3.05,6.15])solid(platform,iron,x,4.44,2,.05,.42,.05);}
 label(platform,'HERITAGE LINE',7.32,2.25,-8,2,.39,-Math.PI/2,'#e3d9bb','#23433e');
 label(platform,'EXIT TO STREET →',7.32,2.25,16,2.4,.39,-Math.PI/2,'#e3d9bb','#23433e');
 // True stair geometry and matching top landing. All steps have real tread
 // surfaces; the local collision floor samples exactly the same dimensions.
 const stairs=group(platform);
 for(let i=0;i<STAIR.count;i++){
   const y=STAIR.base+(i+1)*STAIR.rise,z=STAIR.start+(i+.5)*STAIR.run;
   surface(stairs,stone,STAIR.x,y-(i+1)*STAIR.rise*.5,z,2.18,(i+1)*STAIR.rise,STAIR.run+.003,.65);
   for(const x of [STAIR.x-1.15,STAIR.x+1.15]){surface(stairs,brick,x,y+1.25,z,.20,2.50,STAIR.run+.006,.6);solid(stairs,trim,x,y+.9,z,.20,.07,STAIR.run+.006);}
   solid(stairs,iron,STAIR.x-1.03,y+.10,z,.035,.07,STAIR.run+.006);
 }
 const high=STAIR.base+STAIR.count*STAIR.rise,landLen=STAIR.entry-STAIR.end+.20;
 surface(stairs,stone,STAIR.x,high-.08,STAIR.end+landLen*.5,2.30,.16,landLen,.72);
 for(const x of [STAIR.x-1.18,STAIR.x+1.18]){surface(stairs,brick,x,high+1.30,STAIR.end+landLen*.5,.20,2.60,landLen,.7);solid(stairs,trim,x,high+1.3,STAIR.entry,.22,2.6,.20);}
 solid(stairs,trim,STAIR.x,high+2.51,STAIR.end+landLen*.5,2.65,.16,landLen+.25);
 solid(stairs,stone,STAIR.x,high+2.64,STAIR.end+landLen*.5,2.76,.075,landLen+.36);
 solid(stairs,light,STAIR.x,high+2.37,STAIR.end+.5,.82,.045,.27);
 for(const sign of [-1,1]){surface(stairs,tile,STAIR.x+sign*1.075,high+1.24,STAIR.end+landLen*.5,.025,2.25,landLen-.12,.65);solid(stairs,light,STAIR.x+sign*.99,high+2.18,STAIR.end+.88,.10,.25,.19);solid(stairs,brass,STAIR.x+sign*.97,high+1.05,STAIR.end+landLen*.5,.045,.045,landLen-.15);}
 label(stairs,'STREET LEVEL',STAIR.x,high+2.30,STAIR.entry-.030,1.85,.34,Math.PI,'#254943','#e9dbb7');
 // 1916 Car 60 inspired dimensions: 2.56m exterior width, 14.83m across
 // dashes, 0.89m wheels, 8.13m truck centres. Rounded ends and roof are
 // custom mesh, not rectangular blocks. Modernized reversible service.
 const half=1.28,zEnd=7.41,bodyEnd=6.4,archBase=3.19,archRise=.46;
 function endZ(x){return zEnd-.36*Math.pow(Math.abs(x)/half,2);}
 function strip(p,mat,points,zs){const pos=[],uv=[],idx=[];for(let iz=0;iz<zs.length;iz++)for(let i=0;i<points.length;i++){const [x,y]=points[i];const z=zs[iz]*(endZ(x)/zEnd);pos.push(x,y,z);uv.push(i/(points.length-1),iz/(zs.length-1));}for(let iz=0;iz<zs.length-1;iz++)for(let i=0;i<points.length-1;i++){const k=iz*points.length+i,n=k+points.length;idx.push(k,n,k+1,n,n+1,k+1);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();const m=new T.Mesh(geo,mat);p.add(m);return m;}
 const curve=[];for(let i=0;i<=24;i++){const x=-1.32+i*2.64/24;curve.push([x,archBase+archRise*Math.sqrt(Math.max(0,1-(x/1.36)**2))]);}
 roof.side=T.DoubleSide;cream.side=T.DoubleSide;strip(train,roof,curve,[-zEnd,zEnd]);strip(train,cream,curve.map(([x,y])=>[x*.96,y-.065]),[-zEnd+.04,zEnd-.04]);
 // Rounded front/rear fascia closing roof ends; built from shaped strips.
 function face(p,mat,x0,x1,y0,y1,direction,offset=0){const pos=[],uv=[],idx=[];for(let i=0;i<=8;i++){const x=x0+(x1-x0)*i/8,z=direction*(endZ(x)+offset);const yTop=typeof y1==='function'?y1(x):y1;pos.push(x,y0,z,x,yTop,z);uv.push(i/8,0,i/8,1);if(i<8){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,mat);p.add(m);}
 body.side=belt.side=gold.side=black.side=steel.side=T.DoubleSide;
 solid(train,iron,0,.96,0,2.44,.29,14.4);surface(train,floor,0,1.25,0,2.46,.13,14.32,.8);
 solid(train,black,0,.84,0,2.38,.08,13.2);
 for(const x of [-1.27,1.27]){
  solid(train,body,x,1.68,0,.09,.72,11.78);solid(train,belt,x,1.31,0,.115,.16,11.78);
  solid(train,gold,x,1.43,0,.122,.028,11.78);solid(train,belt,x,2.065,0,.125,.118,11.78);
  solid(train,gold,x,2.125,0,.13,.035,11.78);solid(train,belt,x,3.06,0,.125,.28,14.1);
  solid(train,gold,x,2.925,0,.132,.023,14.1);solid(train,steel,x,3.16,0,.133,.039,14.1);solid(train,belt,x,3.25,0,.12,.18,14.1);solid(train,cream,x*.95,3.24,0,.085,.195,14.1);
  // Passenger bays: slim mullions, lower sash/transom and protective bars.
  for(let i=0;i<14;i++){const z=-5.28+i*.8128;solid(train,belt,x,2.54,z-.406,.103,.91,.095);solid(train,cream,x*.971,2.54,z-.406,.05,.91,.045);
   solid(train,glass,x,2.55,z,.036,.78,.70);solid(train,belt,x,2.72,z,.076,.055,.72);solid(train,steel,x,2.15,z,.085,.046,.72);
   for(const y of [2.23,2.35])solid(train,belt,x*1.02,y,z,.033,.027,.70);
   solid(train,body,x*1.01,1.76,z+.35,.027,.51,.021);for(const y of [1.48,1.97])solid(train,gold,x*1.012,y,z+.35,.028,.026,.028);
  }
  solid(train,belt,x,2.54,5.69,.12,1.09,.28);solid(train,belt,x,2.54,-5.69,.12,1.09,.28);
  for(const z of [-6.45,6.45]){
   const doorW=.98;
   // Right-hand vestibule leaves fold inwards around hinge pivots; portal
   // step and grab handles are part of the restored vehicle.
   for(const dir of [-1,1]){
    const leaf=group(train);leaf.position.set(x,2.21,z+dir*doorW/2);const mid=-dir*doorW/4;
    solid(leaf,body,0,-.44,mid,.1,1.04,doorW/2-.03);
    solid(leaf,belt,0,.17,mid,.11,.96,doorW/2-.03);solid(leaf,glass,0,.23,mid,.12,.69,doorW/2-.15);
    for(const dz of [-.19,.19])solid(leaf,belt,0,.20,mid+dz,.13,.87,.075);
    solid(leaf,gold,0,-.08,mid,.132,.037,doorW/2-.07);
    if(x>0)doors.push({leaf,base:z+dir*doorW/2,dir,fold:true});
   }
   solid(train,steel,x,1.08,z,.39,.11,1.04);solid(train,iron,x*.93,.87,z,.30,.08,.98);solid(train,brass,x*1.015,2.18,z-.60,.065,.59,.06);solid(train,brass,x*1.015,2.18,z+.60,.065,.59,.06);
   solid(train,belt,x,2.27,z-.58,.12,1.97,.10);solid(train,belt,x,2.27,z+.58,.12,1.97,.10);
  }
  label(train,'60',x*1.055,1.77,-3.55,.55,.19,x>0?Math.PI/2:-Math.PI/2,'#7b392b','#d2ad69');
  label(train,'ROCHESTER TRANSIT',x*1.055,3.055,0,2.85,.215,x>0?Math.PI/2:-Math.PI/2,'#4b271f','#e3c47e');
  // Paired transverse cherry-trimmed seats and metal seat legs, not benches.
  for(let z=-4.85;z<=4.8;z+=1.02){const cx=x*.57;solid(train,wood,cx,1.51,z,.89,.18,.51);const pad=solid(train,seat,cx,1.64,z,1,1,1,cushion);pad.rotation.x=-Math.PI/2;
   const back=solid(train,seat,cx,1.94,z+.25,1,1,1,cushion);back.rotation.x=-.10;
   solid(train,wood,cx,2.215,z+.28,.88,.08,.12);for(const dx of [-.32,.32]){solid(train,iron,cx+dx,1.40,z,.065,.28,.33);tube(train,brass,cx+dx,1.78,z,.024,.35,'z');}}
  // Underframe truck centres and wheelbase from museum specification.
  for(const z of [-4.064,4.064]){const xWheel=x*.6;solid(train,iron,xWheel,.57,z,.31,.28,2.21);
   for(const dz of [-.914,.914]){tube(train,iron,xWheel,.57,z+dz,.445,.135,'x');tube(train,steel,xWheel,.57,z+dz,.383,.156,'x');tube(train,iron,xWheel,.57,z+dz,.34,.164,'x');tube(train,steel,xWheel,.57,z+dz,.12,.18,'x');solid(train,iron,xWheel*1.03,.80,z+dz,.33,.31,.41);}
   solid(train,iron,xWheel,.36,z,.23,.16,1.51);
   for(let i=0;i<4;i++)tube(train,steel,xWheel*1.05,.59+i*.05,z,.16,.032,'y');
  }
 }
 // Rounded dashes: framed three-part front glazing, central round headlight,
 // small markers, fold-down safety fender, coupler and designation board.
 for(const direction of [-1,1]){
  face(train,body,-half,half,1.22,2.02,direction);face(train,belt,-half,half,2.02,2.12,direction,.015);face(train,belt,-half,half,2.89,3.19,direction);face(train,roof,-half,half,3.19,x=>archBase+archRise*Math.sqrt(Math.max(0,1-(x/1.36)**2)),direction);
  for(const [a,b] of [[-1.19,-.43],[-.38,.38],[.43,1.19]]){face(train,glass,a,b,2.15,2.86,direction,-.009);face(train,belt,a-.035,a+.025,2.1,2.9,direction,.018);face(train,belt,b-.025,b+.035,2.1,2.9,direction,.018);face(train,steel,a,b,2.73,2.77,direction,.018);}
  face(train,gold,-half,half,1.42,1.445,direction,.02);
  label(train,direction>0?'HERITAGE':'ROCHESTER',0,3.037,direction*(zEnd+.021),1.1,.22,direction>0?0:Math.PI,'#201b19','#f2d39a');
  tube(train,iron,0,1.83,direction*(zEnd+.08),.265,.20,'z');tube(train,brass,0,1.83,direction*(zEnd+.199),.211,.04,'z');tube(train,light,0,1.83,direction*(zEnd+.224),.178,.026,'z');
  for(const x of [-.93,.93]){tube(train,iron,x,1.76,direction*(endZ(x)+.04),.093,.12,'z');tube(train,direction===1?light:red,x,1.76,direction*(endZ(x)+.11),.067,.026,'z');}
  solid(train,iron,0,.71,direction*(zEnd+.04),.38,.23,.39);
  for(let i=-7;i<=7;i++){const q=solid(train,iron,i*.13,.52,direction*(zEnd+.16),.055,.075,.63);q.rotation.x=direction*.35;}
  solid(train,steel,0,.43,direction*(zEnd+.44),1.88,.08,.07);
  solid(train,black,0,1.44,direction*6.45,.37,.29,.44);const glint=new T.PointLight(0xffd9a0,2.6,6,2);glint.position.set(0,1.83,direction*(zEnd+.38));train.add(glint);
 }
 // A rib follows the actual inner crown and breaks up the long ceiling.
 const ribPath=new T.CatmullRomCurve3(curve.map(([x,y])=>new T.Vector3(x*.951,y-.087,0)));
 const ribGeo=new T.TubeGeometry(ribPath,20,.023,4,false);
 for(const z of [-6.2,-4.65,-3.1,-1.55,0,1.55,3.1,4.65,6.2])solid(train,cream,0,0,z,1,1,1,ribGeo);
 for(let z=-6;z<6.2;z+=2.4){tube(train,brass,0,3.34,z,.14,.12);tube(train,light,0,3.27,z,.115,.05);solid(train,steel,-.27,2.40,z,.032,1.75,.032);}
 for(const x of [-.44,.44])solid(train,brass,x,3.1,0,.035,.035,11.4);
 for(const z of [-5,0,5]){solid(train,iron,0,3.68,z,.45,.12,.58);solid(train,steel,0,3.77,z,.41,.06,.54);}
 // Local procedural details are instanced by geometry/material, so compatible
 // with Browser Low. Main city scene is not drawn alongside this isolated room.
 batch(track);batch(tunnel);batch(platform);batch(train);
 }
 function dispose(){if(room){const g=new Set(),m=new Set(),textures=new Set([...stationSigns,...sceneTextures]);room.traverse(o=>{if(o.geometry)g.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(x=>m.add(x));});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());textures.forEach(x=>x.dispose());}room=camera=train=platform=tunnel=null;doors=[];stationSigns=[];sceneTextures=[];}
 function draw(dt){if(!trip)return false;
 const old=trip.phase+trip.station,doorBusy=trip.phase==='dwell'&&px>.95&&px<1.86;
 if(!doorBusy)trip.tick(Math.min(dt,1));dt=Math.min(dt,.12);api.prefetch(STATIONS[trip.seated?trip.next:trip.station]);
 if(old!==trip.phase+trip.station){refresh();if(trip.phase==='closing')soundCue('train-close',{gain:.75});if(trip.phase==='opening')soundCue('train-open',{gain:.75});if(trip.phase==='arrived')soundCue('train-bell',{gain:.7});}
 const p=trip.progress,move=trip.phase==='moving';let shift=0;sceneAudio(dt,{active:true,indoor:true,train:move?.9:.08});
 if(move&&p>.75&&lastSign!==trip.next){lastSign=trip.next;updateSigns(STATIONS[trip.next]);}else if(!move)lastSign=trip.station;
 if(move){const metres=legDuration(trip.station,trip.next)*9;shift=-trip.direction*metres*smooth(p);}
 platform.visible=!move||p<.25||p>.75;platform.position.z=move?(p<.5?shift:trip.direction*(1-smooth(p))*legDuration(trip.station,trip.next)*9):0;
 tunnel.visible=move&&p>.19&&p<.81;tunnel.position.z=move?((shift%7)+7)%7:0;
 doors.forEach(d=>{if(d.fold)d.leaf.rotation.y=d.dir*Math.PI*.48*trip.doors;else d.leaf.position.z=d.base+d.dir*trip.doors*.70;});
 const beforeX=px,beforeZ=pz,axis=(k,j)=>Number(held.has(k))-Number(held.has(j));yaw+=axis('arrowleft','arrowright')*dt;
 const f=axis('w','s'),s=axis('d','a'),v=Math.max(1,Math.hypot(f,s)),open=trip.doors>.95&&(!trip.seated||['arrived','dwell'].includes(trip.phase));
 let q=subwayWalk({x:px,z:pz},(-Math.sin(yaw)*f+Math.cos(yaw)*s)*dt*2.6/v,(-Math.cos(yaw)*f-Math.sin(yaw)*s)*dt*2.6/v,{aboard:trip.seated,open});
 px=q.x;pz=q.z;
 if(!trip.seated&&px<.72&&DOOR_Z.some(v=>Math.abs(pz-v)<.42)){
   if(trip.board(chosen)){soundCue('train-bell',{gain:.7});refresh();}
 }
 else if(trip.seated&&open&&px>1.86&&trip.alight()){soundCue('step-metal',{gain:.6});if(chosen===trip.station)chosen=trip.station===STATIONS.length-1?trip.station-1:trip.station+1;$('destination').value=chosen;refresh();}
 if(!trip.seated&&pz>=STAIR.entry-.02&&pz>beforeZ){if(exit())return false;pz=STAIR.entry-.06;guide('Street landing is not ready. Wait safely here or return to the platform.');}
 stride+=Math.hypot(px-beforeX,pz-beforeZ);if(stride>.75){stride%=.75;steps.play('concrete',.6);}
 py+=(subwayFloor(px,pz)+1.66-py)*Math.min(1,dt*12);
 camera.aspect=Math.max(.2,canvas.clientWidth/Math.max(1,canvas.clientHeight));camera.updateProjectionMatrix();
 camera.position.set(px,py,pz);camera.rotation.set(look,yaw,0,'YXZ');renderer.render(room,camera);return true;
 }
 return {get active(){return !!trip;},draw,worldTick,worldSolid,worldPointSolid,sample:()=>({active:!!trip,station:trip?.station??portal?.index,phase:trip?.phase??'street',x:px,z:pz,height:subwayFloor(px,pz),yaw,portal:portal?{...portal.a,index:portal.index}:null})};
}
