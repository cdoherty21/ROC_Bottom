// Entirely fictional emergency service state. No real telephone/network or station assignment.
export const EMERGENCY_ROLES=Object.freeze(['fire','police-assist']);
export class EmergencyCalls {
  constructor(){this.pending=null;this.active=null;this.cooldown=0;this.id=0;this.auto=100;}
  call(role,at){
    if(!EMERGENCY_ROLES.includes(role)||!Number.isFinite(at?.x)||!Number.isFinite(at?.y))return false;
    if(this.pending||this.active||this.cooldown>0)return false;
    this.pending={role,x:at.x,y:at.y,id:++this.id,wait:0};return true;
  }
  start(unit,point){
    if(!this.pending||!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return false;
    this.active={...this.pending,unit:unit.id,x:point.x,y:point.y,remaining:9,state:'responding',age:0};this.pending=null;return true;
  }
  tick(dt,units,at,allowAuto){
    dt=Math.min(.2,Math.max(0,dt));this.cooldown=Math.max(0,this.cooldown-dt);
    if(this.pending){this.pending.wait+=dt;if(this.pending.wait>75){this.pending=null;this.cooldown=12;}}
    if(this.active){
      const a=this.active,u=units.find(c=>c.id===a.unit);a.age+=dt;
      if(u?.serviceDwell>0){a.state='on scene';a.remaining=Math.max(0,a.remaining-dt);}
      if(a.remaining<=0||a.age>100||(!u&&a.role!=='fire')){this.active=null;this.cooldown=20;}
    }
    if(allowAuto&&!this.pending&&!this.active&&!this.cooldown){
      this.auto-=dt;if(this.auto<=0){this.call('fire',at);this.auto=150;}
    }
  }
  status(){return this.active?{...this.active}:this.pending?{...this.pending,state:'call queued'}:null;}
}
// Stylized game-only overlap field. The existing nonlethal recovery animation
// handles reactions; nothing here models actual fire hose operation.
export function sprayContacts(car,people,blocked=()=>false){
  const dx=Math.cos(car.heading),dy=Math.sin(car.heading);
  return people.filter(p=>!p.serviceRole&&!['down','getup','service'].includes(p.state)&&!['child','schoolchild','student'].includes(p.persona))
    .filter(p=>{const x=p.x-car.x,y=p.y-car.y,f=x*dx+y*dy,s=Math.abs(x*dy-y*dx);return f>3&&f<9&&s<1.4&&!blocked(p.x,p.y);}).slice(0,2);
}
