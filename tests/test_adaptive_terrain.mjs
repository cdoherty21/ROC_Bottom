import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {prepareAdaptiveTerrain,terrainMeshHeight,seamCellTriangles,terrainNeedsSeamConform,conformTerrainTriangle} from '../road_grade_core.mjs';
function assess(t){
 const before=t.h.slice(); let error0=0,error1=0,m=0,coarse={...t};
 delete coarse.adaptiveCells;delete coarse.adaptiveCount;
 const count=prepareAdaptiveTerrain(t);
 assert.ok(count<=384);assert.deepEqual(t.h,before,'native source preserved');
 for(let j=0;j<t.n;j++)for(let i=0;i<t.n;i++){
  const x=t.x0+i*t.grid,y=t.y0+j*t.grid,h=t.h[j*t.n+i];
  const a=terrainMeshHeight(coarse,x,y,2),b=terrainMeshHeight(t,x,y,2);
  if(i%2===0&&j%2===0||i===0||j===0||i===t.n-1||j===t.n-1)assert.ok(Math.abs(a-b)<1e-6,'original mesh vertices and cross-tile boundaries unchanged');
  error0+=(a-h)**2;error1+=(b-h)**2;m++;
 }
 assert.ok(error1<=error0+1e-5,'native sample fit not degraded');
 // Every sampled triangle shares a single height plane with draped surfaces.
 let faces=0;
 for(let j=0;j<t.adaptiveCount;j++)for(let i=0;i<t.adaptiveCount;i++){
  const tris=seamCellTriangles(t,i,j);if(!tris)continue;faces+=tris.length-2;
  for(const tri of tris){const p=tri[0].map((_,k)=>(tri[0][k]+tri[1][k]+tri[2][k])/3);assert.ok(Math.abs(terrainMeshHeight(t,p[0],p[1],2)-p[2])<1e-5);}
  const x=t.x0+i*4,y=t.y0+j*4,cover=[[x+.05,y+.05],[x+3.95,y+.65],[x+.42,y+3.86]];
  assert.ok(terrainNeedsSeamConform(t,cover));
  for(const p of conformTerrainTriangle(cover,t.x0,t.y0,4,t)){const z=p.map(q=>terrainMeshHeight(t,...q,2)),q=p[0].map((_,k)=>(p[0][k]+p[1][k]+p[2][k])/3);assert.ok(Math.abs(terrainMeshHeight(t,...q,2)-(z[0]+z[1]+z[2])/3)<1e-4);}
 }
 assert.ok(faces<=384*18,'bounded additional triangle count');
 return {count,additionalFaces:faces,rmsBefore:Math.sqrt(error0/m),rmsAfter:Math.sqrt(error1/m)};
}
let n=9,h=new Float32Array(n*n);
for(let j=0;j<n;j++)for(let i=0;i<n;i++)h[j*n+i]=i*.15+j*.06+(i===3&&j>=2&&j<=5?2:0);
let r=assess({x0:0,y0:0,n,grid:2,meshStep:2,h});assert.ok(r.count>0&&r.rmsAfter<r.rmsBefore*.01);console.log('synthetic break',r);
h=Float32Array.from({length:n*n},(_,i)=>(i%n)*.08+Math.floor(i/n)*.11);assert.equal(prepareAdaptiveTerrain({x0:0,y0:0,n,grid:2,meshStep:2,h}),0);
assert.equal(prepareAdaptiveTerrain({x0:0,y0:0,n,grid:8,meshStep:1,h,coarse:true}),0);

// A thin diagonal broad polygon should not trigger unrelated grade cells in its bounding rectangle.
const isolated={x0:0,y0:0,n:9,grid:2,meshStep:2,h:new Float32Array(81),adaptiveCells:new Set([3]),adaptiveCount:4};
assert.equal(terrainNeedsSeamConform(isolated,[[.05,.05],[.05,15.95],[15.95,15.95]]),false);
assert.equal(terrainNeedsSeamConform(isolated,[[12.1,.1],[15.9,.9],[12.1,3.9]]),true);
for(const path of process.argv.slice(2)){
 const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path))),raw=Buffer.from(d.terrain_cm,'base64'),h=new Float32Array(raw.length/2);
 for(let i=0;i<h.length;i++)h[i]=raw.readInt16LE(i*2)/100;
 if(d.grid!==2)continue;
 const r=assess({x0:d.origin[0],y0:d.origin[1],n:d.n,grid:2,meshStep:2,h});console.log('actual mapped native elevation fit',path.split('/').at(-1),r);
}
