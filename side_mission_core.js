// Independent optional mission persistence; no campaign, car, health or wallet writes.
import {SIDE_MISSIONS,sideById,sideAvailable} from './side_missions.js?v=5abae64f22';
export const SIDE_KEY='roc.side.missions.v1';
const states=new Set(['undiscovered','discovered','later','declined','active','failed','completed']);
const blank=()=>({v:1,active:null,records:{}});
const count=(x,max)=>Number.isFinite(x)?Math.max(0,Math.min(max,Math.floor(x))):0;
export function readSide(raw){
 let src;try{src=JSON.parse(raw)}catch{}const fresh=blank();
 if(src?.v!==1)return fresh;
 for(const m of SIDE_MISSIONS){
  const r=src.records?.[m.id];if(!r||!states.has(r.status)||r.status==='undiscovered')continue;
  const completed=r.status==='completed',step=completed?m.steps.length:count(r.step,Math.max(0,m.steps.length-1));
  fresh.records[m.id]={status:r.status,step,claimed:completed&&r.claimed===true,elapsed:Math.max(0,Math.min(m.timeLimit||0,Number(r.elapsed)||0))};
 }
 const r=fresh.records[src.active];
 if(r&&['active','failed'].includes(r.status))fresh.active=src.active;
 for(const [id,v] of Object.entries(fresh.records))if(id!==fresh.active&&['active','failed'].includes(v.status)){v.status='later';v.step=0;}
 return fresh;
}
export const nearSide=(ctx,target,r=3.3)=>ctx?.ready===true&&!ctx?.busy&&!ctx?.driving&&Number.isFinite(ctx.x)&&Number.isFinite(ctx.y)&&!!target&&Number.isFinite(target.x)&&Number.isFinite(target.y)&&Math.hypot(ctx.x-target.x,ctx.y-target.y)<=r&&(!Number.isFinite(ctx.z)||!Number.isFinite(target.z)||Math.abs(ctx.z-target.z)<2.4);
export function frameAligned(ctx,step){
 const dx=step.look[0]-ctx.x,dy=step.look[1]-ctx.y,n=Math.hypot(dx,dy),v=ctx.view,l=Math.hypot(v?.x||0,v?.y||0);
 return n>0&&l>.2&&(dx*v.x+dy*v.y)/(n*l)>.945;
}
export class SideMissions{
 constructor(store,{activities=new Set(),claimReward=()=>({ok:false})}={}){
  this.store=store;this.activities=activities;this.claimReward=claimReward;
  let raw;try{raw=store?.getItem(SIDE_KEY)}catch{}this.state=readSide(raw);
 }
 save(){try{this.store?.setItem(SIDE_KEY,JSON.stringify(this.state));return !!this.store}catch{return false}}
 status(id){return this.state.records[id]?.status||'undiscovered'}
 get mission(){return sideById(this.state.active)}
 get step(){return this.mission?.steps[this.state.records[this.state.active]?.step]||null}
 get progress(){return this.state.records[this.state.active]?.step||0}
 available(m){return sideAvailable(m,this.activities)}
 discover(id,ctx,target){const m=sideById(id);if(!this.available(m)||m.workerRoles||this.status(id)!=='undiscovered'||!nearSide(ctx,target,15))return false;this.state.records[id]={status:'discovered',step:0,claimed:false,elapsed:0};this.save();return true}
 // A nearby ambient worker may invite the player to a curated public
 // optional activity. The worker's position is transient; mission position,
 // ledger ID and reward remain the same validated catalog record.
 discoverFromWorker(id,ctx,worker,role){
  const m=sideById(id);
  if(this.state.active||!this.available(m)||!m.workerRoles?.includes(role)||
    this.status(id)!=='undiscovered'||!nearSide(ctx,worker,3.6)||
    Math.hypot(ctx.x-m.at[0],ctx.y-m.at[1])>1600)return false;
  this.state.records[id]={status:'discovered',step:0,claimed:false,elapsed:0};this.save();return true;
 }
 accept(id){const m=sideById(id),r=this.state.records[id];if(this.state.active||!this.available(m)||!r||!['discovered','later','declined'].includes(r.status))return false;
  r.status='active';r.step=0;r.elapsed=0;this.state.active=id;this.save();return true}
 defer(id,decline=false){const r=this.state.records[id];if(!r||r.status==='completed'||(this.state.active&&this.state.active!==id))return false;
  r.status=decline?'declined':'later';r.step=0;r.elapsed=0;if(this.state.active===id)this.state.active=null;this.save();return true}
 fail(){const r=this.state.records[this.state.active];if(!r||r.status!=='active')return false;r.status='failed';this.save();return true}
 retry(){const r=this.state.records[this.state.active];if(!r||r.status!=='failed'||!this.available(this.mission))return false;r.status='active';r.step=0;r.elapsed=0;this.save();return true}
 tick(dt){const m=this.mission,r=this.state.records[this.state.active];if(!m?.timeLimit||r?.status!=='active'||r.step===0)return false;const before=Math.floor((r.elapsed||0)/2);r.elapsed=(r.elapsed||0)+Math.max(0,Math.min(.25,Number(dt)||0));if(r.elapsed>=m.timeLimit)return this.fail();if(Math.floor(r.elapsed/2)!==before)this.save();return false;}
 claim(id){const m=sideById(id),r=this.state.records[id];if(!m||r?.status!=='completed'||r.claimed)return false;
  // Persist completion BEFORE asking the idempotent wallet to credit. A crash
  // after credit but before marking claimed retries the same transaction ID.
  if(!this.save())return false;
  let result;try{result=this.claimReward('side:'+id,m.reward)}catch{return false}
  if(!result?.ok)return false;r.claimed=true;this.save();return true;
 }
 advance(ctx,target,proof={}){
  const m=this.mission,r=this.state.records[this.state.active],s=this.step;
  if(!this.available(m)||!r||r.status!=='active'||!s||!nearSide(ctx,target,s.type==='walk'?3.3:2.7)||proof.id!==m.id||proof.step!==r.step)return null;
  if(s.type==='choice'&&(!Number.isInteger(proof.choice)||!s.options?.[proof.choice]||s.correct!==null&&s.correct!==proof.choice))return {kind:'incorrect'};
  if(s.type==='frame'&&!frameAligned(ctx,s))return {kind:'align'};
  if(s.type==='activity'&&proof.success!==true)return {kind:'failedActivity'};
  if(!['walk','pickup','place','inspect','choice','frame','activity'].includes(s.type))return null;
  r.step++;
  if(r.step<m.steps.length){this.save();return {kind:'advanced',step:s}}
  r.status='completed';this.state.active=null;this.save();const paid=this.claim(m.id);return {kind:'completed',mission:m,step:s,paid};
 }
 carried(){const m=this.mission;if(!m)return null;let item=null;for(const s of m.steps.slice(0,this.progress)){if(s.type==='pickup')item=s.prop;if(s.type==='place')item=null;}return item}
 totals(){const completed=SIDE_MISSIONS.filter(m=>this.status(m.id)==='completed');return {discovered:Object.keys(this.state.records).length,completed:completed.length,cash:completed.reduce((sum,m)=>sum+(this.state.records[m.id].claimed?m.reward:0),0)}}
}
