'use strict';
class GPS {
  constructor(position, snapshot, onOpen=()=>{}, showMini=false,onFastTravel=null,fastTravelUnavailable=null){
    this.onFastTravel=onFastTravel;this.fastTravelUnavailable=fastTravelUnavailable;this.position=position;this.snapshot=snapshot;this.onOpen=onOpen;this.map=null;this.viewport=new MapViewport(()=>this.draw(),e=>{if(!this.target)this.status.textContent=e.message;});this.route=null;this.target=null;this.center=[0,0];this.scale=.01;this.lastTick=0;this.lastReroute=0;this.arrivalUntil=0;this.request=0;this.roadRequest=0;this.searchRequest=0;this.initialized=false;this.destinations=[];this.subwayStopsVisible=false;try{RegionMap.railVisible=localStorage.getItem('roc-map-rail-visible')==='true';}catch{RegionMap.railVisible=false;}
    this.box=document.createElement('section');this.box.id='gps-map';this.box.hidden=true;
    this.markerFilter='all';this.markerHit=[];this.touches=new Map();this.pinch=null;
    this.box.setAttribute('role','dialog');this.box.setAttribute('aria-label','ROC Bottom world map');
    this.box.innerHTML=`
      <header>
        <h2><span class="gps-eyebrow">ROC BOTTOM · ROCHESTER</span>WORLD MAP</h2>
        <div class="gps-find">
          <input id="gps-search" type="search" placeholder="Search town, street or place" aria-label="Search destinations" autocomplete="off">
          <div id="gps-results"></div>
        </div>
        <div class="gps-actions">
          <button id="gps-fit" title="Overview · D-pad up">Overview</button><button id="gps-center" title="My location · D-pad down">My location</button>
          <button id="gps-minus" aria-label="Zoom out">−</button><button id="gps-plus" aria-label="Zoom in">+</button>
        </div>
        <nav class="gps-categories" aria-label="Map marker filters">
          <button id="gps-filter-all" aria-pressed="true">All</button><button id="gps-filter-mission" aria-pressed="false">Missions</button>
          <button id="gps-filter-transit" aria-pressed="false">Transit</button><button id="gps-filter-base" aria-pressed="false">Bases</button><button id="gps-filter-place" aria-pressed="false">Places</button>
        </nav>
        <button id="gps-close" aria-label="Close map">Close <kbd>B / Esc</kbd></button>
      </header>
      <div class="gps-main">
        <aside class="gps-panel" aria-label="Map information">
          <section class="gps-active">
            <div class="gps-small-label">CURRENT OBJECTIVE</div>
            <div class="gps-active-row"><i class="gps-objective-icon"></i><div><b id="gps-objective-title">Free roam</b><p id="gps-objective-detail">Explore Rochester</p></div></div>
            <button id="gps-objective" hidden>Set objective waypoint</button>
          </section>
          <details id="gps-legend" open><summary>Legend</summary>
            <div>
              <span class="gps-mission-key"><i></i>Active objective</span>
              <span class="gps-base-key"><i></i>Character base</span>
              <span class="gps-destination-key"><i></i>Travel location</span>
              <span class="gps-transit-key"><i></i>Rail location</span>
              <span class="gps-route-key"><i></i>Waypoint / route</span>
              <span class="gps-highway-key"><i></i>Highway</span><span class="gps-mainroad-key"><i></i>Main road</span>
              <span class="gps-localroad-key"><i></i>Local street (zoom in)</span>
              <span class="gps-cluster-key"><i></i>Grouped places (zoom)</span><span class="gps-boundary-key"><i></i>Playable region edge</span>
              <span class="gps-subway-key" hidden><i></i>Heritage subway stop</span>
              <span class="gps-rails" hidden><i></i>Railroad</span><span class="gps-passenger" hidden><i></i>Passenger train</span><span class="gps-freight" hidden><i></i>Freight train</span>
            </div><small class="gps-source">Census TIGER 2026 · Routes follow mapped public roads and paths.</small>
          </details>
          <section class="gps-place-controls">
            <label for="gps-destinations" class="gps-small-label">FAVORITE PLACES</label>
            <select id="gps-destinations" aria-label="Choose a fast travel destination"><option value="">Favorite places…</option></select>
            <div class="gps-filter-buttons"><button id="gps-rail-layer" aria-pressed="false" title="Show or hide train lines and train markers">Show train lines</button><button id="gps-subway-layer" aria-pressed="false" title="Show or hide heritage station markers">Subway stops</button></div>
          </section>
        </aside>
        <div class="gps-stage">
          <canvas id="gps-canvas" tabindex="0" aria-label="Road map. Drag to pan, pinch or scroll to zoom. Click or press Enter to toggle a waypoint."></canvas>
          <div id="gps-reticle" aria-hidden="true"></div><div id="gps-marker-hover" hidden></div>
          <div class="gps-map-tip">Drag to pan · Scroll or pinch to zoom</div>
        </div>
      </div>
      <footer class="gps-bar">
        <div class="gps-status-wrap"><span class="gps-small-label">NAVIGATION</span><span id="gps-status" role="status">Click to place a waypoint. Click the pin to clear it.</span></div>
        <div class="gps-travel-action"><span id="gps-travel-reason" role="status">Select a waypoint on the map.</span><button id="gps-travel" disabled aria-describedby="gps-travel-reason">Fast Travel <kbd>△ / Y</kbd></button></div>
        <div class="gps-pad-prompts"><span><kbd>A</kbd> Waypoint</span><span><kbd>X</kbd> Clear</span><span><kbd>↑ / ↓</kbd> Overview / location</span><span><kbd>← / →</kbd> Filters</span><span><kbd>L3 / R3</kbd> Subway / trains</span></div>
      </footer>`;
    document.body.append(this.box);
    this.hud=document.createElement('div');this.hud.id='gps-hud';this.hud.hidden=true;
    this.hud.innerHTML='<div id="gps-guidance"></div><canvas id="gps-mini" width="210" height="170" hidden aria-label="GPS route minimap"></canvas>';
    document.body.append(this.hud);this.mini=this.hud.querySelector('canvas');this.showMini=showMini;this.miniViewport=new MapViewport(()=>{});
    const el=id=>document.getElementById(id);
    this.canvas=el('gps-canvas');this.ctx=this.canvas.getContext('2d');this.status=el('gps-status');this.results=el('gps-results');
    this.travelButton=el('gps-travel');this.travelReason=el('gps-travel-reason');this.destinationSelect=el('gps-destinations');this.subwayLayerButton=el('gps-subway-layer');this.railLayerButton=el('gps-rail-layer');this.objectiveButton=el('gps-objective');this.objectiveTitle=el('gps-objective-title');this.objectiveDetail=el('gps-objective-detail');this.markerHover=el('gps-marker-hover');this.filterButtons={};
    for(const kind of ['all','mission','transit','base','place']){const b=el('gps-filter-'+kind);this.filterButtons[kind]=b;b.onclick=()=>this.setMarkerFilter(kind);}
    this.objectiveButton.onclick=()=>{const q=this.mapContext();if(q?.point){this.center=[...q.point];this.scale=Math.max(this.scale,.12);this.changed();this.navigate(q.point,q.title);}};
    this.railLayerButton.onclick=()=>{RegionMap.railVisible=!RegionMap.railVisible;try{localStorage.setItem('roc-map-rail-visible',String(RegionMap.railVisible));}catch{}this.syncRailLayer();this.draw();};this.syncRailLayer();
    this.destinationSelect.onchange=()=>{const d=this.destinations.find(p=>p.id===this.destinationSelect.value);if(d)this.selectDestination(d,true);};
    this.subwayLayerButton.onclick=()=>{this.subwayStopsVisible=!this.subwayStopsVisible;this.subwayLayerButton.setAttribute('aria-pressed',String(this.subwayStopsVisible));this.subwayLayerButton.textContent=this.subwayStopsVisible?'Hide subway stops':'Show subway stops';this.draw();};this.subwayLayerButton.textContent='Show subway stops';this.travelButton.onclick=()=>this.fastTravel();
    el('gps-close').onclick=()=>this.close();el('gps-center').onclick=()=>this.recenter();el('gps-fit').onclick=()=>this.fit();el('gps-plus').onclick=()=>this.zoom(1.5);el('gps-minus').onclick=()=>this.zoom(1/1.5);
    el('gps-search').oninput=e=>{clearTimeout(this.searchTimer);const query=e.target.value;++this.searchRequest;this.searchTimer=setTimeout(()=>this.search(query),250);};
    this.box.addEventListener('pointerdown',e=>{
      if(!e.target.closest('.gps-find'))this.dismissSearch();
    });
    this.reticle=el('gps-reticle');
    const local=e=>{
      const r=this.canvas.getBoundingClientRect();
      return [e.clientX-r.left,e.clientY-r.top];
    };
    this.canvas.addEventListener('pointerdown',e=>{
      if(e.pointerType==='touch'){
        this.touches.set(e.pointerId,local(e));this.canvas.setPointerCapture(e.pointerId);
        if(this.touches.size===2){const [a,b]=[...this.touches.values()];this.pinch={distance:Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};this.drag=null;return;}
        if(this.touches.size>1)return;
      }
      if(!e.isPrimary||e.button!==0)return;
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,center:[...this.center],moved:false};
      this.canvas.setPointerCapture(e.pointerId);
      this.cursor(local(e));
    });
    this.canvas.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'&&this.touches.has(e.pointerId)){
        this.touches.set(e.pointerId,local(e));
        if(this.pinch&&this.touches.size>=2){const [a,b]=[...this.touches.values()],distance=Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],anchor=this.unproject(...this.pinch.mid);
          const min=RegionMap.fit(this.map?.data.bounds,this.canvas.clientWidth,this.canvas.clientHeight,14)?.scale||.0004;
          this.scale=Math.max(min,Math.min(3,this.scale*distance/this.pinch.distance));const now=this.unproject(...mid);this.center=[this.center[0]+anchor[0]-now[0],this.center[1]+anchor[1]-now[1]];this.pinch={distance,mid};this.cursor(mid);this.changed();return;}
      }
      if(!e.isPrimary)return;
      if(this.drag){
        const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;
        this.drag.moved||=Math.hypot(dx,dy)>5;
        if(this.drag.moved){
          this.center=[this.drag.center[0]-dx/this.scale,this.drag.center[1]+dy/this.scale];
          this.changed();
        }
      }
      this.cursor(local(e));
    });
    this.canvas.addEventListener('pointerup',e=>{
      if(e.pointerType==='touch'){this.touches.delete(e.pointerId);if(this.pinch){if(!this.touches.size)this.pinch=null;this.drag=null;return;}}
      if(this.drag?.id!==e.pointerId)return;
      const click=!this.drag.moved&&Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)<=5;
      this.drag=null;
      this.cursor(local(e));
      if(click)this.togglePin(this.unproject(...this.pointer));
    });
    this.canvas.addEventListener('lostpointercapture',e=>{if(e?.pointerType==='touch'){this.touches.delete(e.pointerId);if(!this.touches.size)this.pinch=null;}this.drag=null;});
    this.canvas.addEventListener('pointercancel',e=>{this.touches.delete(e.pointerId);if(!this.touches.size)this.pinch=null;this.drag=null;});
    this.canvas.addEventListener('pointerleave',e=>{if(!this.drag&&e.pointerType!=='touch')this.cursor();});
    // The map owns Escape while visible, including when its search input is
    // focused. Capture before the gameplay and pause-menu window handlers:
    // closing here must not also open Pause or leak the key into gameplay.
    window.addEventListener('keydown',e=>this.handleEscape(e),true);
    this.box.addEventListener('keydown',e=>{
      if(['INPUT','SELECT'].includes(e.target.tagName))return;
      const delta={ArrowLeft:[-90,0],ArrowRight:[90,0],ArrowUp:[0,90],ArrowDown:[0,-90]}[e.key];
      if(delta){
        e.preventDefault();this.canvas.focus();this.cursor();
        this.center=[this.center[0]+delta[0]/this.scale,this.center[1]+delta[1]/this.scale];this.changed();
      }else if(e.key==='Enter'&&e.target===this.canvas){
        e.preventDefault();if(!e.repeat)this.togglePin(this.unproject(...this.pointer));
      }else if(e.key==='+'||e.key==='='){e.preventDefault();this.zoom(1.5);}
      else if(e.key==='-'){e.preventDefault();this.zoom(1/1.5);}
    });
    this.canvas.addEventListener('wheel',e=>{
      e.preventDefault();if(this.drag)return;
      this.cursor(local(e));this.zoom(Math.exp(-e.deltaY*.001),this.pointer);
    },{passive:false});
    new ResizeObserver(()=>{if(this.opened){this.cursor();this.changed();}}).observe(this.canvas);
  }
  cursor(point=[this.canvas.clientWidth/2,this.canvas.clientHeight/2]){
    this.pointer=point;
    this.reticle.style.transform=`translate(${point[0]}px,${point[1]}px)`;
    this.reticle.classList.toggle('on-pin',this.hitsPin(this.unproject(...point)));
    const m=this.markerHit?.find(q=>Math.hypot(q.x-point[0],q.y-point[1])<q.hit);
    if(this.markerHover){this.markerHover.hidden=!m||!!this.drag||!!this.pinch;if(m){this.markerHover.textContent=m.items.length>1?m.items.length+' places · click to zoom':m.items[0].name;this.markerHover.style.left=Math.min(this.canvas.clientWidth-180,Math.max(4,point[0]+14))+'px';this.markerHover.style.top=Math.max(4,point[1]-36)+'px';}}
  }
  hitsPin(point){
    return !!this.pin&&Math.hypot(point[0]-this.pin[0],point[1]-this.pin[1])*this.scale<=14;
  }
  setDestinations(items){
    this.destinations=items.filter(d=>typeof d.id==='string'&&typeof d.name==='string'&&Array.isArray(d.point)&&d.point.length===2&&d.point.every(Number.isFinite));
    if(this.destinationSelect){this.destinationSelect.replaceChildren(new Option('Favorite places…',''));for(const d of this.destinations)this.destinationSelect.append(new Option(d.name,d.id));}
    this.draw();
  }
  destinationAt(point){
    let best=null,dist=Infinity;
    for(const d of this.destinations||[]){if(this.map&&!this.map.contains(...d.point))continue;const n=Math.hypot(point[0]-d.point[0],point[1]-d.point[1])*this.scale;if(n<=14&&n<dist){best=d;dist=n;}}
    return best;
  }
  selectDestination(d,center=false){
    if(center){this.center=[...d.point];this.scale=Math.max(this.scale,.12);this.changed();}
    this.navigate([...d.point],d.name);
  }
  togglePin(point){
    if(this.hitsPin(point))this.clear();
    else {
      const marker=this.markerHit?.find(m=>Math.hypot((point[0]-m.point[0])*this.scale,(point[1]-m.point[1])*this.scale)<m.hit);
      if(marker){if(marker.items.length>1){this.center=[...marker.point];this.zoom(2.1);this.cursor();}else this.selectDestination(marker.items[0]);}
      else {const d=this.markerHit?null:this.destinationAt(point);if(d)this.selectDestination(d);else this.navigate(point);}
    }
  }
  mapContext(){return this.contextProvider?.()||null;}
  setMarkerFilter(kind){if(!['all','mission','transit','base','place'].includes(kind))return;this.markerFilter=kind;for(const [k,b] of Object.entries(this.filterButtons||{}))b.setAttribute('aria-pressed',String(kind===k));this.draw();}
  syncContext(){const q=this.mapContext();if(this.objectiveTitle)this.objectiveTitle.textContent=q?.title||'Free roam';if(this.objectiveDetail)this.objectiveDetail.textContent=q?.detail||'Explore Rochester at your own pace.';if(this.objectiveButton)this.objectiveButton.hidden=!q?.point;}
  syncRailLayer(){const visible=RegionMap.railVisible===true;this.railLayerButton.setAttribute('aria-pressed',String(visible));this.railLayerButton.textContent=visible?'Hide train lines':'Show train lines';for(const key of this.box.querySelectorAll('.gps-rails,.gps-passenger,.gps-freight'))key.hidden=!visible;}
  get opened(){return !this.box.hidden}
  async api(path,params={}){
    const snapshot=this.snapshot();if(!snapshot?.id)throw Error('Build a world snapshot to use GPS.');
    const qs=new URLSearchParams({snapshot:snapshot.id,...params});
    const r=await fetch('/api/gps/'+path+'?'+qs),d=await r.json();if(!r.ok)throw Error(d.error||'GPS unavailable');return d;
  }
  async open(){if(!this.opened)window.rocUISound?.('ui-open');
    if(this.opened)return;this.box.hidden=false;const legend=this.box.querySelector('#gps-legend');if(!this.initialized&&legend&&typeof matchMedia==='function'&&matchMedia('(max-width: 760px)').matches)legend.open=false;this.onOpen();this.recenter(false);this.cursor();this.canvas.focus();
    if(!this.initialized){
      this.initialized=true;
      if(!this.map)try{const r=await fetch('/api/world-regions');if(r.ok)this.map=new RegionMap(await r.json());}catch{}
      this.fit();
    }else this.changed();
  }
  dismissSearch(){
    clearTimeout(this.searchTimer);++this.searchRequest;this.results.replaceChildren();
  }
  handleEscape(e){
    if(!this.opened||e.key!=='Escape')return false;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)this.close();
    return true;
  }
  close(silent=false){if(this.opened&&!silent)window.rocUISound?.('ui-close');this.dismissSearch();this.drag=null;this.touches?.clear();this.pinch=null;
    if(this.box.contains?.(document.activeElement))document.activeElement?.blur?.();
    this.box.hidden=true;
  }
  toggle(){this.opened?this.close():this.open();}
  recenter(refresh=true){const p=this.position();if(p){this.center=[p.x,p.y];this.scale=.12;}if(refresh)this.changed();}
  fit(){
    const chunks=this.snapshot()?.chunks||[];
    let b=this.map?.data.bounds;
    if(!b&&chunks.length){const size=this.snapshot().size;b=[Infinity,Infinity,-Infinity,-Infinity];for(const c of chunks){b[0]=Math.min(b[0],c.x*size);b[1]=Math.min(b[1],c.y*size);b[2]=Math.max(b[2],(c.x+1)*size);b[3]=Math.max(b[3],(c.y+1)*size);}}
    const fit=RegionMap.fit(b,this.canvas.clientWidth,this.canvas.clientHeight,14);
    if(fit){this.center=fit.center;this.scale=fit.scale;}
    this.changed();
  }
  unproject(x,y){return [this.center[0]+(x-this.canvas.clientWidth/2)/this.scale,this.center[1]-(y-this.canvas.clientHeight/2)/this.scale];}
  zoom(factor,anchor=[this.canvas.clientWidth/2,this.canvas.clientHeight/2]){const before=this.unproject(...anchor);const min=RegionMap.fit(this.map?.data.bounds,this.canvas.clientWidth,this.canvas.clientHeight,14)?.scale||.0004;this.scale=Math.max(min,Math.min(3,this.scale*factor));const after=this.unproject(...anchor);this.center=[this.center[0]+before[0]-after[0],this.center[1]+before[1]-after[1]];this.changed();}
  changed(){
    if(!this.opened)return;
    const bnd=this.map?.data.bounds;if(bnd)this.center=[Math.max(bnd[0],Math.min(bnd[2],this.center[0])),Math.max(bnd[1],Math.min(bnd[3],this.center[1]))];
    this.draw();
    const a=this.unproject(0,this.canvas.clientHeight),b=this.unproject(this.canvas.clientWidth,0);
    this.viewport.update(this.snapshot()?.id,[...a,...b],this.scale,Math.max(1,MapViewport.level(this.scale)));
  }
  async search(query){
    const request=++this.searchRequest;this.results.replaceChildren();if(!query.trim())return;
    const q=query.trim().toLowerCase(),favorites=(this.destinations||[]).filter(d=>d.name.toLowerCase().includes(q)||d.area?.toLowerCase().includes(q)),places=[...(this.map?.towns||[]),...(this.map?.centers||[])].filter(p=>p.name.toLowerCase().includes(q)).map(p=>({name:p.label||p.name,point:p.label_at})).slice(0,10);
    let roads=[];try{roads=await this.api('search',{q:query});}catch{}
    if(request!==this.searchRequest)return;
    const seen=new Set();for(const result of [...favorites,...places,...roads]){if(seen.has(result.name)||this.map&&!this.map.contains(...result.point))continue;seen.add(result.name);const b=document.createElement('button');b.textContent=result.name;b.onclick=()=>{this.results.replaceChildren();this.canvas.focus();this.cursor();this.center=[...result.point];this.scale=.10;this.changed();this.navigate(result.point,result.name);};this.results.append(b);}
    if(!seen.size)this.results.textContent='No matching destinations.';
  }
  async navigate(point,name='',reroute=false){
    if(!reroute&&this.opened)window.rocUISound?.('waypoint');
    const p=this.position();if(!p){this.status.textContent='Wait for the player to spawn.';return;}
    if(this.map&&!this.map.contains(...point)){if(!reroute){this.clear(true);this.travelSelectionError='Outside the playable map.';this.draw();}this.status.textContent='Outside the ROC Bottom story region.';return;}
    const mode=p.driving?'drive':'walk';this.requestedMode=mode;this.travelSelectionError='';const request=++this.request;this.routing=request;this.lastRouteStart=[p.x,p.y];if(!reroute){this.arrivalUntil=0;this.pin=[...point];this.target=null;this.route=null;this.hud.hidden=true;this.draw();this.status.textContent=mode==='walk'?'Calculating walking route…':'Calculating driving route…';}
    try{const route=await this.api('route',{start:JSON.stringify([p.x,p.y]),end:JSON.stringify(point),mode});if(request!==this.request)return;this.target=route.destination;this.route=route;this.name=route.approach==='airport-public'?route.destination_name:name||route.destination_name;this.lastReroute=performance.now();this.progress=0;this.guide();this.draw();}
    catch(e){if(request===this.request){this.target=null;this.route=null;this.hud.hidden=true;this.status.textContent='Waypoint marked. '+e.message;this.draw();}}finally{if(this.routing===request){this.routing=null;this.refreshTravel();}}
  }
  fastTravelPoint(){
    if(!this.onFastTravel||!this.pin||!this.route)return null;
    const separate=this.route.fast_travel===false;
    const point=separate?this.route.fast_travel_destination:this.target;
    if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||this.map&&!this.map.contains(...point))return null;
    if(separate&&(this.route.approach==='airport-public'||Math.hypot(point[0]-this.pin[0],point[1]-this.pin[1])>20.000001))return null;
    return {point,name:separate?this.route.fast_travel_name||'Nearby public road':this.name,separate};
  }
  travelEligibility(){
    if(!this.onFastTravel)return 'Fast travel is not available in this mode.';
    const blocked=this.fastTravelUnavailable?.();if(blocked)return blocked;
    if(this.travelSelectionError)return this.travelSelectionError;
    if(!this.pin)return 'Select a waypoint on the map.';
    if(this.routing&&!this.route)return 'Finding a safe road approach…';
    if(!this.route)return 'No mapped route. Try a nearby public street.';
    const arrival=this.fastTravelPoint();
    if(!arrival)return this.route.approach==='airport-public'?'Airport airfield is not a travel destination. Select a public street.':'Select a waypoint closer to a public road.';
    return '';
  }
  refreshTravel(){
    if(!this.travelButton||!this.travelReason)return;
    const reason=this.travelEligibility(),arrival=this.fastTravelPoint();
    this.travelButton.disabled=!!reason;
    this.travelButton.title=reason||'Fast travel to the selected safe public approach';
    this.travelReason.textContent=reason||(arrival?.separate?'Arrive at nearby public road · '+arrival.name:'Ready · '+(arrival?.name||'Selected waypoint'));
  }
  canFastTravel(){return !this.travelEligibility()&&!!this.fastTravelPoint();}
  fastTravel(){
    const arrival=this.fastTravelPoint();if(!this.canFastTravel()||!arrival){this.refreshTravel();return false;}
    const accepted=this.onFastTravel([...arrival.point],arrival.name);
    if(!accepted){this.status.textContent="Fast travel unavailable here. Choose a developed street and try again.";return false;}
    this.clear(true);this.close(true);return true;
  }
  clear(silent=false){if(this.pin&&this.opened&&!silent)window.rocUISound?.('ui-close');++this.request;this.routing=null;this.travelSelectionError='';this.arrivalUntil=0;this.pin=null;this.target=null;this.route=null;this.hud.hidden=true;this.status.textContent='Waypoint cleared. Click to place another.';this.draw();}
  drawRoute(ctx,project){
    if(!this.route?.points.length)return;
    const points=this.route.points.slice(this.progress||0);
    if(!points.length)return;ctx.save();ctx.beginPath();points.forEach((p,i)=>{const q=project(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#30214e';ctx.lineWidth=8;ctx.stroke();ctx.strokeStyle=MAP_COLOR.route;ctx.lineWidth=4;ctx.stroke();ctx.restore();
  }
  drawMap(ctx,w,h,center,scale,roads,full){
    const project=p=>[w/2+(p[0]-center[0])*scale,h/2-(p[1]-center[1])*scale],p=this.position();
    const layer=this.map||new RegionMap({});
    const marks=full?this.mapMarkerLayout(project,w,h,scale,p):[];
    const reserved=full?marks.filter(m=>m.items.some(v=>v.kind==='mission')).map(m=>[m.x-14,m.y-14,m.x+14,m.y+14]):[];
    layer.draw(ctx,w,h,project,scale,{roads,buildings:full?this.viewport.buildings:[],centerLabels:full,townLabels:full,streetLabels:full,labels:full,premium:full,reservedLabels:reserved});
    if(full&&this.subwayStopsVisible&&!this.transitStops)this.subwayOverlay?.(ctx,project,scale);
    this.drawRoute(ctx,project);
    if(full)this.drawDestinations(ctx,project,w,h,scale,marks);
    if(p){
      const [x,y]=project([p.x,p.y]);ctx.save();ctx.translate(x,y);ctx.rotate(-(p.heading||0));ctx.fillStyle='#ff8165';ctx.strokeStyle='#fff0e7';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-6,6);ctx.lineTo(-3,0);ctx.lineTo(-6,-6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
    if(this.pin){
      const [x,y]=project(this.pin);
      ctx.save();ctx.translate(x,y);ctx.fillStyle=this.route?.offset_m>15?'#222835':MAP_COLOR.route;ctx.strokeStyle=this.route?.offset_m>15?MAP_COLOR.route:'#221e39';ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(0,0,full?10:6,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,full?4:2,0,Math.PI*2);ctx.fill();ctx.restore();
      if(this.route?.offset_m>15&&this.target){const [tx,ty]=project(this.target);ctx.save();ctx.translate(tx,ty);ctx.fillStyle=MAP_COLOR.route;ctx.strokeStyle='#221e39';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,full?7:4,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();}
    }
    if(full)RegionMap.chrome(ctx,w,h,scale);
  }
  mapMarkerLayout(project,w,h,scale,p){
    const filter=this.markerFilter||'all',items=(this.destinations||[]).map(d=>({...d,kind:['crescent','mario','pete','greg'].includes(d.id)?'base':['amtrak','fairport-rail'].includes(d.id)?'transit':'place'}));
    if(this.subwayStopsVisible)items.push(...(this.transitStops||[]));
    const q=this.mapContext();if(q?.point)items.unshift({id:'current-objective',name:q.title,point:q.point,kind:'mission'});
    const visible=items.filter(d=>Array.isArray(d.point)&&(!this.map||this.map.contains(...d.point))&&(filter==='all'||d.kind===filter||filter==='transit'&&d.kind==='subway'));
    const groups=[],priority=[];const radius=scale<.055?32:scale<.12?24:0;
    const player=p?project([p.x,p.y]):null,pin=this.pin?project(this.pin):null;
    for(const d of visible){const [x,y]=project(d.point);if(x<12||x>w-12||y<12||y>h-12)continue;
      const protectedMarker=d.kind==='mission';
      // A selected waypoint and player must stay legible. Favorites remain
      // selectable in the sidebar even when their icons coincide at overview.
      if(!protectedMarker&&[player,pin].some(v=>v&&Math.hypot(x-v[0],y-v[1])<17))continue;
      if(protectedMarker){priority.push({x,y,point:d.point,items:[d],hit:14});continue;}
      let group=radius&&groups.find(g=>Math.hypot(x-g.x,y-g.y)<radius);
      if(group){const n=group.items.length;group.x=(group.x*n+x)/(n+1);group.y=(group.y*n+y)/(n+1);group.point=[(group.point[0]*n+d.point[0])/(n+1),(group.point[1]*n+d.point[1])/(n+1)];group.items.push(d);group.hit=15;}
      else groups.push({x,y,point:d.point,items:[d],hit:12});
    }
    return [...groups.filter(g=>!priority.some(a=>Math.hypot(a.x-g.x,a.y-g.y)<18)),...priority];
  }
  drawDestinations(ctx,project,w,h,scale,marks){
    this.markerHit=marks||this.mapMarkerLayout(project,w,h,scale,this.position());ctx.save();ctx.font='600 11px system-ui';ctx.textBaseline='middle';const labels=[];
    for(const m of this.markerHit){const {x,y,items}=m,d=items[0];ctx.save();ctx.translate(x,y);ctx.lineWidth=1.7;ctx.strokeStyle='#101b26';ctx.fillStyle=d.kind==='mission'?'#68d8ee':d.kind==='base'?'#efbd77':d.kind==='subway'?'#eabf73':d.kind==='transit'?'#9cb6df':'#8dcdd6';
      ctx.beginPath();
      if(items.length>1){ctx.fillStyle='#233e50';ctx.strokeStyle='#85c4d4';ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.font='700 11px system-ui';ctx.fillStyle='#e4f5f8';ctx.textAlign='center';ctx.fillText(String(items.length),0,0);ctx.restore();continue;}
      if(d.kind==='mission'){ctx.moveTo(0,-9);ctx.lineTo(9,0);ctx.lineTo(0,9);ctx.lineTo(-9,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#e2f7ff';ctx.lineWidth=1;ctx.strokeRect(-2,-2,4,4);}
      else if(d.kind==='base'){ctx.moveTo(-7,-1);ctx.lineTo(0,-8);ctx.lineTo(7,-1);ctx.lineTo(5,-1);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.lineTo(-5,-1);ctx.closePath();ctx.fill();ctx.stroke();}
      else if(d.kind==='subway'){ctx.arc(0,0,5.5,0,Math.PI*2);ctx.fill();ctx.stroke();}
      else if(d.kind==='transit'){ctx.roundRect(-7,-7,14,14,2);ctx.fill();ctx.stroke();ctx.strokeStyle='#1d3449';ctx.beginPath();ctx.moveTo(-3,-3);ctx.lineTo(3,-3);ctx.moveTo(-3,1);ctx.lineTo(3,1);ctx.moveTo(-3,4);ctx.lineTo(3,4);ctx.stroke();}
      else {ctx.rect(-5,-5,10,10);ctx.fill();ctx.stroke();}
      ctx.restore();
      if(scale>=.095||d.kind==='mission'&&scale>=.045){const width=ctx.measureText(d.name).width+12,b=[x+12,y-9,x+12+width,y+9];if(b[2]>w-4||b[1]<2||b[3]>h-2||labels.some(a=>b[0]<a[2]&&b[2]>a[0]&&b[1]<a[3]&&b[3]>a[1])||this.markerHit.some(v=>v!==m&&v.x>=b[0]-7&&v.x<=b[2]+7&&v.y>=b[1]-7&&v.y<=b[3]+7))continue;labels.push(b);ctx.fillStyle='#142431e8';ctx.fillRect(b[0],b[1],width,18);ctx.fillStyle='#e4f2f6';ctx.fillText(d.name,b[0]+6,y);}
    }ctx.restore();
  }
  draw(){if(!this.opened)return;
    this.refreshTravel();this.syncContext();
    if(this.destinationSelect){const selected=(this.destinations||[]).find(d=>this.pin&&Math.hypot(d.point[0]-this.pin[0],d.point[1]-this.pin[1])<.1);this.destinationSelect.value=selected?.id||'';}
    const subwayKey=this.box.querySelector('.gps-subway-key');if(subwayKey)subwayKey.hidden=!this.subwayStopsVisible;
    if(this.pointer)this.cursor(this.pointer);
    const source=this.box.querySelector('.gps-source');
    if(this.viewport.key)source.textContent=this.viewport.referenceRoads?'Census TIGER 2026 · Routes follow mapped public roads and paths.':'Showing developed streets only.';
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;const d=Math.min(devicePixelRatio||1,2);this.canvas.width=w*d;this.canvas.height=h*d;this.ctx.setTransform(d,0,0,d,0,0);this.drawMap(this.ctx,w,h,this.center,this.scale,this.viewport.roads,true);}
  guide(now=performance.now()){
    const p=this.position(),route=this.route;
    if(!route){if(this.arrivalUntil&&now>=this.arrivalUntil){this.arrivalUntil=0;this.hud.hidden=true;}return;}
    if(!p)return;
    const points=route.points;
    let best=Infinity,idx=0,tail=0;
    for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.y-a[1])*dy)/l)):0,d=Math.hypot(p.x-a[0]-dx*t,p.y-a[1]-dy*t);if(d<best){best=d;idx=i;tail=(1-t)*Math.sqrt(l);}}
    this.progress=idx;let left=tail;for(let i=idx+1;i<points.length-1;i++)left+=Math.hypot(points[i+1][0]-points[i][0],points[i+1][1]-points[i][1]);
    const arrival=Math.hypot(p.x-this.target[0],p.y-this.target[1])<15;
    let turn='';
    for(let i=idx+1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],angle=Math.atan2(c[1]-b[1],c[0]-b[0])-Math.atan2(b[1]-a[1],b[0]-a[0]);const bend=Math.atan2(Math.sin(angle),Math.cos(angle));if(Math.abs(bend)>.60){const metres=Math.hypot(b[0]-p.x,b[1]-p.y);turn=' · '+(bend>0?'Left':'Right')+' in '+window.ROCUnits.distance(metres);break;}}
    const approach=route.approach==='airport-public'?' · public approach, not airfield':route.offset_m>15?' · route ends on mapped path, '+window.ROCUnits.distance(route.offset_m)+' from pin':'';
    const text=arrival?(route.offset_m>15?'Mapped approach reached'+approach:'Destination reached'):this.name+' · '+(route.mode==='walk'?'Walk · ':route.mode==='drive'?'Drive · ':'')+window.ROCUnits.distance(left)+' remaining · ~'+Math.max(1,Math.ceil(left/(p.driving?13.4:2.1)/60))+' min'+turn+approach+(route.start_offset_m>60&&best>60?' · route starts on mapped network':'');
    this.status.textContent=text;this.hud.querySelector('div').textContent=text;this.hud.hidden=false;this.mini.hidden=!this.showMini;
    if(this.showMini){this.miniViewport.update(this.snapshot()?.id,[p.x-420,p.y-340,p.x+420,p.y+340],.25);this.drawMap(this.mini.getContext('2d'),210,170,[p.x,p.y],.25,this.miniViewport.key?this.miniViewport.roads:this.viewport.roads,false);}
    if(arrival){
      // Invalidate any asynchronous reroute for the now-retired waypoint.
      // Keep the confirmation briefly, then return the HUD to free roam.
      ++this.request;this.routing=null;this.target=null;this.route=null;this.pin=null;this.arrivalUntil=now+3000;this.mini.hidden=true;this.draw();return;
    }
    if(!this.routing&&((best>60&&(!this.lastRouteStart||Math.hypot(p.x-this.lastRouteStart[0],p.y-this.lastRouteStart[1])>30))||route.mode&&route.mode!==(p.driving?'drive':'walk'))&&performance.now()-this.lastReroute>3500){this.lastReroute=performance.now();this.navigate(this.pin||this.target,this.name,true);}
  }
  tick(input,now,dt){
    if(input?.pressed('global','map')&&!(this.padMapDeferred&&input.settings.bindings.global.map==='b4'))this.toggle();
    if(this.opened&&input){
      if(input.pressed('menu','back'))this.close();
      else if(input.pressed('menu','confirm')){this.cursor();this.togglePin(this.center);}
      else if(input.edge('b2'))this.clear();
      else if(input.edge('b3'))this.fastTravel();
      else if(input.pressed('menu','up')){this.fit();this.cursor();}
      else if(input.pressed('menu','down')){this.recenter();this.cursor();}
      else if(input.pressed('menu','left')||input.pressed('menu','right')){const kinds=['all','mission','transit','base','place'],i=kinds.indexOf(this.markerFilter||'all');this.setMarkerFilter(kinds[(i+(input.pressed('menu','right')?1:4))%5]);}
      else if(input.edge('b10'))this.subwayLayerButton?.click();
      else if(input.edge('b11'))this.railLayerButton?.click();
      const x=(input.current.a1||0)-(input.current.a0||0),y=(input.current.a2||0)-(input.current.a3||0),z=(input.current.a6||0)-(input.current.a7||0);
      if(x||y||z)this.cursor();
      if(x||y){this.center=[this.center[0]+x*dt*230/this.scale,this.center[1]+y*dt*230/this.scale];this.changed();}
      if(z)this.zoom(Math.exp(z*dt*1.6));
    }
    if(now-this.lastTick>700){this.lastTick=now;this.guide(now);if(this.opened)this.refreshTravel();}
    return this.opened;
  }
}
if(typeof window!=='undefined')window.GPS=GPS;
