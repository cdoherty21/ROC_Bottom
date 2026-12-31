import assert from 'node:assert/strict';
import {CELL,TILE,HN,CN,MAGIC,cellId,tileKey,streetHorizonProfile,streetHorizonPlan,decodeStreetFar,horizonHeight,horizonMeshHeight,stitchHorizonCell,chooseHorizonBuildings} from '../street_horizon_core.mjs';
const text=new TextEncoder().encode(JSON.stringify([[200,9,[[100,100],[200,100],[200,200],[100,200]]]])),nb=2,nt=3;
const buffer=new ArrayBuffer(16+HN*HN*2+nb*14+nt*8+CN*CN*3+text.length),v=new DataView(buffer);
[MAGIC,nb,nt,text.length].forEach((x,i)=>v.setInt32(i*4,x,true));
const heights=new Int16Array(buffer,16,HN*HN);for(let j=0;j<HN;j++)for(let i=0;i<HN;i++)heights[j*HN+i]=i*100+j*200;
const rows=new Int16Array(buffer,16+HN*HN*2,nb*7);rows.set([100,100,80,60,0,60,1,3000,100,100,80,1000,100,3]);
const coverAt=16+HN*HN*2+nb*14+nt*8;new Uint8Array(buffer,coverAt,CN*CN).fill(128);new Uint8Array(buffer,coverAt+CN*CN,CN*CN).fill(64);new Uint8Array(buffer,coverAt+CN*CN*2,CN*CN).fill(255);
new Uint8Array(buffer,coverAt+CN*CN*3).set(text);
const tile=decodeStreetFar(buffer,-1,0,256);
assert.equal(tile.small.length,2);assert.equal(tile.tall.length,1);assert.deepEqual([...tile.cover.slice(0,4)],[128,64,255,0]);
assert.equal(horizonHeight(tile,-2048+16,16),1.5);
assert.equal(horizonMeshHeight(tile,-2048+16,16,64),1.5);
const steep={...tile,heights:tile.heights.slice()};steep.heights[HN+1]=1200;
assert.equal(horizonMeshHeight(steep,-2048+32,32,64),3);
assert.equal(horizonHeight(steep,-2048+32,32),12);assert.equal(horizonHeight(tile,-2048+2048,2048),192);
assert.equal(tile.small[0].cell,cellId(-8,0));assert.equal(tile.small[1].cell,cellId(-7,0));
assert.equal(tile.tall[0].h,20);
const profile=streetHorizonProfile(true),valid=new Set([cellId(-8,0),cellId(-7,0),cellId(-6,0)]),loaded=new Set([cellId(-8,0)]);
let plan=streetHorizonPlan(-1950,128,valid,loaded,profile);
assert(!plan.active.has(cellId(-8,0)));assert(plan.active.has(cellId(-7,0)));assert(plan.active.size===2);
let choices=chooseHorizonBuildings(new Map([[tileKey(-1,0),{data:tile}]]),plan,profile);
assert.equal(choices.small,1);assert.equal(choices.tallTriangles,0);
loaded.delete(cellId(-8,0));loaded.add(cellId(-7,0));
plan=streetHorizonPlan(-1950,128,valid,loaded,profile);choices=chooseHorizonBuildings(new Map([[tileKey(-1,0),{data:tile}]]),plan,profile);
assert.equal(choices.small,1);assert(choices.tallTriangles>0);assert(!plan.active.has(cellId(-7,0)));
const many=new Set();for(let i=-15;i<=15;i++)for(let j=-15;j<=15;j++)many.add(cellId(i,j));
plan=streetHorizonPlan(0,0,many,new Set(),profile);assert(plan.cells.length<=profile.maxCells);assert(plan.tiles.length<=profile.maxTiles);
assert.throws(()=>decodeStreetFar(buffer.slice(0,-1),-1,0,256),/Truncated/);
const extended=new Uint8Array(buffer.byteLength+CN*CN);extended.set(new Uint8Array(buffer));extended.fill(201,buffer.byteLength);
const tr=new Int16Array(extended.buffer,16+HN*HN*2+nb*14,nt*4);tr.set([3000,100,120,35,4100,100,180,50,100,100,90,30]);
const newTile=decodeStreetFar(extended.buffer,-1,0,256);
assert.equal(newTile.cover[3],201);assert.equal(newTile.trees.length,3);
const active={...plan,active:new Set([cellId(-7,0),cellId(-6,0)]),cx:-1790,cy:0};
const selectedTrees=chooseHorizonBuildings(new Map([[tileKey(-1,0),{data:newTile}]]),active,{...profile,maxTrees:1});
assert.equal(selectedTrees.groups.get(tileKey(-1,0)).trees.length,1);
console.log('Street horizon: real far binary layout, terrain, source-only cells, atomic near handoff, bounded tile/geometry profile PASS.');

// Native near edge with a steep measured intermediate ridge; far 64m interior
// has no samples for it. The visual transition must share every drawn vertex.
const ng={x0:-2048,y0:0,n:33,grid:8,meshStep:1,h:new Float32Array(33*33)};
for(let j=0;j<33;j++)for(let i=0;i<33;i++)ng.h[j*33+i]=5+Math.sin(j*.23)*18;
const near=(i,j)=>i===-8&&j===0?ng:null;
const c={i:-7,j:0},stitched=stitchHorizonCell(tile,c,64,near),plain=stitchHorizonCell(tile,c,64,()=>null);
assert.equal(plain.indices.length/3,32);assert.equal(plain.adjusted,false);assert(stitched.adjusted);
for(let j=0;j<33;j++){const x=-1792,y=j*8,z=ng.h[j*33+32];assert(stitched.verts.some(v=>v[0]===x&&v[1]===y&&v[2]===z));assert(Math.abs(stitched.heightAt(x,y)-z)<1e-6);}
let area=0;for(let i=0;i<stitched.indices.length;i+=3){const [a,b,c]=stitched.indices.slice(i,i+3).map(k=>stitched.verts[k]);const A=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;assert(A>0);area+=A;}assert.equal(area,256*256);
const diagonal=stitchHorizonCell(tile,{i:-7,j:1},64,near);assert.equal(diagonal.verts[0][2],ng.h[32*33+32]);assert.equal(stitched.verts[20][2],diagonal.verts[0][2]);
assert(stitched.indices.length/3<80); // only perimeter strip, unchanged draws
console.log('Street horizon: exact native near-edge vertices, shared corner, complete coverage, bounded transition strip PASS.');
