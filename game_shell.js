// Game front end for ROC Bottom: start menu, themed loading screen, pause menu with settings
// (season, weather, time of day, radio, quality, hints), controls and credits, and a clean HUD that keeps
// only the minimap with your location under it. Everything else lives in the pause menu (Esc / P / Start).
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// Loading-screen tips: true Rochester history (checked facts, plain wording) and original jokes.
export const TIPS = [
  'You are Connor. Ringo is the cat. Ringo is also, legally speaking, in charge.',
  'Rochester was "the Flour City" for its mills on the Genesee before it became "the Flower City" for its nurseries.',
  'Daredevil Sam Patch jumped High Falls in 1829. He toured with a pet bear. The second jump did not go well.',
  'Susan B. Anthony voted in Rochester in 1872 and was arrested for it. She did not pay the fine. Ever.',
  'Frederick Douglass published The North Star in Rochester, starting in 1847.',
  'Under Broad Street there is a subway. It closed in 1956. The city keeps meaning to do something about it.',
  'The Erie Canal once crossed the Genesee on an aqueduct downtown. You can still walk over it.',
  'Rochester gets roughly a hundred inches of snow a year. The plows have names. The potholes have seniority.',
  'The Liberty Pole you spawn under is the 1965 stainless-steel version. The first one went up in 1846.',
  'Tip: hold Tab (or LB) for the weapon wheel. Ringo will judge your choices either way.',
  'Tip: press C to talk to Ringo. He understands every word. He chooses which ones to obey.',
  'Tip: N turns the radio on. The talk station will not stop talking about the Inner Loop.',
  'Tip: crimes only count if someone sees them. Break line of sight and leave the red circle to lose the police.',
  'Tip: the $ signs on the minimap are shops. Food heals, a puffer jacket soaks up bumps, and some shops close at night.',
  'Tip: open the map (M), click a street, and follow the purple line. It disappears when you arrive.',
  'Loading lake-effect clouds… loading more lake-effect clouds… cancelling your plans…',
  'Fun fact: every Rochesterian has an opinion about which plate is best. All of them are wrong except yours.',
];
const SETTINGS_KEY = 'roc.settings.v1';
// The signature look (fall, just after rain, dusk) matches the art references; players can change it.
export const LOOK_VERSION = 2;
export const DEFAULTS = {season: 'fall', weather: 'wet', time: 'dusk', look: LOOK_VERSION, radio: true, volume: .6, hints: true, slowmo: true, lensMM: 38, estimatedWear: true, mouse: 1, invertY: false, clock: 'cycle'};
export function loadSettings(store = localStorage) {
  try {
    const saved = JSON.parse(store.getItem(SETTINGS_KEY) || '{}') || {};
    // Older saves kept 'auto' season (snow in December): move them to the signature look once.
    if ((saved.look || 1) < LOOK_VERSION) { delete saved.season; delete saved.weather; delete saved.time; }
    return {...DEFAULTS, ...saved, look: LOOK_VERSION};
  } catch { return {...DEFAULTS}; }
}
export function saveSettings(s, store = localStorage) { try { store.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

const CSS = `
body.game #hud,body.game #help,body.game #news,body.game #nav,body.game #ow-ringo-btn,body.game #build,body.game #stats{display:none!important}
body.game #sources{font-size:10px;opacity:.55;left:auto;right:12px;text-align:right;max-width:420px;bottom:4px}
body.game #minimap{top:16px;right:16px;width:200px;height:200px;border-radius:50%;border:3px solid #f2ede4;box-shadow:0 6px 22px #000a}
#gs-loc{position:fixed;top:224px;right:16px;width:200px;text-align:center;font:600 13px/1.3 system-ui;color:#fff;text-shadow:0 1px 3px #000,0 0 8px #000a;z-index:4}
#gs-loc small{display:block;font-weight:500;opacity:.85}
body.game #ow-status{left:50%;right:auto;bottom:22px;transform:translateX(-50%);max-width:560px;text-align:center;background:#0b1114b8;border:0;border-radius:20px;padding:6px 16px;font-size:13px}
body.game #ow-status:empty{display:none}
.gs-screen{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#f5efe3;font-family:Georgia,'Times New Roman',serif;
  background:radial-gradient(ellipse at 30% 20%,#3b2a4a 0%,#1a1420 45%,#0b0a0e 100%)}
.gs-screen h1{font-size:clamp(42px,8vw,96px);margin:0;letter-spacing:.06em;color:#f6c453;text-shadow:0 4px 0 #8a3b1d,0 10px 30px #000}
.gs-screen h1 span{color:#e9e1d1}
.gs-tag{font-style:italic;font-size:clamp(16px,2.2vw,24px);margin:6px 0 34px;color:#d9cfbd}
.gs-menu{display:flex;flex-direction:column;gap:10px;min-width:280px}
.gs-menu button,.gs-row button,.gs-row select{font:600 17px system-ui;padding:12px 22px;border-radius:999px;border:2px solid #f6c45366;background:#20182a;color:#f5efe3;cursor:pointer;transition:.15s}
.gs-menu button:hover,.gs-menu button:focus{background:#f6c453;color:#1b1208;border-color:#f6c453;outline:0;transform:scale(1.03)}
.gs-skyline{position:absolute;bottom:0;left:0;right:0;height:34vh;pointer-events:none;opacity:.9}
.gs-small{position:absolute;bottom:14px;font:12px system-ui;color:#b9ad99;text-align:center;left:0;right:0}
#gs-loading .gs-bar{width:min(520px,80vw);height:8px;background:#ffffff1f;border-radius:4px;overflow:hidden;margin:18px 0}
#gs-loading .gs-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#9b6dff,#f6c453);transition:width .4s}
#gs-tip{max-width:640px;text-align:center;font-size:19px;line-height:1.5;min-height:3em;padding:0 20px}
#gs-pause{background:#0b0a0ee6;backdrop-filter:blur(6px)}
.gs-panel{background:#17121ef2;border:1px solid #f6c45355;border-radius:18px;padding:22px 30px;min-width:min(560px,92vw);max-height:84vh;overflow:auto;font-family:system-ui}
.gs-panel h2{font-family:Georgia,serif;color:#f6c453;margin:0 0 14px}
.gs-row{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:10px 0}.gs-row label{font-size:15px}
.gs-row select,.gs-row button{font-size:14px;padding:8px 14px}
.gs-panel table{border-collapse:collapse;width:100%;font-size:14px}.gs-panel td{padding:4px 8px;border-bottom:1px solid #ffffff14}.gs-panel kbd{background:#2b2236;border-radius:4px;padding:1px 6px}
.gs-hide{display:none!important}`;

const SKYLINE = `<svg class="gs-skyline" viewBox="0 0 1200 300" preserveAspectRatio="none"><defs><linearGradient id="gsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1d35"/><stop offset="1" stop-color="#0b0a0e"/></linearGradient></defs>
<path fill="url(#gsg)" d="M0 300V210h60v-40h30v40h40v-90h50v90h30V150h20l10-30 10 30h20v60h50v-70h70v70h30V90h60v120h40V60h14v-40h12v40h14v150h50v-80h90v80h40v-50h60v50h30V140h70v70h50v-30h40v30h40v-90h60v90h40v-60h50v60h60v90z"/>
<g fill="#f6c45399">${Array.from({length: 60}, (_, i) => `<rect x="${(i * 97) % 1180 + 10}" y="${150 + (i * 53) % 120}" width="5" height="7"/>`).join('')}</g></svg>`;

export function createShell(api) {
  const s = loadSettings();
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  document.body.classList.add('game');
  const loc = document.createElement('div'); loc.id = 'gs-loc'; document.body.append(loc);
  const mk = (id, html) => { const d = document.createElement('div'); d.id = id; d.className = 'gs-screen'; d.innerHTML = html; document.body.append(d); return d; };
  const title = '<h1>ROC <span>BOTTOM</span></h1><div class="gs-tag">It\'s all downhill from here.</div>';
  const saved = () => { try { return !!localStorage.getItem('roc.save.v1') || !!localStorage.getItem('roc.missions.v1'); } catch { return false; } };
  const start = mk('gs-start', title + `<div class="gs-menu"><button id="gs-play">${saved() ? 'Continue' : 'Play'}</button><button id="gs-settings-btn">Settings</button><button id="gs-controls-btn">Controls</button><button id="gs-credits-btn">Credits</button></div>` + SKYLINE +
    '<div class="gs-small">An original parody of Rochester, NY. All characters, businesses and broadcasts are fictional.</div>');
  if (document.querySelector('meta[name="roc-menu-art"]')) start.classList.add('gs-has-menu-art');
  const release = document.querySelector('meta[name="roc-release"]')?.content;
  const releaseTime = Date.parse(document.querySelector('meta[name="roc-release-time"]')?.content || '');
  const version = document.createElement('p'); version.className = 'gs-version'; version.textContent = release ? 'Version ' + release : ''; start.append(version);
  const update = document.createElement('button'); update.id = 'gs-update'; update.hidden = true; update.textContent = 'Update available · reload'; start.querySelector('.gs-menu').append(update);
  let latest = null, checking = false, lastCheck = 0;
  async function checkRelease() {
    if (!release || checking || start.classList.contains('gs-hide') || Date.now() - lastCheck < 60000) return;
    checking = true; lastCheck = Date.now();
    try { const url = new URL('./release.json', location.href); url.searchParams.set('check', Math.floor(Date.now()/60000));
      const response = await fetch(url, {cache: 'no-store'});
      if (!response.ok) return;
      const data = await response.json();
      if (/^[a-f0-9]{10}$/.test(data.version) && data.version !== release && Date.parse(data.built_at) > releaseTime) { latest = data.version; update.hidden = false; }
      else { latest = null; update.hidden = true; }
    } catch { /* Keep the installed session usable if offline. */ } finally { checking = false; }
  }
  update.onclick = () => { if (!latest || playing) return; const u = new URL(location.href); u.searchParams.set('release', latest); location.replace(u); };
  const loading = mk('gs-loading', title + '<div class="gs-bar"><i id="gs-bar"></i></div><div id="gs-tip"></div><div id="gs-load-note" class="gs-small"></div>' + SKYLINE);
  const art = document.querySelector('#loading .roc-art-layer');
  if (art) loading.prepend(art.cloneNode(true));
  loading.classList.add('gs-hide');
  const pause = mk('gs-pause', '<div class="gs-panel" id="gs-panel"></div>'); pause.classList.add('gs-hide');
  let tipI = Math.floor(Math.random() * TIPS.length), tipTimer = 0, playing = false, paused = false;
  const showTip = () => { $('gs-tip').textContent = TIPS[tipI++ % TIPS.length]; };

  function settingsHtml() {
    const opt = (k, list) => `<select data-k="${k}">${list.map(([v, l]) => `<option value="${v}"${String(s[k]) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    return `<h2>Settings</h2>
<div class="gs-row"><label>Season</label>${opt('season', [['auto', 'Match the calendar'], ['spring', 'Spring (lilacs)'], ['summer', 'Summer'], ['fall', 'Fall'], ['winter', 'Winter']])}</div>
<div class="gs-row"><label>Weather</label>${opt('weather', [['auto', 'Changes on its own'], ['sun', 'Sun'], ['gloom', 'Gloom (classic Rochester)'], ['rain', 'Rain'], ['wet', 'After the rain'], ['snow', 'Snow']])}</div>
<div class="gs-row"><label>Time of day</label>${opt('time', [['day', 'Day'], ['golden', 'Golden hour'], ['dusk', 'Dusk'], ['night', 'Night']])}</div>
<div class="gs-row"><label>Clock</label>${opt('clock', [['cycle', 'Day and night pass (72 min a day)'], ['frozen', 'Frozen at the time above']])}</div>
<div class="gs-row"><label>Radio</label>${opt('radio', [['true', 'On (N toggles)'], ['false', 'Off']])}</div>
<div class="gs-row"><label>Radio volume</label><input type="range" min="0" max="1" step=".05" value="${s.volume}" data-k="volume"></div>
<div class="gs-row"><label>Estimated street wear</label>${opt('estimatedWear', [['true', 'On'], ['false', 'Off']])}</div>
<div class="gs-row"><label>Street lens (mm)</label><input type="range" min="35" max="50" step="1" value="${s.lensMM}" data-k="lensMM"></div>
<div class="gs-row"><label>Mouse sensitivity</label><input type="range" min=".3" max="2.5" step=".05" value="${s.mouse}" data-k="mouse"></div>
<div class="gs-row"><label>Invert mouse look</label>${opt('invertY', [['false', 'Off'], ['true', 'On']])}</div>
<div class="gs-row"><label>Slow motion in the weapon wheel</label>${opt('slowmo', [['true', 'On'], ['false', 'Off']])}</div>
<div class="gs-row"><label>Graphics quality</label>${opt('quality', [['auto', 'Auto (best for this computer)'], ['low', 'Low (older laptops)']])}</div>
<div class="gs-row"><label>Hints</label>${opt('hints', [['true', 'Show'], ['false', 'Hide']])}</div>
<div class="gs-menu" style="margin-top:16px"><button data-go="back">Back</button></div>`;
  }
  const CONTROLS = [['W A S D', 'Jog / drive'], ['Shift', 'Sprint'], ['Alt (hold)', 'Walk'], ['Ctrl', 'Crouch (sneak) on / off'], ['Space', 'Jump · vault · climb · handbrake'], ['Mouse', 'Look (click to capture)'], ['Right mouse', 'Aim (over the shoulder)'], ['V', 'Camera: close / standard / far / first person'], ['E', 'Talk, use, enter / exit car'], ['H (driving)', 'Horn'], ['L (driving)', 'Headlights'], ['[ ] (driving)', 'Turn signals'], ['C (driving)', 'Cinematic camera'],
    ['C', 'Ringo commands'], ['Tab (hold)', 'Weapon wheel · LB on a controller'], ['Click / RT', 'Fire · punch when unarmed'], ['X (hold, still)', 'Hands up: surrender to nearby police'], ['Q', 'Reload'], ['N', 'Radio on / off'], [', .', 'Radio station'],
    ['M', 'Map · click a street for a purple route'], ['F', 'Find an address'], ['R', 'Respawn at Liberty Pole'], ['Esc / P', 'Pause']];
  const controlsHtml = () => `<h2>Controls</h2><table>${CONTROLS.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table><p style="opacity:.8">Gamepad (Classic): left stick move (tilt to walk), ✕ sprint, □ jump, L3 crouch, ○ reload, L2 aim, R2 fire, △ enter car; driving R2/L2 throttle/brake, R1 handbrake, L3 horn, ○ cinematic; LB hold wheel / tap map. Modern and custom layouts under Controls.</p><div class="gs-menu"><button data-go="back">Back</button></div>`;
  const creditsHtml = () => `<h2>Credits</h2><p>ROC Bottom is an original parody. All characters, businesses, ads and radio shows are fictional; any resemblance is satire.</p>
<p><b>Map data</b> © OpenStreetMap contributors (ODbL). <b>Heights and terrain</b> USGS 3DEP LiDAR 2018 (public domain). <b>Aerial reference</b> NYS ITS Geospatial Services (local copy). <b>Boundaries</b> U.S. Census (public domain).
<b>Engine</b> three.js (MIT). <b>Materials</b> Poly Haven (CC0). Buildings, facades and street markings are estimates, not surveys.</p><div class="gs-menu"><button data-go="back">Back</button></div>`;
  let back = 'pause';
  function page(name) {
    const panel = $('gs-panel');
    if (name === 'pause') panel.innerHTML = `<h2>Paused</h2><p class="gs-who">Connor · with Ringo</p><div class="gs-menu"><button data-go="resume">Resume</button><button data-go="settings">Settings</button><button data-go="controls">Controls</button><button data-go="credits">Credits</button><button data-go="respawn">Back to Liberty Pole</button><button data-go="title">Title screen</button></div>`;
    if (name === 'settings') panel.innerHTML = settingsHtml();
    if (name === 'controls') panel.innerHTML = controlsHtml();
    if (name === 'credits') panel.innerHTML = creditsHtml();
    panel.querySelector('button')?.focus();
  }
  function openPause(name = 'pause', from = 'pause') {
    back = from; paused = true; pause.classList.remove('gs-hide'); page(name);
    if (document.pointerLockElement) document.exitPointerLock?.();
    api.onPause?.(true);
  }
  function closePause() { paused = false; pause.classList.add('gs-hide'); api.onPause?.(false); }
  pause.addEventListener('click', e => {
    const go = e.target.closest('[data-go]')?.dataset.go; if (!go) return;
    if (go === 'resume') closePause();
    else if (go === 'back') { if (back === 'start') { closePause(); start.classList.remove('gs-hide'); } else page('pause'); }
    else if (go === 'respawn') { closePause(); api.respawn?.(); }
    else if (go === 'title') { api.onTitle?.(); playing = false; paused = false; pause.classList.add('gs-hide'); start.classList.remove('gs-hide'); $('gs-play').textContent = saved() ? 'Continue' : 'Play'; checkRelease(); }
    else page(go);
  });
  pause.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k) return;
    let v = e.target.value; if (v === 'true' || v === 'false') v = v === 'true'; if (e.target.type === 'range') v = Number(v);
    if (k === 'quality') { localStorage.setItem('roc.quality.v1', v); const u = new URL(location.href); u.searchParams.set('quality', v); location.href = u; return; }
    s[k] = v; saveSettings(s); api.apply?.(s, k);
  });
  pause.addEventListener('input', e => { const k = e.target.dataset.k; if (k && e.target.type === 'range') { s[k] = Number(e.target.value); saveSettings(s); api.apply?.(s, k); } });
  $('gs-play').onclick = () => {
    start.classList.add('gs-hide'); playing = true; api.onPause?.(false); api.onStart?.();
    if (!api.ready()) { loading.classList.remove('gs-hide'); showTip(); }
  };
  for (const [b, p] of [['gs-settings-btn', 'settings'], ['gs-controls-btn', 'controls'], ['gs-credits-btn', 'credits']]) $(b).onclick = () => { start.classList.add('gs-hide'); openPause(p, 'start'); };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (!playing) { if (k === 'enter' && !start.classList.contains('gs-hide')) $('gs-play').click(); return; }
    if ((k === 'escape' || k === 'p') && !e.repeat && api.canPause?.() !== false) {
      if (paused) closePause(); else if (k === 'p' || !document.pointerLockElement) openPause();
    }
  });
  // Skip the start menu for automated tests and direct links (?start=0).
  if (new URLSearchParams(location.search).get('start') === '0') { start.classList.add('gs-hide'); playing = true; } else { checkRelease(); setInterval(checkRelease, 60000); }

  let t = 0;
  const shell = {
    settings: s, get paused() { return paused || !playing; }, get playing() { return playing; }, openPause, closePause,
    tick(dt) {
      t += dt;
      if (!loading.classList.contains('gs-hide')) {
        const p = api.progress?.() ?? 0; $('gs-bar').style.width = Math.round(p * 100) + '%';
        $('gs-load-note').textContent = api.loadNote?.() || '';
        if ((tipTimer += dt) > 6) { tipTimer = 0; showTip(); }
        if (api.ready()) loading.classList.add('gs-hide');
      }
      if (t > .5) {
        t = 0; const w = api.where?.() || {};
        loc.innerHTML = `${esc(w.street || '')}<small>${esc(w.area || '')}</small>`;
      }
    },
  };
  return shell;
}
