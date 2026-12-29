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
