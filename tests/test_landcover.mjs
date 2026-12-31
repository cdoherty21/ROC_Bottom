import assert from 'node:assert/strict';
import {classifyTile,landcoverMask,cropClass,sourceReader,hedgerowEvidence} from '../tools/landcover_pack.mjs';
import {inferredLandscapeTree,landscapeTreeGround} from '../vegetation_core.mjs';
import fs from 'node:fs';import zlib from 'node:zlib';
const shape=(kind,ring)=>({kind,tags:{},geometry:{type:'Polygon',coordinates:[ring]}});
const ring=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
const c={streets:[{kind:'road',rings:[ring(0,122,256,135)]}],features:[shape('building',ring(50,50,80,80)),shape('water',ring(180,180,230,230))]};
const d={origin:[0,0],coarseTerrain:true,trees:[[100,100,12,4]]},dense=()=>[41,95],sparse=()=>[41,25],field=()=>[82,0];
const a=classifyTile(c,d,dense),b=classifyTile(c,d,sparse),f=classifyTile(c,d,field);
assert.deepEqual(a,classifyTile(c,d,dense));assert(a.trees.length>b.trees.length);assert.equal(f.trees.length,0);
const mask=landcoverMask(c,0,0);assert(mask(60,60));assert(mask(200,200));assert(mask(120,127));assert(!mask(100,100));
for(const t of a.trees){assert(!mask(t[0],t[1],t[3]+2));assert(Math.hypot(t[0]-100,t[1]-100)>=t[3]+4);}
const bytes=Buffer.from(f.landcover.cells,'base64');const at=(x,y)=>bytes[(Math.floor(y/4)*64+Math.floor(x/4))*2];
assert.equal(at(60,60),0);assert.equal(at(200,200),0);assert.equal(at(120,127),0);assert.equal(at(100,100),211);
const crowns=Buffer.from([60,60,15,30,100,100,12,40,200,200,12,40,10,127,15,30,44,100,19,43,48,100,10,40]);
const p=classifyTile(c,d,dense,crowns);assert.equal(p.trees.length,2);assert.deepEqual(p.trees.map(x=>x.slice(0,4)),[[44.5,100.5,19,4.3],[48.5,100.5,10,4]]);
assert.equal(hedgerowEvidence(field,100,100,20,4),false);
const margin=(x,y)=>x>=100?[41,55]:[82,0];
assert.equal(hedgerowEvidence(margin,95,80,12,3),true);
assert.equal(hedgerowEvidence(margin,95,80,6,3),false);
const hedge=classifyTile(c,d,margin,Buffer.from([95,75,15,40,20,100,20,40,60,60,20,40]));
assert(inferredLandscapeTree(hedge.trees[0]));
assert.equal(landscapeTreeGround(hedge.trees[0][5],100,50,()=>12.4,()=>9.9),9.9);
assert.equal(landscapeTreeGround([0,'inventory','Acer'],100,50,()=>12.4,()=>9.9),12.4);assert(inferredLandscapeTree(a.trees[0]));
assert.equal(inferredLandscapeTree([10,10,12,4,'lidar']),false);
assert.equal(inferredLandscapeTree([10,10,12,4,'inventory',[0,'A123','Acer']]),false);
assert.equal(hedge.sourceHedges,1);assert.equal(hedge.trees.length,1);
assert.equal(cropClass(21),0);assert.equal(cropClass(82),6);assert.equal(classifyTile(c,d,()=>[255,255]),null);
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../cloud/landcover/rochester-2025.json.gz',import.meta.url))));assert.doesNotThrow(()=>sourceReader(source));assert.throws(()=>sourceReader({...source,dataSha256:'bad'}),/Invalid/);
assert(source.fieldTone?.sources.length===4);assert.throws(()=>sourceReader({...source,fieldTone:{...source.fieldTone,sha256:'bad'}}),/Invalid NAIP/);
const sourceCells=Buffer.from(source.data,'base64'),tone=Buffer.from(source.fieldTone.data,'base64');let samples=0;
for(let i=0;i<tone.length;i++)if(tone[i]){assert([81,82].includes(sourceCells[i*2]));samples++;}
assert(samples>170000);
const brown=classifyTile(c,d,()=>[82,0,255]),green=classifyTile(c,d,()=>[82,0,1]),woods=classifyTile(c,d,()=>[41,85]);
assert.equal(Buffer.from(brown.landcover.cells,'base64')[(25*64+25)*2],255);assert.equal(Buffer.from(green.landcover.cells,'base64')[(25*64+25)*2],128);
assert.equal(Buffer.from(woods.landcover.cells,'base64')[(25*64+25)*2+1],213);
assert.equal(woods.landcover.schema,2);
console.log('Land cover: actual source hash, class masking, raw peak rejection, deterministic density and positional deduplication passed.');

