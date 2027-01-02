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
export function parkingPlan(features,streets,bounds,{infer=false}={}){
  const [x0,y0,x1,y1]=bounds, local=kind=>index(streets.filter(s=>kind.includes(s.kind)).map(s=>s.rings.map(r=>r.map(([x,y])=>point(x+x0,y+y0)))));
  const paved=local(['parking']);
  if(!paved.length)return {lines:[],stalls:[]};
  const forbidden=local(['road','sidewalk','plaza','grass']);
  // Some source lawn/island polygons are drawn as feature turf rather than street rings.
  const sourceGrass=index(features.filter(f=>f.tags?.landuse==='grass'||f.tags?.landuse==='meadow'||['grass','grassland'].includes(f.tags?.natural)||f.tags?.leisure==='pitch'&&f.tags?.surface==='grass').flatMap(polygons));
  const lotFeatures=features.filter(f=>openParking(f.tags||{}));
  const lots=lotFeatures.flatMap(f=>index(polygons(f)).map(poly=>({...poly,id:String(f.id||JSON.stringify(poly.bounds)),tags:f.tags||{}})));
  if(!lots.length)return {lines:[],stalls:[]};
  const buildings=index(features.filter(f=>f.kind==='building').flatMap(polygons));
  const mapped=features.filter(f=>f.tags?.amenity==='parking_space'&&(!f.tags.layer||Number(f.tags.layer)===0)&&f.tags.covered!=='yes');
  const actual=mapped.flatMap(f=>index(polygons(f)).map(poly=>({...poly,tags:f.tags||{},id:String(f.id||JSON.stringify(poly.bounds))})));
  const points=mapped.filter(f=>!polygons(f).length).map(f=>f.points?.[0]).filter(Boolean);
  const lines=[],stalls=[],seen=new Set(),accepted=[];
  const lotAt=p=>lots.find(l=>within(p,l));
  const localClear=p=>has(p,paved)&&!has(p,forbidden)&&!sourceGrass.some(b=>near(p,b,.18))&&!buildings.some(b=>near(p,b,CLEARANCE));
  function visibleClear(p){
    // Points outside this clipped chunk are checked against the real complete lot
    // but not against unavailable clipped street polygons in the next chunk.
    return has(p,lots)&&!sourceGrass.some(b=>near(p,b,.18))&&(!inBox(p,bounds)||localClear(p));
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
  const centerInChunk=p=>p[0]>=x0+3.2&&p[0]<x1-3.2&&p[1]>=y0+3.2&&p[1]<y1-3.2;
  // Stable car placement uses the full bay and source ID, not tile order.
  // Only complete, four-corner bay footprints in this tile become solid car candidates.
  function addStall(ring,heading,source,lot,tags={}){
    const center=ring.reduce((p,q)=>[p[0]+q[0]/ring.length,p[1]+q[1]/ring.length],[0,0]);
    const e=ring.map((q,i)=>Math.hypot(q[0]-ring[(i+1)%ring.length][0],q[1]-ring[(i+1)%ring.length][1])).sort((a,b)=>a-b);
    const w=e[0],len=e.at(-1);
    if(!lot||!centerInChunk(center)||w<2.2||w>4.5||len<4.5||len>7.5)return;
    const width=Math.round(w*100)/100,depth=Math.round(len*100)/100;
    const fx=Math.cos(heading),fy=Math.sin(heading),rx=-fy,ry=fx;
    // Entire rectangle, including center/edges, must use the actual paved support.
    for(const u of [-.48,0,.48])for(const v of [-.48,0,.48])
      if(!localClear([center[0]+fx*depth*u+rx*width*v,center[1]+fy*depth*u+ry*width*v]))return;
    const reserved=['disabled','charging','loading','taxi','motorcycle','delivery'].includes(tags.parking_space)||tags.access==='no'||tags.access==='private'||tags['access:disabled']==='yes';
    const use=lot.tags['parking:condition']||lot.tags.parking||'surface';
    const nearTypes=features.filter(f=>f.kind==='building'&&f.points?.length&&Math.hypot(f.points[0][0]-center[0],f.points[0][1]-center[1])<55).map(f=>f.tags?.building);
    const category=nearTypes.some(t=>['retail','supermarket','commercial'].includes(t))?'retail':nearTypes.some(t=>['office','industrial','warehouse','school'].includes(t))?'work':nearTypes.some(t=>['house','apartments','residential','detached'].includes(t))?'residential':use==='park_and_ride'?'work':'general';
    const id=lot.id+':'+Math.round(center[0]*10)+':'+Math.round(center[1]*10);
    if(stalls.some(s=>s.id===id||Math.hypot(s.x-center[0],s.y-center[1])<2.1))return;
    stalls.push({id,x:Math.round(center[0]*1000)/1000,y:Math.round(center[1]*1000)/1000,heading,width,depth,source,category,reserved});
  }
  // Real mapped parking-space polygons: longest two sides of a regular bay.
  // No assumed opening direction or decorative blue symbol for disabled stalls.
  for(const poly of actual){
    const r=trim(poly.rings[0]);if(r.length!==4)continue;
    const e=r.map((p,i)=>({p,q:r[(i+1)%4],length:Math.hypot(p[0]-r[(i+1)%4][0],p[1]-r[(i+1)%4][1])})).sort((a,b)=>b.length-a.length);
    if(e[0].length<2.5||e[0].length>9||e[2].length<1.5||e[2].length>5)continue;
    for(const edge of e.slice(0,2))add(edge.p,edge.q,'mapped');
    const center=r.reduce((p,q)=>[p[0]+q[0]/4,p[1]+q[1]/4],[0,0]);
    addStall(r,Math.atan2(e[0].q[1]-e[0].p[1],e[0].q[0]-e[0].p[0]),'mapped',lotAt(center),poly.tags);
  }
  // Only alongside a mapped parking aisle. Preserve an unobstructed >=6m
  // manoeuvring corridor even where OSM's estimated service-road ribbon is narrow.
  const aisles=features.filter(f=>mappedAisle(f.tags||{})&&f.points?.length>=2);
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
          addStall(ring,Math.atan2(u*side,-v*side),'aisle-estimate',lotAt(centre));
        }
      }
      run+=L;
    }
  }
  if(infer){
    // When no surveyed spaces/aisles touch this paved lot, infer one or two
    // boundary-aligned rows only if a mapped service road/verifiable access
    // actually reaches it. Leave the whole centre and the ingress corridor free.
    const access=features.filter(f=>f.kind==='road'&&f.tags?.highway==='service'&&(!f.tags.bridge||f.tags.bridge==='no')&&(!f.tags.tunnel||f.tags.tunnel==='no')&&(!f.tags.layer||Number(f.tags.layer)===0)&&!['private','no'].includes(f.tags.access)&&f.points?.length>=2);
    const rectFit=(at,w,depth,lot,entry)=>{
      for(let i=0;i<=4;i++)for(let j=0;j<=5;j++){
        const c=at(w*i/4,depth*j/5);
        if(!within(c,lot)||!visibleClear(c)||actual.some(p=>near(c,p,.5))||points.some(p=>Math.hypot(p[0]-c[0],p[1]-c[1])<2.1)||accepted.some(p=>near(c,p,.07))||entry.some(seg=>pointDistance(c,...seg)<4.2))return false;
      }return true;
    };
    for(const lot of lots){
      if(['private','no'].includes(lot.tags.access)||lot.tags.fee==='yes'&&lot.tags.parking==='street_side')continue;
      if(actual.some(p=>within(p.rings[0][0],lot))||aisles.some(f=>f.points.some(p=>near(p,lot,3))))continue;
      const entries=access.flatMap(f=>f.points.slice(1).map((q,i)=>[f.points[i],q])).filter(([a,b])=>near(a,lot,3)||near(b,lot,3)||near([(a[0]+b[0])/2,(a[1]+b[1])/2],lot,3));
      // A polygon alone is insufficient to invent a curb cut.
      if(!entries.length)continue;
      const r=trim(lot.rings[0]), edges=r.map((p,i)=>({p,q:r[(i+1)%r.length],l:Math.hypot(p[0]-r[(i+1)%r.length][0],p[1]-r[(i+1)%r.length][1])})).sort((a,b)=>b.l-a.l);
      const e=edges[0];if(!e||e.l<18)continue;
      let u=(e.q[0]-e.p[0])/e.l,v=(e.q[1]-e.p[1])/e.l;
      if(u<0||Math.abs(u)<EPS&&v<0){u=-u;v=-v;}
      const us=r.map(p=>p[0]*u+p[1]*v),vs=r.map(p=>-p[0]*v+p[1]*u);
      const minU=Math.min(...us),maxU=Math.max(...us),minV=Math.min(...vs),maxV=Math.max(...vs);
      if(maxU-minU<18||maxV-minV<14)continue;
      // Conservative 1.2 metre side setbacks. Keep 7m of open circulation.
      // Edge rows face central clear aisle; no arbitrary dense interior grid.
      for(const side of [-1,1]){
        if(side===1&&maxV-minV<2*(DEPTH+1.2)+7)continue;
        const start=side===-1?minV+1.2:maxV-1.2;
        for(let s=Math.ceil((minU+2.5)/WIDTH)*WIDTH;s+WIDTH<=maxU-2.5;s+=WIDTH){
          const at=(along,off)=>[(s+along)*u-(start-side*off)*v,(s+along)*v+(start-side*off)*u];
          const center=at(WIDTH/2,DEPTH/2);
          if(!inBox(center,bounds,DEPTH+WIDTH))continue;
          if(!rectFit(at,WIDTH,DEPTH,lot,entries))continue;
          // Check centre aisle near the bay mouth, not just the parked rectangle.
          const mouth=at(WIDTH/2,DEPTH+3.5);
          if(!within(mouth,lot)||!visibleClear(mouth)||buildings.some(b=>near(mouth,b,2)))continue;
          // Keep the access from each mapped entry's inside endpoint toward the
          // central strip instead of placing a row across a driveway.
          const entryClear=entries.every(([a,b])=>{
            const z=within(a,lot)?a:b,slot=at(WIDTH/2,DEPTH/2);
            const proj=z[0]*u+z[1]*v;return Math.abs(slot[0]*u+slot[1]*v-proj)>4.5;
          });if(!entryClear)continue;
          const ring=[at(.04,.04),at(WIDTH-.04,.04),at(WIDTH-.04,DEPTH-.04),at(.04,DEPTH-.04)];
          accepted.push({rings:[ring],bounds:ringBounds(ring)});
          add(at(0,0),at(0,DEPTH),'lot-estimate');add(at(WIDTH,0),at(WIDTH,DEPTH),'lot-estimate');
          addStall(ring,Math.atan2(-u*side,v*side),'lot-estimate',lot);
        }
      }
    }
  }
  return {lines,stalls:stalls.sort((a,b)=>a.id.localeCompare(b.id))};
}
export function parkingMarkings(features,streets,bounds){return parkingPlan(features,streets,bounds).lines;}


