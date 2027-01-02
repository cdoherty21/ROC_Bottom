import {test} from 'node:test';
import assert from 'node:assert/strict';
import {STATIONS,validStop,closestStop,SubwayTrip,DWELL,DOORS,legDuration,STAIR,subwayFloor,subwayWalk,subwayWalkable} from '../subway_core.mjs';
import fs from 'node:fs';
test('museum late-era stop order, unique stable IDs and finite fictional zones',()=>{
 assert.equal(STATIONS.length,22);
 assert.deepEqual(STATIONS.map(s=>s.name),['General Motors','Driving Park','Lexington','Glenwood','Emerson','Edgerton Park','Lyell Avenue','West Main Street','City Hall','Court Street','Meigs-Goodman','Monroe Avenue','Culver','Colby','Winton','East Ave.','Halfway','Highland','Ashbourne','Elmwood','Sunset','Rowlands']);
 assert.equal(new Set(STATIONS.map(s=>s.id)).size,22);
 STATIONS.forEach((s,i)=>{assert(s.point.every(Number.isFinite));assert.equal(closestStop(...s.point),i);});
});
test('every directed adjacent pair including reverse is reachable; doors stay closed while moving',()=>{
 for(const a of [0,21]){
  const end=a===0?21:0,d=Math.sign(end-a),trip=new SubwayTrip(a);
  assert.equal(trip.board(end),true);assert.equal(trip.alight(),false);
  for(let i=a;i!==end;i+=d){
   trip.tick(DOORS);assert.equal(trip.phase,'moving');assert.equal(trip.doors,0);assert.equal(trip.next,i+d);
   trip.tick(legDuration(i,i+d));assert.equal(trip.station,i+d);assert.equal(trip.phase,'opening');
   trip.tick(DOORS);assert.equal(trip.doors,1);
   if(trip.station!==end){assert.equal(trip.phase,'dwell');trip.tick(DWELL);}else assert.equal(trip.phase,'arrived');
  }
  assert.equal(trip.alight(),true);assert.equal(trip.station,end);assert.equal(trip.phase,'platform');
 }
});
test('alight at intermediate stop and choose reverse destination; large dt cannot skip intended destination',()=>{
 const trip=new SubwayTrip(7);assert(trip.board(12));trip.tick(DOORS*2+legDuration(7,8));
 assert.equal(trip.station,8);assert(trip.alight());assert(trip.board(2));trip.tick(10000);
 assert.equal(trip.station,2);assert.equal(trip.phase,'arrived');assert(trip.alight());assert.equal(trip.board(2),false);
});
test('invalid stations and time input rejected',()=>{
 assert.throws(()=>new SubwayTrip(-1));assert.throws(()=>legDuration(0,2));assert(!validStop(22));
 const trip=new SubwayTrip(1);assert(!trip.board(22));assert(!trip.board(2.2));trip.tick(NaN);trip.tick(-1);assert.equal(trip.phase,'platform');
});
test('published browser integration and validated surface landing',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('../cloud/game_files.json',import.meta.url)));
 assert.equal(manifest['/subway3d.js'],'subway3d.js');assert.equal(manifest['/subway_core.mjs'],'subway_core.mjs');
 const entry=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');assert.match(entry,/if \(subway\.draw\(realDt\)\).*return/);
 const anchor=entry.slice(entry.indexOf('function subwayAnchor(s)'),entry.indexOf('const subway=createSubway'));
 assert.match(anchor,/regionMap.*world\.chunks/);
 assert.match(anchor,/loaded\(xx,yy\).*Water\.waterAt\(xx,yy\).*characterSolid\(xx,yy,zz/);
 const bridge=entry.slice(entry.indexOf('const subway=createSubway'),entry.indexOf('subwayPortalSolid=subway.worldSolid'));
 assert.match(bridge,/prefetch:s=>.*regionMap.*world\.chunks.*stream\.tick/);
 assert.match(bridge,/surface:a=>\{/);assert.match(bridge,/if\(!loaded\(x,y\)\|\|Water\.waterAt\(x,y\)\)return false/);
 assert.match(bridge,/characterSolid\(x,y,z,\{includeOccupied:true\}\)/);
 assert.doesNotMatch(bridge,/fastTravelWaypoint\(|respawnAt\(/,'subway never invokes the loading/fast-travel pipeline');
 assert.match(entry,/subway\.worldTick\(realDt\)/);
 const room=fs.readFileSync(new URL('../subway3d.js',import.meta.url),'utf8');
 assert.match(room,/subwayWalk\(/);assert.match(room,/px<\.72.*DOOR_Z/);
 assert.match(room,/trip\.seated&&open&&px>1\.86&&trip\.alight\(\)/);
 assert.match(room,/pz>=STAIR\.entry-\.02&&pz>beforeZ/);
 assert.doesNotMatch(room,/fastTravelWaypoint\(|respawnAt\(/);
});

test('original fictional station entrance floor and walk-through train doors',()=>{
 let p={x:STAIR.x,z:STAIR.entry-.04};const previous=subwayFloor(p.x,p.z);
 for(let i=0;i<180;i++)p=subwayWalk(p,0,-.055);
 assert.ok(p.z<STAIR.start&&previous-p.y>3);
 for(let i=0;i<315;i++)p=subwayWalk(p,0,-.05);
 assert.ok(p.z<7.0&&p.z>5.9);
 // Approach must use an open actual door, not the track edge elsewhere.
 const blocked=subwayWalk({x:3,z:0},-4,0);assert.ok(blocked.x>=1.86);
 const closed=subwayWalk({x:3,z:6.45},-4,0,{open:false});assert.ok(closed.x>=1.86);
 let q=subwayWalk({x:3,z:6.45},-2.4,0,{open:true});assert.ok(q.x<=.72&&q.y===1.315);
 q=subwayWalk(q,3,0,{aboard:true,open:false});assert.ok(q.x<=.95);
 q=subwayWalk(q,3,0,{aboard:true,open:true});assert.ok(q.x>1.86);
 assert.ok(!subwayWalkable(2,25)&&!subwayWalkable(4.75,40));
});
