// Original, purely visual civilian airframe detail. No controls, systems,
// collision envelopes, contact positions or flight data are altered.
// Geometry is authored in existing body coordinates (x forward/y left/z up).
import {TYPES} from './flight_core.js?v=5abae64f22';
import {LOOKS,Mesh,section,hullV,noseX,wingAt,eyePoint} from './aircraft_core.js?v=5abae64f22';
export const AIR_ART=Object.freeze({
  skylark:{family:'high-wing trainer',glazing:'wrap',window:1,antenna:.30,flapPods:[],cowl:'piston',cabin:'trainer',gear:'pants'},
  comet:{family:'tandem aerobatic',glazing:'bubble',window:.9,antenna:.11,flapPods:[],cowl:'aerobatic',cabin:'tandem',gear:'sport'},
  warbird:{family:'vintage airshow display',glazing:'bubble',window:.95,antenna:.23,flapPods:[],cowl:'vintage',cabin:'vintage',gear:'retract'},
  regent:{family:'twin turboprop',glazing:'twin',window:1.08,antenna:.37,flapPods:[.32,.65],cowl:'twin',cabin:'executive',gear:'retract'},
  envoy:{family:'compact business jet',glazing:'swept',window:.93,antenna:.29,flapPods:[.36,.67],cowl:'rear',cabin:'executive',gear:'retract'},
  shuttle145:{family:'slim regional rear-engine jet',glazing:'narrow',window:.93,antenna:.42,flapPods:[.29,.58,.75],cowl:'rear',cabin:'regional',gear:'retract'},
  commuter900:{family:'long T-tail regional jet',glazing:'narrow',window:1.04,antenna:.44,flapPods:[.27,.53,.72],cowl:'rear',cabin:'regional',gear:'retract'},
  regional175:{family:'underwing regional jet',glazing:'wide',window:1.04,antenna:.43,flapPods:[.28,.51,.72],cowl:'round',cabin:'regional',gear:'retract'},
  narrow320:{family:'wide single-aisle twinjet',glazing:'wide',window:1.13,antenna:.50,flapPods:[.24,.48,.68],cowl:'round',cabin:'transport',gear:'retract'},
  narrow738:{family:'low-slung single-aisle twinjet',glazing:'angled',window:1,antenna:.45,flapPods:[.23,.43,.62,.75],cowl:'flat',cabin:'transport',gear:'retract'},
  freighter757:{family:'long cargo twinjet',glazing:'angled',window:1,antenna:.50,flapPods:[.22,.43,.62,.77],cowl:'large',cabin:'freight',gear:'retract'},
});
// Exact catalog coverage remains visual-only; geometry/flight identities are unchanged.
export const airArtEnabled=type=>Object.hasOwn(AIR_ART,type);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t,tau=Math.PI*2;
const center=pts=>pts.reduce((a,p)=>[a[0]+p[0]/pts.length,a[1]+p[1]/pts.length],[0,0]);
const scalePath=(pts,k)=>{const c=center(pts);return pts.map(p=>[mix(c[0],p[0],k),mix(c[1],p[1],k)])};
const superEllipse=(u,v,w,h,exp=.6,n=16)=>Array.from({length:n},(_,k)=>{const a=k/n*tau,c=Math.cos(a),s=Math.sin(a);return [u+Math.sign(c)*Math.abs(c)**exp*w,v+Math.sign(s)*Math.abs(s)**exp*h]});
function surface(type,u,v,lift=0){
 const s=section(type,clamp(u,0,1)),a=v*tau,p=LOOKS[type].fus.box?mix(1,.55,LOOKS[type].fus.box):1;
 const sin=Math.sin(a),cos=Math.cos(a);
 return [s.x,Math.sign(sin)*Math.abs(sin)**p*s.w+sin*lift,s.z+Math.sign(cos)*Math.abs(cos)**p*s.hh+cos*lift];
}
// Curved patches use the same fuselage section/UV mapping, not flat decals.
// Resample polygon boundaries and subdivide the fill radially so windows
// follow compound curvature rather than cutting through the nose.
function subdivide(pts,n){
 const a=[];for(let k=0;k<pts.length;k++)for(let s=0;s<n;s++)a.push([mix(pts[k][0],pts[(k+1)%pts.length][0],s/n),mix(pts[k][1],pts[(k+1)%pts.length][1],s/n)]);return a;
}
function patch(m,type,pts,lift,steps=2){
 const c=center(pts),rows=[m.v(...surface(type,...c,lift))];
 const n=pts.length;let last=null;
 for(let k=1;k<=steps;k++){const a=pts.map(p=>m.v(...surface(type,mix(c[0],p[0],k/steps),mix(c[1],p[1],k/steps),lift)));if(last){for(let j=0;j<n;j++)m.quad(last[j],last[(j+1)%n],a[(j+1)%n],a[j]);}else for(let j=0;j<n;j++)m.i.push(rows[0],a[j],a[(j+1)%n]);last=a;}
}
function rim(m,type,outer,inner,lift){
 const a=outer.map(p=>m.v(...surface(type,...p,lift))),b=inner.map(p=>m.v(...surface(type,...p,lift+.002)));
 for(let i=0;i<a.length;i++)m.quad(a[i],a[(i+1)%a.length],b[(i+1)%a.length],b[i]);
}
function both(path,fn){fn(path);fn(path.map(([u,v])=>[u,1-v]).reverse());}
function glassPatch(out,type,path,{n=2,lift=.014,cabin=false,round=.87}={}){
 const p=subdivide(path,n);
 both(p,q=>{rim(out.trim,type,q,scalePath(q,round),lift);patch(cabin?out.cabinGlass:out.glass,type,scalePath(q,round+.015),lift-.002,2);});
}
// Original smooth volume, with hand-defined stations. End cap vertices avoid
// knife-edge gaps; input coordinates define dimensions but no flight settings.
export function fairing(x,y,z,L,W,H,side='z',low=false){
 const m=new Mesh(),rings=[],n=low?10:16;
 for(const [u,r] of [[-.5,.025],[-.42,.52],[-.2,.94],[.05,1],[.27,.77],[.45,.34],[.5,.015]]){
   const a=[];for(let i=0;i<n;i++){const t=i/n*tau,dx=Math.cos(t)*W*r*.5,dz=Math.sin(t)*H*r*.5;a.push(side==='z'?m.v(x+u*L,y+dx,z+dz):m.v(x+dx,y+u*L,z+dz));}rings.push(a);
 }m.grid(rings,true);
 for(const [i,sgn] of [[0,-1],[rings.length-1,1]]){const c=side==='z'?m.v(x+sgn*L*.5,y,z):m.v(x,y+sgn*L*.5,z);for(let j=0;j<n;j++)m.i.push(c,rings[i][j],rings[i][(j+1)%n]);}return m;
}
function addMesh(m,q){let k=m.p.length/3;m.p.push(...q.p);m.uv.push(...q.uv);for(const i of q.i)m.i.push(i+k);}
function box(m,x,y,z,L,W,H){
 const p=[];for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])p.push(m.v(x+a*L/2,y+b*W/2,z+c*H/2));
 for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])m.quad(...f.map(i=>p[i]));
}
function disk(m,x,y,z,r,n=12){const c=m.v(x,y,z),a=Array.from({length:n},(_,i)=>m.v(x,y+r*Math.cos(i/n*tau),z+r*Math.sin(i/n*tau)));for(let i=0;i<n;i++)m.i.push(c,a[(i+1)%n],a[i]);}
function tube(m,a,b,r,segments=8){
 const d=b.map((v,i)=>v-a[i]),L=Math.hypot(...d);if(L<.0001)return;
 const dir=d.map(v=>v/L),seed=Math.abs(dir[2])>.8?[0,1,0]:[0,0,1],cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],raw=cross(dir,seed),len=Math.hypot(...raw),u=raw.map(v=>v/len),v=cross(dir,u);
 const rings=[a,b].map(p=>Array.from({length:segments},(_,k)=>{const t=k/segments*tau;return m.v(...p.map((q,i)=>q+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t))))}));m.grid(rings,true);
}
// Sculpted engine-to-airframe fairing replacing a rectangular pillar, while
// staying within the original visual mount envelope. Used with existing engines.
export function pylonArt(e,low=false){
 const m=new Mesh(),rows=[],n=low?12:20,R=e.r,L=e.len;
 const rear=e.kind==='rear';
 for(const t of [0,.17,.42,.70,1]){
  const row=[],chord=L*(rear?.50:.80)*(1-.24*t),width=(rear?.24:.34)*(.84+.16*Math.sin(t*Math.PI)),center=-L*(rear?.45:.61)+(rear?-.04:.05)*L*t;
  for(let i=0;i<n;i++){const a=i/n*tau,x=center+Math.cos(a)*chord*.5,q=Math.sin(a)*width*.5;
   row.push(rear?m.v(x,-e.side*(R*.5+(R*.9+.30)*t),q):m.v(x,q,R*(.55+.82*t)));}
  rows.push(row);
 }
 m.grid(rows,true);for(const r of [rows[0],rows.at(-1)])for(let j=1;j<r.length-1;j++)m.i.push(r[0],r[j],r[j+1]);return m;
}
function addCabin(out,type,low){
 const L=LOOKS[type],T=TYPES[type],e=section(type,type==='skylark'?.39:L.fus.nose*.88);
 // The independent original textured interior is visual only. Player eye
 // stays the existing eyePoint; roof/dash remain below/above eye and window.
 if(type==='skylark'){
  // Low dashboard below eye, with individual original analog instrument
  // faces at the pilot-facing surface, recessed central radio and yokes.
  addMesh(out.panel,fairing(1.02,0,.29,.34,.92,.17,'z',low));
  box(out.panel,.88,0,.32,.045,.78,.30);
  for(const y of [-.29,-.14,.014,.15,.29]){for(const z of [.39,.27]){disk(out.screen,.852,y,z,.049,12);disk(out.instruments,.849,y,z,.035,12);disk(out.panel,.846,y,z,.031,12);tube(out.instruments,[.843,y,z],[.843,y+.018,z+.018],.0028,4);}}
  for(const y of [-.21,.21]){tube(out.trim,[.81,y,.21],[.57,y,.21],.016);for(const s of [-1,1])tube(out.trim,[.57,y,.21],[.48,y+s*.075,.27],.015);}
  box(out.panel,.84,0,.13,.045,.20,.04);
  for(const x of [-.18,-.80])for(const y of [-.23,.23]){
   addMesh(out.seat,fairing(x,y,-.27,.48,.39,.13,'z',low));
   addMesh(out.seat,fairing(x-.19,y,-.02,.11,.39,.57,'z',low));
  }
  box(out.panel,-.14,0,-.47,1.82,.92,.06);
  // A narrow interior header and roof liner leave the forward view open.
  box(out.seat,.18,0,.86,1.27,.85,.025);
 }else if(L.bubble){
  const [x,half,r,top]=L.bubble,[ex,ey,ez]=eyePoint(type);
  const z=section(type,(noseX(type)-x)/(T.len*.98)).z+.22;
  // Low-profile contoured original seats, not the former oversized box in the
  // actual tandem pilot's sightline. The same seat meshes show through the bubble.
  for(const dx of (type==='comet'?[.44,-.44]:[-.12])){const xx=x+dx;addMesh(out.bubbleSeats,fairing(xx,0,z-.14,.37,r*1.50,.12,'z',low));addMesh(out.bubbleSeats,fairing(xx-.21,0,Math.min(z+.05,ez-.30),.10,r*1.50,.30,'z',low));}
  const px=ex+.70,pz=ez-.37;addMesh(out.panel,fairing(px+.08,0,pz,.23,r*1.60,.18,'z',low));box(out.panel,px,0,pz,.035,r*1.58,.21);
  for(let i=-1;i<=1;i++){disk(out.instruments,px-.02,i*r*.43,pz+.04,.045,12);disk(out.panel,px-.023,i*r*.43,pz+.04,.035,12);tube(out.instruments,[px-.026,i*r*.43,pz+.04],[px-.026,i*r*.43+.02,pz+.055],.003,4);}
 }else{
  // The original exterior hull is one-sided. A separately authored VISUAL
  // cabin surround connects the windscreen panes and dashboard in the actual
  // player eye space, instead of exposing floating exterior glazing cards.
  const [ex,ey,ez]=eyePoint(type),A=AIR_ART[type],w=clamp(L.fus.w*.77,.53,1.42),fx=ex+.95,rx=ex-.44,lo=ez-.40,hi=ez+.41;
  const q=(m,a,b,c,d)=>{const i=[a,b,c,d].map(p=>m.v(...p));m.quad(...i);};
  const corner=(x,y,z)=>[x,y,z];
  q(out.interiorGlass,[fx,-w,lo],[fx,w,lo],[fx-.20,w,hi],[fx-.20,-w,hi]);
  for(const side of [-1,1]){
   const y=side*w,a=[fx,y,lo],b=[fx-.20,y,hi],c=[rx,y,hi+.13],d=[rx,y,lo-.04];
   q(out.interiorGlass,a,b,c,d);
   for(const [p,r] of [[a,b],[b,c],[c,d],[d,a]])tube(out.panel,p,r,.028,8);
   q(out.seat,[fx,y,lo],[rx,y,lo-.04],[rx,y,lo-.58],[fx,y,lo-.53]);
  }
  const topA=[fx-.20,-w,hi],topB=[fx-.20,w,hi],botA=[fx,-w,lo],botB=[fx,w,lo];
  tube(out.panel,topA,topB,.032,8);tube(out.panel,botA,botB,.031,8);tube(out.panel,[fx,0,lo],[fx-.20,0,hi],.025,8);
  q(out.seat,topA,topB,[rx,w,hi+.17],[rx,-w,hi+.17]);
  const px=ex+.72,pz=ez-.47; q(out.panel,botA,botB,[px,w,pz+.15],[px,-w,pz+.15]);
  box(out.panel,px,0,pz,.08,2*w,.33);
  // Different original display count and center divider according to family.
  const n=A.cabin==='executive'?3:A.cabin==='regional'?4:5;
  for(let k=0;k<n;k++){const y=(k-(n-1)/2)*w*1.63/n,sw=w*1.48/n;
   box(out.screen,px-.048,y,pz+.045,.012,sw,.19);for(const dz of [-.055,.012,.075])tube(out.instruments,[px-.059,y-sw*.34,pz+dz],[px-.059,y+sw*.34,pz+dz],.0032,4);
  }
  box(out.panel,ex-.04,0,ez-.68,.85,.25,.25);
  for(const y of [-w*.48,w*.48]){addMesh(out.seat,fairing(ex-.36,y,ez-.77,.56,w*.66,.16,'z',low));addMesh(out.seat,fairing(ex-.65,y,ez-.42,.13,w*.66,.76,'z',low));}
 }
}
export function aircraftDetail(type,low=false){
 const L=LOOKS[type],T=TYPES[type],A=AIR_ART[type],out=Object.fromEntries(['trim','glass','cabinGlass','paint','dark','metal','panel','seat','screen','instruments','interiorGlass','bubbleSeats'].map(k=>[k,new Mesh()]));
 const f=L.fus,len=T.len,xt=x=>(noseX(type)-x)/(len*.98);
 if(type==='skylark'){
  // High-wing trainer: independent angular wrap-around windshield, front
  // and rear cabin windows, cowl intake and rectangular access seams.
  const paths=[[[1.34,.5],[1.3,.4],[.95,.3],[.66,.32],[.62,.74],[.72,2],[1.34,2]],[[.56,.28],[-.2,.3],[-.2,.7],[.5,.72]],[[-.3,.3],[-.95,.34],[-.9,.66],[-.3,.7]],[[-1.05,.72],[-1.12,.42],[-1.8,.44],[-1.85,2],[-1.05,2]]];
  for(const pts of paths)glassPatch(out,type,pts.map(([x,z])=>[xt(x),hullV(type,xt(x),z)]),{lift:.016,n:low?2:4,round:.96});
  both(superEllipse(.037,.22,.026,.036,.78,16),path=>{patch(out.dark,type,path,.009,2);rim(out.metal,type,path,scalePath(path,.79),.011)});
  // Windshield pillars and visible top cowl panel seams follow the hull.
  // Glazing rim is already the windshield pillar; avoid diagonal floating bars.
 }else if(L.bubble){
  // Match the existing half-ellipsoid canopy with hand-authored sill rails and
  // different frame spacing for the tandem aerobatic and vintage display type.
  const [x,half,r,top]=L.bubble,s=section(type,xt(x)),z=s.z+s.hh*.72,H=top-z+.06;
  const p=(a,b)=>[x+half*Math.cos(a),r*Math.sin(a)*Math.cos(b),z+H*Math.sin(a)*Math.sin(b)];
  for(const side of [-1,1])for(let j=0;j<14;j++){const at=j/14*Math.PI,bt=(j+1)/14*Math.PI;const aa=p(at,0),bb=p(bt,0);aa[1]*=side;bb[1]*=side;tube(out.trim,aa,bb,.014,6);}
  for(const a of (type==='comet'?[.93,1.54,2.2]:[.72,1.38]))for(let j=0;j<12;j++)tube(out.trim,p(a,j/12*Math.PI),p(a,(j+1)/12*Math.PI),type==='comet'?.012:.017,6);
  // Original aircraft skin access seam and ventilation detail: shallow sculpted
  // cosmetic panels on the existing cowling, no functional components.
  for(const u of (type==='comet'?[.065,.088]:[.055,.082,.105]))both(superEllipse(u,.23,.007,.022,.65,12),path=>{patch(out.dark,type,path,.007,2);rim(out.metal,type,path,scalePath(path,.78),.009);});
 }else{
  // Family-specific windows match the existing livery's original UV
  // positions; the opening now has an actual separate gasket and curved pane.
  const big=T.mass>10000,t0=f.nose*(T.kind==='jet'&&big?.30:.42),t1=f.nose*(big?.74:.82),hz=z=>Math.acos(clamp(z,-1,1))/tau,p=t=>mix(t0,t1,t);
  const panes=[[p(0),p(.42),.999,.999,.66,.42],[p(.45),p(.74),.93,.9,.42,.4],[p(.77),p(1),.88,.8,.46,.42]];
  for(const [a,b,z0,z1,z2,z3] of panes)glassPatch(out,type,[[a,hz(z0)],[b,hz(z1)],[b,hz(z2)],[a,hz(z3)]],{lift:.018,n:low?2:4,round:A.glazing==='angled'?.85:A.glazing==='wide'?.91:A.glazing==='twin'?.88:.90});
 }
 if(L.windows){
  const big=T.mass>10000,a=f.nose+(big?.035:.06),b=1-f.tail*(big?.78:.95),gap=(b-a)/L.windows,r=L.winR,sp=section(type,.4),around=tau*Math.sqrt((sp.w**2+sp.hh**2)/2),v=Math.acos(.22)/tau;
  for(let k=0;k<L.windows;k++){const u=a+gap*(k+.5);glassPatch(out,type,superEllipse(u,v,r*.85*A.window/(len*.98),r*1.28/around,.57,low?12:18),{n:1,lift:.012,cabin:true,round:.79});}
 }
 // Visually recognizable model-specific flap-track fairings. Only fixed
 // pods behind the lifting surfaces, no new animated systems or colliders.
 for(const side of [-1,1])for(const t of A.flapPods){
  const w=wingAt(type)(t,side),L=w.c*.35,W=w.c*.045,H=w.c*.075;
  addMesh(out.paint,fairing(w.x-w.c*.68,w.y,w.z-H*.52,L,W,H,'z',low));
 }
 // Small swept communications fairings on fuselage spine, sized per family.
 const t=L.fus.nose+(1-L.fus.nose-L.fus.tail)*.35,s=section(type,t);
 addMesh(out.paint,fairing(s.x,0,s.z+s.hh+.025,A.antenna*.90,A.antenna*.20,A.antenna*.40,'z',low));
 addCabin(out,type,low);
 return out;
}
