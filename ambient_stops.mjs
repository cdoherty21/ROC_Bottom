// Existing pedestrian pool, existing fictional kiosks only. No economy or mission changes.
// A destination is chosen only when its pavement and route are confirmed clear.
const MAX_RANGE=24, MIN_COOLDOWN=35;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function pavementClear(a,b,ctx) {
  if (!ctx.sidewalk) return false;
  const n=Math.max(1,Math.ceil(distance(a,b)/.5));
  for(let k=0;k<=n;k++){
    const x=a.x+(b.x-a.x)*k/n,y=a.y+(b.y-a.y)*k/n;
    if(ctx.sidewalk(x,y)!==true||ctx.blocked?.(x,y))return false;
  }
  return true;
}
export function shopStop(shop,p,ctx,others=[]) {
  // The counter itself is not a destination. Select a pavement spot beside it,
  // away from the player and other pedestrians. Avoid a queue blocking their path.
  if(!shop||distance(shop,p)>MAX_RANGE)return null;
  const options=[];
  for(const r of [2,2.8,3.6])for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=shop.x+Math.cos(a)*r,y=shop.y+Math.sin(a)*r,q={x,y};
    if(distance(q,ctx.player)<1.5||others.some(o=>o!==p&&distance(o,q)<1.3))continue;
    if(ctx.sidewalk?.(x,y)!==true||ctx.blocked?.(x,y))continue;
    options.push(q);
  }
  options.sort((a,b)=>distance(a,p)-distance(b,p));
  return options.find(q=>distance(q,p)<MAX_RANGE&&pavementClear(p,q,ctx))||null;
}
export class AmbientStops {
  constructor(){this.next=0;this.arrivals=0;this.completed=0;this.cancelled=0;}
  schedule(t,peds,ctx) {
    if(t<this.next||!ctx.ambientShops?.length)return;
    this.next=t+(ctx.rain?4:1.5);
    const shops=ctx.ambientShops.filter(s=>distance(s,ctx.player)<85&&!peds.some(p=>p.visit?.shop===s.id));
    // At most two simultaneous visits using ordinary actors; don't hollow out the streets.
    if(!shops.length||peds.filter(p=>p.visit).length>=2)return;
    for(const s of shops){
      const pedestrians=peds.filter(p=>p.state==='walk'&&!p.cross&&!p.act&&!p.visit&&
        !(p.visitBack>t)&&!(p.wary>0)&&distance(p,s)<MAX_RANGE&&(!ctx.rain||p.persona==='commuter'))
        .sort((a,b)=>distance(a,s)-distance(b,s)).slice(0,3);
      for(const p of pedestrians){
        const q=shopStop(s,p,ctx,peds);if(!q)continue;
        p.visit={shop:s.id,...q,phase:'approach',left:ctx.rain?3:8,timeout:distance(p,q)/.8+6};
        p.visitBack=t+MIN_COOLDOWN;return;
      }
    }
  }
  cancel(p,t,rejoin,ctx){
    p.visit=null;p.visitBack=t+MIN_COOLDOWN;this.cancelled++;
    if(p.state==='walk'&&!rejoin(p,ctx)){p.state='recover';p.retry=.5;}
  }
  tick(p,t,dt,ctx,move,rejoin){
    const v=p.visit;if(!v)return false;
    if(p.state!=='walk'||p.cross){p.visit=null;return false;}
    if(p.act)return false; // player-initiated chat, then continue the same visit.
    const shop=ctx.ambientShops?.find(s=>s.id===v.shop);
    if(!shop){this.cancel(p,t,rejoin,ctx);return true;}
    if(v.phase==='approach'){
      v.timeout-=dt;
      if(v.timeout<=0){this.cancel(p,t,rejoin,ctx);return true;}
      if(move(p,v,Math.max(.9,p.pace||1.2),dt,ctx,true)){
        v.phase='browse';this.arrivals++;
      }
      return true;
    }
    p.motion=0;
    const target=Math.atan2(shop.y-p.y,shop.x-p.x), turn=Math.atan2(Math.sin(target-p.heading),Math.cos(target-p.heading));
    p.heading+=Math.max(-dt*6,Math.min(dt*6,turn));
    if((v.left-=dt)<=0){p.visit=null;p.visitBack=t+MIN_COOLDOWN;this.completed++;if(!rejoin(p,ctx)){p.state='recover';p.retry=.5;}}
    return true;
  }
}

