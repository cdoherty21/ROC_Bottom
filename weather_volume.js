// Rochester weather detail: one GPU particle batch; optional bounded snow haze
// marched at one-quarter linear resolution on Auto. No camera-facing storm wall.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {ShaderPass} from './vendor/three_addons.js?v=5abae64f22';
export const PARTICLE_CAP = {low:1500,auto:4000};
export const STEPS=8, SCALE=4, REACH=85;
const fract=x=>x-Math.floor(x);
const seed=i=>fract(Math.sin(i*12.9898+78.233)*43758.5453);
export function airborneSeeds(count){
  const a=new Float32Array(count*3);
  for(let i=0;i<count;i++) for(let j=0;j<3;j++) a[i*3+j]=seed(i*3+j+1);
  return a;
}
export const quarterSize=(w,h)=>[Math.max(2,Math.ceil(w/SCALE)),Math.max(2,Math.ceil(h/SCALE))];
export const volumeActive=({kind,wanted,blocked,nearGround})=>kind==='snow'&&wanted&&!blocked&&nearGround;
export function airborneCount(low,kind){return kind==='snow'?PARTICLE_CAP[low?'low':'auto']:kind==='dust'?(low?160:320):0;}
export class Airborne {
  constructor(low){
    this.low=low;const count=PARTICLE_CAP[low?'low':'auto'];
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(airborneSeeds(count),3));
    this.uniforms={now:{value:0},windOffset:{value:new THREE.Vector2()},pixelHeight:{value:720},dust:{value:0},tint:{value:new THREE.Color(0xdde6f0)},eye:{value:new THREE.Vector3()}};
    this.mesh=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:this.uniforms,transparent:true,depthWrite:false,
      vertexShader:`uniform float now,pixelHeight,dust;uniform vec2 windOffset;uniform vec3 eye;varying float opacity;
      void main(){
        vec3 span=mix(vec3(70.,40.,70.),vec3(42.,12.,42.),dust);
        float phase=position.x*60.+position.z*17.;
        vec3 seed=position*span;
        vec3 drift=vec3(windOffset.x,-now*mix(1.25,.18,dust)*(0.7+position.y*.6),windOffset.y);
        drift.xz+=vec2(sin(now*.85+phase),cos(now*.61+phase))*mix(.7,.35,dust);
        // Particles are spatially fixed except wind and gravity; moving eye
        // shifts wrapping boundaries rather than dragging the entire field.
        vec3 rel=mod(seed+drift-eye+span*.5,span)-span*.5;
        vec4 p=viewMatrix*vec4(eye+rel,1.);
        float size=mix(.13,.035,dust)*(.55+.9*position.z);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(size*pixelHeight*projectionMatrix[1][1]/max(1.,-p.z),1.,mix(12.,3.,dust));
        vec3 fade=abs(rel)/(span*.5);
        opacity=(1.-smoothstep(.82,1.,max(fade.x,max(fade.y,fade.z))))*smoothstep(.6,2.,-p.z)*mix(.88,.23,dust);
      }`,
      fragmentShader:`uniform vec3 tint;varying float opacity;void main(){
        vec2 p=gl_PointCoord*2.-1.;float a=1.-smoothstep(.17,1.,dot(p,p));
        if(a*opacity<.015)discard;gl_FragColor=vec4(tint,a*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    this.dustColor=new THREE.Color(0xc9b89d);this.snowColor=new THREE.Color(0xf0f5fc);this.mesh.name='wind-advected precipitation';this.mesh.frustumCulled=false;this.mesh.renderOrder=5;this.mesh.visible=false;this.size=new THREE.Vector2();
  }
  tick(dt,camera,renderer,kind,season,blocked,haze,night){
    const dust=kind==='sun'&&season==='summer';
    const mode=blocked?'none':kind==='snow'?'snow':dust?'dust':'none';
    this.mesh.visible=mode!=='none';this.mesh.geometry.setDrawRange(0,airborneCount(this.low,mode));if(!this.mesh.visible)return;
    const t=this.uniforms;dt=Math.min(.1,Math.max(0,dt));t.now.value=(t.now.value+dt);
    // Incremental advection gusts, no per-particle CPU buffer changes.
    const gust=1+.38*Math.sin(t.now.value*.43)+.17*Math.sin(t.now.value*1.31);
    t.windOffset.value.x+=dt*gust*(dust?.48:2.4);t.windOffset.value.y+=dt*gust*(dust?.24:1.12);
    t.dust.value=dust?1:0;t.eye.value.copy(camera.position);t.pixelHeight.value=renderer.getDrawingBufferSize(this.size).y*.5;
    t.tint.value.copy(haze).lerp(dust?this.dustColor:this.snowColor,.3).multiplyScalar(1-.58*night);
  }
}
const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const march={
  defines:{STEPS},uniforms:{zBuffer:{value:null},view:{value:new THREE.Matrix4()},unproject:{value:new THREE.Matrix4()},range:{value:new THREE.Vector3()},clock:{value:0},ground:{value:0},tint:{value:new THREE.Color()}},
  vertexShader,fragmentShader:`varying vec2 vUv;uniform sampler2D zBuffer;uniform mat4 view,unproject;uniform vec3 range,tint;uniform float clock,ground;
  float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){
    vec4 q=unproject*vec4(vUv*2.-1.,1.,1.);vec3 ray=q.xyz/q.w;ray/=-ray.z;
    float z=range.x*range.y/(range.y-texture2D(zBuffer,vUv).r*(range.y-range.x));
    float reach=min(z*length(ray),range.z),stepLen=reach/float(STEPS);
    vec3 dir=mat3(view)*normalize(ray),eye=view[3].xyz;
    float integral=0.;
    for(int i=0;i<STEPS;i++){
      float t=(float(i)+.5)*stepLen;
      vec3 p=eye+dir*t;
      vec3 adv=p-vec3(clock*1.9,0.,clock*.83);
      float broad=noise3(adv*vec3(.046,.08,.046));
      float detail=noise3(adv*.17+vec3(7.1,4.3,11.));
      float density=smoothstep(.30,.82,.72*broad+.28*detail);
      density*=exp(-max(0.,p.y-ground-1.)*.11)*smoothstep(3.,12.,t);
      integral+=density*stepLen;
    }
    float opacity=clamp(1.-exp(-integral*.010),0.,.30);
    gl_FragColor=vec4(tint*opacity,opacity);
  }`
};
// Depth buffer must be the immediately preceding RenderPass output. Compare
// each quarter-resolution candidate's source depth with full-res scene depth;
// reject across walls and foliage; do not blur foreground silhouettes.
const blend={uniforms:{tDiffuse:{value:null},volume:{value:null},zBuffer:{value:null},range:{value:new THREE.Vector3()},texel:{value:new THREE.Vector2()}},
 vertexShader,fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse,volume,zBuffer;uniform vec3 range;uniform vec2 texel;
 float depthAt(vec2 uv){return range.x*range.y/(range.y-texture2D(zBuffer,uv).r*(range.y-range.x));}
 void main(){
   vec4 base=texture2D(tDiffuse,vUv);float z=depthAt(vUv);
   vec2 grid=vUv/texel-.5,cell=floor(grid),f=fract(grid);
   vec4 sum=vec4(0.);float weights=0.;
   for(int j=0;j<2;j++)for(int i=0;i<2;i++){
     vec2 o=vec2(float(i),float(j)),uv=(cell+o+.5)*texel;
     float dz=abs(depthAt(uv)-z)/max(1.,z);
     float w=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)*(1.-smoothstep(.025,.10,dz));
     sum+=texture2D(volume,uv)*w;weights+=w;
   }
   vec4 a=sum/max(weights,.5);gl_FragColor=vec4(base.rgb*(1.-a.a)+a.rgb,base.a);
 }`};
