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
