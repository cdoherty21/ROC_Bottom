'use strict';
// Standard Gamepad mapping covers native DualSense, Steam Input and streamed virtual pads.
const ROCControls = (() => {
  const names = ['✕ Cross','○ Circle','□ Square','△ Triangle','L1','R1','L2','R2','Create','Options','L3','R3','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','PS','Touchpad'];
  const axes = ['Left stick ←','Left stick →','Left stick ↑','Left stick ↓','Right stick ←','Right stick →','Right stick ↑','Right stick ↓'];
  const tokens = [...names.map((_,i)=>'b'+i), ...axes.map((_,i)=>'a'+i)];
  const camera = {cameraLeft:'a4',cameraRight:'a5',cameraUp:'a6',cameraDown:'a7',cameraCenter:'b11'};
  const menus = {up:'b12',down:'b13',left:'b14',right:'b15',confirm:'b0',back:'b1'};
  const presets = {
    Classic:{walk:{left:'a0',right:'a1',forward:'a2',backward:'a3',interact:'b3',sprint:'b0',jump:'b2',crouch:'b10',reload:'b1',...camera},drive:{left:'a0',right:'a1',forward:'b7',backward:'b6',brake:'b5',interact:'b3',horn:'b10',cinematic:'b1',fastTravel:'b12',...camera},menu:menus,global:{settings:'b9',restart:'b8',map:'b4'}},
    Modern:{walk:{left:'a0',right:'a1',forward:'a2',backward:'a3',interact:'b3',sprint:'b10',jump:'b0',crouch:'b1',reload:'b2',...camera},drive:{left:'a0',right:'a1',forward:'b7',backward:'b6',brake:'b0',interact:'b3',horn:'b10',cinematic:'b1',fastTravel:'b12',...camera},menu:menus,global:{settings:'b9',restart:'b8',map:'b4'}}
  };
  const defaults = {stickSensitivity:1,deadzone:.15,cameraSensitivity:1, cameraDeadzone:.15,triggerSensitivity:1,invertX:false,invertY:false,vibration:true,vibrationStrength:.7,adaptiveTriggers:false};
  const ranges = {stickSensitivity:[.25,2],deadzone:[0,.5],cameraSensitivity:[.25,2],cameraDeadzone:[0,.5],triggerSensitivity:[.25,2],vibrationStrength:[0,1]};
  const copy = x=>JSON.parse(JSON.stringify(x));
  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  function conflicts(map,context,action,token) {
    const groups = context==='global'?Object.keys(map):[context,'global'];
    return groups.flatMap(group=>Object.entries(map[group]).filter(([key,value])=>value===token&&(group!==context||key!==action)).map(([key])=>group+' / '+key));
  }
  function fresh(preset='Classic') {return {preset,bindings:copy(presets[preset]),walk:{...defaults},drive:{...defaults}}}
  function load(storage) {
    let saved;try{saved=JSON.parse(storage?.getItem('roc.controls.v1'))}catch{}
    const s=fresh(saved?.preset==='Modern'?'Modern':'Classic');
    for(const group of Object.keys(s.bindings)) for(const action of Object.keys(s.bindings[group])) {
      const value=saved?.bindings?.[group]?.[action];
      if(tokens.includes(value))s.bindings[group][action]=value;
    }
    // New optional action must not reset an existing user's remapped pad.
    if(!saved?.bindings?.drive?.fastTravel&&conflicts(s.bindings,'drive','fastTravel',s.bindings.drive.fastTravel).length){
      const free=tokens.find(token=>token.startsWith('b')&&!conflicts(s.bindings,'drive','fastTravel',token).length);if(free)s.bindings.drive.fastTravel=free;
    }
    if(!saved?.bindings?.global?.map&&conflicts(s.bindings,'global','map',s.bindings.global.map).length){
      const free=tokens.find(token=>token.startsWith('b')&&!conflicts(s.bindings,'global','map',token).length);
      if(free)s.bindings.global.map=free;
    }
    for(const group of Object.keys(s.bindings)) for(const [action,token] of Object.entries(s.bindings[group]))
      if(conflicts(s.bindings,group,action,token).length) return fresh(s.preset);
    for(const group of ['walk','drive'])for(const [key,value] of Object.entries(defaults)){
      const v=saved?.[group]?.[key];if(typeof value==='boolean'&&typeof v==='boolean')s[group][key]=v;
      else if(ranges[key]&&Number.isFinite(v))s[group][key]=clamp(v,...ranges[key]);
    }
    return s;
  }
  function label(token){return token?.startsWith('b')?names[Number(token.slice(1))]:axes[Number(token?.slice(1))]}
  function shape(v,deadzone,sensitivity){return clamp((Math.abs(v)-deadzone)/(1-deadzone)*sensitivity,0,1)*Math.sign(v)}
  class Input {
    constructor(storage){this.storage=storage;this.settings=load(storage);this.pad=null;this.raw={};this.previous={};this.current={};this.held={};this.consumed=new Set();this.active=false;this.storageError=false;}
    save(){try{this.storage?.setItem('roc.controls.v1',JSON.stringify(this.settings));this.storageError=false;}catch{this.storageError=true;}}
    preset(name){if(!presets[name])return;this.settings.preset=name;this.settings.bindings=copy(presets[name]);this.save();}
    reset(){this.settings=fresh(this.settings.preset);this.save();}
    remap(group,action,token){if(!tokens.includes(token)||!(action in (this.settings.bindings[group]||{})))return ['Invalid input'];const c=conflicts(this.settings.bindings,group,action,token);if(!c.length){this.settings.bindings[group][action]=token;this.save()}return c;}
    poll(pads,mode){
      const available=Array.from(pads||[]).filter(p=>p?.connected&&p.mapping==='standard');
      const pad=available.find(p=>p.index===this.pad?.index)||available[0]||null;
      const changed=pad?.index!==this.pad?.index||pad?.id!==this.pad?.id;
      this.pad=pad;this.raw={};this.current={};this.consumed.clear();
      const settings=this.settings[mode];
      if(pad){
        for(let i=0;i<names.length;i++){
          const v=pad.buttons[i]?.value||0;
          this.raw['b'+i]=v;this.current['b'+i]=i===6||i===7?clamp(v*settings.triggerSensitivity,0,1):v;
        }
        for(let i=0;i<4;i++){
          const v=pad.axes[i]||0,dead=i<2?settings.deadzone:settings.cameraDeadzone,sens=i<2?settings.stickSensitivity:settings.cameraSensitivity;
          const value=shape(v,dead,sens);
          this.raw['a'+i*2]=Math.max(0,-v);this.raw['a'+(i*2+1)]=Math.max(0,v);
          this.current['a'+i*2]=Math.max(0,-value);this.current['a'+(i*2+1)]=Math.max(0,value);
        }
      }
      if(changed)this.previous={...this.raw};
      if(Object.values(this.raw).some(v=>v>.55))this.active=true;
      if(!pad)this.active=false;
    }
    token(group,action){
      // Invert the camera action, not the physical axis. This also honors
      // custom bindings without inverting movement or menu navigation.
      const settings=this.settings[group];
      if(settings?.invertX){if(action==='cameraLeft')action='cameraRight';else if(action==='cameraRight')action='cameraLeft';}
      if(settings?.invertY){if(action==='cameraUp')action='cameraDown';else if(action==='cameraDown')action='cameraUp';}
      return this.settings.bindings[group]?.[action];
    }
    value(group,action){return this.current[this.token(group,action)]||0;}
    pressed(group,action){return this.edge(this.token(group,action));}
    takePressed(group,action){const key=group+":"+action;if(this.consumed.has(key)||!this.pressed(group,action))return false;this.consumed.add(key);return true;}
    edge(token){return (this.raw[token]||0)>.55&&(this.previous[token]||0)<=.55;}
    capture(){return tokens.find(token=>this.edge(token));}
    end(){this.previous={...this.raw};}
    rumble(mode,strong=.5,weak=.2,duration=160){
      const settings=this.settings[mode],actuator=this.pad?.vibrationActuator;
      if(!settings.vibration||!actuator?.playEffect)return;
      try{Promise.resolve(actuator.playEffect('dual-rumble',{duration,startDelay:0,strongMagnitude:strong*settings.vibrationStrength,weakMagnitude:weak*settings.vibrationStrength})).catch(()=>{});}catch{}
    }
  }
  return {Input,label,tokens,names,defaults,ranges,presets,conflicts,shape};
})();
if(typeof module!=='undefined')module.exports=ROCControls;
if(typeof window!=='undefined')window.ROCControls=ROCControls; // for ES-module pages (play3d.js)

