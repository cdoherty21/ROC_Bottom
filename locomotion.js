// Player locomotion rules (pure logic, no rendering: tested in node by tests/test_locomotion.mjs).
// Feel targets, from third-person action games in general (no code or data copied from any game):
// - Momentum: speed and direction change through acceleration, so starts, stops and sharp turns have
//   weight; the body turns toward where it is going at a rate that drops with speed (a sprint arcs).
// - Gaits: walk, jog (default) and sprint, plus crouch (slow, quiet). Analogue sticks pick walk/jog by tilt.
// - Jumps forgive the player: a jump pressed a moment before landing (buffer) or just after running off
//   an edge (coyote time) still happens.
// - Obstacles: jumping at something low vaults over it; something up to head height is climbed;
//   anything taller is a wall. Small steps (kerbs, stairs) are stepped up and down without leaving the
//   ground, so there is no bouncing on stairs.
// - Consequences: hard landings slow you; very hard ones knock you down. Sprinting into a wall staggers.
// Units: metres, seconds, radians. Game coordinates: x east, y north, z up; heading = atan2(dy, dx).

import {CHARACTER,sweepMove} from './collision_core.js?v=5abae64f22';

export const MOVE = {
  walk: 1.9, jog: 4.3, sprint: 7.6, crouch: 1.8, swimNote: 'swimming stays in water3d.js',
  accel: 15, sprintAccel: 10, decel: 19, airControl: .18,
  turnSlow: 14, turnFast: 8, // rad/s at walking pace and at a full sprint
  jump: 4.9, gravity: 9.81, coyote: .14, buffer: .16,
  stepUp: CHARACTER.stepHeight, stepDown: .35, radius: CHARACTER.radius, height: CHARACTER.height, skin: CHARACTER.skin, maxSlope: CHARACTER.maxSlope,
  vaultMax: 1.25, climbMax: 2.3, reach: .75,
  hardLand: -7.2, knockLand: -10.5, staggerSpeed: 5.2,
};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createMover(x = 0, y = 0, z = 0, heading = 0) {
  return {x, y, z, heading, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, crouch: false, gait: 'idle',
    coyote: 0, jumpBuf: 0, slow: 0, action: null, airTime: 0, minVz: 0, stride: 0, turnRate: 0};
}

