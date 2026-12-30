// Campaign runtime: phone, GPS, mission actors and cargo props. Only one
// mission scene is active, preserving the game's normal streaming/performance.
import * as THREE from '/vendor/three.module.min.js';
import {Story,canReach} from '/story_core.mjs';
import {CAST,STORY_SITES} from '/story_campaign.mjs';
import {STORY_CATALOG,missionMenu,selectableMission} from '/story_menu.mjs';
import {PhoneApps,PHONE_SHELL,PHONE_CSS,phoneTitle} from '/phone_ui.mjs';
import {createSocialLayer} from '/social_world_ui.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
const money=n=>'$'+Math.round(n).toLocaleString('en-US');
const clock=n=>Math.max(0,Math.floor(n/60))+'m '+String(Math.max(0,Math.ceil(n)%60)).padStart(2,'0')+'s';
export function createStory(api){
  const {root,store,player,gps,say,toast,loaded,groundAt,resolveWalk,makeActor,assignVehicle,keys,canOpen,isPlaying}=api;
  const preview=api.previewMission?selectableMission(api.previewMission.id):null;
  // A selected prototype is one isolated mission, never a canonical checkpoint.
  // Rewards are zeroed here so replays cannot inflate even the playtest ledger.
  const story=preview?new Story(null,[{...preview,reward:0}]):new Story(store), actorCache=new Map(), apps=new PhoneApps(store,CAST);
  const css=document.createElement('style');css.textContent=PHONE_CSS;document.head.append(css);
  const phone=Object.assign(document.createElement('div'),{id:'story-phone',hidden:true});
  phone.setAttribute('role','dialog');phone.setAttribute('aria-label','ROC Phone');phone.setAttribute('aria-modal','true');
  phone.innerHTML=PHONE_SHELL;
  document.body.append(phone);const content=phone.querySelector('#story-content');
  const group=new THREE.Group();group.name='story-mission-scene';root.add(group);
  const marker=new THREE.Group(),ring=new THREE.Mesh(new THREE.RingGeometry(.55,.81,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xf3cb79,transparent:true,opacity:.88,side:THREE.DoubleSide,depthWrite:false}));
  const pin=new THREE.Mesh(new THREE.ConeGeometry(.26,.6,8),new THREE.MeshBasicMaterial({color:0xf4d186}));pin.rotation.z=Math.PI;pin.position.y=2.15;marker.add(ring,pin);group.add(marker);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.12,.40,10,8,1,true),new THREE.MeshBasicMaterial({color:0xe7bd69,transparent:true,opacity:.19,side:THREE.DoubleSide,depthWrite:false}));beam.position.y=5;marker.add(beam);
  const prop=new THREE.Group();group.add(prop);let actor=null,propKey='',sceneKey='',resolved=null,enabled=false,announced=false,tab='home',modal=null,lastSave=0,activeRoute=false,time=0,workAction=null,weatherForced=false;
  const social=createSocialLayer({root,store,sites:STORY_SITES,player,loaded,resolveWalk,groundAt,gps,makeActor,say,toast,preview:!!preview,
    context:()=>({...api.phoneWorld?.(),...api.campaignProgress?.(),blocked:!isPlaying()||(enabled&&!!story.stage)||!!api.socialBlocked?.()})});
  function mood(winter){if(weatherForced!==!!winter){weatherForced=!!winter;api.storyWeather?.(weatherForced);}}
  group.visible=false;
  const materials={wood:new THREE.MeshStandardMaterial({color:0x9e7851,roughness:.88}),steel:new THREE.MeshStandardMaterial({color:0x969a99,metalness:.75,roughness:.53}),dark:new THREE.MeshStandardMaterial({color:0x3d4649,roughness:.86}),paper:new THREE.MeshStandardMaterial({color:0xe1daa7,roughness:.95}),red:new THREE.MeshStandardMaterial({color:0x7a4139,roughness:.85}),strap:new THREE.MeshStandardMaterial({color:0x494435,roughness:.83})};
  function clearProp(){prop.traverse(o=>{if(o.isMesh)o.geometry.dispose()});prop.clear();}
  function box(w,h,d,x,y,z,mat){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),materials[mat]);mesh.position.set(x,y,z);prop.add(mesh);return mesh;}
  function cargo(kind,idx){
    clearProp();
    if(kind==='scrap'){
      if(idx%3===0){box(1.08,.42,.78,0,.32,0,'dark');box(1,.075,.70,0,.56,0,'steel');box(.10,.2,.16,-.48,.68,0,'steel');box(.10,.2,.16,.48,.68,0,'steel');}
      else if(idx%3===1){for(let i=0;i<7;i++)box(.095,.48,.22,(i-3)*.10,.26,0,'steel');box(.73,.07,.25,0,.48,0,'dark');box(.73,.07,.25,0,.08,0,'dark');}
      else{box(.75,.36,.46,0,.2,0,'wood');for(let i=0;i<3;i++)box(.72,.065,.08,0,.42,(i-1)*.13,'steel').rotation.y=.15*i;}
    } else if(kind==='equipment'){
      box(.92,.12,.74,0,.06,0,'wood');box(.80,.70,.62,0,.48,0,'steel');box(.70,.13,.60,0,.89,0,'dark');for(const x of [-.28,.28])box(.055,.90,.65,x,.47,0,'strap');box(.24,.14,.025,0,.66,.33,'paper');
    } else if(kind==='ledger'){box(.43,.12,.31,0,.08,0,'red');box(.37,.07,.28,0,.12,.005,'paper');box(.42,.04,.31,0,.17,0,'red');}
    else{box(.46,.25,.34,0,.15,0,'wood');box(.39,.02,.29,0,.29,0,'paper');for(let i=0;i<3;i++)box(.28,.01,.018,0,.305,(i-1)*.055,'dark');}
  }
  function target(){
    const stage=story.stage;if(!stage)return null;
    const base=story.target;if(!base)return null;
    const key=story.state.index+':'+story.state.step+':'+story.state.work;
    if(key!==sceneKey){sceneKey=key;resolved=null;propKey='';}
    if(!resolved&&stage.type!=='drive'&&loaded(base.x,base.y)){const p=resolveWalk(base.x,base.y);if(p)resolved={...base,x:p.x,y:p.y};}
    const p=resolved||base;return loaded(p.x,p.y)?{...p,z:groundAt(p.x,p.y)}:p;
  }
  function route(){
    if(!enabled||!story.stage||story.state.failed)return;
    const t=target();if(!t)return;
    activeRoute=true;gps?.navigate?.([t.x,t.y], t.site.label);
  }
  function clearRoute(){if(activeRoute){gps?.clear?.();activeRoute=false;}}
  const showLines=stage=>stage?.lines?.length&&say(stage.lines,10);
  const phoneContext=()=>{const h=api.phoneHour?.();const min=Number.isFinite(h)?Math.floor(((h%24+24)%24)*60):9*60+41;return {enabled,preview:!!preview,m:enabled?story.mission:null,s:enabled?story.state:{index:0,earned:0,active:false},missions:enabled?story.missions:[],sites:STORY_SITES,time:String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0')};};
  function open(which='home',kind=null){
    if(!isPlaying()||!player().ready||!canOpen())return false;
    globalThis.rocUISound?.('phone');tab=which;modal=kind;phone.hidden=false;keys.clear();document.exitPointerLock?.();draw();phone.querySelector('[data-action=close]').focus();return true;
  }
  function close(){api.sideMissions?.closeView();if(!phone.hidden)globalThis.rocUISound?.('ui-close');if(!phone.hidden&&phone.contains?.(document.activeElement))document.activeElement?.blur?.();phone.hidden=true;modal=null;keys.clear();}
  function act(name,arg){
    if(name==='close'){close();return;}
    if(name?.startsWith('social-')&&social.act(name,arg,close)){if(!phone.hidden)draw();return;}
    if(name==='home'||name==='tab'){api.sideMissions?.closeView();tab=name==='home'?'home':arg;modal=null;draw();return;}
    if(api.sideMissions?.act(name,arg,{content,draw,close}))return;
    if(name==='place-route'&&Object.hasOwn(STORY_SITES,arg)){const p=STORY_SITES[arg];activeRoute=false;close();gps?.navigate?.(p.road,p.label);return;}
    if(name?.startsWith('personal-')){if(!preview)api.personalProgression?.act(name,arg);draw();return;}
    if(!preview&&tab==='journal'&&api.explorer?.action(name,arg)){draw();return;}
    const next=apps.action(name,arg,phoneContext());if(next){tab=next;modal=null;draw();return;}
    if(!enabled)return;
    if(name==='accept'){const ev=story.accept();if(ev){close();changed(ev);}return;}
    if(name==='route'){close();route();return;}
    if(name==='retry'){const ev=story.retry();if(ev){close();changed(ev);}return;}
    if(name==='restart'){modal='restart';draw();return;}
    if(name==='yes-restart'){const ev=story.restart();if(ev){close();changed(ev);}return;}
    if(name==='no-restart'){modal=null;draw();return;}
    if(name==='vehicle-route'){const v=api.vehicleLocation?.();if(v){close();activeRoute=true;gps?.navigate?.([v.x,v.y],'Current vehicle');}else toast('No vehicle placed yet. Request a loan vehicle.');return;}
    if(name==='loan'){
      const ctx=player(),kind=story.state.vehicle||'sedan';
      if(ctx.driving||ctx.busy){toast('Stop and exit the current vehicle first.');return;}
      if(assignVehicle(kind)){close();toast('Loan vehicle parked nearby. Enter it to continue.');}
      else toast('No safe parking position nearby. Move to an open street and try again.');return;
    }
    if(name==='answer'||name==='choose'){
      const stage=story.stage,ctx=player(),t=target();
      const ev=story.interact(ctx,t,{phone:true,choice:name==='choose'?Number(arg):null});
      if(ev&&ev.kind!=='phone'&&ev.kind!=='choice'){close();showLines(stage);changed(ev);}
      else {toast('Move to the marked meeting point first.');close();}
    }
  }
  phone.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){api.sideMissions?.closeView();tab=b.dataset.tab;modal=null;draw();}else act(b.dataset.action,b.dataset.arg);});
  phone.addEventListener('submit',e=>{const form=e.target.closest('form[data-form]');if(!form)return;e.preventDefault();const next=apps.submit(form,phoneContext());if(next){tab=next;draw();if(next==='thread')content.scrollTop=content.scrollHeight;}});
  addEventListener('keydown',e=>{
    if(!isPlaying()||e.target?.closest?.('.roc-activity-shade,.roc-outdoor'))return;
    const k=e.key.toLowerCase();
    if(!phone.hidden){
      const editing=e.target?.matches?.('input,textarea,select,[contenteditable=true]');
      if(k==='escape'||(k==='k'&&!editing)){if(!e.repeat)close();e.preventDefault();e.stopImmediatePropagation();return;}
      // Native buttons keep Tab, Enter and Space; do not pass input into the game.
      if(k==='tab'){
        const focus=[...phone.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')].filter(b=>b.offsetParent!==null);if(focus.length&&((e.shiftKey&&document.activeElement===focus[0])||(!e.shiftKey&&document.activeElement===focus.at(-1)))){e.preventDefault();(e.shiftKey?focus.at(-1):focus[0]).focus();}
        e.stopImmediatePropagation();return;
      }
      if(editing||k==='enter'||k===' '){e.stopImmediatePropagation();return;}
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(!e.repeat&&k==='k'&&!(e.target?.matches?.('input,textarea,select'))&&open()){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  function draw(){
    const ctx=phoneContext();phone.querySelector('.ph-screen').classList.toggle('ph-home',tab==='home');phone.querySelector('#ph-time').textContent=ctx.time;phone.querySelector('#ph-app-title').textContent=phoneTitle(tab);
    if(tab==='wardrobe'){content.scrollTop=0;content.innerHTML=!preview&&api.personalProgression?.renderWardrobe?api.personalProgression.renderWardrobe():'<p class="ph-muted">Wardrobe is available in normal free roam.</p>';return;}
    if(tab==='personal'){content.scrollTop=0;content.innerHTML=!preview&&api.personalProgression?api.personalProgression.render():'<p class="ph-muted">Personal Garage is available in ordinary free roam.</p>';return;}
    content.scrollTop=0;if(tab==='social'){content.innerHTML=social.render();return;}if(tab==='side-missions'&&api.sideMissions){content.innerHTML=preview?'<div class="story-card"><h3>Side Missions</h3><p>Optional missions are available in normal free roam, not isolated story previews.</p></div>':api.sideMissions.render();return;}const html=apps.render(tab,ctx);if(html!==null){content.innerHTML=html;return;}
    if(tab==='mission'&&!enabled){content.innerHTML='<div class="story-card"><h3>Story mode</h3><p>The Story Bible campaign is being built. Choose available staging previews from the title menu. Free roam remains open.</p></div>';return;}
    const s=story.state,m=story.mission,stage=story.stage,t=target(),actorName=m?CAST[m.contact].name:'ROC OS',near=stage&&canReach(player(),t,stage.type==='call'?9:3.6)&&!player().driving;
    const head=m?`<div class="story-kicker">ACT ${m.act} · MISSION ${String(m.id).padStart(2,'0')}</div><h3>${esc(m.title)}</h3>`:'<div class="story-kicker">CAMPAIGN</div><h3>Clear Deed, Clean Slate</h3>';
    const action=(id,label,primary=false,arg='')=>`<button data-action="${id}" data-arg="${esc(arg)}" class="${primary?'primary':''}">${esc(label)}</button>`;
    const loc=m?`<small>Story region: ${esc(m.region)}<br>City playtest staging: ${esc(t?.site?.label||STORY_SITES[m.steps[0].site].label)}. Full regional sets and interiors are not available yet.</small>`:'';
    if(tab==='journal'&&preview){content.innerHTML=`<div class="story-card"><div class="story-kicker">ISOLATED MISSION PLAYTEST</div><h3>${esc(preview.title)}</h3><p>${story.finished?'Prototype complete':'Play the existing prototype'}. Campaign saves and earnings are unchanged.</p></div>`;return;}
    if(tab==='journal'){content.innerHTML=(api.explorer?.journal()||'')+missionMenu(STORY_CATALOG).map(a=>`<div class="story-card"><div class="story-kicker">${esc(a.label)}</div><h3>${esc(a.title)}</h3>`+a.missions.map(m=>`<div class="story-mission locked">${String(m.id).padStart(2,'0')} · ${esc(m.title)} <small>${m.available?'Staging preview':'Not built'}</small></div>`).join('')+'</div>').join('');return;}
    if(!m&&preview){content.innerHTML='<div class="story-card"><h3>Mission playtest complete</h3><p>Your campaign progress and earnings are unchanged. Return to title to select another mission.</p></div>';return;}
    if(!m){content.innerHTML=`<div class="story-card">${head}<p>All 25 missions completed. Free roam, side jobs and Rochester remain open.</p></div>`;return;}
    if(modal==='restart'){content.innerHTML=`<div class="story-card">${head}<p>Restart this mission from its first objective? Completed missions and earnings remain intact.</p><div class="story-action">${action('yes-restart','Restart mission',true)}${action('no-restart','Cancel')}</div></div>`;return;}
    if(!s.active){content.innerHTML=`<div class="story-card"><div class="story-kicker">INCOMING · ${esc(actorName)}</div>${head}<p>${esc(m.summary)}</p>${loc}<div class="story-action">${action('accept','Accept mission',true)}</div></div><small>${preview?'Mission playtest · Progress and rewards are not saved.':'Campaign progress: '+s.index+'/25 · Free roam is always available from the title menu.'}</small>`;return;}
    const prog=Math.round(100*s.step/m.steps.length);
    let buttons=action('route','Set GPS route',true)+action('restart','Restart mission');
    if(stage?.type==='drive'&&!player().driving){buttons+=action('loan','Request nearby loan vehicle');buttons+=action('vehicle-route','Find your vehicle');}
    if(stage?.type==='call'&&near)buttons=action('answer','Answer message',true)+buttons;
    if(stage?.type==='choice'&&near)buttons=stage.choices.map((c,i)=>action('choose',c,true,i)).join('')+buttons;
    if(s.failed)buttons=action('retry','Retry checkpoint',true)+action('restart','Restart mission');
    content.innerHTML=`<div class="story-card">${head}<p>${esc(m.summary)}</p>${loc}<div class="story-progress"><i style="width:${prog}%"></i></div><small>Objective ${s.step+1} of ${m.steps.length}</small></div><div class="story-card"><div class="story-kicker">${s.failed?'CHECKPOINT FAILED':'CURRENT OBJECTIVE'}</div><h3>${esc(stage.text)}</h3>${stage.type==='work'?'<p>'+s.work+' / '+stage.count+' items</p>':''}${stage.limit?'<p>Time remaining: '+clock(stage.limit-s.elapsed)+'</p>':''}${s.failed?'<p>'+esc(s.failed)+'</p>':''}${(stage.type==='call'||stage.type==='choice')&&near?'<p class="story-dialogue">'+stage.lines.map(esc).join('<br>')+'</p>':''}<div class="story-action">${buttons}</div></div>`;
  }
  function changed(ev){
    if(!ev)return;
    if(ev.kind==='work'){toast('Item '+ev.count+' / '+ev.total,2000);sceneKey='';return;}
    if(ev.kind==='failed'){clearRoute();toast('Checkpoint failed: '+ev.reason+' · K to retry',4500);return;}
    resolved=null;sceneKey='';propKey='';
    if(ev.kind==='completed'){
      if(ev.mission.id===10)mood(false);clearRoute();
      if(preview){say([...(ev.previous?.lines||[]),ev.mission.title.toUpperCase(),'MISSION PLAYTEST COMPLETE','Campaign progress unchanged. Return to title to choose another.'],8);toast('Mission playtest complete · Return to title',4500);announced=true;return;}
      say([...(ev.previous?.lines||[]),ev.mission.title.toUpperCase(),'Mission complete'+(ev.reward?' · '+money(ev.reward)+' recorded':''),ev.finished?'The campaign is complete. Free roam remains open.':'New message on your ROC Phone (K).'],8);
      toast(ev.finished?'ROC BOTTOM · STORY COMPLETE':'Mission complete · K for next mission',4500);announced=true;return;
    }
    if(ev.kind==='accepted'||ev.kind==='restarted'){mood(ev.mission.id===10);toast(ev.mission.title+' · Follow the gold marker',3500);}
    if(story.stage)route();
  }
  function interact(){
    if(workAction)return true;
    if(phone.hidden&&social.interact(open))return true;
    if(!enabled||phone.hidden===false||!story.stage||story.state.failed)return false;
    const ctx=player(),t=target(),stage=story.stage;
    if(ctx.busy||ctx.driving||!canReach(ctx,t,stage.type==='call'?9:3.6))return false;
    if(stage.type==='work'){
      if(!canReach(ctx,t,2.3)){toast('Step closer to the item.');return true;}
      api.faceWork?.(t);workAction={t:0,target:t,key:sceneKey};keys.clear();return true;
    }
    let ev=story.interact(ctx,t);
    if(!ev)return false;
    if(ev.kind==='phone'||ev.kind==='choice'){open('mission',ev.kind);return true;}
    if(ev.kind==='vehicle'){
      if(!assignVehicle(stage.kind)){toast('No clear parking space yet. Try again after traffic clears.');return true;}
      ev=story.interact(ctx,t,{vehicleReady:true});
      toast('Work vehicle is parked nearby. Enter it with E.',3500);
    }
    if(stage.type==='talk')showLines(stage);
    changed(ev);return true;
  }
  function advanceWork(dt){
    if(!workAction)return false;
    const a=workAction,ctx=player();if(!enabled||story.stage?.type!=='work'||!canReach(ctx,a.target,2.6)||ctx.busy){workAction=null;return false;}
    a.t+=Math.min(.1,dt||0);
    if(a.t>=1.15){workAction=null;const ev=story.interact(ctx,a.target);changed(ev);}
    return true;
  }
  function workPose(){if(!workAction)return null;const p=Math.min(1,workAction.t/1.15),w=Math.sin(p*Math.PI),t=workAction.target;
    return {reach:w,pull:w*.35,bend:w*.74,seat:0,step:0,door:0,handle:V(t.x,t.y,groundAt(t.x,t.y)+.40)};}
  function visuals(dt){
    const ctx=player(),t=target(),stage=story.stage;
    const visible=enabled&&!!stage&&!!t&&loaded(t.x,t.y)&&Math.hypot(ctx.x-t.x,ctx.y-t.y)<160;
    group.visible=visible;if(!visible){if(actor)actor.visible=false;return;}
    const h=groundAt(t.x,t.y);marker.position.copy(V(t.x,t.y,h+.025));time+=dt;pin.position.y=2.15+.12*Math.sin(time*3);
    prop.visible=stage.type==='work';
    if(prop.visible){const k=stage.prop+story.state.work;if(propKey!==k){cargo(stage.prop,story.state.work);propKey=k;}prop.position.copy(V(t.x,t.y,h));prop.rotation.y=-t.site.heading;}
    const who=CAST[stage.actor];if(actor&&(!who||actor!==actorCache.get(stage.actor)))actor.visible=false;
    if(who&&Math.hypot(ctx.x-t.x,ctx.y-t.y)<75){
      const cached = actorCache.get(stage.actor);
      if (cached && !cached.userData.pedRig?.skinned && api.humanoidReady?.()) {
        group.remove(cached);
        cached.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
        actorCache.delete(stage.actor);
      }
      if(!actorCache.has(stage.actor)){const a=makeActor(who.look,stage.actor);a.userData.anim?.setCharacterId?.(stage.actor);a.name='story-actor-'+stage.actor;actorCache.set(stage.actor,a);group.add(a);}
      actor=actorCache.get(stage.actor);const xx=t.x+Math.cos(t.site.heading)*1.9,yy=t.y+Math.sin(t.site.heading)*1.9;const p=resolveWalk(xx,yy);
      if(p){actor.visible=true;actor.position.copy(V(p.x,p.y,groundAt(p.x,p.y)));const head=Math.atan2(ctx.y-p.y,ctx.x-p.x);actor.rotation.y=head-Math.PI/2;actor.userData.anim?.update(dt,{speed:0,heading:head,grounded:true,vz:0,talking:Math.hypot(ctx.x-p.x,ctx.y-p.y)<3});}
      else actor.visible=false;
    }else if(actor)actor.visible=false;
  }
  function tick(dt){
    social.tick(dt);
    if(!enabled||!isPlaying()){group.visible=false;return;}
    if(!announced&&player().ready){announced=true;mood(story.state.active&&story.mission?.id===10);toast(story.finished?'Story complete · K opens the journal':story.stage?'Story resumed · K opens the phone':'Staging preview ready · K opens your phone',4000);if(story.stage)route();else if(!story.finished)open('mission');}
    if(story.stage&&!story.state.failed){
      const ev=story.tick(player(),dt,target());changed(ev);
      lastSave+=dt;if(lastSave>3&&story.state.startedDrive){lastSave=0;story.save();}
    }
    visuals(dt);
  }
  function enable(value,quiet=false){enabled=!!value&&!!preview;announced=quiet;if(!enabled){workAction=null;close();clearRoute();group.visible=false;mood(false);}else if(!quiet&&player().ready&&!story.stage&&!story.finished){announced=true;open('mission');}else if(story.stage)route();}
  function hud(){
    if(!enabled)return social.hud();
    if(story.finished)return preview?'Mission playtest complete · Return to title':'Story complete · <kbd>K</kbd> Journal';
    if(workAction)return 'Handling item… '+Math.min(100,Math.round(workAction.t/1.15*100))+'%';
    if(!story.stage)return 'New story mission · <kbd>K</kbd> Phone';
    if(story.state.failed)return 'Checkpoint failed · <kbd>K</kbd> Retry';
    const q=story.stage,t=target(),ctx=player(),near=canReach(ctx,t,q.type==='call'?9:3.6)&&!ctx.driving;
    return '<b>'+esc(story.mission.title)+'</b> · '+esc(q.text)+(q.type==='work'?' ('+story.state.work+'/'+q.count+')':'')+(q.limit?' · '+clock(q.limit-story.state.elapsed):'')+(near&&q.type!=='drive'?' · <kbd>E</kbd> interact':'')+(q.type==='drive'&&!ctx.driving?' · Drive to marker (vehicle shown cyan on map)':q.type==='drive'&&story.state.vehicle&&ctx.kind!==story.state.vehicle?' · Required: '+esc(story.state.vehicle):'');
  }
  function drawMap(g,toScreen){social.drawMap(g,toScreen);if(!enabled||!story.stage||story.state.failed)return;const t=target();if(!t)return;const [x,y]=toScreen([t.x,t.y]);g.save();g.beginPath();g.moveTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);g.lineTo(x-7,y);g.closePath();g.fillStyle='#f2c46d';g.strokeStyle='#322710';g.lineWidth=2;g.fill();g.stroke();g.restore();}
  return {story,enable,tick,interact,hud,drawMap,open,close,route,target,advanceWork,workPose,get working(){return !!workAction;},get enabled(){return enabled;},get phoneOpen(){return !phone.hidden;},get phone(){return phone;},save:()=>{if(enabled&&preview)story.save();}};
}