// Source classifications are retained only inside the exact existing mask.
const {cdlReader,cropTile,cropModel}=await import('../tools/landcover_pack.mjs');
const {cropBudget,cropSeason,cropClusters,cropAt,safeCrop,readCropTile,cellKey}=await import('../crop_core.mjs');
const cdl=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../cloud/landcover/cdl-2025.json.gz',import.meta.url))));
assert.equal(cdl.year,2025);assert.equal(cdl.nativeMetres,30);assert.equal(cdl.sources.length,6);assert.equal(cdl.statistics['1'],11662);assert.equal(cdl.statistics['5'],9471);assert(cdl.statistics['176']>90000);
assert.throws(()=>cdlReader({...cdl,dataSha256:'bad'},source),/Invalid CDL/);const readCDL=cdlReader(cdl,source);assert.equal(readCDL(13826,3736)[0],1);assert.equal(readCDL(13898,4207)[0],5);
assert.deepEqual([1,5,36,37,24,176,141,0].map(cropModel),[1,2,3,3,4,5,0,0]);
const sameMask=classifyTile(c,d,field,null,(x,y)=>[x<128?1:5,2]);assert.deepEqual(sameMask.landcover,f.landcover);assert.deepEqual(sameMask.trees,f.trees);
const cr=readCropTile(sameMask.crops,0,0),tileMap=new Map([[cellKey(0,0),cr]]);
assert.equal(cropAt(tileMap,20,20).kind,1);assert.equal(cropAt(tileMap,140,30).kind,2);assert.equal(cropAt(tileMap,60,60),null);assert.equal(cropAt(tileMap,200,200),null);assert.equal(cropAt(tileMap,100,100),null);assert.equal(cropAt(tileMap,120,127),null);
assert.equal(cropAt(tileMap,254,254).kind,2);const adjoining=classifyTile({features:[],streets:[]},{origin:[256,0],trees:[]},field,null,()=>[5,2]);tileMap.set(cellKey(256,0),readCropTile(adjoining.crops,256,0));assert(safeCrop(tileMap,255.8,110,2,2,.7,.3));tileMap.delete(cellKey(256,0));assert.equal(cropAt(tileMap,300,30),null);assert(!safeCrop(tileMap,50,55,1,2,1.5,1.5));assert.equal(readCropTile({...sameMask.crops,year:2024},0,0),null);
for(const low of [true,false]){const budget=cropBudget(low),chosen=cropClusters(tileMap,120,100,low);assert(chosen.near.length>0&&chosen.mid.length>0);assert(chosen.near.length<=budget.near&&chosen.mid.length<=budget.mid);assert.deepEqual(chosen,cropClusters(tileMap,120,100,low));for(const v of [...chosen.near,...chosen.mid])assert.equal(cropAt(tileMap,v.x,v.y).kind,v.kind);}
assert(cropSeason(1,'summer').height>1.8&&cropSeason(1,'summer').height<2.6);assert(cropSeason(2,'summer').height<.8);assert(cropSeason(1,'winter').height<.25);assert(cropSeason(5,'summer').height<.35);
console.log('CDL: six actual county source hashes/30m metadata, field mask and crown/road exclusion, two real crop locations, deterministic bounded row plants and seasonal heights passed.');
