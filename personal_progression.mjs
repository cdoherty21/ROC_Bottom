// Personal, fictional free-roam wallet and current-vehicle services.
// Keep the original wallet key/schema's cash property; receipts and permanent
// palette unlocks live alongside cash so optional rewards cannot pay twice
// across separate game saves. Campaign earnings and company accounts are NOT here.
export const WALLET='roc.wallet.v1';
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9:_-]{1,100}$/.test(v);
const safeMoney=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
const ids=v=>Array.isArray(v)?[...new Set(v.filter(safeId))]:[];
// Genuine colourways of the existing hoodie/fleece, pants and footwear —
// never claim new garment meshes or home furniture.
export const WARDROBE=Object.freeze([
  {id:'default',name:'Original Connor',hoodie:0x366760,jeans:0x37393d,shoe:0x8c5836,price:0},
  {id:'lake-effect',name:'Lake Effect',hoodie:0xd6bd91,jeans:0x2d3642,shoe:0x443428,price:24},
  {id:'flower-city',name:'Flower City',hoodie:0x8e3a53,jeans:0x21272e,shoe:0x61472e,price:28},
  {id:'canal-navy',name:'Canal Navy',hoodie:0x244a78,jeans:0xaaa092,shoe:0x514034,price:32}
].map(Object.freeze));
export const wardrobeById=id=>WARDROBE.find(p=>p.id===id)||null;
export const wardrobeColorsMatch=(a,b)=>!!a&&!!b&&['hoodie','jeans','shoe'].every(k=>a[k]===b[k]);
export function readWallet(raw) {
  let v;try{v=JSON.parse(raw)}catch{}
  const personal=ids(v?.personal),selected=wardrobeById(v?.wardrobe);
  return {cash:safeMoney(v?.cash)?v.cash:60,rewards:ids(v?.rewards),personal,wardrobe:selected&&(selected.id==='default'||personal.includes('wardrobe:'+selected.id))?selected.id:'default'};
}
export class Wallet {
  constructor(store){this.store=store;try{this.state=readWallet(store?.getItem(WALLET))}catch{this.state=readWallet(null)}}
  get cash(){return this.state.cash}
  // Read the latest persisted wallet before each transaction, to retain receipts
  // made by other game components. Never discard a receipt when fines/shop cash change.
  latest(){try{const raw=this.store?.getItem(WALLET);return raw==null?this.state:readWallet(raw)}catch{return null}}
  commit(s){
    try{if(typeof this.store?.setItem!=='function')return false;this.store.setItem(WALLET,JSON.stringify(s));this.state=s;return true}catch{return false}
  }
  adjust(n){
    if(!Number.isFinite(n))return false;
    const prev=this.latest()||this.state,next={...prev,cash:Math.min(1e9,Math.max(0,prev.cash+n))};
    // Legacy money/fee changes remain playable if browser storage is disabled.
    const ok=this.commit(next);if(!ok)this.state=next;return ok;
  }
  hasPersonal(id){return this.state.personal.includes(id)}
  claimReward(id,amount){
    const prev=this.latest();
    if(!prev||!safeId(id)||!safeMoney(amount)||amount<=0)return {ok:false,already:false,cash:this.cash};
    if(prev.rewards.includes(id)){this.state=prev;return {ok:true,already:true,cash:prev.cash}}
    if(!safeMoney(prev.cash+amount))return {ok:false,already:false,cash:prev.cash};
    const next={...prev,cash:prev.cash+amount,rewards:[...prev.rewards,id]};
    const ok=this.commit(next);return {ok,already:false,cash:ok?next.cash:prev.cash}
  }
  unlockPersonal(id,price){
    const prev=this.latest();
    if(!prev||!safeId(id)||!safeMoney(price))return {ok:false,already:false,cash:this.cash};
    if(prev.personal.includes(id)){this.state=prev;return {ok:true,already:true,cash:prev.cash}}
    if(prev.cash<price)return {ok:false,already:false,cash:prev.cash,reason:'cash'};
    const next={...prev,cash:prev.cash-price,personal:[...prev.personal,id]};
    const ok=this.commit(next);return {ok,already:false,cash:ok?next.cash:prev.cash}
  }
  chooseWardrobe(id){
    const prev=this.latest(),p=wardrobeById(id);
    if(!prev||!p)return {ok:false,already:false,cash:this.cash};
    const key='wardrobe:'+id,owned=id==='default'||prev.personal.includes(key),price=owned?0:p.price;
    if(prev.cash<price)return {ok:false,already:false,cash:prev.cash,reason:'cash'};
    if(prev.wardrobe===id&&owned){this.state=prev;return {ok:true,already:true,cash:prev.cash};}
    const next={...prev,cash:prev.cash-price,wardrobe:id,personal:owned?prev.personal:[...prev.personal,key]};
    const ok=this.commit(next);return {ok,already:owned,cash:ok?next.cash:prev.cash};
  }
  spend(price){
    const prev=this.latest();
    if(!prev||!safeMoney(price)||price<=0||prev.cash<price)return false;
    return this.commit({...prev,cash:prev.cash-price});
  }
  refund(price){
    const prev=this.latest();if(!prev||!safeMoney(price)||price<=0||!safeMoney(prev.cash+price))return false;
    return this.commit({...prev,cash:prev.cash+price});
  }
}
export const PALETTES=Object.freeze([
  {id:'slate',name:'Rochester Slate',color:0x39434b,price:28},
  {id:'cream',name:'Canal Cream',color:0xe3d5ba,price:32},
  {id:'forest',name:'Highland Green',color:0x294937,price:40},
  {id:'maroon',name:'Genesee Burgundy',color:0x672d3c,price:48},
  {id:'blue',name:'Ontario Blue',color:0x294b78,price:54}
].map(Object.freeze));
// Don't repaint fixed municipal/utility liveries. Repairs only affect the
// current stopped vehicle (no teleportation, instant new car, free refuel).
export const canPaintKind=kind=>['hatch','sedan','suv','pickup'].includes(kind);
export function serviceReason(c){
  if(!c.enabled)return 'Personal purchases are unavailable in isolated previews.';
  if(c.blocked)return 'Finish your current activity first.';
  if(!c.placed)return 'No current vehicle is parked in the world.';
  if(c.driving||c.busy||!Number.isFinite(c.speed)||Math.abs(c.speed)>.15)return 'Park safely, exit and stand near the vehicle.';
  if(!c.loaded||!Number.isFinite(c.distance)||c.distance>5||!Number.isFinite(c.heightDelta)||Math.abs(c.heightDelta)>1.8)return 'Walk within 16 ft of the parked vehicle at the same ground level.';
  return '';
}
export function repairQuote(health,kind='full'){
  if(!Number.isFinite(health))return null;
  const current=Math.max(0,Math.min(100,health)),target=kind==='patch'?Math.min(100,current+20):100;
  if(target-current<.5)return null;
  return {price:Math.ceil(6+(target-current)*1.15),health:target}
}
const currency=n=>'$'+Math.round(n).toLocaleString('en-US');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,arg,disabled=false)=>'<button type="button" data-action="'+action+'" data-arg="'+esc(arg)+'" '+(disabled?'disabled':'class="primary"')+'>'+esc(label)+'</button>';
export function renderPersonalGarage(c,collectionHTML=""){
  const reason=serviceReason(c),blocked=!!reason;
  const repair=['patch','full'].map(k=>{
    const q=repairQuote(c.health,k),label=k==='patch'?'Roadside patch (+ up to 20%)':'Full repair';
    return q?'<div class="story-card"><b>'+label+'</b><p>Vehicle condition becomes '+Math.round(q.health)+'%.</p><div class="ph-actions">'+button('personal-repair',currency(q.price),k,blocked||c.cash<q.price)+'</div></div>':'';
  }).join('');
  const paint=canPaintKind(c.kind)?PALETTES.map(p=>{
    const owned=c.hasPersonal('paint:'+p.id),active=c.color===p.color;
    return '<div class="story-card"><b><span aria-hidden="true" style="display:inline-block;border:1px solid #526173;border-radius:5px;width:18px;height:18px;background:#'+p.color.toString(16).padStart(6,'0')+';vertical-align:middle;margin-right:8px"></span>'+p.name+'</b><small style="display:block">'+(owned?'Unlocked for future compatible rides':'Permanent palette unlock')+'</small><div class="ph-actions">'+button('personal-paint',active?'Applied':owned?'Apply':currency(p.price)+' · Unlock & apply',p.id,blocked||active||(!owned&&c.cash<p.price))+'</div></div>';
  }).join(''):'<p class="ph-muted">This vehicle class keeps its existing livery.</p>';
  return '<h2 class="ph-h1">My Garage</h2><p class="ph-muted">Use your personal game cash; no real purchases or business funds. Vehicle care applies to the current parked ride. Your collection stores rides individually.</p><div class="ph-bankhero"><small>PERSONAL WALLET</small><h3>'+currency(c.cash)+'</h3><small>Current ride · '+esc(c.name||'Not available')+' · '+(Number.isFinite(c.health)?Math.round(c.health)+'% condition':'—')+'</small></div>'+(reason?'<p class="ph-notice">'+esc(reason)+'</p>':'')+collectionHTML+'<h3>Vehicle care</h3>'+(repair||'<p class="ph-muted">No repair needed.</p>')+'<h3>Paint palette</h3>'+paint+'<p class="ph-muted">Fuel remains free at mapped filling stations. Purchased palettes can be reused without paying again.</p>';
}

