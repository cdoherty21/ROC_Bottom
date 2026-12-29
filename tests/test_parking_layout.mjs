import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {parkingMarkings} from '../parking_layout.mjs';
import {packParking} from '../tools/parking_pack.mjs';
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
const feature=(ring,tags,kind='area')=>({kind,tags,points:ring,geometry:{type:'Polygon',coordinates:[ring]}});
const lot=feature(rect(2,2,76,56),{amenity:'parking',parking:'surface',surface:'asphalt'});
const aisle={kind:'road',tags:{highway:'service',service:'parking_aisle',width:'6'},points:[[5,30],[75,30]]};
const stall=feature(rect(14,34,2.6,5.3),{amenity:'parking_space',parking_space:'disabled'});
const block=feature(rect(32,34,6,6),{building:'yes'},'building');
const features=[lot,aisle,stall,block],bounds=[0,0,256,256];
const streets=[{kind:'parking',rings:[rect(2,2,76,25),rect(55,15,8,10)]},{kind:'parking',rings:[rect(2,33,76,25)]},{kind:'road',rings:[rect(2,27,76,6)]}];
const result=parkingMarkings(features,streets,bounds);
assert.equal(result.filter(l=>l.source==='mapped').length,2);
assert.ok(result.filter(l=>l.source==='aisle-estimate').length>12);
assert.deepEqual(result,parkingMarkings(features,streets,bounds),'stable across builds');
assert.ok(result.every(l=>[l.a,l.b].every(p=>p[1]<=26.8||p[1]>=33.2)),'keep real parking aisle open');
assert.ok(result.every(l=>[l.a,l.b].every(p=>!(p[0]>32&&p[0]<38&&p[1]>34&&p[1]<40))),'no paint through building');
assert.ok(result.every(l=>[l.a,l.b].every(p=>!(p[0]>55&&p[0]<63&&p[1]>15&&p[1]<25))),'no paint through mapped island');
assert.equal(parkingMarkings([lot],streets,bounds).length,0,'no fabricated grid in unverified lot');
assert.equal(parkingMarkings([feature(lot.points,{amenity:'parking',surface:'gravel'}),aisle],streets,bounds).length,0);
assert.equal(parkingMarkings([feature(lot.points,{amenity:'parking',parking:'multi-storey'}),aisle],streets,bounds).length,0);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'roc-park-test-'));
try{
 const map=path.join(tmp,'chunks');fs.mkdirSync(map);
 const file=path.join(map,'256_0_0.json.gz'),original={features,streets};
 fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(original)));
 const summary=packParking(tmp);
 assert.equal(summary.chunks,1);assert.equal(summary.mapped,2);
 const first=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
 assert.deepEqual(first.streets.slice(0,streets.length),streets,'original road/parking geometry never altered');
 assert.ok(first.streets.slice(streets.length).every(s=>s.kind==='white'&&s.lift===.145&&s.parkingPaint&&s.rings[0].every(([x,y])=>x>=0&&x<=256&&y>=0&&y<=256)));
 assert.deepEqual(packParking(tmp),summary);
 assert.deepEqual(JSON.parse(zlib.gunzipSync(fs.readFileSync(file))), first,'idempotent packing; no duplicate stripes');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log('Parking layout regression tests passed');

// Survey vertices on a straight aisle must not introduce gaps in the row.
const segmented={...aisle,points:Array.from({length:36},(_,i)=>[5+2*i,30])};
const grouped=parkingMarkings([lot,segmented,stall,block],streets,bounds);
assert.equal(grouped.length,result.length,'same aisle, different vertex spacing');
assert.deepEqual(grouped,result);
