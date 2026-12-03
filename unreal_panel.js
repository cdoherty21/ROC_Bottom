'use strict';
(function(){
  const byId=id=>document.getElementById(id);
  const actions=['build','play','edit','preview','play_preview'];
  let submitting=false, error='';
  function render(s){
    const connected=!!(s.project&&s.editor), blocked=submitting||s.state==='running'||s.process_running||window.rocActivity?.busy;
    byId('unreal-project').textContent=connected?'Connected to '+s.project:'Unreal project or installation not found. See README → Unreal setup.';
    byId('unreal-status').textContent=error||s.message||(s.last?'Previous native build available.':'Ready to build Liberty Pole.');
    for(const action of actions){
      const available=action==='build'||(['preview','play_preview'].includes(action)?s.preview:s.last);
      byId('unreal-'+action).disabled=!connected||blocked||!available;
    }
  }
  async function refresh(){
    try{
      const r=await fetch('/api/unreal/status',{cache:'no-store'});
      if(!r.ok)throw Error('Unreal status unavailable.');
      render(await r.json());
    }catch(e){byId('unreal-status').textContent=e.message;for(const action of actions)byId('unreal-'+action).disabled=true;}
  }
  for(const action of actions){
    byId('unreal-'+action).onclick=async()=>{
      if(submitting)return;
      submitting=true;error='';
      for(const name of actions)byId('unreal-'+name).disabled=true;
      byId('unreal-status').textContent=action==='build'?'Starting the Liberty Pole build…':'Launching Unreal…';
      try{
        const r=await fetch('/api/unreal/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});
        const data=await r.json();if(!r.ok)throw Error(data.error||'Unreal action failed.');
      }catch(e){error=e.message;}
      finally{submitting=false;await refresh();}
    };
  }
  async function poll(){try{await refresh();}finally{setTimeout(poll,2000);}}
  poll();
})();
