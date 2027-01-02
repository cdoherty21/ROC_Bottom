'use strict';
// Shared offline cartography: gameplay, the HUD and ROC Studio use the same road hierarchy.
const MAP_UNITS=typeof module!=='undefined'&&module.exports?require('./units.js'):(typeof window!=='undefined'?window:globalThis).ROCUnits;
const MAP_COLOR = Object.freeze({outside:'#111a20', land:'#233238', city:'#2b3d42',
  water:'#173a51', shore:'#40758b', roof:'#43575c', roofEdge:'#92a6a5',
  minor:'#657675', local:'#8a9b96', arterial:'#a0aea4', main:'#bcc8b9', highway:'#e5cb86', route:'#bd9aff', focus:'#c9ee87', townEdge:'#8d9b94', village:'#62606b', villageEdge:'#f0dfb9', boundary:'#d6b885'});
// Muted, color-blind-considered district palette; strong white/gold road hierarchy remains dominant.
const TOWN_COLOR=Object.freeze({Brighton:'#38565b',Chili:'#38516b','East Rochester':'#66524e',Gates:'#5a5940',Greece:'#365b4d',Henrietta:'#614850',Irondequoit:'#615a3d',Penfield:'#3b566b',Perinton:'#3c5b48',Pittsford:'#635a40',Rochester:'#495961',Webster:'#63505c'});

// Full-screen game atlas styling is opt-in. HUD and Studio keep their
// established road palettes and data resolution.
const ATLAS_COLOR=Object.freeze({outside:'#101a24',land:'#263944',city:'#4a4338',water:'#142d3c',shore:'#426472',roof:'#344957',roofEdge:'#536d77',minor:'#526977',local:'#708493',arterial:'#8e9da5',main:'#a5b2b6',highway:'#e2bd81',townEdge:'#42606e',village:'#394956',villageEdge:'#997576',boundary:'#697d87'});
const ATLAS_TOWNS=Object.freeze({Brighton:'#2e404d',Chili:'#293b46','East Rochester':'#3a4651',Gates:'#2e404a',Greece:'#293e49',Henrietta:'#293b48',Irondequoit:'#30434e',Penfield:'#283b47',Perinton:'#293e49',Pittsford:'#2c4049',Rochester:'#494439',Webster:'#2b3f4a'});
class MapViewport {
  static level(scale) { return scale < .04 ? 0 : scale < .09 ? 1 : scale < .22 ? 2 : scale < .46 ? 3 : 4; }
  static minTier(level){return [3,2,1,0,0][Math.max(0,Math.min(4,level))];}
  constructor(redraw, failure=()=>{}) {
    this.redraw=redraw; this.failure=failure; this.roads=[]; this.buildings=[]; this.key='';
  }
  update(snapshot,bounds,scale,detailLevel=MapViewport.level(scale)) {
    if(!snapshot || !bounds.every(Number.isFinite) || bounds[2]<=bounds[0] || bounds[3]<=bounds[1]) return;
    const level=detailLevel, key=snapshot+':'+level;
    if(this.snapshot!==snapshot){this.snapshot=snapshot;this.roads=[];this.buildings=[];this.key='';}
    const covers=(box)=>box&&bounds.every((v,i)=>i<2?v>=box[i]:v<=box[i]);
    if(this.key===key&&covers(this.bounds)) { clearTimeout(this.timer);this.controller?.abort();this.pendingKey='';return; }
    if(this.pendingKey===key && covers(this.pendingBounds)){clearTimeout(this.timer);return;}
    this.controller?.abort();this.pendingKey='';clearTimeout(this.timer);
    this.timer=setTimeout(async()=>{
      const dx=(bounds[2]-bounds[0])*.18,dy=(bounds[3]-bounds[1])*.18;
      const padded=bounds.map((v,i)=>Math.max(-1e7,Math.min(1e7,v+(i<2?-1:1)*(i%2?dy:dx))));
      this.controller?.abort();const controller=new AbortController();this.controller=controller;
      this.pendingKey=key;this.pendingBounds=padded;
      const query=new URLSearchParams({snapshot, bounds:JSON.stringify(padded),major:level<=1?'1':'0',detail:level===4?'1':'0',level:String(level)});
      try {
        const r=await fetch('/api/gps/map?'+query,{signal:controller.signal}), d=await r.json();
        if(controller.signal.aborted||this.snapshot!==snapshot)return;
        if(!r.ok)throw Error(d.error||'Road data unavailable');
        this.key=key;this.bounds=padded;this.roads=d.roads;this.buildings=d.buildings;this.referenceRoads=d.referenceRoads===true;this.redraw();
      } catch(err) { if(!controller.signal.aborted&&this.snapshot===snapshot)this.failure(err); }
      finally { if(this.controller===controller){this.pendingKey='';this.pendingBounds=null;} }
    },85);
  }
}

