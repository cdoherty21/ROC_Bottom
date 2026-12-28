// node shot.mjs OUT.jpg WxH "view=corner" | OUT.jpg WxH '{"x":..,"y":..,"deg":[yaw,pitch],"fov":..}' ...
import {createRequire} from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import {execSync} from 'child_process';
const g = execSync('npm root -g').toString().trim(), {chromium} = createRequire(g+'/x.js')('playwright'), root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../web');
const type = {html: 'text/html', js: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png'};
export async function open(w, h, q = '', opt = {}) {
  const srv = http.createServer((r, s) => { const f = path.join(root, decodeURIComponent(r.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, {'content-type': type[f.split('.').pop()] || 'application/octet-stream'}); s.end(d); }); }); await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await b.newPage({viewport: {width: w, height: h}, ...opt});
  p.on('console', m => { if (/error|warn/.test(m.type())) console.log(m.text().slice(0, 1500)); }); p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/index.html?${q}`); await p.waitForFunction(() => document.body.dataset.ready, null, {timeout: 240000}); return {p, close: async () => { await b.close(); srv.close(); }};
}
if (process.argv[1].endsWith('shot.mjs')) {
  const [,, out, sz, ...v] = process.argv, [w, h] = sz.split('x').map(Number), {p, close} = await open(w, h, 'shot&dpr=1'); let i = 0;
  for (const s of v) { const d = await p.evaluate(s => { s[0] === '{' ? app.set(JSON.parse(s)) : app.go(s); app.draw(); return [document.querySelector('canvas').toDataURL('image/jpeg', .93), app.info()]; }, s); const f = v.length > 1 ? out.replace('.jpg', `-${i++}.jpg`) : out; fs.writeFileSync(f, Buffer.from(d[0].split(',')[1], 'base64')); console.log(f, JSON.stringify(d[1])); }
  await close();
}
