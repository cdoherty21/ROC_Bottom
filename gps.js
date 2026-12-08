'use strict';
class GPS {
  constructor(position, snapshot, onOpen=()=>{}, showMini=false){
    this.position=position;this.snapshot=snapshot;this.onOpen=onOpen;this.map=null;this.roads=[];this.route=null;this.target=null;this.center=[0,0];this.scale=.01;this.lastTick=0;this.lastReroute=0;this.request=0;this.roadRequest=0;this.searchRequest=0;this.initialized=false;
    this.box=document.createElement('section');this.box.id='gps-map';this.box.hidden=true;
    this.box.innerHTML='<header><h2>WORLD MAP / GPS</h2><button id="gps-close">Close · M / Circle</button></header><div class="gps-main"><canvas id="gps-canvas" aria-label="Interactive road map"></canvas><div id="gps-legend">White towns · Gold villages/cities · Blue water · Purple GPS route<br>Drag to pan · Scroll to zoom · Click to navigate</div></div><aside><h3>Destination</h3><input id="gps-search" placeholder="Search town or street" aria-label="Search destinations"><div id="gps-results"></div><p id="gps-status" role="status">Select a road or search for a destination.</p><div class="gps-actions"><button id="gps-center">My location</button><button id="gps-fit">Overview</button><button id="gps-plus">Zoom +</button><button id="gps-minus">Zoom −</button><button id="gps-target">Route to center</button><button id="gps-clear">Clear route</button></div><small>Controller: left stick pans, right stick up/down zooms, Cross sets waypoint, Square clears, Circle closes. Destinations must be near the saved road network.</small></aside>';
    document.body.append(this.box);
    this.hud=document.createElement('div');this.hud.id='gps-hud';this.hud.hidden=true;
    this.hud.innerHTML='<div id="gps-guidance"></div><canvas id="gps-mini" width="210" height="170" hidden aria-label="GPS route minimap"></canvas>';
    document.body.append(this.hud);this.mini=this.hud.querySelector('canvas');this.showMini=showMini;
    const el=id=>document.getElementById(id);
    this.canvas=el('gps-canvas');this.ctx=this.canvas.getContext('2d');this.status=el('gps-status');this.results=el('gps-results');
    el('gps-close').onclick=()=>this.close();el('gps-clear').onclick=()=>this.clear();el('gps-center').onclick=()=>this.recenter();el('gps-fit').onclick=()=>this.fit();el('gps-plus').onclick=()=>this.zoom(1.5);el('gps-minus').onclick=()=>this.zoom(1/1.5);el('gps-target').onclick=()=>this.navigate(this.center);
    el('gps-search').oninput=e=>{clearTimeout(this.searchTimer);const query=e.target.value;++this.searchRequest;this.searchTimer=setTimeout(()=>this.search(query),250);};
    this.canvas.addEventListener('pointerdown',e=>{this.drag={x:e.clientX,y:e.clientY,center:[...this.center],moved:false};this.canvas.setPointerCapture(e.pointerId);});
    this.canvas.addEventListener('pointermove',e=>{if(!this.drag)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;this.drag.moved||=Math.hypot(dx,dy)>4;if(this.drag.moved){this.center=[this.drag.center[0]-dx/this.scale,this.drag.center[1]+dy/this.scale];this.changed();}});
    this.canvas.addEventListener('pointerup',e=>{if(this.drag&&!this.drag.moved){const r=this.canvas.getBoundingClientRect();this.navigate(this.unproject(e.clientX-r.left,e.clientY-r.top));}this.drag=null;});
    this.canvas.addEventListener('pointercancel',()=>this.drag=null);
    this.box.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const delta={ArrowLeft:[-90,0],ArrowRight:[90,0],ArrowUp:[0,90],ArrowDown:[0,-90]}[e.key];if(delta){e.preventDefault();this.center=[this.center[0]+delta[0]/this.scale,this.center[1]+delta[1]/this.scale];this.changed();}else if(e.key==='+'||e.key==='='){e.preventDefault();this.zoom(1.5);}else if(e.key==='-'){e.preventDefault();this.zoom(1/1.5);}});
    this.canvas.addEventListener('wheel',e=>{e.preventDefault();const r=this.canvas.getBoundingClientRect();this.zoom(Math.exp(-e.deltaY*.001),[e.clientX-r.left,e.clientY-r.top]);},{passive:false});
    new ResizeObserver(()=>{if(this.opened)this.changed();}).observe(this.canvas);
  }
  get opened(){return !this.box.hidden}
  async api(path,params={}){
    const snapshot=this.snapshot();if(!snapshot?.id)throw Error('Build a world snapshot to use GPS.');
    const qs=new URLSearchParams({snapshot:snapshot.id,...params});
    const r=await fetch('/api/gps/'+path+'?'+qs),d=await r.json();if(!r.ok)throw Error(d.error||'GPS unavailable');return d;
  }
  async open(){
    if(this.opened)return;this.box.hidden=false;this.onOpen();this.recenter(false);document.getElementById('gps-close').focus();
    if(!this.initialized){
      this.initialized=true;
      if(!this.map)try{const r=await fetch('/api/world-regions');if(r.ok)this.map=new RegionMap(await r.json());}catch{}
      this.fit();
    }else this.changed();
  }
  close(){this.box.hidden=true;}
  toggle(){this.opened?this.close():this.open();}
  recenter(refresh=true){const p=this.position();if(p){this.center=[p.x,p.y];this.scale=.12;}if(refresh)this.changed();}
  fit(){
    const chunks=this.snapshot()?.chunks||[];
    let b=this.map?.data.bounds;
    if(!b&&chunks.length){const size=this.snapshot().size;b=[Infinity,Infinity,-Infinity,-Infinity];for(const c of chunks){b[0]=Math.min(b[0],c.x*size);b[1]=Math.min(b[1],c.y*size);b[2]=Math.max(b[2],(c.x+1)*size);b[3]=Math.max(b[3],(c.y+1)*size);}}
    if(b&&this.canvas.clientWidth>35&&this.canvas.clientHeight>35){this.center=[(b[0]+b[2])/2,(b[1]+b[3])/2];this.scale=Math.min((this.canvas.clientWidth-35)/Math.max(1,b[2]-b[0]),(this.canvas.clientHeight-35)/Math.max(1,b[3]-b[1]));}
    this.changed();
  }
  unproject(x,y){return [this.center[0]+(x-this.canvas.clientWidth/2)/this.scale,this.center[1]-(y-this.canvas.clientHeight/2)/this.scale];}
  zoom(factor,anchor=[this.canvas.clientWidth/2,this.canvas.clientHeight/2]){const before=this.unproject(...anchor);this.scale=Math.max(.0004,Math.min(3,this.scale*factor));const after=this.unproject(...anchor);this.center=[this.center[0]+before[0]-after[0],this.center[1]+before[1]-after[1]];this.changed();}
  changed(){this.draw();clearTimeout(this.roadTimer);const request=++this.roadRequest;this.roadTimer=setTimeout(async()=>{if(!this.opened)return;const a=this.unproject(0,this.canvas.clientHeight),b=this.unproject(this.canvas.clientWidth,0);try{const roads=await this.api('roads',{bounds:JSON.stringify([...a,...b]),major:this.scale<.08?'1':'0'});if(request===this.roadRequest){this.roads=roads;this.draw();}}catch(e){if(request===this.roadRequest&&!this.target)this.status.textContent=e.message;}},180);}
  async search(query){
    const request=++this.searchRequest;this.results.replaceChildren();if(!query.trim())return;
    const q=query.trim().toLowerCase(),places=[...(this.map?.towns||[]),...(this.map?.centers||[])].filter(p=>p.name.toLowerCase().includes(q)).map(p=>({name:p.label||p.name,point:p.label_at})).slice(0,10);
    let roads=[];try{roads=await this.api('search',{q:query});}catch{}
    if(request!==this.searchRequest)return;
    const seen=new Set();for(const result of [...places,...roads]){if(seen.has(result.name))continue;seen.add(result.name);const b=document.createElement('button');b.textContent=result.name;b.onclick=()=>{this.center=[...result.point];this.scale=.10;this.changed();this.navigate(result.point,result.name);};this.results.append(b);}
    if(!seen.size)this.results.textContent='No matching destinations.';
  }
  async navigate(point,name='',reroute=false){
    const p=this.position();if(!p){this.status.textContent='Wait for the player to spawn.';return;}
    const request=++this.request;if(!reroute){this.target=null;this.route=null;this.hud.hidden=true;this.status.textContent='Calculating road route…';}
    try{const route=await this.api('route',{start:JSON.stringify([p.x,p.y]),end:JSON.stringify(point)});if(request!==this.request)return;this.target=route.destination;this.route=route;this.name=name||route.destination_name;this.lastReroute=performance.now();this.progress=0;this.guide();this.draw();}
    catch(e){if(request===this.request){if(!reroute){this.target=null;this.route=null;this.hud.hidden=true;}this.status.textContent=e.message;this.draw();}}
  }
  clear(){++this.request;this.target=null;this.route=null;this.hud.hidden=true;this.status.textContent='Route cleared.';this.draw();}
  drawRoute(ctx,project){
    if(!this.route?.points.length)return;
    const points=this.route.points.slice(this.progress||0);
    if(!points.length)return;ctx.save();ctx.beginPath();points.forEach((p,i)=>{const q=project(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#743fe4';ctx.lineWidth=4;ctx.stroke();const end=project(this.target);ctx.fillStyle='#743fe4';ctx.beginPath();ctx.arc(...end,7,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  drawMap(ctx,w,h,center,scale,roads,full){
    const project=p=>[w/2+(p[0]-center[0])*scale,h/2-(p[1]-center[1])*scale],p=this.position();
    if(this.map)this.map.draw(ctx,w,h,project,scale,{roads,player:p,centerLabels:full,countyLabels:full,townLabels:full});
    else{ctx.fillStyle='#f4e3bd';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#9b8f7a';ctx.lineWidth=1;for(const r of roads){ctx.beginPath();r.points.forEach((v,i)=>i?ctx.lineTo(...project(v)):ctx.moveTo(...project(v)));ctx.stroke();}}
    this.drawRoute(ctx,project);
    if(full&&scale>.12){ctx.font='11px system-ui';ctx.fillStyle='#3d3d3d';ctx.textAlign='center';const seen=new Set();for(const r of roads){if(!r.name||seen.has(r.name))continue;const [a,b]=r.points;if(Math.hypot(a[0]-b[0],a[1]-b[1])*scale<30)continue;const q=project([(a[0]+b[0])/2,(a[1]+b[1])/2]);if(q[0]<0||q[0]>w||q[1]<0||q[1]>h)continue;seen.add(r.name);ctx.fillText(r.name,...q);if(seen.size>80)break;}}
    if(p){const q=project([p.x,p.y]);ctx.fillStyle='#d6332b';ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(...q,5,0,Math.PI*2);ctx.fill();ctx.stroke();}
    if(full){ctx.strokeStyle='#222';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(w/2-9,h/2);ctx.lineTo(w/2+9,h/2);ctx.moveTo(w/2,h/2-9);ctx.lineTo(w/2,h/2+9);ctx.stroke();}
  }
  draw(){if(!this.opened)return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;const d=Math.min(devicePixelRatio||1,2);this.canvas.width=w*d;this.canvas.height=h*d;this.ctx.setTransform(d,0,0,d,0,0);this.drawMap(this.ctx,w,h,this.center,this.scale,this.roads,true);}
  guide(){
    const p=this.position(),route=this.route;if(!p||!route)return;
    const points=route.points;
    let best=Infinity,idx=0,tail=0;
    for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.y-a[1])*dy)/l)):0,d=Math.hypot(p.x-a[0]-dx*t,p.y-a[1]-dy*t);if(d<best){best=d;idx=i;tail=(1-t)*Math.sqrt(l);}}
    this.progress=idx;let left=tail;for(let i=idx+1;i<points.length-1;i++)left+=Math.hypot(points[i+1][0]-points[i][0],points[i+1][1]-points[i][1]);
    const arrival=Math.hypot(p.x-this.target[0],p.y-this.target[1])<15;
    let turn='';
    for(let i=idx+1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],angle=Math.atan2(c[1]-b[1],c[0]-b[0])-Math.atan2(b[1]-a[1],b[0]-a[0]);const bend=Math.atan2(Math.sin(angle),Math.cos(angle));if(Math.abs(bend)>.60){const meters=Math.round(Math.hypot(b[0]-p.x,b[1]-p.y));turn=' · '+(bend>0?'Left':'Right')+' in '+meters+' m';break;}}
    const text=arrival?'Destination reached':this.name+' · '+(left>=1000?(left/1000).toFixed(1)+' km':Math.round(left)+' m')+' remaining · ~'+Math.max(1,Math.ceil(left/(p.driving?13.4:2.1)/60))+' min'+turn;
    this.status.textContent=text;this.hud.querySelector('div').textContent=text;this.hud.hidden=false;this.mini.hidden=!this.showMini;
    if(this.showMini)this.drawMap(this.mini.getContext('2d'),210,170,[p.x,p.y],.25,[],false);
    if(arrival){this.target=null;this.route=null;return;}
    if(best>60&&performance.now()-this.lastReroute>3500){this.lastReroute=performance.now();this.navigate(this.target,this.name,true);}
  }
  tick(input,now,dt){
    if(input?.pressed('global','map')&&!(this.padMapDeferred&&input.settings.bindings.global.map==='b4'))this.toggle();
    if(this.opened&&input){
      if(input.pressed('menu','back'))this.close();
      else if(input.pressed('menu','confirm'))this.navigate(this.center);
      else if(input.edge('b2'))this.clear();
      const x=(input.current.a1||0)-(input.current.a0||0),y=(input.current.a2||0)-(input.current.a3||0),z=(input.current.a6||0)-(input.current.a7||0);
      if(x||y){this.center=[this.center[0]+x*dt*230/this.scale,this.center[1]+y*dt*230/this.scale];this.changed();}
      if(z)this.zoom(Math.exp(z*dt*1.6));
    }
    if(now-this.lastTick>700){this.lastTick=now;this.guide();}
    return this.opened;
  }
}
if(typeof window!=='undefined')window.GPS=GPS;
