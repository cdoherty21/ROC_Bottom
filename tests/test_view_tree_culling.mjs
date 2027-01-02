import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
const file=p=>new URL('..'+p,import.meta.url).href;
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const addons=asModule(fs.readFileSync(new URL('../vendor/three_addons.js',import.meta.url),'utf8').replaceAll('/vendor/three.module.min.js',file('/vendor/three.module.min.js')));
const source=fs.readFileSync(new URL('../tree3d.js',import.meta.url),'utf8').replace(/from '([^']+)'/g,(_,p)=>"from '"+(p==='/vendor/three_addons.js'?addons:file(p))+"'");
const {plantTrees,tickTrees,treeBoxClass,setFarTreeCullingEnabled,treeCullingStats,tipTree}=await import(asModule(source));
const scene=new THREE.Scene(),g=new THREE.Group();scene.add(g);
const woodMat=new THREE.MeshBasicMaterial(),leafMat=new THREE.MeshBasicMaterial();
const trees=[];
for(let d=0;d<4;d++)for(let i=0;i<20;i++){
 const a=d*Math.PI/2+(i%5-2)*.04,r=55+Math.floor(i/5)*18, x=Math.sin(a)*r,y=Math.cos(a)*r;trees.push([x,y,9+i%7,3.6]);
}
for(const [x,y] of [[0,18],[0,-18],[18,0],[-18,0]])trees.push([x,y,8,3]);
plantTrees(trees,g,{groundAt:()=>0,woodMat,leafMat,shadows:false});
const camera=new THREE.PerspectiveCamera(65,1.6,.1,500);camera.position.set(0,1.7,0);
const args={woodMat,leafMat,low:true,shadows:false,winter:false};
const frustum=new THREE.Frustum(),mat=new THREE.Matrix4(),box=new THREE.Box3();
function view(a){camera.lookAt(Math.sin(a)*100,1.7,-Math.cos(a)*100);camera.updateMatrixWorld(true);frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
function snapshot(){
 const m=new Map();
 g.traverse(o=>{if(!o.name.startsWith('roc-tree-'))return;const list=[];
 for(let i=0;i<o.count;i++){const a=new THREE.Matrix4();o.getMatrixAt(i,a);const color=new THREE.Color();o.getColorAt(i,color);list.push({key:a.elements.map(v=>Math.fround(v)).join(',')+'|'+color.toArray().join(','),matrix:a});}
 m.set(o,list);});return m;
}
view(0);setFarTreeCullingEnabled(false);tickTrees(scene,camera,args);const all=treeCullingStats(),full=snapshot();
assert.equal(all.resident,trees.length);assert.equal(all.farDrawn,all.farSelected);
let prior=null;
for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5,0]){
 view(a);setFarTreeCullingEnabled(true);tickTrees(scene,camera,args);const visible=snapshot(),stats=treeCullingStats();
 assert.equal(stats.resident,all.resident);assert.equal(stats.farSelected,all.farSelected);assert(stats.hidden>40,JSON.stringify(stats));
 let keys=[];
 for(const [mesh,list] of full){
   const current=new Set(visible.get(mesh).map(v=>v.key));const originals=new Set(list.map(v=>v.key));
   for(const k of current){assert(originals.has(k));keys.push(k);}
   if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
   for(const v of list)if(frustum.intersectsBox(box.copy(mesh.geometry.boundingBox).applyMatrix4(v.matrix)))assert(current.has(v.key),'a possibly visible original tree was culled');
 }
 if(prior)assert.notDeepEqual(keys.sort(),prior,'turn immediately restores a different visible subset');
 prior=keys.sort();
}
// The hierarchy classifier must never reject an intersecting transformed box.
let seed=42;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
for(let i=0;i<1000;i++){
 const a=new THREE.Vector3(random()*600-300,random()*50-10,random()*600-300),b=a.clone().add(new THREE.Vector3(random()*30,random()*30,random()*30));
 const b0=new THREE.Box3(a,b);assert.equal(treeBoxClass(frustum,b0)>=0,frustum.intersectsBox(b0));}
setFarTreeCullingEnabled(false);tickTrees(scene,camera,args);assert.equal(treeCullingStats().farDrawn,all.farSelected);
const beforeFall=snapshot();tipTree(trees[0][0],trees[0][1],1.0);tickTrees(scene,camera,args);const afterFall=snapshot();
assert([...beforeFall].some(([m,v])=>v.map(x=>x.key).join('|')!==afterFall.get(m).map(x=>x.key).join('|')),'fallen tree matrix updates the original batch');
assert.equal(treeCullingStats().resident,all.resident);
setFarTreeCullingEnabled(true);tickTrees(scene,camera,args);assert(treeCullingStats().hidden>40);
tickTrees(scene,camera,{...args,low:false,shadows:true});assert.equal(treeCullingStats().farDrawn,treeCullingStats().farSelected,'other cameras keep the complete batches');
console.log('Distant Low tree culling: all tree identities retained, exact geometry and color, four turns recover visible instances, Auto restoration, 1000 frustum box checks.');
