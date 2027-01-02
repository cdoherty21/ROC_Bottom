// Pure campaign state machine. Shared source for browser/possible future native renderer.
import {CAMPAIGN,STORY_SITES} from './story_campaign.js?v=5abae64f22';
export const STORY_KEY='roc.story.v1';
const fresh=()=>({v:1,index:0,step:0,work:0,active:false,failed:null,elapsed:0,startedDrive:false,vehicle:null,vehicleToken:null,fightHits:0,earned:0,choices:[]});
const n=(x,max)=>Number.isFinite(x)?Math.max(0,Math.min(max,Math.floor(x))):0;
export function readStory(text,missions=CAMPAIGN){
  const out=fresh();let s;try{s=JSON.parse(text)}catch{return out;}
  if(!s||s.v!==1)return out;
  out.index=n(s.index,missions.length);const mission=missions[out.index];
  out.earned=missions.slice(0,out.index).reduce((sum,m)=>sum+(m.reward||0),0);
  out.choices=Array.isArray(s.choices)?s.choices.filter(c=>Number.isInteger(c?.id)&&c.id>=1&&c.id<=out.index+1&&Number.isInteger(c.step)&&c.step>=0&&c.step<20&&[0,1].includes(c.choice)).slice(0,100):[];
  if(s.voiceProgress&&[s.voiceProgress.wake,s.voiceProgress.drive].some(Number.isInteger))out.voiceProgress={wake:n(s.voiceProgress.wake,4),drive:n(s.voiceProgress.drive,4)};
  if(!mission)return out;
  out.active=s.active===true;out.step=out.active?n(s.step,mission.steps.length-1):0;
  const stage=mission.steps[out.step];
  out.work=stage.type==='work'?n(s.work,stage.count-1):stage.type==='fight'?n(s.work,stage.count):0;
  out.fightHits=stage.type==='fight'&&out.work<stage.count?n(s.fightHits,1):0;
  out.elapsed=stage.type==='drive'&&Number.isFinite(s.elapsed)?Math.max(0,Math.min(3600,s.elapsed)):0;
  out.startedDrive=stage.type==='drive'&&s.startedDrive===true;
  out.vehicle=['pickup','sedan','van','plow','hatch','suv'].includes(s.vehicle)?s.vehicle:null;
  out.vehicleToken=typeof s.vehicleToken==='string'&&mission.steps.some(q=>q.type==='vehicle'&&q.token===s.vehicleToken&&q.kind===out.vehicle)?s.vehicleToken:null;
  out.failed=out.active&&['deadline','vehicle damage'].includes(s.failed)?s.failed:null;return out;
}
export const stageTarget=(stage,work=0,sites=STORY_SITES)=>{
  const site=sites[stage.site];if(!site)return null;
  const [x,y]=stage.type==='drive'?site.road:site.walk;
  if(stage.type!=='work')return {x,y,site};
  // Separate item spots along a mapped sidewalk, centred around the work site.
  const offset=[0,-2.4,2.4,-4.8,4.8][work%5];
  return {x:x+Math.cos(site.heading)*offset,y:y+Math.sin(site.heading)*offset,site};
};
export function canReach(ctx,target,radius=3.6){
  return !!target&&ctx.ready===true&&Number.isFinite(ctx.x)&&Number.isFinite(ctx.y)&&Math.hypot(ctx.x-target.x,ctx.y-target.y)<=radius&&(!Number.isFinite(ctx.z)||!Number.isFinite(target.z)||Math.abs(ctx.z-target.z)<2.3);
}
// Authored opt-in. Transit is never inferred from distance alone.
export function storyTransitOffer(story,ctx,target,{pendingCues=false,blocked=false}={}) {
 const q=story?.stage,s=story?.state;
 if(!story?.mission?.canonical||q?.type!=='drive'||q.transit!==true||q.limit||q.minHealth||s?.failed||!ctx?.ready||!ctx.driving||ctx.busy||blocked||pendingCues||!target?.site?.road||target.inside||target.interiorEntrance)return null;
 if(!s.active||(s.vehicle&&ctx.kind!==s.vehicle)||(s.vehicleToken&&ctx.vehicleToken!==s.vehicleToken)||!(ctx.health>0))return null;
 const distance=Math.hypot(ctx.x-target.x,ctx.y-target.y);
 if(!Number.isFinite(distance)||distance<1000)return null;
 return {x:target.x,y:target.y,heading:target.site.heading,name:target.site.label,site:q.site,mission:story.mission.id,step:s.step,distance};
}
export class Story {
  constructor(store,missions=CAMPAIGN,{key=STORY_KEY,sites=STORY_SITES}={}){this.store=store;this.missions=missions;this.key=key;this.sites=sites;let raw;try{raw=store?.getItem(key)}catch{}this.state=readStory(raw,missions);}
  get mission(){return this.missions[this.state.index]||null;}
  get stage(){return this.state.active?this.mission?.steps[this.state.step]||null:null;}
  get finished(){return this.state.index>=this.missions.length;}
  get target(){return this.stage?stageTarget(this.stage,this.state.work,this.sites):null;}
  save(){try{this.store?.setItem(this.key,JSON.stringify(this.state));}catch{}}
  accept(){if(!this.mission||this.state.active)return null;Object.assign(this.state,{active:true,step:0,work:0,elapsed:0,startedDrive:false,vehicle:null,vehicleToken:null,fightHits:0,failed:null});this.save();return {kind:'accepted',mission:this.mission};}
  restart(){if(!this.state.active||!this.mission)return null;const id=this.mission.id;if(id===1)delete this.state.voiceProgress;else if(id===3&&this.state.voiceProgress)delete this.state.voiceProgress.drive;this.state.choices=this.state.choices.filter(c=>c.id!==id);Object.assign(this.state,{step:0,work:0,elapsed:0,startedDrive:false,vehicle:null,vehicleToken:null,fightHits:0,failed:null});this.save();return {kind:'restarted',mission:this.mission};}
  retry(){if(!this.state.failed)return null;this.state.failed=null;this.state.elapsed=0;this.state.startedDrive=false;this.save();return {kind:'retried',stage:this.stage};}
  fail(reason){if(this.state.failed)return null;this.state.failed=reason;this.save();return {kind:'failed',reason};}
  advance(){
    const mission=this.mission,stage=this.stage;if(!mission||!stage||this.state.failed)return null;
    this.state.step++;this.state.work=0;this.state.fightHits=0;this.state.elapsed=0;this.state.startedDrive=false;
    if(this.state.step===mission.steps.length){
      this.state.index++;this.state.step=0;this.state.active=false;this.state.vehicle=null;this.state.vehicleToken=null;this.state.earned+=mission.reward||0;this.save();
      return {kind:'completed',mission,previous:stage,reward:mission.reward||0,finished:this.finished};
    }
    this.save();return {kind:'advanced',previous:stage,stage:this.stage};
  }
  tick(ctx,dt,target=this.target){
    const stage=this.stage;if(!stage||this.state.failed||!ctx.ready||!target)return null;
    if(stage.type==='drive'){
      // The timer begins only once the player actually drives. Pause/phone time is excluded.
      if(ctx.driving)this.state.startedDrive=true;
      if(this.state.startedDrive)this.state.elapsed+=Math.max(0,Math.min(.25,dt||0));
      if(stage.limit&&this.state.elapsed>stage.limit)return this.fail('deadline');
      const matching=(!this.state.vehicle||ctx.kind===this.state.vehicle)&&(!this.state.vehicleToken||ctx.vehicleToken===this.state.vehicleToken);
      if(ctx.driving&&matching&&stage.minHealth&&ctx.health<stage.minHealth)return this.fail('vehicle damage');
      if(ctx.driving&&matching&&canReach(ctx,target,14)&&Math.abs(ctx.speed||0)<(this.mission?.canonical?0.75:2.8))return this.advance();
    }
    if(stage.type==='walk'&&!ctx.driving&&canReach(ctx,target,3.6))return this.advance();
    return null;
  }
  strikeFight(ctx,opponent,target=this.target){
    const q=this.stage,s=this.state;if(q?.type!=='fight'||s.failed||ctx.driving||!canReach(ctx,target,14)||!canReach(ctx,opponent,1.8)||s.work>=q.count)return null;
    // The renderer calls this only for the active, visible scripted actor.
    s.fightHits++;if(s.fightHits<2){this.save();return {kind:'fight-hit',hit:s.fightHits};}
    s.fightHits=0;s.work++;this.save();return {kind:s.work===q.count?'fight-cleared':'fight-opponent',count:s.work,total:q.count};
  }
  finishFight(ctx,target=this.target){
    const q=this.stage;if(q?.type!=='fight'||this.state.work!==q.count||ctx.driving||!canReach(ctx,target,14))return null;
    return this.advance();
  }
  interact(ctx,target=this.target,{vehicleReady=false,choice=null,phone=false,confirmScene=false}={}){
    const stage=this.stage;if(!stage||this.state.failed||ctx.driving||!canReach(ctx,target,stage.type==='call'?9:3.6))return null;
    if(stage.type==='drive'||stage.type==='walk'||stage.type==='fight')return null;
    if(stage.type==='scene'&&!confirmScene)return {kind:'scene'};
    if(stage.type==='call'&&!phone)return {kind:'phone'};
    if(stage.type==='choice'){
      if(![0,1].includes(choice))return {kind:'choice'};
      this.state.choices.push({id:this.mission.id,step:this.state.step,choice});
    }
    if(stage.type==='vehicle'){if(!vehicleReady)return {kind:'vehicle'};this.state.vehicle=stage.kind;this.state.vehicleToken=stage.token||null;}
    if(stage.type==='work'){
      this.state.work++;if(this.state.work<stage.count){this.save();return {kind:'work',count:this.state.work,total:stage.count};}
    }
    return this.advance();
  }
}
