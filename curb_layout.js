// Shared half-metre nodes, once per way. Keep both signed coordinates intact.
export function roadJunctions(roads) {
  const counts=new Map(), result=[];
  for (const f of roads) {
    const nodes=new Set(f.points.map(([x,y])=>Math.round(2*x)+','+Math.round(2*y)));
    for (const key of nodes) {
      const count=(counts.get(key)||0)+1;
      counts.set(key,count);
      if(count===2) result.push(key.split(',').map(n=>Number(n)/2));
    }
  }
  return result;
}

// East Main pilot. Slots are anchored to the mapped facade, not tile boundaries.
// Project them onto actual roadside curb segments. Skip narrow or obstructed walks.
export function mainCurbPlan(fronts,curbs,clear,onWalk,ground) {
  const result=[], reserved=[...clear];
  const cycle=['tree','bench','planter','meter','tree','bike_rack','bin','planter'];
  for(const {a,b,seed,door=.5} of fronts) {
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(length<9) continue;
    const tx=dx/length,ty=dy/length;
    const count=Math.floor(length/7);
    for(let i=0;i<count;i++) {
      const t=(i+.5)/count;
      if(Math.abs(t-door)*length<2) continue;
      const ax=a[0]+t*dx,ay=a[1]+t*dy;
      const k=cycle[(seed+i)%cycle.length];
      const half=k==='bench'?1.05:.72;
      for(const {p,q,ix,iy} of curbs) {
        if(-ty*ix+tx*iy<.95) continue;
        const ux=q[0]-p[0],uy=q[1]-p[1],span=ux*tx+uy*ty;
        if(Math.abs(span)<.01) continue;
        const u=((ax-p[0])*tx+(ay-p[1])*ty)/span;
        if(u<0||u>1) continue;
        const cx=p[0]+u*ux,cy=p[1]+u*uy;
        const width=(cx-ax)*ty-(cy-ay)*tx;
        if(width<(k==='tree'?4.1:3.35)||width>8) continue;
        const x=cx+ix*.91,y=cy+iy*.91,z=ground(x,y);
        if(!Number.isFinite(z)||reserved.some(([X,Y,r])=>Math.hypot(x-X,y-Y)<r+half)) continue;
        let ok=true;
        for(const side of [-half,0,half]) for(const offset of [.23,.91,1.65,3.15]){
          const X=cx+iy*side+ix*offset,Y=cy-ix*side+iy*offset;
          if(!onWalk(X,Y)||!(Math.abs(ground(X,Y)-z)<.14)) ok=false;
        }
        if(!ok) continue;
        const towardRoad=Math.atan2(-ix,iy);
        if(k==='tree'){
          const variant=Math.imul(seed+i,0x9e3779b1)>>>0;
          result.push({k,x,y,z,rot:towardRoad+variant*2*Math.PI/4294967296,
            scale:.83+.32*((variant>>>8)&255)/255});
        } else result.push({k,x,y,z,rot:towardRoad+Math.PI});
        reserved.push([x,y,k==='tree'?4:2]);
        break;
      }
    }
  }
  return result;
}

// Short terrain-conforming panels, with no seams across subdivided curb edges.
// Leave crosswalk approaches and clipped sidewalk boundaries uncovered.
export function curbPanels(fronts,curbs,walk,exclusions) {
  const panels=[];
  for(const {p,q,ix,iy} of curbs) {
    const dx=q[0]-p[0],dy=q[1]-p[1],n=Math.ceil(Math.hypot(dx,dy));
    const at=(t,d)=>[p[0]+dx*t+ix*d,p[1]+dy*t+iy*d];
    for(let j=0;j<n;j++){
      const [x,y]=at((j+.5)/n,0);
      if(!fronts.some(({a,b})=>{
        const u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v);
        const t=((x-a[0])*u+(y-a[1])*v)/l;
        const w=((x-a[0])*v-(y-a[1])*u)/l;
        return t>=0 && t<=l && w>=3.35 && w<=8 && (u*iy-v*ix)>.95*l;
      })) continue;
      if(exclusions.some(([X,Y,r])=>Math.hypot(x-X,y-Y)<r+1)) continue;
      const corners=[at(j/n,.2),at((j+1)/n,.2),at((j+1)/n,1.9),at(j/n,1.9)];
      if(corners.every(c=>walk(...c)) && walk(...at((j+.5)/n,1.05)))
        panels.push({corners,ix,iy});
    }
  }
  return panels;
}
