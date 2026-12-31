// Publication-only coarse terrain refinement. The source and original fine
// LiDAR archives remain immutable; all replaced samples have an exact USGS
// source or an existing authoritative fine LiDAR seam value.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const gz=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
const put=(p,d)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(d),{level:5}));
const key=(x,y)=>x+':'+y;
const edgeNodes=t=>{
 const v=[];for(let i=0;i<t.n;i++){v.push([i,0],[i,t.n-1]);if(i>0&&i<t.n-1)v.push([0,i],[t.n-1,i]);}return v;
};
const cmAt=(t,i,j)=>t.raw.readInt16LE(2*(j*t.n+i));
const setCm=(t,i,j,z)=>t.raw.writeInt16LE(z,2*(j*t.n+i));

export function terrain8Archive(dir,pin){
 const mf=fs.readFileSync(path.join(dir,'manifest.json'));
 if(sha(mf)!==pin.manifest_sha256)throw Error('Pinned terrain8 manifest checksum mismatch');
 const m=JSON.parse(mf);
 if(m.schema!=='roc-terrain8-archive/1'||m.grid_m!==8||m.crs!=='EPSG:32618'||m.elev_ref_m!==150||m.blocks.length!==pin.expected_blocks)throw Error('Invalid terrain8 archive schema');
 const blocks=[];
 for(const r of m.blocks){
  const [x,y,w,h]=r.bounds_game_m;
  if(![x,y,w,h].every(Number.isSafeInteger)||w<=0||h<=0||w%256||h%256||x%256||y%256||r.width!==w/8+1||r.height!==h/8+1||r.file!==`grid8_${x}_${y}_${w}_${h}.bin.gz`)throw Error('Invalid source block geometry');
  const raw=zlib.gunzipSync(fs.readFileSync(path.join(dir,r.file)));
  if(raw.length!==r.width*r.height*2||sha(raw)!==r.grid_sha256)throw Error('Pinned terrain8 source grid checksum mismatch '+r.file);
  blocks.push({...r,x,y,w,h,raw});
 }
 // Validate shared source block samples exactly, including duplicate corners.
 const sourceAt=(b,x,y)=>b.raw.readInt16LE(2*((y-b.y)/8*b.width+(x-b.x)/8));
 for(let i=0;i<blocks.length;i++)for(const b of blocks.slice(i+1)){
  const a=blocks[i],x0=Math.max(a.x,b.x),x1=Math.min(a.x+a.w,b.x+b.w),y0=Math.max(a.y,b.y),y1=Math.min(a.y+a.h,b.y+b.h);
  if(x0>x1||y0>y1)continue;if(x0<x1&&y0<y1)throw Error('Overlapping source block interiors');
  for(let y=y0;y<=y1;y+=8)for(let x=x0;x<=x1;x+=8)if(sourceAt(a,x,y)!==sourceAt(b,x,y))throw Error('Disagreeing USGS source block seam');
 }
 return {manifest:m,blocks,sourceAt};
}

