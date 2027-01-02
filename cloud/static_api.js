// Stands in for the ROC Studio server on a static host (GitHub Pages): every /api address the game asks for is answered from map/.
// Loaded before any game code. Studio itself never loads this file.
'use strict';
(() => {
  const source = new URL(document.currentScript.src), here = new URL('./',source).href, real = window.fetch.bind(window), memo = new Map();
  // Build-time registry only; older releases and desktop retain ordinary files.
  const packedProps=/* ROC_PACKED_PROPS_START */{}/* ROC_PACKED_PROPS_END */;
  const version=source.searchParams.get('v');
  const asset = rel => {const u=new URL(rel,here);if(version)u.searchParams.set('v',version);return u.href;};
  const mapAsset = rel => asset('map/'+rel);
  const cid = id => String(id).replace(/:/g, '_'), json = (v, status = 200) => new Response(JSON.stringify(v), {status, headers: {'Content-Type': 'application/json'}});
  // .json.gz is stored packed; some hosts unpack it on the way, so look at the first bytes.
  async function gz(rel) {
    const r = await real(mapAsset(rel)); if (!r.ok) return null; const b = new Uint8Array(await r.arrayBuffer());
    return b[0] === 31 && b[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(b);
  }
  const once = (k, f) => memo.get(k) || memo.set(k, f()).get(k);
  const packed = async (rel, miss = 'Not in this build') => await gz(rel) || json({error: miss}, 404);
  // Start small city metadata requests while the browser parses the game modules.
  // Each is consumed once; a failed speculative request falls back to normal fetch.
  const early = new Map();
  for (const name of ['snapshot','build','massing','props','world','regions']) {
    const file=name+'.json.gz';
    early.set(file,gz(file).catch(()=>null));
  }
  async function first(file) {
    const request=early.get(file);
    early.delete(file);
    return (await request) || packed(file);
  }
  const regionResponse=()=>once('region-response',()=>first('regions.json.gz')).then(r=>{if(!r.ok)memo.delete('region-response');return r.clone();},error=>{memo.delete('region-response');throw error;});
  const scope = () => once('scope',async()=>{const raw=window.RegionMap?await regionResponse():null;return raw?.ok?new window.RegionMap(await raw.json()):null;});
  const graph = () => once('graph', async () => { const d = await (await gz('roads.json.gz')).json(), cells = new Set(d.chunks), s = d.size; const region=await scope(); return new window.ROCGps.RoadGraph(d.roads, (x, y) => (!region||region.contains(x,y))&&cells.has(`${s}:${Math.floor(x/s)}:${Math.floor(y/s)}`)); });
  let approachCache,approachKey;
  async function localGraph(method,...args){
    if(method!=='approach'){approachCache=null;return (await graph())[method](...args);}
    const [start,end,mode]=args;
    if(!['walk','drive'].includes(mode))throw Error('Invalid route mode');
    for(const margin of [2000,6000]){
      const bounds=window.ROCGps.approachBounds(start,end,margin),key=mode+':'+bounds.join(',');
      if(!approachCache||approachKey!==key){memo.delete('graph');approachKey=key;approachCache=(async()=>{const [d,region,airport]=await Promise.all([(await gz('roads.json.gz')).json(),scope(),real(asset('airport_roc.json')).then(r=>{if(!r.ok)throw Error('Public approach data unavailable');return r.json();})]);const cells=new Set(d.chunks),s=d.size;return new window.ROCGps.RoadGraph(d.roads,(x,y)=>(!region||region.contains(x,y))&&cells.has(`${s}:${Math.floor(x/s)}:${Math.floor(y/s)}`),{mode,airport,bounds});})();}
      const current=approachCache;try{return (await current).approach(start,end);}catch(e){if(margin===6000||!String(e.message).startsWith('No connected'))throw e;}finally{if(current===approachCache)approachCache=null;}
    }
  }
  // Large full-region routing is explicitly lazy and built on a worker, avoiding
  // a multi-second walking/render hitch when opening GPS on the laptop.
  let roadWorker=null,roadSeq=0;const roadPending=new Map();
  // A route runs only on demand and owns one dedicated worker. Terminating
  // after completion/cancellation actually releases the route graph's heap;
  // GC alone may keep the previous graph alive during a walk/drive switch.
  let activeRoute=null;
  function remoteApproach(...args){
    if(typeof Worker==='undefined')return localGraph('approach',...args);
    if(activeRoute)activeRoute.finish(Error('Waypoint superseded'));
    if(roadWorker&&!roadPending.size){roadWorker.terminate();roadWorker=null;}
    let worker;try{worker=new Worker(asset('gps-worker.js'));}catch{return localGraph('approach',...args);}
    return new Promise((resolve,reject)=>{
      const entry={finish(error,result){clearTimeout(timer);worker.terminate();if(activeRoute===entry)activeRoute=null;error?reject(error):resolve(result);}};
      const timer=setTimeout(()=>entry.finish(Error('Road worker is still loading; retry shortly')),45000);
      activeRoute=entry;
      worker.onmessage=({data})=>entry.finish(data.error?Error(data.error):null,data.result);
      worker.onerror=()=>entry.finish(Error('Road worker unavailable'));
      worker.postMessage({id:1,method:'approach',args});
    });
  }
  function remoteGraph(method,...args){
    if(method==='approach')return remoteApproach(...args);
    if(typeof Worker==='undefined')return localGraph(method,...args);
    if(!roadWorker){
      try{roadWorker=new Worker(asset('gps-worker.js'));}catch{return localGraph(method,...args);}
      roadWorker.onmessage=({data})=>{const p=roadPending.get(data.id);if(!p)return;roadPending.delete(data.id);clearTimeout(p.timer);data.error?p.reject(Error(data.error)):p.resolve(data.result);};
      roadWorker.onerror=()=>{for(const p of roadPending.values()){clearTimeout(p.timer);p.reject(Error('Road worker unavailable'));}roadPending.clear();roadWorker.terminate();roadWorker=null;};
    }
    return new Promise((resolve,reject)=>{const id=++roadSeq,timer=setTimeout(()=>{roadPending.delete(id);reject(Error('Road graph is still loading; retry shortly'));},45000);roadPending.set(id,{resolve,reject,timer});roadWorker.postMessage({id,method,args});});
  }
  const houses = () => once('houses', async () => (await (await gz('footprints.json.gz'))?.json()) || []);
  // Large regional footprint coverage stays tiled even in the 2D map. The
  // original build is still supported; never load the whole expanded dataset.
  const footprintIndex=()=>once('footprint-index',async()=>{const r=await gz('footprint_tiles/index.json.gz');const d=r?await r.json():null;return d?.schema==='roc-building-tiles/1'&&Number.isFinite(d.tile_m)&&Array.isArray(d.tiles)?{...d,tileSet:new Set(d.tiles)}:null;});
  const footprintCache=new Map();
  async function footprintTile(id){
    if(footprintCache.has(id)){const p=footprintCache.get(id);footprintCache.delete(id);footprintCache.set(id,p);return p;}
    const p=(async()=>{const r=await gz('footprint_tiles/'+id+'.json.gz');if(!r)throw Error('Building footprint tile unavailable');return r.json();})();
    footprintCache.set(id,p);while(footprintCache.size>40)footprintCache.delete(footprintCache.keys().next().value);
    try{return await p;}catch(e){if(footprintCache.get(id)===p)footprintCache.delete(id);throw e;}
  }
  async function housesIn(b){
    const idx=await footprintIndex().catch(()=>null);if(!idx)return houses();
    const t=idx.tile_m,ids=[];
    for(let x=Math.floor(b[0]/t);x<=Math.floor(b[2]/t);x++)for(let y=Math.floor(b[1]/t);y<=Math.floor(b[3]/t);y++){const id=x+'_'+y;if(idx.tileSet.has(id))ids.push(id);}
    const lists=await Promise.all(ids.map(footprintTile)), unique=new Map();
    for(const rows of lists)for(const [id,rings] of rows)unique.set(id,rings);
    return [...unique.values()];
  }
  // Regional roads are a separate display-only cartography dataset. These
  // records must never enter RoadGraph, snap(), search(), physics or traffic.
  const chartIndex=()=>once('chart-index',async()=>{const r=await gz('cartography/index.json.gz');const d=r?await r.json():null;return d?.schema==='roc-road-chart/1'?d:null;});
  const chartTile=id=>once('chart:'+id,async()=>{const r=await gz('cartography/'+id+'.json.gz');if(!r)throw Error('Road chart tile unavailable');return r.json();});
  async function chart(b,level){
    const idx=await chartIndex();if(!idx)return null;
    let raw;
    if(level<2)raw=level===0?idx.overview:idx.major;
    else{
      const t=idx.tile_m,ids=idx.tiles.filter(id=>{const [x,y]=id.split('_').map(Number);return (x+1)*t>=b[0]&&x*t<=b[2]&&(y+1)*t>=b[1]&&y*t<=b[3];});
      raw=(await Promise.all(ids.map(chartTile))).flat();
    }
    const min=[3,2,1,0,0][level],types=['service','residential','tertiary','primary','motorway'];
    return raw.filter(([tier,name,pts])=>tier>=min&&pts.some(([x,y],i)=>!i?x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]:Math.max(x,pts[i-1][0])>=b[0]&&Math.min(x,pts[i-1][0])<=b[2]&&Math.max(y,pts[i-1][1])>=b[1]&&Math.min(y,pts[i-1][1])<=b[3])).map(([mapTier,name,points])=>({mapTier,name,points,tags:{highway:types[mapTier]}}));
  }

  async function gps(what, q) {
    try {
      const n = k => JSON.parse(q.get(k) || 'null');
      if(what==='route'){
        const region=await scope(),start=n('start'),end=n('end');
        if(![start,end].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))throw Error('Invalid route endpoints');
        if(region&&(!region.contains(...start)||!region.contains(...end)))throw Error('Outside the ROC Bottom story region');
        const mode=q.get('mode')||'drive';return json(await remoteGraph('approach',start,end,mode));
      }
      if(what==='search')return json(await remoteGraph('search',(q.get('q')||'').slice(0,100)));
      const b=n('bounds'),major=(q.get('major')??'1')==='1';if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)||b[0]>b[2]||b[1]>b[3])throw Error('Invalid map bounds');
      if(what==='roads')return json(await remoteGraph('map',b,major));
      const requested=Number(q.get('level')),level=q.has('level')&&Number.isInteger(requested)&&requested>=0&&requested<=4?requested:major?0:q.get('detail')==='1'?4:2;
      let roadChart=null;try{roadChart=await chart(b,level);}catch{}
      // Missing chart is a fallback only; never blend duplicate TIGER and OSM strokes.
      const roads=roadChart??(major?await remoteGraph('overview',b):await remoteGraph('map',b,false));
      let buildings = []; if (!major && q.get('detail') === '1' && Math.max(b[2]-b[0], b[3]-b[1]) <= 9000) buildings = (await housesIn(b)).filter(p => { const r = p[0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return x1 >= b[0] && x0 <= b[2] && y1 >= b[1] && y0 <= b[3]; }).slice(0, 4200);
      return json({roads, buildings, referenceRoads:roadChart!==null});
    } catch (e) { return json({error: e.message}, 400); }
  }
  // Public-domain NAIP pavement fallback. 4m observations are interpolated
  // into the existing pavement API's byte layout; no runtime external requests
  // or new GPU textures. Unknown cells are neutral. No paint wear measurement
  // at this resolution, so retain the desktop's documented 70% fallback.
  async function pavement(id) {
    const data = await once('naip-pavement', async () => {
      try { const r = await real(asset('naip-pavement.json')); return r.ok ? await r.json() : null; }
      catch { return null; }
    });
    const encoded = data?.chunks?.[cid(id)];
    if (!encoded || data.cellMetres !== 4) return json({error:'No pavement measurement for this chunk'},404);
    const q=atob(encoded), n=1024, m=256, s=64;
    if(q.length!==s*s)return json({error:'Invalid pavement measurement'},404);
    const coarse=Uint8Array.from(q,v=>v.charCodeAt(0)||128),bytes=new Uint8Array(n*n+2*m*m);
    bytes.fill(128,n*n,n*n+m*m);bytes.fill(179,n*n+m*m);
    // Exact same separable bilinear arithmetic and final rounding as before.
    // A 4m source row feeds ~16 output rows. Reuse its horizontal interpolation
    // instead of doing both horizontal blends for every output pixel.
    const cols=new Uint8Array(n),next=new Uint8Array(n),frac=new Float64Array(n),a=new Float64Array(n),b=new Float64Array(n);
    for(let x=0;x<n;x++){
      const u=Math.max(0,Math.min(s-1,(x+.5)/16-.5)),i=Math.floor(u);
      cols[x]=i;next[x]=Math.min(s-1,i+1);frac[x]=u-i;
    }
    function row(out,j){for(let x=0;x<n;x++){const fx=frac[x];out[x]=coarse[j*s+cols[x]]*(1-fx)+coarse[j*s+next[x]]*fx;}}
    let old=-1;
    for(let y=0;y<n;y++){
      const j=cols[y],j1=next[y],fy=frac[y];
      if(j!==old){row(a,j);row(b,j1);old=j;}
      for(let x=0;x<n;x++)bytes[y*n+x]=Math.round((1-fy)*a[x]+fy*b[x]);
    }
    return new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}});
  }
  function api(path, q, method) {
    const id = q.get('id');
    if (method !== 'GET') return json({error: 'This is the web version: the map is already built.'}, 404);
    if (path.startsWith('/api/gps/')) return gps(path.slice(9), q);
    switch (path) {
      case '/api/snapshot': return first('snapshot.json.gz');
      case '/api/chunk': return packed(`chunks/${cid(id)}.json.gz`, 'Missing chunk');
      case '/api/detail/pavement': return pavement(id);
      case '/api/detail/relief': return packed('relief/'+cid(id)+'.bin.gz','No measured relief for this chunk');
      case '/api/detail/defects': return packed('defects/'+cid(id)+'.json.gz','No photo-confirmed lines for this chunk');
      case '/api/detail/chunk': return packed(`detail/${cid(id)}.json.gz`, 'No 3D detail for this chunk');
      case '/api/massing': return first('massing.json.gz'); case '/api/interiors': return packed('interiors.json.gz'); case '/api/world-regions': return regionResponse();
      case '/api/props': return once('props',()=>first('props.json.gz')).then(response=>response.clone()); case '/api/browser-build': return first('build.json.gz'); case '/api/browser-build/world': return first('world.json.gz');
      case '/api/far': return /^(index\.json|overview\.bin|-?\d+_-?\d+\.bin)$/.test(q.get('file')||'')?packed('far/'+q.get('file')+'.gz','Not in this build'):json({error:'Unknown tile'},404);
      case '/api/facades': return json([]); case '/api/game-buildings': return json({ids: [], materials: []}); case '/api/recon/models': return json({models: []});
      case '/api/job': return json({job: {}}); case '/api/health': return json({status: 'ok', web: true});
      case '/api/material': return real(url(path+'?'+q));
      default: return json({error: 'Not in the web version'}, 404);
    }
  }
  // File addresses used by image and model loaders (see vendor/three.module.min.js in the built site).
  function url(u) {
    if (typeof u !== 'string') return u; const at = u.indexOf('/api/'); if (at < 0 || /^(data|blob):/.test(u)) return u; const x = new URL(u.slice(at), 'http://x'), q = x.searchParams;
    if (x.pathname === '/api/material' && /^\w+$/.test(q.get('role')) && /^\w+$/.test(q.get('channel'))) return mapAsset('materials/'+(q.get('channel') === 'hdr' ? 'urban-lighting.hdr' : `${q.get('role')}-${q.get('channel')}.jpg`));
    if (x.pathname.startsWith('/api/prop/')) return mapAsset('props/'+x.pathname.slice(10));
    return 'data:,'; // photos that are not published: the game falls back to its painted look
  }
  // Three FileLoader uses Request objects and relative glTF buffer URIs.
  // Match only exact local manifest entries; unrelated requests stay untouched.
  const propPrefix=new URL('map/props/',here).pathname, hasPackedProps=Object.keys(packedProps).length>0;
  async function packedProp(local, input, init) {
    if(local.origin!==source.origin||!local.pathname.startsWith(propPrefix))return null;
    const name=decodeURIComponent(local.pathname.slice(propPrefix.length)),entry=Object.hasOwn(packedProps,name)?packedProps[name]:null;
    if(!entry)return null;
    const method=(init?.method||input?.method||'GET').toUpperCase();
    if(method!=='GET')return null;
    const transport=mapAsset('props/'+name+'.gz');
    const r=await real(transport,{signal:init?.signal||input?.signal,credentials:init?.credentials||input?.credentials||'same-origin',cache:init?.cache||input?.cache||'default'});
    if(!r.ok)return r;
    const b=new Uint8Array(await r.arrayBuffer());
    // Native stream on current browsers; existing bundled fflate is the
    // exact-byte fallback on older browser engines. Keep no decoded-asset
    // cache: Three's existing loader already deduplicates requests and the
    // browser caches compressed versioned transport, not a second RAM copy.
    let body=b;
    if(b[0]===31&&b[1]===139){
      if(typeof DecompressionStream==='function')body=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
      else {const {gunzipSync}=await import(asset('vendor/fflate.module.js'));body=gunzipSync(b);}
    }
    const type=name.endsWith('.gltf')?'model/gltf+json':name.endsWith('.glb')?'model/gltf-binary':'application/octet-stream';
    return new Response(body,{headers:{'Content-Type':type,'Content-Length':String(entry.bytes)}});
  }
  window.ROC = {url, web: true};
  window.fetch = (input, init) => { const u = typeof input === 'string' ? input : input instanceof URL ? input.href : null; if (u?.startsWith('/api/')) { const x = new URL(u, 'http://x'); return Promise.resolve(api(x.pathname, x.searchParams, (init?.method || 'GET').toUpperCase())); } // Keep release.json uncached/version-independent so it always detects updates.
    const requestUrl=u||(typeof Request!=='undefined'&&input instanceof Request?input.url:null);
    if(requestUrl&&hasPackedProps){const local=new URL(requestUrl,here);if(local.origin===source.origin&&local.pathname.startsWith(propPrefix)&&Object.hasOwn(packedProps,decodeURIComponent(local.pathname.slice(propPrefix.length))))return packedProp(local,input,init).then(r=>r||real(input,init));}
    if(u){const local=new URL(u,here);if(local.href.startsWith(here)&&['gameplay.json','city_families.json'].includes(local.pathname.slice(new URL(here).pathname.length)))return real(asset(local.href),init);}
    return real(input, init); };
  addEventListener('DOMContentLoaded', () => { // without 3D graphics the game code cannot even start: say so
    let ok = false; try { ok = !!document.createElement('canvas').getContext('webgl2'); } catch { /* blocked */ }
    if (!ok) document.getElementById('loading').innerHTML = '<h2>3D graphics are off in this browser</h2><p class="muted">Turn on hardware acceleration in the browser settings, or open this page in Chrome, Edge or Safari on another device.</p>'; });
  try { for (const k of ['roc.skipRelief', 'roc.skipDefects']) localStorage.setItem(k, '1'); if (matchMedia('(pointer:coarse)').matches && !localStorage.getItem('roc.quality.v1')) localStorage.setItem('roc.quality.v1', 'low'); /* phones start on Low; Settings can change it */ } catch { /* private mode */ }
})();
