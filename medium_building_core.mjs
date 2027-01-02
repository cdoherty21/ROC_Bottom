// Data-constrained medium-grade fallback. Pure and exportable to future UE5 tools.
// Actual footprints and documented heights win. Decorative choices are estimates.
const hash=s=>{let v=2166136261;for(let i=0;i<s.length;i++)v=Math.imul(v^s.charCodeAt(i),16777619);return v>>>0;};
export const MEDIUM_SOURCE='USGS NAIP public-domain aerial RGB hint, not measured material';
export const ROOF_TONES=['#565652','#66625b','#45494c','#766d61','#797875','#858380','#505257'];
export function estimatedRoof(f, height=6){
  const tag=f.tags?.building||'',type=f.tags?.['roof:material']||'',k=hash(String(f.id)+'|roof');
  if(/metal|tin|zinc|steel/i.test(type)||/industrial|warehouse|hangar/.test(tag))
    return ['#8e9191','#747b7e','#a3a49e','#797a73'][k%4];
  if(/apartments|office|commercial|retail/.test(tag)||height>18)
    return ['#686863','#73716d','#898783','#515356'][k%4];
  return ROOF_TONES[k%ROOF_TONES.length];
}
export const roofPhotoTone=f=>/^#[0-9a-f]{6}$/i.test(f?.roof_photo_swatch||'')?f.roof_photo_swatch:null;
export function fitHeight({height,foundation=0,eave,base=0,rise,storeys,garage,roofMeanFraction=1}){
  if(!Number.isFinite(height)||height<=.25)return {eave,rise,storeys};
  // Source LiDAR top is distinct from Microsoft ML mean height above ground.
  // Match the selected evidence statistic without adding a guessed extra storey.
  const available=Math.max(.1,height-Math.min(foundation,height*.18));
  const target=Math.min(Math.max(.06,rise),available*(garage ? .26 : .36));
  rise=Math.min(target,Math.max(.04,available*.42));eave=base+height-rise*roofMeanFraction;
  const wall=Math.max(.04,eave-base-Math.min(foundation,height*.18));
  storeys=Math.max(.08,Math.min(storeys,wall/2.75));
  return {eave,rise,storeys};
}
// Within a street/block keep a coherent family, but use dimensions and mapped
// roof tags to avoid rows of identical inferred houses.
export function regionalHouseFamily(f,{height,area,blockFamily}){
  if(!Number.isFinite(height)||area<42)return blockFamily;
  const q=hash(String(f.id)+"|family")%100,roof=f.tags?.["roof:shape"];
  if(roof==="hipped")return height<6.3?"ranch":"colonial";
  if(height<4.5)return "ranch";
  if(height<6.1)return q<38?"bungalow":"ranch";
  if(height<7.5)return q<52?"cape":q<72?"bungalow":blockFamily;
  return q<45?"colonial":q<73?"victorian":blockFamily;
}
export function representativeHouseWall(f,height,area,x,y){
  // Historic urban houses can be brick or timber; outer suburbs favor lighter
  // siding. This is neighborhood-scale art direction, not a property survey.
  if(height>=6.4&&area>70&&Math.hypot(x,y)<5500&&hash(String(f.id)+"|wall")%9===0)return "brick";
  return null;
}
export function materialRole(style){
  if(/glass/i.test(style))return null;
  if(style==='fam_school')return 'brick'; // this family paints wide ribbon windows into red brick
  if(/clapboard|wood|door|timber/i.test(style))return 'clapboard';
  if(/vinyl|house/i.test(style))return 'vinyl';
  if(/shingle|weathered/i.test(style))return 'weathered';
  if(/metal|panel/i.test(style))return 'metal';
  if(/stone|deco|civic|trim|cornice_stone/i.test(style))return 'stone';
  if(/brick|mill|arched|boarded|blank|shop_dark|cornice/i.test(style))return 'brick';
  if(/roof|slate|aggregate/i.test(style))return 'aggregate';
  if(/concrete|precast|school|hospital|stucco|block/i.test(style))return 'concrete';
  return null;
}
// Four representative sash proportions sampled from the existing stable edge seed.
// Geometry and material bins are unchanged; the same scale aligns shallow sills.
export function houseWindowScale(seed,protectedVisual=false){if(protectedVisual)return 1;return [.86,1,1.15,1.03][Math.max(0,Math.min(3,Math.floor(seed*4)))];}
// Limit extras to shallow, visual-only facade details. No changes to collision.
export function frontageDetails(plan,bays,max=8){
  const e=plan.frontEdge;if(!e||plan.garage||e.L<4||max<=0)return [];
  const floor=plan.base+(plan.foundation??.55),height=plan.eave-floor;
  if(height<1.8)return [];
  if(bays<2)return [];
  const courses=Math.max(1,Math.floor(plan.storeys)),floorH=Math.min(2.75,height/courses);
  const floors=Math.min(2,courses),out=[],scale=houseWindowScale(hash(String(plan.id)+'|'+e.i)/4294967295,plan.visualProtected);
  for(let row=0;row<floors;row++)for(let i=0;i<bays;i++){
    if(out.length>=max)return out;
    const t=(i+.5)/bays, x=e.ax+(e.bx-e.ax)*t+e.nx*.07,y=e.ay+(e.by-e.ay)*t+e.ny*.07;
    // Only sills that align with the actual repeated texture bay (centre entry excluded).
    if(row===0&&Math.abs(t-.5)*e.L<1.0)continue;
    out.push({x,y,z:floor+(.85/2.75)*floorH+row*floorH-.07,w:Math.min(.98*scale,e.L/bays*.5),h:.085,depth:.16,rot:Math.atan2(e.by-e.ay,e.bx-e.ax)});
  }
  return out;
}
