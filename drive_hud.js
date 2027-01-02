// Compact screen-space telemetry; no world meshes or input interception.
import {chassisSpeed,speedValue} from './driving_core.js?v=5abae64f22';
import {fuelFraction,LOW_FUEL} from './vehicle_fuel.js?v=5abae64f22';
export const HUD_SPEED_UNITS='mph';
export const SPEED_HUD_CSS=`
#roc-speedometer{position:fixed;bottom:28px;right:32px;z-index:7;width:clamp(106px,11vw,132px);padding:7px 9px 8px;box-sizing:border-box;border:1px solid #a9b5c35c;border-radius:7px;background:#09111de8;color:#fff;pointer-events:none;box-shadow:0 4px 16px #0008;user-select:none}
#roc-speedometer[hidden]{display:none!important}
#roc-speedometer .roc-speed-reading{display:flex;align-items:baseline;justify-content:flex-end;gap:5px;margin-bottom:6px}
#roc-speedometer .roc-speed-number{font:900 clamp(26px,3vw,35px)/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.7px;min-width:3ch;text-align:right}
#roc-speedometer .roc-speed-unit{font:800 10px/1 system-ui,sans-serif;letter-spacing:.6px;color:#f6efe1}
#roc-speedometer .roc-gauge-label{display:flex;justify-content:space-between;align-items:center;gap:4px;color:#d4dbe3;font:700 8px/1.1 system-ui,sans-serif;letter-spacing:.55px;margin:5px 0 3px}
#roc-speedometer .roc-gauge-label output{font-variant-numeric:tabular-nums;color:#fff;font-size:9px}
#roc-speedometer .roc-gauge-track{height:5px;border-radius:3px;background:#a6b1be35;overflow:hidden}
#roc-speedometer .roc-gauge-track i{display:block;height:100%;width:0;border-radius:3px;transition:width .12s linear;background:#e5eaf0}
#roc-speedometer .roc-health-fill[data-level=good]{background:#8fd1a1}
#roc-speedometer .roc-health-fill[data-level=warn]{background:#efbd61}
#roc-speedometer .roc-health-fill[data-level=bad]{background:#e57568}
#roc-speedometer .roc-fuel-fill{background:#f5d099}
#roc-speedometer[data-low-fuel=true] .roc-fuel-fill{background:#e57568}
#roc-speedometer[data-low-fuel=true] .roc-fuel-reading{color:#ff9d83}
#roc-speedometer .roc-fuel-scale{display:flex;justify-content:space-between;color:#94a1b1;font:600 8px/1 system-ui,sans-serif;margin-top:3px}
body:has(.gs-screen:not(.gs-hide)) #roc-speedometer,body:has(#gps-map:not([hidden])) #roc-speedometer,body:has(#story-phone:not([hidden])) #roc-speedometer,body:has(#loading:not([hidden])) #roc-speedometer{display:none!important}
 #roc-speedometer .roc-refuel[hidden]{display:none!important}
#roc-speedometer .roc-refuel{display:block;width:100%;margin-top:5px;border:1px solid #d8bc77;border-radius:4px;color:#ffebbb;background:#28333e;font:700 10px system-ui;padding:5px 2px;cursor:pointer;pointer-events:auto}
@media(pointer:coarse){#roc-speedometer{bottom:max(165px,calc(env(safe-area-inset-bottom) + 145px));right:max(14px,env(safe-area-inset-right));width:112px}}
@media(max-width:700px){#roc-speedometer{right:max(16px,env(safe-area-inset-right));max-width:38vw}#roc-speedometer .roc-speed-number{font-size:28px}}
@media(prefers-reduced-motion:reduce){#roc-speedometer .roc-gauge-track i{transition:none}}
`;
export function createSpeedometer(doc=document,units=HUD_SPEED_UNITS,onRefuel=null){
 const actual=units==='kmh'?'kmh':'mph',style=doc.createElement('style');style.textContent=SPEED_HUD_CSS;doc.head.append(style);
 const el=doc.createElement('div');el.id='roc-speedometer';el.hidden=true;el.setAttribute('aria-label','Vehicle telemetry');
 el.innerHTML='<div class="roc-speed-reading"><span class="roc-speed-number">0</span><span class="roc-speed-unit">'+(actual==='kmh'?'KM/H':'MPH')+'</span></div><div class="roc-gauge-label">CAR HEALTH <output class="roc-health-reading">—</output></div><div class="roc-gauge-track roc-health" role="meter" aria-label="Car health" aria-valuemin="0" aria-valuemax="100"><i class="roc-health-fill"></i></div><div class="roc-gauge-label">FUEL <output class="roc-fuel-reading">—</output></div><div class="roc-gauge-track roc-fuel" role="meter" aria-label="Fuel level" aria-valuemin="0" aria-valuemax="100"><i class="roc-fuel-fill"></i></div><div class="roc-fuel-scale"><span>E</span><span>F</span></div><button type="button" class="roc-refuel" hidden>G · REFILL</button>';
 doc.body.append(el);const refuel=el.querySelector('.roc-refuel');if(onRefuel)refuel.onclick=onRefuel;
 const value=el.querySelector('.roc-speed-number'),health=el.querySelector('.roc-health-reading'),fuel=el.querySelector('.roc-fuel-reading'),healthFill=el.querySelector('.roc-health-fill'),fuelFill=el.querySelector('.roc-fuel-fill'),healthMeter=el.querySelector('.roc-health'),fuelMeter=el.querySelector('.roc-fuel');let last=0,lastHealth=undefined,lastFuel=undefined;
 const updateMeter=(meter,fill,reading,n)=>{
   if(n===null){meter.removeAttribute('aria-valuenow');meter.setAttribute('aria-valuetext','Unavailable');fill.style.width='0%';reading.textContent='—';return;}
   meter.setAttribute('aria-valuenow',String(n));meter.removeAttribute('aria-valuetext');fill.style.width=n+'%';reading.textContent=n+'%';
 };
 return {element:el,update(v,visible,station=null){
    el.hidden=!visible;refuel.hidden=!visible||!station||!onRefuel;if(station)refuel.title='Free in-game refill at '+station.name;if(!visible)return;
    const n=speedValue(chassisSpeed(v),actual);if(n!==last){last=n;value.textContent=String(n);}
    const h=Number.isFinite(v?.health)?Math.round(Math.max(0,Math.min(100,v.health))):null;
    const f=fuelFraction(v),pct=f===null?null:Math.round(f*100);
    if(h!==lastHealth){lastHealth=h;updateMeter(healthMeter,healthFill,health,h);healthFill.dataset.level=h>=65?'good':h>=30?'warn':'bad';}
    if(pct!==lastFuel){lastFuel=pct;updateMeter(fuelMeter,fuelFill,fuel,pct);}
    const low=f!==null&&f<=LOW_FUEL;
    if(el.dataset.lowFuel!==String(low))el.dataset.lowFuel=String(low);
    const label=low?(f===0?'EMPTY':'LOW '+pct+'%'):(pct===null?'—':pct+'%');
    if(fuel.textContent!==label)fuel.textContent=label;
 }};
}
