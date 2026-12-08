'use strict';
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
let roads=[],buildings=[],scenery=[],world=null,car=null,player=null,mission=null,score=0,finished=0,mode='car',keys=new Set(),w=0,h=0,last=0,newsTime=0,frame=0;
let grid=new Map(),bounds=null,stream=null,streamTime=0;
const CELL=50;
let storage;try{storage=window.localStorage}catch{}
const input=new ROCControls.Input(storage);
const menu=typeof createControlsMenu==='function'?createControlsMenu(input,reset):null;
const gps=typeof GPS==='function'?new GPS(()=>player&&({...player,heading:player.angle,driving:mode==='car'}),()=>world,()=>keys.clear(),true):null;
if(gps)$('open-map').onclick=()=>{if(!menu?.opened)gps.toggle();};
let cameraX=0,cameraY=0;
function inputMode(){return mode==='car'?'drive':'walk'}
function control(name){return input.value(inputMode(),name)}
function held(...names){return Number(names.some(name=>keys.has(name)))}
function axis(positive,negative,positiveKeys,negativeKeys){return clamp(control(positive)-control(negative)+held(...positiveKeys)-held(...negativeKeys),-1,1)}

const news=[
 'ROC 585 FM — The city says the potholes are now a historic district.',
 'ROC 585 FM — Today’s forecast: four seasons, all before lunch.',
 'ROC 585 FM — A local plate restaurant has introduced a side of regret.',
 'ROC 585 FM — Construction has been delayed by additional construction.',
 'ROC 585 FM — The lake effect is now classified as a personality trait.',
 'ROC 585 FM — A parking meter has been promoted to city treasurer.'
];
const jobs=['Plate delivery: get dinner there before it develops its own weather system.',
 'Pothole survey: investigate a road that has become a collection of smaller roads.',
 'Snow insurance: deliver a shovel to someone who insists it will melt by Tuesday.',
 'Local radio errand: return a microphone before the traffic reporter finds another traffic jam.'];
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function cell(x,y){return Math.floor(x/CELL)+','+Math.floor(y/CELL)}
function box(p){return p.reduce((b,q)=>[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[0]),Math.max(b[3],q[1])],[Infinity,Infinity,-Infinity,-Infinity])}
function inside(x,y,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function withinBuilding(x,y,f){return inside(x,y,f.points)&&!(f.geometry?.coordinates?.slice(1)||[]).some(r=>inside(x,y,r));}
function blocked(x,y,r){if(stream && !stream.ready(x,y))return true;if(!stream&&(!bounds||x-r<bounds[0]||y-r<bounds[1]||x+r>bounds[2]||y+r>bounds[3]))return true;for(const f of grid.get(cell(x,y))||[]){if(withinBuilding(x,y,f))return true;for(let i=0;i<8;i++){const a=i*Math.PI/4;if(withinBuilding(x+Math.cos(a)*r,y+Math.sin(a)*r,f))return true}}return false}
function makeGrid(){grid=new Map();for(const f of buildings){f.box=box(f.points);for(let x=Math.floor((f.box[0]-5)/CELL);x<=Math.floor((f.box[2]+5)/CELL);x++)for(let y=Math.floor((f.box[1]-5)/CELL);y<=Math.floor((f.box[3]+5)/CELL);y++){const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(f)}}}
function roadPoints(){const a=[];for(const f of roads){if(['footway','path','steps','cycleway','pedestrian','bridleway'].includes(f.tags.highway))continue;for(let i=1;i<f.points.length;i++){const p=f.points[i-1],q=f.points[i],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/60));for(let j=0;j<n;j++){const t=(j+.5)/n,x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t;if(!blocked(x,y,2.4))a.push({x,y,angle:Math.atan2(q[1]-p[1],q[0]-p[0]),name:f.name||'Unnamed road'})}}}return a}
let candidates=[];
function nextMission(){if(!player)return;const far=candidates.filter(p=>Math.hypot(p.x-player.x,p.y-player.y)>65);if(!far.length){mission=null;return}const p=far[(finished*73+19)%far.length];mission={...p,text:jobs[finished%jobs.length]}}
function reset(){if(!candidates.length)return;const p=candidates.reduce((a,b)=>Math.hypot(a.x,a.y)<Math.hypot(b.x,b.y)?a:b);car={x:p.x,y:p.y,angle:p.angle,speed:0};player={x:p.x,y:p.y,angle:p.angle};mode='car';cameraX=cameraY=0;score=0;finished=0;nextMission()}
function toggle(){if(!player)return;if(mode==='car'){for(const s of [1,-1]){const a=car.angle+s*Math.PI/2,x=car.x+Math.cos(a)*3,y=car.y+Math.sin(a)*3;if(!blocked(x,y,.45)){player={x,y,angle:car.angle};car.speed=0;mode='walk';break}}}else if(Math.hypot(player.x-car.x,player.y-car.y)<4){mode='car';player.x=car.x;player.y=car.y}}
function update(dt){if(!player)return;const forward=axis('forward','backward',['w','arrowup'],['s','arrowdown']),turn=axis('left','right',['a','arrowleft'],['d','arrowright']);
const brake=Math.max(control('brake'),held(' '));
if(mode==='car'){car.speed=clamp(car.speed+forward*7*dt,-6,26);car.speed*=Math.exp(-dt*(brake?0.8+4.2*brake:forward?0.15:0.8));car.angle+=turn*dt*1.9*clamp(Math.abs(car.speed)/3,0,1)*Math.sign(car.speed||1);let dx=Math.cos(car.angle)*car.speed*dt,dy=Math.sin(car.angle)*car.speed*dt;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.7));for(let i=0;i<steps;i++){if(blocked(car.x+dx/steps,car.y+dy/steps,2.1)){if(Math.abs(car.speed)>2)input.rumble('drive');car.speed=0;break}car.x+=dx/steps;car.y+=dy/steps}player.x=car.x;player.y=car.y;player.angle=car.angle}
else{let dx=-turn,dy=forward;const l=Math.max(1,Math.hypot(dx,dy)),speed=control('sprint')>.55?6.5:4.2;dx=dx/l*speed*dt;dy=dy/l*speed*dt;if(!blocked(player.x+dx,player.y,.45))player.x+=dx;if(!blocked(player.x,player.y+dy,.45))player.y+=dy;if(dx||dy)player.angle=Math.atan2(dy,dx)}
if(mission&&Math.hypot(player.x-mission.x,player.y-mission.y)<8){score+=25;finished++;input.rumble(inputMode(),.35,.6);nextMission()}
$('speed').textContent=mode==='car'?Math.round(Math.abs(car.speed)*2.23694)+' mph':'On foot';$('mode').textContent=mode==='car'?'Driving':'Walking';$('money').textContent='$'+score+' · Jobs '+finished;$('mission').textContent=mission?mission.text+' Target: '+mission.name+' · '+Math.round(Math.hypot(player.x-mission.x,player.y-mission.y))+' m':'No checkpoint available';}
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);w=r.width;h=r.height;canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)}
function line(points,project){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)))}
function draw(){ctx.fillStyle='#263a35';ctx.fillRect(0,0,w,h);if(!player)return;const scale=mode==='car'?2.5:4,cx=player.x+cameraX,cy=player.y+cameraY,project=p=>[w/2+(p[0]-cx)*scale,h/2-(p[1]-cy)*scale];const view=[cx-w/2/scale-20,cy-h/2/scale-20,cx+w/2/scale+20,cy+h/2/scale+20];const visible=b=>b[0]<=view[2]&&b[2]>=view[0]&&b[1]<=view[3]&&b[3]>=view[1];
for(const f of scenery){if(!visible(f.box))continue;if(f.kind==='water'||f.kind==='vegetation'){line(f.points,project);ctx.fillStyle=f.kind==='water'?'#365a69':'#355143';if(f.geometry?.type==='Polygon'){ctx.closePath();for(const ring of f.geometry.coordinates.slice(1)){ring.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));ctx.closePath();}ctx.fill('evenodd');}else if(f.points.length===1){ctx.beginPath();ctx.arc(...project(f.points[0]),3*scale,0,Math.PI*2);ctx.fill();}else{ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=scale*2;ctx.stroke();}}}
for(const f of roads){if(!visible(f.box))continue;line(f.points,project);ctx.lineWidth=scale*(['primary','secondary','trunk'].includes(f.tags.highway)?10:['footway','path','steps','cycleway'].includes(f.tags.highway)?1.5:6);ctx.strokeStyle='#646b6c';ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
for(const f of buildings){if(!visible(f.box))continue;line(f.points,project);ctx.closePath();for(const ring of f.geometry?.coordinates?.slice(1)||[]){ring.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));ctx.closePath();}ctx.fillStyle='#9a9b91';ctx.fill('evenodd');ctx.strokeStyle='#505c58';ctx.lineWidth=1;ctx.stroke()}
gps?.drawRoute(ctx,project);
if(mission){const p=project([mission.x,mission.y]);ctx.beginPath();ctx.arc(...p,8*scale,0,Math.PI*2);ctx.strokeStyle='#f2d36b';ctx.lineWidth=3;ctx.stroke();const q=[clamp(p[0],18,w-18),clamp(p[1],18,h-18)];ctx.fillStyle='#f2d36b';ctx.beginPath();ctx.arc(...q,5,0,Math.PI*2);ctx.fill()}
const c=project([car.x,car.y]);ctx.save();ctx.translate(...c);ctx.rotate(-car.angle);ctx.fillStyle='#b3db7a';ctx.fillRect(-2.25*scale,-1.0*scale,4.5*scale,2*scale);ctx.fillStyle='#344550';ctx.fillRect(-.3*scale,-.8*scale,1.2*scale,1.6*scale);ctx.restore();if(mode==='walk'){ctx.beginPath();ctx.arc(...project([player.x,player.y]),Math.max(3,.45*scale),0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill()}
ctx.fillStyle='#dce5e0';ctx.font='12px system-ui';ctx.fillText('N ↑',w-50,25);ctx.fillRect(w-95,42,20*scale,2);ctx.fillText('20 m',w-95,58)}
function loop(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;if(stream){streamTime+=dt;if(streamTime>.15||!player){streamTime=0;const p=player||{x:world.spawn[0],y:world.spawn[1],angle:0};stream.tick(p.x,p.y,Math.cos(p.angle)*(car?.speed||0),Math.sin(p.angle)*(car?.speed||0));}}input.poll(typeof navigator==='undefined'?[]:navigator.getGamepads?.(),inputMode());const mapOpen=menu?.opened?false:gps?.tick(input,t,dt);const paused=mapOpen||menu?.tick(t);if(paused)keys.clear();if($('inputHint'))$('inputHint').textContent=input.active?ROCControls.label(input.settings.bindings[inputMode()].interact)+' enter/exit · '+ROCControls.label(input.settings.bindings.global.settings)+' settings · '+ROCControls.label(input.settings.bindings.global.restart)+' restart':'WASD / arrows · E walk/drive · Space brake · R reset';if(player&&!paused){if(input.pressed(inputMode(),'interact'))toggle();const s=input.settings[inputMode()];cameraX=clamp(cameraX+(control('cameraRight')-control('cameraLeft'))*(s.invertX?-1:1)*45*dt,-65,65);cameraY=clamp(cameraY+(control('cameraUp')-control('cameraDown'))*(s.invertY?-1:1)*45*dt,-65,65);if(input.pressed(inputMode(),'cameraCenter'))cameraX=cameraY=0;update(dt);draw();newsTime+=dt;if(newsTime>18){newsTime=0;frame++;$('news').textContent=news[frame%news.length]}}input.end();requestAnimationFrame(loop)}
window.addEventListener('keydown',e=>{if(menu?.opened)return;const k=e.key.toLowerCase();if(gps&&(k==='m'&&!e.repeat&&e.target?.tagName!=='INPUT'||k==='escape'&&gps.opened)){e.preventDefault();gps.toggle();return;}if(gps?.opened)return;input.active=false;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' ','e','r'].includes(k)){e.preventDefault();keys.add(k);if(!e.repeat&&k==='e')toggle();if(!e.repeat&&k==='r')reset()}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
canvas.addEventListener?.('pointerdown',e=>{if(e.button===0){canvas.setPointerCapture?.(e.pointerId);}});
canvas.addEventListener?.('pointermove',e=>{if(e.buttons===1&&!menu?.opened&&!gps?.opened){const s=input.settings[inputMode()];cameraX=clamp(cameraX-e.movementX*.4*s.cameraSensitivity*(s.invertX?-1:1),-65,65);cameraY=clamp(cameraY+e.movementY*.4*s.cameraSensitivity*(s.invertY?-1:1),-65,65);}});
canvas.addEventListener?.('dblclick',()=>{cameraX=cameraY=0;});$('reset').onclick=reset;
new ResizeObserver(resize).observe(canvas);resize();requestAnimationFrame(loop);
const region=new URLSearchParams(location.search).get('region')||'park';for(const a of document.querySelectorAll('a[href="/studio"]'))a.href='/studio?region='+encodeURIComponent(region);async function start(){const d=await fetch('/api/snapshot').then(r=>r.json());if(d.world){world=d.world;const qs=new URLSearchParams(location.search),profile={...(d.profiles[qs.get('profile')||d.hardware?.recommended]||d.profiles.Laptop)};if(qs.get('profile')==='Custom'){profile.radius=clamp(Number(qs.get('radius'))||2,1,6);profile.ram_mb=clamp(Number(qs.get('ram'))||128,32,1024);profile.max_chunks=(2*profile.radius+1)**2;}stream=new ChunkStream(world,profile,features=>{roads=features.filter(f=>f.kind==='road');buildings=features.filter(f=>f.kind==='building');scenery=features.filter(f=>f.kind==='water'||f.kind==='vegetation');for(const f of [...roads,...scenery])f.box=box(f.points);makeGrid();candidates=roadPoints();if(!player&&candidates.length)reset();if(player&&!mission)nextMission();});return;}return fetch('/api/world?region='+encodeURIComponent(region)).then(r=>{if(!r.ok)throw Error('Map cache unavailable');return r.json()}).then(d=>{world=d.world;if(!world?.features?.length){$('empty').hidden=false;return}roads=world.features.filter(f=>f.kind==='road');buildings=world.features.filter(f=>f.kind==='building');for(const f of roads)f.box=box(f.points);const all=roads.flatMap(f=>f.points);if(!all.length){$('empty').hidden=false;return}bounds=box(all);makeGrid();candidates=roadPoints();if(!candidates.length){$('empty').hidden=false;return}reset()}).catch(e=>{$('empty').hidden=false;$('mission').textContent=e.message});}start().catch(e=>{$('empty').hidden=false;$('mission').textContent=e.message});



