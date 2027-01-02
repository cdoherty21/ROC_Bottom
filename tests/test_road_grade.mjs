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
import {terrainMeshHeight,barrierRing} from '../road_grade_core.mjs';
const mesh={x0:10,y0:20,n:3,grid:1,h:[0,9,2,9,99,9,4,9,8]};
assert.equal(terrainMeshHeight(mesh,11,21,2),4,'midpoint lies on visible coarse triangle, not source spike 99');
assert.equal(terrainMeshHeight(mesh,11.5,20.5,2),3,'same diagonal as rendered terrain');
assert.deepEqual(barrierRing([0,0],[10,0],0,1,4,[[-.3,0],[0,.8],[.3,0]]),[[0,3.7],[10,3.7],[10,4.3],[0,4.3]]);
console.log('Rendered height and barrier cross-section regression tests passed');
import {spatialCells,cellItems} from '../road_grade_core.mjs';
const items=[{box:[-2,-1,2,1]},{box:[15.9,15.9,16.1,16.1]},{box:[50,50,55,55]}];
const bins=spatialCells(items,p=>p.box,16,.4);
for(let x=-4;x<60;x+=.35)for(let y=-2;y<60;y+=.61){
 const hits=items.filter(({box:b})=>x>=b[0]-.35&&x<=b[2]+.35&&y>=b[1]-.35&&y<=b[3]+.35);
 assert.ok(hits.every(item=>cellItems(bins,x,y).includes(item)),'no missed collision '+x+','+y);
}
assert.ok(cellItems(bins,0,0).length<items.length);
console.log('Tile collision index preserves cross-cell bounds and removes far candidates');

// A repeated survey point must not collapse the bridge strip at a joint.
const repeated=[points[0],points[1],[...points[1]],points[2]];
assert.deepEqual(bridgeNormal(repeated,1),mid);
assert.deepEqual(bridgeNormal(repeated,2),mid);

// Actual public ROC Bottom map release 94f73b619eda4b51c67f1989a6269808bfc5986f,
// map/detail/256_-7_2.json.gz (blob e1cfe677a78a519b45ebea728c7147bbcbd2fa94).
// Only the in-game geometry is asserted here. These are held/estimated profiles,
// not new surveyed heights or changes to the city coordinates.
import {deckStripHeight,densifyBridge} from '../road_grade_core.mjs';
const innerLoop={kind:'road',ids:['osm-way-68312343'],half:3.6,pts:[[ -1577.3,696.82,6.04],[-1580.26,694.47,6.03],[-1583.22,692.12,6.04],[-1586.18,689.76,6.04],[-1589.14,687.41,6.06],[-1592.11,685.06,6.07],[-1595.07,682.7,6.08],[-1598.03,680.35,6.1],[-1600.99,678,6.1],[-1603.95,675.65,6.1],[-1606.91,673.29,6.17]]};
const end=innerLoop.pts.at(-1),prior=innerLoop.pts.at(-2);
const length=Math.hypot(end[0]-prior[0],end[1]-prior[1]);
const ux=(end[0]-prior[0])/length,uy=(end[1]-prior[1])/length;
const outside=[end[0]+ux+2*uy,end[1]+uy-2*ux];
// Former circular collision footprint extended here, over terrain 1.186m below
// the registered endpoint. A player was supported by a deck that isn't rendered.
assert.ok(spanProjection(innerLoop,...outside).d<innerLoop.half);
assert.equal(spanProjection(innerLoop,...outside).z,6.17);
assert.equal(reachableDeck([innerLoop],...outside,6.17,['road']),null);
assert.equal(deckStripHeight(innerLoop,...end.slice(0,2)),6.17);
assert.ok(Math.abs(deckStripHeight(innerLoop,end[0]+uy*2,end[1]-ux*2)-6.17)<1e-7,'flat endpoint cross section remains intact');
const flatCorner={kind:'road',half:2,pts:[[0,0,5],[8,0,5],[8,8,5]]};
assert.ok(spanProjection(flatCorner,9.9,-1.9).d>2);
assert.equal(deckStripHeight(flatCorner,9.9,-1.9),5,'rendered outside miter corner remains supported');
assert.equal(deckStripHeight(flatCorner,10.01,-2),null);
assert.equal(deckStripHeight(flatCorner,-.1,0),null,'no phantom butt-end cap');
const ramp={kind:'road',half:2,pts:[[0,0,0],[8,0,1],[8,8,2]]};
for(const p of densifyBridge(ramp.pts)){
 assert.ok(Math.abs(deckStripHeight(ramp,...p.slice(0,2))-p[2])<1e-7,'grade stays continuous at strip joints');
}
assert.equal(reachableDeck([ramp],6,0,-4,['road']),null,'do not snap from a lower carriageway');
console.log('Published Inner Loop bridge endpoint, miter corner, and ramp continuity regression passed');

