import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {makeSurfaceSampler,planSurfaceDetails,conformSurfaceDetails,surfaceRoadEligible,conformPaintTriangles,settleRoadPaint} from './road_surface_core.js?v=5abae64f22';

// One shared alpha atlas: two photographed round covers, one photographed
// grate and one subdued representative dirt patch (no geometry openings).
// The fallback is immediately available if optional image loading fails.
function fallbackAtlas(){
 const cv=document.createElement('canvas');cv.width=cv.height=512;const c=cv.getContext('2d');
 for(let k=0;k<4;k++){
  c.save();c.translate((k%2)*256+128,Math.floor(k/2)*256+128);
  const grad=c.createRadialGradient(0,0,44,0,0,118);
  grad.addColorStop(0,'rgba(54,49,42,.31)');grad.addColorStop(.72,'rgba(51,46,40,.21)');grad.addColorStop(1,'rgba(50,45,40,0)');
  c.fillStyle=grad;c.fillRect(-126,-126,252,252);
  if(k<2){
   c.fillStyle='#77736d';c.beginPath();c.arc(0,0,91,0,Math.PI*2);c.fill();
   c.fillStyle=k?'#55534e':'#67625c';c.beginPath();c.arc(0,0,84,0,Math.PI*2);c.fill();
   c.strokeStyle='#363633';c.lineWidth=5;c.beginPath();c.arc(0,0,75,0,Math.PI*2);c.stroke();
   c.save();c.beginPath();c.arc(0,0,70,0,Math.PI*2);c.clip();
   for(let y=-65;y<=65;y+=14)for(let x=-65;x<=65;x+=14){c.fillStyle='#454642';c.fillRect(x,y,7,7);c.fillStyle='#827d73';c.fillRect(x,y,6,2);}
   c.restore();
  }else if(k===2){
   c.fillStyle='#77726a';c.fillRect(-88,-69,176,138);c.fillStyle='#292a28';c.fillRect(-80,-60,160,120);
   c.fillStyle='#68635b';for(let x=-73;x<=74;x+=23)c.fillRect(x,-60,11,120);
   c.fillStyle='#7b756d';c.fillRect(-80,-4,160,6);
  }
  c.restore();
 }
 return cv;
}
let atlas=null,bump=null,requested=false,requestedNormal=false,colorDone=false,normalDone=false;
const materialMap=new Map(),loadingMeshes=new Set();
function finishImage(name,img){
 const isNormal=name.includes('-normal'),old=isNormal?bump:atlas;
 if(img&&img.naturalWidth===1024&&img.naturalHeight===1024){
  // Use a NEW texture identity for the decoded image. Updating a previously
  // uploaded CanvasTexture's image can leave its cached GPU storage on the
  // fallback; swapping both the source and already-cloned illuminated
  // materials ensures every live receiver samples the photographic pixels.
  const next=new THREE.Texture(img);next.colorSpace=isNormal?THREE.NoColorSpace:THREE.SRGBColorSpace;
  next.anisotropy=old.anisotropy;next.userData.photo=true;next.needsUpdate=true;
  if(isNormal)bump=next;else atlas=next;
  const prop=isNormal?'normalMap':'map';
  for(const m of materialMap.values())if(m[prop]===old){m[prop]=next;m.needsUpdate=true;}
  for(const mesh of loadingMeshes){
   if(!mesh.parent?.parent)continue;
   if(mesh.material[prop]===old){mesh.material[prop]=next;mesh.material.needsUpdate=true;}
  }
  old.dispose();
 }
 if(isNormal)normalDone=true;else colorDone=true;
 if(colorDone&&(!requestedNormal||normalDone))loadingMeshes.clear();
}
function queueImage(name){
 const url=new URL('./models/street/'+name,import.meta.url),v=new URL(import.meta.url).searchParams.get('v');if(v)url.searchParams.set('v',v);
 const start=()=>{
  const img=new Image();let settled=false;
  const done=ok=>{if(settled)return;settled=true;clearTimeout(timer);finishImage(name,ok?img:null);};
  const timer=setTimeout(()=>done(false),10000);
  img.onload=()=>done(true);img.onerror=()=>done(false);img.src=url.href;
 };
 // No promise in startup or chunk commit; failure leaves fallback intact.
 setTimeout(start,800);
}
function material(low){
 if(materialMap.has(low))return materialMap.get(low);
 if(!atlas){atlas=new THREE.CanvasTexture(fallbackAtlas());atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=low?2:4;}
 if(!requested){requested=true;queueImage('road-surface.webp');}
 if(!low&&!bump){
  const cv=document.createElement('canvas');cv.width=cv.height=2;const c=cv.getContext('2d');c.fillStyle='rgb(128,128,255)';c.fillRect(0,0,2,2);
  bump=new THREE.CanvasTexture(cv);bump.colorSpace=THREE.NoColorSpace;bump.anisotropy=4;
 }
 if(!low&&!requestedNormal){requestedNormal=true;queueImage('road-surface-normal.webp');}
 const m=new THREE.MeshStandardMaterial({map:atlas,normalMap:low?null:bump,normalScale:new THREE.Vector2(.52,.52),roughness:.91,metalness:.04,
  transparent:true,alphaTest:.025,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 materialMap.set(low,m);return m;
}
export function pavedReceiver(layers){return makeSurfaceSampler(layers.filter(l=>l.mesh).map(({mesh,kind})=>({kind,positions:mesh.geometry.attributes.position.array,indices:mesh.geometry.index?.array})));}
export function projectPavedPaint(geo,sampler,kinds){
 if(!geo)return null;
 if(!kinds){const o=settleRoadPaint(geo.attributes.position.array,sampler);geo.attributes.position.array.set(o.positions);geo.attributes.position.needsUpdate=true;geo.userData.paintSettled={settled:o.settled,total:o.total};geo.computeBoundingSphere();return geo;}
 const o=conformPaintTriangles(geo.attributes.position.array,geo.attributes.uv.array,sampler,kinds);geo.dispose();if(!o.pos.length)return null;
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.normal,3));g.computeBoundingSphere();return g;
}
export function addRoadSurfaceDetails(group,{layers,mapped,features,bounds,low,blocked,paint,junctions,sampler=null}){
 if(!layers.some(l=>l.mesh)||(!mapped.some(f=>['manhole','drain'].includes(f.k))&&!features.some(surfaceRoadEligible)))return null;
 sampler??=pavedReceiver(layers);if(!sampler.count)return null;
 const planned=planSurfaceDetails({mapped,features,bounds,sampler,low,blocked,paint,junctions}),o=conformSurfaceDetails(planned,sampler,{maxTriangles:low?800:1600});
 if(!o.drawn.length)return null;
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(o.pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.normal,3));
 g.computeBoundingSphere();
 const mesh=new THREE.Mesh(g,material(low));mesh.name='Flush photographed road surface details';mesh.receiveShadow=true;mesh.castShadow=false;mesh.renderOrder=-4; // Paint laid over a cover remains visible.
 mesh.userData.noAO=true;
 mesh.userData.detailCounts={observed:o.drawn.filter(f=>!f.representative).length,representative:o.drawn.filter(f=>f.representative&&f.k!=='stain').length,stains:o.drawn.filter(f=>f.k==='stain').length,triangles:o.triangles};
 group.add(mesh);
 if(!colorDone||(!low&&!normalDone)){
  for(const old of loadingMeshes)if(!old.parent?.parent)loadingMeshes.delete(old);
  loadingMeshes.add(mesh);
 }
 // Mapped observations are the same public visible exterior points, never
 // moved. The optional decorative estimates are not survey or network data.
 const source=o.drawn.filter(f=>!f.representative).map(f=>({id:f.id,k:f.k,src:f.src,x:f.x,y:f.y,z:f.z,style:f.k,rot:f.angle}));
 group.userData.surveyObjects=[...(group.userData.surveyObjects||[]),...source];
 group.userData.surfaceDetails=o.drawn.map(f=>({k:f.k,x:f.x,y:f.y,z:f.z,angle:f.angle,representative:f.representative,support:f.support,painted:f.painted}));
 return mesh;
}
