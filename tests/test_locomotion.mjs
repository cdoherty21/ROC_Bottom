// Locomotion rules (locomotion.js): momentum, gaits, jumps, stairs, vault/climb, landings, stagger.
import {createMover, stepMover, MOVE, knockDown, keyboardWalkIntent} from '../locomotion.js';
import assert from 'node:assert/strict';
const DT = 1 / 30;
// Test world: flat ground at 0, a 1.0 m wall (x 10..10.4), a 2 m crate (x 20..21), a tall building (x >= 30),
// stairs going up 0.18 m every 0.3 m between y 50 and y 53, a 3 m ledge drop at y < -20.
const env = {
  ground(x, y) { if (y >= 50 && y < 53) return Math.floor((y - 50) / .3 + 1) * .18; if (y >= 53 && y < 90) return 1.98; if (y < -20) return -6; return 0; },
  solid(x, y, z) { if (y > 40 || y < -15) return false; if (x >= 10 && x < 10.4) return z < 1.0; if (x >= 20 && x < 21) return z < 2.0; if (x >= 30) return z < 25; return false; },
};
const run = (m, inp, secs) => { const ev = []; for (let t = 0; t < secs; t += DT) ev.push(...stepMover(m, inp, DT, env)); return ev; };
const east = {dx: 1, dy: 0};

