// Decorative exterior streetscape only. These are not surveyed cable routes,
// ownership, service connectivity or an engineering model. No new coordinates
// are stored; existing visible pole records anchor optional visual spans.
const finite=Number.isFinite,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const key=p=>String(p.id||p.src+'-'+p.x.toFixed(2)+'-'+p.y.toFixed(2));
export function poleProfile(p){
 let h=2166136261;for(const c of key(p)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 const n=(h>>>0)%3;
 return {variant:n,height:[9.8,9.3,10.25][n],scaleY:[1,.949,1.046][n],attachment:[7.25,6.88,7.58][n],evidence:p.src||'existing visible pole inventory'};
}
export function decorativeSpans(poles,{clear=()=>false,maxSpans=400}={}){
 const found=poles.filter(p=>p.k==='power_pole'&&finite(p.x)&&finite(p.y)&&finite(p.z)&&finite(p.streetNormal));
 const unique=new Map();for(const p of found)unique.set(key(p),p);
 const items=[...unique.values()].sort((a,b)=>key(a).localeCompare(key(b)));
 const cells=new Map(),cell=(x,y)=>Math.floor(x/48)+':'+Math.floor(y/48);
 for(const a of items){const k=cell(a.x,a.y);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a);}
 const possible=[];
 for(const a of items){
   const best=[null,null],ax=Math.cos(a.streetNormal),ay=Math.sin(a.streetNormal);
   for(let i=Math.floor((a.x-60)/48);i<=Math.floor((a.x+60)/48);i++)for(let j=Math.floor((a.y-60)/48);j<=Math.floor((a.y+60)/48);j++)
   for(const b of cells.get(i+':'+j)||[]){
     if(a===b)continue;
     const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d<9||d>60||Math.abs(a.z-b.z)>3.5)continue;
     const line=(dx*ax+dy*ay)/d,other=(dx*Math.cos(b.streetNormal)+dy*Math.sin(b.streetNormal))/d;
     // Same observed curb side and close to its tangent. Do not connect
     // opposite-facing, corner, ambiguous or cross-carriageway candidates.
     if(Math.abs(line)<.94||Math.abs(other)<.94||Math.cos(a.streetNormal-b.streetNormal)<.82)continue;
     const samples=Math.ceil(d/1.5);let allowed=true;for(let k=1;k<samples;k++){const q=decorativeCablePoint({a,b,d},k/samples);if(!clear(q.x,q.y,q.z)){allowed=false;break;}}
     if(!allowed)continue;
     const side=line<0?0:1;
     if(!best[side]||d<best[side].d)best[side]={a,b,d};
   }
   possible.push(...best.filter(Boolean));
 }
 const mutual=new Set(possible.map(s=>key(s.a)+'|'+key(s.b))),out=[],seen=new Set();
 for(const s of possible){const k=[key(s.a),key(s.b)].sort().join('|');if(seen.has(k)||!mutual.has(key(s.b)+'|'+key(s.a)))continue;seen.add(k);out.push({...s,id:k,kind:'estimated decorative cable, not verified connectivity'});}
 return out.slice(0,maxSpans);
}
// Visual-only profiles: these are artistic separation and curvature, not measured cable
// heights, physical utility specifications or assignments of a service/provider.
const LOW_STRANDS=Object.freeze([
 Object.freeze({name:'lower silhouette',lane:0,tier:0,sag:1,radius:.018}),
 Object.freeze({name:'upper silhouette',lane:0,tier:1,sag:.7,radius:.012})
]);
const HIGH_STRANDS=Object.freeze([
 ...LOW_STRANDS.slice(0,1),
 Object.freeze({name:'upper left silhouette',lane:-.23,tier:1,sag:.7,radius:.011}),
 Object.freeze({name:'upper right silhouette',lane:.23,tier:1,sag:.76,radius:.011})
]);
export function decorativeCablePoint(span,t,style=0){
 const {a,b,d}=span,pa=poleProfile(a),pb=poleProfile(b),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
 const p=typeof style==='number'?{lane:style,tier:0,sag:1}:style;
 const h1=p.tier?9.18*pa.scaleY:pa.attachment,h2=p.tier?9.18*pb.scaleY:pb.attachment;
 // Normalised artist's curve, zero at supports and gently slack in the middle.
 const shape=(Math.cosh(1.6)-Math.cosh(1.6*(2*t-1)))/(Math.cosh(1.6)-1);
 const sag=clamp(d*.019,.18,.82)*p.sag*shape;
 // Round pole attachment rather than offsetting the cable alongside the pole base.
 const lane=(p.lane||0)*Math.sin(Math.PI*t);
 return {x:a.x+dx*t-dy/L*lane,y:a.y+dy*t+dx/L*lane,z:a.z+h1+(b.z+h2-a.z-h1)*t-sag};
}
export function decorativeStrands(span,{low=false,clear=()=>false}={}){
 const samples=Math.ceil(span.d/1.5);
 return (low?LOW_STRANDS:HIGH_STRANDS).filter(style=>{
   for(let k=1;k<samples;k++){
     const p=decorativeCablePoint(span,k/samples,style);
     if(!clear(p.x,p.y,p.z))return false;
   }
   return true;
 });
}
// A reusable cosmetic roofline detail for already-procedural residential facades.
// No pole reference, address, service connection or mapped utility record: this
// is a short local drape of the same nature as estimated porch/trim/window art.
export function decorativeFacadeCable(plan){
 const e=plan.frontEdge;
 if(plan.garage||!e||e.L<4.5||!finite(plan.eave)||!finite(plan.base)||plan.eave-plan.base<3.2)return null;
 let h=2166136261;for(const c of String(plan.id)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}h>>>=0;
 if(h%4!==0)return null;
 const side=h%8===0?1:-1,from=side>0?.87:.13,dx=(e.bx-e.ax)/e.L,dy=(e.by-e.ay)/e.L;
 const x=e.ax+(e.bx-e.ax)*from,y=e.ay+(e.by-e.ay)*from,z=plan.eave-.32;
 const pts=[[0,0],[-.17,-.16],[-.34,-.3],[-.5,-.31],[-.59,-.23],[-.67,-.13]].map(([a,b],i)=>[
   x+side*dx*a+e.nx*(i%5===0?.05:.09),y+side*dy*a+e.ny*(i%5===0?.05:.09),z+b
 ]);
 return {points:pts,evidence:'Generic facade-local decoration, no service connection'};
}
