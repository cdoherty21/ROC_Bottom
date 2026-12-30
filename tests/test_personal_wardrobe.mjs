import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from '../vendor/three.module.min.js';
import {Wallet,WALLET,WARDROBE,wardrobeById,wardrobeColorsMatch,renderWardrobe,readWallet} from '../personal_progression.mjs';
const fixture=()=>{const m=new Map([[WALLET,JSON.stringify({cash:60})]]);return {m,store:{getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}}};
const localThree=new URL('../vendor/three.module.min.js',import.meta.url).href;
const importRuntime=async path=>{
 let src=fs.readFileSync(new URL(path,import.meta.url),'utf8').replace("'/vendor/three.module.min.js'",JSON.stringify(localThree));
 src=src.replace("new URL('./vendor/roc-cloth.jpg', import.meta.url).href","'test-cloth'");
 return import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
};
test('wallet selects and unlocks colorway atomically; other cash actions retain it',()=>{
 const {m,store}=fixture(),w=new Wallet(store);
 assert.equal(w.state.wardrobe,'default');
 assert.equal(w.chooseWardrobe('lake-effect').cash,36);
 assert.equal(w.state.wardrobe,'lake-effect');
 assert.equal(w.chooseWardrobe('default').cash,36);
 assert.equal(w.chooseWardrobe('lake-effect').cash,36);
 w.claimReward('side:SM01',65);w.adjust(-12);
 const again=new Wallet(store);
 assert.equal(again.cash,89);assert.equal(again.state.wardrobe,'lake-effect');assert(again.hasPersonal('wardrobe:lake-effect'));
 assert.equal(readWallet(JSON.stringify({cash:60,wardrobe:'flower-city'})).wardrobe,'default','unpaid selection rejected');
 const before=m.get(WALLET),bad=new Wallet({getItem:()=>before,setItem(){throw Error('quota')}});
 assert.equal(bad.chooseWardrobe('flower-city').ok,false);assert.equal(bad.state.wardrobe,'lake-effect');
 assert.match(renderWardrobe({active:'lake-effect',cash:36,reason:'Baked materials',hasPersonal:k=>again.hasPersonal(k)}),/Home furnishings · Not available/);
});
test('actual procedural player cloth colors change on existing materials, geometry and rig; other people unaffected',async()=>{
 const {makeHuman,CONNOR}=await importRuntime('../connor.js');
 const rig=makeHuman(CONNOR,{detail:true}),other=makeHuman(CONNOR,{detail:true});
 assert(wardrobeColorsMatch(rig.wardrobeColors(),WARDROBE[0]));
 const before=[];rig.root.traverse(o=>{if(o.isMesh)before.push([o,o.geometry,o.material])});
 const p=WARDROBE[1];assert(rig.setWardrobeColors(p));assert(wardrobeColorsMatch(rig.wardrobeColors(),p));
 assert(wardrobeColorsMatch(other.wardrobeColors(),WARDROBE[0]));
 for(const [o,g,m]of before){assert.equal(o.geometry,g);assert.equal(o.material,m)}
 assert(before.some(([o,g,m])=>m.color.getHex()===p.hoodie),'actual cloth mesh material reflects purchased color');
 assert(rig.setWardrobeColors(WARDROBE[0]));assert(wardrobeColorsMatch(rig.wardrobeColors(),WARDROBE[0]));
});
test('skinned fabric shader reuses compiled uniform objects and changes visible cloth palette',async()=>{
 const prior=THREE.TextureLoader.prototype.load;
 THREE.TextureLoader.prototype.load=function(){return new THREE.Texture()};
 try{
  const {fabricMaterial}=await importRuntime('../wardrobe.js'),m=fabricMaterial('knit',[0x366760,0x123456],1);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
  m.onBeforeCompile(shader);const arr=shader.uniforms.rocCol.value,first=arr[0];
  m.userData.setFabricPalette([0xd6bd91,0x2d3642]);assert.equal(arr[0],first);assert.equal(first.getHex(),0xd6bd91);
  assert.equal(arr[1].getHex(),0x2d3642);assert.equal(m.userData.fabricColor(),0xd6bd91);
 }finally{THREE.TextureLoader.prototype.load=prior}
});
test('actual open-world wardrobe rejects unsupported rig, busy state or storage failure before charge',async()=>{
 const {makeHuman,CONNOR}=await importRuntime('../connor.js'),{store}=fixture(),w=new Wallet(store),hero={rig:makeHuman(CONNOR)},messages=[];
 const src=fs.readFileSync(new URL('../open_world.js',import.meta.url),'utf8'),a=src.indexOf('  const wardrobeAvailable='),b=src.indexOf('  function personalContext()',a);assert(a>=0&&b>a);
 let fail=false,prepare=false;
 const ctx=vm.createContext({hero,api:{wardrobeReady:()=>!prepare},me:{ready:true,speed:0},driving:false,boarding:null,entering:null,storyLayer:{enabled:false,working:false},sideLayer:{core:{mission:null}},job:null,police:{
   get wardrobe(){return w.state.wardrobe},wanted:{stars:0},chooseWardrobe:id=>fail?{ok:false}:{...w.chooseWardrobe(id)}
 },wardrobeById,wardrobeColorsMatch,toast:s=>messages.push(s),uiSound(){}});
 vm.runInContext(src.slice(a,b),ctx);
 const wear=id=>vm.runInContext('wardrobeAction('+JSON.stringify(id)+')',ctx);
 prepare=true;assert.equal(wear('lake-effect'),false);prepare=false;
 ctx.driving=true;assert.equal(wear('lake-effect'),false);ctx.driving=false;
 const supported=hero.rig;hero.rig={};assert.equal(wear('lake-effect'),false);hero.rig=supported;assert.equal(w.cash,60);
 fail=true;assert.equal(wear('lake-effect'),false);assert.equal(w.cash,60);assert(wardrobeColorsMatch(hero.rig.wardrobeColors(),WARDROBE[0]));
 fail=false;assert.equal(wear('lake-effect'),true);assert.equal(w.cash,36);assert(wardrobeColorsMatch(hero.rig.wardrobeColors(),WARDROBE[1]));
 assert.equal(wear('default'),true);assert.equal(w.cash,36);assert.equal(wear('lake-effect'),true);assert.equal(w.cash,36);
 hero.rig=makeHuman(CONNOR);assert(vm.runInContext('restoreWardrobe()',ctx));assert(wardrobeColorsMatch(hero.rig.wardrobeColors(),WARDROBE[1]));
 ctx.api.storyPreview=true;assert.equal(wear('flower-city'),false);assert.equal(w.cash,36);
});
