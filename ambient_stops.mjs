// Existing pedestrian pool: fictional kiosks and source-derived outdoor routines. No economy or mission changes.
// A destination is chosen only when its pavement and route are confirmed clear.
const MAX_RANGE=24, MIN_COOLDOWN=35;

// PLACES is an existing source-derived land-use grid (20m cells, 1 park,
// 3 commercial). These are estimates of outdoor activity, never business
// entrances or advertised trading hours. Actual pavement is required below.
export function publicRoutineStops(places, player, hour=12, rain=false) {
  const h=((hour%24)+24)%24, park=h>=7&&h<21&&!rain, commerce=h>=8&&h<22;
  if(!park&&!commerce)return [];
  const cx=Math.floor(player.x/20),cy=Math.floor(player.y/20),candidates=[];
  for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
    const i=cx+dx,j=cy+dy,k=places[i+':'+j];
    if(!(k===1&&park||k===3&&commerce))continue;
    const x=i*20+10,y=j*20+10,d=Math.hypot(x-player.x,y-player.y);
    if(d>75)continue;
    candidates.push({id:`routine:${i}:${j}:${k}`,x,y,d,routine:k===1?'park':'frontage',approximate:true});
  }
  candidates.sort((a,b)=>a.d-b.d);
  const out=[];
  for(const q of candidates){
    if(out.some(o=>o.routine===q.routine&&distance(o,q)<28))continue;
    out.push(q);if(out.length===5)break;
  }
  return out;
}
// Source opening_hours is an OSM snapshot, not a live business listing.
// Parse only ordinary weekly schedules we can interpret exactly. Unsupported
// syntax or absent hours stays unknown rather than making up opening times.
const WEEK=['Mo','Tu','We','Th','Fr','Sa','Su'];
export function parseWeeklyHours(raw){
  if(typeof raw!=='string'||!raw.trim())return null;
  if(raw.trim()==='24/7')return [{days:[0,1,2,3,4,5,6],ranges:[[0,1440]]}];
  const rules=[];
  for(const item of raw.replace(/"[^"]*"/g,'').split(';')){
    const m=item.trim().match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:\s*,\s*(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)\s+(.+)$/);
    if(!m)return null;
    const days=[];
    for(const part of m[1].split(',')){
      const [a,b]=part.trim().split('-').map(x=>WEEK.indexOf(x)),end=b??a;
      for(let d=a,n=0;n<7;n++,d=(d+1)%7){if(!days.includes(d))days.push(d);if(d===end)break;}
    }
    if(m[2].trim()==='off'){rules.push({days,ranges:[]});continue;}
    const ranges=[];
    for(const span of m[2].split(',')){
      const t=span.trim().match(/^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/);if(!t)return null;
      const [h0,m0,h1,m1]=t.slice(1).map(Number);
      if(h0>23||h1>24||m0>59||m1>59||h1===24&&m1!==0)return null;
      const a=h0*60+m0,b=h1*60+m1;if(a===b)return null;
      ranges.push([a,b<a?b+1440:b]);
    }
    rules.push({days,ranges});
  }
  return rules.length?rules:null;
}
export function weeklyOpen(rules,day,hour){
  if(!rules)return null;
  const d=((day%7)+7)%7,min=hour*60;
  // A later rule for a day overrides an earlier rule for that day (including
  // explicit off days). Overnight spill belongs to its previous day.
  const today=rules.filter(r=>r.days.includes(d)).at(-1),previous=rules.filter(r=>r.days.includes((d+6)%7)).at(-1);
  return !!today?.ranges.some(([a,b])=>min>=a&&min<b)||!!previous?.ranges.some(([a,b])=>b>1440&&min+1440>=a&&min+1440<b);
}
export function mappedAmbientVenue(feature){
  const t=feature.tags||{};
  if(!['restaurant','cafe','fast_food','pub','bar','ice_cream','library','marketplace'].includes(t.amenity)&&!t.shop)return null;
  if(['private','no','permit','customers'].includes(t.access)||t.indoor==='yes'||feature.geometry?.type!=='Point'||feature.points?.length!==1)return null;
  const hours=parseWeeklyHours(t.opening_hours);if(!hours)return null;
  const [x,y]=feature.points[0];if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  return {id:'mapped-venue:'+feature.id,x,y,routine:'frontage',hours,recorded:true};
}
export function activeAmbientVenues(venues,player,day,hour){
  return venues.filter(v=>Math.hypot(v.x-player.x,v.y-player.y)<75&&weeklyOpen(v.hours,day,hour)).sort((a,b)=>distance(a,player)-distance(b,player)).slice(0,4);
}