// A short decorative bird flight. Keep actual x/y/alt continuous: the previous
// decorative flock appeared instantly at its home at the end of every flight.
export function birdStep(p,dt,player,disturbance=false,rand=Math.random){
  const [hx,hy]=p.home, homeNear=Math.hypot(player.x-hx,player.y-hy)<7;
  if(!p.flight&&(distance(p,player)<4||disturbance)){
    const away=Math.atan2(p.y-player.y,p.x-player.x)+(rand()-.5)*.7;
    p.flight={phase:'away',t:3.1,angle:away};p.alt=p.alt||0;p.dir=away;
  }
  if(!p.flight){
    p.alt=0;
    // Small ground pecks stay within the original plaza, no unbounded drift.
    if(rand()<dt*.3){const a=rand()*Math.PI*2,x=p.x+Math.cos(a)*.3,y=p.y+Math.sin(a)*.3;if(Math.hypot(x-hx,y-hy)<1.2){p.x=x;p.y=y;p.dir=a;}}
    return false;
  }
  const f=p.flight;
  if(f.phase==='away'){
    p.x+=Math.cos(f.angle)*4*dt;p.y+=Math.sin(f.angle)*4*dt;p.alt=Math.min(5,p.alt+2.6*dt);
    if((f.t-=dt)<=0){f.phase='wait';f.t=1.4;}
  }else if(f.phase==='wait'){
    // Small arc while the original landing area is occupied.
    f.angle+=dt*1.4;p.dir=f.angle;p.x+=Math.cos(f.angle)*2*dt;p.y+=Math.sin(f.angle)*2*dt;
    if((f.t-=dt)<=0){if(!homeNear&&!disturbance)f.phase='return';else f.t=1;}
  }else{
    if(homeNear||disturbance){f.phase='wait';f.t=1;return true;}
    const dx=hx-p.x,dy=hy-p.y,L=Math.hypot(dx,dy),step=Math.min(L,3.5*dt);
    if(L>.001){p.dir=Math.atan2(dy,dx);p.x+=dx/L*step;p.y+=dy/L*step;}
    const desired=Math.min(5,L*.36);p.alt=Math.max(0,p.alt+Math.max(-2*dt,Math.min(2*dt,desired-p.alt)));
    if(L<.025&&p.alt<.04){p.x=hx;p.y=hy;p.alt=0;p.flight=null;}
  }
  return !!p.flight;
}

// Reuse the existing ground-bird pool at a mapped public park. Candidate
// positions must be interior, safe and unseen; no claimed species survey.
export function parkFlockSite(parks,player,count,hidden,safe){
  const inside=(x,y,ring)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;};
  const candidates=[];
  for(const f of parks){
    const t=f.tags||{},ring=f.points||[];
    if(t.leisure!=='park'||['no','private','customers','permit'].includes(t.access)||ring.length<4)continue;
    let x=0,y=0;for(const p of ring){x+=p[0];y+=p[1];}x/=ring.length;y/=ring.length;
    const d=Math.hypot(x-player.x,y-player.y);
    if(d>120||d<12)continue;
    candidates.push({x,y,d,ring,id:f.id});
  }
  candidates.sort((a,b)=>a.d-b.d);
  for(const c of candidates.slice(0,6)){
    for(let k=0;k<6;k++){
      const a=k*2.4,cx=c.x+(k?Math.cos(a)*10:0),cy=c.y+(k?Math.sin(a)*10:0);
      const homes=[];
      for(let i=0;i<count;i++){
        const r=1.4+Math.sqrt(i)*.9,angle=i*2.39996+.35;
        const x=cx+Math.cos(angle)*r,y=cy+Math.sin(angle)*r;
        if(inside(x,y,c.ring)&&hidden(x,y)&&safe(x,y))homes.push([x,y]);
      }
      if(homes.length===count)return {x:cx,y:cy,homes,id:c.id};
    }
  }
  return null;
}
