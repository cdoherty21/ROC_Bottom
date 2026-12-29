import assert from 'node:assert/strict';
import {bridgeNormal,reachableDeck,spanProjection,conformTerrainTriangle} from '../road_grade_core.mjs';
const bridge={pts:[[-10,0,6],[10,0,6]],half:4,kind:'road',ids:['upper']};
const sky={pts:[[0,-10,11],[0,10,11]],half:2,kind:'skyway',ids:['skyway']};
const foot={pts:[[0,-10,5],[0,10,5]],half:2,kind:'path',ids:['foot']};
const rail={pts:[[-10,0,7],[10,0,7]],half:3,kind:'rail',ids:['rail']};
assert.equal(reachableDeck([bridge,sky,foot,rail],0,0,1,['road']),null);
assert.equal(reachableDeck([bridge,sky,foot,rail],0,0,6.6,['road']),6);
assert.equal(reachableDeck([bridge,sky,foot,rail],0,0,30,['road','path']),6);
assert.equal(reachableDeck([bridge],0,0,6.6,['road'],'not-upper'),null);
assert.equal(reachableDeck([bridge],0,0,6.6,['road'],'upper'),6);
const points=[[0,0,3],[5,0,3],[5,5,3]];
assert.deepEqual(bridgeNormal(points,0),[-0,1]);
const mid=bridgeNormal(points,1);assert(Math.abs(mid[0]+1)<1e-8&&Math.abs(mid[1]-1)<1e-8);
assert.equal(spanProjection(bridge,0,0).z,6);
console.log('Grade-aware vehicle deck, skyway exclusion, shared bridge edge and source identity passed');

const tri=[[-1,-1],[3,-1],[0,3]],tess=conformTerrainTriangle(tri,0,0,2);
const area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
assert(tess.length>1);assert(Math.abs(tess.reduce((sum,t)=>sum+area(t),0)-area(tri))<1e-7);
for(const t of tess){const mx=t.reduce((s,p)=>s+p[0]/3,0),my=t.reduce((s,p)=>s+p[1]/3,0),x=Math.floor(mx/2)*2,y=Math.floor(my/2)*2;
 assert(t.every(p=>p[0]>=x-1e-7&&p[0]<=x+2+1e-7&&p[1]>=y-1e-7&&p[1]<=y+2+1e-7));
 const d=t.map(p=>p[0]-x-(p[1]-y));assert(d.every(v=>v>=-1e-7)||d.every(v=>v<=1e-7));
}
console.log('Terrain-aligned pavement clipping preserves the full triangle without crossings');
import {terrainMeshHeight,barrierRing} from '../road_grade_core.mjs';
const mesh={x0:10,y0:20,n:3,grid:1,h:[0,9,2,9,99,9,4,9,8]};
assert.equal(terrainMeshHeight(mesh,11,21,2),4,'midpoint lies on visible coarse triangle, not source spike 99');
assert.equal(terrainMeshHeight(mesh,11.5,20.5,2),3,'same diagonal as rendered terrain');
assert.deepEqual(barrierRing([0,0],[10,0],0,1,4,[[-.3,0],[0,.8],[.3,0]]),[[0,3.7],[10,3.7],[10,4.3],[0,4.3]]);
console.log('Rendered height and barrier cross-section regression tests passed');
import {spatialCells,cellItems} from '../road_grade_core.mjs';
const items=[{box:[-2,-1,2,1]},{box:[15.9,15.9,16.1,16.1]},{box:[50,50,55,55]}];
const bins=spatialCells(items,p=>p.box,16,.4);
for(let x=-4;x<60;x+=.35)for(let y=-2;y<60;y+=.61){
 const hits=items.filter(({box:b})=>x>=b[0]-.35&&x<=b[2]+.35&&y>=b[1]-.35&&y<=b[3]+.35);
 assert.ok(hits.every(item=>cellItems(bins,x,y).includes(item)),'no missed collision '+x+','+y);
}
assert.ok(cellItems(bins,0,0).length<items.length);
console.log('Tile collision index preserves cross-cell bounds and removes far candidates');

// A repeated survey point must not collapse the bridge strip at a joint.
const repeated=[points[0],points[1],[...points[1]],points[2]];
assert.deepEqual(bridgeNormal(repeated,1),mid);
assert.deepEqual(bridgeNormal(repeated,2),mid);
