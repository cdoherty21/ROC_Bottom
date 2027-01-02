import {uiSound} from './sfx.js';
import {visualGrade} from './optics.mjs';
import {STORY_CATALOG,missionMenu,previewURL,actReplayURL,previewMissionFromQuery} from './story_menu.mjs';
import {readStory} from './story_core.mjs';
import {ACT_ONE,ACT_ONE_KEY} from './story_act_one.mjs';
import {CANONICAL_ROSTER} from './story_campaign.mjs';
import {readPersonalAnimations,installPersonalAnimations,removePersonalAnimations,PERSONAL_ANIMATION_LIMIT} from './character_rig.mjs';
// Game front end for ROC Bottom: start menu, themed loading screen, pause menu with settings
// (season, weather, time of day, radio, quality, hints), controls and credits, and a clean HUD that keeps
// only the minimap with your location under it. Everything else lives in the pause menu (Esc / P / Start).
const $ = id => document.getElementById(id);
const icon = name => '<span class="roc-icon" data-ui-icon="'+name+'" aria-hidden="true"></span>';
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// The boot, gameplay loading and respawn share the classic loading_art.js controller.
const SETTINGS_KEY = 'roc.settings.v1';
// The signature look (fall, just after rain, dusk) matches the art references; players can change it.
export const LOOK_VERSION = 2;
export const DEFAULTS = {season: 'fall', weather: 'wet', time: 'dusk', look: LOOK_VERSION, radio: true, volume: .6, score:.45, effects:.8, ambience:.65, interface:.55, hints: true, slowmo: true, lensMM: 38, exposureEV:0, saturation:1, cinematicDof:true, estimatedWear: true, mouse: 1, invertY: false, clock: 'cycle'};
export function loadSettings(store = localStorage) {
  try {
    const saved = JSON.parse(store.getItem(SETTINGS_KEY) || '{}') || {};
    // Older saves kept 'auto' season (snow in December): move them to the signature look once.
    if ((saved.look || 1) < LOOK_VERSION) { delete saved.season; delete saved.weather; delete saved.time; }
    return {...DEFAULTS, ...saved, ...visualGrade(saved), look: LOOK_VERSION};
  } catch { return {...DEFAULTS}; }
}
export function saveSettings(s, store = localStorage) { try { store.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

const CSS = `
body.game #hud,body.game #help,body.game #news,body.game #nav,body.game #ow-ringo-btn,body.game #build,body.game #stats{display:none!important}
body.game #sources{display:none!important} /* Full source details are accessible through Credits. */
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

// The world is fully covered by title/loading artwork; paused gameplay keeps
// its full-resolution backdrop with an occasional refresh for streamed assets.
export function worldFrameMode({opaque=false, paused=false, ready=true, warmed=false, dirty=false, previous='play', elapsed=Infinity}={}) {
  if (opaque) return ready && !warmed ? 'warmup' : 'hidden';
  if (!paused) return 'play';
  return dirty || previous !== 'paused' || elapsed >= 1000 ? 'paused' : 'held';
}

// A once-per-page actor decision. Network prefetch may finish behind the
// title; a player who starts immediately waits under loading artwork only
// while the map is playable and for a bounded amount of real wall-clock time.
// A timeout permanently commits the available fallback; no later visible swap.
export function createActorStartupGate(waitMs=10000){
  let prepared=false,committed=false,deadline=null,reason=null;
  return {
    get ready(){return committed;},
    get reason(){return reason;},
    complete(){prepared=true;},
    tick(now,{worldReady=false,playing=false}={},commit=()=>{}){
      if(committed||!worldReady)return false;
      if(!prepared){
        if(!playing)return false;
        if(deadline==null)deadline=now+waitMs;
        if(now<deadline)return false;
      }
      reason=prepared?'prepared':'timeout';committed=true;commit(reason);return true;
    }
  };
}

// Accessible list of the Bible outline. Unknown/unmatched missions are disabled;
 // matching runtime missions are explicitly staging prototypes, not final sets.
export function storyMenuMarkup(progress={}) {
  const acts=missionMenu(STORY_CATALOG,progress),all=acts.flatMap(a=>a.missions),count=all.filter(m=>m.available).length;
  const status={unavailable:'Not built',staging:'Isolated staging preview',current:progress.active?'Resume checkpoint':'Start mission',locked:'Unlock previous mission',complete:'Complete · Replay (isolated)'};
  return '<header class="roc-campaign-header"><div><span class="roc-ui-kicker">ROC BOTTOM / STORY MODE</span><h2 id="gs-story-title">The Campaign</h2><p>'+all.filter(m=>m.completed).length+'/5 Act I missions completed · '+all.length+' Story Bible missions</p></div><button type="button" data-campaign="back" class="roc-campaign-back">'+icon('back')+' Back</button></header><div class="roc-campaign-intro"><p>Act I is playable in sequence. Return to free roam between missions; accept the next story invitation on your ROC Phone. Completed Act I scenes can be replayed without changing your save. Later missions remain planned or isolated staging previews.</p><details><summary>Story Bible cast</summary><small>'+CANONICAL_ROSTER.map(esc).join(' · ')+'</small></details></div><div class="roc-campaign-acts">'+acts.map(a=>'<section class="roc-campaign-act"><header><span>'+esc(a.label)+'</span><h3>'+esc(a.title)+'</h3></header><div class="roc-campaign-missions">'+a.missions.map(m=>'<button type="button" data-mission="'+m.id+'" data-state="'+m.status+'" '+(m.available?'':'disabled aria-disabled="true"')+'><span class="roc-mission-number">'+String(m.id).padStart(2,'0')+'</span><span class="roc-mission-info"><strong>'+esc(m.title)+'</strong><small>'+status[m.status]+'</small></span><span class="roc-mission-glyph" aria-hidden="true">'+(m.available?'›':'—')+'</span></button>').join('')+'</div></section>').join('')+'</div>';
}
export function createShell(api) {
  const s = loadSettings();
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  document.body.classList.add('game');
  const loc = document.createElement('div'); loc.id = 'gs-loc'; document.body.append(loc);
  const mk = (id, html) => { const d = document.createElement('div'); d.id = id; d.className = 'gs-screen'; d.innerHTML = html; document.body.append(d); return d; };
  const title = '<h1>ROC <span>BOTTOM</span></h1><div class="gs-tag">It\'s all downhill from here.</div>';
  const saved = () => { try { return !!localStorage.getItem('roc.save.v1') || !!localStorage.getItem('roc.missions.v1'); } catch { return false; } };
  const storyState=()=>{try{return readStory(localStorage.getItem(ACT_ONE_KEY),ACT_ONE);}catch{return readStory(null,ACT_ONE);}};
  const start = mk('gs-start', title + `<div class="gs-menu"><button id="gs-play">${icon('play')}<span id="gs-play-label">Story Mode</span></button><button id="gs-free-roam">${icon('map')}<span id="gs-roam-label">${saved() ? 'Continue Free Roam' : 'Free Roam'}</span></button><button id="gs-settings-btn">${icon('settings')}<span>Settings</span></button><button id="gs-controls-btn">${icon('controller')}<span>Controls</span></button><button id="gs-credits-btn">${icon('info')}<span>Credits</span></button></div>` + SKYLINE +
    '<div class="gs-small">An original parody of Rochester, NY. All characters, businesses and broadcasts are fictional.</div>');
  if (document.querySelector('meta[name="roc-menu-art"]')) start.classList.add('gs-has-menu-art');
  const release = document.querySelector('meta[name="roc-release"]')?.content;
  const releaseTime = Date.parse(document.querySelector('meta[name="roc-release-time"]')?.content || '');
  const version = document.createElement('p'); version.className = 'gs-version'; version.textContent = release ? 'Version ' + release : ''; start.append(version);
  const update = document.createElement('button'); update.id = 'gs-update'; update.hidden = true; update.innerHTML = icon('refresh') + '<span>Update available · reload</span>'; start.querySelector('.gs-menu').append(update);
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
  const loading = mk('gs-loading', title + '<div class="gs-bar"><i id="gs-bar"></i></div><p id="gs-tip" data-roc-tip>Press M to open the world map and plan a route.</p><div id="gs-load-note" class="gs-small" hidden></div>' + SKYLINE);
  loading.classList.add('gs-hide');
  const storyMenu=mk('gs-story','<section class="roc-campaign-panel" role="dialog" aria-modal="true" aria-labelledby="gs-story-title"></section>'); storyMenu.classList.add('gs-hide');
  const storyPanel=storyMenu.querySelector('.roc-campaign-panel');
  function openStoryMenu(){uiSound('ui-open');storyPanel.innerHTML=storyMenuMarkup(storyState());start.classList.add('gs-hide');storyMenu.classList.remove('gs-hide');storyPanel.querySelector('[data-campaign=back]')?.focus({preventScroll:true});}
  function closeStoryMenu(){uiSound('ui-close');storyMenu.classList.add('gs-hide');start.classList.remove('gs-hide');$('gs-play').focus({preventScroll:true});}
  const pause = mk('gs-pause', '<div class="gs-panel" id="gs-panel" role="dialog" aria-modal="true" aria-labelledby="gs-page-title"></div>'); pause.classList.add('gs-hide');
  let playing = false, paused = false;

  const readQuality = () => { try { return new URLSearchParams(location.search).get('quality') || localStorage.getItem('roc.quality.v1') || window.roc3d?.quality || 'auto'; } catch { return 'auto'; } };
  const field = (k, label, control) => `<div class="gs-row"><label for="gs-field-${k}">${esc(label)}</label>${control}</div>`;
  const opt = (k, label, list) => field(k, label, `<select id="gs-field-${k}" data-k="${k}">${list.map(([v, l]) => `<option value="${v}"${String(k === 'quality' ? readQuality() : s[k]) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
  const formatRange = (k,v,unit='') => ['volume','score','effects','ambience','interface','saturation'].includes(k) ? Math.round(Number(v)*100)+'%' : k==='lensMM' ? window.ROCUnits.inches(Number(v)/1000) : Number(v)+unit;
  const range = (k, label, min, max, step, unit = '') => field(k, label, `<div class="roc-range"><input id="gs-field-${k}" type="range" min="${min}" max="${max}" step="${step}" value="${esc(s[k])}" data-k="${k}"><output for="gs-field-${k}" data-value="${k}" data-unit="${unit}">${esc(formatRange(k,s[k],unit))}</output></div>`);
  const group = (glyph, title, subtitle, fields) => `<section class="roc-ui-group"><div class="roc-ui-group-head">${icon(glyph)}<div><h3>${title}</h3><p>${subtitle}</p></div></div>${fields.join('')}</section>`;
  function settingsHtml() {
    return '<div class="roc-settings-grid">'+[
      group('sun','Environment','Set the time, season and conditions.',[
        opt('season','Season',[['auto','Match the calendar'],['spring','Spring (lilacs)'],['summer','Summer'],['fall','Fall'],['winter','Winter']]),
        opt('weather','Weather',[['auto','Changes on its own'],['sun','Sun'],['gloom','Gloom (classic Rochester)'],['rain','Rain'],['wet','After the rain'],['snow','Snow']]),
        opt('time','Time of day',[['day','Day'],['golden','Golden hour'],['dusk','Dusk'],['night','Night']]),
        opt('clock','World clock',[['cycle','Cycle (72 min)'],['frozen','Frozen']])
      ]),
      group('display','Graphics','Auto adapts; Low is for older laptops.',[
        opt('quality','Quality',[['auto','Auto'],['low','Low']]),
        opt('estimatedWear','Estimated street wear',[['true','On'],['false','Off']]),
        range('lensMM','Street lens',35,50,1),
        range('exposureEV','Exposure compensation',-.6,.6,.1,' EV'),
        range('saturation','Color saturation',.8,1.2,.05),
        opt('cinematicDof','Cinematic focus blur',[['true','On (dialogue and close-ups)'],['false','Off']])
      ]),
      group('audio','Audio','Balance cinematic score, sound effects, surroundings, interface and radio independently.',[
        opt('radio','Radio',[['true','On (N toggles)'],['false','Off']]),
        range('volume','Radio volume',0,1,.05),
        range('score','Cinematic score (0% = mute)',0,1,.05),
        range('effects','World effects',0,1,.05),
        range('ambience','Ambient sound',0,1,.05),
        range('interface','Interface sounds',0,1,.05)
      ]),
      group('controller','Gameplay & input','Adjust camera comfort and gameplay hints.',[
        range('mouse','Mouse sensitivity',.3,2.5,.05),
        opt('invertY','Invert mouse look',[['false','Off'],['true','On']]),
        opt('slowmo','Weapon wheel slow motion',[['true','On'],['false','Off']]),
        opt('hints','Hints',[['true','Show'],['false','Hide']])
      ]),
      group('controller','Personal animations','Optional local animation pack. Nothing is uploaded.',[
        '<p id="gs-animation-status" role="status" aria-live="polite">'+(readPersonalAnimations(localStorage)?'Personal animations installed in this browser.':'Using standard game animations.')+'</p>',
        '<div class="gs-row"><button type="button" id="gs-animation-import">Install pack</button><button type="button" id="gs-animation-remove">Clear pack</button></div>',
        '<input type="file" id="gs-animation-file" accept="application/json,.json" hidden><p>Reload the game when you are ready to apply changes. Your saved progress is not changed.</p>'
      ])
    ].join('')+'</div>';
  }
  const CONTROLS = [['W A S D', 'Jog / drive'], ['Shift', 'Sprint'], ['Alt (hold)', 'Walk slowly'], ['Ctrl', 'Crouch (sneak) on / off'], ['Space', 'Jump · vault · climb · handbrake'], ['Mouse', 'Look (click to capture)'], ['Right mouse', 'Aim (over the shoulder)'], ['V', 'Camera: close / standard / far / first person'], ['E', 'Talk, use, enter / exit car'], ['H (driving)', 'Horn'], ['L (driving)', 'Headlights'], ['[ ] (driving)', 'Turn signals'], ['C (driving)', 'Cinematic camera'], ['G (at a pump)', 'Fill up, in the car or on foot; G again hangs up'], ['G (in a store)', 'Rob the place'], ['E (at a counter)', 'Buy something'],
    ['C', 'Ringo commands'], ['Tab (tap / hold)', 'Equipment wheel · mouse or 1–8 selects slot; ← → cycles items; Enter/click equips, Esc cancels. Hold Tab and release to equip.'], ['Click / RT', 'Fire · punch when unarmed'], ['X (hold, still)', 'Hands up: surrender to nearby police'], ['Q', 'Reload'], ['N', 'Radio on / off'], [', .', 'Radio station'],
    ['M', 'Map · click a street for a purple route'], ['F', 'Find an address'], ['K', 'ROC Phone · Story missions, journal and earnings'], ['R', 'Respawn at Liberty Pole'], ['Esc / P', 'Pause']];
  const controlGroup = (glyph,title,items) => `<section class="roc-ui-group"><div class="roc-ui-group-head">${icon(glyph)}<div><h3>${title}</h3></div></div><dl class="roc-control-list">${items.map(([k,v])=>`<div><dt><kbd>${esc(k)}</kbd></dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
  const controlsHtml = () => '<div class="roc-settings-grid roc-controls-grid">'+[
    controlGroup('walk','Movement & camera',CONTROLS.slice(0,9)),
    controlGroup('vehicle','Driving',CONTROLS.slice(9,14)),
    controlGroup('interact','Character & action',CONTROLS.slice(14,19)),
    controlGroup('map','World & navigation',CONTROLS.slice(19)),
    group('map','Flying','',[`<p class="roc-credit-copy"><kbd>W</kbd> forward/power · <kbd>S</kbd> reduce power, brake, then hold stopped for assisted pushback · <kbd>↓</kbd> nose up · <kbd>↑</kbd> nose down · <kbd>A</kbd>/<kbd>D</kbd> bank (steer on the ground) · <kbd>←</kbd>/<kbd>→</kbd> rudder · hold right mouse to fly with the mouse · <kbd>Space</kbd> brakes · <kbd>F</kbd> flaps · <kbd>G</kbd> gear · <kbd>V</kbd> cockpit · <kbd>L</kbd> lights · <kbd>T</kbd> flight help on/off · <kbd>E</kbd> get out, or jump with a parachute. Gamepad: right trigger forward/power, left trigger brake/hold stopped for pushback, left stick steer/fly, LB/RB rudder, □ gear, ○ flaps, ✕ brakes, R3 cockpit, △ in and out.</p>`]),
    group('controller','Gamepad · Classic','',[`<p class="roc-credit-copy">Left stick move / steer · ✕ sprint · □ jump · L3 crouch · ○ reload · L2 aim · R2 action · △ enter car. Driving: R2/L2 throttle/brake, R1 handbrake, L3 horn, ○ cinematic. LB hold wheel / tap map · right stick selects slot, D-pad ←/→ cycles; release LB or ✕ equips, ○ cancels. Menus: Options/Start pauses or resumes; D-pad moves focus and adjusts selected settings; ✕ confirms, ○ goes back (default bindings).</p>`])
  ].join('')+'</div>';
  const creditsHtml = () => `<div class="roc-credits-brand"><span class="roc-ui-kicker">AN ORIGINAL ROCHESTER GAME</span><strong>ROC BOTTOM</strong><em>It's all downhill from here.</em><p>Set in Rochester, New York. All campaign characters, businesses and events are fictional; no allegations about real people or businesses. Story Mode follows the owner’s Story Bible. Act I uses authored gameplay, fictional scenes and cinematics; later missions are plans or isolated previews. Buildings and streets are geographic reconstructions, not surveys.</p></div><div class="roc-settings-grid">${[
    group('map','World sources','',[`<p class="roc-credit-copy"><b>Map data</b> (extra building outlines: Microsoft, ODbL; airport layout via Overture Maps, ODbL, and the FAA) © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL).<br><b>Gas stations and stores</b> OpenStreetMap and <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps Places</a> (CDLA Permissive 2.0; Foursquare, Meta, Microsoft and others). Interiors, pumps and prices are estimates.<br><b>Shop shelves, floors and pumps</b> photographs, cropped and retouched, <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>, found through Open Images: <a href="https://www.flickr.com/photos/palander/5419032952" target="_blank" rel="noopener">“Får det lov att vara lite chips? #nofilter” by petter palander</a>, <a href="https://www.flickr.com/photos/katepaulson/5487344949" target="_blank" rel="noopener">“Candy” by Kate Paulson</a>, <a href="https://www.flickr.com/photos/27128437@N07/2680804264" target="_blank" rel="noopener">“Choco binge” by I See Modern Britain</a>, <a href="https://www.flickr.com/photos/yisris/2405706522" target="_blank" rel="noopener">“Tesco, Earl&#x27;s Court” by yisris</a>, <a href="https://www.flickr.com/photos/64944627@N02/5913993920" target="_blank" rel="noopener">“IMG_1816” by SF CANstruction</a>, <a href="https://www.flickr.com/photos/serdal/14356133831" target="_blank" rel="noopener">“أرفف وألوان” by Abdulla Al Muhairi</a>, <a href="https://www.flickr.com/photos/ayk/147303068" target="_blank" rel="noopener">“various drinks in vending machine” by ayako</a>, <a href="https://www.flickr.com/photos/yisris/2405706428" target="_blank" rel="noopener">“Tesco, Earl&#x27;s Court” by yisris</a>, <a href="https://www.flickr.com/photos/donwest48/7352335472" target="_blank" rel="noopener">“Wawa - Gasoline” by Donald West</a>, <a href="https://www.flickr.com/photos/jeepersmedia/16067687197" target="_blank" rel="noopener">“Aldi Food Market Grocery Store” by Mike Mozart</a>, <a href="https://www.flickr.com/photos/fanofretail/8384728787" target="_blank" rel="noopener">“Dollar Tree relocation (old store) in Sheffield, Ohio” by Nicholas Eckhart</a>. They show other shops, not the Rochester ones. Brick, block, render and wood: Poly Haven (CC0).<br><b>Heights &amp; terrain</b> USGS 3DEP LiDAR 2018 (public domain).<br><b>Boundaries</b> U.S. Census (public domain).<br><b>Regional road cartography (when present)</b> <a href="https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html" target="_blank" rel="noopener">U.S. Census TIGER/Line roads</a> (public domain; overview only, not playable-road geometry).<br><b>Road tone</b> USGS NAIP aerial imagery (public domain; historical color estimates).<br><b>Natural landscape</b> <a href="https://www.mrlc.gov/data/type/land-cover" target="_blank" rel="noopener">USGS Annual NLCD</a> and <a href="https://www.mrlc.gov/data/type/science-tree-canopy-cover" target="_blank" rel="noopener">USFS canopy cover</a> 2025; <a href="https://registry.opendata.aws/dataforgood-fb-forestsv2/" target="_blank" rel="noopener">Meta/WRI Canopy Height Maps v2</a> (CC BY 4.0; adapted satellite-model crown estimates). Tree trunks, species and crop rows are representative art, not surveyed positions.<br><b>Signal supports</b> Monroe County DOT public inventory; models are original, visual dimensions estimated.<br><b>Mapped street features</b> <a href="https://www.mapillary.com/" target="_blank" rel="noopener">Mapillary contributors</a> (derived data, ODbL 1.0; triangulated positions, not a survey).<br><b>Municipal streetscape</b> City of Rochester Forestry Division, Department of Environmental Services; public DataROC tree inventory via Arborary (reported tree positions, LiDAR sizes where matched; diameter-based estimated sizes otherwise). NYS ITS Geospatial Services street names via DataROC; only verified geometric matches. The data made available here has been modified for use from its original source, which is the official website of the City of Rochester, NY. The City of Rochester makes no claims as to the accuracy, timeliness, content, or completeness of any of the data provided in this application. The City of Rochester makes no warranty of the accuracy or fitness for any particular use; nor are any such warranties to be implied or inferred with respect to the information or data furnished herein. The data is subject to change as modifications and updates are complete. <a href="https://data.cityofrochester.gov/pages/terms-of-use" target="_blank" rel="noopener">DataROC terms</a>.<br><b>Architectural hints</b> City of Rochester Bureau of Assessment, 2012 historical parcel snapshot; matched exterior style/era cues, fictional interior finishes and no private layouts. <a href="https://data.cityofrochester.gov/datasets/257c9a4d56214e61b6ef2b73b81de762_0" target="_blank" rel="noopener">Source</a>.<br><b>Dated zoning evidence</b> Monroe County Department of Planning and Development, Planning Division (November 11, 2020), hosted by the <a href="https://www.arcgis.com/home/item.html?id=6d47036b9b0549f6ad1b5d290fc865f1" target="_blank" rel="noopener">University of Rochester</a>; historical boundaries are a weak visual hint, not current legal use.<br><b>Surface detail</b> County 2017 LiDAR-derived relief and modeled pooling; historical <a href="https://www.mapillary.com/" target="_blank" rel="noopener">Mapillary</a> photo-derived lines (CC BY-SA 4.0/ODbL; estimated positions, not a pavement survey).${window.ROC?.web ? '' : '<br><b>Aerial reference</b> NYS ITS Geospatial Services (local copy).'}</p>`, `<p class="roc-credit-copy"><b>Current build sources and estimates</b><br>${esc($('sources')?.textContent || 'Source information is available after the game world loads.')}</p>`]),
    group('info','Technology & art','',[`<p class="roc-credit-copy"><b>Engine</b> three.js (MIT).<br><b>Materials</b> Poly Haven (CC0).<br><b>Type</b> Lobster Two and Barlow Condensed (SIL OFL 1.1).<br><b>Illustrations and art direction</b> Owner-approved ROC Bottom artwork.<br><b>Development</b> ROC Bottom project and its contributors.</p>`])
  ].join('')}</div>`;
  const menuButton = (go,label,glyph,primary=false) => `<button type="button" data-go="${go}" class="${primary?'roc-primary':''}">${icon(glyph)}<span>${label}</span></button>`;
  let back = 'pause', currentPage = 'pause';
  const names = {pause:'Paused',settings:'Settings',controls:'Controls',credits:'Credits'};
  function page(name) {
    const panel = $('gs-panel'); currentPage = name; panel.dataset.page = name;
    const nav = name === 'pause' ? '' : '<nav class="roc-panel-tabs" aria-label="Game options">'+[['settings','Settings','settings'],['controls','Controls','controller'],['credits','Credits','info']].map(([id,label,glyph])=>`<button type="button" data-go="${id}" aria-pressed="${id===name}">${icon(glyph)}${label}</button>`).join('')+'</nav>';
    const header = `<header class="roc-panel-header"><div><div class="roc-ui-kicker">ROC BOTTOM <span> / </span>${name==='pause'?'GAME MENU':'OPTIONS'}</div><h2 id="gs-page-title">${names[name]}</h2></div>${name==='pause'?menuButton('resume','Resume','play',true):menuButton('back','Back','back')}</header>`;
    const contents = name === 'settings' ? settingsHtml() : name === 'controls' ? controlsHtml() : name === 'credits' ? creditsHtml() : `<p class="gs-who">Connor · with Ringo</p><div class="gs-menu roc-pause-actions">${menuButton('settings','Settings','settings')}${menuButton('controls','Controls','controller')}${menuButton('credits','Credits','info')}${menuButton('respawn','Back to Liberty Pole','pin')}${api.airport?menuButton('airport','Rochester airport','map'):''}${api.sewer?menuButton('sewer','Fictional sewer tunnels','map'):''}${menuButton('title','Title screen','home')}</div>`;
    panel.innerHTML = header+nav+`<div class="roc-panel-body">${contents}</div><footer class="roc-panel-footer"><span>${name==='settings'?'Changes are saved automatically.':name==='controls'?'Keyboard, mouse and controller support.':name==='credits'?'Made for the Flower City.':'Your progress stays saved.'}</span><span><kbd>Esc</kbd> ${name==='pause'?'Resume':'Back'}</span></footer>`;
    (name==='pause'?panel.querySelector('[data-go="resume"]'):panel.querySelector('[data-go="back"]'))?.focus({preventScroll:true});
  }
  function openPause(name = 'pause', from = 'pause') {
    uiSound('ui-open');
    back = from; paused = true; pause.classList.toggle('roc-from-title', from === 'start'); pause.classList.remove('gs-hide'); page(name);
    if (document.pointerLockElement) document.exitPointerLock?.();
    api.onPause?.(true);
  }
  function closePause() { uiSound('ui-close');paused = false; pause.classList.add('gs-hide'); api.onPause?.(false); }
  pause.addEventListener('click', e => {
    const animationButton=e.target.closest('#gs-animation-import,#gs-animation-remove');
    if(animationButton){const status=$('gs-animation-status');if(animationButton.id==='gs-animation-import')$('gs-animation-file')?.click();else try{removePersonalAnimations(localStorage);status.textContent='Pack cleared. Reload when ready to use standard animations.';}catch{status.textContent='Could not clear local storage.';}return;}
    const go = e.target.closest('[data-go]')?.dataset.go; if (!go) return;
    if(!['resume','back'].includes(go))uiSound('ui-select');
    if (go === 'resume') closePause();
    else if (go === 'back') returnFromPage();
    else if (go === 'respawn') { closePause(); api.respawn?.(); }
    else if (go === 'airport') { closePause(); api.airport?.(); }
    else if (go === 'sewer') { closePause(); api.sewer?.(); }
    else if (go === 'title') { api.onTitle?.(); playing = false; paused = false; pause.classList.add('gs-hide'); start.classList.remove('gs-hide'); $('gs-play-label').textContent='Story Mode'; $('gs-roam-label').textContent=saved()?'Continue Free Roam':'Free Roam';checkRelease(); }
    else page(go);
  });
  function returnFromPage() {
    if (back === 'start') { closePause(); start.classList.remove('gs-hide'); $('gs-play').focus(); }
    else page('pause');
  }
  // The real 3D game polls ROCControls once per frame. Route its configured
  // actions through the same pause/title buttons as keyboard and mouse, rather
  // than relying on the separate legacy street-test controls dialog.
  function controller(input){
    if(!input?.pad)return false;
    if(playing&&!paused){
      if(!loading.classList.contains('gs-hide')||api.canPause?.()===false)return false;
      if(input.takePressed('global','settings')){openPause();return true;}
      return false;
    }
    const storyVisible=!storyMenu.classList.contains('gs-hide');
    const screen=paused&&!pause.classList.contains('gs-hide')?pause:storyVisible?storyMenu:!start.classList.contains('gs-hide')?start:null;
    if(!screen)return false;
    // Start/Options resumes directly; the configured back button returns one
    // page at a time (or to the title if options were opened there).
    if(paused&&input.takePressed('global','settings')){
      if(playing)closePause();else returnFromPage();
      return true;
    }
    if(input.takePressed('menu','back')){
      if(paused){if(playing&&currentPage==='pause')closePause();else returnFromPage();}
      else if(storyVisible)closeStoryMenu();
      return true;
    }
    const items=Array.from(screen.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled):not([hidden])')).filter(n=>!n.hidden&&n.offsetParent!==null);
    if(!items.length)return false;
    const focused=items.indexOf(document.activeElement);
    const move=delta=>{
      const next=items[focused<0?0:(focused+delta+items.length)%items.length];
      next.focus({preventScroll:true});next.scrollIntoView?.({block:'nearest'});
    };
    if(input.takePressed('menu','up')){move(-1);return true;}
    if(input.takePressed('menu','down')){move(1);return true;}
    const left=input.takePressed('menu','left'),right=input.takePressed('menu','right');
    if(left||right){
      const active=items[focused],delta=right?1:-1;
      if(active?.tagName==='INPUT'&&active.type==='range'){
        right?active.stepUp():active.stepDown();active.dispatchEvent(new Event('input',{bubbles:true}));
      }else if(active?.tagName==='SELECT'){
        const next=Math.max(0,Math.min(active.options.length-1,active.selectedIndex+delta));
        if(next!==active.selectedIndex){active.selectedIndex=next;active.dispatchEvent(new Event('change',{bubbles:true}));}
      }else move(delta);
      return true;
    }
    if(input.takePressed('menu','confirm')){
      const active=items[focused]||items[0];
      if(focused<0)active.focus({preventScroll:true});
      if(active.tagName==='BUTTON')active.click();
      return true;
    }
    return false;
  }
  pause.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const focusable=[...pause.querySelectorAll('button:not(:disabled),select:not(:disabled),input:not(:disabled):not([hidden])')];
    if (!focusable.length) return;
    if ((e.shiftKey && document.activeElement===focusable[0]) || (!e.shiftKey && document.activeElement===focusable.at(-1))) { e.preventDefault(); (e.shiftKey?focusable.at(-1):focusable[0]).focus(); }
    e.stopPropagation();
  });
  pause.addEventListener('change', async e => {
    if(e.target.id==='gs-animation-file'){
      const file=e.target.files?.[0],status=$('gs-animation-status');if(!file)return;
      try{if(file.size>PERSONAL_ANIMATION_LIMIT)throw Error('Animation pack exceeds the 2 MB limit');
          const n=installPersonalAnimations(await file.text(),localStorage);if(status?.isConnected)status.textContent='Installed '+n+' rig-specific clips. Reload when ready.';
      }catch(err){if(status?.isConnected)status.textContent=err?.name==='QuotaExceededError'?'Browser storage is full. The previous pack was preserved.':String(err.message||'Could not install animation pack');}
      e.target.value='';return;
    }
    const k = e.target.dataset.k; if (!k) return;
    let v = e.target.value; if (v === 'true' || v === 'false') v = v === 'true'; if (e.target.type === 'range') v = Number(v);
    if (k === 'quality') { localStorage.setItem('roc.quality.v1', v); const u = new URL(location.href); u.searchParams.set('quality', v); location.href = u; return; }
    s[k] = v; saveSettings(s); api.apply?.(s, k);
  });
  pause.addEventListener('input', e => { const k = e.target.dataset.k; if (k && e.target.type === 'range') { s[k] = Number(e.target.value); const out=pause.querySelector('[data-value="'+k+'"]'); if(out)out.textContent=formatRange(k,s[k],out.dataset.unit||''); saveSettings(s); api.apply?.(s, k); } });
  const showLoading=()=>{loading.classList.remove('gs-hide');window.rocLoading?.start(loading);};
  const begin=mode=>{
    uiSound('ui-open');
    start.classList.add('gs-hide'); storyMenu.classList.add('gs-hide'); playing=true; api.onPause?.(false); api.onStart?.(mode);
    if (!api.ready()) showLoading();
  };
  $('gs-play').onclick=openStoryMenu; $('gs-free-roam').onclick=()=>begin('free');
  storyMenu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.campaign==='back')return closeStoryMenu();
    if(b.dataset.mission){const id=Number(b.dataset.mission),row=missionMenu(STORY_CATALOG,storyState()).flatMap(a=>a.missions).find(m=>m.id===id);if(!row?.available)return;if(row.current){begin('story');return;}const url=row.completed?actReplayURL(location.href,id):previewURL(location.href,id);if(url)location.assign(url.href);}
  });
  storyMenu.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const items=[...storyPanel.querySelectorAll('button:not(:disabled)')];if(!items.length)return;if((e.shiftKey&&document.activeElement===items[0])||(!e.shiftKey&&document.activeElement===items.at(-1))){e.preventDefault();(e.shiftKey?items.at(-1):items[0]).focus();}});
  for (const [b, p] of [['gs-settings-btn', 'settings'], ['gs-controls-btn', 'controls'], ['gs-credits-btn', 'credits']]) $(b).onclick = () => { start.classList.add('gs-hide'); openPause(p, 'start'); };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if(!playing&&!storyMenu.classList.contains('gs-hide')){if(k==='escape'){e.preventDefault();closeStoryMenu();}return;}
    if (!playing) { if(k==='escape' && paused){e.preventDefault();returnFromPage();} else if (k === 'enter' && !start.classList.contains('gs-hide') && !['BUTTON','INPUT','SELECT'].includes(e.target?.tagName)) $('gs-play').click(); return; }
    if ((k === 'escape' || k === 'p') && !e.repeat && api.canPause?.() !== false) {
      if (paused) { if(k==='escape' && currentPage!=='pause')returnFromPage();else closePause(); } else if (k === 'p' || !document.pointerLockElement) openPause();
    }
  });
  // Skip the start menu for automated tests and direct links (?start=0).
  const launch=new URLSearchParams(location.search);
  if (launch.get('start') === '0' && ((!launch.has('mission')&&!launch.has('actReplay')&&launch.get('story')!=='1')||previewMissionFromQuery(launch))) { start.classList.add('gs-hide'); playing=true; if(previewMissionFromQuery(launch))api.onStart?.('story'); if(api.coverDirect!==false&&!api.ready())showLoading(); } else { checkRelease(); setInterval(checkRelease, 60000); }

  let t = 0;
  const shell = {
    bootFailed(message) {
      start.classList.add('gs-hide');storyMenu.classList.add('gs-hide');pause.classList.add('gs-hide');
      window.rocLoading?.stop(loading);loading.classList.remove('gs-hide');
      const tip=$('gs-tip');tip.textContent='Could not load Rochester: '+message;
      const retry=document.createElement('button');retry.className='roc-campaign-back';retry.type='button';retry.textContent='Retry loading';retry.onclick=()=>location.reload();tip.after(retry);
    },
    controller, settings: s, get paused() { return paused || !playing || !loading.classList.contains('gs-hide'); }, get playing() { return playing; }, get opaqueMenu() { return !playing || !loading.classList.contains('gs-hide'); }, openPause, closePause,
    tick(dt) {
      t += dt;
      if (!loading.classList.contains('gs-hide')) {
        const p = api.progress?.() ?? 0; $('gs-bar').style.width = Math.round(p * 100) + '%';
        $('gs-load-note').textContent = api.loadNote?.() || '';
        if (api.ready()) { window.rocLoading?.stop(loading); loading.classList.add('gs-hide'); }
      }
      if (t > .5) {
        t = 0; const w = api.where?.() || {};
        loc.innerHTML = `${esc(w.street || '')}<small>${esc(w.area || '')}</small>`;
      }
    },
  };
  return shell;
}
