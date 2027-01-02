import {createStoryInteriorArt} from './story_interior_art.mjs';
import {RSF,DEPOT_LAYOUT,toDepotWorld,depotFloor,depotBlocked,depotTarget,completedDepotItems}from './rsf_physical_core.mjs';
export function mountPhysicalDepot(T,scene,ready,story){
 let root=null,art=null,hidden=new Set();const [x,y]=toDepotWorld(0,0);
 function build(){
   root=new T.Group();root.name='Fictional RSF public equipment staging';root.position.set(x,RSF.floor,-y);root.rotation.y=RSF.angle;
   art=createStoryInteriorArt(T,{...DEPOT_LAYOUT,entry:null});art.scale.z=-1;
   let lights=0;for(const l of [...art.children])if(l.isHemisphereLight||l.isPointLight&&++lights>2)art.remove(l);
   root.add(art);scene.add(root);
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([7.85,-.18,2.3,10.15,-.18,2.3,10.15,0,0,7.85,0,0],3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
   root.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0x888785,roughness:.94,side:T.DoubleSide})));
 }
 return{ready,height(x,y,z){return depotFloor(x,y,z,ready());},hit(x,y,z){return ready()?depotBlocked(x,y,z,hidden):null;},
 target:(plan,ctx)=>depotTarget(plan,ctx,ready()),tick(me){const near=Math.hypot(me.x-x,me.y-y)<150;if(near&&ready()&&!root)build();if(!root)return;root.visible=near&&ready();
   if(root.visible){hidden=completedDepotItems(story());for(const [id,o]of art.userData.missionItems||[])o.visible=!hidden.has(id);}
 }};
}
