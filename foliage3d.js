import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {SNOW,WET} from './weather.js?v=5abae64f22';
import {coat} from './surface.js?v=5abae64f22';
import {grassBudget,grassSample,natureBudget,natureSample,natureKind} from './vegetation_core.js?v=5abae64f22';
import {waterAt} from './water3d.js?v=5abae64f22';

export const FOLIAGE_TIME={value:0};
const neutralTurf=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);neutralTurf.needsUpdate=true;
export const turfScan={value:neutralTurf};const turfReady={value:0},turfMaterials=new WeakSet();
export function setGrassScan(texture){turfScan.value=texture;turfReady.value=1;}
// One existing photographic scan, nonperiodic world-space pigment and
// gentle scale variation. Install before async scan arrival so already
// streamed tiles receive the same material without rebuilding terrain.
export function groundGrass(m,{mapped=false,legacyCrop=false}={}){
  if(turfMaterials.has(m))return;turfMaterials.add(m);
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,r)=>{
    previous?.call(m,s,r);
    s.uniforms.rocTurfScan=turfScan;s.uniforms.rocTurfSnow=SNOW;s.uniforms.rocTurfReady=turfReady;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTurfWorld;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTurfWorld=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 vTurfWorld;uniform sampler2D rocTurfScan;uniform float rocTurfSnow,rocTurfReady;
      float turfHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float turfNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(turfHash(i),turfHash(i+vec2(1.,0.)),f.x),mix(turfHash(i+vec2(0.,1.)),turfHash(i+1.),f.x),f.y);}
      vec3 turfSample(vec2 p){vec2 drift=vec2(turfNoise(p*.13+13.),turfNoise(p*.12+42.))-.5;return texture2D(rocTurfScan,p*.5+drift*.58).rgb;}
      vec3 turfPigment(vec2 p){float life=turfNoise(p*.15)*.62+turfNoise(p*.71+30.)*.38;return mix(vec3(1.22,.91,.59),vec3(.81,1.13,.85),smoothstep(.15,.82,life));}
      `);
    if(mapped){
      // Skip the regular map lookup: use one warped world-space source sample
      // at the same physical scale, then local pigmentation.
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
        vec2 turfUV=rocTurfReady>.5?vTurfWorld*.5+(vec2(turfNoise(vTurfWorld*.13+13.),turfNoise(vTurfWorld*.12+42.))-.5)*.58:vMapUv;
        #define vMapUv turfUV
        #endif
        #include <map_fragment>
        #ifdef USE_MAP
        #undef vMapUv
        #endif
        diffuseColor.rgb*=mix(vec3(1.),turfPigment(vTurfWorld),rocTurfReady*(1.-rocTurfSnow));`);
    }else s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(rocTurfReady>.5){vec3 turf=${legacyCrop?'texture2D(rocTurfScan,vTurfWorld*.5).rgb':'turfSample(vTurfWorld)'};
      vec3 detail=clamp(turf/vec3(.194,.212,.061),vec3(.48),vec3(1.65));
      diffuseColor.rgb*=mix(vec3(1.),detail${legacyCrop?'':'*turfPigment(vTurfWorld)'},${legacyCrop?'.64':'.84'}*(1.-rocTurfSnow));}`);
  };m.customProgramCacheKey=()=>key+'|turf-scan-v2'+mapped+legacyCrop;m.needsUpdate=true;
}
const areas=new Set();
export function registerTurf(group,bounds,polygons,sample,{natureOnly=false,verge=false,lawn=false}={}){
  if(polygons.length)areas.add({group,bounds,polygons,sample,natureOnly,verge,lawn});
}
// A single tiny original alpha atlas contains irregular overlapping blades
// rather than six isolated needles. Three bent crossing cards (12 triangles)
// give each stable instance denser grass at the same near-camera budget.
// No additional scene pass, texture download, collider or shadow caster.
let turfBladeAtlas;
function bladeAtlas(){
  if(turfBladeAtlas)return turfBladeAtlas;
  const width=256,height=128,pixels=new Uint8Array(width*height*4);
  let seed=80637;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<28;i++){
    const x=14+rand()*228,root=4+rand()*8,h=35+rand()*91,w=1.2+rand()*3.7,lean=(rand()-.5)*48,shade=210+rand()*45;
    // Bottom-up RGBA raster (same UV orientation as the bent blade cards).
    // Original antialiased silhouettes are generated without a DOM or image
    // download, including in the real Three.js Node runtime regression.
    for(let y=Math.floor(root);y<Math.min(height,Math.ceil(root+h));y++){
      const t=Math.max(0,Math.min(1,(y+.5-root)/h)),center=x+lean*(.25*t+.75*t*t),half=w*.5*Math.pow(1-t,.65);
      const left=center-half,right=center+half,tip=Math.min(1,(1-t)*18),tone=shade*(.84+.16*t);
      for(let X=Math.max(0,Math.floor(left));X<Math.min(width,Math.ceil(right));X++){
        const coverage=Math.max(0,Math.min(X+1,right)-Math.max(X,left))*tip;if(coverage<=0)continue;
        const k=(y*width+X)*4,old=pixels[k+3]/255,alpha=coverage+old*(1-coverage);
        const rgb=[tone,Math.min(255,tone+6),tone*(.87+.05*t)];
        for(let c=0;c<3;c++)pixels[k+c]=Math.round((rgb[c]*coverage+pixels[k+c]*old*(1-coverage))/Math.max(alpha,1e-6));
        pixels[k+3]=Math.round(alpha*255);
      }
    }
  }
  const t=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat,THREE.UnsignedByteType);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true;
  turfBladeAtlas=t;return t;
}
function tuft(){
  const p=[],c=[],i=[],uv=[];
  for(let k=0;k<3;k++){
    const a=k*Math.PI/3+.13*k,x=Math.cos(a),z=Math.sin(a),nx=-z,nz=x,b=p.length/3,w=.22+k*.035,lean=.045+k*.036;
    for(const [y,r,v,shade] of [[0,w,0,.85],[.52,w*.94,.52,.97],[1,w*.81,1,1.04]]){
      for(const sign of [-1,1]){
        p.push(nx*r*sign+x*lean*y*y,y,nz*r*sign+z*lean*y*y);
        c.push(shade,shade,shade);uv.push(sign<0?0:1,v);
      }
    }
    i.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4,b+3,b+5,b+4);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(i);g.computeVertexNormals();
  const normals=g.attributes.normal;for(let n=0;n<normals.count;n++)normals.setXYZ(n,normals.getX(n)*.29,.96,normals.getZ(n)*.29);
  g.computeBoundingSphere();return g;
}
let pool,lawnPool,lastX=Infinity,lastY=Infinity,last=0,lastSeason=null;
const lawnGreen=new THREE.Color(0x5f813c),fresh=new THREE.Color(0x829957), autumn=new THREE.Color(0x9f935d),dryGrass=new THREE.Color(0x99945c);
const mat=new THREE.Matrix4(),pos=new THREE.Vector3(),quat=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(),col=new THREE.Color();
function makePool(scene,low){
  const geometry=tuft(),material=new THREE.MeshStandardMaterial({color:0xffffff,map:bladeAtlas(),alphaTest:.28,vertexColors:true,roughness:.94,side:THREE.DoubleSide});
  // Grass is tiny. Do not pay for separate grass shadow maps; baked root
  // gradients and existing terrain shading provide contact.
  material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;');
    s.uniforms.rocGrassTime=FOLIAGE_TIME;s.uniforms.rocGrassWet=WET;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float rocGrassTime,rocGrassWet;').replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 loc=instanceMatrix[3].xz;
      float gust=sin(rocGrassTime*1.9+dot(loc,vec2(.35,.21)))+.35*sin(rocGrassTime*3.2+loc.x*.8);
      transformed.xz+=vec2(.08,.045)*gust*position.y*position.y*(1.+rocGrassWet*.5);`);
  };
  material.customProgramCacheKey=()=> 'roc-grass-blades-v2-dense';
  coat(material,'grass',low);
  const m=new THREE.InstancedMesh(geometry,material,grassBudget(low)); m.count=0;m.frustumCulled=false;m.receiveShadow=!low;m.castShadow=false;m.name='near turf blades'; scene.add(m);return m;
}
// A few folded broad leaves (clover/plantain-like weeds), bent sedges and
// weathered stones make the ground readable at walking height. All are
// generic original geometry, not measured plants or geology locations.
function floorPlant(tall=false){
  const p=[],colors=[],indices=[],put=(x,y,z,v)=>{p.push(x,y,z);colors.push(v,v,v);};
  const count=tall?7:6;
  for(let i=0;i<count;i++){
    const a=i*2.399963,x=Math.cos(a),z=Math.sin(a),nx=-z,nz=x,L=tall?.26+(i%3)*.06:.64+(i%3)*.13,w=tall?.036+(i%2)*.014:.15+(i%3)*.025,h=.75+(i%3)*.12,k=p.length/3;
    // Five vertices along the leaf with a raised vein and tapered tip.
    put(x*.035,0,z*.035,.56);
    put(x*L*.51+nx*w,h*.58,z*L*.51+nz*w,.83);
    put(x*L*.48,h*.66,z*L*.48,1.03);
    put(x*L*.51-nx*w,h*.58,z*L*.51-nz*w,.80);
    put(x*L,h*(tall?1:.67),z*L,.93);
    indices.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
    if(tall&&i%3===0){const a=p.length/3;put(x*.11,h*.60,z*.11,.80);put(x*.18+nx*.026,h*.93,z*.18+nz*.026,.96);put(x*.18-nx*.026,h*.93,z*.18-nz*.026,.96);put(x*.20,h*1.05,z*.20,.88);indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function naturalStone(){
  const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=.85+.12*Math.sin(x*6.3+y*4.8+z*7.1)+.07*Math.cos(x*12.3-z*9.6);
    p.setXYZ(i,x*r,Math.max(-.065,(y+.62)*r*.67),z*r*.76);
    const tone=.69+.16*Math.sin(x*9.2-y*4.5+z*6.1)+.14*(y+1)/2;colors.push(tone,tone*.98,tone*.92);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
let naturePools=null;
const leafA=new THREE.Color(0x5a753b),leafB=new THREE.Color(0x9caf56),sedgeA=new THREE.Color(0x939651),sedgeB=new THREE.Color(0x5f8050),stoneA=new THREE.Color(0x857c6b),stoneB=new THREE.Color(0xb0aca2),oldA=new THREE.Color(0x7e4b25),oldB=new THREE.Color(0xbb8c43);
function makeNaturePools(scene,low){
  const budget=natureBudget(low),out={};
  for(const k of Object.keys(budget)){
    const material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.94,side:k==='stone'?THREE.FrontSide:THREE.DoubleSide});
    if(k!=='stone'){
      material.onBeforeCompile=s=>{
        s.uniforms.rocNatureWind=FOLIAGE_TIME;s.uniforms.rocNatureWet=WET;
        s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float rocNatureWind,rocNatureWet;').replace('#include <begin_vertex>',`#include <begin_vertex>
          vec2 loc=instanceMatrix[3].xz;float gust=sin(rocNatureWind*1.22+dot(loc,vec2(.23,.31)))+.3*sin(rocNatureWind*2.3+loc.y*.5);
          transformed.xz+=vec2(.105,.06)*gust*position.y*position.y*(1.+rocNatureWet*.22);`);
      };
      material.customProgramCacheKey=()=> 'roc-understory-wind-v1';
    }
    coat(material,k==='stone'?'stone':'grass',low);
    const m=new THREE.InstancedMesh(k==='stone'?naturalStone():floorPlant(k==='sedge'),material,budget[k]);
    m.setColorAt(0,new THREE.Color(1,1,1)); // allocate color buffer even if this biome has zero accents of this kind
    m.count=0;m.frustumCulled=false;m.receiveShadow=!low;m.castShadow=false;m.name='near nature '+k;scene.add(m);out[k]=m;
  }
  return out;
}
function tickNature(scene,active,x,y,range,season,low){
  const selected={broadleaf:[],sedge:[],stone:[]},caps=natureBudget(low),cell=low?1.10:.92;
  for(const a of active){
    const [x0,y0,x1,y1]=a.bounds;
    for(let i=Math.floor(Math.max(x-range,x0)/cell);i<=Math.ceil(Math.min(x+range,x1)/cell);i++)for(let j=Math.floor(Math.max(y-range,y0)/cell);j<=Math.ceil(Math.min(y+range,y1)/cell);j++){
      const t=natureSample(i,j,cell);if(!t||t.x<x0||t.x>=x1||t.y<y0||t.y>=y1)continue;
      const d=Math.hypot(t.x-x,t.y-y);if(d>=range)continue;
      const ground=a.sample(t.x,t.y);if(!Number.isFinite(ground))continue;
      // Reject surfaces too narrow for the accent. Estimate slope only from
      // the same terrain/mask, and don't decorate steep walls or retaining cuts.
      const sx=a.sample(t.x+.28,t.y)??a.sample(t.x-.28,t.y),sy=a.sample(t.x,t.y+.28)??a.sample(t.x,t.y-.28);
      if(!Number.isFinite(sx)||!Number.isFinite(sy))continue;
      const slope=Math.hypot(sx-ground,sy-ground)/.28;
      let shore=false;
      if(t.r<.63)for(const [dx,dy] of [[1.35,0],[-1.35,0],[0,1.35],[0,-1.35]]){
        const w=waterAt(t.x+dx,t.y+dy);if(w&&w.steep<.3&&ground>=w.level-.10&&ground<=w.level+.72){shore=true;break;}
      }
      const k=natureKind(t,slope,shore,season);if(k)selected[k.kind].push({...t,...k,ground,d});
    }
  }
  if(!naturePools&&Object.values(selected).some(a=>a.length))naturePools=makeNaturePools(scene,low);
  if(!naturePools)return;
  for(const [kind,m] of Object.entries(naturePools)){
    const list=selected[kind].sort((a,b)=>a.d-b.d).slice(0,caps[kind]);
    list.forEach((t,i)=>{
      const fade=Math.max(.12,Math.min(1,(range-t.d)/2.6));
      pos.set(t.x,t.ground-(kind==='stone'?.025:.008),-t.y);quat.setFromAxisAngle(axis,t.angle);scale.set(t.spread,t.height*fade,t.spread*(.75+.35*t.shape));
      m.setMatrixAt(i,mat.compose(pos,quat,scale));
      col.copy(kind==='stone'?stoneA:kind==='sedge'?sedgeA:t.litter?oldA:leafA).lerp(kind==='stone'?stoneB:kind==='sedge'?sedgeB:t.litter?oldB:leafB,t.hue);
      if(season==='fall'&&kind==='sedge')col.lerp(autumn,.38);
      m.setColorAt(i,col);
    });
    m.count=list.length;m.visible=list.length>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
  }
}
export function tickGrass(scene,camera,{low,dt,season,enabled=true}){
  FOLIAGE_TIME.value=(FOLIAGE_TIME.value+Math.min(.1,dt||0))%4096;
  for(const a of areas){if(!a.group.parent&&a.live)areas.delete(a);else if(a.group.parent)a.live=true;}
  if(!enabled||season==='winter'||SNOW.value>.68){if(pool)pool.visible=false;if(lawnPool)lawnPool.visible=false;if(naturePools)for(const m of Object.values(naturePools))m.visible=false;return;}
  if(pool)pool.visible=true;if(lawnPool)lawnPool.visible=true;
  const x=camera.position.x,y=-camera.position.z,now=performance.now();
  if(season===lastSeason&&(now-last<480||Math.hypot(x-lastX,y-lastY)<1.1&&now-last<1700))return;
  last=now;lastX=x;lastY=y;lastSeason=season;
  const range=low?15:24,cell=low?.25:.23,candidates=[],lawns=[],lawnRange=low?11:19;
  const active=[...areas].filter(a=>a.group.parent&&x+range>a.bounds[0]&&x-range<a.bounds[2]&&y+range>a.bounds[1]&&y-range<a.bounds[3]&&a.polygons.some(b=>x+range>b[0]&&x-range<b[2]&&y+range>b[1]&&y-range<b[3]));
  for(const a of active){
    if(a.natureOnly)continue;
    const [x0,y0,x1,y1]=a.bounds,seen=a.verge?new Set():null;
    const scanRange=a.lawn?lawnRange:range,sampleCell=a.lawn?(low?.28:.29):cell;
    const boxes=a.verge?a.polygons.filter(b=>x+range>b[0]&&x-range<b[2]&&y+range>b[1]&&y-range<b[3]):[a.bounds];
    for(const box of boxes)for(let i=Math.floor(Math.max(x-scanRange,x0,box[0])/sampleCell);i<=Math.ceil(Math.min(x+scanRange,x1,box[2])/sampleCell);i++)for(let j=Math.floor(Math.max(y-scanRange,y0,box[1])/sampleCell);j<=Math.ceil(Math.min(y+scanRange,y1,box[3])/sampleCell);j++){
      if(seen){const key=i+':'+j;if(seen.has(key))continue;seen.add(key);}
      const s=grassSample(i,j,sampleCell);if(!s||s.x<x0||s.x>=x1||s.y<y0||s.y>=y1)continue;
      const d=Math.hypot(s.x-x,s.y-y);if(d>=(a.lawn?lawnRange:range))continue;
      const ground=a.sample(s.x,s.y);
      if(Number.isFinite(ground))(a.lawn?lawns:candidates).push({...s,d,ground,verge:a.verge,lawn:a.lawn});
    }
  }
  tickNature(scene,active.filter(a=>!a.verge&&!a.lawn),x,y,range,season||'summer',low);
  // A mown lawn still has irregular short blades. Preserve the old park
  // and verge batch, then reuse its exact mesh/atlas in one capped lawn draw.
  if((candidates.length||lawns.length)&&!pool)pool=makePool(scene,low);
  if(lawns.length&&!lawnPool){
    lawnPool=new THREE.InstancedMesh(pool.geometry,pool.material,low?950:2400);
    lawnPool.name='aerial-confirmed lawn blades';lawnPool.count=0;lawnPool.frustumCulled=false;lawnPool.receiveShadow=!low;lawnPool.castShadow=false;scene.add(lawnPool);
  }
  const fill=(mesh,items,cap,dist)=>{
    if(!mesh)return;
    if(!items.length){mesh.count=0;return;}
    items.sort((a,b)=>a.d-b.d);
    let n=0;const selected=items.slice(0,cap),fadeRange=Math.min(dist,selected.at(-1).d+1);
    for(const t of selected){
      const fade=Math.max(.12,Math.min(1,(fadeRange-t.d)/2));
      const h=t.height*fade*(t.lawn?.92:t.verge?1.10:.88);
      pos.set(t.x,t.ground-.008,-t.y);quat.setFromAxisAngle(axis,t.angle);
      scale.set(t.spread*(t.lawn?1.27:.85),h,t.spread*(t.lawn?1.27:.85));
      mat.compose(pos,quat,scale);mesh.setMatrixAt(n,mat);
      col.copy(dryGrass).lerp(fresh,t.hue);if(t.lawn)col.lerp(lawnGreen,.48);if(t.verge)col.lerp(autumn,.08*(1-t.hue));
      if(season==='fall')col.lerp(autumn,.35);
      mesh.setColorAt(n,col);n++;
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  };
  fill(pool,candidates,grassBudget(low),range);
  fill(lawnPool,lawns,low?950:2400,lawnRange);
}
