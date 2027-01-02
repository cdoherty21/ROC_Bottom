// Deterministic, metre-based landscaping. Placement is constrained by the mapped
// grass mask in the renderer; unmeasured blade/colour variation is illustrative.
// Crown/density source additions are natural landscape estimates, never urban tree-pit inventory.
export const inferredLandscapeRecord=r=>['CHM v2 crown estimate','TCC density inference'].includes(r?.[1]);
export const inferredLandscapeTree=t=>inferredLandscapeRecord(t?.[5]);
// Newly inferred landscape trees must sit on the actual rendered terrain
// triangle, not the finer bilinear underlying grid. Preserve old authored
// and inventory tree elevations.
export const landscapeTreeGround=(record,x,y,rawHeight,meshHeight)=>inferredLandscapeRecord(record)?meshHeight(x,y):rawHeight(x,y);
export const treeKey=(x,y)=>Math.floor(x*10+.5)+','+Math.floor(y*10+.5);
export function vegetationHash(x,y,s=0) {
  let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1442695041);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
}
export function treeLook(x,y,h,r,record) {
  const u=vegetationHash(Math.round(x*10),Math.round(y*10),4),v=vegetationHash(Math.round(x*10),Math.round(y*10),27);
  const k=record ? record[0] : (r/h>.43?0:r/h<.24?2:u<.28?1:u<.87?0:3);
  const tints=[[.89,1,.84],[.98,1,.87],[.82,.95,.89],[1,.96,.85],[.82,.96,.93]][k];
  const b=.87+.17*v;
  return {k,angle:u*2*Math.PI,color:tints.map(t=>t*b),width:.91+.18*v,depth:.91+.18*u};
}
// Modest representative bark reflectance variation. Species IDs, not a
// photographic identification of each individual trunk. Keep the shared
// scanned bark texture; tints avoid turning all species one uniform brown.
export function treeBarkTint(x,y,record){
  const genus=String(record?.[2]||'').split(' ')[0];
  const base=genus==='Acer'?[1.10,1.10,1.08]:
    genus==='Quercus'?[.89,.93,.97]:
    genus==='Betula'?[1.17,1.17,1.14]:
    genus==='Pinus'||genus==='Picea'?[1.04,.96,.88]:
    genus==='Tilia'||genus==='Ulmus'||genus==='Fraxinus'?[1.04,1.04,1.02]:[1,1,1];
  const k=.94+.12*vegetationHash(Math.round(x*10),Math.round(y*10),91);
  return base.map(c=>c*k);
}
// Arborary Rochester documents DBH in inches. Only the new validated
// DataROC overlay has a fifth field; the old fourth is matching distance.
export function treeDiameter(record){
 const value=record?.[4];
 return Number.isFinite(value)&&value>0&&value<=120?value*.0254:null;
}
export function treeTrunkRadius(h,record){
 const d=treeDiameter(record);
 return d===null?Math.max(.08,Math.min(.40,h*.018)):Math.max(.045,Math.min(.60,d*.5));
}
export function trunkScale(h,crownScale,record,normalizedHeight=1){
 const d=treeDiameter(record);
 if(d===null)return 1;
 // Our original trunk loft radius at 1.37 m (DBH), before instance scaling.
 const t=Math.min(.96,1.37/Math.max(4,h)*normalizedHeight);
 const original=(.0205*Math.pow(1-t*.97,.85)+.002)*2*crownScale/normalizedHeight;
 return Math.max(.25,Math.min(2.65,(treeTrunkRadius(h,record)*2)/Math.max(.01,original)));
}
export const grassBudget=low=>low?2200:5500;
export const nearTreeBudget=low=>low?12:36;
export const natureBudget=low=>low?{broadleaf:105,sedge:55,stone:32}:{broadleaf:230,sedge:110,stone:75};
const mix=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Non-periodic continuous value noise. Adjacent tufts share a growth patch
// without the wave-like striping of a sine mixture or a uniform lawn grid.
export function patchNoise(x,y,metres=3,salt=0){
  const fx=x/metres,fy=y/metres,i=Math.floor(fx),j=Math.floor(fy),u=smooth(fx-i),v=smooth(fy-j);
  return mix(mix(vegetationHash(i,j,salt),vegetationHash(i+1,j,salt),u),mix(vegetationHash(i,j+1,salt),vegetationHash(i+1,j+1,salt),u),v);
}
export function growthPatch(x,y){return .58*patchNoise(x,y,5.7,83)+.29*patchNoise(x,y,1.7,91)+.13*patchNoise(x,y,.54,109);}
export function grassSample(i,j,cell=.32){
  const u=vegetationHash(i,j,1),v=vegetationHash(i,j,2),s=vegetationHash(i,j,3);
  const x=(i+.06+.88*u)*cell,y=(j+.06+.88*v)*cell;
  const patch=growthPatch(x,y);
  if(s>.40+.58*patch)return null;
  return {x,y,height:clamp(.04+.116*patch+.026*s,.04,.185),spread:.59+.62*u,angle:6.283185307*v,
    hue:clamp(.25*s+.75*patch,0,1)};
}
// Representative root asymmetry and vertically persistent bark ridges; never
// changes measured tree height, trunk location or collision geometry.
export function barkRadius(radius,angle,t,seed,flare=0){
  const ridge=1+.10*Math.sin(angle*5+seed*.37+t*2)+.055*Math.sin(angle*9-seed*.19+t*3.2);
  const buttress=1+flare*(.18+.48*Math.pow(.5+.5*Math.cos(angle*4+seed),3));
  return Math.max(radius*.75,radius*ridge*buttress);
}
// Sparse nature accents sampled on an independent metre lattice. Actual mask,
// slope and shoreline validation belongs to the renderer; inferred details
// are decorative and small enough not to become false gameplay obstacles.
export function natureSample(i,j,cell=1.12){
  const u=vegetationHash(i,j,131),v=vegetationHash(i,j,137),r=vegetationHash(i,j,151);
  const x=(i+.12+.76*u)*cell,y=(j+.12+.76*v)*cell,patch=growthPatch(x,y);
  if(r>.17+.38*patch)return null;
  return {x,y,patch,r:vegetationHash(i,j,163),shape:vegetationHash(i,j,181),angle:v*2*Math.PI};
}
export function natureKind(sample,slope=0,shore=false,season='summer'){
  if(!sample||!Number.isFinite(slope)||slope<0||slope>.8)return null;
  const {r,shape,patch}=sample;
  // Tall wet-edge sedges only where actual shoreline is near at ground grade;
  // on ordinary mown turf keep low weeds and clover-like leaves.
  if((shore&&r<.14||slope>.18&&r<.22))return {kind:'stone',height:.055+.145*shape,spread:.11+.23*shape,hue:patch};
  if(shore&&r<.59)return {kind:'sedge',height:.28+.48*shape,spread:.18+.19*patch,hue:.47+.45*patch};
  if(slope>.30&&r<.59)return {kind:'sedge',height:.15+.26*shape,spread:.12+.13*shape,hue:patch};
  if(r>.77||shore&&r>.86)return null;
  if(season==='fall'&&r<.21)return {kind:'broadleaf',height:.012+.018*shape,spread:.13+.10*shape,hue:patch,litter:true};
  return {kind:'broadleaf',height:.035+.092*shape,spread:.085+.11*patch,hue:patch};
}

// A grass plane may cut into the terrain when its vertices straddle a
// source-grid diagonal. Check actual rendered height at the three edge
// midpoints, centre and three interior points; only split at-risk triangles.
const turfWeights=[[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]];
export function turfNeedsConform(tri,heightAt,lift=.07){
  const [a,b,c]=tri,h=[heightAt(...a),heightAt(...b),heightAt(...c)];
  if(!h.every(Number.isFinite))return false;
  const threshold=Math.max(.015,lift*.5);
  return turfWeights.some(([u,v,w])=>Math.abs(heightAt(a[0]*u+b[0]*v+c[0]*w,a[1]*u+b[1]*v+c[1]*w)-(h[0]*u+h[1]*v+h[2]*w))>threshold);
}
