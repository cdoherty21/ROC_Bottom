import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {decorativeSpans,decorativeCablePoint,decorativeStrands} from './utility_visual_core.js?v=5abae64f22';
import {regionalPoleMeshes} from './survey_objects3d.js?v=5abae64f22';
// A shared, batched exterior silhouette. No physical utility graph, network
// simulation or access points. Rebuild only on streamed chunk changes.
export class UtilityStreetscape {
 constructor(scene,{low=false}={}){this.scene=scene;this.low=low;this.group=new THREE.Group();this.group.name='Estimated decorative overhead cables';scene.add(this.group);this.material=new THREE.MeshStandardMaterial({color:0x292829,roughness:.74,metalness:.1});this.geo=new THREE.CylinderGeometry(1,1,1,5);this.lineMaterial=new THREE.LineBasicMaterial({color:0x292829,depthWrite:false});this.spanCount=0;this.strandCount=0;this.poleCount=0;this.pairedPoles=0;this.facadeMotifs=0;this.regionalPoles=0;this.regionalPoleDraws=0;this.signature='';}
 sync(chunks,clear){
   const poles=[],facade=[];
   for(const c of chunks.values()){
     for(const p of c.group?.userData?.surveyObjects||[])if(p.k==='power_pole')poles.push(p);
     const art=c.group?.userData?.facadeCable;
     if(art?.length)facade.push(...art);
   }
   const signature=poles.map(p=>p.id||p.src+':'+p.x+','+p.y).sort().join('|')+';'+[...chunks.entries()].filter(([k,c])=>c.group).map(([k])=>k).sort().join('|');
   if(signature===this.signature)return;this.signature=signature;
   while(this.group.children.length){const child=this.group.children[0];child.removeFromParent();if(child.isLineSegments)child.geometry.dispose();else child.dispose?.();}
   const regional=[...new Map(poles.filter(p=>p.regionalPole).map(p=>[p.id,p])).values()];
   const regionalMeshes=regionalPoleMeshes(regional);this.regionalPoles=regional.length;this.regionalPoleDraws=regionalMeshes.length;
   for(const mesh of regionalMeshes)this.group.add(mesh);
   const spans=decorativeSpans(poles,{clear,maxSpans:this.low?150:400});this.spanCount=spans.length;this.poleCount=new Set(poles.map(p=>p.id||p.src+':'+p.x+','+p.y)).size;this.pairedPoles=new Set(spans.flatMap(s=>[s.a.id||s.a.x+':'+s.a.y,s.b.id||s.b.x+':'+s.b.y])).size;
   // Two height-separated silhouettes in Low; three in higher quality. Same two draws.
   // Endpoint and curve clearance are checked per artistic strand.
   const strands=spans.flatMap(span=>decorativeStrands(span,{low:this.low,clear}).map(style=>({span,style}))).sort((a,b)=>a.style.tier-b.style.tier).slice(0,this.low?150:800);this.strandCount=strands.length;this.facadeMotifs=facade.length/30;
   const segments=this.low?7:12;
   if(!strands.length&&!facade.length)return;
   const mesh=strands.length?new THREE.InstancedMesh(this.geo,this.material,strands.length*segments):null;const a=new THREE.Vector3(),b=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3(),m=new THREE.Object3D(),line=[];let i=0;
   for(const {span,style} of strands)for(let j=0;j<segments;j++){
     const p=decorativeCablePoint(span,j/segments,style),q=decorativeCablePoint(span,(j+1)/segments,style);
     a.set(p.x,p.z,-p.y);b.set(q.x,q.z,-q.y);dir.subVectors(b,a);line.push(a.x,a.y,a.z,b.x,b.y,b.z);
     m.position.copy(a).addScaledVector(dir,.5);m.quaternion.setFromUnitVectors(up,dir.clone().normalize());m.scale.set(style.radius,dir.length()+.006,style.radius);m.updateMatrix();mesh.setMatrixAt(i++,m.matrix);
   }
   if(mesh){mesh.name='Estimated cable silhouette · visible streetscape only';mesh.userData.evidence='Decorative inferred silhouette, no verified utility-route data';mesh.receiveShadow=true;mesh.castShadow=false;mesh.computeBoundingSphere();this.group.add(mesh);}
   // The actual close-range cable remains 3D. A one-pixel line silhouette
   // prevents thin segments intermittently disappearing in aliased WebGL views.
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...line,...facade],3));g.computeBoundingSphere();
   const silhouette=new THREE.LineSegments(g,this.lineMaterial);silhouette.name='Decorative cable subpixel visual continuity';silhouette.userData={overheadVertices:line.length/3,facadeMotifs:this.facadeMotifs,evidence:'Non-network cosmetic silhouettes only'};silhouette.renderOrder=1;this.group.add(silhouette);
 }
 stats(){return {visiblePoles:this.poleCount,pairedPoles:this.pairedPoles,unpairedPoles:this.poleCount-this.pairedPoles,decorativeSpans:this.spanCount,decorativeStrands:this.strandCount,facadeLocalMotifs:this.facadeMotifs,regionalPoles:this.regionalPoles,regionalPoleDraws:this.regionalPoleDraws,evidence:'Estimated multi-tier visual spans only; no network or verified wiring topology'};}
}
