// ROC Bottom optional activity mechanics. Engine-independent, no world or save side effects.
// Timed challenges use elapsed game time; the UI deliberately pauses when the tab is hidden.
// All results are local to one attempt. The optional mission manager owns persistence/rewards.
export const supportedSideActivities = new Set(['SM06', 'SM08', 'SM10', 'SM11']);
const DEFINITIONS = {
  SM06: { kind:'fishing', title:"Gone Fishin'", description:'Reel in a game fish: cast, hook on the bite, then manage the tension.', maxScore:100 },
  SM08: { kind:'rhythm', title:'Roc the Block', description:'Original silent timing challenge. Tap as the marker crosses each beat zone.', maxScore:12 },
  SM10: { kind:'batting', title:'Take Me Out to the ROC', description:'Three batting attempts and three practice target throws. Time each move and pick the shown direction.', maxScore:18 },
  SM11: { kind:'arcade', title:'Arcade Archaeology', description:'Power Circuit: switch on every lamp. Each press flips that lamp and its direct neighbors.', maxScore:16 },
};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const LANE=['left','center','right'];
function generator(seed) {
  let n=(Number(seed)>>>0)||0x91524a31;
  return ()=>{ n=(Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296; };
}
export function activityInfo(id) { return DEFINITIONS[id] || null; }
function flip(board,index) {
  const row=Math.floor(index/3),col=index%3;
  for(let i=0;i<9;i++) {
    if(Math.abs(Math.floor(i/3)-row)+Math.abs(i%3-col)<=1) board[i]=!board[i];
  }
}
function makeBoard(random) {
  // Reachable by construction; retry if a random scramble happened to cancel out.
  const board=Array(9).fill(true), picks=[0,1,2,3,4,5,6,7,8];
  for(let n=0;n<4;n++){
    const i=Math.floor(random()*picks.length);flip(board,picks.splice(i,1)[0]);
  }
  if(board.every(Boolean))flip(board,4);
  return board;
}
export function createSideActivity(id, seed=Date.now()) {
  const info=activityInfo(id);
  if(!info)throw new RangeError('Unsupported activity: '+id);
  const rng=generator(seed);
  const s={ id, kind:info.kind, elapsed:0, phase:'ready', score:0, result:null };
  if(s.kind==='fishing') {
    const species=['Bluegill','Yellow perch','Smallmouth bass'][Math.floor(rng()*3)];
    Object.assign(s,{species,biteAt:2000+Math.floor(rng()*2200),hookWindow:1200,tension:0.42,haul:0,reel:false,lastNotice:'',hookStart:0,fishPhase:rng()*6.28});
  } else if(s.kind==='rhythm') {
    let t=1700;
    s.beats=Array.from({length:12},(_,i)=>{
      if(i)t+= [720,960,840,1080][Math.floor(rng()*4)];
      return {at:t,judged:null};
    });
    s.index=0;s.lastNotice='Watch the marker.';
  } else if(s.kind==='batting') {
    let t=2000;
    s.attempts=Array.from({length:6},(_,i)=>{
      if(i)t+=3200;
      return {kind:i<3?'bat':'target',at:t,lane:LANE[Math.floor(rng()*3)],judged:null};
    });
    s.index=0;s.lastNotice='Watch the meter and direction.';
  } else if(s.kind==='arcade') {
    Object.assign(s,{board:makeBoard(rng),moves:0,maxMoves:15});
  }
  return s;
}
function complete(s,success,score,details) {
  if(s.result)return;
  s.phase='done';
  s.score=clamp(Math.round(score),0,DEFINITIONS[s.id].maxScore);
  s.result=Object.freeze({id:s.id,kind:s.kind,success,score:s.score,maxScore:DEFINITIONS[s.id].maxScore,details});
}
const fishFail=(s,why)=>complete(s,false,s.haul,why);
const finishRhythm=s=>complete(s,s.score>=7,s.score,s.score>=7?'Performance complete.':'Hit at least seven beats to finish the performance.');
const finishBat=s=>complete(s,s.score>=8,s.score,s.score>=8?'Practice challenge complete.':'Score eight points or more across batting and throwing.');
// Mutates and returns this one attempt. UI can supply variable dt but the catch-up cap
// avoids awarding elapsed progress or expiring an entire game after a hidden tab.
export function advanceSideActivity(s, dtMs) {
  if(!s||s.result||s.phase==='ready'||s.kind==='arcade')return s;
  if(!Number.isFinite(dtMs)||dtMs<=0)return s;
  const dt=clamp(dtMs,0,120);
  s.elapsed+=dt;
  if(s.kind==='fishing') {
    if(s.phase==='waiting') {
      if(s.elapsed>=s.biteAt)s.phase='bite';
    }
    if(s.phase==='bite') {
      if(s.elapsed>s.biteAt+s.hookWindow)fishFail(s,'The fish slipped away before you hooked it.');
    } else if(s.phase==='fight') {
      // Smooth periodic pull means tension requires attention, not repeated tapping.
      const fightTime=(s.elapsed-s.hookStart)/1000;
      const pull=Math.sin(fightTime*2.6+s.fishPhase)*0.05+Math.sin(fightTime*5.1)*0.022;
      s.tension=clamp(s.tension+(s.reel?0.22+pull:-0.18+pull)*dt/1000,0,1);
      if(s.tension>=1||s.tension<=0)fishFail(s,s.tension>=1?'The line snapped.':'The fish escaped because the line went slack.');
      else if(fightTime>45)fishFail(s,'The fish got away; try the challenge again.');
      else if(s.reel&&s.tension>=0.20&&s.tension<=0.88) {
        s.haul=clamp(s.haul+(s.tension>0.74?13:18)*dt/1000,0,100);
        s.score=Math.floor(s.haul);
        if(s.haul>=100)complete(s,true,100,s.species+' landed! In-game catch-and-release complete.');
      }
    }
  } else if(s.kind==='rhythm') {
    while(s.index<s.beats.length&&s.elapsed>s.beats[s.index].at+220) {
      s.beats[s.index++].judged=false;s.lastNotice='Missed beat';
    }
    if(s.index===s.beats.length)finishRhythm(s);
  } else if(s.kind==='batting') {
    while(s.index<s.attempts.length&&s.elapsed>s.attempts[s.index].at+350) {
      s.attempts[s.index++].judged=0;s.lastNotice='Missed attempt';
    }
    if(s.index===s.attempts.length)finishBat(s);
  }
  return s;
}
export function performSideAction(s,action) {
  if(!s||s.result)return s;
  if(s.phase==='ready'){
    if(action!=='start')return s;
    s.phase=s.kind==='fishing'?'waiting':'playing';
    return s;
  }
  if(s.kind==='fishing') {
    if(action==='hook'&&s.phase==='bite'&&s.elapsed<=s.biteAt+s.hookWindow) {
      s.phase='fight';s.hookStart=s.elapsed;s.reel=false;
    } else if(action==='reel'&&s.phase==='fight')s.reel=!s.reel;
  } else if(s.kind==='rhythm'&&action==='tap') {
    if(s.index>=s.beats.length)return s;
    const beat=s.beats[s.index],diff=Math.abs(s.elapsed-beat.at);
    // A full beat is consumed by an attempted hit during its approach. Waiting
    // between beats is harmless; spamming is not equivalent to accurate timing.
    if(s.elapsed<beat.at-570)return s;
    const hit=diff<=220;
    beat.judged=hit;s.index++;s.score+=Number(hit);
    s.lastNotice=hit?(diff<=95?'Perfect beat':'Good beat'):'Too early / late';
    if(s.index===s.beats.length)finishRhythm(s);
  } else if(s.kind==='batting'&&LANE.includes(action)) {
    if(s.index>=s.attempts.length)return s;
    const a=s.attempts[s.index];
    if(s.elapsed<a.at-900)return s;
    const diff=Math.abs(s.elapsed-a.at);
    const points=action!==a.lane?0:diff<=100?3:diff<=230?2:diff<=350?1:0;
    a.judged=points;s.score+=points;s.index++;
    s.lastNotice=points===3?'Clean contact — 3 points':points===2?'Good timing — 2 points':points===1?'Close — 1 point':action!==a.lane?'Wrong direction':'Missed timing';
    if(s.index===s.attempts.length)finishBat(s);
  } else if(s.kind==='arcade'&&typeof action==='string'&&/^tile:[0-8]$/.test(action)) {
    flip(s.board,Number(action.slice(5)));s.moves++;
    if(s.board.every(Boolean))complete(s,true,16-s.moves,'Circuit complete in '+s.moves+' moves.');
    else if(s.moves>=s.maxMoves)complete(s,false,0,'Out of moves; try a fresh circuit.');
  }
  return s;
}
export function viewSideActivity(s) {
  const info=activityInfo(s.id);
  if(!info)return null;
  const view={title:info.title,description:info.description,kind:s.kind,phase:s.phase,score:s.score,maxScore:info.maxScore,result:s.result};
  if(s.kind==='fishing')return {...view,tension:s.tension,reel:s.reel,haul:s.haul,notice:s.phase==='waiting'?'Waiting for a bite…':s.phase==='bite'?'BITE! Hook now.':s.phase==='fight'?'Keep the tension between the green limits.':info.description};
  if(s.kind==='rhythm') {
    const b=s.beats[s.index],next=b?b.at-s.elapsed:null;
    return {...view,index:s.index,total:s.beats.length,delta:next,meter:next===null?null:clamp(0.5-next/1200,0,1),zone:220/1200,notice:s.lastNotice};
  }
  if(s.kind==='batting') {
    const a=s.attempts[s.index],next=a?a.at-s.elapsed:null;
    return {...view,index:s.index,total:s.attempts.length,lane:a?.lane,attemptKind:a?.kind,meter:next===null?null:clamp(0.5-next/1800,0,1),zone:350/1800,notice:s.lastNotice};
  }
  return {...view,board:[...s.board],moves:s.moves,maxMoves:s.maxMoves,notice:'Light the entire board. Each tile also flips its up, down, left and right neighbors.'};
}