// Ground and bounded object-top support. A separate reference cap prevents
// querying an unrelated roof/bridge above the player's feet.
export function moverFloor(env,x,y,z,allowance=MOVE.stepUp) {
  let g=env.ground(x,y,z);
  if(env.supportAt)return z-g>.065||allowance>MOVE.stepUp?Math.max(g,env.supportAt(x,y,z+allowance)??-Infinity):g;
  if(z-g>.1||allowance>MOVE.stepUp) for(let h=z+allowance;h>=Math.max(g,z-MOVE.stepDown-.6);h-=.05)if(env.solid(x,y,h)&&!env.solid(x,y,h+.05)){g=Math.max(g,h+.05);break;}
  return g;
}
function floorAt(env,x,y,z){
 const g=moverFloor(env,x,y,z);
 if(!env.supportAt||z-g<.10)return g;
 // A capsule can rest on the last few centimetres of a ledge while
 // walking off or after a blocked transfer. Only a contact already within
 // 9cm below the feet counts; this never pulls the character onto a lip.
 for(const [dx,dy] of [[.13,0],[-.13,0],[0,.13],[0,-.13]]){
   const h=env.supportAt(x+dx,y+dy,z+.015);
   if(Number.isFinite(h)&&h>=z-.09&&h<=z+.015)return Math.max(g,h);
 }
 return g;
}
const eased=p=>{p=clamp(p,0,1);return p*p*(3-2*p);};
function actionPose(a,k){
 const rise=a.kind==='vault'?.30:.43,transfer=a.kind==='vault'?.76:.83;
 const shift=eased((k-rise)/(transfer-rise));
 const z=k<rise?a.from.z+(a.crest-a.from.z)*eased(k/rise):k<transfer?a.crest:a.crest+(a.to.z-a.crest)*eased((k-transfer)/(1-transfer));
 return {x:a.from.x+(a.to.x-a.from.x)*shift,y:a.from.y+(a.to.y-a.from.y)*shift,z};
}
function supported(env,x,y,z){
  // No balancing on a knife edge, unsupported roof or an unloaded tile.
  const r=.19;
  return [[0,0],[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dy])=>{
    const X=x+dx,Y=y+dy;
    return (!env.loaded||env.loaded(X,Y))&&Math.abs(moverFloor(env,X,Y,z+.025,.025)-z)<.09;
  });
}
function traverseClear(a,env){
 let last=a.from;
 // Validate the entire continuous path in small samples before committing.
 // Runtime sweeps repeat these checks against moving/newly loaded obstacles.
 for(let i=1;i<=48;i++){
  const p=actionPose(a,i/48);
  if(env.loaded&&!env.loaded(p.x,p.y)||env.rail?.(last.x,last.y,p.x,p.y,p.z)||!free(env,p.x,p.y,p.z))return false;
  const terrain=env.ground(p.x,p.y,p.z);
  if(!Number.isFinite(terrain)||terrain>p.z+.035)return false;
  last=p;
 }
 return true;
}
// Find the first reachable lip and distinguish a narrow obstacle from a
// genuine supported platform. Long jumps and moving vehicle roofs are not
// selected; the player can still jump normally against anything taller.
export function traversalPlan(m,env,fx,fy){
 const from={x:m.x,y:m.y,z:m.z};let lip=null;
 for(let d=.24;d<=MOVE.reach+.12;d+=.055){
  const x=m.x+fx*d,y=m.y+fy*d;
  if(env.loaded&&!env.loaded(x,y))return null;
  const terrain=env.ground(x,y,m.z+MOVE.climbMax);
  const object=env.supportAt?.(x,y,m.z+MOVE.climbMax+.015);
  let top=Number.isFinite(object)?object:terrain;
  if(!env.supportAt&&env.solid(x,y,m.z+.3)){
   let h=.35;while(h<=MOVE.climbMax+.05&&env.solid(x,y,m.z+h))h+=.05;
   top=Math.max(terrain,m.z+h);
  }
  if(terrain>top)top=terrain;
  if(top<=m.z+MOVE.stepUp){
   if(env.solid(x,y,m.z+.45)||env.solid(x,y,m.z+1.2))return null; // non-eligible/tall obstacle
   continue;
  }
  if(top>m.z+MOVE.climbMax+.001)return null;
  lip={x,y,z:top,d};break;
 }
 if(!lip)return null;
 const h=lip.z-m.z,crest=lip.z+.12;
 const build=(kind,to)=>({kind,t:0,dur:kind==='vault'?.65+h*.18:.90+h*.23,from,to,crest,top:h,lip,speed:Math.min(2.5,m.speed)});
 // Landing must be truly supported and enough clear space to stand. Prefer
 // a short vault if there is a similar-height landing beyond the barrier.
 if(h<=MOVE.vaultMax)for(let d=lip.d+.55;d<=2.45;d+=.10){
   const x=m.x+fx*d,y=m.y+fy*d,z=moverFloor(env,x,y,m.z+.04,.20);
   if(!Number.isFinite(z)||Math.abs(z-m.z)>.85||!supported(env,x,y,z)||!free(env,x,y,z))continue;
   const a=build('vault',{x,y,z});if(traverseClear(a,env))return a;
 }
 // On a deep ledge, stand on its top rather than inventing a landing behind.
 for(let d=lip.d+.25;d<=Math.min(1.55,lip.d+.80);d+=.075){
   const x=m.x+fx*d,y=m.y+fy*d,z=moverFloor(env,x,y,lip.z,.035);
   if(Math.abs(z-lip.z)>.08||!supported(env,x,y,z)||!free(env,x,y,z))continue;
   const a=build('climb',{x,y,z});if(traverseClear(a,env))return a;
 }
 return null;
}
function free(env, x, y, z) {
  // The game collider already tests the player capsule. Do not apply a
  // second radius, which widened the player at a sidewalk or doorway.
  if(env.capsuleSolid)return !env.capsuleSolid(x,y,z);
  if(env.bodySolid)return !env.bodySolid(x,y,z+.35);
  const r = MOVE.radius * .7;
  return [.15,.75,1.6].every(h=>!env.solid(x,y,z+h)&&!env.solid(x+r,y,z+h)&&!env.solid(x-r,y,z+h)&&!env.solid(x,y+r,z+h)&&!env.solid(x,y-r,z+h));
}

