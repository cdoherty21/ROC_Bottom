// Campaign runtime: phone, GPS, mission actors and cargo props. Only one
// mission scene is active, preserving the game's normal streaming/performance.
import * as THREE from '/vendor/three.module.min.js';
import {Story,canReach,storyTransitOffer} from '/story_core.mjs';
import {CAST,STORY_SITES} from '/story_campaign.mjs';
import {ACT_ONE,ACT_ONE_KEY,ACT_ONE_SITES,ACT_ONE_CINEMATICS,actOneBalance} from '/story_act_one.mjs';
import {interiorPlan} from '/story_interior_core.mjs';
import {STORY_CATALOG,missionMenu,selectableMission} from '/story_menu.mjs';
import {PhoneApps,PHONE_SHELL,PHONE_CSS,phoneTitle} from '/phone_ui.mjs';
import {createSocialLayer} from '/social_world_ui.mjs';
import {driveCues} from './act_one_voice_runtime.mjs';
import {createInlineDialogue} from './inline_dialogue.js';
import {createStoryCinematics,cinematicMarkup,CUTSCENE_CSS} from '/story_cinematics.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const V=(x,y,z)=>new THREE.Vector3(x,z,-y);
const money=n=>'$'+Math.round(n).toLocaleString('en-US');
const clock=n=>Math.max(0,Math.floor(n/60))+'m '+String(Math.max(0,Math.ceil(n)%60)).padStart(2,'0')+'s';

const ACT_SCENE_CSS=`
#story-phone.act-cinematic{align-items:center;justify-content:center;background:#080d15e8;backdrop-filter:blur(4px)}
#story-phone.act-cinematic .story-device{width:min(800px,96vw);height:min(620px,97dvh);border-radius:18px;padding:0;border:1px solid #627085;background:#101923}
#story-phone.act-cinematic .ph-screen{border-radius:16px;background:linear-gradient(125deg,#14202a,#10151d);color:#e5eef5}
#story-phone.act-cinematic .ph-status,#story-phone.act-cinematic .ph-system{display:none}
#story-phone.act-cinematic .ph-nav{background:#161d27;color:#e8d7ac;border-bottom:1px solid #655b42}
#story-phone.act-cinematic .ph-nav button{color:#d9cda8}
#story-phone.act-cinematic #story-content{display:flex;align-items:center;justify-content:center;padding:clamp(12px,3vw,32px)}
.act-scene{width:100%;margin:auto}.act-scene h2{font:800 clamp(24px,4vw,43px)/1.15 system-ui;margin:10px 0;color:#fff}.act-scene small{color:#debd74;letter-spacing:2px}.act-scene p{font:500 clamp(14px,2vw,18px)/1.4 system-ui;margin:5px 0}.act-scene .scene-note{color:#b0becb;font-size:12px;margin:10px 0}.act-scene .scene-next{padding:10px 18px!important;color:#17202a!important;background:#e9c67d!important;margin-top:8px}.scene-art{display:flex;align-items:center;justify-content:center;height:clamp(100px,24vh,190px);gap:16px;border-radius:16px;overflow:hidden;border:1px solid #c1ab684a;box-shadow:inset 0 0 45px #0009}.scene-art.basement{background:linear-gradient(130deg,#2d2621,#171719);}.scene-art.cash{background:radial-gradient(ellipse,#4c4d2f,#1c2622)}.scene-card{display:grid;place-items:center;width:64px;height:90px;border-radius:6px;border:2px solid #e7e7e0;background:#f0eddf;color:#2a2830;box-shadow:0 6px 10px #0007;font:800 30px system-ui}.scene-card.red{color:#a2333b}.scene-art.cards11,.scene-art.cards21,.scene-art.loss{background:radial-gradient(ellipse,#1e5544,#0c2826)}.scene-tag{font:700 clamp(20px,4vw,40px) system-ui;color:#d6bf81;text-shadow:0 3px 0 #0008}.scene-stack{display:grid;place-items:center;background:repeating-linear-gradient(0deg,#779073 0 7px,#526c56 7px 9px);width:120px;height:55px;border:2px solid #27392b;border-radius:6px;color:#f0e0a1;box-shadow:3px 6px 8px #0009;font-weight:900}.scene-ledger{background:#874747;border:3px solid #b5866d;color:#f7ddb6;width:57px;height:83px;padding:8px;font-weight:800;transform:rotate(-9deg);box-shadow:3px 6px 8px #0009}.scene-box{width:132px;height:80px;background:linear-gradient(135deg,#77593e,#3b2f26);border:3px solid #987756;border-radius:4px;box-shadow:0 10px 14px #0009;display:grid;place-items:center;color:#d8c1a0;font-weight:800}
`;
function sceneMarkup(page,index,total){
  let art='';
  if(page.art==='cards11')art='<span class="scene-card">6</span><span class="scene-card red">5</span><span class="scene-tag">11</span>';
  else if(page.art==='cards21')art='<span class="scene-card">K</span><span class="scene-card red">6</span><span class="scene-card">5</span><span class="scene-tag">21</span>';
  else if(page.art==='cash')art='<span class="scene-stack">STORY CASH</span><span class="scene-ledger">LEDGER</span>';
  else if(page.art==='basement')art='<span class="scene-box">OLD BOX</span>';
  else art='<span class="scene-tag">BALANCE: $0</span>';
  return `<article class="act-scene"><small>${esc(page.subtitle)} · ${index+1}/${total}</small><h2>${esc(page.title)}</h2><div class="scene-art ${esc(page.art)}" aria-label="${esc(page.title)}">${art}</div>${page.lines.map(l=>'<p>'+esc(l)+'</p>').join('')}<p class="scene-note">${esc(page.note)}</p><button class="scene-next" data-action="scene-next">${index===total-1?'Return to play':'Continue scene'}</button></article>`;
}

