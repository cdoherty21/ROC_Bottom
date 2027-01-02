import { OutdoorChallenge, supportedOutdoorActivities } from './outdoor_challenge_core.js?v=5abae64f22';
import { chassisSpeed, speedValue } from './driving_core.js?v=5abae64f22';
export { supportedOutdoorActivities };
const PALETTE={asphalt:'#313c41',stripe:'#b4afa0',wall:'#9c8665'};
const label={
 SM12:{title:'Snow Business',venue:'Fictional Webster practice lot',detail:'Drive the plow over all four snowy lanes. Avoid bollards, clear at least 85%, then stop. Coverage is measured on this practice lot only.'},
 SM14:{title:'Fastest in the 585',venue:'Fictional Henrietta closed course',detail:'Follow the numbered checkpoints in order. Then brake and park completely in the green bay. Collisions and time reduce your score.'}
};
function drawBoard(canvas,s){
 const g=canvas.getContext('2d');if(!g)return;
 const W=canvas.width,H=canvas.height,P=16,b=s.arena.limits,scale=Math.min((W-P*2)/(b.maxX-b.minX),(H-P*2)/(b.maxY-b.minY));
 const px=x=>W/2+x*scale,py=y=>H/2-y*scale;
 const rect=(x,y,w,h)=>g.fillRect(px(x),py(y+h),w*scale,h*scale);
 const circle=(x,y,r,fill,stroke=null)=>{g.beginPath();g.arc(px(x),py(y),r*scale,0,Math.PI*2);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.stroke();}};
 g.fillStyle='#161e21';g.fillRect(0,0,W,H);
 g.fillStyle=PALETTE.asphalt;rect(b.minX,b.minY,b.maxX-b.minX,b.maxY-b.minY);
 // Subtle deterministic surface flecks; no photos, no map or world assets.
 g.fillStyle='#455156';
 for(let i=0;i<210;i++){let x=((i*47)%761)*.1-38,y=((i*109)%459)*.1-23;g.fillRect(px(x),py(y),i%3+1,1);}
 g.strokeStyle=PALETTE.wall;g.lineWidth=5;
 g.strokeRect(px(b.minX),py(b.maxY),(b.maxX-b.minX)*scale,(b.maxY-b.minY)*scale);
 if(s.id==='SM12'){
  for(const t of s.snow)if(!t.cleared){
   g.fillStyle=(Math.round(t.x+t.y)&1)?'#dce7e9':'#cad9df';rect(t.x-.48,t.y-.48,.96,.96);
  }
  for(const p of s.arena.obstacles){circle(p.x,p.y,.65,'#182023');circle(p.x,p.y,.40,'#f3bc55');circle(p.x,p.y,.20,'#62625d');}
  g.fillStyle='#cad9df';g.font='bold 12px system-ui';g.textAlign='left';g.fillText('Fictional practice lot · snow coverage grid',px(-18),py(7));
 }else{
  const gates=s.arena.gates,park=s.arena.park;
  g.strokeStyle='#dfce9c55';g.lineWidth=3;g.setLineDash([12,10]);g.beginPath();g.moveTo(px(s.arena.start.x),py(s.arena.start.y));for(const p of [...gates,park])g.lineTo(px(p.x),py(p.y));g.stroke();g.setLineDash([]);
  gates.forEach((p,i)=>{
   const passed=i<s.stage,active=i===s.stage;
   circle(p.x,p.y,p.r,active?'#eabb6333':passed?'#87b28622':'#9ea9a322',active?'#ffde91':passed?'#80b68a':'#a6b0a5');
   g.font='bold 16px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle=active?'#ffedbf':passed?'#aac6aa':'#bec4c1';g.fillText(String(i+1),px(p.x),py(p.y));
  });
  g.fillStyle=s.stage===gates.length?'#73ab7477':'#567d5c44';rect(park.x-park.halfLength,park.y-park.halfWidth,park.halfLength*2,park.halfWidth*2);
  g.strokeStyle='#91c69a';g.lineWidth=2;g.strokeRect(px(park.x-park.halfLength),py(park.y+park.halfWidth),park.halfLength*2*scale,park.halfWidth*2*scale);
  g.fillStyle='#c6e4cb';g.font='bold 11px system-ui';g.textAlign='center';g.fillText('PARK',px(park.x),py(park.y+3));
 }
 const v=s.car,d=s.dims;
 g.save();g.translate(px(v.x),py(v.y));g.rotate(-v.heading);const w=d.len*scale,h=d.width*scale;
 // Vehicle top view with wheel shadows, lamps and windshield.
 g.fillStyle='#0a1215aa';g.fillRect(-w/2+3,-h/2+4,w,h);
 g.fillStyle='#111719';for(const x of [-w*.29,w*.29])for(const y of [-h*.52,h*.52])g.fillRect(x-w*.10,y-h*.10,w*.20,h*.20);
 g.fillStyle=s.kind==='plow'?'#d87435':'#81b0bf';g.fillRect(-w/2,-h/2,w,h);
 g.fillStyle=s.kind==='plow'?'#d5a075':'#b5d4d8';g.fillRect(-w*.15,-h*.37,w*.28,h*.74);
 g.fillStyle='#1e363d';g.fillRect(w*.13,-h*.38,w*.12,h*.76);g.fillRect(-w*.22,-h*.38,w*.09,h*.76);
 g.fillStyle='#ece2b4';g.fillRect(w*.43,-h*.46,w*.055,h*.22);g.fillRect(w*.43,h*.24,w*.055,h*.22);
 g.fillStyle='#b23c30';g.fillRect(-w*.49,-h*.46,w*.05,h*.22);g.fillRect(-w*.49,h*.24,w*.05,h*.22);
 if(s.id==='SM12'){g.fillStyle=s.bladeDown?'#dca341':'#8b9698';g.fillRect(w*.38,-h*.55,w*.12,h*1.1);}
 g.restore();
}
const css=`
.roc-outdoor{position:fixed;inset:0;display:grid;place-items:center;padding:max(12px,env(safe-area-inset-top)) 12px;background:#0b151beF;color:#eff4f3;z-index:2147481500;font:15px/1.4 system-ui,sans-serif;overflow:auto;touch-action:manipulation}
.roc-outdoor-card{width:min(800px,100%);box-sizing:border-box;margin:auto;background:#18252d;border:1px solid #657875;border-radius:14px;padding:clamp(12px,2vw,24px);box-shadow:0 16px 60px #000}
.roc-outdoor h2{font-size:clamp(20px,4vw,30px);line-height:1.1;margin:0 0 5px;color:#f6deb0}
.roc-outdoor p{margin:5px 0 12px;color:#becdcb;font-size:13px}
.roc-outdoor canvas{width:100%;max-height:46vh;aspect-ratio:760/470;object-fit:contain;display:block;border:1px solid #657875;border-radius:6px;box-sizing:border-box;background:#161e21}
.roc-outdoor-stats{margin:8px 0;font:600 14px/1.35 system-ui;min-height:2.7em}
.roc-outdoor-buttons{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0}
.roc-outdoor-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.roc-outdoor button,.roc-outdoor select{font:inherit;color:#f3f3eb;padding:9px;min-height:42px;background:#263b44;border:1px solid #758b85;border-radius:6px;cursor:pointer;touch-action:none}
.roc-outdoor button:hover,.roc-outdoor button:focus-visible,.roc-outdoor button[data-held="1"]{background:#516f78;outline:2px solid #f6deb0;outline-offset:1px}
.roc-outdoor button.primary{background:#d7bd8e;color:#16232a;font-weight:700}
.roc-outdoor kbd{color:#f6deb0}
@media(max-width:520px){.roc-outdoor{font-size:13px}.roc-outdoor button{padding:6px}.roc-outdoor p{font-size:12px}.roc-outdoor canvas{max-height:42vh}}
`;
export function openOutdoorActivity(missionId,{host=document.body,onFinish=()=>{},onCancel=()=>{}}={}){
 if(!supportedOutdoorActivities.has(missionId)||!host?.append)return null;
 const d=host.ownerDocument||document,w=d.defaultView||window,info=label[missionId];
 const modal=d.createElement('div');modal.className='roc-outdoor';modal.role='dialog';modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label',info.title);
 modal.innerHTML='<style>'+css+'</style><section class="roc-outdoor-card"><h2></h2><p class="venue"></p><p class="detail"></p><canvas width="760" height="470" aria-label="Practice course, top-down game view"></canvas><div class="roc-outdoor-stats" aria-live="polite"></div><div class="roc-outdoor-buttons"><button data-control="left">◀ Steer</button><button data-control="forward">▲ Gas</button><button data-control="backward">▼ Brake / reverse</button><button data-control="right">Steer ▶</button><button data-control="handbrake">Handbrake</button><button class="blade">Blade: down</button></div><p class="controls"></p><div class="roc-outdoor-actions"><button class="primary start">Start practice</button><button class="retry" hidden>Retry</button><button class="claim" hidden>Return with score</button><button class="cancel">Leave</button><label class="carChoice">Practice car <select><option value="sedan">Sedan</option><option value="hatch">Compact</option></select></label></div></section>';
 const $=s=>modal.querySelector(s),canvas=$('canvas'),stats=$('.roc-outdoor-stats'),start=$('.start'),retry=$('.retry'),claim=$('.claim'),blade=$('.blade'),selection=$('select');
 $('h2').textContent=info.title;$('.venue').textContent=info.venue+' · Optional overhead simulation (not a public road)';$('.detail').textContent=info.detail;
 $('.controls').textContent='W/S or ↑/↓ accelerate/brake/reverse, A/D or ←/→ steer, Space handbrake'+(missionId==='SM12'?', P plow blade.':'.')+' Standard gamepad and touch buttons also work.';
 blade.hidden=missionId!=='SM12';$('.carChoice').hidden=missionId!=='SM14';
 let scene=new OutdoorChallenge(missionId),running=false,closed=false,frame=0,last=null,prevBlade=false,notified=false,focused=true;
 const keys=new Set(),pressed=new Map(),priorFocus=d.activeElement;
 const map={w:'forward',arrowup:'forward',s:'backward',arrowdown:'backward',a:'left',arrowleft:'left',d:'right',arrowright:'right',' ':'handbrake'};
 const buttons=[...modal.querySelectorAll('[data-control]')],clear=()=>{keys.clear();pressed.clear();for(const b of buttons)delete b.dataset.held;};
 const active=n=>keys.has(n)||[...pressed.values()].includes(n);
 const toggleBlade=()=>{if(missionId==='SM12'&&!scene.finished){scene.setBlade(!scene.bladeDown);blade.textContent='Blade: '+(scene.bladeDown?'down':'up');if(!running)drawBoard(canvas,scene);}};
 function readInput(){
  let pad=null;try{pad=Array.from(w.navigator?.getGamepads?.()||[]).find(x=>x?.connected&&x.mapping==='standard');}catch{}
  const val=(i)=>pad?.buttons?.[i]?.value||0,axis=pad?.axes?.[0]||0;
  const b=val(2)>.7;if(b&&!prevBlade)toggleBlade();prevBlade=b;
  return {throttle:active('forward')?1:val(7),brake:active('backward')?1:val(6),steer:active('left')?1:active('right')?-1:Math.abs(axis)>.13?-axis:0,handbrake:active('handbrake')||val(0)>.6};
 }
 function close(){
  if(closed)return;closed=true;running=false;clear();w.cancelAnimationFrame(frame);
  d.removeEventListener('keydown',keyDown,true);d.removeEventListener('keyup',keyUp,true);d.removeEventListener('visibilitychange',blur);w.removeEventListener('blur',pause);w.removeEventListener('focus',resume);
  modal.remove();if(priorFocus?.isConnected)priorFocus.focus();
 }
 function cancel(){if(closed)return;close();onCancel();}
 function keyDown(e){if(closed)return;const k=e.key.toLowerCase(),a=map[k];if(e.target?.tagName==='SELECT'&&k!=='escape')return;if(!running&&k===' '&&e.target?.tagName==='BUTTON')return;
  if(k==='escape'){e.preventDefault();e.stopImmediatePropagation();cancel();return;}
  if(a||k==='p'){e.preventDefault();e.stopImmediatePropagation();if(a)keys.add(a);else if(!e.repeat)toggleBlade();}
 }
 function keyUp(e){if(closed)return;const a=map[e.key.toLowerCase()];if(a){keys.delete(a);e.preventDefault();e.stopImmediatePropagation();}}
 function blur(){clear();last=null;prevBlade=false;}
 function pause(){focused=false;blur();}
 function resume(){focused=true;blur();}
 for(const b of buttons){
  const a=b.dataset.control;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);pressed.set(e.pointerId,a);b.dataset.held='1';});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{pressed.delete(e.pointerId);if(!active(a))delete b.dataset.held;});
  // Focused button keyboard use for accessibility: press Space/Enter to hold
  // movement while the key is held; normal game keys remain global.
  b.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();keys.add(a);b.dataset.held='1';}});
  b.addEventListener('keyup',e=>{if(e.key==='Enter'){keys.delete(a);delete b.dataset.held;}});
 }
 blade.onclick=toggleBlade;$('.cancel').onclick=cancel;
 function begin(){scene=new OutdoorChallenge(missionId,{kind:selection.value});running=true;notified=false;focused=true;clear();last=null;start.hidden=true;retry.hidden=true;claim.hidden=true;selection.disabled=true;blade.textContent='Blade: down';modal.tabIndex=-1;modal.focus();drawBoard(canvas,scene);}
 start.onclick=retry.onclick=begin;
 selection.onchange=()=>{if(!running){scene=new OutdoorChallenge(missionId,{kind:selection.value});drawBoard(canvas,scene);}};
 claim.onclick=()=>{if(closed||notified||!scene.finished?.success)return;notified=true;const result=scene.finished;close();onFinish(result);};
 function loop(now){
  if(closed)return;
  const dt=last===null?0:Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  const wasRunning=running;if(running&&!d.hidden&&focused){scene.tick(dt,readInput());}
  if(scene.finished&&running){running=false;retry.hidden=false;claim.hidden=!scene.finished.success;selection.disabled=false;clear();}
  const progress=missionId==='SM12'?'Snow '+Math.round(scene.coverage*100)+'% clear':'Gates '+scene.stage+'/'+scene.arena.gates.length;
  const s=scene.finished?scene.finished.reason+' Score '+scene.finished.score+'.':progress+' · '+speedValue(chassisSpeed(scene.car))+' MPH · '+Math.max(0,Math.ceil(scene.arena.limit-scene.elapsed))+'s remaining · '+scene.collisions+' contacts. '+scene.goal;
  if(stats.textContent!==s)stats.textContent=s;
  if(wasRunning)drawBoard(canvas,scene);frame=w.requestAnimationFrame(loop);
 }
 d.addEventListener('keydown',keyDown,true);d.addEventListener('keyup',keyUp,true);d.addEventListener('visibilitychange',blur);w.addEventListener('blur',pause);w.addEventListener('focus',resume);
 host.append(modal);drawBoard(canvas,scene);start.focus();frame=w.requestAnimationFrame(loop);
 return {close};
}