export function packTerrain8(map,archive,pin){
 const a=terrain8Archive(archive,pin),dir=path.join(map,'detail'),tiles=new Map(),fineEdges=new Map(),refinedEdges=new Map();
 const report={schema:'roc-terrain8-publication/1',source_manifest_sha256:pin.manifest_sha256,source_archive_sha:pin.archive_sha??null,source_grid_m:8,source_blocks:a.blocks.length,refined_tiles:0,source_samples:0,fine_aligned_samples:0,coarse_border_samples:0,fine_tiles_preserved:0,max_fine_alignment_cm:0,source_export_sha256:a.manifest.blocks.map(r=>r.raster_sha256)};
 const names=fs.readdirSync(dir).filter(f=>/^256_-?\d+_-?\d+\.json\.gz$/.test(f)).sort();
 for(const name of names){
  const p=path.join(dir,name),d=gz(p),raw=Buffer.from(d.terrain_cm,'base64'),[x,y]=d.origin;
  if(raw.length!==2*d.n*d.n||d.n!==256/d.grid+1||d.elev_ref!=null&&d.elev_ref!==150||x%256||y%256)throw Error('Unsupported terrain tile format '+name);
  const t={p,name,x,y,n:d.n,grid:d.grid,raw,coarse:!!d.coarseTerrain,refined:false,dirty:false};
  tiles.set(key(x,y),t);
  if(!t.coarse){
   report.fine_tiles_preserved++;
   // Only the duplicate global edge samples that a native 8m or 16m tile
   // can share. Conflicting independent fine values are never guessed.
   for(const [i,j] of edgeNodes(t)){
    const X=x+i*t.grid,Y=y+j*t.grid;if(X%8||Y%8)continue;
    const k=key(X,Y),cm=cmAt(t,i,j),prior=fineEdges.get(k);
    fineEdges.set(k,prior===undefined?cm:prior!==cm?NaN:prior);
   }
  }
 }
 for(const t of tiles.values()){
  if(!t.coarse)continue;
  const b=a.blocks.find(r=>t.x>=r.x&&t.y>=r.y&&t.x+256<=r.x+r.w&&t.y+256<=r.y+r.h);if(!b)continue;
  t.n=33;t.grid=8;t.raw=Buffer.alloc(33*33*2);t.refined=t.dirty=true;
  for(let j=0;j<33;j++)for(let i=0;i<33;i++)setCm(t,i,j,a.sourceAt(b,t.x+i*8,t.y+j*8));
  report.refined_tiles++;report.source_samples+=33*33;
  for(const [i,j] of edgeNodes(t)){
   const k=key(t.x+i*8,t.y+j*8),f=fineEdges.get(k),current=cmAt(t,i,j);
   if(f!==undefined){if(!Number.isFinite(f)||f===-32768)throw Error('Conflicting measured fine terrain seam '+k);if(f!==current){setCm(t,i,j,f);report.fine_aligned_samples++;report.max_fine_alignment_cm=Math.max(report.max_fine_alignment_cm,Math.abs(f-current));}}
   const cm=cmAt(t,i,j),prior=refinedEdges.get(k);if(prior!==undefined&&prior!==cm)throw Error('Refined regional terrain seam mismatch '+k);refinedEdges.set(k,cm);
  }
 }
 // Outside the source rectangle, retain the original 16m detail. At the
 // source edge propagate exact shared 16m anchors from the verified 8m
 // source/fine authority so the visual-only far pack cannot overwrite them
 // with a lower-resolution value. No unsupported interpolated edits.
 for(const t of tiles.values())if(t.coarse&&!t.refined){
  for(const [i,j] of edgeNodes(t)){
   const k=key(t.x+i*t.grid,t.y+j*t.grid),cm=refinedEdges.get(k);
   if(cm!==undefined&&cm!==cmAt(t,i,j)){setCm(t,i,j,cm);t.dirty=true;report.coarse_border_samples++;}
  }
 }
 for(const t of tiles.values())if(t.dirty){
  const d=gz(t.p);if(!d.coarseTerrain)throw Error('Fine data must remain byte-identical');
  d.terrain_cm=t.raw.toString('base64');
  if(t.refined){d.grid=8;d.n=33;d.terrain_source='USGS 3DEP National Map 8m aligned source, measured LiDAR seam anchors';d.terrain_refinement={schema:1,manifest_sha256:pin.manifest_sha256,grid_m:8};}
  put(t.p,d);
 }
 const snapFile=path.join(map,'snapshot.json.gz'),snap=gz(snapFile);
 if(!snap.detail?.coarse_region)throw Error('Expected regional terrain metadata');
 Object.assign(snap.detail.coarse_region,{grid_m:8,original_grid_m:16,source:'USGS 3DEP 8m aligned export; original fine LiDAR preserved',source_manifest_sha256:pin.manifest_sha256});
 put(snapFile,snap);
 const aboutFile=path.join(map,'about.json'),about=JSON.parse(fs.readFileSync(aboutFile));
 about.terrain_refinement=report;
 about.credits=[...new Set([...(about.credits||[]),'USGS 3DEP public-domain 8m aligned regional bare-earth elevation; retained original fine LiDAR seam anchors'])];
 fs.writeFileSync(aboutFile,JSON.stringify(about,null,2));
 fs.writeFileSync(path.join(map,'terrain8-refinement.json'),JSON.stringify(report,null,2));
 // A small source receipt travels with the published map; no source rasters
 // or data branch contents are downloaded by a player.
 fs.copyFileSync(path.join(archive,'manifest.json'),path.join(map,'terrain8-source.json'));
 return report;
}

export function validatePublishedTerrain8(map,pin){
 let coarse=0,fine=0;const dir=path.join(map,'detail');
 for(const f of fs.readdirSync(dir).filter(f=>/^256_-?\d+_-?\d+\.json\.gz$/.test(f))){
  const d=gz(path.join(dir,f));
  if(!d.coarseTerrain){fine++;continue;}
  if(d.grid!==8||d.n!==33||d.terrain_refinement?.manifest_sha256!==pin.manifest_sha256)throw Error('Approved playable terrain missing source-backed 8m tile '+f);
  coarse++;
 }
 if(coarse!==pin.expected_retained_coarse_tiles||fine!==pin.expected_fine_tiles)throw Error('Approved playable terrain coverage changed');
 const p=path.join(map,'terrain8-refinement.json'),report=JSON.parse(fs.readFileSync(p));Object.assign(report,{retained_coarse_tiles:coarse,retained_fine_tiles:fine});
 fs.writeFileSync(p,JSON.stringify(report,null,2));
 return {coarse,fine};
}
