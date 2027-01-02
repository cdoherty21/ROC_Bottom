// Appearance only: source location and object type are never altered.
// The Main Street design reference is a corridor precedent, not an individual
// surveyed style or a claim that every historic fixture is still installed.
const MAIN=/^(east|west) main street$/i;
const ARTERIAL=new Set(['primary','secondary','tertiary','trunk']);
export function streetFixtureStyle(f, road){
 const kind=f.k, observed=['mapillary','osm','dataroc'].includes(f.src);
 if(!observed)return kind;
 // Sibley Square/Main Street public 2019 streetscape reference; narrowly bound
 // to the visible project frontage, not the whole city or private interiors.
 const sibley=road&&MAIN.test(road.name||'')&&road.distance<=20&&f.x>=-855&&f.x<=-675&&f.y>=470&&f.y<=550;
 if(sibley&&kind==='bench')return 'bench_stone';
 if(sibley&&kind==='bin')return 'bin_aggregate';
 if(kind==='lamp'&&road&&road.distance<=22){
   if(sibley)return 'lamp_main';
   if(ARTERIAL.has(road.highway))return 'lamp_road';
   if(['residential','living_street','unclassified'].includes(road.highway))return 'lamp_residential';
 }
 return kind;
}
export const STREET_FIXTURE_BUDGET=Object.freeze({low:20,auto:48});
export function closeFixtureSelection(items,x,y,low=true){
 const cap=STREET_FIXTURE_BUDGET[low?'low':'auto'],r=low?19:32;
 return items.map(item=>({item,d:(item.x-x)**2+(item.y-y)**2})).filter(v=>v.d<r*r).sort((a,b)=>a.d-b.d || String(a.item.id).localeCompare(String(b.item.id))).slice(0,cap).map(v=>v.item);
}
export function fixtureLampHeads(kind,rotation=0){
 // Local +Z towards street. Match glow to the actual visual lens, not the pole.
 const h=kind==='lamp_main'?[[0,4.67,.66]]:kind==='lamp_road'?[[0,6.91,1.55]]:kind==='lamp_residential'?[[0,4.27,0]]:[[-.92,4.435,0],[.92,4.435,0]];
 const c=Math.cos(rotation),s=Math.sin(rotation);
 return h.map(([x,head,z])=>({dx:c*x+s*z,dy:s*x-c*z,head}));
}


// Public transit street furniture only. A source amenity/stop tag establishes
// the location and role, not exact roof material, operator logos or timetables.
export const TRANSIT_FURNITURE_CAP=Object.freeze({low:3,auto:5});
const shelterRole=t=>t.amenity==='shelter'&&t.shelter_type==='public_transport'||
 ((t.highway==='bus_stop'||t.public_transport==='platform'&&t.bus==='yes')&&t.shelter==='yes');
