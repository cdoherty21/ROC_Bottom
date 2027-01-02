// Flight physics (pure logic, tested in node by tests/test_flight.mjs). A rigid body with six degrees of freedom:
// lift, drag, side force and thrust act on it, and the wheels are springs with tyres. Sizes, weights, wing areas and
// engine power are the published figures of the real aircraft each type is based on; handling values are tuned.
//
// What the pilot feels comes from the forces, not from scripts: a bank turns the aircraft because the lift tilts, a
// slow wing stalls and the nose drops, a heavy jet needs a long runway, flaps let it fly slower, wheels cost drag.
// The help is small and can be switched off (`assist`): the trim follows the speed so the nose stays where it is put
// when the stick is let go, and small bank angles level themselves.
//
// Units: metres, seconds, kilograms, newtons, radians. World: x east, y north, z up (metres above 150 m, like the map).
// Body: x forward, y left, z up. Rates w = [roll right, nose DOWN, yaw left] (right-hand rule on those axes).
export const G = 9.81, KT = 1.94384, FT = 3.28084;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// mass kg (typical flying weight), S wing area m2, b span m, len m, engines; power W (propellers) or thrust N (jets), total.
// clMax clean and with full flaps, cd0 clean drag, roll = fastest roll rate rad/s, g = most g a full pull asks for.
// main/nose = wheel positions [x forward, half track], h = height of the centre of mass above the ground on its wheels.
export const TYPES = {
  skylark: {name: 'Skylark 172', real: 'Cessna 172', kind: 'prop', mass: 1050, S: 16.2, b: 11, len: 8.28, power: 134e3, static: 2900, cl0: .32, clMax: 1.55, clFlap: 2.1, cd0: .031, e: .76, roll: 1.35, pitchF: 2.9, g: 3.2, gMin: -1.2, vne: 84, main: [-.45, 1.27], nose: 1.25, h: 1.15, fixedGear: true, seats: 4, brake: .42},
  comet: {name: 'Comet 300', real: 'Extra 300 aerobatic', kind: 'prop', mass: 870, S: 10.4, b: 8, len: 6.95, power: 224e3, static: 5200, cl0: .02, clMax: 1.5, clFlap: 1.5, cd0: .028, e: .78, roll: 6.2, pitchF: 4.6, g: 8, gMin: -6, vne: 113, main: [.75, .92], nose: -3.1, h: 1.35, fixedGear: true, tail: true, noFlaps: true, seats: 2, brake: .2, wild: true},
  warbird: {name: 'Geneseo Mustang', real: 'P-51D Mustang', kind: 'prop', mass: 4170, S: 21.8, b: 11.28, len: 9.83, power: 1.1e6, static: 15500, cl0: .12, clMax: 1.5, clFlap: 1.95, cd0: .0185, e: .8, roll: 1.9, pitchF: 3.4, g: 6.5, gMin: -3, vne: 225, main: [.85, 1.8], nose: -3.95, h: 2.0, tail: true, seats: 1, brake: .2, wild: true},
  regent: {name: 'Regent 350', real: 'Beechcraft King Air 350', kind: 'prop', engines: 2, mass: 6000, S: 28.8, b: 17.65, len: 14.22, power: 1.3e6, static: 24500, cl0: .26, clMax: 1.6, clFlap: 2.3, cd0: .026, e: .8, roll: 1.05, pitchF: 2.4, g: 2.9, gMin: -1, vne: 135, main: [-.55, 2.6], nose: 4.35, h: 1.95, seats: 11, brake: .42},
  envoy: {name: 'Envoy CJ', real: 'Cessna Citation CJ4', kind: 'jet', engines: 2, mass: 6700, S: 30.7, b: 15.5, len: 16.26, thrust: 32.2e3, cl0: .2, clMax: 1.5, clFlap: 2.15, cd0: .021, e: .8, roll: 1.35, pitchF: 2.5, g: 3, gMin: -1, vne: 215, main: [-.7, 1.9], nose: 5.6, h: 1.55, seats: 10, brake: .42},
  shuttle145: {name: 'Shuttle 145', real: 'Embraer ERJ-145', kind: 'jet', engines: 2, mass: 18500, S: 51.2, b: 20.04, len: 29.87, thrust: 66e3, cl0: .22, clMax: 1.5, clFlap: 2.25, cd0: .021, e: .8, roll: .8, pitchF: 1.7, g: 2.3, gMin: -.4, vne: 195, main: [-1.1, 2.05], nose: 13.35, h: 2.2, seats: 50, brake: .4},
  commuter900: {name: 'Commuter 900', real: 'Bombardier CRJ-900', kind: 'jet', engines: 2, mass: 32000, S: 70.6, b: 24.85, len: 36.4, thrust: 126.8e3, cl0: .24, clMax: 1.6, clFlap: 2.4, cd0: .02, e: .82, roll: .75, pitchF: 1.55, g: 2.2, gMin: -.4, vne: 200, main: [-1.2, 2.05], nose: 16.1, h: 2.35, seats: 76, brake: .4},
  regional175: {name: 'Regional 175', real: 'Embraer E175', kind: 'jet', engines: 2, mass: 34000, S: 72.7, b: 28.65, len: 31.68, thrust: 122.8e3, cl0: .25, clMax: 1.6, clFlap: 2.45, cd0: .02, e: .82, roll: .75, pitchF: 1.55, g: 2.2, gMin: -.4, vne: 195, main: [-1, 2.6], nose: 10.4, h: 3, seats: 76, brake: .4},
  narrow320: {name: 'Narrowbody 320', real: 'Airbus A320', kind: 'jet', engines: 2, mass: 62000, S: 122.6, b: 35.8, len: 37.57, thrust: 236e3, cl0: .26, clMax: 1.65, clFlap: 2.7, cd0: .0195, e: .82, roll: .68, pitchF: 1.4, g: 2.1, gMin: -.3, vne: 190, main: [-1.1, 3.8], nose: 11.54, h: 3.7, seats: 180, brake: .4},
  narrow738: {name: 'Narrowbody 800', real: 'Boeing 737-800', kind: 'jet', engines: 2, mass: 60500, S: 124.6, b: 35.79, len: 39.47, thrust: 234e3, cl0: .25, clMax: 1.62, clFlap: 2.65, cd0: .0195, e: .82, roll: .7, pitchF: 1.4, g: 2.1, gMin: -.3, vne: 190, main: [-1.1, 2.86], nose: 14.5, h: 3.35, seats: 175, brake: .4},
  freighter757: {name: 'Freighter 757', real: 'Boeing 757-200F', kind: 'jet', engines: 2, mass: 90000, S: 185, b: 38.05, len: 47.32, thrust: 356e3, cl0: .25, clMax: 1.62, clFlap: 2.65, cd0: .0195, e: .82, roll: .6, pitchF: 1.25, g: 2, gMin: -.2, vne: 190, main: [-1.2, 3.66], nose: 17.1, h: 4.6, seats: 2, brake: .4, cargo: true},
};
for (const [id, t] of Object.entries(TYPES)) {
  t.id = id; t.engines ||= 1; t.AR = t.b * t.b / t.S; t.cla = 2 * Math.PI * t.AR / (t.AR + 2.6); t.k = 1 / (Math.PI * t.AR * t.e);
  t.I = [t.mass * (t.b * .125) ** 2, t.mass * (t.len * .185) ** 2, t.mass * ((t.b + t.len) * .1) ** 2];
  t.vs = stallSpeed(t, 0); t.vs0 = stallSpeed(t, 1); // clean and landing stall speed at sea level
  t.vr = 1.12 * stallSpeed(t, .45); t.vapp = 1.3 * t.vs0; // rotate and approach speeds
}
export function density(z) { return 1.225 * Math.exp(-(z + 150) / 9300); }
export function stallSpeed(t, flaps = 0, load = 1, z = -150) { return Math.sqrt(2 * t.mass * G * load / (density(z) * t.S * mix(t.clMax, t.clFlap, flaps))); }

