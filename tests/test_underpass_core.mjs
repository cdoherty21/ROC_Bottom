import assert from 'node:assert/strict';
import {NORTH_CLINTON,underpassAt,underpassFloor,underpassSupport,underpassClip,underpassBands,underpassIntersects,underpassRoofTop,underpassRoofEdge,underpassCurbs,underpassPaint} from '../underpass_core.mjs';
const paths=[[[ -1008.080,1169.461],[-1029.289,1243.804]], [[-1016.746,1165.840],[-1036.752,1240.635]]];
let samples=0;
for(const [a,b] of paths){let prev=null;for(let i=1;i<100;i++){
 const t=i/100,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,s=underpassAt(x,y);
 assert.ok(s&&s.kind==='road','source mapped carriageway continuous');
 assert.ok(s.z>2.6&&s.z<3.2);
 assert.equal(underpassSupport(x,y,8,2.8),s.z);
 const roof=underpassRoofTop(x,y,8);assert.equal(underpassSupport(x,y,8,8.1),roof??s.z);
 if(prev!==null)assert.ok(Math.abs(s.z-prev)<.018,'no grade step');prev=s.z;samples++;
}}
const outside=[[-950,1150,3],[-948,1150,3.1],[-950,1152,3.2]];
assert.equal(underpassIntersects(-950,1150,-948,1152),false);
assert.deepEqual(underpassClip(outside),{outside:[outside],roof:[],walls:[]});
const [w,e,n,s]=NORTH_CLINTON.ring;
const inside=[[-1017,1195,8],[-1015,1195,8.1],[-1017,1197,7.99]];
const input=JSON.stringify(inside),roof=underpassClip(inside);
assert.equal(roof.outside.length,0);assert.ok(roof.roof.length>0);assert.equal(JSON.stringify(inside),input,'source unchanged');assert.ok(roof.roof.flat().every(v=>inside.some(p=>Math.hypot(p[0]-v[0],p[1]-v[1])<1e-7&&Math.abs(p[2]-v[2])<1e-7)),'higher measured roof points untouched');
const low=inside.map(([x,y])=>[x,y,underpassFloor(x,y)]);
assert.ok(underpassClip(low).roof.length>0,'measured track envelope has a continuous representative roof even where native returns are absent');
assert.ok(underpassClip(low).roof.every(tri=>tri.every(([x,y,z])=>z>=underpassFloor(x,y)+4.049)), 'roof gap interpolated above the lower support');
const bands=[...underpassBands(-1280,1024,-1024,1280),...underpassBands(-1024,1024,-768,1280)];
for(const b of bands)for(const tri of b.triangles){
 const [x,y]=tri[0].map((_,j)=>(tri[0][j]+tri[1][j]+tri[2][j])/3),p=underpassAt(x,y);
 assert.ok(p&&p.kind===b.kind);
 const z=tri.reduce((a,v)=>a+underpassFloor(...v)+b.lift,0)/3;
 assert.ok(Math.abs(z-p.z)<.01,'rendered floor conforms to shared collision support');
}
const area=tri=>Math.abs((tri[1][0]-tri[0][0])*(tri[2][1]-tri[0][1])-(tri[1][1]-tri[0][1])*(tri[2][0]-tri[0][0]))*.5;
const covered=bands.flatMap(b=>b.triangles).reduce((s,t)=>s+area(t),0);
const [p0,p1,p2,p3]=NORTH_CLINTON.approach;
const expected=area([w,e,n])+area([w,n,s])+area([p0,p1,p2])+area([p0,p2,p3]);assert.ok(Math.abs(covered-expected)<.01,'no corridor gap at tile seam');
const broad=[[-1200,1000,8],[-800,1000,8],[-1000,1500,8]],cut=underpassClip(broad);assert.ok(Math.abs(area(broad)-cut.outside.reduce((a,t)=>a+area(t),0)-expected)<.01,'no source area outside cut lost');assert.ok(cut.roof.reduce((a,t)=>a+area(t),0)>500,'contiguous covered envelope');
const west=[-1021.260,1165.903],westDir=[12.182,-45.936],wL=Math.hypot(...westDir);for(let s=0;s<=5.8;s+=.2){
 const x=west[0]+westDir[0]/wL*s,y=west[1]+westDir[1]/wL*s,p=underpassAt(x,y);
 assert.ok(p&&p.kind==='sidewalk'&&p.z<3.41,'mapped underpass approach has continuous low walking grade');
}
assert.ok(underpassRoofTop(-1017.0,1192.4,7.53)>=7.53);
assert.ok(underpassRoofEdge(NORTH_CLINTON.roof[0],NORTH_CLINTON.roof[1]));
assert.ok(!underpassRoofEdge(NORTH_CLINTON.roof[1],NORTH_CLINTON.roof[2]));
assert.ok(underpassCurbs(-1024,1024,-768,1280).length>0&&underpassPaint(-1024,1024,-768,1280).length>0);
console.log('North Clinton public tunnel source', {samples,bands:bands.length,covered,sourceUnchanged:true});
