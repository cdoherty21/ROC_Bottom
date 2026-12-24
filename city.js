'use strict';
// City Development dashboard (/city): progress map and numbers from city_registry.py. Every number comes from the registry or from
// the last game session; a value that has not been measured is shown as such.
(() => {
  const $ = id => document.getElementById(id), canvas = $('map'), ctx = canvas.getContext('2d');
  const STATUS = [['unprocessed', '#8b969b', 'Unprocessed'], ['error', '#e5533d', 'Errors'], ['basic', '#ee9238', 'Basic geometry'], ['procedural', '#e8cf47', 'Procedurally detailed'], ['matched', '#4f94e8', 'Reference-matched'], ['reviewed', '#55b567', 'Reviewed and completed']];
  const COLOR = Object.fromEntries(STATUS.map(([k, c]) => [k, c])), num = n => n == null ? 'Not measured' : Number(n).toLocaleString('en-US');
  const el = (tag, text, attrs = {}) => { const e = document.createElement(tag); if (text != null) e.textContent = text; for (const [k, v] of Object.entries(attrs)) k === 'onclick' ? e.onclick = v : e.setAttribute(k, v); return e; };
  let data = null, center = [-692.5, 499.5], scale = .35, w = 0, h = 0, houses = [], chosen = null, drag = null, loadT = 0, box = null;
  const px = ([x, y]) => [w / 2 + (x - center[0]) * scale, h / 2 - (y - center[1]) * scale], world = (x, y) => [center[0] + (x - w / 2) / scale, center[1] - (y - h / 2) / scale];
  const api = async (path, body) => { const r = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : undefined), d = await r.json(); if (!r.ok) throw Error(d.error || 'Request failed'); return d; };
  const say = (text, bad) => { $('note').hidden = !text; $('note').textContent = text || ''; $('note').className = bad ? 'bad' : ''; };

  function draw() {
    if (!w) return; ctx.fillStyle = '#0e161b'; ctx.fillRect(0, 0, w, h); if (!data?.ready) return;
    const single = scale >= .22, size = 256;
    if (!single || !houses.length) for (const [s, cx, cy, ...n] of data.blocks) { // each map square in the mix of its buildings
      const [a, b] = px([cx * s, (cy + 1) * s]), side = size * scale * s / size, total = n.reduce((p, q) => p + q, 0); if (a > w || b > h || a + side < 0 || b + side < 0 || !total) continue;
      let at = 0; n.forEach((count, i) => { if (!count) return; const part = side * count / total; ctx.fillStyle = STATUS[i][1]; ctx.globalAlpha = .35 + .5 * Math.min(1, total / 60); ctx.fillRect(a + at, b, Math.max(part, .6), Math.max(side - 1, .7)); at += part; }); ctx.globalAlpha = 1;
    }
    if (single) for (const [id, status, ring] of houses) { ctx.beginPath(); ring.forEach((p, i) => { const [x, y] = px(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fillStyle = COLOR[status]; ctx.fill(); if (id === chosen) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); } }
    ctx.font = '600 12px system-ui'; ctx.textAlign = 'center'; for (const d of data.districts) { if (scale > .5) break; const [x, y] = px([d.x, d.y]); if (d.radius * scale < 16 || x < 0 || y < 0 || x > w || y > h) continue; ctx.lineWidth = 3; ctx.strokeStyle = '#0e161b'; ctx.strokeText(d.name, x, y); ctx.fillStyle = '#edf4ef'; ctx.fillText(d.name, x, y); }
    for (const g of data.gaps) { if (!single) break; const [x, y] = px([g.x, g.y]); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = COLOR.error; ctx.stroke(); }
  }
  function refresh() { draw(); clearTimeout(loadT); if (!data?.ready || scale < .22) return; loadT = setTimeout(async () => {
    const [x0, y1] = world(-60, -60), [x1, y0] = world(w + 60, h + 60), want = [x0, y0, x1, y1].map(v => v.toFixed(1)).join(','); if (want === box) return; box = want;
    try { const r = await api('/api/city/buildings?box=' + want); if (box === want) { houses = r.buildings; draw(); } } catch { box = null; } }, 140); }
  const zoom = (f, at = [w / 2, h / 2]) => { const a = world(...at); scale = Math.max(.004, Math.min(6, scale * f)); const b = world(...at); center = [center[0] + a[0] - b[0], center[1] + a[1] - b[1]]; refresh(); };
  const inside = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.onpointerdown = e => { if (e.button) return; drag = {p: at(e), c: [...center], moved: false}; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drag) return; const [x, y] = at(e), dx = x - drag.p[0], dy = y - drag.p[1]; drag.moved ||= Math.hypot(dx, dy) > 5; if (drag.moved) { center = [drag.c[0] - dx / scale, drag.c[1] + dy / scale]; refresh(); } };
  canvas.onpointerup = e => { const moved = drag?.moved; drag = null; if (moved || !data?.ready) return; const p = world(...at(e)), hit = scale >= .22 && houses.find(b => inside(...p, b[2])); hit ? inspect(hit[0]) : scale < .22 ? zoom(3, at(e)) : inspect(null); };
  canvas.onpointercancel = () => { drag = null; };
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .001), at(e)); }, {passive: false});
  canvas.onkeydown = e => { const n = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key]; if (n) { e.preventDefault(); center = [center[0] + n[0] * 80 / scale, center[1] + n[1] * 80 / scale]; refresh(); } else if ('+=-'.includes(e.key)) zoom(e.key === '-' ? .7 : 1.4); };

  const table = rows => { const t = el('table'); for (const [a, b] of rows) { const r = t.insertRow(); r.insertCell().append(a); r.insertCell().append(b instanceof Node ? b : String(b)); } return t; };
  function perf() { try { return JSON.parse(localStorage.getItem('roc.perf.v1')); } catch { return null; } }
  function overview() {
    const o = $('overview'); o.replaceChildren();
    $('key').replaceChildren(...STATUS.flatMap(([k, c, label]) => { const i = el('i'); i.style.background = c; return [i, el('span', label), el('b', num(data.statuses[k]))]; }));
    if (!data.ready) { o.append(el('h2', 'No registry yet'), el('p', 'Build registry reads your local map once and classifies every building. The game keeps working while it runs.')); return; }
    const s = data.statuses, m = data.meta, p = perf(), marks = data.landmarks, modeled = Object.entries(marks).reduce((n, [k, v]) => n + (['own model', 'kit'].includes(k) ? v : 0), 0), all = Object.values(marks).reduce((a, b) => a + b, 0);
    o.append(el('h2', 'Buildings'), table([['Mapped', num(m.buildings)], ['With detailed geometry', num(s.procedural + s.matched + s.reviewed)], ['With basic geometry', num(s.basic)], ['With matched facades', num(data.matched_facades)], ['Without reference pictures', num(data.no_reference)], ['Failed a check', num(s.error)], ['Waiting to be redone', num(data.queue)], ['Landmarks with their own 3D model', `${modeled} of ${all}`]]));
    o.append(el('h2', 'Streets'), table([['Mapped street pieces', num(m.roads)], ['Intersections in the map', num(m.intersections)], ['Gaps where streets should join', num(m.road_gap_count)]]));
    o.append(el('h2', 'Districts'), table(data.districts.filter(d => d.buildings).map(d => [el('button', d.name, {onclick: () => { center = [d.x, d.y]; scale = Math.min(w, h) / (d.radius * 2.2); box = null; refresh(); }}), `${d.percent}%`])), el('p', 'Percentages weigh each building by its color. Reviewed counts fully, procedural about half. District circles are approximate.', {class: 'muted'}));
    o.append(el('h2', 'Last game session'), p ? table([['Average FPS', num(p.fps)], ['Triangles', num(p.triangles)], ['Draw calls', num(p.draws)], ['Memory', p.heap_mb ? num(p.heap_mb) + ' MB' : 'Not reported by this browser'], ['Quality', p.quality], ['Graphics', p.gpu || 'Unknown'], ['Measured', new Date(p.at).toLocaleString()]]) : el('p', 'Play for half a minute in this browser to record it.', {class: 'muted'}));
    o.append(el('h2', 'Building families'), table(Object.entries(data.families).sort((a, b) => b[1] - a[1]).map(([k, v]) => [data.labels[k] || 'Unknown', num(v)])));
  }
  async function inspect(id) {
    chosen = id; draw(); const b = $('building'); b.hidden = !id; if (!id) return; b.replaceChildren(el('p', 'Loading…'));
    let d; try { d = await api('/api/city/building?id=' + encodeURIComponent(id)); } catch (e) { b.replaceChildren(el('p', e.message, {class: 'bad'})); return; } if (chosen !== id) return;
    const act = (action, ask) => async () => { const note = ask ? prompt(ask) : ''; if (note === null) return; try { await api('/api/city/review', {id, action, note}); box = null; await load(); inspect(id); } catch (e) { say(e.message, true); } };
    b.replaceChildren(el('h2', d.name || d.address || d.label || 'Building'), table([['Status', STATUS.find(s => s[0] === d.status)[2]], ['Family', d.label || 'Unknown'], ['Why', d.why || 'Unknown'], ['Confidence', d.confidence == null ? 'Unknown' : Math.round(d.confidence * 100) + '%'], ['Height', d.height ? `${d.height} m (${{lidar: 'LiDAR', survey: 'LiDAR estimate', map: 'map tag', placeholder: 'placeholder'}[d.height_source]})` : 'Unknown'], ['Floors, estimated', num(d.floors)], ['Material', d.material || 'Unknown'], ['Roof', d.roof || 'Unknown'], ['Windows', d.windows || 'Unknown'], ['Shopfront', d.storefront || 'Unknown'], ['Map ID', d.asset]]));
    if (d.problems) b.append(el('p', 'Problem: ' + d.problems, {class: 'bad'})); if (d.queued) b.append(el('p', 'Waiting to be redone: ' + d.queued.reason)); if (d.review?.note) b.append(el('p', 'Your note: ' + d.review.note));
    const row = el('div', null, {class: 'row'}); row.append(el('button', 'Visit in game', {class: 'main', onclick: () => open(`/play/latest?start=0&review=${d.x.toFixed(2)},${d.y.toFixed(2)}`, '_blank')}));
    const ok = el('button', 'Approve', {onclick: act('approve')}); ok.disabled = d.status === 'error' || d.status === 'reviewed'; row.append(ok, el('button', 'Ask for a new version', {onclick: act('regenerate', 'What should change?')})); if (d.review || d.status === 'reviewed') row.append(el('button', 'Clear my review', {onclick: act('clear')})); b.append(row);
    b.append(el('h2', 'Reference pictures')); if (!d.references.length) b.append(el('p', 'None linked yet.', {class: 'muted'})); else b.append(el('p', 'Nearby street photos. They may show a different building.', {class: 'muted'}), table(d.references.map(r => [el('a', 'Mapillary ' + r.image, {href: r.url, target: '_blank', rel: 'noreferrer'}), r.taken ? new Date(r.taken).getFullYear() || '' : ''])));
    $('building').scrollIntoView({block: 'nearest'});
  }
  async function load() {
    data = await api('/api/city/summary'); const j = data.job, running = j.state === 'running'; $('build').disabled = running; $('build').textContent = running ? 'Building…' : data.ready ? 'Rebuild registry' : 'Build registry';
    $('built').textContent = data.ready ? 'Built ' + new Date(data.meta.built_at).toLocaleString() : 'Not built yet'; say(running ? `${j.message}${j.total ? ` ${num(j.done)} of ${num(j.total)}` : ''}` : j.state === 'failed' ? 'Build failed: ' + j.message : data.ready && data.stale ? 'The map or the rules changed since this was built. Rebuild to update.' : '', j.state === 'failed');
    overview(); refresh(); if (running) setTimeout(() => load().catch(e => say(e.message, true)), 1200);
  }
  $('build').onclick = async () => { $('build').disabled = true; try { await api('/api/city/build', {}); box = null; houses = []; await load(); } catch (e) { say(e.message, true); $('build').disabled = false; } };
  new ResizeObserver(() => { const b = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); w = b.width; h = b.height; canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); refresh(); }).observe(canvas);
  load().catch(e => say(e.message, true));
})();
