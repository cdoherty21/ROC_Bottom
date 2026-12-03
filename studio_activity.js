'use strict';
// Shared backend-backed activity display. No invented percentages or ETA.
(function(){
  const activeStates=new Set(['starting','running','waiting to retry','paused']);
  function describe(data){
    const rows=[];
    for(const [key,title] of [['world','World job'],['photos','Images'],['development','Development'],['audit','Audit'],['unreal','Unreal']]){
      const j=data[key]||{},state=j.state||'idle';
      if(state==='idle')continue;
      let label=({starting:'Starting',running:'Working',paused:'Paused','waiting to retry':'Waiting to retry',complete:'Completed',review_required:'Pass finished — review required',needs_attention:'Needs attention',failed:'Failed',interrupted:'Interrupted',cancelled:'Cancelled'})[state]||state;
      const checks=j.checks||[];
      if(key==='audit'&&state==='complete'&&checks.some(c=>c.state==='fail'))label='Finished — failed checks';
      else if(key==='audit'&&state==='complete'&&checks.some(c=>['warn','skip'].includes(c.state)))label='Finished — warnings or skipped checks';
      const active=activeStates.has(state);
      const stage=j.stage||j.phase||j.message||'';
      const percent=key==='audit'||!(j.total>0)||!Number.isFinite(j.done)?null:Math.min(100,Math.max(0,100*j.done/j.total));
      const count=key==='audit'?checks.length+' checks reported':j.total>0&&key!=='world'?j.done+'/'+j.total+' processed':'';
      const detail=[stage,count,percent!=null&&key==='world'?percent.toFixed(1)+'%':'',j.target||'',j.error||'',j.errors?.length?j.errors.length+' errors':'',j.warnings?.length?j.warnings.length+' warnings':''].filter(Boolean).join(' · ');
      rows.push({key,active,percent,text:title+': '+label+(detail?' · '+detail:'')});
    }
    return rows;
  }
  if(typeof module!=='undefined')module.exports={describe};
  if(typeof window==='undefined')return;
  const lines=document.getElementById('activity-lines'),meter=document.getElementById('activity-progress'),hint=document.getElementById('activity-hint');
  let busy=false,known=false;
  window.rocActivity={get busy(){return busy},get known(){return known}};
  function buttonBusy(button,label,on){
    if(!button)return;
    if(on){if(!button.dataset.idleLabel)button.dataset.idleLabel=button.textContent;button.textContent=label;button.setAttribute('aria-busy','true');button.disabled=true;}
    else if(button.dataset.idleLabel){button.textContent=button.dataset.idleLabel;delete button.dataset.idleLabel;button.removeAttribute('aria-busy');}
  }
  window.rocButtonBusy=buttonBusy;
  async function poll(){
    try{
      const r=await fetch('/api/studio/activity',{cache:'no-store'});if(!r.ok)throw Error('Status unavailable');
      const rows=describe(await r.json()),running=rows.filter(x=>x.active);busy=running.length>0;known=true;
      const message=(rows.length?rows.map(x=>x.text).join('  |  '):'Idle — no background jobs running.');
      if(lines.textContent!==message)lines.textContent=message;
      meter.hidden=!busy;
      if(busy&&running[0].percent!=null&&running.length===1)meter.value=running[0].percent;else meter.removeAttribute('value');
      hint.textContent=busy?'A job is active. Keep the Studio console open. You can browse other Studio panels.':'No active background jobs. Completed results remain available in the relevant panels.';
    }catch(e){known=false;lines.textContent='Status connection lost — job state unknown.';hint.textContent='Keep Studio open while reconnecting; do not assume the job stopped.';meter.hidden=!busy;meter.removeAttribute('value');}
    finally{setTimeout(poll,busy||!known?1000:2500);}
  }
  window.addEventListener('beforeunload',e=>{if(busy||!known){e.preventDefault();e.returnValue='';}});
  poll();
})();

