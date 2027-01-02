// Open-world layer of the browser build: Ringo the companion cat (model, animation, command menu), the
// drivable Lilac hatchback, traffic and pedestrians, the weapon wheel with a snowball range, original parody
// ads, the white-hot token mission and Plate Runner, and the purple GPS line on the street. Rules come from
// gameplay.js and data from shared_world/gameplay_liberty_pole.json; this file only draws and wires input.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {ringoModel,animateRingo} from './ringo3d.js?v=5abae64f22';
import {makeHuman, Animator, CIVILIANS, STORY_LOOKS, streetLook} from './connor.js?v=5abae64f22';
import {humanoidReady, makeSkinned, ClipAnimator} from './humanoid.js?v=5abae64f22';
import {vehicleModel, trafficModel, serviceTrafficModel, serviceVehicleModel, TRAFFIC_MIX, KINDS, bodyDims} from './vehicles.js?v=5abae64f22';
import {PAINTS, BODIES, fleetVariant} from './car_core.js?v=5abae64f22';
import {PlayerVehicleController,chassisSpeed,chasePitch} from './driving_core.js?v=5abae64f22';
import {TireFX,FootprintFX} from './tire_fx3d.js?v=5abae64f22';
import {createSpeedometer} from './drive_hud.js?v=5abae64f22';
import {HighwayTraffic} from './highway_traffic.js?v=5abae64f22';
import {initialFuel,normalizedFuel,initializeFuel,mappedFuelStation,fuelStop,refillAtStation,fuelCapacity} from './vehicle_fuel.js?v=5abae64f22';
import {createVehicle, CLASSES, highwayHalf, footprint, vehicleGroundContact, vehicleContains} from './vehicle_physics.js?v=5abae64f22';
import {CHARACTER,capsuleHitsPrism,vehiclePrism,hullRing,polygonHitsPrism,vehicleContactEnabled,sweepVehiclePlayer,vehicleImpactVector} from './collision_core.js?v=5abae64f22';
import {VehicleAudio, vehicleSoundProfile, blip, Footsteps, footstepCue, pistolSound,soundCue,uiSound} from './sfx.js?v=5abae64f22';
import {PistolPresenter, pullTrigger, weaponIcon, weaponPhoto} from './pistol3d.js?v=5abae64f22';
import {carActionPose, carFeet, CAR_ACTION_SECONDS, OCCUPIED_ACTION_SECONDS, OCCUPIED_REACTION_SECONDS, occupiedActionPose, vehiclePoint, ease, MOVING_EXIT_SECONDS, movingExitSpeed, movingExitEffect, movingExitPose, movingExitClear, unattendedDrive} from './action_core.js?v=5abae64f22';
import {NIGHT,SNOW} from './weather.js?v=5abae64f22';
import {gregDriveDims} from './greg_worker_core.js?v=5abae64f22';
import {BikeTraffic,bikeRoutes} from './cyclist_core.js?v=5abae64f22';
import {mappedAmbientVenue} from './ambient_stops.js?v=5abae64f22';
import {makeBike,poseBike} from './cyclist3d.js?v=5abae64f22';
import {Nav, Companion, Missions, roadGraph, footGraph, CrowdBudget, Traffic, CITY_SERVICE, serviceGreeting, Arsenal, wheelPick, Loadout, WHEEL, DRIVABLE, ROAD_HALF, LANE} from './gameplay.js?v=5abae64f22';
import {createPolice} from './police_world.js?v=5abae64f22';
import {EmergencyCalls,sprayContacts} from './emergency_core.js?v=5abae64f22';
import {wantedHUD} from './police.js?v=5abae64f22';
import {Junctions3D} from './junctions3d.js?v=5abae64f22';
import {makeSave, greeting, respawnSite, wakeLines} from './world_sim.js?v=5abae64f22';
import {shopState, buy, shopAt, hoursLabel, Pickups} from './shops.js?v=5abae64f22';
import {createStory} from './story3d.js?v=5abae64f22';
import {PALETTES,canPaintKind,serviceReason,repairQuote,renderPersonalGarage,renderWardrobe,wardrobeById,wardrobeColorsMatch} from './personal_progression.js?v=5abae64f22';
import {readGarage,garageWithCurrent,validGarageId,garagePlan,garageLabel,renderGarageCollection} from './personal_garage.js?v=5abae64f22';
import {createSideMissions} from './side_mission3d.js?v=5abae64f22';
import {createExplorer,captureExplorerPhoto} from './collectibles3d.js?v=5abae64f22';
import {offers as jobOffers, Delivery, clock as jobClock} from './jobs.js?v=5abae64f22';
import {createNpcVoices} from './npc_voice_runtime.js?v=5abae64f22';
import {ROUTE_VISUAL, routeRibbonData} from './route_visual.js?v=5abae64f22';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const V3 = (x, y, h) => new THREE.Vector3(x, h, -y);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: .7, ...o});

// ---------------------------------------------------------------------------
// Models (original low-poly, built from primitives)

function pedModel(i, actorId, persona) {
  const look = actorId && STORY_LOOKS[actorId]
    ? {...STORY_LOOKS[actorId], characterId:actorId}
    : streetLook(i, persona);
  const s = look.height / 1.78;
  if (humanoidReady()) { // skinned humanoid with real clips (humanoid.js) when downloaded
    const rig = makeSkinned(look, {height: 1.78 * s, shadows: false}), g = new THREE.Group(); g.add(rig.root);
    g.userData.anim = new ClipAnimator(rig, {seed: i * 1.7 + 1}); g.userData.pedRig=rig;g.userData.actorHeight=look.height; return g;
  }
  const rig = makeHuman(look, {shadows: false, detail: false}), g = rig.root;
  g.scale.set(s, s, s);
  g.userData.anim = new Animator(rig, {seed: i * 1.7 + 1, walk: 1.3, run: 4.8}); g.userData.pedRig=rig;g.userData.actorHeight=1.78;
  return g;
}
// Close pedestrians checking a phone raise an arm to a visible, inexpensive
// prop. The original rig and clip library remain intact; the arm is positioned
// after locomotion, so leaving the activity smoothly returns to the base pose.
const pedPhoneGeo=new THREE.BoxGeometry(.066,.124,.012),pedPhoneCase=mat(0x25272a),pedPhoneScreen=mat(0x6b8a9d,{emissive:0x223345,emissiveIntensity:.4});
function pedGesture(g,p,d,dt) {
  const u=g.userData, r=u.pedRig, phone=p.act==='phone'&&d<35, working=p.state==='service'&&p.serviceTask&&d<35,active=phone||working;
  u.phoneBlend=(u.phoneBlend||0)+((active?1:0)-(u.phoneBlend||0))*(1-Math.exp(-dt*7));
  if(!r||u.phoneBlend<.02){if(u.phone)u.phone.visible=false;return;}
  if(!u.arm) {
    if(r.skinned) {
      const bones={};r.model.traverse(o=>{if(o.isBone)bones[o.name]=o;});
      const upper=bones.upperarm_r, fore=bones.lowerarm_r, hand=bones.hand_r;
      if(upper&&fore&&hand)u.arm={upper,fore,hand};
    } else u.arm=r.armR;
  }
  if(!u.arm)return;
  const {upper,fore,hand}=u.arm, blend=u.phoneBlend;
  g.updateMatrixWorld(true);
  const S=upper.getWorldPosition(new THREE.Vector3()),E=fore.getWorldPosition(new THREE.Vector3()),H=hand.getWorldPosition(new THREE.Vector3());
  const a=S.distanceTo(E),b=E.distanceTo(H);
  if(a<.05||b<.05)return;
  const sweep=working&&['landscaping','parks','leaf'].includes(p.serviceRole),workY=working?(p.serviceTask.phase==='wait'?(sweep?.82:1.03)+.08*Math.sin(p.serviceTask.left*5):.88):1.32;
  const target=g.localToWorld(new THREE.Vector3(working?.28+(sweep&&p.serviceTask.phase==='wait'?.12*Math.sin(p.serviceTask.left*4):0):.15,workY,working?-.21:-.32)), axis=target.clone().sub(S),len=Math.min(a+b-.01,Math.max(Math.abs(a-b)+.01,axis.length()));
  axis.normalize();target.copy(S).addScaledVector(axis,len);
  const bend=new THREE.Vector3(.5,-1,.1).transformDirection(g.matrixWorld); bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  const along=(a*a-b*b+len*len)/(2*len), height=Math.sqrt(Math.max(0,a*a-along*along));
  const elbow=S.clone().addScaledVector(axis,along).addScaledVector(bend,height);
  const aim=(joint,child,desired)=>{
    const pos=joint.getWorldPosition(new THREE.Vector3()),dir=child.getWorldPosition(new THREE.Vector3()).sub(pos).normalize(),to=desired.clone().sub(pos).normalize();
    if(dir.lengthSq()<.1||to.lengthSq()<.1)return;
    const world=joint.getWorldQuaternion(new THREE.Quaternion()),parent=joint.parent.getWorldQuaternion(new THREE.Quaternion());
    const goal=parent.invert().multiply(new THREE.Quaternion().setFromUnitVectors(dir,to).multiply(world));
    joint.quaternion.slerp(goal,blend);joint.updateMatrixWorld(true);
  };
  aim(upper,fore,elbow);aim(fore,hand,target);
  if(!u.phone){const phone=new THREE.Mesh(pedPhoneGeo,[pedPhoneCase,pedPhoneCase,pedPhoneCase,pedPhoneCase,pedPhoneScreen,pedPhoneCase]);g.add(phone);u.phone=phone;}
  u.phone.visible=phone||(blend>.25&&!working);
  if(working&&u.serviceTool){u.serviceTool.position.copy(g.worldToLocal(hand.getWorldPosition(new THREE.Vector3())));u.serviceTool.position.z-=.09;u.serviceTool.rotation.z=sweep&&p.serviceTask.phase==='wait'?.24*Math.sin(p.serviceTask.left*4):0;}
  u.phone.position.copy(g.worldToLocal(hand.getWorldPosition(new THREE.Vector3())));u.phone.position.z-=.056;u.phone.position.y+=.018;u.phone.rotation.x=-.88;
}
// Fictional local patrol visual families; agency is appearance only.
export function officerModel(i, agency='city') {
  const state=agency==='state', base=CIVILIANS[i % CIVILIANS.length];
  const look={...base,name:undefined,hoodie:state?0x74777a:0x202c40,jeans:state?0x74777a:0x1b2535,shoe:0x101113,sole:0x141518,
    beard:!state&&!!base.beard,hairStyle:base.female?'Hair_Buns':'Hair_Buzzed',glasses:undefined,
    outfit:{top:state?'statePatrol':'cityPatrol',bottom:'patrolSlacks',feet:'boots',hat:state?'campaign':i%4===0?'police':null}};
  if(humanoidReady()){
    const rig=makeSkinned(look,{height:base.height,shadows:false}),g=new THREE.Group();
    g.add(rig.root);g.userData.anim=new ClipAnimator(rig,{seed:i*2.3});rig.mixer.update(0);g.userData.pedRig=rig;g.userData.actorHeight=base.height;g.userData.patrolAgency=state?'state':'city';return g;
  }
  const rig=makeHuman(look,{shadows:false,detail:false});rig.root.userData.anim=new Animator(rig,{seed:i*2.3,walk:1.4,run:5});rig.root.userData.pedRig=rig;rig.root.userData.actorHeight=base.height;rig.root.userData.patrolAgency=state?'state':'city';return rig.root;
}
// Generic fictional firefighters; same actor skeleton and animation library.
export function firefighterModel(i){
  const base=CIVILIANS[i%CIVILIANS.length],look={...base,name:undefined,beard:false,glasses:undefined,
    hoodie:0x33393d,jeans:0x2f353a,shoe:0x131719,sole:0x15191b,hat:i%3===0?0xdab447:0x1c252c,
    outfit:{top:'turnoutCoat',bottom:'turnoutPants',feet:'boots',hat:'fireHelmet'}};
  if(humanoidReady()){
    const rig=makeSkinned(look,{height:base.height,shadows:false}),g=new THREE.Group();
    g.add(rig.root);g.userData.anim=new ClipAnimator(rig,{seed:i*2.7});rig.mixer.update(0);
    g.userData.pedRig=rig;g.userData.actorHeight=base.height;g.userData.serviceUniform='firefighter';return g;
  }
  const rig=makeHuman(look,{shadows:false,detail:false});rig.root.userData.anim=new Animator(rig,{seed:i*2.7,walk:1.4,run:5});
  rig.root.userData.pedRig=rig;rig.root.userData.actorHeight=base.height;rig.root.userData.serviceUniform='firefighter';return rig.root;
}
function billboard(ad) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = ad.colors[0]; g.fillRect(0, 0, 512, 256); g.fillStyle = ad.colors[1]; g.textAlign = 'center';
  g.font = 'bold 44px system-ui, sans-serif'; g.fillText(ad.lines[0], 256, 105, 480);
  g.font = '26px system-ui, sans-serif'; g.fillText(ad.lines[1], 256, 160, 480);
  g.font = '15px system-ui, sans-serif'; g.globalAlpha = .7; g.fillText('Parody ad · ROC Bottom', 256, 232);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const grp = new THREE.Group(), post = mat(0x3b3f43, {metalness: .6, roughness: .5});
  for (const x of [-1.6, 1.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 3.2, 8), post); p.position.set(x, 1.6, 0); grp.add(p); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, .12), [post, post, post, post, new THREE.MeshStandardMaterial({map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .15}), post]);
  board.position.y = 4.1; board.castShadow = true; grp.add(board);
  return grp;
}

// ---------------------------------------------------------------------------