// Thousands of previously visited bridge profiles must not make a local
// movement query scan the entire remembered region. Compare against the
// original full scan, including wide miter corners and negative grid cells.
import {BridgeSpatialIndex} from '../road_grade_core.mjs';
const spanIndex=new BridgeSpatialIndex(),profiles=[innerLoop,flatCorner,ramp,bridge,sky,foot,rail];
for(let i=0;i<1600;i++){
 const x=1200+(i%40)*190,y=1200+Math.floor(i/40)*175;
 profiles.push({pts:[[x,y,5],[x+30,y-8,6],[x+40,y+12,7]],half:4,kind:i%3?'road':'path',ids:['far-'+i]});
}
for(const sp of profiles)spanIndex.add(sp);
const near=(spans,x,y,margin)=>{let top=null;for(const sp of spans){const p=spanProjection(sp,x,y);if(p&&p.d<=sp.half+margin&&(top===null||p.z>top))top=p.z;}return top;};
for(const sp of profiles.filter((_,i)=>i<12||i%47===0))for(const p of sp.pts)for(const [dx,dy] of [[0,0],[-.01,.01],[2,-3],[-6,4],[62,0],[130,-20]]){
 const x=p[0]+dx,y=p[1]+dy,z=p[2]+.5,margin=dx===130?140:2;
 assert.equal(reachableDeck(spanIndex.around(x,y),x,y,z,['road','path']),reachableDeck(profiles,x,y,z,['road','path']),'same deck grade at spatial boundary');
 assert.equal(near(spanIndex.around(x,y,margin),x,y,margin),near(profiles,x,y,margin),'same round projection, including non-default query margins');
}
assert([...spanIndex.around(0,0)].length<15,'local deck query excludes 1600 distant remembered records');
console.log('Bridge spatial index preserves exact local deck and near-bridge results; bounded candidates after 1,600 distant profiles.');

// The regional source is sampled at 16m, not 2m LiDAR. Execute the actual
// browser terrain decoder/filter/query code so a Low optimization cannot
// flatten measured farmland ridges or decouple objects from the visible mesh.
{
 const fs=await import('node:fs'),vm=await import('node:vm');
 const source=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
 const start=source.indexOf('const terrains = new Map()'),end=source.indexOf('// Chunk meshes',start);
 assert(start>=0&&end>start);
 const n=17,h=Int16Array.from({length:n*n},(_,k)=>{const i=k%n,j=Math.floor(k/n);return 100*i+70*j+(i===7&&j===7?800:0);});
 const enc=Buffer.from(h.buffer).toString('base64'),d={origin:[0,0],grid:16,n,terrain_cm:enc,coarseTerrain:true};
 const c=vm.createContext({wallIndex:()=>null,wallGround:()=>null,atob,QUALITY:{terrainStep:2},terrainMeshHeight,world:{size:256},d});
 vm.runInContext(source.slice(start,end)+'\nconst regional=decodeTerrain(d);const original=Array.from(regional.h);smoothTerrain(regional,null);terrains.set("256:0:0",regional);',c);
 assert.equal(vm.runInContext('regional.meshStep',c),1,'Low/Auto retains every native 16m sample');
 assert.equal(vm.runInContext('regional.h.every((x,i)=>x===original[i])',c),true,'native elevations survive the urban filter unchanged');
 assert.ok(Math.abs(vm.runInContext('groundAt(112,112)',c)-h[7*n+7]/100)<1e-5,'real peak at original odd sample is retained');
 assert.equal(vm.runInContext('groundAt(111,108)===terrainMeshHeight(regional,111,108,1)',c),true,'props and physics use the exact visible regional triangle');
 vm.runInContext('const fine=decodeTerrain({...d,grid:2,coarseTerrain:false});const fineOriginal=Array.from(fine.h);smoothTerrain(fine,null);',c);
 assert.equal(vm.runInContext('fine.meshStep',c),2,'fine LiDAR retains existing profile stride');
 assert.equal(vm.runInContext('fine.h.some((x,i)=>x!==fineOriginal[i])',c),true,'existing fine LiDAR artifact filter remains active');
 assert.equal(vm.runInContext('fine.h.slice(0,17).every((x,i)=>x===fineOriginal[i])',c),true,'fine edge elevations remain unchanged');
 console.log('Native regional terrain retained, exact ground query, fine LiDAR filtering unchanged');
}

