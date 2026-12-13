#!/usr/bin/env node
// ROC Bottom visual QA: repeatable screenshots of the REAL playable browser build (Studio /play/latest).
// Every view in qa/views.json fixes camera position, angle, field of view, time of day, weather, season,
// resolution and quality, so before/after shots are directly comparable. The capture waits until the scene
// has finished loading (map chunks built, no new geometry or textures for several seconds) before it shoots.
//
//   node tools/roc_shot.js list
//   node tools/roc_shot.js shot  <view> [--label before] [--quality low|auto]   -> data/qa/<view>/<stamp>-<label>.png + .json
//   node tools/roc_shot.js pair  <view> <labelA> <labelB>                        -> side-by-side of the newest shots with those labels
//   node tools/roc_shot.js walk  <view> [--label x]   walks the view's `walk` path: feet-to-surface gaps, surface
//                                                     steps, frame rate, plus chase-camera frames along the way
//   node tools/roc_shot.js profile <view>            heights of the walk surface and the terrain along the view's
//                                                     `profile` line (find dips, ridges and kerbs numerically)
// Needs Studio running (python studio.py) and Playwright with Chromium (pre-installed in Claude's cloud container;
// on Windows: npm i -D playwright && npx playwright install chromium). Shots go under data/ (gitignored): they can
// show licensed-local aerial imagery, so never commit them.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), VIEWS = path.join(ROOT, 'qa', 'views.json'), OUT = path.join(ROOT, 'data', 'qa');
const BASE = process.env.ROC_URL || 'http://127.0.0.1:8765';
const args = process.argv.slice(2), cmd = args[0], opt = k => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : null; };
const views = () => JSON.parse(fs.readFileSync(VIEWS, 'utf8')).views;
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');

