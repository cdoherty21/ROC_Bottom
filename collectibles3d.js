// A small, streamed layer of fictional discovery props, independent of Story.
// All positions are game-only, outdoors and collision checked before display.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {Explorer,EXPLORER_ITEMS,EXPLORER_GEAR,eligibleExplorerPlayer,nearestExplorerMarker,resolveExplorerMarker,arcadePattern} from './collectibles_core.js?v=5abae64f22';
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS={postcard:0xffd789,photo:0xe3c9a0,recipe:0xe78982,transit:0x8ac5dc,joke:0xe8ad5d,arcade:0xbb9aeb,cosmetic:0x8dcbb9,gear:0xa2d780};
const button=(name,id,label)=>'<button type="button" data-action="explorer-'+name+'" data-arg="'+E(id)+'">'+E(label)+'</button>';
const symbols=['●','▲','■','◆'];
export function createExplorer(api){
 const state=new Explorer(api.store),group=new THREE.Group();group.name='roc-explorer-discoveries';api.root.add(group);
 const ringGeo=new THREE.TorusGeometry(.26,.018,5,20),plateGeo=new THREE.BoxGeometry(.31,.22,.035);
 // Shared geometry/materials; no shadows, physics bodies, or per-frame allocation.
 const materials=Object.fromEntries(Object.entries(COLORS).map(([k,c])=>[k,new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.25,roughness:.5})]));
 const pool=Array.from({length:16},()=>{const holder=new THREE.Group(),mesh=new THREE.Mesh(plateGeo,materials.postcard),ring=new THREE.Mesh(ringGeo,materials.postcard);ring.rotation.x=Math.PI/2;ring.position.y=-.20;
  holder.add(mesh,ring);holder.visible=false;group.add(holder);return {holder,mesh,ring};});
 const resolved=new Map(),attempted=new Map();
 let active=[],elapsed=0,refresh=1,pendingPhoto=null,hint=null,puzzle=null,notice='',focusSet='';
 function enabled(){return api.enabled?.()!==false;}
 function hide(){active=[];for(const v of pool)v.holder.visible=false;}
 function update(dt){
  elapsed+=Math.max(0,Math.min(.25,Number(dt)||0));refresh+=Math.max(0,Number(dt)||0);const p=api.player();
  if(!enabled()||!p.ready){hide();return;}
  if(refresh>=.45){
   refresh=0;state.sync();
   // A narrow ring of candidates is resolved against the actual walking mesh.
   // Unloaded and invalid sites remain invisible, not teleported or forced.
   const nearby=EXPLORER_ITEMS.filter(v=>!state.has(v.id)&&Math.hypot(v.x-p.x,v.y-p.y)<65)
      .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,pool.length);
   active=[];let budget=2;
   for(const item of nearby){let marker=resolved.get(item.id);
    if(marker&&(!api.loaded(marker.x,marker.y)||!api.walkable(marker.x,marker.y)||api.surface(marker.x,marker.y)==='vehicle')){resolved.delete(item.id);marker=null;}
    if(!marker&&budget>0&&api.loaded(item.x,item.y)&&elapsed-(attempted.get(item.id)??-99)>=4){budget--;attempted.set(item.id,elapsed);marker=resolveExplorerMarker(item,api);if(marker)resolved.set(item.id,marker);}
    if(marker)active.push(marker);
   }
  }
  for(let i=0;i<pool.length;i++){const q=pool[i],m=active[i];q.holder.visible=!!m;if(!m)continue;
   q.mesh.material=q.ring.material=materials[m.set];q.holder.position.set(m.x,m.z+.55+Math.sin(elapsed*2+m.x)*.045,-m.y);q.mesh.rotation.y=elapsed*.7+i;}
 }
 function nearest(){if(!enabled()||pendingPhoto)return null;return nearestExplorerMarker(api.player(),active.filter(m=>Math.hypot(m.x-api.player().x,m.y-api.player().y)<3&&api.loaded(m.x,m.y)&&api.walkable(m.x,m.y)&&!state.has(m.id)));}
 function success(m){api.sound?.();api.toast('Discovered: '+m.label+' · ROC Explorer journal',3200);active=active.filter(v=>v.id!==m.id);refresh=1;}
 async function photo(m){
  pendingPhoto=m.id;try{const image=await api.capture?.();
   if(!enabled()||pendingPhoto!==m.id||!nearestExplorerMarker(api.player(),[m]))return;
   if(state.collect(m.id,image))success(m);else api.toast('Could not capture this frame. Try again.',2600);
  }catch{api.toast('Photo unavailable. Try again.',2600)}finally{pendingPhoto=null;}
 }
 function interact(){
  const m=nearest();if(!m)return false;
  if(m.set==='photo'){void photo(m);return true;}
  if(state.collect(m.id))success(m);else api.toast('Discovery not saved. Check local storage and try again.',2500);
  return true;
 }
 function hud(){const m=nearest();return m?'<kbd>E</kbd> '+(m.set==='photo'?'Capture photo':'Discover')+' · '+E(m.label):'';}
 function drawMap(g,toScreen){if(!enabled())return;const p=api.player();for(const m of active){
   if(state.has(m.id)||Math.hypot(m.x-p.x,m.y-p.y)>30)continue;
   const [x,y]=toScreen([m.x,m.y]);g.fillStyle='#e7ca8c';g.beginPath();g.moveTo(x,y-4);g.lineTo(x+4,y);g.lineTo(x,y+4);g.lineTo(x-4,y);g.closePath();g.fill();
  }}
 function action(name,id){
  if(!name?.startsWith('explorer-')||!enabled())return false;
  state.sync();notice='';const m=EXPLORER_ITEMS.find(v=>v.id===id);if(m)focusSet=m.set;
  if(name==='explorer-hint'){focusSet=id;hint=state.grouped().find(v=>v.id===id)?.items.find(v=>!state.has(v.id))||null;return true;}
  if(name==='explorer-redeem'&&m&&state.has(id)&&!state.state.used.includes(id)){
   if(m.paint){const r=api.paintUnlock?.(m.paint);if(r===true||r?.ok){if(state.consume(id))notice='Paint unlocked in Personal Garage.';else notice='Paint unlock saved; journal receipt unavailable.';}else notice='Paint redemption is currently unavailable.';}
   else if(m.effect){if(!api.canUseGear?.(m.effect)){notice='Recovery gear does not help right now. For a vehicle voucher, stop near your vehicle.';}
    else if(state.consume(id)){api.useGear?.(m.effect);notice='Recovery voucher used.';api.sound?.();}
    else notice='Voucher could not be saved. Nothing spent.';}
   return true;
  }
  if(name==='explorer-arcade'&&m?.set==='arcade'&&state.has(id)){
   puzzle={id,pattern:arcadePattern(id),phase:'preview',step:0};return true;
  }
  if(name==='explorer-arcade-start'&&puzzle?.id===id&&puzzle.phase==='preview'){puzzle.phase='play';return true;}
  if(name==='explorer-arcade-key'&&puzzle?.phase==='play'){
   const key=Number(id);if(key!==puzzle.pattern[puzzle.step]){puzzle.phase='miss';return true;}
   if(++puzzle.step===puzzle.pattern.length){puzzle.phase='win';state.clearArcade(puzzle.id);}return true;
  }
  if(name==='explorer-arcade-close'){puzzle=null;return true;}return true;
 }
 function arcadeHtml(){
  if(!puzzle)return '';
  const title=EXPLORER_ITEMS.find(i=>i.id===puzzle.id)?.label||'Pocket Arcade';
  const head='<div class="story-card"><div class="story-kicker">ROC POCKET ARCADE</div><h3>'+E(title)+'</h3>';
  const back=button('arcade-close','', 'Close');
  if(puzzle.phase==='preview')return head+'<p>Memorize this pattern:</p><p style="font-size:24px;letter-spacing:6px">'+puzzle.pattern.map(n=>symbols[n]).join('')+'</p><div class="ph-actions">'+button('arcade-start',puzzle.id,'Ready')+back+'</div></div>';
  if(puzzle.phase==='play')return head+'<p>Repeat the pattern · '+puzzle.step+'/'+puzzle.pattern.length+'</p><div class="ph-actions">'+symbols.map((s,i)=>button('arcade-key',String(i),s)).join('')+'</div>'+back+'</div>';
  return head+'<p>'+(puzzle.phase==='win'?'Pattern complete! Cartridge cleared.':'Missed that pattern. Try again.')+'</p><div class="ph-actions">'+button('arcade',puzzle.id,'Replay')+back+'</div></div>';
 }
 function journal(){
  if(!enabled())return '';state.sync();const s=state.state;
  const status='<div class="story-card"><div class="story-kicker">FREE ROAM · ROC EXPLORER</div><h3>'+s.found.length+' / '+EXPLORER_ITEMS.length+' discoveries</h3><p>Explore fictional discovery props on public-facing mapped paths. Collect them on foot, even after the last story mission.</p><div class="story-progress"><i style="width:'+Math.round(100*s.found.length/EXPLORER_ITEMS.length)+'%"></i></div>'+
   (notice?'<p class="ph-notice">'+E(notice)+'</p>':'')+(hint?'<p class="ph-notice">Next hint: '+E(hint.area)+' · '+E(hint.street)+'</p>':'')+'</div>';
  const sets=state.grouped().map(q=>'<div class="story-card"><details'+(focusSet===q.id?' open':'')+'><summary><strong>'+E(q.label)+'</strong> · '+q.found.length+'/'+q.total+(q.found.length===q.total?' ✓':'')+'</summary>'+
   q.found.map(i=>'<div class="story-mission done"><strong>'+E(i.label)+'</strong><br><small>'+E(i.area)+'</small>'+
    (s.photos[i.id]?'<img alt="In-game film memory" width="160" height="100" style="max-width:100%;object-fit:cover" src="'+E(s.photos[i.id])+'">':'')+
    (i.effect?'<p>'+E(EXPLORER_GEAR[i.effect])+(s.used.includes(i.id)?' · Used':' '+button('redeem',i.id,'Use voucher'))+'</p>':'')+
    (i.paint?'<p>'+(s.used.includes(i.id)?'Paint unlocked':api.paintUnlock?button('redeem',i.id,'Redeem paint'):'Paint swatch saved')+'</p>':'')+
    (i.set==='arcade'?'<p>'+(s.arcade.includes(i.id)?'Cleared · ':'')+button('arcade',i.id,'Play cartridge')+'</p>':'')+'</div>').join('')+
   (!q.found.length?'<p class="ph-muted">Nothing found yet.</p>':'')+'</details>'+
   (q.found.length<q.total?button('hint',q.id,'Show a district hint'):'<p class="ph-muted">Collection complete · journal badge earned.</p>')+'</div>').join('');
  return status+arcadeHtml()+sets+'<div class="story-card"><details><summary>District progress</summary>'+state.districtCounts().map(q=>'<p>'+E(q.district)+': '+q.found+'/'+q.total+'</p>').join('')+'</details></div>';
 }
 return {state,update,interact,hud,drawMap,journal,action};
}
// Capture only the user's rendered game frame. If the WebGL buffer is blank or
// inaccessible, leave the pickup unclaimed rather than inventing a photograph.
export function captureExplorerPhoto(canvas){
 return new Promise(resolve=>{
  if(!canvas||typeof requestAnimationFrame!=='function'){resolve(null);return;}
  requestAnimationFrame(()=>{try{const c=document.createElement('canvas');c.width=160;c.height=100;const g=c.getContext('2d',{willReadFrequently:true});
   if(!g){resolve(null);return;}g.drawImage(canvas,0,0,c.width,c.height);const pixels=g.getImageData(0,0,c.width,c.height).data;let min=255,max=0,visible=0;
   for(let i=0;i<pixels.length;i+=64){const a=pixels[i+3],v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;if(a>0){visible++;min=Math.min(min,v);max=Math.max(max,v);}}
   resolve(visible>20&&max-min>8?c.toDataURL('image/jpeg',.65):null);
  }catch{resolve(null);}});
 });
}
