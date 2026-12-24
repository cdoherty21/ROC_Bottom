// Exercise the same browser modules with the bundled Three.js in Node.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'roc-civic-'));
try {
  for(const [src,dst] of [['vendor/three.module.min.js','three'],['vendor/three_addons.js','addons'],['landmarks3d.js','landmarks']]){
    const code=fs.readFileSync(new URL('../'+src,import.meta.url),'utf8')
      .replaceAll('/vendor/three.module.min.js','./three.mjs').replaceAll('/vendor/three_addons.js','./addons.mjs');
    fs.writeFileSync(path.join(tmp,dst+'.mjs'),code);
  }
  const load=name=>import(pathToFileURL(path.join(tmp,name+'.mjs')));
  const {Box3}=await load('three');
  const {eastmanHQ,plazaMast,sibleyClock,sibleySquare,updateCrowns}=await load('landmarks');
  const wing=[[-826.967,507.279],[-769.584,521.623],[-734.126,530.48],[-710.176,584.551],[-751.58,642.3],[-843.568,567.937]];
  const store=sibleySquare(wing,[...wing.slice(1,4),[-730,612],[-766,601]]);
  const tower=eastmanHQ([[-2017,940],[-1942,864],[-1913,891],[-1880,930],[-1927,1025]]);
  const mast=plazaMast({}),clock=sibleyClock();
  for(const [g,h] of [[tower,111.6],[store,54.125],[mast,58.38],[clock,27.75]]){
    const b=new Box3().setFromObject(g);
    assert.ok(Math.abs(b.max.y-h)<.1);
    assert.ok(g.children.length<20);
    for(const m of g.children){
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    }
  }
  assert.ok(new Box3().setFromObject(store).max.z < -500);
  const vertices=g=>g.children.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  assert.ok(vertices(plazaMast({},true))<vertices(mast));
  const glow=()=>Math.max(...mast.children.map(m=>m.material.emissiveIntensity));
  updateCrowns(0);const day=glow();updateCrowns(1);assert.ok(glow()>day);
  console.log('Civic landmark geometry, placement, batching and night lighting passed');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
