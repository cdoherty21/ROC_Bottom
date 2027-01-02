// A representative public exhibit hall inspired by the Riverside venue's public imagery.
// Original floor plan, not a measured reproduction; excludes service and restricted rooms.
export const RIVERSIDE = Object.freeze({id:'osm-way-108282591',x:-1061.3,y:274,angle:16.645*Math.PI/180,base:5.1,floor:5.31});
const c=Math.cos(RIVERSIDE.angle),s=Math.sin(RIVERSIDE.angle);
export const localRiverside=(x,y)=>[(x-RIVERSIDE.x)*c+(y-RIVERSIDE.y)*s,-(x-RIVERSIDE.x)*s+(y-RIVERSIDE.y)*c];
export const worldRiverside=(u,v)=>[RIVERSIDE.x+u*c-v*s,RIVERSIDE.y+u*s+v*c];
export const rooms=[[9,44,77,115],[18,36,115,119.34],[26.62,28.20,119.34,122.6]];
export const stands=[[12,17,81,85],[12,17,90,94],[12,17,99,103],[36,41,81,85],[36,41,90,94],[36,41,99,103],[20,24,90,94],[31,35,90,94],[20,24,101,105],[31,35,101,105]];
const inRect=(x,y,r)=>x>=r[0]&&x<=r[1]&&y>=r[2]&&y<=r[3];
export const insideRiverside=(u,v)=>rooms.some(r=>inRect(u,v,r));
export function riversideBlocked(u,v,r=.36){
  for(let i=-1;i<8;i++){
    const x=u+(i<0?0:r*Math.cos(i*Math.PI/4)),y=v+(i<0?0:r*Math.sin(i*Math.PI/4));
    if(!insideRiverside(x,y)||stands.some(b=>inRect(x,y,b)))return true;
  }
  return false;
}
// Open ONLY the source-matched lower entrance glass. Other glass, pillars and
// structural faces are retained. Unknown source geometry stays closed.
export function cutRiversidePane(p){
  const matches=[];const near=(a,b)=>Math.abs(a-b)<.035;
  for(let i=0;i<p.length;i+=12){
    let xs=[],hs=[],zs=[];
    for(let j=0;j<12;j+=3){xs.push(p[i+j]);hs.push(p[i+j+1]);zs.push(p[i+j+2]);}
    if(near(Math.min(...xs),26.48)&&near(Math.max(...xs),28.34)&&near(Math.min(...hs),.10)&&near(Math.max(...hs),3.35)&&zs.every(z=>near(z,-119.34))){
      matches.push(i);
    }
  }
  if(matches.length===1){const i=matches[0];for(let j=3;j<12;j++)p[i+j]=p[i+j%3];}
  return matches.length;
}
