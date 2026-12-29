'use strict';
// Studio job panel: state labels, numbers and which controls are enabled.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const elements=new Map();
const html=fs.readFileSync('studio.html','utf8');
const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
assert(!html.includes('Legacy pilot tools'));
assert(!html.includes('Reconstruction stages'));
for(const match of fs.readFileSync('world_panel.js','utf8').matchAll(/(?:el|getElementById)\('([^']+)'\)/g))assert(ids.has(match[1]),'Missing Studio element: '+match[1]);
function element(id){if(!elements.has(id))elements.set(id,{id,hidden:false,disabled:false,textContent:'',value:'',checked:false,options:[],style:{},replaceChildren(){},append(){},addEventListener(){}});return elements.get(id);}
const ctx=new Proxy({},{get:()=>()=>{}});
const context=vm.createContext({console,document:{getElementById:element,createElement:()=>({style:{}}),activeElement:null},canvas:{addEventListener(){},getBoundingClientRect:()=>({left:0,top:0})},ctx,draw(){},screen:p=>p,polygon(){},path(){},inside(){return false},width:800,height:600,zoom:1,ox:0,oy:0,tilt:false,features:[],reference:null,
  fetch:async()=>({ok:true,json:async()=>({job:{state:'idle'},snapshots:[],used:0,budget:1,free:1,hardware:{},world:null})}),setTimeout:()=>0,setInterval:()=>0,localStorage:{getItem:()=>null,setItem(){}},clearTimeout(){},confirm:()=>true,URLSearchParams,location:{},Option:class{constructor(t,v){this.text=t;this.value=v}}});
vm.runInContext(fs.readFileSync('units.js','utf8'),context);
vm.runInContext(fs.readFileSync('region_map.js','utf8')+';globalThis.RegionMap=RegionMap;globalThis.MapViewport=MapViewport;',context);
vm.runInContext(fs.readFileSync('world_panel.js','utf8')+';globalThis.__u=describeUpdate;globalThis.__p={describeJob,fmtBytes,fmtDuration,renderJob};',context);
const {describeJob,fmtBytes,fmtDuration,renderJob}=context.__p;
assert.equal(fmtBytes(18.0*1024**2),'18.0 MiB');assert.equal(fmtBytes(476.4*1024**2),'476.4 MiB');assert.equal(fmtDuration(3725),'1h 2m');assert.equal(fmtDuration(65),'1m 05s');
const steps=['Check source','Download extract','Verify integrity','Find county boundary','Reconstruct features','Index chunks','Validate and activate'];
let v=describeJob({state:'running',alive:true,phase:'downloading',step:1,steps,unit:'bytes',done:18.0*1024**2,total:476.4*1024**2,percent:3.78,speed_bps:2*1024**2,eta_s:220,retries:2,method:'python'});
assert.equal(v.step,'Step 2 of 7: Download extract');assert.match(v.numbers,/18\.0 MiB \/ 476\.4 MiB · 3\.8% · 2\.0 MiB\/s · ETA 3m 40s · Retries 2 · via python/);
assert.deepEqual([v.canBuild,v.canPause,v.canResume,v.canCancel],[false,true,false,true]);
v=describeJob({state:'paused',alive:true,unit:'bytes',done:1,total:2});assert.deepEqual([v.canBuild,v.canPause,v.canResume,v.canCancel],[false,false,true,true]);
v=describeJob({state:'waiting to retry',alive:true,next_retry_at:100,error:'The connection timed out while waiting for data',hint:'retrying'},90);
assert.match(v.numbers,/next try in 10s/);assert.equal(v.canPause,true);
v=describeJob({state:'interrupted',alive:false,unit:'bytes',done:5,total:10,percent:50});assert.deepEqual([v.canBuild,v.canPause,v.canResume,v.canCancel],[false,false,true,true]);
v=describeJob({state:'failed',alive:false,error:'x',hint:'y'});assert.deepEqual([v.canBuild,v.canPause,v.canResume,v.canCancel],[true,false,true,false]);
v=describeJob({state:'complete',alive:false,result:{reused:true}});assert.match(v.numbers,/Saved world reused/);assert.equal(v.canBuild,true);assert.equal(v.canResume,false);
v=describeJob({state:'running',alive:true,phase:'reconstructing',unit:'items',done:150500});assert.match(v.numbers,/150,500 processed/);assert.doesNotMatch(v.numbers,/MiB/);
renderJob({state:'running',alive:true,phase:'downloading',unit:'bytes',done:50,total:100,percent:50,steps,step:1});
assert.equal(element('job-meter').hidden,false);assert.equal(element('job-meter').value,50);assert.equal(element('job-pause').disabled,false);assert.equal(element('job-resume').disabled,true);assert.equal(element('build-snapshot').disabled,true);
renderJob({state:'failed',alive:false,error:'Downloaded file failed the provider checksum twice',hint:'ROC Engine will try another mirror.'});
assert.equal(element('job-error').hidden,false);assert.equal(element('job-resume').disabled,false);assert.equal(element('job-cancel').disabled,true);
console.log('Studio job panel tests passed: progress text, ETA, retries, button states, error display');

const describeUpdate=context.__u;
assert.match(describeUpdate({available:true,behind:3,latest_message:'Add GPS',dirty:[],job_running:true}),/3 updates available — latest: Add GPS.*keeps going/);
assert.match(describeUpdate({available:true,behind:0,current:'abc1234',current_message:'x',dirty:[]}),/Up to date · abc1234/);
assert.match(describeUpdate({available:false,error:'not installed with git'}),/not installed with git/);
console.log('Update panel wording tests passed');

const focus=vm.runInContext('focusChunks',context);
const focusWorld={size:256,chunks:[{id:'left',x:-1,y:0},{id:'center',x:0,y:0},{id:'right',x:1,y:0},{id:'far',x:9,y:9}]};
assert.deepEqual(Array.from(focus(focusWorld,[20,128]).map(c=>c.id)),['left','center']);
assert.deepEqual(Array.from(focus(focusWorld,[250,128]).map(c=>c.id)),['center','right']);
assert.equal(focus(focusWorld,null).length,0);
assert.equal(focus(focusWorld,[NaN,0]).length,0);
assert.match(html,/id="workspace-full" type="checkbox"/);
assert.match(html,/id="focus-spawn"/);
assert.match(html,/href="\/facades\?focus=spawn"/);
assert.match(html,/advanced-only/);
console.log('Liberty Pole workspace tests passed: bounded chunks, preserved opt-in world controls');

const groupAreas=vm.runInContext('groupedExportAreas',context);
const presets=[{id:'park',group:'rochester'},{id:'fairport',group:'regional'},{id:'downtown',group:'rochester'},{id:'city',group:'rochester'}];
assert.equal(JSON.stringify(groupAreas(presets,false).map(g=>g.areas.map(a=>a.id))),JSON.stringify([['downtown']]));
assert.equal(JSON.stringify(groupAreas(presets,true).map(g=>g.areas.map(a=>a.id))),JSON.stringify([['downtown','park','city'],['fairport']]));
assert.match(html,/One continuous world/);
console.log('Single-world export grouping tests passed');

const shapes=vm.runInContext('shapeChunks',context);
const cells={size:256,chunks:[{id:'a',x:0,y:0},{id:'b',x:1,y:0},{id:'c',x:0,y:1},{id:'d',x:1,y:1},{id:'far',x:20,y:20}]};
assert.equal(JSON.stringify(shapes(cells,[40,40],[300,100],'rectangle').map(c=>c.id)),JSON.stringify(['a','b']));
assert.equal(JSON.stringify(shapes(cells,[128,128],[260,128],'circle').map(c=>c.id)),JSON.stringify(['a','b','c']));
assert.match(html,/id="development-mode"/);
assert.match(html,/id="development-save"/);
console.log('Development rectangle and circle selection tests passed');

const activity=require('../studio_activity.js');
let rows=activity.describe({world:{state:'running',phase:'Indexing',done:25,total:100},photos:{state:'running',done:0,total:0},audit:{state:'complete',checks:[{state:'fail'}]}});
assert.equal(rows[0].percent,25);assert.equal(rows[1].percent,null);assert.equal(rows[1].active,true);
assert.match(rows[2].text,/failed checks/);assert.equal(rows[2].active,false);
assert.match(activity.describe({development:{state:'review_required'}})[0].text,/review required/);
assert.match(activity.describe({photos:{state:'needs_attention',errors:[{}]}})[0].text,/Needs attention.*1 errors/);
assert.equal(activity.describe({}).length,0);
console.log('Shared Studio activity status tests passed');

// Bounded local commands, not arbitrary AI editing.
const wb=fs.readFileSync('studio_workbench.js','utf8'), wbHtml=fs.readFileSync('studio_workbench.html','utf8');
const parseEdit=vm.runInNewContext(wb.slice(wb.indexOf('function editorCommand('),wb.indexOf('function editorSay('))+';editorCommand');
assert.equal(parseEdit('preview').action,'preview');assert.equal(parseEdit('undo preview').action,'undo');assert.equal(parseEdit('try another photo; blurry').reason,'blur');assert.equal(parseEdit('Remove that tree').action,'unsupported');assert.equal(parseEdit('regenerate; wrong building').reason,'wrong_building');
const wbIds=[...wbHtml.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(wbIds.length,new Set(wbIds).size);
for(const m of wb.matchAll(/\$\('([^']+)'\)/g))assert.ok(wbIds.includes(m[1]),m[1]);
console.log('Interactive editor controls and command tests passed');
