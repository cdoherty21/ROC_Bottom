// Deterministic, metre-based landscaping. Placement is constrained by the mapped
// grass mask in the renderer; unmeasured blade/colour variation is illustrative.
export const treeKey=(x,y)=>Math.floor(x*10+.5)+','+Math.floor(y*10+.5);
export function vegetationHash(x,y,s=0) {
  let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1442695041);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
}
export function treeLook(x,y,h,r,record) {
  const u=vegetationHash(Math.round(x*10),Math.round(y*10),4),v=vegetationHash(Math.round(x*10),Math.round(y*10),27);
  const k=record ? record[0] : (r/h>.43?0:r/h<.24?2:u<.28?1:u<.87?0:3);
  const tints=[[.89,1,.84],[.98,1,.87],[.82,.95,.89],[1,.96,.85],[.82,.96,.93]][k];
  const b=.87+.17*v;
  return {k,angle:u*2*Math.PI,color:tints.map(t=>t*b),width:.91+.18*v,depth:.91+.18*u};
}
export const grassBudget=low=>low?2200:5500;
export function grassSample(i,j,cell=.32){
  const u=vegetationHash(i,j,1),v=vegetationHash(i,j,2),s=vegetationHash(i,j,3);
  const x=(i+.15+.7*u)*cell,y=(j+.15+.7*v)*cell;
  // Coherent variation at ~1-5 metres; no actual wear locations are claimed.
  const patch=.5+.24*Math.sin(x*.63+y*.41)+.17*Math.sin(x*1.4-y*.92);
  if(s> .45+.5*patch)return null;
  return {x,y,height:.048+(.035+.105*patch)*s,spread:.65+.5*u,angle:6.283185307*v,
    hue:Math.min(1,Math.max(0,.35*s+.65*patch))};
}
