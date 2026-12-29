// Only broad visual cues from a dated assessment. Current mapped tags win.
export function assessedHouseFamily(f,height,area){
  const a=f.architecture,t=f.tags||{};
  if(!a||a.date!=='2012'||a.group!=='residential'||f.name||t.name||
    t['roof:shape']||t['building:material']||t['building:colour']||t['building:part']||
    t.amenity||t.shop||t.office||t.historic||t.heritage||area<40||area>350)return null;
  const h=Number.isFinite(height)?height:null;
  const fits=(lo,hi)=>h===null||(h>=lo&&h<=hi);
  if(a.style==='ranch'&&a.storeys<=1.2&&fits(3.5,7.5))return 'ranch';
  if(a.style==='cape'&&a.storeys>=1.4&&a.storeys<=1.8&&fits(5,10))return 'cape';
  if(a.style==='colonial'&&a.storeys>=1.9&&a.storeys<=2.5&&fits(6.5,13))return 'colonial';
  if(a.style==='bungalow'&&a.storeys<=1.8&&fits(3.8,8.8))return 'bungalow';
  // "Old style" does not prove Victorian ornament. Only use the existing
  // modest old-house family when dimensions and era are compatible.
  if(a.style==='old_style'&&a.era<=1900&&a.storeys>=1.9&&a.storeys<=2.5&&area<=175&&fits(7,13))return 'victorian';
  return null;
}
export function assessedCommercialTheme(f){
  const a=f?.architecture,t=f?.tags||{};
  if(!a||a.date!=='2012'||t.healthcare||t.government||t.military||t.historic||t.heritage)return null;
  if(t.amenity&&!['restaurant','cafe','bar','pub','fast_food'].includes(t.amenity))return null;
  if(t.amenity)return a.group==='dining'||a.group==='mixed'?'dining':null;
  if(t.shop)return a.group==='retail'||a.group==='mixed'?'retail':null;
  if(t.office)return a.group==='office'||a.group==='mixed'?'office':null;
  // A historic parcel classification alone is not a claim of current use.
  return ['dining','retail','office','mixed'].includes(a.group)?a.group:null;
}
export function interiorTheme(f){
  const group=assessedCommercialTheme(f);
  if(!group)return null;
  const old=f.architecture.era<1940;
  const themes={
    dining:{floor:0xa4947e,wall:0xe6d4ba,desk:0x724c34,seat:0x8a4035,back:0x8a4035,trim:0x916c43},
    retail:{floor:0xc2b7a4,wall:0xe9e6dd,desk:0x91775a,seat:0x485963,back:0x485963,trim:0x9d8f78},
    office:{floor:0x7e7972,wall:0xece7df,desk:0x806b55,seat:0x394d57,back:0x394d57,trim:0x8e8274},
    mixed:{floor:0xa99b87,wall:0xe7e0d3,desk:0x8b694d,seat:0x4e655b,back:0x4e655b,trim:0x9b8764}
  };
  return {group,old,colors:themes[group],notice:'Fictional interior • historical architectural inspiration'};
}
export function shopKinds(theme){
  return theme==='dining'?[0,1,2,5]:theme==='retail'?[3,6,7]:null;
}