// A genuine terrace/curb can auto-step up to 35 cm, but it must offer
// 25 cm of level support after its lip. A continuous slope steeper than 45° is not a step.
function terrainStep(env,ox,oy,x,y,z,g,rise){
  const dx=x-ox,dy=y-oy,len=Math.hypot(dx,dy);
  if(len<EPSILON)return false;
  if(rise<=len*(Math.tan(MOVE.maxSlope)+.002)+1e-6)return true;
  if(!env.capsuleSolid)return rise<=MOVE.stepUp; // legacy isolated point-query worlds, not the game
  const old=g-rise;let lo=0,hi=1;
  for(let j=0;j<7;j++){const t=(lo+hi)/2,h=env.ground(ox+dx*t,oy+dy*t,z);if(h<old+rise*.5)lo=t;else hi=t;}
  const ex=ox+dx*hi,ey=oy+dy*hi,tx=ex+dx/len*CHARACTER.stepWidth,ty=ey+dy/len*CHARACTER.stepWidth;
  if(env.loaded&&!env.loaded(tx,ty))return false;
  const support=env.ground(tx,ty,g+.03);
  return Number.isFinite(support)&&Math.abs(support-g)<.045&&free(env,x,y,g)&&free(env,ox,oy,g);
}
const EPSILON=1e-6;
// Shared swept horizontal motion. The probe uses a full capsule when available,
// samples exact grade at each microstep, and projects movement along contacts.
export function sweepCharacter(m,dx,dy,env){
 const physical=!env.exactGround&&env.physicsMove?.(m,dx,dy,0);
 if(physical){if(Number.isFinite(physical.z))m.z=physical.z;return physical;}
 const swept=sweepMove(m,dx,dy,(x,y,ox,oy)=>{
   if(env.loaded&&!env.loaded(x,y))return true;
   if(env.rail?.(ox,oy,x,y,m.z))return true;
   const from=floorAt(env,ox,oy,m.z),g=floorAt(env,x,y,m.z);
   if(!Number.isFinite(g)||!Number.isFinite(from))return true;
   const rise=g-from;
   if(m.grounded&&rise>MOVE.stepUp+EPSILON)return true;
   if(m.grounded&&rise>1e-6&&!terrainStep(env,ox,oy,x,y,m.z,g,rise))return true;
   // Airborne characters don't climb ledges by probing their ground sample.
   const foot=m.grounded&&g>=m.z-MOVE.stepDown?Math.max(g,m.z-MOVE.stepDown):m.z;
   if(!m.grounded&&g>m.z+.02)return true;
   return !free(env,x,y,foot);
 });
 // Rendered grade is discontinuous at a curb, not a metre-wide slope.
 // The exact analytic ground sweep owns feet elevation; Rapier still
 // sweeps the capsule through static and live vehicles and dynamic props.
 if(env.exactGround&&env.physicsMove){
   const g=m.grounded?floorAt(env,swept.x,swept.y,m.z):m.z;
   const dz=m.grounded&&g>=m.z-MOVE.stepDown&&g<=m.z+MOVE.stepUp?g-m.z:0;
   const r=env.physicsMove(m,swept.dx,swept.dy,dz);
   if(r){m.z=r.z;r.blocked ||=swept.blocked;return r;}
 }
 return swept;
}
function verticalSweep(m,target,env){
 const physical=!env.exactGround&&env.physicsMove?.(m,0,0,target-m.z);
 if(physical)return {z:physical.z,blocked:physical.blocked};
 const dz=target-m.z,n=Math.max(1,Math.ceil(Math.abs(dz)/CHARACTER.substep));let z=m.z;
 for(let i=1;i<=n;i++){
  const next=m.z+dz*i/n;
  if(!free(env,m.x,m.y,next)){
   let lo=0,hi=1;for(let k=0;k<8;k++){const f=(lo+hi)/2;if(free(env,m.x,m.y,z+(next-z)*f))lo=f;else hi=f;}
   return {z:z+(next-z)*lo,blocked:true};
  }z=next;
 }
 const actual=env.exactGround&&env.physicsMove?.(m,0,0,z-m.z);
 return actual?{z:actual.z,blocked:actual.blocked}:{z,blocked:false};
}

