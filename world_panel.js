'use strict';
// Permanent-world panel for ROC Studio: snapshot overview, chunk inspector and job control.
const el=id=>document.getElementById(id);
let profileInitialized=false,snapshotData=null,selectedChunk=null,selectedFeatures=[],stateFeatures=[];
let pollTimer=null,lastJobState=null,controlBusy=false,actionError=null;
const ACTIVE=['starting','running','paused','waiting to retry'];

async function snapshotPost(route,body={}){
  const r=await fetch('/api/snapshot/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  let d={};try{d=await r.json();}catch(e){}
  if(!r.ok)throw Error(d.error||('Request failed (HTTP '+r.status+')'));
  return d;
}

let regionMap=null,lastOutdated=null;
const FOCUS_RADIUS=160; // metres; workspace framing, not a verified reconstruction boundary
function fullWorld(){return developmentEditing||el('workspace-full').checked;}
function focusChunks(world,spawn,radius=FOCUS_RADIUS){
  if(!world||!Array.isArray(spawn)||spawn.length!==2||!spawn.every(Number.isFinite))return [];
  const [x,y]=spawn,size=world.size;
  return world.chunks.filter(c=>c.x*size<=x+radius&&(c.x+1)*size>=x-radius&&c.y*size<=y+radius&&(c.y+1)*size>=y-radius);
}
let development=null,developmentEditing=false,developmentDraft=new Set(),developmentMode='custom',developmentPreview=null,developmentDrag=null,developmentBusy=false;
function activeChunks(world,spawn){
  const area=development?.active;
  return area?.mode==='custom'?world.chunks.filter(c=>area.chunks.includes(c.id)):focusChunks(world,spawn);
}
function renderDevelopment(){
  const a=development?.active,m=snapshotData?.world;
  el('development-edit').disabled=!m||developmentBusy;
  el('development-title').textContent=a?.name||'Liberty Pole';
  el('development-map-label').textContent=(a?.name||'Liberty Pole').toUpperCase();
  el('development-description').textContent=a?.mode==='custom'?a.chunks.length+' selected chunks · one continuous world':'Downtown Rochester · Main Street & East Avenue';
  if(development?.warning)el('development-description').textContent=development.warning;
}
async function developmentRequest(suffix='',body){
  const options=body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined;
  const r=await fetch('/api/studio/development'+suffix,options),d=await r.json();
  if(!r.ok)throw Error(d.error||'Development area unavailable');
  return d;
}
async function loadDevelopment(){
  try{const d=await developmentRequest();if(d.snapshot===snapshotData?.world?.id){development=d;renderDevelopment();if(!developmentEditing&&!fullWorld())fitFocus();}}
  catch(e){el('development-description').textContent='Could not load saved area: '+e.message;}
}
function invalidateDevelopment(){
  developmentPreview=null;el('development-save').disabled=true;
  el('development-count').textContent=developmentDraft.size+' selected chunks · limit '+(development?.max_chunks||36);
  el('development-preview').textContent='';
  draw();
}
function editDevelopment(){
  if(!snapshotData?.world||developmentBusy)return;
  if(developmentEditing){closeDevelopment();return;}
  developmentEditing=true;developmentDraft=new Set(activeChunks(snapshotData.world,snapshotData.spawn3d).map(c=>c.id));
  developmentMode=development?.active?.mode||'spawn';
  el('development-name').value=development?.active?.name||'Liberty Pole';
  el('development-history').replaceChildren(new Option('Choose saved area',''),...(development?.history||[]).map((a,i)=>new Option(a.name+' · '+a.chunks.length+' chunks',String(i))));
  el('development-editor').hidden=false;el('development-mode').hidden=false;el('development-mode').value='click';
  el('development-edit').textContent='Close area editor';el('workspace-full').checked=true;el('workspace-full').disabled=true;showPane('world');loadRegions();invalidateDevelopment();
}
function closeDevelopment(){
  if(developmentBusy)return;
  developmentEditing=false;developmentDrag=null;developmentPreview=null;
  el('development-editor').hidden=true;el('development-mode').hidden=true;el('development-edit').textContent='Edit development area';
  el('workspace-full').checked=false;el('workspace-full').disabled=false;fitSnapshot();draw();
}
function worldPoint(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left-width/2-ox)/zoom,-(e.clientY-r.top-height/2-oy)/zoom];}
function shapeChunks(world,a,b,mode){
  const size=world.size,loX=Math.min(a[0],b[0]),hiX=Math.max(a[0],b[0]),loY=Math.min(a[1],b[1]),hiY=Math.max(a[1],b[1]);
  const radius=Math.hypot(b[0]-a[0],b[1]-a[1]);
  return world.chunks.filter(c=>{
    const x=c.x*size,y=c.y*size;
    if(mode==='circle'){const dx=Math.max(x-a[0],0,a[0]-x-size),dy=Math.max(y-a[1],0,a[1]-y-size);return dx*dx+dy*dy<=radius*radius;}
    return x<=hiX&&x+size>=loX&&y<=hiY&&y+size>=loY;
  });
}
function changeDraft(ids,replace=false){
  if(developmentBusy)return;
  const next=replace?new Set(ids):new Set([...developmentDraft,...ids]);
  if(next.size>(development?.max_chunks||36)){el('development-preview').textContent='Selection too large. Zoom in and select fewer chunks.';return;}
  developmentDraft=next;developmentMode='custom';invalidateDevelopment();
}
function developmentPointerDown(e){
  if(!developmentEditing||el('development-mode').value==='click'||!snapshotData?.world)return false;
  canvas.setPointerCapture(e.pointerId);mapDragged=true;developmentDrag={a:worldPoint(e),b:worldPoint(e),mode:el('development-mode').value};draw();return true;
}
function developmentPointerMove(e){if(!developmentDrag)return false;developmentDrag.b=worldPoint(e);draw();return true;}
function developmentPointerUp(e){
  if(!developmentDrag)return false;
  const d=developmentDrag;developmentDrag=null;mapDragged=true;changeDraft(shapeChunks(snapshotData.world,d.a,worldPoint(e),d.mode).map(c=>c.id));draw();return true;
}
function developmentPointerCancel(){developmentDrag=null;draw();}
function drawDevelopment(){
  if(!snapshotData?.world)return;
  const ids=developmentEditing?[...developmentDraft]:development?.active?.chunks||[];
  ctx.save();ctx.strokeStyle='#b3db7a';ctx.lineWidth=2;ctx.fillStyle='rgba(179,219,122,.20)';
  for(const id of ids){const [size,x,y]=id.split(':').map(Number),a=screen([x*size,(y+1)*size]),b=screen([(x+1)*size,y*size]);ctx.fillRect(a[0],a[1],Math.max(2,b[0]-a[0]),Math.max(2,b[1]-a[1]));ctx.strokeRect(a[0],a[1],Math.max(2,b[0]-a[0]),Math.max(2,b[1]-a[1]));}
  if(developmentDrag){const a=screen(developmentDrag.a),b=screen(developmentDrag.b);ctx.strokeStyle='#fff';ctx.lineWidth=1.5;
    if(developmentDrag.mode==='circle'){ctx.beginPath();ctx.arc(a[0],a[1],Math.hypot(b[0]-a[0],b[1]-a[1]),0,Math.PI*2);ctx.stroke();}
    else ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);}
  ctx.restore();
}
function developmentPayload(){return {name:el('development-name').value,chunks:[...developmentDraft],mode:developmentMode};}
el('development-edit').onclick=editDevelopment;
el('development-cancel').onclick=closeDevelopment;
el('development-clear').onclick=()=>changeDraft([],true);
el('development-reset').onclick=()=>{if(developmentBusy)return;developmentDraft=new Set(focusChunks(snapshotData.world,snapshotData.spawn3d).map(c=>c.id));developmentMode='spawn';el('development-name').value='Liberty Pole';invalidateDevelopment();};
el('development-history').onchange=()=>{const a=development?.history?.[Number(el('development-history').value)];if(el('development-history').value===''||!a||developmentBusy)return;developmentDraft=new Set(a.chunks);developmentMode=a.mode;el('development-name').value=a.name;invalidateDevelopment();};
el('development-name').oninput=()=>{developmentMode='custom';invalidateDevelopment();};
el('development-preview-btn').onclick=async()=>{
  if(developmentBusy)return;developmentBusy=true;invalidateDevelopment();globalThis.rocButtonBusy?.(el('development-preview-btn'),'Checking selection…',true);el('development-preview').textContent='Checking selected chunks…';
  try{const request=developmentPayload();const p=await developmentRequest('/preview',request);if(JSON.stringify(request)!==JSON.stringify(developmentPayload()))throw Error('Selection changed; preview again.');
    developmentPreview=p;el('development-preview').textContent=p.area.name+' · '+p.area.chunks.length+' chunks · '+p.new_chunks+' added, '+p.removed_chunks+' removed from active scope · '+p.feature_memberships.toLocaleString()+' feature memberships. '+p.note;el('development-save').disabled=false;
  }catch(e){el('development-preview').textContent='Preview failed: '+e.message;}finally{developmentBusy=false;globalThis.rocButtonBusy?.(el('development-preview-btn'),'',false);el('development-preview-btn').disabled=false;}
};
el('development-save').onclick=async()=>{
  if(!developmentPreview||developmentBusy)return;developmentBusy=true;el('development-save').disabled=true;globalThis.rocButtonBusy?.(el('development-save'),'Saving area…',true);el('development-preview').textContent='Saving development area…';
  try{development=await developmentRequest('/save',{...developmentPayload(),revision:developmentPreview.revision});renderDevelopment();developmentBusy=false;closeDevelopment();}
  catch(e){el('development-preview').textContent='Save failed: '+e.message;developmentBusy=false;el('development-save').disabled=false;}finally{globalThis.rocButtonBusy?.(el('development-save'),'',false);}
};
let regionsTried=0;
async function loadRegions(){
  if(!fullWorld()||regionMap||Date.now()-regionsTried<30000)return;regionsTried=Date.now();
  const note=el('map-note');
  try{const r=await fetch('/api/world-regions');const body=await r.json().catch(()=>({}));
    if(r.ok&&typeof RegionMap!=='undefined'){regionMap=new RegionMap(body);note.hidden=true;el('map-legend').hidden=false;if(fullWorld()&&snapshotData?.world)fitSnapshot();else draw();return;}
    note.textContent='Town map not loaded: '+(body.error||('HTTP '+r.status))+' Retrying every 30 seconds.';note.hidden=false;
  }catch(e){note.textContent='Town map not loaded: '+e.message;note.hidden=false;}
}
setInterval(()=>{if(!regionMap)loadRegions();},30000);
// Hover: name the town, city or village under the mouse at any zoom.
canvas.addEventListener('mousemove',e=>{const tip=el('map-tip');if(!fullWorld()||!regionMap||down){tip.hidden=true;return;}
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left-width/2-ox)/zoom,y=-(e.clientY-r.top-height/2-oy)/zoom,l=regionMap.locate(x,y);
  if(!l.town){tip.hidden=true;return;}
  tip.textContent=(l.center&&l.center!==l.town?RegionMap.title(l.center)+' · ':'')+RegionMap.title(l.town)+(l.county?' · '+l.county+' County':'');
  tip.style.left=(e.clientX-r.left+14)+'px';tip.style.top=(e.clientY-r.top+14)+'px';tip.hidden=false;});
