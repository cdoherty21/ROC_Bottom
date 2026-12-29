import {STATIONS,closestStop,SubwayTrip,smooth,legDuration} from './subway_core.mjs';

// Isolated fictional restored transit. No city collision/geometry mutation;
// return to surface is routed through the existing validated fast travel path.
export function createSubway(T,renderer,canvas,gps,api){
 let lastSign=-1,trip=null,room=null,camera=null,train=null,platform=null,tunnel=null,doors=[],stationSigns=[],sceneTextures=[],chosen=0,held=new Set(),yaw=0,look=0,px=4.2,pz=5,drag=null;
 const root=document.createElement('section');root.id='roc-subway';root.hidden=true;root.setAttribute('aria-label','Restored Rochester Subway');
 root.innerHTML='<aside><header><small>ROC BOTTOM · HERITAGE TRANSIT</small><h2 id="subway-station"></h2><p id="subway-status" role="status" aria-live="polite"></p></header><div class="subway-route" aria-label="Historical route"></div><label for="subway-destination">Travel to</label><select id="subway-destination"></select><div class="subway-actions"><button id="subway-board">Board train</button><button id="subway-alight">Get off train</button><button id="subway-exit">Exit to street</button><button id="subway-return">Return to entry</button></div><small>WASD / arrows · look with drag. Fictional restored service; historic stop names, not present-day access points.</small></aside><div class="subway-walk" role="group" aria-label="Platform movement"><button data-key="a" aria-label="Walk left">←</button><button data-key="w" aria-label="Walk forward">↑</button><button data-key="s" aria-label="Walk backward">↓</button><button data-key="d" aria-label="Walk right">→</button></div><div id="subway-tag">ROCHESTER SUBWAY <span>HERITAGE LINE</span></div>';
 const css=document.createElement('style');css.textContent=`
 #roc-subway{position:fixed;inset:0;z-index:100002;pointer-events:none;font:14px system-ui;color:#eae6dd}
 #roc-subway[hidden]{display:none}body[data-subway] :is(#hud,#nav,#prompt,#minimap,#help,#detailHint,#gps-hud,#ow-status,#ow-wanted,#ow-vitals,#ow-ringo-btn,#ow-cross,#ow-talk,#ow-hurt,#tc-act,#tc-top,#tc-ring,#roc-interior-prompt){visibility:hidden!important}#roc-subway aside{position:absolute;top:14px;right:14px;width:min(340px,calc(100vw - 28px));max-height:calc(100% - 28px);overflow:auto;background:#112128ee;border:1px solid #b69c67;padding:16px;box-sizing:border-box;box-shadow:0 8px 28px #0007;pointer-events:auto}
 #roc-subway h2{margin:6px 0;font-size:25px;letter-spacing:.02em}#roc-subway small{font-size:11px;color:#cbb990;letter-spacing:.06em}#roc-subway p{margin:7px 0 12px;min-height:2.6em;color:#ccded9}#roc-subway label{display:block;margin:11px 0 4px;color:#e6d2ac}
 #roc-subway button,#roc-subway select{color:#eee;background:#1b353f;border:1px solid #55706e;border-radius:3px;padding:9px;font:inherit;min-height:40px}#roc-subway select{width:100%}#roc-subway button:not(:disabled){cursor:pointer}#roc-subway button:disabled{opacity:.38}
 #roc-subway .subway-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0}#roc-subway .subway-route{display:grid;max-height:25vh;overflow:auto;grid-template-columns:1fr 1fr;gap:3px}#roc-subway .subway-route button{padding:3px 6px;min-height:28px;text-align:left;font-size:11px;border-color:#334c4d}#roc-subway .subway-route .here{border-color:#f2ca7c;background:#315e5c;color:#fff}#roc-subway .subway-route .target{border-color:#caad76}
 #subway-tag{position:absolute;left:18px;bottom:20%;font-size:20px;letter-spacing:.15em;text-shadow:0 2px 4px #000}#subway-tag span{display:block;color:#dfcc98;font-size:11px}
 #roc-subway .subway-walk{display:none;position:absolute;left:12px;top:28%;gap:4px;pointer-events:auto}#roc-subway .subway-walk button{touch-action:none;padding:6px;min-width:40px} @media(pointer:coarse){#roc-subway .subway-walk{display:flex}}
 @media(max-width:680px){#roc-subway aside{top:auto;bottom:8px;right:8px;max-height:48%;width:calc(100vw - 16px);padding:10px}#roc-subway .subway-route{max-height:75px}#subway-tag{top:14px;bottom:auto;font-size:16px}}
 `;document.head.append(css);document.body.append(root);const $=id=>root.querySelector('#subway-'+id);
 const rail=root.querySelector('.subway-route');
 root.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(b.dataset.key);};for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>held.delete(b.dataset.key));});
 STATIONS.forEach((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=s.name;$('destination').append(o);const b=document.createElement('button');b.textContent=(i+1)+'. '+s.name;b.dataset.stop=s.id;b.onclick=()=>{if(!trip.seated){chosen=i;$('destination').value=i;refresh();}};rail.append(b);});
 $('destination').onchange=()=>{chosen=Number($('destination').value);refresh();};
 const button=document.createElement('button');button.id='gps-subway';button.textContent='Heritage Subway';button.title='Enter an imagined restored historical subway';gps.box.querySelector('header').insertBefore(button,gps.box.querySelector('#gps-close'));button.onclick=()=>{if(!api.canEnter()){gps.status.textContent='Leave your vehicle and finish the current interaction before boarding.';return;}const p=api.position();enter(closestStop(p.x,p.y));};
 // Only broad, fictional game service zones appear as markers, never old entrances.
 gps.subwayOverlay=(ctx,project,scale)=>{if(scale<.016)return;ctx.save();ctx.fillStyle='#edc47d';ctx.strokeStyle='#203536';ctx.font='11px system-ui';ctx.lineWidth=2;STATIONS.forEach(s=>{const [x,y]=project(s.point);ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.stroke();if(scale>.065){ctx.strokeText(s.name,x+8,y+4);ctx.fillText(s.name,x+8,y+4);}});ctx.restore();};
 function resetMotion(){held.clear();yaw=.48;look=-.05;px=5.3;pz=12;drag=null;api.reset();}
 function enter(index){gps.close();api.before();trip=new SubwayTrip(index);chosen=index===STATIONS.length-1?index-1:index+1;build();resetMotion();root.hidden=false;document.body.dataset.subway='1';$('destination').value=chosen;refresh();$('destination').focus();}
 function exit(returnEntry=false){if(!trip||trip.seated)return;if(!returnEntry&&!api.canSurface(STATIONS[trip.station]))return;
 const s=STATIONS[trip.station];if(!returnEntry&&!api.surface(s))return;trip=null;root.hidden=true;delete document.body.dataset.subway;document.activeElement?.blur();resetMotion();dispose();}
 $('board').onclick=()=>{if(trip.board(chosen)){yaw=-.9;look=-.05;px=.1;pz=2;document.activeElement?.blur();refresh();}};
 $('alight').onclick=()=>{if(trip.alight()){document.activeElement?.blur(); resetMotion();refresh();}};
 $('exit').onclick=()=>exit(false);$('return').onclick=()=>exit(true);
 for(const type of ['keydown','keyup','mousedown','mouseup','mousemove','wheel','click','pointerdown','pointermove','pointerup','contextmenu']){
  addEventListener(type,e=>{if(!trip||root.contains(e.target))return;e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();
   if(type==='keydown'){held.add(e.key.toLowerCase());if(e.key==='Escape'&&!trip.seated)exit(true);}
   if(type==='keyup')held.delete(e.key.toLowerCase());
   if(type==='pointerdown')drag={x:e.clientX,y:e.clientY};
   if(type==='pointerup')drag=null;
   if(type==='pointermove'&&drag){yaw-=(e.clientX-drag.x)*.004;look=Math.max(-.65,Math.min(.65,look-(e.clientY-drag.y)*.004));drag={x:e.clientX,y:e.clientY};}
  },{capture:true,passive:false});
 }
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!trip.seated)exit(true);if(!['SELECT','BUTTON'].includes(e.target.tagName))held.add(e.key.toLowerCase());});
 for(const event of ['keyup','pointerdown','pointermove','pointerup','mousedown','mouseup','mousemove','click','wheel','contextmenu'])root.addEventListener(event,e=>e.stopPropagation());
 addEventListener('blur',()=>{held.clear();drag=null;});
 function refresh(){if(!trip)return;const s=STATIONS[trip.station],next=STATIONS[trip.next];
 $('station').textContent=s.name;
 const status={platform:'Stand clear of the platform edge. Select a destination.',closing:'Doors closing · '+STATIONS[trip.destination].name,moving:'Next stop · '+next.name,opening:'Arriving at '+s.name,dwell:'Doors open · departure shortly',arrived:'Destination reached · doors open'};
 $('status').textContent=status[trip.phase];root.querySelector('.subway-walk').style.visibility=trip.seated?'hidden':'visible';$('destination').disabled=trip.seated;
 $('board').disabled=trip.seated||chosen===trip.station;
 $('alight').disabled=!['arrived','dwell'].includes(trip.phase);
 $('return').disabled=trip.seated;$('exit').disabled=trip.seated||!api.canSurface(s);
 $('exit').title=api.canSurface(s)?'Exit near the fictional station service zone':'No developed street landing in this area. Return to your entry instead.';
 [...rail.children].forEach((b,i)=>{b.classList.toggle('here',i===trip.station);b.classList.toggle('target',i===chosen);b.disabled=trip.seated;});
 updateSigns(s);
 }
 function updateSigns(s){for(const sign of stationSigns){const c=sign.image,g=c.getContext('2d');g.fillStyle='#142f31';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#d5b775';g.lineWidth=7;g.strokeRect(10,10,c.width-20,c.height-20);g.fillStyle='#e9dbb7';g.font='42px sans-serif';g.textAlign='center';g.fillText(s.name.toUpperCase(),c.width/2,68,c.width-30);g.font='18px sans-serif';g.fillText('ROCHESTER SUBWAY • HERITAGE SERVICE',c.width/2,98);sign.needsUpdate=true;}
 }
 function build(){
 room=new T.Scene();room.background=new T.Color(0x172126);room.fog=new T.Fog(0x172126,22,76);camera=new T.PerspectiveCamera(69,1,.05,110);
 room.add(new T.HemisphereLight(0xf7ecd2,0x827d71,2.35),new T.AmbientLight(0xd6dfd2,1.2));
 const key=new T.DirectionalLight(0xffe7c4,2.0);key.position.set(6,6,8);room.add(key);
 const fill=new T.DirectionalLight(0xb4d5db,1.1);fill.position.set(-3,2,-7);room.add(fill);
 const make=(color,roughness=.82,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const stone=make(0x78766b),concrete=make(0x383b3b),tile=make(0xa6a294,.73),trim=make(0x245052,.4,.25),steel=make(0x777c77,.44,.28),iron=make(0x445052,.48,.18),wood=make(0x634834),yellow=make(0xc2a353),body=make(0x44756d,.38,.2),cream=make(0xd4c7a2,.42,.15),seat=make(0x405b52,.77),black=make(0x10191d),light=new T.MeshBasicMaterial({color:0xffe3ac});
 const glass=make(0x8ab0ab,.15,.08);glass.transparent=true;glass.opacity=.19;glass.depthWrite=false;
 // Tiny, deterministic local surface textures. The restored station is
 // fictional, so its patina is intentionally art directed, not measured.
 function textured(mat,base,kind){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  g.fillStyle=base;g.fillRect(0,0,128,128);let seed=145827;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<1700;i++){const x=rand()*128,y=rand()*128,b=rand();g.fillStyle=b>.5?'#ffffff13':'#00000015';g.fillRect(x,y,kind==='wood'?2+rand()*15:1+rand()*2,1);}
  if(kind==='tile'){g.strokeStyle='#4a48444a';g.lineWidth=2;for(let i=0;i<=128;i+=32){g.beginPath();g.moveTo(i,0);g.lineTo(i,128);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(128,i);g.stroke();}}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;sceneTextures.push(t);mat.color.set(0xffffff);mat.map=t;
 }
 textured(stone,'#8d8b79','stone');textured(tile,'#d2c7af','tile');textured(wood,'#79593a','wood');textured(concrete,'#535651','stone');
 const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,12),group=p=>{const o=new T.Group();p.add(o);return o;};
 function solid(p,m,x,y,z,w,h,d,geo=box){const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);p.add(mesh);return mesh;}
 tunnel=group(room);platform=group(room);train=group(room);
 const sleeper=new T.InstancedMesh(box,wood,100);let dummy=new T.Object3D();for(let i=0;i<100;i++){dummy.position.set(0,.06,i*.8-40);dummy.scale.set(2.65,.13,.22);dummy.updateMatrix();sleeper.setMatrixAt(i,dummy.matrix);}room.add(sleeper);
 for(const x of [-.74,.74])solid(room,steel,x,.19,0,.095,.15,100);
 solid(room,concrete,0,-.11,0,13,.3,100);
 // Tunnel walls and ribs move past the carriage during the journey.
 for(let z=-42;z<=42;z+=7){for(const x of [-3.2,3.2]){solid(tunnel,concrete,x,2.7,z,.5,5.4,7.1);solid(tunnel,iron,x*.93,2.7,z,.24,5.2,.27);}solid(tunnel,concrete,0,5.3,z,6.6,.4,7.1);solid(tunnel,light,2.8,3.8,z,.18,.11,.65);}
 // Reusable period-inspired station module. Safe platform and yellow tactile strip.
 solid(platform,stone,4.55,.56,0,6.1,1.12,48);solid(platform,yellow,1.68,1.14,0,.38,.06,48);
 for(let z=-23;z<=23;z+=1){solid(platform,concrete,4.8,1.125,z,5.3,.016,.024);}
 solid(platform,tile,7.6,3.1,0,.24,4,48);solid(platform,trim,7.43,1.5,0,.1,.7,48);
 solid(platform,stone,0,5.25,0,15.4,.4,48);solid(platform,concrete,-3.2,2.7,0,.4,5.4,48);
 for(let z=-20;z<=20;z+=8){
  solid(platform,iron,6.7,3.1,z,.4,3.95,.4);solid(platform,trim,6.7,1.22,z,.65,.2,.65);
  solid(platform,iron,4.85,4.78,z,3.2,.18,.33);solid(platform,light,4.85,4.63,z,2.65,.12,.21);
  solid(platform,wood,6.7,1.62,z+2.1,.47,.14,1.85);solid(platform,wood,7.02,1.97,z+2.1,.12,.65,1.85);for(const zz of [-.65,.65])solid(platform,iron,6.7,1.4,z+2.1+zz,.11,.42,.14);
 }
 for(const z of [-14,0,14]){const c=document.createElement('canvas');c.width=768;c.height=120;const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;stationSigns.push(tex);const m=new T.Mesh(new T.PlaneGeometry(4,.64),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.rotation.y=-Math.PI/2;m.position.set(7.44,3.22,z);platform.add(m);}
 {const sign=new T.Mesh(new T.PlaneGeometry(3.9,.64),new T.MeshBasicMaterial({map:stationSigns[1],side:T.DoubleSide}));sign.position.set(4.6,4.14,-1);platform.add(sign);solid(platform,iron,4.6,4.65,-1,.06,.44,.06);}
 // Original two-ended railcar, built from a chassis, windows, vestibules,
 // separated sliding leaves, captive rails and recognizable period details.
 solid(train,iron,0,.56,0,2.78,.48,17.6);solid(train,wood,0,1.09,0,2.89,.24,17.7);solid(train,cream,0,3.55,0,3,.35,17.8);
 solid(train,body,0,3.72,0,2.75,.26,17.45);solid(train,cream,0,1.48,0,2.72,.12,17.6);
 for(const x of [-1.46,1.46]){solid(train,cream,x,1.31,0,.045,.10,17.65);solid(train,steel,x,3.43,0,.06,.08,17.65);for(let i=0;i<16;i++)solid(train,cream,x,1.48,i-7.5,.045,.035,.035);}
 for(const x of [-1.45,1.45]){
  for(const z of [-7.9,-4.55,-1.22,2.12,5.45,8.1])solid(train,cream,x,2.39,z,.14,1.98,.18);
  for(const z of [-6.25,-2.9,.45,3.79,7.05]){
   if(x>0&&Math.abs(z-.45)<.1){
    for(const dir of [-1,1]){const leaf=group(train);leaf.position.set(x,2.25,z+dir*.77);solid(leaf,body,0,-.24,0,.13,1.72,1.5);solid(leaf,glass,0,.38,0,.15,.95,.98);solid(leaf,cream,0,.93,0,.14,.18,1.47);doors.push({leaf,base:z+dir*.77,dir});}continue;
   }
   solid(train,body,x,1.63,z,.14,.87,3.12);solid(train,glass,x,2.68,z,.14,1.07,3.08);solid(train,cream,x,3.35,z,.16,.22,3.12);solid(train,iron,x*.94,2.69,z,.12,1.1,.09);
  }
  for(const z of [-6.5,-3.9,3.8,6.3]){solid(train,seat,x*.74,1.58,z,.57,.22,2.0);solid(train,seat,x*.88,1.91,z,.17,.65,2.0);}
  solid(train,steel,x*.75,3.18,0,.05,.05,15);
  for(const z of [-5.4,5.4]){for(const zz of [-.76,.76]){const wheel=solid(train,iron,x*.6,.49,z+zz,.41,.14,.41,cyl);wheel.rotation.z=Math.PI/2;}solid(train,iron,x*.6,.66,z,.42,.37,2);}
 }
 for(const z of [-8.85,8.85]){solid(train,body,0,2.14,z,2.86,2.6,.18);solid(train,glass,0,2.79,z*1.014,2.14,1,.06);solid(train,light,0,1.99,z*1.018,.3,.25,.08);solid(train,iron,0,.68,z*1.036,.42,.32,.5);}
 for(const z of [-7,-3,1,5]){solid(train,light,0,3.34,z,.8,.055,1.05);solid(train,steel,-.5,2.25,z,.045,1.95,.045);}
 }
 function dispose(){if(room){const g=new Set(),m=new Set(),textures=new Set([...stationSigns,...sceneTextures]);room.traverse(o=>{if(o.geometry)g.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(x=>m.add(x));});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());textures.forEach(x=>x.dispose());}room=camera=train=platform=tunnel=null;doors=[];stationSigns=[];sceneTextures=[];}
 function draw(dt){if(!trip)return false;const old=trip.phase+trip.station;trip.tick(Math.min(dt,1));dt=Math.min(dt,.12);if(old!==trip.phase+trip.station)refresh();
 const p=trip.progress,move=trip.phase==='moving';let shift=0;
 if(move&&p>.75&&lastSign!==trip.next){lastSign=trip.next;updateSigns(STATIONS[trip.next]);}else if(!move)lastSign=trip.station;
 if(move){const metres=legDuration(trip.station,trip.next)*9;shift=-trip.direction*metres*smooth(p);}
 platform.visible=!move||p<.25||p>.75;platform.position.z=move?(p<.5?shift:trip.direction*(1-smooth(p))*legDuration(trip.station,trip.next)*9):0;
 // Hide tunnel side walls while the platform is alongside the train.
 tunnel.visible=move&&p>.19&&p<.81;tunnel.position.z=move?((shift%7)+7)%7:0;
 doors.forEach(d=>{d.leaf.position.z=d.base+d.dir*trip.doors*.70;});
 if(!trip.seated){const a=(k,j)=>Number(held.has(k))-Number(held.has(j));yaw+=a('arrowleft','arrowright')*dt;const f=a('w','s'),s=a('d','a');px=Math.max(2.25,Math.min(6.2,px+(Math.sin(yaw)*f+Math.cos(yaw)*s)*dt*3));pz=Math.max(-20,Math.min(20,pz+(-Math.cos(yaw)*f+Math.sin(yaw)*s)*dt*3));}
 camera.aspect=Math.max(.2,canvas.clientWidth/Math.max(1,canvas.clientHeight));camera.updateProjectionMatrix();
 camera.position.set(px,trip.seated?2.64:2.76,pz);camera.rotation.set(look,yaw,0,'YXZ');renderer.render(room,camera);return true;
 }
 return {get active(){return !!trip;},draw};
}