// Quaternions [w, x, y, z], body to world.
export const qMul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
export function rotate(q, v) { const [w, x, y, z] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; }
export const unrotate = (q, v) => rotate([q[0], -q[1], -q[2], -q[3]], v);
// heading: atan2(dy, dx) like every vehicle; pitch: nose up; bank: right wing down.
export function fromAngles(heading, pitch = 0, bank = 0) {
  const h = [Math.cos(heading / 2), 0, 0, Math.sin(heading / 2)], p = [Math.cos(pitch / 2), 0, -Math.sin(pitch / 2), 0], b = [Math.cos(bank / 2), Math.sin(bank / 2), 0, 0];
  return qMul(qMul(h, p), b);
}
export function angles(q) { const f = rotate(q, [1, 0, 0]), l = rotate(q, [0, 1, 0]), u = rotate(q, [0, 0, 1]); return {heading: Math.atan2(f[1], f[0]), pitch: Math.asin(clamp(f[2], -1, 1)), bank: Math.atan2(l[2], u[2])}; }
export const compass = heading => ((90 - heading * 180 / Math.PI) % 360 + 360) % 360;

export function createAircraft(type = 'skylark', x = 0, y = 0, z = 0, heading = 0, o = {}) {
  const T = TYPES[type]; if (!T) throw Error('Unknown aircraft ' + type);
  const tilt = T.tail ? restPitch(T) : 0, q = fromAngles(heading, o.pitch ?? (o.speed ? 0 : tilt), 0), s = o.speed || 0, f = rotate(q, [1, 0, 0]);
  return {type, x, y, z: z + (o.speed ? 0 : T.h * (T.tail ? Math.cos(tilt) : 1) + (T.tail ? T.main[0] * Math.sin(tilt) * -1 : 0)), v: [f[0] * s, f[1] * s, f[2] * s], q, w: [0, 0, 0],
    throttle: o.throttle ?? 0, spool: o.throttle ?? 0, engine: o.engine ?? true, flaps: o.flaps ?? 0, flapSet: o.flaps ?? 0, gear: o.gear ?? 1, gearDown: (o.gear ?? 1) > .5, brake: false,
    stick: [0, 0, 0], alpha: 0, beta: 0, airspeed: s, load: 1, stall: 0, onGround: !o.speed, wheels: [0, 0, 0], health: 100, crashed: false, spoiler: 0, reverse: 0, pushback: false, pushbackHold: 0, pushbackBlocked: false, t: 0, prop: 0};
}
export function restPitch(T) { return Math.atan2(.62 * T.h, T.main[0] - T.nose); } // tail-wheel aircraft sit nose up
export function wheelPoints(T) { const g = T.tail ? .62 : 0; return [[T.nose, 0, -T.h + (T.tail ? T.h * g : 0)], [T.main[0], T.main[1], -T.h], [T.main[0], -T.main[1], -T.h]]; }
// Match visual suspension to the completed rigid body pose. Springs use
// vertical penetration; local gear strut travel divides by its vertical
// projection, so a banked aircraft's visible wheels land on the same grade.
export function wheelTravel(a,ground){
 const up=rotate(a.q,[0,0,1])[2];
 if(a.gear<=.6||up<.35)return [0,0,0];
 return wheelPoints(TYPES[a.type]).map(r=>{const p=rotate(a.q,r),h=ground(a.x+p[0],a.y+p[1]);return Number.isFinite(h)?Math.max(0,(h-a.z-p[2])/up):0;});
}
function hullPoints(T) { const L = T.len, up = T.kind === 'jet' ? .02 : .05, belly = T.h > 2.9 ? -T.h * .55 : -T.h * .5; return [[L * .46, 0, 0, 'nose'], [-L * .5, 0, L * .06, 'tail'], [-L * .1, T.b / 2, T.b * up, 'wing'], [-L * .1, -T.b / 2, T.b * up, 'wing'], [L * .12, 0, belly, 'belly'], [-L * .16, 0, belly, 'belly'], [-L * .1, 0, L * .2, 'fin']]; }