class RegionMap {
  constructor(data) {
    this.data=data;
    const prep=items=>(items||[]).map(it=>({...it,boxes:it.polygons.map(p=>RegionMap.box(p[0]))}));
    this.towns=prep(data.towns);this.centers=prep(data.centers);this.water=prep(data.water);this.outline=prep(data.outline?.length?[{polygons:data.outline}]:[]);this.flightOutline=prep(data.flight_outline?.length?[{polygons:data.flight_outline}]:[]);
  }
  static box(ring) { let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const [x,y] of ring){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y);}return [a,b,c,d]; }
  static inside(x,y,ring) {let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
  static hit(items,x,y) {
    for(const it of items)for(let k=0;k<it.polygons.length;k++){
      const [a,b,c,d]=it.boxes[k],poly=it.polygons[k];
      if(x>=a&&x<=c&&y>=b&&y<=d&&RegionMap.inside(x,y,poly[0])&&!poly.slice(1).some(r=>RegionMap.inside(x,y,r)))return it;
    }return null;
  }
  contains(x,y) {return !(this.outline.length||this.towns.length)||!!RegionMap.hit(this.outline.length?this.outline:this.towns,x,y);}
  // The optional shoreline corridor is air-only. Walking, route lookup and
  // fast travel continue using the strict playable land outline.
  containsFlight(x,y){return this.flightOutline.length?!!RegionMap.hit(this.flightOutline,x,y):this.contains(x,y);}
  locate(x,y) {const t=RegionMap.hit(this.towns,x,y),c=RegionMap.hit(this.centers,x,y);return {town:t?.label||null,center:c?.label||null,county:t?.county||null};}
  describe(x,y) {const l=this.locate(x,y);if(!l.town)return 'Outside the planning area';return l.center&&l.center!==l.town?`${RegionMap.title(l.center)} · ${RegionMap.title(l.town)}`:RegionMap.title(l.town);}
  static title(label) {const m=/^(.*) (city|town|village)$/.exec(label||'');return m?`${m[2][0].toUpperCase()+m[2].slice(1)} of ${m[1]}`:label;}
  static fit(bounds,w,h,padding=20) {
    if(!bounds||w<=padding*2||h<=padding*2)return null;
    const [a,b,c,d]=bounds;
    return {center:[(a+c)/2,(b+d)/2],scale:Math.min((w-2*padding)/Math.max(1,c-a),(h-2*padding)/Math.max(1,d-b))};
  }
  static roadClass(highway='') {
    const k=highway.replace(/_link$/,'');
    return k==='motorway'||k==='trunk'?4:k==='primary'||k==='secondary'?3:k==='tertiary'?2:['residential','unclassified','living_street','road'].includes(k)?1:0;
  }
  static roadWidth(tier,scale) {const t=Math.max(0,Math.min(1,(Math.log2(scale)+7)/7));return [.45+.70*t,.55+1.0*t,.78+1.25*t,1.05+1.70*t,1.75+2.6*t][tier];}
  static path(ctx,points,project,close=false) {points.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));if(close)ctx.closePath();}
  static chrome(ctx,w,h,scale,top=16) {
    if(w<220||h<130)return;
    ctx.save();
    const x=w-29,y=top+15;ctx.fillStyle='#101a21';ctx.beginPath();ctx.arc(x,y,17,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='#f1f4ef';ctx.beginPath();ctx.moveTo(x,y-9);ctx.lineTo(x-4,y+3);ctx.lineTo(x,y);ctx.lineTo(x+4,y+3);ctx.closePath();ctx.fill();
    ctx.textAlign='center';ctx.font='700 9px system-ui';ctx.fillText('N',x,y+12);
    const bar=MAP_UNITS.mapScale(89/scale),s=bar.metres*scale,b=h-22,end=w-13,left=end-s;
    ctx.fillStyle='#101a21';ctx.fillRect(left-9,b-14,s+16,27);
    ctx.textAlign='left';ctx.font='600 10px system-ui';ctx.fillStyle='#eef4ee';ctx.fillText(bar.label,left,b-3);
    ctx.strokeStyle='#eef4ee';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,b+2);ctx.lineTo(left,b+6);ctx.lineTo(end,b+6);ctx.lineTo(end,b+2);ctx.stroke();ctx.restore();
  }
  draw(ctx,w,h,project,scale,opts={}) {
    const premium=opts.premium===true&&!opts.minimap,c=premium?ATLAS_COLOR:MAP_COLOR,townColors=premium?ATLAS_TOWNS:TOWN_COLOR;
    const fillItems=(items,fill,stroke)=>{
      if(!items.length)return;ctx.beginPath();
      for(const it of items)for(const poly of it.polygons)for(const ring of poly)RegionMap.path(ctx,ring,project,true);
      ctx.fillStyle=fill;ctx.fill('evenodd');
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
    };
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    ctx.fillStyle=c.outside;ctx.fillRect(0,0,w,h);
    fillItems(this.water.filter(i=>/Ontario/i.test(i.name)),c.water);
    for(const it of this.towns)fillItems([it],townColors[it.name]||c.land,c.townEdge);
    fillItems(this.centers.filter(it=>it.kind==='village'),c.village,c.villageEdge);
    // Rochester/East Rochester use their actual municipal fill, not an invented
    // extra city overlay. Village borders remain visible at every zoom.

    fillItems(this.water.filter(i=>!/Ontario/i.test(i.name)),c.water,c.shore);
    ctx.save();
    if(this.outline.length){ctx.beginPath();for(const it of this.outline)for(const poly of it.polygons)for(const ring of poly)RegionMap.path(ctx,ring,project,true);ctx.clip('evenodd');}
    if(MapViewport.level(scale)===4&&opts.buildings?.length){
      ctx.beginPath();for(const polygon of opts.buildings)for(const ring of polygon)RegionMap.path(ctx,ring,project,true);
      ctx.fillStyle=c.roof;ctx.fill('evenodd');ctx.strokeStyle=c.roofEdge;ctx.lineWidth=.66;ctx.stroke();
    }
    const buckets=[[],[],[],[],[]],level=MapViewport.level(scale),minTier=premium&&level===0?2:MapViewport.minTier(level);
    for(const f of opts.roads||[]){if(!f.points||f.points.length<2)continue;const tier=Number.isInteger(f.mapTier)?f.mapTier:RegionMap.roadClass(f.tags?.highway);if(tier<minTier||tier>4)continue;buckets[tier].push(f);}
    buckets.forEach((group,tier)=>{
      if(!group.length)return;ctx.beginPath();for(const f of group)RegionMap.path(ctx,f.points,project);
      const width=opts.minimap?[.55,1.05,1.45,1.9,2.65][tier]:RegionMap.roadWidth(tier,scale);
      if(premium&&tier===4){ctx.strokeStyle='#101a23';ctx.lineWidth=width+1.7;ctx.globalAlpha=.88;ctx.stroke();}
      ctx.strokeStyle=opts.minimap?['#617577','#bfcdc6','#d0d8ca','#e5e5d1','#dec58b'][tier]:[c.minor,c.local,c.arterial,c.main,c.highway][tier];
      ctx.lineWidth=width;ctx.globalAlpha=opts.minimap?[.45,.82,.88,.95,.92][tier]:premium?[.53,.72,level===0?.42:.80,.88,.98][tier]:[.44,.72,.78,.88,.94][tier];ctx.stroke();
    });ctx.globalAlpha=1;
    if(RegionMap.railVisible===true)RegionMap.drawRail?.(ctx,w,h,project,scale,!!opts.minimap);
    ctx.restore();
    if(this.outline.length){ctx.beginPath();for(const it of this.outline)for(const poly of it.polygons)for(const ring of poly)RegionMap.path(ctx,ring,project,true);ctx.strokeStyle=c.boundary;ctx.lineWidth=premium?1.25:1.65;ctx.stroke();}
    if(opts.labels!==false){
      ctx.textAlign='center';ctx.textBaseline='middle';const placed=premium?[...(opts.reservedLabels||[])]:[];
      const label=(name,at,size,weight,color,pad=10)=>{
        const [x,y]=project(at);if(x<0||y<0||x>w||y>h)return false;
        ctx.font=`${weight} ${size}px system-ui,sans-serif`;const a=ctx.measureText(name).width/2+pad,b=size/2+4;
        const box=[x-a,y-b,x+a,y+b];if(placed.some(p=>p[0]<box[2]&&p[2]>box[0]&&p[1]<box[3]&&p[3]>box[1]))return false;
        placed.push(box);ctx.strokeStyle=premium?'#121c27':'#142227';ctx.lineWidth=premium?3.5:3;ctx.strokeText(name,x,y);ctx.fillStyle=color;ctx.fillText(name,x,y);return true;
      };
      for(const it of this.water)if(/Ontario/.test(it.name)){
        const [x,y,X,Y]=it.boxes[0];label(it.name.toUpperCase(),[(x+X)/2,y+(Y-y)*.45],11,600,'#92c8e2');
      }
      if(scale<.22){
        for(const it of this.centers)if(it.kind==='city')label(it.name.toUpperCase(),it.label_at,premium?17:14,800,'#fff1cf');
        if(opts.townLabels||scale>1/165)for(const it of this.towns)if(it.kind!=='city')label(it.name,it.label_at,premium?12:10,600,'#d5dfd9');
        if(opts.centerLabels||scale>1/110)for(const it of this.centers)if(it.kind==='village'){
          const name=it.name==='East Rochester'?'East Rochester':it.name+' Village';
          label(name,it.label_at,premium?11:9,700,'#f0dfb9',5);
        }
      }
      if(opts.streetLabels&&scale>=.11){
        const seen=new Set();
        for(const bucket of [...buckets].reverse())for(const f of bucket){
          if(!f.name||seen.has(f.name))continue;
          const [a,b]=f.points,len=Math.hypot(a[0]-b[0],a[1]-b[1])*scale;if(len<21)continue;
          if(label(f.name,[(a[0]+b[0])/2,(a[1]+b[1])/2],10,600,'#e1ede8',6))seen.add(f.name);
          if(seen.size>=46)break;
        }
      }
    }
    if(opts.player){
      const [x,y]=project([opts.player.x,opts.player.y]),a=opts.player.heading||0;
      ctx.translate(x,y);ctx.rotate(-a);ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-6,6);ctx.lineTo(-3,0);ctx.lineTo(-6,-6);ctx.closePath();ctx.fillStyle='#dc634d';ctx.fill();ctx.strokeStyle='#ffede3';ctx.lineWidth=1.5;ctx.stroke();
    }
    ctx.restore();
  }
}
if(typeof module!=='undefined') { module.exports=RegionMap;module.exports.MapViewport=MapViewport;module.exports.colors=MAP_COLOR;module.exports.townColors=TOWN_COLOR; }
if(typeof window!=='undefined'){window.RegionMap=RegionMap;window.MapViewport=MapViewport;}