canvas.addEventListener('mouseleave',()=>{el('map-tip').hidden=true;});
function drawChunks(){
  if(!snapshotData?.world)return;
  const m=snapshotData.world;ctx.save();
  const grid=el('chunk-overlay').checked,wide=fullWorld(),overview=wide&&regionMap;
  const visible=wide?m.chunks:activeChunks(m,snapshotData.spawn3d);
  // Overview styled like the GTC planning-area reference map; individual 256 m chunks only once they are big enough to see.
  if(overview)regionMap.draw(ctx,width,height,p=>screen(p),zoom,{countyLabels:zoom<0.03,centerLabels:true,townLabels:true});
  const cellPx=m.size*zoom;
  if(!overview||cellPx>=6)for(const c of visible){
    const a=screen([c.x*m.size,(c.y+1)*m.size]),b=screen([(c.x+1)*m.size,c.y*m.size]);
    if(b[0]<0||a[0]>width||b[1]<0||a[1]>height)continue;
    if(overview){if(c.id===selectedChunk){ctx.fillStyle='rgba(240,206,112,0.55)';ctx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);}
      if(grid){ctx.strokeStyle=c.count?'rgba(60,90,80,0.35)':'rgba(60,90,80,0.12)';ctx.lineWidth=.6;ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);}continue;}
    ctx.fillStyle=c.id===selectedChunk?'#f0ce70':c.count?'#547c6a':'#33484a';ctx.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);
    if(grid&&b[0]-a[0]>3){ctx.strokeStyle='#111b20';ctx.lineWidth=.6;ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);}
  }
  if(overview&&selectedChunk&&cellPx<6){const [size,x,y]=selectedChunk.split(':').map(Number),a=screen([x*size,(y+1)*size]);ctx.strokeStyle='#d6332b';ctx.lineWidth=2;ctx.strokeRect(a[0]-4,a[1]-4,8,8);}
  if(zoom>=.08)for(const f of selectedFeatures){
    const points=f.points.map(p=>screen(p));
    if(f.kind==='building'){polygon(points,'#c0c8ae','#27382e');}
    else if(points.length>1){path(points);ctx.strokeStyle=f.kind==='road'?'#ccd0ca':f.kind==='water'?'#619eb6':'#6e9b75';ctx.lineWidth=Math.max(1,zoom*3);ctx.stroke();}
  }
  if(el('reference-overlay').checked&&zoom>.08){ctx.strokeStyle='#48d5e8';ctx.lineWidth=1.2;for(const f of stateFeatures)for(const ring of f.rings){path(ring.map(p=>screen(p)));ctx.closePath();ctx.stroke();}}
  if(!wide&&development?.active?.mode!=='custom'&&Array.isArray(snapshotData.spawn3d)){
    const [x,y]=snapshotData.spawn3d,r=FOCUS_RADIUS,a=screen([x-r,y+r]),b=screen([x+r,y-r]),p=screen([x,y]);
    ctx.strokeStyle='#b3db7a';ctx.lineWidth=2;ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);
    ctx.beginPath();ctx.arc(p[0],p[1],6,0,Math.PI*2);ctx.fillStyle='#b3db7a';ctx.fill();ctx.strokeStyle='#111922';ctx.stroke();
    ctx.font='bold 12px system-ui';ctx.fillStyle='#e4e9ed';ctx.fillText('Liberty Pole · Spawn',p[0]+12,p[1]-10);
  }
  ctx.restore();
}
const originalDraw=draw;draw=function(){originalDraw();drawChunks();drawDevelopment();};

