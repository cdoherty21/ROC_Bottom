import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';
import '../cloud/gps_core.js';
import {ACT_ONE,ACT_ONE_SITES,MARIO_LAWN} from '../story_act_one.mjs';
const map=process.argv[2],out=process.argv[3];
const packed=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(map+'/map/'+p+'.json.gz')));
const d=packed('roads'),cells=new Set(d.chunks),graph=new ROCGps.RoadGraph(d.roads,(x,y)=>cells.has(`${d.size}:${Math.floor(x/d.size)}:${Math.floor(y/d.size)}`));
const site=ACT_ONE_SITES.a1Mario,road=d.roads.find(r=>r.name==='Rossman Drive');
assert(road&&road.tags.highway==='residential');assert(graph.snap(site.road)[0]<.1);
const chunk=packed('chunks/256_27_12');
assert(chunk.features.some(f=>f.id===MARIO_LAWN.footprint&&f.kind==='building'));
assert(chunk.features.some(f=>f.id===MARIO_LAWN.roadId&&f.name==='Rossman Drive'));
const routes=[];let prev=null;
for(const m of ACT_ONE)for(const [i,s] of m.steps.entries()){
 const dest=ACT_ONE_SITES[s.site].road;assert(graph.snap(dest)[0]<.1,s.site);
 if(s.type==='drive'&&prev){const r=graph.route(prev,dest);assert(r.distance_m>0,`${m.id}:${i}`);routes.push({mission:m.id,step:i,to:s.site,meters:r.distance_m,points:r.points.length});}
 prev=dest;
}
assert.equal(routes.length,15);const report={routes,meters:routes.reduce((a,r)=>a+r.meters,0),mappedFootprint:MARIO_LAWN.footprint,road:MARIO_LAWN.roadId,approach:site.road,snapMeters:graph.snap(site.road)[0]};
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/routes.json',JSON.stringify(report,null,2));console.log(report);
