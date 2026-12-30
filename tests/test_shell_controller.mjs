import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import {createShell,createActorStartupGate} from '../game_shell.js';
const require=createRequire(import.meta.url),{Input}=require('../controls.js'),ROCUnits=require('../units.js');

// Exercise the actual game shell with a small DOM adapter like the existing
// phone integration harness. Controller inputs use the real configurable Input.
function fixture(search='?start=0',ready=()=>true) {
  const listeners={},memory=new Map(),changes=[],pauseEvents=[],starts=[];
  let active=null;
  const doc={};
  class El {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.id='';this.className='';this.attrs={};this.dataset={};this.style={};this.hidden=false;this.disabled=false;this.type='';this.value='';this.textContent='';this.listeners={};this._html='';}
    get classList(){const el=this,values=()=>el.className.split(/\s+/).filter(Boolean),write=v=>el.className=[...new Set(v)].join(' ');return {contains:n=>values().includes(n),add:n=>write([...values(),n]),remove:n=>write(values().filter(v=>v!==n)),toggle(n,force){const on=force??!values().includes(n);on?this.add(n):this.remove(n);return on;}};}
    get isConnected(){return this===doc.body||this===doc.head||!!this.parentNode?.isConnected;}
    get offsetParent(){for(let p=this;p;p=p.parentNode)if(p.hidden||p.classList.contains('gs-hide'))return null;return this.parentNode;}
    setAttribute(k,v){v=String(v);this.attrs[k]=v;if(k==='id')this.id=v;else if(k==='class')this.className=v;else if(k==='hidden')this.hidden=true;else if(k==='disabled')this.disabled=true;else if(k==='type')this.type=v;else if(k==='value')this.value=v;else if(k==='min'||k==='max'||k==='step')this[k]=v;else if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;}
    append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
    contains(n){return n===this||this.children.some(c=>c.contains(n));}
    focus(){active=this;}
    addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
    scrollIntoView(){}
    _dispatch(type){const e={target:this,type,preventDefault(){},stopPropagation(){this.stopped=true;}};if(type==='click')this.onclick?.(e);for(let p=this;p&&!e.stopped;p=p.parentNode)for(const fn of p.listeners[type]||[])fn(e);}
    click(){if(!this.disabled&&!this.hidden)this._dispatch('click');}
    dispatchEvent(e){this._dispatch(e.type);}
    get options(){return this.children.filter(x=>x.tagName==='OPTION');}
    get selectedIndex(){return this.options.findIndex(x=>x.value===this.value);}
    set selectedIndex(i){const o=this.options[i];if(o)this.value=o.value;}
    stepUp(){this.value=String(Math.min(Number(this.max),Number(this.value)+Number(this.step)));}
    stepDown(){this.value=String(Math.max(Number(this.min),Number(this.value)-Number(this.step)));}
    matches(sel){
      for(const m of sel.matchAll(/:not\(([^)]+)\)/g))if(this.matches(m[1]))return false;
      sel=sel.replace(/:not\([^)]+\)/g,'');
      if(/^[\w-]+/.test(sel)&&this.tagName!==sel.match(/^[\w-]+/)[0].toUpperCase())return false;
      const id=sel.match(/#([\w-]+)/);if(id&&id[1]!==this.id)return false;
      for(const m of sel.matchAll(/\.([\w-]+)/g))if(!this.classList.contains(m[1]))return false;
      for(const m of sel.matchAll(/\[([\w-]+)(?:=(["']?)([^"'\]]*)\2)?\]/g)){
        const val=m[1]==='hidden'?(this.hidden?'':undefined):m[1]==='disabled'?(this.disabled?'':undefined):this.attrs[m[1]];
        if(val===undefined||m[3]!==undefined&&val!==m[3])return false;
      }
      if(sel===':disabled')return this.disabled;
      return true;
    }
    closest(sel){for(let p=this;p;p=p.parentNode)if(sel.split(',').some(s=>p.matches(s)))return p;return null;}
    querySelectorAll(sel){const result=[],parts=sel.split(',');for(const c of this.children){if(parts.some(s=>c.matches(s.trim())))result.push(c);result.push(...c.querySelectorAll(sel));}return result;}
    querySelector(sel){return this.querySelectorAll(sel)[0]??null;}
    set innerHTML(html){
      this._html=html;for(const c of this.children)c.parentNode=null;this.children=[];const stack=[this];
      for(const m of html.matchAll(/<\s*(\/)?([a-z][\w:-]*)([^>]*)>/gi)){
        const [,closing,tag,attrs]=m;
        if(closing){for(let i=stack.length-1;i>0;i--)if(stack[i].tagName===tag.toUpperCase()){stack.length=i;break;}continue;}
        const el=new El(tag);
        for(const v of attrs.matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))el.setAttribute(v[1],v[2]??v[3]??v[4]??'');
        stack.at(-1).append(el);
        if(tag.toLowerCase()==='option'&&(el.attrs.selected!==undefined||!el.parentNode.value))el.parentNode.value=el.value;
        if(!attrs.trimEnd().endsWith('/')&&!['input','br','hr','img','meta','link','area','source'].includes(tag.toLowerCase()))stack.push(el);
      }
    }
    get innerHTML(){return this._html;}
  }
  Object.assign(doc,{body:new El('body'),head:new El('head'),createElement:t=>new El(t),getElementById:id=>doc.body.querySelector('#'+id),querySelector:s=>doc.head.querySelector(s)||doc.body.querySelector(s),pointerLockElement:null,exitPointerLock(){this.pointerLockElement=null;},addEventListener(){}});
  Object.defineProperty(doc,'activeElement',{get:()=>active});
  const localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  const globalValues={document:doc,window:{ROCUnits},localStorage,location:{search,href:'https://roc.example/'+search,assign(){},replace(){}},addEventListener:(k,fn)=>{(listeners[k]??=[]).push(fn);},setInterval:()=>0};
  const prior=new Map(Object.keys(globalValues).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  for(const [k,v] of Object.entries(globalValues))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
  let canPause=true;
  const shell=createShell({ready,where:()=>({}),onPause:v=>pauseEvents.push(v),onStart:mode=>starts.push(mode),canPause:()=>canPause,apply:(s,k)=>changes.push([k,s[k]])});
  const input=new Input(localStorage),pad={index:0,id:'DualSense',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0}))};
  const frame=()=>{input.poll([pad],'walk');const consumed=shell.controller?.(input);shell.tick(.016);input.end();return consumed;};
  const press=i=>{pad.buttons[i].value=1;const consumed=frame();pad.buttons[i].value=0;frame();return consumed;};
  function key(k){const e={key:k,repeat:false,target:active,preventDefault(){}};for(const f of listeners.keydown||[])f(e);}
  return {shell,input,pad,doc,frame,press,key,pauseEvents,changes,starts,canPause:v=>{canPause=v;},close(){for(const [k,d] of prior){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}};
}

test('real controller Options opens/resumes active-game pause and respects modal guards',()=>{
  const f=fixture();try{
    f.frame();assert.equal(f.shell.playing,true);assert.equal(f.shell.paused,false);
    assert.equal(f.press(9),true,'Options must consume input in the actual browser shell');assert.equal(f.shell.paused,true);
    assert.equal(f.doc.activeElement.dataset.go,'resume');assert.deepEqual(f.pauseEvents,[true]);
    assert.equal(f.press(9),true);assert.equal(f.shell.paused,false);assert.deepEqual(f.pauseEvents,[true,false]);
    f.canPause(false);assert.equal(f.press(9),false);assert.equal(f.shell.paused,false);
    f.canPause(true);f.key('p');assert.equal(f.shell.paused,true);f.key('Escape');assert.equal(f.shell.paused,false,'keyboard pause/resume unchanged');
  }finally{f.close();}
});

test('configured gamepad menu navigation confirms a focused control and backs out without trapping gameplay',()=>{
  const f=fixture();try{
    f.frame();assert.deepEqual(f.input.remap('menu','confirm','b2'),[]);
    f.press(9);f.press(13);
    assert.equal(f.doc.activeElement.dataset.go,'settings');
    f.press(0);assert.equal(f.doc.activeElement.dataset.go,'settings','old confirm no longer activates menu');
    f.press(2);assert.equal(f.doc.activeElement.dataset.go,'back');
    const volume=f.doc.getElementById('gs-field-volume');volume.focus();const old=Number(volume.value);
    f.press(15);assert.ok(Number(volume.value)>old);assert.ok(f.changes.some(([k])=>k==='volume'));
    f.press(1);assert.equal(f.doc.activeElement.dataset.go,'resume');
    f.press(2);assert.equal(f.shell.paused,false);
  }finally{f.close();}
});

test('controller-only title navigation reaches a new free-roam session',()=>{
  const f=fixture('');try{
    f.frame();assert.equal(f.shell.playing,false);
    f.press(13);assert.equal(f.doc.activeElement.id,'gs-play');
    f.press(13);assert.equal(f.doc.activeElement.id,'gs-free-roam');
    f.press(0);assert.equal(f.shell.playing,true);assert.deepEqual(f.starts,['free']);
  }finally{f.close();}
});

test('browser game loop dispatches polled controller to the shell before deciding whether to simulate the frame',()=>{
  const source=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
  assert.match(source,/input\?\.poll\(navigator\.getGamepads\?\.\(\)[\s\S]*?SHELL\?\.controller\(input\)[\s\S]*?paused=!failing&&\(/);
  assert.match(source,/paused=!failing&&\([^;]*shellInputHandled/);
});

test('remapped Options binding is edge triggered and title story Back restores focus',()=>{
  const f=fixture();try{
    f.frame();assert.deepEqual(f.input.remap('global','settings','b17'),[]);
    assert.equal(f.press(9),false);assert.equal(f.shell.paused,false);
    f.pad.buttons[17].value=1;assert.equal(f.frame(),true);assert.equal(f.shell.paused,true);
    assert.equal(f.frame(),false,'held Options must not toggle repeatedly');assert.equal(f.shell.paused,true);
    f.pad.buttons[17].value=0;f.frame();f.press(17);assert.equal(f.shell.paused,false);
  }finally{f.close();}
  const title=fixture('');try{
    title.frame();title.press(13);title.press(0);assert.equal(title.doc.activeElement.dataset.campaign,'back');
    title.press(1);assert.equal(title.doc.activeElement.id,'gs-play');assert.equal(title.shell.playing,false);
  }finally{title.close();}
});

test('native startup gate commits before first visible play, never upgrades a fallback late',()=>{
  const chosen=[],gate=createActorStartupGate(10000);
  assert.equal(gate.tick(0,{worldReady:false,playing:true},r=>chosen.push(r)),false);
  assert.equal(gate.tick(20000,{worldReady:true,playing:false},r=>chosen.push(r)),false,'title can prefetch without burning timeout');
  assert.equal(gate.tick(21000,{worldReady:true,playing:true},r=>chosen.push(r)),false);
  assert.equal(gate.tick(30999,{worldReady:true,playing:true},r=>chosen.push(r)),false);
  assert.equal(gate.tick(31000,{worldReady:true,playing:true},r=>chosen.push(r)),true);
  assert.equal(gate.ready,true);assert.deepEqual(chosen,['timeout']);
  gate.complete();assert.equal(gate.tick(32000,{worldReady:true,playing:true},r=>chosen.push(r)),false);
  assert.deepEqual(chosen,['timeout'],'late success cannot pop into visible gameplay');
  const preloaded=createActorStartupGate();
  preloaded.complete();assert.equal(preloaded.tick(100,{worldReady:false,playing:true}),false);
  assert.equal(preloaded.tick(110,{worldReady:true,playing:false},r=>chosen.push(r)),true);
  assert.equal(preloaded.reason,'prepared');
});

for(const direct of [false,true])test('loading artwork blocks controls until actor AND world are ready '+(direct?'on direct launch':'on title selection'),()=>{
  let ready=false;const f=fixture(direct?'?start=0':'',()=>ready);
  try{
    if(!direct)f.doc.getElementById('gs-free-roam').click();
    const cover=f.doc.getElementById('gs-loading');
    assert.equal(f.shell.playing,true);
    assert.equal(cover.classList.contains('gs-hide'),false);
    assert.equal(f.shell.paused,true);assert.equal(f.shell.opaqueMenu,true);
    f.shell.tick(.25);assert.equal(f.shell.paused,true);
    ready=true;f.shell.tick(.25);
    assert.equal(cover.classList.contains('gs-hide'),true);
    assert.equal(f.shell.paused,false);assert.equal(f.shell.opaqueMenu,false);
  }finally{f.close();}
});
