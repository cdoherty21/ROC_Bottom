// Local ROC OS. All communications and websites are fictional, in-game only.
// Own storage key; never write campaign checkpoints, cash, or player coordinates.
export const PHONE_KEY='roc.phone.v1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clampText=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const money=n=>'$'+Math.round(n).toLocaleString('en-US');
const icons={emergency:'<path d="M12 3v18M3 12h18"/>',
  "side-missions":'<path d="M5 4h14v15H5Zm4 4h6M9 12h6M9 16h3"/>',
  social:'<circle cx="8" cy="7" r="3"/><circle cx="16" cy="8" r="2.5"/><path d="M2 20v-3a6 6 0 0 1 12 0v3M14 13a5 5 0 0 1 8 4v3"/>',
  inbox:'<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="M7 9h10m-10 4h7"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  web:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
  maps:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z M9 3v15m6-12v15"/>',
  contacts:'<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
  journal:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  bank:'<path d="m3 8 9-5 9 5H3Zm2 3v6m5-6v6m4-6v6m5-6v6M3 21h18M4 18h16"/>',
  wardrobe:'<path d="m8 4 4 2 4-2 5 5-4 3v8H7v-8L3 9Z"/>',
  personal:'<path d="M4 16v-3l2-5h12l2 5v3M6 16v2m12-2v2M4 13h16M8 13h1m6 0h1"/>',
  notes:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8m-8 4h8m-8 4h5"/>',
  mission:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>'
};
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(icons[id]||icons.inbox)+'</svg>';
const APPS=[['inbox','Messages','#19a968'],['mail','Mail','#287ff4'],['web','Browser','#386db4'],['maps','Maps','#54945c'],['contacts','Contacts','#707988'],['journal','Journal','#b08957'],['bank','Bank','#185b59'],['notes','Notes','#e6a92d'],['personal','My Garage','#47536b'],['wardrobe','Wardrobe','#805166'],['social','Social','#348e81'],['side-missions','Side Missions','#377b86'],['emergency','Emergency','#bc313b']];
const WEB=[
  {id:'frontpage',title:'ROC Daily',url:'roc.daily',tag:'Local news',body:'City desk · Welcome to Rochester. Visit the public places directory and use the map app to find routes. The city keeps moving whether you are on a job or just exploring.',links:['directory','traffic']},
  {id:'directory',title:'City Directory',url:'roc.directory',tag:'Places and navigation',body:'Discover public staging areas and streets in the current playable city. All location pins are drawn from the game map; some campaign regions are represented by provisional staging areas.',links:['traffic','frontpage'],maps:true},
  {id:'traffic',title:'ROC Transit',url:'roc.transit',tag:'Travel information',body:'Plan your route on the city street network. Open Maps and choose a listed public location to get turn-by-turn navigation in the main game. Traffic is simulated in game, not live real-world road conditions.',links:['directory']},
  {id:'work',title:'ROC Workboard',url:'roc.work',tag:'Jobs and receipts',body:'View the Story Bible mission outline in Journal. Available staging previews are launched from the title menu. Jobs are fictional and do not involve real payment.',links:['directory'],app:'journal'},
];
const cleanRows=(rows,valid,max=100)=>Array.isArray(rows)?rows.filter(valid).slice(-max):[];
const trimRow=v=>({to:clampText(v.to,40),body:clampText(v.body,500),reply:clampText(v.reply,500),subject:clampText(v.subject,90),at:Math.max(0,Number(v.at)||0)});
export function readPhone(raw,cast){let s;try{s=JSON.parse(raw)}catch{};s=s?.v===1?s:{};const valid=x=>!!x&&typeof x==='object'&&Object.hasOwn(cast,x.to)&&typeof x.body==='string';
  return {v:1,texts:cleanRows(s.texts,valid).map(trimRow),sent:cleanRows(s.sent,valid,50).map(trimRow),notes:clampText(s.notes,3000)};
}
const btn=(action,label,arg='',classes='')=>'<button type="button" data-action="'+action+'" data-arg="'+esc(arg)+'" class="'+classes+'">'+esc(label)+'</button>';
const avatar=name=>'<span class="ph-avatar">'+esc(name.split(/\W+/).filter(Boolean).map(p=>p[0]).slice(0,2).join('').toUpperCase())+'</span>';
const row=(label,sub,action,arg='',extra='')=>'<button type="button" class="ph-row" data-action="'+action+'" data-arg="'+esc(arg)+'">'+extra+'<span><strong>'+esc(label)+'</strong><small>'+esc(sub)+'</small></span><span class="ph-chevron">›</span></button>';
const app=(a,badge='')=>'<button type="button" class="ph-app" data-tab="'+a[0]+'"><span class="ph-appicon" style="--app:'+a[2]+'">'+icon(a[0])+badge+'</span><span>'+a[1]+'</span></button>';
export const PHONE_SHELL='<section class="story-device"><div class="ph-screen"><div class="ph-status"><span id="ph-time">9:41</span><span class="ph-island" aria-hidden="true"></span><span class="ph-signal">▴▴▴ <span>5G</span> ▰</span></div><header class="ph-nav"><button data-action="home" aria-label="Phone home">‹ Home</button><b id="ph-app-title">ROC OS</b><button data-action="close" aria-label="Close phone">×</button></header><main id="story-content"></main><footer class="ph-system"><button data-action="home" aria-label="Return to home screen"><span></span></button></footer></div></section>';
export const PHONE_CSS=`
#story-phone-btn{position:fixed;bottom:20px;left:16px;z-index:7;background:#151413e8;color:#f7d38e;border:1px solid #c8a56b;border-radius:13px;min-height:42px;padding:8px 15px;font:600 13px system-ui;cursor:pointer;box-shadow:0 4px 16px #0005}
#story-phone-btn .dot{display:inline-block;width:7px;height:7px;background:#f1ba68;border-radius:50%;margin-right:7px}
#story-phone{position:fixed;inset:0;z-index:19;background:#0a0d1055;display:flex;align-items:flex-end;justify-content:flex-end;padding:12px min(3vw,28px);box-sizing:border-box;color:#182335;font:14px/1.45 system-ui}
#story-phone[hidden],#story-phone-btn[hidden]{display:none!important}
.story-device{position:relative;width:min(366px,100%);height:min(696px,calc(100dvh - 24px));box-sizing:border-box;border:2px solid #61676b;border-radius:43px;background:#090d13;padding:7px;box-shadow:0 15px 40px #000b, inset 0 0 0 2px #333a45;overflow:hidden}
.story-device:before{content:'';position:absolute;top:110px;left:0;width:2px;height:42px;background:#9a9ba0}
.ph-screen{position:relative;border-radius:34px;height:100%;overflow:hidden;background:#f5f7fa;display:flex;flex-direction:column;isolation:isolate}
.ph-status{position:relative;height:39px;flex:0 0 39px;display:flex;align-items:center;justify-content:space-between;padding:5px 20px 0;font:700 12px system-ui;box-sizing:border-box;color:#1b2330}
.ph-island{width:82px;height:22px;background:#080a0c;position:absolute;top:8px;left:50%;transform:translateX(-50%);border-radius:20px;box-shadow:inset 0 0 0 1px #292c31}
.ph-signal{white-space:nowrap;letter-spacing:-1px}.ph-signal span{letter-spacing:0;font-size:10px}
.ph-nav{min-height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;border-bottom:1px solid #cbd5e0;background:#f5f7fa;gap:4px}
.ph-nav b{font:700 15px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
.story-device button,.story-device input,.story-device textarea,.story-device select{font:inherit;box-sizing:border-box}.story-device input,.story-device textarea,.story-device select{user-select:text;-webkit-user-select:text;touch-action:manipulation;font-size:16px}
.story-device button{border:0;cursor:pointer;color:#0a539e;background:transparent;min-height:34px;border-radius:8px;padding:6px 8px;font-weight:650}
.story-device button:hover,.story-device button:focus-visible{background:#dae7f7}
.story-device button:focus-visible,.story-device input:focus-visible,.story-device textarea:focus-visible,.story-device select:focus-visible{outline:2px solid #2475d7;outline-offset:1px}
.ph-nav button:last-child{font-size:24px;line-height:24px}
#story-content{flex:1;min-height:0;overflow:auto;padding:13px 14px;scrollbar-width:thin;overscroll-behavior:contain}
.ph-system{height:24px;flex:0 0 24px;display:flex;align-items:center;justify-content:center;background:#f5f7fa}
.ph-system button{height:24px;width:130px;min-height:24px;display:flex;align-items:center;justify-content:center;padding:0}
.ph-system button span{width:92px;height:4px;background:#1b2330;border-radius:8px}
.ph-screen.ph-home{background:radial-gradient(ellipse at 22% 20%,#b88368 0,transparent 39%),radial-gradient(ellipse at 92% 66%,#d18448 0,transparent 47%),linear-gradient(153deg,#172337 4%,#373358 46%,#22374a 100%);color:#fff}
.ph-home .ph-status,.ph-home .ph-nav{color:#fff;background:transparent;border:0}
.ph-home .ph-nav button{color:#fff}.ph-home .ph-nav button:first-child{visibility:hidden}
.ph-home .ph-system{background:transparent}.ph-home .ph-system button span{background:white}
.ph-home .ph-nav button:hover,.ph-home .ph-system button:hover{background:#ffffff20}
.ph-home #story-content{padding:16px 12px}
.ph-hero{color:white;padding:9px 3px 15px}.ph-hero strong{display:block;font:300 clamp(28px,7vw,43px)/1.05 system-ui;letter-spacing:-2px}
.ph-hero small{font-size:12px;opacity:.9}.ph-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px 7px}
.story-device .ph-app{display:flex;flex-direction:column;align-items:center;gap:6px;color:#fff;font:550 10px system-ui;min-width:0;padding:0;background:transparent}
.story-device .ph-app:hover{background:transparent}
.ph-appicon{position:relative;width:clamp(39px,13vw,55px);height:clamp(39px,13vw,55px);border-radius:14px;color:#fff;background:linear-gradient(145deg,#ffffff28,transparent 55%),var(--app);display:grid;place-items:center;box-shadow:0 5px 13px #0004,inset 0 1px 0 #ffffff40}
.ph-appicon svg{width:28px;height:28px}
.ph-badge{position:absolute;right:-3px;top:-4px;border-radius:99px;color:white;background:#e03b53;font:700 11px/18px system-ui;text-align:center;width:18px;height:18px}
.ph-widget{margin:18px 2px 0;border-radius:18px;background:#ffffff20;border:1px solid #fff2;padding:13px;box-shadow:0 6px 15px #0002;text-align:left;color:#fff}
.story-device .ph-widget button{color:#fff;padding:0}
.ph-widget strong,.ph-widget small{display:block}.ph-widget small{opacity:.85}.ph-h1{margin:0 0 14px;font:800 29px/1.1 system-ui;letter-spacing:-.8px}
.story-kicker{font:700 10px system-ui;color:#496275;text-transform:uppercase;letter-spacing:1.2px}
.story-card,.ph-paper{background:white;border:1px solid #dce3ed;border-radius:13px;padding:13px;margin:0 0 10px;box-shadow:0 2px 6px #102f4f08}
.story-card h3{font-size:17px;line-height:1.2;margin:7px 0 9px;color:#172d4c}.story-card p{margin:7px 0}.story-card small,.ph-muted{color:#5b6d82;font-size:12px}
.story-action,.ph-actions{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 0}
.story-device .story-action button,.story-device .ph-actions button{background:#e7eef8;padding:10px 12px;flex:1;min-height:40px}
.story-device button.primary{background:#176cce;color:#fff}
.story-dialogue{border-left:2px solid #2475d7;padding-left:10px;color:#244669}.story-progress{height:5px;border-radius:3px;background:#dce3ed;margin-top:8px;overflow:hidden}.story-progress i{display:block;height:100%;background:#1d79de}
.story-mission{padding:7px 3px;border-bottom:1px solid #dde5ed;font-size:12px}.story-mission.done{color:#147b55}.story-mission.locked{color:#71849a}
.story-device .ph-row{display:flex;align-items:center;text-align:left;gap:10px;width:100%;min-height:61px;padding:9px 4px;border-radius:0;color:#182335;border-bottom:1px solid #d9e2ec}
.ph-row>span:not(.ph-avatar):not(.ph-chevron){min-width:0;flex:1}.ph-row strong,.ph-row small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ph-row strong{font:650 14px system-ui}.ph-row small{font:400 12px/1.5 system-ui;color:#627388}
.ph-avatar{flex:0 0 39px;width:39px;height:39px;border-radius:50%;background:linear-gradient(145deg,#94b1dd,#4975a8);color:#fff;display:grid;place-items:center;font:700 13px system-ui}
.ph-chevron{color:#8b9bb2;font:300 24px system-ui}
.ph-threadhead{display:flex;align-items:center;gap:9px;margin-bottom:14px}.ph-threadhead .ph-avatar{width:34px;height:34px;flex-basis:34px}
.ph-bubble{max-width:88%;padding:10px 12px;border-radius:15px 15px 15px 4px;background:#e4eaf1;white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0;color:#162337}
.ph-bubble.mine{margin-left:auto;background:#1d79df;color:#fff;border-radius:15px 15px 4px 15px}
.ph-form{margin:13px 0;display:grid;gap:8px}.ph-form label{font:600 12px system-ui;color:#4f6077}
.ph-form input,.ph-form select,.ph-form textarea{width:100%;border:1px solid #cdd9e5;border-radius:10px;background:white;min-height:39px;color:#17263c;padding:9px;resize:vertical}
.ph-form textarea{min-height:80px}.ph-form button.primary{min-height:40px}
.ph-address{display:flex;gap:5px;align-items:center;margin:0 0 12px}.ph-address input{min-width:0;flex:1}.ph-address button{padding:7px 9px}
.ph-browserbar{display:flex;justify-content:space-between;gap:5px;margin-top:5px}.ph-web-title{font:800 25px/1.1 system-ui;margin:5px 0 14px}
.ph-website{background:#fff;padding:14px;border-radius:12px;line-height:1.6;border:1px solid #dce3ed}.ph-website p{margin:0 0 10px}
.ph-web-brand{color:#58718c;font:700 10px system-ui;text-transform:uppercase;letter-spacing:1.4px}
.ph-bankhero{background:linear-gradient(145deg,#0b4d4e,#18314e);color:#fff;border-radius:15px;padding:18px;margin-bottom:15px}.ph-bankhero h3{font:700 30px system-ui;margin:5px 0}.ph-bankhero small{color:#c3e5e3}
.ph-notice{padding:9px 10px;background:#fef1cf;border-radius:9px;color:#604713;font-size:12px;margin:8px 0}
@media(max-width:700px){#story-phone{justify-content:center;align-items:center;padding:6px}.story-device{height:min(696px,calc(100dvh - 12px));width:min(366px,calc(100vw - 12px))}#story-phone-btn{bottom:74px;left:8px}}
@media(max-height:540px){.story-device{height:calc(100dvh - 14px);border-radius:28px;padding:5px}.ph-screen{border-radius:22px}.ph-status{height:29px;flex-basis:29px}.ph-island{height:16px;top:5px}.ph-nav{min-height:35px}.ph-hero{padding:3px 3px 11px}.ph-grid{gap:10px 5px}.ph-appicon{width:38px;height:38px;border-radius:10px}.ph-appicon svg{width:22px;height:22px}}
`;
export class PhoneApps {
  constructor(store,cast){this.store=store;this.cast=cast;let raw;try{raw=store?.getItem(PHONE_KEY)}catch{}this.state=readPhone(raw,cast);this.thread=Object.keys(cast)[0];this.mailItem='welcome';this.history=[];this.historyAt=-1;this.mailMode='inbox';this.notice='';}
  save(){try{this.store?.setItem(PHONE_KEY,JSON.stringify(this.state))}catch{}}
  contacts(ctx){const initial=ctx.canonical?['lena','nico','wes','rae','broker',...(ctx.s.index>=4?['mick','brick']:[])]:Object.keys(this.cast).filter(k=>this.cast[k].contact===true);const ids=new Set(initial);for(const m of ctx.missions.slice(0,ctx.s.index+1)){ids.add(m.contact);for(const step of m.steps??[])if(m.id<=ctx.s.index||(m===ctx.m&&ctx.s.active&&m.steps.indexOf(step)<=ctx.s.step)){if(step.actor&&(!ctx.canonical||this.cast[step.actor]?.contact))ids.add(step.actor);}}for(const a of [...this.state.texts,...this.state.sent])if(!ctx.canonical||ids.has(a.to))ids.add(a.to);return [...ids].filter(k=>Object.hasOwn(this.cast,k));}
  text(to,body,ctx){body=clampText(body,500);if(!body||!this.contacts(ctx).includes(to))return false;const active=ctx.enabled&&ctx.m?.contact===to;
    const reply=active?'Got it. Check the mission message for the next steps.':to==='lena'?'Got your message. Take care out there.':to==='nico'?'I hear you. Keep me posted.':'Thanks for checking in. Talk soon.';
    this.state.texts.push({to,body,reply,subject:'',at:Date.now()});this.state.texts=this.state.texts.slice(-100);this.thread=to;this.save();return true;}
  email(to,subject,body,ctx){subject=clampText(subject,90);body=clampText(body,500);if(!body||!subject||!this.contacts(ctx).includes(to))return false;this.state.sent.push({to,subject,body,reply:'',at:Date.now()});this.state.sent=this.state.sent.slice(-50);this.save();this.mailMode='sent';return true;}
  mails(ctx){return [{id:'welcome',from:'ROC OS',subject:'Welcome to ROC Mail',body:'Your in-game phone is ready. Messages, navigation, local websites and contract receipts work offline. This is fictional mail, not a connection to the real internet.'},...ctx.missions.slice(0,ctx.s.index).filter(m=>m.reward>0).map(m=>({id:String(m.id),from:'ROC Workboard',subject:'Receipt · '+m.title,body:'Completed contract: '+m.title+'. Campaign earnings credited: '+money(m.reward)+'. This is an in-game receipt only.'}))].reverse();}
  browse(input){const q=clampText(input,160).toLowerCase().replace(/^https?:\/\//,'').replace(/\/$/,'');if(!q)return false;const page=WEB.find(p=>p.id===q||p.url===q||p.title.toLowerCase()===q);const target=page?{id:page.id}:{query:q};this.history=this.history.slice(0,this.historyAt+1);this.history.push(target);if(this.history.length>30)this.history.shift();this.historyAt=this.history.length-1;return true;}
  back(dir){const at=this.historyAt+dir;if(at<0||at>=this.history.length)return false;this.historyAt=at;return true;}
  action(name,arg,ctx){if(name==='thread'&&this.contacts(ctx).includes(arg)){this.thread=arg;return 'thread';}
    if(name==='mail-item'){this.mailItem=arg;return 'mail-detail';}if(name==='mail-compose'){this.mailMode='inbox';return 'compose';}if(name==='mail-mode'){this.mailMode=arg==='sent'?'sent':'inbox';return 'mail';}
    if(name==='browse'){this.browse(arg);return 'web';}if(name==='web-back'){this.back(-1);return 'web';}if(name==='web-forward'){this.back(1);return 'web';}return null;}
  submit(form,ctx){const f=new FormData(form);switch(form.dataset.form){case 'text':return this.text(this.thread,f.get('body'),ctx)?'thread':null;case 'email':return this.email(f.get('to'),f.get('subject'),f.get('body'),ctx)?'mail':null;case 'web':return this.browse(f.get('query'))?'web':null;case 'notes':this.state.notes=clampText(f.get('body'),3000);this.save();this.notice='Note saved on this phone.';return 'notes';}return null;}
  render(view,ctx){const {s,m,missions,enabled,sites}=ctx;const heading=t=>'<h2 class="ph-h1">'+t+'</h2>'; const localBadge='<span class="ph-badge">1</span>';
    if(view==='home')return '<div class="ph-hero"><small>ROC OS · Your city, connected</small><strong>'+esc(ctx.time)+'</strong><small>On device · Rochester</small></div><div class="ph-grid">'+APPS.map(a=>app(a,a[0]==='inbox'&&enabled&&m&&!s.active?localBadge:'')).join('')+'</div><div class="ph-widget"><small>ON THE ROAD</small><strong>'+esc(enabled&&m?m.title:enabled&&ctx.canonical?'Act I complete':'Explore Rochester')+'</strong>'+btn('tab',enabled&&(m||ctx.canonical)?'View mission ›':'Open Maps ›',enabled&&(m||ctx.canonical)?'mission':'maps')+'</div>';
    if(view==='inbox')return heading('Messages')+(enabled&&m?row(this.cast[m.contact].name,s.active?'Current mission · '+m.title:'New mission · '+m.title,'tab','mission',avatar(this.cast[m.contact].name)):'')+this.contacts(ctx).map(id=>{const c=this.cast[id],last=this.state.texts.filter(x=>x.to===id).at(-1);return row(c.name,last?.reply||'Start a conversation','thread',id,avatar(c.name));}).join('')+'<p class="ph-muted">Messages stay inside ROC Bottom.</p>';
    if(view==='thread'){const c=this.cast[this.thread];return '<div class="ph-threadhead">'+avatar(c.name)+'<strong>'+esc(c.name)+'</strong></div>'+btn('tab','‹ Messages','inbox')+(enabled&&m?.contact===this.thread?'<div class="ph-bubble">'+esc(m.summary)+'</div>'+btn('tab','Open mission','mission'):'')+this.state.texts.filter(x=>x.to===this.thread).map(x=>'<div class="ph-bubble mine">'+esc(x.body)+'</div><div class="ph-bubble">'+esc(x.reply)+'</div>').join('')+'<form class="ph-form" data-form="text"><label for="ph-text">Text message</label><input id="ph-text" name="body" maxlength="500" required autocomplete="off" placeholder="Type a message"><button class="primary">Send message</button></form>';}
    if(view==='emergency')return heading('Emergency services')+'<p class="ph-notice">Fictional game calls only. No real emergency services are contacted.</p>'+row('Fire service','Report a fire or request a response','emergency-call','fire')+row('Police assistance','Request an in-game officer','emergency-call','police-assist')+(ctx.emergency?'<p class="ph-muted">'+esc(ctx.emergency.state)+'</p>':'');
    if(view==='contacts')return heading('Contacts')+this.contacts(ctx).map(id=>row(this.cast[id].name,this.cast[id].role,'thread',id,avatar(this.cast[id].name))).join('');
    if(view==='mail'){const sent=this.mailMode==='sent',all=sent?this.state.sent.map((a,i)=>({id:'sent-'+i,from:'To: '+this.cast[a.to].name,subject:a.subject})).reverse():this.mails(ctx);return heading('Mail')+'<div class="ph-actions">'+btn('mail-mode','Inbox','inbox',sent?'':'primary')+btn('mail-mode','Sent','sent',sent?'primary':'')+btn('mail-compose','Compose')+'</div>'+all.map(a=>row(a.subject,a.from,'mail-item',a.id)).join('')+(all.length?'':'<p class="ph-muted">No sent mail yet.</p>');}
    if(view==='mail-detail'){const id=this.mailItem,a=id.startsWith('sent-')?this.state.sent[Number(id.slice(5))]:this.mails(ctx).find(x=>x.id===id);if(!a)return '<p>Mail no longer exists.</p>'+btn('tab','Back to Mail','mail');return btn('tab','‹ Mail','mail')+'<article class="ph-paper"><small class="ph-muted">'+esc(a.from||('To: '+this.cast[a.to].name))+'</small><h2>'+esc(a.subject)+'</h2><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(a.body)+'</p></article>';}
    if(view==='compose')return heading('New message')+'<form class="ph-form" data-form="email"><label for="ph-to">To</label><select id="ph-to" name="to">'+this.contacts(ctx).map(id=>'<option value="'+esc(id)+'">'+esc(this.cast[id].name)+'</option>').join('')+'</select><label for="ph-subj">Subject</label><input id="ph-subj" name="subject" maxlength="90" required><label for="ph-body">Message</label><textarea id="ph-body" name="body" maxlength="500" required></textarea><button class="primary">Send email</button></form><p class="ph-muted">Fictional mailbox; nothing leaves your game.</p>';
    if(view==='web'){if(this.historyAt<0)this.browse('frontpage');const at=this.history[this.historyAt],page=WEB.find(p=>p.id===at.id);const address=page?.url||at.query||'';const matching=WEB.filter(p=>(p.title+' '+p.tag+' '+p.body+' '+p.url).toLowerCase().includes(at.query||''));return '<form class="ph-form ph-address" data-form="web"><input aria-label="Search or enter local website" name="query" value="'+esc(address)+'" required maxlength="160"><button class="primary">Go</button></form><div class="ph-browserbar">'+btn('web-back','‹ Back')+btn('web-forward','Next ›')+btn('browse','⌂ Home','frontpage')+'</div>'+(page?'<article class="ph-website"><div class="ph-web-brand">'+esc(page.url)+'</div><h2 class="ph-web-title">'+esc(page.title)+'</h2><p>'+esc(page.body)+'</p>'+page.links.map(id=>row(WEB.find(x=>x.id===id).title,WEB.find(x=>x.id===id).tag,'browse',id)).join('')+(page.maps?btn('tab','Open Maps','maps'):'')+(page.app?btn('tab','Open Journal',page.app):'')+'</article>':heading('Search results')+'<p class="ph-muted">Local web only. Results for '+esc(at.query)+'</p>'+(matching.length?matching.map(p=>row(p.title,p.url,'browse',p.id)).join(''):'<p>No local pages matched. Try Rochester, work, maps or traffic.</p>'))+'<div class="ph-paper"><small>Favorites</small>'+WEB.map(p=>row(p.title,p.url,'browse',p.id)).join('')+'</div>';}
    if(view==='maps')return heading('Maps')+'<p class="ph-muted">Choose a mapped city location to start GPS. Campaign staging sites are provisional.</p>'+Object.entries(sites).map(([id,p])=>row(p.label,p.street,'place-route',id)).join('');
    if(view==='notes')return heading('Notes')+'<form class="ph-form" data-form="notes"><label for="ph-note">Personal notes</label><textarea id="ph-note" name="body" maxlength="3000" style="min-height:190px" placeholder="Write something...">'+esc(this.state.notes)+'</textarea><button class="primary">Save note</button></form>'+(this.notice?'<p class="ph-notice">'+esc(this.notice)+'</p>':'');
    if(view==='bank')return '<div class="ph-bankhero"><small>ROC BANK · '+(ctx.preview?'Isolated staging preview':'Campaign not yet available')+'</small><h3>'+money(s.earned)+'</h3><small>Fictional currency only · separate from free-roam cash</small></div>'+heading('Activity')+(missions.slice(0,s.index).filter(v=>v.reward>0).map(v=>row(v.title,'+'+money(v.reward),'mail-item',String(v.id))).join('')||'<p class="ph-muted">Completed contract receipts will appear here.</p>');
    return null;
  }
}
export const phoneTitle=view=>({home:'ROC OS',emergency:'Emergency',inbox:'Messages',thread:'Messages',mission:'Mission',mail:'Mail','mail-detail':'Mail',compose:'Compose',web:'Browser',maps:'Maps',contacts:'Contacts',notes:'Notes',bank:'ROC Bank',journal:'Journal',personal:'My Garage',wardrobe:'Wardrobe',social:'Social','side-missions':'Side Missions'}[view]||'ROC OS');
