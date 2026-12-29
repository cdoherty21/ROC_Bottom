'use strict';
// Headless integration of actual gameplay code and local chunk stream; canvas methods stubbed.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map(),ctx=new Proxy({},{get:()=>()=>{}});
function element(id){if(!elements.has(id))elements.set(id,{hidden:true,textContent:'',getContext:()=>ctx,getBoundingClientRect:()=>({width:800,height:600})});return elements.get(id);}
const ids=[];for(let x=-2;x<5;x++)for(let y=-2;y<=2;y++)ids.push({id:`256:${x}:${y}`});
const road={id:'road',kind:'road',points:[[-300,0],[100,0],[300,0],[1000,0]],tags:{highway:'residential'},name:'Test Road'};
const building={id:'building',kind:'building',points:[[260,30],[280,30],[280,50],[260,50],[260,30]]};
const requests=[];
const context=vm.createContext({console,setTimeout,clearTimeout,queueMicrotask,document:{getElementById:element,querySelectorAll:()=>[]},window:{addEventListener:()=>{}},devicePixelRatio:1,location:{search:''},URLSearchParams,ResizeObserver:class{observe(){}},requestAnimationFrame:()=>{},fetch:async url=>{requests.push(url);return url==='/api/snapshot'?{json:async()=>({world:{id:'fixture',size:256,spawn:[0,0],chunks:ids},profiles:{Laptop:{radius:2,max_chunks:25,ram_mb:128,publish_ms:0}}})}:{ok:true,text:async()=>JSON.stringify({features:[road,building]})};}});
const evaluate=s=>vm.runInContext(s,context);const settle=()=>new Promise(r=>setImmediate(r));
(async()=>{
  evaluate(fs.readFileSync('units.js','utf8'));evaluate(fs.readFileSync('world.js','utf8'));evaluate(fs.readFileSync('controls.js','utf8'));evaluate(fs.readFileSync('play.js','utf8'));await settle();
  for(let i=0;i<10;i++){evaluate('stream.tick(0,0)');await settle();}
  assert(evaluate('!!player'));assert.equal(evaluate('roads.length'),1);assert.equal(evaluate('buildings.length'),1);
  evaluate('car.x=250;car.y=0;car.speed=20;car.angle=0;player.x=250;player.y=0;keys.add("w")');
  for(let i=0;i<20;i++)evaluate('update(.05)');assert(evaluate('player.x>256'));
  assert(evaluate('blocked(270,40,2)'));evaluate('toggle()');assert.equal(evaluate('mode'),'walk');evaluate('toggle()');assert.equal(evaluate('mode'),'car');
  assert.match(element('speed').textContent,/mph/);assert.doesNotMatch(element('mission').textContent,/\d+ m\b/);
  assert(requests.every(p=>p.startsWith('/api/')));console.log('Gameplay integration passed: spawn, cross boundary, collision, walk/drive, local requests');
})().catch(e=>{console.error(e);process.exitCode=1;});

