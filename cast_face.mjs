// Bounded artist-authored displacement in native anatomical bind-space metres.
// Only named characters are sculpted; arbitrary crowd looks are never cached.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v);};
const bell=(x,c,r)=>Math.exp(-Math.pow((x-c)/r,2));
const num=(p,k,lo,hi)=>clamp(Number(p[k])||0,lo,hi);
export function castFacePoint(role,x,y,z,sex,p={}){
  const eY=sex==='female'?1.656:1.69857,eZ=sex==='female'?.05912:.06594;
  const t=y-eY,u=z-eZ,ax=Math.abs(x),front=smooth(-.085,.009,u),fade=smooth(-.148,-.117,t);
  let X=x,Y=y,Z=z;
  // The eye sockets stay at their native coordinates. Sculpt the brow ridge,
  // temples, cheekbones and lower jaw separately, with a fade into neck.
  const upper=smooth(.017,.056,t),outer=smooth(.039,.063,ax);
  const headShape=.55*num(p,'temple',-.17,.17)*(upper+(1-upper)*outer)*fade;
  if(['skin','hair','brows'].includes(role)&&t>-.117){
    X*=1+headShape;
    if(t>.026)Y+=num(p,'forehead',-.003,.006)*smooth(.026,.100,t);
  }
  if(role==='hair'){
    if(sex==='female'){
      const length=clamp(Number(p.hairLength)||1,.68,1.05), pivot=eY-.10;
      Y=y<pivot?pivot+(y-pivot)*length:y;
      X+=num(p,'hairWave',-.012,.012)*Math.sin((y-pivot)*30)*smooth(0,.30,pivot-y)*Math.sign(x);
    }else{
      const crown=smooth(.037,.121,t),edge=bell(t,.060,.050)*smooth(-.045,-.006,u),side=bell(ax,.064,.045)*smooth(.01,.09,t);
      const crest=num(p,'crest',0,.022),fringe=num(p,'fringe',-.012,.028),sweep=num(p,'sweep',-.013,.013);
      Y+=crest*crown-fringe*edge*(.74+.26*Math.sin(x*24+1));
      const sideFade=num(p,'sideFade',0,.55), part=num(p,'part',-.026,.026);
      X+=Math.sign(x)*sideFade*.003*side;Y+=sideFade*.004*side;
      Y+=.58*num(p,'hairline',-.008,.014)*edge*(.6+.4*bell(x,part,.045));
      // Side-swept hairline instead of identical symmetric fringe.
      Y+=.70*num(p,'partHeight',-.018,.018)*edge*Math.tanh((x-part)*28);
      Z+=num(p,'crownDepth',0,.010)*crown*smooth(-.055,.035,u);
      Z+=Math.max(0,fringe)*edge*.24;
      // Different crest/fringe shapes without adding a second opaque hair cap.
      X+=sweep*crown;Z+=.34*crest*crown*smooth(-.05,.01,u);
      Y+=num(p,'hairWave',-.008,.008)*crown*Math.sin(x*90+z*65);
    }
    return [X,Y,Z];
  }
  if(role==='brows'){
    const arch=.003*bell(ax,.018,.019)-.0015*bell(ax,.053,.021),full=clamp(Number(p.browFull)||1,.72,1.20),cy=sex==='female'?.0105:.0095;
    return [X,y+arch+(full-1)*(t-cy)+num(p,'brow',-.002,.005)+num(p,'browTilt',-.004,.004)*Math.tanh((ax-.035)*42),z+.0012];
  }
  if(!['skin','beard'].includes(role)||t<-.155||t>.15)return [x,y,z];
  const underEye=1-smooth(-.055,-.009,t),cheek=bell(t,-.043,.050)*front*fade*underEye;
  const jaw=bell(t,-.091,.043)*smooth(-.075,.015,u)*fade;
  const chin=bell(t,-.104,.027)*bell(ax,0,.052)*front*fade;
  const cheekbone=bell(t,-.025,.028)*bell(ax,.062,.023)*front*fade;
  const mandibular=bell(t,-.084,.039)*bell(ax,.057,.035)*fade*smooth(-.09,.03,u);
  X*=1+clamp(.55*num(p,'cheek',-.24,.28)*cheek+.60*num(p,'jaw',-.24,.28)*jaw+.75*num(p,'cheekbone',-.18,.24)*cheekbone+.45*num(p,'mandible',-.23,.24)*mandibular,-.11,.12);
  Z+=num(p,'cheekDepth',-.008,.008)*cheekbone;
  Y+=.45*num(p,'lowerLength',-.012,.012)*(1-smooth(-.100,-.035,t))*fade*front;
  X*=1+.55*num(p,'chinWidth',-.26,.26)*chin;
  Y+=num(p,'chinY',-.006,.010)*chin;
  Z+=num(p,'chinZ',-.009,.009)*chin;
  const nose=bell(t,-.042,.024)*bell(ax,0,.027)*front*underEye;
  X*=1+num(p,'noseW',-.34,.34)*nose;
  const bridge=bell(t,-.018,.024)*bell(ax,0,.015)*front;
  Z+=num(p,'bridge',-.006,.007)*bridge;
  const nasalTip=bell(t,-.052,.015)*bell(ax,0,.019)*front;
  Y+=num(p,'noseTipY',-.006,.006)*nasalTip;
  Z+=num(p,'noseZ',-.010,.010)*nose;
  const mouth=bell(t,-.074,.019)*bell(ax,.018,.026)*front;
  X*=1+num(p,'mouthW',-.22,.22)*mouth;
  Z+=num(p,'lips',-.004,.005)*mouth;
  Y+=num(p,'smile',-.001,.006)*bell(t,-.075,.018)*bell(ax,.033,.017)*front;
  // Small opening only (not compression), within the neutral anatomical
  // socket; do not push the unrigged lid through the eyeball.
  if(role==='skin'){
    const eye=bell(ax,.032,.018)*bell(t,0,.014)*smooth(-.001,.022,u);
    Y+=t*clamp(Number(p.lid)||0,0,.27)*eye;
    Y-=(t+.074)*.10*mouth;
  }
  if(role==='beard'){
    const v=clamp(Number(p.beardFull)||1,.75,1.20);
    X*=1+(v-1)*jaw;Z+=(v-1)*.011*jaw;
  }
  return [X,Y,Z];
}
export function castFaceNormal(role,x,y,z,nx,ny,nz,sex,p){
 const pt=[x,y,z],d=.0001,t=[];
 for(let i=0;i<3;i++){const a=pt.slice(),b=pt.slice();a[i]+=d;b[i]-=d;const u=castFacePoint(role,...a,sex,p),v=castFacePoint(role,...b,sex,p);t.push(u.map((a,k)=>(a-v[k])/(2*d)));}
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const a=cross(t[1],t[2]),b=cross(t[2],t[0]),c=cross(t[0],t[1]),q=a.map((v,i)=>v*nx+b[i]*ny+c[i]*nz),l=Math.hypot(...q);
 return l>1e-8?q.map(v=>v/l):[nx,ny,nz];
}
// A short eyelid closure built directly on the native anatomical eyelids.
// Eye centres/ellipsoid radii are measured from the two CC0 native meshes,
// not from user images. The skin moves along the outside of the eyeball.
export function nativeBlinkDelta(x,y,z,sex){
 const female=sex==='female',cx=female?.03186775:.03172274,cy=female?1.6560725:1.6986625,cz=female?.064684:.07083428,
       rx=female?.01708175:.01690983,ry=female?.01655722:.0161683,rz=female?.0123503:.01340065;
 const dx=Math.abs(x)-cx,dy=y-cy,dz=z-cz;
 const w=(1-smooth(.014,.022,Math.abs(dx)))*(1-smooth(.007,.018,Math.abs(dy)))*smooth(.002,.009,dz)*(1-smooth(.014,.021,dz));
 if(w<1e-5)return [0,0,0];
 const target=-.0025,ny=dy+(target-dy)*w;
 const surface=(Y)=>rz*Math.sqrt(Math.max(0,1-(dx/rx)**2-(Y/ry)**2));
 const moveZ=Math.max(0,cz+surface(ny)+.00055-z)*w;
 return [0,ny-dy,Math.min(.007,moveZ)];
}
