// Optional missions derived from Section 8 of the canonical Story Bible.
// Coordinates are game metres (EPSG:32618 origin in world_store.py); public-facing
// footways/pedestrian paths from the published map, release f1eb4fb7f0.
// They are authored fictional game encounter props and characters, not real vendors.
// Runtime must still resolve each point on loaded walkable non-vehicle terrain.
const p=(x,y)=>[x,y];
const pick=(at,text,prop='crate')=>({type:'pickup',at,text,prop});
const place=(at,text,prop='crate')=>({type:'place',at,text,prop});
const inspect=(at,text,lines,prop='card')=>({type:'inspect',at,text,lines,prop});
const quiz=(at,text,options,correct,prop='card')=>({type:'choice',at,text,options,correct,prop});
const visit=(at,text)=>({type:'walk',at,text});
const frame=(at,text,look)=>({type:'frame',at,text,look});
const game=(at,text)=>({type:'activity',at,text});
const base=(id,title,locale,contact,at,summary,reward,token,steps,requires=null)=>({id,title,locale,contact,at,summary,reward,token,steps,requires});
const ash=p(605,1380.4),falls=p(-1426.2,938.6),landing=p(12343.8,-6250),lift=p(12361.2,-6056.6),schoen=p(6585.3,-7053.8),
 beach=p(-591.4,11861.4),bay=p(6652,3901.7),plaza=p(-748.2,455.5),highland=p(-947.5,-2628.7),ball=p(-2302.3,519.3),strong=p(-110.3,166.4),
 webster=p(13661.2,6183),henrietta=p(-1096.1,-7299.4),park=p(1354.4,-531.1),history=p(-1447.6,944.4),east=p(2296.9,-580.1),cobbs=p(2640.8,-1603.4);