function fitSnapshot(){if(fullWorld())return fitWorld();return fitFocus();}
function fitWorld(){
  const m=snapshotData?.world;if(!m||!m.chunks.length)return;
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  if(regionMap?.data?.bounds)[a,b,c,d]=regionMap.data.bounds;
  else for(const t of m.chunks){a=Math.min(a,t.x*m.size);b=Math.min(b,t.y*m.size);c=Math.max(c,(t.x+1)*m.size);d=Math.max(d,(t.y+1)*m.size);}
  zoom=Math.min((width-30)/(c-a),(height-30)/(d-b));ox=-(a+c)/2*zoom;oy=(b+d)/2*zoom;el('empty').hidden=true;draw();
}

function fitFocus(){
  const m=snapshotData?.world,p=snapshotData?.spawn3d;
  if(!m||!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return;
  if(development?.active?.mode==='custom'){
    const chunks=activeChunks(m,p);
    if(chunks.length){const size=m.size,x0=Math.min(...chunks.map(c=>c.x))*size,y0=Math.min(...chunks.map(c=>c.y))*size,x1=(Math.max(...chunks.map(c=>c.x))+1)*size,y1=(Math.max(...chunks.map(c=>c.y))+1)*size;
      zoom=Math.max(.0001,Math.min((width-80)/(x1-x0),(height-80)/(y1-y0)));ox=-(x0+x1)/2*zoom;oy=(y0+y1)/2*zoom;el('empty').hidden=true;
      selectedChunk=null;selectedFeatures=[];stateFeatures=[];draw();return;}
  }
  zoom=Math.max(.01,Math.min((width-80)/(FOCUS_RADIUS*2),(height-80)/(FOCUS_RADIUS*2)));
  ox=-p[0]*zoom;oy=p[1]*zoom;el('empty').hidden=true;draw();
  const id=`${m.size}:${Math.floor(p[0]/m.size)}:${Math.floor(p[1]/m.size)}`;
  if(selectedChunk!==id)selectChunk(m.chunks.find(c=>c.id===id),p[0],p[1]);
}

// ---- formatting helpers (exported for tests) ----
function fmtBytes(n){if(n==null)return '?';const u=['B','KiB','MiB','GiB','TiB'];let i=0;n=Number(n);while(n>=1024&&i<u.length-1){n/=1024;i++;}return (i?n.toFixed(1):String(Math.round(n)))+' '+u[i];}
function fmtDuration(s){if(s==null||!isFinite(s))return '—';s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;return h?`${h}h ${m}m`:m?`${m}m ${String(sec).padStart(2,'0')}s`:`${sec}s`;}
function describeJob(job,now=Date.now()/1000){
  const state=job.state||'idle',steps=job.steps||[];
  const label={idle:'No world job running',starting:'Starting…',running:'Working',paused:'Paused','waiting to retry':'Waiting to retry',interrupted:'Interrupted',complete:'Complete',failed:'Stopped — needs attention',cancelled:'Cancelled'}[state]||state;
  const step=job.step!=null&&steps.length?`Step ${job.step+1} of ${steps.length}: ${steps[job.step]}`:'';
  const title=`${label}${job.phase&&!['idle'].includes(state)?' · '+job.phase:''}`;
  const parts=[];
  const bytes=(job.unit||'bytes')==='bytes';
  if(job.total){parts.push(bytes?`${fmtBytes(job.done)} / ${fmtBytes(job.total)}`:`${Number(job.done||0).toLocaleString()} / ${Number(job.total).toLocaleString()}`);if(job.percent!=null)parts.push(`${Number(job.percent).toFixed(1)}%`);}
  else if(job.done)parts.push(`${Number(job.done).toLocaleString()} processed`);
  if(job.speed_bps>0&&ACTIVE.includes(state))parts.push(fmtBytes(job.speed_bps)+'/s');
  if(job.eta_s!=null&&ACTIVE.includes(state)&&state!=='paused')parts.push('ETA '+fmtDuration(job.eta_s));
  if(job.next_retry_at&&state==='waiting to retry')parts.push('next try in '+fmtDuration(job.next_retry_at-now));
  if(job.retries)parts.push(`Retries ${job.retries}`);
  if(job.method&&bytes&&job.total&&ACTIVE.includes(state))parts.push('via '+job.method);
  if(state==='complete'&&job.result){const r=job.result;parts.push(r.reused?'Saved world reused (source unchanged)':`${(r.feature_count||0).toLocaleString()} features · ${(r.chunk_count||0).toLocaleString()} chunks`);}
  const percent=job.total?(job.percent??(100*job.done/job.total)):null;
  return {state,title,step,numbers:parts.join(' · '),percent,error:job.error,hint:job.hint,
    canBuild:!job.alive&&!ACTIVE.includes(state)&&state!=='interrupted',
    canPause:!!job.alive&&['starting','running','waiting to retry'].includes(state),
    canResume:(state==='paused')||(!job.alive&&['interrupted','failed','cancelled'].includes(state)),
    canCancel:!!job.alive||['paused','interrupted'].includes(state)};
}

function renderJob(job){
  const v=describeJob(job||{state:'idle'});
  el('snapshot-status').textContent=v.title;
  el('job-indicator').textContent=v.title+(v.percent!=null&&ACTIVE.includes(v.state)?' · '+v.percent.toFixed(1)+'%':'');
  el('job-steps').textContent=v.step;
  const meter=el('job-meter');
  meter.hidden=!(ACTIVE.includes(v.state)||v.state==='interrupted');
  if(!meter.hidden){if(v.percent!=null){meter.value=v.percent;meter.max=100;}else meter.removeAttribute?.('value');}
  el('job-numbers').textContent=v.numbers;
  const box=el('job-error');
  const showError=actionError||v.error||(v.hint&&['failed','interrupted','cancelled','waiting to retry','paused'].includes(v.state));
  box.hidden=!showError;
  if(showError){box.replaceChildren();if(actionError){box.append(actionError);if(v.error||v.hint)box.append('\n');}if(v.error){const s=document.createElement('strong');s.textContent='Problem: ';box.append(s,v.error);} if(v.hint){if(v.error)box.append('\n');const s=document.createElement('strong');s.textContent='What happens next: ';s.style.color='#b3db7a';box.append(s,v.hint);}}
  if(!controlBusy){el('job-pause').disabled=!v.canPause;el('job-resume').disabled=!v.canResume;el('job-cancel').disabled=!v.canCancel;el('build-snapshot').disabled=!v.canBuild;el('reference-bulk').disabled=!v.canBuild;el('detail-download').disabled=!v.canBuild||!snapshotData?.world;el('export-run').disabled=!v.canBuild||!exportAreas.length;el('download-materials').disabled=!v.canBuild;el('refresh-research').disabled=!v.canBuild||!snapshotData?.world;el('downtown-assets').disabled=!v.canBuild||!exportAreas.some(a=>a.id==='downtown');}
  canBuildNow=v.canBuild;
  return v;
}

function schedule(active){clearTimeout(pollTimer);pollTimer=setTimeout(refreshSnapshot,active?1000:4000);}

async function refreshSnapshot(){
  let active=false;
  try{
    const r=await fetch('/api/snapshot?known='+encodeURIComponent(snapshotData?.world?.id||''));
    const d=await r.json();if(!r.ok)throw Error(d.error||'Studio server error');
    const old=snapshotData?.world?.id;if(d.unchanged)d.world=snapshotData.world;snapshotData=d;const m=d.world;
    if(!profileInitialized){profileInitialized=true;el('performance').value=d.hardware?.recommended||'Laptop';el('hardware').textContent=`Detected ${d.hardware?.ram_gib||'?'} GiB RAM${d.hardware?.nvidia_vram_mib?`, ${Math.round(d.hardware.nvidia_vram_mib/1024)} GiB NVIDIA VRAM`:''}: ${d.hardware?.recommended||'Laptop'} profile recommended`;}
    const v=renderJob(d.job);active=ACTIVE.includes(v.state);
    if(lastJobState&&lastJobState!==v.state&&v.state==='complete')document.getElementById('status').textContent='World job finished. '+v.numbers;
    if(lastJobState&&lastJobState!==v.state&&v.state==='complete'&&d.job?.kind==='export')loadExportAreas();
    lastJobState=v.state;
    el('storage').textContent=`${(d.used/1024**3).toFixed(2)} / ${(d.budget/1024**3).toFixed(0)} GiB · ${d.free==null?'?':(d.free/1024**3).toFixed(1)} GiB free`;
    el('storage').title=d.root||'';
    el('reference-status').textContent=d.reference?`NYS archive: ${d.reference.source_date} · ${d.reference.feature_count?.toLocaleString()||'?'} footprints${stateFeatures.length&&el('reference-overlay').checked?' · '+stateFeatures.length+' selected parts':''} · reference only`:'NYS reference archive not downloaded';
    el('snapshot-summary').textContent=m?`${m.chunk_count.toLocaleString()} chunks · ${m.feature_count.toLocaleString()} features · ${m.changed_chunks.toLocaleString()} changed · ${m.coverage}\nSource: ${m.source.source_label||m.source.url||'OSM'} · ${m.source.source_date||'date unknown'} · OSM / ODbL\nSaved locally — plays offline.`:'No world snapshot yet. Press Build / update county.';
    const versions=el('versions'),previous=versions.value;
    const opts=d.snapshots.map(id=>id.slice(0,12)+(id===m?.id?' (active)':''));
    if([...versions.options].map(o=>o.value+' '+o.text).join()!==d.snapshots.map((id,i)=>id+' '+opts[i]).join()){versions.replaceChildren(...d.snapshots.map((id,i)=>new Option(opts[i],id)));versions.value=d.snapshots.includes(previous)&&old===m?.id?previous:m?.id||d.snapshots[0]||'';}
    el('activate').disabled=controlBusy||!versions.value||versions.value===m?.id||ACTIVE.includes(v.state);
    el('county-fit').disabled=!m;el('focus-spawn').disabled=!m||!Array.isArray(d.spawn3d);if(m&&m.id!==old){development=null;loadDevelopment();}renderDevelopment();
    el('chunk-zoom').disabled=!selectedChunk||!m;
    el('launch-world').disabled=!m;el('launch-3d').disabled=!m;el('play-3d').disabled=!m;
    const dt=d.detail;el('detail-status').textContent=dt?`${dt.label}: ${dt.stats.measured.toLocaleString()} of ${dt.stats.buildings.toLocaleString()} buildings measured by LiDAR (${dt.lidar.year}) · ${dt.stats.trees.toLocaleString()} trees · ${dt.stats.roof_profiles||0} fitted roofs · ${dt.chunks.length} aerial photo tiles`:'3D detail not downloaded — the 3D view will use OpenStreetMap shapes and estimated heights.';
    el('detail-download').textContent=dt?(dt.version<2?'Fit LiDAR roof geometry (reuse downloads)':'Re-measure downtown 3D detail'):'Download downtown 3D detail';
    if(!m){el('empty').hidden=false;el('status').textContent='No saved world · Enable Full world tools to build or restore it';if(old){selectedChunk=null;selectedFeatures=[];stateFeatures=[];draw();}}
    if(!regionMap)loadRegions();
    const outdated=!!m&&d.pipeline_version!=null&&m.pipeline_version!==d.pipeline_version;
    if(m&&(m.id!==old||outdated!==lastOutdated)){lastOutdated=outdated;document.getElementById('status').textContent=outdated?'⚠ This saved world is the old Monroe County build, which included Lake Ontario. Open Jobs and press Build / update world to rebuild it for the Rochester planning area (Quick: about 2 minutes, no new download). It stays playable until then.':(fullWorld()?'Local world snapshot':'Liberty Pole workspace')+' · OSM geometry; appearance unverified';document.getElementById('status').classList.toggle('warn',outdated);selectedChunk=null;selectedFeatures=[];stateFeatures=[];el('chunk-zoom').disabled=true;el('chunk-info').textContent='Select a chunk on the map.';el('details').textContent='Zoom to a selected chunk and click a building to inspect its source.';fitSnapshot();}
  }catch(e){el('snapshot-status').textContent='Cannot reach ROC Studio server: '+e.message+'. Is the console window still open?';el('job-indicator').textContent='Studio server unavailable';}
  finally{schedule(active);}
}

function action(fn){return async(event)=>{if(controlBusy)return;actionError=null;controlBusy=true;const button=event?.currentTarget;globalThis.rocButtonBusy?.(button,'Submitting…',true);clearTimeout(pollTimer);for(const id of ['job-pause','job-resume','job-cancel','build-snapshot','reference-bulk','detail-download','activate','export-run','downtown-assets','download-materials','refresh-research'])el(id).disabled=true;try{await fn();}catch(e){actionError=e.message;showPane('jobs');}finally{controlBusy=false;globalThis.rocButtonBusy?.(button,'',false);await refreshSnapshot();}};}
el('reference-bulk').onclick=action(()=>{showPane('jobs');return snapshotPost('reference');});
el('detail-download').onclick=action(()=>{showPane('jobs');return snapshotPost('detail');});
el('play-3d').onclick=el('launch-3d').onclick=()=>{location.href='/play3d?'+new URLSearchParams({profile:el('performance').value==='Workstation'?'Workstation':'Laptop'});};
el('build-snapshot').onclick=action(()=>snapshotPost('build',{}));
el('job-pause').onclick=action(()=>snapshotPost('control',{action:'pause'}));
el('job-resume').onclick=action(()=>snapshotPost('control',{action:'resume'}));
el('job-cancel').onclick=action(async()=>{if(!confirm('Cancel the world job? Downloaded data and completed work are kept, and the current world stays playable.'))return;await snapshotPost('control',{action:'cancel'});});
el('activate').onclick=action(async()=>{await snapshotPost('activate',{snapshot:el('versions').value});});
el('chunk-overlay').onchange=draw;
el('county-fit').onclick=fitWorld;
el('focus-spawn').onclick=()=>{if(developmentEditing){const a=development?.active;const was=el('workspace-full').checked;el('workspace-full').checked=false;fitFocus();el('workspace-full').checked=was;draw();return;}el('workspace-full').checked=false;switchWorkspace();};
function switchWorkspace(){
  selectedChunk=null;selectedFeatures=[];stateFeatures=[];el('chunk-zoom').disabled=true;
  el('chunk-info').textContent='Select a chunk on the map.';el('details').textContent='Select a building to inspect its source.';
  if(fullWorld())loadRegions();else el('map-tip').hidden=true;
  populateExportAreas();fitSnapshot();draw();
}
el('workspace-full').onchange=switchWorkspace;
el('versions').onchange=()=>{el('activate').disabled=controlBusy||!el('versions').value||el('versions').value===snapshotData?.world?.id||ACTIVE.includes(snapshotData?.job?.state);};
el('launch-world').onclick=()=>{const qs=new URLSearchParams({profile:el('performance').value,radius:el('custom-radius').value,ram:el('custom-ram').value});location.href='/play?'+qs;};
el('performance').onchange=()=>el('custom-settings').hidden=el('performance').value!=='Custom';
canvas.addEventListener('click',async e=>{
  if(!snapshotData?.world)return;
  if(typeof mapDragged!=='undefined'&&mapDragged)return;
  const m=snapshotData.world,r=canvas.getBoundingClientRect(),x=(e.clientX-r.left-width/2-ox)/zoom,y=-(e.clientY-r.top-height/2-oy)/zoom;
  const clicked=`${m.size}:${Math.floor(x/m.size)}:${Math.floor(y/m.size)}`;
  if(developmentEditing){
    if(el('development-mode').value!=='click'||developmentBusy||!m.chunks.some(c=>c.id===clicked))return;
    if(developmentDraft.has(clicked)){developmentDraft.delete(clicked);developmentMode='custom';invalidateDevelopment();}
    else changeDraft([clicked]);return;
  }
  if(!fullWorld()&&!activeChunks(m,snapshotData.spawn3d).some(c=>c.id===clicked))return;
  if(clicked===selectedChunk&&zoom>.08){const building=selectedFeatures.find(f=>f.kind==='building'&&inside([x,y],f.points));if(building){el('details').textContent=[building.name||building.id,'Source: OSM · '+(m.source.source_date||'date unknown'),'Height: '+building.height_m+' m ('+building.height_status+')','Footprint: '+building.accuracy.footprint,'Facade, roof, texture: unknown'].join('\n');return;}}
  await selectChunk(m.chunks.find(c=>c.id===clicked),x,y);
});
async function selectChunk(c,x,y){
  const m=snapshotData?.world;if(!m)return;
  selectedChunk=c?.id||null;el('chunk-zoom').disabled=!c;el('details').textContent='Zoom to a selected chunk and click a building to inspect its source.';
  const place=fullWorld()&&regionMap?regionMap.describe(x,y):(development?.active?.name||'Liberty Pole')+' workspace';
  el('chunk-info').textContent=c?`${place?place+' · ':''}${c.id} · ${c.count} features · ${c.hash.slice(0,12)}`:(place&&place!=='Outside the planning area'?place+' · no chunk':'Outside the planning area');selectedFeatures=[];stateFeatures=[];draw();
  if(c){const id=c.id;el('chunk-info').textContent+=' · Loading features…';try{const result=await fetch(`/api/chunk?snapshot=${m.id}&id=${encodeURIComponent(id)}`);if(!result.ok)throw Error('Chunk unavailable');const data=await result.json();if(selectedChunk===id&&snapshotData?.world?.id===m.id){selectedFeatures=data.features;const totals={};for(const f of selectedFeatures)totals[f.kind]=(totals[f.kind]||0)+1;el('chunk-info').textContent=el('chunk-info').textContent.replace(' · Loading features…','')+` · ${Object.entries(totals).map(([kind,count])=>`${count} ${kind}`).join(', ')}`;draw();if(el('reference-overlay').checked)loadStateReference();}}catch(err){if(selectedChunk===id&&snapshotData?.world?.id===m.id)el('chunk-info').textContent=err.message;}}
}
el('chunk-zoom').onclick=()=>{if(!selectedChunk||!snapshotData?.world)return;const [size,x,y]=selectedChunk.split(':').map(Number);zoom=Math.min((width-40)/size,(height-40)/size);ox=-(x+.5)*size*zoom;oy=(y+.5)*size*zoom;draw();};
async function loadStateReference(){const cid=selectedChunk,version=snapshotData?.world?.id;if(!cid)return;try{const r=await fetch('/api/reference/chunk?id='+encodeURIComponent(cid));const data=await r.json();if(!r.ok)throw Error(data.error||'Reference unavailable');if(cid!==selectedChunk||version!==snapshotData?.world?.id)return;stateFeatures=data.reference?.features||[];el('reference-status').textContent=data.reference?`NYS selected chunk: ${stateFeatures.length} footprint parts · reference only`:'NYS archive not downloaded — press Download NYS reference';draw();}catch(e){el('reference-status').textContent=e.message;}}
el('reference-overlay').onchange=()=>{if(el('reference-overlay').checked)loadStateReference();else draw();};
// ---- Blender / QGIS / UE5 export ----
let exportAreas=[],toolsInfo=null,canBuildNow=false;
function describeTools(t){
  if(!t)return 'Looking for Blender and QGIS…';
  const b=t.blender?`Blender ${t.blender.version||'?'} ✓`:'Blender not found — install from blender.org (or set ROC_BLENDER)';
  const q=t.qgis?`QGIS ${t.qgis.version||'?'} ✓${t.qgis.pyqgis?'':' (project file needs the full QGIS installer)'}`:'QGIS not found — install from qgis.org (or set ROC_QGIS)';
  return `${b} · ${q}`;
}
function describeExport(a){
  if(!a?.last)return 'Not exported yet.';
  const c=a.last.counts||{},t=a.last.tools||{},ok=k=>t[k]?.status==='ok'?'✓':t[k]?.status==='skipped'?'skipped':'failed';
  return `Last export ${new Date(a.last.created_at).toLocaleString()}: ${c.chunks} chunks, ${c.buildings} buildings (${c.lidar_buildings} LiDAR), ${c.aerial_tiles} photo tiles · ${c.scans||0} aligned scans · QGIS ${ok('qgis')} · Blender/UE5 ${ok('blender')} · ${Math.round(a.last.seconds||0)} s`;
}
async function loadTools(refresh=false){try{toolsInfo=(await fetch('/api/tools'+(refresh?'?refresh=1':'')).then(r=>r.json())).tools;el('tools-status').textContent=describeTools(toolsInfo);}catch(e){el('tools-status').textContent='Could not detect tools: '+e.message;}}
async function loadExportAreas(){
  try{const d=await fetch('/api/export/areas').then(r=>r.json());exportAreas=d.areas||[];
    populateExportAreas();}
  catch(e){el('export-status').textContent='Could not list export areas: '+e.message;}
}
function groupedExportAreas(areas,wide){
  const local=areas.filter(a=>a.id==='downtown'||a.id==='park'||a.group==='rochester');
  const regional=areas.filter(a=>!local.includes(a));
  const ordered=[...local.filter(a=>a.id==='downtown'),...local.filter(a=>a.id!=='downtown')];
  if(!wide)return [{label:'City of Rochester',areas:ordered.filter(a=>a.id==='downtown')}];
  return [{label:'City of Rochester',areas:ordered},{label:'Surrounding towns and villages',areas:regional}];
}
function populateExportAreas(){
  const sel=el('export-area'),keep=sel.value,groups=groupedExportAreas(exportAreas,fullWorld());
  const visible=groups.flatMap(g=>g.areas);
  sel.replaceChildren(...groups.filter(g=>g.areas.length).map(g=>{
    const group=document.createElement('optgroup');group.label=g.label;
    group.append(...g.areas.map(a=>new Option(a.label,a.id)));return group;
  }));
  if(keep&&visible.some(a=>a.id===keep))sel.value=keep;
  else if(visible.some(a=>a.id==='downtown'))sel.value='downtown';
  renderExport();
}
function renderExport(){const a=exportAreas.find(x=>x.id===el('export-area').value);el('export-status').textContent=describeExport(a);el('export-open').disabled=!a?.last;el('export-run').disabled=controlBusy||!canBuildNow||!a;el('downtown-assets').disabled=controlBusy||!canBuildNow||!exportAreas.some(a=>a.id==='downtown');}
el('export-area').onchange=renderExport;
el('export-run').onclick=action(()=>snapshotPost('export',{area:el('export-area').value}));
el('refresh-research').onclick=action(()=>{showPane('jobs');return snapshotPost('research');});
el('download-materials').onclick=action(()=>{showPane('jobs');return snapshotPost('materials');});
el('downtown-assets').onclick=action(()=>{el('export-area').value='downtown';return snapshotPost('export',{area:'downtown'});});
el('export-open').onclick=async()=>{try{const r=await fetch('/api/system/open-folder',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({area:el('export-area').value})});const d=await r.json();el('export-status').textContent=r.ok?'Opened '+d.opened:d.error;}catch(e){el('export-status').textContent=e.message;}};
loadTools();loadExportAreas();

