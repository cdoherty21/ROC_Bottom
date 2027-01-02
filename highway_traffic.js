// Traffic on the expressways: cars keep their lane and distance, follow the mapped roads and exits that lead to another expressway, merge, and slow for
// whatever stands in the way (the player included). Pure logic, no drawing (tests/test_highway_traffic.mjs). Cars are generated; counts are not measurements.
// Metres, seconds, radians; x east, y north. A car carries {hw: true, x, y, z, heading, speed, kind, color}, like the cars of gameplay.js, and is drawn with them.
import {highwayLayout} from './highway_visual_core.js?v=5abae64f22';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MPH = .44704, key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);
const MIX = [['sedan', 30], ['suv', 34], ['hatch', 9], ['pickup', 17], ['van', 8], ['bus', 0]];

export function highwayGraph(features) {
  const edges = new Map(), starts = new Map();
  for (const f of features) {
    const t = f.tags || {}; if (!/^motorway(_link)?$/.test(t.highway || '') || !['yes', '1', 'true', '-1'].includes(t.oneway) || t.tunnel && t.tunnel !== 'no' || edges.has(f.id)) continue;
    const pts = t.oneway === '-1' ? f.points.slice().reverse() : f.points, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); if (cum.at(-1) < 2) continue;
    const L = highwayLayout(t), mph = parseInt(t['maxspeed:advisory'] || t.maxspeed) || (L.link ? 35 : 55);
    const e = {id: f.id, pts, cum, len: cum.at(-1), lanes: L.lanes, w: L.lane, edge: L.edge, link: L.link, limit: mph * MPH, high: (Number(t.layer) || 0) > 0 || !!(t.bridge && t.bridge !== 'no'), next: [], cars: []};
    edges.set(f.id, e); const k = key(pts[0]); (starts.get(k) || starts.set(k, []).get(k)).push(e);
  }
  for (const e of edges.values()) e.from = []; for (const e of edges.values()) { e.next = (starts.get(key(e.pts.at(-1))) || []).filter(n => n !== e); for (const n of e.next) n.from.push(e); }
  for (const e of edges.values()) if (e.link) { const m = e.next.find(n => !n.link), up = m?.from.find(n => !n.link), b = e.from.find(n => !n.link), dn = b?.next.find(n => !n.link); if (up) e.out = besideMain(e, up, m, true); if (dn) e.into = besideMain(e, dn, b, false); }
  // an exit that only reaches city streets is not taken: `deep` is how much expressway still lies ahead (up to 1.2 km)
  for (const e of edges.values()) e.deep = e.len; for (let k = 0; k < 12; k++) for (const e of edges.values()) e.deep = e.len + Math.max(0, ...e.next.map(n => Math.min(1200, n.deep)));
  return {edges: [...edges.values()], byId: edges};
}
export function pointOn(e, s) {
  s = clamp(s, 0, e.len); let lo = 1, hi = e.cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (e.cum[m] < s) lo = m + 1; else hi = m; }
  const a = e.pts[lo - 1], b = e.pts[lo], L = e.cum[lo] - e.cum[lo - 1] || 1, t = (s - e.cum[lo - 1]) / L; return {x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / L, dy: (b[1] - a[1]) / L};
}
// The map joins a ramp to the middle of the main road. A driver does not cut across: near the joint the ramp's cars stay beside the main road and come into
// (or leave from) its outer lane. side: +1 a ramp on the left, -1 on the right; shift: metres from the ramp's own line, every 4 m.
function besideMain(e, main, shape, atEnd) { // main: the road alongside; shape: the one that carries the shared lane
  const q = pointOn(e, atEnd ? Math.max(0, e.len - 60) : Math.min(e.len, 60)), lat = (x, y) => { let best = null; for (let i = 1; i < main.pts.length; i++) { const a = main.pts[i - 1], b = main.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (L * L), 0, 1), d = Math.hypot(a[0] + dx * u - x, a[1] + dy * u - y); if (!best || d < best.d) best = {d, v: (-(x - a[0]) * dy + (y - a[1]) * dx) / L}; } return best.v; };
  const side = Math.sign(lat(q.x, q.y)) || -1, lane = side < 0 ? laneOff(shape, shape.lanes - 1) : laneOff(shape, 0), shift = []; for (let d = 0; d <= Math.min(200, e.len); d += 4) { const p = pointOn(e, atEnd ? e.len - d : d), D = lat(p.x, p.y); shift.push(side < 0 ? Math.min(0, lane - D) : Math.max(0, lane - D)); } return {side, shift, lane: side < 0 ? shape.lanes - 1 : 0};
}
const beside = (e, s) => { let v = 0; for (const [b, d] of [[e.out, e.len - s], [e.into, s]]) if (b) { const k = d / 4, i = Math.floor(k); if (i + 1 < b.shift.length) v += b.shift[i] + (b.shift[i + 1] - b.shift[i]) * (k - i); } return v; };
const intoLane = (e, lane, n) => e.link && !n.link && e.out ? e.out.lane :
  [...Array(n.lanes).keys()].reduce((a,b)=>Math.abs(laneOff(n,b)-laneOff(e,lane))<Math.abs(laneOff(n,a)-laneOff(e,lane))?b:a,0);
