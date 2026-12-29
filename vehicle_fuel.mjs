// Generic class estimates, not manufacturer specifications. SI: litres, metres, seconds.
export const FUEL_CLASSES=Object.freeze({
 hatch:{tank:45,litres100:6.4,idleLph:.65},sedan:{tank:60,litres100:8.2,idleLph:.85},taxi:{tank:60,litres100:8.7,idleLph:.9},police:{tank:68,litres100:11.2,idleLph:1.2},suv:{tank:72,litres100:10.7,idleLph:1.1},pickup:{tank:95,litres100:13.5,idleLph:1.4},van:{tank:80,litres100:12.2,idleLph:1.35},plow:{tank:150,litres100:27,idleLph:2.6},bus:{tank:280,litres100:38,idleLph:3.1}
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=Number.isFinite;
export const US_GALLON_LITRES=3.785411784,LOW_FUEL=.12;
export const fuelProfile=kind=>FUEL_CLASSES[kind]||FUEL_CLASSES.sedan;
export const fuelCapacity=kind=>fuelProfile(kind).tank;
// Independent seeded value: does not perturb traffic and parked geometry RNG.
function hashUnit(key){let h=2166136261;for(const ch of String(key))h=Math.imul(h^ch.charCodeAt(0),16777619);h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return ((h^(h>>>16))>>>0)/4294967296;}
export function initialFuel(kind,key,min=.08,max=.96){return fuelCapacity(kind)*(min+(max-min)*hashUnit(kind+':'+key));}
export function normalizedFuel(kind,value,key='legacy'){return finite(value)?clamp(value,0,fuelCapacity(kind)):initialFuel(kind,key);}
export function fuelFraction(v){return finite(v?.fuelLitres)?clamp(v.fuelLitres/fuelCapacity(v.kind),0,1):null;}
export function initializeFuel(v,key='legacy'){v.fuelLitres=normalizedFuel(v.kind,v.fuelLitres,key);return v.fuelLitres;}
// Real distance, power load, high-speed drag and stationary idle. No stalled-frame catch-up.
export function fuelUsed(kind,{dt,distance=0,speed=0,load=0,engine=false,rain=false}={}){
 if(!engine||!finite(dt)||dt<=0||dt>.25)return 0;
 const p=fuelProfile(kind),s=finite(speed)?clamp(Math.abs(speed),0,100):0,d=finite(distance)?clamp(distance,0,100*dt):0,t=finite(load)?clamp(load,0,1):0;
 const over=Math.max(0,(s-25)/25),moving=p.litres100*d/100000*(1+.48*t+.30*over*over)*(rain?1.04:1);
 return moving+p.idleLph*dt/3600*Math.max(0,1-s/12)*(1+1.4*t);
}
export function consumeFuel(v,input){const used=fuelUsed(v.kind,input);if(!used||!finite(v.fuelLitres))return 0;const old=clamp(v.fuelLitres,0,fuelCapacity(v.kind));v.fuelLitres=Math.max(0,old-used);return old-v.fuelLitres;}

// Only existing mapped amenity=fuel features. No invented stations.
export function mappedFuelStation(f){
 const t=f?.tags||{};
 if(t.amenity!=='fuel'||t.disused==='yes'||t.abandoned==='yes'||t.access==='private'||t.access==='no'||Number(t.layer)<0||t.indoor==='yes'||!f.points?.length)return null;
 const points=f.points.filter(p=>Array.isArray(p)&&finite(p[0])&&finite(p[1]));if(!points.length)return null;
 return {id:f.id,name:t.name||t.brand||'Mapped fuel station',points};
}
function proximity(x,y,points){
 if(points.length===1)return Math.hypot(x-points[0][0],y-points[0][1]);
 let best=Infinity,inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[j],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
  const k=d?clamp(((x-a[0])*dx+(y-a[1])*dy)/d,0,1):0;
  best=Math.min(best,Math.hypot(x-a[0]-dx*k,y-a[1]-dy*k));
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside&&points.length>2?0:best;
}
// Eligibility includes actual loaded ground grade, so a bridge above the
// station doesn't count. Refuelling is a free simulated convenience.
export function fuelStop(v,stations,{speed,loaded,groundAt}){
 if(!v?.placed||v.health<=0||!finite(speed)||speed<0||speed>.65||!loaded(v.x,v.y)||!finite(v.z)||!finite(v.fuelLitres)||v.fuelLitres>=fuelCapacity(v.kind)-.1)return null;
 const grade=groundAt(v.x,v.y);if(!finite(grade)||Math.abs(v.z-grade)>1.25)return null;
 let best=null,d=18;
 for(const spot of stations){const n=proximity(v.x,v.y,spot.points);if(n<=d){best=spot;d=n;}}
 return best;
}
export function refillAtStation(v,stations,context){const station=fuelStop(v,stations,context);if(!station)return null;v.fuelLitres=fuelCapacity(v.kind);return station;}
