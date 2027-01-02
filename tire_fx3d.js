import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {tireEffect,tireSurface,footprintQuad,footprintOpacity} from './tire_fx_core.js?v=5abae64f22';

// Two bounded draw calls, no additional downloads; mesh and point buffers
// are reused for the lifetime of the world, including quality=low.
export class TireFX {
 constructor(parent,{low=false,ground,loaded,surface,blocked,viewer}){
  Object.assign(this,{ground,loaded,surface,blocked,viewer});
  this.markLimit=low?384:960;this.puffLimit=low?32:72;
  this.marks=[];this.puffs=[];this.last=[];this.cool=[];this.time=0;this.emitted=0;this.puffed=0;
  const layout=(count,attrs)=>{
   const g=new THREE.BufferGeometry(),a={};
   for(const [k,n] of Object.entries(attrs)){a[k]=new Float32Array(count*n);g.setAttribute(k,new THREE.BufferAttribute(a[k],n).setUsage(THREE.DynamicDrawUsage));}
   g.setDrawRange(0,0);return {g,a};
  };
  const m=layout(this.markLimit*6,{position:3,color:4,uv:2});this.markBuffer=m;
  const canvas=document.createElement('canvas');canvas.width=32;canvas.height=16;const ctx=canvas.getContext('2d');
  // Soft rounded edge + faint longitudinal tread grain, continuous between segments.
  const img=ctx.createImageData(32,16);
  for(let y=0;y<16;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,u=(x+.5)/32,edge=Math.min(1,Math.min(u,1-u)*7),grain=.72+.18*Math.sin(x*2.3)+.08*Math.cos(x*1.5+y*2.9);img.data[i]=img.data[i+1]=img.data[i+2]=255;img.data[i+3]=255*edge*grain;}
  ctx.putImageData(img,0,0);const tex=new THREE.CanvasTexture(canvas);
  this.mesh=new THREE.Mesh(m.g,new THREE.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide}));
  this.mesh.name='tire-skid-marks';this.mesh.frustumCulled=false;this.mesh.renderOrder=2;parent.add(this.mesh);
  const p=layout(this.puffLimit,{position:3,color:3,strength:1,radius:1});this.puffBuffer=p;
  this.smoke=new THREE.Points(p.g,new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,fog:true,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),viewportHeight:{value:600}},
   vertexShader:`
   attribute vec3 color;attribute float strength;attribute float radius;varying vec3 tint;varying float alpha;uniform float viewportHeight;
   #include <common>
   #include <logdepthbuf_pars_vertex>
   #include <fog_pars_vertex>
   void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mvPosition;
   gl_PointSize=clamp(radius*viewportHeight*projectionMatrix[1][1]/max(0.01,-mvPosition.z),1.0,96.0);tint=color;alpha=strength;
   #include <logdepthbuf_vertex>
   #include <fog_vertex>
   }`,
   fragmentShader:`
   varying vec3 tint;varying float alpha;
   #include <common>
   #include <logdepthbuf_pars_fragment>
   #include <fog_pars_fragment>
   void main(){
   #include <logdepthbuf_fragment>
   vec2 p=gl_PointCoord*2.0-1.0;float r=dot(p,p);float cloud=0.72+0.18*sin(8.0*p.x+3.0*p.y)*cos(9.0*p.y-4.0*p.x)+0.10*cos(14.0*p.x*p.y);
   float a=alpha*cloud*pow(max(0.0,1.0-r),2.0);if(a<0.008)discard;gl_FragColor=vec4(tint,a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   #include <fog_fragment>
   }`}));
  this.smoke.name='tire-smoke';this.smoke.frustumCulled=false;this.smoke.renderOrder=3;parent.add(this.smoke);
  this.mesh.visible=this.smoke.visible=false;
 }
 support(x,y,z,kind){
  if(!this.loaded(x,y))return null;const h=this.ground(x,y,z+.2);
  if(!Number.isFinite(h)||Math.abs(h-z)>.12||tireSurface(this.surface(x,y,h))!==kind||this.blocked?.(x,y,h+.15,.03))return null;
  return h+.012;
 }
 ingest(samples=[]){
  for(const s of samples){
   const fx=tireEffect(s),kind=fx&&!s.projected&&tireSurface(this.surface(s.x,s.y,s.z));
   if(!kind||this.support(s.x,s.y,s.z,kind)===null){this.last[s.i]=null;continue;}
   if(fx.smoke>.09&&this.time>=(this.cool[s.i]||0)){
    const dense=kind==='rubber'&&fx.burnout&&s.speed<7;
    this.cool[s.i]=this.time+(dense?.075:kind==='rubber'?.09:.14);
    if(this.puffs.length>=this.puffLimit)this.puffs.shift();
    const tint=kind==='dust'?[.55,.48,.36]:kind==='mist'?[.71,.76,.79]:[.78,.80,.82];
    this.puffs.push({x:s.x,y:s.y,z:s.z+.14,born:this.time,tint,alpha:fx.smoke*(dense?1.0:kind==='rubber'?.84:.55),dense,life:dense?2.15:kind==='dust'?1.25:1.9,dx:(s.driftX||0)+Math.sin(this.puffed*1.87)*.35,dy:(s.driftY||0)+Math.cos(this.puffed*1.13)*.35});
    this.puffed++;
   }
   if(kind!=='rubber'){this.last[s.i]=null;continue;}
   const a=this.last[s.i];if(!a){this.last[s.i]=s;continue;}
   const dx=s.x-a.x,dy=s.y-a.y,d=Math.hypot(dx,dy);
   if(d<.10)continue;
   this.last[s.i]=s;if(d>1.1||Math.abs(s.z-a.z)>.4)continue;
   const nx=-dy/d*.095,ny=dx/d*.095,coords=[[a.x+nx,a.y+ny,a.z],[a.x-nx,a.y-ny,a.z],[s.x+nx,s.y+ny,s.z],[s.x-nx,s.y-ny,s.z]];
   const verts=coords.map(([x,y,z])=>{const h=this.support(x,y,z,kind);return h===null?null:[x,h,-y];});
   if(verts.some(x=>!x)||this.support((a.x+s.x)/2,(a.y+s.y)/2,(a.z+s.z)/2,kind)===null)continue;
   if(this.marks.length>=this.markLimit)this.marks.shift();
   this.marks.push({verts,born:this.time,alpha:fx.intensity*.73,x:s.x,y:s.y});this.emitted++;
  }
 }
 breakTrail(){this.last.length=0;}
 update(dt,viewportHeight,night=0){
  this.time+=Math.max(0,Math.min(dt,.25));const v=this.viewer();
  const near=o=>this.loaded(o.x,o.y)&&Math.hypot(v.x-o.x,v.y-o.y)<90;
  this.marks=this.marks.filter(o=>this.time-o.born<35&&near(o));
  this.puffs=this.puffs.filter(o=>this.time-o.born<o.life&&near(o));
  const m=this.markBuffer,p=this.puffBuffer;
  let j=0;for(const o of this.marks){const opacity=o.alpha*Math.min(1,(35-this.time+o.born)/8);for(const k of [0,1,2,2,1,3]){m.a.position.set(o.verts[k],j*3);m.a.color.set([.008,.006,.004,opacity],j*4);m.a.uv.set([k%2,k<2?0:1],j*2);j++;}}
  this.mesh.visible=j>0;m.g.setDrawRange(0,j);
  for(const attr of Object.values(m.g.attributes))if(j)attr.needsUpdate=true;
  j=0;for(const o of this.puffs){const t=this.time-o.born,f=t/o.life;p.a.position.set([o.x+o.dx*t,o.z+t*(o.dense?1.1:.9),-o.y-o.dy*t],j*3);const light=1-.68*Math.max(0,Math.min(1,night));p.a.color.set(o.tint.map(c=>c*light),j*3);p.a.strength[j]=o.alpha*(1-f)**1.6*Math.min(1,(o.dense?.65:.30)+t*6);p.a.radius[j]=(o.dense?.44:.25)+f*(o.dense?1.65:1.22);j++;}
  this.smoke.visible=j>0;p.g.setDrawRange(0,j);this.smoke.material.uniforms.viewportHeight.value=viewportHeight||600;
  for(const attr of Object.values(p.g.attributes))if(j)attr.needsUpdate=true;
 }
 stats(){return {marks:this.marks.length,puffs:this.puffs.length,emitted:this.emitted,puffed:this.puffed,markLimit:this.markLimit,puffLimit:this.puffLimit,draws:Number(this.mesh.visible)+Number(this.smoke.visible)};}
}

 // One packed translucent decal draw, memory bounded and silently expires.
 // Analytic tread mask is generated once, with no external asset or fetch.
 export class FootprintFX {
  constructor(parent,{low=false,ground,loaded,surface,blocked,viewer}){
   Object.assign(this,{ground,loaded,surface,blocked,viewer});
   this.limit=low?96:240;this.marks=[];this.time=0;this.emitted=0;this.side=1;this.last=null;
   const g=new THREE.BufferGeometry();this.buffers={};
   for(const [k,n] of Object.entries({position:3,color:4,uv:2})){
    const a=new Float32Array(this.limit*6*n);this.buffers[k]=a;g.setAttribute(k,new THREE.BufferAttribute(a,n).setUsage(THREE.DynamicDrawUsage));
   }
   g.setDrawRange(0,0);
   const canvas=document.createElement('canvas');canvas.width=32;canvas.height=64;const ctx=canvas.getContext('2d'),img=ctx.createImageData(32,64);
   for(let j=0;j<64;j++)for(let i=0;i<32;i++){
    const x=(i+.5)/16-1,y=(j+.5)/64,heel=y<.31,fore=y>.43,w=heel?.72:fore?.92:.45;
    const edge=Math.max(0,Math.min(1,(w-Math.abs(x))*7,Math.min(y,1-y)*15));
    const shape=(heel||fore)?edge:edge*.22;
    const tread=(Math.floor(j/4)+Math.floor(i/5))%2?.72:1;
    const k=(j*32+i)*4;img.data[k]=img.data[k+1]=img.data[k+2]=255;img.data[k+3]=Math.round(255*shape*tread);
   }
   ctx.putImageData(img,0,0);const tex=new THREE.CanvasTexture(canvas);
   this.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,side:THREE.DoubleSide}));
   this.mesh.name='temporary boot tracks';this.mesh.renderOrder=2;this.mesh.frustumCulled=false;this.mesh.visible=false;parent.add(this.mesh);
  }
  emit(x,y,z,heading){
   if(this.last&&Math.hypot(this.last.x-x,this.last.y-y)<.20)return false;
   this.last={x,y};this.side=-this.side;
   const quad=footprintQuad({x,y,z,heading,side:this.side},this.ground,this.loaded,this.surface,this.blocked);
   if(!quad)return false;this.marks.push({...quad,born:this.time});
   if(this.marks.length>this.limit)this.marks.shift();
   this.emitted++;return true;
  }
  update(dt){
   this.time+=Math.max(0,Math.min(.25,dt||0));const v=this.viewer(),m=this.mesh;
   this.marks=this.marks.filter(o=>footprintOpacity(o,this.time)>0&&this.loaded(o.x,o.y)&&Math.hypot(o.x-v.x,o.y-v.y)<55);
   let j=0;for(const o of this.marks){const alpha=footprintOpacity(o,this.time);
    for(const k of [0,1,2,2,1,3]){
     this.buffers.position.set(o.verts[k],j*3);this.buffers.color.set([...o.tint,alpha],j*4);
     this.buffers.uv.set([o.side<0?1-k%2:k%2,k<2?0:1],j*2);j++;
    }
   }
   m.visible=j>0;m.geometry.setDrawRange(0,j);
   if(j)for(const a of Object.values(m.geometry.attributes))a.needsUpdate=true;
  }
  stats(){return {marks:this.marks.length,emitted:this.emitted,limit:this.limit,draws:Number(this.mesh.visible)};}
 }
