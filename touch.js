// Thumb controls for phones and tablets: left half walks or steers, right half looks, buttons press the same keys as the keyboard.
if (matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch')) {
  const css = document.createElement('style'); css.textContent = `
  #view{touch-action:none}body{-webkit-user-select:none;user-select:none;overscroll-behavior:none}
  .tc{position:fixed;z-index:4;display:grid;gap:10px;touch-action:none}.tc[hidden]{display:none}
  .tc button{width:58px;height:58px;border-radius:50%;border:1px solid #ffffff55;background:#11191d99;color:#fff;font:600 13px system-ui,sans-serif;padding:0;touch-action:none}
  .tc button.on{background:#d1ed87;color:#17221a}#tc-act{right:max(14px,env(safe-area-inset-right));bottom:max(26px,env(safe-area-inset-bottom));grid-template-columns:58px 58px}
  #tc-top{left:max(14px,env(safe-area-inset-left));top:max(14px,env(safe-area-inset-top));grid-auto-flow:column}#tc-top button{width:auto;height:44px;border-radius:22px;padding:0 16px}
  @media(max-width:700px),(max-height:500px){#tc-top{gap:6px}#tc-top button{padding:0 9px;font-size:12px}html body.game #minimap{width:104px;height:104px;border-width:2px;top:max(12px,env(safe-area-inset-top));right:12px}html body.game #gs-loc{top:calc(max(12px,env(safe-area-inset-top)) + 112px);right:12px;width:150px;text-align:right;font-size:12px}html body.game #sources{font-size:8px;max-width:58vw;left:8px;right:auto;text-align:left}}
  html body #ow-wanted{top:calc(max(14px,env(safe-area-inset-top)) + 52px)}html body #ow-vitals,html body.game #ow-vitals{top:calc(max(14px,env(safe-area-inset-top)) + 84px)}
  html body #ow-wheel-btn{right:max(14px,env(safe-area-inset-right));bottom:calc(max(26px,env(safe-area-inset-bottom)) + 138px);padding:9px 8px;width:126px}
  #tc-ring{position:fixed;z-index:4;width:116px;height:116px;margin:-58px;border-radius:50%;border:1px solid #ffffff55;background:#0003;pointer-events:none}#tc-ring[hidden]{display:none}#tc-ring i{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:#fff9}`;
  document.head.append(css);
  const mk = (id, items) => { const d = document.createElement('div'); d.className = 'tc'; d.id = id; d.hidden = true; for (const [label, key, hold] of items) { const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-label', label); let lock = false;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (hold === 'toggle') { lock = !lock; b.classList.toggle('on', lock); press(key, lock); } else { b.classList.add('on'); press(key, true); } });
      const up = e => { e.preventDefault(); if (hold !== 'toggle') { b.classList.remove('on'); press(key, false); } }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); if(key==='k')b.addEventListener('click',e=>{if(e.detail===0){e.preventDefault();press(key,true);press(key,false);}}); d.append(b); } document.body.append(d); return d; };
  const press = (key, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {key, bubbles: true}));
  const act = mk('tc-act', [['Run', 'Shift', 'toggle'], ['Jump', ' '], ['View', 'v'], ['Use', 'e'], ['Punch', 'j']]), top = mk('tc-top', [['Map', 'm'], ['Menu', 'Escape'], ['Phone', 'k']]), ring = document.createElement('div'); ring.id = 'tc-ring'; ring.hidden = true; ring.innerHTML = '<i></i>'; document.body.append(ring);
  const punch=act.querySelector?.('[aria-label="Punch"]');if(punch)punch.hidden=true;
  const view = document.getElementById('view'), held = new Set(); let stick = null, look = null; view.requestPointerLock = undefined;
  const want = (k, on) => { if (on === held.has(k)) return; on ? held.add(k) : held.delete(k); press(k, on); }, drop = () => ['w', 'a', 's', 'd'].forEach(k => want(k, false));
  view.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; view.setPointerCapture(e.pointerId); if (e.clientX < innerWidth*.45 && !stick) { stick = {id: e.pointerId, x: e.clientX, y: e.clientY}; ring.hidden = false; ring.style.left = e.clientX+'px'; ring.style.top = e.clientY+'px'; } else if (!look) look = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
  view.addEventListener('pointermove', e => {
    if (stick?.id === e.pointerId) { let x = e.clientX-stick.x, y = e.clientY-stick.y; const l = Math.hypot(x, y), k = Math.min(1, 50/Math.max(1, l)); ring.firstChild.style.transform = `translate(${x*k}px,${y*k}px)`; const go = l > 12, a = x/(l || 1), b = y/(l || 1); want('w', go && b < -.38); want('s', go && b > .38); want('a', go && a < -.38); want('d', go && a > .38); }
    if (!view.dataset.interior && look?.id === e.pointerId) { const c = window.roc3d?.cam; if (c) { c.yaw -= (e.clientX-look.x)*.0058*c.sens; c.pitch = Math.max(-.6, Math.min(1.35, c.pitch+(e.clientY-look.y)*.0046*c.sens*(c.invertY ? -1 : 1))); window.roc3d.rig?.touched?.(performance.now()); } look.x = e.clientX; look.y = e.clientY; } });
  const end = e => { if (stick?.id === e.pointerId) { stick = null; ring.hidden = true; ring.firstChild.style.transform = ''; drop(); } if (!view.dataset.interior && look?.id === e.pointerId) look = null; };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end); addEventListener('blur', drop);
  // show the pads only while actually playing
  setInterval(() => { const menu = !!document.querySelector('.gs-screen:not(.gs-hide)'), on = !!window.roc3d?.me?.ready && !menu && document.getElementById('gps-map')?.hidden !== false; act.hidden = top.hidden = !on;if(punch)punch.hidden=!window.roc3d?.ow()?.story?.fighting; if (!on && !view.dataset.interior) drop(); }, 300);
}