const laneOff = (e, lane) => e.edge - e.w * (lane + .5); // left of the centre line is positive; lane 0 is the fast one
const laneCenter=(e,s,lane)=>laneOff(e,lane)+beside(e,s);
// A changing lane occupies both its actual body corridor and its destination.
// This prevents two drivers from claiming a gap while one is still crossing.
const defaultDims={sedan:[4.7,1.86],suv:[4.95,1.98],hatch:[4.2,1.78],pickup:[5.45,2.05],van:[5.1,2.0],bus:[12,2.55]};
function dims(c){const d=c.hwDims;return d||defaultDims[c.kind]||defaultDims.sedan;}
function takesLane(c,e,lane){return c.lane===lane||Math.abs(c.off-laneCenter(e,c.s,lane))<(dims(c)[1]/2+.98);}
export function highwayBodyOverlap(a,b,pad=0){
 if(!Number.isFinite(a.z)||!Number.isFinite(b.z)||Math.abs(a.z-b.z)>2.1)return false;
 const [al,aw]=dims(a),[bl,bw]=dims(b),dx=b.x-a.x,dy=b.y-a.y;
 if(Math.hypot(dx,dy)>(Math.hypot(al,aw)+Math.hypot(bl,bw))/2+pad)return false;
 const ca=Math.cos(a.heading),sa=Math.sin(a.heading),cb=Math.cos(b.heading),sb=Math.sin(b.heading);
 const dot=ca*cb+sa*sb,cross=ca*sb-sa*cb,P=Math.abs(dot),Q=Math.abs(cross);
 return Math.abs(dx*ca+dy*sa)<(al+bl*P+bw*Q)/2+pad &&
   Math.abs(-dx*sa+dy*ca)<(aw+bl*Q+bw*P)/2+pad &&
   Math.abs(dx*cb+dy*sb)<(bl+al*P+aw*Q)/2+pad &&
   Math.abs(-dx*sb+dy*cb)<(bw+al*Q+aw*P)/2+pad;
}
function syncDims(c,env){
 if(c.hwDims)return;const d=env.dimensions?.(c);
 if(d&&d.len>0&&d.width>0)c.hwDims=[d.len,d.width];
}

// heading and sharpness of the curve ahead, read over 24 m so that the corners of the mapped line do not show
function guide(e,s,prev=null,next=null){
 const along=d=>d<0&&prev?pointOn(prev,prev.len+d):d>e.len&&next?pointOn(next,d-e.len):pointOn(e,d);
 const a=along(s-7),b=along(s+7),p=pointOn(e,s),h=Math.atan2(b.y-a.y,b.x-a.x);
 return {x:p.x,y:p.y,h:a.x===b.x&&a.y===b.y?Math.atan2(p.dy,p.dx):h};
}

