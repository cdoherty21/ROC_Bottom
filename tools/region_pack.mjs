// Update the old metropolitan outline in a built site immediately, without
// mutating the downloaded map-data or rebuilding its 575 downtown chunks.
// New map-data (v3+) uses the exact new acquisition geometry from world_regions.py.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
const RegionMap=createRequire(import.meta.url)('../region_map.js');
export function packRegion(map,canonicalPath){
  const file=path.join(map,'regions.json.gz');
  if(!fs.existsSync(file))return {skipped:'no regions (synthetic fixture)'};
  const old=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  if(old.version>=3||old.label!=='Rochester Metropolitan Planning Area')return {unchanged:true};
  const region=JSON.parse(fs.readFileSync(canonicalPath,'utf8')),scope=new RegionMap(region);
  const snap=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(map,'snapshot.json.gz'))));
  // Current city-centre tiles are all inside. Never silently publish a legacy
  // expanded region with incompatible geometry. Rebuild map-data under v3 first.
  const size=snap.world.size;
  const extra=snap.world.chunks.filter(c=>!scope.contains((c.x+.5)*size,(c.y+.5)*size));
  if(extra.length)throw Error('Legacy map has '+extra.length+' outside-region chunks; rebuild map-data before publication.');
  const before=fs.statSync(file).size;
  fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(region),{level:9}));
  return {towns:region.towns.length,area_km2:region.area_km2,removed_area_km2:Math.round((old.area_km2-region.area_km2)*10)/10,oldBytes:before,newBytes:fs.statSync(file).size,retainedChunks:snap.world.chunks.length};
}
