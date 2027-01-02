// Representative weathering, never a surveyed property condition. Deterministic per building/edge.
import {materialRole} from './medium_building_core.js?v=5abae64f22';
const hash=s=>{let v=2166136261;for(let i=0;i<s.length;i++)v=Math.imul(v^s.charCodeAt(i),16777619);return v>>>0;};
const rand=(s,k)=>hash(s+'|'+k)/4294967296;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function weatherAge(feature,family=''){
  const tags=feature?.tags||{}, year=Number(/^\D{0,3}(\d{4})/.exec(tags.start_date||'')?.[1]||feature?.architecture?.era)||null;
  const modern=/modern|glass|office_midcentury|canopy/.test(family)||/construction/.test(tags.building||'');
  if(year&&year>=1995)return .10;
  if(year&&year>=1970)return .34;
  if(year&&year>=1940)return .50;
  if(year&&year>=1750)return .78;
  if(modern)return .13;
  if(/historic|mill|brick|victorian|colonial|church/.test(family))return .72;
  if(/industrial|warehouse|barn/.test(family))return .62;
  if(/ranch|cape|bungalow|residential|house|garage/.test(family))return .43;
  return .46;
}
export function faceWeather(feature,{family='',style='',a,b,base=0,height=0,street=false,covered=false,adjacent=false,ground=true,protectedModel=false,allowIvy=true}={}){
  const role=materialRole(style)||style, ax=a?.[0]||0,ay=a?.[1]||0, bx=b?.[0]||0,by=b?.[1]||0;
  const len=Math.hypot(bx-ax,by-ay), dx=len?(bx-ax)/len:1,dy=len?(by-ay)/len:0;
  if(protectedModel||!len||!['clapboard','vinyl','weathered','brick','stone','concrete','metal'].includes(role))return null;
  // Rounded world endpoints make the same surface identical across chunk reloads.
  const key=String(feature?.id||'unknown')+'|'+[ax,ay,bx,by].map(n=>Math.round(n*10)).join(',');
  const age=weatherAge(feature,family), exposure=.82+.18*clamp(-dx,0,1), variation=.7+.55*rand(key,'strength');
  const strength=clamp(age*exposure*variation*(covered?.72:1),.06, .95);
  const usable=role==='brick'||role==='stone'||role==='concrete'||role==='clapboard'||role==='weathered';
  const propensity=role==='brick'||role==='stone'? .25 : role==='concrete'?.14 : .10;
  // On masonry, a wall with nearby soil or a side yard is a plausible place for
  // a rooted climber. Glass, modern walls, exposed shop frontage and adjoining
  // party walls are kept clean; no ivy on upper tiers or detached roof pieces.
  const chance=propensity*(.45+.85*age)*(street?.48:1.15);
  const ivy=allowIvy&&usable&&ground&&!protectedModel&&!adjacent&&!covered&&age>=.39&&len>=3.6&&height>=2.1&&rand(key,'ivy')<chance;
  const anchor=len*(rand(key,'side')<.5 ? .17+.13*rand(key,'a') : .70+.13*rand(key,'a'));
  const ivyHeight=ivy?Math.min(height-.24,2.0+4.4*rand(key,'height')):0;
  return {ax,ay,dx,dy,base,anchor,strength,ivyHeight,role,age};
}
// 8 bytes per vertex, centimetre coordinates and a millesimal wear weight.
// Default [0,0,0,0] leaves authored models/ungoverned surfaces untouched.
export function wearVertex(profile,p){
  if(!profile)return [0,0,0,0];
  const local=(p[0]-profile.ax)*profile.dx+(-p[2]-profile.ay)*profile.dy-profile.anchor;
  const enc=(v,scale)=>clamp(Math.round((Number.isFinite(v)?v:0)*scale),-32767,32767)||0;
  return [enc(p[1]-profile.base,100),enc(local,100),enc(profile.strength,1000),enc(profile.ivyHeight,100)];
}
