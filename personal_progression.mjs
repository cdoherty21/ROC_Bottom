// Personal, fictional free-roam wallet and current-vehicle services.
// Keep the original wallet key/schema's cash property; receipts and permanent
// palette unlocks live alongside cash so optional rewards cannot pay twice
// across separate game saves. Campaign earnings and company accounts are NOT here.
export const WALLET='roc.wallet.v1';
const safeId=v=>typeof v==='string'&&/^[A-Za-z0-9:_-]{1,100}$/.test(v);
const safeMoney=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
const ids=v=>Array.isArray(v)?[...new Set(v.filter(safeId))]:[];
export function readWallet(raw) {
  let v;try{v=JSON.parse(raw)}catch{}
  return {cash:safeMoney(v?.cash)?v.cash:60,rewards:ids(v?.rewards),personal:ids(v?.personal)};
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
