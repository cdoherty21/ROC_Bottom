// ROC Explorer — independent optional progression. No campaign state or cash.
import {EXPLORER_ITEMS} from './collectibles_data.js?v=5abae64f22';
export {EXPLORER_ITEMS};
export const EXPLORER_KEY='roc.explorer.v1';
export const EXPLORER_SETS=Object.freeze([
 ['postcard','Rochester postcards'],['photo','Old-film photo memories'],
 ['recipe','Fictional plate recipe cards'],['transit','Heritage souvenirs'],
 ['joke','ROC inside-joke tokens'],['arcade','ROC Pocket Arcade cartridges'],
 ['cosmetic','Style & vehicle collectibles'],['gear','Recovery gear vouchers']
].map(Object.freeze));
const itemById=new Map(EXPLORER_ITEMS.map(i=>[i.id,i]));
const photoValid=v=>typeof v==='string'&&v.length<=24000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
const clean=(raw)=>{let value;try{value=JSON.parse(raw)}catch{}const v=value?.v===1?value:{};
 const found=Array.isArray(v.found)?[...new Set(v.found.filter(id=>itemById.has(id)&&(itemById.get(id).set!=='photo'||photoValid(v.photos?.[id]))))]:[];
 const have=new Set(found),used=Array.isArray(v.used)?[...new Set(v.used.filter(id=>have.has(id)&&(itemById.get(id)?.effect||itemById.get(id)?.paint)))]:[];
 const photos={};for(const id of found)if(itemById.get(id).set==='photo'&&photoValid(v.photos?.[id]))photos[id]=v.photos[id];
 const arcade=Array.isArray(v.arcade)?[...new Set(v.arcade.filter(id=>have.has(id)&&itemById.get(id)?.set==='arcade'))]:[];
 return {v:1,found,used,photos,arcade};
};
export function readExplorer(raw){return clean(raw);}
export class Explorer {
 constructor(store){this.store=store;this.state=clean(this.read());}
 read(){try{return this.store?.getItem(EXPLORER_KEY)??null}catch{return null;}}
 sync(){this.state=clean(this.read());return this.state;}
 write(next){try{if(!this.store?.setItem)return false;this.store.setItem(EXPLORER_KEY,JSON.stringify(next));this.state=next;return true;}catch{return false;}}
 has(id){return this.state.found.includes(id);}
 collect(id,photo=null){
  const item=itemById.get(id);if(!item)return false;
  const s=this.sync();if(s.found.includes(id))return false;
  if(item.set==='photo'&&!photoValid(photo))return false;
  return this.write({...s,found:[...s.found,id],photos:item.set==='photo'?{...s.photos,[id]:photo}:s.photos});
 }
 // Call only after the effect target confirms that the voucher is useful.
 // Persist the spend before applying a recovery effect, never duplicate an
 // award on restart. Permanent paint unlocks themselves must be idempotent.
 consume(id){
  const s=this.sync(),i=itemById.get(id);
  if(!i||(!i.effect&&!i.paint)||!s.found.includes(id)||s.used.includes(id))return false;
  return this.write({...s,used:[...s.used,id]});
 }
 clearArcade(id){
  const s=this.sync();
  if(itemById.get(id)?.set!=='arcade'||!s.found.includes(id)||s.arcade.includes(id))return false;
  return this.write({...s,arcade:[...s.arcade,id]});
 }
 grouped(){return EXPLORER_SETS.map(([id,label])=>{const items=EXPLORER_ITEMS.filter(i=>i.set===id),found=items.filter(i=>this.has(i.id));return {id,label,items,found,total:items.length};});}
 districtCounts(){const out=new Map();for(const item of EXPLORER_ITEMS){const q=out.get(item.district)||{district:item.district,total:0,found:0};q.total++;if(this.has(item.id))q.found++;out.set(item.district,q);}return [...out.values()];}
}
export const eligibleExplorerPlayer=p=>!!p?.ready&&!p.driving&&!p.busy&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
// Only a loaded, resolved marker can be collected; includes vertical range to
// stop pickups from above an overpass or below a bridge.
export function nearestExplorerMarker(player,markers,radius=2.8){
 if(!eligibleExplorerPlayer(player))return null;
 let best=null,d=radius;
 for(const m of markers){const k=Math.hypot(player.x-m.x,player.y-m.y);
  if(k<=d&&Math.abs(player.z-m.z)<1.45){d=k;best=m;}}
 return best;
}
export function resolveExplorerMarker(item,{loaded,walkable,surface,ground}){
 // Source anchors on mapped public trails can be used only at the actual
 // source point or very close to it; road-side markers MUST land on sidewalk.
 const max=item.access==='path'?1.5:11;
 for(let r=0;r<=max;r+=.5){const n=r===0?1:16;
  for(let k=0;k<n;k++){const a=k*2*Math.PI/n,x=item.x+r*Math.cos(a),y=item.y+r*Math.sin(a);
   if(!loaded(x,y)||!walkable(x,y))continue;
   const s=surface(x,y);if(s==='vehicle'||(item.access==='sidewalk'&&s!=='sidewalk'))continue;
   const z=ground(x,y);if(Number.isFinite(z))return {...item,x,y,z};
  }
 }
 return null;
}
export const EXPLORER_GEAR=Object.freeze({health:'Restore up to 25 health',armor:'Add up to 25 padding',repair:'Restore up to 30 vehicle health',fuel:'Refill up to 15 litres'});
// Original pocket puzzle: each cartridge unlocks a deterministic short pattern.
// The player repeats an observed color/symbol sequence, no wager, no cash.
export function arcadePattern(id){
 if(itemById.get(id)?.set!=='arcade')return [];
 let seed=2166136261;for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const index=Number(id.slice(-2)),n=3+Math.floor((index-1)/2),out=[];
 for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;out.push((seed>>>16)%4);}
 return out;
}
