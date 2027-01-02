// Visual classification only: the raycast controller does not simulate free wheel
// angular momentum. Use grounded impulses, measured body deceleration/lateral
// velocity and opposing rear drive/brake loads as a visual slip proxy.
export function tireEffect(s){
  if(!s.contact||s.load<160||!Number.isFinite(s.speed))return null;
  const slip=Math.abs(s.lateral),brake=s.braking&&s.brakeDemand>.65&&s.speed>3&&s.deceleration>5&&Math.abs(s.forwardImpulse)>12;
  const slide=s.speed>3&&slip>1.2&&Math.abs(s.sideImpulse)>5;
  const locked=s.handbrake&&s.rear&&s.speed>2.6&&s.brakeImpulse>80;
  const burnout=s.handbrake&&s.rear&&s.driveForce>900&&s.brakeImpulse>80&&Math.abs(s.forwardImpulse)>7;
  if(!brake&&!slide&&!locked&&!burnout)return null;
  const intensity=Math.min(1,Math.max(brake?s.deceleration/14:0,slide?slip/4:0,locked?s.speed/9:0,burnout?.85:0));
  return {intensity,burnout,smoke:burnout||slide||locked?intensity:0.13*intensity};
}
export function tireSurface(s){
 if(s==='asphalt'||s==='concrete')return 'rubber';
 if(s==='asphalt-wet'||s==='concrete-wet')return 'mist';
 if(s==='grass')return 'dust';
 if(s==='grass-wet')return 'mist';
 return null;
}

 // These are transient player-created prints, never map survey data.
 export function footprintSurface(s){
  if(s==='snow')return {tint:[.40,.47,.53],opacity:.52,life:42};
  if(s==='mud'||s==='dirt-wet'||s==='gravel-wet')return {tint:[.12,.09,.055],opacity:.46,life:26};
  if(s==='asphalt-wet'||s==='concrete-wet')return {tint:[.055,.065,.07],opacity:.22,life:9};
  return null;
 }
 export function footprintQuad({x,y,z,heading,side},ground,loaded,surface,blocked){
  if(![x,y,z,heading,side].every(Number.isFinite)||![-1,1].includes(side))return null;
  const f=[Math.cos(heading),Math.sin(heading)],r=[-f[1],f[0]];
  x+=r[0]*side*.105+f[0]*.035;y+=r[1]*side*.105+f[1]*.035;
  const kind=surface(x,y,z),spec=footprintSurface(kind);if(!spec)return null;
  const h=ground(x,y,z+.2);if(!loaded(x,y)||!Number.isFinite(h)||Math.abs(h-z)>.10||blocked?.(x,y,h+.1,.025))return null;
  const verts=[];for(const [l,w] of [[-.145,-.06],[-.145,.06],[.145,-.06],[.145,.06]]){
   const px=x+f[0]*l+r[0]*w,py=y+f[1]*l+r[1]*w;
   if(!loaded(px,py))return null;const q=ground(px,py,h+.2);
   if(!Number.isFinite(q)||Math.abs(q-h)>.075||surface(px,py,q)!==kind||blocked?.(px,py,q+.1,.025))return null;
   verts.push([px,q+.014,-py]);
  }
  return {verts,x,y,kind,side,...spec};
 }
 export function footprintOpacity(mark,now){
  const age=now-mark.born;return age<0||age>=mark.life?0:mark.opacity*Math.min(1,(mark.life-age)/Math.min(8,mark.life*.55));
 }
