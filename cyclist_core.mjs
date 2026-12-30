// Bounded ambient bicycles using public OSM-tagged cycling corridors, not
// inferred bike lanes or unrestricted sidewalks. Positions are metres.
const deny=v=>['no','private','customers','permit','dismount'].includes(v);
const oneway=v=>['yes','1','true','-1'].includes(v);
const num=(v,d,max)=>Number(v)>0&&Number(v)<=max?Number(v):d;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.015;
function roadWidth(t,p){
  if(t.service==='driveway'||t.service==='parking_aisle')return num(t.width,3,20);
  const m=p[Math.floor(p.length/2)],core=['secondary','tertiary'].includes(t.highway)&&!num(t.lanes,0,10)&&!oneway(t.oneway)&&Math.hypot(m[0]+692.5,m[1]-499.5)<900;
  return num(t.width,core?10:num(t.lanes,2,10)*3.3,20);
}
function offsetPoints(points,off){
  return points.map((p,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    return [p[0]+dy/l*off,p[1]-dx/l*off];
  });
}
function route(id,points,kind,reverse=false){
  if(reverse)points=points.slice().reverse();
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  const len=lengths.at(-1);if(len<3)return null;
  return {id,kind,points,lengths,len,reverse};
}
export function bikeRoutes(features) {
  const out=[],seen=new Set();
  for(const f of features){
    if(f.kind!=='road'||seen.has(f.id)||!f.points?.length||f.points.length<2)continue;
    seen.add(f.id);
    const t=f.tags||{},hw=t.highway,p=f.points.filter((q,i)=>!i||!same(q,f.points[i-1]));
    if(p.length<2||deny(t.access)||deny(t.bicycle)||t.indoor==='yes'||t.area==='yes'||Number(t.layer)||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||t.cycleway==='crossing'||t.footway==='crossing')continue;
    const dedicated=hw==='cycleway'||['path','footway','pedestrian'].includes(hw)&&['yes','designated','permissive'].includes(t.bicycle);
    const reverseOnly=t['oneway:bicycle']==='-1'||t.oneway==='-1'&&t['oneway:bicycle']!=='no';
    const one=t['oneway:bicycle']==='no'?false:oneway(t['oneway:bicycle'])||oneway(t.oneway);
    const add=(pts,kind,key,rev)=>{const r=route(f.id+':'+key,pts,kind,rev);if(r){r.name=t.name||'';out.push(r);}};
    if(dedicated){
      // Offset opposite directions on wider paths. Keep narrow trails centered.
      const half=num(t.width,2,20)/2,off=half>1?.35:0;
      if(!reverseOnly)add(offsetPoints(p,off),'path','f',false);
      if(!one||reverseOnly)add(offsetPoints(p,-off),'path','r',true);
      continue;
    }
    if(!['primary','secondary','tertiary','residential','unclassified','living_street','service'].includes(hw))continue;
    if(['driveway','parking_aisle','alley'].includes(t.service))continue;
    const half=roadWidth(t,p)/2;
    for(const [side,sign] of [['right',1],['left',-1]]){
      const value=t['cycleway:'+side]||t['cycleway:both']||t.cycleway;
      const explicit=t['cycleway:'+side]||t['cycleway:both'];
      const lane=value==='lane',shared=value==='shared_lane'||t.bicycle==='designated'&&['residential','living_street','unclassified'].includes(hw);
      if(!lane&&!shared||half<2.5)continue;
      // Generic one-way lane matches renderer: right-side paint, not an invented opposite lane.
      if(oneway(t.oneway)&&side==='left'&&!explicit)continue;
      const sideWay=t['cycleway:'+side+':oneway'];
      const rev=sideWay==='-1'||sideWay!=='yes'&&(reverseOnly||!one&&side==='left');
      if(one&&reverseOnly&&!rev)continue;
      add(offsetPoints(p,sign*(half-(lane?1:1.25))),lane?'lane':'road',side,rev);
    }
  }
  return out;
}
export function bikeAt(r,s){
  s=clamp(s,0,r.len);let i=1;
  while(i<r.lengths.length-1&&r.lengths[i]<s)i++;
  const a=r.points[i-1],b=r.points[i],d=r.lengths[i]-r.lengths[i-1]||1,u=(s-r.lengths[i-1])/d;
  return {x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,heading:Math.atan2(b[1]-a[1],b[0]-a[0])};
}
export function bikeDemand(cap,hour,rain,snow,network){
  if(!cap||snow||network<1||hour>=23||hour<6)return 0;
  return Math.min(cap,Math.max(0,Math.round(cap*(hour>=20||hour<7?.28:hour>=7&&hour<10||hour>=16&&hour<19?1:.7)*(rain?.4:1))));
}
export class BikeTraffic {
  constructor({seed=7362}={}){this.seed=seed;this.routes=[];this.actors=[];this.t=0;this.serial=0;this.next=0;this.target=0;this.cache=null;}
  rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  setRoutes(routes){
    this.routes=routes;this.cache=null;const ids=new Map(routes.map(r=>[r.id,r])),starts=new Map();
    for(const r of routes){const p=bikeAt(r,0),k=Math.floor(p.x/5)+':'+Math.floor(p.y/5);if(!starts.has(k))starts.set(k,[]);starts.get(k).push({r,p});}
    for(const r of routes){
      const end=bikeAt(r,r.len),gx=Math.floor(end.x/5),gy=Math.floor(end.y/5),links=[];
      for(let x=gx-1;x<=gx+1;x++)for(let y=gy-1;y<=gy+1;y++)for(const o of starts.get(x+':'+y)||[]){
        if(o.r===r||o.r.kind!==r.kind)continue;
        const turn=Math.abs(Math.atan2(Math.sin(o.p.heading-end.heading),Math.cos(o.p.heading-end.heading))),d=dist(o.p,end);
        // Only a clearly same-name/same-direction marked lane can bridge a
        // small width taper; every metre still needs actual pavement and clearance.
        const taper=r.kind==='lane'&&r.name&&r.name===o.r.name&&turn<.28;
        if(d>(taper?4:1.5)||turn>1.2&&r.kind!=='path')continue;
        links.push({...o,cost:d+turn*2});
      }
      r.links=links.sort((a,b)=>a.cost-b.cost).slice(0,4);
    }
    for(const b of this.actors){const r=ids.get(b.r.id);if(r&&Math.abs(r.len-b.r.len)<.05)b.r=r;else b.orphan=true;if(b.link){b.link=ids.get(b.link.id)||null;}}
  }
  linkAllowed(from,o,r,ctx,b){
    const d=dist(from,o.p),n=Math.max(1,Math.ceil(d/.25));
    for(let i=1;i<=n;i++){const u=i/n;if(!this.clear({x:from.x+(o.p.x-from.x)*u,y:from.y+(o.p.y-from.y)*u},r,ctx,b))return false;}
    return true;
  }
  clear(p,r,ctx,self=null){
    if(!ctx.allowed(p.x,p.y,r.kind)||!ctx.clear(p.x,p.y))return false;
    return !this.actors.some(b=>b!==self&&dist(b,p)<1.5);
  }
  slots(P){
    if(this.cache&&dist(P,this.cache)<24)return this.cache.slots;
    const slots=[];
    for(const r of this.routes)if(r.len>=18)for(let s=5;s<r.len-5;s+=8){
      const p=bikeAt(r,s),d=dist(p,P);if(d>18&&d<100)slots.push({r,s,p,d});
    }
    // Sampling bounded to nearby actual route geometry; no extra unfiltered actor pools.
    this.cache={...P,slots:slots.sort((a,b)=>a.d-b.d).slice(0,400)};return this.cache.slots;
  }
  spawn(ctx){
    const P=ctx.player,slots=this.slots(P),V=ctx.viewer||{x:0,y:0},rank=[];
    for(const o of slots){
      const d=dist(o.p,P);
      if(d<20||d>90||!ctx.hidden(o.p.x,o.p.y)||!ctx.allowed(o.p.x,o.p.y,o.r.kind))continue;
      const future=bikeAt(o.r,Math.min(o.r.len,o.s+24)),ahead=(future.x-P.x)*V.x+(future.y-P.y)*V.y;
      rank.push({o,score:d*.5+dist(future,P)*.8-(ahead>5?12:0)+this.rand()*18});
    }
    rank.sort((a,b)=>a.score-b.score);
    for(const {o} of rank.slice(0,20)){
      if(!this.clear(o.p,o.r,ctx)||this.actors.some(b=>dist(b,o.p)<5))continue;
      const b={...o.p,r:o.r,s:o.s,id:'bike'+(++this.serial),speed:0,cruise:o.r.kind==='path'?2.8+this.rand()*1.1:3.5+this.rand()*1.8,travel:0,wait:0};
      this.actors.push(b);return;
    }
  }
  update(dt,ctx){
    dt=clamp(dt,0,.1);this.t+=dt;
    this.target=bikeDemand(ctx.cap,ctx.hour,ctx.rain,ctx.snow,this.slots(ctx.player).length);
    // Retire only invisible distant/finished actors. If a streamed route goes
    // away, keep its resident visible and stopped, then release once hidden.
    this.actors=this.actors.filter(b=>!ctx.hidden(b.x,b.y)||(!(b.orphan||b.wait>8)&&dist(b,ctx.player)<120&&!(this.actors.length>this.target&&dist(b,ctx.player)>52)));
    if(this.actors.length<this.target&&this.t>=this.next){this.next=this.t+1;this.spawn(ctx);}
    for(const b of this.actors){
      if(b.orphan){b.speed=0;continue;}
      if(b.link){
        const q=bikeAt(b.link,0),d=dist(b,q);
        if(d<.02){b.r=b.link;b.s=0;b.link=null;b.wait=0;continue;}
        const h=Math.atan2(q.y-b.y,q.x-b.x),turn=Math.atan2(Math.sin(h-b.heading),Math.cos(h-b.heading));
        b.heading+=clamp(turn,-dt*2.7,dt*2.7);
        if(Math.abs(turn)>.4){b.speed=0;continue;}
        const step=Math.min(d,.8*dt),p={x:b.x+(q.x-b.x)*step/d,y:b.y+(q.y-b.y)*step/d};
        if(this.clear(p,b.r,ctx,b)){b.x=p.x;b.y=p.y;b.travel+=step;b.speed=step/dt;b.wait=0;}
        else{b.speed=0;b.wait+=dt;}
        continue;
      }
      const rem=b.r.len-b.s,sp=b.cruise*(ctx.rain?.7:1);
      const end=bikeAt(b.r,Math.max(0,b.r.len-.5)),links=b.r.links||[];
      // At a dead/blocked road link, wait clear of the junction rather than
      // hold a cyclist on the last half-metre of a motor-traffic crossing.
      const canContinue=rem>12||links.some(o=>this.linkAllowed(end,o,b.r,ctx,b));
      const stopGap=b.r.kind!=='path'&&!canContinue?4.0:.5;
      // Brake for route ends, pedestrians/cars and mapped-surface boundaries.
      let want=Math.min(sp,Math.sqrt(Math.max(0,2*2.4*(rem-stopGap))));
      for(let d=.6;d<Math.min(rem,Math.max(2,b.speed*1.3+1));d+=.65){
        const p=bikeAt(b.r,b.s+d);if(!this.clear(p,b.r,ctx,b)){want=Math.min(want,Math.max(0,(d-.8)*1.5));break;}
      }
      const speed=clamp(want,b.speed-4.5*dt,b.speed+1.6*dt);
      const s=Math.min(b.r.len,b.s+Math.max(0,speed)*dt),p=bikeAt(b.r,s);
      if(s>b.s&&this.clear(p,b.r,ctx,b)&&this.clear(bikeAt(b.r,(s+b.s)/2),b.r,ctx,b)){
        b.speed=speed;b.travel+=s-b.s;b.s=s;b.x=p.x;b.y=p.y;
      }else b.speed=0;
      // Direction follows the path, but never snaps through a sharp vertex.
      const h=Math.atan2(Math.sin(p.heading-b.heading),Math.cos(p.heading-b.heading));
      b.heading+=clamp(h,-dt*2.7,dt*2.7);
      b.wait=b.speed<.1?b.wait+dt:0;
      // Continue onto an adjacent, same-surface route with a short, cleared
      // endpoint connection. Otherwise stop and retire off-camera; no U-turn
      // across traffic, no teleport, no inferred route.
      if(rem<.65&&b.wait>.4){
        const options=links.filter(o=>this.linkAllowed(b,o,b.r,ctx,b));
        if(options.length){b.link=options[0].r;b.wait=0;}
      }
    }
  }
}
