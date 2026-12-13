'use strict';
(() => {
  const canvas=document.getElementById('review-map'),ctx=canvas.getContext('2d');
  const tip=document.getElementById('tip'),error=document.getElementById('viewer-error');
  const help='Click a mapped spot to visit';
  const cacheKey='roc.studio.viewer.v1';
  let map=new RegionMap({}),snapshot=null,coverage=new Set(),center=[0,0],scale=.01,w=0,h=0,drag=null,hover=null,launching=false;
  const viewport=new MapViewport(draw,e=>{tip.textContent='Road detail could not load. Pan or zoom to retry.';});
  const project=([x,y])=>[w/2+(x-center[0])*scale,h/2-(y-center[1])*scale];
  const point=(x,y)=>[center[0]+(x-w/2)/scale,center[1]-(y-h/2)/scale];
  const cursor=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
  const covered=([x,y])=>snapshot&&coverage.has(Math.floor(x/snapshot.size)+':'+Math.floor(y/snapshot.size));
  function draw(){
    if(!w||!h)return;
    map.draw(ctx,w,h,project,scale,{roads:viewport.roads,buildings:viewport.buildings,centerLabels:true,townLabels:true,streetLabels:true});
    RegionMap.chrome(ctx,w,h,scale);
    if(hover||document.activeElement===canvas){
      const [x,y]=hover||[w/2,h/2];
      ctx.save();ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.strokeStyle=covered(point(x,y))?'#c9ee87':'#adbec3';ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
    }
  }
  function refresh(){
    draw();
    if(snapshot){const a=point(0,h),b=point(w,0);viewport.update(snapshot.id,[...a,...b],scale);}
  }
  function resize(){
    const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
    w=b.width;h=b.height;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);refresh();
  }
  function placeText(p){
    if(!snapshot)return;
    if(!covered(p)){tip.textContent='No built map data at this spot';return;}
    const l=map.locate(...p),place=l.center||l.town;
    tip.textContent=place?'Visit '+RegionMap.title(place):help;
  }
  function visit(p){
    if(launching||!snapshot)return;
    if(!covered(p)){placeText(p);return;}
    launching=true;tip.textContent='Opening the latest build here…';
    try{sessionStorage.setItem(cacheKey,JSON.stringify({snapshot:snapshot.id,center,scale}));}catch{}
    location.assign('/play/latest?start=0&review='+encodeURIComponent(p.map(n=>n.toFixed(3)).join(',')));
  }
  function zoom(factor,at=[w/2,h/2]){
    const a=point(...at);
    scale=Math.max(.0005,Math.min(3,scale*factor));
    const b=point(...at);center=[center[0]+a[0]-b[0],center[1]+a[1]-b[1]];
    refresh();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,at:cursor(e),center:[...center],moved:false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!e.isPrimary)return;
    const at=cursor(e);hover=at;
    if(drag){
      const dx=at[0]-drag.at[0],dy=at[1]-drag.at[1];
      drag.moved ||= Math.hypot(dx,dy)>5;
      if(drag.moved){center=[drag.center[0]-dx/scale,drag.center[1]+dy/scale];refresh();return;}
    }
    placeText(point(...at));draw();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const moved=drag.moved;drag=null;
    if(!moved)visit(point(...cursor(e)));
  });
  canvas.addEventListener('pointercancel',()=>{drag=null;});
  canvas.addEventListener('pointerleave',()=>{hover=null;if(snapshot&&!launching)tip.textContent=help;draw();});
  canvas.addEventListener('focus',draw);canvas.addEventListener('blur',draw);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001),cursor(e));},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();visit(center);return;}
    if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();zoom(e.key==='-'?1/1.45:1.45);return;}
    const n={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    if(n){e.preventDefault();center=[center[0]+n[0]*80/scale,center[1]+n[1]*80/scale];hover=null;placeText(center);refresh();}
  });
  addEventListener('pageshow',()=>{launching=false;if(snapshot)tip.textContent=help;});
  new ResizeObserver(resize).observe(canvas);resize();
  const json=async path=>{const r=await fetch(path),d=await r.json();if(!r.ok)throw Error(d.error||'Map unavailable');return d;};
  const regionsReady=json('/api/world-regions').catch(()=>null);
  json('/api/studio/viewer').then(async data=>{
    snapshot=data;
    coverage=new Set(data.chunks.map(c=>c.join(':')));
    if(!coverage.size){error.textContent='No local world has been built yet. Ask your coding agent to build a world, then reload this page.';error.hidden=false;tip.hidden=true;draw();return;}
    const start=document.getElementById('liberty-pole');
    if(data.libertyPole && covered(data.libertyPole)){
      start.disabled=false;
      start.onclick=()=>visit(data.libertyPole);
    }else start.title='Liberty Pole is outside the current local build.';
    const regions=await regionsReady;
    if(regions)map=new RegionMap(regions);
    const fit=RegionMap.fit(regions?.bounds||data.bounds,w,h,18);
    if(fit){center=fit.center;scale=fit.scale;}
    try{
      const old=JSON.parse(sessionStorage.getItem(cacheKey));
      if(old?.snapshot===data.id&&Array.isArray(old.center)&&old.center.length===2&&old.center.every(Number.isFinite)&&old.scale>=.0005&&old.scale<=3){
        center=old.center;scale=old.scale;
      }
    }catch{}
    tip.textContent=help;refresh();
  }).catch(e=>{error.textContent=e.message;error.hidden=false;tip.hidden=true;});
})();
