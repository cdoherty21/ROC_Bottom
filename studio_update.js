'use strict';
// "Update and restart" on the Studio map page (/studio). The owner reviews new work
// only through this button (AGENTS.md, Delivery), so the map page must always offer it.
// Same server API as the full Studio page: /api/system/update-check and /api/system/update.
(() => {
  function describe(u){
    if(!u)return {short:'Checking for updates…',full:'',behind:0};
    if(!u.available)return {short:'Updates unavailable',full:u.error||'Updates unavailable',behind:0};
    if(u.behind){
      let full=`${u.behind} update${u.behind>1?'s':''} available — latest: ${u.latest_message}`;
      if(u.dirty?.length)full+=` · You have edited ${u.dirty.length} file(s); the update stops safely if they conflict.`;
      if(u.job_running)full+=' · A world job is running; it keeps going during the restart.';
      return {short:`${u.behind} update${u.behind>1?'s':''} available`,full,behind:u.behind};
    }
    return {short:'Up to date',full:`Up to date · ${u.current} · ${u.current_message}`+(u.error?` (${u.error})`:''),behind:0};
  }
  function lastResult(last){
    if(!last?.at)return null;
    return last.error?'Last update failed: '+last.error:'Updated: '+(last.messages||[]).join(' ');
  }
  if(typeof module!=='undefined')module.exports={describe,lastResult};
  if(typeof document==='undefined')return;

  const header=document.querySelector('header');
  if(!header)return;
  const box=document.createElement('div');
  box.className='roc-update';
  box.innerHTML='<span class="roc-update-status" role="status" aria-live="polite">Checking for updates…</span>'+
    '<button type="button" class="roc-update-check">Check for updates</button>'+
    '<button type="button" class="roc-update-apply" hidden>Update and restart</button>';
  header.appendChild(box);
  const status=box.querySelector('.roc-update-status'),check=box.querySelector('.roc-update-check'),apply=box.querySelector('.roc-update-apply');
  let info=null,busy=false;

  function render(){
    const d=describe(info);
    status.textContent=d.short;status.title=d.full;
    apply.hidden=!(info?.available&&d.behind);
    apply.textContent=`Update and restart (${d.behind})`;
    const key='roc.update.seen',done=lastResult(info?.last);
    if(done&&localStorage.getItem(key)!==String(info.last.at)){
      localStorage.setItem(key,String(info.last.at));
      status.textContent=done;status.title=done;
    }
  }
  async function refresh(remote){
    try{const r=await fetch('/api/system/update-check?fetch='+(remote?1:0),{cache:'no-store'});info=await r.json();render();}
    catch(e){status.textContent='Could not check for updates';status.title=e.message;}
  }
  check.onclick=async()=>{
    if(busy)return;
    check.disabled=true;status.textContent='Checking GitHub…';
    try{await refresh(true);}finally{check.disabled=false;}
  };
  apply.onclick=async()=>{
    if(busy)return;
    if(!confirm('Update ROC Studio now? It downloads the latest version, restarts Studio and reloads this page. Your saved world and downloads are kept.'))return;
    busy=true;apply.disabled=check.disabled=true;
    const before=info?.started_at,started=Date.now();
    try{
      const r=await fetch('/api/system/update',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(d.error||'Update could not start');
    }catch(e){busy=false;apply.disabled=check.disabled=false;status.textContent=e.message;alert(e.message);return;}
    const poll=async()=>{
      status.textContent=`Updating… ${Math.round((Date.now()-started)/1000)} s · waiting for Studio to restart`;
      try{const h=await fetch('/api/health',{cache:'no-store'}).then(r=>r.json());if(h.started_at&&h.started_at!==before){location.reload();return;}}catch(e){}
      if(Date.now()-started>8*60*1000){status.textContent='ROC Studio did not come back. Double-click START-ROCBOTTOM.cmd; see logs\\update.log in the world folder.';return;}
      setTimeout(poll,1500);
    };
    setTimeout(poll,2500);
  };
  refresh(true);
  setInterval(()=>{if(!busy)refresh(false);},15*60*1000);
})();