async function openGame(v, quality) {
  let chromium; try { ({chromium} = require('playwright')); } catch { console.error('Playwright is missing: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
  // Default: SwiftShader (same pixels on every machine). ROC_GPU=d3d11 uses this machine's real GPU on Windows
  // (headless Chromium otherwise falls back to SwiftShader), which is what frame-time comparisons need.
  const gpuArgs = process.env.ROC_GPU === 'd3d11' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']
    : process.env.ROC_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({args: gpuArgs});
  const [w, h] = v.resolution || [1280, 720];
  const page = await (await browser.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1})).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const settings = {season: v.season || 'fall', weather: v.weather || 'sun', time: v.time || 'day', clock: 'frozen', look: 2, radio: false, hints: false, volume: 0};
  await page.addInitScript(s => { localStorage.setItem('roc.settings.v1', JSON.stringify(s)); localStorage.setItem('roc.missions.v1', '{"seenIntro":true}'); }, settings);
  const url = `${BASE}/play/latest?start=0&fresh&quality=${quality}`;
  await page.goto(url, {timeout: 120000});
  try { await page.waitForFunction(() => window.roc3d?.me?.ready, null, {timeout: 300000}); }
  catch (e) { const why = await page.evaluate(() => document.getElementById('loading')?.innerText || document.body.innerText.slice(0, 300)); fs.mkdirSync(OUT, {recursive: true}); await page.screenshot({path: path.join(OUT, 'failed-load.png')}); throw new Error('game did not finish loading: ' + why + ' | ' + errors.slice(0, 3).join(' | ')); }
  // Only the scene in QA shots: minimap, place name, health/cash, status line and toasts hidden (--hud keeps them).
  if (!args.includes('--hud')) await page.addStyleTag({content: '#minimap,#gs-loc,#ow-vitals,#ow-status,#toast,.toast,#news,#where,#stats,#hud,#help,#nav,#ow-ringo-btn,#build,#prompt,#target,#card{display:none!important}'});
  return {browser, page, errors, settings};
}
// Loaded = every chunk the stream wants is built and the renderer's geometry/texture counts have not changed for
// `quiet` seconds (props, trees, facades and textures arrive after the chunk itself).
async function settle(page, {quiet = 5, max = 240} = {}) {
  let last = '', same = 0, t = 0;
  for (; t < max; t++) {
    const s = await page.evaluate(() => { const R = roc3d, ch = [...R.chunks.values()], i = R.renderer.info.memory;
      return {sig: `${ch.filter(c => c.group).length}/${ch.length}/${i.geometries}/${i.textures}`, loading: !document.getElementById('loading')?.hidden && document.getElementById('loading')?.offsetParent != null}; });
    if (s.sig === last && !s.loading) same++; else { same = 0; last = s.sig; }
    if (same >= quiet && t >= 8) break;
    await page.waitForTimeout(1000);
  }
  return {seconds: t, state: last};
}
async function frame(page, v) {
  await page.evaluate(v => {
    const R = roc3d; R.clock().hour = v.hour ?? 13; R.clock().running = false;
    R.setView({x: v.x, y: v.y, h: v.h, yaw: v.yaw * Math.PI / 180, pitch: (v.pitch || 0) * Math.PI / 180, fov: v.fov || 60});
  }, v);
}
async function shot(name) {
  const v = views()[name]; if (!v) throw new Error('no view ' + name + ' (see qa/views.json)');
  const quality = opt('quality') || v.quality || 'low', label = opt('label') || 'shot';
  const {browser, page, errors, settings} = await openGame(v, quality);
  await frame(page, v); const loaded = await settle(page); await frame(page, v); await page.waitForTimeout(1500);
  const dir = path.join(OUT, name); fs.mkdirSync(dir, {recursive: true});
  const file = path.join(dir, `${stamp()}-${label}`);
  await page.screenshot({path: file + '.png'});
  const info = await page.evaluate(() => ({fps: roc3d.frameStats?.slice(-4), quality: roc3d.quality, gl: (() => { const g = roc3d.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); })(), camera: roc3d.camera.position.toArray().map(n => +n.toFixed(2)), build: new URLSearchParams(location.search).get('build') || location.pathname}));
  const meta = {view: name, label, ...v, quality, settings, loaded, captured: new Date().toISOString(), url: page.url(), ...info, errors};
  fs.writeFileSync(file + '.json', JSON.stringify(meta, null, 1));
  console.log(file + '.png'); console.log(`loaded in ${loaded.seconds}s (${loaded.state}) · errors ${errors.length}${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await browser.close(); return file + '.png';
}
function newest(name, label) {
  const dir = path.join(OUT, name); const f = fs.readdirSync(dir).filter(n => n.endsWith(`-${label}.png`)).sort().pop();
  if (!f) throw new Error(`no ${label} shot for ${name}`); return path.join(dir, f);
}
async function pair(name, a, b) {
  const {chromium} = require('playwright'), browser = await chromium.launch(), page = await browser.newPage();
  const A = newest(name, a), B = newest(name, b), src = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  const url = await page.evaluate(async ([sa, sb, la, lb]) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = s; }), [ia, ib] = await Promise.all([load(sa), load(sb)]);
    const c = document.createElement('canvas'); c.width = ia.width + ib.width + 8; c.height = Math.max(ia.height, ib.height) + 30;
    const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.drawImage(ia, 0, 30); g.drawImage(ib, ia.width + 8, 30);
    g.fillStyle = '#fff'; g.font = '18px sans-serif'; g.fillText(la, 8, 21); g.fillText(lb, ia.width + 16, 21); return c.toDataURL('image/jpeg', .9);
  }, [src(A), src(B), a, b]);
  const out = path.join(OUT, name, `${stamp()}-${a}-vs-${b}.jpg`); fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(out); await browser.close();
}
async function walk(name) {
  const v = views()[name]; if (!v?.walk) throw new Error('view needs a walk: [[x,y],...]');
  const quality = opt('quality') || v.quality || 'low', label = opt('label') || 'walk';
  const {browser, page, errors} = await openGame(v, quality);
  await page.evaluate(([x, y]) => roc3d.respawnAt({x, y, name: 'QA walk'}, []), v.walk[0]);
  await page.waitForTimeout(3000); await settle(page, {quiet: 4});
  const dir = path.join(OUT, name); fs.mkdirSync(dir, {recursive: true});
  const rows = [], shots = [];
  for (let k = 1; k < v.walk.length; k++) {
    const [tx, ty] = v.walk[k];
    for (let t = 0; t < 40; t++) {
      const r = await page.evaluate(([tx, ty]) => {
        const R = roc3d, me = R.me, d = Math.hypot(tx - me.x, ty - me.y);
        R.cam.yaw = Math.atan2(ty - me.y, tx - me.x) - Math.PI / 2; if (d > .6) R.keys.add('w'); else R.keys.delete('w');
        // Feet: lowest skinned-sole sample per foot against the walk surface under it.
        const A = R.anim(), feet = (A.legs || []).map(l => { const p = l.ankle.getWorldPosition(new l.ankle.position.constructor()); return +(p.y - R.walkGround(p.x, -p.z, me.z + .5)).toFixed(3); });
        return {x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(3), ground: +R.walkGround(me.x, me.y, me.z + .5).toFixed(3), terrain: +R.groundAt(me.x, me.y).toFixed(3), ankles: feet, d, fps: R.frameStats?.slice(-1)[0]};
      }, [tx, ty]);
      rows.push(r); if (r.d < .6) break;
      if (t % 10 === 0) { const f = path.join(dir, `${stamp()}-${label}-${k}-${t}.png`); await page.screenshot({path: f}); shots.push(f); }
      await page.waitForTimeout(500);
    }
  }
  await page.evaluate(() => roc3d.keys.delete('w'));
  let worst = 0, steps = 0; for (let i = 1; i < rows.length; i++) { const s = Math.abs(rows[i].ground - rows[i - 1].ground); worst = Math.max(worst, s); if (s > .12) steps++; }
  const ankles = rows.flatMap(r => r.ankles), report = {view: name, samples: rows.length, maxSurfaceStep: +worst.toFixed(3), stepsOver12cm: steps,
    ankleHeight: {min: Math.min(...ankles), max: Math.max(...ankles)}, playerOffGround: Math.max(...rows.map(r => Math.abs(r.z - r.ground))), fps: rows.map(r => r.fps).filter(Boolean), errors, shots,
    gl: await page.evaluate(() => (() => { const g = roc3d.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); })())};
  fs.writeFileSync(path.join(dir, `${stamp()}-${label}.walk.json`), JSON.stringify({report, rows}, null, 1));
  console.log(JSON.stringify(report, null, 1)); await browser.close();
}
async function profile(name) {
  const v = views()[name]; if (!v?.profile) throw new Error('view needs a profile: [[x0,y0],[x1,y1]]');
  const {browser, page} = await openGame(v, opt('quality') || v.quality || 'low');
  const [[x0, y0], [x1, y1]] = v.profile;
  await page.evaluate(([x, y]) => roc3d.respawnAt({x, y, name: 'QA profile'}, []), [(x0 + x1) / 2, (y0 + y1) / 2]); await page.waitForTimeout(3000); await settle(page, {quiet: 4});
  const rows = await page.evaluate(([x0, y0, x1, y1]) => { const R = roc3d, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)), out = [];
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, w = R.walkGround(x, y, 400); out.push([i, +w.toFixed(2), +R.groundAt(x, y).toFixed(2)]); } return out; }, [x0, y0, x1, y1]);
  console.log('metre  walk  terrain'); for (const r of rows) console.log(r.join('  ')); await browser.close();
}
(async () => {
  if (cmd === 'list') { for (const [k, v] of Object.entries(views())) console.log(k.padEnd(28), v.note || ''); return; }
  if (cmd === 'shot') return shot(args[1]);
  if (cmd === 'pair') return pair(args[1], args[2], args[3]);
  if (cmd === 'walk') return walk(args[1]);
  if (cmd === 'profile') return profile(args[1]);
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 17).join('\n'));
})().catch(e => { console.error(e.stack || e); process.exit(1); });
