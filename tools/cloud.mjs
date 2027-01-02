import {parseStoryBible} from '../story_menu.mjs';
import {packParking} from './parking_pack.mjs';
import {packSurfaces} from './surface_pack.mjs';
import {packRegion} from './region_pack.mjs';
import {packFar} from './far_pack.mjs';
import {packTerrainCorners} from './terrain_corners.mjs';
import {packTerrain8,validatePublishedTerrain8} from './terrain8_pack.mjs';
import {packLandcover} from './landcover_pack.mjs';
import {packReleaseProps} from './release_prop_pack.mjs';
import {groundPin,packGround} from './ground_pack.mjs';
import {packBridges} from './bridge_fit.mjs';
import {packWalls} from './wall_fit.mjs';
import {packNeighborhoodEvidence,packRossmanEvidence} from './neighborhood_pack.mjs';
import {packDataROC} from './dataroc/pack_overlays.mjs';
import {applyRegionExtension,extensionBase,mapTreeSha,recordPreparedMap,verifyPreparedMap} from './region_extension.mjs';
// The whole game as a static site: no desktop, no Studio, no Python.
//   node tools/cloud.mjs map              fetch the real Rochester map that GitHub built (branch map-data) into .cloud/map
//   node tools/cloud.mjs prepare          validate pristine pinned map and repair a separate publication copy
//   node tools/cloud.mjs buildings        fetch the baked photographic buildings and their textures (from the published site) into photoreal/
//   node tools/cloud.mjs proving          make the small synthetic test map instead (labelled, never Rochester)
//   node tools/cloud.mjs build [OUT]      game + map -> .cloud/site
//   node tools/cloud.mjs serve [PORT]     build, then serve on http://127.0.0.1:8790 (also answers /play/latest for the QA tools)
//   node tools/cloud.mjs shot OUT.jpg [x y yaw pitch h fov | saved view names]   daytime picture of the running game; --phone, --auto (slow)
import {createHash} from 'node:crypto';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import zlib from 'node:zlib'; import {execFileSync, execSync} from 'node:child_process'; import {createRequire} from 'node:module'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), WORK = path.join(ROOT, '.cloud'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const mapDir = () => process.env.ROC_MAP || path.join(WORK, 'map');
// An explicit local/test map is its own input. Only the default production map
// implicitly consumes the compatible release pair; explicit extensions still
// require their own verified base SHA.
function regionPin(map=mapDir()){if(path.resolve(map)!==path.resolve(WORK,'map'))return null;const f=path.join(ROOT,'cloud/regional-release.json');if(!fs.existsSync(f))return null;const p=JSON.parse(fs.readFileSync(f));if(!['map_data_sha','extension_sha'].every(k=>/^[a-f0-9]{40}$/.test(p[k]||'')))throw Error('Invalid regional release pin');return p;}
function terrain8Pin(region){if(!region)return null;const f=path.join(ROOT,'cloud/terrain8-release.json');if(!fs.existsSync(f))return null;const p=JSON.parse(fs.readFileSync(f));if(p.schema!=='roc-terrain8-release/1'||!/^([a-f0-9]{40})$/.test(p.archive_sha)||!/^([a-f0-9]{64})$/.test(p.manifest_sha256)||p.extension_sha!==region.extension_sha)throw Error('Invalid/incompatible regional terrain8 pin');return p;}
// The game owns its deployment manifest. Desktop tooling is not part of the public build.
export function routes() { return new Map(Object.entries(JSON.parse(read('cloud/game_files.json')))); }


export function packWeapons(out, source = path.join(ROOT, 'models/weapons')) {
  const dest = path.join(out, 'models/weapons');
  fs.mkdirSync(dest, {recursive:true});
  const files = fs.existsSync(source) ? fs.readdirSync(source, {withFileTypes:true})
    .filter(f => f.isFile() && /^[a-z0-9_-]+\.(glb|fbx|png|jpg|jpeg|webp)$/.test(f.name))
    .map(f => f.name).sort() : [];
  for (const file of files) fs.copyFileSync(path.join(source,file), path.join(dest,file));
  fs.writeFileSync(path.join(dest,'index.json'), JSON.stringify(files));
}

// Optional public assets only; do not copy all mocap/ (which includes local or restricted video).
export function packCharacterRig(out,root=ROOT) {
  const registry=path.join(root,'characters.json');
  if(fs.existsSync(registry)&&fs.lstatSync(registry).isFile())fs.copyFileSync(registry,path.join(out,'characters.json'));
  else fs.writeFileSync(path.join(out,'characters.json'),JSON.stringify({schemaVersion:1,characters:[]}));
  const dest=path.join(out,'mocap','rigs');fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,'browser.json'),JSON.stringify({schemaVersion:1,url:null}));
  const folder=path.join(root,'mocap','rigs'), config=path.join(folder,'browser.json');
  if(!fs.existsSync(config)||!fs.lstatSync(config).isFile())return false;
  try{
    const p=JSON.parse(fs.readFileSync(config,'utf8'));
    if(p.schemaVersion!==1||typeof p.url!=='string'||!/^\/mocap\/rigs\/[a-zA-Z0-9_-]+\.glb$/.test(p.url))return false;
    const file=path.join(folder,path.basename(p.url));
    if(!fs.existsSync(file)||!fs.lstatSync(file).isFile()||path.dirname(fs.realpathSync(file))!==path.resolve(folder))return false;
    fs.copyFileSync(config,path.join(dest,'browser.json'));fs.copyFileSync(file,path.join(dest,path.basename(file)));
    return true;
  }catch(e){console.warn('Optional browser rig not packed:',e.message);return false;}
}

