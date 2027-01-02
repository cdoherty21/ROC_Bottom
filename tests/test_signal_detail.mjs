// What hangs on signal poles: turn signs only from real turn lanes, sensible spacing, repeatable choices.
import assert from 'node:assert/strict';
import {onlyTurns, armLayout, chance, downtown, routePlate, signsFor, publicSignRoad, speedLimitMPH, rightNoParking, planLocalSigns, LOCAL_SIGN_BUDGET, LOCAL_SIGN_MOUNT, localSignMount} from '../signal_detail.mjs';
const e = (tags, o = {}) => ({driveTags: tags, pts: [[0, 0], [0, 10]], ...o});
assert.deepEqual(onlyTurns(e({}, {oneway: true})), {left: false, right: false});
assert.deepEqual(onlyTurns(e({'turn:lanes': 'left||'}, {oneway: true})), {left: true, right: false});
assert.deepEqual(onlyTurns(e({'turn:lanes': 'left;through|right'}, {oneway: true})), {left: false, right: true}, 'a shared lane is not turn-only');
assert.deepEqual(onlyTurns(e({'turn:lanes:forward': 'left|none'})), {left: true, right: false});
assert.deepEqual(onlyTurns(e({'turn:lanes:forward': 'left|none'}, {reversed: true})), {left: false, right: false}, 'the other direction has its own tag');
assert.deepEqual(onlyTurns(e({'turn:lanes:forward': 'left'})), {left: false, right: false});
for (const L of [2.5, 3.4, 4.6, 5.5, 6.2]) for (const w of [0, 1.2, 2.1, 3.6]) {
  const a = armLayout(L, w); assert(a.far > 0 && a.far < L && a.tip > a.only && a.only > a.far + .6);
  if (a.near) assert(a.far - a.near > .9 && a.near > .5, `heads overlap at ${L}/${w}`);
  if (a.name?.between) assert((a.far - a.near - w) / 2 > .35, 'the name sign clears both signals');
}
assert.equal(chance(12.2, 5), chance(12.4, 5)); assert(chance(1, 2) >= 0 && chance(1, 2) < 1); assert(downtown(-700, 200) && !downtown(12340, -6200));
const south = {name: 'Chestnut Street', pts: [[-560, 60], [-570, 20]]}, north = {...south, pts: [...south.pts].reverse()};
assert.equal(routePlate(south, 'E Broad St').route, '490'); assert.equal(routePlate(north, 'E Broad St'), null); assert.equal(routePlate({...south, name: 'Elm Street'}, 'Broad St'), null);
assert.deepEqual(signsFor(south, 'E Broad St'), {left: true, right: false}); assert.deepEqual(signsFor(north, 'E Broad St'), {left: false, right: false});
console.log('signal details ok');


