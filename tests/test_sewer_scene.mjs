import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {fictionalSewerLayout,createSewerPhysics,inFictionalSewer,CELL} from '../sewer_layout.mjs';
await R.init();
const l=fictionalSewerLayout();assert.equal(l.fictional,true);
const reached=new Set([l.tiles[0].id]),queue=[l.tiles[0]];
while(queue.length){const t=queue.shift();for(const p of l.tiles)if(!reached.has(p.id)&&Math.abs(p.x-t.x)+Math.abs(p.z-t.z)<CELL+.001&&Math.abs(p.x-t.x)+Math.abs(p.z-t.z)>CELL-.001){reached.add(p.id);queue.push(p);}}
assert.equal(reached.size,l.tiles.length,'all invented chambers connected');
const stage=createSewerPhysics(R,l);
let traveled=0;for(let i=0;i<150;i++){const r=stage.step(.045,0);traveled+=r.walked;assert.ok(inFictionalSewer(l,r.position.x,r.position.z));}
assert.ok(traveled>6,'RAPIER traversal of actual staged corridor');
for(let i=0;i<150;i++)stage.step(0,-.045);
const stopped=stage.body.translation();assert.ok(stopped.z>-2.3&&stopped.z<-2,'wall stops capsule at actual invented boundary '+stopped.z);
for(let i=0;i<90;i++)stage.step(.04,-.018);
const slid=stage.body.translation();assert.ok(slid.x>stopped.x+2&&slid.z>-2.3,'glancing wall slide');
stage.dispose();
const second=createSewerPhysics(R,l);assert.ok(Math.abs(second.body.translation().x)<.001,'new stage restores fictional spawn independent of world save');second.dispose();
console.log('Fictional sewer layout connectivity, real Rapier capsule walking/collision/sliding and repeat-entry teardown passed');