// The street-kit work directory contains Blender authoring scripts and unbaked
// material maps. world_props.path_for serves only the finished props.glb for
// this role; neither the work directory nor build.log is a runtime asset.
// Keep these inputs in the immutable map source; omit only the public copy.
export function copyPublishedMap(map, dest) {
  // Copy before pruning the two exact destination paths. Node's fs.cp filter
  // gets Windows namespaced source paths; resolving them against the caller's
  // path does not reliably match. This approach never touches source inputs.
  fs.cpSync(map, dest, {recursive:true});
  fs.rmSync(path.join(dest,'props','rochester_street','work'), {recursive:true,force:true});
  fs.rmSync(path.join(dest,'props','rochester_street','build.log'), {force:true});
}

const preparedDir=()=>path.join(WORK,'prepared-map');
const repairScript=()=>path.join(ROOT,'tools/road_grade_repair.py');
const repairSha=()=>createHash('sha256').update(fs.readFileSync(repairScript())).digest('hex');
export function preparePublicationMap(map=mapDir()){
  const pin=regionPin(map),prepared=preparedDir();
  if(!pin)throw Error('Publication preparation requires the default pristine pinned regional map');
  // Check pristine raw data before any controlled transformation. Never run
  // road grade repair directly on the fetched raw immutable source.
  extensionBase(pin,map);const original=mapTreeSha(map);
  fs.rmSync(prepared,{recursive:true,force:true});fs.rmSync(prepared+'.receipt.json',{force:true});
  copyPublishedMap(map,prepared);
  execFileSync(process.platform==='win32'?'python':'python3',[repairScript(),prepared],{stdio:'inherit'});
  const receipt=recordPreparedMap(map,prepared,pin,original,repairSha());
  console.log('Verified immutable raw source and deterministic prepared map:',receipt);return prepared;
}