// inp: {dx, dy} desired direction in the world (length 0..1, already camera-relative), sprint, walk, crouch
// (held state), jump (pressed this step), aim (bool) + aimHeading. env: {solid(x, y, z), ground(x, y, zHint)}.
// Returns the events of this step: jump, land, hardland, knockdown, stagger, vault, climb, step, getup.
export function stepMover(m, inp, dt, env) {
  const ev = [];
  // Scripted moves (vault, climb, knockdown, stagger) own the body until they finish.
  if (m.action) {
    const a = m.action; a.t += dt; const k = clamp(a.t / a.dur, 0, 1);
    if (a.kind === 'vault' || a.kind === 'climb') {
      const p=actionPose(a,k);
      // Keep motion physically swept even during animation. Abort at the
      // last free pose if someone moves into the space after we committed.
      const oldZ=m.z;
      if(p.z>=m.z)m.z=verticalSweep(m,p.z,env).z;
      const clear=sweepMove(m,p.x-m.x,p.y-m.y,(x,y,ox,oy)=>!free(env,x,y,m.z)||env.loaded&&!env.loaded(x,y)||env.rail?.(ox,oy,x,y,m.z)||env.ground(x,y,m.z)>m.z+.035);
      const move=env.physicsMove?.(m,clear.dx,clear.dy,0)||clear;
      m.x=move.x;m.y=move.y;if(Number.isFinite(move.z))m.z=move.z;
      if(p.z<m.z)m.z=verticalSweep(m,p.z,env).z;
      m.vz=(m.z-oldZ)/Math.max(dt,1e-4);m.speed=0;
      if(Math.hypot(m.x-p.x,m.y-p.y)>.065||Math.abs(m.z-p.z)>.065){
        m.action=null;m.vx=m.vy=0;m.vz=Math.min(0,m.vz);m.grounded=false;return ev;
      }
    } else { // knocked down or staggering: slide to a stop, still blocked by walls
      const f = Math.max(0, 1 - 5 * dt); m.vx *= f; m.vy *= f; m.speed = Math.hypot(m.vx, m.vy);
      const swept=sweepCharacter(m,m.vx*dt,m.vy*dt,env);m.x=swept.x;m.y=swept.y;if(swept.blocked){m.vx=swept.dx/Math.max(dt,1e-4);m.vy=swept.dy/Math.max(dt,1e-4);}
      const g = env.ground(m.x, m.y, m.z + MOVE.stepUp); if (g < m.z) m.z = Math.max(g, m.z - 4 * dt); else m.z = g;
    }
    if (k >= 1) {
      if (a.kind === 'knockdown') { m.action = {kind: 'getup', t: 0, dur: 1.1,physicalImpact:!!a.physicalImpact}; ev.push('getup'); return ev; }
      if (a.kind === 'vault' || a.kind === 'climb') {
        const floor=floorAt(env,m.x,m.y,m.z);
        m.vz=0;m.grounded=Math.abs(m.z-floor)<.09&&free(env,m.x,m.y,floor);
        if(m.grounded){m.z=floor;m.lastFall=0;ev.push('land');}

      }
      m.action = null; if (a.kind === 'vault'&&m.grounded) { m.vx = Math.cos(m.heading) * a.speed; m.vy = Math.sin(m.heading) * a.speed; }
    }
    return ev;
  }
  const mag = Math.min(1, Math.hypot(inp.dx || 0, inp.dy || 0));
  m.crouch = !!inp.crouch && m.grounded;
  m.gait = mag < .05 ? 'idle' : m.crouch ? 'crouch' : inp.sprint ? 'sprint' : inp.walk || mag < .55 ? 'walk' : 'jog';
  const top = {idle: 0, walk: MOVE.walk, jog: MOVE.jog, sprint: MOVE.sprint, crouch: MOVE.crouch}[m.gait] * (m.gait === 'walk' ? Math.max(.6, Math.min(1, mag / .55)) : 1);
  const slowK = m.slow > 0 ? .35 : 1; m.slow = Math.max(0, m.slow - dt);
  const dirX = mag > .05 ? inp.dx / mag : 0, dirY = mag > .05 ? inp.dy / mag : 0;
  const tvx = dirX * top * slowK, tvy = dirY * top * slowK;
  // Accelerate the velocity toward the target velocity (vector), weaker in the air.
  const speedNow = Math.hypot(m.vx, m.vy), speeding = top > speedNow;
  let rate = speeding ? (m.gait === 'sprint' ? MOVE.sprintAccel : MOVE.accel) : MOVE.decel;
  if (!m.grounded) rate *= MOVE.airControl;
  const ddx = tvx - m.vx, ddy = tvy - m.vy, dl = Math.hypot(ddx, ddy), stepV = rate * dt;
  if (dl <= stepV) { m.vx = tvx; m.vy = tvy; } else { m.vx += ddx / dl * stepV; m.vy += ddy / dl * stepV; }
  m.speed = Math.hypot(m.vx, m.vy);
  // Facing: toward the aim while aiming, else toward the movement (input when slow, velocity when fast).
  const prevHeading = m.heading;
  const want = inp.aim && inp.aimHeading != null ? inp.aimHeading : m.speed > .6 ? Math.atan2(m.vy, m.vx) : mag > .05 ? Math.atan2(dirY, dirX) : m.heading;
  const turn = MOVE.turnSlow + (MOVE.turnFast - MOVE.turnSlow) * clamp(m.speed / MOVE.sprint, 0, 1);
  const diff = wrap(want - m.heading); m.heading = wrap(m.heading + clamp(diff, -turn * dt, turn * dt));
  m.turnRate = wrap(m.heading - prevHeading) / Math.max(dt, 1e-4);
  // Jump: buffered presses and coyote time. Jumping at an obstacle vaults or climbs instead.
  m.jumpBuf = inp.jump ? MOVE.buffer : Math.max(0, m.jumpBuf - dt);
  m.coyote = m.grounded ? MOVE.coyote : Math.max(0, m.coyote - dt);
  if (m.jumpBuf > 0 && m.coyote > 0 && !m.crouch) {
    const fx=mag>.05?dirX:Math.cos(m.heading),fy=mag>.05?dirY:Math.sin(m.heading);
    m.jumpBuf=0;m.coyote=0;
    const a=m.grounded&&!inp.aim?traversalPlan(m,env,fx,fy):null;
    if(a){m.heading=Math.atan2(fy,fx);m.action=a;m.grounded=false;m.vx=m.vy=m.vz=0;m.speed=0;ev.push(a.kind);return ev;}
    m.vz = MOVE.jump + (m.gait === 'sprint' ? .4 : 0); m.grounded = false; ev.push('jump');
  }
  // Sweep rather than teleporting to an axis endpoint. Contacts glide along their
  // tangent (including diagonal façades) instead of consuming both velocity axes.
  const sx=m.x,sy=m.y,wantX=m.vx*dt,wantY=m.vy*dt,sweep=sweepCharacter(m,wantX,wantY,env);
  m.x=sweep.x;m.y=sweep.y;
  if(sweep.blocked){m.vx=sweep.dx/Math.max(dt,1e-4);m.vy=sweep.dy/Math.max(dt,1e-4);}
  const moved = Math.hypot(m.x - sx, m.y - sy), wanted = Math.hypot(wantX, wantY);
  if (wanted > 1e-4 && sweep.blocked && moved < wanted * .78 && speedNow > MOVE.staggerSpeed && m.grounded) {
    m.action = {kind: 'stagger', t: 0, dur: .55}; m.vx = m.vy = 0; ev.push('stagger'); return ev;
  }
  m.speed = Math.hypot(m.vx, m.vy);
  // Vertical: gravity, ground snapping on stairs and kerbs, landings.
  const g = floorAt(env, m.x, m.y, m.z);
  if (m.grounded && m.vz <= 0) {
    if (g >= m.z - MOVE.stepDown && g <= m.z + MOVE.stepUp) { if (Math.abs(g - m.z) > .05) ev.push('step'); m.z = env.physicsMove ? verticalSweep(m,g,env).z : g; m.vz = 0; }
    else if (g < m.z - MOVE.stepDown) { m.grounded = false; m.airTime = 0; m.minVz = 0; } // ran off an edge
  }
  if (!m.grounded) {
    const startVz=m.vz;
    m.vz -= MOVE.gravity * dt; m.airTime += dt; m.minVz = Math.min(m.minVz, m.vz);
    const proposed=m.z+(startVz+m.vz)*.5*dt;let land=proposed<=g;
    if(env.capsuleSolid){const swept=verticalSweep(m,land?g:proposed,env);m.z=swept.z;if(swept.blocked){if(m.vz>0)m.vz=0;else {land=Math.abs(m.z-g)<.09;if(!land)m.vz=0;}}}
    else m.z=proposed;
    if (land) {
      const fall = m.minVz; m.z = Math.max(g,m.z); m.vz = 0; m.grounded = true; m.coyote = MOVE.coyote;
      if (fall < MOVE.knockLand) { m.action = {kind: 'knockdown', t: 0, dur: .9}; m.vx *= .2; m.vy *= .2; ev.push('knockdown'); }
      else if (fall < MOVE.hardLand) { m.slow = .45; m.vx *= .4; m.vy *= .4; ev.push('hardland'); }
      else ev.push('land');
      m.lastFall = fall; m.minVz = 0;
    }
  }
  // Footfalls for audio: one per stride (longer at higher speed).
  if (m.grounded && moved > .003 && m.speed > .3 && !ev.some(e=>e==='land'||e==='hardland'||e==='knockdown')) { m.stride += moved; const len = .48 + Math.min(7,m.speed) * .16; if (m.stride >= len) { m.stride -= len; ev.push('footstep'); } } else if (!m.grounded || m.speed < .1 || ev.some(e=>e==='land'||e==='hardland'||e==='knockdown')) m.stride=0;
  return ev;
}
// Knock the player down (car hit, explosion of paint, falling off something tall). Strength scales the slide.
export function knockDown(m, fromX, fromY, strength = 4) {
  if (m.action?.kind === 'knockdown' || m.action?.kind === 'getup') return false;
  const dx = m.x - fromX, dy = m.y - fromY, L = Math.hypot(dx, dy) || 1;
  m.vx = dx / L * strength; m.vy = dy / L * strength; m.action = {kind: 'knockdown', t: 0, dur: .9 + strength * .05}; return true;
}

// The keys jog (the owner's rule: walking was too slow to get around); holding Alt strolls. Analog tilt continues to
// determine gait independently. Scripted approaches retain authored intent.
export function keyboardWalkIntent(keys,autoMove=null){
  if(autoMove)return !!autoMove.walk;
  return keys.has('alt')&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>keys.has(k));
}
