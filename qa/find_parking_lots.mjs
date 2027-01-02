// Select genuinely named surrounding lots from the pinned public map.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {parkingPlan,parkingOccupancy} from '../parking_layout.mjs';
const root=process.argv[2]||'work/live/map',out=process.argv[3]||'qa-parking-sites.json';
const candidates=[],keys=new Set();
for(const name of fs.readdirSync(path.join(root,'chunks')).sort()){
 const hit=name.match(/^(256)_(-?\d+)_(-?\d+)\.json\.gz$/);if(!hit)continue;
 const c=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'chunks',name))));
 if(!c.streets?.some(s=>s.kind==='parking')||!c.features?.some(f=>f.tags?.amenity==='parking'))continue;
 const labels=c.features.filter(f=>f.points?.length&&f.tags?.name&&/wegmans|tops|target|walmart|market|plaza|mall|grocery|home depot|aldi|costco|lowe.s|library|museum|ymca|university|hospital|fairport|pittsford|perinton/i.test(f.tags.name)&&!['road','water'].includes(f.kind)).map(f=>({name:f.tags.name,p:f.points[0]}));
 if(!labels.length)continue;
 const [,s,cx,cy]=hit.map(Number),bounds=[s*cx,s*cy,s*(cx+1),s*(cy+1)],plan=parkingPlan(c.features,c.streets,bounds,{infer:true});
 if(!plan.stalls.length)continue;
 const groups=new Map();for(const a of plan.stalls){const id=a.id.split(':').slice(0,-2).join(':');(groups.get(id)||groups.set(id,[]).get(id)).push(a);}
 for(const [lot,stalls] of groups){
  const occupied=parkingOccupancy(stalls,12,14);if(stalls.length<8||occupied.length<3)continue;
  const x=stalls.reduce((n,p)=>n+p.x,0)/stalls.length,y=stalls.reduce((n,p)=>n+p.y,0)/stalls.length;
  const label=labels.map(a=>({...a,d:Math.hypot(a.p[0]-x,a.p[1]-y)})).sort((a,b)=>a.d-b.d)[0];if(label.d>180)continue;
  const aisle=c.features.filter(f=>f.kind==='road'&&f.tags?.service==='parking_aisle'&&f.points?.length>=2)
    .flatMap(f=>f.points.slice(1).map((p,i)=>[(p[0]+f.points[i][0])/2,(p[1]+f.points[i][1])/2]))
    .filter(p=>p[0]>bounds[0]+4&&p[0]<bounds[2]-4&&p[1]>bounds[1]+4&&p[1]<bounds[3]-4)
    .sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y))[0];
  const spawn=aisle&&Math.hypot(aisle[0]-x,aisle[1]-y)<55?aisle:[x,y];
  const streetTarget=occupied.filter(a=>Math.hypot(a.x-spawn[0],a.y-spawn[1])>5&&Math.hypot(a.x-spawn[0],a.y-spawn[1])<34).sort((a,b)=>Math.hypot(a.x-spawn[0],a.y-spawn[1])-Math.hypot(b.x-spawn[0],b.y-spawn[1]))[0];
  const key=label.name+':'+lot+':'+name;if(keys.has(key))continue;keys.add(key);
  candidates.push({name:label.name,file:name,tile:s+':'+cx+':'+cy,x,y,spawn,aisle,streetTarget:streetTarget?[streetTarget.x,streetTarget.y]:[x+12,y+7],stalls:stalls.length,occupied:occupied.length,sourceCounts:Object.fromEntries([...new Set(stalls.map(s=>s.source))].map(k=>[k,stalls.filter(a=>a.source===k).length])),lineCount:plan.lines.length});
 }
}
candidates.sort((a,b)=>b.occupied-a.occupied||b.stalls-a.stalls||a.name.localeCompare(b.name));
const selected=[];for(const s of candidates){if(selected.some(a=>a.name===s.name||Math.hypot(a.x-s.x,a.y-s.y)<500))continue;selected.push(s);if(selected.length>=3)break;}
if(selected.length<3)throw Error('Fewer than three actual named parking lot candidates: '+JSON.stringify(selected));
fs.writeFileSync(out,JSON.stringify(selected,null,2));console.log('actual named parking lots',selected);
