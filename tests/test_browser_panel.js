'use strict';
// Studio "Play Browser Build" / "Build / Open in Unreal" panel: wording, which Unreal action the button
// takes, the play link (always /play/latest in a new tab), and that every element it uses exists.
const vm = require('node:vm'), fs = require('node:fs'), assert = require('node:assert/strict');
const html = fs.readFileSync('studio.html', 'utf8');
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
const src = fs.readFileSync('browser_panel.js', 'utf8');
for (const m of src.matchAll(/\$\('([^']+)'\)/g)) assert(ids.has(m[1]), 'Missing Studio element: ' + m[1]);
assert(html.includes('>Play Browser Build</button>') && html.includes('>Build / Open in Unreal</button>'));
assert(html.includes('<script src="/browser_panel.js"></script>'));
const els = new Map();
const el = id => { if (!els.has(id)) els.set(id, {id, value: id === 'browser-quality' ? 'auto' : id === 'browser-area' ? 'liberty-pole' : '', hidden: false, disabled: false, textContent: '', options: [], replaceChildren() {}, append() {}}); return els.get(id); };
const opened = [];
const ctx = vm.createContext({document: {getElementById: el, createElement: () => ({append() {}})}, window: {open: (u, t) => { opened.push([u, t]); return {}; }},
  location: {origin: 'http://127.0.0.1:8765'}, localStorage: {getItem: () => null, setItem() {}}, fetch: async () => ({ok: false}), setTimeout: () => 0, clearTimeout() {},
  URLSearchParams, Option: class {}});
ctx.window.rocBrowserPanel = null;
vm.runInContext(src.replace('window.rocBrowserPanel=', 'globalThis.__p=window.rocBrowserPanel='), ctx);
const {describeBrowser, describeUnreal, playUrl} = ctx.__p;

let b = describeBrowser({latest: {label: '0.9.4', built_at: '2026-12-08T02:21:48+00:00', area: 'liberty-pole', area_label: 'Liberty Pole', world_hash: 'a'}, world_hash: 'a', state: {state: 'idle'}});
assert.match(b.info, /^Browser build 0\.9\.4 · .* · Liberty Pole · ready$/);
assert.equal(b.failed, '');
b = describeBrowser({latest: {label: '0.9.4', built_at: 'x', area_label: 'Liberty Pole', world_hash: 'a'}, world_hash: 'b', state: {state: 'idle'}});
assert.match(b.info, /shared world changed since; Play rebuilds it first/);
b = describeBrowser({latest: {label: '0.9.4', built_at: '2026-12-08T02:21:48+00:00', area_label: 'Liberty Pole'}, failed: {label: '0.9.5', error: 'catalog broken'}, state: {state: 'idle'}});
assert.match(b.failed, /0\.9\.5 failed: catalog broken\. Build 0\.9\.4 .* is still ready to play\./);
b = describeBrowser({latest: null, state: {state: 'running', message: 'resolving shared world'}});
assert.match(b.info, /Building the first browser build/);

assert.equal(describeUnreal({project: null, editor: null}).action, 'connect');
assert.equal(describeUnreal({project: 'p', editor: 'e', state: 'running'}).action, null);
assert.equal(describeUnreal({project: 'p', editor: 'e', last: null, world_hash: 'h'}).action, 'build');
assert.equal(describeUnreal({project: 'p', editor: 'e', last: {world_hash: 'old'}, world_hash: 'h'}).action, 'build');
assert.equal(describeUnreal({project: 'p', editor: 'e', last: {world_hash: 'h', built_at: '2026-12-08T03:00:00'}, world_hash: 'h'}).action, 'play');

assert.match(playUrl(), /^\/play\/latest\?quality=auto&area=liberty-pole&profile=Laptop$/);
assert.match(playUrl({goto: 'lp.ringo'}), /goto=lp\.ringo/);
el('play-browser').onclick();
assert.deepEqual(opened[0], ['/play/latest?quality=auto&area=liberty-pole&profile=Laptop', '_blank']);
console.log('Studio browser/Unreal panel tests passed: build wording, failure notice, Unreal action choice, new-tab latest link');
