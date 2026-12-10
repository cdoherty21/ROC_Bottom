// Outdoor start position for the read-only Studio visit. Uses the live world's collision tests.
export function pickReviewPosition(target, usable, ground) {
  const [tx,ty]=target;
  for(const radius of [0,3,6,10,16,24,36,54,80]){
    for(let i=0;i<(radius?16:1);i++){
      const angle=i*Math.PI/8,x=tx+Math.cos(angle)*radius,y=ty+Math.sin(angle)*radius;
      if(!usable(x,y))continue;
      return {x,y,z:ground(x,y)+.05,heading:radius?Math.atan2(ty-y,tx-x):Math.PI/2,offset:radius};
    }
  }
  return null;
}
export function reviewPoint(value) {
  if(typeof value!=='string'||! /^-?\d{1,7}(?:\.\d{1,6})?,-?\d{1,7}(?:\.\d{1,6})?$/.test(value))return null;
  const xy=value.split(',').map(Number);
  return xy.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6)?xy:null;
}
export function advanceReviewCamera(view, keys, dt) {
  const forward=Number(keys.has('w'))-Number(keys.has('s'));
  const right=Number(keys.has('d'))-Number(keys.has('a'));
  const up=Number(keys.has('e')||keys.has(' '))-Number(keys.has('q')||keys.has('control'));
  const distance=Math.min(.1,Math.max(0,dt))*(keys.has('shift')?58:14)/Math.max(1,Math.hypot(forward,right,up));
  const sin=Math.sin(view.yaw),cos=Math.cos(view.yaw);
  return {...view,x:view.x+(right*cos-forward*sin)*distance,
    y:view.y+(right*sin+forward*cos)*distance,altitude:view.altitude+up*distance};
}
