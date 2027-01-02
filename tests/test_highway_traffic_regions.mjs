import assert from 'node:assert/strict';
import fs from 'node:fs';
const path=process.argv[2]||new URL('../highway_traffic.mjs',import.meta.url);
const src=fs.readFileSync(path,'utf8').replace("'/highway_visual_core.mjs'","'"+new URL('../highway_visual_core.mjs',import.meta.url).href+"'");
const {HighwayTraffic}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const {sites}=JSON.parse(fs.readFileSync(new URL('highway_region_fixture.json',import.meta.url)));
const DIM={sedan:[4.7,1.86],suv:[4.95,1.98],hatch:[4.2,1.78],pickup:[5.45,2.05],van:[5.1,2],bus:[12,2.55]};
function overlap(a,b){
  if(Math.hypot(a.x-b.x,a.y-b.y)>6||Math.abs(a.z-b.z)>2)return false;
  const [al,aw]=DIM[a.kind],[bl,bw]=DIM[b.kind],ax=Math.cos(a.heading),ay=Math.sin(a.heading),bx=Math.cos(b.heading),by=Math.sin(b.heading),dx=b.x-a.x,dy=b.y-a.y;
  for(const [x,y] of [[ax,ay],[-ay,ax],[bx,by],[-by,bx]]){
    const extent=al/2*Math.abs(x*ax+y*ay)+bl/2*Math.abs(x*bx+y*by)+aw/2*Math.abs(-x*ay+y*ax)+bw/2*Math.abs(-x*by+y*bx);
    if(Math.abs(dx*x+dy*y)>=extent)return false;
  }
  return true;
}
let total={frames:0,connectedOverlaps:0,transitions:0,maxJump:0,moving:0};
for(const [name,{center:[x,y],roads}] of Object.entries(sites)){
 for(const seed of [11,23,41]){
  const t=new HighwayTraffic({seed,max:34});t.setRoads(roads);
  // This fixture tests connectivity and motion, not surveyed elevation.
  // Grade-separated roads without a graph connection are not included
  // in the contact count: the real browser checks actual ground separately.
  const env={player:{x,y},obstacles:[],hidden:()=>true,loaded:()=>true,ground:(x,y,z)=>z===80?5:(z??0),cap:34};
  let frames=0,connectedOverlaps=0,transitions=0,maxJump=0,moving=0,maxCars=0;
  for(let i=0;i<6000;i++){
    const before=new Map(t.cars.map(c=>[c.id,{x:c.x,y:c.y,id:c.edge.id}]));
    t.update(1/60,env);maxCars=Math.max(maxCars,t.cars.length);
    for(let j=0;j<t.cars.length;j++){
      const a=t.cars[j],old=before.get(a.id);frames++;if(a.speed>5)moving++;
      if(old){if(old.id!==a.edge.id)transitions++;maxJump=Math.max(maxJump,Math.hypot(a.x-old.x,a.y-old.y));}
      for(let k=j+1;k<t.cars.length;k++){
        const b=t.cars[k],related=a.edge===b.edge||a.turn===b.edge||b.turn===a.edge||a.turn&&a.turn===b.turn;
        if(related&&overlap(a,b))connectedOverlaps++;
      }
    }
  }
  const row={name,seed,maxCars,connectedOverlaps,transitions,maxJump:+maxJump.toFixed(3),moving:+(moving/frames).toFixed(4)};
  console.log(JSON.stringify(row));
  if(!process.argv[2]){
    assert.equal(connectedOverlaps,0,JSON.stringify(row));
    assert(maxCars>=30&&transitions>140&&moving/frames>.95&&maxJump<.6,JSON.stringify(row));
  }
  total.frames+=frames;total.connectedOverlaps+=connectedOverlaps;total.transitions+=transitions;total.maxJump=Math.max(total.maxJump,maxJump);total.moving+=moving;
 }
}
console.log('Regional fixture total',JSON.stringify({...total,movingFraction:total.moving/total.frames}));
