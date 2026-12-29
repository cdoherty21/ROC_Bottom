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
     const samples=Math.ceil(d/1.5);let allowed=true;for(let k=1;k<samples;k++){const t=k/samples;if(!clear(a.x+dx*t,a.y+dy*t)){allowed=false;break;}}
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
export function decorativeCablePoint(span,t,lane=0){
 const {a,b,d}=span,pa=poleProfile(a),pb=poleProfile(b),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
 const sag=clamp(d*.019,.18,.82)*4*t*(1-t);
 return {x:a.x+dx*t-dy/L*lane,y:a.y+dy*t+dx/L*lane,z:a.z+pa.attachment+(b.z+pb.attachment-a.z-pa.attachment)*t-sag};
}
