import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {catalogs,markers,mapIndex,positionCm,savePreview} from '../tools/unreal_handoff.mjs';
import {makeSave} from '../world_sim.js';
import {createPath} from '../rail_core.mjs';

assert.deepEqual(positionCm([72,60,.28]),[7200,-6000,28]);
assert.deepEqual(positionCm([-972.344,1116.31]),[-97234.4,-111631,null]);
assert.throws(()=>positionCm([1,NaN]),/Invalid/);
const raw=JSON.stringify(makeSave({me:{x:-2,y:3,z:4,heading:0},driving:true,
  car:{placed:true,kind:'sedan',x:5,y:-6,z:2,heading:Math.PI/2}}));
const preview=savePreview(raw);
assert.ok(preview.driving);
assert.deepEqual(preview.player.positionCm,[-200,-300,400]);
assert.deepEqual(preview.car.positionCm,[500,600,200]);
assert.ok(Math.abs(preview.car.yawDegrees+90)<.02);
assert.throws(()=>savePreview('{"v":999}'),/invalid/);

const data=catalogs(),{rail,story,gameplay}=data;
const menu=story.menu.flatMap(a=>a.missions);
for(const m of story.actOne){
  assert.ok(menu.some(item=>item.id===m.id&&['current','locked'].includes(item.status)));
  for(const step of m.steps)assert.ok(story.sites[step.site],step.site);
}
assert.equal(rail.services.length,rail.network.paths.length);
for(const [i,service] of rail.services.entries()){
  const route=createPath(rail.network.paths[i]);
  assert.deepEqual(service.pointsCm,route.points.map(positionCm));
  assert.ok(service.fleet.every(t=>t.offsetM>=0&&t.offsetM<=route.length));
}
assert.ok(Object.keys(data.vehicles.aircraft).length&&Object.keys(data.vehicles.bodies).length);
assert.ok(gameplay.weapons.length&&gameplay.controller.presets.Classic.drive.forward);
const rows=markers(data).trimEnd().split('\n');
assert.ok(rows.includes('board_amtrak,-97234.4,-111631,0,false'));
for(const item of data.progression.collectibles)assert.ok(rows.some(row=>row.startsWith(item.id+',')));
assert.throws(()=>markers({...data,story:{...story,sideMissions:[{id:'BOARD_AMTRAK',at:[1,1]}]}}),/duplicate/);

const site=mkdtempSync(join(tmpdir(),'roc-handoff-'));
try{
  const {region,terrain}=data.geography;
  const pins={region,terrain,trim:{expected_tiles:1}};
  const release={map_data_git_sha:region.map_data_sha,region_extension_sha:region.extension_sha,
    terrain8_archive_sha:terrain.archive_sha,terrain8_manifest_sha256:terrain.manifest_sha256};
  const write=(file,v)=>writeFileSync(join(site,file),gzipSync(JSON.stringify(v)));
  mkdirSync(join(site,'map','chunks'),{recursive:true});
  writeFileSync(join(site,'release.json'),JSON.stringify(release));
  const tile={id:'256:-2:3',x:-2,y:3,hash:'test'};
  write('map/snapshot.json.gz',{world:{id:'demo',size:256,chunks:[tile]},spawn3d:[0,0]});
  write('map/chunks/256_-2_3.json.gz',{...tile,features:[]});
  assert.deepEqual(mapIndex(site,pins).tiles[0].originCm,[-51200,-76800,null]);
  assert.throws(()=>mapIndex(site,{...pins,trim:{expected_tiles:2}}),/count/);
  write('map/chunks/256_-2_3.json.gz',{...tile,id:'wrong'});
  assert.throws(()=>mapIndex(site,pins),/payload/);
  writeFileSync(join(site,'release.json'),JSON.stringify({...release,map_data_git_sha:'wrong'}));
  assert.throws(()=>mapIndex(site,pins),/revision/);
}finally{rmSync(site,{recursive:true,force:true});}
console.log('Unreal handoff checks passed for game catalogs, save poses, rail paths, markers and regional tile identity.');
