import * as THREE from '/vendor/three.module.min.js';
const $=id=>document.getElementById(id);
let data={buildings:[],images:[],references:[],chunks:[]}, refLimit=48, loadId=0, previewId=0;
let editorBuilding=null,editorGeometry=null,editorRows=[],editorOverlay=null,editorVersion=0,editorRequest=0,editorBusy=false,editorJob=false,down=null;
let scene,renderer,camera,group,center=new THREE.Vector3(),distance=50,theta=.8,phi=.95,drag=null;
const canvas=$('viewer'), loader=new THREE.TextureLoader();
const query=new URLSearchParams(location.search);
$('all-downtown').checked=query.get('scope')==='downtown';
async function json(url,options){
  const r=await fetch(url,options),d=await r.json();
  if(!r.ok)throw Error(d.error||'Request failed (HTTP '+r.status+')');
  return d;
}
function tab(name){
  for(const key of ['models','images','develop','audit']){
    $(key).hidden=key!==name;$('tab-'+key).setAttribute('aria-pressed',String(key===name));
  }
  if(name==='models'&&renderer)render();
  if(name==='audit')pollAudit();
  if(name==='develop'){previewDevelop();pollDevelop();loadDrafts();}
}
for(const name of ['models','images','develop','audit'])$('tab-'+name).onclick=()=>tab(name);
function label(b){return b.name||Object.values(b.address||{}).join(' ')||b.id}
function buildingList(){
  const q=$('search').value.toLowerCase(),rows=data.buildings.filter(b=>(label(b)+' '+b.id+' '+Object.values(b.address||{}).join(' ')).toLowerCase().includes(q));
  $('building-list').replaceChildren(...rows.map(b=>new Option(label(b)+' · '+b.id,b.id)));
  $('building-count').textContent=rows.length+' catalog records · appearance not automatically verified';
}
function tile(title,detail,link,image){
  const div=document.createElement('article');div.className='tile';
  if(image){const img=document.createElement('img');img.loading='lazy';img.src=image;img.alt=title;div.append(img);}
  const h=document.createElement('p');h.textContent=title;div.append(h);
  const p=document.createElement('small');p.textContent=detail;div.append(p);
  if(link){const row=document.createElement('p'),a=document.createElement('a');a.href=link;a.target='_blank';a.rel='noopener noreferrer';a.textContent=image?'Open image':'Open source photo';row.append(a);div.append(row);}
  return div;
}
function gallery(){
  const kind=$('image-kind').value,items=data.images.filter(i=>!kind||i.kind===kind);
  const street=data.images.filter(i=>i.kind==='Mapillary source photo').length,aerial=data.images.filter(i=>i.kind==='Aerial photo').length;
  $('image-count').textContent=items.length+' displayed · '+street+' saved Mapillary street photos · '+aerial+' NYS aerial photos';
  $('image-gallery').replaceChildren(...items.map(i=>tile(i.name,i.kind+' · '+(i.bytes/1024).toFixed(0)+' KiB · '+i.credit+(i.current===false?' · older snapshot':''),i.url,i.url)));
}
function refs(){
  const q=$('ref-search').value.trim().toLowerCase(),rows=data.references.filter(r=>(r.id+' '+r.buildings.join(' ')).toLowerCase().includes(q));
  $('ref-count').textContent=rows.length+' unique reference IDs · '+rows.filter(r=>r.downloaded).length+' saved locally';
  $('ref-gallery').replaceChildren(...rows.slice(0,refLimit).map(r=>tile('Mapillary '+r.id,(r.downloaded?'Saved locally':'Reference only')+' · '+(r.captured_at?new Date(r.captured_at).toLocaleDateString():'Capture date unavailable')+' · '+r.buildings.join(', '),r.url)));
  $('more-refs').hidden=rows.length<=refLimit;
}
function clearModel(){
  previewId++;editorReset();
  if(!group)return;
  for(const mesh of [...group.children]){mesh.geometry?.dispose();const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];for(const mat of mats){mat?.map?.dispose();mat?.dispose();}group.remove(mesh);}
  if(renderer)render();
}
async function refresh(){
  const id=++loadId;window.rocButtonBusy?.($('refresh'),'Refreshing inventory…',true);clearModel();
  $('inventory-status').textContent='Reading saved data…';
  $('model-title').textContent='Select a building';
  try{
    const result=await json('/api/studio/inventory?scope='+($('all-downtown').checked?'downtown':'spawn'));
    if(id!==loadId)return;data=result;
    $('inventory-status').textContent=(data.area_name||'Active area')+' · '+data.buildings.length+' buildings · '+data.images.length+' saved images · '+data.references.length+' Mapillary reference IDs'+(data.snapshot!==data.active_snapshot?' · catalog not aligned with active world':'');
    $('chunk-list').replaceChildren(...data.chunks.map(c=>new Option(c,c)));
    $('view-chunk').disabled=!data.chunks.length;
    $('edit-facades').href=data.scope==='spawn'?'/facades?focus=spawn':'/facades';
    buildingList();gallery();refs();
  }catch(e){if(id===loadId)$('inventory-status').textContent='Inventory unavailable: '+e.message;}finally{if(id===loadId){window.rocButtonBusy?.($('refresh'),'',false);$('refresh').disabled=false;}}
}
$('refresh').onclick=refresh;$('all-downtown').onchange=refresh;
$('search').oninput=buildingList;$('image-kind').onchange=gallery;$('ref-search').oninput=()=>{refLimit=48;refs();};$('more-refs').onclick=()=>{refLimit+=48;refs();};
function initViewer(){
  if(renderer)return;
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x111922);
  camera=new THREE.PerspectiveCamera(45,1,.05,10000);
  scene.add(new THREE.HemisphereLight(0xffffff,0x46505b,2.2));
  const sun=new THREE.DirectionalLight(0xfff3df,2);sun.position.set(10,30,15);scene.add(sun);
  group=new THREE.Group();scene.add(group);
  new ResizeObserver(render).observe(canvas);
}
function render(){
  if(!renderer||canvas.clientWidth<1||canvas.clientHeight<1)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  camera.position.set(center.x+distance*Math.sin(phi)*Math.cos(theta),center.y+distance*Math.cos(phi),center.z+distance*Math.sin(phi)*Math.sin(theta));
  camera.lookAt(center);renderer.render(scene,camera);
}
function fit(){
  if(!group?.children.length)return;
  const box=new THREE.Box3().setFromObject(group);if(box.isEmpty())return;
  box.getCenter(center);const size=box.getSize(new THREE.Vector3());distance=Math.max(5,size.length()*1.2);theta=.8;phi=.95;render();
}
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];down=drag.slice();canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag)return;theta-=(e.clientX-drag[0])*.008;phi=Math.max(.1,Math.min(3.05,phi+(e.clientY-drag[1])*.008));drag=[e.clientX,e.clientY];render();});
canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)editorPick(e);drag=null;down=null;});
canvas.addEventListener('pointercancel',()=>{drag=null;down=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(1,Math.min(5000,distance*Math.exp(e.deltaY*.001)));render();},{passive:false});
$('reset-camera').onclick=fit;
function editorCommand(value){
  const s=value.trim().toLowerCase();
  if(/^(undo|reset|restore)( the)?( preview)?[.!]?$/.test(s))return {action:'undo'};
  if(/^(preview|show)( it| draft| texture| on model)?[.!]?$/.test(s))return {action:'preview'};
  if(/^(try another (photo|photograph)|regenerate|retry|find a better photo|improve with another photo)([.!,:; ]|$)/.test(s)){
    const reason=/wrong building/.test(s)?'wrong_building':/blur|sharp|resolution/.test(s)?'blur':/align|perspective/.test(s)?'alignment':/color|colour|light/.test(s)?'color':/obstruction|tree|car|vegetation/.test(s)?'obstruction':/detail|window|door/.test(s)?'details':'alternative';
    return {action:'retry',reason};
  }
  return {action:'unsupported'};
}
function editorSay(who,message){const p=document.createElement('p');p.textContent=who+': '+message;$('editor-chat').append(p);while($('editor-chat').children.length>80)$('editor-chat').firstElementChild.remove();$('editor-chat').scrollTop=$('editor-chat').scrollHeight;}
function editorDraft(){return editorRows.find(x=>x.key===$('editor-draft').value);}
function editorControls(){
  const x=editorDraft(),busy=editorBusy||editorJob,selected=!!editorGeometry&&$('editor-wall').value!=='';
  $('editor-wall').disabled=!editorGeometry||busy;$('editor-draft').disabled=!x||busy;
  $('editor-input').disabled=$('editor-send').disabled=!selected||busy;
  $('editor-preview').disabled=!x||busy;$('editor-undo').disabled=!editorOverlay;
  $('editor-approve').disabled=!x||busy||x.status==='rejected'||x.status==='user-reviewed wall photo'||data.snapshot!==data.active_snapshot;
}
function editorClear(){
  editorVersion++;
  if(editorOverlay){group.remove(editorOverlay);editorOverlay.geometry.dispose();editorOverlay.material.map?.dispose();editorOverlay.material.dispose();editorOverlay=null;render();}
}
function editorReset(){
  editorClear();editorRequest++;editorBuilding=null;editorGeometry=null;editorRows=[];
  $('editor-wall').replaceChildren();$('editor-draft').replaceChildren();
  $('editor-source').hidden=$('editor-texture').hidden=true;
  $('editor-source').removeAttribute('src');$('editor-texture').removeAttribute('src');
  $('editor-info').textContent='Select a building first.';editorControls();
}
function editorShow(){
  editorClear();const x=editorDraft();$('editor-source').hidden=$('editor-texture').hidden=!x;
  if(x){
    $('editor-source').src='/api/studio/source-photo?id='+encodeURIComponent(x.image_id);
    $('editor-texture').src='/api/studio/draft-image?id='+encodeURIComponent(x.key);
    $('editor-info').textContent=x.status+' · '+x.creator+' / Mapillary · '+x.license+' · '+x.dimensions.join(' × ')+' px';
  }else{
    $('editor-source').removeAttribute('src');$('editor-texture').removeAttribute('src');
    $('editor-info').textContent='No saved proposal for this wall. Run Develop area to prepare photo drafts.';
  }
  editorControls();
}
function editorSelect(index){
  if(!editorGeometry||index<0||index>=editorGeometry.walls.length)return;
  $('editor-wall').value=String(index);
  for(const m of group.children)if(Number.isInteger(m.userData.wallIndex)&&m.material.emissive)m.material.emissive.setHex(m.userData.wallIndex===index?0x38421c:0);
  const rows=editorRows.filter(x=>x.wall===index).sort((a,b)=>Number(a.status==='rejected')-Number(b.status==='rejected')||b.score-a.score);
  $('editor-draft').replaceChildren(...rows.map(x=>new Option(x.status+' · '+x.image_id,x.key)));
  editorShow();render();
}
function editorPick(e){
  if(!editorGeometry||!camera||editorBusy||editorJob)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);
  const hit=ray.intersectObjects(group.children.filter(m=>Number.isInteger(m.userData.wallIndex)),false)[0];if(hit)editorSelect(hit.object.userData.wallIndex);
}
async function editorReload(){
  if(!editorBuilding)return;const b=editorBuilding,request=++editorRequest;
  const d=await json('/api/studio/drafts');if(request!==editorRequest||b!==editorBuilding)return;
  editorRows=(d.drafts||[]).filter(x=>x.snapshot===data.snapshot&&x.building===b.id&&x.chunk===b.owner_chunk);
  editorSelect(Number($('editor-wall').value||0));
}
async function editorPreview(){
  const x=editorDraft(),b=editorBuilding,g=editorGeometry;if(!x||!g)return false;
  editorClear();const ticket=editorVersion;$('editor-info').textContent='Loading preview…';
  try{
    if(JSON.stringify(x.wall_geometry)!==JSON.stringify(g.walls[x.wall])||x.base!==g.base||x.top!==g.top)throw Error('Draft geometry no longer matches this building.');
    const texture=await loader.loadAsync('/api/studio/draft-image?id='+encodeURIComponent(x.key));
    if(ticket!==editorVersion||b!==editorBuilding||g!==editorGeometry){texture.dispose();return false;}
    texture.colorSpace=THREE.SRGBColorSpace;
    editorOverlay=new THREE.Mesh(wallGeometry(x.wall_geometry,x.base,x.top),new THREE.MeshStandardMaterial({map:texture,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5}));
    group.add(editorOverlay);render();$('editor-info').textContent='Preview only — not saved to game. Undo or review and approve.';editorControls();return true;
  }catch(e){if(ticket===editorVersion)$('editor-info').textContent='Preview failed: '+e.message;return false;}
}
async function editorMonitor(){
  try{
    const d=await json('/api/studio/reconstruction');
    $('editor-job').textContent=d.state.replaceAll('_',' ')+' · '+d.stage+' · '+(d.created||0)+' new drafts'+(d.warnings?.length?' · '+d.warnings.join('; '):'');
    if(d.state==='running'){setTimeout(editorMonitor,1000);return;}
    editorJob=false;editorControls();
    try{await editorReload();}catch(e){$('editor-info').textContent='Draft refresh failed: '+e.message;}
    editorSay('Studio',d.created?'New proposal ready. Select it and preview before approving.':'No new proposal confirmed. Previous draft history remains saved.');
  }catch(e){$('editor-job').textContent='Connection lost — checking operation: '+e.message;setTimeout(editorMonitor,1500);}
}
$('editor-wall').onchange=()=>editorSelect(Number($('editor-wall').value));
$('editor-draft').onchange=editorShow;$('editor-preview').onclick=editorPreview;$('editor-undo').onclick=editorShow;
$('editor-approve').onclick=async()=>{
  const x=editorDraft(),b=editorBuilding;if(!x||editorBusy||editorJob)return;
  if(!confirm('I checked building identity, wall, alignment, obstructions and permission to use this photograph. Apply to game?'))return;
  editorBusy=true;editorControls();$('editor-info').textContent='Saving approved texture…';
  try{
    await json('/api/studio/reconstruction/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.key,confirmed:true})});
    editorSay('Studio','Approved and saved. Relaunch the game to see it.');editorBusy=false;if(b===editorBuilding)await model();
  }catch(e){$('editor-info').textContent='Approval or refresh failed: '+e.message;}finally{editorBusy=false;editorControls();}
};
$('editor-form').onsubmit=async e=>{
  e.preventDefault();if(editorBusy||editorJob||!editorGeometry)return;
  const text=$('editor-input').value.trim();if(!text)return;
  $('editor-input').value='';editorSay('You',text);
  const cmd=editorCommand(text),x=editorDraft();
  if(cmd.action==='undo'){editorShow();editorSay('Studio','Preview cleared. Saved assets unchanged.');return;}
  if(cmd.action==='preview'){editorSay('Studio',x&&await editorPreview()?'Draft applied to preview only.':'No preview available. Select a usable draft.');return;}
  if(cmd.action!=='retry'){editorSay('Studio','That edit is not supported. This is not a generative AI editor. Try “try another photo” with an explanation, “preview” or “undo preview”.');return;}
  if(!x||x.status==='user-reviewed wall photo'){editorSay('Studio','Select an unapproved proposal first. Approved assets are protected.');return;}
  if(!confirm('Reject this proposal and try another cached photograph for this wall? The prior draft remains in history.')){editorSay('Studio','Cancelled; nothing changed.');return;}
  editorBusy=true;editorControls();$('editor-job').textContent='Submitting alternative photo request…';
  try{
    await json('/api/studio/reconstruction/retry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.key,reason:cmd.reason,comment:text,mode:'improve'})});
    editorJob=true;editorClear();editorSay('Studio','Searching cached photographs, not AI-retouching the image.');editorMonitor();
  }catch(e){$('editor-job').textContent='Request not confirmed: '+e.message;editorSay('Studio','Check Studio activity before retrying.');}
  finally{editorBusy=false;editorControls();}
};
function color(style){return ({brick:0xa27865,stone:0xb0a99d,glass:0x58788c,concrete:0x92969a,house:0xc5b8a7})[style]||0x9ba4aa;}
function wallGeometry(w,base,top){
  const [ax,ay,bx,by]=w,g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([ax,base,-ay,bx,base,-by,bx,top,-by,ax,base,-ay,bx,top,-by,ax,top,-ay],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
  g.computeVertexNormals();return g;
}
async function model(){
  const b=data.buildings.find(x=>x.id===$('building-list').value);
  if(!b)return;clearModel();const id=previewId;
  $('model-title').textContent=label(b);$('asset-meta').textContent=b.id+' · '+Math.round(b.height_m)+' m ('+b.height_source+') · '+(b.facade_status||'unverified')+' · wall geometry preview, not full Blender mesh';
  $('viewer-status').textContent='Loading saved geometry…';
  try{
    initViewer();
    const args=new URLSearchParams({snapshot:data.snapshot,id:b.owner_chunk});
    const [rows,photos]=await Promise.all([json('/api/building-detail?'+args),json('/api/facades?'+args)]);
    if(id!==previewId)return;
    const found=rows.find(x=>x.id===b.id);
    if(!found)throw Error('No matching exported geometry. Prepare the downtown building assets first.');
    for(const [index,wall] of found.walls.entries()){const g=wallGeometry(wall,found.base,found.top),mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:color(found.style),side:THREE.DoubleSide,roughness:.85}));mesh.userData.wallIndex=index;group.add(mesh);}
    let count=0;
    for(const p of photos.filter(p=>p.id===b.id)){
      try{const t=await loader.loadAsync('/api/facade/photo?key='+encodeURIComponent(p.key));
        if(id!==previewId){t.dispose();return;}
        t.colorSpace=THREE.SRGBColorSpace;
        group.add(new THREE.Mesh(wallGeometry(p.wall,p.base,p.top),new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));count++;
      }catch{}
    }
    if(id!==previewId)return;fit();$('viewer-status').textContent='Drag to orbit · Scroll to zoom · Click to select wall · '+count+' of '+photos.filter(p=>p.id===b.id).length+' reviewed wall photos loaded. Roofs and fine geometry are not represented in this individual preview.';
    editorBuilding=b;editorGeometry=found;$('editor-wall').replaceChildren(...found.walls.map((w,i)=>new Option('Wall '+(i+1),String(i))));editorControls();
    try{await editorReload();}catch(e){if(id===previewId)$('editor-info').textContent='Draft inventory unavailable: '+e.message;}
  }catch(e){if(id===previewId)$('viewer-status').textContent=e.message;}
}
$('building-list').onchange=model;
function floats(s){const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return new Float32Array(bytes.buffer);}
async function chunk(){
  const cid=$('chunk-list').value;if(!cid)return;clearModel();const id=previewId;
  $('model-title').textContent='Exported chunk '+cid;$('asset-meta').textContent='Actual saved Blender gameplay mesh batches; estimated surfaces may still be present.';
  $('viewer-status').textContent='Loading exported chunk…';
  try{
    initViewer();const d=await json('/api/game-buildings?'+new URLSearchParams({snapshot:data.snapshot,id:cid}));
    if(id!==previewId)return;if(!d.materials?.length)throw Error('No exported gameplay mesh for this snapshot and chunk.');
    let textures=0;
    for(const b of d.materials){
      if(id!==previewId)return;
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(floats(b.positions),3));g.setAttribute('uv',new THREE.BufferAttribute(floats(b.uv),2));g.computeVertexNormals();
      let t=null;
      if(b.texture){try{t=await loader.loadAsync('/api/game-texture?name='+encodeURIComponent(b.texture));t.colorSpace=THREE.SRGBColorSpace;textures++;}catch{}}
      if(id!==previewId){g.dispose();t?.dispose();return;}
      const style=b.name.replace('M_ROC_Facade_','');group.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:t?0xffffff:color(style),map:t,roughness:.85,side:THREE.DoubleSide})));
    }
    fit();$('viewer-status').textContent=(d.ids?.length||0)+' exported buildings · '+(d.scans?.length||0)+' aligned scans · '+textures+' texture batches loaded. Generic material colors here are preview approximations; inspect the game for final appearance.';
  }catch(e){if(id===previewId)$('viewer-status').textContent=e.message;}
}
$('view-chunk').onclick=async()=>{window.rocButtonBusy?.($('view-chunk'),'Loading chunk…',true);try{await chunk();}finally{window.rocButtonBusy?.($('view-chunk'),'',false);$('view-chunk').disabled=!data.chunks.length;}};
const busyButton=(id,label,on)=>window.rocButtonBusy?.($(id),label,on);
let timer=null,auditInFlight=false,auditStartError='';
async function pollAudit(){
  if(auditInFlight)return;clearTimeout(timer);auditInFlight=true;
  try{
    const r=await json('/api/studio/audit');const checks=r.checks||[],n=state=>checks.filter(c=>c.state===state).length;
    busyButton('run-audit','Running audit…',r.state==='running');$('run-audit').disabled=r.state==='running';
    $('audit-summary').textContent=r.state==='idle'?'No audit run yet.':(r.state==='running'?'Running…':'Finished')+' · '+n('pass')+' passed · '+n('fail')+' failed · '+n('warn')+' warnings · '+n('skip')+' skipped';
    if(auditStartError)$('audit-summary').textContent+=' · '+auditStartError;
    $('audit-checks').replaceChildren(...checks.map(c=>{const div=document.createElement('div');div.className='check';const h=document.createElement('strong');h.className=c.state;h.textContent=c.state.toUpperCase()+' · '+c.name;div.append(h,document.createTextNode(c.detail));return div;}));
    if(r.state==='running')timer=setTimeout(pollAudit,1000);
  }catch(e){$('audit-summary').textContent='Status unavailable — reconnecting: '+e.message;timer=setTimeout(pollAudit,1500);}finally{auditInFlight=false;}
}
async function runAudit(){if($('run-audit').disabled)return;auditStartError='';busyButton('run-audit','Starting audit…',true);$('audit-summary').textContent='Starting audit…';try{await json('/api/studio/audit',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});pollAudit();}catch(e){auditStartError='Audit start not confirmed: '+e.message;$('audit-summary').textContent=auditStartError;pollAudit();}}
$('run-audit').onclick=runAudit;