export class HighwayTraffic {
  constructor({seed = 11, max = 20} = {}) { this.max = max; this.cars = []; this.g = highwayGraph([]); this.t = 0; this.n = 0; let s = seed; this.rand = () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  setRoads(features) { // the map streams in: cars stay on the same road
    this.g = highwayGraph(features); this.cars = this.cars.filter(c => { const e = this.g.byId.get(c.edge.id); if (!e) return false; const turn=c.turn&&this.g.byId.get(c.turn.id),prev=c.prev&&this.g.byId.get(c.prev.id);c.edge=e;c.turn=turn&&e.next.includes(turn)?turn:null;c.prev=prev&&e.from.includes(prev)?prev:null;c.s=clamp(c.s,0,e.len);return true; });
  }
  choose(c) { const o = c.edge.next.filter(n => n.deep > 260 || !n.link); if (!o.length) return null; const main = o.filter(n => !n.link), exits = o.filter(n => n.link); if(!main.length){
      // On a mapped multilane ramp fork, drivers commit to the branch
      // aligned with their lane instead of randomly cutting across each other.
      if(exits.length===1)return exits[0];
      if(c.edge.lanes>1){
        const a=pointOn(c.edge,Math.max(0,c.edge.len-18)),b=pointOn(c.edge,c.edge.len),
          hx=b.x-a.x,hy=b.y-a.y;
        const angle=n=>{const q=pointOn(n,Math.min(25,n.len)),dx=q.x-b.x,dy=q.y-b.y;return Math.atan2(hx*dy-hy*dx,hx*dx+hy*dy);};
        const branches=[...exits].sort((a,b)=>angle(b)-angle(a)||a.id.localeCompare(b.id));
        return branches[Math.min(branches.length-1,Math.floor((c.lane+.5)*branches.length/c.edge.lanes))];
      }
      return exits[Math.floor(this.rand()*exits.length)];
    }
    return exits.filter(x => !c.edge.link && x.into?.lane === c.lane).length && this.rand() < .3 ? exits.find(x => x.into?.lane === c.lane) : main[0]; }
  place(c, env, dt) {
    const q=guide(c.edge,c.s,c.prev,c.turn), want = laneOff(c.edge, c.lane) + beside(c.edge, c.s); c.off += clamp(want - c.off, -2.1 * dt, 2.1 * dt); c.x = q.x - Math.sin(q.h) * c.off; c.y = q.y + Math.cos(q.h) * c.off;
    const turn = Math.atan2(Math.sin(q.h - c.heading), Math.cos(q.h - c.heading)); c.heading = dt ? c.heading + clamp(turn, -1.2 * dt, 1.2 * dt) : q.h; c.roll = (c.roll || 0) + (clamp(-turn / Math.max(dt, .016) * c.speed * .004, -.05, .05) - (c.roll || 0)) * Math.min(1, dt * 4);
  }
  spawn(env) {
    const P = env.player, want = Math.min(this.max, env.cap ?? this.max); if (this.cars.length >= want || this.t < (this.wait || 0)) return; this.wait = this.t + .18;
    if (this.slotFor !== this.g || Math.hypot(P.x - this.slotAt.x, P.y - this.slotAt.y) > 40) { this.slotFor = this.g; this.slotAt = {x: P.x, y: P.y}; this.slots = []; for (const e of this.g.edges) { if (e.deep < 320) continue; for (let s = 6; s < e.len; s += 22) { const p = pointOn(e, s), d = Math.hypot(p.x - P.x, p.y - P.y); if (d > 75 && d < 330) this.slots.push([e, s, p, d]); } } }
    for (let k = 0; k < 8 && this.slots.length; k++) { const [e, s, p, d] = this.slots[Math.floor(this.rand() * this.slots.length)]; if (!env.loaded(p.x, p.y) || d < 255 && !env.hidden(p.x, p.y)) continue;
      const lane = Math.floor(this.rand() * e.lanes), off = laneOff(e, lane) + beside(e, s), x = p.x - p.dy * off, y = p.y + p.dx * off; if (this.cars.some(c => Math.hypot(c.x - x, c.y - y) < 26) || env.obstacles.some(o => Math.hypot(o.x - x, o.y - y) < 24)) continue;
      const z = env.ground(x, y, e.high ? 80 : null); if (!Number.isFinite(z)) continue; let r = this.rand() * 98, kind = 'sedan'; for (const [n, w] of MIX) if ((r -= w) < 0) { kind = n; break; }
      const c = {id: 'hw' + ++this.n, hw: true, kind, edge: e, s, lane, off, x, y, z, heading: Math.atan2(p.dy, p.dx), speed: e.limit * .95, mood: .9 + this.rand() * .24, color: Math.floor(this.rand() * 20), fuelLitres: 30 + this.rand() * 20, wait: 0, roll: 0}; c.turn = this.choose(c);syncDims(c,env);this.cars.push(c);e.cars.push(c);return; }
  }
  // The nearest thing ahead in this lane, looking on into the next road: {gap, speed}
  leader(c, obstacles, lane = c.lane) {
    let best = {gap: 1e9, speed: 0}; const look = 20 + c.speed * 4.2, path = [[c.edge, -c.s, lane]]; let run = c.edge.len - c.s, e = c.edge, n = c.turn, ln = lane;
    while (run < look && n) { ln = intoLane(e, ln, n); path.push([n, run, ln]); run += n.len; e = n; n = n.next.find(q => !q.link) || n.next[0]; }
    for (const [q, base, l] of path) for (const o of q.cars) { if (o === c) continue; const gap=base+o.s-(dims(c)[0]+dims(o)[0])/2; if(base+o.s>.05&&gap<best.gap&&gap<look&&takesLane(o,q,l)) best = {gap, speed: o.speed}; }
    // Two roads running into one: whoever is nearer goes first, the other falls in behind (the zipper).
    const rest = c.edge.len - c.s; if (c.turn && rest < 130) { const mine = intoLane(c.edge, lane, c.turn);
      for (const q of c.turn.from) if (q !== c.edge) for (const o of q.cars) { if (o.turn!==c.turn||!Array.from({length:q.lanes},(_,i)=>i).some(i=>takesLane(o,q,i)&&intoLane(q,i,c.turn)===mine))continue; const r=q.len-o.s,gap=rest-r-(dims(c)[0]+dims(o)[0])/2; if (r < rest || r === rest && o.id < c.id) if (rest - r < 60 && gap < best.gap) best = {gap: Math.max(.5, gap + Math.max(0, rest - 70) * .5), speed: o.speed}; } }
    const hx = Math.cos(c.heading), hy = Math.sin(c.heading), shift = laneCenter(c.edge,c.s,lane) - c.off;
    // whatever road it is on: a car whose body is just ahead in this path is the one to follow (two ramps side by side, the last metres of a merge)
    for (const o of this.cars) { if(o===c)continue; const dx = o.x - c.x, dy = o.y - c.y, f = dx * hx + dy * hy; if (f < .4 || f > 9 + c.speed * .6 || f > 24 || Math.abs(o.z - c.z) > 3 || Math.cos(o.heading - c.heading) < .8 || Math.abs(-dx*hy+dy*hx-shift)>(dims(c)[1]+dims(o)[1])/2+.12) continue; const gap = Math.max(.4,f-(dims(c)[0]+dims(o)[0])/2); if (gap < best.gap) best = {gap, speed: o.speed}; }
    for (const o of obstacles) { const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy); if (d > look || d < .1 || Number.isFinite(o.z) && Math.abs(o.z - c.z) > 3) continue; // a bend: measure from the road's own line
      const f = dx * hx + dy * hy; if (f < 1) continue; const q=guide(c.edge,Math.min(c.edge.len,c.s+f),c.prev,c.turn), onward = c.s + f > c.edge.len ? null : q, lat = onward ? Math.abs(-(o.x - q.x) * Math.sin(q.h) + (o.y - q.y) * Math.cos(q.h) - (c.off + shift)) : Math.abs(-dx * hy + dy * hx - shift); if (lat > (o.r || 1) + .9) continue; const gap = f - dims(c)[0]/2 - (o.len ? o.len / 2 : o.r || 1); if (gap < best.gap) best = {gap, speed: Number.isFinite(o.heading) ? Math.max(0, (o.speed || 0) * Math.cos(o.heading - c.heading)) : 0}; }
    return best;
  }
  update(dt, env) { // env: player {x, y}, obstacles [{x, y, z?, r, len?, heading?, speed?}], hidden(x, y), loaded(x, y), ground(x, y, z), cap, rain, allowed(car, from)
    this.t += dt; const P = env.player; this.cars = this.cars.filter(c => !c.gone && env.loaded(c.x, c.y) && Math.hypot(c.x - P.x, c.y - P.y) < 420);
    for(const e of this.g.edges)e.cars=[];for(const c of this.cars){syncDims(c,env);c.edge.cars.push(c);}this.spawn(env);
    for(const c of [...this.cars].sort((a,b)=>(a.edge.len-a.s)-(b.edge.len-b.s)||a.id.localeCompare(b.id))){
      c.turn??=this.choose(c);let ahead=this.leader(c,env.obstacles);const v=c.speed;
      // During a lane change the car still occupies part of the old lane.
      if(!c.edge.link)for(let l=0;l<c.edge.lanes;l++)if(l!==c.lane&&
          Math.abs(c.off-laneCenter(c.edge,c.s,l))<(dims(c)[1]/2+.95)){
        const other=this.leader(c,env.obstacles,l);if(other.gap<ahead.gap)ahead=other;
      }
      // desired speed: the limit, less for a bend (0.28 g) or a slower road coming up, less in rain
      let top = c.edge.limit * c.mood * (env.rain ? .86 : 1); for (const d of [6, 30, 60]) { const s = c.s + d, e = s <= c.edge.len ? c.edge : c.turn; if (!e) continue; const at = e === c.edge ? s : s - c.edge.len, a = pointOn(e, at - 9), b = pointOn(e, at + 9), bend = Math.abs(Math.atan2(Math.sin(Math.atan2(b.dy, b.dx) - Math.atan2(a.dy, a.dx)), Math.cos(Math.atan2(b.dy, b.dx) - Math.atan2(a.dy, a.dx)))) / 18; top = Math.min(top, Math.hypot(Math.max(7, Math.sqrt(2.75 / Math.max(bend, 1e-4))), Math.sqrt(3 * d)), Math.hypot(e.limit * c.mood, Math.sqrt(2.4 * d))); }
      const safe = 2.5 + Math.max(0, v * 1.25 + v * (v - ahead.speed) / 6.3), acc = 1.7 * (1 - (v / Math.max(1, top)) ** 4 - (ahead.gap < 1e8 ? (safe / Math.max(.4, ahead.gap)) ** 2 : 0));
      c.speed = Math.max(0, v + clamp(acc, -7.5, 1.7) * dt); if (c.shaken > 0) { c.shaken -= dt; c.speed = Math.max(0, c.speed - 6 * dt); } c.braking = acc < -1.2; c.pitch = clamp(-acc * .006, -.02, .035);
      // change lanes to pass, or to keep right again, when both lanes leave room
      if (this.t > (c.nextLane || 0) && c.edge.lanes > 1 && v > 6 && !c.edge.link && Math.abs(c.off - laneOff(c.edge, c.lane)) < .2 && c.edge.len-c.s>(c.turn?.link?120:40)) { c.nextLane = this.t + 1.2 + this.rand() * 2.5; const slow = ahead.gap < 45 && ahead.speed < top - 2, to = slow ? [c.lane - 1, c.lane + 1] : this.rand() < .12 ? [c.lane + 1] : [];
        for (const l of to) { if (l < 0 || l >= c.edge.lanes) continue; const a = this.leader(c, env.obstacles, l); if (a.gap < 14 + v * .7 || slow && a.gap < ahead.gap + 12 && a.speed < ahead.speed + 1.5) continue; if (c.edge.cars.some(o => o !== c && takesLane(o,c.edge,l) && o.s - c.s < 9 && o.s - c.s > -9 - Math.max(0, o.speed - v) * 3.5) || env.obstacles.some(o => Math.hypot(o.x - c.x, o.y - c.y) < 9)) continue; c.lane = l; c.nextLane = this.t + 5; break; } }
      const from={x:c.x,y:c.y,z:c.z,heading:c.heading,off:c.off,roll:c.roll,kind:c.kind,hwDims:c.hwDims},step=c.speed*dt,old=[c.edge,c.s,c.lane,c.turn,c.prev]; c.s += step;
      if (c.s >= c.edge.len) { const n = c.turn; if (!n) { if (env.hidden(c.x, c.y) || Math.hypot(c.x - P.x, c.y - P.y) > 200) c.gone = true; c.s = c.edge.len; c.speed = 0; continue; }
        c.s-=c.edge.len;c.lane=intoLane(c.edge,c.lane,n);c.prev=c.edge;c.edge=n;c.turn=this.choose(c); }
      this.place(c,env,dt);
      const z=env.ground(c.x,c.y,c.z);if(Number.isFinite(z))c.z=z;
      // Final small swept-body veto is independent of lane labels. The earlier
      // headway/yield logic normally avoids invoking it. No teleport or deletion:
      // the upstream car holds its previous transform and resumes when clear.
      const mid={...from,x:(from.x+c.x)/2,y:(from.y+c.y)/2,z:(from.z+c.z)/2,heading:from.heading+Math.atan2(Math.sin(c.heading-from.heading),Math.cos(c.heading-from.heading))/2};
      const related=o=>o.edge===c.edge||o.edge===old[0]||o.turn===c.edge||c.turn===o.edge||old[3]===o.edge||c.turn&&c.turn===o.turn;
      const blocked=this.cars.some(o=>o!==c&&!o.gone&&related(o)&&
        (highwayBodyOverlap(c,o,.045)||highwayBodyOverlap(mid,o,.025))&&!highwayBodyOverlap(from,o,0));
      if(blocked||env.allowed&&!env.allowed(c,from)){
        Object.assign(c,from);[c.edge,c.s,c.lane,c.turn,c.prev]=old;c.speed=0;c.braking=true;
      }else if(c.edge!==old[0]){
        // Downstream buckets must be live throughout the step; a second ramp
        // arriving in the same frame must see the first car in its new lane.
        const list=old[0].cars,i=list.indexOf(c);if(i>=0)list.splice(i,1);c.edge.cars.push(c);
      }c.wheelAngle=0;
    }
  }
}
