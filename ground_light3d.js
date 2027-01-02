import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {NIGHT,WET} from './weather.js?v=5abae64f22';
import {rasterGroundLights,touchesLight} from './lamp_receiver_core.js?v=5abae64f22';

// One small light field per loaded, illuminated ground tile. Only materials
// on the explicitly registered static receivers get this shader. Characters,
// vehicles, street furniture, walls and bridge meshes never sample the field.
export class GroundLightLayer {
  constructor(bounds,receivers,{low=false}={}){
    this.bounds=bounds;this.low=low;this.res=Math.max(32,Math.min(low?256:512,Math.ceil((bounds[2]-bounds[0])/(low?.55:.38))));
    const [x0,y0,x1,y1]=bounds;
    this.texture=new THREE.DataTexture(new Uint8Array(this.res*this.res*4),this.res,this.res,THREE.RGBAFormat);
    this.texture.colorSpace=THREE.NoColorSpace;this.texture.magFilter=THREE.LinearFilter;this.texture.minFilter=THREE.LinearFilter;
    this.texture.generateMipmaps=false;this.texture.needsUpdate=true;
    this.uniforms={rocGroundTex:{value:this.texture},rocGroundBounds:{value:new THREE.Vector4(x0,-y1,1/(x1-x0),1/(y1-y0))},rocGroundNight:NIGHT,rocGroundWet:WET,rocGroundEnabled:{value:1},rocWetStreakEnabled:{value:1}};
    this.bindings=[];this.materials=new Map();this.signature=null;this.used=0;this.disposed=false;
    for(const mesh of receivers){
      if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||!mesh.material?.isMeshStandardMaterial)continue;
      const source=mesh.material;let clone=this.materials.get(source);
      if(!clone){
        clone=source.clone();const sourceHook=source.onBeforeCompile,sourceKey=source.customProgramCacheKey();
        clone.onBeforeCompile=(shader,renderer)=>{
          sourceHook.call(source,shader,renderer);Object.assign(shader.uniforms,this.uniforms);
          shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 rocGroundXZ;')
            .replace('#include <begin_vertex>','#include <begin_vertex>\nrocGroundXZ=(modelMatrix*vec4(transformed,1.)).xz;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
            varying vec2 rocGroundXZ;uniform sampler2D rocGroundTex;uniform vec4 rocGroundBounds;
            uniform float rocGroundNight,rocGroundWet,rocGroundEnabled,rocWetStreakEnabled;`);
          // Add linear illumination before the existing material's atmosphere
          // and tone mapping. Never blend a layer over an already-drawn actor.
          const anchor='vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
          const light=`
            if(rocGroundEnabled>.5&&rocGroundNight>.001){
              vec2 uv=(rocGroundXZ-rocGroundBounds.xy)*rocGroundBounds.zw;
              vec4 lamp=texture2D(rocGroundTex,clamp(uv,0.,1.));
              float energy=lamp.r*2.*(.32+.30*rocGroundWet);
              ${low?'':`
                // Nearest real lamp offset, encoded in the same texture. The
                // narrow reflection stretches toward the viewer only on wet
                // ground, with the same 14m distance cap as the prior effect.
                if(rocGroundWet>.01&&rocWetStreakEnabled>.5&&lamp.a>.8){
                  vec2 offset=(lamp.gb*2.-1.)*14.,origin=rocGroundXZ+offset;
                  vec2 d=cameraPosition.xz-origin;float L=length(d);d=L>.01?d/L:vec2(0.,1.);
                  vec2 side=vec2(-d.y,d.x),p=-offset;float len=max(.01,min(14.,L*.8));
                  float u=dot(p,side)/.45,v=dot(p,d)/len;
                  if(abs(u)<1.&&v>0.&&v<1.){
                    float a=1.-abs(u);a=a*a*(1.-v)*smoothstep(0.,.08,v);
                    energy+=a*(.75+.25*sin(v*90.))*rocGroundWet*.55;
                  }
                }`}
              outgoingLight+=vec3(1.,.78,.48)*energy*rocGroundNight;
            }`;
          if(shader.fragmentShader.includes(anchor))shader.fragmentShader=shader.fragmentShader.replace(anchor,anchor+light);
          else shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',light+'\n#include <opaque_fragment>');
        };
        clone.customProgramCacheKey=()=>sourceKey+'|roc-receiver-light-v1:'+low;
        clone.needsUpdate=true;this.materials.set(source,clone);
      }
      // The weather still tunes the original shared road/walk material. Copy
      // those few live properties on the original draw; no world scans.
      const previous=mesh.onBeforeRender;
      mesh.material=clone;
      mesh.onBeforeRender=function(...args){
        previous.apply(this,args);clone.color.copy(source.color);
        clone.roughness=source.roughness;clone.metalness=source.metalness;
        clone.emissive.copy(source.emissive);clone.emissiveIntensity=source.emissiveIntensity;clone.opacity=source.opacity;
      };
      this.bindings.push({mesh,source,clone,previous});
    }
  }
  update(lights){
    const local=lights.filter(l=>touchesLight(l,this.bounds,this.low));
    const signature=local.map(l=>[l.x,l.y,l.radius??5.5,l.reflect!==false].join(',')).sort().join(';');
    if(signature===this.signature)return;
    this.signature=signature;
    const data=rasterGroundLights(local,this.bounds,this.res,this.low);this.used=data.used;
    this.texture.image.data.set(data.rgba);this.texture.needsUpdate=true;
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;
    for(const {mesh,source,clone,previous} of this.bindings)if(mesh.material===clone){mesh.material=source;mesh.onBeforeRender=previous;}
    for(const mat of this.materials.values())mat.dispose();
    this.texture.dispose();
  }
}
