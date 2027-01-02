// What hangs on a traffic-signal pole, decided without any drawing so it can be tested in node.
// The hardware follows the owner's photographs of downtown Rochester (Chestnut, Court and Broad Streets, December 31, 2026):
// black mast-arm poles with a curved lamp arm on top, yellow signals on black plates with a yellow edge, blue street-name
// signs, detector cameras with a loop of cable, yellow walk signals and push buttons with their instruction plate.
// Turn signs come only from OpenStreetMap turn lanes. Which poles carry a lamp or an extra camera is an estimate.

// Downtown inside the Inner Loop and its edges, where the photographs show black poles with lamps.
export const downtown = (x, y) => Math.hypot((x + 750) / 1.15, y - 330) < 1050;
export const FINISH = {black: 0x181b1c, steel: 0x777d7b, yellow: 0xb8862a, edge: 0xe6a81c, plate: 0x121414, white: 0xdfe2e0, grey: 0xa9adab, button: 0xd9a21b};

// 'left' / 'right' when the lane at that edge of the road may only turn: {left: bool, right: bool}.
export function onlyTurns(edge) {
  const t = edge?.driveTags || {}, raw = edge?.oneway ? t['turn:lanes'] || t['turn:lanes:forward'] : t[edge?.reversed ? 'turn:lanes:backward' : 'turn:lanes:forward'];
  if (!raw) return {left: false, right: false};
  const lanes = String(raw).split('|').map(v => v.trim());
  if (lanes.length < 2) return {left: false, right: false};           // a single marked lane gets no sign
  return {left: lanes[0] === 'left', right: lanes.at(-1) === 'right'};
}

// Turn signs read off the owner's photographs where the map has no turn lanes yet: left lane must turn left on Chestnut Street
// southbound and Broad Street eastbound, where the two meet.
export function signsFor(edge, cross) {
  const own = onlyTurns(edge), a = edge.pts.at(-2), b = edge.pts.at(-1), at = downtown(b[0], b[1]);
  if (at && /Chestnut/.test(edge.name || '') && /Broad/.test(cross || '') && b[1] < a[1]) own.left = true;
  if (at && /Broad/.test(edge.name || '') && /Chestnut/.test(cross || '') && b[0] > a[0]) own.left = true;
  return own;
}

// Repeatable 0..1 value for a place, so the same pole always looks the same.
export const chance = (x, y, salt = 0) => { const v = Math.sin(Math.round(x) * 12.9898 + Math.round(y) * 78.233 + salt * 37.719) * 43758.5453; return v - Math.floor(v); };

// Where things go along the arm (metres from the pole, over the road). gap = room for the name sign between the two signals.
export function armLayout(armLen, nameWidth = 0) {
  const far = armLen - .3, two = armLen >= 3.4, near = two ? Math.max(.95, far - Math.max(2.1, Math.min(far - .95, nameWidth + .95))) : null;
  const room = two ? far - near - .85 : 0, between = nameWidth > 0 && nameWidth <= room;
  return {far, near, name: nameWidth ? {x: between ? (far + near) / 2 : Math.max(nameWidth / 2 + .2, Math.min(armLen * .5, armLen - nameWidth / 2 + .4)), between} : null, only: far + .72, tip: far + 1.05};
}

// Route plates seen in the photographs: heading south on Chestnut Street at Broad Street, "TO 490" straight ahead.
export function routePlate(edge, cross) {
  const a = edge.pts.at(-2), b = edge.pts.at(-1);
  return /Chestnut/.test(edge.name || '') && /Broad/.test(cross || '') && b[1] < a[1] && downtown(b[0], b[1]) ? {route: '490', arrow: 'up'} : null;
}


