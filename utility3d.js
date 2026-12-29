import * as THREE from '/vendor/three.module.min.js';
import {decorativeSpans,decorativeCablePoint} from './utility_visual_core.mjs';
// A shared, batched exterior silhouette. No physical utility graph, network
// simulation or access points. Rebuild only on streamed chunk changes.
export class UtilityStreetscape {
 constructor(scene,{low=false}={}){this.scene=scene;this.low=low;this.group=new THREE.Group();this.group.name='Estimated decorative overhead cables';scene.add(this.group);this.material=new THREE.MeshStandardMaterial({color:0x292829,roughness:.74,metalness:.1});this.geo=new THREE.CylinderGeometry(1,1,1,5);this.lineMaterial=new THREE.LineBasicMaterial({color:0x292829,depthWrite:false});this.spanCount=0;this.poleCount=0;this.signature='';}
 sync(chunks,clear){
   const poles=[];for(const c of chunks.values())for(const p of c.group?.userData?.surveyObjects||[])if(p.k==='power_pole')poles.push(p);
   const signature=poles.map(p=>p.id||p.src+':'+p.x+','+p.y).sort().join('|')+';'+[...chunks.entries()].filter(([k,c])=>c.group).map(([k])=>k).sort().join('|');
   if(signature===this.signature)return;this.signature=signature;
   while(this.group.children.length){const child=this.group.children[0];child.removeFromParent();if(child.isLineSegments)child.geometry.dispose();else child.dispose?.();}
   const spans=decorativeSpans(poles,{clear,maxSpans:this.low?150:400});this.spanCount=spans.length;this.poleCount=poles.length;
   const segments=this.low?7:12,lanes=this.low?[0]:[-.055,.055];
   if(!spans.length)return;
   const mesh=new THREE.InstancedMesh(this.geo,this.material,spans.length*segments*lanes.length);const a=new THREE.Vector3(),b=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),m=new THREE.Object3D(),line=[];let i=0;
   for(const span of spans)for(const lane of lanes)for(let j=0;j<segments;j++){
     const p=decorativeCablePoint(span,j/segments,lane),q=decorativeCablePoint(span,(j+1)/segments,lane);
     a.set(p.x,p.z,-p.y);b.set(q.x,q.z,-q.y);dir.subVectors(b,a);line.push(a.x,a.y,a.z,b.x,b.y,b.z);
     m.position.copy(a).addScaledVector(dir,.5);m.quaternion.setFromUnitVectors(up,dir.clone().normalize());m.scale.set(this.low?.019:.015,dir.length()+.006,this.low?.019:.015);m.updateMatrix();mesh.setMatrixAt(i++,m.matrix);
   }
   mesh.name='Estimated cable silhouette · visible streetscape only';mesh.userData.evidence='Decorative inferred silhouette, no verified utility-route data';mesh.receiveShadow=true;mesh.castShadow=false;mesh.computeBoundingSphere();this.group.add(mesh);
   // The actual close-range cable remains 3D. A one-pixel line silhouette
   // prevents thin segments intermittently disappearing in aliased WebGL views.
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(line,3));g.computeBoundingSphere();
   const silhouette=new THREE.LineSegments(g,this.lineMaterial);silhouette.name='Decorative cable subpixel visual continuity';silhouette.renderOrder=1;this.group.add(silhouette);
 }
 stats(){return {visiblePoles:this.poleCount,decorativeSpans:this.spanCount,evidence:'Estimated visual spans only; no network or verified wiring topology'};}
}
