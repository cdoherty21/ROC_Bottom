import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{Input}=require('../controls.js');
const source=fs.readFileSync(new URL('../camera_rig.js',import.meta.url),'utf8')
 .replace('/vendor/three.module.min.js',new URL('../vendor/three.module.min.js',import.meta.url).href)
 .replace('/driving_core.mjs',new URL('../driving_core.mjs',import.meta.url).href);
const {CameraRig}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const input=new Input(),cam={yaw:0,pitch:.22,sens:1},rig=new CameraRig(cam);
const pad={index:0,id:'test pad',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0}))};
const poll=(mode)=>input.poll([pad],mode);
const equalAngle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<1e-8;
poll('drive');input.end();pad.axes[2]=1;poll('drive');
rig.padLook(.1,input,{driving:true,heading:0,now:2000});
assert(Math.abs(cam.yaw+.24)<1e-8,'drive right-stick turns camera');
assert.equal(rig.lastInput,2000);
pad.axes[2]=0;pad.buttons[11].value=1;poll('drive');
rig.padLook(.1,input,{driving:true,heading:1.2,now:2100});
assert(equalAngle(cam.yaw,1.2-Math.PI/2),'drive R3 recenter');
cam.yaw=.6;rig.padLook(.1,input,{driving:true,heading:1.2,now:2100});
assert.equal(cam.yaw,.6,'one-shot recenter not repeated in a catch-up substep');
input.end();pad.buttons[11].value=0;poll('walk');input.end();pad.buttons[11].value=1;poll('walk');
rig.padLook(.1,input,{heading:.3,now:2200});assert(equalAngle(cam.yaw,.3-Math.PI/2));

const options={x:0,y:0,z:0,heading:0,speed:4,driving:true,carHeading:0,carSpeed:-3,carLinearSpeed:3,solid:()=>false,ground:()=>-10,now:5000};
rig.mode='first';rig.update(1/60,options);
for(let i=1;i<=120;i++)rig.update(1/60,{...options,now:5000+i*1000/60});
assert(equalAngle(cam.yaw,-Math.PI/2),'first-person reverse always faces forward by default');
rig.touched(7500);cam.yaw+=.4;
rig.update(1/60,{...options,carHeading:.5,now:7500});
assert(equalAngle(cam.yaw,.5-Math.PI/2+.4),'cockpit rotates with the vehicle, preserving manual relative view');
rig.mode='mid';rig.touched(8000);cam.yaw=.8;
rig.update(1/60,{...options,now:8000});
assert.equal(cam.yaw,.8,'chase does not wrestle the stick during recent manual input');
rig.mode='first';cam.yaw=.5;rig.lastInput=0;
rig.update(1/60,{...options,driving:false,heading:Math.PI,now:10000});
assert.equal(cam.yaw,.5,'first-person strafe does not auto-steer the camera');

const play=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
assert(play.indexOf('rig.padLook(dt,input')<play.indexOf('if (OW?.preUpdate(dt))'),'shared camera input runs before seated/boarding early return');
console.log('Actual camera rig: walk & drive right stick, one-shot recenter, reverse cockpit, turn-relative head, manual chase and first-person strafe passed.');

// Actual Low browser screenshot showed the rear of the car obscuring the
// player on exit. The staged camera must move smoothly to the door side.
const carHeading=2.5160638468652166,carX=-663.6000427178961,carY=538.1378709830383,carZ=12.61916695947281;
const orbitCam={yaw:carHeading-Math.PI/2,pitch:.28,sens:1},orbit=new CameraRig(orbitCam,{camera:'near'});
const before={...options,x:carX,y:carY,z:carZ+.3,carHeading,heading:carHeading,carSpeed:0,carLinearSpeed:0,carCenterZ:carZ+.55,now:5000};
orbit.update(1/60,before);
const board={...before,driving:false,heading:carHeading-Math.PI/2,headHeight:1.25,x:carX-Math.sin(carHeading)*1.2,y:carY+Math.cos(carHeading)*1.2,z:carZ,boarding:{kind:'exit',side:1,x:carX,y:carY,z:carZ,heading:carHeading,progress:.4},now:6000};
const startYaw=orbitCam.yaw,firstFrame=orbit.update(1/60,board);
assert(Math.abs(Math.atan2(Math.sin(orbitCam.yaw-startYaw),Math.cos(orbitCam.yaw-startYaw)))<.3,'exit orbit eases, never instantly turns');
for(let i=1;i<=30;i++)orbit.update(1/60,{...board,now:6000+i*1000/60});
const sideAmount=(-Math.sin(carHeading))*(orbit.pos.x-carX)+Math.cos(carHeading)*(-orbit.pos.z-carY);
assert(sideAmount>2.5,'camera is outside the real driver door, not behind the trunk');
assert.equal(orbit.mode,'near');
orbit.touched(6600);const manualYaw=orbitCam.yaw+.35;orbitCam.yaw=manualYaw;
orbit.update(1/60,{...board,now:6600});assert.equal(orbitCam.yaw,manualYaw,'manual input wins during boarding');
orbit.mode='first';orbitCam.yaw=.7;orbit.lastInput=0;
orbit.update(1/60,{...board,now:10000});assert.equal(orbitCam.yaw,.7,'first-person selection is respected during boarding');
const tightCam={yaw:startYaw,pitch:.28,sens:1},tight=new CameraRig(tightCam,{camera:'near'});
tight.update(1/60,before);
tight.update(1/60,{...board,solid:(x,y,z)=>(x-carX)*(-Math.sin(carHeading))+(y-carY)*Math.cos(carHeading)>1.3});
assert(Math.abs(tightCam.yaw-startYaw)<.01,'when all door-side camera probes hit a wall, retain original orbit');
console.log('Boarding camera: eased door-side shot, manual override, first-person preference, collision fallback passed.');

const follow=new CameraRig({yaw:-Math.PI/2,pitch:.22},{camera:'mid'});
const walk={...options,driving:false,grounded:true,speed:3,heading:0,now:5000};
for(let i=0;i<60;i++)follow.update(1/60,{...walk,x:i*3/60,now:5000+i*1000/60});
assert(follow.lookLead.x>.40&&follow.lookLead.x<=.45,'lead follows real displacement and is bounded');
follow.touched(7000);follow.update(1/60,{...walk,x:3,now:7000});assert.equal(follow.lookLead.length(),0,'manual camera wins');
follow.update(1/60,{...walk,x:100,now:10000});assert.equal(follow.lookLead.length(),0,'teleport resets prior velocity');
follow.shake(.5);const pulse=follow.update(1/60,{...walk,x:100,now:10001});assert(pulse.fov<follow.fov&&follow.fov-pulse.fov<1.28);
for(let i=0;i<60;i++)follow.update(1/60,{...walk,x:100,now:10002+i*16.7});assert(follow.impact<.001);
follow.mode='first';follow.shake(.5);assert.equal(follow.update(1/60,{...walk,x:100,now:12000}).fov,follow.fov);
console.log('Measured lead is bounded, reset by manual control/teleport, lens-only impact decays and first-person is protected.');
