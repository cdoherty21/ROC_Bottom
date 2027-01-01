// Pure shot/line plan. Presentation only: never writes Story state or a wallet.
export const CAST_SPEAKERS=Object.freeze({Connor:'connor',Anthony:'nico',Lauren:'lena',Wilkie:'wes',Pete:'broker',Mario:'mick',Ryan:'brick','Waste Ninja':'rival',Dispatcher:'customer',Receiver:'customer',Client:'customer',Dealer:'dealer'});
export function caption(line){
  const cueId=typeof line==='object'?line?.id:null,text=String(cueId?line.line:line||'').trim(),cut=text.indexOf(':');
  if(cut>0&&Object.hasOwn(CAST_SPEAKERS,text.slice(0,cut)))return {raw:text,...(cueId?{cueId,remote:!!line.remote}:{}),speaker:text.slice(0,cut),actor:CAST_SPEAKERS[text.slice(0,cut)],text:text.slice(cut+1).trim()};
  return {raw:text,speaker:'',actor:null,text};
}
const roomType=site=>({a1Home:'home',a1Depot:'depot',a1Freight:'depot',a1Pittsford:'yard',a1Irondequoit:'basement',a1Pete:'meeting',a1Mario:'lawn',a1RecoveryA:'yard',a1RecoveryB:'yard',a1Casino:'casino'}[site]||'meeting');
export function makeScenePlan(stage,page=null){
  if(!stage||!['talk','call','scene'].includes(stage.type))return null;
  const lines=(page?.lines??stage.lines??[]).map(caption).filter(l=>l.text);
  if(!lines.length)return null;
  const set=roomType(stage.site),offscreen=stage.type==='call'?stage.actor:null;
  const actors=['connor',...new Set(lines.filter(l=>!l.remote).map(l=>l.actor).filter(a=>a&&a!=='connor'&&a!==offscreen))];
  // Pete is only a remote voice in the phone scenes. The dealer is a generic
  // staging actor, not a named person or a private likeness.
  if(set==='casino'&&page){if(!actors.includes('nico'))actors.push('nico');if(!actors.includes('dealer'))actors.push('dealer');}
  if(stage.scene==='discovery'&&!actors.includes('nico'))actors.push('nico');
  return {set,site:stage.site,kind:stage.type,art:page?.art||null,title:page?.title||stage.text,slate:page?.subtitle||'',offscreen,actors,lines};
}
export function lineDuration(line,clip){
  if(Number.isFinite(clip?.duration)&&clip.duration>0)return Math.min(45,Math.max(1.2,clip.duration+.25));
  return Math.min(13.5,Math.max(2.0,(line?.text||'').split(/\s+/).filter(Boolean).length/2.9+.5));
}
export function shotStyle(plan,index){
  if(index<0)return 'establish';
  if(['basement','cash','cards11','cards21'].includes(plan.art)&&index===0)return 'insert';
  if(plan.art==='loss')return 'reaction';
  if(!plan.lines[index]?.actor)return 'establish';
  return (plan.lines[index].remote||plan.kind==='call'&&plan.lines[index].actor===plan.offscreen)?'reaction':index%3===2?'over-shoulder':'medium-close';
}