// Momentum: a jog takes a moment to reach speed, and keeps a little speed after letting go.
let m = createMover(0, 0, 0, 0);
run(m, east, .1); assert.ok(m.speed > .5 && m.speed < MOVE.jog, 'accelerates over time, not instantly: ' + m.speed);
run(m, east, .5); assert.ok(Math.abs(m.speed - MOVE.jog) < .05, 'reaches jog speed');
stepMover(m, {dx: 0, dy: 0}, DT, env); assert.ok(m.speed > 2, 'momentum carries on release'); run(m, {dx: 0, dy: 0}, .5); assert.equal(m.speed, 0, 'stops');
// Gaits
m = createMover(0, 0, 0, 0); run(m, {...east, sprint: true}, 1.2); assert.ok(m.speed > MOVE.sprint - .2, 'sprint');
m = createMover(0, 0, 0, 0); run(m, {dx: .4, dy: 0}, 1); assert.equal(m.gait, 'walk'); assert.ok(m.speed < MOVE.walk + .01, 'light stick tilt walks');
m = createMover(0, 0, 0, 0); run(m, {...east, crouch: true}, 1); assert.equal(m.gait, 'crouch'); assert.ok(m.speed <= MOVE.crouch + .01);
// Turning weight: a sprint reversal arcs (heading turns over several frames), a walk turns quickly.
m = createMover(0, 0, 0, 0); run(m, {...east, sprint: true}, 2); stepMover(m, {dx: -1, dy: .05, sprint: true}, DT, env);
assert.ok(Math.abs(m.heading) < 1, 'sprinting body cannot spin around in one frame');
// Jump with coyote time: running off a 6 m drop, a jump pressed shortly after still fires.
m = createMover(0, -19.6, 0, -Math.PI / 2); m.vy = -3.6;
let ev = []; for (let i = 0; i < 4; i++) ev.push(...stepMover(m, {dx: 0, dy: -1}, DT, env));
ev.push(...stepMover(m, {dx: 0, dy: -1, jump: true}, DT, env)); assert.ok(ev.includes('jump'), 'coyote jump: ' + ev);
// The 6 m fall lands hard enough to knock down, then get up.
ev = run(m, {dx: 0, dy: 0}, 3); assert.ok(ev.includes('knockdown') && ev.includes('getup'), 'big fall knocks down: ' + ev);
// Stairs: walking up 10 steps stays grounded (no bouncing) and ends on top.
m = createMover(0, 48, 0, Math.PI / 2); let airborne = 0;
for (let t = 0; t < 4; t += DT) { stepMover(m, {dx: 0, dy: 1}, DT, env); if (!m.grounded) airborne++; }
assert.equal(airborne, 0, 'never airborne on stairs'); assert.ok(Math.abs(m.z - 1.98) < .01 && m.y > 53, 'climbed the stairs: ' + m.z);
for (let t = 0; t < 6; t += DT) { stepMover(m, {dx: 0, dy: -1}, DT, env); if (!m.grounded) airborne++; }
assert.equal(airborne, 0, 'never airborne going down'); assert.equal(m.z, 0);
// Walls block; a 1 m wall is vaulted with jump; a 2 m crate is climbed; a building is just a wall.
m = createMover(8, 0, 0, 0); run(m, east, 1.5); assert.ok(m.x < 10 && m.x > 9, 'wall blocks: ' + m.x);
ev = [...stepMover(m, {...east, jump: true}, DT, env), ...run(m, east, 1.2)]; assert.ok(ev.includes('vault') && m.x > 10.4, 'vaulted: ' + ev + ' x=' + m.x);
m = createMover(18, 0, 0, 0); run(m, east, 1.5); ev = [...stepMover(m, {...east, jump: true}, DT, env), ...run(m, {dx: 0, dy: 0}, 1.6)];
assert.ok(ev.includes('climb') && Math.abs(m.z - 2) < .15, 'climbed onto the crate: ' + ev + ' z=' + m.z);
m = createMover(28, 0, 0, 0); run(m, east, 1.5); ev = [...stepMover(m, {...east, jump: true}, DT, env)]; assert.ok(ev.includes('jump') && !ev.includes('climb'), 'building: plain jump');
// Sprinting into a wall staggers.
m = createMover(5, 0, 0, 0); ev = run(m, {...east, sprint: true}, 2); assert.ok(ev.includes('stagger'), 'stagger: ' + ev);
// Footsteps come at a stride rhythm.
m = createMover(0, 0, 0, 0); ev = run(m, east, 3); const steps = ev.filter(e => e === 'footstep').length; assert.ok(steps > 6 && steps < 25, 'footsteps ' + steps);
// No repeated footstep when the capsule is held against an obstacle.
m = createMover(8,0,0,0);run(m,east,2);ev=run(m,east,2);assert.equal(ev.filter(e=>e==='footstep').length,0,'blocked capsule cannot emit footsteps');
// Landing already emits its own substrate contact, so never double it with stride.
m=createMover(0,0,0,0);m.stride=10;ev=stepMover(m,{...east,jump:true},DT,env);assert.ok(!ev.includes('footstep'),'no footstep while airborne');
// Knockdown from a hit slides away from the source and recovers.
m = createMover(0, 0, 0, 0); assert.ok(knockDown(m, -1, 0, 6)); ev = run(m, {dx: 0, dy: 0}, 3); assert.ok(m.x > .5 && ev.includes('getup') && !m.action, 'knockdown recovers');
// Frame-rate independence: 60 Hz and 20 Hz cover the same ground within 3%.
const dist = hz => { const q = createMover(0, 0, 0, 0); for (let t = 0; t < 3; t += 1 / hz) stepMover(q, east, 1 / hz, env); return q.x; };
assert.ok(Math.abs(dist(60) - dist(20)) / dist(60) < .03, 'frame-rate independent');
console.log('Locomotion tests passed: momentum, gaits, turning weight, coyote jump, knockdown, stairs, walls, vault, climb, stagger, footsteps, frame rate');

// A narrow but physically walkable gap between two props used to fail
// because both the game collider and free() expanded it by a body radius.
const gap={ground:()=>0,solid:(_x,y)=>Math.abs(y)>.13,
 bodySolid:(_x,y)=>Math.abs(y)>.16};
m=createMover(0,0,0,0);
for(let i=0;i<90;i++)stepMover(m,east,DT,gap);
assert.ok(m.x>8,'body-sized collision probe passes a physically clear narrow path');

for(const hz of [20,60,144]){
 const jumper=createMover(0,0,0,0);
 let apex=0;
 for(let i=0;i<2*hz;i++){
  stepMover(jumper,{dx:0,dy:0,jump:i===0},1/hz,env);
  apex=Math.max(apex,jumper.z);
 }
 assert.ok(Math.abs(apex-MOVE.jump**2/(2*MOVE.gravity))<.001);
 assert.ok(jumper.grounded);
}

