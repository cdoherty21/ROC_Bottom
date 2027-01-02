import {STORY_INTERIORS,interiorFloor,interiorBlocked,interiorCanStand,moveInterior,interiorMotionFrame,interiorNear,safeInteriorSave,homeWakePose,HOME_WAKE_DURATION} from './story_interior_core.js?v=5abae64f22';
import {createStoryInteriorArt} from './story_interior_art.js?v=5abae64f22';
import {Footsteps,soundCue} from './sfx.js?v=5abae64f22';
import {wakeCues} from './act_one_voice_runtime.js?v=5abae64f22';
import {createInlineDialogue} from './inline_dialogue.js?v=5abae64f22';
import {keyboardWalkIntent} from './locomotion.js?v=5abae64f22';
import {ringoModel,animateRingo} from './ringo3d.js?v=5abae64f22';
import {Nav,Companion} from './gameplay.js?v=5abae64f22';
import {roomCompanionEligible} from './ringo_assist.js?v=5abae64f22';
// Dedicated mission room scene is rendered only while occupied. The exterior
// avatar remains parked at the verified public approach; indoor local position
// is saved separately and does not contaminate map/vehicle coordinates.
export function createStoryInteriorRuntime(T,api){
 const {canvas,renderer,keys,hero,anim,world,story,toast}=api;
 let prefetched=null,walkLatch=null,walkPrevious=null;
 let active=null,pending=null,pendingWake=false,padHeld=false,drag=null,saveT=0,stepDistance=0,mapT=0;
 const steps=new Footsteps(),camera=new T.PerspectiveCamera(65,1,.045,100);
 const hint=document.createElement('div');hint.id='roc-story-interior-hint';hint.hidden=true;hint.setAttribute('role','status');
 hint.style.cssText='position:fixed;left:50%;bottom:15%;transform:translateX(-50%);max-width:min(90vw,620px);padding:10px 17px;background:#111923ee;border:1px solid #c5a95c88;border-radius:10px;color:#f6efdb;text-align:center;font:600 13px/1.5 system-ui;z-index:5;pointer-events:none;box-shadow:0 4px 18px #0006';
 document.body.append(hint);
 const header=document.createElement('div');header.id='roc-story-interior-name';header.hidden=true;
 header.style.cssText='position:fixed;top:14%;left:20px;padding:8px 12px;background:#111923cc;border-left:3px solid #e8c77d;color:#f5e9c8;font:600 14px system-ui;z-index:5;pointer-events:none';
 document.body.append(header);
 const banner=document.createElement('div');banner.id='roc-story-interior-transition';banner.hidden=true;banner.style.cssText='position:fixed;inset:0;background:#0c1119;opacity:0;transition:opacity .12s;pointer-events:none;z-index:6';document.body.append(banner);
 const fade=()=>{banner.hidden=false;banner.style.opacity='1';setTimeout(()=>{banner.style.opacity='0';setTimeout(()=>{banner.hidden=true},130)},60);};
 const reset=()=>{keys.clear();api.reset?.();padHeld=false;drag=null;document.exitPointerLock?.();};
 function localMap(){
  if(!active)return;const c=document.getElementById('minimap'),g=c?.getContext('2d');if(!g)return;
  const {layout,p,hidden}=active,w=c.width,h=c.height,scale=Math.min(w,h)*.83/Math.hypot(layout.width,layout.depth);
  const X=x=>w/2+(x-layout.width/2)*scale,Z=z=>h/2-(z-layout.depth/2)*scale;
  const box=(r,fill,stroke)=>{const x=X(r.x-r.w/2),y=Z(r.z+r.d/2),a=r.w*scale,b=r.d*scale;g.fillStyle=fill;g.fillRect(x,y,a,b);if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.strokeRect(x,y,a,b);}};
  g.save();g.clearRect(0,0,w,h);g.fillStyle='#17242e';g.fillRect(0,0,w,h);
  for(const f of layout.floors)box(f,Math.abs(f.y-p.y)<.45?'#50606a':'#303c45','#7592a0');
  for(const r of layout.stairs)box(r,'#786f4c','#aa9a67');
  for(const r of layout.walls)box(r,'#a9b6bf');
  for(const r of layout.obstacles)if(!hidden.has(r.id)&&Math.abs(r.y-p.y)<.45)box(r,'#354550','#657784');
  const target=story()?.target();if(target?.inside){g.beginPath();g.arc(X(target.x),Z(-target.y),5,0,Math.PI*2);g.fillStyle='#f1ca78';g.fill();g.strokeStyle='#41311a';g.lineWidth=1.5;g.stroke();}
  const e=layout.entry;g.fillStyle='#91cfc4';g.fillRect(X(e.x)-4,Z(e.z)-4,8,8);
  g.translate(X(p.x),Z(p.z));g.rotate(p.heading+Math.PI/2);g.beginPath();g.moveTo(0,-8);g.lineTo(5,5);g.lineTo(0,2);g.lineTo(-5,5);g.closePath();g.fillStyle='#fff';g.strokeStyle='#101b21';g.lineWidth=1.25;g.fill();g.stroke();g.restore();
 }
 function handled(layout){
  const l=story(),m=l?.story?.mission,s=l?.story?.state,done=new Set();
  if(!s)return done;
  const current=m?.id??6;
  for(const [key,t] of Object.entries(layout.targets)){const a=key.split(':').map(Number);if(a.length!==3||!t.item?.id)continue;
   if(current>a[0]||current===a[0]&&s.active&&(s.step>a[1]||s.step===a[1]&&s.work>a[2]))done.add(t.item.id);}
  return done;
 }
 function updateItems(){if(!active)return;active.hidden=handled(active.layout);const items=active.art.userData.missionItems;if(items?.forEach)items.forEach((object,id)=>{object.visible=!active.hidden.has(id);});}
 function save(){if(!active)return null;const {layout,p}=active;return{v:1,id:layout.id,x:p.x,z:p.z,y:p.y,yaw:p.yaw,first:p.first,walkThrough:!!active.walkThrough};}
 function disposeArt(a){
  const geos=new Set(),mats=new Set(),textures=new Set();
  a.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of [].concat(o.material||[])){if(!m)continue;mats.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
  geos.forEach(g=>g.dispose?.());mats.forEach(m=>m.dispose?.());textures.forEach(t=>t.dispose?.());
 }
 function roomCat(){
  if(!active||!['home','pittsford','estate'].includes(active.layout.id))return;
  const a=active,p=a.p,exterior=api.companion?.();
  if(!roomCompanionEligible(exterior,a.anchor,a.layout.id==='home'&&!!a.waking)){a.catOutside=true;return;}
  const block=(x,y)=>{const g=interiorFloor(a.layout,x,-y);return g===null||interiorBlocked(a.layout,x,-y,g,{radius:.16,height:.42,hidden:a.hidden});};
  const nav=new Nav(block,{cell:.38,margin:2,maxNodes:3500});
  let start=null;
  for(const r of [.95,1.35,1.7]){for(let i=0;i<16;i++){const q={x:p.x+r*Math.cos(i*Math.PI/8),y:-p.z+r*Math.sin(i*Math.PI/8)};if(!block(q.x,q.y)){start=q;break;}}if(start)break;}
  if(!start)return;
  const cat=new Companion(null,start),model=ringoModel();model.name='story-room-ringo';a.room.add(model);a.cat={cat,model,nav};
  if(a.waking){cat.mode='stay';cat.anim='sit';}
  drawRoomCat(0,true);
 }
 function roomCatWorld(){
  const a=active,p=a.p,nav=a.cat.nav;return{player:{x:p.x,y:-p.z,heading:p.heading,speed:a.motion?.speed||0,inCar:false},nav,viewer:{x:camera.position.x,y:-camera.position.z,dirX:0,dirY:1},ground:(x,y)=>interiorFloor(a.layout,x,-y)};
 }
 function drawRoomCat(dt,paused=false){
  if(!active?.cat)return;
  const {cat,model,nav}=active.cat,w=roomCatWorld();
  if(!paused&&!active.waking){cat.update(dt,w);for(const e of cat.events.splice(0)){
    if(e.type==='scouted'&&e.target?.missionClue)active.cat.last='scouted';
    if(e.type==='scouted'&&e.target?.missionClue)toast('Ringo indicates the next item. You still have to pick it up.');
    if(e.type==='unreachable')toast('Ringo can’t reach that item from here.');
  }}
  const g=interiorFloor(active.layout,cat.x,-cat.y);if(g===null)return;
  model.position.set(cat.x,g,-cat.y);model.rotation.y=cat.heading+Math.PI/2;animateRingo(model,cat.anim,cat.speed,paused?0:dt,{ground:(x,y)=>interiorFloor(active.layout,x,-y)});
 }
 function roomCatCommand(){
  if(!active||active.waking)return false;
  if(!active.cat){if(active.catOutside){toast('Ringo is waiting outside.',1800);return true;}return false;}
  const {cat,nav}=active.cat,w=roomCatWorld(),stage=story()?.story?.stage,t=story()?.target();let r;
  if(cat.task)r=cat.command('cancel',null,w);
  else if(stage?.type==='work'&&t?.inside&&Math.hypot(t.x-w.player.x,t.y-w.player.y)<12){
   const p=nav.nearestWalkable(t.x,t.y,2);
   r=cat.command('scout',p?{...p,missionClue:true}:{x:t.x,y:t.y,missionClue:true},w);
  }else if(Math.hypot(cat.x-w.player.x,cat.y-w.player.y)<2.2)r=cat.command('pet',null,w);
  else r=cat.command('come',null,w);
  if(r.ok)soundCue('cat',{gain:.36,cooldown:3});toast(r.message,1800);return true;
 }
 function prefetch(plan){
   if(!plan?.layout||active||prefetched?.id===plan.layout.id)return;
   if(prefetched){const a=prefetched.art;if(a.userData.dispose)a.userData.dispose();else disposeArt(a);}
   prefetched={id:plan.layout.id,art:createStoryInteriorArt(T,plan.layout)};
 }
 function walkEntrance(plan,t,ctx){
   if(!plan||!ctx?.ready||ctx.driving||ctx.busy||!api.canEnter?.()) {walkPrevious=null;return false;}
   const d=Math.hypot(ctx.x-t.x,ctx.y-t.y);
   if(walkLatch){if(Math.hypot(ctx.x-walkLatch.x,ctx.y-walkLatch.y)<2.6)return false;walkLatch=null;}
   if(d<9)prefetch(plan);
   const old=walkPrevious;walkPrevious={x:ctx.x,y:ctx.y,d,id:plan.id};
   if(!old||old.id!==plan.id||!(old.d>d&&Math.hypot(old.x-ctx.x,old.y-ctx.y)>.004)||d>.88||ctx.speed<.18)return false;
   return enter(plan,{x:ctx.x,y:ctx.y,z:ctx.z,heading:ctx.heading},null,{walkThrough:true});
 }
 function enter(plan,anchor,raw=null,{wake=false,walkThrough=false}={}){
  if(active||!plan?.layout||!api.canEnter?.()||!anchor||!api.validAnchor?.(anchor))return false;
  const layout=plan.layout,art=prefetched?.id===layout.id?prefetched.art:createStoryInteriorArt(T,layout),room=new T.Scene();
  if(prefetched?.id===layout.id)prefetched=null;
  room.background=new T.Color(0x22252a);room.add(art);
  // This room is independent of the exterior sky; the art supplies bounded fixtures
  // and surfaces. A modest hemisphere supports character materials in all themes.
  const ambient=new T.HemisphereLight(0xf3f1e5,0x7b756d,1.15);room.add(ambient);
  const e=layout.entry,restore=safeInteriorSave(raw,layout,{hidden:handled(layout)});
  const startWake=!restore&&wake&&layout.wake&&interiorCanStand(layout,layout.wake.spawn.x,layout.wake.spawn.z,layout.wake.spawn.y);
  const p=restore||(startWake?{...layout.wake.spawn}:{...e,yaw:0,first:false});p.heading=Math.atan2(-Math.cos(p.yaw),Math.sin(p.yaw));p.speed=0;
  const root=hero().root,parent=root.parent;parent.remove(root);room.add(root);
  const status=document.getElementById('ow-status'),mini=document.getElementById('minimap');
  active={layout,art,room,p,parent,walkThrough:walkThrough||wake||!!raw?.walkThrough,anchor:{...anchor},hidden:new Set(),exitPending:false,waking:startWake?{elapsed:0}:null,woke:false,motion:{heading:p.heading,speed:0,turnRate:0,travelled:0},hud:{status,statusDisplay:status?.style.display??'',mini,miniLabel:mini?.getAttribute('aria-label')||'Minimap'}};
  if(status)status.style.display='none';if(mini)mini.setAttribute('aria-label','Interior minimap: '+layout.label);
  updateItems();roomCat();
  story()?.setInteriorRoot?.(room);story()?.route();reset();canvas.dataset.interior='story';
  header.hidden=false;header.textContent=layout.label;hint.hidden=false;saveT=stepDistance=mapT=0;localMap();
  if(!startWake)soundCue('room-door',{gain:.75});if(!walkThrough)fade();api.saveNow?.();return true;
 }
 function exit({saveNow=true,force=false,silent=false,walkThrough=false}={}){
  if(!active)return false;if(!force&&!atExit())return false;
  const a=active;a.waking?.voice?.stop();
  if(!force&&!api.restoreAnchor?.(a.anchor)){toast('The exit is momentarily blocked. Try again in a moment.');return false;}
  story()?.setInteriorRoot?.(null);const root=hero().root;a.room.remove(root);a.parent.add(root);if(a.cat){a.room.remove(a.cat.model);disposeArt(a.cat.model);a.cat=null;}
  walkLatch={x:a.anchor.x,y:a.anchor.y};walkPrevious=null;active=null;delete canvas.dataset.interior;hint.hidden=header.hidden=true;if(a.hud.status)a.hud.status.style.display=a.hud.statusDisplay;if(a.hud.mini)a.hud.mini.setAttribute('aria-label',a.hud.miniLabel);if(a.art.userData.dispose)a.art.userData.dispose();else disposeArt(a.art);
  reset();api.resetExterior?.();if(!silent){story()?.route();soundCue('room-door',{gain:.70});if(!walkThrough)fade();}
  if(saveNow)api.saveNow?.();return true;
 }
 // Generic map travel may leave the room only through its validated exterior anchor.
 function travelExit(){if(!active||active.waking||story()?.phoneOpen||story()?.working)return false;if(!api.restoreAnchor?.(active.anchor)){toast('The room entrance is temporarily blocked.');return false;}return exit({force:true,saveNow:false,silent:true});}
 const atExit=()=>active&&interiorNear(active.layout,active.p,active.layout.entry,1.55);
 function interact(){
  if(!active)return false;
  if(story()?.phoneOpen||api.paused?.())return true;
  if(active.waking){active.waking.skipped=true;active.waking.elapsed=HOME_WAKE_DURATION;return true;}
  if(story()?.working)return true;
  // Objective action takes priority when within reach; the exit has its own
  // separate clear foyer and never advances a mission.
  if(active.layout.id!=='greg'&&story()?.interact())return true;
  if(atExit())return exit();
  toast('Walk to the marked objective or the entrance door.');return true;
 }
 function context(){
  if(!active)return null;const p=active.p;
  return{ready:true,x:p.x,y:-p.z,z:p.y,heading:p.heading,speed:p.speed,driving:false,busy:false,kind:null,vehicleToken:null,health:100};
 }
 const loaded=(x,y)=>!!active&&interiorFloor(active.layout,x,-y)!==null;
 const ground=(x,y)=>active?interiorFloor(active.layout,x,-y)??active.p.y:0;
 function resolveWalk(x,y){if(!active)return null;let z=-y,g=interiorFloor(active.layout,x,z);if(g!==null&&interiorCanStand(active.layout,x,z,g,{hidden:active.hidden}))return{x,y};
  for(let r=.2;r<=2;r+=.2)for(let i=0;i<16;i++){const a=x+Math.cos(i*Math.PI/8)*r,b=z+Math.sin(i*Math.PI/8)*r,g=interiorFloor(active.layout,a,b);if(g!==null&&interiorCanStand(active.layout,a,b,g,{hidden:active.hidden})&&Math.abs(g-active.p.y)<3)return{x:a,y:-b};}
  return null;
 }
 const faceWork=t=>{if(active){const p=active.p;p.heading=Math.atan2(t.y+p.z,t.x-p.x);p.speed=0;keys.clear();}};
 function restore(raw){
  if(!raw?.id||!STORY_INTERIORS[raw.id])return;pending=raw;
 }
 // Only a new campaign acceptance requests wake; checkpoint restoration and
 // isolated mission replays never replay the morning intro.
 function requestWake(){if(!active&&!pending)pendingWake=true;}
 function maybeRestore(){
  if(active||!api.canEnter?.()||(!story()?.enabled&&pending?.id!=='greg'))return;
  if(pending){
   const raw=pending;pending=null;pendingWake=false;const layout=STORY_INTERIORS[raw.id],anchor=api.outdoorAnchor?.(raw.id);
   // Preserve a valid saved room even if the mission's next objective is outdoors.
   if(layout&&anchor&&api.validAnchor?.(anchor)){const valid=safeInteriorSave(raw,layout,{hidden:handled(layout)});if(valid)enter({layout},anchor,raw);else if(layout.id==='greg')enter({layout},anchor,null);}
   return;
  }
  if(pendingWake){
   pendingWake=false;
   const l=story(),layout=STORY_INTERIORS.home,anchor=api.outdoorAnchor?.('home');
   if(l?.story?.mission?.id!==1||!l.story.state.active||l.story.state.step!==0)return;
   if(!anchor||!api.validAnchor?.(anchor)||!enter({layout},anchor,null,{wake:true}))toast('Continue at the marked home entrance.');
  }
 }
 function drawWake(dt,paused,input){
  const a=active,w=a.waking;
  // The world streaming transition is still covering the canvas for a moment.
  // Hold the resting pose until the title/streaming fade is actually gone.
  if(!paused&&api.wakeVisible?.()!==false)w.elapsed=Math.min(HOME_WAKE_DURATION,w.elapsed+Math.min(dt,.1));
  const padNow=(input?.value('walk','interact')||0)>.55;
  if(!paused&&padNow&&!padHeld){w.skipped=true;w.elapsed=HOME_WAKE_DURATION;}
  padHeld=padNow;
  const model=story()?.story;
  if(!w.voiceTried&&!paused&&api.wakeVisible?.()!==false){
   w.voiceTried=true;const progress=model?.state?.voiceProgress?.wake??0,cues=wakeCues().slice(progress);
   if(cues.length){w.voice=createInlineDialogue({caption:cue=>{w.cue=cue;},complete:()=>{model.state.voiceProgress={...model.state.voiceProgress,wake:Math.min(4,(model.state.voiceProgress?.wake??0)+1)};model.save();}});w.voice.start(cues);}
  }
  if(w.skipped&&w.voice){w.voice.stop();if(model&&wakeCues().length){model.state.voiceProgress={...model.state.voiceProgress,wake:4};model.save();}}
  const talking=w.voice?.tick(dt,paused)&&!w.skipped;
  const v=homeWakePose(a.layout,w.elapsed),root=hero().root;
  root.visible=true;root.position.set(v.x,v.y,v.z);root.rotation.set(v.pitch,v.yaw,0,'YXZ');
  anim()?.update?.(paused?0:Math.min(dt,.1),{speed:0,heading:Math.PI/2,grounded:true,vz:0,carAction:{seat:v.seat,bend:0,step:0}});
  const c=a.layout.wake.camera,q=w.elapsed/HOME_WAKE_DURATION;
  camera.position.set(c.x-.28*q,c.y+.10*q,c.z-.66*q);
  camera.lookAt(v.x,v.y+.66-.26*Math.sin(v.pitch),v.z+.55*Math.sin(v.pitch));
  drawRoomCat(dt,paused);camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);camera.updateProjectionMatrix();renderer.render(a.room,camera);
  header.hidden=!!api.paused?.();header.textContent='DAY ONE · FAIRPORT';
  hint.hidden=!!paused;if(w.cue&&!w.skipped)hint.textContent=w.cue.line;else hint.innerHTML='<b>7:30 AM · Morning Shift</b><br><small>E / Use · Skip wake-up</small>';
  if(w.elapsed>=HOME_WAKE_DURATION&&!talking){
   a.waking=null;a.woke=true;keys.clear();a.p.speed=0;if(a.cat)a.cat.cat.command('follow');
   root.rotation.set(0,a.p.heading-Math.PI/2,0,'XYZ');
   header.textContent=a.layout.label;api.saveNow?.();
  }
  return true;
 }
 function draw(dt){
  if(!active)return false;
  const a=active,p=a.p,l=story(),input=api.input?.(),paused=api.paused?.()||l?.phoneOpen,before={x:p.x,z:p.z};
  updateItems();
  if(a.waking)return drawWake(dt,paused,input);
  if(!paused){
   const val=name=>input?.value('walk',name)||0;
   const padNow=val('interact')>.55;if(padNow&&!padHeld){padHeld=padNow;interact();if(!active)return false;}padHeld=padNow;
   if(input?.takePressed('walk','cameraCenter'))p.yaw=Math.atan2(Math.cos(p.heading),-Math.sin(p.heading));
   p.yaw+=(val('cameraRight')-val('cameraLeft'))*dt*2.15;
   p.pitch=Math.max(-.55,Math.min(.65,(p.pitch||0)+(val('cameraDown')-val('cameraUp'))*dt*1.45));
   if(l?.working){l.advanceWork(Math.min(dt,.1));p.speed=0;}
   else{
    const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))+val('forward')-val('backward');
    const side=Number(keys.has('d'))-Number(keys.has('a'))+val('right')-val('left');
    p.yaw+=(Number(keys.has('arrowright'))-Number(keys.has('arrowleft')))*dt*1.9;
    const norm=Math.max(1,Math.hypot(f,side)),mag=Math.min(1,Math.hypot(f,side)),want=mag*(keys.has('shift')||val('sprint')>.55?3.5:keyboardWalkIntent(keys)?1.55:2.05);
    p.speed+=(want-p.speed)*Math.min(1,dt*12);
    if(mag>.001){const dx=(Math.sin(p.yaw)*f+Math.cos(p.yaw)*side)/norm, dz=(Math.cos(p.yaw)*f-Math.sin(p.yaw)*side)/norm;
     if(a.walkThrough&&dz<-.2&&Math.abs(p.x-a.layout.entry.x)<.60&&p.z<.63&&atExit()){if(exit({walkThrough:true}))return false;}
     const move=moveInterior(a.layout,p,dx*p.speed*Math.min(.1,dt),dz*p.speed*Math.min(.1,dt),{hidden:a.hidden});
     const distance=Math.hypot(move.x-p.x,move.z-p.z);p.heading=Math.atan2(-dz,dx);Object.assign(p,move);if(distance<.0001)p.speed=0;
    }
   }
   l?.tick(Math.min(.1,dt));if(!active)return false;
   if((saveT+=dt)>12){saveT=0;api.saveNow?.();}
  }
  // Existing animated hero, shared wardrobe, local room lighting. Camera boom
  // clips against the same physical furniture/wall volumes; narrow stairs
  // naturally contract to eye-level until there is room for third person.
  const root=hero().root,actorAnim=anim(),pose=l?.workPose();
  const flow=a.motion=interiorMotionFrame(before,p,dt,a.motion?.heading,paused);
  root.position.set(p.x,p.y,p.z);root.rotation.set(0,flow.heading-Math.PI/2,0,'XYZ');
  actorAnim?.update?.(flow.dt,{speed:flow.speed,travelled:flow.travelled,heading:flow.heading,grounded:true,vz:0,turnRate:flow.turnRate,carAction:pose,look:pose?.handle});
  if(!paused&&flow.travelled>.003&&!pose){
   const surface=a.layout.theme==='warehouse'||a.layout.theme==='estate'?'concrete':'wood';
   if(actorAnim?.rig?.stockGait){if(actorAnim.footfall)steps.play(surface,.5);stepDistance=0;}
   else{stepDistance+=flow.travelled;if(stepDistance>.75){stepDistance%=.75;steps.play(surface,.5);}}
  }
  const forward=new T.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw)),eye=new T.Vector3(p.x,p.y+1.58,p.z);
  let boom=p.first?0:3.15;
  if(boom){for(let d=.35;d<=3.15;d+=.18){const q=eye.clone().addScaledVector(forward,-d);q.y+=.37*d/3.15;const g=interiorFloor(a.layout,q.x,q.z);
    if(g===null||q.y<g+.22||interiorBlocked(a.layout,q.x,q.z,q.y-.07,{radius:.12,height:.15,hidden:a.hidden})){boom=Math.max(0,d-.22);break;}}}
  root.visible=boom>.72;if(!paused){root.updateMatrixWorld(true);actorAnim?.plant?.(flow.dt,(x,z)=>interiorFloor(a.layout,x,z),{moving:flow.speed});}camera.position.copy(eye).addScaledVector(forward,-boom);camera.position.y+=Math.min(.43,boom*.13);
  const aim=eye.clone().addScaledVector(forward,boom?2.1:4);aim.y+=Math.tan(p.pitch||0)*(boom?2.1:4);camera.lookAt(aim);
  drawRoomCat(dt,paused);camera.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);camera.updateProjectionMatrix();renderer.render(a.room,camera);
  hint.hidden=!!paused;header.hidden=!!api.paused?.();
  if((mapT+=dt)>.15){mapT=0;localMap();}
  if(!paused){
   const plan=l?.interiorPlan,h=l?.hud()||'',exit=atExit();
   hint.innerHTML=(plan?.id===a.layout.id?h:'<b>Return to the entrance to continue outside</b>')+(exit?(a.walkThrough?'<br><small>Walk out through the entrance · E also exits</small>':'<br><small>E · Exit at the entrance</small>'):'')+'<br><small>WASD / stick · Move · V · View · E / Use · Interact'+(a.cat?' · C · Ringo assist':a.catOutside?' · C · Ringo outside':'')+' · P · Pause</small>';
  }
  return true;
 }
 // Capture only room controls. The normal phone and pause handlers keep their
 // existing focus/accessibility behavior. Touch controls emit the same keys.
 addEventListener('keydown',e=>{
  if(!active||story()?.phoneOpen||api.paused?.()||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.key.toLowerCase();if(k==='k'||k==='p'||k==='m'||k==='escape')return;
  e.stopImmediatePropagation();e.preventDefault();
  if(k==='c'&&!e.repeat&&roomCatCommand())return;
  if(k==='e'&&!e.repeat){interact();return;}if(k==='v'&&!e.repeat){active.p.first=!active.p.first;return;}
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(k))keys.add(k);
 },true);
 addEventListener('keyup',e=>{if(active)keys.delete(e.key.toLowerCase());},true);
 addEventListener('mousemove',e=>{if(!active||story()?.phoneOpen||api.paused?.()||document.pointerLockElement!==canvas)return;e.stopImmediatePropagation();active.p.yaw+=e.movementX*.0028;active.p.pitch=Math.max(-.55,Math.min(.65,(active.p.pitch||0)-e.movementY*.0024));},true);
 for(const name of ['mousedown','mouseup','wheel','contextmenu'])addEventListener(name,e=>{if(active&&e.target===canvas)e.stopImmediatePropagation();},true);
 canvas.addEventListener('pointerdown',e=>{if(active&&e.pointerType!=='mouse'&&e.clientX>=innerWidth*.45)drag={id:e.pointerId,x:e.clientX,y:e.clientY};});
 canvas.addEventListener('pointermove',e=>{if(!active||drag?.id!==e.pointerId)return;active.p.yaw+=(e.clientX-drag.x)*.005;active.p.pitch=Math.max(-.55,Math.min(.65,(active.p.pitch||0)-(e.clientY-drag.y)*.004));drag.x=e.clientX;drag.y=e.clientY;});
 for(const k of ['pointercancel','pointerup'])canvas.addEventListener(k,e=>{if(drag?.id===e.pointerId)drag=null;});
 return{enter,exit,travelExit,walkEntrance,interact,roomCatCommand,context,loaded,ground,resolveWalk,faceWork,draw,save,restore,maybeRestore,atExit,requestWake,clearPending:()=>{pending=null;pendingWake=false;},get active(){return!!active;},get scene(){return active?.room??null;},get camera(){return camera;},get id(){return active?.layout.id??null;},get label(){return active?.layout.label??null;},get position(){return active?{...active.p}:null;},stats:()=>active?{id:active.layout.id,x:active.p.x,y:active.p.y,z:active.p.z,contacts:active.p.contacts||0,motion:active.motion,ringoOutside:!!active.catOutside,ringo:active.cat?{x:active.cat.cat.x,y:active.cat.cat.y,mode:active.cat.cat.mode,anim:active.cat.cat.anim,assist:active.cat.last??null}:null,waking:!!active.waking,wakeElapsed:active.waking?.elapsed??null,wakeVoice:active.waking?.voice?.debug??null,woke:active.woke,hidden:[...active.hidden],localMap:active.hud.mini?.getAttribute('aria-label')?.startsWith('Interior minimap:'),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles}:null};
}
