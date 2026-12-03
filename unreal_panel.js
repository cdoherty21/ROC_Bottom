'use strict';
(function(){
  const byId=id=>document.getElementById(id);
  const actions=['build','retry','play','edit','preview','play_preview'];
  let submitting=false, error='', initial=true;
  function render(s){
    const connected=!!(s.project&&s.editor), blocked=submitting||s.state==='running'||s.process_running||window.rocActivity?.busy;
    byId('unreal-project').textContent=s.project?'Project: '+s.project:'Unreal project not found.';
    byId('unreal-editor').textContent=s.editor?'Editor: '+s.editor:'Unreal editor not found.';
    if(initial){byId('unreal-connection').open=!connected;initial=false;}
    for(const kind of ['project','editor']){
      const input=byId('unreal-'+kind+'-path');
      if(!input.value&&s[kind])input.value=s[kind];
      byId('unreal-'+kind+'-browse').disabled=blocked;
      byId('unreal-'+kind+'-save').disabled=blocked;
    }
    byId('unreal-status').textContent=error||(!connected?'Connect the missing file using Browse below.':s.message||(s.last?'Previous native build available.':'Ready to build Liberty Pole.'));
    for(const action of actions){
      const available=action==='build'||(action==='retry'?s.retry_available:['preview','play_preview'].includes(action)?s.preview:s.last);
      byId('unreal-'+action).disabled=!connected||blocked||!available;
    }
  }
  async function refresh(){
    if(submitting)return;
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
      byId('unreal-status').textContent=action==='build'?'Starting the Liberty Pole build…':action==='retry'?'Reusing Blender files…':'Launching Unreal…';
      try{
        const r=await fetch('/api/unreal/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});
        const data=await r.json();if(!r.ok)throw Error(data.error||'Unreal action failed.');
      }catch(e){error=e.message;}
      finally{submitting=false;await refresh();}
    };
  }
  for(const kind of ['project','editor']){
    for(const method of ['browse','save']){
      byId('unreal-'+kind+'-'+method).onclick=async()=>{
        if(submitting)return;
        submitting=true;error='';
        try{
          const body={kind};
          if(method==='save')body.path=byId('unreal-'+kind+'-path').value;
          const r=await fetch('/api/unreal/connection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
          const data=await r.json();
          if(!r.ok)throw Error(data.error||'Connection failed.');
          if(data[kind])byId('unreal-'+kind+'-path').value=data[kind];
        }catch(e){error=e.message;}
        finally{submitting=false;await refresh();}
      };
    }
  }
  async function poll(){try{await refresh();}finally{setTimeout(poll,2000);}}
  poll();
})();


