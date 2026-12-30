// Optional, fictional invitations. Independent of legacy staging IDs, money and story saves.
export const SOCIAL_KEY='roc.social.v1';
const freeze=Object.freeze;
export const SOCIAL_CONTACTS=freeze({
  lena:{min:0,name:'Lauren',look:15},nico:{min:0,name:'Anthony',look:3},wes:{min:0,name:'Wilkie',look:8},
  mick:{min:4,name:'Mario',look:30},hank:{min:12,name:'Greg',look:48},cal:{min:8,name:'Jimmy',look:56},noa:{min:8,name:'Nina',look:61}
});
// These are conversations and small walk-up encounters, not unsupported minigames.
// The candidate markers reuse existing mapped walk sites and are resolved locally before display.
export const SOCIAL_EVENTS=freeze([
  {id:'lauren-walk',contact:'lena',site:'estate',title:'A little fresh air',when:'day',invite:'Fancy getting away from it all for a walk?',lines:['Lauren: I like this part of town.','Lauren: How about leaving the phone alone for a bit?'],choices:[['Spend a few minutes together','Lauren: That sounds lovely.',2],['Dismiss what she is saying','Lauren: I wish you would listen.',-1]]},
  {id:'anthony-checkin',contact:'nico',site:'dispatch',title:'Coffee break',when:'day',invite:'Got a minute to catch up?',lines:['Anthony: Not every conversation has to be about work.','Anthony: What have you been up to?'],choices:[['Ask how he is doing','Anthony: Thanks for asking.',2],['Brush off his question','Anthony: All right. Forget I asked.',-1]]},
  {id:'wilkie-evening',contact:'wes',site:'casino',title:'Off the clock',when:'evening',invite:'Fancy catching up after work?',lines:['Wilkie: Finally, a minute off the bloody clock.','Wilkie: Tell me something funny.'],choices:[['Share a ridiculous local story','Wilkie: Ha! That is priceless.',2],['Say you have to get going','Wilkie: Fair enough.',0]]},
  {id:'mario-cars',contact:'mick',site:'yard',title:'Talking motors',when:'day',invite:'Come chat cars for a minute.',lines:['Mario: You know what I like about cars? Everybody has an opinion.','Mario: Classic or modern?'],choices:[['Let Mario show off his taste','Mario: You have good taste, my friend.',2],['Good looks matter less than reliability','Mario: You are too sensible.',1]]},
  {id:'greg-checkin',contact:'hank',site:'winter',title:'Cold morning',when:'winter',invite:'Stop by if you are out this way.',lines:['Greg: Quite a morning, is it not?','Greg: How is everything going?'],choices:[['Ask how Greg is holding up','Greg: Doing well. I appreciate that.',2],['Wish him a good day','Greg: Same to you.',1]]},
  {id:'jimmy-visit',contact:'cal',site:'diner',title:'A bite to eat',when:'day',visit:true,invite:'Hey, asshole! Want to catch up?',lines:['Jimmy: This weather is fucking ridiculous.','Jimmy: So, what did I miss?'],choices:[['Laugh and catch up','Jimmy: Now that is what I came for.',2],['Keep the reunion brief','Jimmy: All right, see you later.',0]]},
  {id:'nina-visit',contact:'noa',site:'dinner',title:'A quiet moment',when:'day',visit:true,invite:'If you have a minute, let us catch up.',lines:['Nina: Jimmy is still Jimmy.','Nina: How has your week been?'],choices:[['Listen and ask about her week','Nina: Thank you for listening.',2],['Say hello and move on','Nina: See you around.',0]]},
  {id:'local-morning',site:'highway',title:'Morning commuter',when:'morning',name:'Local commuter',look:17,invite:'A local is taking a break before work.',lines:['Commuter: It is nice when the morning is quiet.','Commuter: Do you have a favourite part of Rochester?'],choices:[['Recommend a favourite district','Commuter: I should visit sometime.',0],['Wish them a good day','Commuter: You too.',0]]},
  {id:'local-rain',site:'safe',title:'Waiting out the rain',when:'rain',name:'Local pedestrian',look:28,invite:'A local is waiting for the rain to pass.',lines:['Pedestrian: This rain came out of nowhere!','Pedestrian: At least the city looks good in the wet.'],choices:[['Stop for a weather chat','Pedestrian: Nice talking to you.',0],['Wave goodbye','Pedestrian: Stay dry!',0]]},
  {id:'local-winter',site:'winter',title:'Snow-day chat',when:'winter',name:'Local resident',look:41,invite:'A local has stepped out to enjoy the snow.',lines:['Resident: Rochester always has something to say about winter.'],choices:[['Talk about snowy days','Resident: Here is hoping for a quiet one.',0],['Keep walking','Resident: Take care.',0]]},
  {id:'local-summer',site:'finale',title:'Riverside summer',when:'summer',name:'Local walker',look:36,invite:'A walker is enjoying a summer afternoon.',lines:['Walker: Look at the light on the river!','Walker: It is worth slowing down now and then.'],choices:[['Enjoy the moment','Walker: Exactly.',0],['Wave and move on','Walker: Have a good one.',0]]},
  {id:'local-evening',site:'suburb',title:'Evening stroll',when:'evening',name:'Local walker',look:23,invite:'Someone is out for an evening stroll.',lines:['Walker: The city feels different at this hour.'],choices:[['Pause for a chat','Walker: Enjoy the evening.',0],['Keep walking','Walker: See you.',0]]}
]);
const byId=Object.fromEntries(SOCIAL_EVENTS.map(v=>[v.id,v]));
const clamp=(n,min,max)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):min;
const fresh=()=>({v:1,time:0,offers:[],active:null,history:{},trust:{}});
const valid=id=>typeof id==='string'&&Object.hasOwn(byId,id);
export function readSocial(raw){
  let x;try{x=JSON.parse(raw)}catch{};if(x?.v!==1)return fresh();
  const time=clamp(x.time,0,1e9),history={},trust={};
  for(const id of Object.keys(byId)){const r=x.history?.[id];if(r&&typeof r==='object')history[id]={count:Math.floor(clamp(r.count,0,9999)),after:clamp(r.after,0,1e9)};}
  for(const id of Object.keys(SOCIAL_CONTACTS))trust[id]=Math.round(clamp(x.trust?.[id],-4,12));
  // Missing/invalid entries should initialize neutral, not hostile.
  for(const id of Object.keys(SOCIAL_CONTACTS))if(!Number.isFinite(x.trust?.[id]))trust[id]=0;
  const offers=Array.isArray(x.offers)?[...new Set(x.offers.filter(valid))].slice(0,4):[];
  return {v:1,time,offers,active:valid(x.active)&&offers.includes(x.active)?x.active:null,history,trust};
}
export function socialAvailable(e,ctx){
  if(!e||ctx.preview||ctx.blocked)return false;
  // Legacy preview saves do not establish canonical progress. Only accept an explicitly
  // verified campaign progress capability. Core friends exist from the opening.
  const progress=ctx.canonical===true?clamp(ctx.completed,0,25):0;
  if(e.contact&&progress<SOCIAL_CONTACTS[e.contact].min)return false;
  if(e.visit&&!(ctx.canonical===true&&ctx.visitors===true))return false;
  return true;
}
export function weatherMatches(e,ctx){
  const hour=((Number.isFinite(ctx.hour)?ctx.hour:12)%24+24)%24;
  switch(e.when){
    case 'day':return hour>=8&&hour<19;
    case 'morning':return hour>=6&&hour<10;
    case 'evening':return hour>=17&&hour<23;
    case 'rain':return ctx.weather==='rain'||ctx.rain===true;
    case 'winter':return ctx.season==='winter'||ctx.weather==='snow';
    case 'summer':return ctx.season==='summer'&&hour>=10&&hour<18;
    default:return true;
  }
}
export class SocialWorld{
  constructor(store,sites){this.store=store;this.sites=sites;let raw;try{raw=store?.getItem(SOCIAL_KEY)}catch{}this.state=readSocial(raw);this.scan=0;this.sinceSave=0;}
  save(){try{this.store?.setItem(SOCIAL_KEY,JSON.stringify(this.state));return true}catch{return false}}
  get active(){return byId[this.state.active]||null}
  list(ctx){return this.state.offers.map(id=>byId[id]).filter(e=>socialAvailable(e,ctx));}
  tick(dt,p,ctx,siteReady){
    if(ctx.preview||ctx.blocked||!p.ready)return false;
    const step=clamp(dt,0,.25);this.state.time+=step;this.scan+=step;this.sinceSave+=step;
    if(this.sinceSave>=8){this.sinceSave=0;this.save();}
    if(this.scan<1||this.state.active||this.state.offers.length>=4)return false;
    this.scan=0;
    // One local invitation per scan, no pop-up, no forced timer or notification.
    const list=SOCIAL_EVENTS.filter(e=>!this.state.offers.includes(e.id)&&socialAvailable(e,ctx)&&weatherMatches(e,ctx)&&this.state.time>=(this.state.history[e.id]?.after||0)&&this.sites[e.site]&&siteReady?.(e.site))
      .map(e=>({e,d:Math.hypot(p.x-this.sites[e.site].walk[0],p.y-this.sites[e.site].walk[1])})).filter(v=>v.d<=180).sort((a,b)=>a.d-b.d||a.e.id.localeCompare(b.e.id));
    if(!list.length)return false;
    this.state.offers.push(list[0].e.id);this.save();return true;
  }
  accept(id,ctx){const e=byId[id];if(!e||!this.state.offers.includes(id)||!socialAvailable(e,ctx)||this.state.active&&this.state.active!==id)return false;this.state.active=id;this.save();return true;}
  later(){this.state.active=null;this.save();}
  decline(id){if(!this.state.offers.includes(id))return false;if(this.state.active===id)this.state.active=null;
    this.state.offers=this.state.offers.filter(v=>v!==id);const prev=this.state.history[id]||{count:0};this.state.history[id]={...prev,after:this.state.time+120};this.save();return true;}
  relation(id){const n=this.state.trust[id]||0;return n>=6?'Close':n>=2?'Warm':n<0?'Strained':'Familiar';}
  complete(id,choice,ctx,near){
    const e=byId[id],c=e?.choices[choice];if(!e||this.state.active!==id||!c||!near||!socialAvailable(e,ctx))return null;
    const prev=this.state.history[id]||{count:0};
    const trust=e.contact?clamp((this.state.trust[e.contact]||0)+c[2],-4,12):0;
    if(e.contact)this.state.trust[e.contact]=trust;
    this.state.history[id]={count:Math.min(9999,prev.count+1),after:this.state.time+240};
    this.state.offers=this.state.offers.filter(v=>v!==id);this.state.active=null;this.save();
    return {line:c[1],relationship:e.contact?this.relation(e.contact):null,count:this.state.history[id].count};
  }
}
