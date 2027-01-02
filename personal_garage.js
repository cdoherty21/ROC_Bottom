// A small personal collection, not a business/fleet. One live vehicle holder.
// Fixed titles in the existing wallet prevent repeat charges or duplicate stock.
import {BODIES,bodyFor} from './car_core.js?v=5abae64f22';
import {normalizedFuel,fuelFraction} from './vehicle_fuel.js?v=5abae64f22';
export const GARAGE_STOCK=Object.freeze([
  {id:'sedan',kind:'sedan',variant:0,color:0x39434b,health:100,fuelLitres:30,price:115},
  {id:'crossover',kind:'suv',variant:0,color:0x294b78,health:100,fuelLitres:36,price:170},
  {id:'pickup',kind:'pickup',variant:0,color:0x672d3c,health:100,fuelLitres:47.5,price:225}
].map(Object.freeze));
const kinds=new Set(['hatch','sedan','suv','pickup']), validIds=new Set(['starter',...GARAGE_STOCK.map(p=>p.id)]);
export const titleId=id=>'garage:'+id;
export const garageCompatible=kind=>kinds.has(kind);
export const garageLabel=c=>BODIES[bodyFor(c?.kind,c?.variant)]?.label||'Personal ride';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function carSnapshot(c){
  if(!c||!garageCompatible(c.kind)||!Number.isSafeInteger(c.variant??0)||(c.variant??0)<0||!Number.isInteger(c.color)||c.color<0||c.color>0xffffff||!Number.isFinite(c.health))return null;
  return {kind:c.kind,variant:c.variant??0,color:c.color,health:clamp(c.health,0,100),fuelLitres:normalizedFuel(c.kind,c.fuelLitres,'garage:'+c.kind+':'+(c.variant??0))};
}
export function readGarage(raw){
  const fresh={v:1,slots:{}};
  if(raw?.v!==1)return fresh;
  for(const id of validIds){
    const c=carSnapshot(raw.slots?.[id]),stock=GARAGE_STOCK.find(p=>p.id===id);
    if(!c||stock&&(c.kind!==stock.kind||c.variant!==stock.variant))continue;
    fresh.slots[id]=c;
  }
  return fresh;
}
export function validGarageId(id,garage,car){
  if(!validIds.has(id)||!garage?.slots?.[id])return null;
  const slot=garage.slots[id];
  return slot.kind===car?.kind&&slot.variant===(car?.variant??0)?id:null;
}
export function garageWithCurrent(garage,car){
  const g=readGarage(garage),id=validGarageId(car?.garageId,g,car),snapshot=carSnapshot(car);
  if(id&&snapshot)g.slots[id]=snapshot;
  return g;
}
export function garagePlan(garage,current,action,id,hasTitle){
  const g=garageWithCurrent(garage,current),active=validGarageId(current?.garageId,g,current);
  if(action==='register'){
    if(active||g.slots.starter||!garageCompatible(current?.kind))return null;
    const c=carSnapshot(current);if(!c)return null;
    g.slots.starter=c;
    return {garage:g,id:'starter',vehicle:c,title:titleId('starter'),price:0,register:true};
  }
  const stock=GARAGE_STOCK.find(p=>p.id===id);
  if(action==='buy'){
    // First preserve the player's existing compatible ride before shopping.
    if(!Object.keys(g.slots).length||!stock||g.slots[id])return null;
    const c=carSnapshot(stock);g.slots[id]=c;
    return {garage:g,id,vehicle:c,title:titleId(id),price:stock.price,register:false};
  }
  if(action==='select'&&id!==active&&g.slots[id]&&hasTitle(titleId(id)))return {garage:g,id,vehicle:g.slots[id],title:null,price:0,register:false};
  return null;
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,id,label,disabled=false)=>'<button type="button" data-action="personal-garage-'+action+'" data-arg="'+esc(id)+'" '+(disabled?'disabled':'class="primary"')+'>'+esc(label)+'</button>';
export function renderGarageCollection(g,c,blocked){
  g=garageWithCurrent(g,c.current);
  const active=validGarageId(c.current?.garageId,g,c.current),slots=Object.keys(g.slots),hasTitle=c.hasTitle,canPark=v=>!blocked&&(!c.canPark||c.canPark(v));
  const rows=slots.map(id=>{
    const v=g.slots[id],owned=hasTitle(titleId(id)),fuel=Math.round(fuelFraction(v)*100);
    return '<div class="story-card"><b>'+esc(garageLabel(v))+'</b><small style="display:block">'+(id===active?'Current ride':'Stored')+' · '+Math.round(v.health)+'% condition · '+fuel+'% fuel</small><div class="ph-actions">'+btn('select',id,id===active?'In use':owned?'Retrieve':'Title unavailable',blocked||id===active||!owned||!canPark(v))+'</div></div>';
  }).join('');
  const stock=GARAGE_STOCK.filter(v=>!g.slots[v.id]).map(v=>{
    const paid=hasTitle(titleId(v.id));
    return '<div class="story-card"><b>'+esc(garageLabel(v))+'</b><small style="display:block">New · '+Math.round(fuelFraction(v)*100)+'% fuel</small><div class="ph-actions">'+btn('buy',v.id,paid?'Complete purchase':'$'+v.price+' · Buy & retrieve',blocked||!slots.length||(!paid&&c.cash<v.price)||!canPark(v))+'</div></div>';
  }).join('');
  return '<h3>Personal collection · '+slots.length+' / 4</h3><p class="ph-muted">Register your first ride free. Purchases and retrievals exchange the current parked vehicle at its safe position; owned rides are shelved with their condition, fuel and paint. Unregistered loaners are returned. No physical garage interior or delivery service.</p>'+(!blocked&&!canPark(c.current)?'<p class="ph-notice">Move to open paved parking away from busy roads and stand clear of the car.</p>':'')+
    (!g.slots.starter?'<div class="story-card"><b>Starter title</b><p>Keep the existing compatible ride in your collection.</p><div class="ph-actions">'+btn('register','starter','Register current ride',blocked||!!active||!garageCompatible(c.current?.kind)||!canPark(c.current))+'</div></div>':'')+
    (rows||'<p class="ph-muted">No stored rides yet.</p>')+'<h3>Available vehicles</h3>'+stock+
    '<details class="story-card"><summary>Other personal customization</summary><p class="ph-muted">Open the Wardrobe app to change supported clothing colors. Home furnishings are not available; no purchase is charged.</p></details>';
}
