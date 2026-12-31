// Site-authored shrubs: no guessed placement, no solid opaque crown shell.
// Metric coordinates from the facade authoring scene (x east, y north, z up).
// The existing CC0 leaf atlas supplies realistic leaf surfaces and cutouts.
// Fixed seeded clump cards are oriented in 3D, never camera-facing billboards.
const TAU=Math.PI*2;
const rand=seed=>{let s=seed>>>0||1;return ()=>((s=Math.imul(s^(s>>>15),2246822519)^Math.imul(s^(s>>>13),3266489917))>>>0)/4294967296;};
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
export function shrubGeometry(records,near=false){
  const position=[],normal=[],uv=[],color=[],index=[];
  let count=0,cards=0;
  for(const row of records||[]){
    if(!Array.isArray(row)||row.length!==7||!row.every(Number.isFinite))continue;
    const [x,y,z,r,h,seed,density]=row;
    if(r<=0||r>5||h<=0||h>5||count>=256)continue;
    count++;
    const q=rand(seed),spin=q()*TAU,aspect=.88+q()*.16;
    const lean=[(q()-.5)*.14*r,(q()-.5)*.14*r],crown=.94+.08*q(),lobe=.07+.07*q();
    // Surface and shadowed inner layers. Keep small authored plants dense,
    // and cap the larger flower bushes' geometry, independent of frame rate.
    const shellCount=near?Math.min(65,Math.max(44,Math.round(density*.42))):24;
    const innerCount=near?Math.min(20,Math.round(shellCount*.34)):8;
    const append=(i,N,inner)=>{
      const t=(i+.5)/N,az=spin+i*2.399963+(q()-.5)*.22;
      const el=Math.acos(1-2*t),vertical=Math.cos(el);
      const baseHeight=.50+(.39*vertical)*crown,shape=.92+lobe*Math.sin(az*3+spin)+.06*Math.cos(az*5+spin);
      const radial=Math.sin(el)*(inner?.41:.65)*shape;
      const c=[Math.cos(az)*radial*r*aspect+lean[0]*Math.max(0,vertical),h*baseHeight,-Math.sin(az)*radial*r+lean[1]*Math.max(0,vertical)];
      if(inner)c[1]=h*(.28+.46*t);
      const out=norm([Math.cos(az)*Math.sin(el),vertical*.88,-Math.sin(az)*Math.sin(el)]);
      // Blades face approximately outward, with a little random tilt. A
      // folded near card makes the clump volumetric even at a shallow angle.
      const n=norm([out[0]+(q()-.5)*.8,out[1]+(q()-.5)*.63,out[2]+(q()-.5)*.8]);
      const u=norm(cross(Math.abs(n[1])>.92?[0,0,1]:[0,1,0],n)),v=norm(cross(n,u));
      const size=(inner?.76:.61)*(near?1:1.28)*(.84+.32*q());
      const w=r*size,b=h*size*.52;
      const shade=(inner?.44:.68)+.17*(1-t)+.10*q(),tone=q()-.5,sprig=near&&i%5===0&&!inner;
      const start=position.length/3;
      for(const j of [-1,1])for(const k of near?[-1,0,1]:[-1,1]){
        const fold=near&&k===0?Math.min(w,b)*.12:0;
        let p=c.map((value,a)=>value+u[a]*k*w+v[a]*j*b+n[a]*fold);
        const d=Math.hypot(p[0],p[2]),limit=r*1.04;if(d>limit){p[0]*=limit/d;p[2]*=limit/d;}
        p[1]=Math.max(.02*h,Math.min(1.03*h,p[1]));
        const sn=norm([p[0]/r,p[1]/h-.47,p[2]/r]);
        // Radial smooth shading, varying subtle green tones within the same
        // leaf photograph. Darker inner leaves ground the depth naturally.
        position.push(x+p[0],z+p[1],-y+p[2]);normal.push(...norm([sn[0]+n[0]*.20,sn[1]+.27+n[1]*.20,sn[2]+n[2]*.20]));
        uv.push((sprig?.25:.75)+k*.246,.75+j*.245);
        color.push(shade*(1+tone*.08),shade*(1+tone*.035),shade*(1-tone*.12));
      }
      if(near)index.push(start,start+1,start+4,start,start+4,start+3,start+1,start+2,start+5,start+1,start+5,start+4);
      else index.push(start,start+1,start+3,start,start+3,start+2);
      cards++;
    };
    for(let i=0;i<shellCount;i++)append(i,shellCount,false);
    for(let i=0;i<innerCount;i++)append(i,innerCount,true);
  }
  return {position,normal,uv,color,index,count,cards,triangles:index.length/3};
}
