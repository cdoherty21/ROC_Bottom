// The version without a desktop: the site builds with no server addresses left, and browser GPS matches world_gps.py.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roc-cloud-')); process.env.ROC_MAP = path.join(tmp, 'map');
execFileSync(process.execPath, ['tools/cloud.mjs', 'proving'], {env: process.env});
const actualSource = 'a'.repeat(40), triggerSource = 'b'.repeat(40);
const previousSource = process.env.ROC_SOURCE_SHA, previousTrigger = process.env.GITHUB_SHA;
process.env.ROC_SOURCE_SHA=actualSource;process.env.GITHUB_SHA=triggerSource;
fs.writeFileSync(path.join(process.env.ROC_MAP,'about.json'),JSON.stringify({commit:'1234567'}));
const {build,packWeapons,packCharacterRig} = await import('../tools/cloud.mjs');
const imports = path.join(tmp,'imports'), dest = path.join(tmp,'pack');
fs.mkdirSync(imports);
for (const file of ['pistol.glb','rifle.fbx','grip.png','source.blend']) fs.writeFileSync(path.join(imports,file),file);
packWeapons(dest,imports);
const packedModels = path.join(dest,'models/weapons');
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(packedModels,'index.json'))),['grip.png','pistol.glb','rifle.fbx']);
assert.equal(fs.readFileSync(path.join(packedModels,'rifle.fbx'),'utf8'),'rifle.fbx');
assert.ok(!fs.existsSync(path.join(packedModels,'source.blend')));
const charRoot=path.join(tmp,'characters-src'),charRigs=path.join(charRoot,'mocap','rigs'),charDest=path.join(tmp,'characters-dest');fs.mkdirSync(charRigs,{recursive:true});fs.mkdirSync(charDest);
fs.writeFileSync(path.join(charRoot,'characters.json'),'{"schemaVersion":1,"characters":[]}');
fs.writeFileSync(path.join(charRigs,'hero.glb'),'game-ready');fs.writeFileSync(path.join(charRigs,'private-source.blend'),'private');
fs.writeFileSync(path.join(charRigs,'browser.json'),JSON.stringify({schemaVersion:1,url:'/mocap/rigs/hero.glb'}));
assert.equal(packCharacterRig(charDest,charRoot),true);
assert.deepEqual(fs.readdirSync(path.join(charDest,'mocap','rigs')).sort(),['browser.json','hero.glb']);
assert.ok(fs.existsSync(path.join(charDest,'characters.json')));
fs.writeFileSync(path.join(charRigs,'browser.json'),JSON.stringify({schemaVersion:1,url:'/mocap/rigs/../private.glb'}));
assert.equal(packCharacterRig(charDest,charRoot),false);
assert.equal(JSON.parse(fs.readFileSync(path.join(charDest,'mocap','rigs','browser.json'))).url,null);
// Only the private authoring worktree/log are excluded from the public copy.
// Every actual served street asset and unrelated map payload is byte-identical.
const street=path.join(process.env.ROC_MAP,'props','rochester_street');
fs.mkdirSync(path.join(street,'work','maps'),{recursive:true});
const retained=Buffer.from([0,1,2,255,37]), offline=Buffer.from([20,40,60,80]);
fs.writeFileSync(path.join(street,'props.glb'),retained);
fs.writeFileSync(path.join(street,'work','maps','Hardware_Albedo.png'),offline);
fs.writeFileSync(path.join(street,'build.log'),'authoring progress');
build(path.join(tmp, 'site'));
assert.deepEqual(fs.readFileSync(path.join(tmp,'site','map','props','rochester_street','props.glb')),retained);
assert(!fs.existsSync(path.join(tmp,'site','map','props','rochester_street','work')));
assert(!fs.existsSync(path.join(tmp,'site','map','props','rochester_street','build.log')));
assert.deepEqual(fs.readFileSync(path.join(street,'work','maps','Hardware_Albedo.png')),offline,'source must not be altered');
assert.equal(fs.readFileSync(path.join(street,'build.log'),'utf8'),'authoring progress');
const has = f => fs.existsSync(path.join(tmp, 'site', f)); for (const f of ['models/weapons/index.json','vendor/FBXLoader.js','weapon_models.js','character_rig.js','index.html', 'mercantile.html', 'sibley.js', 'play3d.js', 'static_api.js', 'touch.js', 'gps_core.js', 'gameplay.json', 'map/snapshot.json.gz', 'sibley-square/index.html', 'vendor/three.core.js', '.nojekyll']) assert(has(f), f);
for (const f of fs.readdirSync(path.join(tmp, 'site'))) if (f.endsWith('.js')) { const m = path.join(tmp, 'x.mjs'); fs.copyFileSync(path.join(tmp, 'site', f), m); execFileSync(process.execPath, ['--check', m]); for (const [, n] of fs.readFileSync(m, 'utf8').matchAll(/from ['"]\.\/([^'"?]+)[^'"]*['"]/g)) assert(has(n), `${f} imports ${n}`); }
const tags = new Set(), site = path.join(tmp, 'site'); let links = 0; // every script and import carries the same version, or browsers mix old and new files
for (const f of ['index.html', 'mercantile.html', ...fs.readdirSync(site).filter(f => f.endsWith('.js')), ...fs.readdirSync(path.join(site, 'vendor')).filter(f => f.endsWith('.js')).map(f => 'vendor/'+f)]) for (const [, u] of fs.readFileSync(path.join(site, f), 'utf8').matchAll(/(?:\bfrom|\bsrc=)\s*['"](\.\.?\/[^'"]+)['"]/g)) { links++; tags.add(u.split('?v=')[1]); }
assert(links > 100); assert.equal(tags.size, 1); assert.match([...tags][0] || '', /^[0-9a-f]{10}$/);
const release = JSON.parse(fs.readFileSync(path.join(site, 'release.json'), 'utf8'));
assert.equal(release.version, [...tags][0]); assert(Number.isFinite(Date.parse(release.built_at)));
assert(has('sfx.js'),'offline sound module');
const bank=JSON.parse(fs.readFileSync(path.join(site,'audio/field/sources.json'),'utf8'));for(const entry of Object.values(bank)){assert(has('audio/field/'+entry.file),entry.file);assert.ok(['CC0-1.0','PD-self'].includes(entry.license),entry.file+' must be a verified public-domain recording');if(entry.license==='PD-self')assert.ok(entry.page?.includes('commons.wikimedia.org')&&entry.source_sha1&&entry.license_url?.endsWith('#Licensing'),entry.file+' missing PD provenance');}
for(const f of ['play3d.js','open_world.js','game_shell.js','water3d.js','interiors.js','subway3d.js','sewer_scene.js'])assert(fs.readFileSync(path.join(site,f),'utf8').includes('./sfx.js?v='+release.version),f+' must import revision-matched audio');
assert.equal(release.commit,actualSource,'use checked-out main, not delayed map trigger SHA');
assert.equal(release.map_commit,'1234567');
if(previousSource===undefined)delete process.env.ROC_SOURCE_SHA;else process.env.ROC_SOURCE_SHA=previousSource;
if(previousTrigger===undefined)delete process.env.GITHUB_SHA;else process.env.GITHUB_SHA=previousTrigger;
// Editing a map payload (not its index or about.json) must invalidate the release.
const {gunzipSync,gzipSync}=await import('node:zlib');
const {packRegion}=await import('../tools/region_pack.mjs');
const scoped=path.join(tmp,'scope'); fs.mkdirSync(scoped);
const oldRegion={version:2,label:'Rochester Metropolitan Planning Area',area_km2:3406.9};
fs.writeFileSync(path.join(scoped,'regions.json.gz'),gzipSync(JSON.stringify(oldRegion)));
const writeScoped=(chunks)=>fs.writeFileSync(path.join(scoped,'snapshot.json.gz'),gzipSync(JSON.stringify({world:{size:256,chunks}})));
writeScoped([{x:0,y:0}]);
const canonical=path.resolve('cloud/roc_region.json'), packed=packRegion(scoped,canonical);
assert.equal(packed.towns,12); assert.equal(packed.retainedChunks,1);
assert.equal(JSON.parse(gunzipSync(fs.readFileSync(path.join(scoped,'regions.json.gz')))).version,3);
fs.writeFileSync(path.join(scoped,'regions.json.gz'),gzipSync(JSON.stringify(oldRegion)));
writeScoped([{x:-100,y:40}]);
assert.throws(()=>packRegion(scoped,canonical),/outside-region chunks/);
const chunkFolder=path.join(process.env.ROC_MAP,'chunks'),chunk=path.join(chunkFolder,fs.readdirSync(chunkFolder)[0]),originalChunk=fs.readFileSync(chunk);
const changedChunk=JSON.parse(gunzipSync(originalChunk));changedChunk.releaseSyncProbe=true;
fs.writeFileSync(chunk,gzipSync(JSON.stringify(changedChunk)));build(path.join(tmp,'changed'));
const changedRelease=JSON.parse(fs.readFileSync(path.join(tmp,'changed','release.json'),'utf8'));
assert.notEqual(changedRelease.version,release.version,'changed chunk must receive a fresh cache key');
fs.writeFileSync(chunk,originalChunk);
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8'), shell = fs.readFileSync(path.join(site, 'game_shell.js'), 'utf8');
assert(html.includes('name="roc-release" content="'+release.version+'"'));
assert(html.includes('roc-boot') && html.includes('game_theme.css?v='+release.version));
assert(!/href="[^"]*(?:studio|sibley-square)/i.test(html+shell), 'no developer/preview links on title or pause menu');
assert(!has('studio.html') && !has('studio_viewer.js') && !has('browser_panel.js'), 'no Studio in game bundle');
assert(shell.includes('id="gs-play"') && shell.includes('Title screen') && shell.includes('gs-update'));
const {parseStoryBible}=await import('../story_menu.mjs');
const currentOutline=parseStoryBible(fs.readFileSync('docs/STORY_BIBLE.md','utf8'));
const bakedMenu=fs.readFileSync(path.join(site,'story_menu.js'),'utf8').match(/\/\* CATALOG_START \*\/\s*(.*?)\s*\/\* CATALOG_END \*\//s);
assert.deepEqual(JSON.parse(bakedMenu[1]),currentOutline,'built menu must use current Bible headings');
assert(shell.includes('id="gs-story-title"')&&shell.includes('data-mission=')&&shell.includes('Not built'));

assert(shell.includes('roc.save.v1'), 'Continue uses the real world save');
assert(html.includes('ui_kit.css?v='+release.version) && has('ui_kit.css'));
for (const f of ['LobsterTwo-BoldItalic.ttf','LobsterTwo-OFL.txt','BarlowCondensed-Bold.ttf','BarlowCondensed-OFL.txt']) assert(has('fonts/'+f), 'bundled font '+f);
const ui = fs.readFileSync(path.join(site,'ui_kit.css'),'utf8');
for (const check of ['roc-panel-tabs','roc-ui-group','roc-control-list','roc-credits-brand','roc-interior-prompt','#gps-map','#ow-menu','#ow-status','prefers-reduced-motion']) assert(ui.includes(check) || shell.includes(check), 'UI kit '+check);
for (const glyph of ['play','settings','controller','info','back','home','map','pin','close','paw']) assert(ui.includes('[data-ui-icon="'+glyph+'"]'), 'shared icon '+glyph);
assert(shell.includes('for="gs-field-') && shell.includes('aria-pressed') && shell.includes('gs-play-label'));

const slides = [...html.matchAll(/src="\.\/artwork\/(loading-[a-f0-9]+\.[a-z]+)\?v=[a-f0-9]+" data-art="([^"]+)"/g)];
const sourceSlides = fs.readdirSync('cloud/artwork/loading').filter(f=>/^\d+-[a-z0-9-]+\.(?:jpg|jpeg|webp|png)$/.test(f)).sort();
assert.equal(slides.length, sourceSlides.length); assert(slides.length >= 8);
assert.equal((html.match(/<img[^>]+\ssrc="\.\/artwork\/loading-/g)||[]).length,1,'one fallback poster is requested eagerly');
assert.equal((html.match(/data-src="\.\/artwork\/loading-/g)||[]).length,sourceSlides.length-1,'all other artwork is deferred');
slides.forEach((slide,i)=>{assert.equal(slide[2],sourceSlides[i].replace(/^\d+-/,'').replace(/\.[^.]+$/,''));assert.deepEqual(fs.readFileSync(path.join(site,'artwork',slide[1])),fs.readFileSync(path.join('cloud/artwork/loading',sourceSlides[i])));});
const loadingCSS=fs.readFileSync(path.join(site,'game_theme.css'),'utf8');
assert(loadingCSS.includes('transition:opacity 1s ease-in-out') && loadingCSS.includes('roc-current'));
assert(html.includes('loading_art.js?v='+release.version) && has('loading_art.js'));
assert.equal((html.match(/<script src="\.\/loading_art.js/g)||[]).length,1,'one boot controller');
assert(shell.includes('window.rocLoading?.start(loading)') && shell.includes('window.rocLoading?.stop(loading)'));
assert(shell.includes('id="gs-tip" data-roc-tip') && !shell.includes('tipTimer'));
const vm = await import('node:vm');
// Use the real static adapter and inspect the actual network URLs, including its
// speculative loads. Only release.json should stay independent of the old build.
const apiRequests=[],base='https://example.test/ROC_Bottom/';
const apiWindow={fetch:async (u)=>{apiRequests.push(String(u));return new Response('{}');}};
const adapterContext=vm.createContext({window:apiWindow,document:{currentScript:{src:base+'static_api.js?v='+release.version}},URL,Response,Blob,Uint8Array,DecompressionStream,addEventListener(){},localStorage:{setItem(){},getItem(){return null;}},matchMedia(){return {matches:false};}});
vm.runInContext(fs.readFileSync(path.join(site,'static_api.js'),'utf8'),adapterContext);
await apiWindow.fetch('/api/snapshot');
await apiWindow.fetch('/api/chunk?snapshot=demo&id=256:0:0');
await apiWindow.fetch('/api/massing?snapshot=demo');
await apiWindow.fetch('./gameplay.json');
await apiWindow.fetch(new URL(base+'city_families.json'));
await apiWindow.fetch(new URL(base+'release.json?check=now'));
for(const u of apiRequests.filter(u=>!u.includes('release.json')))assert.equal(new URL(u).searchParams.get('v'),release.version,u);
assert(apiRequests.some(u=>u.includes('/map/chunks/256_0_0.json.gz')));
assert(apiRequests.some(u=>u===base+'release.json?check=now'));
assert.equal(apiWindow.ROC.url('/api/material?role=lighting&channel=hdr'),base+'map/materials/urban-lighting.hdr?v='+release.version);
assert.equal(apiWindow.ROC.url('/api/prop/street/props.glb'),base+'map/props/street/props.glb?v='+release.version);
// The public NAIP interpolation is an exact-byte optimization, not a lower
// resolution approximation. Compare the production API's full RGBA-layout
// payload to the original formula at every output pixel, including edge
// replication, unknown source cells (0 -> 128) and untouched fallback maps.
const naipSamples=Array.from({length:4096},(_,i)=>((i*73+(i>>6)*13+i%19)&255));
const naipWindow={fetch:async u=>new Response(String(u).includes('naip-pavement.json')?JSON.stringify({cellMetres:4,chunks:{'256_0_0':Buffer.from(naipSamples).toString('base64')}}):'{}')};
const naipContext=vm.createContext({window:naipWindow,document:{currentScript:{src:base+'static_api.js?v='+release.version}},URL,Response,Blob,Uint8Array,DecompressionStream,atob,addEventListener(){},localStorage:{setItem(){},getItem(){return null;}},matchMedia(){return {matches:false};}});
vm.runInContext(fs.readFileSync('cloud/static_api.js','utf8'),naipContext);
const naipResponse=await naipWindow.fetch('/api/detail/pavement?id=256:0:0');
assert.equal(naipResponse.status,200);const naipActual=new Uint8Array(await naipResponse.arrayBuffer()),full=1024,small=256;
const naipExpected=new Uint8Array(full*full+2*small*small);naipExpected.fill(128,full*full,full*full+small*small);naipExpected.fill(179,full*full+small*small);
const coarse=naipSamples.map(v=>v||128),sampleCoord=i=>Math.max(0,Math.min(63,(i+.5)/16-.5));
for(let y=0;y<full;y++){const v=sampleCoord(y),j=Math.floor(v),j1=Math.min(63,j+1),fy=v-j;for(let x=0;x<full;x++){const u=sampleCoord(x),i=Math.floor(u),i1=Math.min(63,i+1),fx=u-i;naipExpected[y*full+x]=Math.round((1-fy)*(coarse[j*64+i]*(1-fx)+coarse[j*64+i1]*fx)+fy*(coarse[j1*64+i]*(1-fx)+coarse[j1*64+i1]*fx));}}
assert.equal(Buffer.compare(naipActual,naipExpected),0,'every pavement byte stays identical');
assert.equal((await naipWindow.fetch('/api/detail/pavement?id=256:1:1')).status,404);

// A click just outside the real area must never snap to an inside road.
const guardWindow={fetch:async(u)=>new Response(String(u).includes('regions.json.gz')?fs.readFileSync('cloud/roc_region.json','utf8'):'{}')};
const guardContext=vm.createContext({window:guardWindow,document:{currentScript:{src:base+'static_api.js?v='+release.version}},URL,Response,Blob,Uint8Array,DecompressionStream,addEventListener(){},localStorage:{setItem(){},getItem(){return null;}},matchMedia(){return {matches:false};}});
vm.runInContext(fs.readFileSync('units.js','utf8'),guardContext);
vm.runInContext(fs.readFileSync('region_map.js','utf8'),guardContext);
vm.runInContext(fs.readFileSync('cloud/static_api.js','utf8'),guardContext);
const invalid=await guardWindow.fetch('/api/gps/route?start='+encodeURIComponent('[0,0]')+'&end='+encodeURIComponent('[-15497,15734]'));
assert.equal(invalid.status,400);
assert.match((await invalid.json()).error,/Outside the ROC Bottom story region/);
// Regional chart is display-only. Map outside the detailed city still has real roads,
 // but the same destination must not become routable unless actual gameplay chunks exist.
const chartRequests=[];
const chartWindow={fetch:async u=>{
 const pathname=new URL(u).pathname; chartRequests.push(pathname);
 const tile=pathname.match(/cartography\/(.+\.json\.gz)$/);
 if(tile) {const fp='cloud/road_chart/'+tile[1];return fs.existsSync(fp)?new Response(fs.readFileSync(fp)):new Response('{}',{status:404});}
 if(pathname.endsWith('regions.json.gz'))return new Response(fs.readFileSync('cloud/roc_region.json','utf8'));
 if(pathname.endsWith('roads.json.gz'))return new Response(JSON.stringify({size:256,chunks:['256:0:0'],roads:[{name:'Developed road',points:[[0,0],[100,0]],tags:{highway:'residential'}}]}));
 return new Response('{}');
}};
const chartContext=vm.createContext({window:chartWindow,document:{currentScript:{src:base+'static_api.js?v='+release.version}},URL,Response,Blob,Uint8Array,DecompressionStream,addEventListener(){},localStorage:{setItem(){},getItem(){return null;}},matchMedia(){return {matches:false};}});
for(const f of ['units.js','region_map.js','cloud/gps_core.js','cloud/static_api.js'])vm.runInContext(fs.readFileSync(f,'utf8'),chartContext);
const chartQuery=async(level,bounds)=>await (await chartWindow.fetch('/api/gps/map?level='+level+'&bounds='+encodeURIComponent(JSON.stringify(bounds)))).json();
const chartOverview=await chartQuery(0,[-20000,-20000,20000,20000]);
assert(chartOverview.referenceRoads&&chartOverview.roads.length>200&&chartOverview.roads.every(r=>r.mapTier>=3));
assert(chartOverview.roads.some(r=>r.points.some(p=>p[0]>10000)));
const chartFairport=await chartQuery(3,[11000,-7300,13200,-5300]);assert(chartFairport.referenceRoads&&chartFairport.roads.length>30&&chartFairport.roads.some(r=>r.mapTier===1));
assert(!chartRequests.some(u=>u.endsWith('/roads.json.gz')),'display chart never loads gameplay graph');
const chartRoute=async(end)=>chartWindow.fetch('/api/gps/route?start='+encodeURIComponent('[0,0]')+'&end='+encodeURIComponent(JSON.stringify(end)));
assert.equal((await chartRoute([90,0])).status,200);
assert.equal((await chartRoute([12166,-6557])).status,400);
const {STORY_SITES}=await import('../story_sites.mjs');
const {ACT_ONE_SITES}=await import('../story_act_one.mjs');
const scopeMap=new guardWindow.RegionMap(JSON.parse(fs.readFileSync('cloud/roc_region.json','utf8')));
for(const [name,site] of Object.entries({...STORY_SITES,...ACT_ONE_SITES}))for(const point of [site.road,site.walk])assert(scopeMap.contains(...point),'story staging remains in bounds: '+name);
// Fake clock + real shipped controller: both art and caption advance inside
// the same seven-second callback. Reopen, respawn, no artwork and reduced motion.
const store = new Map(), sessionStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
function classes(){const s=new Set();return {add:k=>s.add(k),contains:k=>s.has(k),toggle:(k,b)=>b?s.add(k):s.delete(k)};}
const image=(file,subject,i)=>{const attrs=new Map([['data-art',subject],[i===0?'src':'data-src',file]]);return {classList:classes(),complete:true,naturalWidth:1,getAttribute:k=>attrs.get(k)||'',setAttribute:(k,v)=>attrs.set(k,v)};};
function mkLayer(){return {classList:classes(),children:slides.map((a,i)=>image(a[1],a[2],i)),querySelectorAll(){return this.children;},cloneNode:mkLayer};}
function mkScreen(withArt=true){return {layer:withArt?mkLayer():null,tip:{textContent:'',isConnected:true},hidden:false,isConnected:true,classList:classes(),querySelector(s){return s==='.roc-art-layer'?this.layer:s==='[data-roc-tip]'?this.tip:null;},prepend(l){this.layer=l;},append(t){this.tip=t;}};}
const boot=mkScreen(),timers=new Map();let seq=0,reduced=false;
const ctx=vm.createContext({document:{querySelector:()=>boot},window:{},sessionStorage,Math:Object.create(Math),
  setInterval:(f,n)=>{assert.equal(n,7000);timers.set(++seq,f);return seq;},clearInterval:k=>timers.delete(k),
  matchMedia:()=>({matches:reduced})});
ctx.Math.random=()=>0.999; // force repeated identical RNG choices, ensuring no immediate repeat
vm.runInContext(fs.readFileSync(path.join(site,'loading_art.js'),'utf8'),ctx);
const api=ctx.window.rocLoading,photo=screen=>screen.layer.children.find(i=>i.classList.contains('roc-current'));
assert.equal(api.period,7000);
let first=photo(boot),firstTip=boot.tip.textContent;

assert(first && firstTip);assert(api.byArt[first.getAttribute('data-art')].includes(firstTip),'initial tip matches art');
assert.equal(boot.layer.children.filter(i=>i.getAttribute('src')).length,1,'boot requests only the selected eager fallback');
const tick=()=>[...timers.values()].forEach(f=>f()), seen=new Set([first.getAttribute('data-art')]);
for(let n=1;n<sourceSlides.length;n++){
  const prev=photo(boot),prevTip=boot.tip.textContent;tick();
  assert.notEqual(photo(boot),prev);assert.notEqual(boot.tip.textContent,prevTip);
  assert(api.byArt[photo(boot).getAttribute('data-art')].includes(boot.tip.textContent));
  assert(photo(boot).getAttribute('src'),'active deferred image is requested');
  seen.add(photo(boot).getAttribute('data-art'));
  assert.equal(boot.layer.children.filter(i=>i.getAttribute('src')).length,n+1,'hydrate only reached slide, not the whole library');
}
assert.equal(seen.size,sourceSlides.length,'every approved image appears once per cycle');
api.stop(boot);assert.equal(timers.size,0);
const respawn=mkScreen(false);api.start(respawn);assert(photo(respawn),'shared respawn loads approved art');assert.notEqual(photo(respawn).getAttribute('src'),first.getAttribute('src'),'avoid repeated first image on next start');
const before=respawn.tip.textContent;respawn.hidden=true;tick();assert.equal(timers.size,0);assert.equal(respawn.tip.textContent,before);
respawn.hidden=false;reduced=true;api.start(respawn);assert(photo(respawn));assert.equal(timers.size,0,'reduced motion keeps still');
reduced=false;api.start(respawn);assert.equal(timers.size,1);api.start(respawn);assert.equal(timers.size,1,'reopen cannot leave duplicate timer');api.stop(respawn);
assert.equal(new Set(respawn.layer.children).size,sourceSlides.length);
const plain=mkScreen(false),plainTimers=new Map();
const plainCtx=vm.createContext({document:{querySelector:()=>plain},window:{},sessionStorage,Math,
 setInterval:(f,n)=>{assert.equal(n,7000);plainTimers.set(1,f);return 1;},clearInterval:k=>plainTimers.delete(k),matchMedia:()=>({matches:false})});
vm.runInContext(fs.readFileSync(path.join(site,'loading_art.js'),'utf8'),plainCtx);assert(plain.tip.textContent);assert(!plain.layer);const plainFirst=plain.tip.textContent;plainTimers.get(1)();assert.notEqual(plain.tip.textContent,plainFirst);plainCtx.window.rocLoading.stop(plain);assert.equal(plainTimers.size,0);
assert(html.includes('name="roc-menu-art" content="true"')); assert(shell.includes('gs-has-menu-art'));
const hero=fs.readdirSync(path.join(site,'artwork')).find(f=>/^menu-[a-f0-9]+\.jpg$/.test(f));
assert(hero); assert.deepEqual(fs.readFileSync(path.join(site,'artwork',hero)),fs.readFileSync('cloud/artwork/menu.jpg'));


await import('../cloud/gps_core.js'); let seed = 5; const rnd = () => (seed = seed*16807%2147483647)/2147483647, kinds = ['primary', 'residential', 'service', 'secondary', 'motorway', 'tertiary', 'footway'], roads = [];
for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) for (const [a, b] of [[1, 0], [0, 1]]) if (i+a < 9 && j+b < 9 && rnd() > .12) { const k = kinds[Math.floor(rnd()*7)], t = {highway: k}; if (rnd() < .2) t.oneway = rnd() < .5 ? 'yes' : '-1'; if (rnd() < .05) t.access = 'private'; roads.push({name: `Street ${a ? j : 'N'+i}`, points: [[i*130, j*110], [i*130+a*60+3, j*110+b*50+4], [(i+a)*130, (j+b)*110]], tags: t}); }
const asks = Array.from({length: 40}, () => [[rnd()*1040, rnd()*880], [rnd()*1040, rnd()*880]]), py = `
import json,sys
sys.path.insert(0,'.')
from world_gps import RoadGraph
d=json.load(sys.stdin);g=RoadGraph(d['roads'],lambda p:p[0]<900);out=[]
for a,b in d['asks']:
    try: out.append(g.route(a,b)['distance_m'])
    except ValueError: out.append(None)
print(json.dumps({'routes':out,'nodes':len(g.nodes),'edges':len(g.edges),'search':[r['name'] for r in g.search('street')],'map':len(g.map((100,100,700,700),False)),'over':[r['points'] for r in g.overview((0,0,2000,2000))]}))`;
const want = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c', py], {input: JSON.stringify({roads, asks})})), g = new globalThis.ROCGps.RoadGraph(roads, x => x < 900), got = asks.map(([a, b]) => { try { return g.route(a, b).distance_m; } catch { return null; } });
got.forEach((v, i) => assert(v === want.routes[i] || Math.abs(v-want.routes[i]) <= 1, `route ${i}: ${v} / ${want.routes[i]}`)); assert(got.filter(v => v).length > 10);
assert.equal(g.nodes.length, want.nodes); assert.equal(g.edges.length, want.edges); assert.deepEqual(g.search('street').map(r => r.name), want.search); assert.equal(g.map([100, 100, 700, 700], false).length, want.map); assert.deepEqual(g.overview([0, 0, 2000, 2000]).map(r => r.points), want.over);
// Explicit topology regression: overpass intersects in 2D only; the ramp alone joins levels.
const upper = {name:'Elevated avenue',points:[[-100,0],[100,0]],tags:{highway:'residential',bridge:'yes',layer:'1'}};
const lower = {name:'Expressway',points:[[0,-100],[0,100]],tags:{highway:'motorway',oneway:'no'}};
const ramp = {name:'Ramp',points:[[100,0],[100,100],[0,100]],tags:{highway:'motorway_link',oneway:'yes'}};
const crossing = new globalThis.ROCGps.RoadGraph([upper,lower]);
assert.equal(crossing.route([-80,0],[80,0]).distance_m,160);
assert.equal(crossing.route([0,-80],[0,80]).distance_m,160);
assert.throws(()=>crossing.route([-80,0],[0,80]), /No connected road route/);
const connected = new globalThis.ROCGps.RoadGraph([upper,lower,ramp]);
assert.equal(connected.route([-80,0],[0,90]).distance_m,390);
assert.throws(()=>connected.route([0,50],[-80,0]), /No connected road route/);
assert.match(fs.readFileSync('sidewalk.js', 'utf8'), /#include <map_fragment>`/, 'snow and puddles attach to this include');
fs.rmSync(tmp, {recursive: true, force: true}); console.log('cloud version ok:', got.filter(v => v).length, 'routes match');