export function visitDwell(shop,p,rain=false,hour=12){
  const evening=hour>=17.5&&hour<21;
  return rain?3:shop.routine==='park'?(p.persona==='stroller'?12:7):shop.routine==='frontage'?(p.persona==='commuter'?4:evening?12:8):8;
}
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
  // The counter or mapped land-use cell center is not a destination. Select pavement beside it,
  // away from the player and other pedestrians. Avoid a queue blocking their path.
  if(!shop||distance(shop,p)>MAX_RANGE)return null;
  const options=[];
  for(const r of shop.recorded?[3,5,8,11,15]:shop.routine?[3,5,8,11]:[2,2.8,3.6])for(let i=0;i<8;i++){
    const a=i*Math.PI/4,x=shop.x+Math.cos(a)*r,y=shop.y+Math.sin(a)*r,q={x,y};
    if(distance(q,ctx.player)<1.5||others.some(o=>o!==p&&distance(o,q)<1.3))continue;
    if(ctx.sidewalk?.(x,y)!==true||ctx.blocked?.(x,y))continue;
    q.visible=!!ctx.hidden&&!ctx.hidden(x,y);options.push(q);
  }
  options.sort((a,b)=>distance(a,p)-distance(b,p));
  let first=null;
  for(const q of shop.routine?options.slice(0,6):options){
    if(distance(q,p)>=MAX_RANGE||!pavementClear(p,q,ctx))continue;
    if(!first)first=q;
    if(!shop.routine||q.visible&&distance(q,p)-distance(first,p)<=4.5)return q;
  }
  return first;
}
export class AmbientStops {
  constructor(){this.next=0;this.arrivals=0;this.completed=0;this.cancelled=0;}
  schedule(t,peds,ctx) {
    if(t<this.next||!ctx.ambientShops?.length)return;
    this.next=t+(ctx.rain?4:1.5);
    const shops=ctx.ambientShops.filter(s=>distance(s,ctx.player)<85&&!peds.some(p=>p.visit?.shop===s.id));
    // At most two simultaneous visits using ordinary actors; don't hollow out the streets.
    if(!shops.length||peds.filter(p=>p.visit).length>=2)return;
    const start=(this.rotation||0)%shops.length;this.rotation=start+1;
    for(let i=0;i<Math.min(3,shops.length);i++){const s=shops[(start+i)%shops.length];
      const pedestrians=peds.filter(p=>p.state==='walk'&&!p.cross&&!p.act&&!p.visit&&
        !(p.visitBack>t)&&!(p.wary>0)&&distance(p,s)<MAX_RANGE&&(!ctx.rain||p.persona==='commuter')&&
        (!s.routine||p.persona!=='jogger')&&(s.routine!=='park'||p.persona!=='commuter'))
        .sort((a,b)=>distance(a,s)-distance(b,s)).slice(0,3);
      for(const p of pedestrians){
        const q=shopStop(s,p,ctx,peds);if(!q)continue;
        p.visit={shop:s.id,...q,phase:'approach',routine:s.routine,left:visitDwell(s,p,ctx.rain,ctx.hour),timeout:distance(p,q)/.8+6};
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
    const target=v.routine==='park'?v.facing??(v.facing=p.heading+.6):Math.atan2(shop.y-p.y,shop.x-p.x), turn=Math.atan2(Math.sin(target-p.heading),Math.cos(target-p.heading));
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

// A tiny unowned park-dog loop is a simulated ambient event, not a pet survey.
// Only use a source-mapped public park with a fully checked continuous interior
// loop. A dog must not run through a wall, traffic lane or the river.
export function parkDogLoop(parks,player,hidden,safe){
  const inside=(x,y,ring)=>{let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }return hit;};
  const candidates=[];
  for(const f of parks){
    const r=f.points||[],t=f.tags||{};
    if(r.length<4||t.leisure!=='park'||['private','no','customers','permit'].includes(t.access))continue;
    let x=0,y=0;for(const p of r){x+=p[0];y+=p[1];}x/=r.length;y/=r.length;
    const d=Math.hypot(x-player.x,y-player.y);if(d>125||d<14)continue;
    candidates.push({x,y,d,r,id:f.id});
  }
  candidates.sort((a,b)=>a.d-b.d);
  for(const c of candidates.slice(0,4))for(const radius of [6,4]){
    // Sample at most 1m apart, including the eventual curved movement path.
    const n=Math.ceil(radius*2*Math.PI/.75),phase=Math.atan2(c.y-player.y,c.x-player.x);
    const points=Array.from({length:n},(_,i)=>({x:c.x+radius*Math.cos(phase+i*2*Math.PI/n),y:c.y+radius*Math.sin(phase+i*2*Math.PI/n)}));
    if(hidden(points[0].x,points[0].y)&&points.every(q=>inside(q.x,q.y,c.r)&&safe(q.x,q.y)))return {x:c.x,y:c.y,radius,phase,id:c.id};
  }
  return null;
}
