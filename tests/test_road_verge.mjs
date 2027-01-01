import assert from 'node:assert/strict';
import {planRoadVerges,vergeContains,roadVergeEligible} from '../road_verge_core.mjs';
const bounds=[0,0,256,256],ring=[[20,50],[230,50],[230,58],[20,58]],road={kind:'road',points:[[20,54],[230,54]],tags:{highway:'residential'}};
const roadAt=(x,y)=>x>=20&&x<=230&&y>=50&&y<=58?{kind:'road',z:.16}:null;
const groundAt=()=>0,naturalAt=(x,y)=>!roadAt(x,y);
const args={rings:[ring],features:[road],bounds,roadAt,groundAt,naturalAt};
const a=planRoadVerges({...args,low:true}),b=planRoadVerges({...args,low:false});
assert.ok(a.length>70&&a.length<=160&&b.length>a.length&&b.length<=300,[a.length,b.length]);
assert.deepEqual(a,planRoadVerges({...args,low:true}));
for(const s of a){
 assert.ok(s.nx*s.nx+s.ny*s.ny>.99);assert.ok(s.A.outer>.1&&s.A.outer<.46&&s.A.inner>.05&&s.A.inner<.30);
 const [x,y]=s.m;
 assert.ok(roadAt(x-s.nx*.05,y-s.ny*.05));assert.equal(roadAt(x+s.nx*.4,y+s.ny*.4),null);
 assert.ok(vergeContains(s,x+s.nx*.6,y+s.ny*.6));assert.ok(!vergeContains(s,x-s.nx*.6,y-s.ny*.6));
}
const curb=(x,y)=>roadAt(x,y)??(y>58&&y<60?{kind:'walk',z:.28}:null);
const urban=planRoadVerges({...args,roadAt:curb,naturalAt:(x,y)=>!curb(x,y)});
assert.ok(urban.length>30&&urban.every(s=>s.m[1]===50||s.m[0]===20||s.m[0]===230));
assert.equal(planRoadVerges({...args,features:[{...road,tags:{...road.tags,bridge:'yes'}}]}).length,0);
assert.equal(planRoadVerges({...args,naturalAt:()=>false}).length,0);
const crop=planRoadVerges({...args,blocked:(x,y)=>x<130});
assert.ok(crop.length&&crop.every(s=>s.p[0]>=129&&s.q[0]>=129));
const clipped=[[0,50],[230,50],[230,58],[0,58]];
assert.ok(planRoadVerges({...args,rings:[clipped]}).every(s=>s.p[0]!==0&&s.q[0]!==0));
assert.ok(roadVergeEligible({...road,tags:{highway:'motorway'}}));assert.ok(!roadVergeEligible({...road,tags:{highway:'residential',layer:1}}));
console.log('Source road verges:',a.length,'Low,',b.length,'Auto, curb/water/bridge/crop and ground support safeguards passed.');
