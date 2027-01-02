// Draws the retaining walls found by tools/wall_fit.mjs: a cast face with pour joints, a low parapet with a coping, and the strip of ground behind it.
// Place and height come from the County's LiDAR; panel width, parapet, coping and stains are typical or generated, never surveyed.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {skyFill} from './highway_visuals3d.js?v=5abae64f22';
import {wallAt, WALL_BACK, WALL_EASE} from './wall_core.js?v=5abae64f22';
const PARAPET=.82,THICK=.34,PANEL=7.5;let face,cope;
function materials(){
 if(face)return;const W=256,H=256,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;
 g.fillStyle='#a8a398';g.fillRect(0,0,W,H);
 for(let i=0;i<260;i++){const v=r()>.5?255:60;g.fillStyle=`rgba(${v},${v-6},${v-18},${.015+r()*.03})`;const w=10+r()*60;g.fillRect(r()*W-w/2,r()*H,w,4+r()*26);}
 for(let i=0;i<46;i++){const x=r()*W,l=H*(.15+r()*.75),q=g.createLinearGradient(0,0,0,l);const d=r()>.25?'52,47,40':'205,200,188';q.addColorStop(0,`rgba(${d},${.10+r()*.16})`);q.addColorStop(1,`rgba(${d},0)`);g.fillStyle=q;g.fillRect(x,0,1+r()*7,l);}
 for(const y of [.36,.70]){g.fillStyle='rgba(60,56,48,.22)';g.fillRect(0,y*H,W,1.5);}
 const foot=g.createLinearGradient(0,H*.86,0,H);foot.addColorStop(0,'rgba(48,45,38,0)');foot.addColorStop(1,'rgba(48,45,38,.38)');g.fillStyle=foot;g.fillRect(0,H*.86,W,H*.14);
 g.fillStyle='rgba(38,36,32,.75)';g.fillRect(0,0,2,H);g.fillStyle='rgba(225,220,208,.25)';g.fillRect(2,0,1.5,H);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;
 face=skyFill(new THREE.MeshStandardMaterial({map:t,roughness:.93,side:THREE.DoubleSide}));cope=skyFill(new THREE.MeshStandardMaterial({color:0xb7b2a6,roughness:.9,side:THREE.DoubleSide}));
}
// A paved shoulder ends at the foot of the wall: corners behind the face come forward to it.
export function wallClip(index,p){
 if(!index)return p;const at=p.map(([x,y])=>wallAt(index,x,y)),low=p.filter((_,i)=>!(at[i]?.d>=0));if(!low.length||low.length===p.length)return p;
 return p.map((q,i)=>{if(!(at[i]?.d>=0))return q;const a=low.reduce((m,o)=>Math.hypot(o[0]-q[0],o[1]-q[1])<Math.hypot(m[0]-q[0],m[1]-q[1])?o:m);let s=0,e=1;for(let k=0;k<9;k++){const m=(s+e)/2;if(wallAt(index,a[0]+(q[0]-a[0])*m,a[1]+(q[1]-a[1])*m)?.d>=0)e=m;else s=m;}return [a[0]+(q[0]-a[0])*s*.99,a[1]+(q[1]-a[1])*s*.99];});
}
export function buildWalls({walls,bounds,V,grass,solids,add,Builder,ground}){
 materials();const F=new Builder(),C=new Builder(),[x0,y0,x1,y1]=bounds;
 for(const w of walls||[]){
  // one normal per point, so neighbouring pieces meet without a gap
  const N=w.map((p,i)=>{const a=w[Math.max(0,i-1)],b=w[Math.min(w.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l];});let run=0;
  const at=(i,d,z)=>V(w[i][0]+N[i][0]*d,w[i][1]+N[i][1]*d,z),quad=(b,A,B,c,D,n,u0,u1,v0,v1)=>{b.tri(A,B,c,n,[u0,v0],[u1,v0],[u1,v1]);b.tri(A,c,D,n,[u0,v0],[u1,v1],[u0,v1]);};
  for(let i=1;i<w.length;i++){
   const a=w[i-1],b=w[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u0=run/PANEL,u1=(run+L)/PANEL,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;run+=L;if(!(mx>=x0&&mx<x1&&my>=y0&&my<y1))continue;
   const n=[-N[i][0],0,N[i][1]],back=[N[i][0],0,-N[i][1]],open=!a[5]&&!b[5],rail=open?PARAPET:-.06,ta=a[3]+rail,tb=b[3]+rail;
   quad(F,at(i-1,0,a[2]-.5),at(i,0,b[2]-.5),at(i,0,tb),at(i-1,0,ta),n,u0,u1,0,1);
   if(open)quad(F,at(i,THICK,b[3]-.2),at(i-1,THICK,a[3]-.2),at(i-1,THICK,ta),at(i,THICK,tb),back,u1,u0,.84,1);
   if(open)quad(C,at(i-1,-.07,ta),at(i,-.07,tb),at(i,THICK+.07,tb),at(i-1,THICK+.07,ta),[0,1,0],u0,u1,0,1);
   if(open)quad(C,at(i-1,-.07,ta-.2),at(i,-.07,tb-.2),at(i,-.07,tb),at(i-1,-.07,ta),n,u0,u1,0,1);
   // the strip of ground behind it, in steps where the end eases into the bank
   const cuts=run-L<WALL_EASE+1||w.length-1-i<6?[THICK,2,4,6.5,WALL_BACK-.05]:[THICK,WALL_BACK-.05],P=(j,d)=>{const x=w[j][0]+N[j][0]*d,y=w[j][1]+N[j][1]*d;return V(x,y,ground(x,y)+.05);},uv=p=>[p[0]/2,-p[2]/2];
   for(let k=1;k<cuts.length;k++){const A=P(i-1,cuts[k-1]),B=P(i,cuts[k-1]),c=P(i,cuts[k]),D=P(i-1,cuts[k]);grass.tri(A,B,c,[0,1,0],uv(A),uv(B),uv(c));grass.tri(A,c,D,[0,1,0],uv(A),uv(c),uv(D));}
   const ring=[[a[0],a[1]],[b[0],b[1]],[b[0]+N[i][0]*THICK,b[1]+N[i][1]*THICK],[a[0]+N[i-1][0]*THICK,a[1]+N[i-1][1]*THICK]],xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);
   solids.push({under:!open,rings:[ring],box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],base:Math.min(a[2],b[2])-.5,top:Math.max(ta,tb),barrier:true});
   for(const [k,on] of [[0,i===1],[w.length-1,i===w.length-1]])if(on){const e=w[k],s=k?1:-1,z=e[3]+rail;quad(F,at(k,0,e[2]-.5),at(k,THICK,e[2]-.5),at(k,THICK,z),at(k,0,z),[N[k][1]*s,0,N[k][0]*s],0,.05,0,1);}
  }
 }
 const mesh=[];if(F.p.length){const m=add(F.geometry(),face);if(m)m.name='retaining-walls';mesh.push(m);}if(C.p.length)mesh.push(add(C.geometry(),cope));return mesh;
}