const hashId=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
export function parkingOccupancy(stalls,hour=12,cap=16){
  hour=((Number(hour)||0)%24+24)%24;
  const density={retail:hour>=9&&hour<21?.72:.22,work:hour>=7&&hour<17?.78:.16,residential:hour<8||hour>=18?.72:.4,general:hour>=8&&hour<19?.54:.28};
  return stalls.filter(s=>!s.reserved&&hashId(s.id+':occupancy')/4294967296<(density[s.category]??density.general))
    .map(s=>({...s,rank:hashId(s.id+':rank')})).sort((a,b)=>a.rank-b.rank||a.id.localeCompare(b.id)).slice(0,cap);
}

/** Pure bounded detail selection (presentation only). Close-priority with
 * 3m ranking hysteresis; distance entry/exit ranges preserve the usual LOD
 * hysteresis. Auto retains every distance-eligible vehicle. */
export function parkingDetailTiers(distances,previousNear=new Set(),previousMid=new Set(),low=false){
  const rank=(set)=> (a,b)=>{
    const score=x=>x.d<8?x.d-1000:x.d-(set.has(x.id)?3:0);
    return score(a)-score(b)||a.id.localeCompare(b.id);
  };
  const nearCandidates=distances.filter(x=>x.d<(low?(previousNear.has(x.id)?26:22):(previousNear.has(x.id)?40:34)));
  const near=new Set((low?nearCandidates.sort(rank(previousNear)).slice(0,8):nearCandidates).map(x=>x.id));
  const keepMid=new Set([...previousMid,...previousNear]);
  const midCandidates=distances.filter(x=>!near.has(x.id)&&x.d<(low?(previousMid.has(x.id)?41:36):(previousMid.has(x.id)?74:68)));
  const mid=new Set((low?midCandidates.sort(rank(keepMid)).slice(0,16):midCandidates).map(x=>x.id));
  return {near,mid};
}
