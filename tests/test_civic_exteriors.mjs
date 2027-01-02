import assert from 'node:assert/strict';
import {civicExteriorBoards,civicExteriorKind,civicFacadePanels} from '../city_places.mjs';
const box=(x)=>[[x,0],[x+8,0],[x+8,8],[x,8],[x,0]];
const ring=box(0),host={id:'city-test',ring,top:7,tags:{amenity:'fire_station'}};
const f={id:'city-test',kind:'building',points:ring,tags:{amenity:'fire_station'}};
const point={id:'node',kind:'infrastructure',points:[[3,3]],tags:{amenity:'fire_station',name:'Example public firehouse'}};
const args=[[f,point],[host],[-1,-1,20,20],()=>0];
const out=civicExteriorBoards(...args);
assert.equal(out.length,1);assert.equal(out[0].text,'FIRE STATION');assert.equal(out[0].bg,'#752e2b');
assert.equal(civicExteriorBoards([point],[{...host,skip:true}],args[2],args[3]).length,0);
assert.equal(civicExteriorBoards([point],[host],[20,20,40,40],args[3]).length,0);
assert.equal(civicExteriorBoards([point],[{...host,tags:{amenity:'police'}}],args[2],args[3]).length,0);
assert.equal(civicExteriorKind({amenity:'police'}),'POLICE DEPARTMENT');
for(const tags of [{building:'fire_station'},{amenity:'police',access:'private'},{amenity:'fire_station',disused:'yes'},{amenity:'fire_station',abandoned:'yes'},{'disused:amenity':'fire_station'}])assert.equal(civicExteriorKind(tags),'');
console.log('public civic plaques: bounded, source-tagged, generic and deduplicated');
for(const kind of ['FIRE STATION','POLICE DEPARTMENT']){
 const plan=civicFacadePanels(kind,12,6);
 assert.ok(plan.length>=6&&plan.length<=14);
 assert.ok(plan.every(d=>d.t-d.w/2>=0&&d.t+d.w/2<=12&&d.z-d.h/2>=0&&d.z+d.h/2<=6&&d.depth<=.32));
}
for(const [w,h] of [[6,5],[10,3],[12,25],[NaN,6]]) assert.equal(civicFacadePanels('FIRE STATION',w,h).length,0);
