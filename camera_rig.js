// Third-person / first-person camera (play3d.js owns the THREE camera; this decides where it goes).
// - Follows a spring-smoothed pivot at the head: steps and stairs do not jerk the view; a little lag
//   when starting and stopping gives weight.
// - Distance presets (V cycles near, mid, far, first person), mouse wheel fine-tunes.
// - Recentres gently behind the player while walking when the camera has not been touched for a moment.
// - Aiming (right mouse / L2) pulls into an over-the-shoulder view with a narrower field of view.
// - Never inside walls: the boom is shortened instantly when something is in the way and eases back out.
// - Field of view from settings, widened a little at sprint and with car speed.
// - Shake ("trauma", decays) from landings, impacts and shots, plus a speed rumble when driving.
// - Driving: chase camera that swings behind the car, widens FOV with speed; cinematic shots on demand.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {drivingFov,chasePitch,chaseBoom} from './driving_core.js?v=5abae64f22';

export const CAMERA_MODES = ['near', 'mid', 'far', 'first'];
const DIST = {near: 4.2, mid: 6.2, far: 9.5};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class CameraRig {
  constructor(cam, settings = {}) {
    this.cam = cam; // shared {yaw, pitch, dist}: mouse, pad and open_world.js steer it
    this.mode = CAMERA_MODES.includes(settings.camera) ? settings.camera : 'mid';
    this.zoom = 1; this.fovBase = settings.fov || 62; this.trauma = 0; this.t = 0;
    this.pivot = null; this.boom = DIST.mid; this.fov = this.fovBase; this.lastInput = 0;
    this.cinematic = false; this.cineShot = 0; this.cineT = 0;
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.lookLead=new THREE.Vector3();this.lastHead=null;this.impact=0;
  }
  cycle() { this.mode = CAMERA_MODES[(CAMERA_MODES.indexOf(this.mode) + 1) % CAMERA_MODES.length]; this.zoom = 1; return this.mode; }
  get first() { return this.mode === 'first'; }
  touched(now) { this.lastInput = now; }
  wheel(deltaY) { if (!this.first) this.zoom = Math.max(.55, Math.min(2.2, this.zoom * Math.exp(deltaY * .001))); }
  shake(amount) { this.trauma = Math.min(1, this.trauma + amount);
    // Impact weight is lens-only: no physics, combat, animation or clock pause.
    if(amount>=.25)this.impact=Math.max(this.impact,Math.min(.8,amount));
  }
  // Shared walking and driving camera controls. Keep one-shot R3 recenter
  // independent of stick motion and never consume a menu's buttons.
  padLook(dt,input,{driving=false,heading=0,now=0}={}){
    if(!input)return;
    const group=driving?'drive':'walk',cam=this.cam;
    if(input.takePressed(group,'cameraCenter')){
      cam.yaw=heading-Math.PI/2;cam.pitch=this.first?0:driving?chasePitch:.22;
      if(this.first&&driving)this.cockpitHeading=heading;
      this.touched(now);return;
    }
    const x=input.value(group,'cameraRight')-input.value(group,'cameraLeft');
    const y=input.value(group,'cameraDown')-input.value(group,'cameraUp');
    if(Math.abs(x)+Math.abs(y)>.05)this.touched(now);
    const sensitivity=Number.isFinite(cam.sens)?cam.sens:1;
    cam.yaw-=x*dt*2.4*sensitivity;
    cam.pitch=Math.max(-.6,Math.min(1.35,cam.pitch+y*dt*1.6*sensitivity));
  }
  // Choose an unobstructed view on the actual door side rather than
  // inheriting the chase camera behind the hatch. This is camera-only:
  // the authored seat path and its collision-safe door stay authoritative.
  boardingAngle(o,pivot,boarding){
    const h=boarding.heading,side=boarding.side===-1?-1:1;
    const dx=-Math.sin(h)*side+Math.cos(h)*.20,dy=Math.cos(h)*side+Math.sin(h)*.20;
    const base=Math.atan2(dx,-dy),pitch=.27,want=Math.min(6.2,(DIST[this.mode]||DIST.mid)*this.zoom);
    let best=null;
    for(const offset of [0,-.48,.48]){
      const yaw=base+offset,sx=Math.sin(yaw)*Math.cos(pitch),sy=-Math.cos(yaw)*Math.cos(pitch),sz=Math.sin(pitch);
      let clear=want;
      for(let d=.6;d<=want;d+=.5){const x=pivot.x+d*sx,y=-pivot.z+d*sy,z=pivot.y+d*sz;
        if(o.solid(x,y,z)||z<o.ground(x,y)+.25){clear=d-.35;break;}
      }
      const score=clear-Math.abs(offset)*.4;
      if(!best||score>best.score)best={yaw,score,clear};
    }
    // Don't push a camera into the wall just to see the door; the normal
    // collision boom and existing orbit remain in charge on tight streets.
    return best?.clear>=Math.min(2.3,want*.8)?best.yaw:this.cam.yaw;
  }
  // o: {x, y, z (feet), heading, speed, driving, carSpeed, carHeading, aiming, zoomAim, shoulder, now, sprint,
  //     solid(x, y, z), ground(x, y), headHeight}
  update(dt, o) {
    const cam = this.cam; this.t += dt;
    const chase=o.driving&&!this.first&&!this.cinematic,boarding=o.boarding,manual=o.now-this.lastInput<=1600;
    const frameDoor=!!boarding&&!this.first&&!manual;
    const head = new THREE.Vector3(o.x, chase?(o.carCenterZ??o.z+.3):o.z + (o.driving ? Math.max(1.02,(o.seat?.[1]??1)*.94) : (o.headHeight ?? 1.55)), -o.y);
    if(frameDoor){
      // Blend the focus between the moving actor and the cabin, so the
      // open door, legs and torso all fit rather than staring into the trunk.
      head.lerp(new THREE.Vector3(boarding.x,boarding.z+.95,-boarding.y),.30);
      if(boarding.occupantScene){const q=boarding.occupantScene;head.lerp(new THREE.Vector3(q.x,q.z+.75,-q.y),.30);}
      if(!this.boardingShot||this.boardingShot.kind!==boarding.kind)
        this.boardingShot={kind:boarding.kind,yaw:this.boardingAngle(o,head,boarding)};
      cam.yaw+=wrap(this.boardingShot.yaw-cam.yaw)*-Math.expm1(-dt*8.5);
      cam.pitch+=(.27-cam.pitch)*-Math.expm1(-dt*7);
    }else if(!boarding)this.boardingShot=null;
    // Keep the already moving pivot as the seated state changes during
    // entry/exit. Only ordinary teleports/other chase changes reset it.
    if (!this.pivot||this.wasChase!==chase&&!boarding&&!this.wasBoarding) {this.pivot=head.clone(); if(chase)cam.pitch=chasePitch;}
    this.wasChase=chase;this.wasBoarding=!!boarding;
    // Spring-smoothed pivot: tight sideways, softer vertically (stairs, kerbs, landings).
    const kxy = 1 - Math.exp(-dt * (chase ? 12 : 20)), kz = 1 - Math.exp(-dt * (o.grounded === false ? 14 : 8));
    this.pivot.x += (head.x - this.pivot.x) * kxy; this.pivot.z += (head.z - this.pivot.z) * kxy; this.pivot.y += (head.y - this.pivot.y) * kz;
    if (Math.abs(head.y - this.pivot.y) > .7) this.pivot.y = head.y - Math.sign(head.y - this.pivot.y) * .7;
    if(chase){const dx=head.x-this.pivot.x,dz=head.z-this.pivot.z,d=Math.hypot(dx,dz);if(d>.65){this.pivot.x=head.x-dx*.65/d;this.pivot.z=head.z-dz*.65/d;}}
    if (this.pivot.distanceTo(head) > 6) this.pivot.copy(head); // teleports, respawns
    // Recentre behind the walker after a pause in camera input (never while aiming).
    const idle = o.now - this.lastInput > 1600;
    // Predict the direction from actual movement (including reverse), not
    // avatar heading. Small lead only during automatic third-person follow;
    // manual camera, first person, aim, boarding and teleports never inherit it.
    const leadAllowed=idle&&!boarding&&!this.first&&!this.cinematic&&!o.aiming&&(chase||o.grounded!==false);
    const leadTarget=new THREE.Vector3();
    if(this.lastHead&&leadAllowed&&dt>0){
      leadTarget.copy(head).sub(this.lastHead);leadTarget.y=0;
      if(leadTarget.length()<=Math.max(1.4,dt*70)){
        leadTarget.multiplyScalar((chase?.12:.16)/dt);
        leadTarget.clampLength(0,chase?.85:.45);
        if(leadTarget.length()<.025)leadTarget.set(0,0,0);
      }else{leadTarget.set(0,0,0);this.lookLead.set(0,0,0);}
    }
    this.lastHead=head.clone();
    if(!leadAllowed)this.lookLead.set(0,0,0);
    else this.lookLead.lerp(leadTarget,-Math.expm1(-dt*6));
    if (!boarding && !o.driving && !this.first && !o.aiming && idle && o.speed > 1.2) {
      const behind = o.heading - Math.PI / 2;
      cam.yaw += wrap(behind - cam.yaw) * Math.min(1, dt * .9 * Math.min(1, o.speed / 4));
      cam.pitch += (.22 - cam.pitch) * Math.min(1, dt * .6);
    }
    const cockpit=o.driving&&this.first,carHeading=o.carHeading??o.heading;
    if(cockpit){
      // Carry the driver's head with the actual car, not the world heading.
      // Reversing must not swivel an onboard camera 180 degrees.
      if(this.cockpitHeading===undefined){cam.yaw=carHeading-Math.PI/2;cam.pitch=0;}
      else cam.yaw+=wrap(carHeading-this.cockpitHeading);
      this.cockpitHeading=carHeading;
      if(idle){cam.yaw+=wrap(carHeading-Math.PI/2-cam.yaw)*-Math.expm1(-dt*2.2);
        cam.pitch+=(0-cam.pitch)*-Math.expm1(-dt*1.2);}
    }else{
      this.cockpitHeading=undefined;
      if(o.driving&&!this.cinematic&&idle){
        const behind=carHeading-Math.PI/2+((o.carSpeed??0)<-.5?Math.PI:0);
        const rate=3.1+Math.min(2.3,Math.abs(o.carSpeed??0)*.075);
        cam.yaw+=wrap(behind-cam.yaw)*-Math.expm1(-dt*rate*Math.min(1,.3+Math.abs(o.carSpeed??0)/8));
        cam.pitch+=(chasePitch-cam.pitch)*Math.min(1,dt*1.2);
      }
    }
    // Field of view.
    const sp = Number.isFinite(o.carLinearSpeed)?o.carLinearSpeed:Math.abs(o.carSpeed??0);
    // Three.js camera.fov is vertical, UE equivalents are documented.
    const fovTarget = chase&&!o.zoomAim?drivingFov(sp):this.fovBase*(o.zoomAim?.74:1);
    this.fov += (fovTarget - this.fov) * -Math.expm1(-dt * 5);
    this.impact*=Math.exp(-dt*13); // 50% recovery in 53 ms
    const impactFov=this.first||o.aiming||boarding||this.cinematic?0:this.impact*1.6;
    // Shake.
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const rumble = o.driving ? Math.min(.13, sp / 225) : 0, s = this.trauma * this.trauma + rumble * rumble;
    const n = (k) => Math.sin(this.t * (13.1 + k) + k * 7) * .6 + Math.sin(this.t * (29.7 + k * 3) + k) * .4;
    const shake = new THREE.Vector3(n(1), n(2), n(3)).multiplyScalar(s * .35);
    const dir = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    if (this.first) {
      const [sx, sy, sz] = o.seat || [.38, 1.25, .2]; // driver's eye in the car: left, up, forward
      const eye = new THREE.Vector3(o.x, o.z + (o.driving ? sy : (o.eyeHeight ?? 1.62)), -o.y);
      if (o.driving) eye.add(new THREE.Vector3(Math.cos(o.carHeading) * sz + Math.cos(o.carHeading + Math.PI / 2) * sx, 0, -(Math.sin(o.carHeading) * sz + Math.sin(o.carHeading + Math.PI / 2) * sx)));
      else eye.addScaledVector(new THREE.Vector3(-dir.x, 0, -dir.z), .18);
      this.pos.copy(eye).addScaledVector(shake, .3); this.look.copy(eye).addScaledVector(dir, -10);
      return {position: this.pos, lookAt: this.look, fov: this.fov, hideBody: !o.driving};
    }
    if (o.driving && this.cinematic) return this.cinematicShot(dt, o, head, shake);
    // Boom: preset distance, aim pulls in, car speed pushes out; shoulder offset to the right of the head.
    let want = (DIST[this.mode] || DIST.mid) * this.zoom;
    if(frameDoor&&boarding.occupantScene)want=Math.max(want,5.5);
    if (chase) want = chaseBoom() * ({near:.85,mid:1,far:1.55}[this.mode]||1) * this.zoom;
    if (o.zoomAim) want = 2.2;
    const sh = o.zoomAim ? .7 : (o.shoulder || 0);
    const pivot = this.pivot.clone().add(new THREE.Vector3(Math.cos(cam.yaw) * sh, o.zoomAim ? .1 : 0, -Math.sin(cam.yaw) * sh));
    // Collision: march along the boom with a small body (centre plus four offsets); cut in at once, ease out.
    let hit = want;
    const rx=Math.cos(cam.yaw)*.22, ry=Math.sin(cam.yaw)*.22;
    const probe=(x,y,z)=>o.solid(x,y,z)||z<o.ground(x,y)+.25;
    // Same five collision probes without allocating hundreds of temporary
    // vectors and offset arrays per frame at highway speed.
    for (let t = .5; t <= want + .01; t += .25) {
      const x=pivot.x+t*dir.x, y=-pivot.z-t*dir.z, z=pivot.y+t*dir.y;
      const blocked=probe(x,y,z)||probe(x+rx,y+ry,z)||probe(x-rx,y-ry,z)||
        probe(x,y,z+.18)||probe(x,y,z-.18);
      if (blocked) { hit = Math.max(.6, t - .35); break; }
    }
    this.boom = hit < this.boom ? hit : this.boom + (hit - this.boom) * Math.min(1, dt * 3);
    this.pos.copy(pivot).addScaledVector(dir, this.boom).add(shake);
    this.look.copy(pivot).add(this.lookLead).add(shake.multiplyScalar(.4));
    return {position: this.pos, lookAt: this.look, fov: this.fov-impactFov, hideBody: this.boom < .9};
  }
  // Cinematic driving shots: low front, side tracking, high trailing; cut every few seconds.
  cinematicShot(dt, o, head, shake) {
    this.cineT -= dt; if (this.cineT <= 0) { this.cineT = 5; this.cineShot = (this.cineShot + 1) % 3; }
    const h = o.carHeading, f = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)), side = new THREE.Vector3(Math.cos(h + Math.PI / 2), 0, -Math.sin(h + Math.PI / 2));
    const shots = [f.clone().multiplyScalar(7).add(side.clone().multiplyScalar(2.5)).add(new THREE.Vector3(0, -.6, 0)),
      side.clone().multiplyScalar(-6).add(f.clone().multiplyScalar(-1)).add(new THREE.Vector3(0, .2, 0)),
      f.clone().multiplyScalar(-11).add(new THREE.Vector3(0, 4, 0))];
    const want = head.clone().add(shots[this.cineShot]);
    if (o.solid(want.x, -want.z, want.y)) want.copy(head).add(shots[2]);
    this.pos.lerp(want, this.pos.distanceTo(want) > 8 ? 1 : Math.min(1, dt * 4)).add(shake);
    this.look.copy(head);
    return {position: this.pos, lookAt: this.look, fov: this.fov, hideBody: false};
  }
}
