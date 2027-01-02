import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {CAR_LENGTH,carPose} from './rail_core.js?v=5abae64f22';
import {railInterior,onRailBed} from './rail3d.js?v=5abae64f22';
import {soundCue} from './sfx.js?v=5abae64f22';

export function createRailRide({rail,me,hero,scene,camera,rig,cam,keys,tapped,input,canUse,ground,toast,save}){
  const {ride}=rail,held=new Set(),cabins=new Map(),eye=new THREE.Vector3(),target=new THREE.Vector3();
  let cabin,pose,look=0,pitch=0,layout='',offer=null;
  const hud=document.createElement('section');
  hud.id='rail-ride';hud.hidden=true;hud.setAttribute('aria-label','Train controls');
  document.body.append(hud);
  const reset=()=>{held.clear();keys.clear();tapped.clear();cam.aimHeld=false;};
  const resetView=()=>{look=ride.driver?0:1.04;pitch=ride.driver?-.18:-.07;};
  function sync(){
    const t=ride.train;
    if(!t)return;
    pose=carPose(t.path,t.s-ride.car*CAR_LENGTH);
    const v=t.dir*t.speed;
    Object.assign(me,{onTrain:true,x:pose.x,y:pose.y,z:pose.z+1.5,drawZ:pose.z+1.5,
      heading:pose.heading,speed:t.speed,vx:v*Math.cos(pose.heading),vy:v*Math.sin(pose.heading),vz:0,grounded:false});
    hero.root.visible=false;
  }
  function abort(){
    ride.leave();reset();rig.pivot=null;
    Object.assign(me,{onTrain:false,speed:0,vx:0,vy:0,vz:0});
    if(cabin)cabin.visible=false;
    hero.root.visible=true;hud.hidden=true;document.body.classList.remove('on-train');
  }
  function dismount(){
    const c=Math.cos(pose.heading),s=Math.sin(pose.heading);
    for(const along of [0,6,-6,10,-10])for(const side of [3.6,5,7,10,14])for(const d of [-side,side]){
      const x=pose.x+c*along-s*d,y=pose.y+s*along+c*d;
      if(onRailBed(x,y))continue;
      const z=ground(x,y,pose.z);
      if(!Number.isFinite(z)||Math.abs(z-pose.z)>2.6)continue;
      abort();
      Object.assign(me,{x,y,z:z+.06,drawZ:z+.06,grounded:true});
      hero.root.position.set(x,me.z,-y);cam.yaw=pose.heading-Math.PI/2;cam.pitch=.2;
      save();soundCue('seat');return;
    }
    toast('No safe footing here. Drive farther or use Pause → Back to Liberty Pole.');
  }
  function action(key){
    const t=ride.train;
    if(!t){
      if(!offer||!canUse()||!['e','f'].includes(key))return;
      const next=ride.offer(me);
      if(!next)return;
      save();reset();
      if(!ride.board(next,key==='f'||!next.train.passenger))return;
      offer=null;resetView();sync();
      document.body.classList.add('on-train');
      soundCue('train-bell',{gain:.65});
    }else if(key==='e'){
      if(t.speed){ride.stopping=true;held.clear();}
      else dismount();
    }else if(key==='v'){
      ride.exterior=!ride.exterior;resetView();
    }else if(key==='f'&&t.passenger){
      if(!ride.setRole(!ride.driver))toast('Stop before handing over in reverse.');
      else {reset();resetView();sync();}
    }else if(key==='r'&&ride.driver){
      if(!ride.reverse())toast('Stop before changing direction.');
      else {ride.exterior=t.dir<0;resetView();}
    }
  }
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(hud.hidden||e.ctrlKey||e.metaKey||e.altKey||e.target?.matches?.('input,textarea,select,[contenteditable=true]')||
       (!ride.train&&k!=='e'&&k!=='f')||k==='m'||k==='p'||k==='escape'||!canUse())return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat){held.add(k);action(k);}
  },true);
  addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
  addEventListener('blur',()=>held.clear());
  addEventListener('mousemove',e=>{
    if(!ride.train||!document.pointerLockElement||hud.hidden)return;
    e.stopImmediatePropagation();
    look+=e.movementX*.0028*cam.sens;pitch-=e.movementY*.0024*cam.sens*(cam.invertY?-1:1);
  },true);
  hud.addEventListener('pointerdown',e=>{
    const b=e.target.closest('button');
    if(!b||!canUse())return;
    e.preventDefault();b.setPointerCapture(e.pointerId);
    held.add(b.dataset.key);action(b.dataset.key);
  });
  hud.addEventListener('lostpointercapture',e=>held.delete(e.target.dataset.key));
  hud.addEventListener('click',e=>{if(!e.detail&&e.target.closest('button')&&canUse())action(e.target.closest('button').dataset.key);});
  function panel(){
    const t=ride.train||offer.train;
    const mode=ride.train?ride.driver?'Engineer':'Passenger':t.passenger?'Rochester Amtrak':'Freight pickup';
    const id=mode+t.name;
    if(layout!==id){
      layout=id;
      const buttons=!ride.train?t.passenger?[['e','Board'],['f','Drive']]:[['e','Drive freight']]:
        [...(ride.driver?[['w','Power'],['s','Brake'],[' ','Emergency'],['r','Reverse']]:[]),
        ...(t.passenger?[['f',ride.driver?'Ride':'Drive']]:[]),['v','View'],['e','Exit']];
      hud.innerHTML='<header><strong>'+mode+'</strong><span>'+t.name+'</span><output></output></header><div>'+
        buttons.map(([k,title])=>'<button data-key="'+k+'"><kbd>'+(k===' '?'Space':k.toUpperCase())+'</kbd><span>'+title+'</span></button>').join('')+'</div>';
    }
    const out=hud.querySelector('output');
    const status=!ride.train?(t.speed?'Next train':'Ready'):
      (t.wait>0?'Departs in '+Math.ceil(t.wait)+'s':ride.signal?'Track limit':ride.stopping&&t.speed?'Stopping':
        ride.brake?'Braking':!t.speed?'Stopped':!ride.driver?'Auto':ride.power?'Power':'Coast')+
        ' · '+(t.dir<0?'REV ':'')+Math.round(t.speed*2.237)+' mph';
    if(out.textContent!==status)out.textContent=status;
    if(ride.train){
      const label=hud.querySelector('[data-key=e] span'),text=t.speed?'Stop':'Exit';
      if(label.textContent!==text)label.textContent=text;
    }
  }
  function controls(dt,paused){
    if(paused||!canUse()){
      hud.hidden=true;held.clear();offer=null;ride.power=false;ride.brake=0;return;
    }
    offer=ride.train?null:ride.offer(me);
    hud.hidden=!ride.train&&!offer;
    if(hud.hidden)return;
    if(input?.takePressed(ride.train?'drive':'walk','interact'))action('e');
    else if(ride.train&&input?.takePressed('drive','cinematic'))action('v');
    else if(ride.train&&input?.edge('b15'))action('r');
    else if(input?.edge('b14'))action('f');
    if(hud.hidden)return;
    if(ride.train){
      pitch+=dt*((input?.value('drive','cameraUp')||0)-(input?.value('drive','cameraDown')||0));
      look+=dt*1.6*(Number(held.has('d'))-Number(held.has('a'))+(input?.value('drive','cameraRight')||0)-(input?.value('drive','cameraLeft')||0));
      ride.power=ride.driver&&(held.has('w')||input?.value('drive','forward')>.2);
      if(!ride.train.speed&&ride.power)ride.stopping=false;
      const emergency=held.has(' ')||input?.value('drive','brake')>.2;
      const brake=held.has('s')||input?.value('drive','backward')>.2;
      ride.brake=!ride.driver ? 0 : emergency ? 5 : brake ? 2.3 : 0;
    }
    panel();
  }
  function view(){
    if(!ride.train)return false;
    if(cabin)cabin.visible=false;
    if(!cabins.has(ride.driver)){
      const mesh=railInterior(ride.driver);scene.add(mesh);cabins.set(ride.driver,mesh);
    }
    cabin=cabins.get(ride.driver);
    cabin.position.set(pose.x,pose.z,-pose.y);
    cabin.rotation.set(0,pose.heading,pose.pitch,'YXZ');
    cabin.visible=!ride.exterior;
    if(ride.driver&&cabin.visible){
      const braking=ride.brake||ride.stopping||ride.signal;
      cabin.userData.instruments(Math.round(ride.train.speed*2.237),ride.power&&!braking?7:0,braking?(ride.brake===5?7:4):0);
    }
    pitch=Math.max(-.6,Math.min(.5,pitch));
    if(ride.exterior){
      const a=(ride.train.dir<0?0:Math.PI)+look-(ride.driver?0:1.04)-.49;
      eye.set(27*Math.cos(a),9+pitch*10,27*Math.sin(a));target.set(0,2,0);
    }else{
      if(ride.driver)eye.set(6.28,3.67,-.09);else eye.set(.22,2.99,.69);
      target.set(Math.cos(look),Math.tan(pitch),Math.sin(look)).add(eye);
    }
    camera.position.copy(cabin.localToWorld(eye));camera.lookAt(cabin.localToWorld(target));
    if(camera.fov!==66){camera.fov=66;camera.updateProjectionMatrix();}
    return true;
  }
  return {controls,sync,view,abort};
}
