'use strict';
// Player-facing US customary measurements. Physics, geography, route costs,
// exported scene dimensions and saved positions remain in SI.
(function(root){
  const FT=.3048,YD=.9144,MI=1609.344,IN=.0254,LB=.45359237;
  const formatters=new Map();
  const num=(v,d=0)=>{if(!formatters.has(d))formatters.set(d,new Intl.NumberFormat('en-US',{maximumFractionDigits:d}));return formatters.get(d).format(v);};
  const fmt=(value,unit,d=0)=>Number.isFinite(value)?num(value,d)+' '+unit:'—';
  const length=m=>!Number.isFinite(m)?'—':Math.abs(m)<FT?fmt(m/IN,'in',1):fmt(m/FT,'ft',1);
  const distance=m=>!Number.isFinite(m)?'—':Math.abs(m)>=MI/4?fmt(m/MI,'mi',2):Math.abs(m)>=100*YD?fmt(m/YD,'yd'):fmt(m/FT,'ft');
  const speed=mps=>fmt(Math.abs(mps)*3600/MI,'mph');
  const weight=kg=>!Number.isFinite(kg)?'—':Math.abs(kg)<LB?fmt(kg/LB*16,'oz',1):fmt(kg/LB,'lb',Math.abs(kg)<10*LB?1:0);
  const fahrenheit=c=>Number.isFinite(c)?fmt(c*9/5+32,'°F'):'—';
  // The scale bar chooses a *round US length* and converts it back to metres
  // for the canvas, so the label and distance represented are identical.
  function mapScale(maxM){
    if(!Number.isFinite(maxM)||maxM<=0)return null;
    const options=[];
    for(const n of [.1,.2,.5,1,2,5,10])options.push([n*IN,n+' in']);
    for(const n of [1,2,5,10,20,50,100,200])options.push([n*FT,n+' ft']);
    for(const n of [100,200,300,400])options.push([n*YD,n+' yd']);
    for(const n of [.25,.5,1,2,5,10,20,50,100,200,500,1000])options.push([n*MI,n+' mi']);
    if(maxM<.1*IN)return {metres:maxM,label:fmt(maxM/IN,'in',3)};
    const [metres,label]=options.filter(([m])=>m<=maxM).sort((a,b)=>b[0]-a[0])[0];
    return {metres,label};
  }
  const api=Object.freeze({length,distance,speed,weight,fahrenheit,mapScale,
    inches:(m,d=2)=>fmt(m/IN,'in',d)});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.ROCUnits=api;
})(typeof window!=='undefined'?window:typeof module==='undefined'?globalThis:null);
