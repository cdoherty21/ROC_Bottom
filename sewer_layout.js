// Original fictional game layout. Coordinates are local stage cells, not
// Rochester coordinates, utility plans, or inferred access points.
export const CELL=5.4;
const cells=[[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[3,2],[2,2],[2,1],[5,2],[6,2],[6,3],[6,4],[5,4],[4,4],[3,4],[3,3],[1,2],[0,2],[0,3]];
export const START=Object.freeze({x:0,z:0,yaw:Math.PI/2});
const id=(x,z)=>x+':'+z;
export function fictionalSewerLayout(){
 const occupied=new Set(cells.map(([x,z])=>id(x,z)));
 const tiles=cells.map(([x,z],index)=>{
   const neighbors={east:occupied.has(id(x+1,z)),west:occupied.has(id(x-1,z)),north:occupied.has(id(x,z-1)),south:occupied.has(id(x,z+1))};
   const n=Object.values(neighbors).filter(Boolean).length;
   const axis=n<=2&&!neighbors.north&&!neighbors.south?'x':n<=2&&!neighbors.east&&!neighbors.west?'z':null;
   return {id:id(x,z),x:x*CELL,z:z*CELL,neighbors,axis,index};
 });
 const walls=[];
 for(const tile of tiles)for(const [side,[dx,dz]] of Object.entries({east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]})){
   if(tile.neighbors[side])continue;
   walls.push({tile:tile.id,side,x:tile.x+dx*CELL/2,z:tile.z+dz*CELL/2,width:dx?.22:CELL+.22,depth:dz?.22:CELL+.22});
 }
 const pipes=tiles.filter(t=>t.axis&&t.index%3===0).map(t=>({tile:t.id,x:t.x+(t.axis==='z'?1.92:0),z:t.z+(t.axis==='x'?1.92:0),axis:t.axis}));
 return {name:'Brickworks Galleries',fictional:true,tiles,walls,pipes,start:START};
}
export function inFictionalSewer(layout,x,z){
 return layout.tiles.some(p=>Math.abs(x-p.x)<CELL/2+.001&&Math.abs(z-p.z)<CELL/2+.001);
}
// Isolated virtual stage physics. The exterior map world is paused unchanged.
export function createSewerPhysics(R,layout=fictionalSewerLayout()){
 const world=new R.World({x:0,y:-9.81,z:0});world.timestep=1/60;
 const controller=world.createCharacterController(.022);controller.setSlideEnabled(true);controller.setUp({x:0,y:1,z:0});controller.enableAutostep(.372,.25,false);controller.setMaxSlopeClimbAngle(Math.PI/4);controller.enableSnapToGround(.35);
 for(const tile of layout.tiles)world.createCollider(R.ColliderDesc.cuboid(CELL/2,.14,CELL/2).setTranslation(tile.x,-.14,tile.z));
 for(const wall of layout.walls)world.createCollider(R.ColliderDesc.cuboid(wall.width/2,2.3,wall.depth/2).setTranslation(wall.x,2.3,wall.z));
 for(const p of layout.pipes)world.createCollider(R.ColliderDesc.cuboid(p.axis==='x'?CELL/2-.125:.14,.14,p.axis==='z'?CELL/2-.125:.14).setTranslation(p.x,1.23,p.z));
 const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(layout.start.x,.922,layout.start.z));
 const capsule=world.createCollider(R.ColliderDesc.capsule(.55,.35),body);world.step();
 return {world,body,step(dx,dz){controller.computeColliderMovement(capsule,{x:dx,y:-.022,z:dz});const d=controller.computedMovement(),p=body.translation(),next={x:p.x+d.x,y:p.y+d.y,z:p.z+d.z};
   if(inFictionalSewer(layout,next.x,next.z))body.setNextKinematicTranslation(next);
   world.step();const q=body.translation();return {position:q,walked:Math.hypot(q.x-p.x,q.z-p.z)};
 },dispose(){world.free();}};
}
