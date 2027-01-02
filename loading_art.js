// One clock owns both slideshow and captions. The early boot document loads this
// synchronously; the game shell and failure/respawn view reuse the same API.
(() => {
  const PERIOD = 7000;
  const general = [
    'Press M to open the world map and set a waypoint. Getting lost is fine; blaming the Genesee is not.',
    'Press K for your ROC Phone. Your fictional inbox is the only one that does not need a spam filter.',
    'Press V to cycle the camera, including first person. Rochester has plenty of angles.',
    'Press N to toggle the radio; comma and period switch stations. Your car, your questionable playlist.',
    'Press C on foot to command Ringo. He understands the assignment; compliance is a separate negotiation.',
    'Story Mode has 25 missions across five acts. Free Roam is available from the title screen when you need a day off.',
    'The map distinguishes the developed GPS road network from the wider Rochester reference roads. A road on the map is not necessarily ready for a road trip.',
    'Use the Pause menu to change weather, season and time. A sunny Rochester day is finally available on demand.',
    'Choose Low graphics in Settings if your laptop thinks it is working a double shift.',
    'In the Story phone, completed work receipts appear in Mail and Bank. Finally, a paper trail that fits in your pocket.',
    'Use E to interact when a prompt appears. It is much more efficient than staring at the door.',
    'In Story Mode, the gold objective marker points to the current task. Even your navigation has a work ethic.',
    'The phone’s local web pages, messages and mail are fictional. No real messages leave your game, even the embarrassing ones.',
    'You are Connor. Ringo is the cat. Ringo has never once accepted the org chart.',
  ];
  // The location-specific cards are paired with the owner-approved illustration
  // subject (the filename slug), not the hash or shuffle position.
  const byArt = {
    'lake-ontario-pier': [
      'The Genesee River reaches Lake Ontario north of downtown Rochester. Apparently even rivers get weekends at the lake.',
      'Lake Ontario is the northern edge of Rochester’s story region. The regional map shows the shoreline; GPS only follows developed streets.',
      'Rochester and lake-effect weather have a long relationship. The game’s winter setting does not require a snow brush.',
    ],
    'genesee-river': [
      'Rochester was the Flour City because its mills harnessed the Genesee. The Flower City nickname came later, with its nurseries.',
      'The Erie Canal used to cross the Genesee on an aqueduct downtown. That old crossing is still part of the city’s history.',
      'High Falls is the waterfall in the title artwork. Sam Patch jumped it in 1829; his final jump was fatal. Admire the water, not his career choices.',
    ],
    'liberty-pole': [
      'The Liberty Pole’s current stainless-steel version was erected in 1965. The original went up in 1846. It is Rochester’s tallest argument for string lights.',
      'Your default spawn is near the Liberty Pole. If all Rochester directions seem to start there, now you know why.',
      'From the Liberty Pole, use the world map to plan your route around downtown. The purple line is your guide, not a suggestion to cross buildings.',
    ],
    'downtown': [
      'Frederick Douglass began publishing The North Star in Rochester in 1847. Long before the city had a social feed.',
      'Susan B. Anthony voted in Rochester in 1872 and was arrested for it. She refused to pay the fine.',
      'Rochester’s subway closed in 1956. The city has spent far longer discussing the tunnel than you will spend in this loading screen.',
      'Rochester is the Flower City and was once the Flour City. One letter, two industries, and years of autocorrect trouble.',
    ],
    'reservoir-skyline': [
      'Rochester’s hills and reservoirs give the skyline some spectacular views. Your virtual road trip has no parking meter.',
      'The city looks different from every hill in winter. Change the weather and time of day in Settings for a new view.',
      'Set a waypoint before a long drive. The purple route beats arguing over which Rochester hill you meant.',
    ],
    'high-falls-winter': [
      'High Falls helped power Rochester’s flour mills. Even in winter, the Genesee refuses to take a snow day.',
      'The Genesee runs north through Rochester to Lake Ontario. Look at the falls from the mapped public streets and paths.',
      'The changing weather and time of day make High Falls a very different scene on each visit.',
    ],
    'subway-arches': [
      'Rochester’s original subway closed in 1956. The game’s heritage service lets you revisit its history in fictional stations.',
      'Ride the fictional heritage subway from its marked entrances. Getting around town can be a lot more fun than being stuck in traffic.',
      'Use the map to find the heritage subway. Some of the most interesting parts of Rochester are beneath its streets.',
    ],
    'kodak-winter': [
      'Kodak is part of Rochester’s photography heritage. A good view of the tower still deserves a picture.',
      'The Kodak Tower is a signature part of the Rochester skyline. Try looking for it on a downtown drive.',
      'Use the camera view to take in the Flower City after dark. Rochester can make even a snowy street look cinematic.',
    ],
  };
  const artKey = 'roc.loading.first.v1', tipKey = 'roc.loading.tip.v1';
  const remember = (k,v) => { try { sessionStorage.setItem(k,v); } catch { /* private mode */ } };
  const saved = k => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } };
  // Every URL is available for shuffle before the browser requests the bytes.
  const id = img => (img?.getAttribute('data-src') || img?.getAttribute('src') || '').split('?')[0];
  const requestArt = img => {
    const url=img?.getAttribute('data-src');
    if(url&&!img.getAttribute('src'))img.setAttribute('src',url);
  };
  let previousFirst=saved(artKey), previousTip=saved(tipKey), template=null;
  const current = new WeakMap(), lastByArt = new Map();
  const shuffled = values => { const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a; };
  function rotate(layer) {
    if(!layer) return [];
    const images=shuffled(layer.querySelectorAll('img'));
    if(images.length>1&&id(images[0])===previousFirst){const j=1+Math.floor(Math.random()*(images.length-1));[images[0],images[j]]=[images[j],images[0]];}
    if(images.length){previousFirst=id(images[0]);remember(artKey,previousFirst);}
    return images;
  }
  function pickTip(img, turn) {
    const subject=img?.getAttribute('data-art') || '', specific=byArt[subject] || [];
    // On each subject's first appearance choose a Rochester fact, then alternate
    // location and gameplay tips for later loops.
    const pool=specific.length&&turn%2===0?specific:general;
    const previousForSubject=lastByArt.get(subject);
    let choices=pool.filter(t=>t!==previousTip&&t!==previousForSubject);
    if(!choices.length)choices=pool.filter(t=>t!==previousTip);
    const tip=choices[Math.floor(Math.random()*choices.length)]||pool[0];
    previousTip=tip;lastByArt.set(subject,tip);remember(tipKey,tip);return tip;
  }
  function stop(screen) {
    const c=current.get(screen);if(!c)return;
    if(c.timer!==null)clearInterval(c.timer);
    if(c.preload!==null&&typeof clearTimeout==='function')clearTimeout(c.preload);
    c.observer?.disconnect();current.delete(screen);
  }
  function start(screen) {
    if(!screen)return null;
    stop(screen);
    let layer=screen.querySelector('.roc-art-layer');
    if(layer&&!template)template=layer.cloneNode(true);
    if(!layer&&template){layer=template.cloneNode(true);screen.prepend(layer);}
    let tip=screen.querySelector('[data-roc-tip]');
    if(!tip){tip=document.createElement('p');tip.setAttribute('data-roc-tip','');screen.append(tip);}
    screen.classList.add('roc-loading-view');
    const images=rotate(layer);
    if(layer)layer.classList.add('roc-controlled');
    const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

    let n=0;
    const c={timer:null,preload:null,observer:null,serial:0};current.set(screen,c);
    const show = () => {
      const img=images.length?images[n%images.length]:null, turn=images.length?Math.floor(n/images.length):n, serial=++c.serial;
      const previous=images.find(i=>i.classList.contains('roc-current'));
      const commit = () => {
        if(current.get(screen)!==c||c.serial!==serial)return;
        for(const i of images)i.classList.toggle('roc-current',i===img);
        tip.textContent=pickTip(img,turn);
      };
      requestArt(img);
      // Preserve the last visible artwork AND its tip if a slow next image
      // has not loaded at its nominal tick. Never show a blank transition.
      if(previous&&previous!==img&&img?.complete===false&&typeof img.addEventListener==='function')img.addEventListener('load',commit,{once:true});
      else commit();
      n++;
      // One low-priority lookahead only, late in the current seven-second
      // window. Fast loads do not request the rest of the new illustrations.
      if(c.preload!==null&&typeof clearTimeout==='function')clearTimeout(c.preload);
      c.preload=null;
      if(!reduced&&images.length>1&&typeof setTimeout==='function')c.preload=setTimeout(()=>{
        if(current.get(screen)===c&&!screen.hidden&&!screen.classList.contains('gs-hide')&&screen.isConnected!==false)requestArt(images[n%images.length]);
      },PERIOD-1500);
    };
    show();
    // Keep the picture perfectly still for reduced-motion users. Without art,
    // new text can still be read on each seven-second tick.
    if(!reduced||!images.length)c.timer=setInterval(()=>{
      if(screen.hidden||screen.classList.contains('gs-hide')||screen.isConnected===false||tip.isConnected===false){stop(screen);return;}
      show();
    },PERIOD);
    // Initial loading is hidden by play3d directly. Stop immediately if it
    // hides or replaces its children with an error; no orphan timer.
    if(typeof MutationObserver==='function'){
      c.observer=new MutationObserver(()=>{if(screen.hidden||screen.classList.contains('gs-hide')||tip.isConnected===false)stop(screen);});
      c.observer.observe(screen,{attributes:true,attributeFilter:['hidden','class'],childList:true});
    }
    return {stop:()=>stop(screen)};
  }
  window.rocLoading={start,stop,period:PERIOD,tips:general.slice(),byArt};
  const boot=document.querySelector('#loading');
  if(boot)start(boot);
})();
