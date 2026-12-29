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
