import assert from 'node:assert/strict';
import {projectGroundLights} from '../lamp_receiver_core.mjs';

const rec=(p,index)=>({positions:new Float32Array(p.flat()),index:index?new Uint32Array(index):undefined});
const lamp=[{x:0,y:0}];
// Actual slope y=.3*x+.2*z with the clip crossing a long triangle.
const slope=rec([[-20,-10,-20],[20,2,-20],[20,10,20],[-20,-2,20]],[0,2,1,0,3,2]);
const result=projectGroundLights([slope],lamp,5.5);
assert(result.triangles>0&&result.clipped>0&&!result.capped);
for(let i=0;i<result.position.length;i+=3){
  const [x,y,z]=result.position.slice(i,i+3);
  assert(Math.abs(x)<=5.50001&&Math.abs(z)<=5.50001);
  assert(Math.abs(y-.3*x-.2*z)<1e-5,[x,y,z]);
}
// Separate rendered sidewalk/road surface faces; do not interpolate a fake ramp
// over the curb or raise the entire light to the higher lamp base.
const road=rec([[-4,.16,-4],[-4,.16,4],[0,.16,4],[-4,.16,-4],[0,.16,4],[0,.16,-4]]);
const walk=rec([[0,.28,-4],[0,.28,4],[4,.28,4],[0,.28,-4],[4,.28,4],[4,.28,-4]]);
const step=projectGroundLights([road,walk],lamp,3);
for(let i=0;i<step.position.length;i+=3){
  const [x,y]=step.position.slice(i,i+2);
  assert(Math.abs(y-(x<0?.16:x>0?.28:y))<1e-6);
  assert(Math.abs(y-.16)<1e-6||Math.abs(y-.28)<1e-6);
}
assert(step.triangles>0);
assert.deepEqual(projectGroundLights([road],[{x:50,y:50}],5.5).triangles,0);
assert.equal(projectGroundLights([road],[],5.5).triangles,0);
const distant=projectGroundLights([rec([[18,2,-10],[18,2,10],[22,2,10]])],[{x:20,y:0}],5.5);
assert(distant.triangles>0&&distant.origin[0]===20&&distant.origin[1]===0);
for(const u of distant.uv)assert(u>=-1e-6&&u<=1+1e-6);
// Wet streak projection uses the wider 14m support, same receiver heights.
const wet=projectGroundLights([slope],lamp,14);
assert(wet.triangles>0);
for(let i=0;i<wet.position.length;i+=3){const [x,y,z]=wet.position.slice(i,i+3);assert(Math.abs(y-.3*x-.2*z)<1e-5)}
// Pathological geometry remains bounded without making extra draw calls.
const dense=rec(Array.from({length:5000},()=>[[0,.16,0],[1,.16,0],[0,.16,1]]).flat());
const bounded=projectGroundLights([dense],lamp,5.5);
assert.equal(bounded.triangles,4096);assert.equal(bounded.capped,true);
console.log('Ground light receiver projection: actual slope/curb faces, wet reach, UV/position, bounds and work cap PASS');
