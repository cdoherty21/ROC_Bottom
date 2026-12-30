import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {FailureStateManager,FAILURE} from '../failure_state.mjs';
import {createFailureBody} from '../failure_body.mjs';
const THREE=await import('data:text/javascript;base64,'+readFileSync(new URL('../vendor/three.module.min.js',import.meta.url)).toString('base64'));

test('unscaled timeline, exact colors, audio hooks, duplicate and deferred respawn',()=>{
  for(const [method,kind,color] of [['TriggerFlatlined','flatlined','#D92626'],['TriggerCuffed','cuffed','#266DD9']]){
    const events=[];let finish,render;
    const f=new FailureStateManager({begin:(k,t)=>events.push([k,t]),lowPass:v=>events.push(['low',v]),impact:k=>events.push(['impact',k]),render:s=>render=s,restore:()=>events.push('restore'),respawnPlayer:(cb,done)=>cb(done),end:()=>events.push('end')});
    assert(f[method](done=>{events.push('respawn');finish=done;}));
    assert(!f.TriggerCuffed(()=>assert.fail('duplicate')));
    assert.equal(events[0][1].color,color);assert.equal(f.timeScale,1);
    f.tick(.15);assert(f.timeScale>.2&&f.timeScale<1);
    f.tick(.15);assert(Math.abs(f.timeScale-.2)<1e-8);assert(!render.textVisible);
    f.tick(.2);assert(render.textVisible);assert.equal(render.textScale,1.5);
    f.tick(.15);assert(Math.abs(render.textScale-1)<1e-8);
    f.tick(.4);assert.equal(render.grade,1);assert.equal(render.contrast,.15);
    f.tick(2.45);assert.equal(render.black,0);
    f.tick(.4);assert(render.black>.4&&render.black<.6);
    f.tick(.41);assert.equal(render.phase,'waiting');assert.equal(render.black,1);assert.equal(f.timeScale,1);
    f.tick(10);assert(f.active);assert.equal(events.filter(x=>x==='respawn').length,1);
    assert.equal(events.filter(x=>Array.isArray(x)&&x[0]==='impact').length,1);
    finish();finish();f.tick(.3);assert(render.black<1&&render.black>0);
    f.tick(.4);assert(!f.active);assert.equal(render,null);assert.equal(f.timeScale,1);
    assert.equal(events.at(-1),'end');
  }
});
function fixture(){
  const G=(parent,x=0,y=0,z=0)=>{const o=new THREE.Group();o.position.set(x,y,z);parent?.add(o);return o;};
  const holder=G(null),root=G(holder),pelvis=G(root,0,1,0),head=G(pelvis,0,.66,0);
  const arm=s=>{const upper=G(pelvis,s*.24,.46,0),fore=G(upper,0,-.28,0),hand=G(fore,0,-.25,0);return {upper,fore,hand};};
  const leg=s=>{const thigh=G(pelvis,s*.11,0,0),shin=G(thigh,0,-.44,0),foot=G(shin,0,-.43,0);return {thigh,shin,foot};};
  return {root:holder,rig:{root,pelvis,head,armL:arm(-1),armR:arm(1),legL:leg(-1),legR:leg(1)}};
}
test('articulated death falls under gravity, joints respect floor and restore',()=>{
  const h=fixture();const original=h.root.quaternion.clone();
  const b=createFailureBody(THREE,h,'flatlined',()=>0,0);
  assert(b.particles);const start=b.particles();
  for(let i=0;i<96;i++)b.tick(1/120);
  const result=b.particles();
  assert(result.pelvis.y<.35,JSON.stringify(result.pelvis));
  assert(result.head.y<.35,JSON.stringify(result.head));
  assert(Object.values(result).every(v=>v.y>=0&&Number.isFinite(v.x+v.y+v.z)));
  assert(Math.abs(start.lElbow.distanceTo(start.lHand)-result.lElbow.distanceTo(result.lHand))<.055);
  assert(h.root.quaternion.angleTo(original)>1.0);
  b.restore();assert(h.root.quaternion.angleTo(original)<1e-6);assert.equal(h.root.position.y,0);
});
test('cuffed locks both raised arms without permanent transform changes',()=>{
  const h=fixture(),r=h.rig,original=r.armL.upper.quaternion.clone();
  const b=createFailureBody(THREE,h,'cuffed',()=>0,0);
  b.tick(.3);const get=n=>n.getWorldPosition(new THREE.Vector3());
  for(const a of [r.armL,r.armR])assert(get(a.hand).y>get(a.upper).y+.10);
  b.restore();assert(r.armL.upper.quaternion.angleTo(original)<1e-6);
});

test('vehicle contact impulse gives mirrored physical tumble and safe recover interpolation',()=>{
  const results=[];
  for(const sign of [-1,1]){
    const h=fixture(),b=createFailureBody(THREE,h,'flatlined',()=>0,0,{}, {impact:{x:sign*6,y:.8,z:0}});
    const start=b.particles();for(let i=0;i<132;i++)b.tick(1/120,{x:sign*.8,y:0});
    const end=b.particles();assert.ok(sign*end.pelvis.x>.3);assert.ok(end.pelvis.y<.45);assert.ok(Math.abs(end.pelvis.x-sign*.8)<=.721);
    assert.ok(Object.values(end).every(p=>p.y>=0&&Number.isFinite(p.x+p.y+p.z)));
    assert.ok(Math.abs(start.lElbow.distanceTo(start.lHand)-end.lElbow.distanceTo(end.lHand))<.055);
    const pose=b.snapshot();b.restore();const standing=h.root.position.clone();b.blendFrom(pose,.5);assert.ok(h.root.position.distanceTo(standing)>.05);b.restore();b.blendFrom(pose,1);assert.ok(h.root.position.distanceTo(standing)<1e-9);results.push(end.pelvis.x);
  }
  assert.ok(results[0]<0&&results[1]>0);
});