// ---- Update and restart ----
let updateInfo=null;
async function checkUpdates(remote=true){
  try{const r=await fetch('/api/system/update-check?fetch='+(remote?1:0));updateInfo=await r.json();renderUpdate();}
  catch(e){el('update-status').textContent='Could not check for updates: '+e.message;}
}
function describeUpdate(u){
  if(!u)return '';
  if(!u.available)return u.error||'Updates unavailable';
  if(u.behind){let t=`${u.behind} update${u.behind>1?'s':''} available — latest: ${u.latest_message}`;
    if(u.dirty?.length)t+=` · You have edited ${u.dirty.length} file(s); the update stops safely if they conflict.`;
    if(u.job_running)t+=' · A world job is running; it keeps going during the restart.';return t;}
  return `Up to date · ${u.current} · ${u.current_message}`+(u.error?` (${u.error})`:'');
}
function renderUpdate(){
  const u=updateInfo;if(!u)return;
  el('update-status').textContent=describeUpdate(u);
  el('update-apply').disabled=!(u.available&&u.behind);
  const hb=el('update-btn');hb.hidden=!(u.available&&u.behind);hb.textContent=`Update and restart (${u.behind})`;
  const last=u.last,key='roc.update.seen';
  if(last?.at&&localStorage.getItem(key)!==String(last.at)){
    localStorage.setItem(key,String(last.at));
    const s=document.getElementById('status');
    s.textContent=(last.error?'⚠ Update: '+last.error:'✓ '+(last.messages||[]).join(' '))+(last.changes?.length&&!last.error?' New: '+last.changes.slice(0,3).join('; '):'');
    s.classList.toggle('warn',!!last.error);s.classList.toggle('good',!last.error);
  }
}
async function applyUpdate(){
  if(globalThis.rocActivity && (!globalThis.rocActivity.known||globalThis.rocActivity.busy)){alert('A job is active or its status is unknown. Check Studio activity before restarting.');return;}
  if(!confirm('Update ROC Studio now? It downloads the latest version, restarts Studio and reloads this page. Your saved world and downloads are kept.'))return;
  const before=updateInfo?.started_at;el('update-overlay').hidden=false;
  try{const r=await fetch('/api/system/update',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Update could not start');}
  catch(e){el('update-overlay').hidden=true;alert(e.message);return;}
  const started=Date.now();
  const poll=async()=>{
    el('update-progress').textContent='Update in progress · '+fmtDuration((Date.now()-started)/1000)+' elapsed · waiting for Studio to reconnect.';
    try{const h=await fetch('/api/health',{cache:'no-store'}).then(r=>r.json());if(h.started_at&&h.started_at!==before){location.reload();return;}}catch(e){}
    if(Date.now()-started>8*60*1000){el('update-progress').textContent='ROC Studio did not come back. Double-click START-ROCBOTTOM.cmd, and see logs\\update.log in the world folder.';return;}
    setTimeout(poll,1500);
  };setTimeout(poll,2500);
}
el('update-check').onclick=async()=>{globalThis.rocButtonBusy?.(el('update-check'),'Checking GitHub…',true);el('update-status').textContent='Checking GitHub…';try{await checkUpdates(true);}finally{globalThis.rocButtonBusy?.(el('update-check'),'',false);el('update-check').disabled=false;}};
el('update-apply').onclick=el('update-btn').onclick=applyUpdate;
checkUpdates(true);setInterval(()=>checkUpdates(false),15*60*1000);
refreshSnapshot();loadRegions();
if(typeof module!=='undefined')module.exports={describeJob,fmtBytes,fmtDuration,describeUpdate,describeTools,describeExport,focusChunks,groupedExportAreas};

