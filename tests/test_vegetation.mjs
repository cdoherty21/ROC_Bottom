import assert from 'node:assert/strict';
import {treeKey,vegetationHash,treeLook,grassSample,grassBudget} from '../vegetation_core.mjs';
import {TREE_INVENTORY} from '../tree_inventory.mjs';
const choices=new Set(),ids=new Set();
for(const [key,record] of Object.entries(TREE_INVENTORY)){
  assert.match(key,/^-?\d+,-?\d+$/);
  assert.ok(record[0]>=0&&record[0]<=4&&record[3]>=0&&record[3]<=3.5);
  assert.ok(record[1].startsWith('roc-'));assert.ok(!ids.has(record[1]));ids.add(record[1]);choices.add(record[0]);
  const [x,y]=key.split(',').map(v=>Number(v)/10);assert.equal(treeKey(x,y),key);
  assert.equal(treeLook(x,y,9,3,record).k,record[0]);
}
assert.equal(choices.size,5);assert.ok(ids.size>10000);
for(let i=-50;i<50;i++)for(let j=-10;j<10;j++){
  const l=treeLook(i,j,8,3),m=treeLook(i,j,8,3);
  assert.deepEqual(l,m);assert.ok(l.k>=0&&l.k<4);assert.ok(l.color.every(c=>c>=.65&&c<=1.1));
  assert.ok(vegetationHash(i,j)>=0&&vegetationHash(i,j)<1);
  const a=grassSample(i,j),b=grassSample(i,j);
  assert.deepEqual(a,b);if(a){
    assert.ok(a.x>i*.32&&a.x<(i+1)*.32);assert.ok(a.y>j*.32&&a.y<(j+1)*.32);
    assert.ok(a.height>=.04&&a.height<.19);assert.ok(a.hue>=0&&a.hue<=1);
  }
}
assert.equal(grassBudget(true),2200);assert.equal(grassBudget(false),5500);
console.log('Foliage data, stable species keys, varied grass and fixed instance budgets passed:',ids.size);
