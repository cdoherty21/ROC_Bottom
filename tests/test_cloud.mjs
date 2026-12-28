// The version without a desktop: the site builds with no server addresses left, and browser GPS matches world_gps.py.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {execFileSync} from 'node:child_process';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roc-cloud-')); process.env.ROC_MAP = path.join(tmp, 'map');
execFileSync(process.execPath, ['tools/cloud.mjs', 'proving'], {env: process.env}); const {build} = await import('../tools/cloud.mjs'); build(path.join(tmp, 'site'));
const has = f => fs.existsSync(path.join(tmp, 'site', f)); for (const f of ['index.html', 'mercantile.html', 'sibley.js', 'play3d.js', 'static_api.js', 'touch.js', 'gps_core.js', 'gameplay.json', 'map/snapshot.json.gz', 'sibley-square/index.html', 'vendor/three.core.js', '.nojekyll']) assert(has(f), f);
for (const f of fs.readdirSync(path.join(tmp, 'site'))) if (f.endsWith('.js')) { const m = path.join(tmp, 'x.mjs'); fs.copyFileSync(path.join(tmp, 'site', f), m); execFileSync(process.execPath, ['--check', m]); for (const [, n] of fs.readFileSync(m, 'utf8').matchAll(/from ['"]\.\/([^'"?]+)[^'"]*['"]/g)) assert(has(n), `${f} imports ${n}`); }
const tags = new Set(), site = path.join(tmp, 'site'); let links = 0; // every script and import carries the same version, or browsers mix old and new files
for (const f of ['index.html', 'mercantile.html', ...fs.readdirSync(site).filter(f => f.endsWith('.js')), ...fs.readdirSync(path.join(site, 'vendor')).filter(f => f.endsWith('.js')).map(f => 'vendor/'+f)]) for (const [, u] of fs.readFileSync(path.join(site, f), 'utf8').matchAll(/(?:\bfrom|\bsrc=)\s*['"](\.\.?\/[^'"]+)['"]/g)) { links++; tags.add(u.split('?v=')[1]); }
assert(links > 100); assert.equal(tags.size, 1); assert.match([...tags][0] || '', /^[0-9a-f]{10}$/);
const release = JSON.parse(fs.readFileSync(path.join(site, 'release.json'), 'utf8'));
assert.equal(release.version, [...tags][0]); assert(Number.isFinite(Date.parse(release.built_at)));
const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8'), shell = fs.readFileSync(path.join(site, 'game_shell.js'), 'utf8');
assert(html.includes('name="roc-release" content="'+release.version+'"'));
assert(html.includes('roc-boot') && html.includes('game_theme.css?v='+release.version));
assert(!/href="[^"]*(?:studio|sibley-square)/i.test(html+shell), 'no developer/preview links on title or pause menu');
assert(!has('studio.html') && !has('studio_viewer.js') && !has('browser_panel.js'), 'no Studio in game bundle');
assert(shell.includes('id="gs-play"') && shell.includes('Title screen') && shell.includes('gs-update'));
assert(shell.includes('roc.save.v1'), 'Continue uses the real world save');
assert(html.includes('ui_kit.css?v='+release.version) && has('ui_kit.css'));
for (const f of ['LobsterTwo-BoldItalic.ttf','LobsterTwo-OFL.txt','BarlowCondensed-Bold.ttf','BarlowCondensed-OFL.txt']) assert(has('fonts/'+f), 'bundled font '+f);
const ui = fs.readFileSync(path.join(site,'ui_kit.css'),'utf8');
for (const check of ['roc-panel-tabs','roc-ui-group','roc-control-list','roc-credits-brand','roc-interior-prompt','#gps-map','#ow-menu','#ow-status','prefers-reduced-motion']) assert(ui.includes(check) || shell.includes(check), 'UI kit '+check);
for (const glyph of ['play','settings','controller','info','back','home','map','pin','close','paw']) assert(ui.includes('[data-ui-icon="'+glyph+'"]'), 'shared icon '+glyph);
assert(shell.includes('for="gs-field-') && shell.includes('aria-pressed') && shell.includes('gs-play-label'));

const slides = [...html.matchAll(/src="\.\/artwork\/(loading-[a-f0-9]+\.[a-z]+)\?v=[a-f0-9]+" style="animation-delay:([^"]+)"/g)];
const sourceSlides = fs.readdirSync('cloud/artwork/loading').filter(f=>/^\d+-[a-z0-9-]+\.(?:jpg|jpeg|webp|png)$/.test(f)).sort();
assert.equal(slides.length, sourceSlides.length); assert(slides.length >= 4);
slides.forEach((slide,i)=>{assert.equal(slide[2],(i*7-1)+'s'); assert.deepEqual(fs.readFileSync(path.join(site,'artwork',slide[1])),fs.readFileSync(path.join('cloud/artwork/loading',sourceSlides[i])));});
assert(fs.readFileSync(path.join(site,'game_theme.css'),'utf8').includes('roc-art-show '+slides.length*7+'s'));
// Simulate repeated boot / play loading views using the genuine shuffle code.
const vm = await import('node:vm'); const store = new Map();
const sessionStorage = {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const layer = {children:sourceSlides.map(f=>({style:{},getAttribute:()=>f})),querySelectorAll(){return this.children;},appendChild(img){this.children=this.children.filter(i=>i!==img);this.children.push(img);}};
const ctx = vm.createContext({document:{querySelector:()=>layer},window:{},sessionStorage,Math:Object.create(Math)});
ctx.Math.random=()=>0.999; // intentionally choose the same candidate repeatedly: de-dup must still work
const shuffle=fs.readFileSync('cloud/loading_art.js','utf8');
vm.runInContext(shuffle,ctx);
const first=layer.children[0];ctx.window.rocRotateArt(layer);
assert.notEqual(layer.children[0],first);
const next=layer.children[0];vm.runInContext(shuffle,ctx);assert.notEqual(layer.children[0],next);
assert.equal(new Set(layer.children).size,sourceSlides.length);
layer.children.forEach((img,i)=>assert.equal(img.style.animationDelay,(i*7-1)+'s'));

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
assert.match(fs.readFileSync('sidewalk.js', 'utf8'), /#include <map_fragment>`/, 'snow and puddles attach to this include');
fs.rmSync(tmp, {recursive: true, force: true}); console.log('cloud version ok:', got.filter(v => v).length, 'routes match');
