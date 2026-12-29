import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';import '../../cloud/gps_core.js';
import {STORY_SITES,CAMPAIGN} from '../../story_campaign.mjs';
const map=process.argv[2]||'.cloud/map';const roads=JSON.parse(zlib.gunzipSync(fs.readFileSync(map+'/roads.json.gz')));
const g=new ROCGps.RoadGraph(roads.roads);
let previous=CAMPAIGN[0].steps[0].site,count=0;
for(const m of CAMPAIGN)for(const s of m.steps){
  const a=STORY_SITES[previous],b=STORY_SITES[s.site];assert(a&&b);
  if(a!==b){const r=g.route(a.road,b.road);assert(r.distance_m>0&&r.distance_m<10000);if(s.type==='drive')count++;}
  previous=s.site;
}
console.log('All story destinations connected in supplied real map; checked '+count+' drive stages between different sites.');
