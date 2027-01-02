// Historical order (1937–1956 era), not modern infrastructure or access coordinates.
// Positions are deliberately rounded fictional game service zones in ROC metres.
const rows=[
 ['general-motors','General Motors',-4100,4600],['driving-park','Driving Park',-3500,3300],
 ['lexington','Lexington',-3200,2600],['glenwood','Glenwood',-2950,2000],
 ['emerson','Emerson',-2800,1600],['edgerton-park','Edgerton Park',-2600,1100],
 ['lyell-avenue','Lyell Avenue',-2400,700],['west-main-street','West Main Street',-1900,100],
 ['city-hall','City Hall',-1400,200],['court-street','Court Street',-1000,200],
 ['meigs-goodman','Meigs-Goodman',-200,-600],['monroe-avenue','Monroe Avenue',200,-850],
 ['culver','Culver',1300,-1300],['colby','Colby',1700,-1600],['winton','Winton',2100,-2100],
 ['east-avenue','East Ave.',2600,-2300],['halfway','Halfway',2900,-2750],
 ['highland','Highland',3400,-3300],['ashbourne','Ashbourne',3900,-3650],
 ['elmwood','Elmwood',4500,-4150],['sunset','Sunset',5100,-4600],['rowlands','Rowlands',5900,-5100]
];
export const STATIONS=Object.freeze(rows.map(([id,name,x,y])=>Object.freeze({id:'roc-transit-'+id,name,point:Object.freeze([x,y])})));
export const DWELL=4.5, DOORS=1.4;
export function validStop(i){return Number.isInteger(i)&&i>=0&&i<STATIONS.length;}
export function closestStop(x,y){let index=0,best=Infinity;STATIONS.forEach((s,i)=>{const d=Math.hypot(x-s.point[0],y-s.point[1]);if(d<best){index=i;best=d;}});return index;}
export function legDuration(i,j){if(!validStop(i)||!validStop(j)||Math.abs(i-j)!==1)throw new RangeError('Adjacent stations required');const a=STATIONS[i].point,b=STATIONS[j].point;return Math.max(8,Math.min(18,Math.hypot(a[0]-b[0],a[1]-b[1])/55+5));}
export const smooth=t=>t*t*(3-2*t);
export class SubwayTrip {
 constructor(start){if(!validStop(start))throw new RangeError('Unknown station');this.station=start;this.destination=start;this.phase='platform';this.elapsed=0;this.direction=1;}
 get seated(){return this.phase!=='platform';}
 get arriving(){return this.phase==='opening'||this.phase==='dwell'||this.phase==='arrived';}
 get next(){return this.seated&&this.station!==this.destination?this.station+this.direction:this.station;}
 get doors(){switch(this.phase){case 'closing':return 1-smooth(Math.min(1,this.elapsed/DOORS));case 'moving':return 0;case 'opening':return smooth(Math.min(1,this.elapsed/DOORS));default:return 1;}}
 get progress(){return this.phase==='moving'?Math.min(1,this.elapsed/legDuration(this.station,this.next)):0;}
 board(target){if(this.seated||!validStop(target)||target===this.station)return false;this.destination=target;this.direction=Math.sign(target-this.station);this.phase='closing';this.elapsed=0;return true;}
 alight(){if(!this.seated||!['dwell','arrived'].includes(this.phase))return false;this.destination=this.station;this.phase='platform';this.elapsed=0;return true;}
 tick(dt){if(!Number.isFinite(dt)||dt<=0)return;while(dt>0){
  let limit;
  switch(this.phase){case 'closing':case 'opening':limit=DOORS;break;case 'moving':limit=legDuration(this.station,this.next);break;case 'dwell':limit=DWELL;break;default:return;}
  const step=Math.min(dt,Math.max(0,limit-this.elapsed));dt-=step;this.elapsed+=step;
  if(this.elapsed<limit-1e-8)return;
  this.elapsed=0;
  if(this.phase==='closing')this.phase='moving';
  else if(this.phase==='moving'){this.station=this.next;this.phase='opening';}
  else if(this.phase==='opening')this.phase=this.station===this.destination?'arrived':'dwell';
  else this.phase='closing';
 }}
}

// Original fictional pavilion and station walking coordinates, not surveyed
// infrastructure. Local +z points toward the public surface doorway.
export const STAIR=Object.freeze({x:4.75,half:.91,start:23.7,count:18,run:.36,rise:.18,base:.92,end:23.7+18*.36,entry:32.1});
export const DOOR_Z=Object.freeze([-6.45,6.45]);
const doorNear=z=>DOOR_Z.some(v=>Math.abs(z-v)<.43);
export function subwayWalkable(x,z,{aboard=false,open=true}={}){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 const platform=x>=1.86&&x<=6.20&&z>=-22.8&&z<=STAIR.start;
 const stair=Math.abs(x-STAIR.x)<=STAIR.half&&z>=STAIR.start-.15&&z<=STAIR.entry+.12;
 const door=open&&x>=.6&&x<=1.86&&doorNear(z);
 const vestibule=x>=-.9&&x<=.95&&Math.abs(z)>=5.65&&Math.abs(z)<=6.86;
 const aisle=Math.abs(x)<=.25&&Math.abs(z)<=6.86;
 return (aboard?vestibule||aisle||open&&(door||platform||stair):platform||stair||door||open&&(vestibule||aisle));
}
export function subwayFloor(x,z){
 if(z>=STAIR.start)return STAIR.base+Math.min(STAIR.count,Math.max(0,Math.floor((z-STAIR.start)/STAIR.run)+1))*STAIR.rise;
 if(x<=.95)return 1.315;
 if(x<1.86&&doorNear(z))return x<1.35?1.22:1.07;
 return STAIR.base;
}
// Axis-separated small movement prevents tunneling across walls/edge when
// frame time varies. Boarding and alighting require actual crossing.
export function subwayWalk(p,dx,dz,opts={}){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.075));let x=p.x,z=p.z;
 for(let i=0;i<n;i++){if(subwayWalkable(x+dx/n,z,opts))x+=dx/n;if(subwayWalkable(x,z+dz/n,opts))z+=dz/n;}
 return {x,z,y:subwayFloor(x,z)};
}
