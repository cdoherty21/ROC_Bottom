// Road graph, routing and map answers in the browser. Same rules as world_gps.py (tests/test_cloud.mjs compares them).
'use strict';
(function (root) {
  const CELL = 512, MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link']);
  const TYPES = new Set([...MAJOR, 'residential', 'unclassified', 'living_street', 'service', 'road', 'tertiary_link']);
  const FOOT = new Set(['footway','path','pedestrian','sidewalk','steps']);
  const CLOSED = new Set(['no','private','military','permit','restricted']);
  const ARRIVAL = new Set(['Airport Road - Arrivals Level','Airport Road','Brooks Avenue']);
  const PUBLIC_AIRPORT = new Set([...ARRIVAL,'Airport Road - Departures Level','Airport Expressway']);
  const openRoad = (tags,mode) => !CLOSED.has(tags.access) && (mode==='walk'
    ? !CLOSED.has(tags.foot) && tags.indoor!=='yes' && tags.tunnel!=='building_passage' && (!/^(motorway|trunk)/.test(tags.highway)) && (TYPES.has(tags.highway)||FOOT.has(tags.highway))
    : TYPES.has(tags.highway)&&!CLOSED.has(tags.motor_vehicle??tags.vehicle??tags.access));
  function airportInside(p,airport){if(!airport?.bounds||!airport?.perimeter?.length)return false;const [x,y]=p,[x0,y0,x1,y1]=airport.bounds;if(x<x0||x>x1||y<y0||y>y1)return false;let inside=false;const ring=airport.perimeter;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
  const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]), cell = v => Math.floor(v/CELL), key = (x, y) => x+','+y;
  function project(p, a, b) { const dx = b[0]-a[0], dy = b[1]-a[1], t = Math.max(0, Math.min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy))), q = [a[0]+t*dx, a[1]+t*dy]; return [dist(p, q), t, q]; }
  function simplify(pts, tol) {
    if (pts.length <= 2) return pts; const keep = new Set([0, pts.length-1]), todo = [[0, pts.length-1]];
    while (todo.length) { const [a, b] = todo.pop(); if (b-a <= 1) continue; const loop = pts[a][0] === pts[b][0] && pts[a][1] === pts[b][1]; let d = -1, k = 0;
      for (let i = a+1; i < b; i++) { const v = loop ? dist(pts[a], pts[i]) : project(pts[i], pts[a], pts[b])[0]; if (v >= d) { d = v; k = i; } }
      if (d > tol) { keep.add(k); todo.push([a, k], [k, b]); } }
    return [...keep].sort((x, y) => x-y).map(i => pts[i]);
  }
  class Heap { constructor() { this.a = []; } get size() { return this.a.length; }
    push(v) { const a = this.a; let i = a.push(v)-1; while (i) { const p = (i-1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a, r = a[0], v = a.pop(); if (a.length) { a[0] = v; let i = 0; for (;;) { let c = 2*i+1; if (c >= a.length) break; if (c+1 < a.length && a[c+1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; } }
  class RoadGraph {
    constructor(features, covered = () => true, {mode='drive',airport=null,bounds=null}={}) {
      this.mode=mode;this.airport=airport;
      this.nodes = []; this.edges = []; this.adj = []; this.grid = new Map(); this.names = new Map(); this.ways = []; const ids = new Map();
      const node = p => { const k = p[0]+','+p[1]; let i = ids.get(k); if (i === undefined) { i = this.nodes.length; ids.set(k, i); this.nodes.push(p); this.adj.push([]); } return i; };
      for (const f of features) {
        const t = f.tags || {}, kind = t.highway; if (!openRoad(t,mode)) continue;
        const dir = t.oneway ?? (kind === 'motorway' || t.junction === 'roundabout' ? 'yes' : 'no'), blocked=t.roc_deck_unresolved==='yes', fwd = !blocked&&(mode==='walk'||dir !== '-1'), rev = !blocked&&(mode==='walk'||!['yes', '1', 'true'].includes(dir)), name = f.name || t.ref || '';
        const pts = (f.points || []).map(p => [Math.round(p[0]*1000)/1000, Math.round(p[1]*1000)/1000]), collect = MAJOR.has(kind) && !kind.endsWith('_link'); let run = [];
        const finish = () => { if (run.length > 1) this.ways.push({bb: [Math.min(...run.map(p => p[0])), Math.min(...run.map(p => p[1])), Math.max(...run.map(p => p[0])), Math.max(...run.map(p => p[1]))], pts: run, name, kind}); run = []; };
        for (let i = 0; i+1 < pts.length; i++) {
          const a = pts[i], b = pts[i+1], same = a[0] === b[0] && a[1] === b[1];
          if(bounds&&(Math.min(a[0],b[0])<bounds[0]||Math.max(a[0],b[0])>bounds[2]||Math.min(a[1],b[1])<bounds[1]||Math.max(a[1],b[1])>bounds[3])){if(run.length)finish();continue;}
          if (same || ![0, .25, .5, .75, 1].every(s => {const x=a[0]+(b[0]-a[0])*s,y=a[1]+(b[1]-a[1])*s;return covered(x,y)&&(!airportInside([x,y],airport)||PUBLIC_AIRPORT.has(name));})) { if (run.length && !same) finish(); continue; }
          if (collect) { if (!run.length) run.push(a); run.push(b); }
          const u = node(a), v = node(b), len = dist(a, b), id = this.edges.length; this.edges.push([u,v,len,fwd,rev,name,kind,!blocked&&openRoad(t,'drive')&&!(FOOT.has(kind)||/^(motorway|trunk)|_link$/.test(kind)||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||Number(t.layer)||t.indoor==='yes')]);
          if (fwd) this.adj[u].push([v, len]); if (rev) this.adj[v].push([u, len]);
          for (let x = cell(Math.min(a[0], b[0])); x <= cell(Math.max(a[0], b[0])); x++) for (let y = cell(Math.min(a[1], b[1])); y <= cell(Math.max(a[1], b[1])); y++) { const k = key(x, y); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(id); }
          if (name) (this.names.get(name) || this.names.set(name, []).get(name)).push(id);
        }
        finish();
      }
    }
    near(b) { const s = new Set(); for (let x = cell(b[0]); x <= cell(b[2]); x++) for (let y = cell(b[1]); y <= cell(b[3]); y++) for (const e of this.grid.get(key(x, y)) || []) s.add(e); return s; }
    snap(p) { let best = null; for (const e of this.near([p[0]-600, p[1]-600, p[0]+600, p[1]+600])) { const [u,v,,forward,reverse]=this.edges[e];if(!forward&&!reverse)continue;const [d,t,q]=project(p,this.nodes[u],this.nodes[v]); if (d <= 600 && (!best || d < best[0])) best = [d, e, t, q]; } if (!best) throw Error('No playable road within 600 m of that location'); return best; }
    route(start, end) {return this.path(this.snap(start),this.snap(end));}
    path(startSnap,endSnap) {
      const [, s, st, sp] = startSnap, [, e, et, ep] = endSnap, [u, v, l, f, r] = this.edges[s], [a, b, m, ef, er] = this.edges[e], starts = [], goals = new Map(), cost = new Map(), prev = new Map(), q = new Heap();
      if (f || st === 1) starts.push([v, (1-st)*l]); if (r || st === 0) starts.push([u, st*l]); if (ef || et === 0) goals.set(a, et*m); if (er || et === 1) goals.set(b, (1-et)*m);
      let best = Infinity, final = -1; if (s === e && ((et >= st && f) || (et <= st && r))) best = Math.abs(et-st)*l;
      for (const [n, g] of starts) if (g < (cost.get(n) ?? Infinity)) { cost.set(n, g); q.push([g+dist(this.nodes[n], ep), g, n]); }
      while (q.size) { const [est, g, n] = q.pop(); if (est >= best) break; if (cost.get(n) !== g) continue; if (goals.has(n) && g+goals.get(n) < best) { best = g+goals.get(n); final = n; }
        for (const [x, len] of this.adj[n]) { const ng = g+len; if (ng < (cost.get(x) ?? Infinity)) { cost.set(x, ng); prev.set(x, n); q.push([ng+dist(this.nodes[x], ep), ng, x]); } } }
      if (!isFinite(best)) throw Error('No connected road route in this saved world');
      let pts = [ep]; if (final >= 0) for (let n = final; ; n = prev.get(n)) { pts.push(this.nodes[n]); if (!prev.has(n)) break; } pts.push(sp); pts.reverse(); pts = pts.filter((p, i) => !i || p[0] !== pts[i-1][0] || p[1] !== pts[i-1][1]);
      return {points: pts, distance_m: Math.round(best), destination: ep, destination_name: this.edges[e][5] || (this.mode==='walk'?'Mapped path':'Selected road'),fast_travel:this.edges[e][7]};
    }
    // A marked pin is an intent, not permission to cross an obstruction. Route
    // only to mapped public segments; retain the original pin for the UI.
    candidates(p,arrival=false){
      let ids=arrival?[...ARRIVAL].flatMap(n=>this.names.get(n)||[]):[...this.near([p[0]-600,p[1]-600,p[0]+600,p[1]+600])];
      const b=this.airport?.bounds;
      const snaps=[];
      for(const e of ids){const [u,v,,forward,reverse,,,safe]=this.edges[e];if(!forward&&!reverse)continue;const [d,t,q]=project(p,this.nodes[u],this.nodes[v]);
        if(arrival?(!safe||!b||q[0]<b[0]||q[0]>b[2]||q[1]<b[1]||q[1]>b[3]):d>600)continue;
        snaps.push([d,e,t,q]);
      }
      snaps.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      if(!snaps.length)return [];
      const near=snaps[0][0],limit=arrival?Infinity:near+40;
      // Keep a bounded selection; adjacent pieces of the same road shouldn't
      // consume every alternative if a disconnected path is closest.
      const out=[];
      for(const snap of snaps){if(snap[0]>limit||out.length>=(arrival?512:8))break;if(out.some(o=>dist(o[3],snap[3])<8))continue;out.push(snap);}
      return out;
    }
    // Route mode and fast-travel arrival are distinct. A short walking path
    // may win the walking route to a pin on an ordinary public street. Only a
    // separately verified safe road within 20m of that pin can host a landing.
    nearbySafeArrival(p){
      if(airportInside(p,this.airport))return null;
      let best=null;
      for(const e of this.near([p[0]-20,p[1]-20,p[0]+20,p[1]+20])){
        const edge=this.edges[e];if(!edge[7])continue;
        const [d,,point]=project(p,this.nodes[edge[0]],this.nodes[edge[1]]);
        if(d>20||airportInside(point,this.airport)||best&&(d>best.d||d===best.d&&e>best.e))continue;
        best={d,e,point,name:edge[5]||'Nearby public road'};
      }
      return best;
    }
    approach(start,end){
      const airport=airportInside(end,this.airport);
      const goals=this.candidates(end,airport);
      const starts=this.candidates(start,false);
      if(!goals.length||!starts.length)throw Error(airport?'No mapped public terminal approach available':'No playable public road or path near that location');
      // One bounded graph search over candidate approaches, rather than
      // dozens of full searches for disconnected paths. Offset penalties favour
      // the intended location; they never create a straight-line walking leg.
      const weights=3, cost=new Map(),prev=new Map(),origin=new Map(),targets=new Map(),q=new Heap();
      let best=Infinity,final=null,chosenStart=null,chosenGoal=null;
      const addGoal=(n,g,snap)=>{const old=targets.get(n);if(!old||g<old[0])targets.set(n,[g,snap]);};
      for(const b of goals){const [d,e,t]=b,[u,v,len,fwd,rev]=this.edges[e];if(fwd||t===0)addGoal(u,t*len+d*weights,b);if(rev||t===1)addGoal(v,(1-t)*len+d*weights,b);}
      const addStart=(n,g,snap)=>{if(g<(cost.get(n)??Infinity)){cost.set(n,g);origin.set(n,snap);q.push([g+dist(this.nodes[n],end),g,n]);}};
      for(const a of starts){const [d,e,t]=a,[u,v,len,fwd,rev]=this.edges[e];if(fwd||t===1)addStart(v,(1-t)*len+d*weights,a);if(rev||t===0)addStart(u,t*len+d*weights,a);
        for(const b of goals){if(e!==b[1]||!((b[2]>=t&&fwd)||(b[2]<=t&&rev)))continue;const c=Math.abs(b[2]-t)*len+weights*(d+b[0]);if(c<best){best=c;chosenStart=a;chosenGoal=b;final=null;}}
      }
      while(q.size){const [est,g,n]=q.pop();if(est>=best)break;if(cost.get(n)!==g)continue;const goal=targets.get(n);if(goal&&g+goal[0]<best){best=g+goal[0];final=n;chosenStart=origin.get(n);chosenGoal=goal[1];}
        for(const [x,len] of this.adj[n]){const ng=g+len;if(ng<(cost.get(x)??Infinity)){cost.set(x,ng);prev.set(x,n);origin.set(x,origin.get(n));q.push([ng+dist(this.nodes[x],end),ng,x]);}}
      }
      if(!chosenGoal)throw Error('No connected public road or path to this waypoint');
      const a=chosenStart,b=chosenGoal,edge=this.edges[b[1]],pts=[b[3]];
      if(final!==null){for(let n=final;;n=prev.get(n)){pts.push(this.nodes[n]);if(!prev.has(n))break;}}
      pts.push(a[3]);pts.reverse();
      const points=pts.filter((p,i)=>!i||p[0]!==pts[i-1][0]||p[1]!==pts[i-1][1]);
      const arrival=!edge[7]&&!airport?this.nearbySafeArrival(end):null;
      return {points,distance_m:Math.round(best-weights*(a[0]+b[0])),destination:b[3],fast_travel:edge[7],...(arrival?{fast_travel_destination:arrival.point,fast_travel_name:arrival.name}:{}),mode:this.mode,pin:[...end],approach:airport?'airport-public':b[0]>15?'mapped-approach':'exact-road',offset_m:Math.round(b[0]),start_offset_m:Math.round(a[0]),destination_name:airport?'Airport public approach':edge[5]||(this.mode==='walk'?'Mapped path':'Selected road')};
    }

    search(q) { q = q.toLowerCase().trim(); if (!q) return []; return [...this.names.keys()].filter(k => k.toLowerCase().includes(q)).map(k => [k.toLowerCase().startsWith(q) ? 0 : 1, k.toLowerCase(), k]).sort((a, b) => a[0]-b[0] || (a[1] < b[1] ? -1 : 1)).slice(0, 20).map(([, , k]) => { const e = this.names.get(k); return {name: k, point: this.nodes[this.edges[e[e.length >> 1]][0]]}; }); }
    overview(b) { const tol = Math.max(8, Math.min(50, Math.max(b[2]-b[0], b[3]-b[1])/1900)), out = []; for (const {bb, pts, name, kind} of this.ways) { if (bb[2] < b[0] || bb[0] > b[2] || bb[3] < b[1] || bb[1] > b[3]) continue; if (kind === 'tertiary' && Math.max(bb[2]-bb[0], bb[3]-bb[1]) < tol*.32) continue; out.push({points: simplify(pts, tol), name, tags: {highway: kind}}); } return out; }
    map(b, major, limit = 18000) { const tiers = [[], [], [], []]; for (const e of [...this.near(b)].sort((x, y) => x-y)) { const [u, v, , , , name, kind] = this.edges[e]; if (major && !MAJOR.has(kind)) continue; const p = this.nodes[u], q = this.nodes[v]; if (Math.max(p[0], q[0]) < b[0] || Math.min(p[0], q[0]) > b[2] || Math.max(p[1], q[1]) < b[1] || Math.min(p[1], q[1]) > b[3]) continue;
        const fam = kind.replace(/_link$/, ''); tiers[/motorway|trunk/.test(fam) ? 0 : /primary|secondary/.test(fam) ? 1 : fam === 'tertiary' ? 2 : 3].push({points: [p, q], name, tags: {highway: kind}}); }
      const out = []; for (let t of tiers) { const room = limit-out.length; if (room <= 0) break; if (t.length > room) t = Array.from({length: room}, (_, i) => t[Math.floor(i*t.length/room)]); out.push(...t); } return out; }
  }
  function approachBounds(start,end,margin=2000){const cell=2000;return [Math.floor((Math.min(start[0],end[0])-margin)/cell)*cell,Math.floor((Math.min(start[1],end[1])-margin)/cell)*cell,Math.ceil((Math.max(start[0],end[0])+margin)/cell)*cell,Math.ceil((Math.max(start[1],end[1])+margin)/cell)*cell];}
  root.ROCGps = {RoadGraph, MAJOR,approachBounds};
})(typeof window === 'undefined' ? globalThis : window);
