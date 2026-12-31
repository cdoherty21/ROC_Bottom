// Source-evidenced ground cover and crown estimates. Preserve surveyed trees.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {createHash} from 'node:crypto';
import {fill,stroke} from './far_pack.mjs';import {vegetationHash as rand} from '../vegetation_core.mjs';
const N=64,PX=4,MASK_N=128,MASK_PX=2;
const gz=f=>JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
const polygons=f=>f.geometry?.type==='Polygon'?[f.geometry.coordinates]:f.geometry?.type==='MultiPolygon'?f.geometry.coordinates:[];
const lines=f=>f.geometry?.type==='LineString'?[f.geometry.coordinates]:f.geometry?.type==='MultiLineString'?f.geometry.coordinates:[];
const WIDE={motorway:16,trunk:14,primary:13,secondary:12,tertiary:11,residential:9,unclassified:9,service:6,footway:3,path:3,cycleway:4,track:5,motorway_link:9,trunk_link:9,primary_link:9};
export const forestClass=c=>[41,42,43,90].includes(c);
export const cropClass=lc=>lc===81?2:lc===82?6:0;
export function sourceReader(s){
 const raw=Buffer.from(s.data,'base64'),tone=s.fieldTone?Buffer.from(s.fieldTone.data,'base64'):null;
 if(tone&&(tone.length!==s.w*s.h||createHash('sha256').update(tone).digest('hex')!==s.fieldTone.sha256))throw Error('Invalid NAIP field tone');
 if(s.schema!=='roc-landcover-source/1'||s.projection!=='EPSG:32618'||s.step!==16||s.originUTM?.[0]!==288925.3201323707||s.originUTM?.[1]!==4781077.059462476||raw.length!==s.w*s.h*2||createHash('sha256').update(raw).digest('hex')!==s.dataSha256)throw Error('Invalid landcover source');
 const ringIn=(x,y,r)=>{let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;};
 const inRegion=(x,y)=>!s.outline||s.outline.some(p=>ringIn(x,y,p[0])&&!p.slice(1).some(r=>ringIn(x,y,r)));
 return (x,y)=>{
   const i=Math.floor((x-s.x0)/s.step),j=Math.floor((y-s.y0)/s.step);if(i<0||j<0||i>=s.w||j>=s.h)return [255,255];const k=(j*s.w+i)*2;
   if(raw[k]===255)return [255,255];
   // Only boundary pixels need precise polygon checking. Interior raster cells
   // remain O(1), and newly inferred crowns cannot leak past the approved line.
   if(s.outline&&(i===0||j===0||i===s.w-1||j===s.h-1||raw[k-2]===255||raw[k+2]===255||raw[k-2*s.w]===255||raw[k+2*s.w]===255||raw[k-2*s.w-2]===255||raw[k-2*s.w+2]===255||raw[k+2*s.w-2]===255||raw[k+2*s.w+2]===255)&&!inRegion(x,y))return [255,255];
   return [raw[k],raw[k+1],tone?.[j*s.w+i]||0];
 };
}
// USDA CDL 2025 (30 m). The existing NLCD field mask is authoritative for
// vegetation placement. Keep crop IDs independent of the historical NAIP tone.
export function cdlReader(c,s){
 const raw=Buffer.from(c.data,'base64');
 if(c.schema!=='roc-cdl-source/1'||c.year!==2025||c.nativeMetres!==30||c.landcoverSha256!==s.dataSha256||['projection','x0','y0','w','h','step'].some(k=>c[k]!==s[k])||c.originUTM.some((v,i)=>v!==s.originUTM[i])||raw.length!==c.w*c.h*2||createHash('sha256').update(raw).digest('hex')!==c.dataSha256)throw Error('Invalid CDL source');
 return (x,y)=>{const i=Math.floor((x-c.x0)/c.step),j=Math.floor((y-c.y0)/c.step);if(i<0||j<0||i>=c.w||j>=c.h)return [0,0];const k=(j*c.w+i)*2;return [raw[k],raw[k+1]];};
}
// No guessed crop identity. Unknown/unsupported CDL categories receive the
// previous source-evidenced terrain colour only, never a fabricated plant.
export const cropModel=code=>code===1?1:code===5?2:[36,37].includes(code)?3:code===176?5:[21,23,24,25,27,28].includes(code)?4:0;
export function cropTile(d,blocked,landcover,known,cdl){
 if(!cdl)return null;const [x0,y0]=d.origin,raw=Buffer.alloc(N*N*2),counts=[0,0,0,0,0,0];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=(j*N+i)*2,x=x0+(i+.5)*PX,y=y0+(j+.5)*PX;if(!landcover[k]||blocked(x,y,1,true))continue;
  const [code,axis]=cdl(x,y),kind=cropModel(code);if(kind){raw[k]=kind;raw[k+1]=axis&15;}
 }
 for(const [x,y,,r] of known){const radius=Math.max(1,r)+1;
  for(let j=Math.max(0,Math.floor((y-radius-y0)/PX));j<=Math.min(N-1,Math.floor((y+radius-y0)/PX));j++)for(let i=Math.max(0,Math.floor((x-radius-x0)/PX));i<=Math.min(N-1,Math.floor((x+radius-x0)/PX));i++){
   if(Math.hypot(x0+(i+.5)*PX-x,y0+(j+.5)*PX-y)<=radius){const k=(j*N+i)*2;raw[k]=raw[k+1]=0;}
  }
 }
 for(let i=0;i<raw.length;i+=2)if(raw[i])counts[raw[i]]++;
 return counts.some(Boolean)?{schema:1,year:2025,n:N,step:PX,cells:raw.toString('base64'),counts}:null;
}
export function landcoverMask(c,x0,y0){
 const blocked=new Uint8Array(MASK_N*MASK_N),rel=r=>r.map(p=>[p[0]-x0,p[1]-y0]),paint=p=>fill(blocked,p,1,MASK_N,MASK_PX),line=(l,w)=>stroke(blocked,l,w,1,MASK_N,MASK_PX);
 for(const s of c.streets||[])if(['road','parking','sidewalk'].includes(s.kind))paint(s.rings);
 for(const f of c.features||[]){
  const tags=f.tags||{};
  if(f.kind==='building'||f.kind==='water'||f.kind==='road'||tags.amenity==='parking'||['runway','taxiway','apron'].includes(tags.aeroway)||tags.railway){
   for(const p of polygons(f)){const q=p.map(rel);paint(q);if(f.kind==='building')for(const r of q)line([...r,r[0]],4);}
   if(f.kind==='road')for(const l of lines(f))line(rel(l),WIDE[tags.highway]||6);
   if(f.kind==='water')for(const l of lines(f))line(rel(l),{river:22,stream:6,canal:22}[tags.waterway]||8);
   if(tags.railway||tags.aeroway)for(const l of lines(f))line(rel(l),tags.aeroway?35:8);
  }
 }
 return (x,y,r=0,edgeOkay=false)=>{const i=Math.floor((x-x0)/MASK_PX),j=Math.floor((y-y0)/MASK_PX),n=Math.ceil(r/MASK_PX);if(i<0||j<0||i>=MASK_N||j>=MASK_N||(!edgeOkay&&(i<n||j<n||i>=MASK_N-n||j>=MASK_N-n)))return true;
 for(let v=Math.max(0,j-n);v<=Math.min(MASK_N-1,j+n);v++)for(let u=Math.max(0,i-n);u<=Math.min(MASK_N-1,i+n);u++)if(blocked[v*MASK_N+u])return true;return false;};
}
export function hedgerowEvidence(sample,x,y,h,r){
 const [lc,tcc]=sample(x,y);if(!cropClass(lc))return true;
 if(h<8||r<2)return false;
 if(tcc>=15&&tcc<=100)return true;
 for(let v=-16;v<=16;v+=16)for(let u=-16;u<=16;u+=16){
  const [n]=sample(x+u,y+v);if(n!==255&&n!==11&&!cropClass(n))return true;
 }
 return false;
}
export function classifyTile(c,d,sample,crownData=null,cdl=null){
 const [x0,y0]=d.origin,blocked=landcoverMask(c,x0,y0),out=Buffer.alloc(N*N*2),trees=[],known=d.trees||[];
 let evidence=0;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=x0+(i+.5)*PX,y=y0+(j+.5)*PX,k=(j*N+i)*2,[lc,tcc,tone]=sample(x,y);
  if(lc===255||lc===250){out[k+1]=255;continue;}evidence++;
  if(lc===11||lc===95||blocked(x,y))continue;
  const crop=cropClass(lc),wood=tcc<=100?tcc:forestClass(lc)?60:0;
  // One packed crop category/tone byte, one canopy density plus woodland bit.
  // 64..127 pasture; 128..255 cultivated; zero means not agriculture.
  const pigment=tone?(tone-1)/254:crop===2?.22:.65;
  out[k]=crop===2?64+Math.round(pigment*63):crop===6?128+Math.round(pigment*127):0;
  out[k+1]=crop?0:forestClass(lc)?128+wood:[21,22,71,52].includes(lc)?wood:0;
 }
 if(!evidence)return null;
 if(crownData!==null){
  const candidates=[];
  for(let k=0;k<crownData.length;k+=4){
   const x=x0+crownData[k]+.5,y=y0+crownData[k+1]+.5,h=crownData[k+2],r=crownData[k+3]/10,[lc]=sample(x,y);
   if(lc===255||lc===11||lc===95||!hedgerowEvidence(sample,x,y,h,r)||blocked(x,y,1)||h<4||r<1.5)continue;
   if(known.some(t=>Math.hypot(x-t[0],y-t[1])<Math.max(3,Math.min(7,(r+t[3])*.65))))continue;
   const a=Math.floor(x),b=Math.floor(y),shape=lc===42?2:lc===43&&rand(a,b,9)<.34?2:rand(a,b,10)<.3?1:0;candidates.push({x,y,h,r,shape,priority:h+rand(a,b,8)*5});
  }
  candidates.sort((a,b)=>b.priority-a.priority||a.x-b.x||a.y-b.y);
  const limit=Math.max(0,256-known.length); // preserve all measured trees, cap only added estimates
  for(const v of candidates){if(trees.length>=limit)break;if(trees.some(t=>Math.hypot(v.x-t[0],v.y-t[1])<3.5))continue;
   trees.push([v.x,v.y,v.h,v.r,0,[v.shape,'CHM v2 crown estimate','','',null]]);}
 }else if(d.coarseTerrain)for(let j=0;j<16;j++)for(let i=0;i<16;i++){
  const a=Math.floor(x0/16)+i,b=Math.floor(y0/16)+j,x=x0+(i+.2+.6*rand(a,b,1))*16,y=y0+(j+.2+.6*rand(a,b,2))*16,[lc,tcc]=sample(x,y),canopy=tcc<=100?tcc:forestClass(lc)?60:0;
  if(lc===255||cropClass(lc)||(!forestClass(lc)&&![21,22,71,52].includes(lc))||canopy<18||rand(a,b,3)>canopy/100*.76)continue;
  const shape=lc===42?2:lc===43&&rand(a,b,9)<.34?2:rand(a,b,10)<.3?1:0,h=10+rand(a,b,4)*9,r=shape===2?h*.20:3.0+rand(a,b,5)*2.2;
  if(blocked(x,y,r+2)||known.some(t=>Math.hypot(x-t[0],y-t[1])<r+Math.min(t[3],6)))continue;
  trees.push([+x.toFixed(1),+y.toFixed(1),+h.toFixed(1),+r.toFixed(1),0,[shape,'TCC density inference','','',null]]);
 }
 const sourceHedges=trees.filter(t=>cropClass(sample(t[0],t[1])[0]));
 for(const [x,y,h,r] of sourceHedges){
  // Fine mask refinement around actual tall CHM peaks in agricultural pixels.
  const i0=Math.max(0,Math.floor((x-r-x0)/PX)),i1=Math.min(N-1,Math.floor((x+r-x0)/PX)),j0=Math.max(0,Math.floor((y-r-y0)/PX)),j1=Math.min(N-1,Math.floor((y+r-y0)/PX));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const k=(j*N+i)*2,xx=x0+(i+.5)*PX,yy=y0+(j+.5)*PX;
   if(out[k]&&Math.hypot(xx-x,yy-y)<=r){out[k]=0;out[k+1]=Math.max(out[k+1],128+65);}
  }
 }
 return {sourceHedges:sourceHedges.length,landcover:{schema:2,n:N,step:PX,cells:out.toString('base64')},crops:cropTile(d,blocked,out,[...known,...trees],cdl),trees,evidence};
}
export function packLandcover(map,source){
 if(!fs.existsSync(source))return {skipped:'no official landcover input'};
 const s=gz(source),sample=sourceReader(s),cdlFile=path.join(path.dirname(source),'cdl-2025.json.gz'),cdl=fs.existsSync(cdlFile)?cdlReader(gz(cdlFile),s):null,cf=path.join(path.dirname(source),'crowns-v2.json.gz'),crowns=fs.existsSync(cf)?gz(cf):null;
 if(crowns&&(crowns.schema!=='roc-crown-source/1'||crowns.sourceGridSha256!==s.dataSha256))throw Error('Invalid CHM source alignment');
 const stats={tiles:0,trees:0,peakTrees:0,peakTiles:0,hedgerowTrees:0,sourceCells:0,bytes:0,cropTiles:0,cropCells:[0,0,0,0,0,0]};
 const region=path.join(map,'regions.json.gz');if(!fs.existsSync(region)||!/Rochester/i.test(gz(region).label||''))return {skipped:'not Rochester'};
 for(const f of fs.readdirSync(path.join(map,'detail'))){
  if(!/^256_-?\d+_-?\d+\.json\.gz$/.test(f))continue;
  const dp=path.join(map,'detail',f),cp=path.join(map,'chunks',f);if(!fs.existsSync(cp))continue;
  const d=gz(dp),c=gz(cp);if(d.landcover)throw Error('Landcover must be packed from pristine detail');
  const key=d.origin.map(v=>v/256).join(':'),hasPeaks=crowns&&Object.hasOwn(crowns.tiles,key),peaks=hasPeaks?Buffer.from(crowns.tiles[key],'base64'):null;
  if(peaks&&peaks.length%4)throw Error('Invalid crown data');
  const r=classifyTile(c,d,sample,peaks,cdl);if(!r)continue;
  const old=fs.statSync(dp).size;d.landcover=r.landcover;if(r.crops){d.crops=r.crops;stats.cropTiles++;r.crops.counts.forEach((v,i)=>stats.cropCells[i]+=v);}if(r.trees.length)d.trees=[...(d.trees||[]),...r.trees];
  const b=zlib.gzipSync(JSON.stringify(d),{level:9});fs.writeFileSync(dp,b);
  stats.tiles++;stats.trees+=r.trees.length;stats.hedgerowTrees+=r.sourceHedges;if(hasPeaks){stats.peakTrees+=r.trees.length;stats.peakTiles++;}stats.sourceCells+=r.evidence;stats.bytes+=b.length-old;
 }
 return stats;
}