export function publicTransitRole(f){
 const t=f?.tags||{};if(['no','private','customers','permit'].includes(t.access)||t.disused||t.abandoned||t.demolished||t['disused:amenity']||t.indoor==='yes'||Number(t.layer||0)!==0)return null;
 if(shelterRole(t))return 'shelter';
 return t.highway==='bus_stop'||t.public_transport==='platform'&&t.bus==='yes'?'stop':null;
}
const near=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<r;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function ringInside(x,y,r){
 let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [ax,ay]=r[i],[bx,by]=r[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
 }return hit;
}
function polygonArea(r){return Math.abs(r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-b[0]*a[1];},0))/2;}
function roadNormalAt(roads,x,y){
 let best=null;
 for(const f of roads){
  const t=f.tags||{};if(!/^(primary|secondary|tertiary|residential|unclassified|living_street)$/.test(t.highway||'')||['private','no'].includes(t.access)||['private','no'].includes(t.vehicle)||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||Number(t.layer||0)!==0)continue;
  for(let i=1;i<f.points.length;i++){
   const [a,b]=[f.points[i-1],f.points[i]],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy;if(L<.01)continue;
   const u=clamp(((x-a[0])*dx+(y-a[1])*dy)/L,0,1),X=a[0]+dx*u-x,Y=a[1]+dy*u-y,D=Math.hypot(X,Y);
   if(D<.1||D>24||best&&D>=best.distance)continue;
   best={nx:X/D,ny:Y/D,distance:D,road:f.id};
  }
 }
 return best;
}
function orientedFootprint(f,roads,role){
 const pts=(f.points||[]).filter(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
 if(!pts.length)return null;
 const poly=f.geometry?.type==='Polygon'||f.kind==='building'||pts.length>=4&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.001;
 if(role==='stop'&&poly)return null;
 if(poly){
  if(pts.length<3||f.geometry?.type==='MultiPolygon'||f.geometry?.coordinates?.length>1)return null;
  const ring=pts.slice();if(ring.length>3&&Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001)ring.pop();
  let ax=0,ay=0,span=0;
  for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L>span){ax=dx/L;ay=dy/L;span=L;}}
  if(span<1.5)return null;
  let nx=ay,ny=-ax;const u=ring.map(p=>p[0]*ax+p[1]*ay),v=ring.map(p=>p[0]*nx+p[1]*ny),u0=Math.min(...u),u1=Math.max(...u),v0=Math.min(...v),v1=Math.max(...v);
  const w=u1-u0,d=v1-v0;if(w<1.6||w>8||d<.8||d>3.4||w<d||polygonArea(ring)<w*d*.86)return null;
  const x=ax*(u0+u1)/2+nx*(v0+v1)/2,y=ay*(u0+u1)/2+ny*(v0+v1)/2,road=roadNormalAt(roads,x,y);if(!road)return null;
  let dot=nx*road.nx+ny*road.ny;if(Math.abs(dot)<.52)return null;
  if(dot<0){ax=-ax;ay=-ay;nx=-nx;ny=-ny;}
  // Fit just inside the mapped rectangular footprint; leave irregular or
  // multiply-connected shelters alone instead of changing their outlines.
  const p={x,y,ax,ay,nx,ny,w:w*.93,d:d*.93,source:'osm-public-transit-footprint',sourceRing:ring,sourceRoad:road.road};
  if([-.5,.5].some(a=>[-.5,.5].some(b=>{const [X,Y]=transitLocal(p,a*p.w,b*p.d);return !ringInside(X,Y,ring);})))return null;
  return p;
 }
 if(pts.length!==1||f.geometry&&f.geometry.type!=='Point')return null;
 const [[x,y]]=pts,road=roadNormalAt(roads,x,y);if(!road)return null;
 const {nx,ny}=road;return {x,y,ax:-ny,ay:nx,nx,ny,w:role==='stop'?.18:3.1,d:role==='stop'?.18:1.42,source:'osm-public-transit-point',sourceRoad:road.road};
}
export const transitLocal=(p,u,v)=>[p.x+p.ax*u+p.nx*v,p.y+p.ay*u+p.ny*v];
export function planTransitFurniture({features=[],roads=[],bounds,ground,blocked=()=>false,protectedBuilding=()=>false,low=true,audit=[]}){
 const plans=[],cap=TRANSIT_FURNITURE_CAP[low?'low':'auto'],[x0,y0,x1,y1]=bounds;
 const within=(x,y)=>x>=x0+1.1&&y>=y0+1.1&&x<x1-1.1&&y<y1-1.1;
 const support=(p,u,v,requireWalk=false)=>{const [x,y]=transitLocal(p,u,v),a=ground(x,y);
  const reason=!within(x,y)?'seam':!a||!Number.isFinite(a.z)?'no-height':['road','parking','vehicle','water'].includes(a.kind)?'traffic-'+a.kind:requireWalk&&a.kind!=='walk'?'missing-walk-'+a.kind:blocked(x,y,p.id)?'blocked':null;
  if(reason){p.reasons??={};p.reasons[reason]=(p.reasons[reason]||0)+1;return null;}return a.z;
 };
 const eligible=features.map(f=>({f,role:publicTransitRole(f)})).filter(v=>v.role).sort((a,b)=>(a.role==='stop'?1:0)-(b.role==='stop'?1:0)||String(a.f.id).localeCompare(String(b.f.id)));
 for(const {f,role} of eligible){
  if(plans.length>=cap)break;
  if(f.kind==='building'&&protectedBuilding(f)){audit.push({id:f.id,reason:'protected'});continue;}
  const q=orientedFootprint(f,roads,role);if(!q||!within(q.x,q.y)||plans.some(p=>near(p,q,Math.max(p.w,q.w)*.8))){audit.push({id:f.id,reason:!q?'footprint/road':!within(q.x,q.y)?'seam':'duplicate',kind:f.kind,points:f.points?.length});continue;}
  const p={...q,id:f.id,role,replaceBuilding:f.kind==='building',rot:Math.atan2(q.ay,q.ax)};
  if(role==='stop'){
   const z=support(p,0,0,true);if(z===null){audit.push({id:f.id,reason:'stop-support',reasons:p.reasons});continue;}
   if(![.2,.5,.85].every(v=>support(p,0,v,true)!==null)||![-.3,.3].every(u=>support(p,u,.3,true)!==null)){audit.push({id:f.id,reason:'stop-clearance',reasons:p.reasons});continue;}
   plans.push({...p,z,minZ:z,h:2.65});continue;
  }
  // Actual mapped footprint or representative point envelope must not
  // extend into a traffic lane, another structure or a blocked surface.
  const levels=[];
  for(const u of [-p.w/2,-p.w/4,0,p.w/4,p.w/2])for(const v of [-p.d/2,0,p.d/2])levels.push(support(p,u,v));
  if(levels.some(z=>z===null)||Math.max(...levels)-Math.min(...levels)>.15){audit.push({id:f.id,reason:'footprint-support',reasons:p.reasons,levels,w:p.w,d:p.d});continue;}
  // Walkable opening and a real bypass strip on the road-facing side.
  // A sparse source point is withheld if there is no safe physical room;
  // no relocation to make a fictitious new bus-stop position work.
  const clear=[];const us=[-p.w/2+.26,0,p.w/2-.26],vs=[p.d/2+.10,p.d/2+.48,p.d/2+1.04];
  for(const u of us)for(const v of vs)clear.push(support(p,u,v,true));
  let walk=clear.filter(Number.isFinite),floor=Math.max(Math.max(...levels),Math.max(...walk))+.008,minZ=Math.min(...levels),apron=null;
  if(clear.some(z=>z===null)){
   // A mapped shelter can be beside an actual continuous sidewalk but the
   // game has omitted the short concrete connector. Only bridge this
   // verified missing pavement: all lanes must hit the actual walk, and
   // every sample across the full entrance must be clear and grounded.
   // No move of the source shelter, sidewalk, or road.
   const xs=[-p.w/2,-p.w/4,0,p.w/4,p.w/2],steps=[0,.26,.52,.78,1.04],ends=xs.map(u=>support(p,u,p.d/2+1.04,true));
   const under=xs.map(u=>steps.map(v=>support(p,u,p.d/2+v)));
   const nearWalk=us.every((u,i)=>Number.isFinite(clear[i*3+2]));
   if(!nearWalk||ends.some(z=>z===null)||under.some(row=>row.some(z=>z===null))){
    audit.push({id:f.id,reason:'front-clearance',reasons:p.reasons,clear,ends});continue;
   }
   walk=[...walk,...ends];floor=Math.max(Math.max(...levels),Math.max(...walk))+.008;
   const safe=xs.every((u,i)=>steps.every((v,j)=>{
    const z=floor+(ends[i]+.008-floor)*v/1.04,base=under[i][j];
    return z>=base-.008&&z-base<=.31&&Math.abs(ends[i]+.008-floor)/1.04<=.10;
   }));
   if(!safe||Math.max(...ends)-Math.min(...ends)>.12){audit.push({id:f.id,reason:'apron-grade',ends,under,floor});continue;}
   apron={length:1.04,xs,steps,ends:ends.map(e=>e+.008),under};
  }
  if(!walk.length||Math.max(...walk)-Math.min(...walk)>.12||floor-minZ>.31||floor-Math.min(...walk)>.11){audit.push({id:f.id,reason:'floor-grade',minZ,floor,walk});continue;}
  const exactH=/^(\d+(?:\.\d+)?)\s*(?:m)?$/.exec(String(f.tags?.height||'').trim()),tagH=exactH?Number(exactH[1]):0,survey=Number(f.survey_height_m);
  const h=tagH>=2.32&&tagH<=3.6?tagH:survey>=2.32&&survey<=3.6?survey:2.63;
  plans.push({...p,z:floor,minZ,h,apron,heightSource:tagH>=2.32&&tagH<=3.6?'osm-height':survey>=2.32&&survey<=3.6?'survey-height':'representative',bench:p.w>=2.25&&p.d>=1.28});
 }
 return plans;
}
