// Retaining walls beside sunken roads: the ground has two levels there, and the step between them is upright.
// A wall is a line of points [x, y, foot, top, back]: heights in metres; the high ground lies to the LEFT of the line, and `back` is its height WALL_BACK metres behind the face.
export const WALL_BACK=11.5;
const CELL=16;
export function wallIndex(walls){
 if(!walls?.length)return null;const cells=new Map();
 for(const w of walls){let run=0;const all=[];for(let i=1;i<w.length;i++){
  const a=w[i-1],b=w[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)continue;
  const s={a,b,len,ux:(b[0]-a[0])/len,uy:(b[1]-a[1])/len,first:i===1,last:i===w.length-1,from:0,total:0},R=WALL_BACK+.5;s.from=run;run+=len;all.push(s);
  for(let x=Math.floor((Math.min(a[0],b[0])-R)/CELL);x<=Math.floor((Math.max(a[0],b[0])+R)/CELL);x++)for(let y=Math.floor((Math.min(a[1],b[1])-R)/CELL);y<=Math.floor((Math.max(a[1],b[1])+R)/CELL);y++){const k=x+':'+y;(cells.get(k)||cells.set(k,[]).get(k)).push(s);}
 }for(const s of all)s.total=run;}
 return cells.size?{cells}:null;
}
// The nearest wall point: {d: metres behind the face (negative in front), foot, top, back}; null when no wall is near.
export function wallAt(index,x,y,front=0){
 const list=index?.cells.get(Math.floor(x/CELL)+':'+Math.floor(y/CELL));if(!list)return null;let best=null,near=Infinity;
 for(const s of list){
  const px=x-s.a[0],py=y-s.a[1],t=px*s.ux+py*s.uy,d=py*s.ux-px*s.uy;
  if(s.first&&t<-.01||s.last&&t>s.len+.01||d<-WALL_BACK-4||d>WALL_BACK)continue;
  const c=Math.max(0,Math.min(s.len,t)),e=Math.hypot(t-c,d);if(Math.abs(t-c)>3||e>=near)continue;near=e;const u=c/s.len,m=k=>s.a[k]+(s.b[k]-s.a[k])*u;
  best={d,foot:m(2),top:m(3),back:m(4),end:Math.min(s.from+c,s.total-s.from-c)};
 }
 return best&&best.d>=-front-.01?best:null;
}
// Height of the ground behind a wall, or null where the ordinary ground applies. Over the last metres of a wall it eases into the natural bank (`bank` gives that height).
export const WALL_EASE=8;
export function wallGround(index,x,y,bank){const w=wallAt(index,x,y);if(!w||w.d<0)return null;const top=w.top+(w.back-w.top)*w.d/WALL_BACK,u=Math.max(0,Math.min(1,w.end/WALL_EASE));if(u===1)return top;const z=bank?.();return Number.isFinite(z)?z+(top-z)*u:top;}
// Cuts a triangle of paving at the face of a wall, so that no piece hangs between the two levels.
export function wallSplit(index,tri){
 if(!index)return [tri];const up=p=>wallAt(index,p[0],p[1])?.d>=0,side=tri.map(up);if(side[0]===side[1]&&side[1]===side[2])return [tri];
 const out=[];for(const want of [true,false]){
  const poly=[];for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3];if(side[i]===want)poly.push(a);if(side[i]===side[(i+1)%3])continue;
   let s=0,e=1;for(let k=0;k<12;k++){const m=(s+e)/2;if(up([a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m])===side[i])s=m;else e=m;}const t=side[i]===want?s:e;poly.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  for(let k=1;k<poly.length-1;k++)out.push([poly[0],poly[k],poly[k+1]]);
 }
 return out;
}
