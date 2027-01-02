// Bake parking paint into the *assembled* browser map, never the original map-data
// checkout. Existing white-marking material draws this; no runtime geometry planner.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {parkingPlan} from '../parking_layout.mjs';

function clip(r,axis,value,sign){
  const out=[];for(let i=0;i<r.length;i++){
    const p=r[i],q=r[(i+r.length-1)%r.length],inside=sign*(p[axis]-value)>=0,previous=sign*(q[axis]-value)>=0;
    if(inside!==previous){const t=(value-q[axis])/(p[axis]-q[axis]);out.push([q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t]);}
    if(inside)out.push(p);
  }return out;
}
function shape(line,x0,y0,size){
  const {a,b,source}=line,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  if(len<.01)return null;
  const nx=-dy/len*.055,ny=dx/len*.055,
    p=[a[0]-x0,a[1]-y0],q=[b[0]-x0,b[1]-y0];
  let r=[[p[0]+nx,p[1]+ny],[p[0]-nx,p[1]-ny],[q[0]-nx,q[1]-ny],[q[0]+nx,q[1]+ny]];
  for(const [axis,value,sign] of [[0,0,1],[1,0,1],[0,size,-1],[1,size,-1]])r=clip(r,axis,value,sign);
  if(r.length<3)return null;
  return {kind:'white',lift:.145,parkingPaint:source,rings:[r.map(p=>p.map(v=>Math.round(v*10000)/10000))]};
}
/** Returns a count of rendered strokes (not an exact stall count). */
export function packParking(map,files=null){
  const dir=path.join(map,'chunks'),counts={chunks:0,mapped:0,'aisle-estimate':0,'lot-estimate':0,stalls:0,reserved:0};
  if(!fs.existsSync(dir))return counts;
  for(const name of (files??fs.readdirSync(dir)).slice().sort()){
    const match=name.match(/^(\d+)_(-?\d+)_(-?\d+)\.json\.gz$/);if(!match)continue;
    const [,size,cx,cy]=match.map(Number),x0=cx*size,y0=cy*size,file=path.join(dir,name);
    const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
    if(!Array.isArray(data.streets)||!Array.isArray(data.features))continue;
    const old=data.streets.filter(s=>!s.parkingPaint);
    const {lines,stalls}=parkingPlan(data.features,old,[x0,y0,x0+size,y0+size],{infer:true}),marks=lines.map(l=>shape(l,x0,y0,size)).filter(Boolean);
    if(!marks.length&&!stalls.length&&old.length===data.streets.length&&!data.parkingStalls)continue;
    data.streets=[...old,...marks]; data.parkingStalls=stalls;
    counts.stalls+=stalls.length;counts.reserved+=stalls.filter(s=>s.reserved).length;fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(data),{level:6}));
    if(marks.length)counts.chunks++;
    for(const mark of marks)counts[mark.parkingPaint]++;
  }return counts;
}
