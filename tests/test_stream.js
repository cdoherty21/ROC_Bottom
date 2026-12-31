'use strict';
const assert=require('node:assert/strict');
const ChunkStream=require('../world.js');
const meta={id:'test',size:256,chunks:Array.from({length:9},(_,i)=>({id:`256:${i}:0`}))};
let rendered=[],calls=[];
global.fetch=async url=>{calls.push(url);return {ok:true,text:async()=>JSON.stringify({features:[{id:'crossing-road'},{id:url}]})};};
(async()=>{
    const stream=new ChunkStream(meta,{radius:1,max_chunks:3,ram_mb:1,publish_ms:0},features=>rendered=features);
    stream.tick(250,1,20,0); await new Promise(r=>setImmediate(r));
    assert(stream.ready(250,1)); assert(stream.ready(260,1)); assert.equal(rendered.filter(f=>f.id==='crossing-road').length,1);
    assert(calls.every(x=>x.startsWith('/api/chunk?snapshot=test')));
    stream.tick(1030,1,20,0); await new Promise(r=>setImmediate(r));
    assert(!stream.ready(250,1)); assert(stream.ready(1030,1)); assert(stream.cache.size<=3);
    const small=new ChunkStream(meta,{radius:1,max_chunks:3,ram_mb:0,publish_ms:0},()=>{}); small.tick(5,1);await new Promise(r=>setImmediate(r));assert.equal(small.cache.size,0);
    const passive=new ChunkStream(meta,{radius:1,max_chunks:3,ram_mb:1,publish_ms:0},null); passive.tick(250,1,20,0); await new Promise(r=>setImmediate(r)); assert(passive.ready(250,1)); assert(passive.ready(260,1)); assert.equal(passive.publishTimer,null); passive.flush(); passive.tick(1030,1,20,0); await new Promise(r=>setImmediate(r)); assert(!passive.ready(250,1)); assert(passive.ready(1030,1)); assert.equal(passive.publishTimer,null);
    const square={id:'test',size:256,chunks:Array.from({length:9},(_,i)=>({id:`256:${Math.floor(i/3)}:${i%3}`}))}; const forward=new ChunkStream(square,{radius:1,max_chunks:9,ram_mb:1,publish_ms:0},null);
    calls=[]; forward.tick(384,384,50,0); await new Promise(r=>setImmediate(r)); assert(calls[0].includes('256%3A1%3A1')); assert(calls[1].includes('256%3A2%3A1')); assert.equal(forward.target.size,9);
    console.log('Chunk streaming tests passed: local requests, prefetch, deduplication, eviction, memory cap');
})().catch(e=>{console.error(e);process.exitCode=1;});
