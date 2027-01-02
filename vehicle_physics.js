// Vehicle handling (pure logic, tested in node by tests/test_vehicle_physics.mjs).
// A "bicycle" model (one front and one rear axle) with tyre slip: lateral grip grows with slip angle and
// saturates at the axle's friction limit, and that limit follows the load on the axle, so braking moves
// weight forward (front bites, rear goes light) and accelerating moves it back. The handbrake locks and
// unloads the rear: the tail steps out and the car drifts. At parking speeds the model blends into simple
// geometric steering so it never jitters. Classes differ in mass, power, grip, steering and body softness.
// Body pitch and roll are springs driven by the accelerations (for the renderer only).
// Units: metres, seconds, kilograms, newtons. Game coordinates: x east, y north, heading = atan2(dy, dx).

import {contactNormal,hullRing,diskHitsRings} from './collision_core.js?v=5abae64f22';
const G = 9.81;
// len, width, wheelbase, cg = fraction of wheelbase from the front axle to the centre of mass, h = CoM height.
export const CLASSES = {
  hatch:  {mass: 1150, power: 70e3,  maxSpeed: 46, brake: 9.5, grip: 1.05, cf: 62e3, cr: 66e3, wheelbase: 2.5, cg: .42, h: .52, steerMax: .62, soft: 1.0, drag: .34, label: 'compact'},
  sedan:  {mass: 1450, power: 105e3, maxSpeed: 52, brake: 9.2, grip: 1.0,  cf: 75e3, cr: 80e3, wheelbase: 2.8, cg: .45, h: .55, steerMax: .58, soft: 1.0, drag: .32, label: 'sedan'},
  police: {mass: 1750, power: 190e3, maxSpeed: 60, brake: 9.8, grip: 1.08, cf: 92e3, cr: 98e3, wheelbase: 2.95, cg: .47, h: .56, steerMax: .58, soft: .85, drag: .34, label: 'police'},
  taxi:   {mass: 1500, power: 100e3, maxSpeed: 50, brake: 9.0, grip: .98,  cf: 75e3, cr: 80e3, wheelbase: 2.8, cg: .45, h: .56, steerMax: .58, soft: 1.1, drag: .33, label: 'sedan'},
  suv:    {mass: 2050, power: 140e3, maxSpeed: 50, brake: 8.6, grip: .92,  cf: 90e3, cr: 95e3, wheelbase: 2.85, cg: .47, h: .72, steerMax: .55, soft: 1.5, drag: .4, label: 'SUV'},
  pickup: {mass: 2300, power: 160e3, maxSpeed: 49, brake: 8.2, grip: .9,   cf: 92e3, cr: 80e3, wheelbase: 3.4, cg: .4,  h: .75, steerMax: .52, soft: 1.4, drag: .42, label: 'truck'},
  van:    {mass: 2600, power: 110e3, maxSpeed: 40, brake: 7.8, grip: .88,  cf: 95e3, cr: 100e3, wheelbase: 3.3, cg: .45, h: .9,  steerMax: .52, soft: 1.8, drag: .5, label: 'van'},
  plow:   {mass: 9000, power: 220e3, maxSpeed: 30, brake: 6.5, grip: .85,  cf: 300e3, cr: 320e3, wheelbase: 3.9, cg: .45, h: 1.1, steerMax: .5, soft: 1.3, drag: .7, label: 'truck'},
  bus:    {mass: 12500, power: 210e3, maxSpeed: 26, brake: 6.0, grip: .85, cf: 400e3, cr: 420e3, wheelbase: 7.2, cg: .55, h: 1.2, steerMax: .62, soft: 1.6, drag: .9, label: 'bus'},
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createVehicle(kind = 'sedan', x = 0, y = 0, heading = 0) {
  const c = CLASSES[kind] ? kind : 'sedan';
  return {kind: c, x, y, heading, vx: 0, vy: 0, r: 0, steer: 0, speed: 0, ax: 0, ay: 0, pitch: 0, roll: 0, pv: 0, rv: 0,
    health: 100, engine: true, slip: 0, gear: 1, rpm: .15, braking: false, reversing: false};
}
// Speed along the car (m/s, negative = reversing) and sideways slide.
const forwardOf = v => v.vx;

// inp: {throttle 0..1, brake 0..1 (reverse when stopped), steer -1..1 (+ = left), handbrake bool}.
// solid(x, y) -> bool for the footprint test. dims: {len, width}. Returns {impact (m/s into the obstacle), slide}.
export function stepVehicle(v, inp, dt, solid, dims = {len: 4.5, width: 1.85}) {
  const P = dims.tune || CLASSES[v.kind], n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  let impact = 0;
  for (let i = 0; i < n; i++) impact = Math.max(impact, substep(v, P, inp, h, solid, dims));
  // Body motion (renderer): pitch from longitudinal, roll from lateral acceleration; springy, damped.
  for (const [k, kv, target] of [['pitch', 'pv', clamp(-v.ax * .012 * P.soft, -.09, .09)], ['roll', 'rv', clamp(v.ay * .011 * P.soft, -.11, .11)]]) {
    const acc = (target - v[k]) * 90 - v[kv] * 11; v[kv] += acc * dt; v[k] += v[kv] * dt;
  }
  v.speed = forwardOf(v);
  // Engine note: gear and revs from road speed (5 gears), for audio.
  const sp = Math.abs(v.vx), tops = [0, 7, 14, 23, 33, 99]; let g = 1;
  // Separate upshift/downshift thresholds so small speed fluctuations
  // around a gear boundary cannot repeatedly trigger the shift sound.
  while (g < 5 && sp > tops[g]) g++;
  if(v.gear===g+1 && sp>tops[g]-.8)g++;
  v.gear = v.vx < -.3 ? -1 : g; const lo = tops[g - 1], hi = Math.min(tops[g], P.maxSpeed);
  v.rpm = clamp(.18 + .78 * (sp - lo) / Math.max(1, hi - lo) * (g === 1 ? 1 : .85) + (g > 1 ? .12 : 0), .15, 1) * (v.engine ? 1 : 0);
  if (inp.throttle > .1 && sp < 1) v.rpm = Math.max(v.rpm, .25 + .6 * inp.throttle) * (v.engine ? 1 : 0);
  return {impact, slide: v.slip};
}

function substep(v, P, inp, dt, solid, dims) {
  const L = P.wheelbase, a = L * P.cg, b = L - a, m = P.mass, Iz = m * (L * L) * .33;
  const disabled = !v.engine || v.health <= 0;
  const throttle = disabled ? 0 : clamp(inp.throttle || 0, 0, 1), brakeIn = clamp(inp.brake || 0, 0, 1), hb = !!inp.handbrake;
  // A fast rack around town, finer near centre at highway speeds. Steering
  // release and countersteer should catch a slide faster than a fresh input.
  const spd=Math.abs(v.vx), input=clamp(inp.steer || 0,-1,1);
  const fast=clamp((spd-12)/25,0,1), lock=P.steerMax/(1+spd/14);
  const target=input*(1-.33*fast*(1-Math.abs(input)));
  const catching=target*v.steer<0 || Math.abs(target)<Math.abs(v.steer);
  const rate=catching?15:hb?10:8.6-3.8*fast;
  v.steer+=(target-v.steer)*(-Math.expm1(-dt*rate));
  const delta=v.steer*lock*(hb?1:1-.48*fast);
  v.wheelAngle=delta;
  // Longitudinal: drive (power-limited), service brake, reverse when stopped, rolling resistance and drag.
  let Fx = 0; v.braking = false; v.reversing = false;
  if (throttle > .02) {
    if (v.vx < -.4) { Fx += P.brake * m * throttle; v.braking = true; }
    else Fx += Math.min(m * (P.accel || 4.2), P.power / Math.max(4, spd)) * throttle * (v.vx > P.maxSpeed ? 0 : 1);
  }
  // Brake to a complete stop before engaging reverse. A fresh press at
  // rest still backs up immediately for deliberate parking manoeuvres.
  if (brakeIn <= .02) v.reverseDelay=0;
  if (brakeIn > .02) {
    if (v.vx > 0) {
      v.reverseDelay=.22;
      Fx -= P.brake * m * brakeIn;
      v.braking = true;
    } else if (v.reverseDelay>0) {
      v.reverseDelay=Math.max(0,v.reverseDelay-dt);
      v.braking=true;
    }
    else if (!disabled) { Fx -= Math.min(m * 2.4, P.power / 8) * brakeIn * (v.vx < -9 ? 0 : 1); v.reversing = true; }
  }
  // Wet asphalt reduces peak tyre force. Keep gentle pedal inputs linear.
  const grip=P.grip*(inp.rain ? .76 : 1);
  const traction=grip*G*m;
  Fx=clamp(Fx,-traction,traction);
  const sgn = Math.sign(v.vx);
  Fx -= sgn * (m * G * .013 + P.drag * v.vx * v.vx * 1.2);
  // Weight transfer from the last step's acceleration.
  const Fzf = clamp(m * G * b / L - m * v.ax * P.h / L, m * G * .15, m * G * .85);
  const Fzr = clamp(m * G * a / L + m * v.ax * P.h / L, m * G * .15, m * G * .85);
  let muF = grip, muR = grip * (hb ? .38 : 1);
  if (hb && spd > 0) Fx -= sgn * Math.min(Math.abs(v.vx) / dt * m * .5, Fzr * .8); // locked rear wheels
  // Traction circle (rear-driven feel): a lot of throttle at low speed eats into rear side grip.
  const driveShare = clamp(Math.abs(Fx) / (muR * Fzr + 1), 0, 1); muR *= Math.sqrt(Math.max(.15, 1 - driveShare * driveShare * .6));
  // Under service braking both axles share the remaining lateral grip.
  // Keep a small steering reserve for controlled emergency braking.
  if(v.braking&&!hb){
    const reserve=Math.sqrt(Math.max(.12,1-(Fx/traction)**2));
    muF=muR=grip*reserve;
  }
  // Gravity acts independently of the tyres. Hold at rest to avoid creep
  // on uneven pavement and ease in the slope force over the first 1 m/s.
  if(Number.isFinite(inp.gradePitch)&&!hb)
    Fx+=m*G*Math.sin(inp.gradePitch)*Math.min(1,spd);
  if (spd < 2.5 && !hb) {
    // Parking speeds: kinematic steering, no slip.
    const ax = Fx / m; v.vx += ax * dt;
    if (Math.sign(v.vx) !== sgn && sgn !== 0 && !(brakeIn > .02 && v.vx < 0) && !(throttle > .02 && v.vx > 0)) v.vx = 0;
    if (Math.abs(v.vx) < .05 && throttle < .02 && brakeIn < .02) v.vx = 0;
    v.vy *= Math.max(0, 1 - dt * 8); v.r = v.vx / L * Math.tan(delta); v.ax = ax; v.ay = v.vx * v.r; v.slip = 0;
  } else {
    // Slip angles and saturating tyre forces.
    const vxa = Math.max(Math.abs(v.vx), 1.5);
    const alphaF = Math.atan2(v.vy + a * v.r, vxa) - delta * sgn, alphaR = Math.atan2(v.vy - b * v.r, vxa);
    const Fyf = clamp(-P.cf * alphaF, -muF * Fzf, muF * Fzf), Fyr = clamp(-P.cr * alphaR, -muR * Fzr, muR * Fzr);
    const axB = (Fx - Fyf * Math.sin(delta)) / m + v.vy * v.r, ayB = (Fyf * Math.cos(delta) + Fyr) / m - v.vx * v.r;
    const rDot = (a * Fyf * Math.cos(delta) - b * Fyr) / Iz;
    const before = v.vx;
    v.vx += axB * dt; v.vy += ayB * dt; v.r += rDot * dt;
    if (Math.sign(v.vx) !== Math.sign(before) && !(brakeIn > .02 && v.vx < 0) && !(throttle > .02 && v.vx > 0)) v.vx = 0;
    v.ax = axB - v.vy * v.r; v.ay = ayB + v.vx * v.r;
    v.slip = Math.max(Math.abs(alphaR), Math.abs(alphaF) * .7) * Math.min(1, spd / 6);
    v.vy *= Math.max(0, 1 - dt * .4); v.r *= Math.max(0, 1 - dt * .3); // scrub
  }
  // Soft yaw limit based on available lateral grip. Releasing the handbrake
  // smoothly brings the rear axle back in line without snapping the heading.
  if(v.vx>6 && !hb){
    const cap=grip*G*(1.18+.16*(1-fast))/spd;
    const settle=1-Math.exp(-dt*(6+fast*7));
    v.r+=(clamp(v.r,-cap,cap)-v.r)*settle;
    const slipLimit=(.045-.022*fast)*spd;
    v.vy+=(clamp(v.vy,-slipLimit,slipLimit)-v.vy)*settle;
    if(Math.abs(input)<.03){
      v.r*=Math.exp(-dt*(2+fast*4));
      v.vy*=Math.exp(-dt*(2+fast*3));
    }
  }
  if(v.braking&&v.reverseDelay>0&&v.vx<.001&&sgn>=0)v.vx=0;
  // Continuous conservative chassis sweep at 120 Hz, including corner travel
  // from yaw. Actual browser callers provide a full convex-hull overlap query;
  // old point-only callers retain the chamfered perimeter safety samples.
  const c=Math.cos(v.heading),s=Math.sin(v.heading),wx=v.vx*c-v.vy*s,wy=v.vx*s+v.vy*c;
  const dx=wx*dt,dy=wy*dt,dh=v.r*dt;
  const pose={x:v.x,y:v.y,h:v.heading};
  const surface=solid.surface||solid;
  const hitAt=(x,y,h)=>{
    if(solid.hull?.(x,y,h,dims))return true;
    for(const [px,py] of footprint(x,y,h,dims)) {const a=surface(px,py);if(a)return a;}
    return false;
  };
  if(Math.hypot(dx,dy)+Math.abs(dh)<1e-7)return 0;
  let oldHit=null,hit=false,last=0;
  const n=Math.max(1,Math.ceil((Math.hypot(dx,dy)+Math.abs(dh)*Math.hypot(dims.len,dims.width)*.5)/.16));
  for(let i=1;i<=n;i++){
    const t=i/n,x=pose.x+dx*t,y=pose.y+dy*t,h=pose.h+dh*t;
    hit=hitAt(x,y,h);
    // A low-speed vehicle already touching an object can back away; never
    // allow a new outline sample to become occupied as part of this recovery.
    if(hit&&Math.hypot(v.vx,v.vy)<4&&(oldHit??=hitAt(pose.x,pose.y,pose.h))){
      const before=footprint(pose.x,pose.y,pose.h,dims),after=footprint(x,y,h,dims);
      let beforeFree=0,newHit=false,less=0,bx=0,by=0;
      for(let j=0;j<before.length;j++){const a=solid(...before[j]),b=solid(...after[j]);if(!a)beforeFree++;else{bx+=pose.x-before[j][0];by+=pose.y-before[j][1];}if(!a&&b)newHit=true;if(a&&!b)less++;}
      if(beforeFree&&!newHit&&(less>0||dx*bx+dy*by>1e-6))hit=false;
    }
    if(hit){
      let lo=last,hi=t;
      for(let j=0;j<6;j++){const a=(lo+hi)/2;if(hitAt(pose.x+dx*a,pose.y+dy*a,pose.h+dh*a))hi=a;else lo=a;}
      last=lo;break;
    }last=t;
  }
  if(hit){
    v.x=pose.x+dx*last;v.y=pose.y+dy*last;v.heading=pose.h+dh*last;
    // Estimate separating contact normal; retain the tangential velocity for a scrape.
    // No chassis-surface tangential friction is injected here; tyre slip remains in the solver.
    let [nx,ny]=contactNormal((ux,uy)=>hitAt(v.x+ux*.075,v.y+uy*.075,v.heading));
    const l=Math.hypot(nx,ny),speed=Math.hypot(wx,wy);
    let impact=speed;
    if(l>.05){
      nx/=l;ny/=l;
      const normal=Math.min(0,wx*nx+wy*ny);
      impact=-normal;
      const separation=-normal*1.08+.002*Math.abs(wx*ny-wy*nx);
      const slideX=wx+separation*nx,slideY=wy+separation*ny;
      const f=1-last,xx=v.x+(slideX*dt*f),yy=v.y+(slideY*dt*f);
      if(!hitAt(xx,yy,v.heading)){v.x=xx;v.y=yy;}
      const c1=Math.cos(v.heading),s1=Math.sin(v.heading);
      v.vx=slideX*c1+slideY*s1;v.vy=-slideX*s1+slideY*c1;
      v.r*=.55;
    }else {v.vx=-v.vx*.12;v.vy*=.25;v.r*=.3;}
    if(hit!=='soft'&&impact>6)v.health=Math.max(0,v.health-(impact-6)*(impact-6)*.12*1500/P.mass);
    return impact;
  }
  v.x=pose.x+dx;v.y=pose.y+dy;v.heading=Math.atan2(Math.sin(pose.h+dh),Math.cos(pose.h+dh));
  return 0;
}
export function footprint(x,y,heading,dims,pad=0){
 const ring=hullRing(x,y,heading,dims,pad);
 return ring.flatMap((a,i)=>{const b=ring[(i+1)%ring.length];return [a,[(a[0]+b[0])/2,(a[1]+b[1])/2]];});
}
// Hit by something (another car): push and spin, damage by relative speed.
export function bump(v, fromX, fromY, relSpeed) {
  const dx = v.x - fromX, dy = v.y - fromY, L = Math.hypot(dx, dy) || 1, c = Math.cos(v.heading), s = Math.sin(v.heading);
  const px = dx / L * relSpeed * .5, py = dy / L * relSpeed * .5;
  v.vx += px * c + py * s; v.vy += -px * s + py * c; v.r += (Math.random() - .5) * relSpeed * .15;
  if (relSpeed > 4) v.health = Math.max(0, v.health - (relSpeed - 4) * (relSpeed - 4) * .12);
}

// Match the game renderer's carriageway, including one-way motorway ramps.
// Keep these out of the city AI graph, which assumes surface intersections.
export function highwayHalf(tags){
  const {highway,bridge,tunnel}=tags;
  if(!['motorway','motorway_link','trunk','trunk_link'].includes(highway)||
     (tunnel&&tunnel!=='no')||(Number(tags.layer)<0&&bridge!=='yes'))return 0;
  const width=Number(tags.width), lanes=Number(tags.lanes);
  if(width>0&&width<40)return width/2;
  return lanes>0&&lanes<=10?lanes*1.65:highway.endsWith('_link')?3.2:5;
}

// The routing graph is not a collision map: parking lots, driveways,
// sidewalks, plazas and grass are all real ground. Only unreached terrain,
// physical obstacles, guardrails, steep unsupported changes and deep water
// block a car. Keep elevated roads separate using the vehicle's height.
export function vehicleGroundContact(x,y,origin,env,at){
 if(!env.loaded(x,y))return true;
 const z=origin.z;at??=env.vehicleGroundAt(x,y,z+.6);
 if(!Number.isFinite(at)||Math.abs(at-z)>2.2||env.railBlocks(origin.x,origin.y,x,y,z))return true;
 const water=env.waterAt(x,y);
 if(water&&water.level-at>.35)return 'soft';
 return env.colliderHit(x,y,at+.6,.06)?true:false;
}

// Match the actual rendered model rather than treating every sedan, bus and
// pickup as the same circular pad (which extended into adjacent lanes).
export function vehicleContains(v,dims,x,y,margin=.08){
 return diskHitsRings(x,y,.0001,[hullRing(v.x,v.y,v.heading,dims,margin)]);
}