assert(!keyboardWalkIntent(new Set(['w'])));assert(keyboardWalkIntent(new Set(['alt','w'])));assert(!keyboardWalkIntent(new Set()));assert(keyboardWalkIntent(new Set(),{walk:true}));assert(!keyboardWalkIntent(new Set(['w']),{walk:false}));

// Full capsule queries, matching runtime geometry, rather than isolated
// point mocks. Model a low fence, a deep platform, a blocked headspace and
// a tall non-traversable wall.
import {capsuleHitsPrism,pointHitsPrism} from '../collision_core.mjs';
const box=(x0,x1,y0,y1,base,top)=>({box:[x0,y0,x1,y1],rings:[[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]],base,top});
const makeWorld=(shapes,ground=()=>0)=>({exactGround:true,ground,loaded:()=>true,
 solid:(x,y,z)=>shapes.some(b=>pointHitsPrism(x,y,z,b)),
 capsuleSolid:(x,y,z)=>shapes.some(b=>capsuleHitsPrism(x,y,z,b)),
 supportAt:(x,y,cap)=>shapes.filter(b=>!b.noTop&&b.top<=cap&&pointHitsPrism(x,y,b.top-.0001,b)).reduce((z,b)=>Math.max(z,b.top),-Infinity)});
const tick=(m,world,inp,n=1)=>{const events=[];for(let i=0;i<n;i++){events.push(...stepMover(m,inp,1/60,world));assert.ok(!world.capsuleSolid(m.x,m.y,m.z),'traversal cannot penetrate geometry');}return events;};
for(const [height,depth,kind] of [[.56,.12,'vault'],[1.04,.28,'vault'],[1.86,2,'climb']]){
 const world=makeWorld([box(0,depth,-2,2,-.15,height)]),a=createMover(-1.8,0,0,0);
 tick(a,world,east,90);assert.ok(a.x<-.34&&a.x>-.6);
 const start=a.x;assert.ok(tick(a,world,{...east,jump:true}).includes(kind),kind+' starts');
 assert.equal(a.grounded,false);
 let peak=a.z,last=a.x;while(a.action){tick(a,world,{},1);peak=Math.max(peak,a.z);assert.ok(a.x>=last-.005&&Math.abs(a.x-last)<.25);last=a.x;}
 assert.ok(a.grounded&&Math.abs(a.z-(kind==='climb'?height:0))<.035&&peak>height&&a.x>start+(kind==='climb'?.55:.8),JSON.stringify({a,peak,start,height,depth,kind}));
 if(kind==='climb'){tick(a,world,{},40);assert.ok(a.grounded&&Math.abs(a.z-height)<.025,'supported top remains solid');tick(a,world,east,100);assert.ok(a.x>depth&&!world.capsuleSolid(a.x,a.y,a.z),JSON.stringify({msg:'walk off top into ordinary gravity',a}));}
}
for(const [key,shapes,ground] of [
 ['tall',[box(0,.3,-2,2,0,3.0)]],
 ['low-ceiling',[box(0,.2,-2,2,0,1),{...box(-1,2,-2,2,2.05,2.25),noTop:true}]],
 ['drop',[box(0,.22,-2,2,-.2,.9)],x=>x>.25?-5:0],
 ['noneligible',[{...box(0,.3,-2,2,0,1.0),noTop:true}]]
]){
 const world=makeWorld(shapes,ground),a=createMover(-.39,0,0,0);
 const e=tick(a,world,{...east,jump:true});
 assert.deepEqual(e.filter(k=>['vault','climb'].includes(k)),[],key+' rejects scripted traversal');
 assert.ok(e.includes('jump'),key+' still jumps');
}
// Dynamic obstruction after commitment aborts at the last free pose, not the endpoint.
{
 const shapes=[box(0,.26,-2,2,0,.9)],world=makeWorld(shapes),a=createMover(-.39,0,0,0);
 assert.ok(tick(a,world,{...east,jump:true}).includes('vault'));
 tick(a,world,{},5);shapes.push({...box(.30,.6,-2,2,.0,4),noTop:true});
 for(let i=0;i<90;i++)tick(a,world,{},1);
 assert.ok(a.x<0&&!a.action&&a.grounded,JSON.stringify(a));
}
console.log('Full capsule obstacle support, safe vault/climb, unsupported/restricted paths and obstruction abort passed.');
