'use strict';
// "One world, two ways to play": Play Browser Build / Build / Open in Unreal, build version and
// date, area, quality and shared-world search. Kept separate from world_panel.js (map + jobs).
(function(){
  const $=id=>document.getElementById(id);
  const QKEY='roc.quality.v1';
  let browser=null, unreal=null, unrealBusy=false, searchTimer=0;

  function when(iso){
    if(!iso)return '';
    const d=new Date(iso);
    return isNaN(d)?iso:d.toLocaleString([], {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  }
  function quality(){return $('browser-quality').value||'auto';}
  function playUrl(extra){
    const q=new URLSearchParams({quality:quality(),area:$('browser-area').value||'liberty-pole'});
    const perf=$('performance');
    q.set('profile',perf&&perf.value==='Workstation'?'Workstation':'Laptop');
    for(const [k,v] of Object.entries(extra||{}))q.set(k,v);
    return '/play/latest?'+q;
  }
  // The Play buttons are real links to /play/latest (target=_blank), so they open the game even if a
  // pop-up blocker is on or this script failed to load. On click we only refresh the link's address
  // with the chosen quality/area/profile before the browser follows it. /play/latest redirects
  // (no-store) to the newest build, so the tab never shows an old or cached build.
  function linkPlay(a,extra){
    const fresh=()=>{a.href=playUrl(extra);};
    fresh();
    for(const ev of ['pointerdown','focus','click'])a.addEventListener(ev,fresh);
    a.addEventListener('click',()=>{$('browser-build-info').textContent='Opening the browser build in a new tab… (if no tab appears, open '+location.origin+'/play/latest)';});
    return a;
  }

  function describeBrowser(s){
    const out={info:'',failed:'',canPlay:true,building:false};
    const l=s&&s.latest;
    out.building=!!(s&&s.state&&s.state.state==='running');
    if(l)out.info=`Browser build ${l.label} · ${when(l.built_at)} · ${l.area_label||l.area}`+(out.building?' · rebuilding…':' · ready');
    else out.info=out.building?'Building the first browser build…':'No browser build yet: the first Play builds one (a few seconds).';
    if(s&&s.state&&s.state.state==='failed')out.failed=s.state.message;
    else if(s&&s.failed)out.failed=`Browser build ${s.failed.label} failed: ${String(s.failed.error).replace(/[.\s]+$/,'')}.`+(l?` Build ${l.label} (${when(l.built_at)}) is still ready to play.`:' No earlier build is available.');
    out.stale=!!(l&&s.world_hash&&l.world_hash!==s.world_hash);
    if(out.stale&&!out.building)out.info+=' · the shared world changed since; Play rebuilds it first';
    if(out.building&&s.state.message)out.info+=` (${s.state.message})`;
    return out;
  }
  function describeUnreal(s){
    if(!s)return {text:'Unreal status unavailable.',action:null};
    const connected=!!(s.project&&s.editor);
    const busy=s.state==='running'||s.process_running;
    const last=s.last, fresh=!!(last&&last.world_hash&&s.world_hash&&last.world_hash===s.world_hash);
    if(!connected)return {text:'Unreal is not connected on this computer. Build / Open in Unreal opens the Play tab so you can connect your project.',action:'connect'};
    if(busy)return {text:s.message||'Unreal is busy with a build.',action:null};
    if(fresh)return {text:`Unreal level is up to date with the shared world${last.built_at?' (built '+when(last.built_at)+')':''}. The button opens it.`,action:'play'};
    if(last)return {text:'The shared world changed since the last Unreal level. The button builds a new level (earlier levels are kept).',action:'build'};
    return {text:'No Unreal level yet. The button builds one from the shared world.',action:'build'};
  }

  function render(){
    const b=describeBrowser(browser);
    $('browser-build-info').textContent=b.info;
    $('browser-failed').hidden=!b.failed;$('browser-failed').textContent=b.failed;
    $('browser-rebuild').disabled=b.building;
    const u=describeUnreal(unreal);
    $('unreal-summary').textContent=u.text;
    for(const id of ['play-unreal','play-unreal-2'])$(id).disabled=unrealBusy||u.action===null;
    const areas=(browser&&browser.areas)||[];
    const sel=$('browser-area');
    if(areas.length&&sel.options.length!==areas.length){
      sel.replaceChildren(...areas.map(a=>new Option(a.label,a.id)));
      sel.value=browser.default_area;
    }
  }
  async function refresh(){
    try{const r=await fetch('/api/browser-build',{cache:'no-store'});if(r.ok)browser=await r.json();}catch(e){}
    try{const r=await fetch('/api/unreal/status',{cache:'no-store'});if(r.ok)unreal=await r.json();}catch(e){}
    render();
  }
  async function poll(){try{await refresh();}finally{setTimeout(poll,browser&&browser.state&&browser.state.state==='running'?1000:4000);}}

  async function rebuild(){
    $('browser-rebuild').disabled=true;
    try{
      const r=await fetch('/api/browser-build',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({area:$('browser-area').value})});
      const data=await r.json();if(!r.ok)throw Error(data.error||'Could not start the browser build.');
      browser=data;
    }catch(e){$('browser-failed').hidden=false;$('browser-failed').textContent=e.message;}
    render();
  }
  async function openUnreal(){
    const u=describeUnreal(unreal);
    if(u.action==='connect'){
      document.getElementById('tab-play').click();
      const c=$('unreal-connection');if(c)c.open=true;
      return;
    }
    if(!u.action)return;
    unrealBusy=true;render();
    $('unreal-summary').textContent=u.action==='play'?'Launching Unreal…':'Starting the Unreal build from the shared world…';
    try{
      const r=await fetch('/api/unreal/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:u.action})});
      const data=await r.json();if(!r.ok)throw Error(data.error||'Unreal action failed.');
    }catch(e){$('unreal-summary').textContent=e.message;}
    finally{unrealBusy=false;setTimeout(refresh,500);}
  }

  function renderResults(list){
    const ol=$('shared-results');
    ol.replaceChildren(...list.map(r=>{
      const li=document.createElement('li');
      const txt=document.createElement('span');
      txt.textContent=r.label;
      const sm=document.createElement('small');sm.className='muted';
      sm.textContent=[r.type,r.id].filter(Boolean).join(' · ');
      txt.append(sm);
      const go=document.createElement('a');go.textContent='Play here';go.className='button';
      go.target='_blank';go.rel='noopener';linkPlay(go,{goto:r.id});
      li.append(txt,go);return li;
    }));
  }
  async function search(){
    const q=$('shared-search').value.trim();
    if(!q){renderResults([]);return;}
    try{
      const r=await fetch('/api/shared/search?'+new URLSearchParams({q,area:$('browser-area').value}),{cache:'no-store'});
      const data=await r.json();renderResults(data.results||[]);
    }catch(e){renderResults([]);}
  }

  const saved=(()=>{try{return localStorage.getItem(QKEY);}catch(e){return null;}})();
  if(saved==='low'||saved==='auto')$('browser-quality').value=saved;
  $('browser-quality').onchange=()=>{try{localStorage.setItem(QKEY,quality());}catch(e){}};
  for(const id of ['play-browser','play-browser-2','play-3d'])linkPlay($(id));
  $('browser-quality').addEventListener('change',()=>{for(const id of ['play-browser','play-browser-2','play-3d'])$(id).href=playUrl();});
  for(const id of ['play-unreal','play-unreal-2'])$(id).onclick=openUnreal;
  $('browser-rebuild').onclick=rebuild;
  $('shared-search').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,180);};
  for (const [id,title] of [['sibley','Sibley'],['liberty','Liberty Pole']]) {
    const install = $(id+'-install');
    async function refreshInstall(start=false) {
      install.disabled = true;
      const label = $(id+'-state');
      try {
        const response = await fetch('/api/facades/'+id,start ? {method:'POST',headers:{'Content-Type':'application/json'}} : {});
        const data = await response.json();
        if (!response.ok || data.error) throw new Error(data.error || 'Photo service unavailable.');
        if (data.state === 'running') {
          label.textContent = 'Preparing wall textures…';
          setTimeout(()=>refreshInstall(),1800);
          return;
        }
        install.disabled = data.state === 'installed';
        install.textContent = install.disabled ? 'Photos installed' : 'Install '+title+' photos';
        label.textContent = install.disabled ? 'Open or reload Play Browser Build to see the materials.' : '';
      } catch (e) {
        label.textContent = e.message;
        install.disabled = false;
      }
    }
    if (install) {
      install.onclick = ()=>refreshInstall(true);
      refreshInstall();
    }
  }
  window.rocBrowserPanel={describeBrowser,describeUnreal,playUrl};
  poll();
})();
