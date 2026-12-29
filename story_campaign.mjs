// ROC Bottom's public-safe campaign adaptation. Names and premises are fictional;
// regional geography is canonical, but current city anchors are clearly marked provisional.
// The original private story document stays in Google Docs; this is the game-readable source.
import {STORY_SITES as SITES} from './story_sites.mjs';
export const ACTS=Object.freeze([
  {id:1,title:'Scrap Iron & Suburban Concrete',first:1,last:6},
  {id:2,title:'The Southern Corridor',first:7,last:11},
  {id:3,title:'Turf War & Hostile Takeovers',first:12,last:16},
  {id:4,title:'The Buffalo Incursion',first:17,last:21},
  {id:5,title:'ROC Bottom',first:22,last:25}
]);
export {SITES as STORY_SITES};
export const CAST={
  nico:{name:'Nico “Ledger”',role:'Connor’s equal partner; meticulous logistics and numbers',look:3},
  lena:{name:'Lena',role:'Connor’s partner; dry wit and the voice of reason',look:15},
  rae:{name:'Rae',role:'Nico’s partner; independent and frank',look:19},
  wes:{name:'Wes',role:'Roommate and manager at the fictional Genesee Crown',look:8},
  broker:{name:'The Broker',role:'Estate cleanout referrals and risky deals',look:12},
  mick:{name:'Mick',role:'Used-vehicle dealer',look:30},
  jules:{name:'Jules',role:'Confident door-to-door salesperson',look:38},
  hank:{name:'Hank',role:'Snowplow operator',look:48},
  zeke:{name:'Zeke',role:'Florida contact',look:24},
  cal:{name:'Cal',role:'Former local, out-of-state HVAC foreman',look:56},
  noa:{name:'Noa',role:'Cal’s partner',look:61},
  brick:{name:'Brick',role:'Longtime friend and freight worker',look:72},
  brass:{name:'The Brass',role:'Fictional Buffalo crime faction',look:64},
  rival:{name:'Rival Foreman',role:'Fictional Waste Ninjas competitor',look:28},
  customer:{name:'Customer',role:'Fictional business/customer',look:5}
};
const T=(site,actor,text,lines)=>({type:'talk',site,actor,text,lines});
const V=(site,kind,text)=>({type:'vehicle',site,kind,text});
const D=(site,text,limit=0,minHealth=0)=>({type:'drive',site,text,limit,minHealth});
const W=(site,prop,count,text,actor)=>({type:'work',site,prop,count,text,actor});
const P=(site,text,actor,lines)=>({type:'call',site,text,actor,lines});
const R=(site,text)=>({type:'walk',site,text});
const C=(site,actor,text,lines,choices)=>({type:'choice',site,actor,text,lines,choices});
const m=(id,title,contact,region,summary,steps,reward=0)=>({id,title,act:ACTS.find(a=>id>=a.first&&id<=a.last).id,contact,region,summary,steps,reward});
export const CAMPAIGN=Object.freeze([
m(1,'Low Volume, High Scrap','nico','Fairport → Pittsford → scrap yard',
 'A small junk-hauling contract brings Connor and his partner into conflict with a rival crew.',[
 T('dispatch','nico','Meet Nico at dispatch',['Nico: “One hot tub, two radiators and a customer who swears everything weighs nothing.”','Connor: “That’s the business plan, apparently.”']),
 V('dispatch','pickup','Collect the blue work pickup'),
 D('estate','Drive to the estate staging area'),
 W('estate','scrap',3,'Load three pieces of renovation scrap','nico'),
 D('scrap','Deliver the load to the scrap-yard staging area',0,45),
 W('scrap','scrap',3,'Unload the scrap','nico'),
 C('scrap','rival','Resolve the confrontation',['Foreman: “You’re working our side of town.”','Nico: “We came for a paycheck, not a war.”'],['Walk away with the receipt','Tell him the contract is finished'])
 ],280),
m(2,'Freight & Fabrication','nico','North Street → Greece',
 'A straightforward commercial equipment delivery turns into an unsolicited offer from Florida.',[
 T('north','customer','Clock in at the equipment depot',['Dispatcher: “Industrial kitchen equipment. No shortcuts and no broken freight.”']),
 V('north','van','Collect the white equipment hauler (prototype van)'),
 W('north','equipment',2,'Load the compressor and fryer crates','customer'),
 D('diner','Transport the equipment to the diner staging point',0,60),
 P('diner','Read the unexpected call','zeke',['Zeke: “I’ve got an offer for a man who knows freight.”','Connor: “I haul steel. That’s all.”']),
 W('diner','equipment',2,'Unload the commercial equipment','customer'),
 T('diner','customer','Get the signed delivery receipt',['Customer: “Good work. Finally, someone who can read a loading ticket.”'])
 ],340),
m(3,'The Irondequoit Estate','broker','Irondequoit',
 'A sealed estate cleanout reveals money and a mysterious ledger. A routine contract becomes a dangerous story.',[
 T('estate2','broker','Meet the estate contact',['Broker: “Whole place is a mess. Contract says clear the lot.”']),
 W('estate2','scrap',3,'Clear the estate’s heavy junk','nico'),
 W('estate2','ledger',1,'Recover the sealed story evidence','nico'),
 T('estate2','nico','Discuss what was discovered',['Nico: “This changes everything.”','Connor: “It was never ours. Someone will come back for it.”']),
 D('dispatch','Return to the operations staging area')
 ],200),
m(4,'The Front Yard Dealership','mick','Webster',
 'The crew meets an unscrupulous dealer. A friend arrives with troubling news.',[
 D('yard','Travel to the vehicle-yard staging area'),
 T('yard','mick','Speak to the dealer',['Mick: “Everybody wants a clean start. Nobody wants the paperwork.”']),
 W('yard','documents',1,'Inspect the fictional vehicle paperwork'),
 T('yard','brick','Hear Brick’s warning',['Brick: “People are asking questions at work. This is bigger than a load of scrap.”']),
 D('dispatch','Return to base with the crew')
 ]),
m(5,'Veneers & Floor Plans','jules','Mendon and Pittsford',
 'A sales outing becomes uncomfortable when the crew realizes they are being watched.',[
 T('suburb','jules','Meet the salesperson',['Jules: “It is amazing what people will buy if you say ‘premium’ often enough.”']),
 V('suburb','sedan','Collect the daily sedan'),
 D('estate','Take Jules to the next public staging point'),
 C('estate','jules','Choose how to respond to the uncomfortable meeting',['Jules: “This isn’t going how I planned.”'],['End the visit politely','Leave and call Nico']),
 D('safe','Drive to a quiet public meeting point',0,55)
 ]),
m(6,"Dinner at Joey’s",'lena','Penfield',
 'A rare date night becomes a tense family dinner, with rumors of the Brass closing in.',[
 D('dinner','Arrive at the fictional pasta-house staging point'),
 T('dinner','lena','Join Lena for dinner',['Lena: “It’s dinner, not another business meeting.”','Connor: “That was the plan.”']),
 T('dinner','rae','Hear Rae’s concerns',['Rae: “You two are always looking at your phones.”','Nico: “Sorry. Work.”']),
 P('dinner','Read the ominous message','nico',['Nico: “The Brass knows something. We need to talk when we leave.”'])
 ]),
m(7,'Interstate Logistics','zeke','Florida → Rochester',
 'Zeke’s offer draws Connor into a dangerous interstate arrangement. The consequences, not the methods, drive the story.',[
 P('dispatch','Answer Zeke’s call','zeke',['Zeke: “This is not a normal job. Decide carefully.”']),
 T('north','nico','Meet the partner at the depot',['Nico: “Whatever we agree to, we live with.”']),
 V('north','van','Collect the work hauler'),
 D('terminal','Drive to the fictional freight handoff'),
 T('terminal','brick','Receive the next chapter’s message',['Brick: “I don’t like what this is turning into.”'])
 ]),
m(8,'Orlando Rendezvous','cal','Orlando (remote) → Rochester',
 'Cal and Noa enter the story from Florida; their journey is represented by messages until the interstate area exists.',[
 P('dispatch','Hear Cal and Noa’s travel update','cal',['Cal: “We’re on our way north. Noa says I owe her a decent vacation.”']),
 D('terminal','Meet the arrivals at the freight staging area'),
 T('terminal','noa','Check in with Noa',['Noa: “Sammy has slept the entire drive. Lola has not forgiven us.”']),
 D('safe','Escort the visitors to the staging point')
 ]),
m(9,'Terminal Velocity','brick','Regional freight terminal',
 'Brick’s trouble at the freight terminal raises the stakes for the crew.',[
 D('terminal','Arrive outside the fictional terminal'),
 T('terminal','brick','Hear what happened',['Brick: “I made a mistake. The Brass is becoming a problem.”']),
 W('terminal','documents',2,'Collect the story documents','brick'),
 D('dispatch','Return to the crew with the documents',0,50)
 ]),
m(10,'The Winter Incline','hank','Regional winter route',
 'Hank helps the crew through worsening winter conditions.',[
 T('winter','hank','Meet the plow operator',['Hank: “A dusting, they said. Rochester translation: abandon all hope.”']),
 V('winter','plow','Collect the work plow'),
 D('north','Navigate to North Street through the winter route',270,50),
 D('terminal','Reach the next freight checkpoint',300,45),
 T('terminal','hank','Check in safely',['Hank: “Still got all four wheels? That counts as a good day.”'])
 ]),
m(11,'Hollow Stainless','nico','North Street',
 'The crew works through another equipment job while the hidden arrangement strains their friendship.',[
 D('north','Return to the depot'),
 W('north','equipment',3,'Move the commercial equipment into staging','nico'),
 T('north','nico','Discuss the cost of the arrangement',['Nico: “I thought the money would fix things.”','Connor: “It’s making everything worse.”']),
 P('north','Read the warning from the rival crew','rival',['Rival Foreman: “We need to talk.”'])
 ]),
m(12,'Ninja Ambush','nico','Route 590',
 'A rival intimidation incident interrupts a hauling run. Reach safety and check on the crew.',[
 V('dispatch','pickup','Collect the work rig'),
 D('highway','Drive to the expressway staging checkpoint',100,55),
 C('highway','rival','React to the rival crew’s confrontation',['Foreman: “You should get out of this business.”'],['Refuse the threat','Disengage and leave']),
 D('safe','Get to the rendezvous',110,40),
 T('safe','nico','Check on the partner',['Nico: “I’m fine. Truck’s not going to like its insurance bill.”'])
 ]),
m(13,'Yard Annihilation','hank','Regional scrap-processing compound',
 'The rivalry escalates; the team faces the aftermath and has to recover equipment.',[
 T('scrap','hank','Meet Hank in the work zone',['Hank: “I’m here to get our people out. Nothing more.”']),
 V('scrap','plow','Collect the recovery plow'),
 W('scrap','scrap',3,'Recover scattered work equipment','hank'),
 D('dispatch','Return the equipment to safety',240,50)
 ]),
m(14,'Escrow Bleed','broker','Downtown',
 'The broker’s debts freeze a crucial source of income; the crew must confront the fallout.',[
 P('dispatch','Read the broker’s message','broker',['Broker: “Everything is frozen. I am so sorry.”']),
 D('terminal','Meet the broker'),
 T('terminal','broker','Listen to the bad news',['Broker: “I thought I could fix it. Now they own the debt.”']),
 W('terminal','documents',1,'Collect the disputed account statement'),
 T('terminal','nico','Decide how to move forward',['Nico: “We need a way out. Not one more deal.”'])
 ]),
m(15,'The Casino Conduit','wes','Parcel 5',
 'Wes arranges a tense meeting at the fictional casino’s service area.',[
 D('casino','Arrive at the Parcel 5 exterior staging point'),
 T('casino','wes','Meet Wes outside the fictional Genesee Crown',['Wes: “I work here. I can’t pretend nothing is happening.”']),
 W('casino','equipment',2,'Move the legitimate delivery crates','wes'),
 T('casino','wes','Hear the next warning',['Wes: “Somebody upstairs knows your names.”'])
 ],180),
m(16,'Domestic Breach','lena','Fairport',
 'Lena reports an alarming incident near home. The crew regroups in safety.',[
 P('dispatch','Read Lena’s urgent message','lena',['Lena: “Something feels wrong. Please come back.”']),
 D('safe','Reach the safe rendezvous',120,45),
 T('safe','lena','Check on Lena',['Lena: “I don’t care about the money. I want us safe.”']),
 T('safe','rae','Confirm the crew is accounted for',['Rae: “Everyone is here. Let’s keep it that way.”'])
 ]),
m(17,"Callahan’s Notice",'brass','Webster and Rochester',
 'The Buffalo Brass makes its presence known. The crew witnesses the consequences of escalation.',[
 P('dispatch','Read the hostile notice','brass',['The Brass: “The ledger is our business.”']),
 D('yard','Reach the vehicle-yard staging point'),
 W('yard','scrap',2,'Recover salvageable work equipment','mick'),
 T('yard','mick','Hear the dealer’s account',['Mick: “This is over my head. I’m done.”'])
 ]),
m(18,'Title Cleanse','jules','Downtown and North Street',
 'Jules and Mick face scrutiny while Connor attempts to keep the legitimate warehouse business operating.',[
 T('casino','jules','Meet Jules downtown',['Jules: “No more pretending. We need a normal day for once.”']),
 D('north','Return to the equipment depot'),
 W('north','documents',2,'Sort the legitimate delivery records','nico'),
 T('north','nico','Confirm the warehouse is safe',['Nico: “We still have a business. Let’s not lose that too.”'])
 ],120),
m(19,'The Irondequoit Reckoning','nico','Irondequoit',
 'Connor returns to the place where everything began, confronting its consequences.',[
 D('estate2','Return to the estate staging site'),
 W('estate2','ledger',1,'Recover the remaining story evidence'),
 C('estate2','brass','Confront the Brass representative',['Representative: “We know what happened here.”','Connor: “Then you know it needs to end.”'],['Demand a peaceful resolution','Walk away and contact the crew']),
 D('safe','Regroup safely',0,45)
 ]),
m(20,'Highway Interdiction','cal','Thruway',
 'Cal and Noa have a frightening encounter on the journey north. Connor must reach and escort them.',[
 P('north','Read the visitors’ emergency message','cal',['Cal: “We need help getting the family somewhere safe.”']),
 V('north','van','Collect the equipment hauler'),
 D('highway','Reach the expressway staging checkpoint',215,50),
 T('highway','noa','Check on the arrivals',['Noa: “We’re all here. Just get us out of this.”']),
 D('safe','Escort the visitors to safety',120,45)
 ]),
m(21,'Cold Storage','nico','North Street',
 'The North Street warehouse becomes the setting for a decisive conversation.',[
 D('north','Return to the commercial depot'),
 W('north','equipment',2,'Secure the legitimate equipment','nico'),
 P('north','Answer the Brass’s call','brass',['The Brass: “We should settle this.”','Connor: “Then we settle it without dragging anybody else in.”']),
 T('north','nico','Prepare for the final meeting',['Nico: “One more conversation. Then we go home.”'])
 ]),
m(22,'High Roller Protocol','wes','Parcel 5',
 'Wes connects Connor with the fictional casino’s decision-makers; the crew seeks a final reckoning.',[
 D('casino','Travel to the casino exterior staging point'),
 T('casino','wes','Meet Wes',['Wes: “Whatever happens, leave my colleagues out of it.”']),
 W('casino','documents',1,'Collect the fictional meeting papers'),
 C('casino','brass','Hear the financiers’ demands',['Representative: “There’s a balance outstanding.”','Connor: “There’s a limit to what we will do.”'],['Request a settlement','Reject the new terms'])
 ]),
m(23,'The Subterranean Vault','nico','Parcel 5 underground (future set)',
 'The crew’s capital and the ledger converge at the casino. This outdoor staging scene stands in for the future vault interior.',[
 T('casino','nico','Meet the partner at the exterior staging area',['Nico: “We need the papers and a way out.”']),
 W('casino','ledger',1,'Recover the story ledger'),
 W('casino','documents',2,'Recover the disputed story records','wes'),
 D('safe','Leave the confrontation and return to safety',125,50)
 ]),
m(24,'The Inner Loop Run','hank','Inner Loop',
 'A tense final road sequence tests the crew’s driving and teamwork.',[
 V('north','van','Collect the white hauler (prototype van)'),
 D('highway','Reach the first expressway staging checkpoint',170,55),
 D('winter','Reach the second road checkpoint',225,45),
 D('finale','Arrive at the final rendezvous',200,35),
 T('finale','hank','Make sure everyone arrived',['Hank: “That is enough driving for one lifetime.”'])
 ]),
m(25,'Clear Deed, Clean Slate','nico','Lake Ontario → Fairport',
 'Connor settles the conflict, chooses a return to ordinary work, and reunites the crew.',[
 T('finale','brass','Face the last negotiation',['The Brass: “So this is the end.”','Connor: “It should have ended before it started.”']),
 C('finale','nico','Choose the crew’s next chapter',['Nico: “No more secret deals. Just the business?”'],['Go back to honest work','Put family first and rebuild']),
 V('finale','pickup','Collect the original blue work rig'),
 D('dispatch','Bring the rig back to the operations staging point',0,45),
 T('dispatch','lena','Return home',['Lena: “You’re home.”','Connor: “It’s all downhill from here. For once, the easy kind.”'])
 ])
]);
