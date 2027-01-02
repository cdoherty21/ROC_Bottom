import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const vertexShader='varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// Scene-linear before the display transform. GTAO already rendered camera depth.
export const lens = {
  uniforms:{tDiffuse:{value:null},zBuffer:{value:null},pixel:{value:new THREE.Vector2()},
    cameraRange:{value:new THREE.Vector2()}, hasDepth:{value:true}, focal:{value:38},focus:{value:12},aperture:{value:5.6}},
  vertexShader,
  fragmentShader:`varying vec2 vUv;
    uniform sampler2D tDiffuse,zBuffer;
    uniform vec2 pixel,cameraRange;
    uniform bool hasDepth;
    uniform float focal,focus,aperture;
    float distanceAt(vec2 p) {
      float n=cameraRange.x, f=cameraRange.y;
      return n*f/(f-texture2D(zBuffer,p).x*(f-n));
    }
    void main() {
      vec2 p=vUv, d=2.*p-1.;
      float z=hasDepth?distanceAt(p):focus;
      // Thin lens circle of confusion, mm on the sensor to pixel radius.
      float coc=focal*focal*abs(z-focus)/(aperture*z*(1000.*focus-focal));
      float r=min(2.25,coc/(72.*pixel.x));
      vec4 c=texture2D(tDiffuse,p);
      if(r>.35) {
        vec3 total=c.rgb; float count=1.;
        for(int i=0;i<6;i++) {
          float a=float(i)*1.04719755;
          vec2 q=p+pixel*r*vec2(cos(a),sin(a));
          float w=1.-smoothstep(.06,.25,abs(distanceAt(q)-z)/max(z,.1));
          total+=texture2D(tDiffuse,q).rgb*w;count+=w;
        }
        c.rgb=mix(c.rgb,total/count,smoothstep(.35,1.,r));
      }
      float t=dot(d,d*vec2(1.,pixel.x*pixel.x/(pixel.y*pixel.y)));
      vec2 shift=pixel*d*t*.17;
      if(r<.8) {
        c.r=mix(c.r,texture2D(tDiffuse,p+shift).r,.72);
        c.b=mix(c.b,texture2D(tDiffuse,p-shift).b,.72);
      }
      // Cosine-fourth falloff with partial lens shading correction.
      float k=1.+t*324./(focal*focal);
      gl_FragColor=vec4(c.rgb*mix(1.,1./(k*k),.42),c.a);
    }`
};
export const grain = {uniforms:{tDiffuse:{value:null}},vertexShader,
  fragmentShader:`varying vec2 vUv; uniform sampler2D tDiffuse;
    float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){
      vec4 c=texture2D(tDiffuse,vUv);
      float l=dot(c.rgb,vec3(.2126,.7152,.0722));
      float n=hash(gl_FragCoord.xy)-hash(gl_FragCoord.yx+vec2(19.,37.));
      // Last pass presents a fully composed opaque world (including its sky).
      // MSAA foliage has meaningful coverage alpha in intermediate targets,
      // not canvas transparency. Preserve final RGB and don't expose that alpha.
      gl_FragColor=vec4(c.rgb+n*(.002+.005*sqrt(max(0.,l*(1.-l)))),1.0);
    }`};

// Cinematic-only depth-aware focus. One stage render and one fullscreen quad;
// no second geometry pass, no lower-resolution hero render, no blur on the HUD.
export function createCinematicLens() {
  let target=null, scene=null, material=null, quad=null, camera=null, failed=false;
  const size=new THREE.Vector2();
  const release=()=>{target?.dispose();quad?.geometry.dispose();material?.dispose();target=scene=material=quad=camera=null;};
  const make=()=>{
    scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:false,
      minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
    target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    material=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
      tDiffuse:{value:target.texture},zBuffer:{value:target.depthTexture},pixel:{value:new THREE.Vector2(1,1)},
      cameraRange:{value:new THREE.Vector2(.08,45)},focus:{value:3},radius:{value:3.5}},
      vertexShader,
      fragmentShader:`varying vec2 vUv;
      uniform sampler2D tDiffuse,zBuffer;uniform vec2 pixel,cameraRange;uniform float focus,radius;
      float distanceAt(vec2 uv){float n=cameraRange.x,f=cameraRange.y;return n*f/(f-texture2D(zBuffer,uv).x*(f-n));}
      void main(){
        float z=distanceAt(vUv);vec4 c=texture2D(tDiffuse,vUv);
        // Keep faces/table inserts sharply focused, smoothly blur behind or
        // in front. Depth rejection prevents foreground bleeding at edges.
        float blur=radius*smoothstep(.18,.75,abs(z-focus)/max(focus,.5));
        if(blur>.35){
          vec3 total=c.rgb;float count=1.;
          for(int i=0;i<6;i++){
            float a=float(i)*1.04719755;vec2 q=clamp(vUv+pixel*blur*vec2(cos(a),sin(a)),pixel*.5,1.-pixel*.5);
            float dz=distanceAt(q);float w=1.-smoothstep(.03,.16,abs(dz-z)/max(z,.1));
            total+=texture2D(tDiffuse,q).rgb*w;count+=w;
          }
          c.rgb=mix(c.rgb,total/count,smoothstep(.35,.95,blur));
        }
        gl_FragColor=vec4(c.rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);quad.frustumCulled=false;scene.add(quad);
  };
  return {
    get active(){return !!target&&!failed;},
    render(renderer,stage,cam,focus,{enabled=true,low=false}={}){
      if(!enabled||failed||!renderer.extensions?.has('EXT_color_buffer_float')){renderer.render(stage,cam);return false;}
      const previous=renderer.getRenderTarget();if(previous){renderer.render(stage,cam);return false;}
      try{
        if(!target)make();
        renderer.getDrawingBufferSize(size);const w=Math.max(1,Math.floor(size.x)),h=Math.max(1,Math.floor(size.y));
        if(target.width!==w||target.height!==h)target.setSize(w,h);
        const u=material.uniforms;u.pixel.value.set(1/w,1/h);u.cameraRange.value.set(cam.near,cam.far);
        u.focus.value=Math.min(cam.far-.01,Math.max(cam.near+.01,focus));
        u.radius.value=Math.min(low?3.1:5.2,(low?2.8:4.6)*Math.max(.65,h/720));
        renderer.setRenderTarget(target);renderer.render(stage,cam);
        renderer.setRenderTarget(previous);renderer.render(scene,camera);return true;
      }catch(e){
        renderer.setRenderTarget(previous);failed=true;release();renderer.render(stage,cam);return false;
      }finally{if(renderer.getRenderTarget()!==previous)renderer.setRenderTarget(previous);}
    },
    dispose(){release();failed=false;}
  };
}
