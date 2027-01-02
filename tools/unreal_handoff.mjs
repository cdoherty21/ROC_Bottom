// Offline export only. Never runs Unreal, modifies a save, or publishes game files.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import controls from '../controls.js';
import {DAY_MINUTES, START_HOUR, SKY_STOPS, PERSONAS, SAVE_KEY, readSave} from '../world_sim.js';
import {CAR, CITY_SERVICE, RINGO, WEAPONS, SIGNAL} from '../gameplay.js';
import {CRIMES, UNITS, FOOT} from '../police.js';
import {CAT_ASSIST} from '../ringo_assist.mjs';
import {ACT_ONE, ACT_ONE_SITES, ACT_ONE_CINEMATICS} from '../story_act_one.mjs';
import {CAMPAIGN, STORY_SITES} from '../story_campaign.mjs';
import {parseStoryBible, missionMenu} from '../story_menu.mjs';
import {STORY_INTERIORS} from '../story_interior_core.mjs';
import {SIDE_MISSIONS} from '../side_missions.mjs';
import {SOCIAL_CONTACTS, SOCIAL_EVENTS} from '../social_world.mjs';
import {TIERS} from '../jobs.js';
import {EXPLORER_ITEMS} from '../collectibles_data.mjs';
import {WARDROBE, PALETTES} from '../personal_progression.mjs';
import {GARAGE_STOCK} from '../personal_garage.mjs';
import {BODIES, TRAFFIC_MIX, STYLES} from '../car_core.mjs';
import {FUEL_CLASSES} from '../vehicle_fuel.mjs';
import {TYPES, PUSHBACK_SPEED} from '../flight_core.mjs';
import {PARKED, AIRLINES} from '../airport_core.mjs';
import {BOAT_COURSE} from '../boat_practice.mjs';
import {network} from '../rail_data.mjs';
import {AMTRAK, FAIRPORT, CAR_LENGTH, createRailTraffic} from '../rail_core.mjs';
import {STATIONS} from '../subway_core.mjs';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const read=path=>readFileSync(join(root,path));
const json=path=>JSON.parse(read(path));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trimEnd();
const schema='roc-unreal-handoff/1';

function encode(value){
  return JSON.stringify(value,(key,v)=>{
    if(typeof v==='function'||typeof v==='number'&&!Number.isFinite(v)||v instanceof Set||v instanceof Map)
      throw Error('Unsupported catalog value at '+key);
    return v;
  })+'\n';
}

// Match world_native_plan.py. Missing elevation must be resolved on the real surface.
/** @param {number[]} point @returns {[number,number,number|null]} */
export function positionCm(point){
  const [x,y,z]=point;
  if(![x,y].every(Number.isFinite)||z!==undefined&&!Number.isFinite(z))throw Error('Invalid world point');
  const cm=value=>Math.round(value*10000)/100||0;
  return [cm(x),cm(-y),z===undefined?null:cm(z)];
}

/** @param {string} text Raw roc.save.v1 JSON, never read from a live profile. */
export function savePreview(text){
  const save=readSave(text);
  if(!save)throw Error('Unsupported or invalid browser save');
  const pose=p=>({positionCm:positionCm([p.x,p.y,p.z]),yawDegrees:Number.isFinite(p.heading)?-p.heading*180/Math.PI:null});
  return {key:SAVE_KEY,player:pose(save.player),car:save.car?pose(save.car):null,driving:save.driving};
}

export function sourceIndex(){
  const files=git('ls-files','-z').split('\0').filter(Boolean);
  const routes=json('cloud/game_files.json');
  const tracked=new Set(files),storageKeys=new Map(),generated=[];
  const generator='tools/vendor_rapier.py';
  const pins=read(generator).toString();
  for(const file of ['vendor/rapier.mjs','vendor/rapier.LICENSE.txt']){
    const sha256=sha(read(file));
    if(!pins.includes('"'+file.slice(7)+'":"'+sha256+'"'))throw Error('Run python tools/vendor_rapier.py before export');
    generated.push({file,generator,sha256});
  }
  for(const file of Object.values(routes)){
    if(!tracked.has(file)&&!generated.some(item=>item.file===file))throw Error('Untracked game route source '+file);
  }
  const index=files.map(file=>{
    const bytes=read(file);
    if(/\.m?js$/.test(file)&&!file.includes('/')&&!file.startsWith('test_')){
      for(const [key] of bytes.toString().matchAll(/\broc\.[\w.-]+\.v\d+\b/g)){
        if(!storageKeys.has(key))storageKeys.set(key,new Set());
        storageKeys.get(key).add(file);
      }
    }
    return {file,bytes:bytes.length,sha256:sha(bytes)};
  });
  return {index,routes,generated,storageKeyReferences:Object.fromEntries([...storageKeys].map(([k,files])=>[k,[...files]]))};
}

