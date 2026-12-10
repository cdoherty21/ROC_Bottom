'use strict';
// ROC Studio > Assets > "RealityScan building models" (world_realityscan.py, job kind "reconstruct").
// Shows the hardware check, photo inputs, alignment, per-building coverage and the quality gate honestly:
// a finished job or a passing gate is never shown as visual approval.
(function(){
  const $=id=>document.getElementById(id);
  if(!$('recon-card'))return;
  const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const mb=b=>b?(b/1048576).toFixed(b>1e8?0:1)+' MB':'0 MB';
  let busy=false;
  function render(s){
    const hw=s.hardware||{},st=hw.stages||{},rs=hw.realityscan;
    $('recon-hardware').innerHTML=rs
      ?`RealityScan ${esc(rs.version||'')} found. Align photos: ${st.align?'yes':'no'} · preview mesh: ${st.preview_mesh?'yes':'no'} · textured models: ${st.texture?'yes':'<b>no</b>'}`+
       (hw.problems?.length?'<br><small>'+hw.problems.map(esc).join('<br>')+'</small>':'')
      :'RealityScan not found. Install it free from the Epic Games Launcher, or set ROC_REALITYSCAN.';
    const i=s.inputs,a=s.alignment,g=s.georef,sum=s.summary;
    const lines=[];
    if(i)lines.push(`Photos: ${i.images} (${Object.entries(i.by_kind||{}).map(([k,v])=>v+' '+esc(k)).join(', ')}). Licences: ${(i.licences||[]).map(esc).join(', ')}${i.share_alike?' — models from CC BY-SA photos must keep attribution and share-alike':''}.`);
    if(a)lines.push(`Alignment: ${a.registered} of ${a.images} photos registered in RealityScan${a.components?` (${a.components} components; the largest is used)`:''}${a.reused?' — reused from cache':''}.`);
    if(g)lines.push(g.error?`Georeference failed: ${esc(g.error)}`:`Georeference: ${g.inliers}/${g.used} cameras, residual ${g.rms_m} m (from ${esc(g.rotation_from)}).`);
    if(sum)lines.push(`Buildings in block: ${sum.buildings_in_block}. Coverage good/partial/insufficient: ${sum.coverage.good}/${sum.coverage.partial}/${sum.coverage.insufficient}. Reconstructed: ${sum.reconstructed} (textured ${sum.textured}). Passed automated checks: ${sum.passed_gate}. Visually approved: ${sum.visually_reviewed}. Using the fallback look: ${sum.fallback}.`);
    lines.push(`Disk used: ${mb(s.disk_bytes)}.`);
    $('recon-summary').innerHTML=lines.map(l=>'<p>'+l+'</p>').join('');
    const rows=Object.values(s.buildings||{}).filter(b=>(s.block?.buildings||[]).includes(b.id)).sort((x,y)=>(y.coverage?.coverage||0)-(x.coverage?.coverage||0));
    $('recon-table').innerHTML=rows.length?'<table><thead><tr><th>Building</th><th>Coverage</th><th>Photos</th><th>Registered</th><th>Model</th><th>Checks</th><th></th></tr></thead><tbody>'+rows.map(b=>{
      const c=b.coverage||{},gate=b.gate||{};
      const model=b.state==='complete'?`${esc(b.quality)}${b.textured?', textured':', untextured'}`:esc(b.state);
      const checks=gate.passed?'passed (not yet reviewed)':(gate.reasons||[]).map(esc).join('; ');
      const review=b.state==='complete'?`<button data-id="${esc(b.id)}" data-v="approved">Approve</button> <button data-id="${esc(b.id)}" data-v="rejected">Reject</button>${b.review?' '+esc(b.review):''}`:'';
      return `<tr><td>${esc(b.name||'')}<br><code>${esc(b.id)}</code></td><td>${esc(c.rating)} ${Math.round(100*(c.coverage||0))}%</td><td>${c.images??0}</td><td>${b.registered_images??0}</td><td>${model}</td><td><small>${checks}</small></td><td>${review}</td></tr>`;}).join('')+'</tbody></table>':'<p class="muted">No reconstruction run yet.</p>';
    $('recon-start').disabled=busy||!st.align||window.rocActivity?.busy;
  }
  async function refresh(){
    try{const r=await fetch('/api/recon/status',{cache:'no-store'});if(r.ok)render(await r.json());}
    catch{ $('recon-hardware').textContent='Reconstruction status unavailable.'; }
  }
  $('recon-start').onclick=async()=>{
    busy=true;$('recon-start').disabled=true;$('recon-note').textContent='Starting…';
    try{const r=await fetch('/api/recon/start',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const d=await r.json();
      $('recon-note').textContent=r.ok?'Running — progress is under Jobs.':(d.error||'Could not start.');}
    catch(e){$('recon-note').textContent=e.message;}
    busy=false;refresh();
  };
  $('recon-table').onclick=async e=>{
    const b=e.target.closest('button[data-id]');if(!b)return;
    const r=await fetch('/api/recon/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:b.dataset.id,verdict:b.dataset.v})});
    $('recon-note').textContent=r.ok?'Review saved.':'Review failed.';refresh();
  };
  refresh();setInterval(refresh,15000);
})();
