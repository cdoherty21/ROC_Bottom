// Apply source-specific geometry changes to only the reviewed published tiles.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';
import {NEIGHBORHOOD_EVIDENCE,applyNeighborhoodEvidence} from '../neighborhood_evidence.mjs';
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
const write=(p,o)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(o),{level:9}));
export function packNeighborhoodEvidence(map){
 const stats={tiles:0,sidewalkTiles:0,treeGroups:0,removedTreeDuplicates:0};
 for(const id of Object.keys(NEIGHBORHOOD_EVIDENCE)){
    const name=id.replaceAll(':','_')+'.json.gz',cp=path.join(map,'chunks',name),dp=path.join(map,'detail',name);
    if(!fs.existsSync(cp)||!fs.existsSync(dp))continue;
    const c=read(cp),d=read(dp),r=applyNeighborhoodEvidence(id,c.streets,d.trees,c.features);
    if(r.streets===c.streets&&r.trees===d.trees)continue;
    stats.tiles++;
    if(r.streets!==c.streets){c.streets=r.streets;write(cp,c);stats.sidewalkTiles++}
    if(r.trees!==d.trees){stats.removedTreeDuplicates+=(d.trees?.length||0)-r.trees.length;d.trees=r.trees;write(dp,d);stats.treeGroups+=r.treeGroups}
 }
 return stats;
}

import {ROSSMAN_SURFACES,applyRossmanSurfaces} from '../rossman_evidence.mjs';
export function packRossmanEvidence(map){
 const stats={tiles:0,driveways:0,removedWalkM2:0};
 for(const [id,p] of Object.entries(ROSSMAN_SURFACES)){
   const cp=path.join(map,'chunks',id.replaceAll(':','_')+'.json.gz');
   if(!fs.existsSync(cp))continue;
   const c=read(cp),next=applyRossmanSurfaces(id,c.streets,c.features);
   if(next===c.streets)continue;
   c.streets=next;write(cp,c);stats.tiles++;stats.driveways+=p.driveways.length;stats.removedWalkM2+=p.removedM2;
 }
 return stats;
}