export function catalogs(){
  const outline=parseStoryBible(read('docs/STORY_BIBLE.md').toString());
  const services=new Map();
  for(const t of createRailTraffic().trains){
    // Track IDs are signed. Reversing an edge changes its traversal direction.
    if(!services.has(t.path))services.set(t.path,{name:t.name,passenger:t.passenger,local:t.local,
      speedLimitMps:t.limit,cars:t.count,stationM:t.station,pointsCm:t.path.points.map(positionCm),fleet:[]});
    services.get(t.path).fleet.push({id:t.id,offsetM:t.s,direction:t.dir,speedMps:t.speed,dwellSeconds:t.wait});
  }
  return {
    story:{menu:missionMenu(outline),actOne:ACT_ONE,sites:ACT_ONE_SITES,cinematics:ACT_ONE_CINEMATICS,
      staging:CAMPAIGN,stagingSites:STORY_SITES,interiors:STORY_INTERIORS,sideMissions:SIDE_MISSIONS},
    progression:{collectibles:EXPLORER_ITEMS,contacts:SOCIAL_CONTACTS,events:SOCIAL_EVENTS,
      deliveryTiers:TIERS,wardrobe:WARDROBE,paints:PALETTES,garage:GARAGE_STOCK},
    gameplay:{characters:PERSONAS,companion:RINGO,assist:CAT_ASSIST,weapons:WEAPONS,
      police:{crimes:CRIMES,units:UNITS,foot:FOOT},services:CITY_SERVICE,signals:SIGNAL,
      clock:{dayMinutes:DAY_MINUTES,startHour:START_HOUR,sky:SKY_STOPS},
      controller:{tokens:controls.tokens,presets:controls.presets,defaults:controls.defaults}},
    vehicles:{car:CAR,bodies:BODIES,styles:STYLES,mix:TRAFFIC_MIX,fuel:FUEL_CLASSES,
      aircraft:TYPES,pushbackMps:PUSHBACK_SPEED,parked:PARKED,airlines:AIRLINES,boatCourse:BOAT_COURSE},
    rail:{network,services:[...services.values()],carLengthM:CAR_LENGTH,
      boarding:{amtrak:AMTRAK,fairport:FAIRPORT},heritageSubway:STATIONS},
    geography:{region:json('cloud/regional-release.json'),terrain:json('cloud/terrain8-release.json'),
      ground:json('cloud/ground-release.json'),trim:json('cloud/trimmed-release.json'),
      airport:json('shared_world/airport_roc.json'),liberty:json('shared_world/liberty_pole.json'),
      downtown:json('shared_world/gameplay_liberty_pole.json'),fairport:json('shared_world/fairport.json')}
  };
}

export function markers(data){
  const rows=[['Name','Xcm','Ycm','Zcm','HasElevation']],ids=new Set();
  function add(id,point){
    if(!/^[\w-]+$/.test(id)||ids.has(id.toLowerCase()))throw Error('Invalid or duplicate row '+id);
    ids.add(id.toLowerCase());
    const [x,y,z]=positionCm(point);
    rows.push([id,x,y,z??0,z!==null]);
  }
  for(const [id,p] of Object.entries(data.rail.boarding))add('board_'+id,p);
  for(const stop of data.rail.heritageSubway)add(stop.id,stop.point);
  for(const item of data.progression.collectibles)add(item.id,[item.x,item.y]);
  for(const mission of data.story.sideMissions)add(mission.id,mission.at);
  for(const [id,site] of Object.entries(data.story.sites)){
    for(const kind of ['road','walk'])if(site[kind])add('act1_'+id+'_'+kind,site[kind]);
  }
  return rows.map(row=>row.join(',')).join('\n')+'\n';
}

export function mapIndex(site,{region,terrain,trim}){
  const release=JSON.parse(readFileSync(join(site,'release.json')));
  for(const [field,id] of Object.entries({map_data_git_sha:region.map_data_sha,region_extension_sha:region.extension_sha,
    terrain8_archive_sha:terrain.archive_sha,terrain8_manifest_sha256:terrain.manifest_sha256})){
    if(!id||release[field]!==id)throw Error('Wrong map revision for '+field);
  }
  const load=file=>readFileSync(join(site,'map',file));
  const {world,spawn3d}=JSON.parse(gunzipSync(load('snapshot.json.gz')));
  if(world.chunks.length!==trim.expected_tiles)throw Error('Unexpected regional tile count');
  const seen=new Set();
  const tiles=world.chunks.map(({id,x,y,hash})=>{
    if(!(world.size>0)||![world.size,x,y].every(Number.isSafeInteger)||id!==[world.size,x,y].join(':')||seen.has(id))
      throw Error('Invalid or duplicate map tile '+id);
    seen.add(id);
    const file='chunks/'+id.replaceAll(':','_')+'.json.gz',bytes=load(file);
    const chunk=JSON.parse(gunzipSync(bytes));
    if(chunk.id!==id||!hash||chunk.hash!==hash)throw Error('Wrong tile payload '+id);
    return {id,file,sha256:sha(bytes),features:chunk.features.length,originCm:positionCm([x*world.size,y*world.size])};
  });
  return {release,snapshot:world.id,spawnCm:positionCm(spawn3d),sizeCm:world.size*100,tiles};
}

export function writeHandoff(out,site){
  if(git('status','--porcelain','--untracked-files=no'))throw Error('Commit tracked changes first for a reproducible handoff');
  const source=sourceIndex(),data=catalogs(),artifacts={};
  const map=site?mapIndex(site,data.geography):null;
  const csv=markers(data);
  mkdirSync(out);
  function write(name,bytes){
    writeFileSync(join(out,name),bytes,{flag:'wx'});
    artifacts[name]=sha(bytes);
  }
  write('source.json',encode(source));
  for(const [name,values] of Object.entries(data))write(name+'.json',encode(values));
  write('markers.csv',csv);
  if(map)write('map-index.json',encode(map));
  const manifest={schema,commit:git('rev-parse','HEAD'),files:source.index.length,
    routes:Object.keys(source.routes).length,tiles:map?.tiles.length??null,
    coordinates:'Game metres east/north/up. Fields marked Cm use Unreal centimetres east/south/up. Missing height requires ground sampling.',
    artifacts};
  writeFileSync(join(out,'manifest.json'),encode(manifest),{flag:'wx'});
  return manifest;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length<3||process.argv.length>4)throw Error('Usage: node tools/unreal_handoff.mjs NEW_DIRECTORY [BUILT_SITE]');
  console.log(writeHandoff(process.argv[2],process.argv[3]));
}