// Source-named local wayfinding. Coordinates are game estimates constrained
// to the actual supported roadside; no source sign position is asserted.
// No influence on traffic rules, navigation or collision.
const ORDINARY_SIGN_ROADS=new Set(['primary','secondary','tertiary','residential','unclassified','living_street']);
const disallowed=new Set(['private','no','customers','permit','destination']);
const edgeTags=e=>e?.driveTags||{};
const named=e=>typeof e?.name==='string'&&e.name.trim().length>0&&e.name.length<=96;
export function publicSignRoad(e){
 const t=edgeTags(e);
 return !!e&&named(e)&&ORDINARY_SIGN_ROADS.has(e.highway)&&!disallowed.has(t.access)&&!disallowed.has(t.vehicle)&&!disallowed.has(t.motor_vehicle)&&
  !(t.bridge&&t.bridge!=='no')&&!(t.tunnel&&t.tunnel!=='no')&&!(t.indoor==='yes')&&Number(t.layer||0)===0;
}
function directionFrom(node,e){
 if(e.pts?.length<2)return null;
 const [p,q]=e.from===node?[e.pts[0],e.pts[1]]:[e.pts.at(-1),e.pts.at(-2)];
 const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);return len>.001?[dx/len,dy/len]:null;
}
function publicHalf(e){
 const t=edgeTags(e),w=Number(t.width),lanes=Number(t.lanes);
 return w>1&&w<40?w/2:lanes>0&&lanes<=10?lanes*1.65:Number(e.half)||4.5;
}
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const uniqArms=node=>{
 const out=[];
 for(const e of [...(node.out||[]),...(node.in||[])]){
  if(!publicSignRoad(e))continue;
  const d=directionFrom(node,e);
  if(!d||out.some(a=>a.e.name===e.name&&a.d[0]*d[0]+a.d[1]*d[1]>.985))continue;
  out.push({e,d,half:publicHalf(e)});
 }
 return out.sort((a,b)=>Math.atan2(a.d[1],a.d[0])-Math.atan2(b.d[1],b.d[0])||cmp(a.e.name,b.e.name));
};
function nearSurface(x,y,support){const z=support(x,y);return Number.isFinite(z)?z:null;}
function nearExisting(x,y,claimed,r=3){return claimed.some(a=>Math.hypot(a.x-x,a.y-y)<r);}
export const LOCAL_SIGN_BUDGET=Object.freeze({low:12,auto:24});
export function speedLimitMPH(e){
 const t=edgeTags(e),dir=e.reversed?'backward':'forward';
 // OSM unitless maxspeed is *km/h*, not mph. Do not reprint ambiguous
 // numeric values or variable/conditional limits as US legal signage.
 if(t['maxspeed:conditional']||t['maxspeed:'+dir+':conditional'])return null;
 const match=/^([0-9]{1,2})\s*mph$/i.exec(String(t['maxspeed:'+dir]??t.maxspeed??'').trim());
 const n=match?Number(match[1]):0;
 return n>=10&&n<=65&&n%5===0?n:null;
}
export function rightNoParking(e){
 const t=edgeTags(e),side=e.reversed?'left':'right';
 if(t['parking:'+side+':restriction:conditional']||t['parking:both:restriction:conditional']||t['parking:lane:'+side+':conditional']||t['parking:lane:both:conditional']||t['parking:condition:'+side+':conditional']||t['parking:condition:both:conditional'])return false;
 // Explicit unconditional restriction only. Merely "no" / absent / lane
 // arrangement / access tags do not justify a NO PARKING sign.
 const r=t['parking:'+side+':restriction']??t['parking:both:restriction'];
 if(r!==undefined)return r==='no_parking';
 const legacy=t['parking:lane:'+side]??t['parking:lane:both'];
 return legacy==='no_parking'||legacy==='no_parking_anytime';
}
function atDistance(e,s){
 const pts=e.pts;
 for(let i=1;i<pts.length;i++){
  const [ax,ay]=pts[i-1],[bx,by]=pts[i],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
  if(L<.001)continue;
  if(s<=L)return {x:ax+dx*s/L,y:ay+dy*s/L,dx:dx/L,dy:dy/L};
  s-=L;
 }
 return null;
}
export function planLocalSigns({graph,at,low=true,support=()=>null,existing=()=>false}){
 const cap=LOCAL_SIGN_BUDGET[low?'low':'auto'],R=low?65:105,rr=R*R,dist2=p=>(p.x-at.x)**2+(p.y-at.y)**2;
 const nodes=[...graph.nodes.values()].filter(n=>dist2(n)<=rr).sort((a,b)=>dist2(a)-dist2(b)||cmp(a.k,b.k));
 const results=[],claimed=[],stats={priorityNamed:0,priorityPlaced:0,explicitMPH:0,explicitNoParking:0,regulatoryPlaced:0,supportChecks:0,supportBudget:low?104:208};
 const supported=(x,y,limit)=>{if(stats.supportChecks>=limit)return null;stats.supportChecks++;return nearSurface(x,y,support);};
 // Keep one post per ordinary named intersection. Existing signal/stop
 // blades are untouched; don't add a new post at intersections with a
 // mapped control or an authored/mapped sign already nearby.
 const corners=[];
 for(const n of nodes){
  if(n.ctl?.kind!=='priority'||existing(n.x,n.y,14))continue;
  const arms=uniqArms(n);
  if(arms.length<3||new Set(arms.map(a=>a.e.name)).size<2)continue;
  const pairs=[];
  for(let i=0;i<arms.length;i++)for(let j=i+1;j<arms.length;j++){
   const a=arms[i],b=arms[j],cross=a.d[0]*b.d[1]-a.d[1]*b.d[0],dot=a.d[0]*b.d[0]+a.d[1]*b.d[1];
   if(a.e.name===b.e.name||Math.abs(cross)<.64||dot<-.62)continue;
   // Bisector of two distinct road arms forms a corner. Third arms
   // and actual rendered pavement are still checked by the callback.
   pairs.push({a,b,c:Math.abs(cross),dot});
  }
  if(!pairs.length)continue;
  stats.priorityNamed++;
  if(corners.length>=cap||stats.supportChecks>=Math.floor(stats.supportBudget*.65))continue;
  pairs.sort((a,b)=>Math.abs(a.dot)-Math.abs(b.dot)||cmp(a.a.e.name,b.a.e.name)||cmp(a.b.e.name,b.b.e.name));
  let got=null;
  for(const {a,b,c} of pairs){
   for(const m of [.50,.85,.20,1.2,-.3,-.7,1.65,-1.1]){
    const u=(b.half+m)/c,v=(a.half+m)/c,
      x=n.x+a.d[0]*u+b.d[0]*v,y=n.y+a.d[1]*u+b.d[1]*v;
    if(Math.hypot(x-n.x,y-n.y)>15||dist2({x,y})>rr||existing(x,y,3)||nearExisting(x,y,claimed))continue;
    const z=supported(x,y,Math.floor(stats.supportBudget*.65));if(z===null)continue;
    // Keep each blade's true mapped road name and bearing. Name
    // abbreviations are applied only by the renderer.
    got={key:'street:'+n.k,kind:'street-name',x,y,z,source:'osm-names-estimated-post',names:[
     {name:a.e.name,heading:Math.atan2(a.d[1],a.d[0])},{name:b.e.name,heading:Math.atan2(b.d[1],b.d[0])}]};break;
   }
   if(got)break;
  }
  if(got){corners.push(got);claimed.push(got);}
 }
 // One conservative representative post per unique tagged source road
 // and travel direction. Group by source ID, not split graph segment.
 // Untagged roads, conditional restrictions, and ambiguous speed units
 // never become regulatory signage.
 const byWay=new Map();
 for(const n of nodes){
  for(const e of n.out||[]){
   if(!publicSignRoad(e)||!(e.len>=36)||!e.road||e.from!==n)continue;
   const mph=speedLimitMPH(e),noParking=rightNoParking(e);
   if(!mph&&!noParking)continue;
   const key=String(e.road)+':'+(e.reversed?'back':'forward');
   if(!byWay.has(key))byWay.set(key,[]);
   byWay.get(key).push({e,mph,noParking});
  }
 }
 const reg=[];
 for(const [key,options] of byWay){
  const cand=options[0];
  if(cand.mph)stats.explicitMPH++;
  if(cand.noParking)stats.explicitNoParking++;
  if(reg.length>=cap||stats.supportChecks>=stats.supportBudget)continue;
  let got=null;
  for(const {e,mph,noParking} of options.sort((a,b)=>cmp(a.e.from.k,b.e.from.k)||a.e.id-b.e.id)){
   for(const d of [22,30,16,39,51,62]){
    if(d>e.len-12)continue;
    const p=atDistance(e,d);if(!p)continue;
    for(const m of [.65,1.1,.25,1.45,-.25,-.65]){
     const side=publicHalf(e)+m,x=p.x+p.dy*side,y=p.y-p.dx*side;
     if(dist2({x,y})>rr||existing(x,y,3.0)||nearExisting(x,y,claimed,4)||
        nodes.some(n=>n!==e.from&&n.ctl&&Math.hypot(n.x-x,n.y-y)<9))continue;
     const z=supported(x,y,stats.supportBudget);if(z===null)continue;
     got={key:'rule:'+key,kind:'regulatory',x,y,z,source:'osm-explicit-tags-estimated-post',
       road:e.name,sourceRoad:e.road,heading:Math.atan2(-p.dx,p.dy),mph,noParking};break;
    }
    if(got)break;
   }
   if(got)break;
  }
  if(got){reg.push(got);claimed.push(got);}
 }
 // At most six/twelve regulatory posts, leaving the same budget for
 // street names. Fill spare space with more ordinary name assemblies.
 const sort=(a,b)=>dist2(a)-dist2(b)||cmp(a.key,b.key);
 reg.sort(sort);corners.sort(sort);
 results.push(...reg.slice(0,cap/2),...corners.slice(0,cap-Math.min(reg.length,cap/2)));
 stats.priorityPlaced=results.filter(v=>v.kind==='street-name').length;
 stats.regulatoryPlaced=results.filter(v=>v.kind==='regulatory').length;
 return {posts:results.sort((a,b)=>cmp(a.key,b.key)),stats};
}

export const LOCAL_SIGN_MOUNT=Object.freeze({poleRadius:.042,bodyHalf:.012,faceDepth:.014,regulatoryOffset:.070,bladeBottom:2.765,bladePitch:.25,bladeHeight:.23});
export function localSignMount(double,index=0){const m=LOCAL_SIGN_MOUNT;
 return double?{offset:0,poleTop:m.bladeBottom,bracketY:-m.bladeHeight/2-(index?.010:.035),bracketH:index?.020:.070}:{offset:m.regulatoryOffset,poleTop:null,bracketY:0,bracketH:.060};}
