'use strict';
class GPS {
  constructor(position, snapshot, onOpen=()=>{}, showMini=false,onFastTravel=null,fastTravelUnavailable=null){
    this.onFastTravel=onFastTravel;this.fastTravelUnavailable=fastTravelUnavailable;this.position=position;this.snapshot=snapshot;this.onOpen=onOpen;this.map=null;this.viewport=new MapViewport(()=>this.draw(),e=>{if(!this.target)this.status.textContent=e.message;});this.route=null;this.target=null;this.center=[0,0];this.scale=.01;this.lastTick=0;this.lastReroute=0;this.arrivalUntil=0;this.request=0;this.roadRequest=0;this.searchRequest=0;this.initialized=false;this.destinations=[];this.subwayStopsVisible=false;try{RegionMap.railVisible=localStorage.getItem('roc-map-rail-visible')==='true';}catch{RegionMap.railVisible=false;}
    this.box=document.createElement('section');this.box.id='gps-map';this.box.hidden=true;
    this.box.innerHTML=`
      <header>
        <h2><span class="gps-eyebrow">ROC BOTTOM · ROCHESTER</span>World Map</h2>
        <div class="gps-find">
          <input id="gps-search" type="search" placeholder="Search town or street" aria-label="Search destinations" autocomplete="off">
          <div id="gps-results"></div>
        </div>
        <div class="gps-actions">
          <button id="gps-center">My location</button><button id="gps-fit">Overview</button>
          <button id="gps-minus" aria-label="Zoom out">−</button><button id="gps-plus" aria-label="Zoom in">+</button>
        </div>
        <button id="gps-close" aria-label="Close map">Close</button>
      </header>
      <div class="gps-main">
        <canvas id="gps-canvas" tabindex="0" aria-label="Road map. Drag to pan, scroll to zoom. Click or press Enter to toggle a waypoint."></canvas>
        <div id="gps-reticle" aria-hidden="true"></div>
        <details id="gps-legend"><summary>Legend</summary>
          <div><span><i></i>Highway</span><span><i></i>Main road</span><span><i></i>Local street</span>
          <span><i></i>Route</span><span class="gps-boundary"><i></i>Region edge</span><span class="gps-village"><i></i>Village</span>
          <span class="gps-rails" hidden><i></i>Railroad</span><span class="gps-passenger" hidden><i></i>Passenger train</span>
          <span class="gps-freight" hidden><i></i>Freight train</span></div>
          <span class="gps-destination-key"><i></i>Fast travel destination</span><span class="gps-subway-key" hidden><i></i>Heritage subway stop</span><small class="gps-source">Census TIGER 2026 · Routes follow mapped public roads and paths.</small>
        </details>
      </div>
      <div class="gps-bar"><span id="gps-status" role="status">Click to place a waypoint. Click the pin to clear it.</span>
        <div class="gps-travel-action"><select id="gps-destinations" aria-label="Choose a fast travel destination"><option value="">Favorite places…</option></select><div class="gps-filter-buttons"><button id="gps-rail-layer" aria-pressed="false" title="Show or hide train lines and train markers">Show train lines</button><button id="gps-subway-layer" aria-pressed="false" title="Show or hide heritage station markers">Subway stops</button></div><span id="gps-travel-reason" role="status">Select a waypoint on the map.</span><button id="gps-travel" disabled aria-describedby="gps-travel-reason">Fast Travel <kbd>△ / Y</kbd></button></div>
        <span class="gps-help">Drag to pan · Scroll to zoom</span>
      </div>`;
    document.body.append(this.box);
    this.hud=document.createElement('div');this.hud.id='gps-hud';this.hud.hidden=true;
    this.hud.innerHTML='<div id="gps-guidance"></div><canvas id="gps-mini" width="210" height="170" hidden aria-label="GPS route minimap"></canvas>';
    document.body.append(this.hud);this.mini=this.hud.querySelector('canvas');this.showMini=showMini;this.miniViewport=new MapViewport(()=>{});
    const el=id=>document.getElementById(id);
    this.canvas=el('gps-canvas');this.ctx=this.canvas.getContext('2d');this.status=el('gps-status');this.results=el('gps-results');
    this.travelButton=el('gps-travel');this.travelReason=el('gps-travel-reason');this.destinationSelect=el('gps-destinations');this.subwayLayerButton=el('gps-subway-layer');this.railLayerButton=el('gps-rail-layer');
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
      if(!e.isPrimary||e.button!==0)return;
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,center:[...this.center],moved:false};
      this.canvas.setPointerCapture(e.pointerId);
      this.cursor(local(e));
    });
    this.canvas.addEventListener('pointermove',e=>{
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
      if(this.drag?.id!==e.pointerId)return;
      const click=!this.drag.moved&&Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)<=5;
      this.drag=null;
      this.cursor(local(e));
      if(click)this.togglePin(this.unproject(...this.pointer));
    });
    this.canvas.addEventListener('lostpointercapture',()=>{this.drag=null;});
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
    else {const d=this.destinationAt(point);if(d)this.selectDestination(d);else this.navigate(point);}
  }
  syncRailLayer(){const visible=RegionMap.railVisible===true;this.railLayerButton.setAttribute('aria-pressed',String(visible));this.railLayerButton.textContent=visible?'Hide train lines':'Show train lines';for(const key of this.box.querySelectorAll('.gps-rails,.gps-passenger,.gps-freight'))key.hidden=!visible;}
  get opened(){return !this.box.hidden}
  async api(path,params={}){
    const snapshot=this.snapshot();if(!snapshot?.id)throw Error('Build a world snapshot to use GPS.');
    const qs=new URLSearchParams({snapshot:snapshot.id,...params});
    const r=await fetch('/api/gps/'+path+'?'+qs),d=await r.json();if(!r.ok)throw Error(d.error||'GPS unavailable');return d;
  }
  async open(){if(!this.opened)window.rocUISound?.('ui-open');
    if(this.opened)return;this.box.hidden=false;this.onOpen();this.recenter(false);this.cursor();this.canvas.focus();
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
  close(silent=false){if(this.opened&&!silent)window.rocUISound?.('ui-close');this.dismissSearch();this.drag=null;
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
    this.viewport.update(this.snapshot()?.id,[...a,...b],this.scale);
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
    layer.draw(ctx,w,h,project,scale,{roads,buildings:full?this.viewport.buildings:[],centerLabels:full,townLabels:full,streetLabels:full,labels:full});
    if(full&&this.subwayStopsVisible)this.subwayOverlay?.(ctx,project,scale);
    if(full)this.drawDestinations(ctx,project,w,h,scale);
    this.drawRoute(ctx,project);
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
  drawDestinations(ctx,project,w,h,scale){
    ctx.save();ctx.font='600 11px system-ui';ctx.textBaseline='middle';const labels=[];
    for(const d of this.destinations||[]){if(this.map&&!this.map.contains(...d.point))continue;const [x,y]=project(d.point);if(x<-10||y<-10||x>w+10||y>h+10)continue;
      ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y);ctx.closePath();ctx.fillStyle='#65d2c2';ctx.strokeStyle='#102930';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.fillStyle='#f0ffff';ctx.fillRect(x-1.5,y-1.5,3,3);
      if(scale>=.035){const width=ctx.measureText(d.name).width+12,b=[x+10,y-9,x+10+width,y+9];if(b[2]>w-4||b[1]<2||b[3]>h-2||labels.some(a=>b[0]<a[2]&&b[2]>a[0]&&b[1]<a[3]&&b[3]>a[1]))continue;labels.push(b);ctx.fillStyle='#142936ee';ctx.fillRect(b[0],b[1],width,18);ctx.fillStyle='#d9fff7';ctx.fillText(d.name,b[0]+6,y);}
    }ctx.restore();
  }
  draw(){if(!this.opened)return;
    this.refreshTravel();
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
