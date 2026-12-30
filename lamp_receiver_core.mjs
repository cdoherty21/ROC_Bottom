// Rasterize a cheap, receiver-only ground light field. Coordinates are game
// metres; texture rows increase along Three world Z (= decreasing game Y).
// RGBA8: R additive radial energy (0..2), GB signed nearest street-lamp offset
// in +/-14 m for the wet reflection, A whether an offset is available.
// No geometry, per-lamp real-time light, or shadow casting.
export const POOL_RADIUS=5.5,SHOP_RADIUS=2.5,WET_REACH=14;
export function lightBounds(l,low){return !low&&l.reflect!==false?Math.max(WET_REACH,l.radius??POOL_RADIUS):(l.radius??POOL_RADIUS);}
export function touchesLight(l,bounds,low){
  const r=lightBounds(l,low),[x0,y0,x1,y1]=bounds;
  return l.x+r>x0&&l.x-r<x1&&l.y+r>y0&&l.y-r<y1;
}
export function rasterGroundLights(lights,bounds,res,low=true){
  if(!Number.isInteger(res)||res<1||res>512)throw Error('Ground light texture resolution must be 1..512');
  const [x0,y0,x1,y1]=bounds,sx=(x1-x0)/res,sy=(y1-y0)/res;
  if(!(sx>0&&sy>0))throw Error('Invalid ground light bounds');
  const rgba=new Uint8Array(res*res*4),nearest=low?null:new Float32Array(res*res).fill(Infinity);
  let used=0;
  for(const l of lights){
    if(!Number.isFinite(l.x)||!Number.isFinite(l.y)||!touchesLight(l,bounds,low))continue;
    const pool=l.radius??POOL_RADIUS,reach=lightBounds(l,low),wet=!low&&l.reflect!==false;
    const left=Math.max(0,Math.floor((l.x-reach-x0)/sx)),right=Math.min(res-1,Math.floor((l.x+reach-x0)/sx)),
      bottom=Math.max(0,Math.floor((y1-l.y-reach)/sy)),top=Math.min(res-1,Math.floor((y1-l.y+reach)/sy));
    used++;
    for(let j=bottom;j<=top;j++)for(let i=left;i<=right;i++){
      const dx=l.x-(x0+(i+.5)*sx),dz=(y1-(j+.5)*sy)-l.y,d2=dx*dx+dz*dz,k=j*res+i,off=4*k;
      if(d2<pool*pool){
        const u=Math.sqrt(d2)/pool,energy=u<.35?1-u*.55/.35:.45*(1-u)/.65;
        rgba[off]=Math.min(255,rgba[off]+Math.round(energy*127.5));
      }
      if(wet&&d2<WET_REACH*WET_REACH&&d2<nearest[k]){
        nearest[k]=d2;rgba[off+1]=Math.round((dx/WET_REACH*.5+.5)*255);
        rgba[off+2]=Math.round((dz/WET_REACH*.5+.5)*255);rgba[off+3]=255;
      }
    }
  }
  return {rgba,used};
}