// Named, uncontrolled four-way and explicit *unitful* road metadata.
const tags=(driveTags={},o={})=>({name:'East Lake Road',highway:'residential',driveTags,...o});
assert.equal(speedLimitMPH(tags({maxspeed:'30 mph'})),30);
assert.equal(speedLimitMPH(tags({maxspeed:'50'})),null,'unitless OSM is km/h, not US mph');
assert.equal(speedLimitMPH(tags({maxspeed:'35 mph','maxspeed:conditional':'25 mph @ (Mo-Fr)'})),null);
assert.equal(speedLimitMPH(tags({maxspeed:'35 mph','maxspeed:backward':'25 mph'},{reversed:true})),25);
assert.equal(speedLimitMPH(tags({maxspeed:'signals'})),null);
assert.equal(rightNoParking(tags({'parking:right':'no'})),false);
assert.equal(rightNoParking(tags({'parking:right:restriction':'no_parking'})),true);
assert.equal(rightNoParking(tags({'parking:right:restriction':'no_parking'},{reversed:true})),false);
assert.equal(rightNoParking(tags({'parking:right:restriction':'no_parking','parking:right:restriction:conditional':'no_parking @ (Sa)'})),false);
assert.equal(rightNoParking(tags({'parking:left:restriction':'no_parking'},{reversed:true})),true);
assert.equal(rightNoParking(tags({'parking:lane:both':'no_parking'})),true);
for(const driveTags of [{access:'private'},{bridge:'yes'},{tunnel:'yes'},{layer:1},{vehicle:'no'}])assert.equal(publicSignRoad(tags(driveTags)),false);
assert.equal(publicSignRoad(tags({}, {highway:'service'})),false);
function intersection(x=0,y=0,ctl='priority'){
 const n={k:x+':'+y,x,y,ctl:{kind:ctl},in:[],out:[]},nodes=[n];
 for(const [i,dx,dy,name] of [[0,1,0,'East Lake Road'],[1,0,1,'North Oak Street'],[2,-1,0,'East Lake Road'],[3,0,-1,'North Oak Street']]){
  const q={k:(x+dx*90)+':'+(y+dy*90),x:x+dx*90,y:y+dy*90,in:[],out:[],ctl:null};
  const a={id:i*2,road:'osm-way-'+i,from:n,to:q,pts:[[x,y],[q.x,q.y]],len:90,half:4.5,highway:'residential',name,driveTags:i===0?{maxspeed:'30 mph','parking:right:restriction':'no_parking'}:i===2?{maxspeed:'45'}:{}};
  const b={...a,id:a.id+1,from:q,to:n,pts:[...a.pts].reverse(),reversed:true};
  n.out.push(a);n.in.push(b);q.in.push(a);q.out.push(b);nodes.push(q);
 }
 return nodes;
}
const graph={nodes:new Map(intersection().map(n=>[n.k,n]))},at={x:0,y:0};
const support=(x,y)=>Math.abs(x)>4.8&&Math.abs(y)>4.8?9+.001*x:null;
const result=planLocalSigns({graph,at,support});
assert.equal(result.stats.priorityNamed,1);
assert.equal(result.stats.priorityPlaced,1);
assert.equal(result.stats.explicitMPH,1);
assert.equal(result.stats.explicitNoParking,1);
assert.equal(result.stats.regulatoryPlaced,1);
assert.deepEqual(result.posts.map(p=>p.kind).sort(),['regulatory','street-name']);
for(const p of result.posts){assert.equal(p.z,support(p.x,p.y));assert.ok(Math.abs(p.x)>4.8&&Math.abs(p.y)>4.8);}
const reg=result.posts.find(p=>p.kind==='regulatory');
assert.equal(reg.mph,30);assert.equal(reg.noParking,true);assert.equal(reg.source,'osm-explicit-tags-estimated-post');
assert.ok(reg.y<0&&reg.x>0,'right-hand road side');assert.ok(Math.abs(reg.heading+Math.PI/2)<1e-9,'faces arriving traffic');
const name=result.posts.find(p=>p.kind==='street-name');assert.deepEqual(name.names.map(n=>n.name).sort(),['East Lake Road','North Oak Street']);
assert.deepEqual(planLocalSigns({graph,at,support}),result,'stable repeat');
assert.equal(planLocalSigns({graph,at,support:()=>null}).posts.length,0,'unsupported candidate omitted');
assert.equal(planLocalSigns({graph,at,support,existing:()=>true}).posts.length,0,'source/other sign takes priority');
assert.equal(planLocalSigns({graph:{nodes:new Map(intersection(0,0,'signal').map(n=>[n.k,n]))},at,support}).posts.some(p=>p.kind==='street-name'),false);
const dense={nodes:new Map(Array.from({length:30},(_,i)=>intersection((i%6-3)*16,Math.floor(i/6-2)*16)).flat().map(n=>[n.k,n]))};
for(const low of [true,false]){
 let supportCalls=0;
 const p=planLocalSigns({graph:dense,at,low,support:()=>{supportCalls++;return 3;}});
 assert.ok(p.posts.length<=LOCAL_SIGN_BUDGET[low?'low':'auto']);
 assert.equal(supportCalls,p.stats.supportChecks);assert.ok(supportCalls<=p.stats.supportBudget);
}
console.log('source-aware local signage placement and budgets ok');

const mount=LOCAL_SIGN_MOUNT;
const regMount=localSignMount(false);
assert.ok(regMount.offset-mount.bodyHalf>mount.poleRadius,'regulatory plate back is ahead of pole');
assert.ok(regMount.offset+.014>mount.poleRadius,'front lettering ahead of pole');
const blade1=localSignMount(true,0),blade2=localSignMount(true,1);
assert.equal(blade1.poleTop,mount.bladeBottom);
assert.ok(Math.abs(blade1.bracketY+blade1.bracketH/2+mount.bladeHeight/2)<1e-9,'bracket stops at blade bottom');
assert.ok(Math.abs(blade2.bracketY+blade2.bracketH/2+mount.bladeHeight/2)<1e-9,'upper bracket stops at blade bottom');
assert.ok(mount.bladePitch>mount.bladeHeight,'cross blades have no intersecting surfaces');
