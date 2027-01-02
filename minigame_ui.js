import { supportedSideActivities,createSideActivity,advanceSideActivity,performSideAction,viewSideActivity } from './minigames.js?v=5abae64f22';
export { supportedSideActivities } from './minigames.js?v=5abae64f22';
const CSS=`
.roc-activity-shade{position:fixed;inset:0;z-index:10000;background:#111820e8;display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif;color:#f4f5f2;touch-action:manipulation;overscroll-behavior:contain}
.roc-activity-card{border:1px solid #ffffff36;border-radius:18px;width:min(100%,480px);box-sizing:border-box;padding:22px;background:linear-gradient(160deg,#273039,#16202a);box-shadow:0 18px 80px #0009;max-height:100%;overflow:auto}
.roc-activity-kicker{font-size:11px;letter-spacing:.19em;font-weight:800;color:#9ecce7;text-transform:uppercase}
.roc-activity-card h2{font-weight:800;font-size:25px;margin:4px 0 8px;color:#faf9f6;line-height:1.15}
.roc-activity-card p{font-size:14px;color:#d4dfe5;line-height:1.45;margin:7px 0 14px}
.roc-activity-card .roc-activity-note{font-weight:700;color:#faf9f6;min-height:1.5em;margin:12px 0}
.roc-activity-score{font:700 16px/1.4 system-ui;font-variant-numeric:tabular-nums;color:#cde7f5;margin:8px 0}
.roc-activity-meterlabel{font-size:12px;color:#dae2e7;margin:8px 0 4px}
.roc-activity-meter{height:28px;background:#0c131b;border-radius:7px;position:relative;border:1px solid #ffffff33;overflow:hidden}
.roc-activity-meter .safe{background:#3c936b66;border:1px solid #80ce9b;position:absolute;top:0;bottom:0;box-sizing:border-box}
.roc-activity-meter .fill{background:#4691db;height:100%;position:absolute;inset:0 auto 0 0;opacity:.85}
.roc-activity-meter .pointer{background:#faffff;position:absolute;top:0;bottom:0;width:4px;border:1px solid #000;box-sizing:border-box;transform:translateX(-50%)}
.roc-activity-actions{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 0}
.roc-activity-actions button,.roc-activity-grid button{font:700 14px/1.25 system-ui;color:#102331;box-sizing:border-box;background:#a8d8f0;border:1px solid #d7f0ff;border-radius:10px;min-height:47px;cursor:pointer;padding:9px 14px}
.roc-activity-actions button{flex:1;min-width:110px}
.roc-activity-actions button:focus-visible,.roc-activity-grid button:focus-visible{outline:3px solid #ffe6a4;outline-offset:2px}
.roc-activity-actions button:disabled{opacity:.48;cursor:default}
.roc-activity-actions .secondary{color:#e9f0f5;border-color:#ffffff47;background:#29343d;flex:0 1 auto}
.roc-activity-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:340px;margin:12px auto}
.roc-activity-grid button{height:clamp(42px,10vh,75px);font-size:13px;background:#242e38;color:#d4e0e8;border-color:#93a4b788}
.roc-activity-grid button[data-lit="true"]{background:#d4eec3;color:#153121;border-color:#faf8b4;box-shadow:inset 0 0 12px #f8ffe288}
.roc-activity-grid button[data-lit="false"]{border-style:dashed}
/* Original panel-matching schematic cards, high-contrast and phone-friendly. */
.roc-parts-reference{padding:10px 12px;background:#0e1720;border:1px solid #93a4b76a;border-radius:12px;margin:10px 0}
.roc-parts-reference strong{display:block;font:750 16px/1.3 system-ui;color:#e8f5fc}
.roc-parts-reference svg{display:block;width:min(100%,215px);height:100px;margin:5px auto}
.roc-parts-reference small{display:block;font-size:12px;color:#d4dfe5}
.roc-parts-grid{max-width:none}
.roc-parts-grid button{display:flex;flex-direction:column;align-items:center;justify-content:center;height:auto;min-height:90px;padding:4px;line-height:1.2}
.roc-parts-grid button svg{width:100%;max-width:130px;height:68px;display:block;pointer-events:none}
.roc-parts-grid button span{font-size:11px;letter-spacing:.08em}
.roc-parts-grid button:hover{background:#36546b}
.roc-activity-card [hidden]{display:none!important}
@media(max-height:550px){.roc-activity-card{padding:12px}.roc-activity-card h2{font-size:20px}.roc-activity-card p{margin:4px 0 7px}.roc-activity-actions{margin-top:8px}.roc-activity-grid{gap:5px;margin:5px auto}}
`;
function element(tag,className,text) {
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!=null)node.textContent=text;
  return node;
}
function panelDiagram(path,reference=false) {
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 160 96');svg.setAttribute('aria-hidden','true');
  const outline=document.createElementNS(ns,'path');outline.setAttribute('d',path);
  outline.setAttribute('fill-rule','evenodd');outline.setAttribute('fill',reference?'#1d3447':'#aecada');
  outline.setAttribute('stroke',reference?'#8cd2fb':'#ecf5fc');outline.setAttribute('stroke-width','2.6');
  outline.setAttribute('stroke-linejoin','round');svg.append(outline);return svg;
}
function updateText(node,text){ if(node.textContent!==String(text))node.textContent=String(text); }
function makeMeter(parent,label,range) {
  const cap=element('div','roc-activity-meterlabel',label);
  const wrap=element('div','roc-activity-meter');
  const zone=element('span','safe'),fill=element('span','fill'),pointer=element('span','pointer');
  wrap.append(zone,fill,pointer);parent.append(cap,wrap);
  if(range){zone.style.left=(range[0]*100)+'%';zone.style.width=((range[1]-range[0])*100)+'%';}
  else zone.hidden=true;
  return {
    set(value,{name=label,fillBar=false}={}){
      updateText(cap,name);const empty=value==null;
      pointer.hidden=empty||fillBar;fill.hidden=empty||!fillBar;
      if(!empty){const pct=Math.min(100,Math.max(0,value*100))+'%';pointer.style.left=pct;fill.style.width=pct;}
      wrap.setAttribute('aria-label',name);
    },
    show(visible){cap.hidden=!visible;wrap.hidden=!visible;}
  };
}
// Open only after explicit acceptance / phone button. The caller owns game input
// suppression and mission rewards; this module never changes saves or world state.
export function openSideActivity(missionId,{host=document.body,onFinish=()=>{},onCancel=()=>{},seed}={}) {
  if(!supportedSideActivities.has(missionId))return null;
  let state=createSideActivity(missionId,seed),closed=false,raf=null,last=null;
  // Reuse the game's configurable menu bindings; never assume a fixed controller layout.
  let padMenu=null;
  try{if(globalThis.ROCControls?.Input)padMenu=new globalThis.ROCControls.Input(globalThis.localStorage);}catch{}
  if(!host?.isConnected||typeof host.append!=='function'||document.querySelector('.roc-activity-shade'))return null;
  const prev=document.activeElement;
  const root=element('div','roc-activity-shade');
  root.setAttribute('role','dialog');root.setAttribute('aria-label','ROC Bottom optional activity');
  root.setAttribute('aria-modal','true');
  const style=element('style');style.textContent=CSS;
  const card=element('section','roc-activity-card');
  const kicker=element('div','roc-activity-kicker','ROC Bottom • Optional activity');
  const view=viewSideActivity(state),title=element('h2','',view.title),description=element('p','',view.description);
  const score=element('div','roc-activity-score');
  const note=element('p','roc-activity-note');
  note.setAttribute('role','status');note.setAttribute('aria-live','polite');
  const board=element('div','roc-activity-grid');
  const meters=element('div');
  const buttons=element('div','roc-activity-actions');
  card.append(kicker,title,description,score,note,meters,board,buttons);
  root.append(style,card);host.append(root);
  const byId=new Map();
  const availableButtons=()=>Array.from(root.querySelectorAll('button')).filter(b=>!b.disabled&&!b.hidden&&!b.closest('[hidden]'));
  function moveFocus(direction){
    const list=availableButtons();if(!list.length)return;
    const current=document.activeElement,i=list.indexOf(current);
    const delta=(direction==='up'||direction==='left'?-1:1)*(board.contains(current)&&(direction==='up'||direction==='down')?3:1);
    list[i<0?0:(i+delta%list.length+list.length)%list.length]?.focus();
  }
  function tickController(){
    if(!padMenu)return;
    try{
      padMenu.poll(globalThis.navigator?.getGamepads?.(),'walk');
      if(padMenu.takePressed('menu','back')){settle(false);return;}
      for(const dir of ['up','down','left','right'])if(padMenu.takePressed('menu',dir)){moveFocus(dir);break;}
      if(padMenu.takePressed('menu','confirm')){
        const available=availableButtons(),button=available.includes(document.activeElement)?document.activeElement:available[0];
        button?.click();
      }
    }catch{}finally{padMenu.end?.();}
  }
  const gameButtons=[];
  function addButton(id,label,onClick,secondary=false) {
    const btn=element('button',secondary?'secondary':'',label);
    btn.type='button';btn.addEventListener('click',e=>{e.stopPropagation();if(!closed)onClick();});
    buttons.append(btn);byId.set(id,btn);return btn;
  }
  function action(key){performSideAction(state,key);render();}
  function resetAttempt(){state=createSideActivity(missionId,seed===undefined?Date.now():seed);last=null;render();byId.get('start').focus();}
  const cancel=addButton('leave','Cancel',()=>settle(false),true);
  const start=addButton('start','Start challenge',()=>action('start'));
  const finish=addButton('finish','Continue',()=>settle(true));
  const retry=addButton('retry','Retry challenge',resetAttempt);
  let meter=null,aux=null,partsTarget=null,partsHeading=null,partsHint=null,partsArt=null,exchange=null,partsRound=-1;
  if(state.kind==='fishing') {
    meter=makeMeter(meters,'Line tension',[0.20,0.88]);aux=makeMeter(meters,'Catch progress',null);
    gameButtons.push(addButton('hook','Hook fish',()=>action('hook')),addButton('reel','Reel in',()=>action('reel')));
  } else if(state.kind==='rhythm') {
    meter=makeMeter(meters,'Beat window',[0.5-220/1200,0.5+220/1200]);
    gameButtons.push(addButton('tap','Tap beat',()=>action('tap')));
  } else if(state.kind==='batting') {
    meter=makeMeter(meters,'Timing window',[0.5-350/1800,0.5+350/1800]);
    for(const dir of ['left','center','right'])gameButtons.push(addButton(dir,dir[0].toUpperCase()+dir.slice(1),()=>action(dir)));
  } else if(state.kind==='parts') {
    partsTarget=element('div','roc-parts-reference');
    partsHeading=element('strong');partsArt=element('div');partsHint=element('small');
    partsTarget.append(partsHeading,partsArt,partsHint);card.insertBefore(partsTarget,board);board.classList.add('roc-parts-grid');
    for(let i=0;i<3;i++){
      const panel=element('button');panel.type='button';panel.addEventListener('click',e=>{e.stopPropagation();action('panel:'+i);});board.append(panel);
    }
    exchange=addButton('exchange','Exchange 3 tokens',()=>action('exchange'));
  } else {
    for(let i=0;i<9;i++){
      const tile=element('button');tile.type='button';
      tile.addEventListener('click',e=>{e.stopPropagation();action('tile:'+i);});
      board.append(tile);
    }
  }
  let oldPhase='';
  function render() {
    const v=viewSideActivity(state);
    const active=v.phase!=='ready'&&v.phase!=='done';
    updateText(score,v.kind==='parts'?'Match tokens '+v.tokens+' / '+v.total:v.kind==='arcade'?'Moves '+v.moves+' / '+v.maxMoves:v.kind==='fishing'&&active?'Catch '+Math.floor(v.haul)+'%':'Score '+v.score+' / '+v.maxScore);
    const result=v.result;
    const prefix=v.kind==='batting'&&active?'Attempt '+(v.index+1)+' / '+v.total+' · '+(v.attemptKind==='bat'?'Bat to ':'Throw to ')+(v.lane||'').toUpperCase()+' — ':v.kind==='rhythm'&&active?'Beat '+(v.index+1)+' / '+v.total+' — ':'';
    updateText(note,result?result.details:(prefix+v.notice));
    start.hidden=v.phase!=='ready';
    finish.hidden=!(result?.success);
    retry.hidden=!(result&&!result.success);
    for(const b of gameButtons)b.hidden=!active;
    board.hidden=!((v.kind==='arcade'&&active)||(v.kind==='parts'&&v.phase==='playing'));
    if(v.kind==='fishing'){
      const hook=byId.get('hook'),reel=byId.get('reel');
      hook.hidden=!active||v.phase==='fight';hook.disabled=v.phase!=='bite';
      reel.hidden=!active||v.phase!=='fight';
      updateText(reel,v.reel?'Ease the line':'Reel in');
      meter.show(active&&v.phase==='fight');aux.show(active&&v.phase==='fight');
      meter.set(v.tension,{name:'Line tension '+Math.round(v.tension*100)+'%'});
      aux.set(v.haul/100,{name:'Catch progress '+Math.floor(v.haul)+'%',fillBar:true});
    } else if(v.kind==='rhythm'||v.kind==='batting'){
      meter.show(active);meter.set(v.meter,{name:v.kind==='rhythm'?'Beat timing':'Swing / throw timing'});
    } else if(v.kind==='parts'){
      partsTarget.hidden=v.phase!=='playing';exchange.hidden=v.phase!=='exchange';
      if(v.phase==='playing'&&v.reference&&partsRound!==v.index){
        partsRound=v.index;
        updateText(partsHeading,'Order '+(v.index+1)+' of '+v.total+' — '+v.reference.model+' / '+v.reference.part);
        updateText(partsHint,'Required outline: '+v.reference.shape+'.');
        partsArt.replaceChildren(panelDiagram(v.reference.path,true));
        Array.from(board.children).forEach((btn,i)=>{
          const p=v.options[i],letter=['A','B','C'][i];
          btn.replaceChildren(panelDiagram(p.path),element('span','','PANEL '+letter));
          btn.setAttribute('aria-label','Panel '+letter+': '+p.shape);
        });
      }
    } else if(v.kind==='arcade'){
      Array.from(board.children).forEach((tile,i)=>{
        tile.dataset.lit=String(v.board[i]);updateText(tile,v.board[i]?'ON':'OFF');
        tile.setAttribute('aria-label','Circuit tile '+(i+1)+', '+(v.board[i]?'on':'off'));
        tile.setAttribute('aria-pressed',String(v.board[i]));
      });
    }
    if(oldPhase!==v.phase) {
      oldPhase=v.phase;
      const target=v.phase==='done'?(result?.success?finish:retry):v.phase==='ready'?start:v.kind==='parts'?(v.phase==='exchange'?exchange:board.firstElementChild):v.kind==='arcade'?board.firstElementChild:v.kind==='fishing'?(v.phase==='fight'?byId.get('reel'):v.phase==='bite'?byId.get('hook'):cancel):gameButtons[0];
      target?.focus?.();
    }
  }
  // Only DOM-contained input; avoid global keyboard shortcuts that would clash
  // with the game's existing capture listeners. All actions work with the pointer.
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();settle(false);}
    else if(e.key==='Tab'){
      const focusables=availableButtons();
      if(!focusables.length)return;
      if(e.shiftKey&&document.activeElement===focusables[0]){e.preventDefault();focusables.at(-1).focus();}
      else if(!e.shiftKey&&document.activeElement===focusables.at(-1)){e.preventDefault();focusables[0].focus();}
      e.stopPropagation();
    } else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();e.stopPropagation();moveFocus(e.key.slice(5).toLowerCase());
    } else e.stopPropagation();
  });
  root.addEventListener('keyup',e=>e.stopPropagation());
  root.addEventListener('pointerdown',e=>e.stopPropagation());
  root.addEventListener('click',e=>e.stopPropagation());
  const resetClock=()=>{last=null;};
  document.addEventListener('visibilitychange',resetClock);
  function settle(ok) {
    if(closed)return;
    closed=true;
    if(raf!==null)cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange',resetClock);
    root.remove();
    if(prev?.isConnected)prev.focus?.();
    if(ok&&state.result?.success)onFinish(state.result);
    else onCancel();
  }
  function frame(now) {
    if(closed)return;
    if(!root.isConnected){settle(false);return;}
    if(last!==null&&document.visibilityState!=='hidden')advanceSideActivity(state,now-last);
    last=now;
    render();
    if(document.visibilityState!=='hidden')tickController();
    if(!closed)raf=requestAnimationFrame(frame);
  }
  render();raf=requestAnimationFrame(frame);
  return {close:()=>settle(false)};
}