// Publication-time corner alignment is source-driven, not a terrain filter:
// retain every fine byte and every unaffected coarse sample/metadata.
{
 const fs=await import('node:fs'),path=await import('node:path'),os=await import('node:os'),zip=await import('node:zlib');
 const {packTerrainCorners}=await import('../tools/terrain_corners.mjs');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'roc-terrain-corners-')),dir=path.join(root,'detail');fs.mkdirSync(dir);
 const write=(x,y,coarse,values)=>{
   const n=coarse?17:129,grid=coarse?16:2,h=Buffer.alloc(n*n*2);for(let k=0;k<n*n;k++)h.writeInt16LE(200,k*2);for(const [i,j,cm] of values)h.writeInt16LE(cm,(j*n+i)*2);
   const p=path.join(dir,`256_${x}_${y}.json.gz`);fs.writeFileSync(p,zip.gzipSync(JSON.stringify({id:`256:${x}:${y}`,grid,n,origin:[x*256,y*256],terrain_cm:h.toString('base64'),coarseTerrain:coarse,landcover:{untouched:1}})));return p;
 };
 try{
   const fine=write(0,0,false,[[128,128,345]]),north=write(0,1,true,[[16,0,345]]),east=write(1,0,true,[[0,16,345]]),diagonal=write(1,1,true,[[0,0,200],[5,7,223]]);
   const unchanged=[fine,north,east].map(p=>fs.readFileSync(p)),before=JSON.parse(zip.gunzipSync(fs.readFileSync(diagonal)));
   const result=packTerrainCorners(root);assert.equal(result.correctedSamples,1);assert.equal(result.correctedTiles,1);assert.equal(result.maxCorrectionCm,145);assert.equal(result.withheldCoordinates,0);
   [fine,north,east].forEach((p,i)=>assert.deepEqual(fs.readFileSync(p),unchanged[i]));
   const after=JSON.parse(zip.gunzipSync(fs.readFileSync(diagonal))),raw=Buffer.from(after.terrain_cm,'base64');assert.equal(raw.readInt16LE(0),345);raw.writeInt16LE(200,0);assert.equal(raw.toString('base64'),before.terrain_cm);delete before.terrain_cm;delete after.terrain_cm;assert.deepEqual(after,before);
   assert.equal(packTerrainCorners(root).correctedSamples,0,'terrain corner correction is idempotent');
   // Conflicting measured source corners are withheld, never averaged.
   const fine2=write(0,1,false,[[128,0,346]]);const unchanged2=fs.readFileSync(fine2),prior=fs.readFileSync(diagonal);assert.equal(packTerrainCorners(root).withheldCoordinates,1);assert.deepEqual(fs.readFileSync(diagonal),prior);assert.deepEqual(fs.readFileSync(fine2),unchanged2);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
 console.log('Fine-source-only publication terrain corner alignment passed');
}

