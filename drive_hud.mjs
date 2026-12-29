// Screen-space HUD (analogue of an Unreal UMG widget). It never receives input,
// draws on no world geometry, and updates the DOM only when the integer changes.
import {chassisSpeed,speedValue} from './driving_core.mjs';
export const HUD_SPEED_UNITS='mph'; // optional 'kmh'; physics remains SI
export const SPEED_HUD_CSS=`
#roc-speedometer{position:fixed;bottom:28px;right:32px;z-index:7;padding:9px 15px 10px;border:1px solid #a9b5c380;border-radius:9px;background:#09111de8;color:#fff;pointer-events:none;text-align:right;box-shadow:0 6px 24px #0009;user-select:none}
#roc-speedometer[hidden]{display:none!important}
#roc-speedometer .roc-speed-label{display:block;font:700 9px/1 system-ui,sans-serif;letter-spacing:1.8px;color:#e4c892;text-align:left;margin-bottom:4px}
#roc-speedometer .roc-speed-reading{display:flex;align-items:baseline;justify-content:flex-end;gap:8px}
#roc-speedometer .roc-speed-number{font:900 clamp(35px,4vw,49px)/.94 system-ui,sans-serif;font-variant-numeric:tabular-nums;font-feature-settings:"tnum";letter-spacing:-1px;min-width:3ch;text-align:right;text-shadow:0 2px 4px #0005}
#roc-speedometer .roc-speed-unit{font:800 13px/1 system-ui,sans-serif;letter-spacing:.7px;color:#f6efe1}
body:has(.gs-screen:not(.gs-hide)) #roc-speedometer,body:has(#gps-map:not([hidden])) #roc-speedometer,body:has(#story-phone:not([hidden])) #roc-speedometer,body:has(#loading:not([hidden])) #roc-speedometer{display:none!important}
@media(pointer:coarse){#roc-speedometer{bottom:max(165px,calc(env(safe-area-inset-bottom) + 145px));right:max(14px,env(safe-area-inset-right));padding:7px 10px}}
@media(max-width:700px){#roc-speedometer{right:max(16px,env(safe-area-inset-right));max-width:40vw}#roc-speedometer .roc-speed-number{font-size:35px}}
`;
export function createSpeedometer(doc=document,units=HUD_SPEED_UNITS){
  const actual=units==='kmh'?'kmh':'mph',style=doc.createElement('style');style.textContent=SPEED_HUD_CSS;doc.head.append(style);
  const el=doc.createElement('div');el.id='roc-speedometer';el.hidden=true;el.setAttribute('aria-label','Vehicle speed');
  el.innerHTML='<span class="roc-speed-label">SPEED</span><div class="roc-speed-reading"><span class="roc-speed-number">0</span><span class="roc-speed-unit">'+(actual==='kmh'?'KM/H':'MPH')+'</span></div>';doc.body.append(el);
  const value=el.querySelector('.roc-speed-number');let last=0;
  return {element:el,update(v,visible){el.hidden=!visible;if(!visible)return;const n=speedValue(chassisSpeed(v),actual);if(n!==last){last=n;value.textContent=String(n);}}};
}
