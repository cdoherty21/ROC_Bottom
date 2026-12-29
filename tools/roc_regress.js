#!/usr/bin/env node
// Visual regression and render cost: loads the real game ONCE, visits fixed cameras, saves a picture and the renderer's own counters
// for each, and compares two runs. Works on Studio (real map) and on tools/roc_proving_ground.mjs (synthetic, for code changes).
//
//   node tools/roc_regress.js run <label> [--only view,view] [--quality auto|low]   -> data/qa/regress/<label>/<view>.png + report.json
//   node tools/roc_regress.js compare <labelA> <labelB>                             -> side-by-sides, % of changed pixels, cost changes
//   node tools/roc_regress.js bench <label> [--seconds 10]                          -> frame times while standing at each camera
// ROC_VIEWS picks the camera file (default qa/views.json); ROC_URL the server; ROC_GPU=1 uses the real graphics card.
// Frame rates measured without ROC_GPU=1 come from a software renderer and say nothing about a real computer; the report records which.
// Pictures stay under data/ (never committed): on a real map they show licensed aerial imagery.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'data', 'qa', 'regress'), BASE = process.env.ROC_URL || 'http://127.0.0.1:8765';
const views = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.env.ROC_VIEWS || 'qa/views.json'), 'utf8')).views;
const [cmd, A, B] = process.argv.slice(2), opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const {chromium} = require('playwright');
const launch = () => chromium.launch({args: process.env.ROC_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});

async function open(quality, hold = '') {
  const browser = await launch(), page = await (await browser.newContext({viewport: {width: 1120, height: 630}, deviceScaleFactor: 1})).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); if (/could not plan|form failed/i.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('roc.settings.v1', JSON.stringify({season: 'fall', weather: 'sun', time: 'day', clock: 'frozen', look: 2, radio: false, hints: false, volume: 0})); localStorage.setItem('roc.missions.v1', '{"seenIntro":true}');
    for (const k of ['skipArea.city', 'skipArea.fairport', 'skipRelief', 'skipDefects']) localStorage.setItem('roc.' + k, '1'); });
  await page.goto(`${BASE}/play/latest?start=0&fresh&quality=${quality}${hold}`, {timeout: 120000}); await page.waitForFunction(() => window.roc3d?.me?.ready, null, {timeout: 300000});
  await page.addStyleTag({content: '#minimap,#gs-loc,#ow-vitals,#ow-wanted,#ow-status,#toast,.toast,#news,#where,#stats,#hud,#help,#nav,#ow-ringo-btn,#build,#prompt,#target,#card{display:none!important}'});
  return {browser, page, errors};
}
async function visit(page, v) {
  await page.evaluate(async v => { // the frozen clock does not repaint the sky by itself
    const {skyAt} = await import('/world_sim.js'); roc3d.weather()?.setSky(skyAt(v.hour ?? 13)); const R = roc3d; R.clock().hour = v.hour ?? 13; R.clock().running = false; R.setView({x: v.x, y: v.y, h: v.h, yaw: v.yaw * Math.PI / 180, pitch: (v.pitch || 0) * Math.PI / 180, fov: v.fov || 60, hero: v.hero}); }, v);
  let last = '', same = 0; // loaded = every wanted chunk built and nothing new for 3 s
  for (let t = 0; t < 90 && (same < 3 || t < 4); t++) {
    await page.waitForTimeout(1000);
    const s = await page.evaluate(() => { const R = roc3d, c = [...R.chunks.values()], want = R.stream().target.size, m = R.renderer.info.memory; return {built: c.filter(x => x.group).length >= want, sig: `${c.length}/${m.geometries}/${m.textures}`}; });
    if (s.built && s.sig === last) same++; else same = 0; last = s.sig;
  }
}
// Counts what the main camera really draws: one plain scene render, outside the game's own post-processing passes.
const cost = page => page.evaluate(() => { const R = roc3d, i = R.renderer.info, auto = i.autoReset; i.autoReset = false; i.reset(); R.renderer.render(R.scene, R.camera); const out = {draws: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, heap_mb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null}; i.autoReset = auto; return out; });
const wanted = () => { const only = opt('only'); return Object.entries(views).filter(([k]) => !only || only.split(',').includes(k)); };
const machine = page => page.evaluate(() => { const g = roc3d.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });

