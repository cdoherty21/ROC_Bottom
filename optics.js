// Horizontal 36 mm gate, cropped vertically on widescreen. Keep the short
// dimension bounded in portrait so the player can still see the street.
export function verticalFov(mm,aspect) {
  return 360/Math.PI*Math.atan(18/(Math.max(1,aspect)*Math.min(50,Math.max(35,mm))));
}

// Daylight reference illuminance in lux, not observations of today's weather.
// [direct normal, diffuse horizontal, visibility distance in metres]
export const DAYLIGHT = {sun:[100000,21500,5200], gloom:[700,10000,2400],
  rain:[300,5600,1200], wet:[54000,15500,3900], snow:[850,12800,950]};

// Pre-expose before shading to keep light buffers, emissive textures and
// reflections in the same half-float range. Meter a horizontal diffuse card.
export function meter(kind,elevation,directScale,skyScale) {
  const [direct,sky,visibility] = DAYLIGHT[kind] || DAYLIGHT.sun;
  const sunLux=direct*directScale, skyLux=sky*skyScale;
  const E=skyLux+sunLux*Math.max(elevation,0);
  const ev100=Math.log2(Math.max(3,E)/(Math.PI*1.2));
  const scale=1/(1.2*2**ev100);
  const albedo=kind==='snow' ? .52 : kind==='wet'||kind==='rain' ? .105 : .165;
  return {sunLux,skyLux,ev100,direct:sunLux*scale,sky:skyLux*scale,
    bounce:E*albedo*scale, extinction:3.912/visibility};
}

// Cosine-weighted sky + first diffuse reflection off the ground. Three's
// irradiance evaluation multiplies L0 by .886227 and vertical L1 by 1.023328.
export function visualGrade(settings={}) {
  const bounded=(value,fallback,min,max)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
  return {exposureEV:bounded(settings.exposureEV,0,-.6,.6),saturation:bounded(settings.saturation,1,.8,1.2),
    cinematicDof:settings.cinematicDof!==false};
}
export function exposureMultiplier(grade) {return 2**visualGrade(grade).exposureEV;}
export function illuminate(api,kind,sunScale,skyScale,skyColor,exposure) {
  const m=meter(kind,api.sunDir.y,sunScale,skyScale);
  const unit=c=>c.multiplyScalar(1/Math.max(.001,c.r*.2126+c.g*.7152+c.b*.0722));
  const direct=unit(api.sun.color), sky=unit(skyColor.clone());
  const ground=direct.clone().lerp(sky,m.sky/(m.sky+m.direct*Math.max(0,api.sunDir.y)));
  ground.r*=1.06;ground.b*=.91;
  const hdr=!!api.scene.environment;
  const upper=sky.multiplyScalar(m.sky*(hdr ? .68 : 1));
  const lower=ground.multiplyScalar(m.bounce*(hdr ? .68 : 1));
  const c=api.probe.sh.coefficients;
  c[0].set(upper.r+lower.r, upper.g+lower.g, upper.b+lower.b).multiplyScalar(.5/.886227);
  c[1].set(upper.r-lower.r, upper.g-lower.g, upper.b-lower.b).multiplyScalar(.5/1.023328);
  api.sun.intensity=m.direct;
  api.scene.environmentIntensity=hdr ? .32*m.sky/Math.PI : 0;
  api.renderer.toneMappingExposure=exposure*exposureMultiplier(api.renderer.rocVisualGrade);
  api.air.value=m.extinction;
  api.probe.userData.meter=m;
}
