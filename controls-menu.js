'use strict';
function createControlsMenu(input, onRestart) {
  const dialog=document.getElementById('controls'), rows=document.getElementById('controlRows'), status=document.getElementById('controllerStatus');
  const feedback=document.getElementById('controlFeedback'), toggle=document.getElementById('settings');
  let section='walk',capture=null,opened=false,repeatAt=0,lastStatus='';
  const titles={left:'Left',right:'Right',forward:'Forward / accelerate',backward:'Backward / reverse',brake:'Brake',interact:'Enter / exit vehicle',sprint:'Sprint',cameraLeft:'Camera left',cameraRight:'Camera right',cameraUp:'Camera up',cameraDown:'Camera down',cameraCenter:'Recenter camera',up:'Navigate up',down:'Navigate down',confirm:'Confirm',back:'Back',map:'Open world map',settings:'Open settings',restart:'Restart street test'};
  function button(text,click){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;return b;}
  function row(label,control){const r=document.createElement('div');r.className='control-row';const l=document.createElement('span');l.textContent=label;r.append(l,control);rows.append(r);}
  function render(){
    rows.replaceChildren();capture=null;
    for(const tab of dialog.querySelectorAll('[data-section]'))tab.setAttribute('aria-pressed',String(tab.dataset.section===section));
    for(const b of dialog.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',String(b.dataset.preset===input.settings.preset));
    for(const [action,token] of Object.entries(input.settings.bindings[section])){
      const b=button(ROCControls.label(token),()=>{capture={action,button:b};b.textContent='Press controller input…';feedback.textContent='Press a button or move a stick. Escape or Options cancels (except when remapping Options).';});
      row(titles[action]||action,b);
    }
    if(section==='walk'||section==='drive') {
      const s=input.settings[section];
      const labels={stickSensitivity:'Movement sensitivity',deadzone:'Movement deadzone',cameraSensitivity:'Camera sensitivity',cameraDeadzone:'Camera deadzone',triggerSensitivity:'Trigger sensitivity',invertX:'Invert camera X',invertY:'Invert camera Y',vibration:'Vibration',vibrationStrength:'Vibration strength',adaptiveTriggers:'Adaptive triggers'};
      for(const [key,label] of Object.entries(labels)){
        if(typeof s[key]==='boolean'){
          const b=button(s[key]?'On':'Off',()=>{s[key]=!s[key];b.textContent=s[key]?'On':'Off';input.save();});
          if(key==='adaptiveTriggers'){b.disabled=true;b.textContent='Unavailable in browser';}
          row(label,b);
        }else{
          const slider=document.createElement('input');slider.type='range';[slider.min,slider.max]=ROCControls.ranges[key];slider.step='.05';slider.value=s[key];slider.setAttribute('aria-label',label);
          const wrap=document.createElement('div'), value=document.createElement('output');value.textContent=Number(slider.value).toFixed(2);
          slider.oninput=()=>{s[key]=Number(slider.value);value.textContent=s[key].toFixed(2);input.save();};wrap.append(slider,value);row(label,wrap);
        }
      }
      row('Vibration test',button('Test',()=>{if(!input.pad?.vibrationActuator?.playEffect){feedback.textContent='Rumble unavailable on this connection.';return;}if(!input.settings[section].vibration){feedback.textContent='Enable vibration first.';return;}input.rumble(section,.8,.5,450);}));
    }
  }
  function open(){if(opened)return;opened=true;dialog.hidden=false;render();feedback.textContent='Settings are saved automatically.';dialog.querySelector('button').focus();}
  function close(){opened=false;capture=null;dialog.hidden=true;toggle.focus();}
  toggle.onclick=open;
  document.getElementById('controlsClose').onclick=close;
  document.getElementById('controlsRestart').onclick=()=>{onRestart();close();};
  document.getElementById('controlsStudio').onclick=()=>{location.href=document.querySelector('a[href^="/studio?region="]').href;};
  document.getElementById('controlsReset').onclick=()=>{input.reset();render();feedback.textContent='Defaults restored.';document.getElementById('controlsReset').focus();};
  for(const tab of dialog.querySelectorAll('[data-section]'))tab.onclick=()=>{section=tab.dataset.section;render();};
  for(const b of dialog.querySelectorAll('[data-preset]'))b.onclick=()=>{input.preset(b.dataset.preset);render();feedback.textContent='Preset applied. Sensitivity settings retained.';};
  function cancelCapture(){if(capture){capture.button.textContent=ROCControls.label(input.settings.bindings[section][capture.action]);capture=null;feedback.textContent='Remapping cancelled.';return true;}return false;}
  window.addEventListener('keydown',e=>{if(document.getElementById('gps-map')?.hidden===false)return;if(opened&&e.key==='Tab'){e.preventDefault();navigate(e.shiftKey?-1:1);return;}if(e.key==='Escape'){e.preventDefault();if(!cancelCapture()){if(opened)close();else open();}}});
  function navigate(direction){
    const items=Array.from(dialog.querySelectorAll('button:not(:disabled),input:not(:disabled)'));
    const i=items.indexOf(document.activeElement);
    items[(i+direction+items.length)%items.length]?.focus();
  }
  function tick(now){
    const pad=input.pad;
    const connected=pad?(pad.id.match(/dualsense|054c|wireless controller/i)?'DualSense connected':'Controller connected · PlayStation layout'):'Keyboard / mouse · press a gamepad button to connect';
    if(connected!==lastStatus){status.textContent=connected;lastStatus=connected;}
    if(input.storageError)feedback.textContent='Local settings could not be saved.';
    if(capture){if(input.pressed('global','settings')&&capture.action!=='settings'){cancelCapture();return true;}const token=input.capture();if(token){const result=input.remap(section,capture.action,token);feedback.textContent=result.length?'Already assigned to '+result.join(', '):'Binding saved.';capture.button.textContent=ROCControls.label(input.settings.bindings[section][capture.action]);capture=null;}return true;}
    if(input.pressed('global','settings')){opened?close():open();return true;}
    if(!opened){if(input.pressed('global','restart'))onRestart();return false;}
    if(input.pressed('menu','back')){close();return true;}
    const direction=input.value('menu','down')>.55?1:input.value('menu','up')>.55?-1:0;
    if(direction&&now>=repeatAt){navigate(direction);repeatAt=now+180;}else if(!direction)repeatAt=0;
    const left=input.pressed('menu','left'),right=input.pressed('menu','right');
    if(left||right){const active=document.activeElement;if(active?.type==='range'){active.value=Number(active.value)+(right?1:-1)*Number(active.step);active.dispatchEvent(new Event('input'));}else navigate(right?1:-1);}
    if(input.pressed('menu','confirm'))document.activeElement?.click();
    return true;
  }
  return {tick,get opened(){return opened;}};
}