export function createStory(api){
  const {root,store,gps,say,toast,makeActor,assignVehicle,keys,canOpen,isPlaying}=api;
  const indoor=()=>api.interior?.active===true;
  const player=()=>api.interior?.context()||api.player();
  const loaded=(x,y)=>indoor()?api.interior.loaded(x,y):api.loaded(x,y);
  const groundAt=(x,y)=>indoor()?api.interior.ground(x,y):api.groundAt(x,y);
  const resolveWalk=(x,y)=>indoor()?api.interior.resolveWalk(x,y):api.resolveWalk(x,y);
  const preview=api.previewMission?.canonical?ACT_ONE.find(m=>m===api.previewMission||m.id===api.previewMission.id):api.previewMission?selectableMission(api.previewMission.id):null;
  const canonical=!preview||!!preview.canonical,sites=canonical?{...STORY_SITES,...ACT_ONE_SITES}:STORY_SITES;
  // A selected prototype is one isolated mission, never a canonical checkpoint.
  // Rewards are zeroed here so replays cannot inflate even the playtest ledger.
  const story=preview?new Story(null,[{...preview,reward:0}],{sites}):new Story(store,ACT_ONE,{key:ACT_ONE_KEY,sites}), actorCache=new Map(), apps=new PhoneApps(store,CAST);
  const cinematic=createStoryCinematics({makeActor});
  let inlineCaption=null;
  const drivingDialogue=createInlineDialogue({caption:cue=>{inlineCaption=cue?.line??null;},complete:()=>{story.state.voiceProgress={...story.state.voiceProgress,drive:Math.min(4,(story.state.voiceProgress?.drive??0)+1)};story.save();}});
  const css=document.createElement('style');css.textContent=PHONE_CSS+ACT_SCENE_CSS+CUTSCENE_CSS;document.head.append(css);
  const phone=Object.assign(document.createElement('div'),{id:'story-phone',hidden:true});
  phone.setAttribute('role','dialog');phone.setAttribute('aria-label','ROC Phone');phone.setAttribute('aria-modal','true');
  phone.innerHTML=PHONE_SHELL;
  document.body.append(phone);const content=phone.querySelector('#story-content');
  const group=new THREE.Group();group.name='story-mission-scene';root.add(group);
  const marker=new THREE.Group(),ring=new THREE.Mesh(new THREE.RingGeometry(.55,.81,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xf3cb79,transparent:true,opacity:.88,side:THREE.DoubleSide,depthWrite:false}));
  const pin=new THREE.Mesh(new THREE.ConeGeometry(.26,.6,8),new THREE.MeshBasicMaterial({color:0xf4d186}));pin.rotation.z=Math.PI;pin.position.y=2.15;marker.add(ring,pin);group.add(marker);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.12,.40,10,8,1,true),new THREE.MeshBasicMaterial({color:0xe7bd69,transparent:true,opacity:.19,side:THREE.DoubleSide,depthWrite:false}));beam.position.y=5;marker.add(beam);
  const prop=new THREE.Group();group.add(prop);let physicalWasInside=false,actor=null,propKey='',sceneKey='',resolved=null,enabled=false,announced=false,tab='home',modal=null,lastSave=0,activeRoute=false,time=0,workAction=null,weatherForced=false,cinematicPage=0,enemy=null,retreat=null,encounterKey="",fightDelay=0,enemyAttack=1;
  const social=createSocialLayer({root,store,sites,player:api.player,loaded:api.loaded,resolveWalk:api.resolveWalk,groundAt:api.groundAt,gps,makeActor,say,toast,preview:!!preview,
    context:()=>({...api.phoneWorld?.(),...(!preview?{canonical:true,completed:story.state.index}:{}),blocked:indoor()||!isPlaying()||(enabled&&!!story.stage)||!!api.socialBlocked?.()})});
  let reconciled=false;function claimCompletedOnce(){if(!reconciled){reconciled=true;claimCompleted();}}
  function claimCompleted(){if(!preview)for(const m of ACT_ONE.slice(0,story.state.index))if(m.reward)api.claimReward?.("story:act1:"+m.id,m.reward);}
  function mood(winter){if(weatherForced!==!!winter){weatherForced=!!winter;api.storyWeather?.(weatherForced);}}
  group.visible=false;
  const materials={wood:new THREE.MeshStandardMaterial({color:0x9e7851,roughness:.88}),steel:new THREE.MeshStandardMaterial({color:0x969a99,metalness:.75,roughness:.53}),dark:new THREE.MeshStandardMaterial({color:0x3d4649,roughness:.86}),paper:new THREE.MeshStandardMaterial({color:0xe1daa7,roughness:.95}),red:new THREE.MeshStandardMaterial({color:0x7a4139,roughness:.85}),strap:new THREE.MeshStandardMaterial({color:0x494435,roughness:.83})};
  function clearProp(){prop.traverse(o=>{if(o.isMesh)o.geometry.dispose()});prop.clear();}
  function box(w,h,d,x,y,z,mat){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),materials[mat]);mesh.position.set(x,y,z);prop.add(mesh);return mesh;}
  function cargo(kind,idx){
    clearProp();
    if(kind==='trailer'){box(2.10,.22,3.4,0,.38,0,'steel');for(const x of [-1.02,1.02])box(.10,.66,3.4,x,.79,0,'steel');for(const z of [-1.65,1.65])box(2.10,.65,.10,0,.79,z,'steel');box(.16,.16,1.05,0,.37,2.15,'dark');for(const x of [-1.07,1.07])for(const z of [-.45,.45]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.16,12).rotateZ(Math.PI/2),materials.dark);w.position.set(x,.34,z);prop.add(w);}}
    else if(kind==='scrap'){
      if(idx%3===0){box(1.65,.32,1.65,0,.21,0,'dark');for(const x of [-.74,.74])box(.17,.43,1.65,x,.48,0,'dark');for(const z of [-.74,.74])box(1.48,.43,.17,0,.48,z,'dark');for(const x of [-.74,.74])box(.20,.08,1.72,x,.73,0,'steel');for(const z of [-.74,.74])box(1.48,.08,.20,0,.73,z,'steel');box(1.27,.06,1.27,0,.39,0,'steel');}
      else if(idx%3===1){for(let i=0;i<7;i++)box(.095,.48,.22,(i-3)*.10,.26,0,'steel');box(.73,.07,.25,0,.48,0,'dark');box(.73,.07,.25,0,.08,0,'dark');}
      else{box(.75,.36,.46,0,.2,0,'wood');for(let i=0;i<3;i++)box(.72,.065,.08,0,.42,(i-1)*.13,'steel').rotation.y=.15*i;}
    } else if(kind==='equipment'){
      box(.92,.12,.74,0,.06,0,'wood');box(.80,.70,.62,0,.48,0,'steel');box(.70,.13,.60,0,.89,0,'dark');for(const x of [-.28,.28])box(.055,.90,.65,x,.47,0,'strap');box(.24,.14,.025,0,.66,.33,'paper');
    } else if(kind==='ledger'){box(.43,.12,.31,0,.08,0,'red');box(.37,.07,.28,0,.12,.005,'paper');box(.42,.04,.31,0,.17,0,'red');}
    else{box(.46,.25,.34,0,.15,0,'wood');box(.39,.02,.29,0,.29,0,'paper');for(let i=0;i<3;i++)box(.28,.01,.018,0,.305,(i-1)*.055,'dark');}
  }
  const plan=()=>canonical&&story.stage?interiorPlan(story.mission?.id,story.state.step,story.state.work):null;
  function target(){
    const stage=story.stage;if(!stage)return null;
    const base=story.target;if(!base)return null;
    const room=plan();
    if(!indoor()&&room?.id==='depot'&&api.physicalInterior){const p=api.physicalInterior.target(room,player());if(p)return loaded(p.x,p.y)?{...p,z:Number.isFinite(p.z)?p.z:groundAt(p.x,p.y)}:p;}
    if(indoor()){
      if(!room||api.interior.id!==room.id)return null;
      const t=room.target,site={...base.site,heading:0,label:room.layout.label};
      return{x:t.x,y:-t.z,z:t.y,site,inside:true,actor:t.actor,item:t.item};
    }
    // All items in a suite share its exterior door; item offsets are local.
    const doorstep=room?{...base,x:base.site.walk[0],y:base.site.walk[1],interiorEntrance:room.id}:base;
    const key=story.state.index+':'+story.state.step+':'+story.state.work;
    if(key!==sceneKey){sceneKey=key;resolved=null;propKey='';}
    if(!resolved&&stage.type!=='drive'&&loaded(doorstep.x,doorstep.y)){const p=resolveWalk(doorstep.x,doorstep.y);if(p)resolved={...doorstep,x:p.x,y:p.y};}
    const p=resolved||doorstep;return loaded(p.x,p.y)?{...p,z:groundAt(p.x,p.y)}:p;
  }
  const atObjective=(ctx,t,r)=>!t?.interiorEntrance&&canReach(ctx,t,t?.inside?Math.min(r,1.65):r)&&(!t?.inside||Math.abs(ctx.z-t.z)<.38);
  function setInteriorRoot(scene){
    group.removeFromParent();(scene||root).add(group);group.visible=false;sceneKey='';resolved=null;propKey='';hideEncounter();
  }
  function route(){
    if(indoor()){clearRoute();return;}
    if(!enabled||!story.stage||story.state.failed)return;
    const t=target();if(!t)return;
    if(t.physical){clearRoute();return;}
    activeRoute=true;gps?.navigate?.([t.x,t.y], t.site.label);
  }
  function clearRoute(){if(activeRoute){gps?.clear?.();activeRoute=false;}}
  const nextTarget=()=>{const m=story.mission,q=m?.steps[0],p=q&&sites[q.site];return p?{x:p.walk[0],y:p.walk[1],site:p}:null;};
  function routeNext(){if(indoor()){toast('Exit the room before routing to another mission.');return;}const p=nextTarget();if(p){activeRoute=true;gps?.navigate?.([p.x,p.y],p.site.label);}}
  const showLines=stage=>stage?.lines?.length&&say(stage.lines,10);
  const phoneContext=()=>{const h=api.phoneHour?.();const min=Number.isFinite(h)?Math.floor(((h%24+24)%24)*60):9*60+41;return {enabled,canonical:!preview&&enabled,preview:!!preview,m:enabled?story.mission:null,s:enabled?story.state:{index:0,earned:0,active:false},missions:enabled?story.missions:[],sites,emergency:api.emergencyStatus?.(),time:String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0')};};
  function open(which='home',kind=null){
    if(!isPlaying()||!player().ready||!canOpen())return false;
    globalThis.rocUISound?.('phone');tab=which;modal=kind;cinematicPage=0;phone.hidden=false;keys.clear();document.exitPointerLock?.();draw();(cinematic.active?content.querySelector('[data-action=cut-pause]'):phone.querySelector('[data-action=close]'))?.focus();return true;
  }
  function close(){cinematic.stop();phone.classList.remove('roc-cutscene-ui');api.sideMissions?.closeView();if(!phone.hidden)globalThis.rocUISound?.('ui-close');if(!phone.hidden&&phone.contains?.(document.activeElement))document.activeElement?.blur?.();phone.hidden=true;phone.classList.remove('act-cinematic');modal=null;keys.clear();}
  function act(name,arg){
    if(cinematic.action(name))return;
    if(name==='close'){close();return;}
    if(name==='emergency-call'){if(preview||indoor()){toast('Emergency calls are available in outdoor free roam.');return;}if(api.emergencyCall?.(arg))close();else draw();return;}
    if(name?.startsWith('social-')&&social.act(name,arg,close)){if(!phone.hidden)draw();return;}
    if(name==='home'||name==='tab'){api.sideMissions?.closeView();tab=name==='home'?'home':arg;modal=null;draw();return;}
    if(!indoor()&&api.sideMissions?.act(name,arg,{content,draw,close}))return;
    if(name==='place-route'&&indoor()){toast('Exit the room before starting a map route.');return;}
    if(name==='place-route'&&Object.hasOwn(sites,arg)){const p=sites[arg];activeRoute=false;close();gps?.navigate?.(p.road,p.label);return;}
    if(name?.startsWith('personal-')){if(indoor()){toast('Personal services are available outside the mission set.');return;}if(!preview)api.personalProgression?.act(name,arg);draw();return;}
    if(!preview&&tab==='journal'&&api.explorer?.action(name,arg)){draw();return;}
    const next=apps.action(name,arg,phoneContext());if(next){tab=next;modal=null;draw();return;}
    if(!enabled)return;
    if(name==='accept'){if(indoor()){toast('Return outside before starting another mission.');return;}if(player().driving||player().busy||api.socialBlocked?.()){toast('Finish the current activity before accepting a story mission.');return;}const ev=story.accept();if(ev){close();changed(ev);if(!preview&&ev.mission.id===1){const p=target();if(p)api.storyStart?.(p.site);}}return;}
    if(name==='next-route'){close();routeNext();return;}
    if(name==='scene-open'){if(story.stage?.type==='scene'&&atObjective(player(),target(),3.6)&&!player().driving){modal='scene';cinematicPage=0;draw();}return;}
    if(name==='talk-next'||name==='scene-next'){
      const stage=story.stage,ctx=player(),t=target();if(!stage||ctx.driving||!atObjective(ctx,t,3.6)){close();return;}
      if(name==='scene-next'&&stage.type==='scene'&&cinematicPage<ACT_ONE_CINEMATICS[stage.scene].length-1){cinematicPage++;draw();return;}
      if((name==='talk-next'&&stage.type==='talk')||(name==='scene-next'&&stage.type==='scene')){const ev=story.interact(ctx,t,{confirmScene:true});if(ev){close();changed(ev);}}return;
    }
    if(name==='route'){close();route();return;}
    if(name==='retry'){const ev=story.retry();if(ev){close();changed(ev);}return;}
    if(name==='restart'){modal='restart';draw();return;}
    if(name==='yes-restart'){const ev=story.restart();if(ev){close();changed(ev);}return;}
    if(name==='no-restart'){modal=null;draw();return;}
    if(name==='vehicle-route'){if(indoor()){toast('Return outside before routing to a vehicle.');return;}const v=api.vehicleLocation?.();if(v){close();activeRoute=true;gps?.navigate?.([v.x,v.y],'Current vehicle');}else toast('No vehicle placed yet. Request a loan vehicle.');return;}
    if(name==='loan'){
      if(indoor()){toast('Exit the room before requesting a vehicle.');return;}
      const ctx=player(),kind=story.state.vehicle||'sedan';
      if(ctx.driving||ctx.busy){toast('Stop and exit the current vehicle first.');return;}
      if(assignVehicle(kind,story.state.vehicleToken)){close();api.saveNow?.();toast('Loan vehicle parked nearby. Enter it to continue.');}
      else toast('No safe parking position nearby. Move to an open street and try again.');return;
    }
    if(name==='answer'&&canonical){
      if(story.stage?.type==='call'&&atObjective(player(),target(),9)&&!player().driving){modal='call';draw();}else{toast('Move to the marked meeting point first.');close();}return;
    }
    if(name==='call-next'){
      const stage=story.stage,ctx=player(),t=target();if(!stage||stage.type!=='call'||ctx.driving||!atObjective(ctx,t,9)){close();return;}
      const ev=story.interact(ctx,t,{phone:true});if(ev&&ev.kind!=='phone'){close();changed(ev);}return;
    }
    if(name==='answer'||name==='choose'){
      const stage=story.stage,ctx=player(),t=target();
      const ev=atObjective(ctx,t,stage?.type==='call'?9:3.6)?story.interact(ctx,t,{phone:true,choice:name==='choose'?Number(arg):null}):null;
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
    if(!e.repeat&&k==='k'&&!(e.target?.matches?.('input,textarea,select'))&&open(indoor()?'mission':'home')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  function draw(){
    const ctx=phoneContext(),cut=canonical&&enabled&&tab==='mission'&&['talk','scene','call'].includes(modal)&&story.stage?.type===modal;
    if(!cut)cinematic.stop();
    phone.classList.toggle('roc-cutscene-ui',cut);phone.classList.toggle('act-cinematic',!cut&&tab==='mission'&&modal==='scene');phone.querySelector('.ph-screen').classList.toggle('ph-home',tab==='home');phone.querySelector('#ph-time').textContent=ctx.time;phone.querySelector('#ph-app-title').textContent=phoneTitle(tab);
    if(tab==='wardrobe'){content.scrollTop=0;content.innerHTML=!preview&&api.personalProgression?.renderWardrobe?api.personalProgression.renderWardrobe():'<p class="ph-muted">Wardrobe is available in normal free roam.</p>';return;}
    if(tab==='personal'){content.scrollTop=0;content.innerHTML=!preview&&api.personalProgression?api.personalProgression.render():'<p class="ph-muted">Personal Garage is available in ordinary free roam.</p>';return;}
    content.scrollTop=0;if(tab==='social'){content.innerHTML=social.render();return;}if(tab==='side-missions'&&api.sideMissions){content.innerHTML=preview?'<div class="story-card"><h3>Side Missions</h3><p>Optional missions are available in normal free roam, not isolated story previews.</p></div>':api.sideMissions.render();return;}const html=apps.render(tab,ctx);if(html!==null){content.innerHTML=html;return;}
    if(tab==='mission'&&!enabled){content.innerHTML='<div class="story-card"><h3>Story mode</h3><p>Start or resume Act I from the title menu. Free roam remains open.</p></div>';return;}
    const s=story.state,m=story.mission,stage=story.stage,t=target(),actorName=m?CAST[m.contact].name:'ROC OS',near=stage&&atObjective(player(),t,stage.type==='call'?9:3.6)&&!player().driving;
    const head=m?`<div class="story-kicker">ACT ${m.act} · MISSION ${String(m.id).padStart(2,'0')}</div><h3>${esc(m.title)}</h3>`:'<div class="story-kicker">CAMPAIGN</div><h3>Clear Deed, Clean Slate</h3>';
    const action=(id,label,primary=false,arg='')=>`<button data-action="${id}" data-arg="${esc(arg)}" class="${primary?'primary':''}">${esc(label)}</button>`;
    const loc=m?`<small>Story region: ${esc(m.region)}<br>${esc(t?.site?.label||sites[m.steps[0].site].label)}${canonical?' · Fictional set on mapped geography.':' · Isolated staging preview.'}</small>`:'';
    const balance=canonical&&!preview?actOneBalance(s):null;
    const ledger=balance?.discovered?'<p class="ph-notice">Story cash: '+money(balance.storyCash)+(balance.debt?' · Story debt: '+money(balance.debt):'')+' · Separate from personal wallet.</p>':'';
    if(cut){
      const pages=stage.type==='scene'?ACT_ONE_CINEMATICS[stage.scene]:null,page=pages?.[cinematicPage]??null;
      const next={talk:'talk-next',scene:'scene-next',call:'call-next'}[modal];
      content.innerHTML=cinematicMarkup(m,stage,page,cinematicPage,pages?.length||1,next);
      const interior=indoor()?{...plan(),hidden:api.interior.stats?.()?.hidden||[]}:null;
      const key=s.index+':'+s.step+':'+modal+':'+cinematicPage;
      const advance=(skip=false)=>{if(phone.hidden||story.state.index!==s.index||story.state.step!==s.step||story.stage!==stage)return;
        if(skip&&pages)cinematicPage=pages.length-1;
        act(next);
      };
      if(cinematic.start({stage,page,mission:m,ui:content,key,interior,voiceProgress:s.voiceProgress,onComplete:advance,onSkip:()=>advance(true)}))return;
      phone.classList.remove('roc-cutscene-ui');
    }
    if(modal==='talk'&&stage?.type==='talk'){content.innerHTML=`<div class="story-card"><div class="story-kicker">${esc(m.title)}</div><h3>${esc(stage.text)}</h3><p class="story-dialogue">${stage.lines.map(esc).join('<br><br>')}</p>${action('talk-next','Continue',true)}</div>`;return;}
    if(modal==='scene'&&stage?.type==='scene'){const pages=ACT_ONE_CINEMATICS[stage.scene],page=pages[cinematicPage];content.innerHTML=sceneMarkup(page,cinematicPage,pages.length);return;}
    if(tab==='journal'&&preview){content.innerHTML=`<div class="story-card"><div class="story-kicker">ISOLATED MISSION PLAYTEST</div><h3>${esc(preview.title)}</h3><p>${story.finished?'Prototype complete':'Play the existing prototype'}. Campaign saves and earnings are unchanged.</p></div>`;return;}
    if(tab==='journal'){content.innerHTML=ledger+(api.explorer?.journal()||'')+missionMenu(STORY_CATALOG,s).map(a=>`<div class="story-card"><div class="story-kicker">${esc(a.label)}</div><h3>${esc(a.title)}</h3>`+a.missions.map(m=>`<div class="story-mission locked">${String(m.id).padStart(2,'0')} · ${esc(m.title)} <small>${esc({current:'Available',complete:'Completed',locked:'Locked',staging:'Staging preview',unavailable:'Not built'}[m.status])}</small></div>`).join('')+'</div>').join('');return;}
    if(!m&&preview){content.innerHTML='<div class="story-card"><h3>Mission playtest complete</h3><p>Your campaign progress and earnings are unchanged. Return to title to select another mission.</p></div>';return;}
    if(!m){content.innerHTML=`<div class="story-card"><div class="story-kicker">ACT I COMPLETE</div><h3>Always Double Your 11s</h3><p>All five Act I missions completed. Act II is not yet playable. Free roam and optional activities remain open.</p>${ledger}</div>`;return;}
    if(modal==='restart'){content.innerHTML=`<div class="story-card">${head}<p>Restart this mission from its first objective? Completed missions and earnings remain intact.</p><div class="story-action">${action('yes-restart','Restart mission',true)}${action('no-restart','Cancel')}</div></div>`;return;}
    if(!s.active){content.innerHTML=`<div class="story-card"><div class="story-kicker">INCOMING · ${esc(actorName)}</div>${head}<p>${esc(m.summary)}</p>${loc}${ledger}<div class="story-action">${action('accept','Accept mission',true)}${canonical&&!preview?action('next-route','Route to start'):''}</div></div><small>${preview?'Mission playtest · Progress and rewards are not saved.':'Campaign progress: '+s.index+'/5 Act I missions complete · Free roam stays open.'}</small>`;return;}
    const prog=Math.round(100*s.step/m.steps.length);
    let buttons=action('route','Set GPS route',true)+action('restart','Restart mission');
    if(stage?.type==='drive'&&!player().driving){buttons+=action('loan','Request nearby loan vehicle');buttons+=action('vehicle-route','Find your vehicle');}
    if(stage?.type==='scene'&&near)buttons=action('scene-open','Watch cinematic',true)+buttons;
    if(stage?.type==='call'&&near)buttons=action('answer','Answer message',true)+buttons;
    if(stage?.type==='choice'&&near)buttons=stage.choices.map((c,i)=>action('choose',c,true,i)).join('')+buttons;
    if(s.failed)buttons=action('retry','Retry checkpoint',true)+action('restart','Restart mission');
    content.innerHTML=`<div class="story-card">${head}<p>${esc(m.summary)}</p>${loc}${ledger}<div class="story-progress"><i style="width:${prog}%"></i></div><small>Objective ${s.step+1} of ${m.steps.length}</small></div><div class="story-card"><div class="story-kicker">${s.failed?'CHECKPOINT FAILED':'CURRENT OBJECTIVE'}</div><h3>${esc(stage.text)}</h3>${stage.type==='work'?'<p>'+s.work+' / '+stage.count+' items</p>':stage.type==='fight'?'<p>'+s.work+' / '+stage.count+' scripted opponents cleared. Use unarmed attack (J / controller RT).</p>':''}${stage.limit?'<p>Time remaining: '+clock(stage.limit-s.elapsed)+'</p>':''}${s.failed?'<p>'+esc(s.failed)+'</p>':''}${((stage.type==='call'&&!canonical)||stage.type==='choice')&&near?'<p class="story-dialogue">'+stage.lines.map(esc).join('<br>')+'</p>':''}<div class="story-action">${buttons}</div></div>`;
  }
  function changed(ev){
    if(!ev)return;
    if(ev.kind==='work'){api.saveNow?.();toast('Item '+ev.count+' / '+ev.total,2000);sceneKey='';return;}
    if(ev.kind==='failed'){clearRoute();toast('Checkpoint failed: '+ev.reason+' · K to retry',4500);return;}
    resolved=null;sceneKey='';propKey='';
    if(ev.kind==='completed'){
      if(ev.mission.id===10)mood(false);clearRoute();
      if(preview){say([...(ev.previous?.lines||[]),ev.mission.title.toUpperCase(),'MISSION PLAYTEST COMPLETE','Campaign progress unchanged. Return to title to choose another.'],8);toast('Mission playtest complete · Return to title',4500);announced=true;return;}
      claimCompleted();api.saveNow?.();
      say([ev.mission.title.toUpperCase(),'Mission complete'+(ev.reward?' · '+money(ev.reward)+' earned':''),ev.finished?'Act I complete. Free roam remains open.':'New story invitation. Explore freely or accept the next mission.'],8);
      toast(ev.finished?'ROC BOTTOM · ACT I COMPLETE':'Mission complete · Free roam or K for next mission',4500);announced=true;return;
    }
    if(ev.kind==='accepted'||ev.kind==='restarted'){mood(!canonical&&ev.mission.id===10);if(canonical)api.storyTime?.(ev.mission.day,ev.mission.hour);toast(ev.mission.title+' · Day '+(ev.mission.day||'')+' · Follow the gold marker',3500);}
    if(!preview)api.saveNow?.();
    if(story.stage)route();
  }
  function interact(){
    if(workAction)return true;
    if(!indoor()&&enabled&&!story.stage&&!story.finished&&phone.hidden){const p=nextTarget(),ctx=player(),q=p&&loaded(p.x,p.y)?resolveWalk(p.x,p.y)||p:p;if(q&&!ctx.driving&&canReach(ctx,q,4)&&!ctx.busy){open('mission');return true;}}
    if(!indoor()&&phone.hidden&&(!enabled||!story.stage)&&social.interact(open))return true;
    if(!enabled||phone.hidden===false||!story.stage||story.state.failed)return false;
    const ctx=player(),t=target(),stage=story.stage;
    if(ctx.busy||ctx.driving||!t)return false;
    if(t.interiorEntrance){
      if(!canReach(ctx,t,3.3))return false;
      if(t.physicalEntrance){toast('Walk through the public entrance.');return true;}
      if(!api.interior?.enter(plan(),{x:ctx.x,y:ctx.y,z:ctx.z,heading:ctx.heading}))toast('Stand safely near the marked entrance and try again.');
      return true;
    }
    if(!atObjective(ctx,t,stage.type==='call'?9:3.6))return false;
    if(stage.type==='fight'){toast('Use J, unarmed mouse attack or controller RT against the scripted opponent.');return true;}
    if(canonical&&stage.type==='talk'){open('mission','talk');return true;}
    if(canonical&&stage.type==='call'){open('mission','call');return true;}
    if(stage.type==='scene'){open('mission','scene');return true;}
    if(stage.type==='work'){
      if(!atObjective(ctx,t,2.3)){toast('Step closer to the item.');return true;}
      if(indoor())api.interior.faceWork(t.item?{x:t.item.x,y:-t.item.z}:t);else api.faceWork?.(t);workAction={t:0,target:t,key:sceneKey};keys.clear();return true;
    }
    let ev=story.interact(ctx,t);
    if(!ev)return false;
    if(ev.kind==='phone'||ev.kind==='choice'){open('mission',ev.kind);return true;}
    if(ev.kind==='vehicle'){
      if(!assignVehicle(stage.kind,stage.token||null)){toast('No clear parking space yet. Try again after traffic clears.');return true;}
      ev=story.interact(ctx,t,{vehicleReady:true});
      toast('Assigned vehicle is parked nearby. Enter it with E.',3500);
    }
    if(stage.type==='talk')showLines(stage);
    changed(ev);return true;
  }
  function advanceWork(dt){
    if(!workAction)return false;
    const a=workAction,ctx=player();if(!enabled||story.stage?.type!=='work'||!atObjective(ctx,a.target,2.6)||ctx.busy){workAction=null;return false;}
    a.t+=Math.min(.1,dt||0);
    if(a.t>=1.15){workAction=null;const ev=story.interact(ctx,a.target);changed(ev);}
    return true;
  }
  function workPose(){if(!workAction)return null;const p=Math.min(1,workAction.t/1.15),w=Math.sin(p*Math.PI),t=workAction.target;
    return {workProgress:p,reach:w,pull:w*.35,bend:w*.74,seat:0,step:0,door:0,handle:t.item?V(t.item.x,-t.item.z,t.item.y+.55):V(t.x,t.y,groundAt(t.x,t.y)+.40)};}
  function visuals(dt){
    const ctx=player(),t=target(),stage=story.stage;
    const visible=enabled&&!!stage&&!!t&&loaded(t.x,t.y)&&Math.hypot(ctx.x-t.x,ctx.y-t.y)<160;
    group.visible=visible;if(!visible){if(actor)actor.visible=false;prop.visible=false;if(!indoor()&&enabled&&!stage&&!story.finished){const p=nextTarget();if(p&&loaded(p.x,p.y)&&Math.hypot(ctx.x-p.x,ctx.y-p.y)<120){const q=resolveWalk(p.x,p.y);if(q){group.visible=true;marker.position.copy(V(q.x,q.y,groundAt(q.x,q.y)+.025));}}}return;}
    const h=groundAt(t.x,t.y);marker.position.copy(V(t.x,t.y,h+.025));time+=dt;beam.visible=!indoor();pin.position.y=(indoor()?1.65:2.15)+.12*Math.sin(time*3);
    prop.visible=stage.type==='work'&&!t.interiorEntrance&&!t.physical&&!indoor();
    if(prop.visible){const k=stage.prop+story.state.work;if(propKey!==k){cargo(stage.prop,story.state.work);propKey=k;}prop.position.copy(V(t.x,t.y,h));prop.rotation.y=-t.site.heading;}
    const who=t.interiorEntrance||stage.type==='fight'||(canonical&&stage.type==='call')?null:CAST[stage.actor];if(actor&&(!who||actor!==actorCache.get(stage.actor)))actor.visible=false;
    if(who&&Math.hypot(ctx.x-t.x,ctx.y-t.y)<75){
      const cached = actorCache.get(stage.actor);
      if (cached && !cached.userData.pedRig?.skinned && api.humanoidReady?.()) {
        group.remove(cached);
        cached.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
        actorCache.delete(stage.actor);
      }
      if(!actorCache.has(stage.actor)){const a=makeActor(who.look,stage.actor);a.userData.anim?.setCharacterId?.(stage.actor);a.name='story-actor-'+stage.actor;actorCache.set(stage.actor,a);group.add(a);}
      actor=actorCache.get(stage.actor);const xx=t.x+Math.cos(t.site.heading)*1.9,yy=t.y+Math.sin(t.site.heading)*1.9;const p=t.actor?{x:t.actor.x,y:-t.actor.z}:resolveWalk(xx,yy);
      if(p){actor.visible=true;actor.position.copy(V(p.x,p.y,t.actor?.y??groundAt(p.x,p.y)));const head=Math.atan2(ctx.y-p.y,ctx.x-p.x);actor.rotation.y=head-Math.PI/2;actor.userData.anim?.update(dt,{speed:0,heading:head,grounded:true,vz:0,talking:Math.hypot(ctx.x-p.x,ctx.y-p.y)<3});}
      else actor.visible=false;
    }else if(actor)actor.visible=false;
  }
  // A small authored encounter uses the game's existing unarmed input and
  // character clips. It never targets ordinary pedestrians or real locations.
  function disposeOpponent(o){if(o?.model){root.remove(o.model);o.model.traverse(n=>n.skeleton?.dispose());}}
  function hideEncounter(){disposeOpponent(enemy);disposeOpponent(retreat);enemy=retreat=null;encounterKey='';fightDelay=0;}
  function openGround(x,y){return loaded(x,y)&&api.fightWalkable?.(x,y)!==false;}
  function updateEncounter(dt){
    const q=story.stage,t=target(),ctx=player(),key=story.state.index+':'+story.state.step;
    if(retreat){const r=retreat;r.age+=dt;const step=Math.min(.18,dt*4);for(const turn of [0,.45,-.45,.9,-.9]){const a=r.heading+turn,nx=r.x+Math.cos(a)*step,ny=r.y+Math.sin(a)*step;if(openGround(nx,ny)){r.x=nx;r.y=ny;r.heading=a;break;}}r.z=groundAt(r.x,r.y);r.model.position.copy(V(r.x,r.y,r.z));r.model.rotation.y=r.heading-Math.PI/2;r.model.userData.anim?.update(dt,{speed:4,run:1,heading:r.heading,grounded:true,vz:0});if(r.age>1.5){disposeOpponent(r);retreat=null;}}
    if(!enabled||q?.type!=='fight'||!t||!loaded(t.x,t.y)||!canReach(ctx,t,18)||ctx.driving||story.state.failed){disposeOpponent(enemy);enemy=null;encounterKey='';fightDelay=0;return;}
    if(key!==encounterKey){disposeOpponent(enemy);enemy=null;encounterKey=key;fightDelay=0;enemyAttack=1;}
    if(story.state.work>=q.count){fightDelay+=dt;if(!retreat&&fightDelay>=1.2){toast('The rivals back away. Scene cleared.',2600);changed(story.finishFight(ctx,t));}return;}
    if(retreat)return;
    if(!enemy){let p=null;for(const radius of [2.6,3.5,1.8]){for(let i=0;i<12;i++){const a=t.site.heading+i*Math.PI/6,x=t.x+Math.cos(a)*radius,y=t.y+Math.sin(a)*radius;if(openGround(x,y)&&Math.hypot(x-ctx.x,y-ctx.y)>1.4){p={x,y};break;}}if(p)break;}
      if(!p)return;
      const model=makeActor((CAST[q.actor]?.look||28)+story.state.work,q.actor==='rival'?'rival':null);model.name='story-scripted-opponent';root.add(model);enemy={...p,z:groundAt(p.x,p.y),model,heading:0,id:'rival:'+key+':'+story.state.work,ringoHold:0,ringoStun:0};enemyAttack=1.2;
    }
    const e=enemy,dx=ctx.x-e.x,dy=ctx.y-e.y,d=Math.hypot(dx,dy);e.heading=Math.atan2(dy,dx);let speed=0;
    const distracted=e.ringoHold>0||e.ringoStun>0;e.ringoHold=Math.max(0,e.ringoHold-dt);e.ringoStun=Math.max(0,e.ringoStun-dt);
    if(!distracted&&d>1.05&&d<9){const step=Math.min(d-1.05,dt*1.55),nx=e.x+dx/d*step,ny=e.y+dy/d*step;if(openGround(nx,ny)&&Math.hypot(nx-t.x,ny-t.y)<12){e.x=nx;e.y=ny;speed=step/Math.max(.001,dt);}}
    e.z=groundAt(e.x,e.y);e.model.position.copy(V(e.x,e.y,e.z));e.model.rotation.y=e.heading-Math.PI/2;e.model.userData.anim?.update(dt,{speed,heading:e.heading,grounded:true,vz:0});
    enemyAttack-=dt;if(!distracted&&d<1.55&&enemyAttack<=0){enemyAttack=2.1;e.model.userData.anim?.play?.('Punch_Jab',.45);api.encounterHurt?.(5);}
  }
  function activeFight(){const ctx=player(),t=target();return enabled&&story.stage?.type==='fight'&&!!t&&canReach(ctx,t,18);}
  function companionTarget(){
    const e=enemy,ctx=player();if(!e||!activeFight()||ctx.driving||story.state.failed||story.stage?.actor!=='rival')return null;
    const head=e.model.getObjectByName('Head'),face=head?.getWorldPosition?.(new THREE.Vector3()),faceZ=Number.isFinite(face?.y)&&face.y-e.z>1.2&&face.y-e.z<2.1?face.y:e.z+1.62;
    return {id:e.id,kind:'scripted-rival',adult:true,x:e.x,y:e.y,z:e.z,faceZ,stunned:e.ringoStun};
  }
  function holdForRingo(id){if(companionTarget()?.id!==id)return false;enemy.ringoHold=Math.max(enemy.ringoHold,.85);enemyAttack=Math.max(enemyAttack,1.2);return true;}
  function stunRival(id){
    if(companionTarget()?.id!==id)return false;
    enemy.ringoStun=2.4;enemyAttack=Math.max(enemyAttack,2.8);
    const clips=enemy.model.userData.pedRig?.clips||{};enemy.model.userData.anim?.play?.(clips.Hit_Head?'Hit_Head':'Hit_Chest',.65);
    return true; // no enemy damage, reward, mission step or knockout here
  }
  function attack(){
    if(!activeFight())return false;
    const ctx=player(),e=enemy;if(!e||ctx.driving)return true;
    const dx=e.x-ctx.x,dy=e.y-ctx.y,d=Math.hypot(dx,dy);if(d>1.8||d<.01||(dx*Math.cos(ctx.heading)+dy*Math.sin(ctx.heading))/d<.25)return true;
    const ev=story.strikeFight(ctx,e,target());if(!ev)return true;
    e.model.userData.anim?.play?.('Hit_Chest',.35);api.encounterHit?.();enemyAttack=Math.max(enemyAttack,.85);
    if(ev.kind==='fight-hit'){toast('Opponent staggered.',900);return true;}
    enemy=null;retreat={...e,heading:Math.atan2(e.y-ctx.y,e.x-ctx.x),age:0};fightDelay=0;toast('Opponent retreats · '+ev.count+'/'+ev.total,1800);return true;
  }
  function tick(dt){
    if(!indoor())social.tick(dt);
    if(!preview)claimCompletedOnce();
    if(!enabled||!isPlaying()){drivingDialogue.stop();group.visible=false;hideEncounter();return;}
    const inReturn=canonical&&story.mission?.id===3&&story.state.step===7&&story.state.active&&!story.state.failed&&player().driving&&phone.hidden;
    if(!inReturn)drivingDialogue.stop();
    else if(!drivingDialogue.active){const pending=driveCues().slice(story.state.voiceProgress?.drive??0);if(pending.length)drivingDialogue.start(pending);}
    drivingDialogue.tick(dt,!inReturn);
    if(!announced&&player().ready){announced=true;mood(!canonical&&story.state.active&&story.mission?.id===10);toast(story.finished?'Act I complete · K opens the journal':story.stage?'Story resumed · K opens the phone':preview?'Isolated preview ready · K opens your phone':'Story invitation · K opens your phone',4000);if(story.stage)route();else if(!story.finished)open('mission');}
    if(story.stage&&!story.state.failed){
      const t=target();if(!!t?.physical!==physicalWasInside){physicalWasInside=!!t?.physical;route();}if(t?.interiorEntrance){if(!t.physicalEntrance&&phone.hidden&&!cinematic.active&&!workAction)api.interior?.walkEntrance?.(plan(),t,player());}else{const ev=story.tick(player(),dt,t);changed(ev);}
      lastSave+=dt;if(lastSave>3&&story.state.startedDrive){lastSave=0;story.save();}
    }
    visuals(dt);updateEncounter(dt);
  }
  function enable(value,quiet=false){enabled=!!value;announced=quiet;if(!enabled){drivingDialogue.stop();workAction=null;close();clearRoute();group.visible=false;mood(false);hideEncounter();}else if(!quiet&&player().ready&&!story.stage&&!story.finished){announced=true;open('mission');}else if(story.stage)route();}
  function transitOffer(){
    if(!enabled||!canonical||!isPlaying()||!phone.hidden||cinematic.active||workAction||indoor())return null;
    const voicePending=story.mission?.id===3&&story.state.step===7&&((story.state.voiceProgress?.drive??0)<driveCues().length||drivingDialogue.active);
    return storyTransitOffer(story,player(),target(),{pendingCues:voicePending});
  }
  function hud(){
    if(indoor()&&(!enabled||!plan()||plan()?.id!==api.interior.id))return 'Return to the entrance · <kbd>E</kbd> exit';
    if(!enabled)return social.hud();
    if(inlineCaption)return esc(inlineCaption);
    if(story.finished)return preview?'Mission playtest complete · Return to title':'Act I complete · <kbd>K</kbd> Journal';
    if(workAction)return 'Handling item… '+Math.min(100,Math.round(workAction.t/1.15*100))+'%';
    if(!story.stage)return 'Next story mission available · <kbd>K</kbd> Phone (free roam open)';
    if(story.state.failed)return 'Checkpoint failed · <kbd>K</kbd> Retry';
    const q=story.stage,t=target(),ctx=player(),near=canReach(ctx,t,q.type==='call'?9:3.6)&&!ctx.driving;
    return '<b>'+esc(story.mission.title)+'</b> · '+(t?.interiorEntrance?'Enter '+esc(plan()?.layout.label||'mission room'):esc(q.text))+(q.type==='work'?' ('+story.state.work+'/'+q.count+')':'')+(q.limit?' · '+clock(q.limit-story.state.elapsed):'')+(q.type==='fight'?' · '+story.state.work+'/'+q.count+' cleared · Unarmed attack (J)':near&&q.type!=='drive'?' · <kbd>E</kbd> '+(t?.physicalEntrance?'walk through the entrance':t?.interiorEntrance?'enter (or walk through)':'interact'):'')+(q.type==='drive'&&!ctx.driving?' · Drive to marker (vehicle shown cyan on map)':q.type==='drive'&&story.state.vehicle&&ctx.kind!==story.state.vehicle?' · Required: '+esc(story.state.vehicle):'');
  }
  function drawMap(g,toScreen){social.drawMap(g,toScreen);if(!enabled||story.state.failed||story.finished||indoor())return;const t=story.stage?target():nextTarget();if(!t)return;const [x,y]=toScreen([t.x,t.y]);g.save();g.beginPath();g.moveTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);g.lineTo(x-7,y);g.closePath();g.fillStyle='#f2c46d';g.strokeStyle='#322710';g.lineWidth=2;g.fill();g.stroke();g.restore();}
  return {story,cinematic,get inlineVoice(){return drivingDialogue.debug;},enable,tick,interact,hud,transitOffer,drawMap,open,close,route,target,advanceWork,workPose,attack,holdForRingo,stunRival,get companionTarget(){return companionTarget();},setInteriorRoot,get interiorPlan(){return plan();}, get fighting(){return activeFight();}, get companion(){const m=story.mission,s=story.state;return enabled&&canonical&&s.active&&m?.id>=2&&!(m.id===2&&s.step<1)?'nico':null;}, get encounter(){return enemy?{x:enemy.x,y:enemy.y,z:enemy.z}:null;},get working(){return !!workAction;},get enabled(){return enabled;},get phoneOpen(){return !phone.hidden;},get phone(){return phone;},save:()=>{if(enabled)story.save();}};
}
