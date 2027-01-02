// Representative interstate visual dressing from mapped public road tags.
// Does not change road geometry, terrain, collision, routing or lane widths.
// Data-derived text is not a survey of sign location; decoration positions are generated.
const HIGHWAY=new Set(['motorway','motorway_link','trunk','trunk_link']);
const MAIN=new Set(['motorway','trunk']);
const yes=v=>!!v&&v!=='no';
const validPoint=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const own=(p,b)=>p[0]>=b[0]&&p[0]<b[2]&&p[1]>=b[1]&&p[1]<b[3];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(a,b,d)=>Math.hypot(a[0]-b[0],a[1]-b[1])<d;
export const HIGHWAY_VISUAL_LIMITS=Object.freeze({low:{wear:3600,rumble:700,signs:5,markings:3200,shoulders:1100,lights:12,markers:5,delineators:12},high:{wear:5200,rumble:900,signs:7,markings:4200,shoulders:1400,lights:18,markers:8,delineators:20}});
// The cross-section of an expressway in New York State: 12 ft (3.7 m) lanes, a 10 ft outer and a 4 ft inner shoulder; a one-lane ramp is 15 ft wide.
// The mapped centre line is kept; widths per road are typical standards, not measured.
export function highwayLayout(tags={}){
 const link=String(tags.highway||'').endsWith('_link'),lanes=clamp(Math.floor(Number(tags.lanes)||(link?1:2)),1,6),lane=lanes===1?4.6:3.7;
 return {link,lanes,lane,edge:lanes*lane/2,left:link?.9:1.2,right:link?1.8:3};
}
const isOneway=t=>['yes','1','true','-1'].includes(t?.oneway);
// Tells whether a point lies on a one-way expressway or ramp (the older baked lane paint there is replaced); the last 14 m of a ramp keep theirs (stop lines).
export function highwayPaintIndex(features){
 const cells=new Map();
 for(const f of features||[]){if(!highwayRoad(f)||!isOneway(f.tags))continue;const l=measured(f),L=highwayLayout(f.tags);if(l.length<20)continue;
  for(const q of l.segments){const r=L.edge+L.right+.6;for(let i=Math.floor((Math.min(q.a[0],q.b[0])-r)/16);i<=Math.floor((Math.max(q.a[0],q.b[0])+r)/16);i++)for(let j=Math.floor((Math.min(q.a[1],q.b[1])-r)/16);j<=Math.floor((Math.max(q.a[1],q.b[1])+r)/16);j++){const k=i+':'+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push([q,r,l.length,L.link,L.edge+1.2]);}}}
 // verge: the paved shoulders too (sidewalks and kerbs baked there do not exist beside an expressway)
 return (x,y,verge=false)=>(cells.get(Math.floor(x/16)+':'+Math.floor(y/16))||[]).some(([q,r,len,link,paint])=>{const u=(x-q.a[0])*q.dx+(y-q.a[1])*q.dy;if(u<-.01||u>q.len+.01||link&&q.start+u>len-14)return false;return Math.abs((y-q.a[1])*q.dx-(x-q.a[0])*q.dy)<(verge?r:paint);});
}
// Identical width assumption to world_streets.py road_width for these roads,
// not vehicle_physics or any change to the baked surfaces.
// Y-binned ray tests for already mapped, clipped road polygons. The renderer
// keeps its existing onRoad predicate unchanged; only visual dressing uses
// this index to avoid repeatedly scanning all thousands of outline vertices.
export function roadVisualIndex(polygons,cell=8){
 const rings=(polygons||[]).map(rs=>rs.map(r=>{
   const rows=new Map();let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[i],b=r[j];minX=Math.min(minX,a[0]);maxX=Math.max(maxX,a[0]);minY=Math.min(minY,a[1]);maxY=Math.max(maxY,a[1]);
    if(Math.abs(a[1]-b[1])<1e-9)continue;
    for(let k=Math.floor(Math.min(a[1],b[1])/cell);k<=Math.floor(Math.max(a[1],b[1])/cell);k++){if(!rows.has(k))rows.set(k,[]);rows.get(k).push([a,b]);}
   }
   return {rows,minX,maxX,minY,maxY};
  }));
 const inside=(x,y,r)=>{if(x<r.minX||x>r.maxX||y<r.minY||y>r.maxY)return false;let yes=false;for(const [a,b] of r.rows.get(Math.floor(y/cell))||[])if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;return yes;};
 return (x,y)=>rings.some(rs=>rs.length&&inside(x,y,rs[0])&&!rs.slice(1).some(r=>inside(x,y,r)));
}
export function highwayVisualWidth(tags={}){
 const w=Number(tags.width), l=Number(tags.lanes);return w>0&&w<=20?w:(l>0&&l<=10?l:2)*3.3;
}
function highwayRoad(f){
 const t=f?.tags||{};return f?.kind==='road'&&HIGHWAY.has(t.highway)&&!yes(t.bridge)&&!yes(t.tunnel)&&!Number(t.layer)&&t.indoor!=='yes'&&!['no','private'].includes(t.access)&&Array.isArray(f.points)&&f.points.length>=2&&f.points.every(validPoint);
}
function oriented(f){return f.tags?.oneway==='-1'?[...f.points].reverse():f.points;}
function measured(f){
 const pts=oriented(f),segments=[];let length=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<.05)continue;segments.push({a,b,dx:dx/len,dy:dy/len,len,start:length});length+=len;}
 return {f,segments,length,half:highwayVisualWidth(f.tags)/2,lanes:clamp(Math.floor(Number(f.tags.lanes)||2),1,6)};
}
function at(line,s){
 s=clamp(s,0,line.length);let lo=0,hi=line.segments.length-1;while(lo<hi){const mid=(lo+hi)>>1,v=line.segments[mid];if(s<=v.start+v.len+.001)hi=mid;else lo=mid+1;}const q=line.segments[lo];if(!q)return null;
 const d=clamp(s-q.start,0,q.len);return {x:q.a[0]+q.dx*d,y:q.a[1]+q.dy*d,dx:q.dx,dy:q.dy,s};
}
function nearest(line,p){
 let best=null;for(const q of line.segments){const u=clamp((p[0]-q.a[0])*q.dx+(p[1]-q.a[1])*q.dy,0,q.len),x=q.a[0]+q.dx*u,y=q.a[1]+q.dy*u,d=Math.hypot(x-p[0],y-p[1]);
  if(!best||d<best.d)best={d,s:q.start+u};}return best;
}
function offsetPoint(p,offset,t){return [p.x-p.dy*offset,p.y+p.dx*offset,p.s,t];}
function clipped(poly,b){
 const lerp=(a,c,t)=>a.map((v,i)=>v+(c[i]-v)*t);
 for(const [dim,v,lower] of [[0,b[0],true],[0,b[2],false],[1,b[1],true],[1,b[3],false]]){
  const input=poly;poly=[];if(!input.length)break;
  for(let i=0;i<input.length;i++){const c=input[i],a=input[(i+input.length-1)%input.length],inside=p=>lower?p[dim]>=v:p[dim]<=v;
   if(inside(c)!==inside(a))poly.push(lerp(a,c,(v-a[dim])/(c[dim]-a[dim])));if(inside(c))poly.push(c);}
 }return poly;
}
function strip(a,b,o,w,bounds,onRoad){
 const pts=clipped([offsetPoint(a,o+w/2,1),offsetPoint(a,o-w/2,0),offsetPoint(b,o-w/2,0),offsetPoint(b,o+w/2,1)],bounds);if(pts.length<3)return null;
 // Points just inside each clipped polygon avoid the undefined exact border of
 // the source polygon, but a patch may never leak across a shoulder or ramp.
 const c=pts.reduce((p,q)=>[p[0]+q[0]/pts.length,p[1]+q[1]/pts.length],[0,0]);
 return onRoad(...c)&&pts.every(p=>onRoad(p[0]*.985+c[0]*.015,p[1]*.985+c[1]*.015))?pts:null;
}
const cleanText=(v,n=36)=>typeof v==='string'?v.replace(/[^\p{L}\p{N} .,'&\-()/]/gu,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const list=v=>typeof v==='string'?v.split(';').map(s=>cleanText(s)).filter(Boolean).slice(0,2):[];
// Use only actual mapped route references; do not infer local direction.
export function routeShield(text){
 if(typeof text!=='string')return null;const m=text.trim().match(/^(I|NY|US)[ -]?(\d{1,3}[A-Z]?)(?:\s+(North|South|East|West))?$/i);
 return m?{system:m[1].toUpperCase(),number:m[2].toUpperCase(),direction:m[3]?m[3].toUpperCase():''}:null;
}
export function exitLabel(tags={}){
 const exit=cleanText(tags['junction:ref'],12),refs=list(tags['destination:ref']),names=list(tags.destination);
 if(!exit||!/^\d+[A-Za-z]?$/.test(exit)||(!refs.length&&!names.length))return null;
 return {exit,refs,names};
}
function safeSupport(pos,bounds,safe){return own(pos,bounds)&&safe(...pos);}
const exitOnly=t=>{const v=String(t?.['turn:lanes']||'').split('|').at(-1);return v==='slight_right'||v==='right';};
// Overhead signs read exactly what the public map records for that road: exit numbers, route numbers, places, and which lane leads where. Where the map has
// no destination there is no sign. Where along the road a gantry stands is representative.
function planSigns(lines,bounds,safe,limits){
 const signs=[],rampSeen=new Set(),sorted=lines.filter(l=>MAIN.has(l.f.tags.highway)&&isOneway(l.f.tags));
 // a leg stands on the first clear spot outside the shoulder: the verge itself, or a little farther out
 const supports=(l,a)=>{
  // Check both truss footings (front and rear), not just the centre of
  // a pole. A safe median can carry a left cantilever when the verge
  // is blocked; never put a leg in a lane or over a retaining wall.
  const find=(o,sg)=>{for(const e of [1.3,2.6,4.2,6]){
    const p=[a.x-a.dy*(o+e)*sg,a.y+a.dx*(o+e)*sg];
    if([0,.28,1.18].every(f=>safeSupport([p[0]+a.dx*f,p[1]+a.dy*f],bounds,safe)))return p;
  }return null;};
  return {right:find(l.edge+l.layout.right,-1),left:find(l.edge+l.layout.left,1)};
 };
 for(const ramp of lines){if(!ramp.f.tags.highway.endsWith('_link'))continue;const label=exitLabel(ramp.f.tags);if(!label)continue;
  const start=oriented(ramp.f)[0];let best=null;
  for(const l of sorted){const p=nearest(l,start);if(!p||p.d>2||p.s<34||p.s>l.length+.01)continue;
   const offsets=[43,30,22,56,68].filter(off=>p.s>=off+10);
   if(!offsets.slice(0,2).some(off=>{const a=at(l,p.s-off);return a&&own([a.x,a.y],bounds);}))continue;
   for(const off of offsets){
    const a=at(l,p.s-off),b=at(l,p.s-off-10),q=at(l,p.s-off+10);
    if(!a||!b||!q||Math.abs(a.dx*b.dy-a.dy*b.dx)>.15||Math.abs(a.dx*q.dy-a.dy*q.dx)>.15)continue;
    if(!own([a.x,a.y],bounds))continue;
    const mount=supports(l,a);if(!mount.right&&!mount.left)continue;
    if(!best||p.d<best.d)best={l,a,d:p.d,mount};break;
   }
  }
  if(!best)continue;
  const {l,a,mount}=best,key=label.exit+'|'+label.refs.join(';')+'|'+Math.round(start[0]/12)+'|'+Math.round(start[1]/12);
  if(rampSeen.has(key)||signs.some(s=>near([s.x,s.y],[a.x,a.y],60)))continue;
  const {right,left}=mount,portal=!!(right&&left),only=exitOnly(l.f.tags);
  rampSeen.add(key);signs.push({...a,kind:portal?'portal':'cantilever',label,right,left,sourceWay:l.f.id,half:l.edge,panels:[{...label,only,arrow:'exit',off:-l.edge+(only?l.layout.lane/2:l.layout.lane*.45)}]});
  if(signs.length>=limits.signs)return signs;
 }
 // Lane-by-lane signs: one panel over each group of lanes that share a destination.
 for(const l of lines){const t=l.f.tags,by=typeof t['destination:lanes']==='string'?t['destination:lanes'].split('|'):null;if(!by||!isOneway(t)||by.length!==l.lanes||l.length<24)continue;
  const refs=String(t['destination:ref:lanes']||'').split('|'),groups=[];by.forEach((v,i)=>{const r=refs.length===by.length&&refs[i]!=='none'?refs[i]:'',k=v+'#'+r,g=groups.at(-1);if(g&&g.k===k)g.to=i;else groups.push({k,v,r,from:i,to:i});});
  const panels=groups.map(g=>({exit:'',refs:list(g.r),names:list(g.v),only:false,arrow:'down',lanes:g.to-g.from+1,off:l.edge-l.layout.lane*((g.from+g.to+1)/2)})).filter(p=>p.names.length||p.refs.length);if(!panels.length)continue;
  const anchor=at(l,Math.min(40,l.length*.4));if(!anchor||!own([anchor.x,anchor.y],bounds))continue;
  for(const s of [...new Set([Math.min(40,l.length*.4),l.length*.25,l.length*.55,l.length*.7])]){const a=at(l,s);if(!a||!own([a.x,a.y],bounds)||signs.some(v=>near([v.x,v.y],[a.x,a.y],45)))continue;const {right,left}=supports(l,a);if(!right&&!left)continue;const portal=!!(right&&left);
   signs.push({...a,kind:portal?'portal':'cantilever',label:panels[0],right,left,sourceWay:l.f.id,half:l.edge,panels});break;}
  if(signs.length>=limits.signs)return signs;
 }
 // Sparse route confirmations: no guessed cardinal direction, exits or mileage.
 for(const l of sorted){const label=routeShield(l.f.tags.ref);if(!label||l.length<100)continue;
  const step=750,phase=60+(hash(l.f.id||l.f.points[0].join(','))%550);
  for(let s=phase;s<l.length-30;s+=step){const a=at(l,s);if(!own([a.x,a.y],bounds)||signs.some(v=>near([v.x,v.y],[a.x,a.y],110)))continue;
   const o=l.edge+l.layout.right+1.6,right=[a.x+a.dy*o,a.y-a.dx*o];
   if(!safeSupport(right,bounds,safe))continue;
   signs.push({...a,kind:'route',label,right,half:l.edge});
   if(signs.length>=limits.signs)return signs;
  }
 }
 return signs;
}
export function planHighwayVisuals(features,bounds,{onRoad=()=>false,safeSupport=()=>false,low=false}={}){
 const limits=HIGHWAY_VISUAL_LIMITS[low?'low':'high'],roads=[],seen=new Set();
 for(const f of features||[]){if(!highwayRoad(f))continue;const id=f.id||f.points.map(p=>p.slice(0,2).join(',')).join(';');if(seen.has(id))continue;seen.add(id);const line=measured(f);if(line.length>4){line.layout=highwayLayout(f.tags);line.lanes=line.layout.lanes;line.edge=line.layout.edge;line.n=hash(id);roads.push(line);}}
 // Where two stretches of the same road meet with different lane counts the edge runs over gradually, 30 m on each side.
 for(const l of roads)for(const e of [0,1]){const p=e?l.segments.at(-1).b:l.segments[0].a,o=roads.filter(r=>r!==l&&r.layout.link===l.layout.link&&dist(e?r.segments[0].a:r.segments.at(-1).b,p)<.8);l[e?'next':'prev']=o.length===1?(o[0].edge+l.edge)/2:l.edge;}
 const edgeAt=(l,s)=>{const T=Math.min(30,l.length/2),a=s<T?l.prev+(l.edge-l.prev)*s/T:l.edge;return l.length-s<T?l.next+(l.edge-l.next)*(l.length-s)/T:a;};
 const touches=(a,b,r)=>!(Math.max(a.x,b.x)+r<bounds[0]||Math.min(a.x,b.x)-r>bounds[2]||Math.max(a.y,b.y)+r<bounds[1]||Math.min(a.y,b.y)-r>bounds[3]);
 const wear=[],rumble=[],markings=[],shoulders=[],lights=[],markers=[],delineators=[];
 const band=(a,b,oa,ob,w)=>{const p=clipped([offsetPoint(a,oa+w/2,1),offsetPoint(a,oa-w/2,0),offsetPoint(b,ob-w/2,0),offsetPoint(b,ob+w/2,1)],bounds);return p.length<3?null:p;};
 const put=(out,limit,pts,kind,alpha=1,way)=>{if(pts&&out.length<limit)out.push(way?{pts,kind,alpha,way}:{pts,kind,alpha});};
 const clear=(line,p)=>!roads.some(o=>{if(o===line)return false;const n=nearest(o,p);return n&&n.s>.02&&n.s<o.length-.02&&n.d<edgeAt(o,n.s)+.12;});
 const walk=(l,step,fn)=>{const r=l.edge+6;for(let k=0;k<l.length-.3;k+=step){const a=at(l,k),b=at(l,Math.min(l.length,k+step));if(a&&b&&b.s-a.s>.3&&touches(a,b,r))fn(a,b,k);}};
 for(const l of roads){if(!isOneway(l.f.tags))continue;const L=l.layout,t=l.f.tags,slab=t.surface==='concrete',main=MAIN.has(t.highway);
  const paved=(a,b)=>onRoad((a.x+b.x)/2,(a.y+b.y)/2);
  // ---- Worn surface. Wheel tracks, sealed joints, patches and salt are typical for the region; where each one lies is generated, never claimed as surveyed.
  walk(l,6,(a,b,k)=>{if(!paved(a,b))return;const ea=edgeAt(l,a.s),eb=edgeAt(l,b.s),v=(hash(l.n+':'+Math.floor(k/36))%100)/100;
   if(slab)put(wear,limits.wear,band(a,b,0,0,2*Math.min(ea,eb)+.3),'slab',.30+.10*v);
   for(let i=0;i<L.lanes;i++){const c=i+.5,ca=ea-2*ea*c/L.lanes,cb=eb-2*eb*c/L.lanes;for(const o of [-.86,.86])put(wear,limits.wear,band(a,b,ca+o,cb+o,.62),'wheel',.15+.11*v);
    if(i)put(wear,limits.wear,band(a,b,ea-2*ea*i/L.lanes+.17,eb-2*eb*i/L.lanes+.17,.06),'seam',.5);
    if(hash(l.n+':p:'+k+':'+i)%23===0){const h=hash(l.n+':q:'+k+':'+i),w=1.5+h%16/10,m=at(l,Math.min(l.length,k+2+h%40/10)),n=at(l,Math.min(l.length,k+6.5+h%55/10));if(m&&n&&n.s-m.s>1){const o=ca+(h%7-3)*.1;put(wear,limits.wear,band(m,n,o,o,w),h%3?'patch':'pale',.34+.16*v);for(const s of [-1,1])put(wear,limits.wear,band(m,n,o+s*w/2,o+s*w/2,.07),'seam',.6);}}}
   // Salt dries pale on the shoulders, thickest along the foot of the barrier.
   for(const [o,w,al] of [[ea+.9,1.1,.13],[ea+L.left-.2,.55,.3],[-(ea+.9),1.1,.11],[-(ea+L.right-.4),.9,.24]])put(wear,limits.wear,band(a,b,o,o+(eb-ea)*Math.sign(o),w),'salt',al*(.65+.6*v));});
  // Sealed joints: every 6 m on concrete slabs, at cracks some way apart on asphalt.
  for(let k=8;k<l.length-4;){const a=at(l,k);if(own([a.x,a.y],bounds)&&paved(a,a)){const e=edgeAt(l,k)+.5,n=slab?1:4,h=hash(l.n+':j:'+Math.round(k));let o0=e,j0=0;for(let i=1;i<=n;i++){const o1=e-2*e*i/n,j1=slab?0:((h>>(i*3))%7-3)*.11,u=at(l,k+j0),v=at(l,k+j1),w=slab?.035:.05;const P=(p,o,d)=>[p.x+p.dx*d-p.dy*o,p.y+p.dy*d+p.dx*o,p.s,.5];put(wear,limits.wear,clipped([P(u,o0,-w),P(v,o1,-w),P(v,o1,w),P(u,o0,w)],bounds),'seam',slab?.5:.62);o0=o1;j0=j1;}}k+=slab?6.1:13+hash(l.n+':g:'+Math.round(k))%160/10;}
  // ---- Shoulders, edge lines, lane lines, milled rumble strips, drain grates
  walk(l,3,(a,b,k)=>{const ea=edgeAt(l,a.s),eb=edgeAt(l,b.s),pav=paved(a,b);
   for(const side of [1,-1]){const ext=side>0?L.left:L.right,P=(p,o)=>[p.x-p.dy*o,p.y+p.dx*o],m=at(l,(a.s+b.s)/2),free=pav&&clear(l,P(a,side*(ea+.1)))&&clear(l,P(b,side*(eb+.1)));
    if(!free)continue;
    if(shoulders.length<limits.shoulders&&![.35,.75,1].some(u=>onRoad(...P(m,side*(ea+ext*u)))&&!clear(l,P(m,side*(ea+ext*u))))){const q=[offsetPoint(a,side*(l.half-.05),0),offsetPoint(a,side*(ea+ext),1),offsetPoint(b,side*(eb+ext),1),offsetPoint(b,side*(l.half-.05),0)],c=clipped(q,bounds);if(c.length>=3)shoulders.push(c);}
    put(markings,limits.markings,band(a,b,side*(ea-.02),side*(eb-.02),.15),side>0?'yellow':'white',1,l.f.id);
    if(main&&k>12&&b.s<l.length-12)put(rumble,limits.rumble,band(a,b,side*(ea+.42),side*(eb+.42),.4),'rumble');}
   if(pav&&Math.floor(k/3+.01)%4===0)for(let i=1;i<L.lanes;i++)put(markings,limits.markings,band(a,b,ea-2*ea*i/L.lanes,eb-2*eb*i/L.lanes,.15),'white',1,l.f.id);});
  if(main)for(let k=20+l.n%25;k<l.length-15;k+=42){const a=at(l,k),b=at(l,k+.62),o=edgeAt(l,k)+L.left-.3;if(a&&b&&paved(a,b)&&clear(l,[a.x-a.dy*o,a.y+a.dx*o]))put(markings,limits.markings,band(a,b,o,o,.46),'grate');}
  // Representative reflective ramp delineators, never on the road/gore,
  // bridge/tunnel or an adjoining pavement. Batched and bounded per chunk.
  if(L.link)for(let k=18+(l.n%10);k<l.length-24&&delineators.length<limits.delineators;k+=28){
    const a=at(l,k),e=edgeAt(l,k);
    if(!a||!onRoad(a.x,a.y))continue;
    for(const side of [-1,1]){
      if(delineators.length>=limits.delineators)break;
      const ext=side>0?L.left:L.right,offset=side*(e+ext+.64),p=[a.x-a.dy*offset,a.y+a.dx*offset];
      if(own(p,bounds)&&safeSupport(...p)&&clear(l,p))delineators.push({x:p[0],y:p[1],dx:a.dx,dy:a.dy,side,way:l.f.id});
    }
  }
  // ---- Posts beside the road: route markers each tenth of a mile; cobra-head lights on the city expressways.
  if(main){const route=routeShield(t.ref),city=t.name==='Inner Loop'||t.lit==='yes'||/^I 490$/.test(t.ref||'');
   for(let k=30+l.n%90;k<l.length-10&&markers.length<limits.markers;k+=161){const a=at(l,k),o=edgeAt(l,k)+L.right+.95,p=[a.x+a.dy*o,a.y-a.dx*o];if(route&&safeSupport(...p)&&own(p,bounds))markers.push({x:p[0],y:p[1],dx:a.dx,dy:a.dy,text:route.number});}
   if(city)for(let k=18+l.n%40;k<l.length-8&&lights.length<limits.lights;k+=64){const a=at(l,k),o=edgeAt(l,k)+L.right+2.3,p=[a.x+a.dy*o,a.y-a.dx*o];if(own(p,bounds)&&Math.hypot(p[0]+700,p[1]-550)<5200&&safeSupport(...p))lights.push({x:p[0],y:p[1],dx:a.dx,dy:a.dy});}}
 }
 // ---- Gore at an exit or entrance: the wedge between the two edge lines is paved and hatched with faded chevrons.
 for(const l of roads){if(!l.layout.link||!isOneway(l.f.tags))continue;for(const rev of [0,1]){const S=s=>rev?l.length-s:s,p0=at(l,S(0));
  for(const m of roads){if(m===l||!isOneway(m.f.tags))continue;const n0=nearest(m,[p0.x,p0.y]);if(!n0||n0.d>2.5)continue;let last=null;
   for(let s=6;s<Math.min(130,l.length-2);s+=3){const a=at(l,S(s)),n=nearest(m,[a.x,a.y]);if(!n||n.s<.1||n.s>m.length-.1){last=null;continue;}const q=at(m,n.s),sg=Math.sign(q.dx*(a.y-q.y)-q.dy*(a.x-q.x))||1,em=edgeAt(m,n.s)*sg,el=-edgeAt(l,S(s))*sg,A=[q.x-q.dy*em,q.y+q.dx*em],B=[a.x-a.dy*el,a.y+a.dx*el],gap=((B[0]-A[0])*-q.dy+(B[1]-A[1])*q.dx)*sg;
    if(gap<.35||gap>6.5){if(gap>6.5)break;last=null;continue;}
    if(last){const c=clipped([[...last.A,0,0],[...last.B,0,1],[...B,0,1],[...A,0,0]],bounds);if(c.length>=3&&shoulders.length<limits.shoulders)shoulders.push(c);
     if(gap>.9&&Math.round(s/3)%2===0){const f=rev?-1:1,M=[(A[0]+B[0])/2-q.dx*gap*.45*f,(A[1]+B[1])/2-q.dy*gap*.45*f],w=.24;for(const E of [A,B])put(markings,limits.markings,clipped([[E[0]-q.dx*w,E[1]-q.dy*w,0,0],[M[0]-q.dx*w,M[1]-q.dy*w,1,0],[M[0]+q.dx*w,M[1]+q.dy*w,1,1],[E[0]+q.dx*w,E[1]+q.dy*w,0,1]],bounds),'gore');}}
    last={A,B};}
  }}}
 return {wear,rumble,markings:markings.filter(m=>m.pts?.length>=3),shoulders,lights,markers,delineators,signs:planSigns(roads,bounds,safeSupport,limits)};
}
// End-joint render positions for mapped road bridge extent only. Expansion
// joints themselves are representative; do not assert measured locations.
export function bridgeVisualJoints(points){
 if(!Array.isArray(points)||points.length<2)return[];
 const p=points.at(-1),length=Number(p[3]);if(!Number.isFinite(length)||length<5)return[];
 return [Math.min(.85,length*.12),length-Math.min(.85,length*.12)];
}
