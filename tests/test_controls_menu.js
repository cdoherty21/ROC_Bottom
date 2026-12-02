'use strict';
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const {Input}=require('../controls.js');
const ids=new Map();
const document={activeElement:null,getElementById:id=>ids.get(id),createElement:tag=>new Element(tag),querySelector:()=>({href:'/?region=park'})};
class Element{
  constructor(tag='button'){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.disabled=false;this.textContent='';}
  append(...children){this.children.push(...children)}
  replaceChildren(){this.children=[]}
  setAttribute(){}
  focus(){document.activeElement=this}
  click(){if(!this.disabled)this.onclick?.()}
  querySelectorAll(selector){
    const found=[];for(const child of this.children){
      if(selector==='[data-section]'&&child.dataset.section||selector==='[data-preset]'&&child.dataset.preset||selector.includes('button')&&['button','input'].includes(child.tag)&&!child.disabled)found.push(child);
      found.push(...child.querySelectorAll(selector));
    }return found;
  }
  querySelector(selector){return this.querySelectorAll(selector)[0]}
}
for(const id of ['controls','controlRows','controllerStatus','controlFeedback','settings','controlsClose','controlsRestart','controlsStudio','controlsReset'])ids.set(id,new Element(id==='controlRows'||id==='controls'?'div':'button'));
const dialog=ids.get('controls');dialog.hidden=true;
dialog.append(...['controlsClose','controlsReset','controlsRestart','controlsStudio'].map(id=>ids.get(id)));
for(const name of ['Classic','Modern']){const el=new Element();el.dataset.preset=name;dialog.append(el)}
for(const name of ['walk','drive','menu','global']){const el=new Element();el.dataset.section=name;dialog.append(el)}
dialog.append(ids.get('controlRows'));
const context=vm.createContext({document,window:{addEventListener(){}},location:{},ROCControls:require('../controls.js')});
vm.runInContext(fs.readFileSync('controls-menu.js','utf8'),context);
const input=new Input(),pad={index:0,id:'DualSense',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0}))};
let restarted=0,time=0;
const menu=vm.runInContext('createControlsMenu',context)(input,()=>restarted++);
function tick(){input.poll([pad],'drive');menu.tick(time+=200);input.end()}
function press(i){pad.buttons[i].value=1;tick();pad.buttons[i].value=0;tick()}
tick();press(9);assert(menu.opened);assert.equal(document.activeElement,ids.get('controlsClose'));
press(13);assert.equal(document.activeElement,ids.get('controlsReset'));press(0);assert.match(ids.get('controlFeedback').textContent,/Defaults/);
dialog.querySelectorAll('[data-preset]')[1].click();assert.equal(input.settings.preset,'Modern');
dialog.querySelectorAll('[data-section]')[1].click();
const interact=ids.get('controlRows').querySelectorAll('button').find(e=>e.textContent==='△ Triangle');
interact.click();press(7);assert.match(ids.get('controlFeedback').textContent,/Already assigned/);
interact.click();press(2);assert.equal(input.settings.bindings.drive.interact,'b2');
press(1);assert(!menu.opened);press(8);assert.equal(restarted,1);
console.log('Controller menu: navigation, defaults, presets, conflict feedback, remapping, resume and restart passed');