export function build(out = path.join(WORK, 'site'), map = mapDir()) {
  if (!fs.existsSync(path.join(map, 'snapshot.json.gz'))) throw Error(`No map in ${map}. Run: node tools/cloud.mjs map`);
  const regionRelease=regionPin(map),terrain8=terrain8Pin(regionRelease),ext=process.env.ROC_REGION_EXTENSION||(regionRelease&&path.join(WORK,'region-extension'));
  let publishedSource=map,extBase=null;
  if(process.env.ROC_REQUIRE_PREPARED_MAP==='1'&&!process.env.ROC_PREPARED_MAP)throw Error('Publication requires a verified prepared map');
  if(process.env.ROC_PREPARED_MAP){
    publishedSource=path.resolve(process.env.ROC_PREPARED_MAP);
    if(!regionRelease||publishedSource!==path.resolve(preparedDir())||process.env.ROC_REGION_BASE_MAP_SHA)throw Error('Prepared regional map requires the default immutable release pin');
    extBase=verifyPreparedMap(map,publishedSource,regionRelease,repairSha());
  }else if(ext&&!process.env.ROC_REGION_BASE_MAP_SHA&&regionRelease)extBase=extensionBase(regionRelease,map);
  // Package the exact verified WASM module; runtime never contacts a CDN.
  execFileSync(process.platform==='win32'?'python':'python3',[path.join(ROOT,'tools/vendor_rapier.py')],{stdio:'inherit'});
  fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(path.join(out, 'vendor'), {recursive: true});
  packWeapons(out); packCharacterRig(out);
  const r = routes(), name = u => u.slice(1).replace(/\.mjs$/, '.js'), known = new Set([...r.keys()].filter(u => u !== "/play3d"));
  // absolute game addresses -> relative ones, so the site works in any folder
  const fix = (s, depth) => s.replace(/(['"`])(\/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['"`?])/g, (m, q, u) => known.has(u) ? q+(depth ? '../' : './')+name(u) : m).replace(/(['"`])\.\/([\w-]+)\.mjs\1/g, '$1./$2.js$1');
  for (const u of known) {
    const f = r.get(u), to = path.join(out, name(u)); fs.mkdirSync(path.dirname(to), {recursive: true});
    if (/\.(js|mjs|css|json)$/.test(f)) { let s = read(f); if (!/three\.module|vendor\/rapier\.mjs/.test(f)) s = fix(s, u.startsWith('/vendor/')); if (f === 'game_shell.js') s = s.replace(' <b>Aerial reference</b> NYS ITS Geospatial Services (local copy).', ''); s = s.replace(/href="\/studio[^"]*"/g, 'href="./"'); if (f === 'play3d.js') s = s.replace(' · Aerial photos: ${detail.ortho.credit} (local reference copy) ', ''); fs.writeFileSync(to, s); }
    else fs.copyFileSync(path.join(ROOT, f), to);
  }
  // Pack only the staged licensed generic heads and bodies; sources and their
  // approved face morphs, UVs, weights and triangle order remain untouched.
  execFileSync(process.platform==='win32'?'python':'python3',[
    path.join(ROOT,'tools/characters/asset_budget.py'),path.join(ROOT,'models/cast'),
    '--pack-cast',path.join(out,'models/cast')],{stdio:'inherit'});
  // Export only the latest authoritative headings, never narrative prose or personal data.
  const storyFile=path.join(out,'story_menu.js');
  const storyCatalog=parseStoryBible(read('docs/STORY_BIBLE.md'));
  fs.writeFileSync(storyFile,fs.readFileSync(storyFile,'utf8').replace(/\/\* CATALOG_START \*\/.*?\/\* CATALOG_END \*\//s,()=> '/* CATALOG_START */ '+JSON.stringify(storyCatalog)+' /* CATALOG_END */'));
  // three.js, with every loader address passed through static_api.js
  fs.renameSync(path.join(out, 'vendor/three.module.min.js'), path.join(out, 'vendor/three.core.js'));
  fs.writeFileSync(path.join(out, 'vendor/three.module.min.js'), "import {DefaultLoadingManager} from './three.core.js';\nDefaultLoadingManager.setURLModifier(u => window.ROC ? window.ROC.url(u) : u);\nexport * from './three.core.js';\n");
  for (const f of ['gps_core.js', 'gps-worker.js', 'static_api.js', 'touch.js', 'naip-pavement.json', 'loading_art.js']) fs.copyFileSync(path.join(ROOT, 'cloud', f), path.join(out, f));
  let h = fix(read('play3d.html'), false).replace('initial-scale=1"', 'initial-scale=1,maximum-scale=1,viewport-fit=cover"').replace('<title>ROC Bottom</title>', '<title>ROC Bottom</title><link rel="icon" href="data:,">').replace(/<a href="\/play">.*?<\/a><a href="\/studio">.*?<\/a>/, '')
    .replace('Streaming local chunks — no internet needed.', 'Loading the streets around the Liberty Pole.').replace('<script src="./world.js">', '<script src="./gps_core.js"></script><script src="./static_api.js"></script><script src="./world.js">').replace('</body>', '<script type="module" src="./touch.js"></script></body>');
  if (!h.includes('loading_art.js')) h = h.replace('<script src="./gps_core.js"></script>', '<script src="./loading_art.js"></script><script src="./gps_core.js"></script>');
  if (!h.includes('static_api.js')) throw Error('play3d.html changed: could not add static_api.js'); fs.writeFileSync(path.join(out, 'index.html'), h);
  copyPublishedMap(publishedSource, path.join(out, 'map')); console.log('DataROC:',packDataROC(path.join(out,'map'),path.join(ROOT,'cloud','dataroc'),path.join(ROOT,'mapillary_street_points.mjs'))); console.log('story region:',packRegion(path.join(out,'map'),path.join(ROOT,'cloud','roc_region.json'))); const regionFile=path.join(out,'map','regions.json.gz');if(fs.existsSync(regionFile)&&JSON.parse(zlib.gunzipSync(fs.readFileSync(regionFile))).label==='ROC Bottom — Rochester story region')fs.cpSync(path.join(ROOT,'cloud','road_chart'),path.join(out,'map','cartography'),{recursive:true}); console.log('measured surface data:',packSurfaces(path.join(out,'map'),path.join(ROOT,'cloud','surface'),process.env.ROC_REVIEWED_DEFECTS || null)); if(ext) console.log('Verified regional extension:',applyRegionExtension(path.join(out,'map'),path.resolve(ext),process.env.ROC_REGION_BASE_MAP_SHA||extBase?.sha,extBase?.commit)); console.log('official landcover:',packLandcover(path.join(out,'map'),path.join(ROOT,'cloud/landcover/rochester-2025.json.gz'))); console.log('reviewed neighborhood evidence:',packNeighborhoodEvidence(path.join(out,'map'))); console.log('reviewed Rossman streetscape:',packRossmanEvidence(path.join(out,'map'))); console.log('measured terrain corner alignment:',packTerrainCorners(path.join(out,'map'))); if(terrain8)console.log('verified native 8m regional terrain:',packTerrain8(path.join(out,'map'),path.join(WORK,'terrain8-source'),terrain8)); console.log('far landscape:', packFar(path.join(out, 'map'), path.join(ROOT, 'shared_world/airport_roc.json'))); if (fs.existsSync(path.join(ROOT, 'photoreal'))) fs.cpSync(path.join(ROOT, 'photoreal'), path.join(out, 'photoreal'), {recursive: true}); else console.warn('No photoreal/ folder: buildings will be plain. Run: node tools/cloud.mjs buildings');
  // Apply the owner-approved trim only after the immutable full source pair and
  // original regional expansion have been verified; preserve coarse edge scenery.
  const trimPlan=path.join(ROOT,'cloud/trimmed-release.json');
  if(regionRelease&&fs.existsSync(trimPlan))execFileSync(process.platform==='win32'?'python':'python3',[path.join(ROOT,'tools/trim_region.py'),out,trimPlan,path.join(ROOT,'cloud/regional-release.json')],{stdio:'inherit'}); if(terrain8)console.log('verified retained terrain8 coverage:',validatePublishedTerrain8(path.join(out,'map'),terrain8)); if(regionRelease&&terrain8&&fs.existsSync(trimPlan))execFileSync(process.platform==='win32'?'python':'python3',[path.join(ROOT,'tools/pack_regional_bridges.py'),path.join(out,'map')],{stdio:'inherit'}); console.log('parking paint:',packParking(path.join(out,'map'))); console.log('bridges fitted to the streets:',packBridges(path.join(out,'map'))); console.log('retaining walls:',packWalls(path.join(out,'map'))); console.log('ground from the air:',packGround(path.join(out,'map'),path.join(WORK,'ground'))); fs.cpSync(path.join(ROOT, 'web'), path.join(out, 'sibley-square'), {recursive: true}); fs.writeFileSync(path.join(out, '.nojekyll'), '');
  fs.copyFileSync(path.join(ROOT, "cloud/mercantile.html"), path.join(out, "mercantile.html"));
  const left = []; for (const f of fs.readdirSync(out)) if (/\.(js|html)$/.test(f)) for (const m of fs.readFileSync(path.join(out, f), 'utf8').matchAll(/(?:from |import\(|src=|href=)['"]\/(?!api)[^'"]*/g)) left.push(f+': '+m[0]);
  if (left.length) throw Error('Addresses that need the desktop server:\n'+left.join('\n'));
  // Hash the whole assembled release, including data not referenced by imports
  // (chunk payloads, game JSON, props, materials). A cache key changes whenever
  // any of those files changes, not just when scripts or a snapshot index do.
  // Pack staged binary props only after all map provenance checks, before release hashing.
  const {registry:packedPropRegistry,...packedPropStats}=packReleaseProps(out);console.log('lossless prop transport:',packedPropStats);
  const code = ['', 'vendor'].flatMap(d => fs.readdirSync(path.join(out, d)).filter(f => /\.(js|css|html)$/.test(f)).map(f => path.join(out, d, f))).sort(), sum = createHash('sha256');
  function hashTree(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      const file = path.join(dir,name);
      if(fs.statSync(file).isDirectory()) hashTree(file);
      else {
        const bytes=fs.readFileSync(file);
        sum.update(path.relative(out,file).split(path.sep).join('/')+'\0'+bytes.length+'\0').update(bytes);
      }
    }
  }
  hashTree(out);
  for (const slot of ['menu','loading']) {
    const src = ['jpg','jpeg','webp','png'].map(ext=>path.join(ROOT,'cloud','artwork',slot+'.'+ext)).find(p=>fs.existsSync(p));
    if (!src) continue;
    const content = fs.readFileSync(src), name = slot+'-'+createHash('sha256').update(content).digest('hex').slice(0,10)+path.extname(src);
    fs.mkdirSync(path.join(out, 'artwork'), {recursive:true}); fs.writeFileSync(path.join(out,'artwork',name),content);
    fs.appendFileSync(path.join(out,'game_theme.css'), "\n:root{--roc-"+slot+"-art:url('./artwork/"+name+"')}\n"); sum.update(content);
    if (slot === 'menu') {
      const index = path.join(out,'index.html');
      fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('</head>','<meta name="roc-menu-art" content="true"></head>'));
    }
  }
  // Every approved loading illustration is a full, undistorted slide. Number files to append them.
  // CSS crossfades at seven-second intervals; loading finishes as soon as the world is ready.
  const artFolder = path.join(ROOT, 'cloud', 'artwork', 'loading');
  const slides = fs.existsSync(artFolder) ? fs.readdirSync(artFolder).filter(f => /^\d+-[a-z0-9-]+\.(?:jpg|jpeg|webp|png)$/.test(f)).sort() : [];
  if (slides.length) {
    fs.mkdirSync(path.join(out,'artwork'), {recursive:true});
    const marks = slides.map((f,i) => {
      const content = fs.readFileSync(path.join(artFolder,f)), ext = path.extname(f);
      const file = 'loading-'+createHash('sha256').update(content).digest('hex').slice(0,10)+ext;
      fs.writeFileSync(path.join(out,'artwork',file),content); sum.update(content);
      const subject=f.replace(/^\d+-/,'').replace(/\.[^.]+$/,'');

      // Keep one small existing poster as a no-script fallback. The real
      // slideshow requests the selected frame and only one late lookahead,
      // so a larger artwork library cannot compete with startup all at once.
      return '<img alt="" draggable="false" decoding="async" fetchpriority="low" '+(i===0?'src':'data-src')+'="./artwork/'+file+'" data-art="'+subject+'">';
    });
    const layer = '<div class="roc-art-layer" aria-hidden="true">'+marks.join('')+'</div>';
    const index = path.join(out,'index.html');
    fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('id="loading" class="roc-boot" role="status">','id="loading" class="roc-boot" role="status">'+layer));
  }
  const version = sum.digest('hex').slice(0,10), tag = '?v='+version, builtAt = new Date().toISOString();
  fs.writeFileSync(path.join(out,'release.json'), JSON.stringify({version, built_at: builtAt, commit: process.env.ROC_SOURCE_SHA || process.env.GITHUB_SHA || null, map_commit: fs.existsSync(path.join(map,'about.json')) ? JSON.parse(fs.readFileSync(path.join(map,'about.json'),'utf8')).commit || null : null, ...(regionRelease?{map_data_git_sha:regionRelease.map_data_sha,region_extension_sha:regionRelease.extension_sha}:{}), ...(terrain8?{terrain8_archive_sha:terrain8.archive_sha,terrain8_manifest_sha256:terrain8.manifest_sha256}:{})}));
  const index = path.join(out,'index.html'); fs.writeFileSync(index, fs.readFileSync(index,'utf8').replace('</head>', '<meta name="roc-release" content="'+version+'"><meta name="roc-release-time" content="'+builtAt+'"></head>'));
  for (const f of code) if (!f.endsWith('.css')) { const s = fs.readFileSync(f, 'utf8'), t = s.replace(/((?:\bfrom|\bimport)\s*\(?\s*|\b(?:src|href)=)(["'])(\.\.?\/[\w./-]+\.(?:js|css|jpg|jpeg|webp|png))\2/g, `$1$2$3${tag}$2`); if (t !== s) fs.writeFileSync(f, t); }
  let n = 0, b = 0; const walk = d => fs.readdirSync(d, {withFileTypes: true}).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { n++; b += fs.statSync(p).size; } }); walk(out);
  console.log(`site: ${n} files, ${(b/1048576).toFixed(1)} MB in ${out}`); if (b > 950*1048576) throw Error('GitHub Pages allows 1 GB'); return out;
}
const MIME = {html: 'text/html', js: 'text/javascript', json: 'application/json', css: 'text/css', jpg: 'image/jpeg', ttf: 'font/ttf', webp: 'image/webp', png: 'image/png', gz: 'application/gzip', glb: 'model/gltf-binary', gltf: 'model/gltf+json'};
export function serve(dir, port = 8790) {
  const s = http.createServer((q, a) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/play/latest' || u === '/play3d') { a.writeHead(303, {Location: '/'+(q.url.includes('?') ? '?'+q.url.split('?')[1] : '')}); return a.end(); } if (u.endsWith('/')) u += 'index.html'; const f = path.join(dir, path.normalize(u)); fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, {'Content-Type': MIME[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store'}); a.end(e ? 'Not found' : d); }); });
  return new Promise(done => s.listen(port, '127.0.0.1', () => done(s)));
}
async function proving() {
  const pg = await import('./roc_proving_ground.mjs'), s = await pg.serve(0), base = `http://127.0.0.1:${s.address().port}`, out = mapDir(), get = async u => (await fetch(base+u)).json(), put = (f, v) => { const p = path.join(out, f+'.json.gz'); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, zlib.gzipSync(JSON.stringify(v))); };
  fs.rmSync(out, {recursive: true, force: true}); const snap = await get('/api/snapshot'); put('snapshot', snap); const roads = new Map(), homes = new Map();
  for (const c of snap.world.chunks) { const d = await get('/api/chunk?id='+c.id), f = c.id.replace(/:/g, '_'); put('chunks/'+f, d); put('detail/'+f, await get('/api/detail/chunk?id='+c.id)); for (const x of d.features) if (x.kind === 'road') roads.set(x.id, x); else if (x.kind === 'building') homes.set(x.id, [x.points]); }
  put('roads', {size: snap.world.size, chunks: snap.world.chunks.map(c => c.id), roads: [...roads.values()].map(({name, points, tags}) => ({name, points, tags}))}); put('footprints', [...homes.values()]); put('massing', await get('/api/massing')); put('interiors', []); put('props', {roles: {}}); put('build', {latest: null}); s.close(); console.log('synthetic test map in', out);
}
function fetchMap() {
  const out=mapDir(),pin=regionPin(),url=execFileSync('git',['-C',ROOT,'remote','get-url','origin']).toString().trim();
  const exact=(dir,sha)=>{fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});execFileSync('git',['init','-q',dir]);execFileSync('git',['-C',dir,'fetch','--depth','1',url,sha],{stdio:'inherit'});execFileSync('git',['-C',dir,'checkout','-q','--detach','FETCH_HEAD']);if(execFileSync('git',['-C',dir,'rev-parse','HEAD']).toString().trim()!==sha)throw Error('Pinned regional data revision mismatch');fs.rmSync(path.join(dir,'.git'),{recursive:true,force:true});};
  if(pin){exact(out,pin.map_data_sha);exact(path.join(WORK,'region-extension'),pin.extension_sha);const terrain8=terrain8Pin(pin);if(terrain8)exact(path.join(WORK,'terrain8-source'),terrain8.archive_sha);}
  else{fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(path.dirname(out),{recursive:true});execFileSync('git',['clone','-q','--depth','1','--branch','map-data',url,out],{stdio:'inherit'});fs.rmSync(path.join(out,'.git'),{recursive:true,force:true});}
  const ground=groundPin(ROOT);if(ground)exact(path.join(WORK,'ground'),ground.sha);
  console.log(fs.readFileSync(path.join(out,'about.json'),'utf8'));
}

export async function browser({w = 1280, h = 720, phone = false} = {}) {
  let pw; try { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
  const b = await pw.chromium.launch({args: process.env.ROC_GPU ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const p = await b.newPage(phone ? {viewport: {width: 390, height: 780}, hasTouch: true, isMobile: true} : {viewport: {width: w, height: h}}); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); return {b, p};
}
// Newer buildings keep their cameras beside their model: tools/photoreal/sites/<key>.json
export function savedViews() { const v = JSON.parse(read('qa/views.json')).views, d = 'tools/photoreal/sites'; for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.json')) Object.assign(v, JSON.parse(read(d+'/'+f)).views); for (const f of fs.readdirSync(path.join(ROOT, 'tools/photoreal/areas'))) if (f !== 'look.json') Object.assign(v, JSON.parse(read('tools/photoreal/areas/'+f)).views); return v; }
async function shot(args) {
  const phone = args.includes('--phone'), a = args.filter(x => !x.startsWith('--')), high = args.includes('--auto'), s = await serve(build(), +process.env.ROC_PORT || 8790), {b, p} = await browser({phone, w: 1120, h: 630}), bad = new Set(), views = savedViews();
  p.on('response', r => { if (r.status() >= 400) bad.add(r.status()+' '+r.url()); }); p.on('console', m => { if (m.type() === 'error') bad.add(m.text().slice(0, 300)); });
  await p.addInitScript(() => localStorage.setItem('roc.settings.v1', JSON.stringify({season: 'fall', weather: 'sun', time: 'day', clock: 'frozen', look: 2, radio: false, hints: false, volume: 0})));
  await p.goto(`http://127.0.0.1:${s.address().port}/?start=0&fresh&hold=1&quality=${high ? 'auto' : 'low'}`); await p.waitForFunction(() => window.roc3d?.me?.ready, null, {timeout: 500000});
  const n = a.slice(1).map(Number), list = n.length >= 2 && n.every(isFinite) ? [[a[0], {x: n[0], y: n[1], yaw: n[2] || 0, pitch: n[3] || 0, h: n[4] || 1.7, fov: n[5] || 62}]] : a.length > 1 ? a.slice(1).map(v => { if (!views[v]) throw Error('No saved view '+v); return [a.length > 2 ? a[0].replace(/(\.\w+)$/, `-${v}$1`) : a[0], views[v]]; }) : [[a[0], null]];
  for (const [file, v] of list) {
    if (v) { await p.addStyleTag({content: '#minimap,#gs-loc,#ow-vitals,#ow-wanted,#ow-status,#toast,#prompt,#card,#place,#placeCard,.tc{display:none!important}'}); await p.evaluate(() => { const r = roc3d.renderer; if (!r.__draw) { r.__draw = r.render; r.render = () => {}; } }); /* nothing is drawn while a place loads: without a graphics card that took ten times longer than loading */ await p.evaluate(async v => { const {skyAt} = await import('./world_sim.js'), R = roc3d; R.clock().hour = v.hour ?? 13; R.clock().running = false; R.weather()?.setSky(skyAt(v.hour ?? 13)); const w = await import('./weather.js'); w.NIGHT.value = R.weather()?.targetNight ?? 0; R.setView({x: v.x, y: v.y, h: v.h, yaw: v.yaw*Math.PI/180, pitch: (v.pitch || 0)*Math.PI/180, fov: v.fov || 60}); }, v); }
    await p.waitForFunction(() => { const e = document.getElementById('loading'); return !e || e.hidden || getComputedStyle(e).display === 'none' || +getComputedStyle(e).opacity === 0; }, null, {timeout: 60000}).catch(() => {}); // the title art may still cover a long jump
    for (let t = 0, same = 0, last = ''; t < 240 && same < 4; t++) { await p.waitForTimeout(400); const k = await p.evaluate(() => { const c = [...roc3d.chunks.values()], m = roc3d.renderer.info.memory; return (c.filter(x => x.group).length >= roc3d.stream().target.size ? 'all ' : '')+(roc3d.buildings().loading ? 'loading ' : '')+m.geometries; }); same = k === last && k.startsWith('all') ? same+1 : 0; last = k; }
    await p.evaluate(async () => { const r = roc3d.renderer; if (r.__draw) { r.render = r.__draw; r.__draw = null; } let n = 0; await new Promise(d => { const f = () => ++n > 6 ? d() : requestAnimationFrame(f); requestAnimationFrame(f); }); });
    await p.screenshot({path: file, timeout: 240000, quality: 90, type: 'jpeg'}); console.log(file);
  }
  console.log(JSON.stringify(await p.evaluate(() => ({chunks: roc3d.chunks.size, build: document.getElementById('build').textContent})))); if (bad.size) console.log('PROBLEMS\n'+[...bad].slice(0, 25).join('\n')); await b.close(); s.close();
}
// The baked buildings live only on the published site; take them from there instead of storing them in main.
export function fetchBuildings() {
  const url = execFileSync('git', ['-C', ROOT, 'remote', 'get-url', 'origin']).toString().trim(), tmp = path.join(WORK, 'pages'), to = path.join(ROOT, 'photoreal'); fs.rmSync(tmp, {recursive: true, force: true}); fs.mkdirSync(WORK, {recursive: true});
  execFileSync('git', ['clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', '--branch', 'gh-pages', url, tmp], {stdio: 'inherit'}); execFileSync('git', ['-C', tmp, 'sparse-checkout', 'set', 'photoreal'], {stdio: 'inherit'});
  if (!fs.existsSync(path.join(tmp, 'photoreal/index.json'))) throw Error('No baked buildings on the published site'); fs.rmSync(to, {recursive: true, force: true}); fs.cpSync(path.join(tmp, 'photoreal'), to, {recursive: true}); fs.rmSync(tmp, {recursive: true, force: true}); const tried = path.join(WORK, 'preview'); fs.rmSync(tried, {recursive: true, force: true}); try { execFileSync('git', ['clone', '-q', '--depth', '1', '--branch', 'preview-buildings', url, tried], {stdio: 'pipe'}); } catch { fs.rmSync(tried, {recursive: true, force: true}); } console.log('photoreal/ ready');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'map') fetchMap(); else if (cmd === 'prepare') preparePublicationMap(); else if (cmd === 'buildings') fetchBuildings(); else if (cmd === 'proving') await proving(); else if (cmd === 'build') build(a[0] && path.resolve(a[0])); else if (cmd === 'shot') await shot(a);
  else if (cmd === 'serve') { await serve(build(), Number(a[0] || 8790)); console.log(`ROC Bottom: http://127.0.0.1:${a[0] || 8790}/`); } else { console.log(read('tools/cloud.mjs').split('\n').slice(0, 7).join('\n')); process.exitCode = 1; }
}