export const SIDE_MISSIONS=[
 base('SM01','Plate Expectations','Rochester Public Market','Market event helper',ash,
  'The event starts soon. Can you help sort the demonstration food-stall supplies?',65,'Garbage Plate souvenir',[
   pick(p(604.5,1389.3),'Collect the labeled red supply box','redCrate'),
   place(p(605.7,1361.6),'Carry the red box to the sorting station','redCrate'),
   quiz(p(627.8,1360.1),'Order card says: extra home fries, no onions. Which tray matches?', ['Extra home fries, no onions','Extra onions, no fries','No home fries, extra onions'],0),
   pick(p(641.9,1356.1),'Collect the second display box','crate'),place(ash,'Return the display box to the market helper','crate')
 ]),
 base('SM02','What a Kodak Moment','High Falls public overlook','Amateur photographer',falls,
  'Help frame two signature Rochester skyline views. Look toward the named landmark and press interact to record the composition.',55,'Scenic viewpoint stamps',[
   frame(p(-1428.8,946.9),'Align the camera toward Kodak Tower',p(-1957,966)),
   frame(p(-1444.1,940.4),'Turn back toward downtown / the Liberty Pole',p(-690,512))
 ]),
 base('SM03',"One Man’s Trash",'Fairport village landing','Community cleanup volunteer',landing,
  'One-off neighborhood clean-up: sort two donated items. No business career or company rating.',60,'Community cleanup badge',[
   pick(p(12345.4,-6259),'Collect the donated wood crate','crate'),
   place(p(12327.8,-6258.3),'Carry the wood crate to the reuse display','crate'),
   pick(p(12322.8,-6229.3),'Collect the metal scrap sample','metal'),
   place(p(12334.7,-6206),'Place the sample at the metal recycling display','metal'),
   visit(landing,'Return to the community volunteer')
 ]),
 base('SM04','Lift Happens','Fairport canal promenade near the lift bridge','Event coordinator',lift,
  'The fictional festival needs decorations placed at three canal-side spots. This first activity uses hand-carried props; it does not operate the bridge or include a cart controller.',45,'Festival badge',[
   pick(lift,'Collect the first pennant box','redCrate'),place(p(12354.6,-6050.6),'Place the first pennant box','redCrate'),
   pick(p(12345.1,-6048.8),'Collect a second decoration','crate'),place(p(12355,-6027.5),'Place the second decoration','crate'),
   visit(lift,'Check in at the event coordinator')
 ]),
 base('SM05','Flour Power','Schoen Place / Erie Canal promenade, Pittsford','Fictional cafe worker',schoen,
  'Two boxes were mixed up. Read their labels and deliver them to the marked game stalls along the canal.',55,'Flour sack artwork',[
   quiz(p(6592.8,-7069),'A box labeled FLOUR belongs at which fictional station?', ['Baking table','Flower display','Ticket booth'],0,'crate'),
   pick(p(6592.8,-7069),'Collect the flour box','crate'),place(p(6572.9,-7029.4),'Deliver to the baking-table marker','crate'),
   pick(p(6566.8,-7019.8),'Collect the decoration box','redCrate'),place(schoen,'Deliver the decoration box to the cafe worker','redCrate')
 ]),
 base('SM06',"Gone Fishin’",'Ontario Beach Park boardwalk','Fictional hobby angler',beach,
  'Try a fictional catch-and-release fishing skill challenge.',50,'Fishing challenge trophy',[game(beach,'Start the fishing minigame')],'minigame'),
 base('SM07','Float Your Boat','Irondequoit Bay public-facing park trail','Boating club volunteer',bay,
  'Fictional 3D boating practice: steer between five buoy pairs and stop in the finish circle. No real-map boat physics or navigation.',70,'Boat trial badge',[game(bay,'Start the buoy practice course')],'outdoor'),
 base('SM08','Roc the Block','Parcel 5 downtown public area','Fictional stage musician',plaza,
  'Help with the imaginary local show through a playable original rhythm challenge.',45,'Music challenge trophy',[game(plaza,'Start the rhythm minigame')],'minigame'),
 base('SM09','Flower City Fever','Highland Park public approach','Fictional garden volunteer',highland,
  'Visit the harmless authored plant-exhibit cards, identify the labeled displays, and collect the set. Actual landscape photos/arrangement remain future refinements.',45,'Flower City badge',[
   inspect(p(-957.5,-2625.6),'Read the lilac display card',['Lilacs: clusters of small flowers, a familiar Flower City emblem.'],'flower'),
   quiz(p(-965.2,-2622.8),'Which display shows purple clusters?', ['Lilac display','Tulip display','Fern display'],0,'flower'),
   inspect(p(-977,-2628.9),'Read the fern display card',['Ferns have fronds rather than blossoms.'],'flower'),
   quiz(p(-1007.4,-2632),'Which label belongs on a display with fronds?', ['Tulip','Fern','Daisy'],1,'flower'),visit(highland,'Return to the garden volunteer')
 ]),
 base('SM10','Take Me Out to the ROC','Innovative Field neighborhood public sidewalks','Fictional ballplayer',ball,
  'Play a small timing-based baseball challenge at an authored game practice station.',55,'Baseball challenge trophy',[game(ball,'Start the batting minigame')],'minigame'),
 base('SM11','Arcade Archaeology','The Strong museum district, South Union Street','Fictional game collector',strong,
  'The collector brought an original pocket arcade puzzle. Beat it and earn a fictional cartridge.',50,'Vintage arcade cartridge',[game(strong,'Start the original arcade minigame')],'minigame'),
 base('SM12','Snow Business','Webster village public meeting point','Fictional groundskeeper',webster,
  'Winter clean-up circuit. Drive a fictional overhead snow-clearance practice course with coverage scoring.',65,'Snow challenge badge',[game(webster,'Start the snow-clearance driving course')],'outdoor'),
 // Public town trail approach verified on the named Sherwood Fields Trail, not inside a business.
 // Same Salt Road corridor in Penfield; this is a fictional tabletop activity, not Wilbert's premises.
 base('SM13','Piece by Piece','Penfield / Salt Road corridor, Sherwood Fields public approach','Fictional hobby mechanic',p(15162.704,-2838.274),
  'Meet the hobby mechanic for a fictional parts-counter challenge: match illustrated body-panel silhouettes against the model-category order cards, then exchange three game tokens. No real shop or scrapyard access.',50,'Parts identification trophy',[game(p(15162.704,-2838.274),'Start the body-panel matching challenge')],'minigame'),
 base('SM14','Fastest in the 585','Henrietta public meeting point','Fictional driving instructor',henrietta,
  'Time trial, precision braking and parking. Fictional overhead driving practice on an authored closed course; no racing on normal public roads.',80,'Driving challenge trophy',[game(henrietta,'Start the closed-course driving trial')],'outdoor'),
 base('SM15','Here, Kitty Kitty','Park Avenue public sidewalks','Worried fictional pet owner',park,
  'Find a lost imaginary cat by following the local clue cards and bringing its toy to the meeting point.',45,'Pet helper badge',[
   inspect(p(1345.8,-527.3),'Check the first clue',['A bell jingled toward the next marked sidewalk spot.'],'card'),
   inspect(p(1352,-548.8),'Listen at the second clue',['A small mew near the other marked spot. No need to enter anyone’s yard.'],'card'),
   pick(p(1347.7,-560),'Collect the lost cat’s toy','toy'),place(park,'Return the toy to the owner at the public marker','toy')
 ]),
 base('SM16','The Missing History','High Falls public overlook and riverwalk','Fictional local history enthusiast',history,
  'Assemble a fictional Rochester historical display from labeled postcards. Public paths only.',60,'Rochester timeline set',[
   inspect(p(-1451.8,936.6),'Read postcard A',['A: The Erie Canal era predates Kodak Tower.'],'card'),
   inspect(p(-1462.3,954.7),'Read postcard B',['B: Industrial Rochester grew around water power.'],'card'),
   quiz(p(-1477.3,942.8),'Which postcard belongs earlier in an industrial timeline?', ['Erie Canal era','Kodak Tower era'],0),
   visit(history,'Return to the history enthusiast')
 ]),
 base('SM17','A Little Patience','East Avenue public art-walk setting','Fictional artist',east,
  'Help make an original display, carry two small art props, and choose a title.',45,'Original gallery artwork',[
   pick(p(2287.7,-581.3),'Collect the first abstract art panel','art'),place(p(2306.3,-565.2),'Set the first display panel','art'),
   pick(p(2280.3,-555),'Collect the second panel','art'),place(east,'Set the second display panel','art'),
   quiz(east,'Pick an original title for the art display',['A Rochester Afternoon','The Very Serious Rectangle','Art with a Side of Home Fries'],null,'art')
 ]),
 base('SM18','ROC Solid','Cobbs Hill public-facing paths','Fictional fitness instructor',cobbs,
  'Complete the on-foot circuit in 90 seconds after passing the first marker. Precision vaults and authored balance obstacles remain future additions.',50,'Fitness circuit badge',[
   visit(p(2639,-1613.9),'Reach checkpoint 1 on foot'),visit(p(2631,-1646.6),'Reach checkpoint 2 on foot'),
   visit(p(2625.7,-1659.5),'Reach checkpoint 3 on foot'),visit(cobbs,'Finish the circuit with the instructor')
 ])
,
 {...base('SM19','Special Delivery','Rochester Public Market public event area','Community supply helper',ash,
   'Help move two fictional community-event supply boxes to the labeled staging area. No private mail, addresses or real delivery schedule.',35,'Community delivery badge',[
   pick(p(604.5,1389.3),'Pick up a marked event supply box','crate'),place(p(605.7,1361.6),'Set it on the event supply marker','crate'),
   pick(p(627.8,1360.1),'Collect the second event box','redCrate'),place(ash,'Return it to the community staging marker','redCrate')
 ]),workerRoles:['mail','parcel','supply']},
 {...base('SM20','Leaf It Better','Highland Park public approach','Park helper',highland,
   'Gather the two game-only garden demonstration items and place them at the volunteer station.',30,'Park helper badge',[
   pick(p(-957.5,-2625.6),'Collect the green garden-sample box','crate'),place(highland,'Take it to the volunteer station','crate'),
   pick(p(-977,-2628.9),'Collect the labeled garden display','flower'),place(highland,'Return the display to the station','flower')
 ]),workerRoles:['landscaping','parks','leaf','sweeper']},
 {...base('SM21','ROC at Work','Fairport canal promenade','Community event maintenance helper',lift,
   'Help a make-believe neighborhood event by arranging two demonstration signs on marked public paths. No real worksite or infrastructure operation.',35,'Community maintenance badge',[
   pick(lift,'Collect a labeled demonstration sign','card'),place(p(12354.6,-6050.6),'Set the first sign at the display marker','card'),
   pick(p(12345.1,-6048.8),'Collect a second display sign','card'),place(p(12355,-6027.5),'Set the second sign at the marker','card')
 ]),workerRoles:['construction','utility','salt']},
 {...base('SM22','Sort It Out','Fairport village landing','Community recycling helper',landing,
   'Carry two game-only demonstration recycling samples to the reuse display. One-off optional volunteer task, not a business career.',30,'Recycling helper badge',[
   pick(p(12345.4,-6259),'Pick up a labeled wood-sample box','crate'),place(p(12327.8,-6258.3),'Set the sample at the reuse display','crate'),
   pick(p(12322.8,-6229.3),'Pick up a labeled metal sample','metal'),place(p(12334.7,-6206),'Set the sample at recycling display','metal')
 ]),workerRoles:['refuse']},
 {...base('SM23','On the Road Again','Penfield public trail approach','Roadside volunteer',p(15162.704,-2838.274),
   'Brief fictional parts-counter identification challenge with game tokens, not actual road repairs.',35,'Roadside helper badge',[
   quiz(p(15162.704,-2838.274),'Which illustrated game token is labelled roadside assistance?', ['Roadside assistance','Concert ticket','Garden display'],0,'card')
 ]),workerRoles:['tow']}
];
SIDE_MISSIONS.find(m=>m.id==='SM18').timeLimit=90;
export const sideById=id=>SIDE_MISSIONS.find(m=>m.id===id)||null;
export const sideAvailable=(mission,activities=new Set())=>!!mission?.at&&!!mission.steps.length&&(!mission.requires||['minigame','outdoor'].includes(mission.requires)&&activities.has(mission.id));
export const sidePendingReason=m=>({boat:'Boat controller and course not verified.',snow:'Snow coverage challenge not built.',site:'Safe mapped encounter site and panel set not verified.',closedCourse:'Closed-course geometry not verified.',minigame:'Minigame unavailable in this build.',outdoor:'Driving activity unavailable in this build.'}[m.requires]||'Encounter not built.');
