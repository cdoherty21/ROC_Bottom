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
const near=(a,b,d)=>Math.hypot(a[0]-b[0],a[1]-b[1])<d;
export const HIGHWAY_VISUAL_LIMITS=Object.freeze({low:{wear:320,rumble:150,signs:2,markings:320,shoulders:200},high:{wear:740,rumble:360,signs:3,markings:640,shoulders:440}});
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
function planSigns(lines,bounds,safe,limits){
 const signs=[],rampSeen=new Set();
 const sorted=lines.filter(l=>MAIN.has(l.f.tags.highway)&&['yes','1','true','-1'].includes(l.f.tags.oneway));
 for(const ramp of lines){if(!ramp.f.tags.highway.endsWith('_link'))continue;const label=exitLabel(ramp.f.tags);if(!label)continue;
  const start=oriented(ramp.f)[0];let best=null;
  for(const l of sorted){const p=nearest(l,start);if(!p||p.d>2||p.s<48||p.s>l.length+.01)continue;
   // If the upstream location belongs to a different tile than the tagged
   // exit geometry, a nearer sign is allowed at this modeled approach, not
   // a fabricated sign in an unloaded neighbouring tile.
   for(const off of [43,30]){
    const a=at(l,p.s-off),b=at(l,p.s-off-10),q=at(l,p.s-off+10);
    if(!a||!b||!q||Math.abs(a.dx*b.dy-a.dy*b.dx)>.15||Math.abs(a.dx*q.dy-a.dy*q.dx)>.15)continue;
    if(!own([a.x,a.y],bounds))continue;
    if(!best||p.d<best.d)best={l,a,d:p.d};break;
   }
  }
  if(!best)continue;
  const {l,a}=best,key=label.exit+'|'+label.refs.join(';')+'|'+Math.round(start[0]/12)+'|'+Math.round(start[1]/12);
  if(rampSeen.has(key)||signs.some(s=>near([s.x,s.y],[a.x,a.y],60)))continue;
  // Gantry placement is representative and only accepted with clear visual-only
  // shoulder supports, not a claim of a surveyed sign or support.
  const right=[a.x+a.dy*(l.half+1.25),a.y-a.dx*(l.half+1.25)],left=[a.x-a.dy*(l.half+1.25),a.y+a.dx*(l.half+1.25)];
  if(!safeSupport(right,bounds,safe))continue;
  const portal=safeSupport(left,bounds,safe);
  rampSeen.add(key);signs.push({...a,kind:portal?'portal':'cantilever',label,right,left:portal?left:null,half:l.half});
  if(signs.length>=limits.signs)return signs;
 }
 // Sparse route confirmations: no guessed cardinal direction, exits or mileage.
 for(const l of sorted){const label=routeShield(l.f.tags.ref);if(!label||l.length<100)continue;
  const step=750,phase=60+(hash(l.f.id||l.f.points[0].join(','))%550);
  for(let s=phase;s<l.length-30;s+=step){const a=at(l,s);if(!own([a.x,a.y],bounds)||signs.some(v=>near([v.x,v.y],[a.x,a.y],110)))continue;
   const right=[a.x+a.dy*(l.half+2.10),a.y-a.dx*(l.half+2.10)];
   if(!safeSupport(right,bounds,safe))continue;
   signs.push({...a,kind:'route',label,right,half:l.half});
   if(signs.length>=limits.signs)return signs;
  }
 }
 return signs;
}
export function planHighwayVisuals(features,bounds,{onRoad=()=>false,safeSupport=()=>false,low=false}={}){
 const limits=HIGHWAY_VISUAL_LIMITS[low?'low':'high'],roads=[],seen=new Set();
 for(const f of features||[]){if(!highwayRoad(f))continue;const id=f.id||f.points.map(p=>p.slice(0,2).join(',')).join(';');if(seen.has(id))continue;seen.add(id);const line=measured(f);if(line.length>4)roads.push(line);}
 const wear=[],rumble=[],markings=[],shoulders=[];
 const add=(out,limit,shape,kind,alpha)=>{if(shape&&out.length<limit)out.push({pts:shape,kind,alpha});};
 for(const l of roads){if(wear.length>=limits.wear&&rumble.length>=limits.rumble)break;const n=hash(l.f.id||l.f.points[0].join(',')),step=low?5:3;
  // Intersect actual segment envelopes first, so long off-screen source ways
  // do not incur a per-metre full-way loop in every streamed tile.
  const ranges=[];
  for(const q of l.segments){if(Math.max(q.a[0],q.b[0])+l.half<bounds[0]||Math.min(q.a[0],q.b[0])-l.half>bounds[2]||Math.max(q.a[1],q.b[1])+l.half<bounds[1]||Math.min(q.a[1],q.b[1])-l.half>bounds[3])continue;const lo=Math.max(0,Math.floor(q.start/step)*step),hi=Math.min(l.length,q.start+q.len+step);if(ranges.length&&ranges.at(-1)[1]>=lo)ranges.at(-1)[1]=Math.max(hi,ranges.at(-1)[1]);else ranges.push([lo,hi]);}
  for(const [start,end] of ranges)for(let k=start;k<end&&k<l.length&&(wear.length<limits.wear||rumble.length<limits.rumble);k+=step){const a=at(l,k),b=at(l,Math.min(l.length,k+step));
   if(!a||!b||Math.hypot(b.x-a.x,b.y-a.y)<.2)continue;
   if(Math.max(a.x,b.x)+l.half<bounds[0]||Math.min(a.x,b.x)-l.half>bounds[2]||Math.max(a.y,b.y)+l.half<bounds[1]||Math.min(a.y,b.y)-l.half>bounds[3])continue;
   // Avoid tight curves, ends and merge tips where the road edge becomes
   // ambiguous. Unknown exact winter treatment and wear are representative.
   if(Math.abs(a.dx*b.dy-a.dy*b.dx)>.32||k<6||b.s>l.length-6)continue;
   const variation=(hash(n+':'+Math.floor(k/34))%100)/100;
   for(const sign of [-1,1]){
    const o=sign*(l.half-.48),w=.16+variation*.30;
    if(l.half>1.45&&wear.length<limits.wear)add(wear,limits.wear,strip(a,b,o,w,bounds,onRoad),'salt',.055+variation*.11);
    if(l.half>2.1&&l.f.tags.highway==='motorway'&&rumble.length<limits.rumble)add(rumble,limits.rumble,strip(a,b,sign*(l.half-.65),.25,bounds,onRoad),'rumble',1);
   }
   if(wear.length>=limits.wear)continue;
   // Paired wear bands are subtle, not black tire streaks. Keep the verified
   // measured asphalt tone/aggregate visible under the transparent overlay.
   const lane=2*l.half/l.lanes;
   for(let i=0;i<l.lanes&&wear.length<limits.wear;i++){
    const center=-l.half+lane*(i+.5);
    if(!low||i===Math.floor(l.lanes/2))for(const off of [-.66,.66])if(wear.length<limits.wear)add(wear,limits.wear,strip(a,b,center+off,.20,bounds,onRoad),'wheel',.065+variation*.055);
    if(i>0&&wear.length<limits.wear)add(wear,limits.wear,strip(a,b,center-lane/2+.17,.045,bounds,onRoad),'seam',.15);
    if(wear.length<limits.wear&&k%step===0&&hash(n+':patch:'+Math.floor(k/step)+':'+i)%47===0)add(wear,limits.wear,strip(a,b,center,Math.min(1.8,lane*.65),bounds,onRoad),'patch',.12+variation*.08);
   }
   if(wear.length>=limits.wear&&rumble.length>=limits.rumble)break;
  }
 }
 // OSM links have source pavement, but the older streets bake omitted all
 // painted ramp edges. Add only paint supported by the mapped pavement.
 // No paint across merge mouths: skip where another carriageway overlaps the stripe.
 const overlap=(line,p)=>roads.some(other=>other!==line&&nearest(other,p)?.d<other.half+.18);
 for(const l of [...roads].sort((a,b)=>Number(b.f.tags.highway.endsWith('_link'))-Number(a.f.tags.highway.endsWith('_link')))){
  const tag=l.f.tags,link=tag.highway.endsWith('_link'),one=['yes','1','true','-1'].includes(tag.oneway);
  if(!one)continue;
  for(const q of l.segments){
   if(Math.max(q.a[0],q.b[0])+l.half<bounds[0]||Math.min(q.a[0],q.b[0])-l.half>bounds[2]||Math.max(q.a[1],q.b[1])+l.half<bounds[1]||Math.min(q.a[1],q.b[1])-l.half>bounds[3])continue;
   for(let k=Math.max(q.start,Math.ceil(q.start/3)*3);k<q.start+q.len&&markings.length<limits.markings;k+=3){
    const a=at(l,k),b=at(l,Math.min(q.start+q.len,k+3));if(!a||!b||b.s-a.s<.35)continue;
    if(k<5||b.s>l.length-5)continue;
    if(Math.max(a.x,b.x)+l.half+2<bounds[0]||Math.min(a.x,b.x)-l.half-2>bounds[2]||Math.max(a.y,b.y)+l.half+2<bounds[1]||Math.min(a.y,b.y)-l.half-2>bounds[3])continue;
    for(const side of [-1,1]){
      // Shoulders are representative widths where pavement tags give no
      // dimensions. Keep the original lane polygon intact; only extend a
      // narrow clear verge and never extend through other paved surfaces.
      const ext=link?.62:side===1?.72:1.50,point=(v,o)=>[v.x-v.dy*o,v.y+v.dx*o];
      if(shoulders.length<limits.shoulders&&k>12&&b.s<l.length-12&&
         [a,at(l,(a.s+b.s)/2),b].every(v=>safeSupport(...point(v,side*(l.half+ext)))&&safeSupport(...point(v,side*(l.half+ext*.65+.25))))){
        const inner=side*(l.half-.045),outer=side*(l.half+ext);
        const edge=clipped([offsetPoint(a,inner,0),offsetPoint(a,outer,1),offsetPoint(b,outer,1),offsetPoint(b,inner,0)],bounds);
        if(edge.length>=3)shoulders.push(edge);
      }
      if(!link&&side===-1)continue;
      const o=side*(l.half-.2),p=[a.x-a.dy*o,a.y+a.dx*o],r=[b.x-b.dy*o,b.y+b.dx*o];
      if(overlap(l,p)||overlap(l,r))continue;
      const pts=strip(a,b,o,.14,bounds,onRoad);
      if(pts&&markings.length<limits.markings)markings.push({pts,kind:side===1?'yellow':'white',alpha:1,way:l.f.id});
    }
   }
  }
 }
 return {wear,rumble,markings,shoulders,signs:planSigns(roads,bounds,safeSupport,limits)};
}
// End-joint render positions for mapped road bridge extent only. Expansion
// joints themselves are representative; do not assert measured locations.
export function bridgeVisualJoints(points){
 if(!Array.isArray(points)||points.length<2)return[];
 const p=points.at(-1),length=Number(p[3]);if(!Number.isFinite(length)||length<5)return[];
 return [Math.min(.85,length*.12),length-Math.min(.85,length*.12)];
}
