// Parking paint from actual mapped geometry. Exact bay polygons take precedence.
// When only parking aisles are mapped, use conservative standard-size bay estimates
// adjacent to those aisles, not a grid across every unverified parking lot.
// Pure planner: no physics, collision, car instances or map mutations.
const EPS=1e-6, WIDTH=2.6, DEPTH=5.3, CLEARANCE=.22, HALF_PAINT=.055;
const point=(x,y)=>[x,y];
const ringBounds=r=>[Math.min(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),Math.max(...r.map(p=>p[0])),Math.max(...r.map(p=>p[1]))];
const inBox=(p,b,pad=0)=>p[0]>=b[0]-pad&&p[0]<=b[2]+pad&&p[1]>=b[1]-pad&&p[1]<=b[3]+pad;
function inRing(p,r){
  let yes=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){
    const a=r[i],b=r[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
function polygons(f){
  const g=f.geometry;
  if(g?.type==='Polygon')return [g.coordinates];
  if(g?.type==='MultiPolygon')return g.coordinates;
  const p=f.points||[];return p.length>=4&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1]?[[p]]:[];
}
function index(polys){
  return polys.filter(p=>p[0]?.length>=3).map(rings=>({rings,bounds:ringBounds(rings[0])}));
}
const within=(p,poly)=>inBox(p,poly.bounds)&&inRing(p,poly.rings[0])&&!poly.rings.slice(1).some(r=>inRing(p,r));
const has=(p,items)=>items.some(poly=>within(p,poly));
function pointDistance(p,a,b){
  const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y;if(!l)return Math.hypot(p[0]-a[0],p[1]-a[1]);
  const t=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/l));
  return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
}
function near(p,poly,dist){
  if(!inBox(p,poly.bounds,dist))return false;
  if(within(p,poly))return true;
  return poly.rings.some(r=>r.some((q,i)=>pointDistance(p,q,r[(i+1)%r.length])<dist));
}
function close(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])<EPS;}
function trim(r){return r.length>1&&close(r[0],r.at(-1))?r.slice(0,-1):r;}
function clipSegment(a,b,r){
  let lo=0,hi=1;const dx=b[0]-a[0],dy=b[1]-a[1];
  for(const [p,q] of [[-dx,a[0]-r[0]],[dx,r[2]-a[0]],[-dy,a[1]-r[1]],[dy,r[3]-a[1]]]){
    if(Math.abs(p)<EPS){if(q<0)return null;continue;}
    const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>=hi)return null;
  }
  return [point(a[0]+dx*lo,a[1]+dy*lo),point(a[0]+dx*hi,a[1]+dy*hi)];
}
const openParking=t=>t.amenity==='parking'&&!['underground','multi-storey','rooftop','garage','street_side','lane'].includes(t.parking)&&!['gravel','grass','dirt','ground','unpaved'].includes(t.surface);
const mappedAisle=t=>t.service==='parking_aisle'&&(!t.bridge||t.bridge==='no')&&(!t.tunnel||t.tunnel==='no')&&(!t.layer||Number(t.layer)===0);
/** Output line segments in world metres, clipped uniquely to one chunk.
 *  streets rings are local to the chunk; features geometry is global.
 */