export function createOpenWorld(api) {
  const {scene, camera, me, cam, keys, input, colliderHit, characterSolid=(x,y,z)=>colliderHit(x,y,z+.35,.35), vehicleHullHit=()=>false, walkGroundAt, vehicleGroundAt=walkGroundAt, groundAt, loaded, Water, hero, gps, toast} = api;
  const anim = () => api.anim?.();
  const store = api.storage || window.localStorage, LOW = !!api.low;
  const DATA = api.data, S = DATA.spots;
  const root = new THREE.Group(); root.name = 'open-world'; scene.add(root);

  // Walkable for Ringo and pedestrians: loaded, not inside a building, not in deep water.
  const walkBlocked = (x, y) => {
    if (!loaded(x, y)) return true;
    const g = walkGroundAt(x, y); if (colliderHit(x, y, g + .35)) return true;
    const w = Water.waterAt(x, y); return !!w && w.level - g > .5;
  };
  const pedSidewalk=(x,y)=>{const kind=api.sidewalkAt?.(x,y);return kind==='sidewalk'?true:kind==null?undefined:false;};
  const nav = new Nav(walkBlocked, {cell: 1, margin: 20, maxNodes: 9000});

  // Roads from the loaded chunks: graph for traffic and a segment grid for "is this carriageway?".
  const cyclists=new BikeTraffic();
  const bikePool=new Map(),bikeSphere=new THREE.Sphere(new THREE.Vector3(),1.4);
  let graph = {nodes: new Map(), edges: []}, segGrid = new Map(), roadSig = '', fuelStations=[];
  const highwayTraffic=new HighwayTraffic({max:34});
  function refreshRoads() {
    const chunks=api.stream().cache;
    // Compare actual loaded tile keys. Different tiles can have identical point counts.
    const sig=[...chunks.keys()].sort().join('|');
    if(sig===roadSig)return;
    roadSig=sig;
    const roads = [], footpaths=[], motorways=[], highways=[], bikeFeatures=[], seen = new Set(),stations=new Map(),venues=new Map(),serviceSites=new Map();
    for (const c of chunks.values()) for (const f of c.features) {
      if(!serviceSites.has(f.id)&&f.points?.length&&(['school','house','detached','residential','semidetached_house'].includes(f.tags?.building)||f.tags?.amenity==='school'||f.tags?.leisure==='park'||f.tags?.shop||['restaurant','cafe','fast_food'].includes(f.tags?.amenity))){
        const pp=f.points; const kind=f.tags?.building==='school'||f.tags?.amenity==='school'?'school':f.tags?.leisure==='park'?'park':f.tags?.shop||['restaurant','cafe','fast_food'].includes(f.tags?.amenity)?'commerce':'home';
        const x=pp.reduce((a,q)=>a+q[0],0)/pp.length,y=pp.reduce((a,q)=>a+q[1],0)/pp.length;
        if(Number.isFinite(x)&&Number.isFinite(y))serviceSites.set(f.id,{kind,x,y});
      }
      if(f.tags?.opening_hours&&!venues.has(f.id)){const venue=mappedAmbientVenue(f);if(venue)venues.set(f.id,venue);}
      if(f.tags?.amenity==='fuel'&&!stations.has(f.id)){const spot=mappedFuelStation(f);if(spot)stations.set(f.id,spot);}
      if(f.kind!=='road'||seen.has(f.id))continue;
      bikeFeatures.push(f);
      const t=f.tags||{},bridge=t.bridge&&t.bridge!=='no',tunnel=t.tunnel&&t.tunnel!=='no';
      if(tunnel||t.indoor==='yes'||Number(t.layer)<0)continue;
      seen.add(f.id);
      if(['footway','pedestrian','path'].includes(t.highway)&&!bridge&&!Number(t.layer)&&t.area!=='yes'&&t.footway!=='crossing'&&!['private','no','customers','permit'].includes(t.access)&&!['no','private'].includes(t.foot)&&!String(t.name||'').toLowerCase().includes('skyway')&&f.points?.length>=2)
        footpaths.push({id:f.id,points:f.points,name:t.name||''});
      if(/^motorway(_link)?$/.test(t.highway||''))motorways.push(f);
      const half=highwayHalf(t),drivable=DRIVABLE.has(t.highway);
      if(half||bridge&&drivable){
        const width=Number(t.width),lanes=Number(t.lanes),w=width>0&&width<=20?width/2:lanes>0&&lanes<=10?lanes*1.65:ROAD_HALF[t.highway]||4.5;
        highways.push({id:f.id,points:f.points,half:half||w,bridge:!!bridge,highway:t.highway,name:t.name||''});
        continue;
      }
      if(!drivable||bridge||Number(t.layer)>0)continue;
      roads.push({id:f.id,points:f.points,highway:t.highway,oneway:t.oneway==='yes',name:t.name||'',driveTags:t});
    }
    fuelStations=[...stations.values()];highwayTraffic.setRoads(motorways);graph = roadGraph(roads); segGrid = new Map();
    for (const r of roads.concat(highways)) for (let i = 1; i < r.points.length; i++) {
      const [a, b] = [r.points[i - 1], r.points[i]], half = r.half || ROAD_HALF[r.highway] || 4.5;
      for (let gx = Math.floor((Math.min(a[0], b[0]) - half) / 20); gx <= Math.floor((Math.max(a[0], b[0]) + half) / 20); gx++)
        for (let gy = Math.floor((Math.min(a[1], b[1]) - half) / 20); gy <= Math.floor((Math.max(a[1], b[1]) + half) / 20); gy++) {
          const k = gx + ':' + gy; if (!segGrid.has(k)) segGrid.set(k, []); segGrid.get(k).push([a, b, half, r]);
        }
    }
    traffic.g = graph;traffic.serviceSites=[...serviceSites.values()];traffic.footPaths=footGraph(footpaths);traffic.ambientVenues=[...venues.values()];cyclists.setRoutes(bikeRoutes(bikeFeatures));
  }
  const roadAt = (x, y, z=groundAt(x,y)) => { // nearest carriageway at the vehicle's grade, not merely XY overlap
    let best = null;
    for (const [a, b, half, r] of segGrid.get(Math.floor(x / 20) + ':' + Math.floor(y / 20)) || []) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
      const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
      if(d>half+.6)continue;
      if(r.bridge){
        if(Water.roadDeckAt(x,y,z+.65,r.id)===null)continue;
      }else if(Math.abs(z-groundAt(x,y))>2.6)continue;
      if(!best||d<best.d)best={d,heading:Math.atan2(dy,dx),r};
    }
    return best;
  };
  const busHub = DATA.transit ? {x: DATA.transit.x, y: DATA.transit.y} : null;
  const crowdBudget=new CrowdBudget();
  const traffic = new Traffic(graph, {regional:true, maxCars: LOW ? 13 : 27, maxPeds: LOW ? 19 : 36, busHub, maxBuses: LOW ? 1 : 2}); // downtown should feel busy; scaled by time of day
  try{const saved=JSON.parse(store.getItem('roc.greg.plow.v1')||'null');if(Number.isInteger(saved?.day)&&Array.isArray(saved.keys)){traffic.gregDay=saved.day;traffic.gregDone=new Set(saved.keys.filter(k=>typeof k==='string'&&/^(?:osm-way-\d+|greg-apron):\d+$/.test(k)).slice(-100));}}catch{}
  // Transit Center sign on the street in front of the real building (the building itself comes from OSM).
  if (busHub) {
    let best = null;
    for (const e of graph.edges) for (const [x, y] of e.pts) { const d = Math.hypot(x - busHub.x, y - busHub.y); if (!best || d < best.d) best = {d, x, y, half: e.half}; }
    if (best) {
      const L = best.d || 1, sx = best.x + (busHub.x - best.x) / L * (best.half + 2.6), sy = best.y + (busHub.y - best.y) / L * (best.half + 2.6);
      const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d');
      g.fillStyle = '#1d5fa8'; g.fillRect(0, 0, 512, 192); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 60px system-ui, sans-serif'; g.fillText('ROC TRANSIT', 256, 80);
      g.font = '34px system-ui, sans-serif'; g.fillText('CENTER · ALL ROUTES', 256, 140); g.font = 'italic 22px system-ui, sans-serif'; g.fillText(DATA.transit.lines?.[0] || '', 256, 178, 480);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Group();
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, .9, .08), [0, 0, 0, 0, 1, 1].map(k => k ? new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .35}) : new THREE.MeshStandardMaterial({color: 0x222}))); board.position.y = 2.9;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.6, 8), new THREE.MeshStandardMaterial({color: 0x333, metalness: .6, roughness: .4})); post.position.y = 1.3;
      sign.add(board, post); sign.position.copy(V3(sx, sy, groundAt(sx, sy))); sign.rotation.y = Math.atan2(busHub.x - best.x, -(busHub.y - best.y)) + Math.PI; root.add(sign);
    }
  }

  // --- Ringo
  const ringoMesh = ringoModel(); root.add(ringoMesh);
  const ringo = new Companion(store, {x: DATA.companion.start[0], y: DATA.companion.start[1]});
  const missions = new Missions(DATA, store);
  let ringoPlaced = false,storyPadHeld=false;

  // --- the car
  const car = Object.assign(createVehicle('hatch', S.car.x, S.car.y, 0), {placed: false, lights: false, signal: 0, signalAt: 0});
  const tireFX = new TireFX(root,{low:LOW,ground:vehicleGroundAt,loaded,surface:(x,y,z)=>api.audioSurfaceAt?.(x,y,z),blocked:colliderHit,viewer:()=>me});
  const playerDrive = api.physicsDrive||new PlayerVehicleController(), speedHud=createSpeedometer(document,undefined,()=>refuelCar());
  const footprintFX = new FootprintFX(root,{low:LOW,ground:walkGroundAt,loaded,surface:(x,y,z)=>api.audioSurfaceAt?.(x,y,z),blocked:colliderHit,viewer:()=>me});
  const carAudio = new VehicleAudio(), thump = new Footsteps();
  let signalClock=0,signalOn=false,lastGear=0;
  let carDims = {len: 4, width: 1.78}, carLights = null, entering = null, boarding = null, ignition = 0, wreckSaid = false, hornHeld = false, recoveryHint = false;
  // The player's car is a holder group, so the body can change when Connor borrows a traffic car (E).
  const carMesh = new THREE.Group(); root.add(carMesh);
  let carBody = null, occupant = null;
  function setCarBody(kind, color, variant = 0, service = null) {
    tireFX.breakTrail();
    if(occupant){
      // An abandoned, not-yet-completed transfer returns a still-valid original
      // traffic vehicle to its own simulation instead of deleting its driver.
      const old=occupant.source;
      if(old.e&&old.kind&&Number.isFinite(old.x)&&Math.hypot(old.x-me.x,old.y-me.y)<90&&!traffic.cars.some(c=>c.id===old.id))traffic.cars.push({...old,speed:0,wait:0});
      root.remove(occupant.model);occupant.model.traverse(o=>o.skeleton?.dispose());occupant=null;delete car.occupantLook;
    }
    if (carBody) { carBody.userData.disposeDoor?.();carBody.userData.disposeService?.();carBody.userData.disposeGroundContact?.(); carMesh.remove(carBody); }
    car.service=kind==='plow'&&service==='fire'?'fire':null;
    carBody = car.service?serviceVehicleModel('fire','plow',variant):vehicleModel(kind, color, variant, {driver: 'player'}); car.variant = variant; carMesh.add(carBody); carMesh.userData.wheels = carBody.userData.wheels; carMesh.userData.name = carBody.userData.name;
    car.kind = CLASSES[kind] ? kind : 'sedan'; carDims = {...bodyDims(kind, variant)};
    const spec=BODIES[carBody.userData.body];
    carAudio.kind=vehicleSoundProfile(car.kind,spec);
    carDims.tune=spec?.tune ? {...CLASSES[car.kind],...spec.tune,wheelbase:spec.wb,h:spec.height*.35} : null;
    for (const w of carBody.userData.wheels) { w.rotation.order = 'YXZ'; w.userData.driveBaseY=w.position.y; }
    playerDrive.configure(carBody.userData.wheels.map(w=>({x:w.position.x,z:w.position.z,y:w.position.y}))); // steer about y, then spin about the axle
    carLights = carLightRig(carBody, carDims);
  }
  // The player's car gets its own lamp materials (brake, reverse, indicators, headlights with a beam).
  function carLightRig(body, d) {
    const L = {head: [], tail: []};
    body.traverse(o => { if (!o.isMesh || !o.material?.emissive) return; const c = o.material.color.getHex();
      if (c === 0xfff6d8) { o.material = o.material.clone(); L.head.push(o.material); } else if (c === 0xb3121b) { o.material = o.material.clone(); L.tail.push(o.material); } });
    const lamp = (color, x, y, z, w = .16) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .08, .04), new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: 0, roughness: .3})); m.position.set(x, y, z); body.add(m); return m.material; };
    const at = body.userData.lamps; // modern bodies say where their lamps are; the bus and plow use their corners
    const rz = -d.len / 2 - .01, fz = d.len / 2 + .01, hx = d.width / 2 - .22;
    if (at) {
      const small = (color, [x, y, z], s, w, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .03), new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: 0, roughness: .3})); m.position.set(x * s, y, z); body.add(m); m.rotation.y = Math.atan2(x * s, z) * .9; return m.material; };
      L.reverse = [1, -1].map(s => small(0xf4f4f0, at.reverse, s, .07, .03));
      [L.left, L.right] = [1, -1].map(s => [small(0xc77a1a, at.turnF, s, .06, .025), small(0xc77a1a, at.turnR, s, .06, .025)]);
    } else {
    L.reverse = [lamp(0xf4f4f0, hx - .25, .72, rz, .1), lamp(0xf4f4f0, -hx + .25, .72, rz, .1)];
    L.left = [lamp(0xff9a1a, hx, .66, fz, .12), lamp(0xff9a1a, hx, .8, rz, .12)]; L.right = [lamp(0xff9a1a, -hx, .66, fz, .12), lamp(0xff9a1a, -hx, .8, rz, .12)];
    }
    if (!LOW) { const beam = new THREE.SpotLight(0xfff2d0, 0, 55, .55, .45, 1.2); beam.position.set(0, .75, d.len / 2); beam.target.position.set(0, -.6, d.len / 2 + 16); body.add(beam, beam.target); L.beam = beam; }
    return L;
  }
  let carColor = api.demoCar?.color ?? 0xb79ad8, pendingCar = null, garage=readGarage(null);
  let demoPending=!!api.demoCar;
  setCarBody(demoPending?api.demoCar.kind:'hatch',carColor,api.demoCar?.variant);
  car.fuelLitres=initialFuel(car.kind,'home:'+S.car.x+':'+S.car.y,.38,.94);
  carMesh.visible=false;
  const ringoSeat = ringoModel(); ringoSeat.scale.setScalar(.9); ringoSeat.position.set(-.38, .72, -.2); carMesh.add(ringoSeat); ringoSeat.visible = false; // passenger side (+x is the driver's left)
  let driving = false, movingExit=null, coast=null;

  // --- props: ads, range targets, mission items, distraction bin
  for (const ad of DATA.ads) { const b = billboard(ad); b.position.copy(V3(ad.x, ad.y, groundAt(ad.x, ad.y))); b.rotation.y = ad.heading; b.userData.ad = ad; root.add(b); }
  const targetMat = mat(0xd9d4c5), targetMarks = mat(0x7a7f86);
  const targets = DATA.targets.map(([x, y]) => {
    const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.2, 6), targetMarks); post.position.y = .6; g.add(post);
    const card = new THREE.Group(); card.position.y = 1.2; g.add(card);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .05, 18), targetMat); body.rotation.x = Math.PI / 2; card.add(body); // cardboard pigeon disc
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .03, 6, 18), mat(0xb3121b)); ring.position.z = .03; card.add(ring);
    g.position.copy(V3(x, y, groundAt(x, y))); root.add(g);
    return {x, y, g, card, down: 0};
  });
  // Bronze history plaques on posts (E to read); placed on the nearest walkable spot.
  const bronze = mat(0x8c6a32, {metalness: .8, roughness: .35}), postMat = mat(0x2b2f33, {metalness: .5});
  let plaquesPlaced = false;
  const placePlaques = () => { for (const l of DATA.lore || []) {
    const p = nav.nearestWalkable(l.x, l.y, 8); if (!p) continue; l.x = p.x; l.y = p.y;
    const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 1.1, 8), postMat); post.position.y = .55; g.add(post);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(.6, .42, .05), bronze); plate.position.y = 1.2; plate.rotation.x = -.5; g.add(plate);
    g.position.copy(V3(l.x, l.y, walkGroundAt(l.x, l.y))); g.rotation.y = Math.random() * Math.PI; for (const o of g.children) o.castShadow = true; root.add(g);
  } placeShops(); plaquesPlaced = true; };
  // Shops (shops.js): a sign on two posts with an awning and a counter, lit while open; pickups bob on the sidewalk.
  // The courier depot (jobs.js) is a kiosk like the shops: E opens its job board instead of a menu.
  const COURIER = DATA.courier ? {...DATA.courier, label: DATA.courier.name, hours: '7-23', items: [], kind: 'courier'} : null;
  const SHOPS = [...(DATA.shops || []), ...(COURIER ? [COURIER] : [])], pickups = new Pickups(DATA.pickups || [], 180);
  const shopSign = shop => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#16232b'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#f2c46d'; g.lineWidth = 6; g.strokeRect(4, 4, 504, 120);
    g.fillStyle = '#f7f1e3'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(shop.label, 256, 62, 480);
    g.font = '26px system-ui, sans-serif'; g.fillStyle = '#f2c46d'; g.fillText(hoursLabel(shop.hours), 256, 102);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const awningMats = [mat(0xb3121b), mat(0x1d6f42), mat(0x23395b)];
  function placeShops() {
    SHOPS.forEach((shop, i) => {
      const p = nav.nearestWalkable(shop.x, shop.y, 8); if (p) { shop.x = p.x; shop.y = p.y; }
      const tex = shopSign(shop), g = new THREE.Group(), signMat = new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: .6});
      for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 2.6, 8), postMat); post.position.set(sx * 1.05, 1.3, 0); g.add(post); }
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), signMat); sign.position.set(0, 2.35, .03); g.add(sign);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), signMat); back.position.set(0, 2.35, -.03); back.rotation.y = Math.PI; g.add(back);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.4, .08, .9), awningMats[i % 3]); awning.position.set(0, 2.72, .2); awning.rotation.x = .18; g.add(awning);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, .95, .55), mat(0x5b4636)); counter.position.set(0, .48, -.2); g.add(counter);
      for (const o of g.children) o.castShadow = true;
      g.position.copy(V3(shop.x, shop.y, walkGroundAt(shop.x, shop.y))); g.rotation.y = (i * 2.3) % (Math.PI * 2); root.add(g); shop.mesh = g; shop.signMat = signMat;
    });
    for (const pk of pickups.list) {
      const p = nav.nearestWalkable(pk.x, pk.y, 8); if (p) { pk.x = p.x; pk.y = p.y; }
      const g = new THREE.Group();
      if (pk.kind === 'heal') { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.09, .07, .22, 12), mat(0xf4efe6)); const lid = new THREE.Mesh(new THREE.CylinderGeometry(.095, .095, .03, 12), mat(0x4a3426)); lid.position.y = .12; g.add(cup, lid); }
      else { const vest = new THREE.Mesh(new THREE.BoxGeometry(.42, .5, .22), mat(0x2f6db5, {roughness: .5})); g.add(vest); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .025, 6, 24), new THREE.MeshBasicMaterial({color: pk.kind === 'heal' ? 0x7fd17f : 0x5fa8ff})); ring.rotation.x = Math.PI / 2; ring.position.y = -.25; g.add(ring);
      root.add(g); pk.mesh = g;
    }
  }
  let shopOpen = null, shopLitT = 0;
  const token = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .02, 16), mat(0xc9a227, {metalness: .9, roughness: .25})); root.add(token);
  const caps = Object.fromEntries(DATA.collectibles.map(c => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .015, 12), mat(0xb0b4b8, {metalness: .8, roughness: .3})); root.add(m); return [c.id, m]; }));
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(.3, .26, .8, 12), mat(0x2f3d33, {metalness: .3})); bin.castShadow = true; root.add(bin);
  const pigeons = [0, 1, 2].map(i => { const p = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), mat(0x7b7f88)); p.scale.set(1, .8, 1.4); root.add(p); return p; });
  let distracted = false, distractT = 0, tipRequested=false;
  const pin = new THREE.Group(); { const stick = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.4, 6), mat(0xdddddd)); stick.position.y = .7; pin.add(stick); const head = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), mat(0xd62828, {emissive: 0x5a0d0d})); head.position.y = 1.45; pin.add(head); } root.add(pin);
  const beamMat = new THREE.MeshBasicMaterial({color: 0xffd23f, transparent: true, opacity: .35, depthWrite: false});
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 40, 16, 1, true), beamMat); beam.renderOrder = 2; root.add(beam);

  // --- traffic and pedestrian meshes (pooled; distance LOD)
  const phoneLook = p => V3(p.x + Math.cos(p.heading) * .5, p.y + Math.sin(p.heading) * .5, walkGroundAt(p.x, p.y) + .9); // eyes down on the screen
  const idNum = id => +String(id).replace(/\D/g, '') || 0; // traffic ids look like 'car12'
  const carColors = PAINTS; // in the proportions registered in Monroe County (NY DMV)
  const carPool = new Map(), pedPool = new Map();
  const plowTrailGeo=new THREE.BufferGeometry(),plowTrailPositions=new Float32Array(160*18);
  const plowTrail=new THREE.Mesh(plowTrailGeo,new THREE.MeshStandardMaterial({color:0x63696b,roughness:.95,transparent:true,opacity:.72,depthWrite:false,side:THREE.DoubleSide}));
  plowTrailGeo.setAttribute('position',new THREE.BufferAttribute(plowTrailPositions,3).setUsage(THREE.DynamicDrawUsage));
  plowTrailGeo.setDrawRange(0,0);plowTrail.frustumCulled=false;plowTrail.visible=false;plowTrail.name='greg-cleared-driveway';root.add(plowTrail);
  let plowMarks=0,plowCursor=0;
  function markPlowedDrive(ev){
    const f=ev.compact?3.55:3.8,half=ev.compact?1.04:1.42,dx=Math.cos(ev.heading),dy=Math.sin(ev.heading),x=ev.x+dx*f,y=ev.y+dy*f;
    const points=[[-.55,-half],[.55,-half],[.55,half],[-.55,-half],[.55,half],[-.55,half]].map(([a,b])=>[x+dx*a-dy*b,y+dy*a+dx*b]);
    if(!points.every(([a,b])=>loaded(a,b)&&api.sidewalkAt?.(a,b)==='vehicle'&&!colliderHit(a,b,vehicleGroundAt(a,b)+.15)))return;
    let i=plowCursor*18;for(const [a,b] of points){plowTrailPositions[i++]=a;plowTrailPositions[i++]=vehicleGroundAt(a,b)+.035;plowTrailPositions[i++]=-b;}
    plowCursor=(plowCursor+1)%160;plowMarks=Math.min(160,plowMarks+1);plowTrailGeo.attributes.position.needsUpdate=true;plowTrailGeo.setDrawRange(0,plowMarks*6);
  }

  // Residential crews use a proportionate pickup blade, not an oversized
  // municipal dump-truck blade through a narrow mapped driveway.
  let compactPlowParts=null;
  function gregWorkerModel(c){
    if(!c.gregJob.compact)return vehicleModel('plow',0xdd8122,0,{low:LOW});
    const model=vehicleModel('pickup',0xc4a331,0,{low:LOW});
    if(!compactPlowParts){
      const steel=mat(0x444849,{roughness:.6,metalness:.4}),yellow=mat(0xd49b27,{roughness:.72}),beacon=mat(0xf5a63e,{emissive:0xffa331,emissiveIntensity:.22});
      compactPlowParts=[];
      const piece=(x,y,z,w,h,d,m,rx=0)=>compactPlowParts.push({geo:new THREE.BoxGeometry(w,h,d),m,x,y,z,rx});
      for(let i=0;i<3;i++)piece(0,.245+i*.22,3.36+i*.11,2.30,.24,.13,yellow,-.20);
      piece(0,.115,3.33,2.30,.09,.15,steel);
      for(const x of [-.43,.43])piece(x,.44,3.15,.14,.17,.60,steel);
      for(const x of [-1.12,1.12])piece(x,.95,3.54,.035,.39,.035,yellow);
      piece(0,2.04,.06,.71,.14,.25,beacon);piece(0,1.96,.06,.76,.055,.27,steel);
    }
    for(const p of compactPlowParts){const m=new THREE.Mesh(p.geo,p.m);m.position.set(p.x,p.y,p.z);m.rotation.x=p.rx;model.add(m);}
    return model;
  }
  const meshFor = (pool, id, make) => { if (!pool.has(id)) { const m = make(); root.add(m); pool.set(id, m); } return pool.get(id); };

  // --- weapons
  const arsenal = new Arsenal();
  let equipMotion=0;
  // Warm imported models before they are first drawn.
  const pistol = new PistolPresenter({parent: scene, warm: async group => {
    group.traverse(o => {
      if (!o.isMesh) return;
      o.raycast = () => {}; // A socketed weapon never intercepts the player's own shot.
      for (const material of [o.material].flat()) {
        for (const value of Object.values(material)) if (value?.isTexture && value.image) api.renderer?.initTexture(value);
      }
    });
    if (!group.getObjectByName('MissingWeapon')) await api.renderer?.compileAsync(group,camera,scene);
  }, ground: (x, y, z) => walkGroundAt(x, y, z), sound: pistolSound});
  let sights = 0, pose;
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(.035,.014,.83,14),mat(0x935b32));
  bat.geometry.translate(0,.32,0); bat.visible=false; root.add(bat);
  function viewWeapon() {
    if(api.failureActive?.()){scopeOverlay.hidden=true;pistol.model.group.visible=false;return;}
    const w = arsenal.weapon, m = pistol.model;
    const scope = w.finish==='scope' && sights>.85 && !arsenal.reloading && !wheelOpen && !driving;
    scopeOverlay.hidden = !scope;
    if (!pose || !pistol.models.has(w.id) || driving || boarding || me.swimming ||
        (!api.firstPerson?.() && sights < .01 && pistol.socket)) return;
    pistol.mountAt(pistol.parent);
    const lift = Math.sin((pose.reload ?? 0)*Math.PI), hip = 1-sights;
    m.group.visible = pose.inHand && !scope;
    m.group.position.set(.14*hip+.075*lift, -.115*hip-.24*(1-pose.draw)+.025*lift, -.39+.04*pose.kick-.08*hip-.31*lift);
    m.group.position.addScaledVector(m.aim,-sights).addScaledVector(m.aimPoint.position,-hip);
    m.group.position.applyQuaternion(camera.quaternion).add(camera.position);
    m.group.quaternion.copy(camera.quaternion);
    m.group.rotateY(.14*hip+.35*lift); m.group.rotateX(.105*pose.kick-.08*lift); m.group.rotateZ(-.65*lift);
    m.mag.visible = true;
    m.mag.position.set(0,m.fixedTube ? 0 : -.24*Math.sin(Math.PI*Math.min(1,(pose.reload||0)/.72)),0);
    m.slide.position.z = pose.slide*.024;
    m.flash.visible = pose.flash;
    m.flash.getWorldPosition(pistol.muzzleWorld);
  }
  function weaponPose(dt) {
    if(api.failureActive?.())return;
    const f = new THREE.Vector3(); camera.getWorldDirection(f);
    const busy = !!boarding || ['climb', 'vault', 'knockdown', 'getup'].includes(me.action?.kind), w = arsenal.weapon;
    const hand = pistol.arms?.r.hand;
    bat.visible = w.id==='bat' && !!hand && hero.root.visible && !driving && !busy;
    if (bat.visible) {
      hand.getWorldPosition(bat.position); hand.getWorldQuaternion(bat.quaternion);
      bat.rotateZ(Math.PI/2);
    }
    pistol.select(w);
    const zoom = pistol.models.has(w.id) && me.aimZoom && !busy && !wheelOpen && !driving && !me.swimming;
    sights += Math.max(-dt*5, Math.min(dt*5, Number(!!zoom)-sights));
    return pose = pistol.update(dt, {rig: hero.rig, equipped: pistol.models.has(w.id), unarmed: arsenal.current === 'unarmed', away: driving || !!boarding || !!me.swimming, busy,
      visible: hero.root.visible, aim: !!me.aimZoom, crouch: me.gait === 'crouch', aimPoint: camera.position.clone().addScaledVector(f, 25),
      reload: pistol.models.has(w.id) && arsenal.reloading > 0 ? 1 - arsenal.reloading / w.reload : null});
  }
  const shots = [];
  const snowMat = mat(0xf6f8fb, {roughness: .9}), snowGeo = new THREE.SphereGeometry(.1, 8, 6);
  // Paintballs and foam darts leave marks: splats are small decals laid on whatever they hit (capped, oldest removed).
  const PAINT = [0xff2d55, 0x2dd4ff, 0xffd400, 0x7cff4d, 0xb04dff], paintGeo = new THREE.SphereGeometry(.05, 6, 5); let paintI = 0;
  const paintMats = Object.fromEntries(PAINT.map(c => [c, mat(c, {roughness: .3, emissive: c, emissiveIntensity: .15})]));
  const ray = new THREE.Raycaster(), splats = [], splatGeo = new THREE.CircleGeometry(1, 10);
  function splat(point, normal, color, size = .35) {
    const m = new THREE.Mesh(splatGeo, new THREE.MeshStandardMaterial({color, roughness: .35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}));
    m.position.copy(point).addScaledVector(normal, .02); m.lookAt(point.clone().add(normal)); m.scale.set(size * (1 + Math.random() * .6), size * (.7 + Math.random() * .6), 1); m.rotateZ(Math.random() * 6);
    root.add(m); splats.push(m); if (splats.length > 120) { const o = splats.shift(); root.remove(o); o.material.dispose(); }
  }
  const tracers = [];
  function tracer(a, b) { const g = new THREE.BufferGeometry().setFromPoints([a, b]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({color: 0xffb04d, transparent: true, opacity: .8})); root.add(l); tracers.push({l, t: .08}); }
  const commotion = [];
  let score = 0, flashT = 0;

  // --- understated floating GPS guidance, independent of map and navigation
  const routeMat = new THREE.MeshBasicMaterial({color:ROUTE_VISUAL.color,vertexColors:true,
    transparent:true,opacity:1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const arrivalMat = new THREE.MeshBasicMaterial({color:ROUTE_VISUAL.markerColor,transparent:true,opacity:.56,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const arrivalMarker = new THREE.Mesh(new THREE.RingGeometry(.72,.96,32).rotateX(-Math.PI/2),arrivalMat);
  arrivalMarker.name='gps-world-arrival';arrivalMarker.visible=false;arrivalMarker.renderOrder=3;root.add(arrivalMarker);
  let routeMesh=null,routeKey='',routeRef=null;
  function updateRoute() {
    const r=gps?.route,p0=gps?.position?.()||me,ground=driving?(car.z??me.z):me.z;
    const key=r?(gps.progress||0)+':'+Math.round(p0.x/3)+':'+Math.round(p0.y/3)+':'+Math.round(ground):'';
    if(r===routeRef&&key===routeKey)return;
    routeRef=r;routeKey=key;
    if(routeMesh){root.remove(routeMesh);routeMesh.geometry.dispose();routeMesh=null;}
    arrivalMarker.visible=false;
    if(!r||!r.points?.length)return;
    const model=routeRibbonData(r.points,gps.progress||0,p0,r.mode==='walk'?walkGroundAt:vehicleGroundAt,ground);
    if(!model)return;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(model.position,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(model.color,4));
    geo.setIndex(model.index);
    routeMesh=new THREE.Mesh(geo,routeMat);routeMesh.name='gps-world-ribbon';routeMesh.renderOrder=3;root.add(routeMesh);
    if(model.marker){
      const i=model.marker;arrivalMarker.position.set(i.x,i.z,-i.y);arrivalMarker.scale.setScalar(i.scale);
      arrivalMat.opacity=i.opacity;arrivalMarker.visible=i.opacity>.02;
    }
  }

  // ---------------------------------------------------------------------------
  // UI: status panel, Ringo menu, weapon wheel, dialogue, crosshair

  const css = document.createElement('style');
  css.textContent = `#ow-status{position:fixed;right:14px;bottom:64px;max-width:330px;background:#111a20d9;color:#e8eef0;border:1px solid #34474f;border-radius:9px;padding:9px 12px;font:13px/1.45 system-ui;z-index:5}
#ow-status b{color:#f2c46d}#ow-status #mission-fast-travel{display:block;width:100%;margin-top:7px;min-height:42px;border:1px solid #d8ab62;border-radius:6px;background:#59431f;color:#fff1ce;cursor:pointer;font:600 13px system-ui}#ow-status #mission-fast-travel:disabled{opacity:.6;cursor:default}#ow-status #mission-fast-travel:focus-visible{outline:2px solid white}#ow-status #mission-fast-travel small{display:block;font-weight:400}#ow-heat{height:6px;background:#333;border-radius:3px;margin-top:5px;overflow:hidden}#ow-heat i{display:block;height:100%;background:linear-gradient(90deg,#3a86ff,#ffbe0b,#fb5607)}
#ow-ringo-btn{position:fixed;right:14px;top:350px;top:min(350px,calc(100dvh - 100px));z-index:5;background:#e08a3c;color:#1b130b;border:0;border-radius:8px;padding:8px 12px;font:600 13px system-ui;cursor:pointer}
#ow-menu,#ow-wheel,#ow-talk{position:fixed;z-index:9;color:#eef3f5;font:14px/1.5 system-ui}
#ow-menu{right:14px;top:390px;top:clamp(42px,calc(100dvh - 354px),390px);background:#111a20f0;border:1px solid #e08a3c;border-radius:10px;padding:10px 14px;box-sizing:border-box;min-width:min(240px,calc(100vw - 28px));max-width:calc(100vw - 28px);max-height:calc(100vh - 54px);max-height:calc(100dvh - 54px);overflow-y:auto;overscroll-behavior:contain}
#ow-menu li{list-style:none;margin:2px 0}#ow-menu li button{display:block;width:100%;border:0;background:transparent;color:inherit;text-align:left;padding:5px 7px;min-height:36px;border-radius:5px;font:inherit;cursor:pointer}#ow-menu li button:hover,#ow-menu li button:focus-visible{background:#31404b;outline:1px solid #e08a3c}#ow-menu ul{padding:0;margin:6px 0}#ow-menu kbd,#ow-status kbd{background:#2b3a42;border-radius:4px;padding:0 5px}
#ow-wheel,body.game #ow-wheel{--size:min(94vmin,720px);left:50%;top:50%;width:var(--size);height:var(--size);margin:0;transform:translate(-50%,-50%);border-radius:50%;font-size:calc(var(--size)*.021);background:conic-gradient(from var(--angle),#ffce78 45deg,transparent 45deg),repeating-conic-gradient(from -22.5deg,#617482 0 .2deg,transparent .2deg 45deg),#081520ee;border:2px solid #b3c2cb88;box-shadow:0 0 0 100vmax #020a135c,0 15px 70px #0009;pointer-events:auto;touch-action:none}
#ow-wheel[hidden]{display:none!important}
#ow-wheel section,#ow-wheel article{position:absolute;transform:translate(-50%,-50%);text-align:center;display:grid;justify-items:center;align-content:center;line-height:1.2}
#ow-wheel section{width:23%;font-size:.92em;gap:.2em}
#ow-wheel section button{width:100%;display:grid;justify-items:center;gap:.2em;background:none;color:inherit;border:1px solid transparent;border-radius:9px;padding:.35em;cursor:pointer;font:inherit}
#ow-wheel section button:focus-visible,#ow-wheel article button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#ow-wheel section.sel button{border-color:#161e24;background:#ffce78;color:#131c25}
#ow-wheel article button{font:700 .86em system-ui;border:1px solid #cbb27b;border-radius:6px;background:#1f2c35;color:#f9e8c7;padding:.45em .65em;cursor:pointer}
#ow-wheel article .wheel-actions{display:flex;gap:.4em;align-items:center}
#ow-wheel article .wheel-hint{font-size:.72em;text-align:center}
#ow-wheel svg{width:90%;height:3.5em}
#ow-wheel section small{color:inherit;opacity:.78;font-size:.83em}
#ow-wheel aside{position:absolute;bottom:1%;right:0;display:grid;justify-items:center;color:#ffcf78;font-size:.86em}
#ow-wheel aside svg{width:3em}
#ow-wheel figure{display:grid;place-items:center;background:#f3f1ea;border-radius:.55em;width:86%;height:7.6em;margin:0;overflow:hidden;color:#26313a}
#ow-wheel figure img{height:6.2em;width:96%;object-fit:contain;mix-blend-mode:multiply}
#ow-wheel figcaption{font-size:.65em}
#ow-wheel .sel{color:#131c25}
#ow-wheel article{inset:50% auto auto 50%;width:51%;aspect-ratio:1;background:radial-gradient(#203747,#0b1620);border:2px solid #526676;border-radius:50%;gap:.38em;padding:2%}
#ow-wheel article svg{height:5em;width:70%;color:#fff4db}
#ow-wheel strong{font-size:1.36em}
#ow-wheel article small{text-transform:uppercase;letter-spacing:.12em;color:#faca75;font-weight:700}
#ow-wheel article span{color:#c1d2dd;font-size:.9em}

#ow-talk{left:50%;bottom:110px;transform:translateX(-50%);max-width:640px;background:#111a20f2;border:1px solid #f2c46d;border-radius:10px;padding:10px 16px}
#ow-vitals{position:fixed;left:max(12px,env(safe-area-inset-left));top:calc(max(12px,env(safe-area-inset-top)) + clamp(18px,4vw,24px) + 7px);width:calc(5 * clamp(18px,4vw,24px) + 60px);z-index:5;font:700 14px/1.25 system-ui;color:#fff;text-shadow:0 1px 3px #000,0 0 2px #000;pointer-events:none;font-variant-numeric:tabular-nums}
#ow-vitals .v-health,#ow-vitals .v-armor{display:grid;grid-template-columns:minmax(0,1fr) 36px;gap:8px;align-items:center}
#ow-vitals .v-bar{height:8px;background:#111c;border-radius:3px;overflow:hidden;box-shadow:0 1px 3px #0009}
#ow-vitals .v-bar i{display:block;height:100%;transition:width .2s}
#ow-vitals .v-percent{text-align:right;white-space:nowrap;font-size:13px}
#ow-vitals .v-row{margin-top:3px;text-align:left}#ow-vitals .v-cash{color:#7fd17f;font-size:16px}
#ow-vitals .v-armor{margin-top:4px}#ow-vitals .v-armor .v-bar{height:4px}
#ow-wanted{position:fixed;left:max(12px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));display:flex;gap:4px;z-index:5;pointer-events:none;color:#fff}
#ow-wanted svg{display:block;width:clamp(18px,4vw,24px);height:clamp(18px,4vw,24px);fill:transparent;stroke:#fff;stroke-width:1.5;stroke-linejoin:round;filter:drop-shadow(0 1px 1px #000) drop-shadow(0 0 2px #000)}
#ow-wanted svg.lit{fill:#fff}#ow-wanted svg.next{animation:ow-wanted-pulse 1s ease-in-out infinite}
@keyframes ow-wanted-pulse{0%,100%{fill:transparent}50%{fill:#fff}}
@media(prefers-reduced-motion:reduce){#ow-wanted svg.next{animation:none;fill:#fff7}}
body:not(.game) #hud{top:112px}body:has(#loading:not([hidden])) #ow-wanted,body:has(#loading:not([hidden])) #ow-vitals{display:none}
#ow-hurt{position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;background:radial-gradient(ellipse at center,transparent 55%,#a0000088 100%)}
#ow-shop{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:9;background:#111a20f2;border:1px solid #f2c46d;border-radius:10px;padding:10px 16px;min-width:300px;color:#eef3f5;font:14px/1.6 system-ui}
#ow-shop kbd{background:#2b3a42;border-radius:4px;padding:0 5px}#ow-shop .p{float:right;color:#7fd17f;margin-left:14px}#ow-shop .no{opacity:.45}
#ow-scope{position:fixed;left:50%;top:50%;width:85vmin;height:85vmin;transform:translate(-50%,-50%);border:1vmin solid #151718;border-radius:50%;box-shadow:0 0 0 100vmax #060708f5,inset 0 0 5vmin #000b;pointer-events:none;z-index:4;background:linear-gradient(#111,#111) center/1px 100% no-repeat,linear-gradient(#111,#111) center/100% 1px no-repeat,radial-gradient(circle,#fa5431 2px,transparent 3px)}
#ow-cross{position:fixed;left:50%;top:50%;width:16px;height:16px;margin:-8px;border:2px solid #fffd;border-radius:50%;z-index:4;pointer-events:none}`;
  document.head.append(css);
  const el = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.append(e); return e; };
  const scopeOverlay = el('div','ow-scope'); scopeOverlay.hidden=true;
  const vitals = el('div', 'ow-vitals'), hurtFx = el('div', 'ow-hurt'), status = el('div', 'ow-status'), btn = el('button', 'ow-ringo-btn', 'Ringo · C'), menu = el('div', 'ow-menu'), wheel = el('div', 'ow-wheel'), talk = el('div', 'ow-talk'), cross = el('div', 'ow-cross'), shopEl = el('div', 'ow-shop');
  status.addEventListener('click',e=>{if(e.target.closest?.('#mission-fast-travel'))requestMissionTravel();});
  // Keep the five-star row mounted even at level zero; only changed states
  // touch the DOM. It is independent of health, cash, and the minimap.
  const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 14.9 8.7 21.7 9.5 16.7 14.2 18 21 12 17.5 6 21 7.3 14.2 2.3 9.5 9.1 8.7Z"/></svg>';
  const wantedRow = el('div', 'ow-wanted', star.repeat(5));
  wantedRow.setAttribute('role', 'img');
  const wantedStars = [...wantedRow.children];
  let wantedKey = '';
  function renderWanted() {
    const {level, next} = wantedHUD(police.wanted), key = level + ':' + next;
    if (key === wantedKey) return;
    wantedKey = key;
    wantedRow.setAttribute('aria-label', 'Wanted level ' + level + ' of 5' + (next ? ', approaching level ' + next : ''));
    wantedStars.forEach((icon, i) => {
      icon.classList.toggle('lit', i < level);
      icon.classList.toggle('next', i + 1 === next);
    });
  }
  menu.hidden = wheel.hidden = talk.hidden = cross.hidden = shopEl.hidden = true;
  const COMMANDS = [['follow', 'Follow'], ['stay', 'Stay'], ['come', 'Come here'], ['scout', 'Scout'], ['fetch', 'Fetch'], ['distract', 'Distract'], ['cancel', 'Cancel / recall'], ['pounce','Pounce at rival'], ['pet','Pet Ringo']];
  menu.innerHTML = '<b>Ringo</b> <span id="ow-ringo-state"></span><ul>' + COMMANDS.map(([id, label], i) => `<li><button type="button" data-cmd="${id}"><kbd>${i + 1}</kbd> ${label}</button></li>`).join('') + '</ul><small>C or Esc closes</small>';
  menu.setAttribute('aria-label','Ringo commands');btn.setAttribute('aria-controls','ow-menu');btn.setAttribute('aria-expanded','false');
  const setRingoMenu=open=>{menu.hidden=!open;btn.setAttribute('aria-expanded',String(open));};
  menu.onclick = e => { const item = e.target.closest('[data-cmd]'); if (item) { command(item.dataset.cmd); setRingoMenu(false); } };
  btn.onclick = () => setRingoMenu(menu.hidden);
  let talkTimer = 0;
  function say(lines, seconds = 9) { if (!lines?.length) return; soundCue('talk',{gain:.48,cooldown:.35}); talk.innerHTML = lines.map(l => `<p style="margin:3px 0">${esc(l)}</p>`).join(''); talk.hidden = false; clearTimeout(talkTimer); talkTimer = setTimeout(() => { talk.hidden = true; }, seconds * 1000); }
  const shopCtx = () => ({cash: police.cash, health: police.health, armor: police.armor, hour: api.world?.().hour ?? 12, done: missions.state.rewards});
  function renderShop() {
    const c = shopCtx();
    shopEl.innerHTML = `<b>${esc(shopOpen.label)}</b> <small>· ${esc(hoursLabel(shopOpen.hours))}</small><br>` + shopOpen.items.map((it, i) =>
      `<div class="${c.cash < it.price ? 'no' : ''}"><kbd>${i + 1}</kbd> ${esc(it.label)}<span class="p">$${it.price}</span></div>`).join('') +
      `<small>You have $${c.cash} · health ${Math.round(c.health)} · padding ${Math.round(c.armor)} · E or Esc leaves</small>`;
  }
  const JOBKEY = 'roc.jobs.v1'; let jobStats = {done: 0, earned: 0, failed: 0}; try { jobStats = {...jobStats, ...JSON.parse(store.getItem(JOBKEY) || '{}')}; } catch {}
  let board = [], boardSeed = 1 + Math.floor(Math.random() * 1e6), job = null, jobHealth = 100;
  const saveJobs = () => { try { store.setItem(JOBKEY, JSON.stringify(jobStats)); } catch {} };
  const dropBeam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 60, 16, 1, true), new THREE.MeshBasicMaterial({color: 0x5fd18a, transparent: true, opacity: .32, depthWrite: false}));
  dropBeam.renderOrder = 2; dropBeam.visible = false; root.add(dropBeam);
  function renderBoard() {
    const head = `<b>${esc(COURIER.label)}</b> <small>· ${jobStats.done} delivered · $${jobStats.earned} earned</small><br>`;
    if (job) { shopEl.innerHTML = head + `Carrying ${esc(job.offer.item)} to <b>${esc(job.offer.to.address)}</b> · ${jobClock(job.remaining)} left · worth $${job.value}<br><div><kbd>4</kbd> Hand it back (no pay)</div><small>E or Esc leaves</small>`; return; }
    if (!board.length) board = jobOffers(DATA.dropoffs || [], COURIER, {seed: boardSeed});
    shopEl.innerHTML = head + board.map((o, i) => `<div><kbd>${i + 1}</kbd> ${o.tier === 'rush' ? 'RUSH · ' : o.tier === 'fragile' ? 'FRAGILE · ' : ''}${esc(o.item)} → ${esc(o.to.address)} <small>(${window.ROCUnits.distance(o.metres)}, ${jobClock(o.limit)})</small><span class="p">$${o.pay}</span></div>`).join('') +
      `<small>Rush pays more but needs wheels; fragile loses 25% per crash. E or Esc leaves</small>`;
  }
  function takeJob(i) {
    if (job) { if (i === 3) { toast('Parcel handed back. The dispatcher sighs audibly.', 3500); endJob(false); renderBoard(); } return null; }
    if(sideLayer?.core?.mission){toast("Finish or abandon your optional side mission first.");return null;}
    const o = board[i]; if (!o) return null;
    job = new Delivery(o); jobHealth = car.health; board = []; boardSeed++;
    gps?.navigate?.([o.to.x, o.to.y], o.to.address);
    say([`${COURIER.label}: "${o.item[0].toUpperCase() + o.item.slice(1)} for ${o.to.address}. You've got ${jobClock(o.limit)}. Go."`], 6);
    closeShop(); return job;
  }
  function endJob(paid) {
    if (paid) { jobStats.done++; jobStats.earned += job.paid; police.addCash(job.paid); } else jobStats.failed++;
    saveJobs(); job = null; dropBeam.visible = false; gps?.clear?.();
  }
  function tickJob(dt) {
    if (!job) return;
    const at = driving ? {x: car.x, y: car.y} : {x: me.x, y: me.y};
    // Hard knocks: a crash that costs the car health, or being knocked down on foot.
    if (driving && jobHealth - car.health >= 3 && job.hit(1) === 'damaged') toast(`Something rattles in the parcel. Worth $${job.value} now.`, 3000);
    jobHealth = car.health;
    const down = !driving && me.action?.kind === 'knockdown';
    if (down && !job.down && job.hit(1) === 'damaged') toast(`Ouch. So is the parcel. Worth $${job.value} now.`, 3000);
    job.down = down;
    if (job.state === 'failed') { toast(`The ${job.offer.item.replace(/^(a|an) /, '')} didn't survive. No pay.`, 5000); endJob(false); return; }
    const ev = job.update(dt, at);
    if (ev === 'late') toast('Running late: the tip is shrinking.', 3500);
    if (ev === 'expired') { toast(`${job.offer.to.address} gave up waiting. No pay.`, 5000); endJob(false); return; }
    if (ev === 'delivered') {uiSound('purchase');
      const lines = ['"Finally. Do you take tips in garbage plates?" They pay up.', '"Is that a cat?" Signed, paid.', '"Right on time. Ish."', '"You ran here? In this weather?" Paid in full.'];
      say([`Delivered to ${job.offer.to.address}: +$${job.paid}`, lines[jobStats.done % lines.length]], 6); toast(`+$${job.paid}`, 3000); endJob(true); return;
    }
    dropBeam.visible = true; dropBeam.position.copy(V3(job.offer.to.x, job.offer.to.y, walkGroundAt(job.offer.to.x, job.offer.to.y) + 30));
  }
  function openShop(shop) {
    const st = shopState(shop, shopCtx()); if (!st.open) { say([shop.label, st.why], 6); return; }
    uiSound('ui-open');shopOpen = shop; shopEl.hidden = false; if (shop.kind === 'courier') renderBoard(); else renderShop();
  }
  function closeShop() { if(shopOpen)uiSound('ui-close');shopOpen = null; shopEl.hidden = true; }
  function buyItem(i) {
    const it = shopOpen?.items[i]; if (!it) return null;
    if (it.id==='parachute' && hasChute()) { toast('Parachute already packed'); return null; }
    const c = shopCtx(), r = buy(shopOpen, it.id, c);
    if (r.ok) { if (it.id==='parachute') store.setItem('roc.inventory.parachute','1'); police.addCash(r.cash - c.cash); police.health = r.health; police.armor = r.armor; }
    uiSound(r.ok?'purchase':'error');toast(r.message, 3500); renderShop(); return r;
  }
  const SLOWKEY = 'roc.wheel.slowmo.v1';
  let slowmo = store.getItem(SLOWKEY) !== '0', wheelOpen = false, wheelSel = -1, wheelFrom = 'key', lbDown = 0;
  let dx = 0, dy = 0, held = false, triggerDown = false, wheelKeyStarted=0, wheelChanged=false, wheelPadConfirm=false, wheelPadCancel=false, wheelPadDismissed=false, blockTrigger=false, wheelInitialIndices=null;
  const loadout = new Loadout();
  let padCycle = 0;
  const hasChute = () => store.getItem('roc.inventory.parachute') === '1';
  const wheelButton=el('button','ow-wheel-btn','Equipment');
  wheelButton.hidden=true;wheelButton.setAttribute('aria-label','Open equipment wheel');
  css.textContent+='#ow-wheel-btn{position:fixed;bottom:22px;right:20px;z-index:7;background:#131d25e8;color:#f5d495;border:1px solid #cbb27b;border-radius:9px;padding:9px 12px;font:700 13px system-ui;cursor:pointer}#ow-wheel-btn[hidden]{display:none!important}';
  wheelButton.onclick=()=>wheelOpen?closeWheel(true):openWheel('touch');
  wheel.setAttribute('role','dialog');wheel.setAttribute('aria-label','Equipment wheel');
  function renderWheel() {
    const w = loadout.selected(wheelSel), category = WHEEL[wheelSel];
    const slots = WHEEL.map(({weapons},i) => {
      const a = i * Math.PI * 2 / WHEEL.length, item = loadout.selected(i);
      return `<section style="left:${50+38*Math.sin(a)}%;top:${50-38*Math.cos(a)}%"><button type="button" data-slot="${i}" aria-label="Slot ${i+1}: ${esc(item.label)}" aria-pressed="${i===wheelSel}">${weaponIcon(item)}<b>${esc(item.label)}</b><small>${i+1} · ${loadout.indices[i]+1} / ${weapons.length}</small></button></section>`;
    }).join('');
    const preview = weaponPhoto(w) || weaponIcon(w);
    wheel.innerHTML = slots + `<article><small>${esc(category.name)}</small>
      ${preview}<strong>${esc(w.label)}</strong>
      <b>${w.mag ? arsenal.ammo[w.id]+' / '+w.mag : 'Melee'}${w.length ? w.auto?' · AUTO':w.finish==='pump'?' · PUMP':' · SEMI' : ''}</b>
      <div class="wheel-actions"><button type="button" data-wheel="prev" aria-label="Previous item">‹</button><span>${loadout.indices[wheelSel]+1} / ${category.weapons.length}</span><button type="button" data-wheel="next" aria-label="Next item">›</button></div>
      <div class="wheel-actions"><button type="button" data-wheel="equip">Equip</button><button type="button" data-wheel="cancel">Cancel</button></div>
      <span class="wheel-hint">${wheelFrom==='pad'?'Right stick · D-pad · A confirm / B cancel':'1–8 select · ← → cycle · Enter equip / Esc cancel'}</span>
      <small>Z · Slow motion ${slowmo?'on':'off'}</small></article>` +
      (hasChute() ? '<aside aria-label="Parachute owned"><svg viewBox="0 0 48 48" stroke="currentColor" fill="none" stroke-width="2"><path d="M3 23a21 21 0 0 1 42 0H3L24 44 45 23M24 2Q6 18 24 44Q42 18 24 2Z"/></svg>Parachute</aside>' : '');
    wheel.children[wheelSel].className = 'sel';
    wheel.style.setProperty('--angle', (wheelSel-.5)*360/WHEEL.length+'deg');
  }
  function cycle(direction) {
    wheelChanged=true;loadout.cycle(wheelSel,direction);uiSound('ui-select');
    renderWheel();
  }
  function selectWheel(slot) {
    if(!Number.isInteger(slot)||slot<0||slot>=WHEEL.length)return;
    if(slot!==wheelSel){uiSound('ui-select');wheelSel=slot;wheelChanged=true;renderWheel();}
  }
  function openWheel(from) {
    if (driving || boarding || entering || wheelOpen || storyLayer?.phoneOpen || gps?.opened || shopOpen || !menu.hidden || api.busy?.() || api.playing?.()===false || !me.ready) return;
    uiSound('ui-open');dx = dy = 0; held = false; keys.clear(); wheelOpen = true; wheelFrom = from;
    wheelKeyStarted=performance.now();wheelChanged=false;blockTrigger=true;
    wheelPadConfirm=!!rawPad()?.buttons[0]?.pressed;wheelPadCancel=!!rawPad()?.buttons[1]?.pressed;
    wheelSel = loadout.focus(arsenal.weapon); wheelInitialIndices=loadout.indices.slice(); wheel.hidden = false; renderWheel();
  }
  function closeWheel(cancel=false) {
    if (!wheelOpen) return;
    uiSound('ui-close');wheelOpen = false; wheel.hidden = true; held=false; keys.clear();
    const w = loadout.selected(wheelSel);
    if(cancel){if(wheelInitialIndices)loadout.indices=wheelInitialIndices;wheelInitialIndices=null;return;}
    wheelInitialIndices=null;if(w === arsenal.weapon) return;
    arsenal.equip(w.id);
    equipMotion = pistol.models.has(w.id) && hero.rig.skinned ? 0 : .52;
    toast(w.label + (w.mag ? ' · Q reload · RMB aim · click or RT fire' : ''));
  }
  addEventListener('mousemove', e => {
    if (!wheelOpen) return;
    if (document.pointerLockElement) {
      dx += e.movementX; dy += e.movementY;
      const scale = Math.max(1, Math.hypot(dx,dy)/90);
      dx /= scale; dy /= scale;
    } else { dx = e.clientX-innerWidth/2; dy = e.clientY-innerHeight/2; }
    if(!document.pointerLockElement&&e.target?.closest?.('#ow-wheel article'))return;
    const s = wheelPick(dx,dy,WHEEL.length,18);
    if (s >= 0) selectWheel(s);
  });
  addEventListener('wheel', e => {
    if (!wheelOpen || !e.deltaY) return;
    e.preventDefault();e.stopImmediatePropagation();cycle(Math.sign(e.deltaY));
  },{capture:true,passive:false});
  wheel.addEventListener('click',e=>{
    if(!wheelOpen)return;
    const b=e.target.closest('button');if(!b)return;
    e.preventDefault();e.stopPropagation();
    if(b.dataset.slot!==undefined){selectWheel(Number(b.dataset.slot));closeWheel();return;}
    if(b.dataset.wheel==='prev')cycle(-1);
    else if(b.dataset.wheel==='next')cycle(1);
    else if(b.dataset.wheel==='equip')closeWheel();
    else if(b.dataset.wheel==='cancel')closeWheel(true);
  });
  // Pointer-locked players confirm highlighted selection with a click; don't
  // let that same click leak into the world interaction handler.
  addEventListener('mousedown',e=>{
    if(!wheelOpen)return;
    if(e.button===2 || (document.pointerLockElement&&e.button===0)){
      e.preventDefault();e.stopImmediatePropagation();closeWheel(e.button===2);
    }
  },true);
  wheel.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('mouseup', e => { if (!e.button) held = false; });
  addEventListener('blur', () => { held = false; closeWheel(true); });
  document.addEventListener('pointerlockchange', () => { held = false; });

  // Keyboard (capture phase, so menus get first refusal on number keys and E).
  addEventListener('keydown', e => {
    if (storyLayer?.phoneOpen || e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA' || gps?.opened || !me.ready || api.busy?.() || api.playing?.()===false) return;
    const k = e.key.toLowerCase();
    if (shopOpen) {
      const i = Number(k) - 1;
      if (shopOpen.kind === 'courier' && i >= 0 && i < 4) { takeJob(i); e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (i >= 0 && i < shopOpen.items.length) { buyItem(i); e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (k === 'escape' || k === 'e') { closeShop(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    }
    if (!menu.hidden) {
      const i = Number(k) - 1; if (i >= 0 && i < COMMANDS.length) { command(COMMANDS[i][0]); setRingoMenu(false); e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (k === 'escape' || k === 'c') { setRingoMenu(false); e.stopImmediatePropagation(); return; }
    }
    if(wheelOpen){
      e.preventDefault();e.stopImmediatePropagation();
      if(k==='escape'){closeWheel(true);return;}
      if((k==='enter'||k==='tab')&&!e.repeat){closeWheel();return;}
      if(k==='arrowleft'||k==='arrowright'){cycle(k==='arrowleft'?-1:1);return;}
      if(k==='arrowup'||k==='arrowdown'){selectWheel((wheelSel+(k==='arrowup'?-1:1)+WHEEL.length)%WHEEL.length);return;}
      if(/^[1-8]$/.test(k)){selectWheel(Number(k)-1);return;}
      if(k==='z'&&!e.repeat){slowmo=!slowmo;store.setItem(SLOWKEY,slowmo?'1':'0');renderWheel();}
      return;
    }
    if(k==='t'&&!e.repeat&&requestMissionTravel()){e.preventDefault();e.stopImmediatePropagation();return;}
    if (k === 'tab') { if(!driving && !boarding&&!entering&&!shopOpen&&menu.hidden){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)openWheel('key');} return; }
    if (k === 'c' && !e.repeat && !driving) { setRingoMenu(true); e.stopImmediatePropagation(); return; }
    if(k==='j'&&!e.repeat&&storyLayer?.fighting&&!driving){if(arsenal.current!=='unarmed')arsenal.equip('unarmed');punch();e.preventDefault();e.stopImmediatePropagation();return;}
    if (k === 'q' && !e.repeat && arsenal.reload()) {if(!pistol.models.has(arsenal.current))soundCue('cloth');toast('Reloading…');}
    if (k === 'e' && !e.repeat && interact()) { e.stopImmediatePropagation(); e.preventDefault(); }
    if (driving && ['w', 'a', 's', 'd', ' ', 'h', 'arrowup','arrowdown','arrowleft','arrowright'].includes(k)) { e.preventDefault(); keys.add(k); e.stopImmediatePropagation(); }
    if (driving && !e.repeat) {
      if(k==='g'&&refuelCar()){e.preventDefault();e.stopImmediatePropagation();return;}
      if (k === 'l') { car.lights = !car.lights; toast(car.lights ? 'Headlights on' : 'Headlights auto'); }
      if (k === '[' || k === ']') { const s = k === '[' ? 1 : -1; car.signal = car.signal === s ? 0 : s; car.signalAt = car.heading; }
      if (k === 'c') { api.cinematic?.(); e.stopImmediatePropagation(); }
    }
  }, true);
  addEventListener('keyup', e => {
    if (!wheelOpen || e.key.toLowerCase()!=='tab' || wheelFrom!=='key')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(wheelChanged||performance.now()-wheelKeyStarted>280)closeWheel();
    // A quick tap keeps the wheel open so keyboard/mouse/touch users can select.
  },true);
  addEventListener('mousedown', e => { if (e.button === 0 && !wheelOpen && !driving && document.pointerLockElement && !api.busy?.() && !storyLayer?.phoneOpen && !gps?.opened && !shopOpen && menu.hidden) { held = true; if (arsenal.current !== 'unarmed') fire(); else punch(); } });

  // E: the car, the stand, the plate shack (otherwise the shared world's own E handling runs).
  const voicedPeds=createNpcVoices({caption:say});
  const spokenPed=p=>({...p,female:!!streetLook(p.look??0,p.persona).female});
  const spokenService=c=>({...c,id:'service:'+c.id,look:idNum(c.id)%128,state:'walk',serviceVehicle:true,female:!!streetLook(idNum(c.id)%128).female});
  const voicedPeople=()=>[...traffic.peds.map(spokenPed),...traffic.cars.filter(c=>c.service&&Math.hypot(c.x-me.x,c.y-me.y)<50).slice(0,8).map(spokenService)];
  function pedRelative(p){const f=viewDir(),L=Math.hypot(f.x,f.y)||1,dx=p.x-camera.position.x,dy=p.y+camera.position.z;return {x:dx*f.y/L-dy*f.x/L,y:dx*f.x/L+dy*f.y/L};}
  let npcAudioClock=0,npcStepPositions=new Map(),passingCars=new Map();
  function npcAudioTick(dt){
    npcAudioClock+=dt;if(npcAudioClock<.25)return;npcAudioClock=0;
    if(voicedPeds.ready)voicedPeds.sync(voicedPeople(),pedRelative,.25,!driving&&!api.busy?.()&&!storyLayer?.phoneOpen&&!gps?.opened&&!shopOpen&&menu.hidden);
    const f=viewDir(),L=Math.hypot(f.x,f.y)||1,px=camera.position.x,py=-camera.position.z;
    const nearby=traffic.peds.map(p=>({p,d:Math.hypot(p.x-px,p.y-py)})).filter(o=>o.d<18).sort((a,b)=>a.d-b.d).slice(0,LOW?3:6),next=new Map();
    for(const {p} of nearby){const old=npcStepPositions.get(p.id),distance=old?Math.hypot(p.x-old.x,p.y-old.y):0,walked=(old?.walked||0)+Math.min(distance,1);let stride=walked;
      if(walked>.7){stride=walked%.7;const dx=p.x-px,dy=p.y-py;soundCue(footstepCue(api.audioSurfaceAt?.(p.x,p.y,p.z??walkGroundAt(p.x,p.y))||'concrete',.5),{gain:.27,emitter:'ped-'+p.id,rel:{x:dx*f.y/L-dy*f.x/L,y:dx*f.x/L+dy*f.y/L}});}
      next.set(p.id,{x:p.x,y:p.y,walked:stride});
    }npcStepPositions=next;
    const approaching=traffic.cars.map(c=>({c,d:Math.hypot(c.x-px,c.y-py)})).filter(o=>o.d<35).sort((a,b)=>a.d-b.d).slice(0,LOW?3:5),nextCars=new Map();
    for(const {c,d} of approaching){const old=passingCars.get(c.id),dx=c.x-px,dy=c.y-py;let played=old?.played||false;if(!played&&d<14&&old&&old.d-d>.35){played=true;soundCue('traffic-pass',{gain:.48,emitter:'car-'+c.id,rel:{x:dx*f.y/L-dy*f.x/L,y:dx*f.x/L+dy*f.y/L},cooldown:.5});}nextCars.set(c.id,{d,played});}passingCars=nextCars;
  }
  function interact() {
    if(me.onTrain)return false; // the rail controller owns E, including a moving stop
    const P = driving ? car : me;
    if (boarding||movingExit) return true; // complete the single active transition
    if (driving) { startExit(); return true; }
    if (entering) { entering = null; ow.autoMove=null; return true; }
    if(storyLayer?.interact())return true;
    if(api.gregEntry?.())return true;
    if(sideLayer?.interact())return true;
    if(explorer.interact())return true;
    if (!me.swimming && !me.action && car.placed && Math.hypot(me.x - car.x, me.y - car.y) < Math.max(3.6,carDims.len/2+1.2)) { if(coast){toast('Wait for the car to stop.');return true;} startApproach(); return true; }
    // The selected traffic driver remains visible until the fictional occupied-entry animation completes.
    const tc = traffic.cars.filter(c => Math.hypot(me.x - c.x, me.y - c.y) < (c.service==='fire'?4.8:3.6)).sort((a, b) => Math.hypot(me.x - a.x, me.y - a.y) - Math.hypot(me.x - b.x, me.y - b.y))[0];
    if(tc?.service&&tc.service!=='fire'&&!me.swimming&&!me.action){
      if(tc.speed<.4&&me.grounded){if((tc.lastGreeting??-1000)+9>traffic.t)return true;tc.lastGreeting=traffic.t;if(!sideLayer.offerFromWorker?.(tc.service,{x:tc.x,y:tc.y,z:tc.z})&&!voicedPeds.say(spokenService(tc),pedRelative(tc)))say([CITY_SERVICE[tc.service].label+': '+serviceGreeting(tc.service)],5);}
      else toast('Wait for the service vehicle to stop before talking.');
      return true;
    }
    if (tc && !me.swimming && !me.action) {
      if(coast){toast('Wait for the abandoned car to settle first.');return true;}
      if(tc.service==='fire'&&tc.speed>.5){toast('Wait until the fire truck is stopped.');return true;}
      archiveOwnedRide();traffic.cars.splice(traffic.cars.indexOf(tc), 1);
      Object.assign(car, {x: tc.x, y: tc.y, z: tc.z ?? vehicleGroundAt(tc.x, tc.y, me.z + .6), heading: tc.heading, speed: 0, steer: 0, vx: 0, vy: 0, r: 0, health: 100, placed: true}); wreckSaid = false;
      carColor = tc.gregJob?0xdd8122:carColors[tc.color]; setCarBody(tc.kind || TRAFFIC_MIX[idNum(tc.id) % TRAFFIC_MIX.length], carColor, fleetVariant(tc.kind || TRAFFIC_MIX[idNum(tc.id) % TRAFFIC_MIX.length],idNum(tc.id)),tc.service);
      car.fuelLitres=normalizedFuel(car.kind,tc.fuelLitres,'traffic:'+tc.id);car.fuelEmptyNotified=false;
      seatOccupant(idNum(tc.id)%128,tc);
      // Adopted holder is visible while walking up to the same car. Clear a
      // delayed home-car restoration before it can replace this vehicle.
      carMesh.visible=true; pendingCar=null; startApproach(); return true;
    }
    if (Math.hypot(me.x - S.stand.x, me.y - S.stand.y) < 5 && ['available', 'return'].includes(missions.wh.stage)) { say(missions.atStand(), 14); return true; }
    const shop = shopAt(SHOPS, me.x, me.y, 3.5); if (shop) { openShop(shop); return true; }
    // Talk to the pedestrian in front (what they say depends on who they are, the weather, and what they saw).
    const pt = inReach(me.x, me.y, me.heading, 2.4, .3).find(t => t.kind === 'ped');
    if (pt && traffic.talkTo(pt.p, me)) { if(pt.p.serviceRole&&sideLayer.offerFromWorker?.(pt.p.serviceRole,{x:pt.p.x,y:pt.p.y,z:walkGroundAt(pt.p.x,pt.p.y)}))return true; if(voicedPeds.say(spokenPed(pt.p),pedRelative(pt.p)))return true; say([pt.p.serviceRole?CITY_SERVICE[pt.p.serviceRole].label+': '+serviceGreeting(pt.p.serviceRole):greeting(pt.p, {rain: api.world?.().rain, hour: api.world?.().hour, seed: idNum(pt.p.id) + Math.floor(performance.now() / 9000)})], 5); return true; }
    const lore = (DATA.lore || []).map(l => ({...l, d: Math.hypot(me.x - l.x, me.y - l.y)})).filter(l => l.d < 3).sort((a, b) => a.d - b.d)[0];
    if (lore) {
      const key = 'lore:' + lore.id, first = !missions.state.collected.includes(key);
      if (first) { missions.state.collected.push(key); missions.save(); }
      const found = missions.state.collected.filter(c => c.startsWith('lore:')).length;
      say([lore.title, ...lore.lines, `Rochester history found: ${found}/${DATA.lore.length}`], 14); return true;
    }
    if (Math.hypot(P.x - S.plate_pickup.x, P.y - S.plate_pickup.y) < 4 && missions.state.plate.stage !== 'carrying') { say(missions.pickUpPlate(performance.now())); return true; }
    return false;
  }
  function command(cmd) {
    const w = world();
    let arg = null;
    if(cmd==='pounce'){
      if(driving||boarding||me.swimming||api.busy?.()||api.failureActive?.()){toast('Ringo needs a safe place to land.');return {ok:false,message:'Ringo needs a safe place to land.'};}
      arg=storyLayer?.companionTarget;
    }
    if (cmd === 'scout') {
      const active=storyLayer?.story?.stage,t=storyLayer?.target?.();
      if(storyLayer?.enabled&&active?.type==='work'&&t&&!t.inside&&!t.interiorEntrance&&Math.hypot(t.x-me.x,t.y-me.y)<55) arg={x:t.x,y:t.y,missionClue:true};
      else if (missions.wh.stage === 'scout') arg = S.scout_point;
      else { const f = {x: -Math.sin(cam.yaw), y: Math.cos(cam.yaw)}; arg = nav.nearestWalkable(me.x + f.x * 15, me.y + f.y * 15, 8); }
    }
    if (cmd === 'fetch' && missions.available('token')) arg = {...S.token, id: 'token'}; // the mission's token comes first
    else if (cmd === 'fetch') arg = items().filter(i => Math.hypot(i.x - me.x, i.y - me.y) < 60).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0] || null;
    if (cmd === 'distract' && !distracted && Math.hypot(S.distract.x - me.x, S.distract.y - me.y) < 60) arg = S.distract;
    if (arg&&cmd!=='pounce') { const p = nav.nearestWalkable(arg.x, arg.y, 6); if (p) arg = {...arg, x: p.x, y: p.y}; }
    const r = ringo.command(cmd, arg, w);if(r.ok)soundCue('cat',{gain:cmd==='pet'?.32:.54,cooldown:2.5});toast(r.message);
    return r;
  }
  // Fetchable things still out in the world (the token only once its clue is found; cap-1 only after the bin is knocked over).
  const items = () => [...(missions.available('token') ? [{...S.token, id: 'token'}] : []),
    ...DATA.collectibles.filter(c => missions.available(c.id) && (!c.hidden_by || distracted)).map(c => ({id: c.id, x: c.x, y: c.y}))];

  const fuelContext=()=>({speed:chassisSpeed(car),loaded,groundAt});
  const nearbyFuel=()=>driving&&!boarding?fuelStop(car,fuelStations,fuelContext()):null;
  function refuelCar(){
    if(!driving||boarding||api.busy?.()||storyLayer.phoneOpen||gps?.opened)return false;
    const spot=refillAtStation(car,fuelStations,fuelContext());if(!spot)return false;
    car.fuelEmptyNotified=false;if(!car.engine){ignition=.75;carAudio.crank(true);}
    soundCue('fuel',{gain:.8});toast('Tank refilled at '+spot.name+' (in-game, free).',3500);return true;
  }
  function enterCar() {
    // The home car holder may still be hidden if a traffic car was borrowed
    // before the home area loaded. Entry must show the adopted vehicle.
    if (!car.placed || occupant || coast) return;
    carMesh.visible = true; pendingCar = null;
    boarding = null; carBody.userData.setDoor?.(0); ow.autoMove=null;
    driving = true; hero.root.visible = false; entering = null; equipMotion=0;
    car.z=vehicleGroundAt(car.x,car.y,(Number.isFinite(car.z)?car.z:me.z)+.6);
    tireFX.breakTrail();playerDrive.reset(car,car.z);
    initializeFuel(car,'player:'+car.x+':'+car.y);
    car.engine=false;ignition=.75;carAudio.crank(car.health>0&&car.fuelLitres>0); // turn the key; the engine catches a moment later
    if (Math.hypot(ringo.x - car.x, ringo.y - car.y) < 40) { ringo.enterCar(); toast('Ringo hops in. Passenger seat, obviously.'); }
    cam.pitch = chasePitch;
  }
  function stopCar() {
    coast=null;movingExit=null;carBody.userData.setDoor?.(0);
    tireFX.breakTrail();
    car.speed = 0; ignition=0; recoveryHint=false;speedHud.update(car,false);
    car.pitch=car.roll=car.pv=car.rv=car.vz=0; playerDrive.initialized=false;
    for (const k of ['w', 'a', 's', 'd', ' ', 'h', 'arrowup','arrowdown','arrowleft','arrowright']) keys.delete(k);
    carAudio.horn(false); hornHeld=false; carAudio.stop(); car.engine = false; car.vx = car.vy = car.r = 0; car.lights = false; car.signal = 0;
  }
  // Test candidate outside positions with the full capsule at the car's grade.
  // The car becomes solid again for each candidate even if the driver is seated.
  function safeOutside(q){
    if(!q||!loaded(q.x,q.y))return null;
    const grade=Number.isFinite(car.z)?car.z:vehicleGroundAt(car.x,car.y);
    const z=walkGroundAt(q.x,q.y,grade+.6),water=Water.waterAt(q.x,q.y);
    return Number.isFinite(z)&&Math.abs(z-grade)<.65&&!(water&&water.level>z+.55)&&!characterSolid(q.x,q.y,z,{includeOccupied:true})?{...q,z}:null;
  }
  function findSafeOutside(preferred){
    const found=safeOutside(preferred);if(found)return found;
    // Near side, opposite side, bumpers, then a modest ring of accessible locations.
    const width=carDims.width*.5+.62,len=carDims.len*.5+.62;
    for(const r of [0,.6,1.2,2.5,4.5,7.5]){
      for(const [side,front] of [[width+r,0],[-width-r,0],[width+r,len],[-width-r,len],[0,len+r],[0,-len-r],[width+r,-len],[-width-r,-len]]){
        const q=safeOutside(vehiclePoint(car,side,front));if(q)return q;
      }
    }
    // Still nothing: any dry, clear spot near the car, even a curb or a ledge up or down. Nobody stays locked in.
    for(let r=2;r<=24;r+=1.5)for(let k=0;k<16;k++){
      const a=car.heading+k*Math.PI/8,x=car.x+Math.cos(a)*r,y=car.y+Math.sin(a)*r;if(!loaded(x,y))continue;
      const grade=Number.isFinite(car.z)?car.z:vehicleGroundAt(car.x,car.y),z=walkGroundAt(x,y,grade+2),water=Water.waterAt(x,y);
      if(Number.isFinite(z)&&Math.abs(z-grade)<3.5&&!(water&&water.level>z+.55)&&!characterSolid(x,y,z,{includeOccupied:true}))return {x,y,z};
    }return null;
  }
  function finishOutside(p, heading=me.heading, remote=false) {
    const settled=remote?p:findSafeOutside(p);
    if(!settled){ // obstruction arrived while the door animation was running
      if(boarding?.kind==='enter'&&safeOutside(boarding.from)){p=safeOutside(boarding.from);}
      else {boarding=null;entering=null;ow.autoMove=null;carBody.userData.setDoor?.(0);if(occupant){drawOccupant(0);return false;}enterCar();toast('Exit blocked. Move the car to a clear spot first.');return false;}
    }else p=settled;
    boarding=null; entering=null; ow.autoMove=null; carBody.userData.setDoor?.(0);drawOccupant(0);
    driving = false; me.x = p.x; me.y = p.y; me.z = p.z ?? walkGroundAt(p.x, p.y, (car.z ?? me.z) + .6); me.vz = 0; me.vx = me.vy = 0; me.action = null; me.grounded = true; me.drawZ = null; me.speed=0;me.heading=heading;hero.root.visible = true;
    if (ringo.mode === 'riding') ringo.exitCar(car, nav);
    stopCar();return true;
  }
  function exitCar() {
    // Immediate release for emergency travel/respawn/test entry points only.
    const side = [car.x + Math.cos(car.heading + Math.PI / 2) * 2.4, car.y + Math.sin(car.heading + Math.PI / 2) * 2.4];
    const p=findSafeOutside({x:side[0],y:side[1]});
    if(!p){toast('Exit blocked. Move the car to a clear spot first.');return false;}
    return finishOutside(p);
  }
  function releaseAt(p){
    if(!loaded(p.x,p.y)||characterSolid(p.x,p.y,p.z,{includeOccupied:true}))return false;
    return finishOutside(p,p.heading,true);
  }
  function carDoorStand() {
    const spec=carBody.userData.doorProfile, side=car.kind==='bus'?-1:1;
    const forward=spec?spec.rear+.13:car.kind==='bus'?carDims.len*.5-1.1:(carBody.userData.eye?.[2]??.3);
    const z=rideZ(car), eye=carBody.userData.eye||[.37,1.3,.2];
    const p=vehiclePoint(car,side*(carDims.width*.5+.62),forward);
    p.z=walkGroundAt(p.x,p.y,z+.6);p.heading=car.heading-side*Math.PI/2;
    const safe=(q)=>!!safeOutside(q);
    const hingeClear=q=>{const g=walkGroundAt(q.x,q.y,z+.6);return loaded(q.x,q.y)&&Math.abs(g-z)<.65&&!characterSolid(q.x,q.y,g,{ignoreVehicle:car,includeOccupied:true});};
    if(!safe(p))return null;
    // Sample the actual hinge sweep before moving the driver door.
    if(spec){for(const t of [.4,.8]){const swing=vehiclePoint(car,carDims.width*.5+(spec.front-spec.rear)*Math.sin(t)*.85,spec.front-(spec.front-spec.rear)*Math.cos(t)*.85);if(!hingeClear(swing))return null;}}
    const seat=vehiclePoint(car,eye[0],eye[2]);seat.z=z+Math.max(.08,eye[1]-1.10);seat.heading=car.heading;
    return {p,seat,side,forward,safe};
  }
  function startApproach() {
    if(ringo.assist?.airborne){toast('Wait for Ringo to land.');return;}ringo.assist?.cancel(ringo);
    const stand=carDoorStand();
    if(!stand){toast('There is not enough room to open this door.');return false;}
    const {p,side,forward}=stand,points=[];
    const dx=me.x-car.x,dy=me.y-car.y,c=Math.cos(car.heading),s=Math.sin(car.heading);
    const localSide=(-dx*s+dy*c)*side,localFront=dx*c+dy*s;
    // Walk around the nearer bumper when approaching from the far side.
    if(localSide < -.1 && Math.abs(localFront)<carDims.len/2+.2){
      const end=localFront>=0?carDims.len*.5+.8:-carDims.len*.5-.8;
      const edge=carDims.width*.5+.65;
      points.push(vehiclePoint(car,-side*edge,end),vehiclePoint(car,side*edge,end));
    }
    points.push(p); entering={t:0,points,stand};
    carMesh.visible=true;pendingCar=null;
    return true;
  }
  function seatOccupant(look,source) {
    const model=pedModel(look,null,'commuter');root.add(model);occupant={model,look,source};car.occupantLook=look;
    if(carBody.userData.driver)carBody.userData.driver.visible=false;drawOccupant(0);
  }
  function drawOccupant(dt, stand=null, emerge=0, pose=null) {
    if(!occupant)return;
    const eye=carBody.userData.eye||[.37,1.3,.2];
    const local=vehiclePoint(car,eye[0],eye[2]);
    local.z=rideZ(car)+Math.max(.08,eye[1]-1.10);local.heading=car.heading;
    const end=stand||local, m=occupant.model;
    m.position.copy(V3(local.x+(end.x-local.x)*emerge,local.y+(end.y-local.y)*emerge,local.z+(end.z-local.z)*ease(emerge/.6)));
    const da=Math.atan2(Math.sin((end.heading??local.heading)-local.heading),Math.cos((end.heading??local.heading)-local.heading));
    m.rotation.y=local.heading+da*emerge-Math.PI/2;m.visible=Math.hypot(me.x-car.x,me.y-car.y)<55;
    m.userData.anim.update(dt,{speed:0,heading:local.heading+da*emerge,grounded:true,vz:0,carAction:pose||{seat:1,bend:0,reach:0,pull:0,step:0}});
    if(stand&&emerge>.72&&pose?.seat<.10){m.updateMatrixWorld(true);m.userData.anim.plant?.(dt,(x,z)=>walkGroundAt(x,-z),{moving:0});}
  }
  let storyPassenger=null;
  function drawStoryPassenger(dt){
    const who=storyLayer?.companion||(storyPassenger?.visible&&(driving||coast)?'nico':null);
    if(!who||!car.placed||(!driving&&!boarding&&!coast)||api.failureActive?.()) {if(storyPassenger)storyPassenger.visible=false;return;}
    if(!storyPassenger||(!storyPassenger.userData.pedRig?.skinned&&humanoidReady())){
      if(storyPassenger){root.remove(storyPassenger);storyPassenger.traverse(o=>o.skeleton?.dispose());}
      storyPassenger=pedModel(3,who);storyPassenger.name='story-passenger-'+who;storyPassenger.userData.anim?.setCharacterId?.(who);root.add(storyPassenger);
    }
    const eye=carBody.userData.eye||[.37,1.3,.2],p=vehiclePoint(car,-eye[0],eye[2]);
    storyPassenger.position.copy(V3(p.x,p.y,car.z+Math.max(.08,eye[1]-1.10)));storyPassenger.rotation.y=car.heading-Math.PI/2;storyPassenger.visible=true;
    storyPassenger.userData.anim?.update(dt,{speed:0,heading:car.heading,grounded:true,vz:0,carAction:{seat:1,bend:0,reach:0,pull:0,step:0}});
  }
  function occupantLanding(stand) {
    // Keep the animated character on a valid open patch separate from the player.
    for(const f of [-1.8,1.8,-2.6,2.6]){
      const q=safeOutside(vehiclePoint(car,stand.side*(carDims.width*.5+1.15),stand.forward+f));
      if(!q||Math.hypot(q.x-stand.p.x,q.y-stand.p.y)<1.25||traffic.peds.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<.8))continue;
      return {...q,heading:car.heading-stand.side*Math.PI/2};
    }
    return null;
  }
  function releaseOccupant(landing) {
    if(!occupant)return;
    const {model,look,source}=occupant;occupant=null;delete car.occupantLook;
    const e=source.e, p={id:'ped'+traffic.nextId++,e,s:source.s||0,side:(e?.half||3)+2.2,state:'walk',flee:0,look,...landing};
    if(e)traffic.person(p);else Object.assign(p,{pace:1.3,speed:1.3,act:null,wary:0,motion:0});
    p.persona='commuter';p.fromVehicle=source.id;
    // Reuse the same rendered person, then let the existing fall/recovery system take over.
    pedPool.set(p.id,model);traffic.peds.push(p);traffic.knock(p,car.x,car.y,3);
    police.crime('assault',p.x,p.y);
    say([`Connor takes the ${carMesh.userData.name}.`],3);
  }
  function beginBoarding(kind, stand) {
    const {p,seat}=stand;
    const landing=kind==='enter'&&occupant?occupantLanding(stand):null;
    if(kind==='enter'&&occupant&&!landing){entering=null;ow.autoMove=null;toast('There is not enough room beside the car.');return false;}
    boarding={kind,t:0,stand,pose:carActionPose(kind,0),from:{...me},safe:p,occupied:!!landing,landing,preT:0};

    entering=null;ow.autoMove=null;equipMotion=0;me.action=null;me.swimming=false;me.crouchOn=false;
    me.speed=me.vx=me.vy=me.vz=0;me.grounded=true;me.aimZoom=false;
    if(kind==='exit'){driving=false;stopCar();Object.assign(me,{x:seat.x,y:seat.y,z:seat.z,heading:seat.heading});}
    hero.root.visible=true;carBody.userData.setDoor?.(0);return true;
  }
  // Moving exits use the existing door profile, with no remote fallback.
  // The vehicle's real chassis keeps moving throughout the transfer.
  function movingStand(){
    if(['bus','plow'].includes(car.kind)||Math.abs(car.roll||0)>.48||Math.abs(car.pitch||0)>.4||
      Math.abs((car.chassisZ??car.z)-car.z)>.45)return null;
    const stand=carDoorStand();if(!stand)return null;
    if((car.vy||0)*stand.side>1.6)return null;
    const grade=car.z;
    const clear=q=>loaded(q.x,q.y)&&Math.abs(walkGroundAt(q.x,q.y,grade+.6)-grade)<.65&&
      !Water.waterAt(q.x,q.y)&&!characterSolid(q.x,q.y,q.z,{ignoreVehicle:car,includeOccupied:true});
    if(!movingExitClear(stand,clear))return null;
    const f=movingExitEffect(car,stand.side),len=Math.hypot(f.impulse.x,f.impulse.z)||1;
    for(const d of [.18,.40,.65]){
      const x=stand.p.x+f.impulse.x/len*d,y=stand.p.y-f.impulse.z/len*d;
      if(!safeOutside({x,y}))return null;
    }
    return stand;
  }
  function startExit() {
    if(movingExit||me.onTrain)return;
    if(movingExitSpeed(car)>2.5){
      if(!movingStand()){toast('The moving exit is blocked. Slow down or move to a clear spot.');return;}
      movingExit={t:0,pose:{door:0,seat:1,bend:0,reach:0,pull:0,step:0}};
      entering=null;ow.autoMove=null;equipMotion=0;return;
    }
    const stand=carDoorStand();if(!stand){if(exitCar())toast('The door is blocked, so you climb out the other way.');return;}
    beginBoarding('exit',stand);
  }
  function advanceMovingExit(dt){
    const b=movingExit,stand=movingStand();
    if(!stand){movingExit=null;carBody.userData.setDoor?.(0);hero.root.visible=false;toast('Exit blocked. Staying in the car.');return true;}
    b.t=Math.min(MOVING_EXIT_SECONDS,b.t+dt);const progress=b.t/MOVING_EXIT_SECONDS;
    const p=movingExitPose(stand,progress);b.pose=p.pose;
    carBody.userData.setDoor?.(b.pose.door);if(!b.sound&&b.pose.door>.18){b.sound=true;soundCue('door-open',{gain:.85});}
    Object.assign(me,{x:p.x,y:p.y,z:p.z,heading:p.heading,drawZ:p.z,vx:0,vy:0,vz:0,speed:0,grounded:true});
    hero.root.visible=true;
    if(progress<1)return true;
    const at=safeOutside(stand.p);
    if(!at){movingExit=null;carBody.userData.setDoor?.(0);hero.root.visible=false;return true;}
    const effect=movingExitEffect(car,stand.side);
    movingExit=null;driving=false;coast={t:0,door:1};
    Object.assign(me,{x:at.x,y:at.y,z:at.z,drawZ:at.z,heading:stand.p.heading,action:null,grounded:true,vx:0,vy:0,vz:0,swimming:false});
    // Existing articulated tumble, capsule recovery and exactly one health loss.
    if(api.knock?.(car.x,car.y,effect.strength,{...effect.impulse,exit:true})){police.hurt(effect.damage,'fall');soundCue('soft-body-impact',{gain:.55});api.shake?.(.25);}
    ignition=0;car.engine=false;carAudio.horn(false);hornHeld=false;carAudio.stop();
    keys.clear();hero.root.visible=true;return false;
  }
  function advanceCoasting(dt){
    if(!coast)return false;
    const b=coast;b.t+=dt;
    const {impact,tireContacts,trailReset}=playerDrive.advance(car,{...unattendedDrive(b.t,api.world?.().rain),driverless:true,character:me},dt,carSolid,carDims,vehicleGroundAt,loaded);
    if(trailReset)tireFX.breakTrail();tireFX.ingest(tireContacts);
    b.door=Math.max(0,1-b.t*2.6);carBody.userData.setDoor?.(b.door);
    if(impact>2.5)carAudio.crash(impact);
    if(movingExitSpeed(car)<.55&&Math.abs(car.vz||0)<.6&&b.t>.3){
      if(ringo.mode==='riding')ringo.exitCar(car,nav);
      stopCar();
    }
    return true;
  }
  function advanceBoarding(dt) {
    const b=boarding;
    if(b.occupied){
      b.preT=Math.min(OCCUPIED_ACTION_SECONDS,b.preT+dt);
      const phase=occupiedActionPose(b.preT/OCCUPIED_ACTION_SECONDS);b.pose=phase.actor;
      carBody.userData.setDoor?.(phase.door);
      if(!b.soundOpen&&phase.door>.16){b.soundOpen=true;soundCue('door-open',{gain:.85});}
      const safe=safeOutside(b.landing);
      if(!safe){finishOutside(b.safe,b.safe.heading);drawOccupant(0);return true;}
      drawOccupant(dt,b.landing,phase.emerge,phase.driver);
      // The game rig tracks the animated counterpart's shoulder rather than
      // reaching into an empty cabin. Existing IK limits the arm extension.
      const target=occupant.model.position;
      b.pose.handle={x:target.x,y:target.y+1.20-.46*phase.driver.seat,z:target.z};
      const baseFace=b.stand.p.heading,lookFace=Math.atan2(-target.z-me.y,target.x-me.x),lookTurn=Math.atan2(Math.sin(lookFace-baseFace),Math.cos(lookFace-baseFace));
      const face=baseFace+Math.max(-.85,Math.min(.85,lookTurn))*phase.emerge,turn=Math.atan2(Math.sin(face-me.heading),Math.cos(face-me.heading));
      me.heading+=turn*(1-Math.exp(-dt*12));
      const leanBack=vehiclePoint(car,b.stand.side*(carDims.width*.5+.62+.16*phase.emerge),b.stand.forward);
      const settled=safeOutside(leanBack);
      if(settled){const f=1-Math.exp(-dt*10);me.x+=(settled.x-me.x)*f;me.y+=(settled.y-me.y)*f;me.z=walkGroundAt(me.x,me.y,me.z+.6);me.drawZ=me.z;}
      if(b.preT>=OCCUPIED_ACTION_SECONDS){releaseOccupant(b.landing);b.occupied=false;b.stand.p={...b.stand.p,x:me.x,y:me.y,z:me.z};b.reactionLeft=OCCUPIED_REACTION_SECONDS;b.t=.32*CAR_ACTION_SECONDS;}
      return true;
    }
    if(b.reactionLeft>0){
      // Hold the wider two-person shot briefly while the existing fall
      // animation finishes; release into the ordinary seat transfer.
      b.reactionLeft=Math.max(0,b.reactionLeft-dt);
      b.pose={door:1,reach:0,seat:0,bend:0,step:0,pull:0};
      carBody.userData.setDoor?.(1);
      const face=b.stand.p.heading,turn=Math.atan2(Math.sin(face-me.heading),Math.cos(face-me.heading));
      me.heading+=turn*(1-Math.exp(-dt*6));
      return true;
    }
    b.t=Math.min(CAR_ACTION_SECONDS,b.t+dt);
    const progress=b.t/CAR_ACTION_SECONDS,pose=b.pose={...carActionPose(b.kind,progress),boardingKind:b.kind,boardingProgress:Math.min(1,Math.max(0,progress))}, {p,seat}=b.stand;
    carBody.userData.setDoor?.(pose.door);
    if(!b.soundOpen&&pose.door>.16){b.soundOpen=true;soundCue('door-open',{gain:.85});}
    if(b.soundOpen&&!b.soundSeat&&progress>.39){b.soundSeat=true;soundCue('seat',{gain:.65});}
    if(b.soundOpen&&!b.soundClose&&pose.door<.12&&progress>.55){b.soundClose=true;soundCue('door-close',{gain:.85});}
    const profile=carBody.userData.doorProfile;
    if(profile){
      const hx=profile.width*.5-.055,hz=profile.front,dx=.065,dz=profile.rear+.14-hz,a=-1.03*pose.door;
      const handle=vehiclePoint(car,hx+dx*Math.cos(a)+dz*Math.sin(a),hz-dx*Math.sin(a)+dz*Math.cos(a));
      pose.handle={x:handle.x,y:car.z+profile.belt-.11,z:-handle.y};
    }
    { // where the two feet stand: beside the car, then in the footwell
      const side=b.stand.side,out=carDims.width*.5+.62,floor=car.z+.24,legs=carFeet(b.kind,progress);
      pose.feet=legs.map((l,i)=>{const s=vehiclePoint(car,side*out,b.stand.forward+(i?-.11:.12)*side),eye=carBody.userData.eye||[.37,1.3,.2],w=vehiclePoint(car,eye[0]+(i?-.11:.10),eye[2]+.52);
        const g=walkGroundAt(s.x,s.y,p.z+.5),u=l.into;return {x:s.x+(w.x-s.x)*u,y:g+(floor-g)*u+.20*l.arc,z:-(s.y+(w.y-s.y)*u),hold:l.hold};});
    }
    // A small ease to the approach point, then turn and slide down into the
    // real driver's seat. Reverse exactly this path for exiting the car.
    const settle=b.kind==='enter'?ease(progress/.13):1, x=p.x+(b.from.x-p.x)*(1-settle), y=p.y+(b.from.y-p.y)*(1-settle),z=p.z+(b.from.z-p.z)*(1-settle);
    const px=x+(seat.x-x)*pose.seat,py=y+(seat.y-y)*pose.seat,pz=z+(seat.z-z)*pose.seat;
    // Only the scripted seat transfer may enter its own car; every external
    // world/vehicle collider remains active during that transition.
    if(characterSolid(px,py,pz,{ignoreVehicle:car,includeOccupied:true})){finishOutside(b.safe,b.safe.heading);return true;}
    me.x=px;me.y=py;me.z=pz;
    const angle=(a,d,t)=>a+Math.atan2(Math.sin(d-a),Math.cos(d-a))*t;
    me.heading=angle(angle(b.kind==='enter'?b.from.heading:p.heading,p.heading,settle),seat.heading,pose.seat);
    me.drawZ=me.z;me.speed=0;me.vx=me.vy=me.vz=0;hero.root.visible=true;
    if(progress>=1){if(b.kind==='enter'){enterCar();me.x=car.x;me.y=car.y;me.z=rideZ(car)+.3;me.drawZ=null;me.heading=car.heading;}else finishOutside(p,p.heading);}
    return true;
  }
  function cancelInteraction(){
    if(boarding)finishOutside(boarding.safe,boarding.safe.heading);
    else if(driving)exitCar();
    else if(coast){if(ringo.mode==='riding')ringo.exitCar(car,nav);stopCar();}
    entering=null;ow.autoMove=null;equipMotion=0;carBody.userData.setDoor?.(0);
  }
  function fire() {
    if(api.failureActive?.() || boarding || driving || wheelOpen || me.swimming)return;if(storyLayer?.fighting&&arsenal.current!=='unarmed'){toast('This scripted encounter is unarmed.');return;}equipMotion=0;
    if (arsenal.weapon.kind === 'melee') { punch(); return; }
    const pull = pullTrigger(arsenal), w = pull.fired;
    if (!w) { if (pull.result === 'dry') {if(pistol.models.has(arsenal.current))pistol.dry();else pistolSound('dry');} if (arsenal.reloading) toast('Reloading…'); return; }
    if (pistol.models.has(w.id)) { pistol.select(w); pistol.shot(); } else if(w.kind==='projectile')soundCue(w.paint?'paint-pop':'snow-toss',{gain:.7});else if(w.kind==='hitscan')pistolSound('shot');else soundCue('flash-pop',{gain:.6}); // kick, flash and sound only for a shot the game accepted
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const from = new THREE.Vector3(me.x, me.z + 1.4, -me.y).addScaledVector(dir, .6);
    if (pistol.models.has(w.id) && (pistol.model.group.visible || sights>.85)) {
      pistol.model.muzzlePoint.getWorldPosition(from);
      if (sights>.01 || api.firstPerson?.()) {
        const aim = camera.position.clone().addScaledVector(dir,w.range || 40);
        dir.subVectors(aim,from).normalize();
      }
    }
    commotion.push({x: me.x, y: me.y, r: 18, t: 2});
    if (w.kind === 'projectile') {
      const color = w.paint ? PAINT[(paintI++) % PAINT.length] : null;
      const m = new THREE.Mesh(w.paint ? paintGeo : snowGeo, w.paint ? paintMats[color] : snowMat); m.position.copy(from); root.add(m);
      shots.push({m, v: dir.multiplyScalar(w.speed).add(new THREE.Vector3(0, w.paint ? .4 : 2.2, 0)), life: 4, paint: color, type:w.id, last: from.clone()});
    } else if (w.kind === 'hitscan') { // foam dart: instant, hits the first thing along the aim line
      ray.set(from, dir); ray.far = w.range; ray.camera = camera;
      let best = null;
      for (const t of targets) { if (t.down > 0) continue; const c = new THREE.Vector3(t.x, groundAt(t.x, t.y) + 1.2, -t.y), d = ray.ray.distanceToPoint(c), along = c.clone().sub(from).dot(dir); if (d < .5 && along > 0 && along < w.range && (!best || along < best.d)) best = {t, d: along}; }
      const hits = ray.intersectObjects(api.scene.children.filter(o => o !== root && o.visible && o.name !== 'life' && o.name !== 'pistol'), true);
      const wall = hits.find(h => h.object.isMesh && !h.object.isInstancedMesh);
      let person = null; // the nearest pedestrian or officer on the line, at body height
      for (const t of [...traffic.peds.map(p => ({p, kind: 'ped'})), ...police.foot.map(f => ({p: f, kind: 'officer'}))]) {
        if (t.p.state === 'down') continue; const c = new THREE.Vector3(t.p.x, walkGroundAt(t.p.x, t.p.y) + 1.1, -t.p.y), d = ray.ray.distanceToPoint(c), a = c.clone().sub(from).dot(dir);
        if (d < .45 && a > 0 && a < w.range && (!person || a < person.d)) person = {t, d: a};
      }
      if (person && (!wall || person.d < wall.distance) && (!best || person.d < best.d)) { strike(person.t, me.x, me.y, 2); best = null; }
      else if (best && (!wall || best.d < wall.distance)) hitTarget(best.t);
      else if (wall) splat(wall.point, wall.face?.normal ? wall.face.normal.clone().transformDirection(wall.object.matrixWorld) : new THREE.Vector3(0, 1, 0), 0xff8a1a, .12);
      tracer(from, wall ? wall.point : from.clone().addScaledVector(dir, w.range));
    }
    else { // flashbulb: dazzle everything in a cone
      flashT = .12;
      for (const t of targets) { const to = new THREE.Vector3(t.x, groundAt(t.x, t.y) + 1.2, -t.y).sub(from); if (to.length() < w.range && to.normalize().dot(dir) > Math.cos(w.cone)) hitTarget(t); }
      for (const f of police.foot) { const to = new THREE.Vector3(f.x, walkGroundAt(f.x, f.y) + 1.5, -f.y).sub(from); if (f.state !== 'down' && to.length() < w.range && to.normalize().dot(dir) > Math.cos(w.cone)) police.hitOfficer(f, 1, me.x, me.y); }
    }
  }
  function hitTarget(t) { if (t.down > 0) return; t.down = 6; score++;soundCue('target-hit',{gain:.55}); if (targets.every(q => q.down > 0)) toast(`Range cleared! ${score} cardboard pigeons humbled.`); }

  const viewDir = () => { const d = new THREE.Vector3(); camera.getWorldDirection(d); return {x: d.x, y: -d.z}; };
  const world = () => { const v = viewDir(); return {player: {x: driving ? car.x : me.x, y: driving ? car.y : me.y, heading: driving ? car.heading : me.heading, speed: driving ? Math.abs(car.speed) : me.speed,inCar:driving||!!boarding}, nav,hostile:()=>storyLayer?.companionTarget,ground:walkGroundAt,safeGround:(x,y)=>nav.walkable(x,y)&&api.sidewalkAt?.(x,y)!=='vehicle',arcClear:(x,y,z)=>loaded(x,y)&&!colliderHit(x,y,z+.16,.14), viewer: {x: camera.position.x, y: -camera.position.z, dirX: v.x, dirY: v.y}}; };
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), pedBounds=new THREE.Sphere(new THREE.Vector3(),1.65);
  const hidden = (x, y) => !frustum.containsPoint(V3(x, y, groundAt(x, y) + 1)) || Math.hypot(x - me.x, y - me.y) > 120;

  // Place the car on the nearest drivable street to its spot, along the road.
  function testDriveStart(){
    // Leave room in front of the car. Junction vertices can face the wrong
    // cross street when the nearest segment is chosen by distance alone.
    let best=null;
    for(const e of graph.edges)for(let i=1;i<e.pts.length;i++){
      const [x,y]=e.pts[i-1],[u,v]=e.pts[i],len=Math.hypot(u-x,v-y);
      if(len<32||e.half<4)continue;
      const dx=(u-x)/len,dy=(v-y)/len,offset=e.oneway?0:LANE;
      const a=x+dx*10+dy*offset,b=y+dy*10-dx*offset,heading=Math.atan2(dy,dx);
      const d=Math.hypot(a-me.x,b-me.y),score=Math.min(len,130)-.3*d;
      if(d>160||score<=(best?.score??-Infinity)||!loaded(a,b))continue;
      const origin={x:a,y:b,z:vehicleGroundAt(a,b)};
      if(footprint(a,b,heading,carDims,.12).some(([px,py])=>carSolid(px,py,origin)))continue;
      best={x:a,y:b,heading,score};
    }
    return best;
  }
  function placeCar() {
    let best = null;
    for (const e of graph.edges) for (const [x, y] of e.pts) { const d = Math.hypot(x - S.car.x, y - S.car.y); if (!best || d < best.d) best = {d, x, y, e}; }
    if (!best || best.d > 80) return;
    const r = roadAt(best.x, best.y);
    Object.assign(car, {x: best.x + Math.cos((r?.heading || 0) - Math.PI / 2) * LANE, y: best.y + Math.sin((r?.heading || 0) - Math.PI / 2) * LANE, heading: r?.heading || 0, placed: true});
    carMesh.visible = true;
    if(demoPending){
      const start=testDriveStart();
      if(start)Object.assign(car,{x:start.x,y:start.y,heading:start.heading,z:vehicleGroundAt(start.x,start.y)});
      demoPending=false;
      cam.yaw=car.heading-Math.PI/2;
      enterCar();
      toast(carMesh.userData.name+' • Test drive',3500);
    }
  }
  // Cars may leave the traffic graph; driveable terrain and obstacles are
  // independent of AI lane routing. Physical bridges/rails still protect grades.
  const rideZ = o => {
    // A parked vehicle can outlive its streamed terrain tile (fast travel or
    // ordinary long walks). Keep the last measured grade until its own tile
    // is present rather than persisting the unloaded-world fallback height.
    if(!loaded(o.x,o.y)&&Number.isFinite(o.z))return o.z;
    const z=vehicleGroundAt(o.x,o.y,(o.z??groundAt(o.x,o.y))+.6);
    if(Number.isFinite(z))o.z=z;
    return o.z;
  };
  function vehicleCollisionShapes(x,y,z,ignoreVehicle=null,includeOccupied=false,near=16){
    const shapes=[];
    const add=(v,kind,variant,dims,key)=>{
      if(!v||v===ignoreVehicle||Math.abs(v.x-x)>near||Math.abs(v.y-y)>near)return;
      const base=Number.isFinite(v.z)?v.z:vehicleGroundAt(v.x,v.y,groundAt(v.x,v.y)+.6);
      if(!Number.isFinite(base))return;
      const size=dims||bodyDims(kind,variant),shape=vehiclePrism({...v,kind},size,base);
      shape.physicsKey=key;shape.physicsPose={x:v.x,y:v.y,heading:v.heading||0,dims:size};shapes.push(shape);
    };
    if(car.placed&&vehicleContactEnabled({own:true,seated:driving,boarding:!!boarding,ignore:car===ignoreVehicle,includeOccupied}))add(car,car.kind,car.variant,carDims,"own");
    for(const c of traffic.cars){const kind=c.kind||TRAFFIC_MIX[idNum(c.id)%TRAFFIC_MIX.length];add(c,kind,fleetVariant(kind,idNum(c.id)),c.gregJob?gregDriveDims(c.gregJob.compact):null,"traffic:"+c.id);}
    for(const [i,c] of police.cars.entries())add(c.v,c.v.kind||'police',c.v.variant||0,null,"police:"+(c.v.id??i));
    return shapes;
  }
  // Road AI uses the same live vehicle prism to avoid sweeping into a walking
  // player. Street-level cars never block a player on a separated bridge deck.
  function trafficMotionAllowed(c,from){
    // The same live bicycle positions are traffic obstacles. Guard the swept
    // centre through the AI car's normal movement, without changing road grade.
    const bikeKind=c.kind||TRAFFIC_MIX[idNum(c.id)%TRAFFIC_MIX.length],bikeDims=c.gregJob?gregDriveDims(c.gregJob.compact):bodyDims(bikeKind,fleetVariant(bikeKind,idNum(c.id)));
    if(cyclists.actors.some(b=>Math.hypot(b.x-c.x,b.y-c.y)<7&&vehicleContains(c,bikeDims,b.x,b.y,.7)&&!vehicleContains(from,bikeDims,b.x,b.y,.7)))return false;
    if(driving&&!boarding)return true;
    const kind=c.kind||TRAFFIC_MIX[idNum(c.id)%TRAFFIC_MIX.length],dims=c.gregJob?gregDriveDims(c.gregJob.compact):bodyDims(kind,fleetVariant(kind,idNum(c.id)));
    const z=Number.isFinite(c.z)?c.z:vehicleGroundAt(from.x,from.y,groundAt(from.x,from.y)+.6);
    return sweepVehiclePlayer({...from,z,kind},c,dims,me,(x,y,ref)=>vehicleGroundAt(x,y,(ref??z)+.6),hit=>{
      if(api.review||api.failureActive?.()||api.busy?.()||boarding||entering||me.swimming||me.action||Math.abs(c.speed)<3.5)return;
      const dx=c.x-from.x,dy=c.y-from.y,d=Math.hypot(dx,dy);if(d<.001)return;
      const speed=Math.abs(c.speed),impact=vehicleImpactVector({x:dx/d*speed,y:dy/d*speed},me,hit,me);if(!impact)return;
      if(api.knock?.(hit.x,hit.y,Math.min(8,impact.speed*.6),{x:impact.x,y:.8,z:-impact.y})) {police.hurt(Math.min(50,impact.speed*2.1),'car');c.shaken=1.2;api.shake?.(.45);soundCue('land',{gain:.8});}
    });
  }
  const contactEnv={loaded,vehicleGroundAt,railBlocks:Water.railBlocks,waterAt:Water.waterAt,colliderHit};
  const terrainContactEnv={...contactEnv,colliderHit:()=>false};
  const carSolid = (x,y,origin=car)=>{
    const atOrigin=Number.isFinite(origin.z)?origin:{...origin,z:vehicleGroundAt(origin.x,origin.y)};
    const at=vehicleGroundAt(x,y,atOrigin.z+.6);
    const hit=vehicleGroundContact(x,y,atOrigin,contactEnv,at);
    if(hit)return hit;
    if(traffic.cars.some(c=>{
      if(Math.abs(c.x-x)>7||Math.abs(c.y-y)>7||Math.abs((c.z??groundAt(c.x,c.y))-at)>=1.9)return false;
      const kind=c.kind||TRAFFIC_MIX[idNum(c.id)%TRAFFIC_MIX.length],variant=fleetVariant(kind,idNum(c.id));
      return vehicleContains(c,c.gregJob?gregDriveDims(c.gregJob.compact):bodyDims(kind,variant),x,y);
    }))return true;
    // Existing police collision is street-level; don't block the deck above it.
    if(Math.abs(at-groundAt(x,y))<2&&police.solidAt(x,y))return true;
    return false;
  };

  carSolid.surface=(x,y)=>vehicleGroundContact(x,y,car,terrainContactEnv,vehicleGroundAt(x,y,(car.z??groundAt(car.x,car.y))+.6));
  carSolid.hull=(x,y,heading,dims)=>{
    const base=vehicleGroundAt(x,y,(car.z??groundAt(car.x,car.y))+.6);
    if(!Number.isFinite(base))return true;
    const poly=hullRing(x,y,heading,dims,.02),top=base+(dims.height||1.53);
    if(vehicleHullHit(poly,base+.05,top))return true;
    return vehicleCollisionShapes(x,y,base,car,true).some(b=>polygonHitsPrism(poly,base+.05,top,b));
  };
  // --- police, health and cash (police_world.js), junction signals and signs (junctions3d.js)
  const police = createPolice({root, V3, groundAt, walkGroundAt, rideZ, colliderHit, walkBlocked, nav, traffic, graph: () => graph, roadAt, loaded, car, hidden, camera, store, toast, low: LOW, godMode: !!api.review,
    officer: officerModel,
    player: () => ({x: driving ? car.x : me.x, y: driving ? car.y : me.y, speed: driving ? Math.abs(car.vx) : me.speed, driving, heading: driving ? car.heading : me.heading, z:me.z,vx:me.vx,vy:me.vy, crouch: !!me.crouch,
      down: me.action?.kind === 'knockdown' || me.action?.kind === 'getup', handsUp: !driving && keys.has('x')}),
    knockPlayer: (fx, fy, strength, impact) => { if (driving || api.failureActive?.() || api.review) return false; return api.knock?.(fx, fy, Math.min(8, strength),impact); },
    onRammed: impact => { api.shake?.(Math.min(1, impact / 14)); carAudio.crash(impact); input?.rumble('drive', Math.min(1, impact / 10), .5, 250); },
    endChase: (type, fee, settle) => {
      // Capture the real failure location before getting the player out of a car.
      const site = respawnSite(type, {x: me.x, y: me.y}, DATA.facilities);
      const reset = done => {
        settle?.();
        const arrived=()=>{ringo.assist.reset(ringo);ringo.mode='follow';ringo.x=me.x-1;ringo.y=me.y-1;ringoPlaced=false;done?.();};
        if (site && api.respawnAt) { api.respawnAt(site, wakeLines(site,type,fee), arrived); return; }
        api.respawn?.(); arrived();
      };
      if(api.failure?.(type==='outcold'?'flatlined':'cuffed',reset))return true;
      cancelInteraction();reset();return true;
    }});
  // Story loans reuse the same player vehicle holder/entry animation. Find a
  // real free street footprint before changing the current vehicle.
  function assignStoryVehicle(kind,token=null){
    if(driving||boarding||entering||me.swimming||!CLASSES[kind])return false;
    const dims=bodyDims(kind,0);let best=null;
    // Work from loaded public road segments. Test nearest segment fraction as
    // well as midpoints, with full footprint, terrain and door-side clearance.
    // Do not spawn into a building, active traffic, a private road or the player.
    for(const e of graph.edges){
      const tags=e.driveTags||{};
      if(!['residential','tertiary','secondary','unclassified','service','living_street'].includes(e.highway)||e.half<3.2||[tags.access,tags.motor_vehicle,tags.vehicle].some(v=>['private','no','permit','restricted','military','customers'].includes(v))||['driveway','parking_aisle'].includes(tags.service))continue;
      for(let i=1;i<e.pts.length;i++){
        const [x,y]=e.pts[i-1],[u,v]=e.pts[i],len=Math.hypot(u-x,v-y),margin=(dims.len/2+1)/len;
        if(len<dims.len+3||Math.min(Math.hypot(x-me.x,y-me.y),Math.hypot(u-me.x,v-me.y))>len+120)continue;
        const dx=(u-x)/len,dy=(v-y)/len,t=Math.max(margin,Math.min(1-margin,((me.x-x)*dx+(me.y-y)*dy)/len));
        const offset=e.oneway?Math.min(.5,e.half-dims.width/2):Math.min(LANE,e.half-dims.width/2-.3);
        for(const f of [t,.5,.25,.75]){
          if(f<margin||f>1-margin)continue;
          const a=x+dx*len*f+dy*offset,b=y+dy*len*f-dx*offset,d=Math.hypot(a-me.x,b-me.y);
          if(d<4||d>105||!loaded(a,b))continue;
          const heading=Math.atan2(dy,dx),score=d+Math.abs(len*f-len/2)*.04;
          if(best&&score>=best.score)continue;
          const origin={x:a,y:b,z:vehicleGroundAt(a,b)};if(!Number.isFinite(origin.z))continue;
          const hull=hullRing(a,b,heading,dims,.08),top=origin.z+(dims.height||1.53);
          if(footprint(a,b,heading,dims,.16).some(([px,py])=>carSolid(px,py,origin))||vehicleHullHit(hull,origin.z+.05,top)||vehicleCollisionShapes(a,b,origin.z,car,true).some(q=>polygonHitsPrism(hull,origin.z+.05,top,q))||capsuleHitsPrism(me.x,me.y,me.z,vehiclePrism({...origin,heading},dims,origin.z)))continue;
          // Either door must have a real clear walk-up point before placing the loan.
          const room=dims.width/2+1.05;
          if(![-1,1].some(side=>{const px=a-dy*room*side,py=b+dx*room*side;return nav.walkable(px,py)&&Math.abs(walkGroundAt(px,py)-origin.z)<.8;}))continue;
          best={x:a,y:b,z:origin.z,heading,score};
        }
      }
    }
    if(!best)return false;
    archiveOwnedRide();stopCar();pendingCar=null;carColor=kind==='pickup'?0x79c7d0:kind==='van'?0xf3f0e9:kind==='plow'?0xd9641a:0x5e6872;
    setCarBody(kind,carColor,0);Object.assign(car,createVehicle(kind,best.x,best.y,best.heading),{z:best.z,storyToken:token,placed:true,engine:false,lights:false,signal:0,fuelLitres:initialFuel(kind,'assigned:'+best.x+':'+best.y,.65,.98),fuelEmptyNotified:false});carMesh.visible=true;wreckSaid=false;return true;
  }
  // Locate the *current* authored destination on a legal loaded public road.
  // Reuse the same footprint, hull, ground, vehicle and pedestrian checks as
  // ordinary story loans. Never mutate the holder during a failed search.
  function missionLanding(offer){
    if(!driving||!car.placed||movingExit||coast||boarding||occupant||!offer)return null;
    if(storyLayer.story.mission?.id!==offer.mission||storyLayer.story.state.step!==offer.step||storyLayer.story.stage?.transit!==true||storyLayer.story.state.failed||police.wanted.stars)return null;
    return findVehicleLanding(offer,12,[]);
  }
  function canMapVehicleTravel(){return !!(driving&&car.placed&&!movingExit&&!coast&&!boarding&&!entering&&!occupant&&Math.abs(car.pitch||0)<.6&&Math.abs(car.roll||0)<.7&&Math.abs(car.vz||0)<2);}
  function mapVehicleLanding(x,y,avoid=[]){return canMapVehicleTravel()?findVehicleLanding({x,y,heading:car.heading},70,avoid):null;}
  function findVehicleLanding(offer,radius,avoid){
    refreshRoads();let best=null;
    const dims=carDims;
    for(const e of graph.edges){
      const tags=e.driveTags||{};
      if(!['residential','primary','secondary','tertiary','unclassified','living_street','service'].includes(e.highway)||e.half<dims.width/2+.5||[tags.access,tags.motor_vehicle,tags.vehicle].some(v=>['private','no','permit','restricted','military','customers','destination'].includes(v))||['driveway','parking_aisle'].includes(tags.service)||tags.bridge&&tags.bridge!=='no'||tags.tunnel&&tags.tunnel!=='no'||Number(tags.layer)||tags.indoor==='yes')continue;
      for(let i=1;i<e.pts.length;i++){
        const [x,y]=e.pts[i-1],[u,v]=e.pts[i],len=Math.hypot(u-x,v-y),margin=dims.len/2+.35;
        if(len<margin*2||Math.min(Math.hypot(x-offer.x,y-offer.y),Math.hypot(u-offer.x,v-offer.y))>len+radius+3)continue;
        const dx=(u-x)/len,dy=(v-y)/len,along=Math.max(margin,Math.min(len-margin,(offer.x-x)*dx+(offer.y-y)*dy)),heading=Math.atan2(dy,dx);
        const offset=e.oneway?0:Math.min(LANE,e.half-dims.width/2-.25);
        for(const shift of (radius>12?[0,-3,3,-6,6,-9,9,-15,15,-24,24,-33,33,-45,45,-60,60]:[0,-3,3,-6,6,-9,9])){
          const k=along+shift;if(k<margin||k>len-margin)continue;
          const a=x+dx*k+dy*offset,b=y+dy*k-dx*offset,d=Math.hypot(a-offer.x,b-offer.y);
          if(d>radius||!loaded(a,b)||api.contains?.(a,b)===false||Water.waterAt(a,b)||avoid.some(q=>Math.hypot(a-q.x,b-q.y)<q.r))continue;
          const score=d+Math.abs(Math.atan2(Math.sin(heading-offer.heading),Math.cos(heading-offer.heading)))*.3;
          if(best&&score>=best.score)continue;
          const z=vehicleGroundAt(a,b);if(!Number.isFinite(z))continue;
          const p={x:a,y:b,z,heading},hull=hullRing(a,b,heading,dims,.08),top=z+(dims.height||1.53);
          if(footprint(a,b,heading,dims,.12).some(([px,py])=>!loaded(px,py)||api.contains?.(px,py)===false||api.sidewalkAt?.(px,py)!=='vehicle'||Water.waterAt(px,py)||Math.abs(vehicleGroundAt(px,py,z+.6)-z)>.55||carSolid(px,py,p))||vehicleHullHit(hull,z+.05,top)||vehicleCollisionShapes(a,b,z,car,true).some(q=>polygonHitsPrism(hull,z+.05,top,q)))continue;
          if(traffic.peds.some(q=>vehicleContains(p,dims,q.x,q.y,.65))||cyclists.actors.some(q=>vehicleContains(p,dims,q.x,q.y,.65)))continue;
          // At least one real door-side open walk point on the same grade.
          const room=dims.width/2+1.05;if(![-1,1].some(side=>{const px=a-dy*room*side,py=b+dx*room*side;return nav.walkable(px,py)&&Math.abs(walkGroundAt(px,py)-z)<.8;}))continue;
          best={...p,score};
        }
      }
    }
    return best;
  }
  function commitMissionLanding(p,offer){
    if(!p||!driving||movingExit||coast||boarding||occupant||storyLayer.story.mission?.id!==offer.mission||storyLayer.story.state.step!==offer.step||storyLayer.story.state.failed)return false;
    return commitMapLanding(p);
  }
  function commitMapLanding(p){
    if(!p||!driving||movingExit||coast||boarding||occupant)return false;
    // Same vehicle object/body, seats, fuel, title, cargo and story token.
    tireFX.breakTrail();Object.assign(car,p,{speed:0,vx:0,vy:0,vz:0,r:0,steer:0,pitch:0,roll:0,pv:0,rv:0});delete car.score;
    playerDrive.reset(car,p.z);
    Object.assign(me,{x:car.x,y:car.y,z:(car.chassisZ??car.z)+.3,heading:car.heading,vx:0,vy:0,vz:0,speed:0,grounded:true,drawZ:null});
    if(ringo.mode==='riding'){ringo.x=car.x;ringo.y=car.y;}
    cam.yaw=car.heading-Math.PI/2;roadsT=0;return true;
  }
  // Do not credit a checkpoint or paid delivery merely because the player
  // fast-travelled. Generic map trips arrive on a nearby approach, while the
  // explicitly authored mission transit path remains the only direct skip.
  function mapTravelAvoid(){
    const points=[], add=(q,r)=>{if(Array.isArray(q))q={x:q[0],y:q[1]};if(Number.isFinite(q?.x)&&Number.isFinite(q?.y))points.push({x:q.x,y:q.y,r});};
    if(storyLayer.enabled&&storyLayer.story.stage&&!storyLayer.story.state.failed){const q=storyLayer.story.stage;add(storyLayer.story.target,q.type==='drive'?26:12);}
    if(sideLayer.core.mission&&sideLayer.core.step?.type==='walk')add(sideLayer.core.step.at,12);
    if(job)add(job.offer.to,12);
    return points;
  }
  function resumeMapObjective(){
    if(storyLayer.enabled&&storyLayer.story.stage&&!storyLayer.story.state.failed)storyLayer.route();
    else if(sideLayer.core.mission&&sideLayer.core.step?.at)gps?.navigate?.(sideLayer.core.step.at,sideLayer.core.mission.title);
    else if(job)gps?.navigate?.([job.offer.to.x,job.offer.to.y],job.offer.to.address);
  }
  function missionTravelOffer(){
    if(api.review||api.demoCar||api.failureActive?.()||api.busy?.()||api.playing?.()===false||!driving||movingExit||coast||boarding||entering||occupant||!car.placed||!(car.fuelLitres>0)||!car.engine||police.wanted.stars||storyLayer.phoneOpen||gps?.opened||shopOpen||!menu.hidden||wheelOpen||sideLayer.core.state.active||job||me.action||me.swimming||Math.abs(car.pitch||0)>.25||Math.abs(car.roll||0)>.3)return null;
    return storyLayer.transitOffer?.()||null;
  }
  function requestMissionTravel(){
    const offer=missionTravelOffer();if(!offer)return false;
    if(chassisSpeed(car)>.45){toast('Stop safely before fast travelling.');return true;}
    if(!loaded(car.x,car.y)||api.sidewalkAt?.(car.x,car.y)!=='vehicle'){toast('Stop on a clear paved road before fast travelling.');return true;}
    return !!api.storyTransit?.(offer);
  }
  const sideSafeWalk=(x,y)=>loaded(x,y)&&nav.walkable(x,y)&&api.sidewalkAt?.(x,y)!=='vehicle';
  const sideLayer=createSideMissions({root,store,gps,say,toast,loaded,groundAt:walkGroundAt,makeActor:pedModel,
    safeWalk:sideSafeWalk,resolveWalk:(x,y)=>{if(sideSafeWalk(x,y))return{x,y};for(let r=.5;r<=3;r+=.5)for(let j=0;j<12;j++){const a=x+Math.cos(j*Math.PI/6)*r,b=y+Math.sin(j*Math.PI/6)*r;if(sideSafeWalk(a,b))return{x:a,y:b};}return null;},
    player:()=>({ready:me.ready,x:me.x,y:me.y,z:me.z,heading:me.heading,view:viewDir(),driving,busy:!!(boarding||entering||me.action||me.swimming)}),
    faceWork:t=>{if(Math.hypot(me.x-t.x,me.y-t.y)>.1)me.heading=Math.atan2(t.y-me.y,t.x-me.x);me.speed=0;me.vx=me.vy=0;keys.clear();},
    isAllowed:()=>api.playing?.()!==false&&!api.review&&!api.demoCar&&!api.storyPreview&&!(storyLayer?.enabled&&storyLayer.story.stage)&&!job&&!api.failureActive?.()&&!api.busy?.()&&police.wanted.stars===0,
    claimReward:(id,n)=>police.claimReward?.(id,n)||{ok:false}});
  // Optional exploration retains its own save IDs and never touches Story cash.
  const nearRecoveryCar=()=>car.placed&&Math.abs(car.speed)<.3&&(driving||Math.hypot(me.x-car.x,me.y-car.y)<6)&&!boarding&&!entering;
  const explorer=createExplorer({root,store,loaded,walkable:(x,y)=>nav.walkable(x,y)&&!characterSolid(x,y,walkGroundAt(x,y)),surface:(x,y)=>api.sidewalkAt?.(x,y),ground:walkGroundAt,
    enabled:()=>api.playing?.()!==false&&!api.review&&!api.demoCar&&!api.storyPreview&&!(storyLayer?.enabled&&storyLayer.story.state.active)&&!sideLayer.core.mission&&!job&&!api.failureActive?.(),
    player:()=>({ready:me.ready,x:driving?car.x:me.x,y:driving?car.y:me.y,z:driving?car.z:me.z,driving,busy:!!(boarding||entering||me.action||me.swimming)}),
    sound:()=>soundCue('pickup',{gain:.7}),toast,capture:()=>captureExplorerPhoto(api.renderer?.domElement),
    paintUnlock:id=>personalProgression.paintUnlock(id),
    canUseGear:kind=>kind==='health'?police.health>0&&police.health<100:kind==='armor'?police.armor<100:nearRecoveryCar()&&(kind==='repair'?car.health>0&&car.health<100:kind==='fuel'&&car.fuelLitres<fuelCapacity(car.kind)-.1),
    useGear:kind=>{if(kind==='health')police.health+=25;else if(kind==='armor')police.armor+=25;else if(kind==='repair')car.health=Math.min(100,car.health+30);else if(kind==='fuel'){car.fuelLitres=Math.min(fuelCapacity(car.kind),car.fuelLitres+15);car.fuelEmptyNotified=false;}api.saveNow?.();}});
  // Personal services share the existing parked vehicle, physics and persistent
  // wallet. No new vehicle holder, company ledger, shop business claim or fuel fees.
  function refreshVitals(){const vh=police.hud();if(vh!==vitals._html){vitals.innerHTML=vh;vitals._html=vh;}}
  // Closed-world fictional dispatch. Reuse the existing service traffic and
  // rendering pools; only one incident is active and no real numbers/routes exist.
  const emergency=new EmergencyCalls(),flameGroup=new THREE.Group();root.add(flameGroup);
  // Original procedural soft sprites, two bounded batches instead of
  // opaque fire cones. This is game art, not a physical fire simulation.
  function emergencyPuffs(count,size,stops,smoke=false){
    const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
    for(const [at,color] of stops)g.addColorStop(at,color);ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    const pos=new Float32Array(count*3),geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const mat=new THREE.PointsMaterial({map:tex,size,transparent:true,depthWrite:false,opacity:1,blending:smoke?THREE.NormalBlending:THREE.AdditiveBlending});
    const mesh=new THREE.Points(geo,mat);mesh.frustumCulled=false;flameGroup.add(mesh);return {pos,geo,mat,count};
  }
  const flames=emergencyPuffs(LOW?22:38,.48,[[0,'rgba(255,248,191,1)'],[.29,'rgba(255,176,44,.98)'],[.62,'rgba(255,58,11,.58)'],[1,'rgba(197,17,4,0)']]);
  const smoke=emergencyPuffs(LOW?15:26,.88,[[0,'rgba(85,82,83,.55)'],[.45,'rgba(77,76,79,.32)'],[1,'rgba(58,58,62,0)']],true);
  const sprayGeo=new THREE.BufferGeometry(),sprayPositions=new Float32Array(42*3);
  sprayGeo.setAttribute('position',new THREE.BufferAttribute(sprayPositions,3));
  const dropletCanvas=document.createElement('canvas');dropletCanvas.width=dropletCanvas.height=32;const dropCtx=dropletCanvas.getContext('2d'),drop=dropCtx.createRadialGradient(16,16,0,16,16,16);drop.addColorStop(0,'rgba(245,253,255,1)');drop.addColorStop(.5,'rgba(190,229,255,.82)');drop.addColorStop(1,'rgba(149,203,255,0)');dropCtx.fillStyle=drop;dropCtx.fillRect(0,0,32,32);
  const dropMap=new THREE.CanvasTexture(dropletCanvas);dropMap.colorSpace=THREE.SRGBColorSpace;
  const sprayMesh=new THREE.Points(sprayGeo,new THREE.PointsMaterial({map:dropMap,color:0xc1e6ff,size:.14,transparent:true,opacity:.8,depthWrite:false}));root.add(sprayMesh);sprayMesh.name='fictional-fire-water';sprayMesh.frustumCulled=false;
  flameGroup.visible=sprayMesh.visible=false;let splashT=0,touchSpray=false,keySpray=false;
  addEventListener('keydown',e=>{if(e.key.toLowerCase()==='y'&&driving&&car.service==='fire'&&!storyLayer.phoneOpen&&!gps?.opened&&!api.busy?.()&&!e.target?.matches?.('input,textarea,select,[contenteditable=true]')){e.preventDefault();keySpray=true;}});
  addEventListener('keyup',e=>{if(e.key.toLowerCase()==='y')keySpray=false;});addEventListener('blur',()=>{touchSpray=keySpray=false;});
  const sprayButton=document.createElement('button');sprayButton.type='button';sprayButton.textContent='Spray water';sprayButton.setAttribute('aria-label','Spray water');sprayButton.hidden=true;sprayButton.style.cssText='position:fixed;right:20px;bottom:128px;z-index:8;padding:13px;border-radius:14px;border:1px solid #b1e3fc;background:#244354ee;color:white;font:600 14px system-ui;touch-action:none';document.body.appendChild(sprayButton);
  sprayButton.addEventListener('pointerdown',e=>{sprayButton.setPointerCapture?.(e.pointerId);touchSpray=true;});for(const ev of ['pointerup','pointercancel','lostpointercapture'])sprayButton.addEventListener(ev,()=>touchSpray=false);
  function callEmergency(role){if(!me.ready||api.review||api.storyPreview||api.demoCar||!loaded(me.x,me.y)){toast('Emergency services are available outdoors in free roam.');return false;}
    const ok=emergency.call(role,driving?car:me);toast(ok?'In-game dispatch: request received.':'An in-game response is already pending.');return ok;}
  function emergencyVisuals(dt,now){
    const a=emergency.active,unit=a&&traffic.cars.find(c=>c.id===a.unit),onScene=a?.state==='on scene';flameGroup.visible=a?.role==='fire'&&loaded(a.x,a.y);
    if(flameGroup.visible){flameGroup.position.copy(V3(a.x,a.y,walkGroundAt(a.x,a.y)));const k=Math.max(.05,a.remaining/9);
      for(const [batch,isSmoke] of [[flames,false],[smoke,true]]){batch.mat.opacity=k;
        for(let i=0;i<batch.count;i++){const t=(i/batch.count+now*(isSmoke?.18:.65))%1,j=i*3,ang=i*2.399;
          batch.pos[j]=(Math.cos(ang)*(.28+t*(isSmoke?.55:.16))+(isSmoke?t*.5:0))*k;
          batch.pos[j+1]=.12+t*(isSmoke?3.5:1.5)*k;
          batch.pos[j+2]=Math.sin(ang)*(.28+t*(isSmoke?.55:.16))*k;
        }batch.geo.attributes.position.needsUpdate=true;}}
    const fireDrive=driving&&car.service==='fire'&&!boarding;const modal=storyLayer.phoneOpen||gps?.opened||shopOpen||api.busy?.()||!menu.hidden;
    sprayButton.hidden=!(fireDrive&&!modal);if(!fireDrive||modal){touchSpray=keySpray=false;}
    const playerSpray=fireDrive&&!modal&&(keySpray||touchSpray||!!rawPad()?.buttons[2]?.pressed);const aiSpray=unit&&onScene&&a.role==='fire';
    sprayMesh.visible=!!(playerSpray||aiSpray);splashT=Math.max(0,splashT-dt);
    if(!sprayMesh.visible)return;
    const source=playerSpray?car:unit,angle=playerSpray?car.heading:Math.atan2(a.y-unit.y,a.x-unit.x),dx=Math.cos(angle),dy=Math.sin(angle),z=vehicleGroundAt(source.x,source.y)+2.85; // visual particle source above the fictional roof mesh
    for(let i=0;i<42;i++){const t=((i/42+now*.6)%1),side=Math.sin(i*2.4)*t*.7,j=i*3;const r=1.6+t*7;sprayPositions[j]=source.x+dx*r-dy*side;sprayPositions[j+1]=z+.7*Math.sin(t*Math.PI)-t*1.5;sprayPositions[j+2]=-(source.y+dy*r+dx*side);}
    sprayGeo.attributes.position.needsUpdate=true;
    if(playerSpray&&splashT===0){splashT=.7;for(const p of sprayContacts(car,traffic.peds,(x,y)=>[.25,.5,.75,1].some(t=>{const a=car.x+(x-car.x)*t,b=car.y+(y-car.y)*t;return colliderHit(a,b,walkGroundAt(a,b)+.5);})))traffic.knock(p,car.x,car.y,1.5);
      if(a?.role==='fire'&&Math.hypot(a.x-car.x,a.y-car.y)<9)a.remaining=Math.max(0,a.remaining-.6);}
  }
  function garageCurrent(){return {...car,color:carColor};}
  // Preserve a purchased ride before a loaner or story vehicle replaces the
  // single live holder. An unregistered temporary ride never becomes a slot.
  function archiveOwnedRide(){
    garage=garageWithCurrent(garage,car.placed?garageCurrent():pendingCar);
    car.garageId=null;car.storyToken=null;
  }
  function garageParking(v){
    if(api.sidewalkAt&&api.sidewalkAt(car.x,car.y)!=='vehicle')return null;
    const road=roadAt(car.x,car.y,car.z)?.r;
    if(road&&(road.bridge||road.tunnel||['motorway','motorway_link','trunk','trunk_link','primary','primary_link'].includes(road.highway)))return null;
    const origin={x:car.x,y:car.y,z:vehicleGroundAt(car.x,car.y,car.z+.6)};
    if(!Number.isFinite(origin.z)||Math.abs(origin.z-car.z)>.65)return null;
    const dims=bodyDims(v.kind,v.variant),heading=car.heading;
    if(!Number.isFinite(heading))return null;
    const poly=hullRing(origin.x,origin.y,heading,dims),top=origin.z+(dims.height||1.53);
    if(footprint(origin.x,origin.y,heading,dims,.1).some(([x,y])=>{
      const z=vehicleGroundAt(x,y,origin.z+.6);
      return !Number.isFinite(z)||Math.abs(origin.z-z)>.65||!!vehicleGroundContact(x,y,origin,contactEnv,z);
    })||vehicleHullHit(poly,origin.z+.05,top)||vehicleCollisionShapes(origin.x,origin.y,origin.z,car,true).some(b=>polygonHitsPrism(poly,origin.z+.05,top,b))||
      capsuleHitsPrism(me.x,me.y,me.z,vehiclePrism({...origin,heading},dims,origin.z)))return null;
    return {...origin,heading};
  }
  function garageAction(action,id){
    if(Number.isInteger(car.occupantLook)){toast('This vehicle still has its driver.');return false;}
    const current=garageCurrent(),plan=garagePlan(garage,current,action,id,key=>police.hasPersonal(key));
    if(!plan){toast('That ride or title is unavailable.');return false;}
    // The same safe loaded parking space must fit the replacement vehicle
    // and its full hull; never create another scene holder or move the player.
    const park=garageParking(plan.vehicle);
    if(!park){toast('Park off busy roads on level, open ground and stand clear of the car.');return false;}
    if(plan.title){
      const receipt=police.unlockPersonal(plan.title,plan.price);
      if(!receipt.ok){toast(receipt.reason==='cash'?'Not enough personal cash.':'Could not save the vehicle title.');return false;}
    }
    const oldGarage=garage,oldCar={...car,garageId:car.garageId??null},oldColor=carColor,oldWreck=wreckSaid;
    try{
      garage=plan.garage;
      if(plan.register)car.garageId=plan.id;
      else{
        stopCar();pendingCar=null;
        carColor=plan.vehicle.color;setCarBody(plan.vehicle.kind,carColor,plan.vehicle.variant);
        Object.assign(car,createVehicle(plan.vehicle.kind,park.x,park.y,park.heading),park,plan.vehicle,{garageId:plan.id,placed:true,engine:false,lights:false,signal:0,fuelEmptyNotified:false});
        carMesh.visible=true;wreckSaid=false;
      }
      if(api.saveNow?.()!==true)throw Error('garage save failed');
    }catch{
      garage=oldGarage;carColor=oldColor;
      if(!plan.register)setCarBody(oldCar.kind,oldColor,oldCar.variant);
      Object.assign(car,oldCar);wreckSaid=oldWreck;
      // An acquired title remains an idempotent receipt. If the current
      // save failed, retry with no further charge instead of awarding a copy.
      toast(plan.title?'Title saved. Retry to finish with no additional charge.':'Could not save the exchange. Your previous ride is unchanged.');
      return false;
    }
    uiSound('purchase');toast(plan.register?'Current ride registered.':garageLabel(plan.vehicle)+' retrieved.');return true;
  }
  const wardrobeAvailable=()=>!api.review&&!api.demoCar&&!api.storyPreview;
  function restoreWardrobe(){
    if(!wardrobeAvailable())return false;
    const rig=hero.rig,p=wardrobeById(police.wardrobe);
    try{return !!p&&typeof rig?.setWardrobeColors==='function'&&rig.setWardrobeColors(p)===true;}catch{return false;}
  }
  function wardrobeReason(){
    if(!wardrobeAvailable())return 'Wardrobe is available in ordinary free roam.';
    if(api.wardrobeReady?.()===false)return 'Character materials are still preparing. Try again shortly.';
    if(typeof hero.rig?.setWardrobeColors!=='function'||typeof hero.rig?.wardrobeColors!=='function')return 'This imported character keeps its baked clothing materials. Purchases are disabled.';
    if(!me.ready||driving||boarding||entering||me.swimming||me.action||Math.abs(me.speed||0)>.2||api.busy?.()||api.failureActive?.()||storyLayer?.working||storyLayer?.enabled&&storyLayer.story.state.active||sideLayer?.core?.mission||job||police.wanted.stars>0)return 'Stand safely on foot between activities to change clothes.';
    return '';
  }
  function wardrobeAction(id){
    const reason=wardrobeReason(),p=wardrobeById(id),rig=hero.rig;
    if(reason){toast(reason);return false;}
    if(!p||police.wardrobe===id)return false;
    const prior=rig.wardrobeColors();
    // Only charge after the actual visible materials accept a distinct colorway.
    let applied=false;try{applied=!!prior&&!wardrobeColorsMatch(prior,p)&&rig.setWardrobeColors(p)&&wardrobeColorsMatch(rig.wardrobeColors(),p);}catch{}
    if(!applied){
      if(prior)try{rig.setWardrobeColors(prior);}catch{}toast('That colorway cannot be applied to this character. No cash spent.');return false;
    }
    const result=police.chooseWardrobe(id);
    if(!result.ok){rig.setWardrobeColors(prior);toast(result.reason==='cash'?'Not enough personal cash.':'Could not save the outfit. No cash spent.');return false;}
    uiSound('purchase');toast(p.name+' selected.');return true;
  }
  function personalContext(){
    return {enabled:!api.review&&!api.demoCar&&!api.storyPreview,
      blocked:!!(api.busy?.()||api.failureActive?.()||storyLayer?.working||storyLayer?.enabled&&storyLayer.story.state.active||!!sideLayer?.core?.mission||!!job||police.wanted.stars>0),
      placed:car.placed,driving,busy:!!(Number.isInteger(car.occupantLook)||boarding||entering||coast||me.swimming||me.action),speed:chassisSpeed(car),
      loaded:!!(car.placed&&loaded(car.x,car.y)),distance:Math.hypot(car.x-me.x,car.y-me.y),heightDelta:car.z-me.z,
      cash:police.cash,health:car.health,kind:car.kind,color:carColor,name:carMesh.userData.name,hasPersonal:id=>police.hasPersonal(id)};
  }
  const personalProgression={
    restoreWardrobe,
    wardrobeInfo:()=>({active:police.wardrobe,colors:hero.rig?.wardrobeColors?.()||null,reason:wardrobeReason()}),
    renderWardrobe:()=>{refreshVitals();return renderWardrobe({active:police.wardrobe,cash:police.cash,hasPersonal:id=>police.hasPersonal(id),reason:wardrobeReason()});},
    render:()=>{refreshVitals();const c=personalContext(),blocked=!!serviceReason(c);return renderPersonalGarage(c,renderGarageCollection(garage,{current:garageCurrent(),cash:police.cash,hasTitle:key=>police.hasPersonal(key),canPark:v=>!blocked&&!!garageParking(v)},blocked));},
    parkingReady:v=>!serviceReason(personalContext())&&!!garageParking(v||garageCurrent()),
    paintUnlock:id=>PALETTES.some(p=>p.id===id)?police.unlockPersonal('paint:'+id,0):{ok:false},
    act(name,arg){
      if(name==='personal-wardrobe-wear')return wardrobeAction(arg);
      const c=personalContext(),reason=serviceReason(c);if(reason){toast(reason);return false;}
      if(name.startsWith('personal-garage-'))return garageAction(name.slice('personal-garage-'.length),arg);
      if(name==='personal-paint'){
        const p=PALETTES.find(p=>p.id===arg);if(!p||!canPaintKind(c.kind)||c.color===p.color)return false;
        const r=police.unlockPersonal('paint:'+p.id,p.price);
        if(!r.ok){toast(r.reason==='cash'?'Not enough personal cash.':'Could not save palette unlock.');return false;}
        // The material factory preserves the existing finish, texture and LOD.
        // Never mutate a shared traffic material or rebuild a physical body.
        const inner=new THREE.Color(p.color).multiplyScalar(.47);
        carBody.traverse(o=>{
          if(!o.isMesh)return;
          if(o.material?.userData?.kitPaint)o.material=o.material.userData.kitPaint(p.color);
          else if(o.userData?.doorInnerPaint)o.material.color.copy(inner);
        });
        carColor=p.color;api.saveNow?.();uiSound('purchase');toast(p.name+' applied.');return true;
      }
      if(name==='personal-repair'&&['patch','full'].includes(arg)){
        const q=repairQuote(car.health,arg);if(!q)return false;
        if(!police.spendPersonal(q.price)){toast('Repair unavailable: check personal cash and browser storage.');return false;}
        const old=car.health;car.health=q.health;wreckSaid=false;
        // Commit payment first so an interrupted save cannot grant repeat free repairs.
        if(api.saveNow?.()===false&&police.refundPersonal(q.price)){
          car.health=old;toast('Could not save repair; payment refunded.');return false;
        }
        uiSound('purchase');toast('Vehicle repaired to '+Math.round(car.health)+'%.');return true;
      }
      return false;
    }
  };
  // A saved seated player and its car must be restored as a single action.
  // Restoring only a parked hull at the saved player's exact XY traps the
  // capsule inside it. If the player moves away while streaming, revoke the
  // automatic seating intent and restore the vehicle as parked later.
  function restorePendingVehicle(){
    const pc=pendingCar;
    if(!pc||driving||boarding||entering)return false;
    const d=Math.hypot(me.x-pc.x,me.y-pc.y);
    if(pc.resumeDriving&&d>1.25)pc.resumeDriving=false;
    if(!loaded(pc.x,pc.y))return false;
    const origin={x:pc.x,y:pc.y,z:vehicleGroundAt(pc.x,pc.y,Number.isFinite(pc.z)?pc.z+.6:undefined)};
    if(!Number.isFinite(origin.z))return false;
    const kind=CLASSES[pc.kind]?pc.kind:car.kind,variant=pc.variant??0;
    const dims=bodyDims(kind,variant),heading=Number.isFinite(pc.heading)?pc.heading:0;
    const poly=hullRing(pc.x,pc.y,heading,dims),top=origin.z+(dims.height||1.53);
    if(footprint(pc.x,pc.y,heading,dims).some(([x,y])=>vehicleGroundContact(x,y,origin,contactEnv))||
       vehicleHullHit(poly,origin.z+.05,top)||
       vehicleCollisionShapes(pc.x,pc.y,origin.z,car,true).some(b=>polygonHitsPrism(poly,origin.z+.05,top,b)))return false;
    const resume=!Number.isInteger(pc.occupantLook)&&!!pc.resumeDriving&&d<=1.25&&Math.abs(me.z-origin.z)<1.5&&!me.swimming&&!me.action;
    // Ordinary parked saves must not spawn a solid car into a nearby player.
    if(!resume&&capsuleHitsPrism(me.x,me.y,me.z,vehiclePrism({...pc,heading},dims,origin.z)))return false;
    pendingCar=null;
    if(kind!==car.kind||variant!==car.variant||(pc.color??carColor)!==carColor||(pc.service||null)!==(car.service||null)){
      carColor=pc.color??carColor;setCarBody(kind,carColor,variant,pc.service);
    }
    Object.assign(car,{x:pc.x,y:pc.y,z:origin.z,heading,garageId:pc.garageId??null,storyToken:pc.storyToken??null,health:pc.health??100,vx:0,vy:0,vz:0,r:0,speed:0,steer:0,pitch:0,roll:0,engine:false,placed:true,fuelLitres:normalizedFuel(kind,pc.fuelLitres,'saved:'+pc.x+':'+pc.y),fuelEmptyNotified:false});
    carMesh.visible=true;
    if(Number.isInteger(pc.occupantLook)&&pc.occupantLook>=0&&pc.occupantLook<128){
      // Saved occupied vehicles are restored as such, never as an empty seat.
      const e=graph.edges.reduce((best,q)=>!best||Math.hypot(q.from.x-car.x,q.from.y-car.y)<Math.hypot(best.from.x-car.x,best.from.y-car.y)?q:best,null);
      seatOccupant(pc.occupantLook,{id:'saved-driver',e,s:0});
    }
    if(resume){
      enterCar();
      Object.assign(me,{x:car.x,y:car.y,z:car.z+.3,heading:car.heading,vx:0,vy:0,vz:0,speed:0,drawZ:null,grounded:true});
    }
    return true;
  }
  const storyLayer=createStory({root,store,gps,interior:api.storyInterior,personalProgression,explorer,say,toast,keys,loaded,sideMissions:sideLayer,emergencyCall:callEmergency,emergencyStatus:()=>emergency.status(),previewMission:api.storyPreview,groundAt:walkGroundAt,makeActor:pedModel,humanoidReady,assignVehicle:assignStoryVehicle,vehicleLocation:()=>car.placed?{x:car.x,y:car.y}:null,storyWeather:api.storyWeather,storyTime:api.storyTime,storyStart:api.storyStart,saveNow:api.saveNow,claimReward:(id,amount)=>police.claimReward(id,amount),fightWalkable:(x,y)=>nav.walkable(x,y)&&api.sidewalkAt?.(x,y)!=='vehicle',encounterHurt:amount=>police.hurt(amount,'story encounter'),encounterHit:()=>{api.shake?.(.12);thump.thud(.3);},phoneHour:()=>api.world?.().hour,phoneWorld:()=>api.world?.(),socialBlocked:()=>!!(api.review||api.demoCar||api.busy?.()||api.failureActive?.()||!!sideLayer.core.mission||!!job),faceWork:t=>{if(Math.hypot(me.x-t.x,me.y-t.y)>.1)me.heading=Math.atan2(t.y-me.y,t.x-me.x);me.speed=0;me.vx=me.vy=0;},
    resolveWalk:(x,y)=>{
      if(!loaded(x,y))return null;
      const a=nav.nearestWalkable(x,y,5);
      if(a&&api.sidewalkAt?.(a.x,a.y)!=='vehicle')return a;
      for(let r=.5;r<5;r+=.5)for(let j=0;j<16;j++){
        const xx=x+Math.cos(j*Math.PI/8)*r,yy=y+Math.sin(j*Math.PI/8)*r;
        if(nav.walkable(xx,yy)&&api.sidewalkAt?.(xx,yy)!=='vehicle')return{x:xx,y:yy};
      }return null;
    },
    player:()=>({ready:me.ready,x:driving?car.x:me.x,y:driving?car.y:me.y,driving,kind:car.kind,vehicleToken:car.storyToken,heading:me.heading,z:driving?car.z:me.z,speed:driving?chassisSpeed(car):me.speed,health:car.health,busy:!!(boarding||entering||me.action||me.swimming)}),
    canOpen:()=>!gps?.opened&&!api.busy?.()&&!shopOpen&&!boarding&&!entering&&!wheelOpen&&menu.hidden&&!storyLayer?.working&&!sideLayer.working,
    isPlaying:()=>api.playing?.()!==false});
  sideLayer.setOpen(()=>storyLayer.open('side-missions'));
  restoreWardrobe();
  // A source-named decorative sign mount needs actual roadside support.
  // Prefer a curb edge with an unobstructed walking lane, not a centre
  // stripe, parking bay, driveway, building or inferred utility path.
  function localSignSupport(x,y){
    if(!loaded(x,y)||!api.sidewalkAt||Water.waterAt(x,y)||Water.nearDeck(x,y,.6)!==null)return null;
    const g=walkGroundAt(x,y),kind=api.sidewalkAt(x,y);
    if(!Number.isFinite(g)||!['sidewalk','other'].includes(kind))return null;
    // Cheap pavement/sidewalk gate first. The expensive physics checks
    // below only run at a plausible verge or sidewalk edge.
    let roadside=false;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);
      if(![.55,.8,1.15,1.45].some(r=>api.sidewalkAt(x+dx*r,y+dy*r)==='vehicle'))continue;
      if(kind==='other'||[-.30,0,.30].every(s=>api.sidewalkAt(x-dx*.83-dy*s,y-dy*.83+dx*s)==='sidewalk')){roadside=true;break;}
    }
    if(!roadside)return null;
    // Small bounded collision-cell queries cover the plate span without
    // forcing a full streamed collider scan at every corner candidate.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,px=x+Math.cos(a)*.68,py=y+Math.sin(a)*.68;
      if(!loaded(px,py)||colliderHit(px,py,g+2.80,.29)||colliderHit(px,py,g+3.20,.29))return null;
    }
    const footprint=[[0,0],[.30,0],[-.30,0],[0,.30],[0,-.30],[.21,.21],[-.21,.21],[.21,-.21],[-.21,-.21]];
    for(const [dx,dy] of footprint){
      const a=x+dx,b=y+dy,z=walkGroundAt(a,b);
      if(!loaded(a,b)||api.sidewalkAt(a,b)==='vehicle'||Water.waterAt(a,b)||!Number.isFinite(z)||Math.abs(z-g)>.11||
         [z+.20,z+1.25,z+2.6].some(h=>colliderHit(a,b,h,.08)))return null;
    }
    return g;
  }
  const junctions3d = new Junctions3D(root, {groundAt:walkGroundAt, low: LOW, signSupport:localSignSupport});
  { const award = missions.award.bind(missions); missions.award = (id, text) => { const ok = award(id, text); if (ok) { police.addCash(50); toast('+$50'); } return ok; }; }
  // Who is in front of the player within reach (pedestrians and officers), nearest first.
  function inReach(x, y, heading, reach = 1.4, cone = .8) {
    const fx = Math.cos(heading), fy = Math.sin(heading), list = [];
    for (const p of traffic.peds) if (p.state !== 'down') list.push({p, kind: 'ped'});
    for (const f of police.foot) if (f.state !== 'down') list.push({p: f, kind: 'officer'});
    return list.map(t => { const dx = t.p.x - x, dy = t.p.y - y, d = Math.hypot(dx, dy); return {...t, d, dot: (dx * fx + dy * fy) / (d || 1)}; })
      .filter(t => t.d < reach && t.dot > cone).sort((a, b) => a.d - b.d);
  }
  // Hit a person: knock them over and, if anyone saw it, it is a crime.
  function strike(t, fromX, fromY, strength, kind = 'assault') {
    if (t.kind === 'officer') return police.hitOfficer(t.p, strength, fromX, fromY);
    if (!traffic.knock(t.p, fromX, fromY, strength)) return false;
    police.silenced(t.p.id); police.crime(kind, t.p.x, t.p.y); commotion.push({x: t.p.x, y: t.p.y, r: 16, t: 2.5}); return true;
  }
  let punchT = 0, punchSide = 0;
  function punch() {
    if (api.failureActive?.() || punchT > 0 || driving || boarding || me.action) return;if(storyLayer?.fighting&&arsenal.current!=='unarmed'){toast('This scripted encounter is unarmed.');return;} equipMotion=0; punchT = .5; punchSide ^= 1;soundCue('cloth',{gain:.7});
    anim()?.play?.(punchSide ? 'Punch_Cross' : 'Punch_Jab', .5);
    const reach = arsenal.weapon.reach || 1.5;
    setTimeout(() => { if(api.failureActive?.())return;if(storyLayer?.attack())return;const t = inReach(me.x, me.y, me.heading, reach, .5)[0]; if (t) { strike(t, me.x, me.y, 4); api.shake?.(.15); thump.thud(.4); } }, 180);
  }

  // Engine smoke once the car is badly damaged (grey, then black when nearly wrecked).
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const puffs = Array.from({length: 18}, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: smokeTex, transparent: true, depthWrite: false, opacity: 0})); s.visible = false; root.add(s); return {s, t: 0}; });
  let puffT = 0, puffI = 0;
  function smokeFrom(v, dt) {
    if (v.health < 40 && carBody) {
      puffT -= dt;
      if (puffT <= 0) { puffT = v.health < 15 ? .07 : .16; const p = puffs[puffI++ % puffs.length], f = carDims.len / 2 - .6;
        p.t = 2.2; p.s.visible = true; p.s.position.copy(V3(v.x + Math.cos(v.heading) * f, v.y + Math.sin(v.heading) * f, groundAt(v.x, v.y) + 1.1)); p.s.material.color.set(v.health < 15 ? 0x222222 : 0x9a9a9a); }
    }
    for (const p of puffs) if (p.t > 0) { p.t -= dt; p.s.position.y += dt * 1.2; p.s.scale.setScalar(.6 + (2.2 - p.t) * 1.1); p.s.material.opacity = Math.max(0, p.t / 2.2) * .55; if (p.t <= 0) p.s.visible = false; }
  }

  // ---------------------------------------------------------------------------
  let roadsT = 0, lastT = 0;
  const pad = (ctx, name) => input ? input.value(ctx, name) : 0;
  const rawPad = () => { if(input?.pad?.connected)return input.pad; const g=navigator.getGamepads?.()||[];for(const p of g)if(p?.connected&&p.mapping==='standard')return p;return null; };

  const ow = {
    beginFailure(){
      closeWheel(true);closeShop();setRingoMenu(false);talk.hidden=true;storyLayer.close();sideLayer.cancel();
      held=false;lbDown=0;sights=0;scopeOverlay.hidden=true;bat.visible=false;
      if(pistol.model) pistol.model.group.visible=false;
      if(pistol.puff)pistol.puff.visible=false;
      cancelInteraction();me.aimZoom=false;me.swimming=false;me.action=null;
      me.speed=me.vx=me.vy=me.vz=0;me.crouchOn=false;
      if(carBody.userData.driver)carBody.userData.driver.visible=false;
    },
    get tireFX(){return tireFX.stats();},
    get footprints(){return footprintFX.stats();},
    footprint(x,y,z,heading){if(!driving&&!boarding&&!api.storyInterior?.active)footprintFX.emit(x,y,z,heading);},
    get occupiedOnFoot(){return !!(boarding?.occupied||boarding?.reactionLeft>0);}, get occupiedEntry(){return {seated:!!occupant,active:!!boarding?.occupied,progress:boarding?.occupied?boarding.preT/OCCUPIED_ACTION_SECONDS:0};}, get driving() { return driving; }, get coasting(){return !!coast;}, get bailing(){return !!movingExit;}, advanceCoasting, get carLinearSpeed(){return chassisSpeed(car);}, get carCenterZ(){return (car.chassisZ??car.z??me.z)+(carDims.tune?.h??CLASSES[car.kind]?.h??.55);}, get carAction(){return movingExit?.pose||boarding?.pose||storyLayer.workPose()||sideLayer.workPose()||null;}, get boardingView(){return movingExit?{kind:'exit',side:1,x:car.x,y:car.y,z:car.z,heading:car.heading,progress:movingExit.t/MOVING_EXIT_SECONDS}:boarding?{kind:boarding.kind,side:boarding.stand.side,x:car.x,y:car.y,z:car.z,heading:car.heading,progress:boarding.t/CAR_ACTION_SECONDS,occupantScene:boarding.landing||null}:null;}, get equipProgress(){return equipMotion>0?1-equipMotion/.52:null;}, cancelInteraction, get seat() { const e = carBody?.userData.eye; return e && [e[0], e[1] - .3, e[2]]; }, get aiming() { return !driving && !boarding && arsenal.current !== 'unarmed'; }, get timeScale() { return wheelOpen && slowmo ? .25 : 1; },
    weaponPose, viewWeapon, get sights(){return sights;}, get wheelOpen(){return wheelOpen;}, pistol, get pistolStance() { return pistol.stance; },
    missionLanding,commitMissionLanding,requestMissionTravel,canMapVehicleTravel,mapVehicleLanding,commitMapLanding,mapTravelAvoid,resumeMapObjective,ringo, missions, emergency, story:storyLayer, npcVoices:voicedPeds, personalProgression, sideMissions:sideLayer, explorer, car, traffic, cyclists, arsenal, nav, targets, command, enterCar, exitCar, releaseAt, vehicleCollisionShapes, interact, fire, items, openWheel, closeWheel, police, junctions3d, graph: () => graph, punch, inReach, strike,
    hurt: (amount, why) => police.hurt(amount, why),
    save: clock => {ringo.persist();return makeSave({me:movingExit?{...me,x:car.x,y:car.y,z:car.z+.3,heading:car.heading}:boarding?{...me,...boarding.safe}:me, car:car.placed?garageCurrent():pendingCar?{...pendingCar,placed:true}:garageCurrent(), driving:driving||(!car.placed&&pendingCar?.resumeDriving===true), clock, health:police.health, garage});},
    // Restore a save (play3d calls this once the world around the saved spot has loaded).
    restore(sv) {
      garage=readGarage(sv.garage);
      if (sv.health) police.health = Math.max(40, sv.health);
      if(sv.car)pendingCar={...sv.car,resumeDriving:sv.driving===true&&Math.hypot(sv.player.x-sv.car.x,sv.player.y-sv.car.y)<=1.25};
    }, drawMap: (g, toScreen, scale) => {
      g.font = 'bold 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const sh of SHOPS) { const [x, y] = toScreen([sh.x, sh.y]); g.fillStyle = sh.lit ? '#f2c46d' : '#8a8f94'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#16232b'; g.fillText('$', x, y + .5); }
      police.drawMap(g,toScreen,scale);storyLayer.drawMap(g,toScreen);sideLayer.drawMap(g,toScreen);explorer.drawMap(g,toScreen);
      if(storyLayer.enabled&&storyLayer.story.stage?.type==='drive'&&!driving&&car.placed){const [x,y]=toScreen([car.x,car.y]);g.fillStyle='#78d1e4';g.fillRect(x-4,y-4,8,8);}
    },
    shops: SHOPS, pickups, openShop, closeShop, buyItem, get shopOpen() { return shopOpen; },
    jobs: {get board() { return board; }, get active() { return job; }, get stats() { return jobStats; }, take: takeJob, depot: COURIER},
    get distracted() { return distracted; }, get score() { return score; }, get routeVisible() { return !!routeMesh; }, roadAt,
    // Called before the walking update; returns true when this layer moved the player (driving).
    preUpdate(dt) {
      if (!me.ready) return false;
      if(storyLayer.working&&storyLayer.advanceWork(dt))return true;
      if(me.action?.physicalImpact)return false;
      if(sideLayer.working&&sideLayer.advanceWork(dt))return true;
      if (api.reviewFlying?.()) { if(boarding||entering)cancelInteraction(); if ((roadsT -= dt) <= 0) { roadsT=2; refreshRoads(); } return false; }
      if ((roadsT -= dt) <= 0) { roadsT = driving && Math.abs(car.speed)>20 ? .35 : 2; refreshRoads(); if (!car.placed && !boarding && !pendingCar) placeCar(); }
      restorePendingVehicle();
      if (!plaquesPlaced && ringoPlaced) placePlaques();
      // Shops: signs light up while open (checked once a second); the menu closes when you walk away.
      if (plaquesPlaced && (shopLitT -= dt) <= 0) { shopLitT = 1; const ctx = shopCtx(); for (const sh of SHOPS) { sh.lit = shopState(sh, ctx).open; if (sh.signMat) sh.signMat.emissiveIntensity = sh.lit ? .55 : 0; } }
      if (shopOpen && (driving || Math.hypot(me.x - shopOpen.x, me.y - shopOpen.y) > 4.5)) closeShop();
      // Pickups: bob and spin; walk over one to use it (only when it helps); it comes back later.
      pickups.update(dt); tickJob(dt);
      if (plaquesPlaced) for (const pk of pickups.list) {
        const up = pickups.available(pk); pk.mesh.visible = up && Math.hypot(pk.x - me.x, pk.y - me.y) < 120; if (!pk.mesh.visible) continue;
        pk.mesh.position.copy(V3(pk.x, pk.y, walkGroundAt(pk.x, pk.y) + .45 + Math.sin(pickups.t * 2.4 + pk.x) * .06)); pk.mesh.rotation.y = pickups.t * 1.6;
      }
      if (plaquesPlaced && !driving) {
        const got = pickups.take(me.x, me.y, {health: police.health, armor: police.armor});
        if (got) {soundCue('pickup',{gain:.8}); if (got.kind === 'heal') police.health = police.health + got.amount; else police.armor = police.armor + got.amount; toast(`${got.label}: +${got.amount} ${got.kind === 'heal' ? 'health' : 'padding'}`, 2500); }
      }
      if (!ringoPlaced) { const p = nav.nearestWalkable(ringo.x, ringo.y, 10); if (p) { ringo.x = p.x; ringo.y = p.y; ringoPlaced = true; } }
      equipMotion=Math.max(0,equipMotion-dt);
      if(boarding){
        if(me.action){const action=me.action;finishOutside(boarding.safe,boarding.safe.heading);me.action=action;return false;}
        return advanceBoarding(dt);
      }
      const gp = rawPad();
      const interactNow=!!(input?.value(driving?'drive':'walk','interact')>.55||(!input&&gp?.buttons[3]?.pressed));if(interactNow&&!storyPadHeld&&!api.review&&!wheelOpen&&!storyLayer.phoneOpen&&!gps?.opened&&!api.busy?.()&&!shopOpen&&menu.hidden)interact();storyPadHeld=interactNow;
      // LB: hold for the weapon wheel, tap for the map (the map keeps its button).
      const lb = !!gp?.buttons[4]?.pressed;
      const modalBusy=storyLayer.phoneOpen||gps?.opened||shopOpen||!menu.hidden||api.busy?.();
      if(!gp){if(wheelOpen&&wheelFrom==='pad')closeWheel(true);lbDown=0;wheelPadDismissed=false;}
      else if(modalBusy){if(wheelOpen)closeWheel(true);lbDown=0;wheelPadDismissed=lb;}
      else {
        if(lb&&!lbDown&&!wheelPadDismissed)lbDown=performance.now();
        if(lb&&lbDown&&performance.now()-lbDown>220&&!wheelOpen&&!wheelPadDismissed)openWheel('pad');
        if(!lb&&lbDown){if(wheelOpen&&wheelFrom==='pad')closeWheel();else if(!wheelPadDismissed&&performance.now()-lbDown<=220&&input?.settings.bindings.global.map==='b4')gps?.toggle();lbDown=0;}
        if(!lb)wheelPadDismissed=false;
      }
      if (wheelOpen && gp) {
        const selection=wheelPick(gp.axes[2]||0,gp.axes[3]||0);
        if(selection>=0)selectWheel(selection);
        const confirm=!!gp.buttons[0]?.pressed,cancel=!!gp.buttons[1]?.pressed;
        if((confirm&&!wheelPadConfirm)||(cancel&&!wheelPadCancel)){wheelPadDismissed=lb;closeWheel(cancel);}
        wheelPadConfirm=confirm;wheelPadCancel=cancel;
      }
      const direction=wheelOpen?Number(!!gp?.buttons[15]?.pressed)-Number(!!gp?.buttons[14]?.pressed):0;
      if(direction&&direction!==padCycle)cycle(direction);
      padCycle=direction;
      const down=(gp?.buttons[7]?.value||0)>.6;
      if(!down&&!wheelOpen)blockTrigger=false;
      if(!modalBusy&&!blockTrigger&&!driving&&!wheelOpen&&arsenal.current!=='unarmed'&&((down&&(!triggerDown||arsenal.weapon.auto||!arsenal.weapon.length))||(held&&arsenal.weapon.auto))&&!arsenal.reloading&&arsenal.cool<=0)fire();
      triggerDown=down;
      if(gp&&!modalBusy&&!blockTrigger&&!driving&&arsenal.current==='unarmed'&&down&&!wheelOpen)punch();
      if(wheelOpen)return true;
      punchT = Math.max(0, punchT - dt);
      if (!wheelOpen && input?.takePressed('walk', 'reload') && arsenal.reload()) {if(!pistol.models.has(arsenal.current))soundCue('cloth');toast('Reloading…');}
      // The approach uses the normal collision-aware walking controller.
      if (entering && !driving) {
        entering.t+=dt;
        while(entering.points.length>1&&Math.hypot(me.x-entering.points[0].x,me.y-entering.points[0].y)<.42)entering.points.shift();
        const p=entering.points[0],dx=p.x-me.x,dy=p.y-me.y,d=Math.hypot(dx,dy);
        ow.autoMove=d>.30?{dx:dx/d,dy:dy/d,walk:d<1.4}:null;
        if(entering.points.length===1&&d<=.30){const stand=carDoorStand();if(stand&&beginBoarding('enter',stand))return advanceBoarding(dt);entering=null;ow.autoMove=null;toast('The door is blocked.');}
        else if(entering.t>7 || me.swimming || me.action || Math.hypot(me.x-car.x,me.y-car.y)>carDims.len+5){entering=null;ow.autoMove=null;toast('Could not reach the driver’s door.');}
      } else ow.autoMove=null;
      if (!driving) return false;
      if(!modalBusy&&input?.takePressed('drive','fastTravel')&&requestMissionTravel()&&!me.ready)return true;
      const ai = movingExit?{throttle:0,brake:0,steer:0,handbrake:false}:ow.autopilot?.(car, dt); // test hook: analog inputs {throttle, brake, steer, handbrake} from a script
      const thr = ai ? ai.throttle : Math.min(1, (keys.has('w') || keys.has('arrowup') ? 1 : 0) + pad('drive', 'forward'));
      const brk = ai ? ai.brake : Math.min(1, (keys.has('s') || keys.has('arrowdown') ? 1 : 0) + pad('drive', 'backward'));
      const steer = ai ? ai.steer : (keys.has('a') || keys.has('arrowleft') ? 1 : 0) - (keys.has('d') || keys.has('arrowright') ? 1 : 0) + pad('drive', 'left') - pad('drive', 'right');
      if (ignition > 0 && (ignition -= dt) <= 0 && car.health > 0 && car.fuelLitres>0) { car.engine = true; carAudio.start(carAudio.kind); }
      const hb = ai ? ai.handbrake : keys.has(' ') || pad('drive', 'brake') > .5;
      const {impact,tireContacts,trailReset,broken=0} = playerDrive.advance(car, {throttle: thr, brake: brk, steer: Math.max(-1, Math.min(1, steer)), handbrake: hb,rain:!!api.world?.().rain}, dt, carSolid, carDims,vehicleGroundAt,loaded);
      if(trailReset)tireFX.breakTrail();
      // A car that cannot move although the driver is trying goes back to the last place where it drove freely.
      { const u=ow.unstick??={trail:[],t:0,x:car.x,y:car.y};
        if(Math.hypot(car.x-u.x,car.y-u.y)>.8||Math.max(thr,brk)<.3||hb||!car.engine){u.x=car.x;u.y=car.y;u.t=0;}else u.t+=dt;
        const last=u.trail[u.trail.length-1];
        if(chassisSpeed(car)>3&&(!last||Math.hypot(last.x-car.x,last.y-car.y)>6)){if(last&&Math.hypot(last.x-car.x,last.y-car.y)>60)u.trail.length=0;u.trail.push({x:car.x,y:car.y,z:car.z,heading:car.heading});if(u.trail.length>8)u.trail.shift();}
        if(u.t>4.5){u.t=0;let q=null;while(u.trail.length&&!(q&&Math.hypot(q.x-car.x,q.y-car.y)>7))q=u.trail.pop();
          if(q&&Math.hypot(q.x-car.x,q.y-car.y)<90){car.x=q.x;car.y=q.y;car.z=vehicleGroundAt(q.x,q.y,q.z+.6);car.heading=q.heading;car.vx=car.vy=car.r=car.speed=0;car.pitch=car.roll=car.pv=car.rv=car.vz=0;playerDrive.initialized=false;u.x=car.x;u.y=car.y;toast('The car was stuck, so it is back on the road.');}
          else toast('Stuck? Press E to climb out.');}
      }
      if(broken){api.shake?.(.10);input?.rumble('drive',.12,.18,110);}
      // Once per overturn, no modal or permanent HUD clutter.
      if(Math.cos(car.roll)<.38&&chassisSpeed(car)<2.4){
        if(!recoveryHint){recoveryHint=true;toast('Rock left and right to roll the car upright.',3500);}
      }else if(Math.cos(car.roll)>.75)recoveryHint=false;
      tireFX.ingest(tireContacts);
      if(car.fuelLitres<=0&&!car.fuelEmptyNotified){car.fuelEmptyNotified=true;car.engine=false;soundCue('engine-stop',{gain:.85});uiSound('low-fuel');toast('Out of fuel. Coast to a safe stop; refill at a mapped gas station or find another ride.',5000);}
      carAudio.update(car,car.engine?thr:0,tireContacts,()=>api.audioSurfaceAt?.(car.x,car.y,car.z));
      if(!car.signal){signalOn=false;signalClock=0;}else{if(!signalOn||((signalClock+=dt)>=.78)){signalOn=true;signalClock=0;soundCue('signal-tick',{gain:.65,cooldown:.3});}}
      if(car.engine&&lastGear&&car.gear!==lastGear)soundCue('gear-shift',{gain:.48,cooldown:.2});lastGear=car.gear;
      if (impact > 2.5) {
        api.shake?.(Math.min(1, impact / 18)); carAudio.crash(impact); input?.rumble('drive', Math.min(1, impact / 12), .5, 250);
        if (impact > 6) commotion.push({x: car.x, y: car.y, r: 14, t: 2});
        const cop = police.nearestCar(car.x, car.y, 5.5);
        if (cop) police.crime('hit_police_car', car.x, car.y);
        else { const tc = traffic.cars.filter(c => Math.hypot(c.x - car.x, c.y - car.y) < 5.5).sort((a, b) => Math.hypot(a.x - car.x, a.y - car.y) - Math.hypot(b.x - car.x, b.y - car.y))[0];
          if (tc) { traffic.bump(tc, impact); if (impact > 5) police.crime('reckless', car.x, car.y); } }
        if (impact > 9) police.hurt((impact - 9) * 2.2, 'crash');
      }
      // Running people over: anyone inside the car's footprint is knocked flying.
      const sp = Math.abs(car.vx);
      if (sp > 2.5) {
        const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
        for (const t of [...traffic.peds.map(p => ({p, kind: 'ped'})), ...police.foot.map(f => ({p: f, kind: 'officer'}))]) {
          if (t.p.state === 'down') continue;
          const dx = t.p.x - car.x, dy = t.p.y - car.y, f = dx * fx + dy * fy, sd = -dx * fy + dy * fx;
          if (Math.abs(f) < carDims.len / 2 + .3 && Math.abs(sd) < carDims.width / 2 + .3 && strike(t, car.x, car.y, sp, 'hit_pedestrian')) { soundCue('soft-body-impact',{gain:Math.min(.85,.20+sp*.032),cooldown:.18}); api.shake?.(.25); car.vx *= .93; }
        }
      }
      if (car.health <= 0 && !wreckSaid) { wreckSaid = true; car.engine = false; toast(`The ${carMesh.userData.name} is wrecked. Find another ride.`, 5000); }
      const hornNow = keys.has('h') || pad('drive', 'horn') > .5;
      if (hornNow !== hornHeld) { hornHeld = hornNow; carAudio.horn(hornNow); if (hornNow) commotion.push({x: car.x, y: car.y, r: 10, t: 1}); }
      if (input?.takePressed('drive', 'cinematic')) api.cinematic?.();
      // Indicators cancel themselves once the turn is done.
      if (car.signal && Math.abs(Math.atan2(Math.sin(car.heading - car.signalAt), Math.cos(car.heading - car.signalAt))) > 1.2) car.signal = 0;
      if(movingExit){const active=advanceMovingExit(dt);if(active)return true;return false;}
      me.x = car.x; me.y = car.y; me.z = (car.chassisZ??car.z) + .3; me.vz = 0; me.vx = me.vy = 0; me.speed = chassisSpeed(car); me.heading = car.heading;
      return true;
    },
    postUpdate(dt) {
      speedHud.update(car,me.ready&&driving&&!boarding&&!api.failureActive?.(),nearbyFuel());
      wheelButton.hidden=!(matchMedia('(pointer:coarse)').matches&&me.ready&&!driving&&!boarding&&!wheelOpen&&!storyLayer.phoneOpen&&!gps?.opened&&!api.busy?.());
      if (!me.ready) return;
      const now = performance.now() / 1000, rdt = api.failureActive?.()?dt:lastT ? Math.min(.1, now - lastT) : dt; lastT = now;
      pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
      // Ringo
      if(!api.failureActive?.()){const w=world();if(coast&&ringo.mode==='riding')w.player={...w.player,x:car.x,y:car.y,heading:car.heading,inCar:true};ringo.update(dt,w);}else if(ringo.assist.action){ringo.assist.reset(ringo);ringo.mode='follow';ringo.anim='idle';}
      for (const ev of ringo.events.splice(0)) {
        const lines = missions.onCompanion(ev);
        if(ev.type==='pounceLaunch')storyLayer.holdForRingo?.(ev.targetId);
        if(ev.type==='pounceContact'&&storyLayer.stunRival?.(ev.targetId)){soundCue('cloth',{gain:.4,cooldown:2});toast('Ringo has the rival distracted. Your move!',2100);}
        if(ev.type==='pounceLanded')toast('Ringo is back on his paws.',1400);
        if (ev.type === 'unreachable') toast("Ringo can't find a way there. He looks at you like it's your fault.");
        if (ev.type === 'scouted' && !lines.length) toast(ev.target?.missionClue?'Ringo indicates the next job location. Interact to continue.':'Ringo sniffs around. Nothing but a cigarette butt and civic decline.');
        if (ev.type === 'distracted' && !distracted) {soundCue('bin',{gain:.8});soundCue('bird-flap',{gain:.4});distracted = true; distractT = 0; tipRequested=true; commotion.push({x: S.distract.x, y: S.distract.y, r: 20, t: 2.5}); toast('CLANG. The bin goes over. The pigeon council adjourns in a hurry.'); }
        if (ev.type === 'delivered' && ev.item !== 'token' && !lines.length) toast('Ringo brings it back.');
        say(lines);
      }
      ringoMesh.visible = ringo.mode !== 'riding'&&loaded(ringo.x,ringo.y); ringoSeat.visible = ringo.mode === 'riding' && (driving || coast || boarding?.kind==='exit');
      if(occupant&&!boarding?.occupied)drawOccupant(dt);
      drawStoryPassenger(dt);
      if (carBody.userData.driver) carBody.userData.driver.visible = driving && !boarding && !movingExit && !api.firstPerson?.(); // Connor at the wheel, out of the way of their own eyes
      ringoMesh.position.copy(V3(ringo.x, ringo.y, Number.isFinite(ringo.visualZ)?ringo.visualZ:walkGroundAt(ringo.x, ringo.y)));
      ringoMesh.rotation.y = ringo.heading + Math.PI / 2; // models face +z
      if(ringoMesh.visible)animateRingo(ringoMesh, ringo.anim, ringo.speed, dt,{ground:walkGroundAt}); if (ringoSeat.visible) animateRingo(ringoSeat, 'sit', 0, dt);
      // Car: placement is the source of truth, including adopted traffic cars.
      carMesh.visible = car.placed&&(driving||loaded(car.x,car.y));
      if (carMesh.visible) {
        carMesh.position.copy(V3(car.x, car.y, driving||coast?car.z:rideZ(car))); carMesh.rotation.y = car.heading + Math.PI / 2;
        // Body on its springs (pitch under braking/acceleration, roll in corners), wheels spin and steer.
        const pose=driving||coast?playerDrive.pose(car):null;
        if(pose?.localRotation){const q=pose.localRotation,p=pose.localPosition;carBody.quaternion.set(q.x,q.y,q.z,q.w);carBody.position.set(p.x,p.y,p.z);}
        else {carBody.rotation.set(car.pitch,0,car.roll);carBody.position.set(0,-Math.abs(car.pitch)*.3,0);}
        for (const [i,w] of carMesh.userData.wheels.entries()) { w.position.y=pose?.wheelHeights[i]??w.userData.driveBaseY; w.rotation.x += car.speed * dt / (carDims.wheelR || .34); if (w.position.z > 0) w.rotation.y = car.wheelAngle || 0; }
        carBody.userData.updateGroundContact?.((x,y)=>vehicleGroundAt(x,y,car.z+.6),true,LOW);
        // Lamps: headlights at night (L forces them on), brake, reverse, indicators blink.
        if (carLights) {
          const on = driving && (car.lights || NIGHT.value > .35) && car.health > 0, blink = Math.floor(now * 3) % 2 === 0;
          for (const m of carLights.head) m.emissiveIntensity = on ? 2.4 : .5;
          if (carLights.beam) carLights.beam.intensity = on ? 60 : 0;
          for (const m of carLights.tail) m.emissiveIntensity = car.braking && driving ? 3 : on ? 1.1 : .5;
          for (const m of carLights.reverse) m.emissiveIntensity = car.reversing && driving ? 2.5 : 0;
          for (const m of carLights.left) m.emissiveIntensity = (car.signal === 1 || car.health < 15 && driving) && blink ? 3 : 0;
          for (const m of carLights.right) m.emissiveIntensity = (car.signal === -1 || car.health < 15 && driving) && blink ? 3 : 0;
        }
      }
      if(!driving&&!coast)tireFX.breakTrail();
      tireFX.update(dt,api.renderer?.domElement.height,NIGHT.value); footprintFX.update(dt);
      smokeFrom(car, dt);
      // Mission props
      const wh = missions.wh.stage;
      token.visible = missions.available('token') && ringo.carrying !== 'token';
      if (token.visible) { token.position.copy(V3(S.token.x, S.token.y, walkGroundAt(S.token.x, S.token.y) + .25 + Math.sin(now * 3) * .05)); token.rotation.y = now * 2; token.rotation.x = Math.PI / 2; }
      for (const c of DATA.collectibles) { const m = caps[c.id]; m.visible = missions.available(c.id) && (!c.hidden_by || distracted) && ringo.carrying !== c.id; if (m.visible) m.position.copy(V3(c.x, c.y, walkGroundAt(c.x, c.y) + .03)); }
      pin.visible = wh === 'fetch'; if (pin.visible) pin.position.copy(V3(S.token.x + 1, S.token.y, walkGroundAt(S.token.x + 1, S.token.y)));
      const binNear=loaded(S.distract.x,S.distract.y)&&Math.hypot(me.x-S.distract.x,me.y-S.distract.y)<27;
      const binPose=api.physics?.syncProp('story-distraction-bin',{x:S.distract.x,y:S.distract.y,z:walkGroundAt(S.distract.x,S.distract.y),radius:.30,height:.8,mass:10},binNear);
      if(binPose){bin.position.set(binPose.position.x,binPose.position.y,binPose.position.z);bin.quaternion.set(binPose.rotation.x,binPose.rotation.y,binPose.rotation.z,binPose.rotation.w);if(tipRequested&&api.physics.tipProp('story-distraction-bin'))tipRequested=false;}
      else{bin.position.copy(V3(S.distract.x,S.distract.y,walkGroundAt(S.distract.x,S.distract.y)+(distracted?.3:.4)));bin.rotation.set(0,0,distracted?Math.PI/2:0);}
      distractT += dt;
      pigeons.forEach((p, i) => { const a = i * 2.1, r = distracted ? .8 + distractT * 6 : .8, up = distracted ? Math.min(12, distractT * 5) : 0;
        p.visible = !distracted || distractT < 4; p.position.copy(V3(S.distract.x + Math.cos(a) * r, S.distract.y + Math.sin(a) * r, walkGroundAt(S.distract.x, S.distract.y) + .12 + up)); });
      if(!api.failureActive?.()){storyLayer.tick(dt);sideLayer.tick(dt);}else sideLayer.cancel();
      explorer.update(dt);
      const obj = storyLayer.enabled?null:missions.objective(); beam.visible = !!obj;
      if (obj) beam.position.copy(V3(obj.marker.x, obj.marker.y, walkGroundAt(obj.marker.x, obj.marker.y) + 20));
      // Plate Runner (on foot or by car)
      const P = driving ? car : me, plate = api.failureActive?.()?null:missions.tickPlate(dt, P);
      if (plate) say(plate.lines);
      // Weapons
      arsenal.update(dt);
      for (const s of shots) {
        s.v.y -= 9.81 * dt; s.m.position.addScaledVector(s.v, dt); s.life -= dt;
        const x = s.m.position.x, y = -s.m.position.z, h = s.m.position.y;
        for (const t of targets) if (t.down <= 0 && Math.hypot(x - t.x, y - t.y) < .45 && Math.abs(h - (groundAt(t.x, t.y) + 1.2)) < .45) { hitTarget(t); s.life = 0; }
        if (s.life > 0) for (const t of [...traffic.peds.map(p => ({p, kind: 'ped'})), ...police.foot.map(f => ({p: f, kind: 'officer'}))]) {
          if (t.p.state === 'down' || Math.hypot(x - t.p.x, y - t.p.y) > .45) continue;
          const g0 = walkGroundAt(t.p.x, t.p.y); if (h < g0 || h > g0 + 1.9) continue;
          strike(t, s.m.position.x - s.v.x * .1, -s.m.position.z + s.v.z * .1, s.paint ? 2.5 : 3.5); if (s.paint) splat(s.m.position.clone(), s.v.clone().normalize().negate(), s.paint, .2); s.life = 0; break;
        }
        if (h < groundAt(x, y) || colliderHit(x, y, h)) {
          if (s.paint && s.life > 0) { // splat where it landed: ground, or the wall it ran into
            const onGround = h < groundAt(x, y) + .05, n = onGround ? new THREE.Vector3(0, 1, 0) : s.v.clone().setY(0).normalize().negate();
            splat(onGround ? new THREE.Vector3(x, groundAt(x, y) + .02, -y) : s.last, n, s.paint);
          }
          s.life = 0;
        }
        s.last?.copy(s.m.position);
      }
      for (const tr of tracers) if ((tr.t -= dt) <= 0) { root.remove(tr.l); tr.l.geometry.dispose(); }
      for (let i = tracers.length - 1; i >= 0; i--) if (tracers[i].t <= 0) tracers.splice(i, 1);
      for (const s of shots.filter(s => s.life <= 0)) {
        if (s.type==='smoke') {
          for(let i=0;i<12;i++) {
            const p=puffs[puffI++ % puffs.length];
            p.s.visible=true; p.t=2.2; p.s.material.color.set(0xc9d0d1);
            p.s.position.copy(s.m.position);
            p.s.position.x+=Math.cos(i)*.85; p.s.position.z+=Math.sin(i)*.85;
          }
        } else if (s.type==='grenade' || s.type==='m79') {
          splat(s.last,new THREE.Vector3(0,1,0),s.paint,1.4);
        }
        root.remove(s.m); shots.splice(shots.indexOf(s), 1);
      }
      for (const t of targets) { if (t.down > 0) t.down -= dt; t.card.rotation.x += ((t.down > 0 ? -Math.PI / 2 : 0) - t.card.rotation.x) * Math.min(1, dt * 10); }
      if (flashT > 0) flashT -= dt;
      cross.hidden = api.failureActive?.() || sights > .5 || wheelOpen || driving || arsenal.current === 'unarmed';
      // Traffic and pedestrians
      for (const c of commotion) c.t -= rdt; while (commotion.length && commotion[0].t <= 0) commotion.shift();
      const obstacles = [{x: me.x, y: me.y, z: me.z, r: .5}, {x: ringo.x, y: ringo.y, r: .3}];
      if (car.placed) obstacles.push({x: car.x, y: car.y, r: 2.2});
      for(const c of api.rail?.warnings||[])obstacles.push({x:c.x,y:c.y,r:c.reach});
      const scared = driving && Math.abs(car.speed) > 4 ? [{x: car.x, y: car.y, r: 7, t: 1}] : [];
      for (const c of police.cars) obstacles.push({x: c.v.x, y: c.v.y, r: 2.2, id: c.id});
      const portrait=camera.aspect<.85, reduction=crowdBudget.sample(rdt,api.playing?.()!==false&&!api.review&&!api.busy?.());
      const basePeds=LOW&&portrait?16:traffic.maxPeds,baseCars=LOW&&portrait?11:traffic.maxCars;
      const cycleWorld=api.world?.()||{},cycleCap=Math.max(0,(LOW?2:4)-reduction),cycleWeather=cycleWorld.weather;
      const bicycleAllowed=(x,y,kind)=>!walkBlocked(x,y)&&api.sidewalkAt?.(x,y)===(kind==='path'?'sidewalk':'vehicle');
      const bicycleClear=(x,y)=>!obstacles.some(o=>Math.hypot(x-o.x,y-o.y)<(o.r||0)+1.25)&&
        !traffic.peds.some(p=>Math.hypot(x-p.x,y-p.y)<1.25)&&!traffic.cars.some(c=>{
          if(Math.abs(c.x-x)>7||Math.abs(c.y-y)>7)return false;
          const kind=c.kind||TRAFFIC_MIX[idNum(c.id)%TRAFFIC_MIX.length],dims=c.gregJob?gregDriveDims(c.gregJob.compact):bodyDims(kind,fleetVariant(kind,idNum(c.id)));
          return vehicleContains(c,dims,x,y,.85);
        });
      cyclists.update(dt,{player:me,viewer:viewDir(),cap:cycleCap,hour:cycleWorld.hour??12,rain:cycleWorld.rain,snow:cycleWeather==='snow'||cycleWorld.snow>0,
        hidden:(x,y)=>{bikeSphere.center.copy(V3(x,y,groundAt(x,y)+1));return !frustum.intersectsSphere(bikeSphere)||Math.hypot(x-me.x,y-me.y)>120;},allowed:bicycleAllowed,clear:bicycleClear});
      for(const b of cyclists.actors)obstacles.push({x:b.x,y:b.y,r:1.0,id:b.id,bike:true,heading:b.heading});
      const cycleLive=new Set();
      for(const b of cyclists.actors){
        cycleLive.add(b.id);
        let m=bikePool.get(b.id);
        if(!m){m=makeBike(idNum(b.id));m.name='ambient-'+b.id;m.userData.bicycle=true;root.add(m);bikePool.set(b.id,m);}
        m.position.copy(V3(b.x,b.y,b.r.kind==='path'?walkGroundAt(b.x,b.y):vehicleGroundAt(b.x,b.y)));
        m.rotation.y=Math.PI/2+b.heading;
        bikeSphere.center.copy(m.position);bikeSphere.center.y+=.85;m.visible=frustum.intersectsSphere(bikeSphere);
        if(m.visible)poseBike(m,b);
      }
      // Share two/four ambient slots with walkers. No permanently larger actor
      // pool or per-frame asset creation; release transient geometry on retirement.
      for(const [id,m] of bikePool)if(!cycleLive.has(id)){root.remove(m);m.traverse(o=>{if(o.isMesh&&o.geometry!==undefined&&o.geometry.type==='BufferGeometry')o.geometry.dispose();});bikePool.delete(id);}
      const gregDriveAllowed=(x,y,h,compact=false)=>{
        const dims=gregDriveDims(compact),z=vehicleGroundAt(x,y);
        return loaded(x,y)&&footprint(x,y,h,dims,.08).every(([a,b])=>loaded(a,b)&&api.sidewalkAt?.(a,b)==='vehicle'&&Math.abs(vehicleGroundAt(a,b)-z)<.65&&!colliderHit(a,b,z+.5))&&!vehicleHullHit(hullRing(x,y,h,dims,.05),z+.06,z+dims.height);
      };
      const snowWorking=cycleWorld.season==='winter'&&cycleWeather==='snow'&&SNOW.value>.25;
      plowTrail.visible=snowWorking&&plowMarks>0;
      if(!snowWorking&&plowMarks){plowMarks=plowCursor=0;plowTrailGeo.setDrawRange(0,0);}
      const previousEmergency=emergency.active;
      emergency.tick(dt,traffic.cars,me,!api.review&&!api.storyPreview&&!api.demoCar&&!storyLayer.working&&!sideLayer.working&&!police.wanted.stars);
      if(previousEmergency&&!emergency.active&&previousEmergency.remaining<=0)toast(previousEmergency.role==='fire'?'Fictional fire extinguished.':'Police assistance complete.');
      const nearbyRequest=emergency.pending&&Math.hypot(me.x-emergency.pending.x,me.y-emergency.pending.y)<180?emergency.pending:null;
      traffic.update(dt, {emergencyRequest:nearbyRequest,onEmergencySpawn:(unit,p)=>{if(emergency.start(unit,p))toast(unit.service==='fire'?'Fire unit responding.':'Police assistance responding.');},serviceFixtures:api.serviceFixtures,season:cycleWorld.season,weather:cycleWeather,snow:SNOW.value,gregCap:LOW?1:2,gregDriveAllowed,player: {x: me.x, y: me.y}, viewer:{...viewDir(),aspect:camera.aspect,fov:camera.fov}, pedCap:Math.max(LOW?12:26,basePeds-reduction*2)-cyclists.actors.length, carCap:Math.max(LOW?9:22,baseCars-reduction), obstacles, hidden, carMotionAllowed:trafficMotionAllowed, carPathAllowed:(x,y,h=0,bus=false)=>{
        const clear=(a,b)=>{const surface=api.sidewalkAt?.(a,b);return loaded(a,b)&&(surface==='vehicle'||surface==null&&!!roadAt(a,b))&&!colliderHit(a,b,groundAt(a,b)+.6);};
        const w=bus?1.2:.85,s=Math.sin(h)*w,c=Math.cos(h)*w;return clear(x,y)&&clear(x+s,y-c)&&clear(x-s,y+c);
      }, carSpawnAllowed: (x,y) => loaded(x,y) && !colliderHit(x,y,groundAt(x,y)+.7), commotion: [...commotion, ...scared], blocked: (x,y)=>walkBlocked(x,y)||cyclists.actors.some(b=>Math.hypot(x-b.x,y-b.y)<.9), sidewalk:pedSidewalk, ambientShops:plaquesPlaced?SHOPS.filter(sh=>sh.kind!=='courier'&&sh.lit):[], sirens: police.sirens, ...(api.world ? {density: api.world().density, rain: api.world().rain, hour:api.world().hour, day:api.world().day} : {})});
      { // Expressway cars share the drawing, collision and carjacking of the city's cars; their driving is highway_traffic.mjs.
        const city=traffic.cars.filter(c=>!c.hw),at=(x,y,z)=>vehicleGroundAt(x,y,z===80?80:z===null||z===undefined?groundAt(x,y)+.6:z+.6);highwayTraffic.cars=highwayTraffic.cars.filter(c=>traffic.cars.includes(c)&&c.speed>=0);
        const block=[...obstacles.filter(o=>!o.bike),...city.map(c=>({x:c.x,y:c.y,z:c.z,r:1.1,heading:c.heading,speed:c.speed}))];if(car.placed)block.push({x:car.x,y:car.y,z:car.z,r:1.1,len:carDims.len,heading:car.heading,speed:car.vx||0});
        const density=api.world?.().density?.cars??1;
        highwayTraffic.update(dt,{player:{x:driving?car.x:me.x,y:driving?car.y:me.y},obstacles:block,hidden,loaded,ground:at,cap:Math.round(Math.max(3,(LOW?18:34)*Math.min(1,.25+density*.75)-city.length*.25)),rain:!!api.world?.().rain,allowed:trafficMotionAllowed,dimensions:c=>bodyDims(c.kind,fleetVariant(c.kind,idNum(c.id)))});
        traffic.cars=[...city,...highwayTraffic.cars]; }
      for (const ev of traffic.events.splice(0)) if(ev.type==='greg-plow'){markPlowedDrive(ev);const dx=ev.x-camera.position.x,dy=ev.y+camera.position.z,f=viewDir(),L=Math.hypot(f.x,f.y)||1;if(Math.hypot(dx,dy)<22)soundCue('engine-heavy-load',{gain:.10,cooldown:7,emitter:'greg-plow',rel:{x:dx*f.y/L-dy*f.x/L,y:dx*f.x/L+dy*f.y/L}});}else if(ev.type==='greg-job-complete'){try{store.setItem('roc.greg.plow.v1',JSON.stringify({day:traffic.gregDay,keys:[...traffic.gregDone]}));}catch{}}else if (ev.type === 'honk') { const d = camera.position, f = viewDir(), dx = ev.x - d.x, dy = ev.y + d.z, L = Math.hypot(f.x, f.y) || 1; blip('horn', {x: dx * f.y / L - dy * f.x / L, y: dx * f.x / L + dy * f.y / L}); }
      emergencyVisuals(dt,now);
      npcAudioTick(dt);
      police.update(dt);
      junctions3d.update(dt, graph, traffic.t, me);
      const live = new Set();let closeContactBudget=3;
      for (const c of traffic.cars) {
        live.add(c.id); const m = meshFor(carPool, c.id, () => c.gregJob?gregWorkerModel(c):c.service==='police-assist'?vehicleModel('police',0xf6f5f2,0,{low:LOW}):c.service?serviceTrafficModel(c.service,c.kind,fleetVariant(c.kind,idNum(c.id)),LOW):trafficModel(c.kind || TRAFFIC_MIX[idNum(c.id) % TRAFFIC_MIX.length], carColors[c.color], fleetVariant(c.kind || TRAFFIC_MIX[idNum(c.id) % TRAFFIC_MIX.length],idNum(c.id)), LOW));
        m.position.copy(V3(c.x, c.y, rideZ(c))); m.rotation.y = c.heading + Math.PI / 2; m.visible = true;m.userData.servicePose?.(c,dt,traffic.t);
        const d2=m.position.distanceToSquared(camera.position);
        if(c.service==='police-assist'&&m.userData.lightbar){const ph=Math.floor(now*5)%2;for(const b of m.userData.lightbar.red)b.emissiveIntensity=ph?2:.1;for(const b of m.userData.lightbar.blue)b.emissiveIntensity=ph?.1:2;}
        const close=m.userData.updateRange ? m.userData.updateRange(c.service?Math.min(d2,camera.position.distanceToSquared(m.position)):d2) : m;
        if (close && d2<3600) {
          close.rotation.x=c.pitch||0;close.rotation.z=c.roll||0;
          for(const w of close.userData.wheels){w.rotation.x+=c.speed*dt/(close.userData.dims?.wheelR||.34);if(w.position.z>0)w.rotation.y=c.wheelAngle||0;}
          const exactShadow=d2<400&&closeContactBudget>0;if(exactShadow)closeContactBudget--;close.userData.updateGroundContact?.((x,y)=>vehicleGroundAt(x,y,c.z+.6),exactShadow,LOW);
        }else close?.userData.updateGroundContact?.(null,false,LOW);
      }
      // Quick start loads animation assets after spawn. Spread upgrades across frames.
      let canUpgrade = humanoidReady();
      traffic.peds.forEach((p, i) => {
        const previous = pedPool.get(p.id);
        if (canUpgrade && previous?.userData.pedRig && !previous.userData.pedRig.skinned) {
          root.remove(previous);
          previous.userData.phone?.removeFromParent();
          previous.traverse(o => {
            if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
          });
          pedPool.delete(p.id);
          canUpgrade = false;
        }
        live.add(p.id); const m = meshFor(pedPool, p.id, () => {
          if(p.serviceRole==='fire'&&typeof firefighterModel==='function')return firefighterModel(p.look);
          if(p.serviceRole==='police-assist')return officerModel(p.look,'city');
          return pedModel(p.look, null, p.persona);
        });
        const d = Math.hypot(p.x - me.x, p.y - me.y);
        m.position.copy(V3(p.x, p.y, walkGroundAt(p.x, p.y)));
        if(p.serviceRole&&!['fire','police-assist'].includes(p.serviceRole)&&!m.userData.serviceTool){
          const role=p.serviceRole,tool=new THREE.Group(), wood=new THREE.MeshStandardMaterial({color:0xa58b68,roughness:.91}),metal=new THREE.MeshStandardMaterial({color:0x747a78,roughness:.58}),dark=new THREE.MeshStandardMaterial({color:0x343839,roughness:.84});
          const add=(geo,material,x=0,y=0,z=0)=>{const part=new THREE.Mesh(geo,material);part.position.set(x,y,z);tool.add(part);return part;};
          if(role==='mail'){const letter=new THREE.MeshStandardMaterial({color:0xe1dbca,roughness:.9});add(new THREE.BoxGeometry(.20,.017,.13),letter);}
          else if(['parcel','supply'].includes(role)){add(new THREE.BoxGeometry(.27,.20,.21),wood);add(new THREE.BoxGeometry(.045,.202,.212),metal);}
          else if(role==='refuse'){const bag=add(new THREE.SphereGeometry(.14,10,8),dark,0,-.10,0);bag.scale.set(.83,1.35,.88);add(new THREE.SphereGeometry(.035,8,5),dark,0,.06,0);}
          else if(['landscaping','parks','leaf'].includes(role)){add(new THREE.CylinderGeometry(.018,.018,.68,10),wood,0,-.30,0);add(new THREE.BoxGeometry(.21,.055,.10),dark,0,-.66,0);}
          else if(role==='tow'){add(new THREE.BoxGeometry(.27,.14,.18),dark,0,-.09,0);add(new THREE.BoxGeometry(.12,.035,.035),metal,0,.01,0);}
          else {add(new THREE.BoxGeometry(.18,.24,.019),wood);add(new THREE.BoxGeometry(.17,.21,.014),metal,0,0,.018);}
          tool.position.set(.25,.91,-.22);m.userData.serviceTool=tool;m.add(tool);
          const uniqueMaterials=new Set([wood,metal,dark]);m.userData.disposeService=()=>{for(const group of [m.userData.serviceTool,m.userData.serviceHelmet])group?.traverse(o=>{if(o.isMesh){o.geometry.dispose();uniqueMaterials.add(o.material);}});for(const material of uniqueMaterials)material.dispose();};
          if(['construction','utility'].includes(role)){const helmet=new THREE.Group(),hard=new THREE.MeshStandardMaterial({color:role==='utility'?0xf0efe7:0xf2ba2d,roughness:.52});
            const dome=new THREE.Mesh(new THREE.SphereGeometry(.145,16,10,0,Math.PI*2,0,Math.PI*.51),hard);dome.scale.set(.94,.72,1.15);dome.position.y=.01;
            const brim=new THREE.Mesh(new THREE.CylinderGeometry(.169,.159,.024,16),hard);brim.scale.z=1.20;helmet.add(dome,brim);helmet.position.set(0,(m.userData.actorHeight??1.78)-.065,0);m.userData.serviceHelmet=helmet;m.add(helmet);}
        }
        if(m.userData.serviceTool){const phase=p.serviceTask?.phase,role=p.serviceRole;m.userData.serviceTool.visible=p.state==='service'&&(role==='refuse'?phase!=='out':['mail','parcel','supply'].includes(role)?phase!=='back':true);}
        // Skinned actor meshes deliberately disable per-mesh frustum culling.
        // A padded root sphere safely skips the entire *offscreen* rig while
        // retaining its simulation and assets; visible detail is untouched.
        pedBounds.center.copy(m.position);pedBounds.center.y+=.9;
        m.visible=d<130&&frustum.intersectsSphere(pedBounds);
        const yaw=p.heading-Math.PI/2, turn=m.userData.pedYaw===undefined?0:Math.atan2(Math.sin(yaw-m.rotation.y),Math.cos(yaw-m.rotation.y));
        m.rotation.y=m.userData.pedYaw===undefined?yaw:m.rotation.y+turn*(1-Math.exp(-dt*10));m.userData.pedYaw=m.rotation.y;
        const speed=['wait','down','getup','recover'].includes(p.state)?0:(p.motion??p.speed??0);
        // Match clip cadence to actual translation: waiting, blocked walkers,
        // slow strollers, and joggers no longer all play the same walk loop.
        if (d < 70 && (d < 12 || m.visible)) {
          m.userData.anim.setCharacterId?.(p.persona);
          m.userData.anim.mannerSeed??=p.look*31+(Number(String(p.id).replace(/\D/g,''))||0);
          // Glances: now and then someone looks at whoever walks toward them, Connor included.
          let glance=null;if(!p.act&&d<30&&['walk','wait'].includes(p.state)){if((p.glanceT=(p.glanceT??Math.random()*5)-dt)<-1.6)p.glanceT=3+Math.random()*7;if(p.glanceT<0){if(p.glanceT>-dt*1.5||!p.glanceAt){let best=7.5;p.glanceAt=null;for(const q of [{x:me.x,y:me.y,z:me.z,me:true},...traffic.peds]){if(q===p||q.me&&driving)continue;const qx=q.x-p.x,qy=q.y-p.y,L=Math.hypot(qx,qy);if(L>.8&&L<best&&(qx*Math.cos(p.heading)+qy*Math.sin(p.heading))/L>.35){best=L;p.glanceAt=q;}}}if(p.glanceAt)glance=V3(p.glanceAt.x,p.glanceAt.y,(p.glanceAt.me?me.z:walkGroundAt(p.glanceAt.x,p.glanceAt.y))+1.6);}else p.glanceAt=null;}
          m.userData.anim.update(dt, {speed, manner:true, busyArm:p.act==='phone'||p.state==='service'?1:-1, grounded: true, vz: 0, heading: p.heading, turnRate:dt>0?turn/dt:0,
            action: p.state === 'down' ? 'knockdown' : p.state === 'getup' ? 'getup' : null, actionT: 1.3 - (p.getT || 0),
            talking: p.act === 'talk' || p.act === 'listen', look: p.act === 'phone' ? phoneLook(p) : p.act === 'listen' ? V3(me.x, me.y, me.z + 1.6) : glance});
          if(!['fire','police-assist'].includes(p.serviceRole))pedGesture(m,p,d,dt);
          if(p.fromVehicle&&!m.userData.pedRig?.skinned){const tilt=p.state==='down'?-Math.PI/2:p.state==='getup'?-Math.PI/2*Math.max(0,p.getT/1.3):0;m.rotation.x+=(tilt-m.rotation.x)*(1-Math.exp(-dt*14));}
        }
        if (d < 30 && (d < 8 || m.visible) && !['down', 'getup'].includes(p.state)) { m.updateMatrixWorld(true); m.userData.anim.plant?.(dt, (x, z) => walkGroundAt(x, -z), {moving:speed}); }
      });
      for (const pool of [carPool, pedPool]) for (const [id, m] of pool) if (!live.has(id)) { root.remove(m); m.traverse(o => {o.skeleton?.dispose();o.userData.disposeGroundContact?.();o.userData.disposeService?.();}); pool.delete(id); }
      updateRoute();
      // Status panel
      const heat = missions.state.plate.stage === 'carrying' ? missions.state.plate.heat : null, w = arsenal.weapon;
      // Minimal status: only what matters right now (objective, prompts, plate heat, ammo, Ringo when busy).
      const nearCar = !driving && car.placed && Math.hypot(me.x - car.x, me.y - car.y) < 3.2;
      const bits = [];
      const campaignHud=storyLayer.hud();if(campaignHud)bits.push(campaignHud);
      const trip=missionTravelOffer(),stop=chassisSpeed(car)>.45;
      if(trip){const binding=input?.settings?.bindings?.drive?.fastTravel,button=globalThis.ROCControls?.label?.(binding)||'D-pad ↑';
        bits.push('<button id="mission-fast-travel" type="button" '+(stop?'disabled':'')+'>Fast travel to next location<small>'+ (stop?'Stop safely first':Math.round(trip.distance/160.934)/10+' mi · T / '+esc(button))+'</small></button>');}

      const sideHud=sideLayer.hud();if(sideHud)bits.push(sideHud);
      const explorerHud=explorer.hud();if(explorerHud)bits.push(explorerHud);
      if (obj) bits.push(`<b>${esc(obj.id === 'plate' ? DATA.missions.plate.title : DATA.missions.whitehot.title)}</b> · ${esc(obj.text)}`);
      if (ringo.mode !== 'follow' || ringo.task?.failed) bits.push(`Ringo: ${esc(ringo.status)}`);
      if (driving) {bits.push('<kbd>E</kbd> exit vehicle');if(car.service==='fire')bits.push('<kbd>Y</kbd> / Square · spray water');const station=nearbyFuel();if(station)bits.push('<kbd>G</kbd> refill · '+esc(station.name));}
      else if (api.gregNear?.()) bits.push('<kbd>E</kbd> Greg’s Plow Palace workshop');
      else if (nearCar) bits.push('<kbd>E</kbd> drive');
      else if (!storyLayer.enabled && wh === 'available' && Math.hypot(me.x - S.stand.x, me.y - S.stand.y) < 6) bits.push('<kbd>E</kbd> talk to the white-hot stand');
      else if(!storyLayer.working&&!sideLayer.working){
        const worker=traffic.peds.find(p=>p.serviceRole&&Math.hypot(p.x-me.x,p.y-me.y)<2.4&&p.state==='service');
        const service=traffic.cars.find(c=>c.service&&c.speed<.4&&Math.hypot(c.x-me.x,c.y-me.y)<3.6);
        if(worker||service){const role=worker?.serviceRole||service.service;bits.push(role==='fire'?'<kbd>E</kbd> enter fire truck':'<kbd>E</kbd> talk · '+esc(CITY_SERVICE[role].label));}
      }
      if (!driving&&!nearCar&&!shopOpen) { const sh = shopAt(SHOPS, me.x, me.y, 3.5); if (sh) bits.push(`<kbd>E</kbd> ${esc(sh.label)}${sh.lit ? '' : ' (closed)'}`); }
      if (job) bits.push(`<b>Delivery</b> · ${esc(job.offer.to.address)} · ${jobClock(job.remaining)}${job.remaining < 0 ? ' late' : ''} · $${job.value}`);
      if (w.mag) bits.push(`${esc(w.label)} ${arsenal.reloading ? 'reloading…' : arsenal.ammo[w.id] + '/' + w.mag}`);
      const html = bits.join(' · ') + (heat != null ? `<div id="ow-heat"><i style="width:${heat.toFixed(0)}%"></i></div>` : '');
      if (html !== status._html) { status.innerHTML = html; status._html = html; }
      if (police.wanted.stars && !driving && me.speed < .3 && !keys.has('x') && !status._surrHint) { status._surrHint = true; toast('Hold X with police nearby to surrender (smaller fine).', 4000); }
      renderWanted();
      refreshVitals();
      hurtFx.style.opacity = Math.min(.8, police.flash * 2.2 + (police.health < 25 ? .25 + .1 * Math.sin(now * 5) : 0)).toFixed(2);
      if (!menu.hidden) $('ow-ringo-state').textContent = '— ' + ringo.status+(ringo.assist.cooldown>0?' · Pounce rests '+Math.ceil(ringo.assist.cooldown)+'s':'');
    },
    // Over-the-shoulder offset (metres to the right of the head) for the walking camera.
    get shoulder() { return driving ? 0 : arsenal.current !== 'unarmed' ? .75 : .45; },
  };
  renderWanted();
  // The static Ringo prop is replaced by the companion.
  if (gps) gps.padMapDeferred = true; // LB: tap = map (handled above), hold = weapon wheel
  const hideProp = () => { const g = scene.getObjectByName('shared-world'); g?.traverse(o => { if (o.userData?.id === 'lp.ringo') o.visible = false; }); };
  setInterval(hideProp, 2000);
  return ow;
}
