import assert from 'node:assert/strict';
import {MARKET_HARDSTAND,applyMarketHardstand,marketRoutineStops,marketFeatureDigest,marketStreetDigest} from '../market_hardstand.mjs';
let total=0;
for(const [id,plan] of Object.entries(MARKET_HARDSTAND)){
  assert.ok(['256:2:4','256:2:5'].includes(id));
  for(const r of plan.rows){
    assert.equal(r.kind,'plaza');assert.equal(r.lift,.12);
    assert.ok(['brick','stone'].includes(r.marketSurface));
    for(const ring of r.rings){assert.ok(ring.length>=3);for(const pt of ring)assert.ok(pt.every(v=>v>=-1e-5&&v<=256.00001));}
    total+=r.rings.reduce((n,ring,i)=>n+(i?-1:1)*Math.abs(ring.reduce((s,p,k)=>s+(p[0]*ring[(k+1)%ring.length][1]-p[1]*ring[(k+1)%ring.length][0]),0)/2),0);
  }
}
assert.ok(total>6570&&total<6580,total);
const rows=[],features=[];
assert.equal(applyMarketHardstand('256:2:5',rows,features),rows);
assert.equal(applyMarketHardstand('256:3:5',rows,features),rows);
assert.equal(marketStreetDigest(rows),marketStreetDigest([{kind:'white',rings:[]}]));
assert.notEqual(marketStreetDigest(rows),marketStreetDigest([{kind:'parking',rings:[[[1,2],[3,4],[5,6]]]}]));
assert.notEqual(marketFeatureDigest(features),marketFeatureDigest([{kind:'building',id:'new',geometry:{coordinates:[[[1,2],[3,4],[5,6]]]}}]));
assert.equal(marketRoutineStops({x:605,y:1379},10,()=>false).length,0);
assert.equal(marketRoutineStops({x:605,y:1379},21,()=>true).length,0);
assert.equal(marketRoutineStops({x:605,y:1379},10,()=>true).length,3);
assert.equal(marketRoutineStops({x:0,y:0},10,()=>true).length,0);
console.log('Market reviewed hardstand area',total,'m²; guarded input, finite local rings and bounded daytime visit candidates pass.');