export function renderWardrobe(c){
  const active=wardrobeById(c.active)||WARDROBE[0],blocked=!!c.reason;
  const swatch=color=>'<span aria-hidden="true" style="display:inline-block;width:22px;height:22px;border:1px solid #516274;border-radius:5px;margin-right:5px;background:#'+color.toString(16).padStart(6,'0')+'"></span>';
  const rows=WARDROBE.map(p=>{
    const owned=p.id==='default'||c.hasPersonal('wardrobe:'+p.id),selected=p.id===active.id;
    const label=selected?'Selected':owned?'Wear':currency(p.price)+' · Unlock & wear';
    return '<div class="story-card"><b>'+esc(p.name)+'</b><div style="margin-top:7px">'+swatch(p.hoodie)+swatch(p.jeans)+swatch(p.shoe)+'</div><small>'+ (selected?'Saved colorway':owned?'Unlocked':'Permanent colorway unlock')+'</small><div class="ph-actions">'+button('personal-wardrobe-wear',label,p.id,blocked||selected||(!owned&&c.cash<p.price))+'</div></div>';
  }).join('');
  return '<h2 class="ph-h1">Wardrobe</h2><p class="ph-muted">Change the colors of your existing fleece, pants and shoes. No new character model or garment shape. Use third-person view to see your outfit.</p><div class="ph-bankhero"><small>PERSONAL WALLET</small><h3>'+currency(c.cash)+'</h3><small>Saved outfit · '+esc(active.name)+'</small></div>'+(blocked?'<p class="ph-notice">'+esc(c.reason)+'</p>':'')+rows+'<div class="story-card"><b>Home furnishings · Not available</b><p class="ph-muted">The game has public interiors, but no owned residence with editable furniture. No purchase is available.</p></div>';
}