// Ground speed is distinct from airspeed: wind cannot activate reverse mode,
// and holding the reverse control in the air remains ordinary power reduction.
export function signedGroundSpeed(a){
  const f=rotate(a.q,[1,0,0]),l=Math.hypot(f[0],f[1])||1;
  return (a.v[0]*f[0]+a.v[1]*f[1])/l;
}
export const PUSHBACK_SPEED=2.0;
export function groundPower(a,{forward=0,backward=0,reverse=false,brake=0,steer=0,taxiLimit=false}={},dt){
  forward=clamp(forward,0,1);backward=clamp(backward,0,1);
  const speed=signedGroundSpeed(a),grounded=a.onGround&&a.gear>.9;
  const taxi=grounded&&Math.hypot(a.v[0],a.v[1])<8;
  let throttle=clamp(a.throttle+(forward-backward)*dt*.6,0,1);
  if(grounded&&forward<.03)throttle=Math.max(0,throttle-dt*.95);
  const backing=grounded&&forward<.03&&(reverse||backward>.3);
  if(backing||grounded&&brake>.05)throttle=0;
  // Avoid applying full power against sharply steered wheels during taxi.
  // At a straight takeoff roll the standard engine spool is unchanged.
  if(taxi&&Math.abs(steer)>.18&&forward>.03){
    const cap=TYPES[a.type].kind==='prop'?.35:.42;
    throttle=Math.min(throttle,cap+(1-cap)*Math.max(0,1-Math.abs(steer)*2));
  }
  // Assisted airport taxi is a bounded speed request, not a position change.
  // A clear runway retains full takeoff power; raw controls never set this limit.
  if(grounded&&taxiLimit&&!backing&&!reverse){
    if(forward>.03){const goal=7.5*forward;throttle=Math.min(throttle,clamp(.14+(goal-Math.max(0,speed))*.13,0,1));if(speed>goal+1.5)brake=Math.max(brake,clamp((speed-goal-1.5)*.17,0,.55));}
    else if(speed>1.4)brake=Math.max(brake,.18);
  }
  // S doubles as the brake. Only the dedicated reverse key skips its hold delay.
  const ready=backing&&brake<.05&&(a.pushback||Math.hypot(a.v[0],a.v[1])<.5);
  a.pushbackHold=ready?Math.min(.35,(a.pushbackHold||0)+dt):0;
  const pushback=!!ready&&(reverse||a.pushbackHold>=.35);
  if(backing&&!pushback)brake=1;
  if(grounded&&speed<-.12&&!pushback)brake=1;
  return {throttle,brake,pushback,taxi};
}
// Optional player comfort layer. Normal aircraft convert the stick to game-like
// bank and climb/descent requests, still through the original aerodynamic servo.
// Air traffic, raw mode and the aerobatic aircraft retain the existing inputs.
export function gameFlightAssist(a,inp,{agl=Infinity}={}){
  const T=TYPES[a.type];
  if(!T||inp.assist===false||T.wild||a.onGround)return inp;
  const e=angles(a.q),v=Math.max(a.airspeed,1),r=clamp(inp.roll||0,-1,1),p=clamp(inp.pitch||0,-1,1);
  const targetBank=.59*r,roll=clamp((targetBank-e.bank)*2.15-a.w[0]*.62,-1,1);
  let target=p*clamp(v*.115,3.6,11.5);
  // Give a departing aircraft a brief gentle climb when the player releases
  // the rotate control instead of immediately trying to hold runway height.
  if(Math.abs(p)<.04&&inp.throttle>.65&&agl<16&&a.v[2]>0)target=Math.min(3.2,Math.max(1.3,a.v[2]));
  // A gentle flare request near the ground, only while the player commands
  // descent at low power with landing gear extended; there is no automatic
  // approach, teleportation, collision bypass, or artificial lift.
  const flare=p<-.05&&a.gear>.9&&agl<22&&inp.throttle<.52&&a.stall<.16;
  if(flare)target=Math.max(target,-Math.max(.65,Math.min(8,agl*.18+.4)));
  let pitch=clamp((target-a.v[2])*.14+a.w[1]*.7,-.72,.72);
  const safe=stallSpeed(T,a.flaps,1,a.z);
  if(a.stall>.25||v<safe*1.04&&!flare)pitch=Math.min(pitch,-.10);
  else if(v<safe*1.16&&!flare)pitch=Math.min(pitch,.15);
  return {...inp,pitch,roll};
}
// inp: {pitch (+ = pull), roll (+ = right), yaw (+ = right), throttle (0..1), brake 0..1, flaps 0..1, gear bool, assist (default on)}
// env: {ground(x, y) -> z, water(x, y) -> bool, wind [x, y, z], gust [x, y, z] (turbulence, m/s), solid(x, y, z) -> bool, rough(x, y) -> bool (grass)}
// Returns events of this step: {touchdown (m/s down), scrape, crash: reason, stall}.
export function stepAircraft(a, inp, dt, env) {
  const out = {touchdown: 0, scrape: 0, crash: null, impact: 0}; if (a.crashed) return out;
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  for (let i = 0; i < n && !a.crashed; i++) substep(a, inp, h, env, out);
  a.t += dt; return out;
}
function substep(a, inp, dt, env, out) {
  const T = TYPES[a.type], assist = inp.assist !== false, m = T.mass, W = m * G;
  // Controls move at a real rate: big ailerons and elevators take a moment.
  const rate = T.wild ? 7 : T.mass > 15000 ? 3.2 : 4.6;
  for (const [i, k] of [[0, 'pitch'], [1, 'roll'], [2, 'yaw']]) a.stick[i] += clamp(clamp(inp[k] || 0, -1, 1) - a.stick[i], -rate * dt, rate * dt);
  if (inp.throttle != null) a.throttle = clamp(inp.throttle, 0, 1);
  if (inp.flaps != null) a.flapSet = T.noFlaps ? 0 : clamp(inp.flaps, 0, 1); if (inp.gear != null) a.gearDown = T.fixedGear || !!inp.gear || a.onGround;
  a.flaps += clamp(a.flapSet - a.flaps, -dt * .22, dt * .22); a.gear += clamp((a.gearDown ? 1 : 0) - a.gear, -dt * .3, dt * .3);
  const speed=signedGroundSpeed(a);
  const supported=a.onGround&&a.gear>.9&&(a.wheels[1]+a.wheels[2]>.001);
  const reverseRequest=!!inp.pushback&&supported&&a.throttle<.03&&(inp.brake||0)<.05&&(a.pushback||Math.abs(speed)<.6)&&Math.hypot(a.v[0],a.v[1])<2.6;
  const noseForward=rotate(a.q,[1,0,0]),flatLength=Math.hypot(noseForward[0],noseForward[1])||1;
  const flat=[noseForward[0]/flatLength,noseForward[1]/flatLength];
  a.pushbackBlocked=false;
  if(reverseRequest){
    // A fictional ground crew pushes from idle. Stop before solid objects,
    // water or the map edge; never teleport or apply reverse engine thrust.
    const look=Math.max(.35,-speed*.5);
    a.pushbackBlocked=hullPoints(T).some(([x,y,z])=>{
      const p=rotate(a.q,[x,y,z]),px=a.x+p[0]-flat[0]*look,py=a.y+p[1]-flat[1]*look,pz=a.z+p[2];
      return env.solid?.(px,py,pz)||env.water?.(px,py)||env.contains&&!env.contains(px,py);
    });
  }
  a.pushback=reverseRequest&&!a.pushbackBlocked;
  const brakeInput=Math.max(inp.brake||0,a.pushbackBlocked||supported&&speed<-.12&&!a.pushback?1:0);
  a.brake = brakeInput > .05;
  const wind = env.wind || [0, 0, 0], gust = env.gust || [0, 0, 0], rho = density(a.z);
  const vb = unrotate(a.q, [a.v[0] - wind[0] - gust[0], a.v[1] - wind[1] - gust[1], a.v[2] - wind[2] - gust[2]]), V = Math.hypot(...vb), qbar = .5 * rho * V * V, qS = qbar * T.S;
  a.airspeed = V; const alpha = V > 1 ? Math.atan2(-vb[2], Math.max(.01, Math.abs(vb[0]))) * (vb[0] < 0 ? -1 : 1) : 0, beta = V > 1 ? vb[1] / V : 0; a.alpha = alpha; a.beta = beta;

  // Lift: straight up to the stall, then it falls away toward a flat plate.
  const clMax = mix(T.clMax, T.clFlap, a.flaps), cl0 = T.cl0 + (T.clFlap - T.clMax) * .8 * a.flaps, aStall = (clMax - cl0) / T.cla + .035, aNeg = -(T.wild ? 1.25 : .95) / T.cla;
  const lin = cl0 + T.cla * alpha, over = smooth(aStall - .035, aStall + .09, alpha) + smooth(-aNeg, -aNeg + .12, -alpha), plate = 1.15 * Math.sin(2 * alpha);
  const CL = mix(clamp(lin, -1.3, clMax * 1.02), plate, clamp(over, 0, 1)); a.stall = V > 4 && !a.onGround ? clamp(over, 0, 1) : 0;
  const ground = env.ground(a.x, a.y), agl = a.z - T.h - ground, geff = clamp((T.b - agl) / T.b, 0, 1); // ground effect: the cushion in the flare
  const mach = V / 325, wave = T.kind === 'jet' ? Math.max(0, mach - .74) ** 2 * 6 : Math.max(0, mach - .62) ** 2 * 5;
  const onWheels = a.wheels[1] + a.wheels[2] > 0;
  const wantSpoil = onWheels && T.kind === 'jet' && T.mass > 5000 && (a.throttle < .1 && a.brake && V > 15) ? 1 : 0; a.spoiler += clamp(wantSpoil - a.spoiler, -2 * dt, 2 * dt);
  const CD = T.cd0 + T.k * CL * CL * (1 - .45 * geff * geff) + .055 * a.flaps * a.flaps + .012 * a.flaps + (T.fixedGear ? 0 : .019 * a.gear) + wave + .06 * a.spoiler + 1.35 * clamp(over, 0, 1) * Math.sin(alpha) ** 2 + .6 * beta * beta + 2.2 * Math.max(0, V / T.vne - 1) ** 2;
  const lift = qS * CL * (1 - .7 * a.spoiler), drag = qS * CD, side = -qS * .85 * beta;
  // Wind axes to body axes.
  const ca = Math.cos(alpha), sa = Math.sin(alpha), sg = vb[0] < 0 ? -1 : 1; let F = [(-drag * ca) * sg + lift * sa, side - drag * beta, lift * ca + drag * sa];

  // Engines.
  const want = a.engine && a.health > 12 ? a.throttle : 0; a.spool += (want - a.spool) * (1 - Math.exp(-dt * (T.kind === 'jet' ? (want > a.spool ? .75 : 1) : 3)));
  const rho1 = rho / 1.225; let thrust;
  if (T.kind === 'jet') { thrust = T.thrust * (a.spool * .97 + (a.engine ? .03 : 0)) * rho1 ** .75 * (1 - .32 * Math.min(1, mach)); a.reverse += clamp((wantSpoil && V > 25 ? 1 : 0) - a.reverse, -dt * 1.5, dt * 1.5); thrust = mix(thrust, -T.thrust * .28, a.reverse); }
  else thrust = a.engine ? (a.spool * .98 + .02) * rho1 * Math.min(T.static * (1 - .25 * Math.min(1, V / 90)), .82 * T.power / Math.max(V, 12)) : -.004 * qS;
  a.thrust = thrust; a.prop += dt * (a.engine ? 6 + 24 * a.spool : V * .15) * 2 * Math.PI; F[0] += thrust;

  // Moments, written as the turning rates a tail and ailerons of this size give at this speed.
  const qr = Math.min(3.2, qbar / (.5 * 1.225 * (T.vs * 1.45) ** 2)), sq = Math.sqrt(qr), wn = T.pitchF, att = angles(a.q);
  // Trim: the angle of attack that carries the weight at this speed; a stick pull asks for more of it.
  const slope = Math.max(.35, Math.cos(att.pitch)), bankLoad = assist ? 1 / Math.max(.72, Math.abs(Math.cos(att.bank))) : 1, upright = Math.cos(att.bank);
  const need = qS > 1 ? W * slope * (upright > 0 || !assist ? Math.min(1.35, bankLoad) : .1 * upright) / qS : 1;
  const aTrim = clamp((need - cl0) / T.cla, aNeg * .5, aStall - .035), perG = qS > 1 ? W / (qS * T.cla) : 1, s0 = a.stick[0];
  const pull = Math.max(.01, Math.min(aStall * 1.18 + .02 - aTrim, (T.g - 1) * perG)), push = Math.max(.01, Math.min(aTrim - aNeg * 1.1, (1 - T.gMin) * perG));
  const aWant = aTrim + (s0 > 0 ? s0 * pull : s0 * push), acc = [0, 0, 0];
  const speedOn = smooth(3, 14, V), grip = 1 - .55 * a.stall;
  const path = V > 8 ? (F[2] / m - G * slope * Math.max(-1, upright)) / V : 0; // how fast the flight path itself curves: the nose must keep up
  acc[1] = -(wn * wn * qr * clamp(aWant - alpha, -.35, .35) * grip + 1.75 * wn * sq * (a.w[1] + path * .9)) * speedOn;
  let rollWant = a.stick[1] * T.roll * clamp(V / (T.vs * 1.9), .1, 1.15) * grip;
  if (assist && Math.abs(inp.roll || 0) < .04 && !a.onGround) { if (Math.abs(att.bank) < .3 && !T.wild) rollWant -= att.bank * 1.1; else if (Math.abs(att.bank) < .12) rollWant -= att.bank * .8; }
  acc[0] = (rollWant - a.w[0]) * (T.wild ? 9 : T.mass > 15000 ? 2.6 : 4.2) * Math.min(1, .15 + sq) * speedOn;
  acc[0] += a.stall * Math.sin(a.t * 2.1 + 1) * 1.6 * (T.wild ? 1.4 : .8); // a stalled wing drops first
  const turn = V > 8 ? G * Math.tan(clamp(att.bank, -1.2, 1.2)) / V * Math.cos(att.bank) : 0;
  acc[2] = (wn * wn * .8 * qr * beta - 1.3 * wn * sq * (a.w[2] + (a.onGround ? 0 : turn)) - a.stick[2] * wn * wn * .16 * qr) * speedOn;
  if (T.kind === 'prop' && T.engines === 1) acc[2] += (assist ? .002 : .02) * a.spool * Math.max(0, 1 - V / 40); // propeller pulls a little left

  // Wheels: spring, damper and tyre at each leg.
  let M = [0, 0, 0]; const R = v => rotate(a.q, v), fw = R([1, 0, 0]), touch = []; let load = 0;
  const wheels = wheelPoints(T), share = T.tail ? Math.abs(T.main[0] / (T.nose - T.main[0])) : Math.abs(T.main[0] / (T.nose - T.main[0])), fr = [share, (1 - share) / 2, (1 - share) / 2];
  const wasUp = !(a.wheels[1] + a.wheels[2] > 0);
  if (a.gear > .6) for (let i = 0; i < 3; i++) {
    const r = wheels[i], p = R(r), px = a.x + p[0], py = a.y + p[1], d = env.ground(px, py) - (a.z + p[2]); a.wheels[i] = Math.max(0, d);
    if (d <= 0) continue; if (env.water?.(px, py)) return crash(a, out, 'went into the water');
    const ww = R(a.w), vp = [a.v[0] + ww[1] * p[2] - ww[2] * p[1], a.v[1] + ww[2] * p[0] - ww[0] * p[2], a.v[2] + ww[0] * p[1] - ww[1] * p[0]];
    const mw = Math.max(.06, fr[i]) * m, sag = T.mass > 15000 ? .22 : .12, k = mw * G / sag, c = 2 * .55 * Math.sqrt(k * mw), N = clamp(k * d - c * vp[2], 0, mw * G * 7);
    if (i && wasUp) out.touchdown = Math.max(out.touchdown, -a.v[2]);
    load += N; let dir = Math.atan2(fw[1], fw[0]); if (i === 0) dir += -clamp(inp.yaw || inp.roll || 0, -1, 1) * mix(.95, .04, smooth(2, 32, V)); // nose (or tail) wheel steers
    if (i === 0 && T.tail) dir += 2 * clamp(inp.yaw || inp.roll || 0, -1, 1) * mix(.95, .04, smooth(2, 32, V));
    const cx = Math.cos(dir), cy = Math.sin(dir), along = vp[0] * cx + vp[1] * cy, across = -vp[0] * cy + vp[1] * cx, wet = env.wet ? .7 : 1;
    const roll = (env.rough?.(px, py) ? .06 : 0) + (i || T.tail ? .016 : .02);
    // Optional fictional player brake assist distributes additional grip only
    // over loaded wheels. No snap-to-stop, airborne drag or terrain change.
    const assistedBrake=inp.comfortBrake&&assist&&!T.wild&&a.gear>.9&&onWheels;
    const blendBrake=assistedBrake?smooth(1.5,6,Math.abs(speed)):0;
    const brk=brakeInput*wet*mix(i?T.brake:0,i?Math.min(.65,T.brake+.23):.28,blendBrake);
    const fx = -clamp(along * mw / dt * .25, -(roll + brk) * N, (roll + brk) * N), fy = -clamp(across * mw / dt * .12, -.75 * wet * N, .75 * wet * N);
    touch.push([p, [fx * cx - fy * cy, fx * cy + fy * cx, N]]);
  } else a.wheels = [0, 0, 0];
  a.onGround = touch.length > 0;
  let Fw = R(F); Fw[2] -= W;
  if(a.pushback&&touch.length>=2){
    // Bounded low-speed tow force; aircraft support, mass, tires, and
    // steering remain in the same rigid-body simulation.
    const tow=clamp((-PUSHBACK_SPEED-speed)*m*3-thrust,-m*2.2,m*1.5);
    Fw[0]+=flat[0]*tow;Fw[1]+=flat[1]*tow;
  }else if(!a.onGround)a.pushback=false;
  for (const [p, f] of touch) { Fw = Fw.map((v, i) => v + f[i]); const mo = [p[1] * f[2] - p[2] * f[1], p[2] * f[0] - p[0] * f[2], p[0] * f[1] - p[1] * f[0]]; M = M.map((v, i) => v + mo[i]); }
  // Anything else that touches: a wing tip, the tail, the belly.
  const fast = Math.hypot(...a.v);
  for (const [hx, hy, hz, part] of hullPoints(T)) {
    const p = R([hx, hy, hz]), px = a.x + p[0], py = a.y + p[1], pz = a.z + p[2], g = env.ground(px, py), d = g - pz;
    if (env.solid && fast > .5 && env.solid(px, py, pz)) { out.impact = fast; if (fast > 9) return crash(a, out, 'hit something solid'); a.v = [-a.v[0] * .2, -a.v[1] * .2, a.v[2] * .2]; a.health -= fast * 2; }
    if (d <= 0) continue;
    if (env.water?.(px, py)) return crash(a, out, 'went into the water');
    const down = -a.v[2]; if (down > 7.5 || (part === 'nose' || part === 'fin') && fast > 14 || part === 'wing' && fast > 32 && Math.abs(att.bank) > .5) return crash(a, out, part === 'belly' ? 'hit the ground hard' : part + ' struck the ground');
    const N = clamp(m * G * d / .12 - a.v[2] * m * 3, 0, m * G * 5), sc = Math.max(.01, Math.hypot(a.v[0], a.v[1])), f = [-a.v[0] / sc * .42 * N * Math.min(1, sc), -a.v[1] / sc * .42 * N * Math.min(1, sc), N];
    Fw = Fw.map((v, i) => v + f[i]); const mo = [p[1] * f[2] - p[2] * f[1], p[2] * f[0] - p[0] * f[2], p[0] * f[1] - p[1] * f[0]]; M = M.map((v, i) => v + mo[i] * .6);
    if (sc > 3) { out.scrape = Math.max(out.scrape, sc); a.health -= dt * (part === 'belly' ? 5 : 8); }
  }
  if (out.touchdown > 9) return crash(a, out, 'landed far too hard'); if (out.touchdown > 4.6 && wasUp) a.health -= (out.touchdown - 4.6) * 9;
  if (V > T.vne * 1.12) { a.health -= dt * 6 * (V / T.vne - 1); out.overspeed = true; } // far past the red line the airframe suffers
  if (a.health <= 0) return crash(a, out, 'fell apart');
  const Mb = unrotate(a.q, M);
  for (let i = 0; i < 3; i++) a.w[i] = clamp(a.w[i] + (acc[i] + Mb[i] / T.I[i]) * dt, -9, 9);
  if (a.onGround) { a.w[0] *= 1 - dt * 1.2; a.w[1] *= 1 - dt * .8; a.w[2] *= 1 - dt * .6; if (V < 1.2 && !a.throttle && !a.pushback) a.v = [a.v[0] * (1 - 2 * dt), a.v[1] * (1 - 2 * dt), a.v[2]]; }
  a.load += ((F[2] + (load ? load * .9 : 0)) / W - a.load) * Math.min(1, dt * 8);
  for (let i = 0; i < 3; i++) a.v[i] += Fw[i] / m * dt;
  a.x += a.v[0] * dt; a.y += a.v[1] * dt; a.z += a.v[2] * dt;
  const dq = qMul(a.q, [0, a.w[0] / 2, a.w[1] / 2, a.w[2] / 2]); let L = 0; for (let i = 0; i < 4; i++) { a.q[i] += dq[i] * dt; L += a.q[i] ** 2; } L = Math.sqrt(L); for (let i = 0; i < 4; i++) a.q[i] /= L;
  if (!Number.isFinite(a.z + a.q[0])) return crash(a, out, 'fell apart');
}
function crash(a, out, why) { a.crashed = true; a.health = 0; out.crash = why; out.impact = Math.max(out.impact, Math.hypot(...a.v)); a.v = [0, 0, 0]; a.w = [0, 0, 0]; }

// Turbulence: three slow waves a pilot can feel but not predict. strength in m/s.
export function gustAt(t, strength) { return [Math.sin(t * .9) * .6 + Math.sin(t * 2.3 + 1) * .4, Math.sin(t * .7 + 2) * .6 + Math.sin(t * 1.9) * .4, (Math.sin(t * 1.3 + 4) + Math.sin(t * 3.1)) * .35].map(v => v * strength); }

// Autopilot used by tests and by the "hold" key: keeps a height and heading with the same stick a player has.
export function holdStick(a, {z, heading, climb = 6}) {
  const e = angles(a.q), up = clamp((z - a.z) * .12, -climb, climb), err = Math.atan2(Math.sin(heading - e.heading), Math.cos(heading - e.heading)), bank = clamp(-err * 1.4, -.45, .45);
  return {pitch: clamp((up - a.v[2]) * .11 + a.w[1] * .5, -.5, .5), roll: clamp((bank - e.bank) * 1.6 - a.w[0] * .4, -1, 1), yaw: 0};
}
