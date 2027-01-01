// Fictional authored mission sets. Local metric coordinates; +X right, +Z inward,
// Y is elevation. No actual home/business floor plan is copied or implied.
const box=(x,z,w,d,y,h,type,id)=>({x,z,w,d,y,h,type,...(id?{id}:{})});
const floor=(x,z,w,d,y,kind,ceilingHeight,ceiling=true)=>({x,z,w,d,y,kind,ceilingHeight,ceiling});
const outer=(w,d,h,y=0)=>[box(w/2,0,w,.20,y,h,'wall'),box(w/2,d,w,.20,y,h,'wall'),box(0,d/2,.20,d,y,h,'wall'),box(w,d/2,.20,d,y,h,'wall')];
const opening=(x0,x1,z,lo,hi,y,h)=>[box((x0+lo)/2,z,lo-x0,.18,y,h,'wall'),box((hi+x1)/2,z,x1-hi,.18,y,h,'wall')];
const at=(x,z,y=0,actor=null,item=null)=>({x,z,y,...(actor?{actor}:{}),...(item?{item}:{})});
const item=(x,z,y,id)=>({x,z,y,id});
const scene=(id,label,theme,width,depth,height,entry,floors,walls,obstacles,targets,stairs=[],wake=null)=>Object.freeze({id,label,theme,width,depth,floorHeight:0,height,entry,floors,walls,obstacles,targets,stairs,...(wake?{wake}:{})});
export const STORY_INTERIORS=Object.freeze({
 greg:scene('greg','Greg’s Plow Palace · workshop','warehouse',36,27,6,{x:18,z:1.4,y:0},
 [floor(18,13.5,36,27,0,'concrete',6)],outer(36,27,6),
 [box(3.3,4,4.6,1.2,0,2.1,'greg_workbench'),box(2,11,1.3,8,0,3.5,'rack'),box(2,21,1.3,8,0,3.5,'rack'),box(34,13,1.4,8,0,3.5,'rack'),box(34,22,1.4,6,0,3.5,'rack'),
 box(8,23,7,1.3,0,2.1,'greg_workbench'),box(14,24,2,1.2,0,1,'cabinet'),box(29,24,6,1.3,0,2.1,'greg_workbench'),
 box(7,13,2.8,3.0,0,1.6,'greg_hydraulic'),box(28,13,2.8,3.0,0,1.6,'greg_hydraulic'),
 box(11,7,2.2,1.2,0,1.25,'greg_tool_cart'),box(25,7,2.2,1.2,0,1.25,'greg_tool_cart'),box(12,14,2.3,1.5,0,.95,'greg_spare_blade'),box(24,14,2.3,1.5,0,.95,'greg_spare_blade'),
 box(9,18,2.4,1.2,0,1.1,'greg_tire_rack'),box(28,18,2.4,1.2,0,1.1,'greg_tire_rack'),box(11,20,1.5,1.5,0,1,'pallet'),box(22.7,23,1.4,1.1,0,1,'crate'),
 box(31,4,3,1.2,0,1.1,'desk'),box(31,5.5,.8,.8,0,.9,'chair'),box(4,24.7,1.9,1,0,1.25,'greg_salt_pallet')],{}),
 home:scene('home','Fairport home · fictional set','home',9,18,2.7,{x:4.5,z:1.25,y:0},
 [floor(4.5,3,9,6,0,'wood',2.7),floor(4.5,9,9,6,0,'tile',2.7),floor(4.5,15,9,6,0,'wood',2.7)],
 [...outer(9,18,2.7),...opening(0,9,6,3.55,5.45,0,2.7),...opening(0,9,12,3.55,5.45,0,2.7)],
 [box(1.1,3.3,1.25,2.8,0,.92,'sofa'),box(2.65,3.4,.75,1.20,0,.52,'coffeetable'),box(7.90,2.25,1.55,.55,0,.62,'tvstand'),box(1.0,10.5,1.7,.75,0,.90,'cabinet'),box(2.65,11.35,1.25,.7,0,.9,'kitchenrange'),box(1.15,7.2,.85,.78,0,1.83,'fridge'),box(7.2,9.4,1.65,1.1,0,.80,'diningtable'),box(7.2,10.6,.52,.52,0,.92,'chair'),box(8.1,9.4,.52,.52,0,.92,'chair'),box(6.3,9.4,.52,.52,0,.92,'chair'),box(8.35,5.15,.55,.55,0,.85,'planter'),box(2.15,15.3,1.72,2.28,0,.82,'bed'),box(.71,16.25,.62,.64,0,.62,'nightstand'),box(7.65,16.62,1.4,.56,0,.9,'dresser'),box(7.8,13.65,1.2,.55,0,1.85,'cabinet')],
 {'1:0':at(4.5,3.0,0,{x:6.2,z:3.6,y:0}),'1:1':at(4.5,8.5,0,{x:5.6,z:7.6,y:0})},[],{spawn:{x:3.75,z:15.35,y:0,yaw:Math.PI,first:false},sleep:{x:2.15,y:.74,z:14.35},edge:{x:3.02,y:.18,z:15.1},camera:{x:5.4,y:1.85,z:16.65}}),
 depot:scene('depot','RSF · equipment staging hall','warehouse',18,24,4.6,{x:9,z:1.35,y:0},
 [floor(9,12,18,24,0,'concrete',4.6)],outer(18,24,4.6),
 [box(3.0,4,3.7,1,0,1.1,'counter'),box(2,10,1.3,5,0,3.2,'shelf'),box(16,11,1.4,6,0,3.2,'shelf'),box(2,18,1.3,5,0,3.2,'shelf'),box(16,19,1.4,5,0,3.2,'shelf'),box(6,10,1.4,1.25,0,1.25,'equipment','freight-a'),box(12,16,1.5,1.3,0,1.45,'equipment','freight-b'),box(5,20,1.3,1.2,0,.45,'pallet'),box(13,22,1.5,1.2,0,.85,'crate')],
 {'1:4':at(6.1,4.0,0,{x:7.5,z:4.6,y:0}),'1:6:0':at(7.5,10,0,{x:9.2,z:10,y:0},item(6,10,0,'freight-a')),'1:6:1':at(10.35,16,0,{x:8.75,z:16,y:0},item(12,16,0,'freight-b'))}),
 freight:scene('freight','Greece · receiving bay','warehouse',14,15,4.2,{x:7,z:1.35,y:0},[floor(7,7.5,14,15,0,'concrete',4.2)],outer(14,15,4.2),
 [box(1.6,6,1.2,4,0,2.8,'shelf'),box(12.2,6,1.25,4,0,2.8,'shelf'),box(4.4,7,1.2,1.0,0,1.15,'equipment','unload-a'),box(9.7,10.7,1.35,1.1,0,1.25,'equipment','unload-b'),box(3.2,12.5,2.2,.9,0,.95,'counter'),box(12,12.5,1.3,1.1,0,.55,'pallet')],
 {'1:8:0':at(6,7,0,{x:7.5,z:7.8,y:0},item(4.4,7,0,'unload-a')),'1:8:1':at(8.1,10.7,0,{x:6.9,z:9.6,y:0},item(9.7,10.7,0,'unload-b')),'1:9':at(5.7,12,0,{x:7.3,z:12.6,y:0})}),
 pittsford:scene('pittsford','Pittsford · fictional cleanout','cleanout',10,13,2.75,{x:5,z:1.35,y:0},[floor(5,3.5,10,7,0,'wood',2.75),floor(5,10,10,6,0,'tile',2.75)], [...outer(10,13,2.75),...opening(0,10,7,3.75,6.25,0,2.75)],
 [box(2,3.25,1.6,1.6,0,.76,'hot_tub','junk-a'),box(8.25,3,.95,.4,0,.62,'radiator','junk-b'),box(1.15,9.65,1.1,1.1,0,1.15,'boxpile','junk-c'),box(8.25,10.3,.95,.7,0,.88,'washedmachine','junk-d'),box(8.2,5.5,1.7,.68,0,.9,'cabinet'),box(1.4,12,1.6,.7,0,1.1,'shelf')],
 {'2:5:0':at(3.7,3.25,0,{x:5.6,z:3.25,y:0},item(2,3.25,0,'junk-a')),'2:5:1':at(6.7,3,0,{x:5.3,z:4.1,y:0},item(8.25,3,0,'junk-b')),'2:9:0':at(2.8,9.65,0,{x:4.4,z:10.5,y:0},item(1.15,9.65,0,'junk-c')),'2:9:1':at(6.65,10.3,0,{x:5.2,z:11.3,y:0},item(8.25,10.3,0,'junk-d'))}),
 estate:scene('estate','Irondequoit · fictional home and basement','estate',10,22,2.7,{x:4,z:1.2,y:0},
 [floor(4,3.5,8,7,0,'wood',2.7),floor(5,17.2,10,9.6,-2.6,'concrete',2.7)],
 [box(4,0,8,.2,0,2.7,'wall'),box(0,3.5,.2,7,0,2.7,'wall'),box(8,3.5,.2,7,0,2.7,'wall'),...opening(0,8,7,2.7,5.3,0,2.7),box(2.55,9.7,.25,5.4,-2.6,5.3,'wall'),box(5.45,9.7,.25,5.4,-2.6,5.3,'wall'),...opening(0,10,12.4,2.7,5.3,-2.6,2.7),box(0,17.2,.2,9.6,-2.6,2.7,'wall'),box(10,17.2,.2,9.6,-2.6,2.7,'wall'),box(5,22,10,.2,-2.6,2.7,'wall')],
 [box(1.25,3.4,1.2,2.3,0,.9,'sofa'),box(6.65,4.5,1.1,.7,0,.82,'cabinet'),box(1.55,15,1.05,1.1,-2.6,.8,'boxpile','estate-a'),box(8.4,15.4,1.1,.8,-2.6,.65,'radiator','estate-b'),box(2,20,1.2,1.05,-2.6,.9,'crate','estate-c'),box(8.6,19.6,1,.7,-2.6,1.05,'workbench'),box(8.7,21,1.5,.65,-2.6,1.8,'shelf'),box(5.7,21,1.2,.8,-2.6,.68,'crate','discovery')],
 {'3:3:0':at(3.25,15,-2.6,{x:4.7,z:15.5,y:-2.6},item(1.55,15,-2.6,'estate-a')),'3:3:1':at(6.75,15.4,-2.6,{x:5.1,z:15.4,y:-2.6},item(8.4,15.4,-2.6,'estate-b')),'3:3:2':at(3.7,20,-2.6,{x:5.2,z:19.2,y:-2.6},item(2,20,-2.6,'estate-c')),'3:4':at(5.7,19.3,-2.6,{x:7,z:18.5,y:-2.6},item(5.7,21,-2.6,'discovery'))},
 Array.from({length:15},(_,i)=>box(4,7+(i+.5)*.36,2.6,.36,-2.6,2.6-(i+1)*2.6/15,'stair'))),
 casino:scene('casino','Genesee Crown · fictional casino','casino',18,22,3.8,{x:9,z:1.35,y:0},[floor(9,11,18,22,0,'carpet',3.8)],outer(18,22,3.8),
 [box(2,4.6,2.9,1.15,0,1.12,'counter'),box(2.3,9,1.9,4.2,0,1.6,'slotbank'),box(15.7,10,2,4.2,0,1.6,'slotbank'),box(2.6,16,3.4,1.85,0,1.2,'casino_table'),box(15.2,16,3.5,1.85,0,1.2,'casino_table'),box(10.7,16.3,2.8,1.5,0,1.05,'casino_table','final-table'),box(14.8,3.5,4.2,1.2,0,1.1,'bar'),box(4,20.5,3.2,1.1,0,.95,'booth'),box(14.5,20.8,2.8,1.1,0,.95,'booth'),box(3,1.2,.7,.7,0,.8,'planter'),box(15,1.2,.7,.7,0,.8,'planter')],
 {'5:3':at(5.7,4.9,0,{x:7.2,z:5.3,y:0}),'5:4':at(10.7,14.75,0,{x:8.6,z:14.8,y:0},item(10.7,16.3,0,'final-table')),'5:5':at(9,4.1,0,{x:10.6,z:4.8,y:0})})
});
export const HOME_WAKE_DURATION=3.3;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
// Original cinematic blocking: the persisted gameplay capsule stays on the safe
// bedside floor while the visible avatar rests on the mattress, then gets up.
// The clip does not advance a mission objective or create new interactions.
export function homeWakePose(layout,time){
 const w=layout.wake;if(!w)return null;
 const t=Math.max(0,Math.min(HOME_WAKE_DURATION,Number(time)||0));
 if(t<.85)return {...w.sleep,pitch:Math.PI/2,yaw:0,seat:0};
 if(t<2.05){const q=ease((t-.85)/1.2);return{x:mix(w.sleep.x,w.edge.x,q),y:mix(w.sleep.y,w.edge.y,q),z:mix(w.sleep.z,w.edge.z,q),pitch:(1-q)*Math.PI/2,yaw:0,seat:q*.84};}
 const q=ease((t-2.05)/(HOME_WAKE_DURATION-2.05));return{x:mix(w.edge.x,w.spawn.x,q),y:mix(w.edge.y,w.spawn.y,q),z:mix(w.edge.z,w.spawn.z,q),pitch:0,yaw:0,seat:(1-q)*.84};
}
const plans=Object.freeze({1:{0:'home',1:'home',4:'depot',6:'depot',8:'freight',9:'freight'},2:{5:'pittsford',9:'pittsford'},3:{3:'estate',4:'estate'},5:{3:'casino',4:'casino',5:'casino'}});
export function interiorPlan(mission,step,work=0){
 const id=plans[mission]?.[step],layout=STORY_INTERIORS[id];if(!layout)return null;
 const key=mission+':'+step,t=layout.targets[key+':'+work]||layout.targets[key];
 return t?{id,layout,target:t}:null;
}
const finite=n=>Number.isFinite(n);
const inside=(r,x,z,eps=.001)=>Math.abs(x-r.x)<=r.w/2+eps&&Math.abs(z-r.z)<=r.d/2+eps;
export function interiorFloor(layout,x,z){
 // This is called by both the collision sweep and grounded shoe probes.
 // Avoid rebuilding a temporary surface array for each probe.
 let best=-Infinity;for(const r of layout.floors)if(inside(r,x,z))best=Math.max(best,r.y);
 for(const r of layout.stairs)if(inside(r,x,z))best=Math.max(best,r.y+r.h);
 return best===-Infinity?null:best;
}
// Render-only measured movement and bounded body yaw. The actual capsule,
// saved position and camera-facing movement direction are unchanged.
export function interiorMotionFrame(before,after,dt,renderHeading,paused=false){
 const d=paused?0:Math.max(0,Math.min(.1,dt||0)),heading=Number.isFinite(renderHeading)?renderHeading:after.heading;
 const travelled=d>0?Math.hypot(after.x-before.x,after.z-before.z):0;
 const delta=Math.atan2(Math.sin(after.heading-heading),Math.cos(after.heading-heading));
 const turn=d>0?Math.max(-8*d,Math.min(8*d,delta)):0;
 return {travelled,speed:d>0?travelled/d:0,heading:Math.atan2(Math.sin(heading+turn),Math.cos(heading+turn)),turnRate:d>0?turn/d:0,dt:d};
}
const circleBox=(r,x,z,radius)=>{const dx=Math.max(Math.abs(x-r.x)-r.w/2,0),dz=Math.max(Math.abs(z-r.z)-r.d/2,0);return dx*dx+dz*dz<radius*radius;};
export function interiorBlocked(layout,x,z,y,{radius=.35,height=1.8,hidden=[]}={}){
 if(![x,z,y].every(finite))return true;
 const omit=hidden instanceof Set?hidden:new Set(hidden);
 return [...layout.walls,...layout.obstacles].some(r=>!omit.has(r.id)&&r.y+r.h>y+.035&&r.y<y+height&&circleBox(r,x,z,radius));
}
export function interiorCanStand(layout,x,z,y,opts={}){
 const g=interiorFloor(layout,x,z);return g!==null&&Math.abs(y-g)<.04&&!interiorBlocked(layout,x,z,g,opts);
}
// Swept capsule footprint with slide along walls; up to 0.35m step, no falling
// through floors or hopping between levels. Small fixed substeps prevent tunneling.
export function moveInterior(layout,p,dx,dz,opts={}){
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.075)),u=dx/steps,v=dz/steps;let x=p.x,z=p.z,y=p.y,contacts=0;
 const tryMove=(a,b)=>{const g=interiorFloor(layout,a,b);if(g===null||Math.abs(g-y)>.35||interiorBlocked(layout,a,b,g,opts)){contacts++;return false;}x=a;z=b;y=g;return true;};
 for(let i=0;i<steps;i++){if(Math.abs(u)>1e-8)tryMove(x+u,z);if(Math.abs(v)>1e-8)tryMove(x,z+v);}
 return{x,z,y,contacts};
}
export function interiorNear(layout,p,target,radius=2.1){return !!target&&Math.hypot(p.x-target.x,p.z-target.z)<=radius&&Math.abs(p.y-target.y)<.38;}
export function safeInteriorSave(raw,layout,opts={}){
 if(!raw||raw.v!==1||raw.id!==layout.id||![raw.x,raw.z,raw.y,raw.yaw].every(finite)||!interiorCanStand(layout,raw.x,raw.z,raw.y,opts))return null;
 return {x:raw.x,z:raw.z,y:raw.y,yaw:raw.yaw,first:raw.first===true};
}
