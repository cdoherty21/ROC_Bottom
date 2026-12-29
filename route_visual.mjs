// Rendering-only geometry for the in-world GPS route. The map and pathfinding
// retain the complete route; the viewport shows only a quiet upcoming portion.
export const ROUTE_VISUAL = Object.freeze({
  maxDistance: 220, fadeDistance: 140, step: 2.5, groundOffset: .4572, // 1.5 feet
  color: 0xb39be7, maxOpacity: .68, // softly luminous unlit lavender
  markerOffset: .075, markerColor: 0x9b85d2, // endpoint ring stays grounded
});

const clamp = (n, a, b) => Math.max(a, Math.min(b,n));
const smoothstep = (low, high, value) => {
  const t = clamp((value-low)/(high-low),0,1);
  return t*t*(3-2*t);
};
const xy = p => Array.isArray(p) ? p : [p.x,p.y];
const same = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1])<1e-5;

export function routeRibbonData(points,progress,player,heightAt,startGround) {
  if (!points || points.length<2) return null;
  const cfg=ROUTE_VISUAL;
  const first=clamp(progress||0,0,points.length-2);
  const a=xy(points[first]),b=xy(points[first+1]);
  const dx=b[0]-a[0],dy=b[1]-a[1],length2=dx*dx+dy*dy;
  const t=length2?clamp(((player.x-a[0])*dx+(player.y-a[1])*dy)/length2,0,1):0;
  // Start on the CURRENT road segment, not a diagonal back through the player
  // to an already-passed point. No invented or modified navigation geometry.
  const path=[[a[0]+dx*t,a[1]+dy*t],...points.slice(first+1).map(xy)];
  const dense=[{x:path[0][0],y:path[0][1],distance:0}];
  let travelled=0, reachedEnd=true;
  for(let i=1;i<path.length;i++){
    const p=path[i-1],q=path[i];
    if(same(p,q))continue;
    const d=Math.hypot(q[0]-p[0],q[1]-p[1]);
    if(!Number.isFinite(d))return null;
    const len=Math.min(d,cfg.maxDistance-travelled);
    if(len<=0){reachedEnd=false;break;}
    const n=Math.max(1,Math.ceil(len/cfg.step));
    for(let k=1;k<=n;k++){
      const l=len*k/n, f=l/d;
      dense.push({x:p[0]+(q[0]-p[0])*f,y:p[1]+(q[1]-p[1])*f,distance:travelled+l});
    }
    travelled+=len;
    if(len<d){reachedEnd=false;break;}
  }
  if(dense.length<2)return null;

  const position=[],color=[],index=[];
  let ground=startGround;
  for(let i=0;i<dense.length;i++){
    const p=dense[i],prev=dense[Math.max(0,i-1)],next=dense[Math.min(dense.length-1,i+1)];
    let tx=next.x-prev.x,ty=next.y-prev.y,L=Math.hypot(tx,ty);
    if(L<1e-5){tx=next.x-p.x;ty=next.y-p.y;L=Math.hypot(tx,ty);}
    if(L<1e-5){tx=p.x-prev.x;ty=p.y-prev.y;L=Math.hypot(tx,ty);}
    if(L<1e-5)return null;
    ground=heightAt(p.x,p.y,ground+.65);
    if(!Number.isFinite(ground))return null;
    // Stable, narrow screen presence: modestly broaden the far section, but
    // fade it away before the distant horizon. The edges feather seamlessly.
    const width=.43+.23*smoothstep(12,125,p.distance);
    const near=Math.hypot(p.x-player.x,p.y-player.y);
    const nearFade=smoothstep(1.5,6,near);
    const farFade=1-smoothstep(cfg.fadeDistance,cfg.maxDistance,p.distance);
    const opacity=cfg.maxOpacity*nearFade*farFade;
    const ox=-ty/L*width/2,oy=tx/L*width/2,h=ground+cfg.groundOffset;
    for(const [fraction,alpha] of [[1,0],[.64,opacity],[-.64,opacity],[-1,0]]){
      position.push(p.x+ox*fraction,h,-(p.y+oy*fraction));
      color.push(1,1,1,alpha);
    }
    if(i){
      const base=(i-1)*4;
      for(let j=0;j<3;j++){const v=base+j;index.push(v,v+1,v+4,v+1,v+5,v+4);}
    }
  }
  const last=dense.at(-1);
  const marker=reachedEnd&&last.distance<cfg.maxDistance?{
    x:last.x,y:last.y,z:ground+cfg.markerOffset,
    scale:1+.35*smoothstep(20,120,last.distance),
    opacity:.56*(1-smoothstep(cfg.fadeDistance,cfg.maxDistance,last.distance)),
  }:null;
  return {position,color,index,marker,distance:travelled};
}