let photoPlan=null,photoTimer=null,photoBusy=false,photoStartError='';
function mib(n){return (n/1048576).toFixed(1)+' MiB';}
async function checkPhotos(){
  busyButton('photo-plan','Checking coverage…',true);photoPlan=null;$('photo-start').disabled=true;$('photo-discover').disabled=true;$('photo-summary').textContent='Checking saved references and files…';$('photo-chunks').textContent='';
  try{
    const p=await json('/api/studio/photo-plan');photoPlan=p;
    $('photo-summary').textContent=p.target+' · '+p.buildings+' nearby building records · '+p.saved+' saved ('+mib(p.saved_bytes)+') · '+p.missing+' missing candidates · '+p.excluded_outside+' known outside boundary excluded. Next batch: '+p.batch_count+' images, at most '+mib(p.max_batch_bytes)+'. Available budget: '+mib(p.budget_remaining_bytes)+'; free disk: '+mib(p.free_bytes)+'. '+p.coordinates_unverified+' candidate locations need provider verification. '+(p.undiscovered_chunks?.length||0)+' chunks without a reference search.';
    $('photo-chunks').textContent='Approved development chunks: '+(p.chunks.join(', ')||'none')+'. '+p.coverage;
    $('photo-start').disabled=photoBusy||!p.batch_count;$('photo-discover').disabled=photoBusy||!p.undiscovered_chunks?.length;
  }catch(e){$('photo-summary').textContent='Coverage check failed: '+e.message;}finally{busyButton('photo-plan','',false);$('photo-plan').disabled=photoBusy;}
}
async function pollPhotos(){
  clearTimeout(photoTimer);
  try{
    const p=await json('/api/studio/photo-status');photoBusy=p.state==='running';
    $('photo-progress').hidden=p.state==='idle';if(p.total)$('photo-progress').value=100*p.done/p.total;else if(photoBusy)$('photo-progress').removeAttribute('value');else $('photo-progress').value=p.state==='complete'?100:0;
    busyButton('photo-start','Downloading images…',photoBusy&&p.kind!=='discovery');busyButton('photo-discover','Searching references…',photoBusy&&p.kind==='discovery');
    $('photo-state').textContent=p.state==='idle'?'':(p.kind==='discovery'?'Reference search: ':'Image download: ')+p.state.replaceAll('_',' ')+' · '+p.done+'/'+p.total+' checked · '+p.downloaded+' newly saved · '+p.reused+' reused · '+mib(p.bytes)+' downloaded';
    if(photoStartError)$('photo-state').textContent+=(p.state==='idle'?'':' · ')+photoStartError;
    $('photo-errors').replaceChildren(...(p.errors||[]).map(e=>{const item=document.createElement('div');item.className='check warn';item.textContent=(e.id?e.id+' · ':'')+e.reason;return item;}));
    $('photo-plan').disabled=photoBusy;$('photo-start').disabled=photoBusy||!photoPlan?.batch_count;$('photo-discover').disabled=photoBusy||!photoPlan?.undiscovered_chunks?.length;
    if(photoBusy)photoTimer=setTimeout(pollPhotos,1000);
    else if(p.state!=='idle'){await checkPhotos();await refresh();}
  }catch(e){$('photo-state').textContent='Status unavailable — reconnecting: '+e.message;photoTimer=setTimeout(pollPhotos,1500);}
}
$('photo-plan').onclick=checkPhotos;
async function beginPhotoJob(route){
  if(!photoPlan||photoBusy)return;photoStartError='';
  $('photo-start').disabled=true;$('photo-plan').disabled=true;$('photo-discover').disabled=true;photoBusy=true;
  $('photo-state').textContent='Submitting request…';busyButton(route.endsWith('photo-discovery')?'photo-discover':'photo-start','Starting…',true);
  try{await json(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan_id:photoPlan.plan_id})});pollPhotos();}
  catch(e){photoStartError='Start not confirmed: '+e.message;$('photo-state').textContent=photoStartError;await pollPhotos();}
}
$('photo-start').onclick=()=>beginPhotoJob('/api/studio/photos');
$('photo-discover').onclick=()=>beginPhotoJob('/api/studio/photo-discovery');
$('tab-images').addEventListener('click',()=>{pollPhotos();if(!photoBusy)checkPhotos();});

