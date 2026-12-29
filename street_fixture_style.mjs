// Appearance only: source location and object type are never altered.
// The Main Street design reference is a corridor precedent, not an individual
// surveyed style or a claim that every historic fixture is still installed.
const MAIN=/^(east|west) main street$/i;
const ARTERIAL=new Set(['primary','secondary','tertiary','trunk']);
export function streetFixtureStyle(f, road){
 const kind=f.k, observed=['mapillary','osm','dataroc'].includes(f.src);
 if(!observed)return kind;
 // Sibley Square/Main Street public 2019 streetscape reference; narrowly bound
 // to the visible project frontage, not the whole city or private interiors.
 const sibley=road&&MAIN.test(road.name||'')&&road.distance<=20&&f.x>=-855&&f.x<=-675&&f.y>=470&&f.y<=550;
 if(sibley&&kind==='bench')return 'bench_stone';
 if(sibley&&kind==='bin')return 'bin_aggregate';
 if(kind==='lamp'&&road&&road.distance<=22){
   if(sibley)return 'lamp_main';
   if(ARTERIAL.has(road.highway))return 'lamp_road';
   if(['residential','living_street','unclassified'].includes(road.highway))return 'lamp_residential';
 }
 return kind;
}
export const STREET_FIXTURE_BUDGET=Object.freeze({low:20,auto:48});
export function closeFixtureSelection(items,x,y,low=true){
 const cap=STREET_FIXTURE_BUDGET[low?'low':'auto'],r=low?19:32;
 return items.map(item=>({item,d:(item.x-x)**2+(item.y-y)**2})).filter(v=>v.d<r*r).sort((a,b)=>a.d-b.d || String(a.item.id).localeCompare(String(b.item.id))).slice(0,cap).map(v=>v.item);
}
export function fixtureLampHeads(kind,rotation=0){
 // Local +Z towards street. Match glow to the actual visual lens, not the pole.
 const h=kind==='lamp_main'?[[0,4.67,.66]]:kind==='lamp_road'?[[0,6.91,1.55]]:kind==='lamp_residential'?[[0,4.27,0]]:[[-.92,4.435,0],[.92,4.435,0]];
 const c=Math.cos(rotation),s=Math.sin(rotation);
 return h.map(([x,head,z])=>({dx:c*x+s*z,dy:s*x-c*z,head}));
}