async function run(label) {
  const quality = opt('quality', 'auto'), dir = path.join(OUT, label), {browser, page, errors} = await open(quality, '&hold=1'), report = {label, quality, server: BASE, taken: new Date().toISOString(), renderer: await machine(page), views: {}}; fs.mkdirSync(dir, {recursive: true});
  for (const [name, v] of wanted()) {
    await visit(page, v); await page.waitForTimeout(1200); await page.screenshot({path: path.join(dir, name + '.png'), timeout: 240000});
    report.views[name] = await cost(page); console.log(name.padEnd(26), JSON.stringify(report.views[name])); report.errors = [...new Set(errors)]; fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 1));
  }
  await browser.close(); if (errors.length) { console.log('ERRORS', [...new Set(errors)].slice(0, 6)); process.exitCode = 1; }
}
async function compare(a, b) {
  const read = l => JSON.parse(fs.readFileSync(path.join(OUT, l, 'report.json'), 'utf8')), ra = read(a), rb = read(b), out = path.join(OUT, `${a}-vs-${b}`), browser = await launch(), page = await browser.newPage(); fs.mkdirSync(out, {recursive: true});
  for (const name of Object.keys(ra.views).filter(k => rb.views[k])) {
    const src = l => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, l, name + '.png')).toString('base64');
    const {url, changed} = await page.evaluate(async ([sa, sb, la, lb]) => {
      const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = s; }), [ia, ib] = await Promise.all([load(sa), load(sb)]), px = i => { const c = document.createElement('canvas'); c.width = 280; c.height = 158; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 280, 158); return g.getImageData(0, 0, 280, 158).data; };
      const p = px(ia), q = px(ib); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 36) n++;
      const c = document.createElement('canvas'); c.width = ia.width + ib.width + 8; c.height = ia.height + 30; const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.drawImage(ia, 0, 30); g.drawImage(ib, ia.width + 8, 30); g.fillStyle = '#fff'; g.font = '18px sans-serif'; g.fillText(la, 8, 21); g.fillText(lb, ia.width + 16, 21); return {url: c.toDataURL('image/jpeg', .9), changed: n / (p.length / 4)};
    }, [src(a), src(b), a, b]);
    fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); const x = ra.views[name], y = rb.views[name], pc = k => `${x[k]} -> ${y[k]} (${y[k] >= x[k] ? '+' : ''}${Math.round((y[k] / x[k] - 1) * 100)}%)`;
    console.log(`${name.padEnd(26)} changed ${(changed * 100).toFixed(1).padStart(5)}%   draws ${pc('draws')}   triangles ${pc('triangles')}`);
  }
  await browser.close();
}
async function bench(label) {
  const quality = opt('quality', 'auto'), seconds = Number(opt('seconds', 10)), {browser, page} = await open(quality), name = await machine(page), soft = /swiftshader|llvmpipe|software/i.test(name), rows = {}; console.log('renderer:', name, soft ? '(SOFTWARE: frame rates are not meaningful for a real computer)' : '');
  for (const [k, v] of wanted()) { await visit(page, v); const f = await page.evaluate(s => new Promise(done => { const t = []; let last = performance.now(), end = last + s * 1000; const tick = n => { t.push(n - last); last = n; n < end ? requestAnimationFrame(tick) : done(t); }; requestAnimationFrame(tick); }), seconds);
    f.sort((p, q) => p - q); rows[k] = {fps: +(1000 * f.length / f.reduce((s, x) => s + x, 0)).toFixed(1), p95_ms: +f[Math.floor(f.length * .95)].toFixed(1), ...await cost(page)}; console.log(k.padEnd(26), JSON.stringify(rows[k])); }
  fs.mkdirSync(path.join(OUT, label), {recursive: true}); fs.writeFileSync(path.join(OUT, label, 'bench.json'), JSON.stringify({label, quality, renderer: name, software: soft, taken: new Date().toISOString(), views: rows}, null, 1)); await browser.close();
}
(cmd === 'run' && A ? run(A) : cmd === 'compare' && B ? compare(A, B) : cmd === 'bench' && A ? bench(A) : Promise.resolve(console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 11).join('\n')))).catch(e => { console.error(e.stack || e); process.exit(1); });