// Native 8m publication archive: strict checksum, unchanged fine LiDAR,
// exact shared border anchors and coverage fail-closed after owner trim.
{
 const fs=await import('node:fs'),path=await import('node:path'),os=await import('node:os'),zip=await import('node:zlib'),{createHash}=await import('node:crypto');
 const {terrain8Archive,packTerrain8,validatePublishedTerrain8}=await import('../tools/terrain8_pack.mjs');
 const sha=b=>createHash('sha256').update(b).digest('hex'),root=fs.mkdtempSync(path.join(os.tmpdir(),'roc-source8-')),dir=path.join(root,'detail'),archive=path.join(root,'archive');fs.mkdirSync(dir);fs.mkdirSync(archive);
 const read=p=>JSON.parse(zip.gunzipSync(fs.readFileSync(p)));
 try{
  const grid=Buffer.alloc(33*33*2);for(let j=0;j<33;j++)for(let i=0;i<33;i++)grid.writeInt16LE(i*20+j*10,2*(33*j+i));
  const file='grid8_0_0_256_256.bin.gz';fs.writeFileSync(path.join(archive,file),zip.gzipSync(grid));
  const m={schema:'roc-terrain8-archive/1',grid_m:8,crs:'EPSG:32618',elev_ref_m:150,blocks:[{file,width:33,height:33,bounds_game_m:[0,0,256,256],grid_sha256:sha(grid),raster_sha256:'verified-source'}]},mf=Buffer.from(JSON.stringify(m));fs.writeFileSync(path.join(archive,'manifest.json'),mf);
  const pin={manifest_sha256:sha(mf),expected_blocks:1,expected_retained_coarse_tiles:1,expected_fine_tiles:1,archive_sha:'test'};
  assert.equal(terrain8Archive(archive,pin).blocks.length,1);assert.throws(()=>terrain8Archive(archive,{...pin,manifest_sha256:'wrong'}),/manifest checksum/);
  const make=(x,y,fine)=>{
   const n=fine?129:17,raw=Buffer.alloc(n*n*2);for(let j=0;j<n;j++)for(let i=0;i<n;i++)raw.writeInt16LE(fine?777+j:500,2*(j*n+i));
   const p=path.join(dir,`256_${x/256}_${y/256}.json.gz`),d={id:`256:${x/256}:${y/256}`,grid:fine?2:16,n,origin:[x,y],elev_ref:150,coarseTerrain:!fine,terrain_cm:raw.toString('base64'),landcover:{schema:2,kept:true},heights:{kept:[1,2]}};
   fs.writeFileSync(p,zip.gzipSync(JSON.stringify(d)));return p;
  };
  const originalFine=make(-256,0,true),fineBytes=fs.readFileSync(originalFine),inside=make(0,0,false),outside=make(256,0,false),oldInside=read(inside);
  fs.writeFileSync(path.join(root,'snapshot.json.gz'),zip.gzipSync(JSON.stringify({detail:{coarse_region:{grid_m:16}}})));fs.writeFileSync(path.join(root,'about.json'),JSON.stringify({credits:[]}));
  const report=packTerrain8(root,archive,pin);assert.equal(report.refined_tiles,1);assert.equal(report.fine_tiles_preserved,1);assert.equal(report.fine_aligned_samples,33);assert(report.coarse_border_samples>0);
  const d=read(inside),r=Buffer.from(d.terrain_cm,'base64'),outsideRaw=Buffer.from(read(outside).terrain_cm,'base64');
  assert.equal(d.grid,8);assert.equal(d.n,33);assert.equal(r.readInt16LE(2*(33*9+7)),7*20+9*10,'unchanged exact source interior');
  for(let j=0;j<33;j++){assert.equal(r.readInt16LE(2*j*33),777+j*4,'native fine border authority');if(j%2===0)assert.equal(outsideRaw.readInt16LE(2*(j/2*17)),r.readInt16LE(2*(j*33+32)),'shared original 16m visual-only edge');}
  assert.deepEqual(fs.readFileSync(originalFine),fineBytes);assert.deepEqual(d.landcover,oldInside.landcover);assert.deepEqual(d.heights,oldInside.heights);
  assert.throws(()=>validatePublishedTerrain8(root,pin),/missing source-backed 8m/);fs.unlinkSync(outside);assert.deepEqual(validatePublishedTerrain8(root,pin),{coarse:1,fine:1});
  const damaged=Buffer.from(grid);damaged[2]^=1;fs.writeFileSync(path.join(archive,file),zip.gzipSync(damaged));assert.throws(()=>terrain8Archive(archive,pin),/grid checksum/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
 console.log('Pinned native 8m terrain source, fine seams and fail-closed retained coverage passed');
}

// Bridge decks: a hump from an overhead gantry goes, a real crest stays, and two pieces that meet in mid-air share one height.
{
 const {levelDeck,joinDecks,insideOtherDeck}=await import('../road_grade_core.mjs');
 const line=(x0,step,z)=>z.map((h,i)=>[x0+step*i,0,h]);
 const hump=levelDeck(line(0,4,[8,8,8,8,8,8,12,12,8,8,8,8,8,8]));assert(hump.every(p=>p[2]<=8.01),'gantry hump removed');
 const crest=line(0,4,Array.from({length:41},(_,i)=>8+3*(1-((i-20)/20)**2)));levelDeck(crest).forEach((p,i)=>assert(Math.abs(p[2]-crest[i][2])<=.35,'wide crest kept'));
 const span=(pts)=>({pts,level:pts,half:7}),a=span(line(0,4,[11,11,11,11,11,9])),b=span(line(20,4,[9,11,11,11,11]));
 joinDecks([{sp:a,end:1},{sp:b,end:0}]);
 assert.equal(a.pts.at(-1)[2],11);assert.equal(b.pts[0][2],11);assert.equal(a.pts[0][2],11);
 const main={...span(line(0,4,[11,11,11,11,11,11])),kind:'road'},ramp={...span(line(0,4,[11,11,11,11,11,11]).map(p=>[p[0],6,p[2]])),kind:'road',half:3};
 assert(insideOtherDeck(ramp,[main,ramp],10,3.3,11),'ramp barrier inside the main road goes');assert(!insideOtherDeck(ramp,[main,ramp],10,8.7,11),'outer barrier stays');assert(!insideOtherDeck(ramp,[main,ramp],10,3.3,17),'a deck passing over keeps its barriers');
 console.log('Bridge humps and mid-air joints passed');
}
// A real fine-to-coarse seam can have a two-metre internal fine vertex
// between identical 8m anchors. Refine only edge triangles, never change
// the native 8m source height or the exact fine border.
{
 const {seamCellTriangles,terrainNeedsSeamConform}=await import('../road_grade_core.mjs');
 const H=new Float32Array(33*33),edge=Array.from({length:129},(_,i)=>i===1?.8:i===2?1.94:i===3?.6:0);
 const t={x0:0,y0:0,grid:8,n:33,h:H,meshStep:1,fineEdges:{stride:2,left:{grid:2,h:edge}}};
 const seam=seamCellTriangles(t,0,0);
 assert(seam&&seam.length>2);
 assert.equal(seamCellTriangles(t,1,0),null);
 assert.equal(terrainMeshHeight(t,0,4),1.94);
 assert.equal(terrainMeshHeight(t,8,4),0);
 assert.equal(H[0],0);assert.equal(H[33],0);
 const fine={x0:-256,y0:0,grid:2,n:129,meshStep:2,h:new Float32Array(129*129)};
 for(let j=0;j<129;j++)fine.h[j*129+128]=edge[j];
 for(let y=0;y<=8;y+=.125)assert(Math.abs(terrainMeshHeight(t,0,y)-terrainMeshHeight(fine,0,y,2))<1e-6);
 const area=poly=>Math.abs(poly.reduce((s,a,i)=>{const b=poly[(i+1)%poly.length];return s+a[0]*b[1]-a[1]*b[0]},0))/2;
 assert.equal(seam.reduce((s,tri)=>s+area(tri),0),64);
 const road=[[0,0],[8,7],[0,8]],pieces=conformTerrainTriangle(road,0,0,8,t);
 assert(terrainNeedsSeamConform(t,road));
 assert(Math.abs(pieces.reduce((s,tri)=>s+area(tri),0)-area(road))<1e-6);
 assert(pieces.some(tri=>tri.some(([x,y])=>Math.abs(x)<1e-7&&Math.abs(y-4)<1e-7)));
 const high={...t,fineEdges:{...t.fineEdges,stride:1}};
 assert.equal(terrainMeshHeight(high,0,2),.8);
 console.log('Fine/coarse seam partition, unchanged source samples, exact dual-resolution border and road conform passed');
}