export class SnowVolumePass extends ShaderPass {
 constructor({camera,weather,groundAt,blocked}) {
   super(blend);Object.assign(this,{camera,weather,groundAt,blocked,wanted:true});
   this.march=new ShaderPass(march);this.march.material.depthTest=this.march.material.depthWrite=false;
   this.volume=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
   this.enabled=false;this.clock=0;
 }
 setSize(w,h){this.volume.setSize(...quarterSize(w,h));this.uniforms.texel.value.set(1/this.volume.width,1/this.volume.height);}
 prepare(){
   const w=this.weather(),c=this.camera.position;
   if(w?.kind!=='snow'||!this.wanted||this.blocked()){this.enabled=false;return false;}
   const g=this.groundAt(c.x,-c.z);
   this.enabled=volumeActive({kind:w?.kind,wanted:this.wanted,blocked:this.blocked(),nearGround:Number.isFinite(g)&&Math.abs(c.y-g)<35});
   this.ground=g;if(this.enabled)this.clock=w.airborne?.uniforms.now.value??0;return this.enabled;
 }
 render(renderer,write,read){
   if(!read.depthTexture){this.uniforms.volume.value=null;throw Error('Snow volume requires scene depth');}
   const u=this.march.uniforms,c=this.camera,w=this.weather();u.zBuffer.value=read.depthTexture;
   u.view.value.copy(c.matrixWorld);u.unproject.value.copy(c.projectionMatrixInverse);u.range.value.set(c.near,c.far,REACH);
   u.ground.value=this.ground;u.clock.value=this.clock;u.tint.value.copy(w.api.haze);
   this.march.render(renderer,this.volume,read);
   this.uniforms.volume.value=this.volume.texture;this.uniforms.zBuffer.value=read.depthTexture;this.uniforms.range.value.copy(u.range.value);
   super.render(renderer,write,read);
 }
}
