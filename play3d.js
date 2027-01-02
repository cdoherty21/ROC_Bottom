import {assessedHouseFamily, assessedCommercialTheme} from './architecture_core.js?v=5abae64f22';
import {FailureStateManager,failureOverlay} from './failure_state.js?v=5abae64f22';
import {createFailureBody} from './failure_body.js?v=5abae64f22';
import {createRailRide} from './rail_ride.js?v=5abae64f22';
import {AMTRAK,FAIRPORT} from './rail_core.js?v=5abae64f22';
import {createRailway,buildRailTile,onRailBed,drawRailMap} from './rail3d.js?v=5abae64f22';
import {verticalFov,visualGrade} from './optics.js?v=5abae64f22';
import {lens,grain} from './lens.js?v=5abae64f22';
import {coat,air,coatScene,wear,setSunlight} from './surface.js?v=5abae64f22';
import {ShaftPass} from './shafts.js?v=5abae64f22';
import {SnowVolumePass} from './weather_volume.js?v=5abae64f22';
import {mountRiverside,maskRiversideGround} from './public_interior3d.js?v=5abae64f22';
import {localRiverside,insideRiverside,RIVERSIDE} from './public_interior.js?v=5abae64f22';
import {mountSibley,mercantileDoor} from './sibley.js?v=5abae64f22';
import {interiors} from './interiors.js?v=5abae64f22';
import {GREG_DEPOT,depotCleared,gregDoorNear,buildGregDepot} from './greg_depot.js?v=5abae64f22';
import {STORY_INTERIORS} from './story_interior_core.js?v=5abae64f22';
import {createStoryInteriorRuntime} from './story_interior_runtime.js?v=5abae64f22';
import {ACT_ONE_SITES,MARIO_LAWN} from './story_act_one.js?v=5abae64f22';
import {createSubway} from './subway3d.js?v=5abae64f22';
import {createFictionalSewers} from './sewer_scene.js?v=5abae64f22';
import {UtilityStreetscape} from './utility3d.js?v=5abae64f22';
// ROC Bottom 3D street test: streamed county chunks + downtown LiDAR/aerial detail, third-person character.
// World coordinates are metres east (x) / north (y) of the ROC origin; Three.js uses x east, y up, z south.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import RAPIER from './vendor/rapier.js?v=5abae64f22';
import {RapierWorld,RapierDriveAdapter,RenderedGround} from './rapier_world.js?v=5abae64f22';
await RAPIER.init();
let physicsSceneRevision=0,physicsStaticKey=null;
const physics=new RapierWorld(RAPIER,rings=>THREE.ShapeUtils.triangulateShape(rings[0].map(p=>new THREE.Vector2(...p)),rings.slice(1).map(r=>r.map(p=>new THREE.Vector2(...p)))));

import {decodeHDR} from './roc_hdr.js?v=5abae64f22';
import {EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, GTAOPass, SMAAPass} from './vendor/three_addons.js?v=5abae64f22';
import {LOOKS, PICKABLE, BUILDINGS, PROPS, TILE, paintTile, paintMask, lookKey, AUTO_BLANK, FITTED, CROWNS} from './reference_looks.js?v=5abae64f22';
import {initPhotoreal, photoreal, photorealAround, photorealActive, photorealCovers, photorealPaving, photorealUnmapped, photorealLandmark, tickPhotoreal, photorealStats} from './photoreal3d.js?v=5abae64f22';
import {signMesh} from './signs3d.js?v=5abae64f22';
import {BASIS, boards, civicExteriorKind, civicFacadePanels, civicExteriorBoards, describe, inside, isBusiness, sameAddress} from './city_places.js?v=5abae64f22';
import {makeCrown, updateCrowns, eastmanHQ, sibleySquare, sibleyClock, plazaMast} from './landmarks3d.js?v=5abae64f22';
import {RECON, listReconstructions, loadReconstructions} from './recon3d.js?v=5abae64f22';
import {isHouse, planHouse, buildHouses, blockFamily, storeysFor, roofColourFrom} from './houses3d.js?v=5abae64f22';
import {mediumPhotoSurface} from './medium_building_photo.js?v=5abae64f22';
import {faceWeather,wearVertex} from './facade_weathering_core.js?v=5abae64f22';
import {rooftopUnits, rooftopMesh} from './rooftop_core.js?v=5abae64f22';
import {estimatedRoof, roofPhotoTone, MEDIUM_SOURCE, regionalHouseFamily, representativeHouseWall} from './medium_building_core.js?v=5abae64f22';
import {photoOpenings, photoStrips, facadeLayout, mappedWall, streetEntrance, powersBands, powersTower, bankEntrance, libertyWall, sibleyParts, sibleyWall, mappedColour, finishEvidence} from './facade_layout.js?v=5abae64f22';
import {crispWall, applyFacadeFx, disableFacadeFx, FX} from './facade_fx.js?v=5abae64f22';
import {SharedWorld} from './shared3d.js?v=5abae64f22';
import * as Water from './water3d.js?v=5abae64f22';
import {createOpenWorld} from './open_world.js?v=5abae64f22';
import {parkingPlan} from './parking_layout.js?v=5abae64f22';
import {underpassAt,underpassFloor,underpassClip,underpassIntersects,underpassSupport,underpassBands,underpassRoofTop,underpassRoofEdge,underpassCurbs,underpassPaint,underpassUnderside} from './underpass_core.js?v=5abae64f22';
import {conformTerrainTriangle, terrainMeshHeight,seamCellTriangles,terrainNeedsSeamConform,prepareAdaptiveTerrain, barrierRing, spatialCells, cellItems} from './road_grade_core.js?v=5abae64f22';
import {CHARACTER,COLLISION_GROUPS,capsuleHitsPrism,pointHitsPrism,polygonHitsPrism,ringBounds,hullRing,fixturePrism,sweepMove,breakawayKey,lightTreeBreakaway} from './collision_core.js?v=5abae64f22';
import {createShell, worldFrameMode, createActorStartupGate} from './game_shell.js?v=5abae64f22';
import {previewMissionFromQuery,normalStoryURL} from './story_menu.js?v=5abae64f22';
import {GameClock, skyAt, density, START_HOUR, SAVE_KEY, readSave} from './world_sim.js?v=5abae64f22';
import {Weather, SNOW, NIGHT, WET, SIGHT, snowify, WET_SKY_TOP, WET_SKY_HORIZON} from './weather.js?v=5abae64f22';
import {Radio} from './radio.js?v=5abae64f22';
import {Life} from './life.js?v=5abae64f22';
import {mainCurbPlan, curbPanels, roadJunctions} from './curb_layout.js?v=5abae64f22';
import {facesNorth, streetEdges, ccw as curbRing} from './kit_core.js?v=5abae64f22';
import {Dressing, lampGlow, frameLanterns, tickStreet, parkedCars, lotParkedCars, tickParked} from './street_detail.js?v=5abae64f22';
import {GroundLightLayer} from './ground_light3d.js?v=5abae64f22';
import {addRoadSurfaceDetails,pavedReceiver,projectPavedPaint} from './road_surface3d.js?v=5abae64f22';
import {touchesLight,POOL_RADIUS} from './lamp_receiver_core.js?v=5abae64f22';
import {tickProps, loadProps, hasProp, placeProps as placeScanned} from './props3d.js?v=5abae64f22';
import {addSurveyObjects,tickSurveyObjects,surveyDetailStats,loadSurveyArt,tipMeter} from './survey_objects3d.js?v=5abae64f22';
import {streetFixtureStyle,fixtureLampHeads} from './street_fixture_style.js?v=5abae64f22';
import {treeTrunkRadius,inferredLandscapeTree,landscapeTreeGround} from './vegetation_core.js?v=5abae64f22';
import {mergedPoints, observedAt, candidates as signalCandidates} from './street_asset_core.js?v=5abae64f22';
import {regionalPoleCandidates, ordinaryRoadType} from './regional_poles.js?v=5abae64f22';
import {farmland,groundCover,groundSquare} from './groundcover3d.js?v=5abae64f22';
import {applyMarketHardstand} from './market_hardstand.js?v=5abae64f22';
import {registerTurf,tickGrass,setGrassScan,groundGrass} from './foliage3d.js?v=5abae64f22';
import {addRoadVerges} from './road_verge3d.js?v=5abae64f22';
import {vergeContains} from './road_verge_core.js?v=5abae64f22';
import {registerCrops,unregisterCrops,tickCrops,cropGroundMaterial,cropStats,setCropsEnabled} from './crop3d.js?v=5abae64f22';
import {turfNeedsConform} from './vegetation_core.js?v=5abae64f22';
import {plantTrees, leafLitter, litterTexture, leafTexture, tickTrees, settleHeights, treePits, tipTree} from './tree3d.js?v=5abae64f22';
import {flagstones, flagAngle, flagUV, kerbFinish} from './sidewalk.js?v=5abae64f22';
import {applyNeighborhoodEvidence,reviewedNoSidewalk} from './neighborhood_evidence.js?v=5abae64f22';
import {applyRossmanSurfaces,reviewedRossmanNoSidewalk,rossmanHouseProfile} from './rossman_evidence.js?v=5abae64f22';
import {addPuddles, addLowRelief, updateReflection} from './wet_reflect.js?v=5abae64f22';
import {attach as attachRelief, detach as detachRelief, RELIEF as STREET_RELIEF} from './relief3d.js?v=5abae64f22';
import {build as buildDefects} from './defects3d.js?v=5abae64f22';
import {initPavement, attachPavement, detachPavement, pave, GRAIN, PAVE} from './pavement3d.js?v=5abae64f22';
import {wallIndex,wallAt,wallGround,wallSplit} from './wall_core.js?v=5abae64f22';
import {buildWalls,wallClip} from './walls3d.js?v=5abae64f22';
import {skyFill,buildHighwayVisuals,weatherHighwayBarrier,showHighwayWear} from './highway_visuals3d.js?v=5abae64f22';
import {roadVisualIndex, highwayLayout, highwayPaintIndex} from './highway_visual_core.js?v=5abae64f22';
import {FAMILIES as CITY, classify, lookOf, zoneEligible} from './city_families.js?v=5abae64f22';
import {FormBatch, tickForms} from './forms3d.js?v=5abae64f22';
import {KIT, KIT_SPECS, buildKit, MAIN_STREET, mainStreetSpec, streetHeight} from './kit3d.js?v=5abae64f22';
import {loadHumanoid, loadNativeHumanoids, humanoidReady, makeSkinned, ClipAnimator} from './humanoid.js?v=5abae64f22';
import {demoCar,BODIES} from './car_core.js?v=5abae64f22';
import {setCarQuality, tickCars, releaseShowroomCar,carModel} from './car3d.js?v=5abae64f22';
import {createMover, stepMover, knockDown, keyboardWalkIntent, moverFloor} from './locomotion.js?v=5abae64f22';
import {CameraRig} from './camera_rig.js?v=5abae64f22';
import {createFlight, RAMP} from './flight3d.js?v=5abae64f22';
import {createStreetHorizon} from './street_horizon3d.js?v=5abae64f22';
import {streetHorizonProfile} from './street_horizon_core.js?v=5abae64f22';
import {Footsteps,snowFootstepSurface,configureSound,quietWorld,failureLowPass,soundCue,uiSound,sceneAudio,setAudioQuality,audioDiagnostics} from './sfx.js?v=5abae64f22';
import {makeHuman, Animator, CONNOR} from './connor.js?v=5abae64f22';

const $ = id => document.getElementById(id);
import {pickReviewPosition, reviewPoint} from './review_location.js?v=5abae64f22';
import {createReviewControls} from './review_controls.js?v=5abae64f22';
const qs = new URLSearchParams(location.search);
const storyPreview=previewMissionFromQuery(qs);
const sibleyTour=qs.get('tour')==='sibley';
const REVIEW = reviewPoint(qs.get('review'));
// Standalone garage. Stop before city startup so browsing spends no map or save budget.
import {vehicleModel as showroomModel} from './vehicles.js?v=5abae64f22';
if(qs.get('drive')==='garage'&&!REVIEW&&!sibleyTour){
  const dialog=document.createElement('dialog');
  dialog.id='rocGarage';
  dialog.innerHTML=`<style>
  #rocGarage{color:#faf7ee;background:#101417;box-sizing:border-box;max-width:none;max-height:none;width:100vw;height:100dvh;border:0;margin:0;padding:clamp(14px,3vw,46px);font:16px Arial,sans-serif;overflow:auto;color-scheme:dark;display:flex;flex-direction:column;gap:12px;text-align:left}
  #rocGarage *{box-sizing:border-box}
  #rocGarage header,#rocGarage footer,#rocGarage section{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  #rocGarage strong{font:bold italic clamp(20px,3vw,36px) Arial;letter-spacing:-1px}
  #rocGarage small{font:bold 11px Arial;letter-spacing:1.6px;color:#ffbf56;text-transform:uppercase}
  #rocGarage a{color:#ebe9df;text-decoration:none;font-weight:bold}
  #rocGarage select,#rocGarage button{margin:0;padding:11px;border:1px solid #4c5055;border-radius:5px;background:#20272d;color:white;font:600 16px Arial;cursor:pointer}
  #rocGarage label{min-width:0;flex:1;display:grid;gap:5px}
  #rocGarage select{width:100%;min-width:0}
  #rocGarage article{position:relative;flex:1;min-height:196px;overflow:hidden;border-radius:9px;background:radial-gradient(ellipse at 50% 65%,#7d8791,#384147 55%,#1b2227)}
  #rocGarage canvas{display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
  #rocGarage aside{position:absolute;bottom:9px;left:14px;font:12px Arial;color:#eee;pointer-events:none}
  #rocGarage output{font:bold 15px Arial;color:#cbd3d9;line-height:1.6}
  #rocGarage #roadTest{padding:15px 24px;border-radius:5px;background:#ffbd51;color:#15181b;text-transform:uppercase;letter-spacing:1px}
  @media(max-height:580px){#rocGarage{padding:10px 18px;gap:6px}#rocGarage strong{font-size:19px}#rocGarage select,#rocGarage button,#rocGarage #roadTest{padding:7px}#rocGarage article{min-height:175px}#rocGarage>small:last-child{display:none}}
  @media(max-width:550px){#rocGarage{gap:10px}#rocGarage #roadTest{width:100%;text-align:center}#rocGarage section{gap:8px}#rocGarage aside{font-size:11px}}
  </style>
  <header><strong>ROC BOTTOM &nbsp; / &nbsp; GARAGE</strong><a href="./">Main menu</a></header>
  <small data-count></small>
  <section><label><small>Make</small><select aria-label="Make"></select></label><label><small>Model</small><select aria-label="Model"></select></label></section>
  <article><canvas aria-label="3D vehicle preview"></canvas><aside>Drag to rotate</aside></article>
  <section><button aria-label="Previous vehicle">←</button><strong data-title></strong><button aria-label="Next vehicle">→</button></section>
  <footer><output></output><a id="roadTest">Test drive →</a></footer>
  <small style="color:#abb5bb;letter-spacing:.6px">Fictional models · Test drives leave your save untouched</small>`;
  document.body.append(dialog);dialog.showModal();
  dialog.querySelector('select').focus();
  dialog.oncancel=e=>{e.preventDefault();location.assign('./')};
  const [make,model]=dialog.querySelectorAll('select'), stage=dialog.querySelector('article'),surface=dialog.querySelector('canvas');
  const cars=Object.keys(BODIES).filter(k=>BODIES[k].make).sort((a,b)=>BODIES[a].label.localeCompare(BODIES[b].label));
  const makes=[...new Set(cars.map(k=>BODIES[k].make))];
  dialog.querySelector('[data-count]').textContent=makes.length+' makes   /   '+cars.length+' models';
  for(const m of makes)make.add(new Option(m,m));
  const view=new THREE.WebGLRenderer({canvas:surface,alpha:true,antialias:true});
  view.setPixelRatio(Math.min(1.5,devicePixelRatio));view.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(30,1,.05,60);
  scene.add(new THREE.HemisphereLight(0xe7f3ff,0xccb49f,1.8));
  for(const [x,y,z,c,i] of [[3,6,4,0xfff3da,2.7],[-4,3,-4,0xd4eaff,2.4]]){
    const key=new THREE.DirectionalLight(c,i);key.position.set(x,y,z);scene.add(key);
  }
  let car,angle=.94,frame=0,previous;
  function draw(){
    frame=0;
    const w=stage.clientWidth,h=stage.clientHeight,s=BODIES[model.value];
    if(!w||!h||!car)return;
    if(surface.width!==Math.floor(w*view.getPixelRatio())||surface.height!==Math.floor(h*view.getPixelRatio()))view.setSize(w,h,false);
    cam.aspect=w/h;cam.updateProjectionMatrix();
    const radius=Math.hypot(s.len,s.width)*.5;
    const distance=Math.max(1.74*radius+2.38*s.height,4.45*radius/cam.aspect);
    cam.position.set(Math.sin(angle)*distance,s.height*.48+distance*.176,Math.cos(angle)*distance);
    cam.lookAt(0,s.height*.42,0);tickCars();view.render(scene,cam);
  }
  const redraw=()=>{if(!frame)frame=requestAnimationFrame(draw)};
  function choose(id){
    const s=BODIES[id],d=demoCar(id);
    make.value=s.make;model.replaceChildren();
    for(const k of cars)if(BODIES[k].make===s.make)model.add(new Option(BODIES[k].model,k));
    model.value=id;
    if(car){scene.remove(car);releaseShowroomCar(car);}
    car=showroomModel(d.kind,d.color,d.variant,{parked:true,far:false});
    scene.add(car);
    dialog.querySelector('[data-title]').textContent=s.model;
    dialog.querySelector('output').textContent=Math.round(s.tune.power/745.7)+' hp   /   '+window.ROCUnits.weight(s.tune.mass)+'   /   '+(s.electric?'Electric':s.kind==='pickup'?'Pickup':s.rear==='deck'&&s.seams.length===2?'Coupe':s.kind.toUpperCase());
    const url=new URL(location.href);url.searchParams.set('drive',id);url.searchParams.set('start','0');
    dialog.querySelector('#roadTest').href=url.href;
    const here=new URL(location.href);here.hash=id;history.replaceState(null,'',here.href);redraw();
  }
  make.onchange=()=>choose(cars.find(k=>BODIES[k].make===make.value));
  model.onchange=()=>choose(model.value);
  dialog.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>choose(cars[(cars.indexOf(model.value)+2*i-1+cars.length)%cars.length]));
  surface.onpointerdown=e=>{previous=e.clientX;surface.setPointerCapture(e.pointerId)};
  surface.onpointermove=e=>{if(surface.hasPointerCapture(e.pointerId)){angle-=(e.clientX-previous)*.012;previous=e.clientX;redraw()}};
  new ResizeObserver(redraw).observe(stage);
  const wanted=location.hash.slice(1);choose(cars.includes(wanted)?wanted:'stradaSV');
  // Selection links navigate to the normal game entry point in a fresh document.
  await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
}
const driveDemo=REVIEW||sibleyTour?null:demoCar(qs.get('drive'));
let reviewControls=null;
const reviewChanges=new Map();
const reviewStorage=REVIEW||driveDemo||storyPreview ? { getItem:key=>reviewChanges.has(key)?reviewChanges.get(key):localStorage.getItem(key),
  setItem:(key,value)=>reviewChanges.set(key,String(value)) } : undefined;
const ChunkStream = window.ChunkStream, ROCControls = window.ROCControls;
const NEWS = [
  'ROC 585 FM — Downtown now available in three dimensions. The potholes are, regrettably, also three dimensional.',
  'ROC 585 FM — Weather: lake-effect shadows expected between the tall buildings and your plans for the day.',
  'ROC 585 FM — The Inner Loop would like everyone to know it was filled in, not forgotten.',
  'ROC 585 FM — Reminder: Main Street is longer on foot than it looked from the parking ramp.',
  'ROC 585 FM — A pigeon has been elected to the Downtown Revitalization Committee. Turnout was high.'];

// ---------------------------------------------------------------------------
// Renderer, scene, lighting

const canvas = $('view');
const profileName = qs.get('profile') || 'Laptop';
const HOLD = qs.get('hold') === '1'; // pictures only (tools/roc_regress.js run): keep every effect on however slow this machine is
// Quality: Auto (default; adapts resolution to the measured frame rate) or Low (no real-time shadows, smaller
// view, fewer tree cards, no antialiasing). Saved in this browser; O switches it in game.
const QUALITY_KEY = 'roc.quality.v1';
// Post-processing owns MSAA in Auto. Allocating another multisampled canvas
// underneath it wastes memory, especially on high-DPI integrated graphics.
const renderer = new THREE.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'});
function defaultQuality() {
  if(profileName!=='Laptop'||HOLD)return 'auto';
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
  return /Intel.*(?:UHD|HD) Graphics|SwiftShader|llvmpipe/i.test(gpu)?'low':'auto';
}
const choice=qs.get('quality') || localStorage.getItem(QUALITY_KEY);
const qualityMode=['auto','low'].includes(choice)?choice:defaultQuality();
const LOW = qualityMode === 'low';
setCarQuality(LOW);
const QUALITY = LOW
  ? {radius: 1, max_chunks: 9, ram_mb: 96, shadow: 0, pixelRatio: 1.25, shadowSpan: 0, trees: true, terrainStep: 2, treeDetail: 0, treeCards: 6, low: true}
  : profileName === 'Workstation'
  ? {radius: 4, max_chunks: 81, ram_mb: 512, shadow: 4096, pixelRatio: 2, shadowSpan: 220, trees: true, terrainStep: 1, treeDetail: 1, msaa: 4}
  : {radius: 2, max_chunks: 25, ram_mb: 160, shadow: 2048, pixelRatio: 1.5, shadowSpan: 140, trees: true, terrainStep: 2, treeDetail: 0, msaa: 4};
if (qs.get('trees') === '0') QUALITY.trees = false;
// Bound total shaded pixels, even when Windows scaling or a 4K panel reports a high DPR.
function lowCap(w,h) {
  return Math.min(devicePixelRatio||1,1.5,Math.sqrt(1100000/Math.max(1,w*h)));
}
const initialCap=LOW&&!HOLD?lowCap(canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight):QUALITY.pixelRatio;
let currentPixelRatio=Math.min(devicePixelRatio||1,initialCap,QUALITY.pixelRatio);
renderer.setPixelRatio(currentPixelRatio);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = !LOW;
renderer.shadowMap.autoUpdate = profileName==='Workstation';
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const rail = createRailway(scene,LOW,groundAt);
window.RegionMap.drawRail = (...args) => drawRailMap(...args,rail);
const utilityStreetscape=new UtilityStreetscape(scene,{low:LOW});let utilityRevision=-1;
// Detailed map streaming stays at the existing quality radius. The street
// camera has a longer, cheap visual-only horizon backed by the far map pack.
const viewDistance = QUALITY.radius * 256 + 160;
const streetViewDistance=streetHorizonProfile(LOW,profileName==='Workstation').range;
let streetHorizon=null,streetHorizonBlend=0;
const streetFogRange=()=>viewDistance+(streetViewDistance-viewDistance)*streetHorizonBlend;
const HAZE = new THREE.Color(0xd3dde6);
scene.fog = new THREE.Fog(HAZE, viewDistance * 0.45, viewDistance);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, streetViewDistance + 400);

// Original precomputed periodic six-octave noise. It encodes density plus
// two slope channels so billowy cloud lighting needs only one sample per
// field; asynchronous load with the existing procedural sky as fallback.
const cloudFieldFallback = new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
cloudFieldFallback.needsUpdate=true;
// Sky dome: vertical gradient (horizon haze to deep blue), a sun disc with a soft glow, drifting clouds whose
// cover and darkness follow the weather (weather.js sets cover/cloudDark), and stars at night. All procedural.
const sky = new THREE.Mesh(new THREE.SphereGeometry(streetViewDistance + 200, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {top: {value: new THREE.Color(0x8db2da)}, bottom: {value: HAZE}, sunDir: {value: new THREE.Vector3(-.45, .8, .4).normalize()},
    sunCol: {value: new THREE.Color(0xfff5e6)}, cover: {value: .35}, cloudDark: {value: 0}, night: {value: 0}, time: {value: 0}, detail: {value: LOW ? 0 : 1}, cloudField:{value:cloudFieldFallback}, cloudReady:{value:0}},
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top, bottom, sunDir, sunCol; uniform float cover, cloudDark, night, time, detail, cloudReady; uniform sampler2D cloudField; varying vec3 p;
    // Cheap non-periodic hash (no trigonometric noise in the cloud field).
    float h(vec2 q){
      vec3 a=fract(vec3(q.xyx)*.1031); a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float n(vec2 q){
      vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);
    }
    // Analytic slope reuses the four noise corners; directional lighting
    // does not require another texture/noise lookup.
    vec3 nSlope(vec2 q){
      vec2 i=floor(q),f=fract(q),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
      float a=h(i),b=h(i+vec2(1,0)),c=h(i+vec2(0,1)),e=h(i+vec2(1,1));
      return vec3(mix(mix(a,b,u.x),mix(c,e,u.x),u.y),
        mix(b-a,e-c,u.y)*du.x,mix(c-a,e-b,u.x)*du.y);
    }
    vec3 atlasCloud(vec2 q){
      vec3 f=texture2D(cloudField,q/16.).rgb;
      // Image rows are flipped on WebGL upload, so the v derivative reverses.
      return vec3(f.r,(f.g-.5)*4.,-(f.b-.5)*4.);
    }
    const mat2 turn=mat2(.8,.6,-.6,.8);
    void main(){
      vec3 d=normalize(p);float e=max(0.,d.y);
      // Match the distance fog exactly at the horizon; the first 30 degrees
      // retain a pale atmospheric bank instead of an abruptly saturated dome.
      float t=pow(clamp(e*1.38,0.,1.),.78);
      vec3 col=mix(bottom,top,t);
      vec3 s=normalize(sunDir);float mu=max(dot(d,s),0.),up=smoothstep(-.05,.1,s.y);
      // Preserve the clock/weather's sun colour, bright disc and broad haze.
      float daylight=1.-smoothstep(.40,.98,night);
      col+=sunCol*(pow(mu,8.)*.13+pow(mu,64.)*.30)*up*daylight*(1.-cover*.65);
      float disc=smoothstep(.999980,.999995,mu)*up*daylight*(1.-smoothstep(.55,.9,cover));
      col=mix(col,sunCol*8.,disc);
      if(night>.01&&d.y>0.){
        // Tiny, irregular point stars rather than bright grid-cell squares.
        // Moon is an artistic sky-clock cue, not a simulated lunar ephemeris.
        vec2 g=d.xz/(d.y+.42)*210., cell=floor(g);
        float star=h(cell), seed=h(cell+7.);
        vec2 center=vec2(.23+.54*seed,.23+.54*fract(seed*17.13));
        float r=length(fract(g)-center);
        float st=step(.9945,star)*(1.-smoothstep(.055,.25,r))*(.62+.38*seed);
        float visibleNight=smoothstep(.70,1.,night)*(1.-smoothstep(.55,.97,cover));
        col+=vec3(.66,.79,1.)*st*visibleNight*smoothstep(.05,.32,e);
        float moon=smoothstep(.999973,.999993,mu)*up*visibleNight;
        col+=vec3(.38,.47,.64)*pow(mu,180.)*.04*visibleNight;
        col=mix(col,vec3(.78,.84,.94)*2.4,moon);
      }
      // Both quality modes use prefiltered fractal clouds: 4 Low / 6 Auto texture reads, no ray marches.
      // The procedural fallback retains a complete sky during asynchronous loading.
      if(d.y>-.025){
        // Curved projection widens distant cloud bands without pinching
        // the whole sky into a singularity at the horizon.
        vec2 ray=d.xz/(e+.105+sqrt(e*e+.010)*.085);
        vec2 wind=vec2(time*.0055,time*.0018);
        float distanceFade=smoothstep(-.025,.11,d.y);
        float lightAir=smoothstep(.005,.28,d.y);
        float nightBlend=night*(.7+.3*night);
        // High, wispy cirrus drift independently above the deeper banks.
        vec2 hi=turn*ray*.95+vec2(81.7,-42.9)+wind*.38;
        hi.y*=3.4;
        float wisps;
        if(cloudReady>.5){
          wisps=atlasCloud(hi*.7).x;
          if(detail>.5)wisps=.8*wisps+.2*atlasCloud(turn*hi*1.43+vec2(-7.3,15.1)).x;
        }else{
          wisps=n(hi);
          if(detail>.5)wisps=.67*wisps+.33*n(turn*hi*2.31+vec2(-7.3,15.1));
        }
        float veil=smoothstep(.52-.07*cover,.80-.07*cover,wisps)*.34;
        veil*=smoothstep(.015,.21,d.y)*(1.-.75*smoothstep(.65,1.,cover));
        vec3 highDay=mix(vec3(.80,.87,.98),sunCol,.38*up*daylight);
        vec3 highNight=mix(top,bottom,.25)*.58+vec3(.007,.009,.014);
        vec3 highCloud=mix(highDay,highNight,nightBlend);
        col=mix(col,mix(bottom,highCloud,lightAir),veil);
        // Lower cumulus/stratocumulus layer. A broad warp, three staggered
        // octaves and directional shading give big rounded bodies with
        // coherent darker undersides, not a flat pattern of white patches.
        vec2 q=ray*mix(2.6,1.65,cloudDark)+wind+vec2(-23.6,19.2);
        float density, fine; vec2 slope;
        if(cloudReady>.5){
          float broad=atlasCloud(q*.39+vec2(12.7,-5.1)).x;
          q+=(broad-.5)*vec2(1.9,-1.2);
          vec3 main=atlasCloud(q);
          vec3 secondary=atlasCloud(turn*q*.63+vec2(5.89,2.27));
          // Two independent, prefiltered fractal fields give larger puffy
          // masses with genuinely fine edge erosion, no expensive raymarch.
          density=.75*main.x+.25*secondary.x+(broad-.5)*.12;
          fine=main.x;
          slope=.75*main.yz+.25*.63*(mat2(.8,-.6,.6,.8)*secondary.yz);
          if(detail>.5){vec3 f=atlasCloud(turn*q*1.83+vec2(2.7,9.4));density+=.10*(f.x-.5);slope+=f.yz*.12;}
        }else{
          float broad=n(q*.46+vec2(12.7,-5.1));q+=(broad-.5)*vec2(1.3,-.95);
          vec3 sampleCloud=nSlope(q);vec2 q2=turn*q*2.11+vec2(17.2,8.9),q3=turn*q2*3.73+vec2(-8.4,11.5);
          vec3 secondary=nSlope(q2);fine=n(q3);
          density=.46*sampleCloud.x+.32*secondary.x+.22*fine+(broad-.5)*.09;
          if(detail>.5)density=.93*density+.07*n(turn*q3*2.31+vec2(2.7,29.4));
          slope=.46*sampleCloud.yz+.34*2.11*(mat2(.8,-.6,.6,.8)*secondary.yz);
        }
        float threshold=mix(.725,.235,cover);
        if(cloudReady>.5)threshold=mix(.635,.33,cover);
        float alpha=smoothstep(threshold-.025,threshold+.055,density)*distanceFade;
        float core=smoothstep(threshold+.022,threshold+.17,density);
        vec3 normal=normalize(vec3(-slope.x,.78,-slope.y));
        float lambert=clamp(dot(normal,s),0.,1.);
        float rim=(1.-core)*pow(mu,16.)*daylight;
        float light=clamp(.32+lambert*.58-core*.20+rim*.26+(fine-.5)*.12,0.,1.);
        vec3 shade=mix(vec3(.20,.25,.33),mix(top,bottom,.35)*.48,cloudDark);
        vec3 lit=mix(vec3(1.02,1.04,1.06),sunCol*1.10+vec3(.03),.48*up*daylight);
        lit=mix(lit,mix(top,bottom,.70)+vec3(.04),cloudDark*.93);
        lit*=1.-.32*smoothstep(.60,.9,cloudDark);
        vec3 cloud=mix(shade,lit,light);
        cloud+=sunCol*rim*.24*up*(1.-cloudDark);
        // distant cloud bases melt into the same fog/horizon colour;
        // nights keep deep blue cloud silhouettes with restrained city glow.
        vec3 nightCloud=mix(top*.55,bottom*.88,.40)
          +vec3(.012,.014,.019)*(1.-cloudDark*.38)*(.42+.58*light);
        // Restrained warm city glow on the underside of low cloud near the
        // horizon; no extra light or geometry is emitted into the world.
        nightCloud+=vec3(.020,.012,.006)*(1.-lightAir)*(.3+.7*cover);
        cloud=mix(cloud,nightCloud,nightBlend);
        cloud=mix(bottom,cloud,lightAir);
        col=mix(col,cloud,alpha*.96);
      }
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
sky.renderOrder = -1;
new THREE.TextureLoader().load(new URL('./vendor/sky-cloudfield.png',import.meta.url).href,texture=>{
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.colorSpace=THREE.NoColorSpace;texture.needsUpdate=true;
  sky.material.uniforms.cloudField.value=texture;sky.material.uniforms.cloudReady.value=1;
  cloudFieldFallback.dispose();
},undefined,()=>{}); // offline/broken atlas: the original analytic fallback stays visible

// Ground underlay: a plain ground disc 40 m below the camera, drawn after the sky and before everything else,
// without depth. Map blocks that have not streamed in yet (or lie past the detail area) show ground and haze
// instead of a hole through to the sky dome; loaded terrain always draws over it.
const underlay = new THREE.Mesh(new THREE.CircleGeometry(streetViewDistance + 150, 48).rotateX(-Math.PI / 2),
  new THREE.MeshLambertMaterial({color: 0x5f6258, depthTest: false, depthWrite: false, fog: true}));
underlay.renderOrder = -.5; underlay.frustumCulled = false; underlay.name = 'underlay';
const skyUniforms = () => { const u = sky.material.uniforms; u.time.value = performance.now() / 1000; u.sunDir.value.copy(SUN_DIR); u.night.value = NIGHT.value; u.sunCol.value.copy(sun.color); };
scene.add(sky); scene.add(underlay);

const probe = new THREE.LightProbe(); scene.add(probe);
const sun = new THREE.DirectionalLight(0xfff5e6, 2.2);
const SUN_DIR = new THREE.Vector3(-0.45, 0.8, 0.4).normalize(); // afternoon sun from the south-west
sun.castShadow = !LOW;
if (!LOW) sun.shadow.mapSize.set(QUALITY.shadow, QUALITY.shadow);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -QUALITY.shadowSpan; sc.right = sc.top = QUALITY.shadowSpan; sc.near = 1; sc.far = 900;
sun.shadow.bias = -.000085; sun.shadow.normalBias = .042; sun.shadow.radius = 1.55;
scene.add(sun, sun.target);

// Keep radiance linear through bloom and the optical pass. Transform once.
let composer=null, bloom=null, ao=null, optics=null, shafts=null, snowVolume=null, streetMM=38;
function setupPost() {
  if (LOW || composer) return;
  const w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720;
  // MSAA inside the post chain (the canvas's own antialiasing is bypassed by the composer): smooth
  // geometry edges, and with alpha-to-coverage, soft leaf edges instead of stair-stepped cut-outs.
  const pr = renderer.getPixelRatio(), rt = new THREE.WebGLRenderTarget(w * pr, h * pr, {type: THREE.HalfFloatType, samples: QUALITY.msaa || 0});
  rt.depthTexture = new THREE.DepthTexture(w * pr, h * pr); // read by the light shafts; leaves and railings are in it
  composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
  shafts = new ShaftPass({sun, sunDir: SUN_DIR, camera, extinction: air, blocked: () => !!scene.userData.under, range: QUALITY.shadowSpan * .8, steps: profileName === 'Workstation' ? 20 : 10});
  composer.addPass(shafts);
  snowVolume = new SnowVolumePass({camera,weather:()=>WEATHER,groundAt:(x,y)=>groundAt(x,y),blocked:()=>!!(scene.userData.under||storyInterior?.active||subway?.active||FLIGHT?.active)});
  composer.addPass(snowVolume);
  // Ambient occlusion: contact shadows where walls meet pavement, under sills and cornices, around
  // lamp bases and tree trunks. This is what makes geometry look grounded instead of pasted on.
  try {
    ao = new GTAOPass(scene, camera, w / 2, h / 2);
    const aoSize = ao.setSize.bind(ao); ao.setSize = (sw, sh) => aoSize(Math.max(1, sw / 2), Math.max(1, sh / 2)); // half resolution: soft AO at a quarter of the cost
    ao.updateGtaoMaterial({radius: .72, distanceExponent: 1.65, thickness: .32, scale: 1, samples: 12});
    ao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 3, rings: 2, samples: 12});
    ao.blendIntensity = .66; composer.addPass(ao);
    // GTAO draws its normal/depth pass without alpha testing, so leaf cards, glow pools and water would
    // occlude as solid squares: leave cut-out and transparent things out of that pass.
    ao._overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse(o => { if (o.visible && (o.isPoints || o.isLine || o.isLine2 || o.isSprite || o.material?.alphaTest > 0 || o.material?.transparent)) { o.visible = false; cache.push(o); } });
    };
  } catch (e) { console.warn('Ambient occlusion unavailable', e); ao = null; }
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .07, .38, 1.12); composer.addPass(bloom);
  if(ao?.depthTexture){
    optics=new ShaderPass(lens);
    optics.uniforms.zBuffer.value=ao.depthTexture;
    composer.addPass(optics);
  }
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());
  composer.addPass(new ShaderPass(grain));
  resize();
}
let REFLECT_ON = true;
let renderDirty = true, worldWarmed = false, lastPresented = -Infinity, lastFrameMode = 'hidden';
function prepareStreaming() {
  // Visual only: actual loaded chunks replace their coarse copies atomically.
  // Airport flight has its own larger landscape, so never draw both.
  streetHorizon?.tick(camera.position.x,-camera.position.z,chunks,me.ready&&!!(REVIEW||SHELL?.playing)&&!FLIGHT?.active&&!(FLIGHT?.wide>0)&&!scene.userData.under);
  // Keep the original near haze until the asynchronous far map is ready. No
  // loading barrier, and ease the longer sightline in rather than pop it.
  const target=streetHorizon?.ready?1:0;
  streetHorizonBlend+=(target-streetHorizonBlend)*Math.min(1,camDt*3);
  if(Math.abs(target-streetHorizonBlend)<.002)streetHorizonBlend=target;
  // The haze follows the longer sightline, or the distant skyline stays a white silhouette. In steps: each one relights the scene.
  if(WEATHER&&me.ready&&!FLIGHT?.active&&!(FLIGHT?.wide>0)&&!scene.userData.under){
    const d=streetFogRange();if(Math.abs(d-WEATHER.api.viewDistance)>60||streetHorizonBlend===target&&d!==WEATHER.api.viewDistance){WEATHER.api.viewDistance=d;WEATHER.apply();}
  }
  if (QUALITY.trees) tickTrees(scene, camera, {woodMat: TRUNK, leafMat: CROWN, low: LOW, shadows: !LOW,winter:WEATHER?.season==='winter'});
  tickGrass(scene,camera,{low:LOW,dt:camDt,season:WEATHER?.season,enabled:QUALITY.trees});
  tickCrops(scene,camera,{low:LOW,season:WEATHER?.season,enabled:QUALITY.trees});
  sibleyHall.tick(camera,me);
  riversideHall.tick(camera,me);
  tickPhotoreal(camera); tickProps(camera); tickSurveyObjects(camera,{low:LOW}); tickPlace(performance.now());
}
function present() {
  prepareStreaming();
  if (LOW) frameLanterns(camera);
  coatScene(scene,LOW);
  const su = sky.material.uniforms, metered = probe.userData.meter;
  setSunlight(SUN_DIR, sun.color, {night: NIGHT.value, cover: su.cover.value});
  Water.SUNNY.value = metered ? (1 - NIGHT.value) * metered.direct * Math.max(0, SUN_DIR.y) / Math.max(1e-6, metered.direct * Math.max(0, SUN_DIR.y) + metered.sky) : 0;
  shafts?.prepare();
  snowVolume?.prepare();
  // Both depth-dependent effects read the original RenderPass depth.
  if(snowVolume?.enabled&&shafts?.enabled)snowVolume.enabled=false; // existing sunlight shafts take priority
  if (optics) {
    const u=optics.uniforms;
    u.hasDepth.value=ao.enabled;
    u.pixel.value.set(1/canvas.width,1/canvas.height);
    u.cameraRange.value.set(camera.near,camera.far);
    u.focal.value=18/(camera.aspect*Math.tan(camera.fov*Math.PI/360));
    u.aperture.value=5.6-2.8*NIGHT.value;
  }
  KIT.night.value = NIGHT.value; tickForms(NIGHT.value);
  updateCrowns(WEATHER ? (WEATHER.targetNight ?? NIGHT.value) : 0); LITTER.visible = (WEATHER?.season || 'fall') === 'fall'; if (!LOW && me.ready) updateReflection(renderer, scene, camera, groundAt(me.x, me.y), REFLECT_ON); if (composer) { if (bloom) bloom.strength = .055 + .055 * NIGHT.value; composer.render(); } else renderer.render(scene, camera); }
const rendererSize = new THREE.Vector2();
let composerSizing=null;
function resize() {
  renderDirty = true;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if(LOW&&!HOLD && w && h){
    const cap=lowCap(w,h);
    const ratio=Math.min(cap,Math.max(cap*.7,currentPixelRatio));
    if(ratio!==currentPixelRatio){currentPixelRatio=ratio;renderer.setPixelRatio(ratio);}
  }
  // ResizeObserver, startup and quality scaling can report the same size.
  // Three's setSize writes canvas.width/height even at identical dimensions,
  // which resets the drawing buffer. Never recreate it unless either the
  // renderer's logical size or the real pixel dimensions changed.
  const pr=renderer.getPixelRatio();renderer.getSize(rendererSize);
  if(rendererSize.x!==w||rendererSize.y!==h||canvas.width!==Math.floor(w*pr)||canvas.height!==Math.floor(h*pr))renderer.setSize(w,h,false);
  if(composer){
    const old=composerSizing?.composer===composer?composerSizing:null;
    if(!old||old.pr!==pr)composer.setPixelRatio(pr);
    if(!old||old.w!==w||old.h!==h)composer.setSize(w,h);
    composerSizing={composer,pr,w,h};
  }
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);

// ---------------------------------------------------------------------------
// Procedural facade textures (one window bay x one storey per tile). Placeholders, not real facades.

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }

// The window mask painted alongside each facade (white glass, grey blinds) drives facade_fx.js.
function maskTexture(m) {
  const t = new THREE.CanvasTexture(m); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = anisotropy; return t;
}
function facadeTexture(style, masonry = null) {
  const c = document.createElement('canvas'); c.width = c.height = LOOKS[style] ? (LOOKS[style].res || 1024) : masonry && !LOW ? 2048 : 1024;
  const g = c.getContext('2d'), r = rng(hash(style));
  const m = document.createElement('canvas'); m.width = m.height = c.width; const mg = m.getContext('2d');
  mg.fillStyle = '#000'; mg.fillRect(0, 0, m.width, m.height);
  if (LOOKS[style]) { // hand-matched look (original painting, not photographic): TILE x TILE varied cells
    g.scale(c.width / (128 * TILE), c.height / (128 * TILE)); paintMask(mg); paintTile(style, g, r); paintMask(null);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
    t.userData.mask = maskTexture(m);
    return t;
  }
  // Generic styles paint TILE x TILE bays (128 units each) so neighbouring windows differ: blinds at
  // different heights, curtains, darker or brighter rooms, a few lights on, rain streaks under sills and
  // a slightly uneven wall tone. Invented variation, not surveyed windows.
  mg.scale(m.width / (128 * TILE), m.height / (128 * TILE)); g.scale(c.width / (128 * TILE), c.height / (128 * TILE));
  const fill = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const noise = (amp, n = 900) => { for (let i = 0; i < n; i++) { const v = (r() - 0.5) * amp; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v)})`; g.fillRect(r() * 128, r() * 128, 2, 2); } };
  const windows = {concrete: [[16, 32, 42, 60], [70, 32, 42, 60]], stone: [32, 30, 64, 72], brick: [36, 32, 56, 64], house: [44, 38, 40, 46]};
  const pane = (x, y, w, h, mx, my) => { // glass with a room tone, sheen, blind or curtains; mask white = glass, grey = blind
    const dark = .75 + r() * .5, tint = r() < .3 ? [8, 4, -6] : r() < .5 ? [-6, 0, 6] : [0, 0, 0];
    const col = (rr, gg, bb, k) => `rgb(${Math.round((rr + tint[0]) * k)},${Math.round((gg + tint[1]) * k)},${Math.round((bb + tint[2]) * k)})`;
    const grd = g.createLinearGradient(x, y, x + w, y + h);
    grd.addColorStop(0, col(129, 147, 157, dark)); grd.addColorStop(.45, col(67, 84, 92, dark)); grd.addColorStop(1, col(38, 49, 58, dark));
    fill(grd, x, y, w, h); mg.fillStyle = '#fff'; mg.fillRect(mx + x, my + y, w, h);
    const roll = r();
    if (roll < .32) { const bh = h * (.15 + r() * .6); fill(r() < .5 ? 'rgba(222,214,198,.92)' : 'rgba(196,190,178,.92)', x, y, w, bh); for (let k = y + 3; k < y + bh; k += 3) fill('rgba(0,0,0,.07)', x, k, w, .6); fill('rgba(60,55,48,.35)', x, y + bh - 1, w, 1); mg.fillStyle = '#808080'; mg.fillRect(mx + x, my + y, w, bh); }
    else if (roll < .5) { const cw = w * (.15 + r() * .15), hue = [30, 200, 0, 45, 120][Math.floor(r() * 5)]; fill(`hsla(${hue},${20 + r() * 25}%,${55 + r() * 20}%,.9)`, x, y, cw, h); fill(`hsla(${hue},${20 + r() * 25}%,${55 + r() * 20}%,.9)`, x + w - cw, y, cw, h); mg.fillStyle = '#808080'; mg.fillRect(mx + x, my + y, cw, h); mg.fillRect(mx + x + w - cw, my + y, cw, h); }
    if (r() < .08) fill('rgba(255,214,150,.22)', x, y, w, h); // a lamp on inside
    fill(`rgba(220,230,228,${.12 + r() * .14})`, x + 2, y + 2, w - 4, 2);
    fill('rgba(15,22,27,.55)', x + w / 2 - 1, y, 3, h); fill('rgba(15,22,27,.45)', x, y + h * .65, w, 2);
  };
  for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
    const mx = i * 128, my = j * 128; g.save(); g.translate(mx, my); g.beginPath(); g.rect(0, 0, 128, 128); g.clip();
    const background = color => { fill(color, 0, 0, 128, 128); if (masonry) g.drawImage(masonry, 0, 0, 128, 128); };
    if (style === 'glass') {
      const k = .85 + r() * .3, grd = g.createLinearGradient(0, 0, 0, 128);
      grd.addColorStop(0, `rgb(${127 * k | 0},${151 * k | 0},${173 * k | 0})`); grd.addColorStop(1, `rgb(${75 * k | 0},${97 * k | 0},${117 * k | 0})`);
      fill(grd, 0, 0, 128, 128); if (r() < .25) fill('rgba(220,214,200,.35)', 5, 6, 123, 20 + r() * 60);
      fill('#a9b6bf', 0, 0, 128, 6); fill('#a9b6bf', 0, 0, 5, 128); fill('#6b7c88', 62, 0, 3, 128); mg.fillStyle = '#fff'; mg.fillRect(mx + 5, my + 6, 123, 122);
    } else if (style === 'concrete') {
      background('#ada89c'); if (!masonry) noise(0.08); fill('rgba(0,0,0,.08)', 0, 98, 128, 30); fill('rgba(255,255,255,.08)', 0, 96, 128, 3); // spandrel band
      fill('rgba(0,0,0,.12)', 61, 26, 6, 72); fill('rgba(255,255,255,.1)', 61, 26, 2, 72); // pier between the two windows
    } else if (style === 'stone') {
      background('#cdbb98'); if (!masonry) noise(0.1); fill('#e2d6bc', 22, 18, 84, 8); fill('#2f3a44', 30, 26, 68, 78); fill('#e2d6bc', 30, 26, 68, 4);
    } else if (style === 'brick') {
      background('#987964');
      if (!masonry) {
        // Running bond, 16 stretchers by 44 courses per nominal 3.4 x 3.6 m bay.
        const course = 128 / 44;
        for (let row = 0; row < 44; row++) {
          const y = row * course;
          for (let x = row % 2 ? -4 : 0; x < 128; x += 8) {
            fill(`hsl(${12 + r() * 8},${36 + r() * 12}%,${28 + r() * 12}%)`, x + .2, y + .2, 7.6, course - .34);
            fill('rgba(255,222,181,.19)', x + .2, y + .2, 7.6, .32);
          }
        }
      }
      const shade = g.createLinearGradient(0, 106, 0, 116);
      shade.addColorStop(0, 'rgba(32,16,8,.46)');
      shade.addColorStop(1, 'rgba(32,16,8,0)');
      fill(shade, 29, 106, 72, 10);
      fill('#d8cfc0', 30, 22, 68, 6); fill('#2c3237', 34, 28, 60, 72); fill('#cfc4b2', 28, 100, 72, 6);
    } else { // house siding
      fill('#d9d4c7', 0, 0, 128, 128); for (let y = 0; y < 128; y += 9) fill('rgba(0,0,0,0.09)', 0, y, 128, 2);
      fill('#f2efe8', 36, 30, 56, 62); fill('#36414a', 42, 36, 44, 50);
    }
    fill(`rgba(${r() < .5 ? '255,250,240' : '40,34,28'},${r() * .05})`, 0, 0, 128, 128); // uneven wall tone
    for (const [x, y, w, h] of windows[style] ? (Array.isArray(windows[style][0]) ? windows[style] : [windows[style]]) : []) {
      pane(x, y, w, h, mx, my);
      fill('rgba(255,255,255,.21)', x - 3, y + h + 2, w + 6, 3);
      for (let k = 0; k < 3; k++) if (r() < .6) fill(`rgba(50,46,40,${.04 + r() * .06})`, x + r() * w, y + h + 5, 1 + r() * 3, 8 + r() * 26); // streaks under the sill
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  t.userData.mask = maskTexture(m);
  return t;
}
const STYLES = ['glass', 'concrete', 'stone', 'brick', 'house', ...Object.keys(LOOKS)];
const GENERIC = new Set(['glass', 'concrete', 'stone', 'brick', 'house']); // painted here as TILE x TILE bays
const BAY = {glass: [3.0 * TILE, 3.8 * TILE], concrete: [4.0 * TILE, 3.8 * TILE], stone: [3.6 * TILE, 4.0 * TILE], brick: [3.4 * TILE, 3.6 * TILE], house: [4.5 * TILE, 3.0 * TILE],
  ...Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, [l.bay[0] * TILE, l.bay[1] * TILE]]))};
const FACADE = Object.fromEntries(STYLES.map(s => [s, new THREE.MeshStandardMaterial({
  map: facadeTexture(s), vertexColors: true,
  roughness: LOOKS[s]?.roughness ?? (s === 'glass' ? 0.25 : 0.9), metalness: LOOKS[s]?.metalness ?? (s === 'glass' ? 0.35 : 0.0)})]));
// Deep windows, invented rooms behind the glass and sky reflections (facade_fx.js); off in Low quality.
function facadeFx(s) {
  const tile = LOOKS[s] || GENERIC.has(s) ? TILE : 1, mat = FACADE[s], curtain = (mat.metalness || 0) > .2;
  applyFacadeFx(mat, {mask: mat.map.userData.mask, cell: [BAY[s][0] / tile, BAY[s][1] / tile], tile, f0: curtain ? .12 : .05, reflect: curtain ? 1.1 : .9});
  // Glass is drawn by the shader; the old "metal" tint only made it murky.
  if (curtain) { mat.metalness = .05; mat.roughness = .5; }
  // Relief from the painting itself: darker bricks stand proud of lighter mortar, sills and lintels catch light.
  if (!curtain && !LOOKS[s]?.photo) { mat.bumpMap = mat.map; mat.bumpScale = -1.2; }
}
if (!LOW) for (const s of STYLES) facadeFx(s);
for (const s of STYLES) {crispWall(FACADE[s]); if (/^(?:auto_|fam_)/.test(s) || GENERIC.has(s)) mediumPhotoSurface(FACADE[s],s,{mode:'facade',gain:.92,low:LOW});}
// Building looks chosen in the in-game inspector (I) are kept in this browser until committed
// to reference_looks.js. An empty string means "automatic" and overrides a committed look.
const LOCAL_LOOKS = 'roc.buildingLooks.v1';
let localLooks = {buildings: {}, props: []};
try { const saved = JSON.parse(localStorage.getItem(LOCAL_LOOKS) || 'null'); if (saved?.buildings) localLooks = {buildings: saved.buildings, props: Array.isArray(saved.props) ? saved.props : []}; } catch { /* ignore corrupt settings */ }
function saveLocalLooks() { try { localStorage.setItem(LOCAL_LOOKS, JSON.stringify(localLooks)); } catch { /* storage unavailable */ } }
// Look priority: this browser's inspector choice > shared world catalog (same data as the Unreal export) > reference_looks.js.
// Estimated street lamps keep off bridge decks (and their ends) and away from finished buildings' porches and stairs.
const lampFree = (x, y) => !photorealCovers(x, y) && ![[0,0],[3,0],[-3,0],[0,3],[0,-3]].some(([u, v]) => Water.nearDeck(x+u, y+v, .5) !== null);
let SHARED = null; // SharedWorld for the loaded browser build (see shared3d.js)
function lookFor(f) { const k = lookKey(f); const l = k in localLooks.buildings ? localLooks.buildings[k] : SHARED?.buildingLooks[k] ?? BUILDINGS[k]; return LOOKS[l] ? l : null; }
const ROOF_PLAIN = new THREE.MeshStandardMaterial({color: 0x77736c, roughness: 0.95});
const ROOF_SWATCH = mediumPhotoSurface(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .94}),'aggregate',{gain:.75,low:LOW});
// The mapped paint replaces the wall hue, leaving glass and blinds alone.
// Keep the relief in the shared maps, with one material per style.
const mappedMaterials = new Map();
function paintedWall(style) {
  const source = FACADE[style];
  if (mappedMaterials.get(style)?.map === source.map) return mappedMaterials.get(style);
  const mat = new THREE.MeshStandardMaterial({map: source.map, vertexColors: true,
    roughness: source.roughness, metalness: source.metalness});
  const average = {brick: .10, stone: .50, concrete: .39, house: .65, glass: .25}[style];
  mat.onBeforeCompile = shader => {
    shader.uniforms.wallMask = {value: mat.map.userData.mask};
    shader.uniforms.wallLuma = {value: average};
    shader.fragmentShader = 'uniform sampler2D wallMask; uniform float wallLuma;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        float pane = smoothstep(.05, .4, texture2D(wallMask, vMapUv).r);
        float lightness = dot(diffuseColor.rgb, vec3(.213,.715,.072));
        vec3 paint = max(vColor.rgb, vec3(.012)) * clamp(lightness / wallLuma, .42, 1.48);
        diffuseColor.rgb = mix(paint, diffuseColor.rgb, pane);
      `);
  };
  crispWall(mat); mediumPhotoSurface(mat,style,{mode:'facade',gain:.85,low:LOW}); mappedMaterials.get(style)?.dispose();
  mappedMaterials.set(style, mat);
  return mat;
}
const GROUND_PLAIN = new THREE.MeshStandardMaterial({color: 0x6f7d5d, roughness: 1});
// A small per-chunk map shades the grass under canopies and at wall bases.
// These are diffuse contact shadows, independent of time and sun direction.
function lawnMaterial(features, trees, x0, y0, size, disposables, landcover,legacyCrop=false) {
  const canvas = document.createElement('canvas'), n = 512;
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d'), random = rng(713);
  g.fillStyle = '#f5f3db'; g.fillRect(0, 0, n, n);
  if([1,2].includes(landcover?.schema)&&landcover.n===64){
    const raw=Uint8Array.from(atob(landcover.cells),c=>c.charCodeAt(0)),p=n/64;
    // Existing PBR grass shader retained; row pigment is representative art.
    for(let v=0;v<64;v++)for(let u=0;u<64;u++){
      const k=(v*64+u)*2,crop=raw[k],q=raw[k+1],woodland=landcover.schema===2&&q>=128&&q!==255,canopy=landcover.schema===2?q&127:q,px=u*p,py=(63-v)*p;
      if(crop){
        const t=landcover.schema===2?(crop>=128?(crop-128)/127:Math.max(0,(crop-64)/63)):(crop===2?.22:.65);
        // Source-derived green/brown reflectance, with no fabricated row direction.
        const tint=[195+60*t,215-26*t,164-28*t].map(Math.round);
        g.fillStyle='rgb('+tint.join(',')+')';g.fillRect(px,py,p,p);
      }else if(q!==255&&canopy){
        const amount=canopy/100;
        // A warmer forest floor beneath actual woodland canopy. Suburban lawns
        // retain the original green contact tint; the texture grain remains.
        g.fillStyle=woodland?'rgba(162,113,65,'+(amount*.64)+')':'rgba(70,76,31,'+(amount*.34)+')';g.fillRect(px,py,p,p);
        if(woodland&&canopy>45){g.fillStyle='rgba(100,67,32,'+(.12*amount)+')';g.fillRect(px+(u%3)*1.7,py+(v%4)*1.4,p*.52,p*.46);}
      }
    }
  }
  for (let i = 0; i < 17500; i++) {
    const d = i < 1200 ? 8 + random() * 22 : 1 + random() * 2;
    g.fillStyle = random() < .5 ? 'rgba(61,69,35,.084)' : 'rgba(255,255,210,.12)';
    const x = random() * n, y = random() * n;
    g.fillRect(x, y, d, d * .6);
    if (x + d > n) g.fillRect(x - n, y, d, d * .6);
    if (y + d > n) g.fillRect(x, y - n, d, d * .6);
  }
  g.setTransform(n / size, 0, 0, -n / size, -x0 * n / size, n + y0 * n / size);
  for (const [x, y, , radius] of trees) {
    const r = Math.max(1.6, radius * 1.55);
    const shade = g.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, 'rgba(26,32,16,.55)');
    shade.addColorStop(.4, 'rgba(33,37,23,.26)');
    shade.addColorStop(1, 'rgba(32,39,25,0)');
    g.fillStyle = shade; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.lineJoin = 'round';
  g.beginPath();
  for (const f of features) if (f.kind === 'building') {
    for (const ring of rings(f)) {
      g.moveTo(...ring[0]);
      for (let i = 1; i < ring.length; i++) g.lineTo(...ring[i]);
      g.closePath();
    }
  }
  for (const width of [5, 3, 1.8, .9]) {
    g.lineWidth = width; g.strokeStyle = 'rgba(32,29,21,.18)'; g.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = GROUND_PLAIN.clone();
  material.color = GROUND_PLAIN.color; // share seasonal snow tint
  material.map = map;
  // Clones do not inherit onBeforeCompile; give each tile the shared scan and snow hook.
  delete material.userData.snowy; groundGrass(material,{legacyCrop}); snowify(material,.9);
  coat(material,"grass",LOW);
  disposables.push(material, map);
  return material;
}

function pavementTexture(base, seed, k = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0,0,512,512);
  for (let i=0;i<96000;i++) {
    g.fillStyle = r() < .5 ? `rgba(255,255,255,${.085 * k})` : `rgba(0,0,0,${.12 * k})`;
    g.fillRect(r()*512,r()*512,1+r()*1.5,1+r()*1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  return t;
}
const ROAD = new THREE.MeshStandardMaterial({color: 0x656463, roughness: .97}); pave(ROAD, 'asphalt', LOW); // aged asphalt; tone per street in pavement3d.js
const WALK = flagstones(new THREE.MeshStandardMaterial({map: pavementTexture('#ebebeb', 82, .07), roughness: .95})); // scored concrete (sidewalk.js)
// Reuse one brick strip texture across all East Main chunks.
let brickBand;
function paverMaterial() {
  if (brickBand) return brickBand;
  const c=document.createElement('canvas'); c.width=c.height=512;
  const g=c.getContext('2d'), r=rng(421);
  g.fillStyle='#64584f'; g.fillRect(0,0,512,512);
  for(let j=0;j<16;j++) for(let i=-1;i<8;i++){
    const x=i*64+(j%2)*32, y=j*32;
    g.fillStyle=['#956a54','#96634c','#ab765a','#855847','#9e735d'][Math.floor(r()*5)];
    g.fillRect(x+1,y+1,62,30);
    g.fillStyle='rgba(255,230,190,.27)'; g.fillRect(x+1,y+1,62,1);
  }
  const map=new THREE.CanvasTexture(c);
  map.wrapS=map.wrapT=THREE.RepeatWrapping; map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=anisotropy;
  brickBand=new THREE.MeshStandardMaterial({map,roughness:.94,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  return brickBand;
}
const CURB = kerbFinish(new THREE.MeshStandardMaterial({map:WALK.map,color:0xcdc9bf,roughness:.78,side:THREE.DoubleSide}));
// Highway roadside: cast-concrete median barrier and galvanised W-beam guardrail (generic NY-style, estimated).
const BARRIER = skyFill(weatherHighwayBarrier(new THREE.MeshStandardMaterial({color: 0xa39f94, roughness: .9,side:THREE.DoubleSide})));
const GUARDRAIL = new THREE.MeshStandardMaterial({color: 0xaeb2b2, roughness: .52, metalness: .12,side:THREE.DoubleSide}); skyFill(GUARDRAIL); GUARDRAIL.userData.clean = BARRIER.userData.clean = true; // galvanised steel reads pale grey; as bare metal with no sky to mirror it came out black
// Cross-sections as [offset from the road edge (m, outward), height (m)], bottom inner edge first.
const JERSEY = [[-.305, 0], [-.305, .075], [-.185, .255], [-.12, .81], [.12, .81], [.185, .255], [.305, .075], [.305, 0]]; // F-shape, 32 inches high
const WBEAM = [[0, .44], [.075, .475], [.075, .52], [0, .575], [0, .615], [.075, .67], [.075, .715], [0, .75]];
// Kerb profile: [metres in from the face, metres above the terrain mesh, texture v]. Road paving sits at
// +.16 and sidewalks at +.28, so the face shows ~12 cm; the top strip covers the sidewalk's outer edge.
const KERB = [[0, .02, 0], [0, .235, .215], [.008, .262, .243], [.025, .279, .267], [.05, .287, .293], [.16, .29, .4]];
const KERB_PLAIN = [[0, .02, 0], [0, .28, .26]]; // sidewalk edge against a plaza, lawn or planter: no raised kerb
const CENTER_LINE = new THREE.MeshStandardMaterial({color: 0xdbb250, roughness: .85});
const EDGE_LINE = new THREE.MeshStandardMaterial({color: 0xe1ddd3, roughness: .85});
// Green-painted bike lanes (OSM cycleway=lane) and mown turf for mapped grass areas.
const BIKE_LANE = new THREE.MeshStandardMaterial({color: 0x4f9a52, roughness: .9});
for (const m of [CENTER_LINE, EDGE_LINE]) pave(m, 'paint', LOW); pave(BIKE_LANE, 'lane', LOW);
for(const [i,m] of [BIKE_LANE,CENTER_LINE,EDGE_LINE].entries()){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-(2+i);}
function grassTexture() { // mown turf: uneven patches, blades in several greens, a little thatch and bare soil
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), r = rng(84);
  g.fillStyle = '#4a6b34'; g.fillRect(0, 0, 512, 512);
  const wrap = (fn, x, y, rad) => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) if (Math.abs(x + ox - 256) < 256 + rad && Math.abs(y + oy - 256) < 256 + rad) fn(x + ox, y + oy); };
  for (let i = 0; i < 70; i++) { const x = r() * 512, y = r() * 512, rad = 30 + r() * 70, l = 18 + r() * 16, h = 78 + r() * 28; // patches
    wrap((px, py) => { const grd = g.createRadialGradient(px, py, 0, px, py, rad); grd.addColorStop(0, `hsla(${h},${28 + r() * 14}%,${l}%,.45)`); grd.addColorStop(1, `hsla(${h},30%,${l}%,0)`); g.fillStyle = grd; g.fillRect(px - rad, py - rad, rad * 2, rad * 2); }, x, y, rad); }
  for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, rad = 4 + r() * 10; wrap((px, py) => { g.fillStyle = `hsla(30,${20 + r() * 15}%,${24 + r() * 10}%,.5)`; g.beginPath(); g.ellipse(px, py, rad, rad * .7, r() * 3, 0, 7); g.fill(); }, x, y, rad); } // soil
  for (let i = 0; i < 42000; i++) { // blades: short strokes leaning a little
    const x = r() * 512, y = r() * 512, len = 2 + r() * 5, lean = (r() - .5) * 2, dry = r() < .07;
    g.strokeStyle = dry ? `hsla(${40 + r() * 12},${30 + r() * 15}%,${38 + r() * 14}%,.8)` : `hsla(${80 + r() * 32},${30 + r() * 25}%,${18 + r() * 24}%,.85)`;
    g.lineWidth = .8 + r() * .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - len); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t;
}
// Grain for the aerial-photo ground: the same stones as the streets.
const GROUND_DETAIL = GRAIN;
const PLAZA = new THREE.MeshStandardMaterial({map: WALK.map, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1}); flagstones(PLAZA, {size: 1.83, tone: [.33, .305, .27]});
// Representative concrete for the source-mapped rail underpass, not an invented façade survey.
const UNDERPASS_CONCRETE=new THREE.MeshStandardMaterial({map:WALK.map,color:0x9e9b92,roughness:.97,side:THREE.DoubleSide});
// Puddles with reflections of the street (wet_reflect.js; invented puddle positions). Not on Low.
if (!LOW) { addPuddles(ROAD, 1); addPuddles(WALK, .6); addPuddles(PLAZA, .7); } else { addLowRelief(ROAD,1); addLowRelief(WALK,.6); addLowRelief(PLAZA,.7); }
const GRASS = new THREE.MeshStandardMaterial({map: grassTexture(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2});
const isGrass = f => f.geometry?.type === 'Polygon' && (f.tags?.landuse === 'grass' || ['grass','grassland'].includes(f.tags?.natural) || f.tags?.landuse === 'meadow' || f.tags?.leisure === 'pitch' && f.tags?.surface === 'grass');
const WATER = new THREE.MeshStandardMaterial({color: 0x3d6378, roughness: 0.2, metalness: 0.1});
const PARK = new THREE.MeshStandardMaterial({color: 0x587a46, roughness: 1});
const TRUNK = new THREE.MeshStandardMaterial({color: 0x7a6552, roughness: 1}); // grey-brown bark (reads near-black under dense canopy if darker)
const LAMP_SPACING = 32, LAMP_METAL = new THREE.MeshStandardMaterial({color: 0x17191b, roughness: .45, metalness: .6});
const footingGeo = new THREE.CylinderGeometry(.20,.25,.12,12);
const footingMat = new THREE.MeshStandardMaterial({color:0x888479,roughness:.86});
const jointMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,side:THREE.DoubleSide});
const contactMat = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true,
  depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const lampPoleGeo = new THREE.CylinderGeometry(.06, .11, 4.6, 8); lampPoleGeo.translate(0, 2.3, 0);
const lampHeadGeo = new THREE.CylinderGeometry(.22, .12, .55, 8); lampHeadGeo.translate(0, 4.85, 0);
// Recessed lobbies (a look's base.recess): white soffit, paving and tapered square columns at the old wall line.
const SOFFIT = new THREE.MeshStandardMaterial({color: 0xe6e5df, roughness: .85, side: THREE.DoubleSide});
const LOBBY_FLOOR = new THREE.MeshStandardMaterial({map: WALK.map, color: 0x9f9a90, roughness: 1, side: THREE.DoubleSide});
const COLUMN = new THREE.MeshStandardMaterial({color: 0xeeede8, roughness: .7});
const columnGeo = new THREE.CylinderGeometry(.55, .3, 1, 4); columnGeo.rotateY(Math.PI / 4); columnGeo.translate(0, .5, 0);
const pierGeo = new THREE.BoxGeometry(.9, 1, .75); pierGeo.translate(0, .5, 0); // stone pier between recessed shop windows
const pierMaterials = new Map();
const pierMaterial = c => { if (!pierMaterials.has(c)) pierMaterials.set(c, new THREE.MeshStandardMaterial({color: c, roughness: .8})); return pierMaterials.get(c); };
// Offset every vertex of a ring inward by d metres (mitred, clamped at sharp corners); same length as the ring.
function insetRing(r, d) {
  const n = r.length, step = (i, k) => { for (let j = 1; j < n; j++) { const q = r[(i + k * j + n * j) % n]; if (Math.hypot(q[0] - r[i][0], q[1] - r[i][1]) > .01) return q; } return r[i]; };
  const make = sgn => r.map((p, i) => {
    const a = step(i, -1), b = step(i, 1);
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const n1 = [(p[1] - a[1]) / l1 * sgn, -(p[0] - a[0]) / l1 * sgn], n2 = [(b[1] - p[1]) / l2 * sgn, -(b[0] - p[0]) / l2 * sgn];
    let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    mx /= Math.max(k, .2); my /= Math.max(k, .2); const len = Math.hypot(mx, my); if (len > 3) { mx *= 3 / len; my *= 3 / len; }
    return [p[0] - mx * d, p[1] - my * d];
  });
  const inner = make(1);
  return Math.abs(ringArea(inner)) < Math.abs(ringArea(r)) ? inner : make(-1);
}
// Roof edges and rooftop equipment (estimated: LiDAR roofs are flat tiers, these are typical, not surveyed).
// Parapet masonry follows the wall below it on automatic looks (multiplied with the neutral PARAPET colour).
const PARAPET_TONE = {auto_brick_red: 0xb0523c, fam_arched: 0xa04c38, fam_mill_red: 0xb0563f, fam_school: 0xb87356, auto_brick_brown: 0x8c5d45, fam_boarded: 0x925f4b, auto_brick_buff: 0xd9ae80, fam_mill_buff: 0xd3af82};
const PARAPET = new THREE.MeshStandardMaterial({color: 0xb9b3a7, roughness: .9, vertexColors: true, side: THREE.DoubleSide});
const ROOFTOP = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .6, metalness: .15});
// Window rectangles of a facade style, read from its window mask (the same mask facade_fx uses): tile
// fractions [x0, y0, x1, y1] with y from the top. Curtain walls (mostly glass) get none.
const WINDOW_RECTS = new Map();
function windowRects(style) {
  if (WINDOW_RECTS.has(style)) return WINDOW_RECTS.get(style);
  let rects = [];
  try {
    const img = FACADE[style]?.map?.userData?.mask?.image;
    if (img && !/glass|lobby/.test(style)) {
      const fitted = GENERIC.has(style) || FITTED.has(style), N = fitted ? 128 : 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.drawImage(img, 0, 0, N, N);
      const px = g.getImageData(0, 0, N, N).data, on = new Uint8Array(N * N); let lit = 0;
      for (let i = 0; i < N * N; i++) { on[i] = px[i * 4] > (fitted ? 64 : 128) ? 1 : 0; // a lowered blind (grey) is still part of the window
        lit += on[i]; }
      if (lit < N * N * .5) for (let i = 0; i < N * N; i++) if (on[i]) {
        let x0 = N, y0 = N, x1 = 0, y1 = 0, n = 0; const stack = [i]; on[i] = 0;
        while (stack.length) { const k = stack.pop(), x = k % N, y = (k / N) | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          for (const j of [k - 1, k + 1, k - N, k + N]) if (j >= 0 && j < N * N && on[j] && Math.abs((j % N) - x) <= 1) { on[j] = 0; stack.push(j); } }
        if (n >= 6 && x1 - x0 >= 2 && y1 - y0 >= 2 && x0 > 0 && x1 < N - 1) rects.push([x0 / N, y0 / N, (x1 + 1) / N, (y1 + 1) / N]);
      }
    }
  } catch { rects = []; }
  if (GENERIC.has(style) || FITTED.has(style)) rects = rects.filter(([x0, y0, x1, y1]) => x1 <= 1 / TILE + 1e-6 && y1 <= 1 / TILE + 1e-6).map(q => q.map(v => v * TILE));
  WINDOW_RECTS.set(style, rects); return rects;
}
const RELIEF = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .85}); // facade trim (instance colours)
const CROWN = new THREE.MeshStandardMaterial({map:leafTexture(),color:0xffffff,roughness:.92,alphaTest:.45,alphaToCoverage:!LOW,side:THREE.DoubleSide});
CROWN.vertexColors = true;
// Fallen leaves under the trees (fall only, toggled per frame from the season).
const LITTER = new THREE.MeshStandardMaterial({map: litterTexture(), alphaTest: .5, alphaToCoverage: !LOW, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
// The foliage texture gives the leaf shapes; the colour comes from each clump (instance colour).
const crownGeo = new THREE.PlaneGeometry(2,2), trunkGeo = new THREE.CylinderGeometry(0.055, 0.16, 1, 6);
crownGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(crownGeo.attributes.position.count * 3).fill(1), 3));
trunkGeo.translate(0, 0.5, 0);

function styleFor(f, height) {
  const look = lookFor(f); if (look) return look;
  const t = f.tags || {}, h = hash(f.id);
  if (t['building:material'] === 'wood') return 'house';
  if (['house', 'detached', 'semidetached_house', 'garage', 'shed', 'residential'].includes(t.building) && height < 13) return 'house';
  const mapped = mappedWall(t);
  if (mapped) return mapped;
  if (wallColour(f)) return 'concrete';
  // Everything else: the look of its architectural family (city_families.json), the same one in every session.
  const family = familyOf(f, height).family, look2 = lookOf(lookKey(f), family);
  return family === 'apartments' && height >= 30 ? ['auto_concrete_bands', 'auto_brick_brown', 'auto_brick_buff'][h % 3] : look2;
}
// Estimated family of a building (classify in city_families.mjs), from its tags, name, height, area and position.
function familyOf(f, height) {
  if (f._family) return f._family;
  const r = f.points, n = r?.length || 1, x = r ? r.reduce((s, p) => s + p[0], 0) / n : 0, y = r ? r.reduce((s, p) => s + p[1], 0) / n : 0;
  return f._family = classify({tags: f.tags || {}, name: f.name, height, area: r ? Math.abs(ringArea(r)) : 0, x, y, zoning: f._zoningProtected ? null : f.zoning});
}
const wallColour = f => mappedColour(f.tags?.['building:colour'] || f.color, THREE.Color.NAMES);
const taggedRoof = f => mappedColour(f.tags?.['roof:colour'], THREE.Color.NAMES);
function tint(f) {
  const c = new THREE.Color(1, 1, 1);
  if (lookFor(f)) return c;
  const named = wallColour(f);
  if (named) return c.set(named);
  const v = 0.86 + (hash(f.id) % 1000) / 1000 * 0.22;
  return c.multiplyScalar(v);
}

// ---------------------------------------------------------------------------
// Geometry helpers

function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; }
function openRing(r) { const out = r.slice(); if (out.length > 1 && out[0][0] === out.at(-1)[0] && out[0][1] === out.at(-1)[1]) out.pop(); return out; }
function rings(f) {
  const g = f.geometry;
  const raw = g?.type === 'Polygon' ? g.coordinates : [f.points];
  return orientRings(raw);
}
function orientRings(raw) {
  return raw.map(openRing).filter(r => r.length >= 3).map((r, i) => {
    const ccw = ringArea(r) > 0; // outer rings counter-clockwise, holes clockwise
    return (i === 0) === ccw ? r : r.slice().reverse();
  });
}
function clipRing(ring, x0, y0, x1, y1) { // Sutherland–Hodgman against an axis-aligned rectangle
  let out = ring;
  const edges = [[p => p[0] >= x0, (a, b) => { const t = (x0 - a[0]) / (b[0] - a[0]); return [x0, a[1] + t * (b[1] - a[1])]; }],
    [p => p[0] <= x1, (a, b) => { const t = (x1 - a[0]) / (b[0] - a[0]); return [x1, a[1] + t * (b[1] - a[1])]; }],
    [p => p[1] >= y0, (a, b) => { const t = (y0 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), y0]; }],
    [p => p[1] <= y1, (a, b) => { const t = (y1 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), y1]; }]];
  for (const [inside, cut] of edges) {
    const input = out; out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i], prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); }
      else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
}
class Builder { // accumulates non-indexed triangles with normals, uvs and colours
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  tri(a, b, c, na, uva, uvb, uvc, col) {
    this.p.push(...a, ...b, ...c); this.n.push(...na, ...na, ...na); this.uv.push(...uva, ...uvb, ...uvc);
    if(this.weather||this.wear){this.wear??=new Array((this.p.length/3-3)*4).fill(0);for(const v of [a,b,c])this.wear.push(...wearVertex(this.weather,v));}
    if (this.datum) { this.edge ??= []; for (const v of [a,b,c]) this.edge.push(v[1]-this.datum[0],this.datum[1]-v[1]); }
    if (col) this.c.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  }
  triN(a, b, c, na, nb, nc, uva, uvb, uvc) { // per-vertex normals (smooth-shaded curves)
    this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); this.uv.push(...uva, ...uvb, ...uvc);
  }
  geometry() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.edge?.length === this.p.length/1.5) g.setAttribute('rocEdge',new THREE.Float32BufferAttribute(this.edge,2));
    if(this.wear?.length===this.p.length/3*4)g.setAttribute('rocWear',new THREE.Int16BufferAttribute(this.wear,4));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}
const V = (x, y, h) => [x, h, -y];

// ---------------------------------------------------------------------------
// Terrain (fine LiDAR corridor and source-backed regional USGS 3DEP DEM)

const terrains = new Map(); // chunk id -> {x0,y0,grid,n,h:Float32Array}
function decodeTerrain(d) {
  const bin = atob(d.terrain_cm), buf = new ArrayBuffer(bin.length), u8 = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const cm = new Int16Array(buf), h = new Float32Array(cm.length);
  for (let i = 0; i < cm.length; i++) h[i] = cm[i] / 100;
  // Regional DEM is sampled at 8m (legacy 16m): preserve every source sample even on Low.
  const coarse=!!d.coarseTerrain;
  const fineEdges=coarse&&d.fine_edge_samples?{stride:QUALITY.terrainStep}:null;
  if(fineEdges)for(const side of ['bottom','top','left','right']){
    const edge=d.fine_edge_samples[side];if(edge?.grid===2&&edge.cm?.length===129)fineEdges[side]={grid:edge.grid,h:edge.cm.map(v=>v/100)};
  }
  return {x0: d.origin[0], y0: d.origin[1], grid: d.grid, n: d.n, h, coarse, meshStep:coarse?1:QUALITY.terrainStep,fineEdges,walls:coarse?null:wallIndex(d.walls)};
}
// The 2 m LiDAR ground keeps lumps where buildings, cars and planters were filtered out of the point cloud;
// the aerial photo stretched over them made flat lots and plazas look rough. A 3x3 median removes single-cell
// spikes, then an edge-preserving average (weights fall off with height difference) evens out gentle lumps
// while gorge walls, embankments and carved river beds keep their steps. Chunk border rows are left as they
// are and the effect fades in over three cells, so neighbouring chunks still meet exactly.
function smoothTerrain(t, hydro) {
  // A 5x5 urban LiDAR artefact filter spans 10m on the fine grid but 80m
  // on regional 16m DEM: it would erase real ridges/valleys. Do not smooth it.
  if (!t || t.coarse) return;
  const n = t.n, H = t.h, wet = hydro?.wet && hydro.n === n ? hydro.bed : null, SIG = .45, FADE = 3;
  const fade = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i; if (wet && wet[k] === wet[k]) continue;
    fade[k] = Math.min(1, Math.min(i, j, n - 1 - i, n - 1 - j) / FADE);
  }
  let src = Float32Array.from(H), dst = new Float32Array(n * n), w9 = new Float32Array(9);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i; if (!fade[k]) { dst[k] = src[k]; continue; }
    let c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) w9[c++] = src[k + b * n + a];
    w9.sort(); const m = w9[4];
    // Only clip spikes that stand out from the neighbourhood; real slopes have the median near the centre.
    dst[k] = Math.abs(src[k] - m) > .25 ? src[k] + (m - src[k]) * fade[k] : src[k];
  }
  for (let k = 0; k < n * n; k++) if (!fade[k]) dst[k] = src[k];
  [src, dst] = [dst, src];
  // Grey opening (5x5 erosion then dilation): ground artefacts are raised (filtered-out walls, cars, planters), so
  // bumps narrower than ~10 m are cut back to the surrounding ground. Planar slopes come back unchanged; any
  // shape wider than the window (hills, embankments, the gorge rim) is kept. Cuts deeper than 2.5 m are refused.
  const R = 2, er = new Float32Array(n * n), cl = (v) => v < 0 ? 0 : v > n - 1 ? n - 1 : v;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let m = Infinity; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) m = Math.min(m, src[cl(j + b) * n + cl(i + a)]);
    er[j * n + i] = m;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i; if (!fade[k]) { dst[k] = src[k]; continue; }
    let m = -Infinity; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) m = Math.max(m, er[cl(j + b) * n + cl(i + a)]);
    const cut = Math.min(2.5, src[k] - m);
    dst[k] = cut > .05 ? src[k] - cut * fade[k] : src[k];
  }
  [src, dst] = [dst, src];
  for (let it = 0; it < 4; it++) {
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i, h = src[k]; if (!fade[k]) { dst[k] = h; continue; }
      let sw = 0, sh = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const q = src[k + b * n + a], d = (q - h) / SIG, w = (a && b ? .7 : 1) * Math.exp(-d * d);
        sw += w; sh += w * q;
      }
      dst[k] = h + (sh / sw - h) * fade[k];
    }
    for (let k = 0; k < n * n; k++) if (!fade[k]) dst[k] = src[k];
    [src, dst] = [dst, src];
  }
  H.set(src);
}
let fallbackGround = 2; // flat height outside the LiDAR area (metres above ELEV_REF), set from detail data
function groundAt(x, y) {
  const s = world.size, t = terrains.get(`${s}:${Math.floor(x / s)}:${Math.floor(y / s)}`);
  if (!t) return fallbackGround;
  // Coarse terrain uses the original native samples on the drawn triangles.
  // Buildings, vegetation, camera and collision must agree with that surface.
  if(t.coarse)return terrainMeshHeight(t,x,y,t.meshStep);
  if(t.adaptiveCells?.size&&terrainNeedsSeamConform(t,[[x,y],[x,y],[x,y]]))return terrainMeshHeight(t,x,y,t.meshStep);
  if(t.walls&&wallGround(t.walls,x,y)!==null)return terrainMeshHeight(t,x,y,t.meshStep);
  const fx = Math.min(t.n - 1.001, Math.max(0, (x - t.x0) / t.grid)), fy = Math.min(t.n - 1.001, Math.max(0, (y - t.y0) / t.grid));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, n = t.n, H = t.h;
  return (H[j * n + i] * (1 - u) + H[j * n + i + 1] * u) * (1 - v) + (H[(j + 1) * n + i] * (1 - u) + H[(j + 1) * n + i + 1] * u) * v;
}

// ---------------------------------------------------------------------------
// Chunk meshes

const loader = new THREE.TextureLoader();
let genericMaterials = 0, environmentReady = false;
async function loadUrbanLighting(){
  try{
    const response=await fetch('/api/material?role=lighting&channel=hdr');
    if(!response.ok)return;
    const {width,height,rgba}=decodeHDR(await response.arrayBuffer());
    const half=Uint16Array.from(rgba,THREE.DataUtils.toHalfFloat);
    const source=new THREE.DataTexture(half,width,height,THREE.RGBAFormat,THREE.HalfFloatType);
    source.colorSpace=THREE.LinearSRGBColorSpace;
    source.mapping=THREE.EquirectangularReflectionMapping;
    source.needsUpdate=true;
    const generator=new THREE.PMREMGenerator(renderer);
    const environment=generator.fromEquirectangular(source);
    scene.environment=environment.texture;
    scene.environmentIntensity=0;
    WEATHER?.apply(); // Re-meter even when the clock is frozen.
    source.dispose();generator.dispose();environmentReady=true;
  }catch(error){console.warn('Local lighting environment unavailable',error);}
}
// Photo looks: a rectified, seamless street-level photo patch (local only, see tools/roc_video_facades.py)
// replaces the painted fallback of a look when the tile exists. Approximate, not a verified facade.
let photoLooks = 0;
const sibleyMaterials = new Map();
const libertyMaterials = new Map(), libertyGlass = new Map();
async function loadLibertyPhotos() {
  await Promise.all(['triangle','point','bank','door','franklin','end','pier'].map(async name => {
    try {
      const map = await loader.loadAsync('/api/facade/tile?name=lp25_'+name);
      map.colorSpace=THREE.SRGBColorSpace;
      map.anisotropy=anisotropy;
      if (name==='triangle' || name==='pier') map.wrapS=THREE.RepeatWrapping;
      const glass=new THREE.MeshStandardMaterial({map,roughness:.19,side:THREE.DoubleSide});
      coat(glass,'glazing',LOW);
      libertyGlass.set(name,glass);
      libertyMaterials.set(name,new THREE.MeshStandardMaterial({map,roughness:.85,side:THREE.DoubleSide}));
    } catch { /* No local texture for this plane. */ }
  }));
  if (libertyMaterials.size) $('sources').textContent += ' · Adapted photos by Lanka6359 / Mapillary, April 2025, CC BY-SA 4.0. Sources in lp25_credits.json.';
}
async function loadSibley() {
  await Promise.all(['east','main','clinton','south'].map(async side => {
    try {
      const map = await loader.loadAsync('/api/facade/tile?name=sibley_2026_' + side);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = anisotropy;
      if (side === 'main' || side === 'clinton') map.wrapS = THREE.RepeatWrapping;
      sibleyMaterials.set(side, new THREE.MeshStandardMaterial({map, roughness:.86, side:THREE.DoubleSide}));
    } catch { /* Optional local pack. Retain the installed video or painted look. */ }
  }));
}
async function loadPhotoLooks() {
  await Promise.all(Object.entries(LOOKS).filter(([, l]) => l.photo).map(async ([k, l]) => {
    try {
      const t = await loader.loadAsync('/api/facade/tile?name=' + encodeURIComponent(l.photo));
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
      FACADE[k].map.dispose(); FACADE[k].map = t; FACADE[k].needsUpdate = true; disableFacadeFx(FACADE[k]); photoLooks++;
      // photoCells: [bays, storeys] the photo spans (default TILE x TILE, like the painted canvas).
      if (l.photoCells) BAY[k] = [l.bay[0] * l.photoCells[0], l.bay[1] * l.photoCells[1]];
    } catch { /* no local tile: keep the painted fallback */ }
  }));
}
async function loadPhotographicMaterials() {
  async function get(role, channel) {
    try {
      const t = await loader.loadAsync('/api/material?role='+role+'&channel='+channel);
      t.colorSpace = channel==='color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=anisotropy;
      return t;
    } catch { return null; }
  }
  await Promise.all([
    loader.loadAsync('./vendor/grass-scan.jpg').then(t=>{
      t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anisotropy;
      const old=GRASS.map;GRASS.map=t;GRASS.needsUpdate=true;old?.dispose();setGrassScan(t);groundGrass(GROUND_PLAIN);groundGrass(PARK);groundGrass(GRASS,{mapped:true});
    }).catch(()=>{}),
    !LOW&&loader.loadAsync('./vendor/grass-normal.jpg').then(t=>{
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anisotropy;GRASS.normalMap=t;GRASS.normalScale.set(.55,.55);GRASS.needsUpdate=true;
    }).catch(()=>{}),
    loader.loadAsync('./vendor/concrete-grain.jpg').then(t=>{
      t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=anisotropy;
      WALK.map?.dispose();WALK.map=t;PLAZA.map=t;CURB.map=t;
      for(const m of [WALK,PLAZA,CURB])m.needsUpdate=true;
    }).catch(()=>{}),
    ...[['bark',TRUNK]].map(async ([role,mat])=>{
      const [color,normal,rough] = await Promise.all(['color','normal','rough'].map(ch=>LOW&&ch!=='color'?null:get(role,ch)));
      if(color){mat.map?.dispose();mat.map=color;mat.color.set(role==='bark'?0xded7cc:0xffffff);genericMaterials++;} // scanned bark is already diffuse albedo; a mild neutral tint preserves its dark fissures without double-darkening the trunk
      if(normal){mat.normalMap=normal;mat.normalScale.set(.55,.55);}
      if(rough)mat.roughnessMap=rough;
      mat.needsUpdate=true;
    }),
    ...['brick','concrete','stone'].map(async role=>{
      const photo=await get(role,'color');
      if(!photo)return;
      FACADE[role].map.dispose();FACADE[role].map=facadeTexture(role,photo.image);photo.dispose();
      if(FACADE[role].userData.fx)FACADE[role].userData.fx.fxMask.value=FACADE[role].map.userData.mask;
      FACADE[role].needsUpdate=true;genericMaterials++;
    })
  ]);
}
const chunks = new Map(); // id -> {group, colliders, ready}
const PARK_CLEAR = []; // [x, y, r]: no parked cars here (gameplay spots)
let MASSING = {}; // lookKey -> {base, tiers:[{top, polygons}]} from /api/massing (LiDAR tiers near the spawn)
// Outlines are straightened per building the first time a chunk needs it, not all at once while loading
// (a city-wide massing file can hold tens of thousands of buildings).
const massingFor = f => { const m = MASSING[lookKey(f)]; if (m && !m.smooth) { smoothBuilding(m); m.smooth = true; } return m || null; };
// LiDAR tier outlines are traced from 1 m height cells, so diagonal and curved walls come out as
// staircases. Drop the small notches (Visvalingam: remove the vertex whose triangle with its neighbours is
// smallest while that area is under 1.5 m^2), which straightens the stairs into the wall they approximate.
function simplifyRing(r, minArea = 1.5) {
  const pts = r.slice(); if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
  const area = i => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; };
  while (pts.length > 4) { let best = -1, bestA = minArea; for (let i = 0; i < pts.length; i++) { const A = area(i); if (A < bestA) { bestA = A; best = i; } } if (best < 0) break; pts.splice(best, 1); }
  return pts;
}
function smoothBuilding(b) { for (const t of b.tiers || []) t.polygons = (t.polygons || []).map(poly => poly.map(r => r.length > 2000 ? r : simplifyRing(r))); }
function segmentDistance(x, y, p, q) {
  const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L2));
  return Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t);
}
let world = null, stream = null, detail = null, detailSet = new Set(), reliefInfo = null, defectsInfo = null;
const surfaceAvailable=(info,id)=>!!info?.ready&&(!Array.isArray(info.chunks)||info.chunks.includes(id));

async function detailFor(id) {
  // These reads are independent; load each in parallel, but never publish a
  // chunk until its geometry and all existing photographic inputs have settled.
  const [size, i, j] = id.split(':').map(Number),
    photorealReady = photorealAround((i+.5)*size,(j+.5)*size,size),
    addr = '?snapshot='+encodeURIComponent(world.id)+'&id='+encodeURIComponent(id),
    facadeReady = fetch('/api/facades'+addr).then(r=>r.ok?r.json():[]).catch(()=>[]).then(facades=>Promise.all(facades.map(async f=>{try{const texture=await loader.loadAsync('/api/facade/photo?key='+encodeURIComponent(f.key));texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=anisotropy;return {...f,texture};}catch{return null;}}))),
    gameReady = fetch('/api/game-buildings'+addr).then(r=>r.ok?r.json():null).catch(()=>null).then(async game=>{
      if(game?.materials)await Promise.all(game.materials.map(async batch=>{
        if(!batch.texture)return;
        try{batch.photo=await loader.loadAsync('/api/game-texture?name='+encodeURIComponent(batch.texture));batch.photo.colorSpace=THREE.SRGBColorSpace;batch.photo.anisotropy=anisotropy;}catch{}
      }));
      return game;
    }),
    defectsReady = surfaceAvailable(defectsInfo,id) && (!LOW || window.ROC?.web) ? fetch('/api/detail/defects?id='+encodeURIComponent(id)).then(r=>r.ok?r.json():null).catch(()=>null) : null,
    hasDetail = detailSet.has(id),
    dataReady = hasDetail ? fetch('/api/detail/chunk?id='+encodeURIComponent(id)).then(r=>r.ok?r.json():null).catch(()=>null) : null,
    textureReady = hasDetail ? loader.loadAsync('/api/detail/ortho?id='+encodeURIComponent(id)).catch(()=>null) : null,
    groundReady = groundSquare(id),
    reliefReady = hasDetail && surfaceAvailable(reliefInfo,id) && (!LOW || window.ROC?.web) ? fetch('/api/detail/relief?id='+encodeURIComponent(id)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null) : null;
  const [, reviewed, game, defects, data, texture, relief, ground] = await Promise.all([photorealReady,facadeReady,gameReady,defectsReady,dataReady,textureReady,reliefReady,groundReady]);
  if(texture){texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=anisotropy;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;}
  return {data,texture,game,reviewed,relief,defects,ground};
}

const trimMaterial = new THREE.MeshStandardMaterial({color:0xaaa599,roughness:.65});
const glassMaterial = new THREE.MeshStandardMaterial({color:0x405461,roughness:.24});
const hash2 = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
// Rasterize lighting when a receiver tile or its neighboring source tile
// arrives/leaves, never per frame. Shared-city lamps persist independently of
// the streamed chunks, so their positions are kept for later receiver tiles.
const sharedGroundLightSources=[];
function groundLightBounds(id){const [s,x,y]=id.split(':').map(Number);return [x*s,y*s,(x+1)*s,(y+1)*s];}
function streetLightSources(lamps){return lamps.map(l=>({...l,radius:POOL_RADIUS,reflect:true}));}
function refreshGroundLightTile(id,built){
  if(!built?.group||!built.lampReceivers?.length)return;
  const bounds=groundLightBounds(id),lights=[];
  for(const l of sharedGroundLightSources)if(touchesLight(l,bounds,LOW))lights.push(l);
  for(const c of chunks.values())for(const l of c.group?.userData.groundLightSources||[])if(touchesLight(l,bounds,LOW))lights.push(l);
  if(!lights.length){
    if(built.groundLight){const layer=built.groundLight;layer.dispose();built.disposables=built.disposables.filter(d=>d!==layer);built.groundLight=null;}
    return;
  }
  if(!built.groundLight){built.groundLight=new GroundLightLayer(bounds,built.lampReceivers,{low:LOW});built.disposables.push(built.groundLight);}
  built.groundLight.update(lights);
}
function refreshGroundLightTiles(sources,skip=null){
  if(!sources?.length)return;
  for(const [id,built] of chunks)if(id!==skip&&built.group){
    const bounds=groundLightBounds(id);
    if(sources.some(l=>touchesLight(l,bounds,LOW)))refreshGroundLightTile(id,built);
  }
}
function buildChunk(id, features, d, streets, packedStalls) {
  const [size, cx, cy] = id.split(':').map(Number), x0 = cx * size, y0 = cy * size, x1 = x0 + size, y1 = y0 + size;
  const group = new THREE.Group(); group.name = id;
  const disposables = [], lampReceivers=[], roadDetailLayers=[], supportLayers=[];
  group.userData.groundLightSources=[];
  const add = (geo, mat, cast = true, receive = true, lampGround = false) => { if (!geo) return; const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; group.add(m); disposables.push(geo); if(lampGround)lampReceivers.push(m); return m; };
  const support=(mesh,kind)=>{if(mesh)supportLayers.push({mesh,kind});return mesh;};
  const layPaint = (m, order) => { if (m) m.renderOrder = order; }; // see-through road paint: before other transparent things, green under white
  const packedParking=Array.isArray(packedStalls);
  // Old cached releases have paint but no stall metadata. Rebuild their
  // parking paint once rather than retaining stripes crossing source islands.
  if(!packedParking&&streets?.some(s=>s.parkingPaint))streets=streets.filter(s=>!s.parkingPaint);
  const parkingPlanForChunk=packedParking?{lines:[],stalls:packedStalls}:streets?.some(s=>s.kind==='parking')?parkingPlan(features,streets,[x0,y0,x1,y1],{infer:true}):{lines:[],stalls:[]};
  const terrain = d.data ? decodeTerrain(d.data) : null;
  // Rivers and falls (world_water.py): the LiDAR surface over water is lowered to an estimated bed.
  const hydro = Water.decodeHydro(d.data?.hydro);
  Water.carveBed(terrain, hydro);
  smoothTerrain(terrain, hydro);
  // The airfield has its own surveyed grid: runways and ramps are drawn on it (airport3d.js).
  const field = FLIGHT?.airport?.cell(cx, cy) ? FLIGHT.airport : null;
  if (field && terrain) field.terrain(terrain);
  // Do not alter the airport's surveyed grid or any original source elevations.
  if(terrain&&!field)group.userData.adaptiveTerrainCells=prepareAdaptiveTerrain(terrain);
  if (terrain) terrains.set(id, terrain);
  buildRailTile(x0,y0,add);
  const photo = d.texture ? new THREE.MeshStandardMaterial({map: d.texture, roughness: 0.92}) : null;
  if (photo) {
    // Orthophotos contain baked blue shadows. Neutralize the blue cast while retaining
    // the geographic texture; the live renderer supplies the actual lighting/shadows.
    photo.onBeforeCompile = shader => {
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float blueCast = smoothstep(0.015,0.12,diffuseColor.b - max(diffuseColor.r,diffuseColor.g));
        float lum = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        // Baked tower shadows are deep blue in the aerial; lift them to the sunlit pavement tone they hide.
        vec3 neutral = vec3(.53,.51,.47)*(.78+.7*lum);
        diffuseColor.rgb = mix(diffuseColor.rgb,neutral,blueCast*.88);
        // Strongly saturated blue is old paint on Parcel 5 / Liberty Pole plaza, not shadow: show it as concrete.
        float paint = smoothstep(0.16,0.30,diffuseColor.b - max(diffuseColor.r,diffuseColor.g));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.55,.53,.49),paint);
        // Up close the 15 cm aerial is a blur: it keeps the colour of each spot (lawn, lot, rooftop), a tiling
        // pavement texture adds the grain, and bright lots are held down so they do not glow. Wet ground darkens.
        float dl = texture2D(rocDetail, vRocPos.xz * .5).r;
        diffuseColor.rgb = min(diffuseColor.rgb * .8, vec3(.6)) * clamp(mix(1., dl / .5, .6), .45, 1.5);
        diffuseColor.rgb *= 1. - .3 * rocWet;
      `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .5, rocWet);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {
          // Steep LiDAR terrain (the Genesee gorge walls, embankments) is drawn as layered
          // limestone and shale rock instead of the stretched aerial photo (approximate).
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          float rock = 1. - smoothstep(.6, .84, wn.y);
          vec2 q = floor(vec2(vRocPos.x + vRocPos.z, vRocPos.y * 3.) * 1.3);
          float grain = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
          float warp = sin(vRocPos.x * .13 + vRocPos.z * .11) * 2. + sin(vRocPos.x * .41 - vRocPos.z * .37) * .6;
          float band = .5 + .3 * sin(vRocPos.y * 1.3 + warp) + .2 * sin(vRocPos.y * 4.7 + warp * 1.7);
          // Genesee gorge strata at High Falls (approximate): dark red Queenston shale at the foot, banded red and
          // grey sandstone above, grey dolostone and limestone ledges toward the rim. Heights are relative to 150 m.
          float hz = vRocPos.y + warp * .8;
          vec3 grey = mix(vec3(.25, .24, .22), vec3(.36, .34, .31), smoothstep(.3, .8, band));
          vec3 redShale = mix(vec3(.25, .14, .11), vec3(.34, .20, .15), smoothstep(.3, .8, band));
          vec3 sandstone = mix(redShale, vec3(.40, .36, .30), smoothstep(.45, .7, sin(vRocPos.y * 2.1 + warp)));
          vec3 stone = mix(redShale, sandstone, smoothstep(-24., -20., hz));
          stone = mix(stone, grey, smoothstep(-13., -9., hz));
          stone *= .92 + .14 * grain;
          stone *= .8 + .2 * smoothstep(.2, .6, band); // shadowed ledge undercuts
          stone = mix(stone, vec3(.17, .22, .12), smoothstep(.66, .5, wn.y) * .5 * step(.55, grain)); // moss, ferns and ledge growth
          diffuseColor.rgb = mix(diffuseColor.rgb, stone, rock);
        }
      `);
      shader.uniforms.rocSnow = SNOW; shader.uniforms.rocWet = WET; shader.uniforms.rocDetail = GROUND_DETAIL;
      shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb = mix(diffuseColor.rgb, stone, rock);','diffuseColor.rgb = mix(diffuseColor.rgb, stone, rock);\n          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9,.92,.95) * (.9 + .1 * grain), rocSnow * smoothstep(.72,.95,wn.y));');
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRocPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRocPos=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRocPos; uniform float rocSnow; uniform float rocWet; uniform sampler2D rocDetail;');
    };
    photo.customProgramCacheKey=()=> 'roc-orthophoto-neutral-v8-detail';
    if (!LOW) addPuddles(photo, .5);
    disposables.push(photo, d.texture);
  }
  let surface = photo || (terrain ? lawnMaterial(features, d.data?.trees || [], x0, y0, size, disposables, d.data?.landcover,!!d.data?.crops) : GROUND_PLAIN);
  // What the ground is made of comes from public-domain aerial photographs (groundcover3d.js): lawn, lots and streets of this square.
  const seen = !photo && d.ground, made = (m, kind) => { if (!seen) return m; const c = m.clone(); c.color = m.color; c.map = m.map; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData = {...m.userData}; disposables.push(c); return groundCover(c, seen, kind); };
  // Weather and late textures change the shared material; its copies follow.
  // Existing 1 m aerial evidence only: a whole local neighbourhood must be
  // strongly non-paved before it can withhold paint or car placement.
  const naturalParkingAt=(x,y)=>!!seen&&Math.max(seen.paved(x,y),seen.paved(x+.8,y),seen.paved(x-.8,y),seen.paved(x,y+.8),seen.paved(x,y-.8))<.23;
  const live = (mesh, m) => { if (mesh && mesh.material !== m) mesh.onBeforeRender = () => { const c = mesh.material; c.roughness = m.roughness; c.metalness = m.metalness; if (c.map !== m.map) { c.map = m.map; c.needsUpdate = true; } }; return mesh; };
  // Capture native terrain sampling through a closure; no crop collision or
  // separate terrain interpolation. The same surface as the road/foliage uses.
  const cropTile=terrain&&d.data?.crops?registerCrops(group,x0,y0,d.data.crops,(x,y)=>meshHeight(x,y)):null;
  if(cropTile&&surface!==GROUND_PLAIN)cropGroundMaterial(surface,cropTile,disposables);
  if (seen) { disposables.push(seen.texture); if (cropTile) disposables.push(seen.farm = farmland(cropTile.raw)); if (surface !== GROUND_PLAIN) groundCover(surface, seen, 'lawn'); }
  // Only the tile(s) intersecting the mapped Riverside public hall get a
  // local visual terrain mask. Sampling, support mesh, roads and exterior
  // elevations are untouched.
  if(x0<-1020&&x1>-1110&&y0<405&&y1>345){
    if(surface===GROUND_PLAIN){const base=surface;surface=base.clone();surface.color=base.color;surface.onBeforeCompile=base.onBeforeCompile;surface.customProgramCacheKey=base.customProgramCacheKey;disposables.push(surface);}
    maskRiversideGround(surface);
  }
  const uvOf = (x, y) => [(x - x0) / size, (y - y0) / size];
  const underpassTile=underpassIntersects(x0,y0,x1,y1),underpassWalls=[],underpassCeiling=[];
  // Ground
  if (terrain) {
    // Keep native regional elevations on every profile; fine LiDAR keeps its existing stride.
    const step = terrain.meshStep, n = Math.floor((terrain.n - 1) / step) + 1, g = terrain.grid * step, H = terrain.h, N = terrain.n;
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [], extra=[],extraUV=[];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = x0 + i * g, y = y0 + j * g; pos.set(V(x, y, H[j * step * N + i * step]), k * 3); uv.set(uvOf(x, y), k * 2); }
    const fineVertices=terrain.fineEdges||terrain.adaptiveCells?.size||underpassTile?new Map():null;
    const appendTri=tri=>{for(const [x,y,z] of tri){
        const X=(x-x0)/g,Y=(y-y0)/g;
        if(Number.isInteger(X)&&Number.isInteger(Y)&&Math.abs(pos[(Y*n+X)*3+1]-z)<1e-5){idx.push(Y*n+X);continue;}
        const key=x+':'+y+':'+z;
        if(!fineVertices.has(key)){fineVertices.set(key,n*n+extra.length/3);extra.push(...V(x,y,z));extraUV.push(...uvOf(x,y));}
        idx.push(fineVertices.get(key));
      }};
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const seam=fineVertices&&seamCellTriangles(terrain,i,j),X=x0+i*g,Y=y0+j*g;
      if(underpassTile&&underpassIntersects(X,Y,X+g,Y+g)){
        const k=j*step*N+i*step,A=[X,Y,H[k]],B=[X+g,Y,H[k+step]],C=[X,Y+g,H[k+step*N]],D=[X+g,Y+g,H[k+step*N+step]];
        for(const tri of seam||[[A,B,D],[A,D,C]]){
          const part=underpassClip(tri);
          for(const t of part.outside)appendTri(t);
          for(const t of part.roof){appendTri(t);underpassCeiling.push(t);}
          underpassWalls.push(...part.walls);
        }
      }else if(!seam){const a=j*n+i;idx.push(a,a+1,a+n+1,a,a+n+1,a+n);}
      else for(const tri of seam)appendTri(tri);
    }
    const geo = new THREE.BufferGeometry();
    const merged=(original,tail)=>{if(!tail.length)return original;const arr=new Float32Array(original.length+tail.length);arr.set(original);arr.set(tail,original.length);return arr;};
    geo.setAttribute('position', new THREE.BufferAttribute(merged(pos,extra), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(merged(uv,extraUV), 2));
    geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
    support(add(geo, surface, false, true,true),'terrain');
  } else {
    const b = new Builder(), up = [0, 1, 0], h = fallbackGround;
    b.tri(V(x0, y0, h), V(x1, y0, h), V(x1, y1, h), up, [0, 0], [1, 0], [1, 1]); b.tri(V(x0, y0, h), V(x1, y1, h), V(x0, y1, h), up, [0, 0], [1, 1], [0, 1]);
    support(add(b.geometry(), surface, false, true,true),'terrain');
  }
  // Always draw reconstructed street surfaces, even over the local aerial reference.
  // Dimensions and markings are estimates unless supplied by OSM tags.
  const roads = new Builder(), walks = new Builder(), yellow = new Builder(), white = new Builder(), curbs = new Builder();
  const up = [0,1,0];
  const meshHeight = (x,y) => terrain ? terrainMeshHeight(terrain,x,y,terrain.meshStep) : fallbackGround;
  const barrierSolids=[];
  if(underpassTile){
    const wall=new Builder(),ceil=new Builder(),fascia=new Builder(),bed=new Builder(),walk=new Builder(),curb=new Builder(),paint=new Builder();
    // An estimated low public-road floor and separate measured high rail top.
    // All sections share the same analytical lower support; no source DEM data
    // is flattened and no additional terrain changes occur beyond the corridor.
    for(const band of underpassBands(x0,y0,x1,y1))for(const [p,q,r] of band.triangles){
      const xyz=v=>V(...v,underpassFloor(...v)+band.lift),uv=v=>[v[0]*.25,v[1]*.25];
      (band.kind==='road'?bed:walk).tri(xyz(p),xyz(q),xyz(r),up,uv(p),uv(q),uv(r));
    }
    support(add(bed.geometry(),ROAD,false,true,true),'road');
    support(add(walk.geometry(),WALK,false,true,true),'sidewalk');
    for(const [p,q] of underpassCurbs(x0,y0,x1,y1)){
      const x=underpassFloor(...p),y=underpassFloor(...q),dx=q[0]-p[0],dy=q[1]-p[1],d=Math.hypot(dx,dy)||1,n=[dy/d,0,dx/d];
      const P=V(...p,x+.16),Q=V(...q,y+.16),A=V(...p,x+.28),B=V(...q,y+.28);
      curb.tri(P,Q,A,n,[0,0],[d*.25,0],[0,.12]);curb.tri(Q,B,A,n,[d*.25,0],[d*.25,.12],[0,.12]);
    }
    if(curb.p.length)support(add(curb.geometry(),UNDERPASS_CONCRETE,false,true),'curb');
    for(const [p,q,r] of underpassPaint(x0,y0,x1,y1)){
      const xyz=v=>V(...v,underpassFloor(...v)+.19);paint.tri(xyz(p),xyz(q),xyz(r),up,[0,0],[0,0],[0,0]);
    }
    // Existing shared yellow paint material; decorative only, no collision.
    if(paint.p.length)layPaint(add(paint.geometry(),CENTER_LINE,false,true),-2);
    for(const [p,q,r] of underpassCeiling){
      const xyz=v=>V(v[0],v[1],underpassUnderside(v[0],v[1])),uv=v=>[v[0]*.2,v[1]*.2];
      ceil.tri(xyz(p),xyz(r),xyz(q),[0,-1,0],uv(p),uv(r),uv(q));
      // Fascia only where the roof begins/ends, never across the roadway interior.
      for(const [a,b] of [[p,q],[q,r],[r,p]])if(underpassRoofEdge(a,b)){
        const dx=b[0]-a[0],dy=b[1]-a[1],D=Math.hypot(dx,dy);if(D<.001)continue;
        const P=V(...a),Q=V(...b),A=xyz(a),B=xyz(b),n=[dy/D,0,dx/D],u=[0,0],v=[D*.25,0],w=[0,.1],z=[D*.25,.1];
        fascia.tri(P,A,Q,n,w,u,z);fascia.tri(Q,A,B,n,z,u,v);
      }
    }
    for(const [p,q] of underpassWalls){
      const dx=q[0]-p[0],dy=q[1]-p[1],D=Math.hypot(dx,dy);if(D<.001)continue;
      const a=underpassFloor(p[0],p[1])+.28,b=underpassFloor(q[0],q[1])+.28,topA=Math.max(a,underpassRoofTop(p[0],p[1],p[2])??p[2]),topB=Math.max(b,underpassRoofTop(q[0],q[1],q[2])??q[2]);if(Math.max(topA-a,topB-b)<.04)continue;
      const P=V(p[0],p[1],a),Q=V(q[0],q[1],b),A=V(p[0],p[1],topA),B=V(q[0],q[1],topB),n=[-dy/D,0,-dx/D];
      wall.tri(P,A,Q,n,[0,0],[0,(topA-a)*.25],[D*.25,0]);wall.tri(Q,A,B,n,[D*.25,0],[0,(topA-a)*.25],[D*.25,(topB-b)*.25]);
      if(Math.max(topA-a,topB-b)>.5){const ring=[p.slice(0,2),q.slice(0,2),[q[0]+dy/D*.15,q[1]-dx/D*.15],[p[0]+dy/D*.15,p[1]-dx/D*.15]];barrierSolids.push({rings:[ring],box:bbox(ring),base:Math.min(a,b),top:Math.max(topA,topB),barrier:true});}
    }
    if(wall.p.length)add(wall.geometry(),UNDERPASS_CONCRETE,false,true);
    if(ceil.p.length){const slab=add(ceil.geometry(),UNDERPASS_CONCRETE,false,true,true);slab.name='North Clinton underpass soffit';}
    if(fascia.p.length)add(fascia.geometry(),UNDERPASS_CONCRETE,false,true);
    group.userData.northClintonUnderpass={floorTriangles:bed.p.length/9+walk.p.length/9,roofTriangles:underpassCeiling.length,sideEdges:underpassWalls.length};
  }
  // Build-time normals from the same terrain/support sampler as the surface.
  // Flat paving keeps its old cheap normal; grade-break overlays shade smoothly.
  const slopeNormalCache=new Map();
  function slopeNormal(pt){
    const [x,y]=pt,key=x.toFixed(3)+':'+y.toFixed(3),old=slopeNormalCache.get(key);if(old)return old;
    if(terrain?.walls&&wallAt(terrain.walls,x,y,1.2))return up;
    const l=Math.max(x0,x-.7),r=Math.min(x1,x+.7),b=Math.max(y0,y-.7),t=Math.min(y1,y+.7);
    const dx=(meshHeight(r,y)-meshHeight(l,y))/Math.max(.1,r-l),dy=(meshHeight(x,t)-meshHeight(x,b))/Math.max(.1,t-b),L=Math.hypot(dx,1,dy)||1;
    const n=[-dx/L,1/L,dy/L];if(slopeNormalCache.size<8192)slopeNormalCache.set(key,n);return n;
  }
  // Batch edge attenuation separately from the opaque curb. World coordinates
  // stay fixed through camera movement. Only place detail on a known support.
  const contacts=new Builder(), joints=new Builder();
  function seam(p,q,nx,ny,width,lift,opacity) {
    const at=(pt,d)=>{const x=pt[0]+nx*d,y=pt[1]+ny*d;return V(x,y,meshHeight(x,y)+lift+.006);};
    const a=at(p,0), b=at(q,0), c=at(q,width), d=at(p,width), uv=[0,0];
    contacts.tri(a,b,c,up,uv,uv,uv);
    contacts.tri(a,c,d,up,uv,uv,uv);
    for(const alpha of [opacity,opacity,0,opacity,0,0])(contacts.alpha??=[]).push(.009,.008,.007,alpha);
    if(LOW)return;
    // Estimated seam vegetation and dry leaf fragments, no collision or survey data.
    const seed=hash(p[0].toFixed(2)+','+p[1].toFixed(2))>>>0;
    if(seed%17)return;
    const [x,h,z]=at(p,.038);
    const blade=new THREE.Color(seed%3?0x626431:0x998149);
    for(let i=0;i<5;i++){
      const t=i*2.4+seed%6, u=Math.cos(t), v=Math.sin(t);
      joints.tri([x-.012*v,h-.012,z+.012*u],[x+.012*v,h-.012,z-.012*u],
        [x+.052*u,h+.042+.013*((seed>>i)&7),z+.052*v],up,uv,uv,uv,blade);
    }
    const leaf=new THREE.Color(seed%2?0x815535:0x997449);
    for(let i=1;i<=3;i++){
      const [X,H,Z]=at(p,width*i*.25);
      joints.tri([X,H,Z],[X+.044*nx,H+.009,Z-.044*ny],[X+.058*ny,H,Z+.058*nx],up,uv,uv,uv,leaf);
    }
  }
  const paved=(streets||[]).filter(s=>s.kind==='sidewalk');
  const strip = (builder, ax,ay,bx,by,nx,ny,lo,hi,lift) => {
    const polygon=clipRing([[ax+nx*hi,ay+ny*hi],[ax+nx*lo,ay+ny*lo],[bx+nx*lo,by+ny*lo],[bx+nx*hi,by+ny*hi]],x0,y0,x1,y1);
    if (polygon.length<3) return;
    const at=([x,y])=>V(x,y,meshHeight(x,y)+lift),uv=([x,y])=>builder===walks||builder===gardenWalks?flagUV(x,y):[x/4,y/4];
    for(let k=1;k<polygon.length-1;k++){
      const tri=[polygon[0],polygon[k],polygon[k+1]],parts=underpassTile?underpassClip(tri).outside:[tri];
      for(const [p,q,r] of parts)builder.tri(at(p),at(q),at(r),up,uv(p),uv(q),uv(r));
    }
  };
  const insideSurface=(x,y,rs)=>insideRing(x,y,rs[0])&&!rs.slice(1).some(h=>insideRing(x,y,h));
  // Short estimated front walks only where a clear route hits an existing
  // sidewalk in this chunk. Leave photo-backed yards and mapped drives alone.
  const gardenWalks = new Builder();
  const borders = (streets || []).filter(s => ['road', 'sidewalk', 'parking'].includes(s.kind));
  const plots = features.filter(f => f.kind === 'building').map(f => {
    const ring = rings(f)[0];
    return ring ? {f, ring, bounds: bbox(ring)} : null;
  }).filter(Boolean);
  function frontWalk(x, y, nx, ny) {
    if (photo || !borders.length) return;
    const near = plots.filter(({bounds: [a, b, c, d]}) =>
      x + 20 >= a && x - 20 <= c && y + 20 >= b && y - 20 <= d);
    for (let step = 1; step <= 48; ++step) {
      const distance = step * .375;
      const px = x + nx * distance, py = y + ny * distance;
      if (px < x0 + .8 || px > x1 - .8 || py < y0 + .8 || py > y1 - .8 || Water.waterAt(px, py)) return;
      if (near.some(({ring}) => insideRing(px, py, ring) ||
          insideRing(px + ny * .6, py - nx * .6, ring) ||
          insideRing(px - ny * .6, py + nx * .6, ring))) return;
      const hit = borders.find(s => insideSurface(px - x0, py - y0, s.rings));
      if (!hit) continue;
      if (hit.kind !== 'sidewalk' || distance < 1.5) return;
      for (let k = 0; k < distance; k += 1.2) {
        const end = Math.min(k + 1.18, distance);
        strip(gardenWalks, x + k * nx, y + k * ny, x + end * nx, y + end * ny, -ny, nx, -.59, .59, .035);
      }
      return;
    }
  }
  Water.registerBridges(d.data?.hydro); // before the lamps: none may stand where a bridge deck begins
  const lamps = [], curbEdges = [], fronts = [];
  if (!LOW && streets) for (const f of features) {
    if(f.kind!=='building') continue;
    const key=lookKey(f), style=MAIN_STREET[key]?.[3];
    if(!style) continue;
    const ring=rings(f)[0];
    if(!ring) continue;
    const outline=curbRing(ring);
    for(const e of streetEdges(outline,facesNorth(style))) {
      fronts.push({a:outline[e.i],b:outline[(e.i+1)%outline.length],seed:hash(key),door:style==='atrium' ? .157 : .5});
    }
  }
  let grassAreas=[],bikePaint=null,vergeShoulders=[],highwayGlow=[];
  if (streets) {
    const parking = new Builder(), bike = new Builder(), grass = new Builder();
    const plaza = new Builder(), marketBrick=new Builder(), marketStone=new Builder();
    const builders = {parking, sidewalk:walks, road:roads, white, yellow, bike, grass, plaza, crosswalk:white};
    const lift = {parking:.12, sidewalk:.28, road:.16, white:.19, yellow:.19, bike:.18, grass:.07, plaza:.04, crosswalk:.195};
    const roadRings = streets.filter(s => s.kind === 'road').map(s => s.rings.map(r => r.map(([x, y]) => [x + x0, y + y0])));
    const highwayPaint = features.some(f=>f.kind==='road'&&/^(motorway|trunk)(_link)?$/.test(f.tags?.highway||''))?highwayPaintIndex(features):null;
    const onRoad = (x, y) => roadRings.some(([outer, ...holes]) => insideRing(x, y, outer) && !holes.some(h => insideRing(x, y, h)));
    // Parks whose lawns are mapped separately are paved between the lawns (e.g. Parcel 5); the
    // stale aerial photo underneath still shows paint that is no longer there.
    const lawns = features.filter(isGrass);
    // The paving itself now comes with the street surfaces (world_streets v6, sidewalk level, so walking height
    // agrees); lawns inside a paved park sit almost flush with it instead of 21 cm down.
    // Raised exactly where walkGroundAt says so: a lawn whose inside point lies in a hole of a sidewalk surface.
    const inPlaza = r => { if (!r || r.length < 3) return false; let cx = 0, cy = 0; r.forEach(([x, y]) => { cx += x / r.length; cy += y / r.length; });
      if (!insideRing(cx, cy, r)) [cx, cy] = r[0]; const lx = cx - x0, ly = cy - y0;
      return streets.some(sf => sf.kind === 'sidewalk' && insideRing(lx, ly, sf.rings[0]) && sf.rings.slice(1).some(h => insideRing(lx, ly, h))); };
    const turf = lawns.map(f => rings(f).map(r=>clipRing(r,x0,y0,x1,y1)).filter(r=>r.length>=3))
      .filter(rs=>rs.length).map(rs=>({kind:'grass',lift:inPlaza(rs[0])?.25:undefined,rings:rs.map(r=>r.map(([x,y])=>[x-x0,y-y0]))}));
    grassAreas=turf;
    for (const surface of [...turf, ...streets]) {
      const rs = surface.rings.map(r=>r.map(([x,y])=>[x+x0,y+y0]));
      if(surface.kind==='sidewalk')for(const ring of rs){
        const sharedLamps = SHARED?.ownsLamps(id); // shared world places the same lamps as the Unreal export
        let lampRun=10;
        for(let i=0;i<ring.length;i++){
          const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
          if(len<.04)continue;
          // Clipped tile edges are not real curb edges.
          if((Math.abs(a[0]-x0)<.001&&Math.abs(b[0]-x0)<.001)||(Math.abs(a[0]-x1)<.001&&Math.abs(b[0]-x1)<.001)||(Math.abs(a[1]-y0)<.001&&Math.abs(b[1]-y0)<.001)||(Math.abs(a[1]-y1)<.001&&Math.abs(b[1]-y1)<.001))continue;
          // Granite kerb with a rounded nose: vertical face, quarter-round, then a flat top strip a little
          // above the paving. Sampled every metre so it follows the terrain; normals blend between profile
          // segments so the nose shades round.
          const n=Math.ceil(len),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
          let ix=-dy/len,iy=dx/len; // toward the sidewalk
          if(!insideSurface(mx+ix*.3,my+iy*.3,rs)){ix=-ix;iy=-iy;}
          const roadside=onRoad(mx-ix*.6,my-iy*.6)||onRoad(a[0]-ix*.6+dx*.25,a[1]-iy*.6+dy*.25)||onRoad(b[0]-ix*.6-dx*.25,b[1]-iy*.6-dy*.25);
          if (roadside && fronts.length) curbEdges.push({p:a,q:b,ix,iy});
          const prof=roadside?KERB:KERB_PLAIN;
          const seg=prof.map((pt,k)=>k?[pt[0]-prof[k-1][0],pt[1]-prof[k-1][1]]:null);
          const pn=prof.map((_,k)=>{const ns=[seg[k],seg[k+1]].filter(Boolean).map(([dd,dh])=>{const L=Math.hypot(dd,dh);return[-dh/L,dd/L];});const h=ns.reduce((p,q)=>p+q[0],0)/ns.length,u=ns.reduce((p,q)=>p+q[1],0)/ns.length,L=Math.hypot(h,u)||1;return[h/L,u/L];});
          const nrm=k=>[ix*pn[k][0],pn[k][1],-iy*pn[k][0]];
          for(let j=0;j<n;j++){
            const p=[a[0]+dx*j/n,a[1]+dy*j/n],q=[a[0]+dx*(j+1)/n,a[1]+dy*(j+1)/n],ph=meshHeight(...p),qh=meshHeight(...q);
            if(highwayPaint?.((p[0]+q[0])/2,(p[1]+q[1])/2,true)||underpassTile&&underpassAt((p[0]+q[0])/2,(p[1]+q[1])/2))continue;
            if(roadside)seam(p,q,-ix,-iy,.22,.16,.39);
            const at=(pt,h,k)=>V(pt[0]+ix*prof[k][0],pt[1]+iy*prof[k][0],h+prof[k][1]), u0=j*len/n, u1=(j+1)*len/n;
            for(let k=1;k<prof.length;k++){
              const A=at(p,ph,k-1),B=at(q,qh,k-1),C=at(q,qh,k),D=at(p,ph,k),v0=prof[k-1][2],v1=prof[k][2];
              curbs.triN(A,B,C,nrm(k-1),nrm(k-1),nrm(k),[u0,v0],[u1,v0],[u1,v1]);curbs.triN(A,C,D,nrm(k-1),nrm(k),nrm(k),[u0,v0],[u1,v1],[u0,v1]);
            }
          }
          // Black street lamps along the curb, roughly every 28 m (positions are estimates).
          let t=sharedLamps?len:lampRun;
          for(;t<len;t+=LAMP_SPACING){
            const px=a[0]+dx*t/len,py=a[1]+dy*t/len;
            for(const side of [1,-1]){const qx=px+dy/len*.7*side,qy=py-dx/len*.7*side;
              if(qx>=x0&&qx<x1&&qy>=y0&&qy<y1&&!(underpassTile&&underpassAt(qx,qy))&&insideRing(qx,qy,ring)&&onRoad(px-dy/len*1.2*side,py+dx/len*1.2*side)&&lampFree(qx,qy)){lamps.push([qx,qy]);break;}}
          }
          lampRun=sharedLamps?0:t-len;
        }
      }
      const pts = rs.flat();
      const triangles = THREE.ShapeUtils.triangulateShape(rs[0].map(p=>new THREE.Vector2(...p)),
        rs.slice(1).map(r=>r.map(p=>new THREE.Vector2(...p))));
      const repaint=highwayPaint&&['white','yellow','sidewalk'].includes(surface.kind),paved=surface.kind==='sidewalk'||surface.kind==='plaza',turn=paved?flagAngle(rs):0;
      const draw = (a,b,c) => {
        const d1=Math.hypot(a[0]-b[0],a[1]-b[1]), d2=Math.hypot(b[0]-c[0],b[1]-c[1]), d3=Math.hypot(c[0]-a[0],c[1]-a[1]);
        if(terrain && Math.max(d1,d2,d3)>(surface.parkingPaint?.9:4)){
          if(d2>d1&&d2>=d3) return draw(b,c,a);
          if(d3>d1&&d3>d2) return draw(c,a,b);
          const m=[(a[0]+b[0])/2,(a[1]+b[1])/2]; draw(a,m,c); draw(m,b,c); return;
        }
        if(surface.parkingPaint&&[a,b,c,[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]].some(q=>naturalParkingAt(q[0],q[1])))return;
        if(repaint&&highwayPaint((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,surface.kind==='sidewalk'))return;
        if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0) [b,c]=[c,b];
        const xyz=pt=>V(...pt,meshHeight(...pt)+(surface.lift??lift[surface.kind])), uv=pt=>surface.marketSurface==='brick'?flagUV(pt[0],pt[1],turn).map(v=>v*2.5):paved?flagUV(pt[0],pt[1],turn):pt.map(v=>v/(surface.kind==='grass'?2:4));
        // On steep terrain, intersect the pavement with the very same diagonal
        // terrain mesh; otherwise thin road triangles cut into the grassy bank.
        let pieces=[[a,b,c]];
        if(terrain&&(['road','sidewalk','parking','white','yellow','bike','crosswalk'].includes(surface.kind)||surface.marketSurface)){
          const heights=[a,b,c].map(pt=>meshHeight(...pt)),grid=terrain.grid*terrain.meshStep;
          if(surface.kind==='parking'||Math.max(...heights)-Math.min(...heights)>.32||terrainNeedsSeamConform(terrain,[a,b,c]))pieces=conformTerrainTriangle([a,b,c],x0,y0,grid,terrain);
        }else if(terrain&&['grass','plaza'].includes(surface.kind)&&(turfNeedsConform([a,b,c],meshHeight,surface.lift??lift.grass)||terrainNeedsSeamConform(terrain,[a,b,c]))){
          // Existing turf overlays cut through the LiDAR diagonal on the
          // gorge bank, exposing dark facets. Split only risky grass triangles.
          pieces=conformTerrainTriangle([a,b,c],x0,y0,terrain.grid*terrain.meshStep,terrain);
        }
        const builder=surface.marketSurface==='brick'?marketBrick:surface.marketSurface==='stone'?marketStone:builders[surface.kind];
        if(terrain?.walls)pieces=pieces.flatMap(tri=>wallSplit(terrain.walls,tri));
        if(underpassTile)pieces=pieces.flatMap(tri=>underpassClip(tri).outside);
        const graded=terrain&&(pieces.length>1||Math.max(meshHeight(...a),meshHeight(...b),meshHeight(...c))-Math.min(meshHeight(...a),meshHeight(...b),meshHeight(...c))>.12);
        for(const [p,q,r] of pieces){
          if(graded)builder?.triN(xyz(p),xyz(q),xyz(r),slopeNormal(p),slopeNormal(q),slopeNormal(r),uv(p),uv(q),uv(r));
          else builder?.tri(xyz(p),xyz(q),xyz(r),up,uv(p),uv(q),uv(r));
        }
      };
      // The older lane paint on expressways is replaced by highway_visuals3d.js (real lane widths, yellow on the left).
      for(const tri of triangles) draw(...tri.map(i=>pts[i]));
    }
    // Parking paint is driven by mapped spaces or conservative bay estimates beside mapped aisles.
    // No collision objects here. Batch into the existing paint mesh and follow the lot's surface.
    for(const {a,b,source} of parkingPlanForChunk.lines){
      if(window.ROC?.web&&streets.some(s=>s.parkingPaint===source))continue;
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),n=Math.ceil(len/.75);
      if(len<.01)continue;
      for(let i=0;i<n;i++)if(!naturalParkingAt(a[0]+dx*(i+.5)/n,a[1]+dy*(i+.5)/n))strip(white,a[0]+dx*i/n,a[1]+dy*i/n,a[0]+dx*(i+1)/n,a[1]+dy*(i+1)/n,-dy/len,dx/len,-.055,.055,.145);
    }
    // Motorways and ramps: a concrete barrier on the inner (left) edge of each one-way carriageway and a
    // guardrail on the outer edge; ramps get guardrails both sides. Ends of each way (30 m) stay open where
    // ramps merge. Widths follow world_streets.py (lanes x 3.3 m). Placement is estimated, not surveyed.
    // The Low profile used to hide all median and ramp guardrails. Batch
    // the same compact meshes on both profiles, limiting posts/shadows on Low.
    if(features.some(f=>f.kind==='road'&&/^(motorway|trunk)(_link)?$/.test(f.tags?.highway||''))){
      const barrierRoad=roadVisualIndex(roadRings);
      const conc = new Builder(), steel = new Builder(), posts = [];
      const safeRail=(x,y)=>x>=x0&&x<=x1&&y>=y0&&y<=y1&&!barrierRoad(x,y)&&!Water.waterAt(x,y)&&Water.nearDeck(x,y,.8)===null&&!wallAt(terrain?.walls,x,y,1.1)&&!plots.some(p=>insideRing(x,y,p.ring));
      const sweep = (b, pts, side, half, prof) => {
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay, sa] = pts[i - 1], [bx, by, sb] = pts[i], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
          if (L < .05 || !((ax + bx) / 2 >= x0 && (ax + bx) / 2 < x1 && (ay + by) / 2 >= y0 && (ay + by) / 2 < y1)) continue;
          const nx = -dy / L * side, ny = dx / L * side;
          const at = (x, y, k) => { const o = half + prof[k][0]; return V(x + nx * o, y + ny * o, meshHeight(x + nx * half, y + ny * half) + .16 + prof[k][1]); };
          const ring=barrierRing([ax,ay],[bx,by],nx,ny,half,prof);
          const h0=meshHeight(ax+nx*half,ay+ny*half)+.16,h1=meshHeight(bx+nx*half,by+ny*half)+.16;
          // Avoid blocking an adjacent ramp, opposite motorway or intersecting
          // local pavement. Reject the full barrier footprint, not just its centre.
          if(Math.abs(meshHeight(ax+nx*half,ay+ny*half)-meshHeight(ax+nx*Math.max(0,half-2.6),ay+ny*Math.max(0,half-2.6)))>1.1)continue; // up on the bank, no rail
          if(!ring.every(([x,y],j)=>{const z=ring[(j+1)%ring.length];return safeRail(x,y)&&safeRail((x+z[0])/2,(y+z[1])/2);})||!Number.isFinite(h0)||!Number.isFinite(h1)||Math.abs(h0-h1)>1.3)continue;
          barrierSolids.push({rings:[ring],box:bbox(ring),base:Math.min(h0,h1),top:Math.max(h0,h1)+Math.max(...prof.map(p=>p[1])),barrier:true});
          if(b===steel&&(!LOW||i%2===0)){const x=ax+nx*half,y=ay+ny*half;posts.push([x,y,h0]);}
          for (let k = 1; k < prof.length; k++) {
            const A = at(ax, ay, k - 1), B = at(bx, by, k - 1), C = at(bx, by, k), D = at(ax, ay, k);
            const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
            let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const nl = Math.hypot(...n) || 1; n = n.map(v => v / nl);
            b.tri(A, B, C, n, [sa, 0], [sb, 0], [sb, 1]); b.tri(A, C, D, n, [sa, 0], [sb, 1], [sa, 1]);
            // Opaque double-sided material renders the reverse side without
            // duplicate triangles (same profile and lighting, half the rail mesh).
          }
        }
      };
      // Where the two directions run side by side with only a few metres between their yellow lines, one barrier stands on the middle line.
      const ways = features.filter(f => f.kind === 'road' && f.tags?.highway === 'motorway' && ['yes','1','true','-1'].includes(f.tags.oneway) && !(f.tags.bridge && f.tags.bridge !== 'no'));
      const medianBarrier = (f, HL, b) => {
        const P = f.points, line = []; let run = 0, last = -9;
        for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], L = Math.hypot(bx - ax, by - ay); if (L < .05) continue; const ux = (bx - ax) / L, uy = (by - ay) / L;
          for (let s = 0; s < L; s += 1) { if (run + s - last < 3) continue; const x = ax + ux * s, y = ay + uy * s; last = run + s; if (x < x0 - 12 || x > x1 + 12 || y < y0 - 12 || y > y1 + 12) { line.push(null); continue; }
            let best = null; for (const g of ways) { if (g === f) continue; for (let j = 1; j < g.points.length; j++) { const [cx, cy] = g.points[j - 1], [ex, ey] = g.points[j], vx = ex - cx, vy = ey - cy, M = Math.hypot(vx, vy); if (M < .05 || (vx * ux + vy * uy) / M > -.9) continue; const u = ((x - cx) * vx + (y - cy) * vy) / (M * M); if (u < 0 || u > 1) continue; const d = (cx + vx * u - x) * -uy + (cy + vy * u - y) * ux; if (d > 0 && (!best || d < best.d)) best = {d, g}; } }
            if (!best) { line.push(null); continue; } const other = highwayLayout(best.g.tags), gap = best.d - HL.edge - other.edge; line.push(gap > .75 && gap < 2 * (HL.left + .35) + .6 && String(f.id) < String(best.g.id) ? [x - uy * (HL.edge + gap / 2), y + ux * (HL.edge + gap / 2), (run + s) / 4] : null); }
          run += L; }
        let part = []; for (const q of [...line, null]) { if (q) part.push(q); else { if (part.length > 1) sweep(b, part, 1, 0, JERSEY); part = []; } }
      };
      for (const f of features) {
        const t = f.tags || {}, hw = t.highway;
        if (f.kind !== 'road' || !['motorway', 'motorway_link', 'trunk_link'].includes(hw) || t.bridge && t.bridge !== 'no' || t.tunnel && t.tunnel !== 'no'||Number(t.layer)) continue;
        const P = t.oneway==='-1'?[...(f.points||[])].reverse():f.points||[]; if (P.length < 2) continue;
        let total = 0; for (let i = 1; i < P.length; i++) total += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        if (total < 70) continue;
        // Resample every 3 m between 30 m from each end; keep the running length for UVs.
        const pts = []; let run = 0;
        for (let i = 1; i < P.length; i++) {
          const [ax, ay] = P[i - 1], [bx, by] = P[i], L = Math.hypot(bx - ax, by - ay);
          for (let s0 = Math.ceil(run / 3) * 3; s0 <= run + L; s0 += 3) if (s0 >= 30 && s0 <= total - 30) { const u = (s0 - run) / (L || 1); pts.push([ax + (bx - ax) * u, ay + (by - ay) * u, s0 / 4]); }
          run += L;
        }
        if (pts.length < 2) continue;
        const lanes = Math.max(1, Math.min(10, Number(t.lanes) || 2)), half = (Number(t.width) > 0 && Number(t.width) < 20 ? Number(t.width) : lanes * 3.3) / 2;
        const oneway = ['yes','1','true','-1'].includes(t.oneway) || hw !== 'motorway';
        const HL = highwayLayout(t), shaped = oneway && HL.edge > 0; // outside the paved shoulders of highway_visual_core.mjs
        if (hw === 'motorway' && oneway) sweep(conc, pts, 1, shaped ? HL.edge + HL.left + .32 : half + 1.10, JERSEY); else sweep(steel, pts, 1, shaped ? HL.edge + HL.left + .25 : half + .9, WBEAM);
        if (shaped && hw === 'motorway' && oneway) medianBarrier(f, HL, conc);
        sweep(steel, pts, -1, shaped ? HL.edge + HL.right + .25 : half + (hw==='motorway'?1.85:.9), WBEAM);
      }
      const medianMesh=add(conc.geometry(), BARRIER, !LOW, true),railMesh=add(steel.geometry(), GUARDRAIL, !LOW, true);
      if(medianMesh)medianMesh.name='highway-batched-median';if(railMesh)railMesh.name='highway-batched-guardrail';
      if (posts.length) {
        const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .78, .14).translate(0, .39, 0), GUARDRAIL, posts.length), m = new THREE.Matrix4();
        posts.forEach(([x, y, h], i) => { m.makeTranslation(x, h, -y); im.setMatrixAt(i, m); });
        im.computeBoundingSphere(); im.castShadow = !LOW; im.name='highway-instanced-posts'; group.add(im); disposables.push(im.geometry);
      }
    }
    if(terrain?.walls)buildWalls({walls:d.data.walls,bounds:[x0,y0,x1,y1],V,grass,solids:barrierSolids,add:(geo,mat)=>add(geo,mat,!LOW,true),Builder,ground:meshHeight});
    // Optical wear and representative guide panels only on verified road
    // surfaces/clear mapped margins. Never add collision or routing records.
    if(features.some(f=>f.kind==='road'&&/^(motorway|trunk)(_link)?$/.test(f.tags?.highway||''))){
      const waterRings=features.filter(f=>f.kind==='water'&&f.geometry?.type==='Polygon').map(rings),visualRoad=roadVisualIndex(roadRings);
      const pavedIndex=roadVisualIndex(borders.map(s=>s.rings.map(r=>r.map(([x,y])=>[x+x0,y+y0]))));
      const buildingIndex=roadVisualIndex(plots.map(p=>[p.ring])),waterIndex=roadVisualIndex(waterRings);
      const safeSupport=(x,y)=>[[0,0],[.36,0],[-.36,0],[0,.36],[0,-.36]].every(([u,v])=>{
        const X=x+u,Y=y+v;if(!Number.isFinite(meshHeight(X,Y))||visualRoad(X,Y)||Water.waterAt(X,Y)||Water.nearDeck(X,Y,.8)!==null||photorealCovers(X,Y)||wallAt(terrain?.walls,X,Y,.5)?.d<.9)return false;
        return !pavedIndex(X,Y)&&!waterIndex(X,Y)&&!buildingIndex(X,Y);
      });
      const highwayVisuals=buildHighwayVisuals({features,bounds:[x0,y0,x1,y1],ground:meshHeight,onRoad:visualRoad,safeSupport,low:LOW});
      if(highwayVisuals.group.children.length){group.add(highwayVisuals.group);disposables.push(...highwayVisuals.disposables);}
      highwayGlow=highwayVisuals.glow||[];
      // Shoulders share the actual road support/physics layer and existing asphalt
      // material; never float above a terrain triangle or widen routing centre lines.
      for(const poly of highwayVisuals.plan.shoulders){
        const p=wallClip(terrain?.walls,poly.map(v=>v.slice(0,2))),hs=p.map(q=>meshHeight(...q));if(Math.max(...hs)-Math.min(...hs)>1.05)continue; // the bank starts here: no asphalt up a slope
        vergeShoulders.push(p);
        for(let i=1;i<p.length-1;i++){
          let tri=[p[0],p[i],p[i+1]];
          if((tri[1][0]-tri[0][0])*(tri[2][1]-tri[0][1])-(tri[1][1]-tri[0][1])*(tri[2][0]-tri[0][0])<0)tri=[tri[0],tri[2],tri[1]];
          const pieces=terrain?conformTerrainTriangle(tri,x0,y0,terrain.grid*terrain.meshStep,terrain):[tri];
          for(const [a,b,c] of terrain?.walls?pieces.flatMap(t=>wallSplit(terrain.walls,t)):pieces)roads.tri(...[a,b,c].map(q=>V(...q,meshHeight(...q)+.158)),up,...[a,b,c].map(q=>q.map(v=>v/4)));
        }
      }
    }
    roadDetailLayers.push({mesh:support(live(add(parking.geometry(),made(ROAD,'lot'),false,true,true),ROAD),'parking'),kind:'parking'}); bikePaint=bike.geometry(); support(live(add(grass.geometry(),made(GRASS,'lawn'),false,true,true),GRASS),'grass'); support(add(plaza.geometry(),PLAZA,false,true,true),'plaza');
    if(marketBrick.p.length)support(add(marketBrick.geometry(),paverMaterial(),false,true,true),'plaza');
    if(marketStone.p.length)support(add(marketStone.geometry(),PLAZA,false,true,true),'plaza');
  } else for (const f of features) {
    if(f.kind!=='road') continue;
    const tags=f.tags||{}, hw=tags.highway;
    if((tags.bridge&&tags.bridge!=='no')||(tags.tunnel&&tags.tunnel!=='no')||tags.indoor==='yes'||(Number(tags.layer)<0)||(['footway','cycleway','path','pedestrian'].includes(hw)&&Number(tags.layer)>0)||['steps','construction','proposed'].includes(hw)) continue;
    const path=['footway','path','cycleway','pedestrian'].includes(hw);
    const major=['motorway','trunk','primary','secondary','tertiary'].includes(hw);
    const taggedWidth=Number(tags.width), lanes=Number(tags.lanes);
    const half=taggedWidth>0&&taggedWidth<40 ? taggedWidth/2 : path ? 1 : lanes>0&&lanes<=10 ? lanes*1.65 : major ? 5 : 3.2;
    const sidewalk=!path&&!reviewedNoSidewalk(f)&&!reviewedRossmanNoSidewalk(f)&&tags.sidewalk!=='no'&&tags.sidewalk!=='none'&&['primary','secondary','tertiary','residential','living_street','unclassified'].includes(hw);
    let run=0;
    for(let i=1;i<f.points.length;i++){
      const [ax,ay]=f.points[i-1],[bx,by]=f.points[i], dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
      if(L<.01) continue;
      const nx=-dy/L,ny=dx/L, margin=half+3;
      if(Math.max(ax,bx)+margin<x0||Math.min(ax,bx)-margin>x1||Math.max(ay,by)+margin<y0||Math.min(ay,by)-margin>y1){run+=L;continue;}
      const count=Math.ceil(L/2);
      for(let j=0;j<count;j++){
        const t=j/count,q=(j+1)/count,x=ax+dx*t,y=ay+dy*t,X=ax+dx*q,Y=ay+dy*q;
        if(Math.max(x,X)+margin<x0||Math.min(x,X)-margin>x1||Math.max(y,Y)+margin<y0||Math.min(y,Y)-margin>y1) continue;
        if(sidewalk){
          if(tags.sidewalk!=='right') strip(walks,x,y,X,Y,nx,ny,half,half+1.8,.08);
          if(tags.sidewalk!=='left') strip(walks,x,y,X,Y,nx,ny,-half-1.8,-half,.08);
        }
        strip(path?walks:roads,x,y,X,Y,nx,ny,-half,half,path ? .08 : .16);
        if(!path&&major){
          if(tags.oneway!=='yes'&&tags.oneway!=='-1'&&(run+L*t)%10<5) strip(yellow,x,y,X,Y,nx,ny,-.075,.075,.19);
          strip(white,x,y,X,Y,nx,ny,half-.25,half-.15,.19);
          strip(white,x,y,X,Y,nx,ny,-half+.15,-half+.25,.19);
        }
      }
      run+=L;
    }
  }
  support(add(curbs.geometry(),CURB,false,true,true),'curb');
  const streetGlow=ls=>{group.userData.groundLightSources.push(...streetLightSources(ls));return lampGlow(ls,{low:LOW});};
  if(highwayGlow.length){const g=streetGlow(highwayGlow);group.add(g.group);disposables.push(...g.disposables);}
  // Street furniture placed from evidence (world_furniture.py: Mapillary detections, then OSM points).
  // Observed municipal, OSM, and Mapillary lights replace estimated curb patterns where mapped.
  const furniture = mergedPoints(d.data?.furniture || [],[x0,y0,x1,y1]);
  const seenLamps = furniture.filter(f => f.k === 'lamp' && ['mapillary','osm','dataroc'].includes(f.src));
  // Mapped lights and furniture over the river stand on the bridge, not on the riverbed below it.
  const overRiver = (x, y) => { if (!hydro?.wet) return false; const i = Math.round((x - hydro.x0) / hydro.grid), j = Math.round((y - hydro.y0) / hydro.grid); return i >= 0 && j >= 0 && i < hydro.n && j < hydro.n && hydro.level[j * hydro.n + i] === hydro.level[j * hydro.n + i]; };
  const standAt = (x, y) => { const g = meshHeight(x, y), deck = Water.deckAt(x, y, 1e4); return deck !== null && deck > g + 2.5 && overRiver(x, y) ? deck : g + .28; };
  for (let i = seenLamps.length; i--;) if (overRiver(seenLamps[i].x, seenLamps[i].y) && Water.deckAt(seenLamps[i].x, seenLamps[i].y, 1e4) === null) seenLamps.splice(i, 1); // mapped a few metres off, in open water
  if (seenLamps.length) { lamps.length = 0; for (const f of seenLamps) lamps.push([f.x, f.y]); }
  // Orientation: the nearest mapped carriageway within 25 m. Rochester street kit props (props3d isKit) face
  // traffic with their +Z (Blender -Y); benches, bins and racks turn to face the walk, as in tools/roc_street.
  const carriageways = features.filter(f => f.kind === 'road' && !['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'service'].includes(f.tags?.highway) && !(f.tags?.bridge&&f.tags.bridge!=='no')&&!(f.tags?.tunnel&&f.tags.tunnel!=='no')&&!(Number(f.tags?.layer)<0));
  const faceStreet = (x, y) => {
    let best = 625, nx = 0, ny = 0, nearest = null;
    for (const f of carriageways) for (let i = 1; i < f.points.length; i++) {
      const [ax, ay] = f.points[i - 1], [bx, by] = f.points[i], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), px = ax + dx * t - x, py = ay + dy * t - y, d2 = px * px + py * py;
      if (d2 < best && d2 > 1e-6) { best = d2; nx = px; ny = py; nearest=f; }
    }
    return nx || ny ? {angle:Math.atan2(nx,-ny),distance:Math.sqrt(best),name:nearest?.tags?.name||nearest?.name,highway:nearest?.tags?.highway,ordinaryPublic:!['private','no'].includes(nearest?.tags?.access)&&!['private','no'].includes(nearest?.tags?.vehicle)&&Number(nearest?.tags?.layer||0)===0} : null;
  };
  const streetInfo = faceStreet;
  const streetAngle=(x,y)=>streetInfo(x,y)?.angle??null;
  // Public OSM point coordinates supplement sparse photographed pole locations.
  // Revalidate against this exact loaded tile, because the map can change after
  // the read-only regional source review. Never shift a disputed source point.
  let regionPoleBlock;
  const nearBlocks=(x,y)=>(regionPoleBlock??=features.filter(f=>['water','building'].includes(f.kind)).flatMap(f=>{
    const polys=f.geometry?.type==='MultiPolygon'?f.geometry.coordinates:[rings(f)];
    return polys.filter(rs=>rs.length&&rs[0].length>=3).map(rs=>({rs,box:bbox(rs[0])}));
  })).some(c=>x>=c.box[0]&&x<=c.box[2]&&y>=c.box[1]&&y<=c.box[3]&&insideSurface(x,y,c.rs));
  const regional=regionalPoleCandidates([x0,y0,x1,y1],furniture,{low:LOW,accept:p=>{
    const road=streetInfo(p.x,p.y);
    if(!road||!road.ordinaryPublic||!ordinaryRoadType(road.highway)||road.distance>14||!borders.some(s=>s.kind==='road'))return false;
    if(observedAt(p.x,p.y,3,'power_pole').length||signalCandidates(p.x,p.y).some(site=>site.poles.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<1)))return false;
    for(const [dx,dy] of [[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]]){
      const x=p.x+dx,y=p.y+dy;
      if(nearBlocks(x,y)||Water.waterAt(x,y)||
         borders.some(s=>['road','parking'].includes(s.kind)&&insideSurface(x-x0,y-y0,s.rings)))return false;
    }
    if((d.data?.trees||[]).some(([x,y])=>Math.hypot(x-p.x,y-p.y)<.42))return false;
    return true;
  }});
  furniture.push(...regional);
  const FACE_WALK = new Set(['bench', 'bin', 'bike_rack']);
  const turn = (role, f) => f.dir != null ? -f.dir * Math.PI / 180 : (() => { const a = streetAngle(f.x, f.y); return a == null ? hash2(f.x, f.y) * 6.283 : a + (FACE_WALK.has(role) ? Math.PI : 0); })();
  // Estimates are subordinate to observed props, lamp locations and tree crowns.
  if (curbEdges.length) {
    const approaches=roadJunctions(carriageways).map(([x,y])=>[x,y,12]);
    for(const s of streets) if(s.kind==='crosswalk')
      for(const [x,y] of s.rings[0]) approaches.push([x+x0,y+y0,3]);
    const clear=[...PARK_CLEAR,...lamps.map(([x,y])=>[x,y,2]),
      ...furniture.map(f=>[f.x,f.y,2.5]),
      ...(d.data?.trees||[]).map(([x,y,,r])=>[x,y,Math.max(2,r||0)]),
      ...approaches];
    const walk=(x,y)=>paved.some(s=>insideSurface(x-x0,y-y0,s.rings));
    const band=new Builder();
    for(const {corners,ix,iy} of curbPanels(fronts,curbEdges,walk,approaches)){
      const points=corners.map(([x,y])=>V(x,y,meshHeight(x,y)+.285));
      const uv=corners.map(([x,y])=>[(iy*x-ix*y)/1.7,(ix*x+iy*y)/1.7]);
      for(const [a,b,c] of [[0,1,2],[0,2,3]]){
        const [i,j,k]=((points[b][0]-points[a][0])*iy+(points[a][2]-points[b][2])*(-ix))>0?[a,b,c]:[a,c,b];
        band.tri(points[i],points[j],points[k],up,uv[i],uv[j],uv[k]);
      }
    }
    if(band.p.length) add(band.geometry(),paverMaterial(),false,true);
    const extras=mainCurbPlan(fronts,curbEdges,clear,walk,(x,y)=>meshHeight(x,y)+.28);
    const groups={};
    for(const item of extras){
      if(['bench','bin','bike_rack','meter'].includes(item.k))continue; // unknown locations are not surveyed fixtures
      if(photorealCovers(item.x,item.y))continue; // estimated trees and planters never stand in front of a finished building's entrance
      const role=['tree','planter'].includes(item.k)?'curb_'+item.k:item.k;
      (groups[role] ||= []).push(item);
    }
    for(const [role,items] of Object.entries(groups)) placeScanned(role,items,group,{onPlaced:()=>{const list=items.map(f=>fixturePrism({...f,k:role})).filter(Boolean);(group.userData.runtimeColliders??=[]).push(...list);physicsSceneRevision++;}});
  }
  // Representative rural/suburban mailbox estimates, not surveyed mailbox coordinates.
  // Require a source-mapped driveway connected to a residential building and
  // a mapped public road; validate all sides of the small fixture footprint.
  const mailboxHomes=plots.filter(({f})=>['house','detached','semidetached_house','residential'].includes(f.tags?.building));
  const estimatedMail=[];
  for(const f of features){
    if(f.kind!=='road'||f.tags?.highway!=='service'||f.tags?.service!=='driveway'||!f.points||f.points.length<2)continue;
    for(const [a,b,far] of [[f.points[0],f.points[1],f.points.at(-1)],[f.points.at(-1),f.points.at(-2),f.points[0]]]){
      const ll0=Math.hypot(b[0]-a[0],b[1]-a[1]);if(ll0<.7)continue;
      const r=streetInfo(a[0]+(b[0]-a[0])/ll0*.5,a[1]+(b[1]-a[1])/ll0*.5);
      if(!r?.ordinaryPublic||!['residential','unclassified','living_street'].includes(r.highway)||r.distance>6)continue;
      if(!mailboxHomes.some(({bounds:[xA,yA,xB,yB]})=>far[0]>=xA-18&&far[0]<=xB+18&&far[1]>=yA-18&&far[1]<=yB+18))continue;
      const dx=b[0]-a[0],dy=b[1]-a[1],ll=Math.hypot(dx,dy);if(ll<.7)continue;
      let placed=false;
      for(const depth of [3,4.5,6,7.5,9,11]){if(placed)break;for(const side of [1,-1]){
        const x=a[0]+dx/ll*depth-dy/ll*side*1.9,y=a[1]+dy/ll*depth+dx/ll*side*1.9;
        if(x<x0+.5||x>x1-.5||y<y0+.5||y>y1-.5||photorealCovers(x,y))continue;
        if(furniture.some(q=>Math.hypot(q.x-x,q.y-y)<1.2)||estimatedMail.some(q=>Math.hypot(q.x-x,q.y-y)<4)||(d.data?.trees||[]).some(([tx,ty])=>Math.hypot(tx-x,ty-y)<.8))continue;
        if([[0,0],[.35,0],[-.35,0],[0,.35],[0,-.35]].some(([ox,oy])=>nearBlocks(x+ox,y+oy)||Water.waterAt(x+ox,y+oy)||borders.some(s=>insideSurface(x+ox-x0,y+oy-y0,s.rings))))continue;
        estimatedMail.push({x,y,k:'mailbox_home',src:'estimated-driveway',rot:Math.atan2(-dx,-dy)});placed=true;break;
      }}
      break;
    }
  }
  addSurveyObjects(group,estimatedMail,(x,y)=>meshHeight(x,y));
  const curbBins=[];
  for(const m of estimatedMail){
    if(hash2(m.x,m.y)>.38)continue;
    const x=m.x+Math.cos(m.rot)*1.1,y=m.y+Math.sin(m.rot)*1.1;
    if(x<x0+.5||x>x1-.5||y<y0+.5||y>y1-.5||furniture.some(q=>Math.hypot(q.x-x,q.y-y)<1.3)||photorealCovers(x,y))continue;
    if([[0,0],[.35,0],[-.35,0],[0,.35],[0,-.35]].some(([dx,dy])=>nearBlocks(x+dx,y+dy)||Water.waterAt(x+dx,y+dy)||borders.some(q=>insideSurface(x+dx-x0,y+dy-y0,q.rings))))continue;
    curbBins.push({x,y,k:'bin',src:'estimated-driveway-bin',rot:m.rot});
  }
  addSurveyObjects(group,curbBins,(x,y)=>meshHeight(x,y));
  if (furniture.length) {
    const built=new Set(['bench','bin','hydrant','power_pole','bike_rack','utility_box','post_box','stop_sign','meter']);
    const mapped=furniture.filter(f=>built.has(f.k)).map(f=>({...f,style:streetFixtureStyle(f,streetInfo(f.x,f.y)),rot:(f.k==='power_pole'?(streetAngle(f.x,f.y)??turn(f.k,f)):turn(f.k,f))+(f.k==='stop_sign'?Math.PI/2:0),...(f.k==='power_pole'?{streetNormal:streetAngle(f.x,f.y)}:{})}));
    addSurveyObjects(group,mapped,(x,y,k)=>k==='power_pole'?groundSurfaceAt(x,y):standAt(x,y));
  }
  if(seenLamps.length){
    const placed=seenLamps.map(f=>({...f,rot:turn('lamp',f),style:streetFixtureStyle(f,streetInfo(f.x,f.y))}));
    addSurveyObjects(group,placed,standAt);
    const glow=streetGlow(placed.flatMap(f=>fixtureLampHeads(f.style,f.rot).map(q=>({x:f.x+q.dx,y:f.y+q.dy,ground:standAt(f.x,f.y),head:q.head}))));group.add(glow.group);disposables.push(...glow.disposables);
  } else if (lamps.length && hasProp('lamp')) {
    const lampItems=lamps.map(([x,y])=>({x,y,z:meshHeight(x,y)+.28,rot:turn('lamp',{x,y}),k:'lamp'}));
    placeScanned('lamp',lampItems,group,{onPlaced:()=>{(group.userData.runtimeColliders??=[]).push(...lampItems.map(fixturePrism).filter(Boolean));physicsSceneRevision++;}});
    const glow = streetGlow(lamps.map(([x, y]) => ({x, y, ground: meshHeight(x, y) + .28, head: 4.15})));
    group.add(glow.group); disposables.push(...glow.disposables);
  } else if (lamps.length) {
    const poles = new THREE.InstancedMesh(lampPoleGeo, LAMP_METAL, lamps.length), heads = new THREE.InstancedMesh(lampHeadGeo, LAMP_METAL, lamps.length);
    const m = new THREE.Matrix4();
    lamps.forEach(([x, y], i) => { m.makeTranslation(x, meshHeight(x, y) + .28, -y); poles.setMatrixAt(i, m); heads.setMatrixAt(i, m); });
    poles.castShadow = heads.castShadow = true; poles.computeBoundingSphere(); heads.computeBoundingSphere();
    const feet=new THREE.InstancedMesh(footingGeo,footingMat,lamps.length);
    feet.instanceMatrix.copy(poles.instanceMatrix);
    feet.receiveShadow=true;
    group.add(poles, heads, feet);
    const glow = streetGlow(lamps.map(([x, y]) => ({x, y, ground: meshHeight(x, y) + .28, head: 4.7})));
    group.add(glow.group); disposables.push(...glow.disposables);
  }
  // Parked cars along the curb (estimated, see street_detail.js); solid to walk into.
  const parkedSolid = [];
  if (!LOW) {
    const parked = parkedCars(features.filter(f => f.kind === 'road'), [x0, y0, x1, y1], (x, y) => meshHeight(x, y) + .16, hash(id), PARK_CLEAR);
    group.add(parked.group);
    for (const p of parked.colliders) {
      const g = meshHeight(p.x,p.y)+.16, ring=hullRing(p.x,p.y,p.heading,p);
      parkedSolid.push({group:COLLISION_GROUPS.VEHICLE,rings:[ring],box:bbox(ring),top:g+(p.height||1.53),base:g,parked:true});
    }
  }
  roadDetailLayers.push({mesh:support(add(walks.geometry(),WALK,false,true,true),'sidewalk'),kind:'walk'},
    {mesh:support(live(add(roads.geometry(),made(ROAD,'road'),false,true,true),ROAD),'road'),kind:'road'});
  // Decorative, photo-sourced surface art clipped onto the actual paved
  // triangles. No new collisions, underground records or artificial slopes.
  const paintCells=spatialCells((streets||[]).filter(s=>['white','yellow','bike','crosswalk'].includes(s.kind)),s=>bbox(s.rings[0]));
  const pavementSampler=(bikePaint||yellow.p.length||white.p.length||terrain&&streets&&!field&&roadDetailLayers.some(l=>l.kind==='road'&&l.mesh))?pavedReceiver(roadDetailLayers):null;
  const surfaceDetail=addRoadSurfaceDetails(group,{layers:roadDetailLayers,sampler:pavementSampler,mapped:furniture,features,bounds:[x0,y0,x1,y1],low:LOW,
    blocked:(x,y)=>nearBlocks(x,y)||Water.waterAt(x,y)||Water.nearDeck(x,y,.5)!==null||photorealCovers(x,y),
    paint:(x,y)=>cellItems(paintCells,x-x0,y-y0).some(s=>insideSurface(x-x0,y-y0,s.rings)),
    junctions:roadJunctions(carriageways)});
  if(surfaceDetail){disposables.push(surfaceDetail.geometry);lampReceivers.push(surfaceDetail);}
  layPaint(add(projectPavedPaint(bikePaint,pavementSampler),BIKE_LANE,false,true,true),-3);
  layPaint(add(projectPavedPaint(yellow.geometry(),pavementSampler),CENTER_LINE,false,true),-2); layPaint(add(projectPavedPaint(white.geometry(),pavementSampler),EDGE_LINE,false,true),-1);
  if(!terrain&&!photo){
    const water=new Builder(),parks=new Builder();
    for(const f of features){
      if(!['water','vegetation'].includes(f.kind)||f.geometry?.type!=='Polygon') continue;
      const rs=rings(f).map(r=>clipRing(r,x0,y0,x1,y1)).filter(r=>r.length>=3);
      if(rs.length) fillPolygon(f.kind==='water'?water:parks,rs,fallbackGround+.02,()=>[0,0]);
    }
    add(water.geometry(),WATER,false,true); add(parks.geometry(),PARK,false,true);
  }
  const waterMesh = Water.buildWater(hydro);
  if (waterMesh) { group.add(waterMesh); disposables.push(waterMesh.geometry); }
  Water.registerBridges(hydro); // before drawing: chunks share one deck profile per bridge
  const bridgeGroup = Water.buildBridges(hydro, [x0, y0, x1, y1], {walk: WALK, road: ROAD, tags: id => features.find(f => f.id === id)?.tags});
  if (bridgeGroup) { group.add(bridgeGroup); bridgeGroup.traverse(o => { if (o.isMesh && !o.isInstancedMesh) disposables.push(o.geometry); }); }
  Water.register(id, hydro);
  // Buildings: walls owned by the chunk containing each edge midpoint; roofs clipped to the chunk square.
  const swatchRoofs = new Builder(), painted = new Map();
  const libertyBatches = new Map(), sibleyBatches = new Map();
  const mappedSolid=(group.userData.surveyObjects||[]).map(f=>{const b=fixturePrism(f);if(b&&f.k==='meter'){b.breakaway=breakawayKey('meter',f.x,f.y);b.breakawayKind='meter';}return b;}).filter(Boolean);
  if(!seenLamps.length&&!hasProp('lamp'))for(const [x,y] of lamps){const q=fixturePrism({k:'lamp',x,y,z:meshHeight(x,y)+.28});if(q)mappedSolid.push(q);}
  const walls = Object.fromEntries(STYLES.map(s => [s, new Builder()])), roofs = new Builder(), colliders = [...parkedSolid,...barrierSolids,...mappedSolid];
  const soffits = new Builder(), lobbyFloors = new Builder(), columns = [], parapets = new Builder(), units = [];
  let handMatched = 0;
  // Street detail (storefronts, awnings, signs, fire escapes) on walls that face a street, downtown only.
  const dress = !LOW && d.data ? new Dressing() : null, escapes = new Map();
  // 3D facade relief over the painted windows: sills, lintels, side frames, floor bands and cornices.
  // Window rectangles match facadeTexture() (128 px tiles, one window per bay per floor).
  const relief = [];
  const TRIM = {brick: 0xd6ccba, stone: 0xe4d9c2, concrete: 0xc9c4b8, house: 0xf3f0e8};
  const addBox = (ax, ay, dx, dy, ox, oy, t, z, w, h, dep, color) => { // t: metres along the wall, z: height, dep: out of the wall
    relief.push({x: ax + dx * t + ox * dep / 2, y: ay + dy * t + oy * dep / 2, z, w, h, dep, rot: Math.atan2(dy, dx), color}); };
  // Cut out the photo plane, wrap each reveal and set the original pixels
  // behind the opening. All frames share the chunk's instanced relief draw.
  const glassBatches=new Map();
  function recessedPhoto(name,wall,p,q,lo,hi,u0,u1,v0,v1,nrm){
    const holes=photoOpenings(name,u0,u1,v0,v1);
    if(!holes.length)return false;
    const len=Math.hypot(q[0]-p[0],q[1]-p[1]), dx=(q[0]-p[0])/len, dy=(q[1]-p[1])/len;
    const along=u=>len*(u-u0)/(u1-u0), height=v=>lo+(hi-lo)*(v-v0)/(v1-v0);
    const xyz=(u,v,d)=>V(p[0]+dx*along(u)-dy*d,p[1]+dy*along(u)+dx*d,height(v));
    const quad=(mesh,a,b,c,d,normal,A,B,C,D)=>{
      mesh.tri(a,b,c,normal,A,B,C);
      mesh.tri(a,c,d,normal,A,C,D);
    };
    const plane=(mesh,l,r,b,t,d)=>quad(mesh,xyz(l,b,d),xyz(r,b,d),xyz(r,t,d),xyz(l,t,d),
      nrm,[l,b],[r,b],[r,t],[l,t]);
    for(const strip of photoStrips(holes,u0,u1,v0,v1))plane(wall,...strip,0);
    if(!glassBatches.has(name))glassBatches.set(name,new Builder());
    const pane=glassBatches.get(name);
    for(const {l,r,b,t,d,n,m,finish} of holes){
      plane(pane,l,r,b,t,d);
      const x=along(l), z=height(b), w=along(r)-x, h=height(t)-z;
      const frame=(s,y,width,high,depth,out,color)=>addBox(p[0]+dy*out,p[1]-dx*out,
        dx,dy,dy,-dx,x+s,z+y,width,high,depth,color);
      const sash=finish==='sash',entry=finish==='entry';
      const color=sash?0xd2c8af:finish==='iron'?0x56605d:0x362820;
      // Solid jambs, head and sill close all four exposed sides of the cut.
      const stone=entry?0x977f67:sash?0x8b7560:0x61534a;
      for(const s of [-.016,w+.016])frame(s,h/2,.032,h,d+.01,-d,stone);
      for(const y of [-.016,h+.016])frame(w/2,y,w,.032,d+.01,-d,stone);
      if(entry){
        const bronze=0x513926,brass=0xb49157;
        const side=.19*w, head=.62*h;
        for(const s of [.03,side,w/2,w-side,w-.03])frame(s,head/2,.073,head,.095,-d,bronze);
        for(const y of [.09,head,h-.05])frame(w/2,y,w,.105,.115,-d,bronze);
        for(const s of [w*.345,w*.655]){
          frame(s,.26,w*.29,.40,.074,-d,0x3e2c20);
          frame(s,head*.78,w*.30,.058,.09,-d,bronze);
        }
        for(const sign of [-1,1]){
          const s=w/2+sign*.117;
          frame(s,1.1,.034,.47,.033,.151-d,brass);
          for(const y of [.89,1.31])frame(s,y,.038,.034,.10,.07-d,brass);
        }
        for(let i=1;i<6;i++)frame(i*w/6,(head+h)/2,.034,h-head,.06,-d,bronze);
        frame(w/2,.018,w,.045,d+.15,-d,0x968978);
        frame(w/2,h+.05,w+.20,.11,.21,0,0xc9b396);
      }else{
        for(let i=0;i<=n;i++){
          const edge=i===0||i===n;
          frame(w*i/n,h/2,edge ? .062 : .027,h,edge ? .085 : .046,-d,color);
        }
        for(let i=0;i<=m;i++)frame(w/2,h*i/m,w,(i===0||i===m) ? .065 : .036,.056,-d,color);
        frame(w/2,-.045,w+.13,.094,.13,.002,sash?0xcaba9d:0x796c60);
      }
    }
    return true;
  }
  const roadSegs = features.filter(f => f.kind === 'road' && !['footway', 'path', 'steps', 'cycleway', 'track', 'service', 'pedestrian'].includes(f.tags?.highway))
    .flatMap(f => f.points.slice(1).map((p, i) => [f.points[i], p]));
  const nearStreet = (x, y) => roadSegs.some(([[ax, ay], [bx, by]]) => { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)); return Math.hypot(ax + dx * t - x, ay + dy * t - y) < 10; });
  // Does the wall a-b (outside to the right) face a mapped street? Returns the clear distance to its centre line, or null.
  const facesStreet = (a, b, reach = 24) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return null;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = (b[1] - a[1]) / L, ny = (a[0] - b[0]) / L; let best = null;
    for (const [[ax, ay], [bx, by]] of roadSegs) {
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy || 1))), rx = ax + t * dx - mx, ry = ay + t * dy - my, q = Math.hypot(rx, ry);
      if (q < reach && (rx * nx + ry * ny) / (q || 1) > .7 && (best === null || q < best)) best = q;
    }
    return best;
  };
  // A wall within 1.5 m of another building is a party wall: no windows, doors or trim on it.
  const nextDoor = (f, a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2 + (b[1] - a[1]) / L * 1.5, y = (a[1] + b[1]) / 2 - (b[0] - a[0]) / L * 1.5;
    return plots.some(p => p.f !== f && x > p.bounds[0] && x < p.bounds[2] && y > p.bounds[1] && y < p.bounds[3] && insideRing(x, y, p.ring));
  };
  const forms = new FormBatch(LOW); let mediumEntryBudget=LOW?8:64, mediumTrimBudget=LOW?80:0;
  const heights = d.data?.heights || {};
  const exportedIds = new Set(d.game?.ids || []);
  const rebuiltStreet = new Set();
  // The legacy export batches lose individual building IDs. Only supersede
  // a plain chunk if it contains no photo materials or scanned geometry.
  const plainExport = !d.game?.scans?.length && !d.game?.materials?.some(batch => batch.photo);
  const reviewedWalls = (d.reviewed || []).filter(Boolean);
  const kitHouses = [];
  const civicPoints=features.filter(f=>f.kind==='infrastructure'&&f.points?.length===1&&civicExteriorKind(f.tags));
  // Plain building=yes footprints of house size count as houses unless they share a wall with a neighbour
  // (attached storefronts and row houses on Main Street keep the downtown treatment).
  {
    const smallYes = features.filter(f => f.kind === 'building' && f.tags?.building === 'yes' && f.points?.length >= 3 &&
      (a => a >= 40 && a <= 260)(Math.abs(ringArea(f.points))));
    if (smallYes.length) {
      const others = features.filter(f => f.kind === 'building' && f.points?.length >= 3).map(f => ({f, r: f.points, b: bbox(f.points)}));
      for (const f of smallYes) {
        const [a0, b0, a1, b1] = bbox(f.points);
        const touching = others.some(o => o.f !== f && o.b[0] < a1 + .6 && o.b[2] > a0 - .6 && o.b[1] < b1 + .6 && o.b[3] > b0 - .6 &&
          f.points.some(([x, y]) => ringDistance(x, y, o.r) < .5));
        f._smallLot = !touching;
      }
    }
  }
  if (field) for (const s of field.colliders(x0, y0, x1, y1)) colliders.push({f:{id:'airport',kind:'barrier',tags:{}},rings:[s.ring],box:bbox(s.ring),top:s.top,base:s.base});
  for (const f of features) {
    if (f.kind !== 'building') continue;
    const fullRings = rings(f); if (!fullRings.length) continue;
    const m = heights[f.id], mass = massingFor(f), fix = SHARED?.heightFor(lookKey(f));
    f._downtown = !!d.data && !d.data.coarseTerrain;
    // LiDAR massing: nested tiers (tower over store over podium) replace the single measured height.
    const base = mass ? mass.base : m ? m[1] : groundAt(fullRings[0][0][0], fullRings[0][0][1]);
    const height = fix ?? (mass ? mass.tiers.at(-1).top - mass.base : m?.[0] ?? f.survey_height_m ?? streetHeight(lookKey(f), f.height_m ?? 6, f.tags));
    const look = lookFor(f), exported = exportedIds.has(f.id) && !mass;
    if (f.zoning) f._zoningProtected = !!(look || exported || fix != null || wallColour(f) ||
      reviewedWalls.some(({wall:[ax,ay,bx,by]}) => ringDistance(x0+(ax+bx)/2,y0+(ay+by)/2,fullRings[0])<1.5));
    // A RealityScan model (recon3d.js) that passed its quality gate replaces the drawn building; collision stays the footprint.
    const airportBuilding = field?.owns(f.id) && field.ids.get(f.id);
    if (airportBuilding) { colliders.push({f,rings:fullRings,box:bbox(fullRings[0]),top:base+airportBuilding.h,base:base-2}); continue; }
    if (RECON.ids.has(f.id)) { colliders.push({f,rings:fullRings,box:bbox(fullRings[0]),top:base+height,base}); continue; }
    // Photographic buildings (photoreal3d.js) replace every other look of that building, on Low too.
    const photo = photoreal(lookKey(f));
    if (photo) { rebuiltStreet.add(f.id); if (!(String(f.id).includes('-part-') || photo.meta.also?.length) || !colliders.some(c => c.civic === photo.meta.id)) for (const s of photo.meta.solids) colliders.push({f, rings: [s.ring], box: bbox(s.ring), base: s.low === undefined ? (s.foot === undefined ? base : photo.meta.base + s.foot) : photo.meta.base + s.low, top: photo.meta.base + s.top, civic: photo.meta.id, ...(s.low === undefined ? {} : {barrier: true})}); continue; }
    // Landmark kit (kit3d.js): modules with real window depth over the LiDAR tiers replace the extrusion; not on Low.
    if (!LOW && mass && KIT_SPECS[lookKey(f)]) { colliders.push({f,rings:fullRings,box:bbox(fullRings[0]),top:base+height,base}); kitPending.add(lookKey(f)); continue; }
    // Only substitute after a successful build. Keep reviewed facades, scanned
    // models, mapped paint, custom heights, split footprints and Low untouched.
    const streetId = lookKey(f);
    const kodak=streetId==='osm-way-108352105', sibleySite=streetId==='osm-way-108356292';
    if (!LOW && (kodak || sibleySite) && !String(f.id).includes('-part-') &&
        (!exported || plainExport) && fullRings.length===1 &&
        !reviewedWalls.some(({wall:[ax,ay,bx,by]}) =>
          ringDistance(x0+(ax+bx)/2,y0+(ay+by)/2,fullRings[0])<1.5) &&
        !wallColour(f) && fix==null) {
      const ring=fullRings[0], [west,south,east,north]=bbox(ring);
      const fullHQ=kodak && west < -2010 && east > -1880 && south < 870 && north > 1020;
      const H=height>=35 && height<=70 ? height : 51;
      // Registered photos win when installed. LiDAR tiers give the model its measured wing height instead of hiding it.
      const tiers=sibleySite && !sibleyMaterials.size && sibleyParts(fullRings,0,H);
      const measured=tiers && mass && mass.tiers.map(t=>t.top-base).filter(t=>t>15 && t<H-8).at(-1);
      if(measured) tiers[0].top=tiers[1].lo=measured;
      if(fullHQ || tiers) {
        if(!civicModels.has(streetId)){
          const root=new THREE.Group();
          if(fullHQ) root.add(eastmanHQ(ring));
          else {
            const roof=tiers[0].top;
            root.add(sibleySquare(ring,tiers[1].rs[0],roof,H));
            const sharedClock=SHARED?.items?.find(it=>it.p.id==='lp.sibley-clock-tower');
            if(sharedClock){
              sharedClock.p.roof_z=base+roof;
              if(sharedClock.obj)sharedClock.obj.position.y=base+roof;
            }else{
              const clock=sibleyClock();clock.position.set(-792,roof,-519);clock.rotation.y=.262;root.add(clock);
            }
          }
          root.position.y=base;root.name=streetId;
          civicModels.set(streetId,root);scene.add(root);
        }
        rebuiltStreet.add(f.id);
        const collision=tiers || [{rs:fullRings,top:26},
          {rs:[[[-1942,864],[-1913.5,890.7],[-1937,916.4],[-1965.8,890]]],top:79}];
        for(const t of collision)colliders.push({f,rings:t.rs,box:bbox(t.rs[0]),base,top:base+t.top,civic:streetId});
        continue;
      }
    }
    if (!LOW && !look && (!exported || plainExport) && fix == null && !wallColour(f) &&
        MAIN_STREET[streetId] && !KIT_SPECS[streetId] && fullRings.length === 1 &&
        !String(f.id).includes('-part-') && f.geometry?.type !== 'MultiPolygon' &&
        !reviewedWalls.some(({wall:[ax,ay,bx,by]}) =>
          ringDistance(x0+(ax+bx)/2,y0+(ay+by)/2,fullRings[0])<1.5)) {
      const shape = mass || {base, tiers:[{top:base + height, polygons:[fullRings]}]};
      const spec = mainStreetSpec(streetId, shape, f.tags);
      if (spec && buildKit(scene, streetId, shape, null, spec)) {
        rebuiltStreet.add(f.id);
        colliders.push({f, rings:fullRings, box:bbox(fullRings[0]), top:base+height, base});
        continue;
      }
    }
    if (exported && !look) { colliders.push({f,rings:fullRings,box:bbox(fullRings[0]),top:base+height,base}); continue; }
    // Ordinary houses and garages: the house kit (houses3d.js), drawn once by the chunk holding the centroid.
    const zoningKind = !f._zoningProtected && zoneEligible({tags:f.tags,name:f.name,zoning:f.zoning}) && Math.abs(ringArea(fullRings[0]))>=180 ? familyOf(f,height) : null;
    const zoningNonHouse = zoningKind?.why?.startsWith('dated zoning') && ['industrial','commercial_historic','office_midcentury','apartments'].includes(zoningKind.family);
    if (!look && fix == null && (!mass || mass.tiers.length <= 2) && isHouse(f, height) && (!f.regional_placeholder || fullRings.length===1) && !zoningNonHouse) {
      const r0 = fullRings[0]; let cxh = 0, cyh = 0; for (const [x, y] of r0) { cxh += x / r0.length; cyh += y / r0.length; }
      if (cxh >= x0 && cxh < x1 && cyh >= y0 && cyh < y1) kitHouses.push({f, ring: r0, base, height: mass ? height : (m?.[0] ?? f.survey_height_m ?? (f.regional_placeholder ? height : null)), heightEvidence:mass||m?.[0]!=null?'USGS 3DEP LiDAR height':f.survey_height_m!=null?'source surveyed height':f.height_status, cx: cxh, cy: cyh});
      continue;
    }
    if (look) handMatched++;
    // Families that are not flat-roofed boxes (churches, garages, canopies, low shops, barns): forms3d.js. Measured
    // massing with several tiers, matched looks, mapped paint, exports and reviewed walls all take priority.
    const family = look ? null : familyOf(f, height), form = family && CITY[family.family].form;
    if (form && !exported && fix == null && fullRings.length === 1 && !String(f.id).includes('-part-') && (!mass || mass.tiers.length <= 2) && !wallColour(f) &&
        !(family.family === 'church' && f.tags?.religion && f.tags.religion !== 'christian') &&
        !reviewedWalls.some(({wall: [ax, ay, bx, by]}) => ringDistance(x0 + (ax + bx) / 2, y0 + (ay + by) / 2, fullRings[0]) < 1.5)) {
      const ring = fullRings[0], area = Math.abs(ringArea(ring)), cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      // The body is the highest measured level that covers a good part of the footprint; a small higher one is the tower.
      const body = mass ? mass.tiers.filter(t => t.polygons.reduce((s, p) => s + Math.abs(ringArea(p[0])), 0) > area * .35).at(-1) || mass.tiers[0] : null;
      const e = streetEntrance(ring, roadSegs), p = ring[e], q = ring[(e + 1) % ring.length], E = e >= 0 ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 1;
      const made = forms.add(form, {id: lookKey(f), ring, base, height: body ? body.top - base : height, peak: base + height, front: e >= 0 ? [(q[1] - p[1]) / E, (p[0] - q[0]) / E] : null, tags: f.tags || {}, architecture:f.architecture, family: family.family, rooms: !!dress,roofColour:taggedRoof(f)||f.roof_swatch||roofPhotoTone(f)||estimatedRoof(f,height)},
        cx >= x0 && cx < x1 && cy >= y0 && cy < y1);
      if (made) { for (const w of made.rooms) dress.room(w.a, w.b, w.lo, w.hi, w.id); for (const r of made.solids || [ring]) colliders.push({f, rings: [r], box: bbox(r), top: base + height, base}); continue; }
    }
    const civicLabel=civicExteriorKind(f.tags)||(!f.tags?.amenity&&!['private','no'].includes(f.tags?.access)&&!f.tags?.disused&&!f.tags?.abandoned?
      civicExteriorKind(civicPoints.find(v=>inside(v.points[0][0],v.points[0][1],fullRings[0]))?.tags):'');
    // A deliberately invented, solid civic composition over a source-tagged
    // architectural mass. Authored looks, materials, scans & photo walls win.
    const civicFacade=!!civicLabel&&!look&&!exported&&(!mass||(mass.tiers.length===1&&mass.tiers[0].polygons.length===1))&&fix==null&&fullRings.length===1&&
      !String(f.id).includes('-part-')&&height>=4.4&&height<=22&&
      !reviewedWalls.some(({wall:[ax,ay,bx,by]})=>ringDistance((ax+bx)/2,(ay+by)/2,fullRings[0])<1.5);
    const baseStyle = styleFor(f, height), col = tint(f);
    const mappedPaint = !look && !exported && wallColour(f);
    const lpKey = !exported && look && BUILDINGS[lookKey(f)] === look ? lookKey(f) : null;
    if (lpKey === 'osm-way-555398506' && !mass) fullRings[0] = bankEntrance(fullRings[0]);
    const sibley = baseStyle === 'sibley_tower' && lookKey(f) === 'osm-way-108356292' && !exported;
    const estimatedParts = sibley && !mass && fix == null && sibleyParts(fullRings,base,height);
    if (estimatedParts) {
      const clock = SHARED?.items?.find(it => it.p.id === 'lp.sibley-clock-tower');
      if (clock) {
        clock.p.roof_z = estimatedParts[0].top;
        if (clock.obj) clock.obj.position.y = clock.p.roof_z;
      }
    }
    const parts = mass && fix == null ? mass.tiers.flatMap((t, k) => t.polygons.map((p, i) => ({rs: orientRings(p), lo: k ? t.lows?.[i] ?? mass.tiers[k - 1].top : null, top: t.top, k})))
      : estimatedParts || [{rs: fullRings, lo: null, top: base + height}];
    for (const part of parts) {
    const rs = part.rs, top = part.top, bottom = part.lo ?? base - 4; // walls continue below grade so slopes never show a gap
    const tiers = LOOKS[baseStyle]?.tiers, style = tiers ? tiers[Math.min(part.k ?? 0, tiers.length - 1)] : baseStyle; // per-tier look
    // A hand-matched look over a Blender-exported building wraps just outside the exported mesh.
    // Bands: [style, from, to, texture origin]; windows of each band count from its own bottom edge.
    const push = exported ? 0.12 : 0, ground = part.lo == null ? LOOKS[style]?.base : null, cap = LOOKS[style]?.top;
    const split = ground ? Math.min(top, base + ground.h) : bottom;
    const crown = cap && top - cap.h > split + 2 ? top - cap.h : top;
    const bands = [...(ground ? [[ground.style, bottom, split, base]] : []), [style, split, crown, ground ? split : base],
      ...(crown < top ? [[cap.style, crown, top, crown]] : [])];
    // Where a taller tier continues the same wall upward, there is no roof edge: no cornice band.
    const plainBands = crown < top ? [...bands.slice(0, -1).map(b => b[2] === crown ? [b[0], b[1], top, b[3]] : b)] : bands;
    const higherParts = mass || estimatedParts ? parts.filter(q => q.top > top + .5) : [], higher = higherParts.map(q => q.rs[0]);
    // A lower-tier wall directly under a taller tier's wall (the tower rising straight from the street)
    // wears the taller tier's look all the way down, as on the real building; no cornice in between.
    // LiDAR tier outlines sit up to a few metres inside the base outline (cornices, 1 m cells), so the test is:
    // a point 5 m inside the wall lies in the taller tier and that tier's wall is within 4.5 m of this one.
    const riseStyle = (mx, my, dx, dy) => {
      if (!tiers || !higherParts.length) return null;
      const ix = mx - dy * 5, iy = my + dx * 5;
      const q = higherParts.filter(q => insideRing(ix, iy, q.rs[0]) && ringDistance(mx, my, q.rs[0]) <= 4.5).sort((a, b) => b.top - a.top)[0];
      return q ? tiers[Math.min(q.k, tiers.length - 1)] : null;
    };
    // Split long walls on tiered buildings so the part under a tower and the part under a wing get their own look.
    const edgeRings = tiers && higherParts.length ? rs.map(r => densifyRing(r, 4)) : rs;
    const recess = !exported && ground?.recess && split > base + 2 ? ground.recess : 0;
    const apartment = !look && !exported && !mass && f.tags?.building === 'apartments' &&
      GENERIC.has(style) && top - base >= 5 && !f.tags?.shop;
    const entryEdge = apartment ? streetEntrance(edgeRings[0], roadSegs) : -1;
    const powers = style === 'powers' && !mass && !exported && top - base > 15;
    if (powers && lookKey(f) === 'osm-way-108360405') {
      // The visible lantern sits along the Main frontage, not at the centroid.
      // Estimated from NYS orthoimagery, offset inward for roof clearance.
      const cx = -1385.5, cy = 354.5;
      if (cx >= x0 && cx < x1 && cy >= y0 && cy < y1 && insideRing(cx, cy, rs[0]))
        powersTower(cx, cy, top, item => relief.push(item));
    }
    const flatTop = !powers && !exported && rs[0] && top - base > 3.4 && Math.abs(ringArea(rs[0])) > 160;
    const parapet = !powers && !LOW && !exported && (f._downtown && top - base > 7 || flatTop && Math.abs(ringArea(rs[0])) > 300), lip = top - base > 7 ? .95 : .5;
    const capTone = !look && PARAPET_TONE[style] ? col.clone().multiply(new THREE.Color(PARAPET_TONE[style])) : col;
    // Rooftop equipment, typical for the building's use and size (rooftop_core.mjs; estimated, not surveyed).
    if (flatTop && insideRing((rs[0][0][0] + rs[0][1][0]) / 2, (rs[0][0][1] + rs[0][1][1]) / 2, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]))
      for (const u of rooftopUnits({id: f.id + ':' + top.toFixed(1), rings: rs, blocked: higher, tags: f.tags, height: top - base, low: LOW})) units.push({...u, top, tint: capTone === col ? null : [capTone.r, capTone.g, capTone.b]});
    // Chosen by the program, so it may differ per wall: shops only on the street, blank walls against a neighbour.
    const auto = !look && !exported && FITTED.has(style), hintedEntry=family && CITY[family.family].entry;
    const entryKind = !LOW ? hintedEntry : !look && !exported && !mass && top-base>=4.5 && mediumEntryBudget>0 && ['lobby','docks'].includes(hintedEntry) ? hintedEntry : null;
    const frontEdge = entryKind && part.lo == null && rs[0] ? streetEntrance(edgeRings[0], roadSegs) : -1;
    const civicEdge=civicFacade&&part.lo==null&&rs[0]?streetEntrance(edgeRings[0],roadSegs):-1;
    const walkRings = []; // a recessed lobby lets the player walk under the overhang, up to the inset glass
    for (const r of edgeRings) {
      let run = 0;
      const inner = recess ? insetRing(r, recess) : null; walkRings.push(inner || r);
      for (let i = 0; i < r.length; i++) {
        const a0 = r[i], b0 = r[(i + 1) % r.length], L = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
        const mx = (a0[0] + b0[0]) / 2, my = (a0[1] + b0[1]) / 2;
        if (L > 0.01 && mx >= x0 && mx < x1 && my >= y0 && my < y1) {
          const ox = (b0[1] - a0[1]) / L * push, oy = -(b0[0] - a0[0]) / L * push;
          const a = [a0[0] + ox, a0[1] + oy], b = [b0[0] + ox, b0[1] + oy];
          const nrm = [(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L];
          const covered = higher.length && higher.some(h => insideRing(mx - (b0[1] - a0[1]) / L * .6, my + (b0[0] - a0[0]) / L * .6, h));
          const rise = riseStyle(mx, my, (b0[0] - a0[0]) / L, (b0[1] - a0[1]) / L);
          if(!covered && part.lo==null && paved.length && L>1) {
            const start=inner?inner[i]:a, end=inner?inner[(i+1)%r.length]:b;
            const n=Math.ceil(L/2), point=j=>start.map((v,k)=>v+(end[k]-v)*j/n);
            for(let j=0;j<n;j++){
              const [x,y]=point(j+.5);
              if(paved.some(sf=>insideSurface(x-x0+.12*nrm[0],y-y0-.12*nrm[2],sf.rings)))
                seam(point(j),point(j+1),nrm[0],-nrm[2],.32,.28,.52);
            }
          }
          const lp = lpKey && part.lo == null && libertyWall(lpKey,a0,b0);
          const textured = lp && libertyMaterials.has(lp.name);
          const registration = sibley && sibleyWall(a,b);
          // A continuous photo may span several painted storeys. Split only the fallback.
          const edgeBands = textured && !recess ? [[style,bottom,top,base]] : powers ? powersBands(bottom, base, top) : rise ? plainBands.map(b => b[0] === style ? [rise, b[1], b[2], b[3]] : b) : covered ? plainBands : bands;
          const street = auto && part.lo == null ? facesStreet(a0, b0) : null, against = auto && L > 1 && nextDoor(f, a0, b0), blank = against && AUTO_BLANK[style];
          const shopfront = auto && ground && street !== null && !against;
          const own = !auto || shopfront || (!ground && !blank) ? edgeBands : plainBands.filter(b => b[0] !== ground?.style).map((b, n) => [n || !blank ? b[0] : blank, n ? b[1] : bottom, b[2], n ? b[3] : base]);
          if (i === frontEdge && r === edgeRings[0] && !against && facesStreet(a0, b0, 40) !== null && (!LOW||mediumEntryBudget>0)){
            forms.entrance(entryKind, {id: lookKey(f), a: a0, b: b0, base: Math.max(base, groundAt(mx, my)), top, room: LOW ? .4 : Math.max(.4, Math.min(3, facesStreet(a0, b0, 40) - 8.5))}); if(LOW)mediumEntryBudget--;
          }
          for (const [s, lo, hi, o, rows] of own) {
            if (hi - lo < 0.01) continue;
            const [bw, bh] = BAY[s];
            // Fit only generated bays. Preserve authored wraps and photo registration.
            const fit = powers || ((GENERIC.has(s) || FITTED.has(s)) && !look && !exported)
              ? facadeLayout(L, hi - Math.max(lo, o), bw / TILE, bh / TILE, TILE, hash(f.id) + i) : null;
            const per = GENERIC.has(s) || FITTED.has(s) ? TILE : 1;
            const rbw = fit?.bay ?? bw / per, rbh = rows ? (hi - o) / rows : (fit?.storey ?? bh / per);
            let u0 = fit?.u0 ?? run / bw, u1 = fit?.u1 ?? (run + L) / bw;
            const origin = fit ? Math.max(lo, o) : o;
            const repeatH = fit ? rbh * TILE : bh;
            let v0 = (lo - origin) / repeatH, v1 = (hi - origin) / repeatH;
            const [p, q] = recess && s === ground.style ? [inner[i], inner[(i + 1) % r.length]] : [a, b];
            let wall = walls[s];
            if (textured && s !== 'lobby') {
              if (!libertyBatches.has(lp.name)) libertyBatches.set(lp.name,new Builder());
              wall = libertyBatches.get(lp.name);
              const start = recess ? split : base;
              u0=lp.from; u1=lp.to;
              v0=(lo-start)/(top-start); v1=(hi-start)/(top-start);
            }
            if (registration && (s === 'sibley_tower' || s === 'sibley_store')) {
              const {side,start,end,bays} = registration;
              const towerFace = side === 'east' || side === 'south';
              const low = base + 4.2, high = (towerFace ? base + height : top) - 1.6;
              if (high > low && (towerFace || part.lo == null)) {
                if (sibleyMaterials.has(side)) {
                  if (!sibleyBatches.has(side)) sibleyBatches.set(side,new Builder());
                  wall = sibleyBatches.get(side);
                  u0 = start * (towerFace ? 1 : bays); u1 = end * (towerFace ? 1 : bays);
                  v0 = (lo-low)/(high-low); v1 = (hi-low)/(high-low);
                }
                const dx=(b[0]-a[0])/L, dy=(b[1]-a[1])/L;
                const trim = (pos,z,w,h,dep,color) => addBox(a[0],a[1],dx,dy,dy,-dx,pos,z,w,h,dep,color);
                for (let j=Math.ceil(start*bays-.00001);j<end*bays-.00001;j++) {
                  trim((j/bays-start)*L/(end-start),(lo+hi)/2,.23,hi-lo,.14,towerFace?0x84472e:0xa37d63);
                }
                if (Math.abs(hi-high)<.1) {
                  trim(L/2,hi,L,.18,.42,0x594639);
                  trim(L/2,hi+.18,L,.18,.57,0xb79474);
                }
                if (Math.abs(lo-low)<.1) trim(L/2,lo,L,.24,.33,0xd3c8b9);
              }
            }
            if (mappedPaint && GENERIC.has(s)) {
              if (!painted.has(s)) painted.set(s, new Builder());
              wall = painted.get(s);
            }
            wall.datum=[base,top];
            wall.weather=(!look&&!exported&&!textured&&!registration&&!powers&&(GENERIC.has(s)||/^(?:auto_|fam_)/.test(s)))?faceWeather(f,{family:family?.family||s,style:s,a:a0,b:b0,base,height:top-base,street:street!==null,covered,adjacent:against,ground:part.lo==null,allowIvy:!shopfront&&!recess}):null;
            if (!(textured && wall===libertyBatches.get(lp.name) &&
                recessedPhoto(lp.name,wall,p,q,lo,hi,u0,u1,v0,v1,nrm))) {
              wall.tri(V(p[0], p[1], lo), V(q[0], q[1], lo), V(q[0], q[1], hi), nrm, [u0, v0], [u1, v0], [u1, v1], col);
              wall.tri(V(p[0], p[1], lo), V(q[0], q[1], hi), V(p[0], p[1], hi), nrm, [u0, v0], [u1, v1], [u0, v1], col);
            }
            if (powers && L > 1) {
              const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
              const part = (pos,z,w,h,depth,color) => addBox(a[0],a[1],dx,dy,dy,-dx,pos,z,w,h,depth,color);
              for (let row = 1; row <= rows; row++) {
                const z = o + row * rbh, major = row === rows;
                part(L / 2,z - .12,L + .24,.15,major ? .42 : .17,0x736a5c);
                part(L / 2,z,L + .34,.12,major ? .56 : .24,0xc6bba6);
                for (let j = 0; j < fit.columns; j++) {
                  const c = (j + .5) * rbw;
                  if (rows === 1) part(j * rbw + .13,z - rbh / 2,.24,rbh,.26,0x948c7f);
                  else {
                    part(c,z - .88 * rbh,rbw * (rows === 5 ? .61 : .82),.11,.18,0xc1b6a2);
                    if (major) part(j * rbw + .14,z - .29,.22,.36,.33,0x998a75);
                  }
                }
              }
            }
            const mediumTrim=LOW && mediumTrimBudget>0 && !look && !mass && !apartment && auto && street!==null && !against;
            const rects = !textured && !powers && (!LOW && d.data || mediumTrim) && fit?.columns !== 0 && !exported && !covered && L > 2.5 && hi - lo > rbh * .9 ? windowRects(s) : [];
            if (rects.length && rects.length <= 48) {
              const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, ox = dy, oy = -dx, trim = TRIM[s] ?? 0xdcd3c2;
              const f0 = Math.ceil((lo - origin) / rbh - .001), f1 = Math.floor((hi - origin) / rbh + .001);
              const firstBay = fit ? 0 : Math.ceil(run / rbw - .001) * rbw - run; // wall-relative start of the first whole bay
              for (let fl = f0; fl < f1 && fl < f0 + 40; fl++) {
                const base0 = origin + fl * rbh;
                for (let t = firstBay; t + rbw <= L + .01; t += rbw) for (const [rx0, ry0, rx1, ry1] of rects) {
                  const zTop = (1 - ry0) * rbh, zBot = (1 - ry1) * rbh, wl = (rx1 - rx0) * rbw, c0 = t + (rx0 + rx1) / 2 * rbw;
                  if (apartment && i === entryEdge && r === edgeRings[0] && fl === 0 &&
                      Math.round(t / rbw) === Math.floor((fit.columns - 1) / 2)) continue;
                  if (wl < .35 || zTop - zBot < .5) continue;
                  if(LOW){ // Small ground/front-only sill relief; existing instanced trim batch, no per-window draw.
                    if(fl!==f0||mediumTrimBudget<=0||wl>.95*rbw)continue;
                    addBox(a[0],a[1],dx,dy,ox,oy,c0,base0+zBot-.05,wl+.15,.08,.13,trim);mediumTrimBudget--;
                    continue;
                  }
                  addBox(a[0], a[1], dx, dy, ox, oy, c0, base0 + zBot - .05, wl + .22, .09, .16, trim);           // sill
                  if (!/arched|mill/.test(s)) addBox(a[0], a[1], dx, dy, ox, oy, c0, base0 + zTop + .07, wl + .18, .16, .09, trim); // lintel (arches are painted)
                  addBox(a[0], a[1], dx, dy, ox, oy, c0 - wl / 2 - .03, base0 + (zTop + zBot) / 2, .07, zTop - zBot, .07, trim); // frames
                  addBox(a[0], a[1], dx, dy, ox, oy, c0 + wl / 2 + .03, base0 + (zTop + zBot) / 2, .07, zTop - zBot, .07, trim);
                }
              }
              if (!LOW && part.lo == null && lo <= base + .5 && hi > base + 5) addBox(a[0], a[1], dx, dy, ox, oy, L / 2, o + Math.max(1, f0) * rbh, L + .1, .24, .14, trim); // band over the shop floor
              if (!LOW && !apartment && Math.abs(hi - top) < .05 && top - base > 6) { // cornice at the roofline, two steps
                addBox(a[0], a[1], dx, dy, ox, oy, L / 2, top - .3, L + .5, .42, .5, trim);
                addBox(a[0], a[1], dx, dy, ox, oy, L / 2, top - .75, L + .25, .22, .28, trim);
              }
            }
          }
          if(i===civicEdge&&r===edgeRings[0]&&!covered&&!against&&!nextDoor(f,a0,b0)&&!textured&&!registration&&L>=7) {
            const dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,z0=Math.max(base,groundAt(mx,my));
            const panels=civicFacadePanels(civicLabel,L,top-z0);
            if(panels.length){group.userData.civicFacadePanelCount=(group.userData.civicFacadePanelCount||0)+panels.length;}
            for(const d of panels)addBox(a[0],a[1],dx,dy,dy,-dx,d.t,z0+d.z,d.w,d.h,d.depth,d.color);
          }
          if (apartment && !covered && r === edgeRings[0]) {
            const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
            const block = (t, z, w, h, depth, color, offset = 0) =>
              addBox(a[0] + dy * offset, a[1] - dx * offset, dx, dy, dy, -dx, t, z, w, h, depth, color);
            const stone = 0xc1af92, bronze = 0x393530, trim = 0x81705e;
            block(L / 2, base - .25, L, 1.4, .095, trim);
            block(L / 2, base + .48, L, .095, .15, stone);
            block(L / 2, top - .21, L + .14, .26, .24, trim);
            block(L / 2, top - .04, L + .22, .11, .35, stone);
            if (i === entryEdge) {
              // Centre on a whole bay, including on even-bay frontages.
              const count = Math.max(1, Math.round(L / (BAY[style][0] / TILE)));
              const t = (Math.floor((count - 1) / 2) + .5) * L / count;
              const z = Math.max(base, meshHeight(a[0] + dx * t, a[1] + dy * t));
              frontWalk(a[0] + dx * t, a[1] + dy * t, dy, -dx);
              block(t, z + 1.46, 2.46, 3.05, .19, bronze);
              block(t, z + .055, 2.75, .15, .82, trim);
              block(t, z + 2.92, 3.03, .16, 1.28, bronze);
              block(t, z + 3.03, 3.14, .09, 1.36, stone);
              block(t, z + 2.58, 1.95, .34, .045, 0x668087, .19);
              for (const side of [-1, 1]) {
                block(t + side * 1.15, z + 1.48, .27, 2.91, .34, stone);
                block(t + side * .49, z + 1.28, .94, 2.26, .04, 0x59392b, .19);
                block(t + side * .49, z + 1.58, .72, 1.38, .04, 0x304851, .23);
                block(t + side * .49, z + 1.63, .74, .038, .032, bronze, .27);
                block(t + side * .115, z + 1.22, .05, .42, .075, 0xcfac62, .27);
              }
            }
          }
          if (lp && top>base+6) {
            const dx=(b[0]-a[0])/L, dy=(b[1]-a[1])/L;
            const trim=(pos,z,w,h,depth,color)=>addBox(a[0],a[1],dx,dy,dy,-dx,pos,z,w,h,depth,color);
            if (lp.name==='triangle' || lp.name==='point') {
              const H=top-base;
              trim(L/2,base+.415*H,L+.08,.31,.32,0xb6a086);
              trim(L/2,top-.43,L+.23,.25,.48,0x46382e);
              trim(L/2,top-.12,L+.35,.19,.63,0x826851);
              for(let k=.24;k<L;k+=.48)trim(k,top-.55,.19,.18,.34,0x94755a);
              const bays=Math.round(lp.to-lp.from);
              for(let j=0;j<bays;j++){
                trim((j+.5)*L/bays,base+.205*H,L/bays-.12,.13,.14,0xa48c72);
                trim(j*L/bays+.16,base+.207*H,.32,.414*H,.17,0xa38d72);
              }
            } else if (lp.name==='end' || lp.name==='pier') {
              trim(L/2,split,L,.28,.28,0x493e43);
            } else {
              trim(L/2,top-.18,L+.16,.23,.41,0xddd1be);
              if (lp.name==='door') {
                for (const side of [.12,.88])trim(L*side,base+(top-base)*.27,.32,(top-base)*.54,.35,0xc2aa8c);
                trim(L/2,base+(top-base)*.53,L*.85,.2,.64,0x493931);
              }
            }
          }
          if (dress && !textured && !powers && !apartment && !exported && !/^(sibley|temple|brewery|lobby)/.test(look || '') && part.lo == null && !recess && L > 4.5) {
            const ox2 = (b0[1] - a0[1]) / L, oy2 = -(b0[0] - a0[0]) / L, g0 = Math.max(base, groundAt(mx, my));
            const shops = !family || CITY[family.family].shops || !!f.tags?.shop, stairs = !family || CITY[family.family].fire_escape;
            if (!against && (auto ? shopfront || stairs && street !== null : nearStreet(mx + ox2 * 3, my + oy2 * 3))) {
              const glassy = /glass|lobby/.test(style), brickish = /brick/.test(style);
              if (shops && !glassy && top - base < 60) dress.storefront(a0, b0, g0, f.id + ':' + i, {signs: false, theme: !look && !mappedPaint ? assessedCommercialTheme(f) : null}); // names come from the map, never invented (city_places.mjs)
              if (stairs && (brickish || /stone|arched/.test(style)) && top - base > 8 && top - base < 45 && (escapes.get(f.id) || 0) < 2 && L > 7 && (hash(f.id + ':' + i) % 3 !== 0)) { escapes.set(f.id, (escapes.get(f.id) || 0) + 1); dress.fireEscape(a0, b0, g0, top, f.id + ':' + i); }
            }
          }
          if (parapet && !covered) { // a low wall around the flat roof
            const nx = nrm[0], ny = -nrm[2], ia = [a[0] - nx * .3, a[1] - ny * .3], ib = [b[0] - nx * .3, b[1] - ny * .3], t1 = top + lip, up = [0, 1, 0], z = [0, 0];
            parapets.tri(V(a[0], a[1], top - .05), V(b[0], b[1], top - .05), V(b[0], b[1], t1), nrm, z, z, z, capTone);
            parapets.tri(V(a[0], a[1], top - .05), V(b[0], b[1], t1), V(a[0], a[1], t1), nrm, z, z, z, capTone);
            const inn = [-nrm[0], 0, -nrm[2]];
            parapets.tri(V(ib[0], ib[1], top), V(ia[0], ia[1], top), V(ia[0], ia[1], t1), inn, z, z, z, capTone);
            parapets.tri(V(ib[0], ib[1], top), V(ia[0], ia[1], t1), V(ib[0], ib[1], t1), inn, z, z, z, capTone);
            parapets.tri(V(a[0], a[1], t1), V(b[0], b[1], t1), V(ib[0], ib[1], t1), up, z, z, z, col);
            parapets.tri(V(a[0], a[1], t1), V(ib[0], ib[1], t1), V(ia[0], ia[1], t1), up, z, z, z, col);
          }
          else if (flatTop && !covered && L > .6) { // no wall there: the metal edge strip every flat roof has
            const nx = nrm[0], ny = -nrm[2], w = Math.min(.42, L / 3), dx = (b[0] - a[0]) / L * w, dy = (b[1] - a[1]) / L * w, ia = [a[0] - nx * w + dx, a[1] - ny * w + dy], ib = [b[0] - nx * w - dx, b[1] - ny * w - dy], up = [0, 1, 0], z = [0, 0], t1 = top + .07;
            parapets.tri(V(a[0], a[1], t1), V(b[0], b[1], t1), V(ib[0], ib[1], t1), up, z, z, z, col); parapets.tri(V(a[0], a[1], t1), V(ib[0], ib[1], t1), V(ia[0], ia[1], t1), up, z, z, z, col);
            parapets.tri(V(a[0], a[1], top - .16), V(b[0], b[1], top - .16), V(b[0], b[1], t1), nrm, z, z, z, col); parapets.tri(V(a[0], a[1], top - .16), V(b[0], b[1], t1), V(a[0], a[1], t1), nrm, z, z, z, col);
          }
          if (recess) { // ceiling under the overhang, a fascia at its edge, paving and columns at the old wall line
            const ia = inner[i], ib = inner[(i + 1) % r.length], down = [0, -1, 0], up = [0, 1, 0], z = [0, 0];
            soffits.tri(V(a[0], a[1], split), V(ib[0], ib[1], split), V(b[0], b[1], split), down, z, z, z);
            soffits.tri(V(a[0], a[1], split), V(ia[0], ia[1], split), V(ib[0], ib[1], split), down, z, z, z);
            soffits.tri(V(a[0], a[1], split - .45), V(b[0], b[1], split - .45), V(b[0], b[1], split), nrm, z, z, z);
            soffits.tri(V(a[0], a[1], split - .45), V(b[0], b[1], split), V(a[0], a[1], split), nrm, z, z, z);
            const fl = pt => V(pt[0], pt[1], groundAt(pt[0], pt[1]) + .06), uv = pt => pt.map(v => v / 4);
            lobbyFloors.tri(fl(a), fl(b), fl(ib), up, uv(a), uv(b), uv(ib)); lobbyFloors.tri(fl(a), fl(ib), fl(ia), up, uv(a), uv(ib), uv(ia));
            const every = ground.columns || 7.2, angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
            for (let t = Math.ceil(run / every) * every; t < run + L; t += every) {
              const f0 = (t - run) / L; if (f0 * L < .8 || (1 - f0) * L < .8) continue;
              const k = .6 / (2 * recess); // centre the column 0.6 m inside the old wall line
              const cx = a[0] + (b[0] - a[0]) * f0 + (ia[0] - a[0] + ib[0] - b[0]) * k, cy = a[1] + (b[1] - a[1]) * f0 + (ia[1] - a[1] + ib[1] - b[1]) * k;
              columns.push([cx, cy, angle, split, ground.pier || null, ground.pierShape || null]);
              const sq = [[cx - .4, cy - .4], [cx + .4, cy - .4], [cx + .4, cy + .4], [cx - .4, cy + .4]];
              colliders.push({f, rings: [sq], box: bbox(sq), top: split, base});
            }
          }
        }
        run += L;
      }
    }
    const clipped = rs.map(r => clipRing(r, x0, y0, x1, y1)).filter(r => r.length >= 3);
    if (clipped.length && ringArea(clipped[0]) > 0.05) {
      const tone = !exported && (taggedRoof(f) || (!photo && (f.roof_swatch || (!look && (roofPhotoTone(f) || estimatedRoof(f,height))))));
      if (tone) fillPolygon(swatchRoofs, clipped, top, uvOf, new THREE.Color(tone));
      else fillPolygon(roofs, clipped, top + (exported ? 0.08 : 0), uvOf);
    }
    colliders.push({f, rings: walkRings, box: bbox(rs[0]), top, base});
    }
  }
  if (kitHouses.length) {
    // Front = toward the nearest street; block = that street's name and side, which sets the style family.
    const segs = features.filter(f => f.kind === 'road' && !['footway', 'path', 'steps', 'cycleway', 'track', 'pedestrian', 'motorway', 'motorway_link'].includes(f.tags?.highway))
      .flatMap(f => f.points.slice(1).map((p, i) => [f.points[i], p, f.tags?.name || f.id]));
    const near = (x, y) => { let best = null; for (const [[ax, ay], [bx, by], name] of segs) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), px = ax + dx * t, py = ay + dy * t, dd = Math.hypot(px - x, py - y); if (!best || dd < best.d) best = {d: dd, px, py, name, side: Math.sign(dx * (y - ay) - dy * (x - ax))}; } return best; };
    // Aerial photo sampler for roof colours (the chunk's own photo; north at the top of the image).
    let sample = null;
    const img = d.texture?.image;
    if (img && img.width) {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 256; const g2 = c.getContext('2d', {willReadFrequently: true}); g2.drawImage(img, 0, 0, 256, 256);
        const px = g2.getImageData(0, 0, 256, 256).data;
        sample = (x, y) => { const u = (x - x0) / (x1 - x0), v = 1 - (y - y0) / (y1 - y0); if (u < 0 || u >= 1 || v < 0 || v >= 1) return null; const k = ((v * 256 | 0) * 256 + (u * 256 | 0)) * 4; return [px[k], px[k + 1], px[k + 2]]; };
      } catch { sample = null; }
    }
    const blocks = new Map();
    for (const h of kitHouses) {
      const n = near(h.cx, h.cy);
      h.front = n && n.d < 45 ? [(n.px - h.cx) / (n.d || 1), (n.py - h.cy) / (n.d || 1)] : null;
      h.key = n && n.d < 60 ? `${n.name}|${n.side}` : 'none:' + h.f.id;
      h.garage = rossmanHouseProfile(h.f)?.family==='garage' || ['garage', 'garages', 'shed', 'carport'].includes(h.f.tags?.building) || Math.abs(ringArea(h.ring)) < 42;
      h.storeys = storeysFor(h.height, Math.abs(ringArea(h.ring))); h.area = Math.abs(ringArea(h.ring));
      if (!h.garage) { if (!blocks.has(h.key)) blocks.set(h.key, []); blocks.get(h.key).push(h); }
    }
    const plans = [];
    for (const h of kitHouses) {
      const inferred = h.garage ? 'garage' : blockFamily(blocks.get(h.key) || [h]);
      const assessed = !h.garage && !h.f._zoningProtected && !wallColour(h.f) ? assessedHouseFamily(h.f,h.height,h.area) : null;
      const frontage=rossmanHouseProfile(h.f);
      const family = assessed || frontage?.family || (h.f.regional_placeholder&&!h.garage ? regionalHouseFamily(h.f,{height:h.height,area:h.area,blockFamily:inferred}) : inferred);
      const mappedMaterial=mappedWall(h.f.tags), representative=h.f.regional_placeholder&&!h.garage&&!mappedMaterial?representativeHouseWall(h.f,h.height,h.area,h.cx,h.cy):null;
      const roofTag = taggedRoof(h.f);
      const sampled = !roofTag && sample ? roofColourFrom(h.ring, sample) : null;
      const args = {id: h.f.id, ring: h.ring, base: h.base, height: h.height, front: frontage?.front || h.front, family, key: h.key,
        roofColour: roofTag || sampled || h.f.roof_swatch || frontage?.roofColour || roofPhotoTone(h.f) || (h.f.regional_placeholder?estimatedRoof(h.f,h.height):null), garage: h.garage,
        preserveHeight:!!h.f.regional_placeholder, heightEvidence:h.heightEvidence,
        roofSource: roofTag ? 'OSM roof:colour' : sampled ? 'aerial photo sample' : h.f.roof_swatch ? 'NYS aerial estimate' : frontage?.roofColour ? 'NYS ITS spring 2023 ortho; interpreted roof tone' : roofPhotoTone(h.f) ? MEDIUM_SOURCE : h.f.regional_placeholder ? "estimated representative roof finish" : null,
        wallColour: wallColour(h.f), wallMaterial: mappedMaterial || representative, wallMaterialSource:representative ? "representative neighborhood material estimate" : null, roofShape: h.f.tags?.['roof:shape'] || frontage?.roofShape, sourceSiding:!mappedMaterial?frontage?.sidingKind:null, weatherFeature:{id:h.f.id,tags:h.f.tags,architecture:h.f.architecture}};
      let plan = planHouse(args);
      // A dated style must not displace the measured roof height.
      if (assessed && plan && h.height!=null && Math.abs(plan.eave+plan.rise-h.base-h.height)>.35) plan=planHouse({...args,family:inferred});
      if (assessed && plan?.family===assessed) plan.evidence.style='2012 municipal assessment; compatible estimated house form';
      else if(frontage&&plan){plan.evidence.style='NYS public parcel architecture; '+frontage.recordStyle;plan.evidence.roof_shape=frontage.roofShape?'Spring 2023 aerial interpretation':'Estimated';}
      if (plan?.frontEdge && !plan.garage) {
        const e = plan.frontEdge;
        frontWalk((e.ax + e.bx) / 2, (e.ay + e.by) / 2, e.nx, e.ny);
      }
      if (plan) { plans.push(plan); h.f._house = plan.evidence; }
    }
    const kit = buildHouses(plans, {V, ground:(x,y)=>meshHeight(x,y),low:LOW,lighting:{skyTop:WET_SKY_TOP,skyHorizon:WET_SKY_HORIZON,night:NIGHT}});
    group.add(kit.group); disposables.push(...kit.disposables);
    // Generic facade-local cable art, merged into the same utility silhouette draw.
    group.userData.facadeCable=kit.facadeCable;
    const byId = new Map(kitHouses.map(h => [h.f.id, h.f]));
    for (const p of plans) colliders.push({f: byId.get(p.id), rings: [p.ring], box: bbox(p.ring), top: p.eave + p.rise, base: p.base});
  }
  for (const [style, batch] of painted) add(batch.geometry(), paintedWall(style), !LOW, true);
  for (const [name,batch] of glassBatches) add(batch.geometry(),libertyGlass.get(name),false,true);
  for (const [name,batch] of libertyBatches) add(batch.geometry(),libertyMaterials.get(name),!LOW,true);
  for (const [side,batch] of sibleyBatches) add(batch.geometry(),sibleyMaterials.get(side),!LOW,true);
  add(swatchRoofs.geometry(), ROOF_SWATCH, true, true);
  for (const s of STYLES) add(walls[s].geometry(), FACADE[s], !LOW, true);
  add(soffits.geometry(), SOFFIT, true, true); add(lobbyFloors.geometry(), LOBBY_FLOOR, false, true);
  add(parapets.geometry(), PARAPET, !LOW, true);
  const contactGeo=contacts.geometry();
  if(contactGeo){
    contactGeo.setAttribute('color',new THREE.Float32BufferAttribute(contacts.alpha,4));
    add(contactGeo,contactMat,false,false);
  }
  add(joints.geometry(),jointMat,false,true);
  support(add(gardenWalks.geometry(), WALK, false, true,true),'sidewalk');
  dress?.build(group, disposables);
  { // name boards of the real businesses mapped here; photographic buildings carry their own signs
    const own = features.filter(q => isBusiness(q) && !['police','fire_station'].includes(q.tags?.amenity) && q.points[0][0] >= x0 && q.points[0][0] < x1 && q.points[0][1] >= y0 && q.points[0][1] < y1);
    const civicFeatures=features.filter(q=>['police','fire_station'].includes(q.tags?.amenity));
    if(own.length||civicFeatures.length){
      const hosts = colliders.filter(c => c.f && c.rings?.[0]?.length > 2 && !c.parked).map(c => ({id:c.f.id,ring:c.rings[0],top:c.top,tags:c.f?.tags,skip:!!c.civic || RECON.ids.has(c.f?.id)}));
      const civic=civicExteriorBoards(civicFeatures,hosts,[x0,y0,x1,y1],groundAt,24),list=[...civic,...(civic.length<24?boards(own,hosts,groundAt,24-civic.length):[])].slice(0,24);
      if(list.length){const q=signMesh(list,{low:LOW});group.add(q.root);disposables.push(q);}
    }
  }
  forms.build(group, disposables);
  if (relief?.length) {
    const box = new THREE.BoxGeometry(1, 1, 1), mesh = new THREE.InstancedMesh(box, RELIEF, relief.length), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
    relief.forEach((r, i) => { m4.compose(ps.set(r.x, r.z, -r.y), q4.setFromAxisAngle(up, r.rot), sc.set(r.w, r.h, r.dep)); mesh.setMatrixAt(i, m4); mesh.setColorAt(i, cc.set(r.color)); });
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); disposables.push(box);
  }
  if (units.length) {
    const m = rooftopMesh(units), g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.Float32BufferAttribute(m[k], 3));
    g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, ROOFTOP); mesh.castShadow = !LOW; mesh.receiveShadow = true; group.add(mesh); disposables.push(g);
  }
  // Columns / stone piers in front of recessed ground floors, one instanced mesh per pier colour and shape.
  const columnSets = new Map();
  for (const c of columns) { const k = (c[4] || '') + '|' + (c[5] || ''); if (!columnSets.has(k)) columnSets.set(k, []); columnSets.get(k).push(c); }
  for (const [k, list] of columnSets) {
    const [color, shape] = k.split('|'), geo = shape === 'box' ? pierGeo : columnGeo, material = color ? pierMaterial(color) : COLUMN;
    const mesh = new THREE.InstancedMesh(geo, material, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    list.forEach(([x, y, angle, top], i) => {
      const g = groundAt(x, y) - .3, h = top - g;
      m.compose(new THREE.Vector3(x, g, -y), q.setFromAxisAngle(up, angle), new THREE.Vector3(1, h, 1)); mesh.setMatrixAt(i, m);
    });
    mesh.castShadow = !LOW; mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh);
  }
  add(roofs.geometry(), photo || ROOF_PLAIN, true, true);
  // Trees from LiDAR canopy (positions approximate, species unknown).
  // LiDAR "trees" standing in the river or on a bridge deck are spray, rapids or steel, not trees.
  const tall = features.filter(f => f.kind === 'building').map(f => { const r = rings(f)[0]; if (!r) return null; const m = massingFor(f), H = m ? m.tiers.at(-1).top - m.base : f.height_m || 0; return H > 7 ? {r, H, box: bbox(r)} : null; }).filter(Boolean);
  const wallNear = (x, y, near) => tall.reduce((best, {r, H, box}) => H > best && x > box[0] - near && y > box[1] - near && x < box[2] + near && y < box[3] + near && (insideRing(x, y, r) || r.some((p, i) => segmentDistance(x, y, p, r[(i + 1) % r.length]) < near)) ? H : best, 0);
  const treeRoad = features.some(f => f.kind === 'road' && /^(motorway|trunk)(_link)?$/.test(f.tags?.highway || '')) ? highwayPaintIndex(features) : null; // no trunk on an expressway or its shoulders
  const trees = settleHeights(QUALITY.trees ? (d.data?.trees || []).filter(([x, y, h]) => { if (onRailBed(x,y) || treeRoad?.(x, y, true) || wallAt(terrain?.walls,x,y,3)?.d<1.5 || depotCleared(x,y) || Water.waterAt(x, y) || photorealCovers(x, y)) return false; const deck = Water.nearDeck(x, y); return deck === null || groundAt(x, y) + h < deck - 6; }) : [], wallNear);
  if (trees.length) {
    plantTrees(trees, group, {groundAt:(x,y,record)=>landscapeTreeGround(record,x,y,groundAt,meshHeight), woodMat: TRUNK, leafMat: CROWN, seed: hash(id) % 4, shadows: !LOW}); // 3D trees (tree3d.js)
    // Conservative trunk only, never the canopy radius. Include only trees actually rendered.
    for(const [x,y,h,,,record] of trees){const r=treeTrunkRadius(h,record),z=landscapeTreeGround(record,x,y,groundAt,meshHeight)-.02;const key=lightTreeBreakaway(x,y,h,r);colliders.push({group:COLLISION_GROUPS.WORLD,x,y,r,box:[x-r,y-r,x+r,y+r],base:z,top:z+Math.max(1.8,h*.22),...(key?{breakaway:key,breakawayKind:'sapling'}:{})});}
    treePits(trees.filter(t => !inferredLandscapeTree(t) && walkGroundAt(t[0], t[1], groundAt(t[0], t[1]) + 1) - groundAt(t[0], t[1]) > .15), group, {groundAt: (x, y) => walkGroundAt(x, y, groundAt(x, y) + 1)});
    if (!LOW) leafLitter(trees, group, {groundAt: (x, y) => walkGroundAt(x, y, groundAt(x, y) + 1) + .015, material: LITTER, seed: hash(id)});
  }
  // Remove only superseded geometry once the replacement has been built.
  const massed = features.filter(f => f.kind === 'building' && exportedIds.has(f.id) && (rebuiltStreet.has(f.id) || massingFor(f) || RECON.ids.has(f.id))).map(f => {
    const r = rings(f)[0], [a, b, c, e] = bbox(r); return {r, margin:rebuiltStreet.has(f.id) && !massingFor(f) ? .08 : 1, box: [a - 1, b - 1, c + 1, e + 1]}; });
  const keepTri = (x, y) => !massed.some(({r, box, margin}) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3] &&
    (insideRing(x, y, r) || r.some((p, i) => { const q = r[(i + 1) % r.length]; return segmentDistance(x, y, p, q) < margin; })));
  for (const batch of d.game?.materials || []) {
    const read = s => { const bytes = Uint8Array.from(atob(s), c=>c.charCodeAt(0)); return new Float32Array(bytes.buffer); };
    const geometry = new THREE.BufferGeometry();
    let positions = read(batch.positions), uvs = read(batch.uv);
    if (massed.length) {
      const P = [], U = [];
      for (let t = 0; t + 9 <= positions.length; t += 9) {
        const cx = x0 + (positions[t] + positions[t + 3] + positions[t + 6]) / 3, cy = y0 - (positions[t + 2] + positions[t + 5] + positions[t + 8]) / 3;
        if (keepTri(cx, cy)) { for (let k = 0; k < 9; k++) P.push(positions[t + k]); for (let k = 0; k < 6; k++) U.push(uvs[t / 9 * 6 + k]); }
      }
      positions = new Float32Array(P); uvs = new Float32Array(U);
      if (!positions.length) continue;
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs,2));
    geometry.computeVertexNormals();
    const style = batch.name.replace('M_ROC_Facade_','');
    const mat = batch.photo ? new THREE.MeshStandardMaterial({map:batch.photo,roughness:.85}) : FACADE[style] ? FACADE[style].clone() : batch.name.includes('Glazing') ? glassMaterial : batch.name.includes('Trim') ? trimMaterial : ROOF_PLAIN;
    if (batch.photo) disposables.push(batch.photo,mat);
    else if (FACADE[style]) disposables.push(mat);
    if (FACADE[style]) mat.vertexColors=false;
    const mesh = add(geometry,mat);
    mesh.position.set(x0,0,-y0);
  }
  for(const f of (d.reviewed||[]).filter(Boolean)){
    const [ax,ay,bx,by]=f.wall, dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
    // Optional region [from, to along the wall from its first corner (m), bottom, top above base (m)]:
    // a photo that covers only part of a wall (rectified video/photo patch) sits exactly there.
    const [s0,s1,z0,z1]=Array.isArray(f.region)?f.region:[0,L,0,f.top-f.base], w=s1-s0, height=z1-z0, off=f.offset??.36;
    if(L<.1||w<.1||height<.1){f.texture.dispose();continue;}
    const mat=new THREE.MeshStandardMaterial({map:f.texture,roughness:.85,side:THREE.DoubleSide});
    const mesh=add(new THREE.PlaneGeometry(w,height),mat,!!f.region,true);
    const sm=(s0+s1)/2/L;
    mesh.position.set(x0+ax+dx*sm+dy/L*off,f.base+(z0+z1)/2,-(y0+ay+dy*sm-dx/L*off));
    mesh.rotation.y=Math.atan2(dy,dx);
    disposables.push(mat,f.texture);
  }
  const woodSources=d.data?.coarseTerrain&&d.data?.landcover?.schema===2?Uint8Array.from(atob(d.data.landcover.cells),c=>c.charCodeAt(0)):null;
  const mappedWoodAt=(x,y)=>{
    if(!woodSources||x<x0||y<y0||x>=x1||y>=y1)return false;
    const k=(Math.floor((y-y0)/4)*64+Math.floor((x-x0)/4))*2,q=woodSources[k+1];
    return !woodSources[k]&&q>=128+50&&q!==255;
  };
  buildGregDepot(THREE,{bounds:[x0,y0,x1,y1],ground:meshHeight,group,addSupport:support,disposables,colliders,roadMaterial:ROAD,snowify,low:LOW,makePlow:(paint,i)=>carModel('plow',paint,i,{low:LOW,parked:true,far:LOW}),makeYardMaterial:map=>{const m=new THREE.MeshStandardMaterial({map,color:0x8e8d87,roughness:.97});pave(m,'asphalt',LOW);snowify(m,.48);return m;}});
  // Fictional front-lawn car display on the mapped Rossman Drive house site.
  // No house remodeling, no road/sidewalk changes. Only vehicles with clear,
  // gently graded wheel support and solid collision enter the owning chunk.
  if(features.some(f=>f.id===MARIO_LAWN.footprint))for(const [i,p] of MARIO_LAWN.cars.entries()){
    const {x,y,heading,model,paint}=p;
    if(x<x0||y<y0||x>=x1||y>=y1)continue;
    const o=carModel(model,paint,i,{low:LOW,parked:true,far:LOW}),dims=o.userData.dims,ring=hullRing(x,y,heading,dims,.06);
    const cs=Math.cos(heading),sn=Math.sin(heading);
    const samples=o.userData.wheels.map(w=>{const lx=w.position.x,lz=w.position.z;return {lx,lz,h:meshHeight(x+lz*cs-lx*sn,y+lz*sn+lx*cs)};});
    const mean=(a,k)=>a.reduce((sum,v)=>sum+v[k],0)/a.length;
    const sides=[samples.filter(w=>w.lx>0),samples.filter(w=>w.lx<0)];
    const ends=[samples.filter(w=>w.lz>0),samples.filter(w=>w.lz<0)];
    if(samples.length!==4||sides.some(a=>!a.length)||ends.some(a=>!a.length)||samples.some(v=>!Number.isFinite(v.h)))continue;
    const h=mean(samples,'h'),sx=(mean(sides[0],'h')-mean(sides[1],'h'))/(mean(sides[0],'lx')-mean(sides[1],'lx')),sz=(mean(ends[0],'h')-mean(ends[1],'h'))/(mean(ends[0],'lz')-mean(ends[1],'lz'));
    const spread=Math.max(...samples.map(v=>Math.abs(v.h-h-sx*v.lx-sz*v.lz)));
    if(Math.hypot(sx,sz)>.18||spread>.13||colliders.some(c=>polygonHitsPrism(ring,h-.3,h+dims.height+.3,c)))continue;
    const right=new THREE.Vector3(-sn,sx,-cs).normalize(),forward=new THREE.Vector3(cs,sz,-sn).normalize(),up=forward.clone().cross(right).normalize();
    right.copy(up).cross(forward).normalize();
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,forward));
    o.position.set(x,h,-y);o.name='mario-fictional-lawn-car-'+i;
    o.updateMatrixWorld(true);
    const contacts=o.userData.wheels.map(w=>{const v=new THREE.Vector3();w.getWorldPosition(v);v.y-=dims.wheelR;return v.y-meshHeight(v.x,-v.z);});
    if(contacts.some(v=>!Number.isFinite(v)||Math.abs(v)>.18))continue;
    group.add(o);
    colliders.push({group:COLLISION_GROUPS.VEHICLE,id:o.name,rings:[ring],box:bbox(ring),base:h-.3,top:h+dims.height+.15,parked:true});
    (group.userData.marioLawnCars??=[]).push({x,y,model,contacts});
  }
  let vergePlan=[],vergeNatural=null,vergeGround=null,vergeRoad=null,lawnNatural=null,supportIndex=null;
  if(terrain&&streets&&!field&&pavementSampler?.count){
    // Use the final actual support triangles, including curbs and garden walks.
    // The same index is retained for collision/sole queries; no decorative grade.
    supportIndex=new RenderedGround(supportLayers);
    // The final mesh uses Float32 positions; sample at the same precision so a
    // sub-millimetre rounding near crossing geometry cannot put a film on the lower face.
    const hAt=(x,y)=>supportIndex.height(Math.fround(x),Math.fround(y));
    if(parkingPlanForChunk.stalls.length){
      const clear=[...PARK_CLEAR];if(me.ready)clear.push([me.x,me.y,3.2]);
      if(OW?.car?.placed)clear.push([OW.car.x,OW.car.y,4]);
      const lot=lotParkedCars(parkingPlanForChunk.stalls,{hour:CLOCK?.hour??SAVE?.hour??12,low:LOW,clear,supportAt:(x,y)=>naturalParkingAt(x,y)||Water.waterAt(x,y)||Water.nearDeck(x,y,.6)!==null?null:hAt(x,y),
        allow:(it,dims)=>{
          const ring=hullRing(it.x,it.y,it.heading,dims,.06),z=it.support.z,box=bbox(ring);
          if(box[0]<x0||box[1]<y0||box[2]>=x1||box[3]>=y1||colliders.some(c=>polygonHitsPrism(ring,z-.22,z+dims.height+.25,c)))return false;
          colliders.push({group:COLLISION_GROUPS.VEHICLE,id:'lot-car:'+it.id,rings:[ring],box,base:z-.18,top:z+dims.height+.18,parked:true});
          return true;
        }});
      if(lot.colliders.length){group.add(lot.group);group.userData.lotParking={stalls:parkingPlanForChunk.stalls.length,cars:lot.colliders};}
    }

    vergeRoad=(x,y)=>{const h=hAt(x,y);return h&&!['terrain','grass'].includes(h.kind)?h:null;};
    const turfMasks=grassAreas.map(a=>({rings:a.rings,box:bbox(a.rings[0]),lift:a.lift??.07})),turfBins=spatialCells(turfMasks,a=>a.box);
    const turfAt=(x,y)=>cellItems(turfBins,x-x0,y-y0).find(v=>insideSurface(x-x0,y-y0,v.rings));
    const hard=streets.filter(v=>['parking','sidewalk','plaza','bike','crosswalk'].includes(v.kind)),hardBins=spatialCells(hard,v=>bbox(v.rings[0]));
    const rawLand=[1,2].includes(d.data?.landcover?.schema)&&d.data.landcover.n===64?Uint8Array.from(atob(d.data.landcover.cells),c=>c.charCodeAt(0)):null;
    const landIndex=(x,y)=>2*(Math.floor((y-y0)/4)*64+Math.floor((x-x0)/4));
    nearBlocks(x0,y0); // reuse the existing feature records, but spatially index the verge's repeated probes
    const vergeBuildingBins=spatialCells(regionPoleBlock||[],c=>c.box);
    const sourceBlocked=(x,y)=>depotCleared(x,y)||cellItems(vergeBuildingBins,x,y).some(c=>insideSurface(x,y,c.rs))||Water.waterAt(x,y)||Water.nearDeck(x,y,7)!==null||FLIGHT?.near(x,y,7)||(x>-855&&x<-716&&y>505&&y<615)||photorealCovers(x,y);
    vergeNatural=(x,y)=>{
      if(x<=x0||x>=x1||y<=y0||y>=y1||seen&&seen.paved(x,y)>.93||!hAt(x,y)||vergeRoad(x,y)||sourceBlocked(x,y)||cellItems(hardBins,x-x0,y-y0).some(v=>insideSurface(x-x0,y-y0,v.rings)))return false;
      const i=landIndex(x,y);if(cropTile?.raw[i]||rawLand?.[i])return false;
      // Preserve detailed aerial terrain unless the source explicitly maps a lawn.
      // On procedural terrain, only existing unpaved verge bands are eligible.
      return !photo||!!turfAt(x,y);
    };
    vergeGround=(x,y)=>{const h=hAt(x,y);return h&&['terrain','grass'].includes(h.kind)?h.z:NaN;};
    // Aerial classification supplies actual unpaved lawn candidates even
    // where no OSM grass polygon exists. Reject uncertain shadows, crops,
    // source-confirmed woods, built surfaces and exact support obstacles.
    if(seen&&!photo&&rawLand)lawnNatural=(x,y)=>{
      if(x<=x0+.28||x>=x1-.28||y<=y0+.28||y>=y1-.28)return null;
      const i=landIndex(x,y),q=rawLand[i+1];
      if(rawLand[i]||cropTile?.raw[i]||q===255||d.data.landcover.schema===2&&q>=128||q>60)return null;
      if(seen.paved(x,y)>.22||seen.paved(x+.28,y)>.34||seen.paved(x-.28,y)>.34||seen.paved(x,y+.28)>.34||seen.paved(x,y-.28)>.34)return null;
      if(sourceBlocked(x,y)||cellItems(hardBins,x-x0,y-y0).some(v=>insideSurface(x-x0,y-y0,v.rings)))return null;
      const h=hAt(x,y);if(!h||h.kind!=='terrain')return null;
      return h.z;
    };

    const vrings=[...streets.filter(s=>s.kind==='road').map(s=>s.rings[0].map(([x,y])=>[x+x0,y+y0])),...vergeShoulders];
    const verges=addRoadVerges(group,{rings:vrings,features,bounds:[x0,y0,x1,y1],low:LOW,roadAt:vergeRoad,groundAt:vergeGround,naturalAt:vergeNatural,blocked:sourceBlocked});
    vergePlan=verges.plan;if(verges.mesh){disposables.push(verges.mesh.geometry);lampReceivers.push(verges.mesh);}
    // Low has no moving shadow map, but the authored static lawn display
    // must sit on its wheels rather than appear suspended. Project a
    // bounded soft contact layer on the same actual terrain triangles.
    // No new collision, route, vehicle or height record.
    if(LOW){
      const shade=new Builder(),rgba=[],samples=[];
      for(const c of colliders.filter(c=>c.parked&&c.id?.startsWith('mario-fictional-lawn-car-')).slice(0,8)){
        const ring=c.rings[0],cx=ring.reduce((s,q)=>s+q[0],0)/ring.length,cy=ring.reduce((s,q)=>s+q[1],0)/ring.length;
        const point=(v,k,alpha)=>{const x=cx+(v[0]-cx)*k,y=cy+(v[1]-cy)*k;
          const h=hAt(x,y);
          return h&&h.kind==='terrain'&&x>x0&&x<x1&&y>y0&&y<y1?{x,y,z:h.z,alpha}:null;};
        const layers=[[.12,.62],[.78,.53],[1.04,.23],[1.26,0]].map(([k,a])=>ring.map(v=>point(v,k,a)));
        if(layers.flat().some(v=>!v))continue;
        const center=point([cx,cy],0,.62),tris=[];
        if(!center)continue;
        for(let i=0;i<ring.length;i++){
          const j=(i+1)%ring.length;tris.push([center,layers[0][i],layers[0][j]]);
          for(let k=1;k<layers.length;k++){
            const a=layers[k-1][i],b=layers[k-1][j],q=layers[k][i],r=layers[k][j];
            tris.push([a,b,q],[q,b,r]);
          }
        }
        // Reject the entire motif if any sample bridges a ground seam
        // or leaves natural surface. This is strictly visual.
        if(!tris.every(tri=>[[1/3,1/3,1/3],[.5,.5,0],[.5,0,.5],[0,.5,.5]].every(w=>{
          const mix=k=>tri.reduce((s,v,i)=>s+v[k]*w[i],0),h=hAt(mix('x'),mix('y'));
          return h?.kind==='terrain'&&Math.abs(h.z-mix('z'))<.021;
        })))continue;
        for(const tri of tris){
          shade.tri(...tri.map(v=>V(v.x,v.y,v.z+.012)),up,[0,0],[0,0],[0,0]);
          for(const v of tri)rgba.push(.012,.011,.009,v.alpha);
        }
        samples.push({x:cx,y:cy,triangles:tris.length});
      }
      const geo=shade.geometry();
      if(geo){geo.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));const mesh=add(geo,contactMat,false,false);mesh.name='Static low-tier vehicle ambient contact';mesh.userData.noAO=true;mesh.userData.contactSamples=samples;mesh.renderOrder=-3;}
    }
  }
  if(QUALITY.trees&&(grassAreas.length||woodSources||vergePlan.length||lawnNatural)){
    const masks=grassAreas.map(a=>({rings:a.rings,box:bbox(a.rings[0]),lift:a.lift??.07}));
    const blocked=(streets||[]).filter(s=>['road','sidewalk','parking','plaza','bike'].includes(s.kind));
    const blockCells=spatialCells(blocked,s=>bbox(s.rings[0]));
    const buildings=colliders.filter(c=>!c.parked&&c.rings?.length&&c.group!==COLLISION_GROUPS.WORLD),buildCells=spatialCells(buildings,c=>c.box,16,.3);
    const localBoxes=masks.map(m=>[m.box[0]+x0,m.box[1]+y0,m.box[2]+x0,m.box[3]+y0]);
    registerTurf(group,[x0,y0,x1,y1],localBoxes,(x,y)=>{
      const a=x-x0,b=y-y0;
      const m=masks.find(m=>a>m.box[0]+.09&&a<m.box[2]-.09&&b>m.box[1]+.09&&b<m.box[3]-.09&&insideSurface(a,b,m.rings));
      if(!m||seen&&seen.paved(x,y)>.93||depotCleared(x,y)||Water.waterAt(x,y)||photorealCovers(x,y)||cellItems(blockCells,a,b).some(s=>insideSurface(a,b,s.rings))||cellItems(buildCells,x,y).some(c=>insideSurface(x,y,c.rings)))return null;
      // Keep every blade's root on the same mapped terrain as the grass surface.
      return meshHeight(x,y)+m.lift;
    });
    // Existing streamed terrain next to a verified natural verge gets the
    // same globally capped local blades. Never duplicate a mapped lawn,
    // building, crop, water, road or parking surface.
    if(vergePlan.length&&vergeNatural){
      const bins=spatialCells(vergePlan,v=>v.box,8);
      registerTurf(group,[x0,y0,x1,y1],vergePlan.map(v=>v.box),(x,y)=>{
        if(!vergeNatural(x,y)||vergeRoad(x,y)||cellItems(buildCells,x,y).some(c=>insideSurface(x,y,c.rings))||masks.some(m=>x-x0>=m.box[0]&&x-x0<=m.box[2]&&y-y0>=m.box[1]&&y-y0<=m.box[3]&&insideSurface(x-x0,y-y0,m.rings)))return null;
        return cellItems(bins,x,y,8).some(v=>vergeContains(v,x,y))?vergeGround(x,y):null;
      },{verge:true});
    }
    // Newly detailed residential lawns: separate bounded pool so grass at
    // mapped parks and verges retains its existing budget. Exact rendered
    // terrain, no colliders, no new paths, no invented planting coordinates.
    if(lawnNatural){
      const bins=spatialCells(vergePlan,v=>v.box,8),parked=colliders.filter(c=>c.parked&&c.rings?.length),parkedBins=spatialCells(parked,c=>c.box,16,.35);
      const solidBins=spatialCells(colliders.filter(c=>c.box&&(Number.isFinite(c.r)||c.rings?.length)),c=>c.box,16,.15);
      const mappedBins=spatialCells(masks,m=>m.box);
      registerTurf(group,[x0,y0,x1,y1],[[x0,y0,x1,y1]],(x,y)=>{
        const a=x-x0,b=y-y0;
        if(cellItems(mappedBins,a,b).some(m=>insideSurface(a,b,m.rings))||cellItems(bins,x,y,8).some(v=>vergeContains(v,x,y))||cellItems(buildCells,x,y).some(c=>insideSurface(x,y,c.rings))||cellItems(parkedBins,x,y).some(c=>insideSurface(x,y,c.rings)))return null;
        const z=lawnNatural(x,y);if(!Number.isFinite(z))return null;
        if(cellItems(solidBins,x,y).some(c=>z+.12>=c.base&&z<=c.top&&(Number.isFinite(c.r)?Math.hypot(x-c.x,y-c.y)<c.r+.055:c.rings?.length&&insideSurface(x,y,c.rings))))return null;
        return z;
      },{lawn:true});
    }
    // Reuse the existing globally capped nature pool in source-confirmed
    // woodland. No extra dense lawn blades, no per-tree draw or collider.
    if(woodSources&&woodSources.some((v,i)=>i%2&&v>=178&&v!==255))registerTurf(group,[x0,y0,x1,y1],[[x0,y0,x1,y1]],(x,y)=>{
      if(seen&&seen.paved(x,y)>.95||depotCleared(x,y)||!mappedWoodAt(x,y)||Water.waterAt(x,y)||photorealCovers(x,y)||cellItems(blockCells,x-x0,y-y0).some(s=>insideSurface(x-x0,y-y0,s.rings))||cellItems(buildCells,x,y).some(c=>insideSurface(x,y,c.rings)))return null;
      // Skip existing turf polygons so park lawns/accents don't duplicate.
      if(masks.some(m=>x-x0>=m.box[0]&&x-x0<=m.box[2]&&y-y0>=m.box[1]&&y-y0<=m.box[3]&&insideSurface(x-x0,y-y0,m.rings)))return null;
      return meshHeight(x,y)+.025;
    },{natureOnly:true});
  }
  scene.add(group);
  renderer.shadowMap.needsUpdate = true;
  coatScene(group,LOW,true);
  const collisionCells=spatialCells(colliders,b=>b.box,16,.4);
  const surfaceCells=streets?spatialCells(streets.filter(s=>['sidewalk','road','parking'].includes(s.kind)||s.marketSurface),s=>bbox(s.rings[0])):null;
  return {group, colliders, collisionCells, surfaceCells, supportLayers, supportIndex, disposables,lampReceivers, detail: !!d.data && !d.data.coarseTerrain, coarseTerrain: !!d.data?.coarseTerrain, photo: !!d.texture, exported: exportedIds.size, scans:d.game?.scans?.length||0, reviewed:(d.reviewed||[]).filter(Boolean).length, handMatched};
}

function fillPolygon(builder, rs, h, uvOf, color) {
  const contour = rs[0].map(p => new THREE.Vector2(p[0], p[1])), holes = rs.slice(1).map(r => r.map(p => new THREE.Vector2(p[0], p[1])));
  let faces; try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { return; }
  const all = [...contour, ...holes.flat()], up = [0, 1, 0];
  for (let [a, b, c] of faces) {
    const A = all[a], B = all[b], C = all[c];
    if ((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y) < 0) [b, c] = [c, b]; // counter-clockwise in map view faces up
    const P = [all[a], all[b], all[c]];
    builder.tri(V(P[0].x, P[0].y, h), V(P[1].x, P[1].y, h), V(P[2].x, P[2].y, h), up, uvOf(P[0].x, P[0].y), uvOf(P[1].x, P[1].y), uvOf(P[2].x, P[2].y), color);
  }
}
function bbox(r) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }
function disposeChunk(id) {
  const c = chunks.get(id); if (!c) return;
  if (c.group) { unregisterCrops(c.group); scene.remove(c.group); c.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); for (const d of c.disposables) d.dispose(); }
  terrains.delete(id); chunks.delete(id);physicsSceneRevision++;
  prunePlacedProps();
  refreshGroundLightTiles(c.group?.userData.groundLightSources);
  if(c.colliders?.some(b=>b.civic)) placeCrowns();
  Water.unregister(id); detachRelief(id); detachPavement(id);
  renderer.shadowMap.needsUpdate = true;
}

let building = 0;
function syncChunks() {
  if (!stream) return;
  for (const id of [...chunks.keys()]) if (!stream.cache.has(id)) disposeChunk(id);
  if(utilityRevision!==physicsSceneRevision){
    utilityRevision=physicsSceneRevision;
    utilityStreetscape.sync(chunks,(x,y,z)=>{
      const kind=groundSurfaceAt(x,y,true);
      if(!loaded(x,y)||(kind!=='sidewalk'&&kind!=='other'))return false;
      const s=world.size,cx=Math.floor(x/s),cy=Math.floor(y/s),id=s+':'+cx+':'+cy,local=[x-cx*s,y-cy*s],built=chunks.get(id);
      const surfaces=built?.surfaceCells?cellItems(built.surfaceCells,...local):stream.cache.get(id)?.streets||[];
      // The visible carriageway wins even in an overlapping sidewalk polygon.
      if(surfaces.some(q=>q.kind==='road'&&insideRing(...local,q.rings[0])&&!q.rings.slice(1).some(h=>insideRing(...local,h))))return false;
      return Number.isFinite(z)&&!colliderHit(x,y,z,.08);
    });
  }
  for (const [id, data] of stream.cache) {
    if (chunks.has(id) || building >= 2) continue;
    const request = {pending: true};
    chunks.set(id, request);
    building++;
    detailFor(id).then(d => {
      if (chunks.get(id) !== request || stream.cache.get(id) !== data) {
        if (chunks.get(id) === request) chunks.delete(id);
        d.texture?.dispose();
        for (const f of d.reviewed || []) f?.texture?.dispose();
        for (const batch of d.game?.materials || []) batch.photo?.dispose();
        return;
      }
      const evidence=applyNeighborhoodEvidence(id,data.streets,d.data?.trees,data.features);
      evidence.streets=applyRossmanSurfaces(id,evidence.streets,data.features);
      if(evidence.streets!==data.streets)data.streets=evidence.streets;
      data.streets=applyMarketHardstand(id,data.streets,data.features);
      if(d.data&&evidence.trees!==d.data.trees)d.data={...d.data,trees:evidence.trees};
      if (data.streets && !data.streets.some(s => s.forecourt)) data.streets.push(...photorealPaving(id));
      for (const f of photorealUnmapped(id)) if (!data.features.some(q => q.id === f.id)) data.features.push(f);
      const built = buildChunk(id, data.features, d, data.streets,data.parkingStalls);
      chunks.set(id, built);physicsSceneRevision++;
      refreshGroundLightTile(id,built);refreshGroundLightTiles(built.group.userData.groundLightSources,id);
      if (d.defects && built.group) built.defects = buildDefects(built.group, d.defects, (x, y) => groundSurfaceAt(x, y), V, built.disposables);
      if (d.relief) attachRelief(renderer, id, d.relief, other => { const [s, x, y] = other.split(':').map(Number); return Math.hypot((x + .5) * s - me.x, (y + .5) * s - me.y); });
      // Real tone of the asphalt from the aerial (made by Studio on first use, so it may arrive a moment later).
      if (detailSet.has(id)) fetch('/api/detail/pavement?id=' + encodeURIComponent(id)).then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b && chunks.get(id) === built) attachPavement(renderer, id, b, other => { const [s, x, y] = other.split(':').map(Number); return Math.hypot((x + .5) * s - me.x, (y + .5) * s - me.y); }); }).catch(() => {});
      placeProps();
    }).catch(e => {
      console.error(e);
      if (chunks.get(id) === request) chunks.delete(id);
    }).finally(() => { building--; });
  }
}

// ---------------------------------------------------------------------------
// Character

// Connor (connor.js): jointed rig with original procedural animation.
// The hidden startup holder begins with a procedural fallback. The selected
// skinned rig is installed exactly once before the loading cover is revealed.
function makeCharacter() { const holder = new THREE.Group(), rig = makeHuman(CONNOR, {shadows: true, detail: !LOW}); holder.name = CONNOR.name; holder.add(rig.root); scene.add(holder); return {root: holder, rig}; }
const hero = makeCharacter(); let heroAnim = new Animator(hero.rig),actorWardrobeSettled=false;
const actorStartup=createActorStartupGate();
function upgradeHero() {
  if (failure.active||impactBody) { upgradeAfterFailure=true;return; }
  if (!humanoidReady()) return;
  const s = makeSkinned(CONNOR, {height: 1.78, shadows: !LOW});
  hero.root.remove(hero.rig.root); hero.root.add(s.root); hero.rig = s; heroAnim = new ClipAnimator(s, {seed: 1});
  OW?.personalProgression?.restoreWardrobe?.();
}
const me = Object.assign(createMover(), {phase: 0, ready: false, crouchOn: false, health: 100, armor: 0});
function settleStartupActor(now){
  actorStartup.tick(now,{worldReady:me.ready,playing:!!SHELL?.playing||!!REVIEW},()=>{
    try{
      if(humanoidReady())upgradeHero();else offerAssets();
      hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.y=me.heading-Math.PI/2;
      heroAnim.update(1/60,{speed:0,heading:me.heading,grounded:true,vz:0});
    }catch(e){console.warn('Keeping startup character fallback',e);}
    finally{actorWardrobeSettled=true;OW?.personalProgression?.restoreWardrobe?.();}
  });
}

const RADIUS = 0.35;
physics.onBreakaway=(b,angle)=>{if(b.breakawayKind==='sapling'){tipTree(b.x,b.y,angle);soundCue('sapling-snap',{gain:.48,cooldown:.13});}else if(b.breakawayKind==='meter'){tipMeter(b.x,b.y,angle);soundCue('meter-fall',{gain:.55,cooldown:.13});}physicsSceneRevision++;};

let subwayPortalSolid=null,subwayPortalPointSolid=null;
function colliderHit(x, y, z, radius=RADIUS) {
  if(subwayPortalPointSolid?.(x,y,z,radius))return true;
  if (SHARED?.hit(x, y, z, radius)) return true;
  for(const b of rail.bodies)if(pointHitsPrism(x,y,z,b,radius))return true;
  if (FLIGHT?.near(x,y,0)) for (const b of FLIGHT.airport.cartBodies) if (pointHitsPrism(x,y,z,b,radius)) return true;
  for (const c of chunks.values()) {
    if (!c.colliders) continue;
    for(const b of c.group?.userData.runtimeColliders||[])if(!physics.isBroken(b)&&pointHitsPrism(x,y,z,b,radius))return true;
    for (const b of radius<=.4&&c.collisionCells ? cellItems(c.collisionCells,x,y) : c.colliders) {
      if(physics.isBroken(b))continue;
      if(Number.isFinite(b.r)||b.group===COLLISION_GROUPS.VEHICLE||b.group===COLLISION_GROUPS.WORLD){if(pointHitsPrism(x,y,z,b,radius))return true;continue;}
      const [a, bb, cc, d] = b.box;
      if (x < a - radius || x > cc + radius || y < bb - radius || y > d + radius || z > b.top - (b.barrier ? .02 : .2) || Number.isFinite(b.base) && z < b.base - .2) continue;
      {
        const hit=roomHit(b,x,y,z);
        if(hit===true) return true;
        if(hit===false) continue;
      }
      for (let k = 0; k < (radius>0?9:1); k++) {
        const px = k ? x + Math.cos(k * Math.PI / 4) * radius : x, py = k ? y + Math.sin(k * Math.PI / 4) * radius : y;
        if (insideRing(px, py, b.rings[0]) && !b.rings.slice(1).some(r => insideRing(px, py, r))) return true;
      }
    }
  }
  return false;
}
// Shared collision query over exactly the streamed geometry, shared-world props,
// and live vehicle hulls. Cell indexing matches the 0.37m capsule footprint.
function* collisionCandidates(x,y){
 if(rail.bodies.length)yield* rail.bodies;
 if(FLIGHT?.near(x,y,0))yield* FLIGHT.airport.cartBodies;
 for(const c of chunks.values())if(c.colliders){yield* (c.collisionCells?cellItems(c.collisionCells,x,y):c.colliders);yield* (c.group?.userData.runtimeColliders||[]);}
 if(SHARED?.colliders)yield* SHARED.colliders;
}
function roomHit(b,x,y,z){if(OW?.driving)return null;if(b.civic==='osm-way-108282591')return riversideHall.hit(x,y,z);if(b.civic==='osm-way-108356292'&&z<36.73&&z>10){
 const [u,v]=sibleyHall.local(x,y);
 // Exact authored Mercantile lintel B(10,0,3.96,4.3,.24,3.12):
 // walking capsule passes below, orbit camera cannot clip into the soffit.
 if(Math.abs(u-10)<2.15&&Math.abs(v)<.20&&z>11.98+2.4&&z<11.98+5.52)return true;
 return sibleyHall.hit(x,y,z);
}return null;}
function interiorDecision(b,x,y,feet,height=CHARACTER.height){
 if(OW?.driving||!["osm-way-108282591","osm-way-108356292"].includes(b.civic))return null;
 const q=[feet+.35,feet+height*.5,feet+height-.35].map(z=>roomHit(b,x,y,z));
 return q.includes(true)?true:q.every(v=>v===false)?false:null;
}
function characterSolid(x,y,z,{ignoreVehicle=null,includeOccupied=false}={}){
 if(subwayPortalSolid?.(x,y,z))return true;
 for(const b of collisionCandidates(x,y)){
   if(physics.isBroken(b)||!capsuleHitsPrism(x,y,z,b))continue;
   const interior=interiorDecision(b,x,y,z);
   if(interior!==false)return true;
 }
 return !!(typeof physics!=='undefined'&&physics.propSolid(x,y,z)) || !!OW?.vehicleCollisionShapes?.(x,y,z,ignoreVehicle,includeOccupied).some(b=>capsuleHitsPrism(x,y,z,b));
}
function characterPointSolid(x,y,z){
 for(const b of collisionCandidates(x,y)){
  if(physics.isBroken(b)||!pointHitsPrism(x,y,z,b))continue;
  if(roomHit(b,x,y,z)===false)continue;
  return true;
 }
 return !!OW?.vehicleCollisionShapes?.(x,y,z).some(b=>pointHitsPrism(x,y,z,b));
}
// Walkable object tops from the same loaded collision geometry. Do not grant
// roof access from approximate building envelopes or moving vehicle hulls.
function staticClimbSupport(x,y,cap){
 let top=null;
 for(const b of collisionCandidates(x,y)){
  if(physics.isBroken(b)||b.civic||b.group===COLLISION_GROUPS.VEHICLE||Number.isFinite(b.r)||b.under||!Number.isFinite(b.top)||b.top>cap+.00001)continue;
  if(!(b.barrier||b.f?.kind==='barrier'||b.group===COLLISION_GROUPS.WORLD&&b.rings))continue;
  if(pointHitsPrism(x,y,b.top-.0001,b)&& (top===null||b.top>top))top=b.top;
 }
 return top;
}
// Chassis prism uses the same static world collision shapes as the player.
// Query all touched 16m grid cells and deduplicate without scanning all buildings.
function vehicleHullHit(poly,base,top){
 for(const b of rail.bodies)if(polygonHitsPrism(poly,base,top,b))return true;
 if(FLIGHT?.near(...poly[0],20))for(const b of FLIGHT.airport.cartBodies)if(polygonHitsPrism(poly,base,top,b))return true;
 const box=ringBounds(poly),seen=new Set();
 for(const c of chunks.values()){
  if(!c.colliders)continue;
  for(const b of c.group?.userData.runtimeColliders||[])if(!physics.isBroken(b)&&polygonHitsPrism(poly,base,top,b))return true;
  if(c.collisionCells){for(let i=Math.floor((box[0]-.03)/16);i<=Math.floor((box[2]+.03)/16);i++)for(let j=Math.floor((box[1]-.03)/16);j<=Math.floor((box[3]+.03)/16);j++)for(const b of c.collisionCells.get(i+':'+j)||[])if(!seen.has(b)){seen.add(b);if(!physics.isBroken(b)&&polygonHitsPrism(poly,base,top,b))return true;}}
  else for(const b of c.colliders)if(!physics.isBroken(b)&&polygonHitsPrism(poly,base,top,b))return true;
 }
 for(const b of SHARED?.colliders||[])if(!physics.isBroken(b)&&polygonHitsPrism(poly,base,top,b))return true;
 return false;
}
// Only loaded, nearby physics shapes participate. Reconcile asynchronous
// additions/unloads and preserve the same authoritative grade-aware selectors.
function preparePhysics(actor,driving=false){
 const x=actor.x,y=actor.y,z=actor.z, radius=driving?42:30, seen=new Set();
 if(!Number.isFinite(z))return;
 const staticKey=[driving,Math.floor(x/8),Math.floor(y/8),physicsSceneRevision,SHARED?.colliders?.length??0,interiorFloorAt(x,y,z)!==null].join(':');
 if(staticKey!==physicsStaticKey){
  physicsStaticKey=staticKey;
 for(const c of chunks.values()){
  if(!c.colliders)continue;
  if(c.collisionCells){for(let i=Math.floor((x-radius-8)/16);i<=Math.floor((x+radius+8)/16);i++)for(let j=Math.floor((y-radius-8)/16);j<=Math.floor((y+radius+8)/16);j++)for(const b of c.collisionCells.get(i+':'+j)||[])seen.add(b);}
  else for(const b of c.colliders)seen.add(b);
  for(const b of c.group?.userData.runtimeColliders||[])seen.add(b);
 }
 for(const b of SHARED?.colliders||[])seen.add(b);
 // Sibley's accessible interior uses its authored room/elevator collision,
 // not an opaque building-envelope approximation.
 const near=[...seen].filter(b=>interiorDecision(b,x,y,z)!==false);
 physics.syncStatics(near,x,y,radius+8);
 }
 const mobile=OW?.vehicleCollisionShapes?.(x,y,z,driving?actor:null,false,driving?45:32)||[];
 if(FLIGHT?.near(x,y,0))for(const b of FLIGHT.airport.cartBodies){
   if(Math.abs(b.physicsPose.x-x)<radius+8&&Math.abs(b.physicsPose.y-y)<radius+8)mobile.push(b);
 }
 for(const b of rail.bodies)mobile.push(b);
 physics.syncMobile(mobile);
 physics.syncGround(x,y,z,driving?vehicleGroundAt:walkGroundAt,loaded,driving?'drive':'walk',driving?32:24,physicsSceneRevision,renderedGroundFaces);
}
function ringDistance(x, y, p) {
  let best = Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
    best = Math.min(best, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
  }
  return best;
}
function densifyRing(r, step) {
  return r.flatMap((p, i) => { const q = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    return Array.from({length: n}, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });
}
function insideRing(x, y, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function loaded(x, y) { if(regionMap&&!regionMap.contains(x,y))return false;const s = world.size; const c = chunks.get(`${s}:${Math.floor(x / s)}:${Math.floor(y / s)}`); return !!c?.group; }

// ---------------------------------------------------------------------------
// Input: keyboard + mouse (pointer lock) + standard gamepad via ROCControls

const keys = new Set(), tapped = new Set(); // held keys; keys pressed since the last update
// Failure controller owns one cinematic; the existing hospital/jail streaming
// transition still owns relocation and its completion callback.
const overlay=failureOverlay(canvas);
let failureBody=null,failureCamera=null,upgradeAfterFailure=false,impactBody=null;
function finishImpact(){if(impactBody){impactBody.body.restore();rig.mode=impactBody.cameraMode;rig.pivot=null;}impactBody=null;}
function physicalKnock(fx,fy,strength,impulse=null){
  if(failure.active||OW?.driving||impactBody||!me.ready||TRAVEL)return false;
  // Scripted transfers, mission poses and menus retain ownership of the rig.
  if(impulse&&(!SHELL?.playing||SHELL?.opaqueMenu||SHELL?.paused||OW?.carAction||OW?.story?.working||OW?.sideMissions?.working||OW?.wheelOpen||gps?.opened))return false;
  if(!knockDown(me,fx,fy,strength))return false;
  if(!impulse)return true;
  const direction=Math.hypot(impulse.x,impulse.z);if(direction>.001){me.vx=impulse.x/direction*strength;me.vy=-impulse.z/direction*strength;}
  me.action.physicalImpact=true;me.crouchOn=false;me.aimZoom=false;keys.clear();tapped.clear();
  hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.set(0,me.heading-Math.PI/2,0);hero.root.updateMatrixWorld(true);
  const body=createFailureBody(THREE,hero,'flatlined',(x,y,z)=>walkGroundAt(x,y,z),me.heading,{x:0,y:0,z:0},{impact:impulse,solid:impulse.exit?(x,y,z,r)=>colliderHit(x,y,z,r)||!!OW?.vehicleCollisionShapes?.(x,y,z).some(b=>pointHitsPrism(x,y,z,b,r)):colliderHit});
  impactBody={body,pose:null,impulse,cameraMode:rig.mode};if(rig.first)rig.mode='mid';rig.pivot=null;hero.root.visible=true;
  return true;
}
const failure=new FailureStateManager({
  begin(kind,theme){
    overlay.begin(kind,theme);
    const velocity={x:me.vx||0,y:me.vz||0,z:-(me.vy||0)};
    keys.clear();tapped.clear();gps.close();cam.aimHeld=false;
    // A new failure may happen just after an earlier arrival. Retire that
    // previous notice and its delayed fade before showing the new cinematic.
    if(!TRAVEL){travelSerial++;travelEl.style.opacity=0;travelEl.style.pointerEvents='none';travelEl.innerHTML='';}
    $('search').hidden=true;$('card').hidden=true;inspector.open=false;
    OW?.beginFailure();
    hero.root.visible=true;
    // Reuse the same articulated body on lethal vehicle contact, rather than
    // snapping upright and applying a duplicate impulse. Arrest retains its pose.
    if(kind==='flatlined'&&impactBody){failureBody=impactBody.body;rig.mode=impactBody.cameraMode;impactBody=null;}
    else {finishImpact();hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.set(0,me.heading-Math.PI/2,0);failureBody=createFailureBody(THREE,hero,kind,(x,y,z)=>walkGroundAt(x,y,z),me.heading,velocity,{solid:colliderHit});}
    const at=new THREE.Vector3(me.x,me.z+.9,-me.y),delta=camera.position.clone().sub(at);
    const angle=delta.lengthSq()>.25?Math.atan2(delta.x,delta.z):cam.yaw;
    failureCamera={from:camera.position.clone(),quat:camera.quaternion.clone(),fov:camera.fov,angle};
  },
  render:s=>overlay.render(s),
  lowPass:enabled=>failureAudio.lowPass(enabled),
  impact:kind=>failureAudio.impact(kind),
  restore(){
    failureBody?.restore();failureBody=null;failureCamera=null;
    me.drawZ=null;me.action=null;me.aimZoom=false;rig.pivot=null;
  },
  respawnPlayer:(respawn,complete)=>respawn(complete),
  end(){
    keys.clear();tapped.clear();rig.pivot=null;
    if(upgradeAfterFailure){upgradeAfterFailure=false;upgradeHero();}
  }
});
// Original cinematic effects on the shared mixer: gameplay is muffled, impact stays clear.
const failureAudio={lowPass:failureLowPass,impact:kind=>soundCue(kind==='cuffed'?'cuffed':'flatlined',{bus:'ui',gain:.9,cooldown:.4})};
function controlsLocked(){return failure.active||!!TRAVEL;}
for(const ev of ['keydown','keyup','mousedown','mouseup','mousemove','wheel','pointerdown','pointermove','pointerup','click','contextmenu']){
  addEventListener(ev,e=>{
    if(!controlsLocked())return;
    // Keep the world locked, but allow the single explicit cancellation UI.
    // The capture guard otherwise swallows events before the button receives them.
    if(!failure.active&&TRAVEL?.mission&&!TRAVEL.returning){
      const cancelTarget=e.target?.closest?.('#cancel-story-travel');
      if(ev==='keydown'&&(e.key==='Escape'||cancelTarget&&(e.key==='Enter'||e.key===' ')))cancelMissionTravel();
      else if(cancelTarget&&['pointerdown','pointerup','mousedown','mouseup','click'].includes(ev))return;
    }
    e.stopImmediatePropagation();if(e.cancelable)e.preventDefault();
  },{capture:true,passive:false});
}
function placeFailureCamera(){
  const shot=failure.sample(),f=failureCamera;if(!shot||!f)return;
  const center=hero.root.position.clone().add(new THREE.Vector3(0,shot.kind==='cuffed'?.95:.72,0));
  // The pelvis follows the physical tumble; camera targets its midpoint.
  const pelvis=failureBody?.particles?.().pelvis;
  if(pelvis)center.copy(pelvis).add(new THREE.Vector3(0,.22,0));
  function boom(angle){
    const want=center.clone().add(new THREE.Vector3(Math.sin(angle)*4.6,1.55,Math.cos(angle)*4.6));
    const d=want.clone().sub(center),len=d.length();d.normalize();
    for(let t=.35;t<len;t+=.25){const p=center.clone().addScaledVector(d,t);if(colliderHit(p.x,-p.z,p.y)||p.y<groundAt(p.x,-p.z)+.22)return center.clone().addScaledVector(d,Math.max(.65,t-.35));}
    return want;
  }
  // First choose an open viewing side, rather than cropping the head against
  // a wall. Continue the orbit there; only reselect if a wall closes the boom.
  const desired=(f.openAngle??f.angle)+shot.orbit;
  let want=boom(desired),distance=want.distanceTo(center);
  if(distance<3.7){
    for(const offset of [.55,-.55,1.1,-1.1,1.65,-1.65,Math.PI]){
      const candidate=boom(desired+offset),d=candidate.distanceTo(center);
      if(d>distance+.2){want=candidate;distance=d;f.openAngle=desired+offset-shot.orbit;}
      if(distance>=4.5)break;
    }
  }
  const blend=Math.min(1,shot.elapsed/.4);const k=blend*blend*(3-2*blend);
  camera.position.copy(f.from).lerp(want,k);camera.lookAt(center);
  camera.quaternion.slerp(f.quat,1-k);
  camera.fov=Math.max(40,f.fov*(1-shot.zoom));camera.updateProjectionMatrix();
  hero.root.visible=true;sky.position.copy(camera.position);underlay.position.set(camera.position.x,camera.position.y-40,camera.position.z);skyUniforms();
  SIGHT.value.copy(center);
}
window.rocUISound=uiSound;
const gps=new window.GPS(()=>me.ready?{...me,driving:!!OW?.driving}:null,()=>world,()=>{keys.clear();if(document.pointerLockElement)document.exitPointerLock?.();},false,(point,name)=>fastTravelWaypoint(point,name,{fromMap:true}),mapTravelUnavailable);
// Curated game destinations are only existing public street approach anchors;
// fictional base names do not expose any private address, structure or entrance.
gps.setDestinations([
  {id:'crescent',name:'The Crescent Compound',area:'Fairport',point:ACT_ONE_SITES.a1Home.road},
  {id:'mario',name:'Mario’s Lawn of Luxury',area:'Webster',point:ACT_ONE_SITES.a1Mario.road},
  {id:'rsf',name:'The Fridge Factory',area:'RSF North Street',point:ACT_ONE_SITES.a1Depot.road},
  {id:'casino',name:'The House Always Wins',area:'Genesee Crown downtown',point:ACT_ONE_SITES.a1Casino.road},
  {id:'pete',name:'Pete’s Easy Money',area:'Irondequoit',point:ACT_ONE_SITES.a1Pete.road},
  {id:'liberty',name:'Liberty Pole',area:'Downtown',point:[-689.763,527.321]},
  {id:'amtrak',name:'Rochester Amtrak',area:'Central Avenue station approach',point:AMTRAK},
  {id:'fairport-rail',name:'Fairport rail crossing',area:'Railroad Street approach',point:FAIRPORT},
  {id:'highfalls',name:'High Falls',area:'Commercial Street public approach',point:[-1512.285,872.215]},
  {id:'beach',name:'Ontario Beach & Pier',area:'Beach Avenue public approach',point:[-680.410,11765.558]},
  {id:'lift',name:'Fairport Lift Bridge',area:'North Main Street public approach',point:[12362.724,-6056.662]},
  {id:'bay',name:'Irondequoit Bay',area:'Smith Road public approach',point:[6650.326,3911.350]},
  {id:'greg',name:'Greg’s Plow Palace',area:'Fairport',point:[11327.799,-5278.105]}
]);
// Fictional heritage entrance anchors are resolved only against already
// built public approaches, with a small collision-free footprint. No old
// subway access coordinates or actual private entrance are used.
const subwayAnchors=new Map(),subwayAnchorRetry=new Map();
function subwayAnchor(s){
 const prior=subwayAnchors.get(s.id);if(prior)return loaded(prior.x,prior.y)?prior:null;
 if(!stream||!world||regionMap&&!regionMap.contains(...s.point)||!world.chunks.some(c=>c.id===stream.id(...s.point)))return null;
 if(!loaded(...s.point))return null;
 if(performance.now()<(subwayAnchorRetry.get(s.id)||0))return null;
 subwayAnchorRetry.set(s.id,performance.now()+12000);
 const p=safeWaypointSpawn(...s.point);if(!p)return null;
 const candidates=[];
 for(const along of [0,-4,4,-8,8,-12,12,-18,18,-25,25])for(const shift of [0,2,-2,4,-4,6,-6,9,-9])for(const flip of [0,Math.PI]){
   const h=p.heading+flip,x=p.x+Math.cos(p.heading)*along-Math.sin(p.heading)*shift,y=p.y+Math.sin(p.heading)*along+Math.cos(p.heading)*shift;
   candidates.push({x,y,heading:h,score:Math.hypot(x-s.point[0],y-s.point[1])+Math.abs(shift)*.15});
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const {x,y,heading:h,score} of candidates){
   if(!loaded(x,y)||Water.waterAt(x,y)||groundSurfaceAt(x,y,true)==='vehicle')continue;
   const z=walkGroundAt(x,y);if(!Number.isFinite(z))continue;
   let ok=true;
   for(const l of [-2.55,-1.5,-.85,0,1.15,2.25])for(const w of [-1.42,0,1.42]){
     const xx=x+Math.cos(h)*l-Math.sin(h)*w,yy=y+Math.sin(h)*l+Math.cos(h)*w;
     const zz=walkGroundAt(xx,yy);
     if(!loaded(xx,yy)||Water.waterAt(xx,yy)||groundSurfaceAt(xx,yy,true)==='vehicle'||Math.abs(zz-z)>.35||characterSolid(xx,yy,zz,{includeOccupied:true})){ok=false;break;}
   }
   if(ok){const anchor={x,y,z,heading:h,score};subwayAnchors.set(s.id,anchor);return anchor;}
 }
 return null;
}
const subway=createSubway(THREE,renderer,canvas,gps,{
 worldScene:scene,
 position:()=>me,
 canEnter:()=>me.ready&&!me.onTrain&&!OW?.coasting&&SHELL?.playing&&!gps.opened&&!canvas.dataset.interior&&!REVIEW&&!controlsLocked()&&!SHELL?.paused&&!OW?.driving&&!OW?.carAction&&!OW?.story?.phoneOpen&&!OW?.wheelOpen&&!OW?.story?.story?.state?.active&&!OW?.police?.wanted?.stars&&!me.action,
 before:()=>{writeSave();keys.clear();tapped.clear();document.exitPointerLock?.();},
 reset:()=>{keys.clear();tapped.clear();cam.aimHeld=false;},
 anchor:subwayAnchor,
 prefetch:s=>{if(stream&&world&&(!regionMap||regionMap.contains(...s.point))&&world.chunks.some(c=>c.id===stream.id(...s.point))){stream.tick(s.point[0],s.point[1],0,0);syncChunks();}},
 surface:a=>{
   // The train already moved and streamed the destination. Walk out through
   // the matching surface threshold; no respawn, fade or travel transaction.
   const x=a.x-Math.cos(a.heading)*.72,y=a.y-Math.sin(a.heading)*.72;
   if(!loaded(x,y)||Water.waterAt(x,y))return false;const z=walkGroundAt(x,y);
   if(!Number.isFinite(z)||characterSolid(x,y,z,{includeOccupied:true}))return false;
   Object.assign(me,{x,y,z,heading:a.heading+Math.PI,vx:0,vy:0,vz:0,speed:0,drawZ:null,grounded:true,ready:true});
   hero.root.position.set(x,z,-y);hero.root.rotation.y=me.heading-Math.PI/2;hero.root.visible=true;
   cam.yaw=me.heading-Math.PI/2;cam.pitch=.2;rig.pivot=null;rig.boom=.7;return true;
 },
 after:()=>writeSave()
});
subwayPortalSolid=subway.worldSolid;subwayPortalPointSolid=subway.worldPointSolid;
$('open-map').onclick=e=>{e.preventDefault();gps.toggle();};
addEventListener('keydown', e => { if(e.target?.matches?.('input,textarea,select,[contenteditable=true]')||OW?.story?.phoneOpen||OW?.wheelOpen||SHELL?.paused)return; const k = e.key.toLowerCase(); if((k==='m'&&!e.repeat&&e.target?.tagName!=='INPUT')||(k==='escape'&&gps.opened)){e.preventDefault();gps.toggle();return;}if(gps.opened)return; if (['w', 'a', 's', 'd', ' ', 'shift', 'alt', 'x', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { e.preventDefault(); if (!e.repeat) tapped.add(k); keys.add(k); } if (k === 'control' && !e.repeat) me.crouchOn = !me.crouchOn; if (k === 'v' && !e.repeat && !e.ctrlKey) { const m = rig.cycle(); toast('Camera: ' + {near: 'close', mid: 'standard', far: 'far', first: 'first person'}[m]); try { localStorage.setItem('roc.camera.v1', m); } catch {} } if (k === 'r' && !e.repeat) respawn(); if (k === 'h' && !e.repeat && !OW?.driving) $('help').hidden = !$('help').hidden; });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => {keys.clear();tapped.clear();cam.aimHeld=false;});
const cam = {yaw: Math.PI, pitch: 0.28, dist: 7, sens: 1, invertY: false, aimHeld: false};
const rig = new CameraRig(cam, {camera: localStorage.getItem('roc.camera.v1') || 'mid'});
canvas.addEventListener('click', () => { if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
addEventListener('mousemove', e => { if (!OW?.wheelOpen && document.pointerLockElement === canvas) { const k = cam.sens * (cam.aimHeld ? .6 : 1); cam.yaw -= e.movementX * 0.0028 * k; cam.pitch = Math.max(-0.6, Math.min(1.35, cam.pitch + e.movementY * 0.0024 * k * (cam.invertY ? -1 : 1))); rig.touched(performance.now()); } });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!OW?.wheelOpen) rig.wheel(e.deltaY); }, {passive: false});
addEventListener('mousedown', e => { if (e.button === 2 && document.pointerLockElement===canvas && !OW?.wheelOpen&&!OW?.story?.phoneOpen&&!gps.opened&&!SHELL?.paused) cam.aimHeld = true; });
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas){keys.clear();tapped.clear();cam.aimHeld=false;}});
addEventListener('mouseup', e => { if (e.button === 2) cam.aimHeld = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
const input = ROCControls ? new ROCControls.Input(window.localStorage) : null;

// Ground surfaces and elevated road/footbridge decks are separate. Default
// street props and pedestrians stay on the ground unless a height is supplied.
// The same actual triangles support visual soles, ground collision, and
// the road/lawn transition. Explicit deck and airport grade rules stay in
// their existing selectors, rather than adding the wrong overlapping level.
function renderedSupport(built){
 if(!built?.group||!built.supportLayers?.length)return null;
 return built.supportIndex??=new RenderedGround(built.supportLayers);
}
// Clipping a rendered mesh to 8m contact cells is expensive on tile/layer
// transitions. Its input is immutable for the life of this built chunk.
// Keep a bounded cache attached to each support index; rebuilding a chunk
// naturally invalidates it and releases its triangles. No resampling/LOD change.
const renderedFaceCache = new WeakMap();
function supportFaces(support,i,j){
  let entry=renderedFaceCache.get(support);
  if(!entry)renderedFaceCache.set(support,entry={cells:new Map(),count:0});
  const key=i+':'+j,old=entry.cells.get(key);
  if(old){entry.cells.delete(key);entry.cells.set(key,old);return old;}
  const faces=support.faces(i,j);
  if(faces.length<=4096){
    while(entry.cells.size>=128||entry.count+faces.length>4096){
      const k=entry.cells.keys().next().value;
      entry.count-=entry.cells.get(k).length;entry.cells.delete(k);
    }
    entry.cells.set(key,faces);entry.count+=faces.length;
  }
  return faces;
}
function renderedGroundFaces(i,j,z,mode){
 const x=i*8+4,y=j*8+4;
 if(!world||!loaded(x,y)||Water.nearDeck(x,y,7)!==null||FLIGHT?.near(x,y,7)||interiorFloorAt(x,y,z)!==null)return null;
 const size=world.size,ids=new Set();
 for(const dx of [-4,3.99999])for(const dy of [-4,3.99999])ids.add(size+':'+Math.floor((x+dx)/size)+':'+Math.floor((y+dy)/size));
 const faces=[];for(const id of ids){const r=renderedSupport(chunks.get(id));if(!r)return null;faces.push(...supportFaces(r,i,j));}
 return faces;
}
// One small, temporary sampler around the authored road oddity. Reuse
// RenderedGround's loaded triangle bins rather than indexing the whole city.
function roadPatchSampler(x,y,r){
  if(!world)return null;
  const size=world.size,ids=new Set(),near=new Map();
  for(const dx of [-r,r])for(const dy of [-r,r])ids.add(size+':'+Math.floor((x+dx)/size)+':'+Math.floor((y+dy)/size));
  for(const id of ids){
    const ground=renderedSupport(chunks.get(id));if(!ground)return null;
    const s=ground.cellSize,seen=new Set();
    for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((y-r)/s);j<=Math.floor((y+r)/s);j++){
      const cell=ground.cells.get(i+':'+j)||[];
      for(let k=0;k<cell.length;k+=2){
        const index=cell[k],t=cell[k+1],key=index+':'+t;if(seen.has(key))continue;seen.add(key);
        const layer=ground.layers[index],pos=near.get(layer.kind)||[];
        for(const v of ground.triangle(layer,t))pos.push(v[0],v[2],-v[1]);
        near.set(layer.kind,pos);
      }
    }
  }
  return pavedReceiver([...near].map(([kind,position])=>({kind,mesh:{geometry:{attributes:{position:{array:position}}}}})));
}
function groundSurfaceAt(x,y,kindOnly=false){
  const under=underpassAt(x,y);if(under)return kindOnly?(under.kind==='sidewalk'?'sidewalk':'vehicle'):under.z;
  if(!stream||!world)return kindOnly?null:groundAt(x,y);
  const size=world.size,cx=Math.floor(x/size),cy=Math.floor(y/size);
  const terrain=terrains.get(`${size}:${cx}:${cy}`);
  const h=terrain?terrainMeshHeight(terrain,x,y,terrain.meshStep):fallbackGround;
  const local=[x-cx*size,y-cy*size];
  const id=`${size}:${cx}:${cy}`,built=chunks.get(id);
  const rendered=renderedSupport(built)?.height(x,y);
  if(!kindOnly&&rendered)return FLIGHT?Math.max(rendered.z,h+FLIGHT.lift(x,y)):rendered.z;
  const surfaces=built?.surfaceCells?cellItems(built.surfaceCells,...local):stream.cache.get(id)?.streets||[];
  let lift=0,hole=false,marketLift=0;
  for(const surface of surfaces){
    if(!['sidewalk','road','parking'].includes(surface.kind)&&!surface.marketSurface)continue;
    const [outer,...holes]=surface.rings;
    if(!insideRing(...local,outer))continue;
    if(!holes.some(r=>insideRing(...local,r))){if(surface.marketSurface)marketLift=Math.max(marketLift,surface.lift);else lift=Math.max(lift,surface.kind==='sidewalk'?.28:surface.kind==='road'?.16:.12);}
    else if(surface.kind==='sidewalk') hole=true; // a lawn set in paving (drawn at .25; buildings in holes have their own collision)
  }
  // Pedestrian paths use the actual renderer's walk polygons, not estimated road
  // widths. No pavement layer yet means unknown, rather than a negative observation.
  if(kindOnly) { const kind=rendered?.kind; return lift>=.28?'sidewalk':lift>0?'vehicle':marketLift>0||kind==='sidewalk'||kind==='curb'||kind==='plaza'?'sidewalk':kind==='road'||kind==='parking'?'vehicle':hole?'other':(stream.cache.get(id)?.streets?.length?'other':null); }
  lift=Math.max(lift,marketLift);
  if(hole&&lift===0) lift=.25;
  const surfaceZ=h+lift;
  return FLIGHT?Math.max(surfaceZ,h+FLIGHT.lift(x,y)):surfaceZ;
}
Water.setRailGround((x,y)=>Water.waterAt(x,y)||!loaded(x,y)?null:groundSurfaceAt(x,y));
function northClintonGrade(x,y,z){
  const u=underpassAt(x,y);if(!u)return null;
  if(!Number.isFinite(z)||z<u.z+2.5)return u.z;
  const t=world?.size,c=t?chunks.get(t+':'+Math.floor(x/t)+':'+Math.floor(y/t)):null,top=renderedSupport(c)?.height(x,y)?.z??groundAt(x,y);
  return underpassSupport(x,y,top,z);
}
function walkGroundAt(x,y,z){
  const under=northClintonGrade(x,y,z);if(under!==null)return under;
  const ground=groundSurfaceAt(x,y), ref=Number.isFinite(z)?z:(Water.waterAt(x,y)?Infinity:ground+.65);
  const riverside=riversideHall.height(x,y,Number.isFinite(z)?z:ground+.65);if(riverside!==null)return riverside;
  if(x>-855&&x<-716&&y>505&&y<615){
    const floor=sibleyHall.height(x,y,Number.isFinite(z)?z:ground+.65);
    if(floor!==null)return floor;
  }
  const deck=Water.deckAt(x,y,ref);
  return deck===null?ground:Math.max(ground,deck);
}
// Cars never snap onto a pedestrian skyway, railway or elevated sidewalk.
function vehicleGroundAt(x,y,z){
  const under=northClintonGrade(x,y,z);if(under!==null)return under;
  const ground=groundSurfaceAt(x,y), deck=Water.roadDeckAt(x,y,(Number.isFinite(z)?z:ground+.6)-1.3); // a car climbs 1.5 m at most: it never pops up onto the road above it
  return deck===null?ground:Math.max(ground,deck);
}

let WEATHER = null, RADIO = null, LIFE = null, SHELL = null;
function writeSave() { if(me.onTrain||REVIEW||sibleyTour||driveDemo||storyPreview||failure.active||TRAVEL||FLIGHT?.active||subway.active)return false; try { const s = OW?.save?.(CLOCK); if (s) {
    const floor=sibleyHall.height(me.x,me.y,me.z);
    if(!s.driving && floor!==null && floor>12) s.player.sibleyZ=floor;
    if(storyInterior.active)s.storyInterior=storyInterior.save();
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));return true;
  } } catch {} return false; }
addEventListener('pagehide', () => { if (me.ready && SHELL?.playing) writeSave(); });
function applySettings(st, key) {
  // Neutral settings leave the renderer and compositor untouched. Non-neutral
  // optional display saturation applies only to the game canvas, not HUD.
  renderer.rocVisualGrade={...visualGrade(st),low:LOW};
  canvas.style.filter=renderer.rocVisualGrade.saturation===1?'':`saturate(${renderer.rocVisualGrade.saturation})`;
  configureSound(st);setAudioQuality(LOW);
  renderDirty = true;
  wear.value = REVIEW || st.estimatedWear===false ? 0 : 1; showHighwayWear(!!wear.value);
  jointMat.visible = !!wear.value;
  streetMM = Number(st.lensMM) || 38; rig.fovBase=verticalFov(streetMM,camera.aspect); rig.fov=rig.fovBase; cam.sens = Number(st.mouse) || 1; cam.invertY = !!st.invertY;
  if (CLOCK) { if (key === 'time') CLOCK.hour = START_HOUR[st.time] ?? CLOCK.hour; CLOCK.running = st.clock !== 'frozen'; }
  if (WEATHER) { WEATHER.sky = CLOCK?.running ? skyAt(CLOCK.hour) : null; WEATHER.set(st); }
  if (RADIO) { RADIO.setVolume(st.volume); if (key === 'radio' && !st.radio) RADIO.toggle(false); }
  if (key === 'slowmo') localStorage.setItem('roc.wheel.slowmo.v1', st.slowmo ? '1' : '0');
  const ow = document.getElementById('ow-status'); if (ow) ow.style.visibility = st.hints === false ? 'hidden' : '';
}
addEventListener('keydown', e => {
  if (e.target?.tagName === 'INPUT' || !RADIO || SHELL?.paused) return;
  const k = e.key.toLowerCase();
  if (k === 'n' && !e.repeat) toast(RADIO.toggle() ? 'Radio on · ' + RADIO.now + ' · , and . change station' : 'Radio off');
  if ((k === ',' || k === '.') && RADIO.on) { RADIO.tune(k === '.' ? 1 : -1); toast(RADIO.now); }
});
let FLIGHT = null; // the airport, its traffic and flying (flight3d.js)
let OW = null; // open-world layer (open_world.js): Ringo, car, traffic, weapons, missions, GPS line
const steps = new Footsteps();let previousSwim=false,swimDistance=0,swimXY=null;
// Solid for the mover: buildings, parked cars and walls (colliderHit), and bridge rails.
const moveEnv = {exactGround:true,solid: characterPointSolid,capsuleSolid: characterSolid,supportAt:staticClimbSupport, physicsMove: (m,dx,dy,dz)=>{
 if(!loaded(m.x+dx,m.y+dy)||Water.railBlocks(m.x,m.y,m.x+dx,m.y+dy,m.z))return {x:m.x,y:m.y,z:m.z,dx:0,dy:0,dz:0,blocked:true,grounded:m.grounded};
 // A capsule reaches a doorway before its centre reaches the indoor floor.
 // In that narrow approach use the same precise public hall capsule tests,
 // rather than a cached whole-building Rapier prism.
 if(sibleyThreshold(m.x,m.y,m.z)||sibleyThreshold(m.x+dx,m.y+dy,m.z)||interiorFloorAt(m.x,m.y,m.z)!==null||interiorFloorAt(m.x+dx,m.y+dy,m.z)!==null)return null; // authored interior/elevator
 return physics.moveCharacter(m,dx,dy,dz,m.grounded,true);
}, rail: (x,y,nx,ny,z)=>Water.railBlocks(x,y,nx,ny,z), ground: (x, y, z) => walkGroundAt(x, y, z), loaded: (x, y) => loaded(x, y)};
let lookTarget = null; // where Connor's head turns (play3d sets it from points of interest)
// Audio-only substrate lookup. It follows rendered ground, including the
// coarse street-strip fallback, without changing collision or nav surfaces.
function surfaceAt(x,y,z=me.z){
  const w=Water.waterAt(x,y),deck=Water.deckAt(x,y,z+.35);
  if(interiorFloorAt(x,y,z)!==null)return 'concrete';
  const damp=WEATHER&&WET.value>.4?'-wet':'',covered=base=>snowFootstepSurface(base+damp,SNOW.value);
  if(deck!==null&&Math.abs(z-deck)<.45){const rd=Water.roadDeckAt(x,y,z+.35);return (rd!==null&&Math.abs(z-rd)<.45?'asphalt':'concrete')+damp;}
  if(w&&z<w.level+.15)return 'water';
  if(!world||!stream)return covered('grass');
  const size=world.size,cx=Math.floor(x/size),cy=Math.floor(y/size),tile=stream.cache.get(`${size}:${cx}:${cy}`),local=[x-cx*size,y-cy*size];
  if(tile?.streets){
    const kind=groundSurfaceAt(x,y,true);if(kind==='sidewalk')return covered('concrete');if(kind==='vehicle')return covered('asphalt');
    for(const q of tile.streets){if(!['bike','plaza'].includes(q.kind)||!q.rings?.length)continue;if(insideRing(...local,q.rings[0])&&!q.rings.slice(1).some(h=>insideRing(...local,h)))return covered(q.kind==='plaza'?'concrete':'asphalt');}
  }else{
    let sidewalk=false;
    for(const f of tile?.features||[]){
      if(f.kind!=='road')continue;const t=f.tags||{},hw=t.highway;
      if((t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no')||t.indoor==='yes'||Number(t.layer)<0||(['footway','cycleway','path','pedestrian'].includes(hw)&&Number(t.layer)>0)||['steps','construction','proposed'].includes(hw))continue;
      const path=['footway','path','cycleway','pedestrian'].includes(hw),major=['motorway','trunk','primary','secondary','tertiary'].includes(hw),w=Number(t.width),lanes=Number(t.lanes),half=w>0&&w<40?w/2:path?1:lanes>0&&lanes<=10?lanes*1.65:major?5:3.2;
      const hasWalk=!path&&!reviewedNoSidewalk(f)&&!reviewedRossmanNoSidewalk(f)&&t.sidewalk!=='no'&&t.sidewalk!=='none'&&['primary','secondary','tertiary','residential','living_street','unclassified'].includes(hw);
      for(let i=1;i<(f.points?.length||0);i++){
        const [ax,ay]=f.points[i-1],[bx,by]=f.points[i],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);if(len<.01)continue;
        const u=((x-ax)*dx+(y-ay)*dy)/len,v=((y-ay)*dx-(x-ax)*dy)/len;if(u<0||u>len||Math.abs(v)>half+1.8)continue;
        if(Math.abs(v)<=half){if(!path)return covered('asphalt');if(['gravel','fine_gravel','compacted','pebblestone'].includes(t.surface))return covered('gravel');if(['earth','dirt','ground','sand'].includes(t.surface))return covered('dirt');sidewalk=true;}
        else if(hasWalk&&(v>0?t.sidewalk!=='right':t.sidewalk!=='left'))sidewalk=true;
      }
    }if(sidewalk)return covered('concrete');
  }
  return covered('grass');
}
function update(dt) {
  if (!me.ready || failure.active || TRAVEL) return;
  if (me.onTrain) { tapped.clear();return; }
  if (FLIGHT?.active) { tapped.clear(); FLIGHT.step(dt); return; }
  // Before the open-world drive/boarding early return: right stick and R3
  // must work both on foot and seated. Modals own their controls.
  if(!OW?.wheelOpen&&!OW?.shopOpen&&(!OW?.carAction||OW?.boardingView))rig.padLook(dt,input,{driving:!!OW?.driving,heading:OW?.driving?OW.car.heading:me.heading,now:performance.now()});
  // The unoccupied chassis consumes this fixed step before walking.
  const coastStepped=!OW?.driving&&!!OW?.advanceCoasting?.(dt);
  if(!OW?.driving){
    if(!OW?.coasting){physics.disposeCar();preparePhysics(me,false);}
    physics.syncCharacter(me,true);
    if(physics.dirty&&!coastStepped)physics.step();
  }
  if (OW?.preUpdate(dt)) {
    tapped.clear();
    // Driving normally hides Connor. During a timed door transfer, however,
    // gameplay owns the player's position and the existing rig still animates.
    if(OW.carAction || !OW.driving){
      hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.y=me.heading-Math.PI/2;
      heroAnim.update(dt,{speed:0,heading:me.heading,grounded:true,vz:0,carAction:OW.carAction,look:OW.carAction?.handle});
      if(OW.occupiedOnFoot||Number.isFinite(OW.carAction?.workProgress)){hero.root.updateMatrixWorld(true);heroAnim.plant?.(dt,(x,z)=>walkGroundAt(x,-z,me.z+.5),{moving:0});}
      OW.weaponPose?.(dt);
    }
    return;
  }
  const riding=sibleyHall.advance(me,dt);
  const pad = name => input ? input.value('walk', name) : 0, padPressed = name => !!input?.takePressed('walk', name);
  let fx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + pad('right') - pad('left');
  let fy = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) + pad('forward') - pad('backward');
  const mag = Math.min(1, Math.hypot(fx, fy));
  const run = keys.has('shift') || pad('sprint') > 0.5;
  if (padPressed('crouch')) me.crouchOn = !me.crouchOn;
  if (run) me.crouchOn = false;
  const jump = tapped.has(' ') || padPressed('jump'); tapped.clear();
  // Water: swim when deep enough (hysteresis), carried by the current, buoyant.
  const water = Water.waterAt(me.x, me.y);
  const depth = water ? water.level - me.z : -9;
  me.swimming = !!water && (me.swimming ? depth > Water.SWIM.leave : depth > Water.SWIM.enter || water.steep > .5 && depth > .2);
  if (me.swimming && !me.wasSwimming && me.vz < -3.5) hydroFx.splash(me.x, me.y, water.level, Math.min(2.5, -me.vz / 6));
  me.wasSwimming = me.swimming;
  // Camera-relative input direction: forward is where the camera looks.
  const fwd = [-Math.sin(cam.yaw), Math.cos(cam.yaw)], right = [Math.cos(cam.yaw), Math.sin(cam.yaw)];
  let dx = fwd[0] * fy + right[0] * fx, dy = fwd[1] * fy + right[1] * fx; const L = Math.hypot(dx, dy);
  if (L > 1e-6) { dx = dx / L * mag; dy = dy / L * mag; }
  if (OW?.autoMove) { dx = OW.autoMove.dx * (OW.autoMove.walk ? .5 : 1); dy = OW.autoMove.dy * (OW.autoMove.walk ? .5 : 1); }
  const x0 = me.x, y0 = me.y;
  let events = [];
  if (me.swimming) {
    me.action = null; me.grounded = false;
    const target = mag * (run ? Water.SWIM.sprint : Water.SWIM.speed);
    me.speed += (target - me.speed) * Math.min(1, dt * (target > me.speed ? 6 : 9));
    if (mag > .05) {
      const want = Math.atan2(dy, dx); let diff = want - me.heading; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); me.heading += diff * Math.min(1, dt * 6);
      const step = me.speed * dt, nx = me.x + dx / mag * step, ny = me.y + dy / mag * step;
      const move=moveEnv.physicsMove(me,nx-me.x,ny-me.y,0)||sweepMove(me,nx-me.x,ny-me.y,(x,y)=>!loaded(x,y)||characterSolid(x,y,me.z));me.x=move.x;me.y=move.y;
    }
    me.vx = Math.cos(me.heading) * me.speed; me.vy = Math.sin(me.heading) * me.speed;
    const drift = Water.swimStep(me, water, dt, keys.has(' ') || pad('jump') > .5);
    const nx = me.x + drift.dx, ny = me.y + drift.dy;
    const driftMove=moveEnv.physicsMove(me,nx-me.x,ny-me.y,0)||sweepMove(me,nx-me.x,ny-me.y,(x,y)=>!loaded(x,y)||characterSolid(x,y,me.z));me.x=driftMove.x;me.y=driftMove.y;
    // Climb out where the bank or a step is within reach of a swimmer.
    if ((keys.has(' ') || pad('jump') > .5) && walkGroundAt(me.x + Math.cos(me.heading) * .8, me.y + Math.sin(me.heading) * .8, me.z) > water.level - .9) me.vz = 5.2;
    me.z += me.vz * dt;
    const g = walkGroundAt(me.x, me.y, me.z); if (me.z <= g) { me.z = g; me.vz = 0; }
  } else {
    // Wading: the current pushes in proportion to depth (full strength from ~1.2 m, or on falling water).
    if (water && depth > .25) {
      const push = water.steep > .5 ? 1 : Math.min(1, depth / 1.2), nx = me.x + water.u * push * dt, ny = me.y + water.v * push * dt;
      const pushMove=moveEnv.physicsMove(me,nx-me.x,ny-me.y,0)||sweepMove(me,nx-me.x,ny-me.y,(x,y)=>!loaded(x,y)||characterSolid(x,y,me.z));me.x=pushMove.x;me.y=pushMove.y;
    }
    const aiming = !OW?.wheelOpen && !!OW?.aiming && (cam.aimHeld || pad('aim') > .4 || (input?.current?.b6 || 0) > .4);
    if(!riding) events = stepMover(me, {dx, dy, sprint: run, walk: keyboardWalkIntent(keys,OW?.autoMove), crouch: me.crouchOn, jump, aim: aiming, aimHeading: cam.yaw + Math.PI / 2}, dt, moveEnv);
    me.aimZoom = aiming;
  }
  if(me.swimming){if(!previousSwim){soundCue('water-entry',{gain:.8});swimDistance=0;swimXY=null;}if(swimXY)swimDistance+=Math.min(.2,Math.hypot(me.x-swimXY[0],me.y-swimXY[1]));if(swimDistance>.75){swimDistance%=.75;soundCue('swim',{gain:.6,cooldown:.3});}swimXY=[me.x,me.y];}else{swimXY=null;if(previousSwim)soundCue('swim',{gain:.4});}previousSwim=me.swimming;
  physics.syncCharacter(me,true);if(!coastStepped&&!OW?.coasting)physics.stepWalking(dt);
  const syncSteps=heroAnim?.rig?.stockGait&&me.grounded&&!me.swimming&&!me.action&&!me.crouchOn&&!OW?.aiming&&!heroAnim.shot&&hero.root.visible;
  const stepGain=me.gait==='sprint'?1:me.gait==='crouch'?.25:me.gait==='walk'?.5:.75;
  for (const e of events) {
    if (e === 'footstep') {if(!syncSteps){steps.play(surfaceAt(me.x,me.y),stepGain);if(me.grounded&&!me.swimming&&!me.action&&!riding)OW?.footprint?.(me.x,me.y,me.z,me.heading);}}
    else if (e === 'land' || e === 'step') { if (e === 'land' && (me.lastFall ?? 0) < -4) { steps.land(surfaceAt(me.x,me.y),.48); rig.shake(.12); } }
    else if (e === 'hardland') { steps.land(surfaceAt(me.x,me.y),.85);rig.shake(.4); input?.rumble('walk', .6, .3, 180); }
    else if (e === 'knockdown') { rig.shake(.7); steps.thud(); input?.rumble('walk', 1, .5, 300); OW?.hurt?.(Math.min(40, -(me.lastFall ?? -12) * 2.2), 'fall'); }
    else if (e === 'stagger') { rig.shake(.35); steps.thud(.5); input?.rumble('walk', .5, .4, 160); }
    else if (e === 'vault' || e === 'climb') {steps.play(surfaceAt(me.x, me.y), .6);soundCue('cloth',{gain:.7});}
    else if (e === 'jump') {steps.play(surfaceAt(me.x, me.y), .4);soundCue('cloth',{gain:.4});}
  }
  if(failure.active)return;
  if(impactBody){
    const reaction=impactBody;
    if(me.action?.kind==='knockdown'){reaction.body.tick(dt,me);hero.root.visible=true;return;}
    if(me.action?.kind==='getup'&&reaction.body.snapshot){
      reaction.pose||=reaction.body.snapshot();reaction.body.restore();
      hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.set(0,me.heading-Math.PI/2,0);
      const p=Math.min(1,me.action.t/me.action.dur),ease=p*p*(3-2*p);
      heroAnim.update(dt,{speed:0,grounded:true,vz:0,heading:me.heading,crouch:p<.72});
      reaction.body.blendFrom(reaction.pose,ease);hero.root.visible=true;return;
    }
    finishImpact();rig.pivot=null;if(upgradeAfterFailure){upgradeAfterFailure=false;upgradeHero();}
  }
  // Head look: Ringo or a nearby pedestrian in front, the aim point when aiming.
  lookTarget = null;
  if (OW?.aiming && me.aimZoom) { const f = new THREE.Vector3(); camera.getWorldDirection(f); lookTarget = camera.position.clone().addScaledVector(f, 30); }
  else if (OW) {
    const cands = [{x: OW.ringo.x, y: OW.ringo.y, h: .3, w: 1.4}, ...OW.traffic.peds.map(p => ({x: p.x, y: p.y, h: 1.6, w: 1}))];
    let best = null;
    for (const c of cands) { const d = Math.hypot(c.x - me.x, c.y - me.y), ang = Math.abs(Math.atan2(Math.sin(Math.atan2(c.y - me.y, c.x - me.x) - me.heading), Math.cos(Math.atan2(c.y - me.y, c.x - me.x) - me.heading)));
      const score = d / c.w + ang * 3; if (d > .8 && d < 7 && ang < 1.6 && (!best || score < best.score)) best = {...c, score}; }
    if (best) lookTarget = new THREE.Vector3(best.x, groundAt(best.x, best.y) + best.h, -best.y);
  }
  // Animation: gait, crouch, air, landing, vault/climb, knockdown, swimming, aiming, plus head look and lean.
  const moved = Math.hypot(me.x - x0, me.y - y0);
  heroAnim.update(dt, {speed: me.speed, travelled:moved, grounded: me.grounded, vz: me.vz, swimming: me.swimming, heading: me.heading,
    blocked: false, aiming: !!OW?.aiming && (OW.pistolStance ?? 'aim') === 'aim', crouch: me.gait === 'crouch' || (me.crouchOn && me.speed < .2), action: me.action?.kind, actionT: me.action ? me.action.t / me.action.dur : 0,traversal:me.action?.lip||null,
    turnRate: me.turnRate, look: lookTarget, events,equipProgress:OW?.equipProgress});
  if(syncSteps&&heroAnim.footfall&&moved>.003&&!events.some(e=>e==='land'||e==='hardland')){steps.play(surfaceAt(me.x,me.y),stepGain);if(!riding)OW?.footprint?.(me.x,me.y,me.z,me.heading);}
  // Rendered height eases over steps (the physics snaps; the body should not).
  me.drawZ = me.swimming || !me.grounded || me.drawZ == null || Math.abs(me.drawZ - me.z) > .6 ? me.z : Math.max(me.z, me.drawZ + (me.z - me.drawZ) * Math.min(1, dt * 14));
  hero.root.position.set(me.x, me.swimming ? water.level - .25 : me.drawZ, -me.y);
  hero.root.rotation.y = me.heading - Math.PI / 2;
  if(me.action?.lip&&hero.root.visible){
    hero.root.updateMatrixWorld(true);
    heroAnim.traverseGrip?.(me.action,me.heading);
  }
  if (me.grounded && !me.swimming && !me.action && !OW?.driving && hero.root.visible) { hero.root.updateMatrixWorld(true); heroAnim.plant?.(dt, (x, z) => moverFloor(moveEnv,x,-z,me.z+.04,.04), {moving: me.speed}); }
  OW?.weaponPose?.(dt); // pistol in the hands: arm IK and fingers over the final body pose (pistol3d.js)
  if (moved > 0 && OW?.noise) OW.noise(me.x, me.y, me.gait === 'sprint' ? 14 : me.gait === 'crouch' ? 2 : 6);
}

// Fixed street-level camera for matched-view comparisons with reference photos (roc3d.setView).
let viewOverride = null;
let camDt = 1 / 60;
function placeCamera() {
  if(failure.cinematic){placeFailureCamera();return;}
  if (viewOverride) {
    const v = viewOverride, eye = new THREE.Vector3(v.x, v.altitude ?? (groundAt(v.x, v.y) + v.h), -v.y);
    camera.position.copy(eye);
    camera.lookAt(eye.clone().add(new THREE.Vector3(-Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), -Math.cos(v.yaw) * Math.cos(v.pitch))));
    sky.position.copy(camera.position); underlay.position.set(camera.position.x, camera.position.y - 40, camera.position.z); skyUniforms();
    sun.position.copy(eye).addScaledVector(SUN_DIR, 400); sun.target.position.copy(eye);
    return;
  }
  if (trainRide.view()||FLIGHT?.view(Math.min(.1, camDt))) {
    sky.position.copy(camera.position); underlay.position.set(camera.position.x, camera.position.y - 40, camera.position.z); skyUniforms();
    const at = new THREE.Vector3(me.x, me.z, -me.y); sun.position.copy(at).addScaledVector(SUN_DIR, 400); sun.target.position.copy(at); SIGHT.value.copy(at);
    return;
  }
  const scoped = OW?.arsenal.weapon.finish === 'scope' && !OW.arsenal.reloading;
  rig.fovBase=verticalFov(streetMM,camera.aspect) * (scoped ? 1-.58*OW.sights : 1);
  const v = rig.update(Math.min(.1, camDt), {x: me.x, y: me.y, z: OW?.driving ? me.z : (me.drawZ ?? me.z), heading: me.heading, speed: me.speed, grounded: me.grounded, driving: !!OW?.driving,
    carSpeed: OW?.car?.speed, carLinearSpeed:OW?.carLinearSpeed, carCenterZ:OW?.carCenterZ, carHeading: OW?.car?.heading, seat: OW?.seat, boarding: OW?.boardingView, aiming: !!OW?.aiming, zoomAim: !!me.aimZoom && !OW?.driving, shoulder: OW?.shoulder || 0, now: performance.now(),
    sprint: me.gait === 'sprint' && me.speed > 5, headHeight: OW?.carAction ? 1.55 - .63*OW.carAction.seat - .18*OW.carAction.bend : me.gait === 'crouch' ? 1.05 : 1.55, eyeHeight: OW?.carAction ? 1.62 - .52*OW.carAction.seat - .18*OW.carAction.bend : me.gait === 'crouch' ? 1.1 : 1.62,
    solid: (x, y, z) => colliderHit(x, y, z), ground: (x, y) => OW?.driving?vehicleGroundAt(x,y,(OW.car.z??me.z)+.6):(interiorFloorAt(x,y,me.z)??groundAt(x, y))});
  camera.position.copy(v.position); camera.lookAt(v.lookAt); SIGHT.value.copy(rig.pivot);
  if (Math.abs(camera.fov - v.fov) > .01) { camera.fov = v.fov; camera.updateProjectionMatrix(); }
  hero.root.visible = (!OW?.driving||!!OW?.bailing) && (!v.hideBody||!!impactBody);
  if (OW?.sights > .01 && !OW.driving&&!impactBody) {
    const eye = new THREE.Vector3(me.x, (me.drawZ ?? me.z) + (me.gait === "crouch" ? 1.1 : 1.62), -me.y);
    camera.position.lerp(eye, OW.sights); hero.root.visible = false;
  }
  OW?.viewWeapon();
  sky.position.copy(camera.position); underlay.position.set(camera.position.x, camera.position.y - 40, camera.position.z); skyUniforms();
  // Under the river surface: murky green-brown and short visibility.
  const cw = Water.waterAt(camera.position.x, -camera.position.z), under = !!cw && camera.position.y < cw.level;
  if (under !== !!scene.userData.under) {
    scene.userData.under = under;
    scene.fog.color.set(under ? 0x3a4430 : HAZE); scene.fog.near = under ? 0 : streetFogRange() * 0.45; scene.fog.far = under ? 9 : streetFogRange();
    sky.visible = !under;
  }
  const focus = new THREE.Vector3(me.x, me.z, -me.y);
  sun.position.copy(focus).addScaledVector(SUN_DIR, 400); sun.target.position.copy(focus);
}

// ---------------------------------------------------------------------------
// Spawn, HUD, loop

let spawnPoint = null, SAVE = null, CLOCK = null, skyT = 0, saveT = 0;
// Spawn probes use loaded terrain and the same upright capsule as movement.
// A fixed z=0 probe misses any collider above sea level. Keep valid deck
// heights and, if low overhead blocks the usual drop, place feet directly
// above the surface instead of rejecting an otherwise walkable road.
function clearSpawnHeight(x,y,floor,drop=.5,allowWater=false){
  if(!loaded(x,y)||!Number.isFinite(floor))return null;
  const water=allowWater?null:Water.waterAt(x,y);
  if(water&&water.level>floor+.55)return null;
  const feet=floor+.05,opts={includeOccupied:true};
  if(characterSolid(x,y,feet,opts))return null;
  const lifted=floor+drop;
  return characterSolid(x,y,lifted,opts)?feet:lifted;
}
function findSpawn(target = spawnPoint) {
  const [tx, ty] = target;
  let best = null;
  for (const c of stream.cache.values()) for (const f of c.features) {
    if (f.kind !== 'road' || ['motorway', 'trunk', 'motorway_link'].includes(f.tags?.highway)||(f.tags?.bridge&&f.tags.bridge!=='no')||(f.tags?.tunnel&&f.tags.tunnel!=='no')||Number(f.tags?.layer)||f.tags?.indoor==='yes') continue;
    for (const [x,y] of f.points) {
      const d=Math.hypot(x-tx,y-ty);
      if((best&&d>=best.d)||(regionMap&&!regionMap.contains(x,y))||!loaded(x,y))continue;
      const z=clearSpawnHeight(x,y,walkGroundAt(x,y));
      if(z!==null)best={x,y,z,d,name:f.name};
    }
  }
  return best;
}
const hydroFx = new Water.Hydro(scene);
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => hydroFx.enableAudio(), {once: true});
// home: Liberty Pole (R, busted, out cold); otherwise the saved position when there is one (first load).
function respawn(home = true) {
  // A train can carry us well beyond the loaded streets around Liberty Pole.
  if(home&&me.onTrain)return respawnAt({x:spawnPoint[0],y:spawnPoint[1],name:'Liberty Pole'},[],writeSave);
  if(home&&storyInterior.active){storyInterior.exit({force:true,saveNow:false,silent:true});storyInterior.clearPending();}
  finishImpact();
  if(!home && !REVIEW && sibleyTour){
    const {px,py,nx,ny}=mercantileDoor(),x=px+nx*2.35,y=py+ny*2.35;
    if(!loaded(x,y))return false;
    cam.yaw=Math.atan2(nx,-ny);cam.pitch=0;rig.mode='first';
    Object.assign(me,{x,y,z:walkGroundAt(x,y)+.08,heading:cam.yaw+Math.PI/2,vz:0,ready:true});
    return true;
  }
  // Whilst the exact source facade is unpacking, keep initial save restoration
  // pending instead of mistakenly treating its still-solid envelope as permanent.
  // This is normal game startup only, never a doorway transition.
  if(!home&&SAVE&&!SAVE.driving&&insideRiverside(...localRiverside(SAVE.player.x,SAVE.player.y))&&Math.abs((SAVE.player.z??RIVERSIDE.floor)-RIVERSIDE.floor)<.7&&!riversideHall.ready()&&loadWait<14){
    camera.position.set(SAVE.player.x,RIVERSIDE.floor+1.7,-SAVE.player.y);return false;
  }
  const target = !home && SAVE ? [SAVE.player.x, SAVE.player.y] : spawnPoint;
  const s = findSpawn(target); if (!s) return false;
  if(home){
    OW?.cancelInteraction?.();
    // A blocked door may leave the old car occupied. Explicit respawn can
    // release to the already validated destination without forcing a walk
    // through that door; otherwise do not pretend the reset completed.
    if(OW?.driving&&!OW.releaseAt?.({x:s.x,y:s.y,z:s.z,heading:me.heading}))return false;
  }
  me.x=s.x;me.y=s.y;me.z=s.z;me.vz=0;me.ready=true;
  if (!home && SAVE) {
    const {x,y,z,sibleyZ,heading}=SAVE.player;
    const floor=(Number.isFinite(sibleyZ)?sibleyHall.height(x,y,sibleyZ):null)??(SAVE.driving?vehicleGroundAt(x,y,Number.isFinite(z)?z+.6:undefined):walkGroundAt(x,y,Number.isFinite(z)?z+.6:undefined));
    const savedZ=(!regionMap||regionMap.contains(x,y))?clearSpawnHeight(x,y,floor,.3,true):null;
    if(savedZ!==null)Object.assign(me,{x,y,z:savedZ,heading:heading||0});
  }
  if (!home && SAVE) OW?.restore?.(SAVE);
  return true;
}
// Waking up somewhere else (the county jail after an arrest, the nearest hospital after a knockout): fade to
// black, stream the chunks around the destination, put the player on the nearest street there, fade back in.
let TRAVEL = null, travelSerial=0;
const travelEl = Object.assign(document.createElement('div'), {id: 'travel-fade'});
travelEl.style.cssText = 'position:fixed;inset:0;z-index:20;background:#05080a;color:#e8eef0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font:16px/1.5 system-ui;text-align:center;padding:0 24px;opacity:0;pointer-events:none;transition:opacity .6s';
document.body.append(travelEl);
// Fast travel uses the same fade/stream path as emergency travel, but never
// falls back to an unvalidated coordinate when the target fails to load.
function mapTravelUnavailable(){
  if(me.onTrain||typeof rail!=='undefined'&&rail.ride?.train)return 'Stop and leave the train first.';
  if(OW?.coasting)return 'Wait for the abandoned car to come to rest.';
  if(FLIGHT?.active)return 'Land and leave the aircraft first.';
  if(subway.active)return 'Exit the subway before fast travel.';
  if(OW?.story?.cinematic?.active||storyInterior.stats()?.waking)return 'Wait for the current scene to finish.';
  if(canvas.dataset.interior&&!storyInterior.active)return 'Leave the current underground or building interior first.';
  if(!me.ready||!stream||controlsLocked()||REVIEW||SHELL?.paused||!SHELL?.playing)return 'Wait until normal gameplay resumes.';
  if(OW?.police?.wanted?.stars)return 'Lose your wanted level before fast travelling.';
  if(OW?.story?.phoneOpen||OW?.shopOpen||OW?.wheelOpen)return 'Close the current interaction first.';
  if(OW?.carAction||me.action||impactBody||OW?.story?.working||OW?.sideMissions?.working)return 'Finish your current action first.';
  if(OW?.driving&&!OW?.canMapVehicleTravel?.())return 'Wait for the vehicle to settle on its wheels.';
  return '';
}
function fastTravelWaypoint(point,name,{fromMap=false}={}) {
  if(me.onTrain||typeof rail!=='undefined'&&rail.ride?.train){toast('Stop and leave the train first.');return false;}
  if(OW?.coasting){toast('Wait for the abandoned car to come to rest.');return false;}
  if(fromMap){const reason=mapTravelUnavailable();if(reason){toast(reason);return false;}}
  if(storyInterior.active&&!fromMap){toast('Return outside before fast travel.');return false;}
  if(!me.ready||!stream||controlsLocked()||REVIEW||SHELL?.paused||!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return false;
  const [x,y]=point;
  if(regionMap&&!regionMap.contains(x,y))return false;
  if(!world?.chunks?.some(c=>c.id===stream.id(x,y)))return false;
  // Save the untouched origin (including a room save) before a reversible trip.
  if(fromMap)writeSave();
  const room=fromMap&&storyInterior.active?storyInterior.save():null;
  if(room&&!storyInterior.travelExit())return false;
  const mapTrip=fromMap?{vehicle:!!OW?.driving,avoid:OW?.mapTravelAvoid?.()||[],room}:null;
  const nearObjective=mapTrip?.avoid.some(q=>Math.hypot(x-q.x,y-q.y)<q.r);const accepted=respawnAt({x,y,name:name||'Waypoint'},[name||'Waypoint',nearObjective?'Arrived nearby · complete the objective normally':'Fast travel complete'],()=>{writeSave();if(fromMap)OW?.resumeMapObjective?.();},{strict:true,mapTrip});if(accepted)globalThis.rocUISound?.('travel');return accepted;
}
// Story trips reuse the strict fade/stream pipeline; the single live
// vehicle stays seated and unchanged until a validated arrival commits.
function storyTransit(offer){
  if(!offer||me.onTrain||OW?.coasting||storyInterior.active||FLIGHT?.active||subway.active||!me.ready||!stream||controlsLocked()||REVIEW||SHELL?.paused||!OW?.driving||OW.carAction||OW?.police?.wanted?.stars||!Number.isFinite(offer.x)||!Number.isFinite(offer.y)||regionMap&&!regionMap.contains(offer.x,offer.y)||!world?.chunks?.some(c=>c.id===stream.id(offer.x,offer.y)))return false;
  const accepted=respawnAt({x:offer.x,y:offer.y,name:offer.name},[offer.name,'Arrived · continue the mission'],()=>writeSave(),{strict:true,mission:offer});
  if(accepted)globalThis.rocUISound?.('travel');return accepted;
}
function cancelMissionTravel(){
  const T=TRAVEL;if(!T?.mission||T.returning)return false;
  Object.assign(T,{x:T.origin.x,y:T.origin.y,t:0,returning:true,name:'Travel cancelled',lines:['Travel cancelled','Returning to your parked vehicle and current objective.'],done:null});
  travelEl.querySelector('#cancel-story-travel')?.remove();return true;
}
function safeWaypointSpawn(tx,ty,avoid=[]) {
  let best=null;
  for(const chunk of stream.cache.values())for(const f of chunk.features){
    const t=f.tags||{};
    if(f.kind!=='road'||!t.highway||/motorway|trunk|_link|steps|path|track|footway|cycleway/.test(t.highway)||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||Number(t.layer)||t.indoor==='yes'||[t.access,t.motor_vehicle,t.vehicle,t.foot].some(v=>['no','private','military','permit','restricted'].includes(v)))continue;
    for(let i=1;i<f.points.length;i++){
      const a=f.points[i-1],b=f.points[i],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len<.1)continue;
      const nx=-dy/len,ny=dx/len,along=Math.max(0,Math.min(len,((tx-a[0])*dx+(ty-a[1])*dy)/len));
      for(const shift of (avoid.length?[0,-15,15,-30,30,-45,45,-60,60]:[0]))for(const offset of [-9,-6,-4,4,6,9]){
        const k=Math.max(0,Math.min(len,along+shift)),x=a[0]+dx/len*k+nx*offset,y=a[1]+dy/len*k+ny*offset,d=Math.hypot(x-tx,y-ty);
        if(d>70||!loaded(x,y)||Water.waterAt(x,y)||regionMap&&!regionMap.contains(x,y)||avoid.some(q=>Math.hypot(x-q.x,y-q.y)<q.r))continue;
        const surface=groundSurfaceAt(x,y,true),score=d+(surface==='sidewalk'?0:surface==='vehicle'?25:10);
        if(best&&score>=best.score)continue;
        const z=walkGroundAt(x,y);
        if(!Number.isFinite(z)||(typeof characterSolid==='function'?characterSolid(x,y,z,{includeOccupied:true}):[.15,.9,1.65].some(h=>colliderHit(x,y,z+h,.45))))continue;
        if(x>-855&&x<-716&&y>505&&y<615&&interiorFloorAt(x,y,z)!==null)continue;
        best={x,y,z,score,heading:Math.atan2(dy,dx)};
      }
    }
  }
  return best;
}
function respawnAt(site, lines = [], done = null, options = {}) {
  if(me.onTrain)trainRide.abort();
  if(storyInterior.active){storyInterior.exit({force:true,saveNow:false,silent:true});storyInterior.clearPending();}
  finishImpact();
  if(regionMap&&!regionMap.contains(site.x,site.y)){if(options.strict)return false;site={x:spawnPoint[0],y:spawnPoint[1],name:'Liberty Pole'};lines=['Liberty Pole','Destination outside the story region; returned to the city.'];}
  if(!options.mission&&!options.mapTrip)OW?.cancelInteraction?.();
  const door=!options.strict&&Number.isFinite(site.door?.x)&&Number.isFinite(site.door?.y)?site.door:null; // the jail lets you out at its own door
  TRAVEL = {x: door?.x??site.x, y: door?.y??site.y, name: site.name, lines, done, t: 0,serial:++travelSerial,strict:!!options.strict,spot:options.spot||null,mission:options.mission||null,mapTrip:options.mapTrip||null,door,origin:options.strict?(options.mapTrip?.vehicle?{x:OW.car.x,y:OW.car.y,z:OW.car.z,heading:OW.car.heading}:{x:me.x,y:me.y,z:me.z,heading:me.heading}):null};
  me.ready = false; me.action = null; me.vz = 0; me.speed = 0; keys.clear();
  travelEl.style.zIndex=options.mission?'2147483000':'20';if(options.mission)document.exitPointerLock?.();
  // Every streamed travel uses the shared seven-second art/tip rotation.
  window.rocLoading?.stop?.(travelEl);
  travelEl.classList.add('roc-loading-view');
  travelEl.innerHTML = '<p data-roc-tip>Tip: press M to plan your next route. The Inner Loop will not take it personally.</p>';
  travelEl.style.opacity = 1; travelEl.style.pointerEvents = 'auto';
  if(failure.active)travelEl.style.transition='none';
  window.rocLoading?.start?.(travelEl);
  if(options.mission){const cancel=document.createElement('button');cancel.id='cancel-story-travel';cancel.type='button';cancel.textContent='Cancel fast travel · Esc';cancel.style.cssText='position:absolute;z-index:25;bottom:24px;right:24px;background:#18232d;color:#fff;border:1px solid #acb9c4;border-radius:8px;padding:12px 18px;cursor:pointer;pointer-events:auto;touch-action:manipulation;font:600 15px system-ui';const cancelPress=e=>{e.preventDefault();e.stopPropagation();cancelMissionTravel();};cancel.addEventListener('pointerdown',e=>{if(e.isPrimary!==false&&(e.button===0||e.pointerType==='touch'))cancelPress(e);});cancel.addEventListener('click',cancelPress);travelEl.append(cancel);cancel.focus({preventScroll:true});}

  if(failure.active)document.getElementById('roc-failure').style.visibility='hidden';
  return true;
}
function travelTick(dt) {
  if (!TRAVEL || !stream) return;
  const T = TRAVEL; T.t += dt;
  const built = chunks.get(stream.id(T.x, T.y))?.group;
  if (!(built && T.t > (T.mission?3:1.5)) && T.t < 25) return; // after 25 s go with whatever has loaded
  let p;
  if(T.strict){
    p=T.returning?(built?T.origin:null):T.mission?(built?OW?.missionLanding?.(T.mission):null):T.spot?(built?{...T.spot,z:walkGroundAt(T.x,T.y)}:null):T.mapTrip?.vehicle?(built?OW?.mapVehicleLanding?.(T.x,T.y,T.mapTrip.avoid):null):safeWaypointSpawn(T.x,T.y,T.mapTrip?.avoid);
    if(!p){
      if(T.t<25)return;
      if(!T.returning){Object.assign(T,{x:T.origin.x,y:T.origin.y,t:0,returning:true,name:'Travel cancelled',lines:['Travel cancelled','No safe street landing was available. Returning you to your previous location.'],done:null});return;}
      // The original coordinates are the only allowed fallback, not an unverified waypoint.
      p=T.origin;
    }
  }else{
    const free=T.door&&built&&[.4,.9,1.65].every(h=>!colliderHit(T.x,T.y,walkGroundAt(T.x,T.y)+h,.3));
    const s=free?null:findSpawn([T.x,T.y]);if(!free&&!s&&T.t<25)return;
    p=free?{x:T.x,y:T.y,heading:T.door.heading}:s&&s.d<250?s:{x:T.x,y:T.y};if(!free)T.door=null;
  }
  if(T.mission&&!T.returning){
    if(!OW?.commitMissionLanding?.(p,T.mission)){cancelMissionTravel();return;}
    me.ready=true;
  }else if(T.mapTrip?.vehicle){
    if(!OW?.commitMapLanding?.(p)){if(!T.returning){Object.assign(T,{x:T.origin.x,y:T.origin.y,t:0,returning:true,name:'Travel cancelled',lines:['Travel cancelled','Vehicle landing not available. Returning to your previous location.'],done:null});return;}OW?.commitMapLanding?.(T.origin);}
    me.ready=true;
  }else{
  me.x=p.x;me.y=p.y;me.z=T.strict?p.z+(T.returning?0:.12):(p.z??walkGroundAt(p.x,p.y)+.5);me.vz=0;if(T.strict){me.vx=me.vy=0;me.drawZ=null;me.speed=0;me.grounded=true;}me.heading=T.strict||T.door?p.heading:Math.atan2(T.y-p.y,T.x-p.x)+Math.PI;me.ready=true;
  if(typeof OW!=='undefined'&&OW?.driving&&!T.returning&&!T.mission)OW.releaseAt?.({x:me.x,y:me.y,z:me.z,heading:me.heading});
  }
  TRAVEL = null;
  window.rocLoading?.stop?.(travelEl);travelEl.classList.remove('roc-loading-view');
  travelEl.style.transition='opacity .6s';
  if(failure.active)document.getElementById('roc-failure').style.visibility='';
  if(T.returning&&T.mapTrip){if(T.mapTrip.room)storyInterior.restore(T.mapTrip.room);else writeSave();OW?.resumeMapObjective?.();}
  T.done?.();
  travelEl.innerHTML = `<b style="font-size:26px">${esc(T.lines[0] || T.name)}</b>` + T.lines.slice(1).map(l => `<span style="max-width:560px">${esc(l)}</span>`).join('');
  setTimeout(() => { if(!TRAVEL&&travelSerial===T.serial){travelEl.style.opacity = 0; travelEl.style.pointerEvents = 'none';if(T.mission)travelEl.style.zIndex='20';} }, 3200);
}
// ---------------------------------------------------------------------------
// Planning-area map (GTC reference layout): location label, minimap and full map (M)

let regionMap = null, mapTime = 0; const miniRoads=new window.MapViewport(()=>{});
function visibleRoads(cx, cy, span) {
  const out = [], seen = new Set();
  for (const c of stream.cache.values()) for (const f of c.features) {
    if (f.kind !== 'road' || seen.has(f.id) || ['footway', 'path', 'steps', 'cycleway', 'service', 'track'].includes(f.tags?.highway)) continue;
    const p = f.points[0]; if (Math.abs(p[0] - cx) > span && Math.abs(p[1] - cy) > span) continue;
    seen.add(f.id); out.push(f);
  }
  return out;
}
function drawMinimap() {
  if (!regionMap || !me.ready) return;
  const c = $('minimap'), g = c.getContext('2d'), w = c.width, h = c.height, scale = FLIGHT?.active ? .045 : 0.20; // pixels per metre (~1.1 km across; 5 km in the air)
  miniRoads.update(world?.id,[me.x-w/2/scale,me.y-h/2/scale,me.x+w/2/scale,me.y+h/2/scale],scale,3);
  regionMap.draw(g, w, h, p => [w / 2 + (p[0] - me.x) * scale, h / 2 - (p[1] - me.y) * scale], scale,
    {roads:miniRoads.key?miniRoads.roads:visibleRoads(me.x,me.y,w/scale), player: {x: me.x, y: me.y, heading: me.heading}, minimap: true, labels: false});
  gps.drawRoute(g,p=>[w/2+(p[0]-me.x)*scale,h/2-(p[1]-me.y)*scale]);
  OW?.drawMap?.(g, p => [w / 2 + (p[0] - me.x) * scale, h / 2 - (p[1] - me.y) * scale], scale);
}
const frameStats = [];
let loadWait = 0, savedMoved = false, fpsFrames = 0, fpsTime = 0, hudTime = 0, newsTime = 0, newsIndex = 0, last = performance.now();
let lastShadow = 0, qualitySince = 0;
function nearestRoad() {
  if (FLIGHT?.flying) return FLIGHT.craft.T.name;
  if (FLIGHT?.near(me.x, me.y, 0) && FLIGHT.airport.A.inside(me.x, me.y)) return 'Rochester airport';
  let best = null;
  for (const c of stream.cache.values()) for (const f of c.features) if (f.kind === 'road' && f.name) for (const [x, y] of f.points) { const d = Math.hypot(x - me.x, y - me.y); if (!best || d < best[0]) best = [d, f.name]; }
  return best && best[0] < 60 ? best[1] : (Math.hypot(me.x + 700, me.y - 500) < 2500 ? 'Somewhere downtown' : 'Open country');
}
function reviewGround(point) {
  const canStand=(x,y)=>{
    if(!loaded(x,y))return false;
    const z=walkGroundAt(x,y),wet=Water.waterAt(x,y);
    return (!wet||z>=wet.level+.15)&&!colliderHit(x,y,z+.4);
  };
  return pickReviewPosition(point,canStand,walkGroundAt);
}
function enterReview() {
  const near=reviewGround(REVIEW),[x,y]=REVIEW;
  const view=near ? {x:near.x,y:near.y,altitude:near.z+1.6,yaw:Math.PI/2-near.heading,pitch:0,fov:65}
    : {x,y,altitude:Math.max(groundAt(x,y),Water.waterAt(x,y)?.level??-Infinity)+18,yaw:0,pitch:-.58,fov:65};
  me.ready=true;
  hero.root.visible=false;
  reviewControls.start(view,near?.offset ? 'Nearest outdoor view' : near ? '' : 'Elevated view');
  $('loading').hidden=true;
}
function reviewHeader(){
  document.documentElement.classList.add('roc-live-review');
  for(const id of ['nav','hud','help','news','minimap','sources']) $(id).style.display='none';
  reviewControls=createReviewControls(canvas,()=>{placeCamera();present();},(view,third)=>{
    viewOverride=third?null:view;me.x=view.x;me.y=view.y;me.z=view.altitude-1.6;
    me.drawZ=me.z;me.heading=Math.PI/2-view.yaw;me.grounded=false;
    cam.yaw=view.yaw;cam.pitch=view.pitch;
    hero.root.visible=third;
    if(third){hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.y=me.heading-Math.PI/2;
      heroAnim.update(1/60,{speed:0,grounded:false,vz:0,swimming:false,heading:me.heading});}
    if(!third&&camera.fov!==view.fov){camera.fov=view.fov;camera.updateProjectionMatrix();}
  },(takingOff,view,third)=>{
    if(takingOff){
      if(OW?.driving)return null;
      keys.clear();tapped.clear();
      return {x:me.x,y:me.y,altitude:(me.drawZ??me.z)+1.6,yaw:cam.yaw,pitch:cam.pitch,fov:65};
    }
    const near=reviewGround([view.x,view.y]);
    if(!near)return null;
    keys.clear();tapped.clear();
    viewOverride=null;rig.pivot=null;rig.mode=third?"mid":"first";
    Object.assign(me,near,{drawZ:near.z,vz:0,speed:0,grounded:true,action:null});
    cam.yaw=view.yaw;cam.pitch=0;
    return {...view};
  },third=>{rig.mode=third?'mid':'first';rig.pivot=null;});
}
function reviewFrame(now,dt){
  if(stream){
    stream.tick(me.ready?me.x:REVIEW[0],me.ready?me.y:REVIEW[1]);syncChunks();
    if(!me.ready && loaded(...REVIEW))enterReview();
    else if(!me.ready && (loadWait+=dt)>35)$('loading').textContent='Could not load this spot. Use Back to map to try another location.';
  }
  settleStartupActor(now);
  if(me.ready){
    camDt=dt;
    if(reviewControls.flying){reviewControls.step(dt);OW?.preUpdate(Math.min(dt,.1));}
    else {
      input?.poll(navigator.getGamepads?.(),OW?.driving?'drive':'walk');
      if(!SHELL?.paused)for(let left=Math.min(.12,dt);left>1e-4;left-=1/60)update(Math.min(left,1/60));
      input?.end();
    }
    WEATHER?.tick(dt);
    if(CLOCK){CLOCK.tick(dt);if(CLOCK.running&&(skyT-=dt)<=0){skyT=2;WEATHER?.setSky(skyAt(CLOCK.hour));}}
    if(!renderer.shadowMap.autoUpdate&&now-lastShadow>150){renderer.shadowMap.needsUpdate=true;lastShadow=now;}
    rooms.street(now,me,chunks,!SHELL?.paused && !OW?.driving && (reviewControls.flying || me.grounded));
    tickStreet();tickCars();placeCamera();tickParked(camera.position,camera);
    LIFE?.tick(dt);
    OW?.postUpdate(Math.min(dt,.1));
  }
  present();
  reviewControls.frame(now);
  requestAnimationFrame(loop);
}
const sibleyHall = mountSibley(THREE,scene,LOW);
const riversideHall=mountRiverside(THREE,scene,()=>{const e=photoreal('osm-way-108282591');return !!(e?.level>0&&e.publicDoor);});
const interiorFloorAt=(x,y,z)=>riversideHall.height(x,y,z)??sibleyHall.height(x,y,z);
function sibleyThreshold(x,y,z){
 if(x< -855||x> -716||y<505||y>615||z<10.8||z>13.2)return false;
 const [u,v]=sibleyHall.local(x,y);
 return (v>=-5.8&&v<=.4&&(Math.abs(u-10)<1.3||Math.abs(u-34.6)<1.3))||
        (u>=-2.6&&u<=.4&&Math.abs(v-42.075)<1.1);
}


const missionInteriorSites={home:'a1Home',depot:'a1Depot',freight:'a1Freight',pittsford:'a1Pittsford',estate:'a1Irondequoit',casino:'a1Casino'};
const storyInterior=createStoryInteriorRuntime(THREE,{canvas,renderer,keys,hero:()=>hero,anim:()=>heroAnim,world:scene,story:()=>OW?.story,companion:()=>OW?.ringo,toast,
  saveNow:writeSave,input:()=>input,paused:()=>!SHELL?.playing||!!SHELL?.paused||gps.opened,wakeVisible:()=>!TRAVEL&&travelEl.style.opacity==='0'&&travelEl.style.pointerEvents==='none',
  canEnter:()=>!!(me.ready&&!me.onTrain&&!OW?.coasting&&actorStartup.ready&&SHELL?.playing&&!SHELL?.paused&&!REVIEW&&!TRAVEL&&!FLIGHT?.active&&!subway.active&&!OW?.driving&&!OW?.carAction&&!OW?.story?.phoneOpen&&!OW?.wheelOpen&&!canvas.dataset.interior&&!gps.opened),
  validAnchor:p=>loaded(p.x,p.y)&&Math.hypot(me.x-p.x,me.y-p.y)<.7&&Number.isFinite(p.z)&&!characterSolid(p.x,p.y,p.z,{includeOccupied:true})&&(gregDoorNear(p.x,p.y)||groundSurfaceAt(p.x,p.y,true)!=='vehicle'),
  outdoorAnchor:id=>{if(id==='greg')return gregDoorNear(me.x,me.y)?{x:me.x,y:me.y,z:me.z,heading:me.heading}:null;const site=ACT_ONE_SITES[missionInteriorSites[id]];return site&&Math.hypot(me.x-site.walk[0],me.y-site.walk[1])<12?{x:me.x,y:me.y,z:me.z,heading:me.heading}:null;},
  restoreAnchor:p=>{for(const r of [0,.5,1,1.5,2,2.5])for(let i=0;i<16;i++){const x=p.x+r*Math.cos(i*Math.PI/8),y=p.y+r*Math.sin(i*Math.PI/8),z=walkGroundAt(x,y,p.z+.5);if(loaded(x,y)&&Number.isFinite(z)&&Math.abs(z-p.z)<.9&&(gregDoorNear(x,y)||groundSurfaceAt(x,y,true)!=='vehicle')&&!characterSolid(x,y,z,{includeOccupied:true})){Object.assign(me,{x,y,z,drawZ:z,heading:p.heading,vx:0,vy:0,vz:0,speed:0,grounded:true});return true;}}return false;},
  reset:()=>{keys.clear();tapped.clear();cam.aimHeld=false;},
  resetExterior:()=>{hero.root.position.set(me.x,me.z,-me.y);hero.root.rotation.set(0,me.heading-Math.PI/2,0);hero.root.visible=true;rig.pivot=null;renderDirty=true;}
});

const rooms = interiors(THREE, scene, renderer, canvas, insideRing,
  (x,y) => !colliderHit(x,y,walkGroundAt(x,y)), walkGroundAt, () => {keys.clear(); tapped.clear(); reviewControls?.clearMotion();}, room=>coatScene(room,LOW,true));
const sewers=createFictionalSewers(THREE,{R:RAPIER,renderer,canvas,low:LOW,reset:()=>{keys.clear();tapped.clear();reviewControls?.clearMotion();},canEnter:()=>!!(me.ready&&!me.onTrain&&!OW?.coasting&&SHELL?.playing&&!storyInterior.active&&!subway.active&&!OW?.driving&&!OW?.carAction&&!controlsLocked()&&!gps.opened&&!REVIEW)});
const trainRide=createRailRide({rail,me,hero,scene,camera,rig,cam,keys,tapped,input,toast,save:writeSave,
  canUse:()=>me.ready&&SHELL?.playing&&!SHELL.paused&&!REVIEW&&!controlsLocked()&&!gps.opened&&!inspector.open&&
    !OW?.story?.phoneOpen&&!OW?.wheelOpen&&!OW?.shopOpen&&!storyInterior.active&&!subway.active&&!sewers.active&&!canvas.dataset.interior&&
    (me.onTrain||(!OW?.driving&&!OW?.coasting&&!OW?.carAction&&!FLIGHT?.active&&!me.action&&!impactBody&&!me.swimming&&me.grounded&&
      !OW?.police?.wanted?.stars&&!(OW?.story?.enabled&&OW.story.story.state.active)&&!OW?.sideMissions?.core.state.active&&!OW?.jobs?.active)),
  ground:(x,y,h)=>{
    if(!loaded(x,y)||Water.waterAt(x,y))return null;
    const z=walkGroundAt(x,y,h+.5);
    return Number.isFinite(z)&&!characterSolid(x,y,z+.06,{includeOccupied:true})?z:null;
  }
});
function loop(now) {
  const realDt=Math.max(0,(now-last)/1000),dt=Math.min(.25,realDt); last=now;
  RADIO?.setCinematicMuted(!!OW?.story?.cinematic?.active);
  if(OW?.story?.cinematic?.draw(renderer,canvas,realDt)){quietWorld(true);hydroFx.quietAudio();renderDirty=true;requestAnimationFrame(loop);return;}
  storyInterior.maybeRestore();
  if(storyInterior.active){
    quietWorld(false);hydroFx.quietAudio();sceneAudio(dt,{active:!!SHELL?.playing&&!SHELL?.paused,indoor:true,rain:WEATHER?.kind==='rain'?1:0});
    input?.poll(navigator.getGamepads?.(),'walk');if(!OW?.story?.phoneOpen){SHELL?.controller(input);if(!SHELL?.paused)gps.tick(input,now,dt);}SHELL?.tick(dt);
    storyInterior.draw(dt);input?.end();requestAnimationFrame(loop);return;
  }
  if (subway.active)quietWorld(false);
  if (subway.draw(realDt)) { hydroFx.quietAudio();requestAnimationFrame(loop); return; }
  if (sewers.active)quietWorld(false);
  if (sewers.draw(dt)) { hydroFx.quietAudio();requestAnimationFrame(loop); return; }
  if (canvas.dataset.interior) {quietWorld(false);sceneAudio(dt,{active:true,indoor:true,rain:WEATHER?.kind==='rain'?1:0});hydroFx.quietAudio();}
  if (rooms.draw(dt)) { reviewControls?.frame(now); requestAnimationFrame(loop); return; }
  if(REVIEW){reviewFrame(now,dt);return;}
  const start = TRAVEL ? [TRAVEL.x, TRAVEL.y] : SAVE ? [SAVE.player.x, SAVE.player.y] : spawnPoint;
  if (stream) {
    // Rank the existing target tiles ahead of actual movement. This uses
    // ChunkStream's existing look-ahead without enlarging radius/cache or
    // delaying the always-first current tile. Travel starts without velocity.
    let vx=0,vy=0;
    if(me.ready&&!TRAVEL){
      if(OW?.driving&&OW.car){
        const c=OW.car,h=c.heading;
        vx=(c.vx||0)*Math.cos(h)-(c.vy||0)*Math.sin(h);
        vy=(c.vx||0)*Math.sin(h)+(c.vy||0)*Math.cos(h);
      }else{vx=me.vx||0;vy=me.vy||0;}
    }
    if (TRAVEL || !FLIGHT || FLIGHT.streaming) stream.tick(me.ready ? me.x : start[0], me.ready ? me.y : start[1],vx,vy);
    syncChunks();
  }
  subway.worldTick(realDt);if(subway.active){requestAnimationFrame(loop);return;}
  if (TRAVEL) travelTick(dt);
  else if (!me.ready && stream && [...chunks.values()].filter(c => c.group).length >= 3 && respawn(false)) $('loading').hidden = true;
  // A save somewhere the map has no data (or no road nearby) would keep loading forever: after 20 s, wake
  // at the Liberty Pole instead and keep the rest of the save (cash, items, missions).
  else if (!me.ready && stream) {
    loadWait += dt;
    if (SAVE && !savedMoved && loadWait > 20) { SAVE.player = {x: spawnPoint[0], y: spawnPoint[1], heading: 0}; SAVE.car = null; savedMoved = true; toast('Your saved spot is outside the loaded map: starting at the Liberty Pole.'); }
    if (loadWait > 35) loadReport();
  }
  if (me.ready && loadWait) { loadWait = 0; document.getElementById('loadReport')?.remove(); }
  settleStartupActor(now);
  input?.poll(navigator.getGamepads?.(),me.onTrain||OW?.driving||FLIGHT?.flying?'drive':'walk');
  failure.tick(realDt);
  const failing=failure.active;
  // Consume the shell transition before stepping gameplay. Returning from a
  // controller menu cannot also trigger movement/interact on this frame.
  const shellInputHandled=!failing&&(!OW?.wheelOpen&&!OW?.shopOpen||SHELL?.paused)&&!!SHELL?.controller(input);
  const paused=!failing&&(shellInputHandled||!!OW?.story?.phoneOpen||gps.tick(OW?.wheelOpen||SHELL?.paused||FLIGHT?.active?null:input,now,dt)||!!SHELL?.paused);
  const audioBlocked=paused||!!TRAVEL||!SHELL?.playing||!!SHELL?.opaqueMenu;
  quietWorld(audioBlocked&&!failing);
  if(paused||controlsLocked()){keys.clear();tapped.clear();}
  const sdt=dt*(failing?failure.timeScale:(OW?.timeScale??1)),ambientDt=failing?sdt:dt;
  rooms.street(now,me,chunks,me.ready && !me.onTrain && !paused && !controlsLocked() && !OW?.story?.interiorPlan && !OW?.driving && !FLIGHT?.active && me.grounded);
  SHELL?.tick(dt); if (!paused) { WEATHER?.tick(ambientDt); LIFE?.tick(ambientDt); }
  if (!paused && CLOCK) { CLOCK.tick(ambientDt); if (CLOCK.running && (skyT -= ambientDt) <= 0) { skyT = 2; WEATHER?.setSky(skyAt(CLOCK.hour)); } }
  if (!paused && !controlsLocked() && me.ready && OW && (saveT += dt) > 20) { saveT = 0; writeSave(); }
  RADIO?.tick(ambientDt); tickStreet(); tickCars(); tickParked(camera.position,camera);
  trainRide.controls(sdt,paused);
  if(me.ready&&!TRAVEL&&!paused&&!controlsLocked()&&(!me.onTrain||SHELL?.playing)){
    const actor=OW?.driving?OW.car:me;
    rail.tick(sdt,{x:actor.x,y:actor.y,z:actor.z,radius:OW?.driving?3.6:.46});
    trainRide.sync();
  }
  if(failure.cinematic){failureBody?.tick(Math.min(.15,realDt*failure.timeScale));}
  else if(!paused&&!controlsLocked())for (let left = sdt; left > 1e-4; left -= 1 / 60) update(Math.min(left, 1 / 60));
  // A trigger during a movement substep takes effect before the next one.
  // Never stay under the street: a spawn height read before the terrain under it had loaded (or any other
  // slip) leaves the player below the walk surface, and nothing below it pushes back up.
  if (me.ready && !me.onTrain && !failure.active && !OW?.driving && !OW?.carAction && !FLIGHT?.active) { const g = walkGroundAt(me.x, me.y, me.z); if (me.z < g - .6) { me.z = g + .05; me.vz = 0; } }
  if(!paused&&OW&&me.ready&&!TRAVEL&&!FLIGHT?.quiet) OW.postUpdate(Math.min(failure.active?dt*failure.timeScale:sdt,.1));
  FLIGHT?.tick(dt, now);
  input?.end();
  camDt = failure.cinematic?sdt:dt; if (me.ready) placeCamera();
  if (me.ready&&!failure.active&&!audioBlocked) hydroFx.tick(dt, me, camera); else hydroFx.quietAudio();
  sceneAudio(dt,{active:me.ready&&!audioBlocked&&!failing,train:me.onTrain ? .18+me.speed/27 : 0,rain:WEATHER?.kind==='rain'?1:0,wind:WEATHER?.kind==='rain'?.8:.4,trafficCars:OW?.traffic?.cars||[],player:me,listenerRight:{x:camera.matrixWorld.elements[0],y:-camera.matrixWorld.elements[2]},screenedBy:(x,y,z)=>colliderHit(x,y,z,0),cabin:!!OW?.driving,hour:CLOCK?.hour??12,night:(CLOCK?.hour??12)<6||(CLOCK?.hour??12)>20,water:!!Water.waterAt(me.x,me.y)});
  if (me.ready && SHARED && !me.onTrain && !controlsLocked()) sharedTick(dt, now);
  if(!renderer.shadowMap.autoUpdate&&me.ready&&(failure.cinematic||me.speed>.1||!me.grounded)&&now-lastShadow>140){renderer.shadowMap.needsUpdate=true;lastShadow=now;}
  const mode = worldFrameMode({opaque:!!SHELL?.opaqueMenu, paused, ready:me.ready,
    warmed:worldWarmed, dirty:renderDirty, previous:lastFrameMode, elapsed:now-lastPresented});
  const activeFrame = mode === 'play' && me.ready && !TRAVEL && !failure.active;
  // Capture the normal rendered frame, not a second copy solely for analytics.
  const sample = activeFrame && hudTime + dt > .5 && now - perfAt > 15000;
  let frameCost = null;
  if (mode === 'hidden' || mode === 'held') prepareStreaming();
  else {
    const i=renderer.info, autoReset=i.autoReset;
    if(sample){i.autoReset=false;i.reset();}
    try {
      present();
      if(sample)frameCost={draws:i.render.calls,triangles:i.render.triangles};
    } finally {if(sample)i.autoReset=autoReset;}
    worldWarmed ||= me.ready;
    lastPresented = now;
    renderDirty = false;
  }
  lastFrameMode = mode === 'held' ? 'paused' : mode;
  if(activeFrame){fpsFrames++;fpsTime+=dt;hudTime+=dt;}
  else{fpsFrames=0;fpsTime=0;hudTime=0;}
  newsTime += dt;
  if (activeFrame && hudTime > 0.5) {
    hudTime = 0;
    const built = [...chunks.values()].filter(c => c.group);
    const measuredFps = fpsFrames/Math.max(fpsTime,.001);
    frameStats.push(measuredFps);
    if(LOW&&!HOLD&&now-qualitySince>2500&&built.length>=3){
      // Low starts near one pixel per point, which is soft on a phone's dense screen. A device with time to spare climbs toward its own sharpness; a slow one steps back.
      const cap=lowCap(canvas.clientWidth,canvas.clientHeight);
      const next=measuredFps<28?Math.max(cap*.7,currentPixelRatio-.1):measuredFps>48?Math.min(cap,currentPixelRatio+.08):currentPixelRatio;
      if(Math.abs(next-currentPixelRatio)>.001){if(next<currentPixelRatio)lowCeiling=currentPixelRatio-.025;if(next<currentPixelRatio||next<=lowCeiling){currentPixelRatio=next;renderer.setPixelRatio(next);resize();present();}qualitySince=now;}
    }
    if(!LOW&&!HOLD&&profileName==='Laptop'&&now-qualitySince>3000&&built.length>=Math.min(9,QUALITY.max_chunks)){
      // When slow, give up effects first (light shafts, ambient occlusion, then the puddle mirror), resolution last and
      // never below 0.85: a low render scale is what makes the whole picture look blocky.
      const cap=Math.min(devicePixelRatio||1,QUALITY.pixelRatio), slow=measuredFps<20, quick=measuredFps>34;
      if(slow&&snowVolume?.wanted&&snowVolume.enabled){snowVolume.wanted=false;qualitySince=now;}
      else if(slow&&shafts?.wanted&&shafts.enabled){shafts.wanted=false;qualitySince=now;}
      else if(slow&&ao?.enabled){ao.enabled=false;qualitySince=now;}
      else if(slow&&REFLECT_ON){REFLECT_ON=false;qualitySince=now;}
      else if(slow&&composer&&composer.renderTarget1.samples>2){for(const t of [composer.renderTarget1,composer.renderTarget2]){t.samples=2;t.dispose();}qualitySince=now;}
      else{
        const next=slow?Math.max(.85,currentPixelRatio-.1):quick?Math.min(cap,currentPixelRatio+.05):currentPixelRatio;
        if(Math.abs(next-currentPixelRatio)>.001){currentPixelRatio=next;renderer.setPixelRatio(next);resize();present();qualitySince=now;} // redraw at once: resizing clears the canvas
        else if(quick&&currentPixelRatio>=cap-.001&&!REFLECT_ON){REFLECT_ON=true;qualitySince=now;}
        else if(quick&&currentPixelRatio>=cap-.001&&ao&&!ao.enabled&&measuredFps>40){ao.enabled=true;qualitySince=now;}
        else if(quick&&currentPixelRatio>=cap-.001&&snowVolume&&!snowVolume.wanted&&measuredFps>45){snowVolume.wanted=true;qualitySince=now;}
        else if(quick&&currentPixelRatio>=cap-.001&&shafts&&!shafts.wanted&&measuredFps>45){shafts.wanted=true;qualitySince=now;}
      }
    }
    if (frameCost) { perfAt = now; recordPerf(measuredFps, frameCost); }
    $('where').textContent = regionMap ? `${nearestRoad()} · ${regionMap.describe(me.x, me.y)}` : nearestRoad();
    $('stats').textContent = `${Math.round(fpsFrames / Math.max(fpsTime, 0.001))} fps · quality ${LOW ? 'Low' : 'Auto'}${SHARED ? ` · found ${SHARED.found.size}/${SHARED.discoverable} Rochester oddities` : ''} · ${built.length} chunks · ${built.filter(c => c.detail).length} fine LiDAR · ${built.filter(c => c.coarseTerrain).length} coarse terrain · Blender assets ${built.reduce((n,c)=>n+(c.exported||0),0)} · scanned ${built.reduce((n,c)=>n+(c.scans||0),0)} · reviewed facades ${built.reduce((n,c)=>n+(c.reviewed||0),0)} · hand-matched ${built.reduce((n,c)=>n+(c.handMatched||0),0)} · photo looks ${photoLooks} (video, approximate) · Sibley photo materials ${sibleyMaterials.size}/4 (approximate) · street relief measured (LiDAR 2017) ${STREET_RELIEF.chunks.size} chunks · generic materials (unverified) ${genericMaterials}/6${environmentReady?' · HDR lighting':''} · water & bridges: LiDAR/OSM estimate · ${me.swimming ? 'swimming' : me.speed > 3 ? 'running' : me.speed > 0.2 ? 'walking' : 'standing'}`;
    fpsFrames = 0; fpsTime = 0;
  }
  mapTime += dt; if (mapTime > 0.25) { mapTime = 0; drawMinimap(); }
  if (newsTime > 20) { newsTime = 0; $('news').textContent = NEWS[++newsIndex % NEWS.length]; }
  requestAnimationFrame(loop);
}

// The City Development page (/city) shows this browser's last measured session. Nothing leaves the computer.
let perfAt = 0;
function recordPerf(fps, frameCost) {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), recent = frameStats.slice(-60);
  try { localStorage.setItem('roc.perf.v1', JSON.stringify({at: Date.now(), fps: Math.round(recent.reduce((s, v) => s + v, 0) / (recent.length || 1)) || Math.round(fps), ...frameCost, heap_mb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, quality: LOW ? 'Low' : profileName === 'Workstation' ? 'Workstation' : 'Auto', gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null})); } catch { /* storage full or blocked */ }
}
async function start() {
  // The existing menu and settings are available while map/materials prepare.
  // A choice queues once; the world cannot be interacted with before me.ready.
  let selectedMode=null;
  const initShell=()=>SHELL = createShell({ready: () => me.ready&&actorStartup.ready, coverDirect:!REVIEW, respawn: (...a) => { FLIGHT?.abort(); return respawn(...a); },
    station: () => fastTravelWaypoint(AMTRAK,"Rochester Amtrak",{fromMap:true}),
    airport: () => { if (me.onTrain || !FLIGHT?.airport || OW?.driving || !me.ready || controlsLocked()) { toast(OW?.driving ? 'Get out of the car first.' : 'The airport is not available right now.'); return; } FLIGHT.abort(); respawnAt(RAMP, ['Rochester airport', 'The club planes on the ramp are yours to fly. Walk up to any parked aircraft and press E.'], () => { cam.yaw = RAMP.heading - Math.PI / 2; writeSave(); }, {strict: true, spot: RAMP}); },
    sewer:()=>{if(!sewers.enter())toast('The fictional underground area is available on foot during normal play.');}, onStart: mode => { selectedMode=mode; OW?.story?.enable(mode==='story');
      if(!storyPreview){try{const raw=JSON.parse(localStorage.getItem(SAVE_KEY));if(raw?.storyInterior&&!raw.driving&&(mode==='story'||raw.storyInterior.id==='greg'))storyInterior.restore(raw.storyInterior);}catch{}}else storyInterior.clearPending();
      if (SHELL?.settings.radio && OW?.driving) RADIO.toggle(true); },
    onTitle: () => { selectedMode=null; if(storyPreview){location.replace(normalStoryURL(location.href).href);return;} if (me.ready) writeSave(); if(storyInterior.active)storyInterior.exit({force:true,saveNow:false,silent:true}); OW?.story?.enable(false); },
    onPause: p => { keys.clear(); if (p && RADIO?.on) RADIO.ctx?.suspend?.(); else if (RADIO?.on) RADIO.ctx?.resume?.(); },
    canPause: () => me.ready&&actorStartup.ready&&!controlsLocked()&&!gps.opened&&!OW?.story?.phoneOpen,
    progress: () => Math.min(actorStartup.ready?1:.95, [...chunks.values()].filter(c => c.group).length / 3), loadNote: () => me.ready&&!actorStartup.ready?'Preparing character…':`Streaming Rochester… ${[...chunks.values()].filter(c => c.group).length} blocks ready`,
    where: () => ({street: storyInterior.active?storyInterior.label:stream?nearestRoad():'Loading Rochester…', area: storyInterior.active?'Inside · '+(CLOCK?.label||'') : (regionMap ? regionMap.describe(me.x, me.y) + ' · ' : '') + (CLOCK?.label || '')}),
    apply: applySettings});
  if(window.ROC?.web)initShell();
  // Start once behind title artwork; neither the title nor the map asset
  // barrier awaits these optional models. Deadline is enforced by the loop.
  void loadHumanoid().then(ok=>ok?loadNativeHumanoids():false)
    .catch(err=>console.warn('Character prefetch unavailable',err))
    .finally(()=>actorStartup.complete());
  const d = await fetch('/api/snapshot').then(r => r.json());
  if (!d.world) { if(SHELL)SHELL.bootFailed?.('World unavailable. Try again when the next game update is published.');else $('loading').textContent='World unavailable. Try again when the next game update is published.';return; }
  world = d.world; detail = d.detail; reliefInfo = d.relief || null; defectsInfo = d.defects || null;
  streetHorizon=createStreetHorizon({scene,world,low:LOW,workstation:profileName==='Workstation',covered:(x,y)=>photorealLandmark(x,y),grass:GROUND_PLAIN.color,nearTerrain:id=>terrains.get(id)});
  detailSet = new Set(detail?.chunks || []);
  spawnPoint = d.spawn3d || world.spawn;
  if(sibleyTour && !REVIEW){
    const {px,py}=mercantileDoor();spawnPoint=[px,py];
  }
  if(REVIEW){
    reviewHeader();
    const [x,y]=REVIEW.map(n=>Math.floor(n/world.size));
    if(!world.chunks.some(c=>c.x===x&&c.y===y)){
      $('loading').textContent='This spot is not part of the latest local build. Return to the map and pick a mapped location.';return;
    }
    // Keep the shared loading artwork and tip visible while streaming the spot.
  }
  if (!REVIEW && !sibleyTour && !driveDemo && !storyPreview && !qs.get('fresh')) SAVE = readSave(localStorage.getItem(SAVE_KEY), {x: spawnPoint[0], y: spawnPoint[1]});
  if (detail?.stats?.ground_median != null) fallbackGround = detail.stats.ground_median - detail.elev_ref;
  $('sources').textContent = detail
    ? `Geometry © OpenStreetMap contributors (ODbL) · Heights & terrain: USGS 3DEP LiDAR ${detail.lidar.year} (public domain)${reliefInfo?.ready ? ` · Street relief and puddles: ${reliefInfo.source} (measured; repaving since 2017 not included)` : ''}${defectsInfo?.ready ? ` · Cracks: found in ${defectsInfo.source}` : ''}${detail.coarse_region?' · Regional footprints: Microsoft Open Building Footprints (CDLA-Permissive-2.0) and OSM/NYS (ODbL); outer '+(detail.coarse_region.grid_m||16)+'m elevation samples: USGS 3DEP, building heights inferred where not measured':''} · Facades and street markings are estimates · Powered by Poly Haven (CC0 materials)`
    : 'Geometry © OpenStreetMap contributors (ODbL) · City-centre measured terrain and heights not available · Facades are placeholders';
  if (!window.ROC?.web && !REVIEW && !detail) offerDetail();
  else if (!window.ROC?.web && !REVIEW && !LOW && !reliefInfo?.ready && qs.get('start') !== '0' && !localStorage.getItem('roc.skipRelief')) offerRelief();
  else if (!window.ROC?.web && !REVIEW && !LOW && reliefInfo?.ready && defectsInfo && !defectsInfo.ready && !defectsInfo.chunks && qs.get('start') !== '0' && !localStorage.getItem('roc.skipDefects')) offerDefects();
  else if (!window.ROC?.web && !REVIEW && d.detail_target && detail.area !== d.detail_target.area && !localStorage.getItem('roc.skipArea.' + d.detail_target.area)) offerDetail(d.detail_target);
  const regionReady=fetch('/api/world-regions').then(r => r.ok ? r.json() : null).then(data => { if (data && window.RegionMap) {regionMap = new window.RegionMap(data);gps.map=regionMap;} else $('minimap').hidden = true; }).catch(() => { $('minimap').hidden = true; });
  const airportRequest=!REVIEW&&!sibleyTour&&!driveDemo?fetch('./airport_roc.json').then(r=>r.ok?r.json():null).catch(()=>null):null;
  const gameplayRequest=fetch('./gameplay.json').then(r=>r.ok?r.json():null).catch(()=>null);
  const quickStart=LOW&&!HOLD&&!REVIEW;
  function primeStream(point){
    stream = new ChunkStream(world,{radius:QUALITY.radius,max_chunks:QUALITY.max_chunks,ram_mb:QUALITY.ram_mb,publish_ms:200,streets:true},null);
    stream.tick(...point);
  }
  // Default spawn is part of the published snapshot; start it immediately.
  // Saved/review positions are validated against the exact region first.
  if(!SAVE&&!REVIEW)primeStream(spawnPoint);
  const modelIndex=initPhotoreal(scene, {low: LOW, extensions: renderer.extensions, context:renderer.getContext?.(), viewDistance, changed: e => {
    if (e.meta.landmark) streetHorizon?.refresh();
    if (e.key === 'sibley') { const clock = SHARED?.items?.find(it => it.p.id === 'lp.sibley-clock-tower'); if (clock) { clock.obj?.removeFromParent?.(); clock.obj = new THREE.Object3D(); } } // the model has its own
    placeCrowns(); renderer.shadowMap.needsUpdate = true; }});
  const buildReady=loadBuild(d);
  void loadSurveyArt(); // optional near street art streams independently of startup
  const assetsReady=Promise.all([initPavement(loader,LOW,anisotropy),loadPhotographicMaterials(),quickStart?null:loadUrbanLighting(),loadPhotoLooks(),loadSibley(),loadLibertyPhotos(),loadProps(),buildReady,modelIndex,
    fetch('/api/massing?snapshot='+encodeURIComponent(world.id)).then(r=>r.ok?r.json():null).then(m=>{MASSING=m?.buildings||{};}).catch(()=>{})]).then(()=>null,error=>({error}));
  await regionReady;
  if(REVIEW&&regionMap&&!regionMap.contains(...REVIEW)){
    $('loading').textContent='This spot is outside the ROC Bottom story region. Return to the map and choose another location.';return;
  }
  // Retain progress and cash while moving old out-of-region position saves
  // back to a valid start; never strand a player or car behind the new border.
  if(SAVE&&regionMap){
    if(!regionMap.contains(SAVE.player.x,SAVE.player.y)){SAVE.player={x:spawnPoint[0],y:spawnPoint[1],heading:0};SAVE.driving=false;SAVE.car=null;}
    else if(SAVE.car&&!regionMap.contains(SAVE.car.x,SAVE.car.y)){SAVE.car=null;SAVE.driving=false;}
  }
  // Prime exactly the same spawn-local stream used by loop(). Its first three
  // requests overlap the remaining asset reads without building a single mesh
  // early (massing, facade registry, textures and collision data stay coherent).
  if(!stream)primeStream(REVIEW || (SAVE?[SAVE.player.x,SAVE.player.y]:spawnPoint));
  const assetFailure=await assetsReady;if(assetFailure)throw assetFailure.error;
  // Gameplay spots (the player's car, mission stands, the transit center) stay free of parked cars.
  const gameplayData = await gameplayRequest;
  for (const p of Object.values(gameplayData?.spots || {})) if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) PARK_CLEAR.push([p.x, p.y, 16]);
  if (gameplayData?.transit) PARK_CLEAR.push([gameplayData.transit.x, gameplayData.transit.y, 45]);
  await listReconstructions(); // before chunks: buildings with a RealityScan model skip their fallback
  loadReconstructions(scene, {low: LOW}).catch(e => console.warn('RealityScan models unavailable', e));

  // The airport and flying: optional too. Made before the open world, so E gets in a plane when you stand beside one.
  if (!REVIEW && !sibleyTour && !driveDemo) try {
    const data = await airportRequest;
    FLIGHT = createFlight({scene, camera, me, cam, hero, low: LOW, toast, data, viewDistance:streetViewDistance, wantFar: true, grass: GROUND_PLAIN.color, chunks, colliderHit, walkGroundAt, groundAt, loaded, waterAt: (x, y) => Water.waterAt(x, y),
      hard: (x, y) => groundSurfaceAt(x, y, true) === 'vehicle', contains: (x, y) => !regionMap || regionMap.contains(x, y), flightContains: (x,y) => !regionMap||regionMap.containsFlight(x,y), input: () => input, hurt: (n, why) => OW?.hurt?.(n, why), driving: () => !!OW?.driving || !!OW?.carAction,
      busy: () => me.onTrain || !!OW?.coasting || controlsLocked() || inspector.open || !!SHELL?.paused || !!gps.opened || !!OW?.story?.phoneOpen || !!OW?.wheelOpen, playing: () => !!SHELL?.playing || HOLD, season: () => WEATHER?.season, pixels: () => canvas.height,
      world: () => ({hour: CLOCK?.hour ?? SAVE?.hour ?? 19, rain: WEATHER?.kind === 'rain'}), anim: dt => heroAnim.update(dt, {speed: 0, heading: me.heading, grounded: false, vz: -3}),
      horizon: v => { underlay.visible = !v; },
      range(d) { sky.scale.setScalar((d + 200) / (streetViewDistance + 200)); underlay.scale.setScalar((d + 150) / (streetViewDistance + 150)); if (WEATHER) { WEATHER.api.viewDistance = d; WEATHER.apply(); } else { scene.fog.near = d * .45; scene.fog.far = d; } }});
  } catch (e) { console.warn('Flying unavailable', e); }
  // Open-world layer: optional; the walking game runs without it if its data cannot load.
  try {
    const data = gameplayData;
    if (data && qs.get('openworld') !== '0') OW = createOpenWorld({scene, rail, camera, renderer, physics, physicsDrive:new RapierDriveAdapter(physics,preparePhysics), me, cam, keys, input, colliderHit, characterSolid, vehicleHullHit, walkGroundAt, vehicleGroundAt, groundAt, loaded, Water, hero, gps, toast, shake: a => rig.shake(a), cinematic: () => { rig.cinematic = !rig.cinematic; toast(rig.cinematic ? 'Cinematic camera' : 'Chase camera'); },
      saveNow:writeSave, storyInterior, gregNear:()=>gregDoorNear(me.x,me.y), gregEntry:()=>gregDoorNear(me.x,me.y)&&storyInterior.enter({layout:STORY_INTERIORS.greg},{x:me.x,y:me.y,z:me.z,heading:me.heading}), wardrobeReady:()=>actorWardrobeSettled, stream: () => stream, serviceFixtures:(x,y,r)=>[...chunks.values()].flatMap(c=>c.group?.userData?.surveyObjects||[]).filter(f=>['mailbox_home','post_box','bin'].includes(f.k)&&Math.hypot(f.x-x,f.y-y)<r).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,48), sidewalkAt:(x,y)=>groundSurfaceAt(x,y,true), audioSurfaceAt:(x,y,z)=>surfaceAt(x,y,z), data, demoCar:driveDemo, low: LOW, firstPerson: () => rig.first, review:!!REVIEW, reviewFlying:()=>reviewControls?.flying, storage:reviewStorage, storyPreview, busy: () => me.onTrain||controlsLocked()||!!impactBody||inspector.open||!!SHELL?.paused||!!FLIGHT?.active, playing:()=>!!SHELL?.playing&&!SHELL?.paused&&!controlsLocked(), failureActive:()=>failure.active, failure:(kind,reset)=>kind==='flatlined'?failure.TriggerFlatlined(reset):failure.TriggerCuffed(reset), storyTransit,storyStart:site=>{if(!site?.walk)return false;return respawnAt({x:site.walk[0],y:site.walk[1],name:site.label},['DAY ONE','Morning Shift & Commercial Freight'],()=>{storyInterior.requestWake();OW?.story?.route();writeSave();},{strict:true});}, storyTime:(day,hour)=>{if(CLOCK&&Number.isFinite(hour)){CLOCK.hour=hour;CLOCK.day=Math.max(CLOCK.day,day-1);WEATHER?.setSky(skyAt(hour));skyT=2;}}, storyWeather:winter=>{if(WEATHER&&SHELL){const settings=SHELL.settings;WEATHER.set(winter?{...settings,season:'winter',weather:'snow'}:settings);}}, anim: () => heroAnim, respawn, respawnAt, knock:physicalKnock,
      world: () => ({day: CLOCK?.day ?? 0, hour: CLOCK?.hour ?? 19, rain: WEATHER?.kind === 'rain', weather: WEATHER?.kind, season: WEATHER?.season, night: NIGHT.value, density: density(CLOCK?.hour ?? 19)})});
  } catch (e) { console.warn('Open-world layer unavailable', e); }
  try {
    WEATHER = new Weather({scene, camera, renderer, sun, sunDir: SUN_DIR, probe, air, sky: sky.material, fog: scene.fog, haze: HAZE, fx: FX, crown: CROWN, road: ROAD, walk: WALK, low: LOW, viewDistance, blocked:()=>!!(scene.userData.under||storyInterior?.active||subway?.active||FLIGHT?.active),
      snowy: [[GRASS, .95], [PARK, .95], [GROUND_PLAIN, .9], [PLAZA, .7], [ROOF_PLAIN, .95], [WALK, .55], [ROAD, .3]],
      onChange: k => toast('Weather: ' + WEATHER.label)});
    for(const [kind,mats] of Object.entries({
      asphalt:[ROAD],stone:[WALK,PLAZA,LOBBY_FLOOR],kerb:[CURB],paint:[CENTER_LINE,EDGE_LINE,BIKE_LANE],
      grass:[PARK,GRASS,GROUND_PLAIN],leaf:[CROWN]
    })) for(const m of mats) coat(m,kind,LOW);
    setupPost();
    const birdFrustum=new THREE.Frustum(),birdProjection=new THREE.Matrix4(),birdProbe=new THREE.Sphere(new THREE.Vector3(),.7);
    LIFE = new Life({scene, groundAt, player: () => me, low: LOW, anchor: {x: spawnPoint[0], y: spawnPoint[1]}, commotion: [],
      hour:()=>CLOCK?.hour??12,birdGroundAt:walkGroundAt,surface:(x,y)=>groundSurfaceAt(x,y,true),
      parks:()=>{const found=new Map();for(const c of stream.cache.values())for(const f of c.features)if(f.tags?.leisure==='park')found.set(f.id,f);birdProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);birdFrustum.setFromProjectionMatrix(birdProjection);return [...found.values()];},
      hidden:(x,y)=>{birdProbe.center.set(x,groundAt(x,y)+.3,-y);return !birdFrustum.intersectsSphere(birdProbe);},
      safe:(x,y)=>loaded(x,y)&&!colliderHit(x,y,groundAt(x,y)+.3)&&!Water.waterAt(x,y)});
  } catch (e) { console.warn('Weather/life unavailable', e); }
  RADIO = new Radio();

  if(!SHELL)initShell();else if(selectedMode)OW?.story?.enable(selectedMode==='story');
  CLOCK = new GameClock(SAVE?.hour ?? START_HOUR[SHELL.settings.time] ?? START_HOUR.dusk, {running: SHELL.settings.clock !== 'frozen'});
  applySettings(SHELL.settings);
  resize();
  requestAnimationFrame(loop);

}
// No LiDAR/photo detail yet: offer a one-click download here instead of a hint in a corner.
// Without the free CC0 packs (characters, cars, street props) the game falls back to the old blocky Connor.
// Offer the download in game: the Studio button for it sits in an advanced card that is easy to miss.
// Still not playable after 30 s: say what the map loader is stuck on, so it can be reported.
let reportT = 0;
function loadReport() {
  if (performance.now() - reportT < 1000) return; reportT = performance.now();
  let box = document.getElementById('loadReport');
  if (!box) { box = document.createElement('div'); box.id = 'loadReport'; box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483000;max-width:640px;background:#2a1a1af0;border:1px solid #7a4a4a;border-radius:8px;padding:10px 14px;font:13px/1.45 system-ui,sans-serif;color:#f3e6e6'; document.body.appendChild(box); }
  const built = [...chunks.values()].filter(c => c.group).length, roads = [...stream.cache.values()].reduce((n, c) => n + c.features.filter(f => f.kind === 'road').length, 0);
  box.textContent = `Map still loading. Wanted ${stream.target?.size ?? '?'} blocks around (${Math.round(spawnPoint[0])}, ${Math.round(spawnPoint[1])}); downloaded ${stream.cache.size}, built ${built}, roads ${roads}, failed ${stream.errors}` +
    `${stream.lastError ? ' (last: ' + stream.lastError + ')' : ''}. World ${world?.id || 'none'}. Please send a screenshot of this box.`;
}
function offerAssets() {
  if (window.ROC?.web || qs.get('start') === '0' || document.getElementById('assetHint')) return;
  const box = document.createElement('div'); box.id = 'assetHint';
  box.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483000;max-width:560px;background:#182127f0;border:1px solid #40535e;border-radius:10px;padding:12px 16px;font:14px/1.45 system-ui,sans-serif;color:#e8eef0';
  box.innerHTML = '<b style="color:#d1ed87">New Connor, cars and street props not downloaded yet.</b> You are seeing the old blocky character. ' +
    'They are free CC0 packs (Quaternius, Kenney, Poly Haven), saved on this computer once.<div id="ahProgress" style="margin:6px 0;opacity:.85"></div>' +
    '<button id="ahGo" style="font:inherit;font-weight:700;padding:6px 12px;border:0;border-radius:6px;background:#b3db7a;color:#17221a;cursor:pointer">Download now</button> ' +
    '<button id="ahSkip" style="font:inherit;padding:6px 12px;border:0;border-radius:6px;background:#33424b;color:#e8eef0;cursor:pointer">Not now</button> ' +
    '<button id="ahRestart" hidden style="font:inherit;padding:6px 12px;border:0;border-radius:6px;background:#d9a441;color:#1d1608;cursor:pointer">Restart download</button>';
  document.body.appendChild(box);
  $('ahSkip').onclick = () => box.remove();
  // A download job runs in its own process and keeps the code it started with (it survives Studio
  // restarts and updates). Restart = cancel it, wait until it stops, start a fresh one with current code.
  $('ahRestart').onclick = async () => {
    $('ahRestart').disabled = true; $('ahProgress').textContent = 'Stopping the old download (finished files are kept)…';
    await fetch('/api/snapshot/control', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"action":"cancel"}'}).catch(() => {});
    for (let i = 0; i < 60; i++) {
      const j = (await fetch('/api/job').then(r => r.json()).catch(() => ({}))).job || {};
      if (!['starting', 'running', 'paused', 'waiting to retry'].includes(j.state)) break;
      await new Promise(r => setTimeout(r, 1000));
    }
    $('ahRestart').disabled = false; $('ahRestart').hidden = true; $('ahGo').disabled = false; $('ahGo').click();
  };
  $('ahGo').onclick = async () => {
    $('ahGo').disabled = true;
    try {
      const r = await fetch('/api/snapshot/materials', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
      if (!r.ok && r.status !== 409) throw Error((await r.json().catch(() => ({}))).error || 'Could not start the download');
    } catch (e) { $('ahProgress').textContent = e.message; $('ahGo').disabled = false; return; }
    const poll = async () => {
      try {
        const j = (await fetch('/api/job').then(r => r.json())).job || {};
        const props = await fetch('/api/props').then(r => r.json()).catch(() => ({}));
        if (props.people) { $('ahProgress').textContent = 'Characters ready. Reloading (the rest keeps downloading in the background)…'; setTimeout(() => location.reload(), 800); return; }
        if (j.kind === 'materials' && j.state === 'complete') { $('ahProgress').textContent = 'Done. Reloading with the new Connor…'; setTimeout(() => location.reload(), 800); return; }
        if (j.state === 'failed') { $('ahProgress').textContent = 'Stopped: ' + (j.error || 'unknown error') + ' ' + (j.hint || ''); $('ahGo').disabled = false; return; }
        if ((j.retries || 0) >= 3 && j.kind === 'materials') $('ahRestart').hidden = false;
        const file = j.url ? decodeURIComponent(String(j.url).split('/').pop()).slice(0, 60) : '';
        $('ahProgress').textContent = (j.phase || 'Starting') + (j.percent != null ? ' · ' + Number(j.percent).toFixed(0) + '%' : '') + (file ? ' · ' + file : '') +
          (j.retries ? ` · retries ${j.retries}` : '') + (j.error ? ` · ${j.error}` : '') + (j.hint ? ` (${j.hint})` : '') + (j.kind && j.kind !== 'materials' ? ' (waiting for another world job)' : '');
      } catch {}
      setTimeout(poll, 1500);
    };
    poll();
  };
}
// Measured street relief (world_relief.py): offered once the LiDAR detail exists; ~4 MB per chunk from the County.
function offerRelief() {
  if (document.getElementById('reliefHint')) return;
  const box = document.createElement('div'); box.id = 'reliefHint';
  box.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;max-width:580px;background:#182127f0;border:1px solid #40535e;border-radius:10px;padding:12px 16px;font:14px/1.45 system-ui,sans-serif;color:#e8eef0';
  box.innerHTML = '<b style="color:#d1ed87">Real street imperfections are not downloaded yet.</b> Monroe County\'s 2017 LiDAR survey measured the dips, ' +
    'gutters and road crowns of downtown pavement; puddles then form only where the real street holds water. About 350 MB is fetched once ' +
    '(a few minutes); 5 MB is kept.<div id="rhProgress" style="margin:6px 0;opacity:.85"></div>' +
    '<button id="rhGo" style="font:inherit;font-weight:700;padding:6px 12px;border:0;border-radius:6px;background:#b3db7a;color:#17221a;cursor:pointer">Measure now</button> ' +
    '<button id="rhSkip" style="font:inherit;padding:6px 12px;border:0;border-radius:6px;background:#33424b;color:#e8eef0;cursor:pointer">Not now</button>';
  document.body.appendChild(box);
  $('rhSkip').onclick = () => { localStorage.setItem('roc.skipRelief', '1'); box.remove(); };
  $('rhGo').onclick = async () => {
    $('rhGo').disabled = true;
    try {
      const r = await fetch('/api/snapshot/relief', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
      if (!r.ok && r.status !== 409) throw Error((await r.json().catch(() => ({}))).error || 'Could not start');
    } catch (e) { $('rhProgress').textContent = e.message; $('rhGo').disabled = false; return; }
    const poll = async () => {
      const j = (await fetch('/api/job').then(r => r.json()).catch(() => ({}))).job || {};
      if (j.kind === 'relief' && j.state === 'complete') { $('rhProgress').textContent = 'Done. Reloading…'; setTimeout(() => location.reload(), 800); return; }
      if (j.state === 'failed') { $('rhProgress').textContent = 'Stopped: ' + (j.error || 'unknown error') + ' ' + (j.hint || ''); $('rhGo').disabled = false; return; }
      $('rhProgress').textContent = (j.phase || 'Starting') + (j.percent != null ? ' · ' + Number(j.percent).toFixed(0) + '%' : '') + (j.kind && j.kind !== 'relief' ? ' (waiting for another world job)' : '');
      setTimeout(poll, 1500);
    };
    poll();
  };
}
function offerDefects() {
  if (document.getElementById('defectsHint')) return;
  const box = document.createElement('div'); box.id = 'defectsHint';
  box.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;max-width:600px;background:#182127f0;border:1px solid #40535e;border-radius:10px;padding:12px 16px;font:14px/1.45 system-ui,sans-serif;color:#e8eef0';
  const token = defectsInfo?.token;
  box.innerHTML = '<b style="color:#d1ed87">Cracks from real street photos are not found yet.</b> ROC Studio can look through Mapillary\'s street photos ' +
    'of downtown (CC BY-SA) and draw only the cracks and slab joints that photos from two separate drives agree on. It downloads ' +
    'each photo once, uses it and deletes it (a few GB over several hours; under 10 MB is kept).' +
    (token ? '' : ' <b>Save your Mapillary token first</b> in ROC Studio → Settings → Mapillary.') +
    '<div id="dhProgress" style="margin:6px 0;opacity:.85"></div>' +
    (token ? '<button id="dhGo" style="font:inherit;font-weight:700;padding:6px 12px;border:0;border-radius:6px;background:#b3db7a;color:#17221a;cursor:pointer">Find cracks now</button> ' : '') +
    '<button id="dhSkip" style="font:inherit;padding:6px 12px;border:0;border-radius:6px;background:#33424b;color:#e8eef0;cursor:pointer">Not now</button>';
  document.body.appendChild(box);
  $('dhSkip').onclick = () => { localStorage.setItem('roc.skipDefects', '1'); box.remove(); };
  if (!token) return;
  $('dhGo').onclick = async () => {
    $('dhGo').disabled = true;
    try {
      const r = await fetch('/api/snapshot/defects', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
      if (!r.ok && r.status !== 409) throw Error((await r.json().catch(() => ({}))).error || 'Could not start');
    } catch (e) { $('dhProgress').textContent = e.message; $('dhGo').disabled = false; return; }
    const poll = async () => {
      const j = (await fetch('/api/job').then(r => r.json()).catch(() => ({}))).job || {};
      if (j.kind === 'defects' && j.state === 'complete') { $('dhProgress').textContent = 'Done. Reloading…'; setTimeout(() => location.reload(), 800); return; }
      if (j.state === 'failed') { $('dhProgress').textContent = 'Stopped: ' + (j.error || 'unknown error') + ' ' + (j.hint || ''); $('dhGo').disabled = false; return; }
      $('dhProgress').textContent = (j.phase || 'Starting') + (j.percent != null ? ' · ' + Number(j.percent).toFixed(0) + '%' : '') +
        (j.kind && j.kind !== 'defects' ? ' (waiting for another world job)' : ' · you can keep playing; it runs in the background');
      setTimeout(poll, 3000);
    };
    poll();
  };
}
function offerDetail(target) {
  const box = $('detailHint'); box.hidden = false;
  if (target) {
    // A smaller area is already downloaded (e.g. the city centre): offer the bigger one, keeping what is there.
    box.querySelector('h2').textContent = `New: the detailed map now reaches ${target.label.replace(/^Rochester to /, '')}`;
    box.querySelector('p').textContent = `Your map has LiDAR terrain, building heights and aerial photos for ${detail.label || 'the city centre'}. ` +
      `Download the rest of “${target.label}”: East Avenue, East Rochester and Fairport Road out to the Village of Fairport. What you already have is kept.`;
    box.querySelector('p.muted').textContent = 'Roughly 400–600 MB more · 20–60 minutes depending on your connection · you can keep playing the city meanwhile; it resumes if interrupted.';
    $('dhSkip').textContent = 'Not now';
  }
  $('dhSkip').onclick = () => { box.hidden = true; if (target) localStorage.setItem('roc.skipArea.' + target.area, '1'); };
  $('dhDownload').onclick = async () => {
    $('dhDownload').disabled = true;
    try {
      const r = await fetch('/api/snapshot/detail', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
      if (!r.ok && r.status !== 409) throw Error((await r.json().catch(() => ({}))).error || 'Could not start the download');
    } catch (e) { $('dhProgress').textContent = e.message; $('dhDownload').disabled = false; return; }
    // Extending a map that already plays: shrink the card to a corner so the game stays usable.
    if (target) Object.assign(box.style, {inset: 'auto 12px 12px auto', background: 'none', pointerEvents: 'none', maxWidth: '420px', fontSize: '13px'});
    const poll = async () => {
      try {
        const j = (await fetch('/api/job').then(r => r.json())).job || {};
        if (j.kind === 'detail' && j.state === 'complete') { $('dhProgress').textContent = target ? 'Done — reloading with the bigger map…' : 'Done — loading the real downtown…'; setTimeout(() => location.reload(), 800); return; }
        if (j.state === 'failed') { $('dhProgress').textContent = 'Stopped: ' + (j.error || 'unknown error') + ' ' + (j.hint || ''); $('dhDownload').disabled = false; return; }
        const step = j.steps && j.step != null ? `Step ${j.step + 1} of ${j.steps.length}: ${j.steps[j.step]}` : (j.phase || 'Starting');
        $('dhProgress').textContent = `${step}${j.percent != null ? ' · ' + Number(j.percent).toFixed(0) + '%' : ''}${j.kind && j.kind !== 'detail' ? ' (waiting for another world job to finish)' : ''}`;
      } catch (e) { /* keep polling */ }
      setTimeout(poll, 1500);
    };
    poll();
  };
}
// ---------------------------------------------------------------------------
// Props (I ♥ ROC sign) and the building inspector (I): pick a building, give it a
// hand-matched look with the number keys, then copy the list to commit it.

function signTexture() {
  // Royal-blue block letters with a red heart and the white city flower in the O, standing on the plinth.
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d'), blue = '#2253c9', font = '900 240px "Arial Black", Arial, sans-serif';
  g.font = font; g.textBaseline = 'alphabetic';
  const w = ch => g.measureText(ch).width, heart = 200, gap = 14;
  const total = w('I') + gap + heart + gap + w('R') + w('O') + w('C');
  const k = Math.min(1, 1016 / total); g.setTransform(k, 0, 0, 1, 4, 0);
  let x = 0; const base = 252;
  g.fillStyle = blue; g.fillText('I', x, base); x += w('I') + gap;
  g.fillStyle = '#d3202e'; g.beginPath();                                   // heart
  const hx = x + heart / 2, top = base - 150; g.moveTo(hx, base - 8);
  g.bezierCurveTo(x - 30, top + 40, x + 20, top - 70, hx, top + 10);
  g.bezierCurveTo(x + heart - 20, top - 70, x + heart + 30, top + 40, hx, base - 8); g.fill();
  x += heart + gap;
  g.fillStyle = blue; g.fillText('R', x, base); x += w('R');
  const ox = x + w('O') / 2; g.fillText('O', x, base); x += w('O');
  g.fillText('C', x, base);
  const cy = base - 88;                                                    // white ring + city flower in the O
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.arc(ox, cy, 58, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g.beginPath(); g.ellipse(ox + Math.cos(a) * 27, cy + Math.sin(a) * 27, 20, 12, a, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = blue; g.beginPath(); g.arc(ox, cy, 13, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ox, cy, 6, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy; return t;
}
let SIGN_MAT = null, SIGN_SIDE = null;
const PLINTH = new THREE.MeshStandardMaterial({color: 0xcfcbc2, roughness: .9});
function makeSign() {
  SIGN_MAT ||= new THREE.MeshStandardMaterial({map: signTexture(), alphaTest: .5, side: THREE.DoubleSide, roughness: .45});
  SIGN_SIDE ||= new THREE.MeshStandardMaterial({map: SIGN_MAT.map, color: 0x9aa6c8, alphaTest: .5, side: THREE.DoubleSide, roughness: .45});
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11, .9, 1.4), PLINTH); plinth.position.y = .45; g.add(plinth);
  for (let k = 0; k < 9; k++) { // stacked cards give the letters some thickness; the outer two carry the bright faces
    const letters = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.6), k === 0 || k === 8 ? SIGN_MAT : SIGN_SIDE);
    letters.position.set(0, .9 + 1.3, -.2 + k * .05); g.add(letters);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// Street-name blade (white on blue, as on Rochester corners) with an optional ONE WAY plate below.
const POLE_METAL = new THREE.MeshStandardMaterial({color: 0x8d9094, roughness: .5, metalness: .6});
const PLATE_BACK = new THREE.MeshStandardMaterial({color: 0xa9adb1, roughness: .5, metalness: .5});
const signPoleGeo = new THREE.CylinderGeometry(.04, .04, 3.3, 8); signPoleGeo.translate(0, 1.65, 0);
const signMats = new Map();
function plateMaterial(kind, text) {
  const key = kind + ':' + text;
  if (signMats.has(key)) return signMats.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (kind === 'name') {
    c.width = 1024; c.height = 160;
    g.fillStyle = '#1b4e9b'; g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 140);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 96; do { g.font = `600 ${size}px Arial, sans-serif`; size -= 4; } while (g.measureText(text).width > 960 && size > 30);
    g.fillText(text, 512, 84);
  } else { // ONE WAY with an arrow pointing to the plate's right (+x)
    c.width = 512; c.height = 170;
    g.fillStyle = '#111111'; g.fillRect(0, 0, 512, 170);
    g.fillStyle = '#ffffff'; g.fillRect(12, 30, 420, 110);
    g.beginPath(); g.moveTo(420, 8); g.lineTo(504, 85); g.lineTo(420, 162); g.closePath(); g.fill();
    g.fillStyle = '#111111'; g.font = '800 78px Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('ONE WAY', 36, 88);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anisotropy;
  const m = new THREE.MeshStandardMaterial({map: t, roughness: .45, metalness: .1});
  signMats.set(key, m); return m;
}
function makeStreetSign(p) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(signPoleGeo, POLE_METAL); g.add(pole);
  const plate = (mat, w, h, y, back = mat) => {
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); front.position.set(0, y, .055); g.add(front);
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(w, h), back); rear.position.set(0, y, -.055); rear.rotation.y = Math.PI; g.add(rear);
  };
  plate(plateMaterial('name', p.name), 1.6, .25, 3.1);           // double-sided blade
  if (p.oneway) plate(plateMaterial('oneway', 'ONE WAY'), .9, .3, 2.75, PLATE_BACK);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
const propsGroup = new THREE.Group(); scene.add(propsGroup);
// The plaza is rebuilt when streamed chunks change. Keep a single mast
// and its batched bulbs across those updates.
const plazaPoles = new WeakMap(), placedProps = new Map();
function makeLibertyPole(p) {
  if (!plazaPoles.has(p)) plazaPoles.set(p,plazaMast(p,LOW));
  return plazaPoles.get(p);
}
function discardPlacedProp(p,o){
  propsGroup.remove(o);placedProps.delete(p);
  if(!o.userData.plazaMast)o.traverse(m=>{if(m.geometry!==signPoleGeo)m.geometry?.dispose();});
}
function prunePlacedProps(){
  for(const [p,o] of placedProps)if(p.kind!=='i_love_roc'&&!loaded(p.x,p.y))discardPlacedProp(p,o);
}
function placeProps() {
  // Only create/destroy authored props when their eligibility changes.
  // Re-ground retained objects as the newest terrain arrives, preserving the
  // same positions and appearance without re-uploading their geometry.
  const desired = new Set();
  for (const p of [...PROPS, ...localLooks.props]) {
    if (p.kind !== 'i_love_roc' && !(loaded(p.x,p.y) &&
      (p.kind === 'liberty_pole' || p.kind === 'street_sign' && p.name))) continue;
    desired.add(p);
    let o=placedProps.get(p);
    if(!o){
      o=p.kind==='i_love_roc'?makeSign():p.kind==='liberty_pole'?makeLibertyPole(p):makeStreetSign(p);
      if(p.kind==='liberty_pole')o.userData.plazaMast=true;
      placedProps.set(p,o);propsGroup.add(o);coatScene(o,LOW,true);
    }
    o.position.set(p.x,p.kind==='street_sign'?walkGroundAt(p.x,p.y):groundAt(p.x,p.y),-p.y);
    if(p.kind!=='liberty_pole')o.rotation.y=p.heading||0;
  }
  for(const [p,o] of placedProps) if(!desired.has(p)){
    discardPlacedProp(p,o);
  }
  placeCrowns();
  placeKits();
  renderer.shadowMap.needsUpdate = true;
}
// Landmark rooftops (landmarks3d.js) on the highest part of each listed building once its chunk is built.
const crownGroup = new THREE.Group(); scene.add(crownGroup); const crownBuilt = new Map(); // key -> group
// Landmark kit buildings (kit3d.js), built once each the first time a chunk lists them.
const kitPending = new Set();
function placeKits() {
  for (const key of kitPending) {
    const mass = MASSING[key];
    if (!KIT.built.has(key) && mass) buildKit(scene, key, mass, (x, y) => walkGroundAt(x, y, mass.base + 1.5));
  }
  kitPending.clear();
}
// One model per mapped landmark, even when several chunks share its footprint.
const civicModels = new Map();
function placeCrowns() {
  const active = new Set();
  for(const chunk of chunks.values()) for(const b of chunk.colliders || []) if(b.civic) active.add(b.civic);
  for(const [id,model] of civicModels) model.visible=active.has(id);
  photorealActive(active); // one model may stand on several outlines

  // Per landmark: the largest tier within 6 m of its highest roof, so a small penthouse never takes the crown.
  const tiers = new Map(), best = new Map();
  for (const c of chunks.values()) for (const b of c.colliders || []) {
    const key = b.f && lookKey(b.f); if (!key || !CROWNS[key] || (LOW && CROWNS[key] !== 'savingsBank') || !b.rings?.[0]) continue;
    if (KIT.built.get(key)) continue; // the kit model carries its own crown
    if (photoreal(key)) continue; // so does a building made from photographs
    (tiers.get(key) || tiers.set(key, []).get(key)).push(b);
  }
  const area = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  for (const [key, list] of tiers) {
    const hi = Math.max(...list.map(b => b.top)), pick = list.filter(b => b.top > hi - 6).sort((a, b) => area(b.rings[0]) - area(a.rings[0]))[0];
    best.set(key, {top: pick.top, ring: pick.rings[0]});
  }
  for (const [key, g] of crownBuilt) if (!best.has(key)) { crownGroup.remove(g); crownBuilt.delete(key); }
  for (const [key, b] of best) {
    const sig = b.top.toFixed(2) + ':' + b.ring?.length; if (crownBuilt.get(key)?.userData.sig === sig) continue;
    if (crownBuilt.has(key)) crownGroup.remove(crownBuilt.get(key));
    const g = makeCrown(CROWNS[key], b.ring, b.top); if (!g) continue;
    g.userData.sig = sig; crownGroup.add(g); crownBuilt.set(key, g);
  }
}

// What this building is: a small button when you stand at a wall, a card with its use and tenants when you press it (or B).
const placeUI = {near: null, open: false, at: 0};
function placeAround() {
  let best = null; for (const c of chunks.values()) for (const b of c.colliders || []) { if (b.parked || !b.f || !b.rings?.[0]) continue; const [w, s, e, n] = b.box; if (me.x < w-9 || me.x > e+9 || me.y < s-9 || me.y > n+9) continue; const d = ringDistance(me.x, me.y, b.rings[0]); if (d < 9 && (!best || d < best.d)) best = {d, b}; }
  if (!best) return null; const f = best.b.f, photo = photoreal(lookKey(f)), ids = photo ? new Set([photo.meta.id, ...photo.meta.also]) : new Set([lookKey(f)]), rs = [], near = new Map(); for (const c of chunks.values()) for (const b of c.colliders || []) if (b.f && b.rings?.[0] && ids.has(photo ? b.civic || lookKey(b.f) : lookKey(b.f))) rs.push(b.rings[0]);
  for (const c of chunks.values()) for (const q of c.data?.features || []) if (isBusiness(q) && (rs.some(r => inside(q.points[0][0], q.points[0][1], r)) || sameAddress(f.tags, q.tags))) near.set(q.id, q);
  return {key: photo?.meta.id || lookKey(f), ...describe(f, photo ? {name: photo.meta.name, ...photo.meta.place} : null, [...near.values()])};
}
function drawPlace() {
  let pill = $('place'), card = $('placeCard'); const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  if (!pill) { pill = document.createElement('button'); pill.id = 'place'; pill.className = 'panel'; pill.onclick = () => { placeUI.open = !placeUI.open; drawPlace(); pill.blur(); }; card = document.createElement('div'); card.id = 'placeCard'; card.className = 'panel'; card.setAttribute('role', 'dialog'); card.onclick = e => { if (e.target.closest('button')) { placeUI.open = false; drawPlace(); } }; document.body.append(pill, card);
    const st = document.createElement('style'); st.textContent = '#place{left:50%;bottom:34px;transform:translateX(-50%);z-index:5;color:#eef2f3;font:600 13px system-ui,sans-serif;max-width:46vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;padding:8px 14px}#placeCard{left:50%;bottom:80px;transform:translateX(-50%);z-index:6;width:min(420px,calc(100vw - 24px));max-height:min(60vh,460px);overflow:auto;font-size:14px;line-height:1.45}#placeCard h3{margin:0 30px 2px 0;font-size:17px;color:#d1ed87}#placeCard p{margin:4px 0}#placeCard ul{margin:8px 0;padding:0;list-style:none}#placeCard li{padding:5px 0;border-top:1px solid #ffffff1f}#placeCard small{color:#a9b6bd}#placeCard button{position:absolute;right:8px;top:8px;width:34px;height:34px;border:0;background:none;color:#fff;font-size:20px}@media (pointer:coarse),(max-width:600px){#place{left:12px;bottom:auto;top:66px;transform:none;max-width:calc(100vw - 190px)}#placeCard{bottom:auto;top:112px}}#place[hidden],#placeCard[hidden]{display:none}'; document.head.append(st); }
  const p = placeUI.near; pill.hidden = !p; card.hidden = !p || !placeUI.open; if (!p) return; pill.textContent = `ⓘ ${p.name}`;
  if (placeUI.open) card.innerHTML = `<button aria-label="Close">×</button><h3>${esc(p.name)}</h3><p><small style="color:${BASIS[p.basis || ''][1]}">● ${BASIS[p.basis || ''][0]}</small></p><p>${esc(p.use)}</p>${p.address || p.built ? `<p><small>${esc([p.address, p.built && 'built '+p.built].filter(Boolean).join(' · '))}</small></p>` : ''}${p.about ? `<p>${esc(p.about)}</p>` : ''}${p.tenants.length ? `<ul>${p.tenants.map(t => `<li><b>${esc(t.name)}</b>${t.status && t.status !== 'open' ? ` <small>(${esc(t.status)})</small>` : ''}<br><small>${esc([t.kind, t.where].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>` : ''}<p><small>${esc(p.evidence)}${p.checked ? ' Checked '+esc(p.checked)+'.' : ''}</small></p>`;
}
function tickPlace(now) {
  if (now-placeUI.at < 400 || !me.ready) return; placeUI.at = now; const p = placeAround(); if (p?.key === placeUI.near?.key && p?.tenants.length === placeUI.near?.tenants.length) return; if (p?.key !== placeUI.near?.key) placeUI.open = false; placeUI.near = p; drawPlace();
}
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'b' && !e.repeat && placeUI.near && !/INPUT|TEXTAREA/.test(e.target?.tagName || '')) { placeUI.open = !placeUI.open; drawPlace(); } });
const inspector = {open: false, target: null};
function pickBuilding() {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const L = Math.hypot(dir.x, dir.z) || 1, ux = dir.x / L, uy = -dir.z / L;
  const all = [...chunks.values()].flatMap(c => c.colliders || []);
  for (let t = 1; t < 260; t += .75) {
    const x = me.x + ux * t, y = me.y + uy * t;
    for (const b of all) {
      const [a, bb, cc, d] = b.box;
      if (b.parked || !b.f || !b.rings?.[0] || x < a || x > cc || y < bb || y > d) continue;
      if (insideRing(x, y, b.rings[0])) return {f: b.f, distance: t, height: b.top - b.base};
    }
  }
  return null;
}
function inspectorText() {
  const lines = Object.entries(localLooks.buildings).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`);
  const props = localLooks.props.map(p => `  ${JSON.stringify(p)},`);
  return `BUILDINGS:\n${lines.join('\n') || '  (none yet)'}\nPROPS:\n${props.join('\n') || '  (none yet)'}`;
}
function drawInspector(note = '') {
  let box = $('inspect');
  if (!box) {
    box = document.createElement('div'); box.id = 'inspect'; box.className = 'panel';
    box.style.cssText = 'position:fixed;right:12px;bottom:12px;max-width:430px;font-size:13px;line-height:1.5;z-index:5';
    document.body.append(box);
  }
  box.hidden = !inspector.open; if (!inspector.open) return;
  const t = inspector.target, f = t?.f, key = f ? lookKey(f) : '', look = f ? lookFor(f) : null;
  const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  box.innerHTML = `<b>Building inspector</b> <small>(I to close)</small><br>` +
    (f ? `<b>${esc(f.name || f.tags?.name || 'Unnamed building')}</b><br><code>${esc(key)}</code> · ${window.ROCUnits.length(t.height)} tall · ${window.ROCUnits.distance(t.distance)} away<br>` +
      `Look · <b>${esc(look ? LOOKS[look].label : 'automatic estimate')}</b><br>` +
      finishEvidence(f).map(line => esc(line) + '<br>').join('')
      : 'No building in view. Face one and press <kbd>I</kbd> again.<br>') +
    PICKABLE.map((k, i) => `<kbd>${i + 1}</kbd> ${esc(LOOKS[k].label)}`).join('<br>') +
    `<br><kbd>0</kbd> automatic · <kbd>L</kbd> place I ♥ ROC sign here · <kbd>Del</kbd> remove my signs · <kbd>C</kbd> copy list<br>` +
    `<small>Player at GIS x ${me.x.toFixed(1)}, y ${me.y.toFixed(1)} (metres, for asset editing). Generic facades use representative photo-derived material detail and estimated geometry; they are not individually surveyed.</small>` +
    (note ? `<br><b>${esc(note)}</b>` : '') +
    `<textarea readonly style="width:100%;height:80px;margin-top:6px;font-size:11px">${esc(inspectorText())}</textarea>`;
}
function rebuildBuiltChunks() { for (const [id, c] of [...chunks]) if (c.group) disposeChunk(id); }
addEventListener('keydown', e => {
  if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA' || gps.opened || !me.ready) return;
  const k = e.key.toLowerCase();
  if (k === 'i' && !e.repeat) { inspector.open = !inspector.open; if (inspector.open) inspector.target = pickBuilding(); drawInspector(); return; }
  if (!inspector.open) return;
  const n = Number(k);
  if (/^[0-9]$/.test(k) && n <= PICKABLE.length && inspector.target) {
    localLooks.buildings[lookKey(inspector.target.f)] = n === 0 ? '' : PICKABLE[n - 1];
    saveLocalLooks(); rebuildBuiltChunks(); drawInspector(n === 0 ? 'Back to automatic.' : 'Saved in this browser. Press C and send me the list to make it permanent.');
  } else if (k === 'l' && !e.repeat) {
    localLooks.props.push({kind: 'i_love_roc', x: +(me.x - Math.sin(cam.yaw) * 6).toFixed(2), y: +(me.y + Math.cos(cam.yaw) * 6).toFixed(2), heading: +cam.yaw.toFixed(3)});
    saveLocalLooks(); placeProps(); drawInspector('Sign placed about 20 ft in front of the camera.');
  } else if (k === 'delete' || k === 'backspace') {
    localLooks.props = []; saveLocalLooks(); placeProps(); drawInspector('Your placed signs were removed.');
  } else if (k === 'c' && !e.repeat) {
    navigator.clipboard?.writeText(inspectorText()).then(() => drawInspector('Copied. Paste it to Claude.'), () => drawInspector('Copy blocked: select the text box and copy it.'));
  }
});


// ---------------------------------------------------------------------------
// Browser build (shared world): version label, props/landmarks, interactions (E), search (F or /), Auto/Low (O)

let BUILD = null;
async function loadBuild(snapshotInfo) {
  const status = await fetch('/api/browser-build').then(r => r.ok ? r.json() : null).catch(() => null);
  const wanted = qs.get('build') || status?.latest?.id;
  const label = $('build');
  if (!wanted) { label.textContent = 'Game world build unavailable.'; label.classList.add('stale'); return; }
  const doc = await fetch('/api/browser-build/world?id=' + encodeURIComponent(wanted)).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!doc) { label.textContent = `Browser build ${wanted} is missing. Reload the latest version.`; label.classList.add('stale'); return; }
  BUILD = doc.build;
  const when = new Date(BUILD.built_at), date = isNaN(when) ? BUILD.built_at : when.toLocaleString([], {year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});
  const newer = status?.latest && status.latest.id !== BUILD.id;
  label.textContent = `Build ${BUILD.label} · ${date} · ${doc.area.label}${doc.snapshot !== snapshotInfo.world?.id ? ' · world changed since this build' : ''}${newer ? ` · newer build ${status.latest.label} available` : ''}`;
  label.classList.toggle('stale', !!newer || doc.snapshot !== snapshotInfo.world?.id);
  document.title = `ROC Bottom ${BUILD.label} | ${doc.area.label}`;
  SHARED = new SharedWorld({scene, doc, groundAt, walkGroundAt, roadPatchSampler, loaded, lowQuality: LOW, onToast: toast, storage:reviewStorage});
  SHARED.lampFree = lampFree;
  SHARED.lampFx = lamps => {const sources=streetLightSources(lamps);sharedGroundLightSources.push(...sources);refreshGroundLightTiles(sources);return lampGlow(lamps,{low:LOW});};
  SHARED.scanned = (role, items, group) => !LOW && placeScanned(role, items, group);
}
let toastTimer = 0;
function toast(text, ms = 4200) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms); }
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
function showCard(c) {
  const box = $('card'); if (!c) { box.hidden = true; return; }
  box.innerHTML = `<h3>${esc(c.title)}</h3>${c.lines.map(l => `<p>${esc(l)}</p>`).join('')}${c.vote ? `<p><b>${esc(c.vote)}</b></p>` : ''}` +
    `<small class="muted">${c.choices ? c.choices.map((v, i) => `<kbd>${i + 1}</kbd> ${esc(v)}`).join(' · ') + ' · ' : ''}${c.more ? '<kbd>E</kbd> next · ' : ''}walk away or <kbd>Esc</kbd> to close</small>`;
  box.hidden = false;
}
let sharedTarget = null, targetBeam = null;
function markTarget(r) {
  if(r&&regionMap&&!regionMap.contains(r.x,r.y))r=null;
  sharedTarget = r;
  if (!targetBeam) {
    targetBeam = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 60, 12, 1, true), new THREE.MeshBasicMaterial({color: 0xf2c230, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, fog: false}));
    scene.add(targetBeam);
  }
  targetBeam.visible = !!r;
  if (r) targetBeam.position.set(r.x, groundAt(r.x, r.y) + 30, -r.y);
  $('target').hidden = !r;
}
function gotoTarget(r = sharedTarget) {
  // Teleport to the nearest open, walkable spot next to the target (buildings: the street in front).
  if (!r || !stream) return false;
  if(regionMap&&!regionMap.contains(r.x,r.y)){toast('Outside the ROC Bottom story region.');return false;}
  let best = null;
  for (const c of stream.cache.values()) for (const f of c.features) {
    if (f.kind !== 'road' || ['motorway', 'trunk', 'motorway_link'].includes(f.tags?.highway)||(f.tags?.bridge&&f.tags.bridge!=='no')||(f.tags?.tunnel&&f.tags.tunnel!=='no')||Number(f.tags?.layer)||f.tags?.indoor==='yes') continue;
    for (const [x, y] of f.points) { const d = Math.hypot(x - r.x, y - r.y); if ((!best || d < best.d) && (!regionMap||regionMap.contains(x,y)) && !colliderHit(x, y, walkGroundAt(x, y) + 1)) best = {x, y, d}; }
  }
  const spots = [];
  for (let a = 0; a < 16; a++) for (const rad of [2.5, 4, 6, 9]) spots.push([r.x + Math.cos(a * Math.PI / 8) * rad, r.y + Math.sin(a * Math.PI / 8) * rad]);
  const near = spots.filter(([x, y]) => loaded(x, y) && !colliderHit(x, y, walkGroundAt(x, y) + .1) && !Water.waterAt(x, y))
    .sort((a, b) => Math.hypot(a[0] - r.x, a[1] - r.y) - Math.hypot(b[0] - r.x, b[1] - r.y))[0];
  const spot = near && (r.type !== 'building') ? {x: near[0], y: near[1]} : best;
  if (!spot) { toast('That place is outside the loaded area. Walk closer and try again.'); return false; }
  me.x = spot.x; me.y = spot.y; me.z = walkGroundAt(spot.x, spot.y) + .3; me.vz = 0;
  cam.yaw = Math.atan2(-(r.x - me.x), r.y - me.y); // face the target
  return true;
}
function bearing(dx, dy) { return ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'][((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8]; }
const TOUCH = matchMedia('(pointer:coarse)').matches || qs.has('touch');
function sharedTick(dt, now) {
  const near = SHARED.tick(me, dt, now);
  const prompt = $('prompt');
  if (near && $('search').hidden) { prompt.textContent = `${TOUCH ? 'Use' : 'E'} · ${near.p.label || SHARED.asset(near.p.asset).label || 'Look'}`; prompt.hidden = false; }
  else prompt.hidden = true;
  if (SHARED.card && (!near || near.p.id !== SHARED.card.id)) { SHARED.closeCard(); showCard(null); }
  if (sharedTarget) {
    const dx = sharedTarget.x - me.x, dy = sharedTarget.y - me.y, d = Math.hypot(dx, dy);
    $('target').textContent = `➜ ${sharedTarget.label} · ${window.ROCUnits.distance(d)} ${bearing(dx, dy)}${d > 12 ? ' · T to go there' : ' · here'}`;
  }
}
let searchHits = [], searchIndex = 0;
function openSearch(open) {
  const box = $('search'); box.hidden = !open;
  if (!open) $('searchBox').blur(); // otherwise the hidden input keeps focus and swallows E/T
  if (open) { keys.clear(); if (document.pointerLockElement) document.exitPointerLock?.(); $('searchBox').value = ''; renderSearch(); setTimeout(() => $('searchBox').focus(), 0); }
}
function renderSearch() {
  searchHits = SHARED ? SHARED.search($('searchBox').value, 10) : []; searchIndex = Math.min(searchIndex, Math.max(0, searchHits.length - 1));
  $('searchResults').innerHTML = searchHits.length ? searchHits.map((r, i) => {
    const dx = r.x - me.x, dy = r.y - me.y;
    return `<li role="option" data-i="${i}" aria-selected="${i === searchIndex}">${esc(r.label)} <small>${esc(r.type)} · ${window.ROCUnits.distance(Math.hypot(dx,dy))} ${bearing(dx, dy)}</small></li>`;
  }).join('') : `<li><small>${$('searchBox').value ? 'Nothing found in this build. Try a street number, a name, or a word like oak, lamp, hydrant.' : 'Type an address or a thing.'}</small></li>`;
}
function chooseSearch(i, go = false) {
  const r = searchHits[i]; if (!r) return;
  markTarget(r); openSearch(false); if (go) gotoTarget(r);
  toast(`Marked: ${r.label}${go ? '' : ' — follow the yellow beam, or press T to go there.'}`, 3000);
}
$('searchBox').addEventListener('input', () => { searchIndex = 0; renderSearch(); });
$('searchBox').addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.preventDefault(); openSearch(false); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); searchIndex = Math.max(0, Math.min(searchHits.length - 1, searchIndex + (e.key === 'ArrowDown' ? 1 : -1))); renderSearch(); }
  else if (e.key === 'Enter') { e.preventDefault(); chooseSearch(searchIndex, e.shiftKey); }
  e.stopPropagation();
});
$('searchResults').addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) chooseSearch(Number(li.dataset.i)); });
addEventListener('keydown', e => {
  if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA' || gps.opened || !me.ready || inspector.open) return;
  const k = e.key.toLowerCase();
  if ((k === 'f' || k === '/') && !e.repeat) { e.preventDefault(); openSearch(true); }
  else if (k === 'e' && !e.repeat && SHARED) { const c = SHARED.interact(); showCard(c); }
  else if ((k === '1' || k === '2') && SHARED?.card) { const c = SHARED.vote(Number(k) - 1); if (c) { showCard(c); toast('Vote recorded in this browser. The cousins remain unconvinced.'); } }
  else if (k === 'escape' && SHARED?.card) { SHARED.closeCard(); showCard(null); }
  else if (k === 't' && !e.repeat && sharedTarget) gotoTarget();
  else if (k === 'o' && !e.repeat) {
    const next = LOW ? 'auto' : 'low'; localStorage.setItem(QUALITY_KEY, next);
    const u = new URL(location.href); u.searchParams.set('quality', next); location.replace(u);
  }
});
let gotoDone = false;
function applyGoto() {
  if (REVIEW) return;
  // ?goto=<object id or address words> from ROC Studio search: mark and walk up to it once the world is ready.
  if (gotoDone || !SHARED || !me.ready || !qs.get('goto')) return;
  const want = qs.get('goto'), all = SHARED.doc.search || [];
  const r = all.find(e => e.id === want) || SHARED.search(want.replace(/[._-]/g, ' '), 1)[0];
  gotoDone = true;
  if (r?.type === 'area') { respawnAt({x: r.x, y: r.y, name: r.label}, [r.label, 'Development area: same map as the Liberty Pole. Your saved game and spawn are unchanged.']); return; }
  if (r) { markTarget(r); setTimeout(() => gotoTarget(r), 300); }
}
setInterval(applyGoto, 500);

function setView(v) {
  // v = {x, y, h (eye height m), yaw (0 = north, pi/2 = west), pitch, fov}; null returns to the chase camera.
  viewOverride = v ? {h: 2.5, pitch: 0, ...v} : null;
  camera.fov = v?.fov || 60; camera.updateProjectionMatrix(); hero.root.visible = !v;
  if (v) { me.x = v.x; me.y = v.y; }
  if (v?.hero) { [me.x, me.y] = v.hero; me.z = groundAt(me.x, me.y); hero.root.visible = true; } // pictures with the player in them
}
let lowCeiling = 9;
window.roc3d = {riverside:()=>riversideHall,rail,subway:()=>subway,storyInterior:()=>storyInterior,crops:cropStats,setCropsEnabled,get flight(){return FLIGHT;},audio:audioDiagnostics,audioSurfaceAt:surfaceAt,streetDetailStats:surveyDetailStats,utilityStreetscape:()=>utilityStreetscape.stats(),sewer:()=>sewers,physics:()=>physics.stats(),failure:()=>failure.sample(),failureAudio,buildings: photorealStats, place: placeAround, kit: () => KIT, pavement: () => PAVE, relief: () => STREET_RELIEF, travel: () => TRAVEL, respawnAt, ow: () => OW, gps: () => gps, weather: () => WEATHER, radio: () => RADIO, shell: () => SHELL, shared: () => SHARED, build: () => BUILD, quality: qualityMode, search: q => SHARED?.search(q) || [], markTarget, gotoTarget, frameStats, me, cam, keys, tapped, rig, anim: () => heroAnim, clock: () => CLOCK, writeSave, step: update, setView, renderReview:present, horizon:()=>streetHorizon, water: Water, hydroFx, camera, region: () => regionMap, chunks, stream: () => stream, renderer, scene, respawn, groundAt, vehicleGroundAt, characterSolid, vehicleHullHit, effects: want => { if (want && 'shafts' in want && shafts) shafts.wanted = !!want.shafts; if(want&&'snowVolume' in want&&snowVolume)snowVolume.wanted=!!want.snowVolume; return {snowVolume:!!snowVolume?.enabled,snowVolumeSize:snowVolume?[snowVolume.volume.width,snowVolume.volume.height]:null,ao: !!ao?.enabled, shafts: !!shafts?.enabled, mirror: REFLECT_ON, pixelRatio: currentPixelRatio}; }, walkGround: walkGroundAt, colliderHit, QUALITY, pickBuilding, lookFor, placeProps, windowRects};
start().catch(e => { if(SHELL)SHELL.bootFailed?.(String(e.message||e));else $('loading').textContent='3D view failed to start: '+String(e.message||e);console.error(e); });

