// Regional road graph is built off the render thread, only when requested.
'use strict';
self.window=self;
const here=new URL('./',self.location.href),v=new URL(self.location.href).searchParams.get('v');
const asset=rel=>{const u=new URL(rel,here);if(v)u.searchParams.set('v',v);return u.href;};
importScripts(asset('units.js'),asset('region_map.js'),asset('gps_core.js'));
async function packed(rel){
  const r=await fetch(asset('map/'+rel));if(!r.ok)throw Error('Road data unavailable');
  const b=new Uint8Array(await r.arrayBuffer());
  return (b[0]===31&&b[1]===139?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))):new Response(b)).json();
}
let graph,approachGraph,approachMode;
const sourceData=()=>packed('roads.json.gz');
async function getGraph(){
  if(!graph)graph=(async()=>{const [d,r]=await Promise.all([packed('roads.json.gz'),packed('regions.json.gz').catch(()=>null)]);
    const cells=new Set(d.chunks),region=r?new self.RegionMap(r):null;
    return new self.ROCGps.RoadGraph(d.roads,(x,y)=>(!region||region.contains(x,y))&&cells.has(`${d.size}:${Math.floor(x/d.size)}:${Math.floor(y/d.size)}`));})();
  try{return await graph;}catch(e){graph=null;throw e;}
}
async function getApproachGraph(mode){
  if(!['walk','drive'].includes(mode))throw Error('Invalid route mode');
  if(!approachGraph||approachMode!==mode){approachMode=mode;approachGraph=(async()=>{
    const [d,r,airport]=await Promise.all([sourceData(),packed('regions.json.gz').catch(()=>null),fetch(asset('airport_roc.json')).then(r=>{if(!r.ok)throw Error('Public approach data unavailable');return r.json();})]);
    const cells=new Set(d.chunks),region=r?new self.RegionMap(r):null;
    return new self.ROCGps.RoadGraph(d.roads,(x,y)=>(!region||region.contains(x,y))&&cells.has(`${d.size}:${Math.floor(x/d.size)}:${Math.floor(y/d.size)}`),{mode,airport});
  })();}
  const current=approachGraph;try{return await current;}catch(e){if(approachGraph===current)approachGraph=null;throw e;}
}
self.onmessage=async({data:{id,method,args}})=>{
  try{
    if(method==='approach'){const [start,end,mode]=args,g=await getApproachGraph(mode);return self.postMessage({id,result:g.approach(start,end)});}
    if(!['route','search','map','overview'].includes(method))throw Error('Invalid road graph operation');
    const g=await getGraph();self.postMessage({id,result:g[method](...args)});
  }catch(e){self.postMessage({id,error:String(e?.message||e)});}
};