export function parkingMarkings(features,streets,bounds){
  const [x0,y0,x1,y1]=bounds, local=kind=>index(streets.filter(s=>kind.includes(s.kind)).map(s=>s.rings.map(r=>r.map(([x,y])=>point(x+x0,y+y0)))));
  const paved=local(['parking']);
  if(!paved.length)return [];
  const forbidden=local(['road','sidewalk','plaza','grass']);
  const lots=index(features.filter(f=>openParking(f.tags||{})).flatMap(polygons));
  if(!lots.length)return [];
  const buildings=index(features.filter(f=>f.kind==='building').flatMap(polygons));
  const mapped=features.filter(f=>f.tags?.amenity==='parking_space'&&(!f.tags.layer||Number(f.tags.layer)===0)&&f.tags.covered!=='yes');
  const actual=index(mapped.flatMap(polygons));
  const points=mapped.filter(f=>!polygons(f).length).map(f=>f.points?.[0]).filter(Boolean);
  const lines=[],seen=new Set();
  const localClear=p=>has(p,paved)&&!has(p,forbidden)&&!buildings.some(b=>near(p,b,CLEARANCE));
  function visibleClear(p){
    // Points outside this clipped chunk are checked against the real complete lot
    // but not against unavailable clipped street polygons in the next chunk.
    return has(p,lots)&&(!inBox(p,bounds)||localClear(p));
  }
  function add(a,b,source){
    const clipped=clipSegment(a,b,bounds);if(!clipped)return;
    const [p,q]=clipped,L=Math.hypot(q[0]-p[0],q[1]-p[1]);
    if(L<.12)return;
    const nx=-(q[1]-p[1])/L*HALF_PAINT,ny=(q[0]-p[0])/L*HALF_PAINT;
    const n=Math.max(1,Math.ceil(L/.45));
    for(let j=0;j<=n;j++){
      const k=(j+.001)/(n+.002),c=point(p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k);
      for(const sign of [-1,1])if(!visibleClear(point(c[0]+nx*sign,c[1]+ny*sign)))return;
    }
    const key=[p,q].map(z=>z.map(v=>Math.round(v*20)).join(',')).sort().join(':');
    if(seen.has(key))return;seen.add(key);lines.push({a:p,b:q,source});
  }
  // Real mapped parking-space polygons: longest two sides of a regular bay.
  // No assumed opening direction or decorative blue symbol for disabled stalls.
  for(const poly of actual){
    const r=trim(poly.rings[0]);if(r.length!==4)continue;
    const e=r.map((p,i)=>({p,q:r[(i+1)%4],length:Math.hypot(p[0]-r[(i+1)%4][0],p[1]-r[(i+1)%4][1])})).sort((a,b)=>b.length-a.length);
    if(e[0].length<2.5||e[0].length>9||e[2].length<1.5||e[2].length>5)continue;
    for(const edge of e.slice(0,2))add(edge.p,edge.q,'mapped');
  }
  // Only alongside a mapped parking aisle. Preserve an unobstructed >=6m
  // manoeuvring corridor even where OSM's estimated service-road ribbon is narrow.
  const aisles=features.filter(f=>mappedAisle(f.tags||{})&&f.points?.length>=2), accepted=[];
  for(const f of aisles){
    const tags=f.tags||{},raw=Number(tags.width),half=Math.max(3,(raw>0&&raw<=20?raw:3)/2);
    // Only remove redundant vertices along the same straight run. Keep
    // corners and reversals so the existing bend clearances still apply.
    const path=[];
    for(const q of f.points){
      const b=path.at(-1),a=path.at(-2);
      if(b&&close(b,q))continue;
      if(a&&pointDistance(b,a,q)<EPS)path.pop();
      path.push(q);
    }
    let run=0,total=0;
    for(let i=1;i<path.length;i++)total+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
    for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy);
      if(L<WIDTH+2){run+=L;continue;}
      const u=dx/L,v=dy/L;
      for(let d=Math.ceil((run+1.5)/WIDTH)*WIDTH-run;d+WIDTH<=L-1.5;d+=WIDTH){
        if(run+d<4||run+d+WIDTH>total-4)continue;
        for(const side of [-1,1]){
          const at=(along,off)=>point(p[0]+u*(d+along)-v*off*side,p[1]+v*(d+along)+u*off*side);
          const start=half+.25, end=start+DEPTH, centre=at(WIDTH/2,(start+end)/2);
          if(!inBox(centre,bounds,DEPTH+WIDTH))continue;
          // Entire bay on the full lot, including its corners. No invented bays
          // through buildings, mapped stalls, crossing aisles or driveways.
          let fit=true;
          for(let a=0;a<=WIDTH+.0001&&fit;a+=WIDTH/4)for(let t=start;t<=end+.0001;t+=DEPTH/5){
            const c=at(a,t);
            if(!visibleClear(c)||actual.some(s=>near(c,s,.4))||points.some(k=>Math.hypot(c[0]-k[0],c[1]-k[1])<2.2)||accepted.some(b=>near(c,b,.04))){fit=false;break;}
          }
          if(!fit)continue;
          const ring=[at(.04,start+.04),at(WIDTH-.04,start+.04),at(WIDTH-.04,end-.04),at(.04,end-.04)];
          accepted.push({rings:[ring],bounds:ringBounds(ring)});
          add(at(0,start),at(0,end),'aisle-estimate');add(at(WIDTH,start),at(WIDTH,end),'aisle-estimate');
        }
      }
      run+=L;
    }
  }
  return lines;
}
