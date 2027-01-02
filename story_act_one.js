// Browser implementation of Act I only. The canonical Google Doc mirror remains
// the sole screenplay; these are play objectives and short in-game dialogue cues.
// Legacy previews keep their original IDs/save key. New canonical state is separate.
export const ACT_ONE_KEY='roc.story.act1.v1';
const site=(road,walk,heading,street,label)=>({road,walk,heading,street,label,canonical:label,provisional:false});
// Public mapped approaches in the retained release. User-designated story locations
// use existing public mapped geometry; the characters, lots, and events are fictional.
// Rossman Drive: NYS geocoder 100 match, mapped house footprint contains the
// address point; Census street geocoder independently confirms the approach.
export const MARIO_LAWN=Object.freeze({footprint:"msft-global-6083fb436a5d35d46cb1",roadId:"osm-way-20131971",
  cars:Object.freeze([{x:7028.8,y:3195.8,heading:-.047866,model:"sedanM",paint:0x234b6b},{x:7036.4,y:3195.8,heading:-.047866,model:"crossover",paint:0xb3b5b8}])});
export const ACT_ONE_SITES=Object.freeze({
  a1Home:site([9743.66,-6073.38],[9742.6,-6067.98],.1933,'Crescent Road, Fairport','Fairport home (fictional scene)'),
  a1Depot:site([-57.98,2019.22],[-49.79,2015.49],1.1439,'North Street','Restaurant equipment depot (fictional gameplay)'),
  a1Freight:site([-5010.27,5330.90],[-5019.26,5331.14],-1.5974,'Greece · Route 104 corridor','Commercial delivery bay (fictional)'),
  a1Pittsford:site([5866.73,-6973.98],[5858.9,-6969.54],-2.0872,'Pittsford village area','Pittsford cleanout (fictional set)'),
  a1Irondequoit:site([1769.57,4944.05],[1769.57,4955.05],.0002,'Irondequoit · Ridge Road area','Foreclosed estate (fictional set)'),
  a1Pete:site([1207.93,4948.30],[1210.10,4939.56],.2428,'Irondequoit · Ridge Road area','Pete’s meeting spot (fictional)'),
  a1Mario:site([7045.47,3181.513],[7040.8,3192.7],-.047866,'Rossman Drive, Webster','Mario’s front-lawn dealership (fictional set)'),
  a1RecoveryA:site([9148.69,2819.53],[9157.68,2819.21],-1.6065,'Webster area','Vehicle challenge A (fictional arena)'),
  a1RecoveryB:site([9171.30,3461.15],[9180.29,3460.90],-1.5992,'Webster area','Vehicle challenge B (fictional arena)'),
  a1Casino:site([-735.31,439.88],[-726.67,442.40],-1.2868,'Downtown · Parcel 5','Genesee Crown (fictional casino)')
});
const talk=(site,actor,text,lines)=>({type:'talk',site,actor,text,lines});
const car=(site,kind,token,text)=>({type:'vehicle',site,kind,token,text});
// Opt-in only for ordinary transport after all mission-critical actions.
const drive=(site,text,transit=false)=>({type:'drive',site,text,limit:0,minHealth:0,...(transit?{transit:true}:{})});
const work=(site,prop,count,text,actor)=>({type:'work',site,prop,count,text,actor});
const call=(site,actor,text,lines)=>({type:'call',site,actor,text,lines});
const fight=(site,actor,count,text)=>({type:'fight',site,actor,count,text});
const scene=(site,actor,scene,text,lines=[])=>({type:'scene',site,actor,scene,text,lines});
const mission=(id,title,day,hour,contact,region,summary,reward,steps)=>({id,title,act:1,canonical:true,identity:'act1:'+id,day,hour,contact,region,summary,reward,steps});
export const ACT_ONE=Object.freeze([
  mission(1,'Morning Shift & Commercial Freight',1,7.5,'lena','Fairport → North Street → Greece','A normal workday, until Pete calls about a cleanout.',280,[
    talk('a1Home','lena','Say goodbye to Lauren',['Lauren: Have a good day at work. Don’t forget to eat.','Connor: I won’t. See you tonight.']),
    talk('a1Home','wes','Talk with Wilkie before leaving',['Wilkie: What the hell are you still doing here?','Connor: Getting my ass to work.']),
    car('a1Home','sedan','act1:1:commute','Collect Connor’s sedan'),
    drive('a1Depot','Drive to the North Street depot'),
    talk('a1Depot','customer','Clock in for the delivery shift',['Dispatcher: Morning. Two loads for the Greece run.','Connor: Let’s get this shit done.']),
    car('a1Depot','van','act1:1:freight','Collect the equipment hauler'),
    work('a1Depot','equipment',2,'Prepare the restaurant equipment','customer'),
    drive('a1Freight','Drive the delivery to Greece'),
    work('a1Freight','equipment',2,'Unload the marked equipment','customer'),
    talk('a1Freight','customer','Confirm the delivery',['Receiver: That’s everything. Thanks.','Connor: One less thing to deal with.']),
    drive('a1Depot','Return the equipment hauler to North Street',true),
    call('a1Depot','broker','Answer Pete’s call after the shift',['Pete: Connor, I got a good one for you guys after work.','Pete: Waste Ninjas wanted it, but I gave it to you and DiLeo. You guys good for tonight?','Connor: Yeah, I’ll call Anthony when I’m fucking done here.'])
  ]),
  mission(2,'After Hours: Garbage Gladiators',1,17.5,'nico','Fairport → Pittsford → Fairport','The crew takes Pete’s cleanout. The rival team has another idea.',340,[
    drive('a1Home','Head back toward Fairport after work',true),
    talk('a1Home','nico','Meet Anthony',['Anthony: Pete tell you about the hot tub?','Connor: Yeah. Of course it’s a fucking hot tub.']),
    car('a1Home','pickup','act1:2:gladiators','Collect the blue Garbage Gladiators pickup'),
    work('a1Home','trailer',1,'Prepare the dump trailer (abstract work interaction)','nico'),
    drive('a1Pittsford','Drive to the fictional Pittsford cleanout'),
    work('a1Pittsford','scrap',2,'Start the marked junk loading','nico'),
    talk('a1Pittsford','rival','The Waste Ninjas interrupt',['Waste Ninja: Pete gave you our job.','Anthony: It’s a cleanout, not a turf war.','Connor: We’re here to work. What’s your fucking problem?']),
    fight('a1Pittsford','rival',2,'Win the scripted unarmed encounter'),
    call('a1Pittsford','broker','Call Pete about the confrontation',['Connor: Pete, what the fuck was that? The Waste Ninjas just showed up at our job.','Anthony: We’re working, and now we’ve got some idiots trying to fight us over a hot tub.','Pete: Boys, boys, are you all right? Seriously, I’m sorry. I didn’t think they’d make it your problem.','Pete: Tomorrow I got another one for you. Irondequoit. Easy money.','Anthony: Pete, you said that about this one.','Pete: Yeah, well. Can’t win ’em all. I’ll text you the details.']),
    work('a1Pittsford','scrap',2,'Finish clearing the property','nico'),
    drive('a1Home','Return home after the job'),
    talk('a1Home','nico','Wrap up the day',['Anthony: No more surprises today, please.','Connor: Tomorrow. Irondequoit. Let’s hope Pete’s right.'])
  ]),
  mission(3,'The Irondequoit Estate',2,8.5,'broker','Fairport → Irondequoit','A foreclosed-house cleanout changes everything.',200,[
    talk('a1Home','nico','Meet Anthony for the next-day cleanout',['Anthony: Another day, another house.','Connor: Hopefully fewer fuckin’ ninjas.']),
    car('a1Home','pickup','act1:3:estate','Collect the work pickup'),
    drive('a1Irondequoit','Drive to the fictional Irondequoit estate',true),
    work('a1Irondequoit','scrap',3,'Clear the marked basement junk','nico'),
    scene('a1Irondequoit','nico','discovery','Discover the cash and ledger (cinematic)',['Anthony: Connor. Come look at this.','Connor: What the fuck?']),
    drive('a1Pete','Bring the discovery to Pete'),
    talk('a1Pete','broker','Ask Pete what to do with the discovery',['Connor: Pete. Look what we fucking found. What are we supposed to do with this?','Pete: Holy shit, boys. Two hundred and fifty grand? If it were me, I’d be tempted to keep it.','Pete: But somebody’s gonna come looking for that. Be ready to give it back if they do. Go see Mario.','Anthony: Mario? That’s your answer?','Pete: Well, that’s the guy I’d call.']),
    drive('a1Home','Return to Fairport and end the day',true)
  ]),
  mission(4,'The Front Yard Dealership',3,10,'mick','Webster','Ryan recognizes the money. Mario’s reckless suggestion sends the crew on two fictional car-recovery assignments.',500,[
    car('a1Home','sedan','act1:4:visit','Collect a sedan for the trip to Mario'),
    drive('a1Mario','Travel to Mario’s fictional dealership',true),
    talk('a1Mario','mick','Meet Mario',['Mario: Look who’s here! You boys in the market for something?','Anthony: We’ve got a question for you.']),
    talk('a1Mario','brick','Ryan recognizes the ledger',['Anthony: Pete sent us to a cleanout in Irondequoit. Two hundred and fifty grand, just sitting there with this book.','Ryan: Wait. Irondequoit? There was a ledger with it?','Connor: Yeah. Why?','Ryan: That’s Buffalo Brass money. Boys, you have no idea what you just walked into. Listen, I’ll try to keep it quiet. Don’t make me regret it.']),
    talk('a1Mario','mick','Hear Mario’s terrible idea',['Mario: Oh, this just got a lot more complicated. Or you could go to the Genesee Crown and try to double it.','Mario: Come help me with a couple of cars first. I’ll pay you a little cash in case your luck goes sideways.','Anthony: That’s probably the worst advice I’ve ever heard. What time does the casino open?']),
    drive('a1RecoveryA','Visit the first fictional vehicle objective'),
    talk('a1RecoveryA','customer','Begin Mario’s first scripted confrontation',['Client: Mario sent you?','Connor: Yeah. Let’s get this over with.']),
    fight('a1RecoveryA','customer',1,'Resolve the first scripted unarmed encounter'),
    car('a1RecoveryA','sedan','act1:4:recoveredA','Collect the designated game sedan'),
    drive('a1Mario','Return the designated sedan to Mario'),
    talk('a1Mario','mick','Check in with Mario',['Mario: That was one. One more and you boys are done.']),
    car('a1Mario','sedan','act1:4:loaner','Collect Mario’s loaner for the next objective'),
    drive('a1RecoveryB','Visit the second fictional vehicle objective'),
    fight('a1RecoveryB','customer',1,'Resolve the second scripted unarmed encounter'),
    car('a1RecoveryB','suv','act1:4:recoveredB','Collect the designated game SUV'),
    drive('a1Mario','Return the designated SUV to Mario'),
    talk('a1Mario','mick','Collect Mario’s payment',['Mario: There you go, boys. Don’t spend it all in one place.','Connor: Yeah, about that.'])
  ]),
  mission(5,'Always Double Your 11s',3,19.5,'nico','Downtown · Genesee Crown','The crew visits the casino. One scripted hand changes the course of their lives.',0,[
    talk('a1Mario','nico','Meet Anthony before the casino trip',['Anthony: We really doing this?','Connor: Apparently this is our plan. I know.']),
    car('a1Mario','sedan','act1:5:casino','Collect the sedan'),
    drive('a1Casino','Drive to the Genesee Crown',true),
    talk('a1Casino','wes','Meet Wilkie at the fictional casino',['Wilkie: Well, shit, you two. What are you doing here?','Connor: Just dropping in.']),
    scene('a1Casino','nico','casino','Watch the fixed final-hand cinematic',['Anthony: Always double your 11s!','Connor: Never say that to me again.']),
    talk('a1Casino','nico','Leave the casino with Anthony',['Anthony: It’s gone. All of it.','Connor: Two hundred and fifty fucking grand.','Anthony: What are we going to do?','Connor: I don’t know.'])
  ])
]);
// Narrative assets/debt never use the player's optional wallet. Derived from
// the exact canonical checkpoints, not from player cash or a casino RNG.
export function actOneBalance(s){
  const index=Number.isInteger(s?.index)?s.index:0,step=Number.isInteger(s?.step)?s.step:0;
  const discovered=index>2||(index===2&&s.active&&step>4),identified=index>3||(index===3&&s.active&&step>3),lost=index>4||(index===4&&s.active&&step>4);
  return {discovered,identified,lost,ledger:discovered,storyCash:discovered&&!lost?250000:0,debt:lost?250000:0};
}
export const ACT_ONE_CINEMATICS=Object.freeze({
  discovery:[
    {art:'basement',title:'Behind the last box',subtitle:'IRONDEQUOIT · DAY TWO',lines:['A heavy box shifts in the fictional basement.','Anthony: Connor. Come look at this.'],note:'The cleanout is interrupted by something neither of them expected.'},
    {art:'cash',title:'$250,000',subtitle:'CASH AND A LEDGER',lines:['Connor: What the fuck?','Anthony: That’s a lot more than a cleanout.'],note:'Narrative discovery only. The cash is not added to your free-roam wallet.'}
  ],
  casino:[
    {art:'cards11',title:'Always Double Your 11s',subtitle:'GENESEE CROWN · THE FINAL HAND',lines:['After the earlier losing hands, the boys face the last hand.','Anthony: Always double your 11s!'],note:'A predetermined story scene. No bets, random outcome or real-world money.'},
    {art:'cards21',title:'Dealer: 21',subtitle:'THE LAST CARD',lines:['The dealer turns the final card. Twenty-one.','The entire original $250,000 is gone.'],note:'The table falls silent.'},
    {art:'loss',title:'$250,000 owed',subtitle:'THE END OF ACT ONE',lines:['Connor: Never say that to me again.'],note:'The story debt is fixed; your personal wallet is unaffected.'}
  ]
});
