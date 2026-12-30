import assert from 'node:assert/strict';
import {rasterGroundLights,touchesLight,POOL_RADIUS,WET_REACH} from '../lamp_receiver_core.mjs';
const b=[-16,-16,16,16],res=256,src={x:0,y:0,radius:POOL_RADIUS,reflect:true};
const read=(r,x,y,bounds=b,n=res)=>{const i=Math.floor((x-bounds[0])/(bounds[2]-bounds[0])*n),j=Math.floor((bounds[3]-y)/(bounds[3]-bounds[1])*n);return [...r.rgba.slice(4*(j*n+i),4*(j*n+i)+4)]};
const low=rasterGroundLights([src],b,res,true);
assert.equal(low.used,1);assert(read(low,0,0)[0]>115);assert(read(low,3,0)[0]>15);assert.equal(read(low,6,0)[0],0);
assert.equal(read(low,0,0)[3],0);
// Receiver-only light contains no position/height or triangles. Each
// material samples XZ on its own actual geometry, including curb elevations.
assert.equal(low.rgba.length,res*res*4);
const repeated=rasterGroundLights([src,src,src],b,res,true);assert.equal(read(repeated,0,0)[0],255);
const wet=rasterGroundLights([src],b,res,false),q=read(wet,7,0);
assert.equal(q[0],0);assert.equal(q[3],255);assert(Math.abs((q[1]/255*2-1)*14+7)<.25);assert(Math.abs((q[2]/255*2-1)*14)<.25);
assert.equal(read(wet,15,0)[3],0);
const shop=rasterGroundLights([{...src,radius:2.5,reflect:false}],b,res,false);
assert(read(shop,1,0)[0]>0);assert.equal(read(shop,3,0)[0],0);assert.equal(read(shop,1,0)[3],0);
// The same mapped light crossing a tile boundary paints both receivers,
// independent of whether the lamp and the sampled pavement are in one tile.
const lamp={x:-.2,y:0,radius:POOL_RADIUS},a=[-16,-8,0,8],c=[0,-8,16,8];
assert(touchesLight(lamp,a,true)&&touchesLight(lamp,c,true));
const al=rasterGroundLights([lamp],a,128,true),cl=rasterGroundLights([lamp],c,128,true);
assert(Math.abs(read(al,-.1,0,a,128)[0]-read(cl,.1,0,c,128)[0])<10);
assert(!touchesLight(src,[6,6,16,16],true));assert(touchesLight(src,[6,6,16,16],false));
assert.throws(()=>rasterGroundLights([src],b,513,true));
assert.throws(()=>rasterGroundLights([src],[0,0,0,1],100,true));
const lamps=Array.from({length:40},(_,i)=>({x:3+(i%8)*16,y:3+Math.floor(i/8)*23,reflect:true}));
const start=performance.now();let raster;
for(let i=0;i<10;i++)raster=rasterGroundLights(lamps,[0,0,128,128],233,true);
console.log('Ground-lamp field: radial falloff, wet offsets, shop exclusion, cross-tile, cap PASS; 40-light Low tile average',((performance.now()-start)/10).toFixed(2),'ms, texture',raster.rgba.byteLength,'bytes');
