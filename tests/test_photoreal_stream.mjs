// Execute the real picture-cache code with controllable time and responses,
// reproducing a slow page where the first bitmap arrives well past 45s.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../photoreal3d.js',import.meta.url),'utf8');
const section=src.slice(src.indexOf('const pictures = new Map()'),src.indexOf('const filesOf = name'));
assert(section.includes('function prunePictures'));
function setup(){
  let now=60000,disposed=0,closed=0;
  const requests=new Map();
  class Texture{constructor(image){this.image=image;this.userData={};}dispose(){disposed++;}}
  const context=vm.createContext({
    gpu:'',BASE:'https://fixture.invalid/',V:'',low:true,shared:{},
    THREE:{Texture,NoColorSpace:'linear',SRGBColorSpace:'srgb',RepeatWrapping:0},
    performance:{now:()=>now},console:{info(){}},
    fetch:url=>new Promise(resolve=>{const file=url.split('/').at(-1);requests.set(file,resolve);}),
    createImageBitmap:async()=>({width:1024,height:1024,close(){closed++;}})
  });
  vm.runInContext(section+'\nglobalThis.api={pictures,picture,holdPicture,sharedPictures,prunePictures,retryDelay,shared};',context);
  const answer=(file,ok=true)=>{const r=requests.get(file);assert(r,file);requests.delete(file);r({ok,status:ok?200:503,blob:async()=>({})});};
  return {api:context.api,requests,answer,clock:t=>{now=t;},disposed:()=>disposed,closed:()=>closed};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
{
 const h=setup(),{api}=h;
 const ready=api.sharedPictures();assert.equal(api.sharedPictures(),ready,'single shared in-flight request');
 h.answer('macro.webp');await settle();
 assert(api.pictures.get('macro.webp').tex);
 // The second large texture is very late; the first must not be disposed
 // while the shared Promise.all has not yet recorded its permanent usage.
 h.clock(120001);api.prunePictures(120001);
 assert.equal(h.disposed(),0);assert.equal(api.pictures.get('macro.webp').pending,1);
 h.answer('detail.webp');await ready;
 assert.equal(api.pictures.get('macro.webp').pending,0);assert.equal(api.pictures.get('macro.webp').use,1);
 assert.equal(api.pictures.get('detail.webp').use,1);
 h.clock(200000);api.prunePictures(200000);assert.equal(h.disposed(),0);
 // Ordinary façade texture is pinned through asynchronous model creation.
 const l=api.holdPicture('brick_c.webp',true);h.answer('brick_c.webp');await l.promise;
 h.clock(260000);api.prunePictures(260000);assert(api.pictures.has('brick_c.webp'));
 l.release();api.prunePictures(260002);assert(api.pictures.has('brick_c.webp'));
 h.clock(306000);api.prunePictures(306000);assert(!api.pictures.has('brick_c.webp'));assert.equal(h.disposed(),1);assert.equal(h.closed(),1);
}
{
 const h=setup(),{api}=h;
 const failed=api.sharedPictures();h.answer('macro.webp',false);h.answer('detail.webp');await assert.rejects(failed,/503/);
 assert.equal(api.shared.ready,null);assert(api.shared.retryAt>60000);
 assert.equal(api.pictures.get('detail.webp').pending,0);
 assert(!api.pictures.has('macro.webp'));
 h.clock(api.shared.retryAt+1);const again=api.sharedPictures();h.answer('macro.webp');await again;
 assert.equal(api.shared.fails,0);assert.equal(api.shared.retryAt,0);
 assert.equal(api.pictures.get('macro.webp').use,1);assert.equal(api.pictures.get('detail.webp').use,1);
 assert(api.retryDelay(5)>api.retryDelay(1));assert.equal(api.retryDelay(100),30000);
}
console.log('Photographic stream cache regression passed: slow shared texture, async leases, GC, bounded retry, recovery after temporary failure');
// The conservative lookup must not change any source-photographic clearance
// decision, even across negative-cell boundaries, large margins, clear rings
// and unusually large/unindexed entries.
{
 const section=src.slice(src.indexOf('const COVERAGE_CELL='),src.indexOf('function register(meta)'))+src.slice(src.indexOf('export function photorealCovers'),src.indexOf('export const photorealModels')).replace('export function','function');
 const entries=new Set(), c=vm.createContext({entries});vm.runInContext(section+'\nglobalThis.api={addCoverage,coverageCandidates,photorealCovers};',c);
 const ring=(x,y,w,h)=>[[x-w,y-h],[x+w,y-h],[x+w,y+h],[x-w,y+h],[x-w,y-h]];
 for(let i=0;i<350;i++){
   const x=(i%20-10)*91+(i%3)*.13,y=(Math.floor(i/20)-9)*109-.25,w=2+i%17,h=3+i%11;
   const e={x,y,r:Math.hypot(w,h),meta:{solids:[{ring:ring(x,y,w,h)}],clear:[ring(x+12,y-4,2.3,5)]}};
   entries.add(e);c.api.addCoverage(e);
 }
 const large={x:-128,y:128,r:4800,meta:{solids:[{ring:ring(-128,128,4800,1)}],clear:[]}};entries.add(large);c.api.addCoverage(large);
 function previous(x,y,margin=.8){
   for(const e of entries){if(Math.hypot(e.x-x,e.y-y)>e.reach+margin)continue;
     for(const r of [...e.meta.solids.map(s=>s.ring),...(e.meta.clear||[])]){let inside=false;for(let i=1;i<r.length;i++){
       const [ax,ay]=r[i-1],[bx,by]=r[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
       if(Math.hypot(ax+t*dx-x,ay+t*dy-y)<margin)return true;
       if(ay>y!==by>y&&x<ax+(y-ay)*dx/dy)inside=!inside;
     }if(inside)return true;}
   }return false;
 }
 for(const margin of [0,.2,.8,1.2,20])for(let i=0;i<5000;i++){
   const x=(i*73.772)%2231-1110,y=(i*107.327)%2580-1280;
   assert.equal(c.api.photorealCovers(x,y,margin),previous(x,y,margin),`clearance changed ${x},${y},${margin}`);
 }
 for(const e of entries)for(const [x,y] of e.meta.solids[0].ring)for(const dx of [-.8001,-.8,0,.8,.8001])assert.equal(c.api.photorealCovers(x+dx,y),previous(x+dx,y));
 assert.ok(c.api.coverageCandidates(0,0,.8).length<20,'distant buildings must not participate');
 console.log('Photographic clearance index preserves original polygon/edge decisions over 25,000 queries and boundaries');
}
// A new worker must never skip the correctness probe just because it has a
// compressed extension. Only an observed positive on the same GPU can save a
// second identical direct diagnostic. Unknown/mismatched/failed -> direct.
{
 const section=src.slice(src.indexOf('export async function trusted('),src.indexOf('export async function initPhotoreal(')).replace('export async function','async function').replace("await (plain ||= import('/photoreal_decode.js'))",'mockDecoder');
 for(const fixture of [
  {fp:'GPU A',result:{good:true,fingerprint:'GPU A'},direct:false},
  {fp:'GPU A',result:{good:true,fingerprint:'GPU B'},direct:true},
  {fp:'GPU A',result:{good:false,fingerprint:'GPU A'},direct:true},
  {fp:'GPU A',reject:true,direct:true},
  {fp:null,result:{good:true,fingerprint:'GPU A'},direct:true},
  {fp:'GPU A',result:{good:true,fingerprint:'GPU A'},noWorker:true,direct:true},
 ]){
  let direct=0,workerCalls=0;const ctx=vm.createContext({mockDecoder:{textureProbeFingerprint:()=>fixture.fp,probePackedPicture:()=>{direct++;return {good:false};}},Worker:fixture.noWorker?undefined:function(){},OffscreenCanvas:function(){}});
  vm.runInContext(section+'\nglobalThis.trusted=trusted;',ctx);
  const good=await ctx.trusted('s3tc',{},async()=>{workerCalls++;if(fixture.reject)throw Error('probe unavailable');return fixture.result;});
  assert.equal(good,!fixture.direct);assert.equal(direct,fixture.direct?1:0);
  if(!fixture.fp||fixture.noWorker)assert.equal(workerCalls,0);
 }
 console.log('GPU probe fallback guard passed: same verified fingerprint only, mismatches/client limitations still run direct validation');
}
