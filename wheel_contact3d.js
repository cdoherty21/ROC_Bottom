// Small surface-conforming ambient occlusion batch. Physical wheels and
// suspension are unchanged; only this translucent receiver is offset by 3mm.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
const N=12,MAT=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-48});
const inv=new THREE.Matrix4(),at=new THREE.Vector3(),a=new THREE.Vector3(),world=new THREE.Vector3();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createWheelContact(model,wheels,body=null){
 const count=wheels.length*N*3+(body?96:0),positions=new Float32Array(count*3),rgba=new Float32Array(count*4);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('color',new THREE.BufferAttribute(rgba,4).setUsage(THREE.DynamicDrawUsage));
 const mesh=new THREE.Mesh(geo,MAT);mesh.name='Surface-conforming wheel contact shadows';mesh.userData.noAO=true;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=4;model.add(mesh);
 let index=0,prev=null,when=-Infinity;
 const put=(p,alpha)=>{const i=index++;at.set(p[0],p[1],p[2]).applyMatrix4(inv);positions.set([at.x,at.y,at.z],i*3);rgba[i*4+3]=Number.isFinite(p[1])?alpha:0;};
 const tri=(A,B,C)=>{put(A[0],A[1]);put(B[0],B[1]);put(C[0],C[1]);};
 function hide(){mesh.visible=false;prev=null;}
 function update(ground,enabled=true,low=true){
  if(!enabled){hide();return;}
  model.updateWorldMatrix(true,false);const m=model.matrixWorld.elements,now=performance.now();
  if(prev&&now-when<180&&Math.hypot(m[12]-prev[12],m[13]-prev[13],m[14]-prev[14])<.035&&Math.abs(m[0]-prev[0])+Math.abs(m[1]-prev[1])+Math.abs(m[5]-prev[5])+Math.abs(m[9]-prev[9])<.008)return;
  prev=Array.from(m);when=now;inv.copy(model.matrixWorld).invert();index=0;let contact=0;
  const sample=(x,z,ref)=>{const h=ground(x,-z,ref);return [x,Number.isFinite(h)?h+.003:ref,z];};
  for(const w of wheels){
   w.wheel.getWorldPosition(world);const x=world.x,y=world.y,z=world.z,g=ground(x,-z,y),col=w.wheel.matrixWorld.elements,axis=w.axis==='z'?8:0;
   let u=col[axis],v=col[axis+2],L=Math.hypot(u,v)||1;u/=L;v/=L;
   // Wheel bottoms on the exact physical grade; no dark patch hanging with
   // the chassis in a jump, on a lift, or when gear retracts.
   const gap=y-w.radius*Math.sqrt(Math.max(0,1-col[axis+1]**2))-g,fade=Number.isFinite(g)?1-clamp((gap-.012)/.10,0,1):0;
   contact=Math.max(contact,fade);const alpha=fade*(low?.66:.38),center=sample(x,z,y),rx=w.halfWidth*1.6+.045,rz=w.radius*.7+.06,edge=[];
   for(let i=0;i<N;i++){const h=i*Math.PI*2/N,dx=rx*Math.cos(h),dz=rz*Math.sin(h);edge.push(sample(x+u*dx-v*dz,z+v*dx+u*dz,y));}
   for(let i=0;i<N;i++)tri([center,alpha],[edge[i],0],[edge[(i+1)%N],0]);
  }
  if(body){
   // The former flat rectangular underbody shade now conforms to the same
   // receiver, independent of the pitched/rolled suspension transform.
   const X=[-1.12,-.8,0,.8,1.12].map(v=>v*body.width/2),Z=[-1.07,-.86,0,.86,1.07].map(v=>v*body.len/2),p=[];
   for(let i=0;i<5;i++){p[i]=[];for(let j=0;j<5;j++){a.set(body.axis==='x'?Z[j]:X[i],0,body.axis==='x'?X[i]:Z[j]).applyMatrix4(model.matrixWorld);p[i][j]=[sample(a.x,a.z,a.y+.5),(i===0||i===4||j===0||j===4)?0:contact*(body.opacity??(low?.57:.30))];}}
   for(let i=0;i<4;i++)for(let j=0;j<4;j++){tri(p[i][j],p[i+1][j+1],p[i+1][j]);tri(p[i][j],p[i][j+1],p[i+1][j+1]);}
  }
  geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;mesh.visible=contact>.001;
 }
 return{update,hide,dispose(){mesh.removeFromParent();geo.dispose();},mesh};
}
