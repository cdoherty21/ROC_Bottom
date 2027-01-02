// Optional world encounters + a ROC Phone app. Only one nearby contact and
// one current-task marker/prop are drawn, even across the regional map.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {SIDE_MISSIONS,sideById,sidePendingReason} from './side_missions.js?v=5abae64f22';
import {SideMissions,nearSide} from './side_mission_core.js?v=5abae64f22';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
const distance=(a,p)=>Math.hypot(a.x-p[0],a.y-p[1]);
const button=(a,label,id='',primary=false)=>'<button type="button" data-action="'+a+'" data-arg="'+esc(id)+'" class="'+(primary?'primary':'')+'">'+esc(label)+'</button>';
export function createSideMissions(api){
 const {root,store,gps,player,loaded,groundAt,resolveWalk,makeActor,toast,say,faceWork,isAllowed}=api;
 const activities=new Set(),activityUI=new Map();
 // The independently developed activity modules are optional; if unavailable
 // their mission cards explicitly remain Not built, never pay a fake result.
 for(const spec of [
  [()=>import('./minigame_ui.js?v=5abae64f22'),'supportedSideActivities','openSideActivity'],
  [()=>import('./outdoor_activity.js?v=5abae64f22'),'supportedOutdoorActivities','openOutdoorActivity'],
  [()=>import('./boat_activity.js?v=5abae64f22'),'supportedBoatActivities','openBoatActivity']
 ])spec[0]().then(mod=>{if(typeof mod[spec[2]]!=='function')return;for(const id of mod[spec[1]]||[]){activities.add(id);activityUI.set(id,mod[spec[2]]);}}).catch(()=>{});
 const core=new SideMissions(store,{activities,claimReward:api.claimReward});
 const group=new THREE.Group();group.name='side-mission-scene';root.add(group);
 const marker=new THREE.Group(),ring=new THREE.Mesh(new THREE.RingGeometry(.4,.64,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x75d9e0,transparent:true,opacity:.84,side:THREE.DoubleSide,depthWrite:false})),
 pin=new THREE.Mesh(new THREE.OctahedronGeometry(.23),new THREE.MeshBasicMaterial({color:0x7de5ec}));pin.position.y=1.85;marker.add(ring,pin);group.add(marker);
 const prop=new THREE.Mesh(new THREE.BoxGeometry(.45,.34,.36),new THREE.MeshStandardMaterial({color:0x9c765a,roughness:.88}));prop.visible=false;group.add(prop);
 const carried=new THREE.Mesh(new THREE.BoxGeometry(.42,.28,.25),new THREE.MeshStandardMaterial({color:0x9c765a,roughness:.88}));carried.visible=false;group.add(carried);
 const colors={crate:0xab885e,redCrate:0xb95f58,metal:0x77838d,card:0xebe0b4,toy:0xdf8a59,art:0xa884b5,flower:0xba6eb5};
 let contact=null,actor=null,actorId='',targetCache=null,elapsed=0,visualTime=0,selected=null,phoneAction=null,minigameHandle=null,work=null,openPhone=null;
 function resolve(at,key){
  if(!at||!loaded(at[0],at[1]))return null;
  if(targetCache?.key===key&&distance(targetCache.p,at)<=5&&loaded(targetCache.p.x,targetCache.p.y)){const p=targetCache.p;if(api.safeWalk?.(p.x,p.y)!==false)return p;targetCache=null}
  const p=resolveWalk(at[0],at[1]);if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||distance(p,at)>5)return null;
  const z=groundAt(p.x,p.y);if(!Number.isFinite(z))return null;
  const result={x:p.x,y:p.y,z};targetCache={key,p:result};return result;
 }
 function target(){
  const m=core.mission,s=core.step;if(!m||!s||core.status(m.id)!=='active')return null;
  return resolve(s.at,m.id+':'+core.progress);
 }
 function nearContact(){
  const m=contact;if(!m)return null;return resolve(m.at,'contact:'+m.id);
 }
 function updateContact(ctx){
  contact=null;if(core.mission)return;
  const candidates=SIDE_MISSIONS.filter(m=>!m.workerRoles&&core.available(m)&&core.status(m.id)!=='completed'&&distance(ctx,m.at)<35).sort((a,b)=>distance(ctx,a.at)-distance(ctx,b.at));
  for(const m of candidates){const t=resolve(m.at,'contact:'+m.id);if(!t)continue;contact=m;if(core.discover(m.id,ctx,t)){toast(m.title+' discovered · Talk to the local contact (E)',3200);selected=m.id;}break;}
 }
 function changed(ev){
  if(!ev)return false;
  if(ev.kind==='incorrect'){toast('Not quite. Try another answer.');return false}
  if(ev.kind==='align'){toast('Turn the camera toward the named landmark.');return false}
  if(ev.kind==='failedActivity'){core.fail();toast('Activity incomplete. Retry from Side missions on your phone.');return false}
  if(ev.step?.lines)say(ev.step.lines,7);
  targetCache=null;work=null;
  if(ev.kind==='completed'){
   selected=ev.mission.id;
   toast(ev.mission.title+' complete · '+(ev.paid?'$'+ev.mission.reward+' earned':'reward pending')+' · '+ev.mission.token,5000);
   say([ev.mission.contact+': "Thanks for helping out."','Side mission complete · '+ev.mission.token],7);
  }else toast('Objective complete',1600);
  return true;
 }
 const complete=(ctx,t,extra={})=>changed(core.advance(ctx,t,{id:core.mission?.id,step:core.progress,...extra}));
 function offerFromWorker(role,worker){
  if(!isAllowed()||core.mission||!worker)return false;
  const ctx=player(),offers=SIDE_MISSIONS.filter(m=>m.workerRoles?.includes(role)&&core.status(m.id)==='undiscovered').sort((a,b)=>distance(ctx,a.at)-distance(ctx,b.at));
  for(const m of offers)if(core.discoverFromWorker(m.id,ctx,worker,role)){selected=m.id;toast(m.title+' discovered · Optional side activity',3500);openPhone?.();return true;}
  return false;
 }
 function interact(){
  if(!isAllowed()||!player().ready)return false;
  if(work)return true;
  const ctx=player(),m=core.mission,s=core.step,t=target();
  if(m&&s){
   if(!nearSide(ctx,t,2.7)||s.type==='walk')return false;
   if(['choice','activity'].includes(s.type)){selected=m.id;openPhone?.();return true}
   if(['pickup','place'].includes(s.type)){faceWork?.(t);work={t:0,target:t,id:m.id,step:core.progress};return true}
   complete(ctx,t);return true;
  }
  const c=contact,where=nearContact();if(!c||!nearSide(ctx,where,3.5))return false;
  core.discover(c.id,ctx,where);selected=c.id;openPhone?.();return true;
 }
 function advanceWork(dt){
  if(!work)return false;const w=work,ctx=player();
  if(!isAllowed()||core.mission?.id!==w.id||core.progress!==w.step||!nearSide(ctx,w.target,2.9)){work=null;return false}
  w.t+=Math.max(0,Math.min(.1,dt||0));
  if(w.t>=.85){work=null;complete(ctx,w.target);}
  return true;
 }
 function workPose(){if(!work)return null;const p=Math.min(1,work.t/.85),w=Math.sin(Math.PI*p),t=work.target;return {workProgress:p,reach:w,pull:w*.3,bend:w*.6,seat:0,step:0,door:0,handle:V(t.x,t.y,t.z+.35)}}
 function showActor(id,t,dt,ctx){
  if(!id||!t||!makeActor){if(actor)actor.visible=false;return}
  if(actorId!==id){if(actor){group.remove(actor);actor.traverse(x=>x.skeleton?.dispose());}actor=makeActor(63+SIDE_MISSIONS.findIndex(m=>m.id===id));actorId=id;if(actor){actor.name='side-contact-'+id;group.add(actor);}}
  if(!actor)return;actor.visible=true;actor.position.copy(V(t.x,t.y,t.z));const h=Math.atan2(ctx.y-t.y,ctx.x-t.x);
  actor.rotation.y=h-Math.PI/2;actor.userData.anim?.update(dt,{speed:0,heading:h,grounded:true,vz:0,talking:false});
 }
 function tick(dt){
  if(!isAllowed()){group.visible=false;actor&&(actor.visible=false);work=null;contact=null;return}
  const ctx=player();if(!ctx.ready){group.visible=false;return}
  const m=core.mission,s=core.step;
  if(core.tick(dt)){toast('Time expired. Retry the fitness circuit on your phone.');targetCache=null;}
  group.visible=true;elapsed+=Math.min(.2,dt||0);visualTime+=dt||0;
  if(elapsed>.3){elapsed=0;if(!m)updateContact(ctx);else contact=null;}
  const contactPos=!m?nearContact():null,t=m?target():contactPos;
  if(m&&s?.type==='walk'&&nearSide(ctx,t))complete(ctx,t);
  marker.visible=!!t&&Math.hypot(ctx.x-t.x,ctx.y-t.y)<65;
  if(marker.visible){marker.position.copy(V(t.x,t.y,t.z+.025));pin.position.y=1.85+.12*Math.sin(visualTime*3);}
  prop.visible=marker.visible&&!!s?.prop&&['pickup','inspect','choice'].includes(s.type);
  if(prop.visible){prop.material.color.setHex(colors[s.prop]||colors.crate);prop.position.copy(V(t.x,t.y,t.z+(s.prop==='card'?.15:.18)));prop.scale.set(1,s.prop==='card'?.16:1,1);}
  const held=core.carried();carried.visible=!!held&&!ctx.driving&&Number.isFinite(ctx.z);
  if(carried.visible){carried.material.color.setHex(colors[held]||colors.crate);const h=ctx.heading||0;carried.position.copy(V(ctx.x+.33*Math.cos(h),ctx.y+.33*Math.sin(h),ctx.z+.95));carried.rotation.y=-h;}
  showActor(!m?contact?.id:null,contactPos,dt,ctx);
 }
 function hud(){
  if(!isAllowed())return '';
  const m=core.mission,s=core.step,ctx=player();
  if(m){
   if(core.status(m.id)==='failed')return '<b>'+esc(m.title)+'</b> · K / Side Missions to retry';
   if(work)return '<b>'+esc(m.title)+'</b> · Handling item…';
   const t=target(),hint=nearSide(ctx,t)&&s?.type!=='walk'?' · <kbd>E</kbd> interact':' · K / Side Missions for route';
   const time=m.timeLimit&&core.progress>0?' · '+Math.ceil(Math.max(0,m.timeLimit-(core.state.records[m.id].elapsed||0)))+'s':'';
   return '<b>'+esc(m.title)+'</b> · '+esc(s?.text||'')+' · '+(core.progress+1)+'/'+m.steps.length+time+hint;
  }
  const t=nearContact();return contact&&nearSide(ctx,t,9)?'<kbd>E</kbd> '+esc(contact.title)+' · Local encounter':'';
 }
 function drawMap(g,toScreen){
  if(!isAllowed())return;
  for(const m of SIDE_MISSIONS){const st=core.status(m.id);if(!core.available(m)||['undiscovered','completed'].includes(st))continue;
   const active=core.mission?.id===m.id,s=active?core.step:null;const p=s?.at||m.at;
   const [x,y]=toScreen(p);g.save();g.beginPath();g.arc(x,y,active?6:4,0,Math.PI*2);g.fillStyle=active?'#75d9e0':'#82adb5';g.fill();g.strokeStyle='#173c45';g.lineWidth=1.5;g.stroke();g.restore();
  }
 }
 function render(){
  const total=core.totals(),m=sideById(selected),state=m?core.status(m.id):null,active=m?.id===core.mission?.id,s=active?core.step:null;
  const head='<h2 class="ph-h1">Side Missions</h2><p class="ph-muted">Meet fictional local contacts while exploring. Optional progress stays independent of the story.</p>';
  let html=head+'<div class="story-card"><div class="story-kicker">ROC OUT & ABOUT</div><h3>'+total.completed+' / '+SIDE_MISSIONS.length+' completed</h3><small>'+total.discovered+' discovered · $'+total.cash+' in paid rewards</small></div>';
  if(m&&state!=='undiscovered'){
   const side='<div class="story-card"><div class="story-kicker">'+esc(m.id+' · '+state.toUpperCase())+'</div><h3>'+esc(m.title)+'</h3><small>'+esc(m.locale)+' · '+esc(m.contact)+'</small><p>'+esc(m.summary)+'</p><p>Reward: $'+m.reward+' · '+esc(m.token)+'</p>';
   let actions='';
   if(state==='completed')actions=core.state.records[m.id].claimed?'':button('side-claim','Claim pending reward',m.id,true);
   else if(active&&state==='failed')actions=button('side-retry','Retry',m.id,true)+button('side-later','Abandon for now',m.id);
   else if(active){
    const t=target(),near=nearSide(player(),t,2.7);if(s)actions='<p><b>'+esc(s.text)+'</b></p><small>Objective '+(core.progress+1)+' of '+m.steps.length+'</small>';
    if(s?.type==='choice'&&near)actions+=s.options.map((o,i)=>button('side-choice',o,String(i))).join('');
    if(s?.type==='activity'&&near)actions+=button('side-activity','Start activity',m.id,true);
    actions+=button('side-route','Set GPS waypoint',m.id)+button('side-later','Abandon for now',m.id);
   }else if(core.available(m))actions=button('side-accept','Accept',m.id,true)+button('side-later','Later',m.id)+button('side-decline','Decline',m.id)+button('side-route','Set GPS waypoint',m.id);
   html+=side+'<div class="story-action">'+actions+button('side-list','Back to list')+'</div></div>';
  }else{
   for(const q of SIDE_MISSIONS){
    const st=core.status(q.id);if(!core.available(q)){html+='<div class="story-card"><small>'+esc(q.id)+' · Not built</small><h3>'+esc(q.title)+'</h3><p>'+esc(sidePendingReason(q))+'</p></div>';continue;}
    // Do not reveal exact undiscovered contacts. Name/district are a broad hint only.
    if(st==='undiscovered'){html+='<div class="story-card"><div class="story-kicker">'+q.id+' · UNDISCOVERED</div><h3>'+esc(q.title)+'</h3><small>'+esc(q.locale)+'</small></div>';continue;}
    html+='<div class="story-card"><div class="story-kicker">'+esc(q.id+' · '+st.toUpperCase())+'</div><h3>'+esc(q.title)+'</h3><small>'+esc(q.locale)+'</small><div class="story-action">'+button('side-detail','View',q.id,true)+'</div></div>';
   }
  }
  return html;
 }
 function closeView(){
  phoneAction=null;
  if(minigameHandle){const h=minigameHandle;minigameHandle=null;h.close?.();}
 }
 function act(name,arg,{content,draw,close}){
  if(!name?.startsWith('side-'))return false;
  if(!isAllowed())return true;
  const m=sideById(arg);
  if(name==='side-list'){selected=null;draw();return true}
  if(name==='side-detail'){if(m&&core.status(m.id)!=='undiscovered')selected=m.id;draw();return true}
  if(name==='side-accept'){
   if(!core.accept(arg))toast('Finish or abandon the active side mission first.');
   selected=arg;draw();return true;
  }
  if(name==='side-later'||name==='side-decline'){if(core.defer(arg,name==='side-decline'))toast(name==='side-decline'?'Invitation declined. It remains optional.':'Available later.');selected=null;draw();return true}
  if(name==='side-retry'){core.retry();draw();return true}
  if(name==='side-claim'){core.claim(arg);draw();return true}
  if(name==='side-route'&&m&&core.status(m.id)!=='undiscovered'){
   const p=core.mission?.id===m.id&&core.step?core.step.at:m.at;if(p){close();gps?.navigate?.(p,m.title);}return true;
  }
  if(name==='side-choice'){const t=target();const choice=Number(arg);if(core.step?.type==='choice')complete(player(),t,{choice});draw();return true}
  if(name==='side-activity'&&core.mission?.id===arg&&core.step?.type==='activity'&&nearSide(player(),target(),2.7)&&!minigameHandle){
   const fn=activityUI.get(arg);if(!fn){toast('This activity is unavailable.');return true}
   const id=arg,step=core.progress,token={};phoneAction=token;
   try{const h=fn(id,{host:content,onFinish:r=>{if(phoneAction!==token)return;minigameHandle=null;phoneAction=null;if(core.mission?.id===id&&core.progress===step)complete(player(),target(),{success:r?.success===true});draw();},onCancel:()=>{if(phoneAction!==token)return;minigameHandle=null;phoneAction=null;draw();}});if(phoneAction===token)minigameHandle=h;}catch{phoneAction=null;minigameHandle=null;toast('Activity could not start.');draw();}
   return true;
  }
  return true;
 }
 return {core,tick,interact,offerFromWorker,advanceWork,workPose,get working(){return !!work},hud,drawMap,render,act,closeView,setOpen(fn){openPhone=fn},cancel(){work=null;group.visible=false;if(actor)actor.visible=false;closeView()}};
}
