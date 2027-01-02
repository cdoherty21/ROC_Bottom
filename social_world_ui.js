// Existing mapped walk targets and phone/card style. Fictional encounters only.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {SocialWorld,SOCIAL_CONTACTS,socialAvailable} from './social_world.js?v=5abae64f22';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,id='',primary=false)=>'<button data-action="social-'+action+'" data-arg="'+esc(id)+'"'+(primary?' class="primary"':'')+'>'+esc(label)+'</button>';
export function createSocialLayer(api){
  const {root,store,sites,player,loaded,resolveWalk,groundAt,gps,makeActor,say,toast,context}=api;
  const state=new SocialWorld(api.preview?null:store,sites);
  const group=new THREE.Group();group.name='optional-social-encounters';root.add(group);group.visible=false;
  const marker=new THREE.Mesh(new THREE.RingGeometry(.50,.78,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x62d3ba,side:THREE.DoubleSide,transparent:true,opacity:.90,depthWrite:false}));
  group.add(marker);let actor=null,actorKey='',selected=null,clearPoint=null,lastKey='',near=false,resolveAt=0,elapsed=0,actorCache=new Map();
  const coords=(e)=>e&&sites[e.site]?.walk;
  const label=e=>SOCIAL_CONTACTS[e.contact]?.name||e.name;
  const ctx=()=>({...context(),preview:!!api.preview});
  function reachable(e){
    const at=coords(e);if(!at||!loaded(...at))return null;
    const p=resolveWalk(...at);if(!p)return null;
    const z=groundAt(p.x,p.y);return Number.isFinite(z)?{...p,z}:null;
  }
  function chooseCandidate(){
    const c=ctx(),p=player();const active=state.active;if(c.blocked||c.preview||!p.ready)return null;
    if(active&&socialAvailable(active,c))return active;
    return state.list(c).map(e=>({e,d:Math.hypot(p.x-coords(e)[0],p.y-coords(e)[1])})).filter(v=>v.d<=90).sort((a,b)=>a.d-b.d)[0]?.e||null;
  }
  function refresh(){
    const e=chooseCandidate(),p=player();selected=e;
    if(!e||!coords(e)||Math.hypot(p.x-coords(e)[0],p.y-coords(e)[1])>100){clearPoint=null;near=false;group.visible=false;return;}
    const cached=lastKey===e.id&&clearPoint&&loaded(clearPoint.x,clearPoint.y)&&elapsed<resolveAt;const t=cached?clearPoint:reachable(e);if(!cached){lastKey=e.id;resolveAt=elapsed+1;}if(!t){clearPoint=null;near=false;group.visible=false;return;}
    clearPoint=t;near=!p.driving&&!p.busy&&Math.hypot(p.x-t.x,p.y-t.y)<=3&&Math.abs((p.z??t.z)-t.z)<2;
    group.visible=true;marker.position.set(t.x,t.z+.04,-t.y);
    const contact=SOCIAL_CONTACTS[e.contact],key=e.id;
    if(actorKey!==key||!actor){
      if(actor){group.remove(actor);actor=null;}
      actorKey=key;if(!actorCache.has(key))actorCache.set(key,makeActor(contact?.look??e.look,e.contact||'customer'));actor=actorCache.get(key);
      if(actor)group.add(actor);
    }
    if(actor){actor.position.set(t.x,t.z,-t.y);actor.rotation.y=Math.atan2(p.y-t.y,p.x-t.x)-Math.PI/2;actor.visible=true;}
  }
  function tick(dt){
    elapsed+=Math.min(.25,Math.max(0,dt||0));const p=player(),c=ctx();state.tick(dt,p,c,id=>{const a=sites[id]?.walk;return !!a&&loaded(...a)&&!!resolveWalk(...a);});
    refresh();
    if(group.visible&&actor){const a=clearPoint;actor.userData.anim?.update(dt,{speed:0,heading:Math.atan2(p.y-a.y,p.x-a.x),grounded:true,vz:0,talking:near});}
  }
  function interact(open){
    refresh();if(near&&selected){open('social');return true;}return false;
  }
  function render(){
    const c=ctx();
    if(c.preview)return '<div class="story-card">Social encounters are unavailable inside isolated story previews.</div>';
    const active=state.active&&socialAvailable(state.active,c)?state.active:null;
    const list=state.list(c);
    const card=e=>{
      const isActive=active?.id===e.id,location=sites[e.site]?.label||'Public meeting point';
      const canTalk=isActive&&selected?.id===e.id&&near;
      const controls=isActive?(canTalk?e.lines.map(s=>'<p class="story-dialogue">'+esc(s)+'</p>').join('')+'<div class="story-action">'+e.choices.map((x,i)=>button('choose',x[0],e.id+':'+i,true)).join('')+'</div>':
        '<p>Walk up to the teal marker and interact.</p><div class="story-action">'+button('route','Set GPS route',e.id,true)+'</div>')+'<div class="story-action">'+button('later','Later',e.id)+button('decline','Decline',e.id)+'</div>':
        '<div class="story-action">'+(!active?button('accept','Accept',e.id,true):'')+button('decline','Decline',e.id)+'</div>';
      const history=state.state.history[e.id]?.count||0;const mood=e.contact&&state.relation(e.contact)==='Close'?'Good to see you again. ':' ';
      return '<div class="story-card"><div class="story-kicker">'+esc(isActive?'ACCEPTED · '+label(e):label(e))+'</div><h3>'+esc(e.title)+'</h3><p>'+esc(mood+e.invite)+'</p><small>'+esc(location)+(sites[e.site]?.provisional?' · Public staging point':'')+(e.contact?' · '+esc(state.relation(e.contact)):'')+(history?' · Visits: '+history:'')+'</small>'+controls+'</div>';
    };
    const friends=Object.keys(SOCIAL_CONTACTS).filter(id=>list.some(e=>e.contact===id)||state.state.trust[id]>0).filter(id=>socialAvailable({contact:id,visit:id==='cal'||id==='noa'},c));
    return '<h2 class="ph-h1">Social</h2><p class="ph-muted">Meet people in free roam. No deadlines; accepting does not change story progress.</p>'+(list.length?list.map(card).join(''):'<div class="story-card">Nothing nearby yet. Explore the city at different times and in different seasons.</div>')+(friends.length?'<h3>Relationships</h3>'+friends.map(id=>'<div class="story-card">'+esc(SOCIAL_CONTACTS[id].name)+' · '+esc(state.relation(id))+'</div>').join(''):'');
  }
  function act(name,arg,close){
    const c=ctx();
    if(name==='social-accept'){state.accept(arg,c);refresh();return true;}
    if(name==='social-later'){state.later();refresh();return true;}
    if(name==='social-decline'){state.decline(arg);refresh();return true;}
    if(name==='social-route'){
      const e=state.active;if(e?.id===arg&&socialAvailable(e,c)){const s=sites[e.site];close();gps?.navigate?.(s.road,s.label);}
      return true;
    }
    if(name==='social-choose'){
      const [id,index]=String(arg).split(':');refresh();
      const r=state.complete(id,Number(index),c,selected?.id===id&&near);
      if(r){close();say([r.line],5);toast('Visit complete'+(r.relationship?' · '+r.relationship:''),2500);refresh();}
      return true;
    }
    return false;
  }
  function hud(){return near&&selected?'<b>'+esc(selected.title)+'</b> · <kbd>E</kbd> meet':null;}
  function drawMap(g,toScreen){const e=state.active,p=coords(e);if(!e||!p||ctx().blocked||ctx().preview)return;const [x,y]=toScreen(p);g.save();g.fillStyle='#62d3ba';g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fill();g.restore();}
  return {state,tick,interact,render,act,hud,drawMap};
}
