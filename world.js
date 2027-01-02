'use strict';
// Snapshot ID is pinned for the session, so updates cannot mix geometry versions.
class ChunkStream {
  constructor(meta, profile, changed) {
    this.meta=meta; this.profile=profile; this.changed=changed;
    this.index=new Set(meta.chunks.map(c=>c.id)); this.cache=new Map(); this.pending=new Set();
    this.failed=new Map(); this.target=new Set(); this.bytes=0;
    this.publishDelay=profile.publish_ms??80; this.publishTimer=null; this.loads=0; this.errors=0;
  }
  id(x,y) {const s=this.meta.size;return `${s}:${Math.floor(x/s)}:${Math.floor(y/s)}`;}
  ready(x,y) {return this.cache.has(this.id(x,y));}
  tick(x,y,vx=0,vy=0) {
    const s=this.meta.size,r=this.profile.radius, cx=Math.floor(x/s),cy=Math.floor(y/s);
    const ahead=[x+vx*5,y+vy*5]; const ids=[];
    for(let i=cx-r;i<=cx+r;i++)for(let j=cy-r;j<=cy+r;j++){
      const id=`${s}:${i}:${j}`;if(this.index.has(id))ids.push({id,dist:Math.min(Math.hypot(i*s+s/2-x,j*s+s/2-y),Math.hypot(i*s+s/2-ahead[0],j*s+s/2-ahead[1]))});
    }
    ids.sort((a,b)=>a.dist-b.dist);const current=this.id(x,y);ids.sort((a,b)=>Number(b.id===current)-Number(a.id===current));
    this.target=new Set(ids.slice(0,this.profile.max_chunks).map(o=>o.id));
    let dirty=false;
    const now=Date.now();for(const [id,until] of this.failed)if(until<now)this.failed.delete(id); // bounded retry map
    for(const [id,data] of this.cache){if(!this.target.has(id)){this.cache.delete(id);this.bytes-=data.bytes;dirty=true;}}
    if(dirty)this.publish();
    for(const id of this.target){if(this.pending.size>=3)break;if(!this.cache.has(id)&&!this.pending.has(id)&&(this.failed.get(id)||0)<Date.now())this.fetch(id);}
  }
  async fetch(id){
    this.pending.add(id);
    try{
      const res=await fetch(`/api/chunk?snapshot=${this.meta.id}&id=${encodeURIComponent(id)}${this.profile.streets?"&streets=1":""}`);if(!res.ok){let why='';try{why=(await res.json()).error||'';}catch{}throw Error(`HTTP ${res.status}${why?': '+why:''}`);}
      const text=await res.text(),bytes=text.length*6; // conservative JS object overhead estimate
      if(!this.target.has(id))return;
      if(this.bytes+bytes>this.profile.ram_mb*1024**2){this.failed.set(id,Date.now()+5000);return;}
      if(this.cache.size>=this.profile.max_chunks)return;
      const data=JSON.parse(text);
      this.cache.set(id,{features:data.features,streets:data.streets,bytes});this.bytes+=bytes;this.publish();
      this.loads++;
    }catch(e){this.errors++;this.lastError=`${id}: ${e.message||e}`;this.failed.set(id,Date.now()+3000);}finally{this.pending.delete(id);}
  }
  // Coalesce bursts of chunk arrivals: gameplay rebuilds collision grids on each publish.
  publish(){if(typeof this.changed!=='function'||this.publishTimer)return;const run=()=>{this.publishTimer=null;this.flush();};this.publishTimer=this.publishDelay>0?setTimeout(run,this.publishDelay):(queueMicrotask(run),1);}
  flush(){if(typeof this.changed!=='function')return;const unique=new Map();for(const c of this.cache.values())for(const f of c.features)unique.set(f.id,f);this.changed([...unique.values()]);}
}
if(typeof module!=='undefined')module.exports=ChunkStream;
if(typeof window!=='undefined')window.ChunkStream=ChunkStream; // for ES-module pages (play3d.js)
