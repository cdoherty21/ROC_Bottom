// The Story Bible is the only outline. Reviewed staging previews test mechanics, not a completed narrative.
import {CAMPAIGN,STORY_SITES} from './story_campaign.js?v=5abae64f22';
import {ACT_ONE,ACT_ONE_SITES} from './story_act_one.js?v=5abae64f22';
// Markdown backslash escapes belong to the document markup, not the displayed title.
const headingText=value=>String(value).trim().replace(/\\([!"#$%&'()*+,\-./:;<=>?@\[\\\]\^_`{|}~])/g,'$1');
export function parseStoryBible(markdown) {
  const acts=[],seen=new Set();let inOutline=false,act=null;
  for(const raw of String(markdown).split(/\r?\n/)){
    const line=raw.trim().replace(/\*\*/g,'');
    if(/^#\s+Section\s+5\s*:\s*Master Campaign Outline\s*$/i.test(line)){inOutline=true;continue;}
    if(!inOutline)continue;
    if(/^#\s+/.test(line))break;
    const a=line.match(/^##\s+((?:Prologue\s*&\s*)?Act\s+([IVXLCDM]+))\s*:\s*(.+)$/i);
    if(a){act={label:headingText(a[1]),title:headingText(a[3]),missions:[]};acts.push(act);continue;}
    const m=line.match(/^###\s+Mission\s+(\d+)\s*:\s*(.+)$/i);
    if(m&&act){const id=Number(m[1]);if(!Number.isSafeInteger(id)||id<1||seen.has(id))throw Error('Duplicate or invalid Story Bible mission heading');seen.add(id);act.missions.push({id,title:headingText(m[2])});}
  }
  if(!acts.length||!seen.size||acts.some(a=>!a.missions.length))throw Error('No valid Story Bible campaign outline');
  return acts;
}
export const STORY_CATALOG = /* CATALOG_START */ [{"label":"Prologue & Act I","title":"Scrap Iron & Suburban Concrete","missions":[{"id":1,"title":"Morning Shift & Commercial Freight"},{"id":2,"title":"After Hours: Garbage Gladiators"},{"id":3,"title":"The Irondequoit Estate"},{"id":4,"title":"The Front Yard Dealership"},{"id":5,"title":"Always Double Your 11s"}]},{"label":"Act II","title":"The Southern Corridor","missions":[{"id":6,"title":"Interstate Logistics"},{"id":7,"title":"Veneers & Floor Plans"},{"id":8,"title":"Garbage Plate or Bust"},{"id":9,"title":"Oh, Canada!"},{"id":10,"title":"We're Even, Right?"}]},{"label":"Act III","title":"Turf War & Hostile Takeovers","missions":[{"id":11,"title":"Mine's Faster"},{"id":12,"title":"Merry Kegmas and a Happy New Year"},{"id":13,"title":"Yard Annihilation"},{"id":14,"title":"Pasta the Point of No Return"},{"id":15,"title":"Headlocked"}]},{"label":"Act IV","title":"The Buffalo Incursion","missions":[{"id":16,"title":"Callahan's Notice"},{"id":17,"title":"Million Dollar Smile"},{"id":18,"title":"Lake Effect (working title)"},{"id":19,"title":"The Irondequoit Reckoning"},{"id":20,"title":"Cold Storage"}]},{"label":"Act V","title":"ROC Bottom","missions":[{"id":21,"title":"The House Always Wins (working draft)"},{"id":22,"title":"High Roller Protocol"},{"id":23,"title":"The Subterranean Vault"},{"id":24,"title":"The Inner Loop Run"},{"id":25,"title":"Clear Deed, Clean Slate"}]}] /* CATALOG_END */;
const sameTitle=(a,b)=>String(a).normalize('NFKC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').trim().replace(/\s+/g,' ').toLowerCase()===String(b).normalize('NFKC').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').trim().replace(/\s+/g,' ').toLowerCase();
export function selectableMission(id,catalog=STORY_CATALOG,campaign=CAMPAIGN,sites=STORY_SITES){
  if(!Number.isSafeInteger(id))return null;
  const outline=catalog.flatMap(a=>a.missions).find(m=>m.id===id);
  const m=campaign.find(m=>m.id===id);
  return outline&&m&&m.staging===true&&sameTitle(outline.title,m.title)&&Array.isArray(m.steps)&&m.steps.length>0&&m.steps.every(s=>Object.hasOwn(sites,s.site)&&['talk','vehicle','drive','work','call','walk','choice'].includes(s.type))?m:null;
}
export function canonicalMission(id,catalog=STORY_CATALOG){
  const outline=catalog.flatMap(a=>a.missions).find(m=>m.id===id),m=ACT_ONE.find(m=>m.id===id);
  return outline&&m&&sameTitle(outline.title,m.title)&&m.steps.every(q=>Object.hasOwn(ACT_ONE_SITES,q.site))?m:null;
}
export function missionMenu(catalog=STORY_CATALOG,progress={},campaign=CAMPAIGN,sites=STORY_SITES){
  // Progress is read ONLY from the independent Act I save namespace by the shell.
  const index=Number.isInteger(progress.index)?Math.max(0,Math.min(ACT_ONE.length,progress.index)):0;
  return catalog.map(a=>({...a,missions:a.missions.map(m=>{
    if(canonicalMission(m.id,catalog)){
      const completed=m.id<=index,current=m.id===index+1,status=completed?'complete':current?'current':'locked';
      return {...m,available:completed||current,completed,current,status};
    }
    const runtime=selectableMission(m.id,catalog,campaign,sites);
    return {...m,available:!!runtime,completed:false,current:false,status:runtime?'staging':'unavailable'};
  })}));
}
export function previewMissionFromQuery(query){
  const replay=query.get('actReplay');if(replay&&/^\d+$/.test(replay))return canonicalMission(Number(replay));
  const value=query.get('mission');if(!value||!/^\d+$/.test(value))return null;
  return selectableMission(Number(value));
}
export function previewURL(href,id){
  if(!selectableMission(id))return null;
  const url=new URL(href);for(const k of ['review','drive','goto','fresh','openworld','hold','actReplay'])url.searchParams.delete(k);
  url.searchParams.set('mission',String(id));url.searchParams.set('start','0');url.searchParams.set('story','1');return url;
}
export function actReplayURL(href,id){if(!canonicalMission(id))return null;const url=normalStoryURL(href);for(const k of ['review','drive','goto','openworld','hold'])url.searchParams.delete(k);url.searchParams.set('actReplay',String(id));url.searchParams.set('start','0');url.searchParams.set('story','1');return url;}
export function normalStoryURL(href){const url=new URL(href);for(const k of ['mission','actReplay','start','story','fresh'])url.searchParams.delete(k);return url;}