let developPlan=null,developTimer=null,developBusy=false,developCoverage=null,developStartError='';
function developDisabled(){return developBusy||!developPlan||(developPlan.mode!=='spawn'&&!!developPlan.undiscovered_chunks?.length)||developCoverage?.status==='reviewed_facades'||developCoverage?.status==='unavailable';}
async function refreshCoverage(){try{const c=await json('/api/studio/reconstruction/coverage');developCoverage=c;$('develop-coverage').textContent=c.status.replaceAll('_',' ')+(c.total!=null?' · '+c.approved+'/'+c.total+' reviewed walls · '+c.pending+' awaiting review · '+c.rejected+' rejected walls · '+c.remaining+' without approved or pending texture':'')+'. '+c.detail;$('develop-run').disabled=developDisabled();}catch(e){developCoverage={status:'unavailable'};$('develop-coverage').textContent=e.message;$('develop-run').disabled=true;}}
async function previewDevelop(){
  busyButton('develop-plan','Checking area…',true);developPlan=null;$('develop-run').disabled=true;
  $('develop-summary').textContent='Checking active development area and saved photo coverage…';
  try{
    const p=await json('/api/studio/photo-plan');developPlan=p;
    $('develop-summary').textContent=p.target+' · '+p.chunks.length+' approved chunks · '+p.buildings+' building records · '+p.saved+' saved photos · '+p.batch_count+' missing photos in next batch · maximum '+mib(p.max_batch_bytes)+'. '+(p.undiscovered_chunks?.length?(p.mode==='spawn'?'Develop area will search Mapillary in the approved Liberty Pole chunks, then download up to 64 photos.':'Find references for the new chunks in Collected images before developing.'):'Draft generation requires compatible camera calibration and saved downtown geometry.');
    await refreshCoverage();$('develop-run').disabled=developDisabled();
  }catch(e){$('develop-summary').textContent='Development preview failed: '+e.message;}finally{busyButton('develop-plan','',false);$('develop-plan').disabled=developBusy;}
}
function photoPreview(src,title){
  const wrap=document.createElement('div'),im=document.createElement('img'),caption=document.createElement('small');
  im.src=src;im.alt=title;im.loading='lazy';caption.textContent=title;wrap.append(im,caption);return wrap;
}
async function loadDrafts(){
  try{
    const d=await json('/api/studio/drafts');const rows=d.drafts||[];
    $('draft-count').textContent=rows.length+' saved drafts · '+rows.filter(x=>x.status==='user-reviewed wall photo').length+' approved · '+rows.filter(x=>x.status==='rejected').length+' rejected';
    const gallery=$('draft-gallery');gallery.style.gridTemplateColumns='repeat(auto-fill,minmax(300px,1fr))';
    gallery.replaceChildren(...rows.filter(x=>$('show-rejected').checked||x.status!=='rejected').map(x=>{
      const card=document.createElement('article');card.className='tile';
      const title=document.createElement('h3');title.textContent=x.name+' · Wall '+(x.wall+1);
      const pair=document.createElement('div');pair.style.display='grid';pair.style.gridTemplateColumns='1fr 1fr';pair.style.gap='8px';
      pair.append(photoPreview('/api/studio/source-photo?id='+encodeURIComponent(x.image_id),'Original source'),photoPreview('/api/studio/draft-image?id='+encodeURIComponent(x.key),'Proposed wall texture'));
      const info=document.createElement('p');info.textContent=x.status+' · '+x.dimensions.join(' × ')+' px · '+x.creator+' / Mapillary · '+x.license;
      const link=document.createElement('a');link.href=x.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Original source and attribution';
      const button=document.createElement('button');button.textContent=x.status==='user-reviewed wall photo'?'Approved':'Approve wall texture';button.disabled=developBusy||x.status==='user-reviewed wall photo'||x.status==='rejected';
      button.onclick=async()=>{
        if(!confirm('I checked the correct building and wall, alignment, visible obstructions, and permission to use this photo. Apply this draft to the game?'))return;
        window.rocButtonBusy?.(button,'Approving…',true);
        try{await json('/api/studio/reconstruction/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.key,confirmed:true})});await loadDrafts();await refreshCoverage();}
        catch(e){window.rocButtonBusy?.(button,'',false);button.disabled=false;info.textContent='Approval failed: '+e.message;}
      };
      const actions=document.createElement('div');actions.className='actions';actions.append(link,button);
      if(x.quality?.warning)info.textContent+=' · '+x.quality.warning;
      if(x.feedback)info.textContent+=' · Feedback: '+x.feedback.reason+' '+x.feedback.comment;
      if(x.status!=='user-reviewed wall photo'){
        const reason=document.createElement('select');reason.setAttribute('aria-label','Texture problem');
        for(const [value,label] of [['alternative','Try another photograph'],['blur','Blurry or low detail'],['alignment','Incorrect alignment'],['color','Wrong color or lighting'],['obstruction','Cars, trees or obstructions'],['details','Missing architectural detail'],['wrong_building','Wrong building or wall'],['other','Other']])reason.append(new Option(label,value));
        const feedback=document.createElement('textarea');feedback.maxLength=500;feedback.placeholder='Optional feedback about this wall';feedback.setAttribute('aria-label','Texture improvement notes');
        const retry=async mode=>{
          if(developBusy)return;
          developBusy=true;regen.disabled=true;improve.disabled=true;button.disabled=true;info.textContent='Submitting alternative texture request…';
          try{await json('/api/studio/reconstruction/retry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.key,reason:mode==='regenerate'?'alternative':reason.value,comment:feedback.value,mode})});await pollDevelop();}
          catch(e){developBusy=false;info.textContent=e.message;regen.disabled=false;improve.disabled=false;button.disabled=x.status==='rejected';}
        };
        const regen=document.createElement('button'),improve=document.createElement('button');regen.textContent='Regenerate';improve.textContent='Improve with feedback';regen.disabled=improve.disabled=developBusy;regen.onclick=()=>retry('regenerate');improve.onclick=()=>retry('improve');
        actions.append(regen,improve);card.append(title,pair,info,reason,feedback,actions);
      }else card.append(title,pair,info,actions);
      return card;
    }));
  }catch(e){$('draft-count').textContent=e.message;}
}
async function pollDevelop(){
  clearTimeout(developTimer);
  try{
    const d=await json('/api/studio/reconstruction'),was=developBusy;developBusy=d.state==='running';
    $('develop-progress').hidden=d.state==='idle';if(d.total)$('develop-progress').value=100*d.done/d.total;else if(developBusy)$('develop-progress').removeAttribute('value');else $('develop-progress').value=0;
    busyButton('develop-run','Developing…',developBusy);
    $('develop-state').textContent=d.state==='idle'?'':d.state.replaceAll('_',' ')+' · '+d.stage+' · '+d.done+'/'+d.total+' · '+(d.downloaded||0)+' photos downloaded · '+(d.created||0)+' drafts created'+(d.total_walls!=null?' · '+d.walls_checked+'/'+d.total_walls+' walls checked, '+d.unproposed+' without a usable proposal':'');
    if(developStartError)$('develop-state').textContent+=(d.state==='idle'?'':' · ')+developStartError;
    $('develop-warnings').replaceChildren(...(d.warnings||[]).map(w=>{const e=document.createElement('div');e.className='check warn';e.textContent=w;return e;}));
    $('develop-plan').disabled=developBusy;$('develop-run').disabled=developDisabled();
    if(developBusy)developTimer=setTimeout(pollDevelop,1000);
    else if(was){await previewDevelop();await loadDrafts();await refresh();}
  }catch(e){$('develop-state').textContent='Status unavailable — reconnecting: '+e.message;developTimer=setTimeout(pollDevelop,1500);}
}
$('show-rejected').onchange=loadDrafts;
$('develop-plan').onclick=previewDevelop;
$('develop-run').onclick=async()=>{
  if(developDisabled())return;
  if(!confirm('Run a bounded development pass for '+developPlan.target+' only? Existing reviewed walls will not be replaced.'))return;
  developStartError='';developBusy=true;busyButton('develop-run','Starting development…',true);$('develop-plan').disabled=true;$('develop-state').textContent='Submitting development request…';
  try{await json('/api/studio/reconstruction/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan_id:developPlan.plan_id})});await pollDevelop();}
  catch(e){developStartError='Start not confirmed: '+e.message;$('develop-state').textContent=developStartError;await pollDevelop();}
};
tab(['models','images','develop','audit'].includes(query.get('tab'))?query.get('tab'):'models');
if(query.get('tab')==='images'){pollPhotos();checkPhotos();}
refresh();
if(query.get('tab')==='audit'&&query.get('run')==='1')runAudit();

