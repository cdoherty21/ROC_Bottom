import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {faceWeather,wearVertex,weatherAge} from '../facade_weathering_core.mjs';
const face={family:'commercial_historic',style:'fam_mill_red',a:[12,20],b:[26,20],base:36,height:9};
const old={id:'representative-old',tags:{start_date:'1890'}},newer={id:'representative-new',tags:{start_date:'2011'}};
const a=faceWeather(old,face), b=faceWeather(newer,face);
assert(a.strength>b.strength*4);assert.deepEqual(a,faceWeather(old,face));
assert.equal(weatherAge({architecture:{era:1900}},'unknown'),.78);assert.equal(weatherAge({tags:{start_date:'2015'}},'historic'),.1);
assert.equal(faceWeather(old,{...face,protectedModel:true}),null);
assert.equal(faceWeather(old,{...face,style:'glass'}),null);
assert.deepEqual(wearVertex(null,[0,0,0]),[0,0,0,0]);
const p=wearVertex(a,[12+a.anchor,37.2,-20]);assert.equal(p[0],120);assert.equal(p[1],0);assert.equal(p[2],Math.round(a.strength*1000));
let oldIvy=0,newIvy=0,partyIvy=0,upperIvy=0,shopIvy=0;const samples=3000;
for(let i=0;i<samples;i++){
 const f={id:'weather-'+i,tags:{start_date:'1911'}};
 const q=faceWeather(f,face);oldIvy+=q.ivyHeight>0;partyIvy+=faceWeather(f,{...face,adjacent:true}).ivyHeight>0;upperIvy+=faceWeather(f,{...face,ground:false}).ivyHeight>0;shopIvy+=faceWeather(f,{...face,allowIvy:false}).ivyHeight>0;
 newIvy+=faceWeather({...f,tags:{start_date:'2010'}},face).ivyHeight>0;
 assert(q.ivyHeight<=face.height-.24);assert(q.anchor>0&&q.anchor<14);
}
assert(oldIvy>samples*.12&&oldIvy<samples*.4,oldIvy);assert.equal(newIvy+partyIvy+upperIvy+shopIvy,0);
const sources=JSON.parse(fs.readFileSync(new URL('../cloud/medium/weathering-sources.json',import.meta.url))),asset=fs.readFileSync(new URL('../cloud/medium/facade-ivy.webp',import.meta.url));
assert.equal(createHash('sha256').update(asset).digest('hex'),sources.derivative.sha256);assert(asset.length<150000);assert.equal(sources.ivy.license,'CC0 1.0');
const manifest=JSON.parse(fs.readFileSync(new URL('../cloud/game_files.json',import.meta.url)));assert.equal(manifest['/medium/facade-ivy.webp'],'cloud/medium/facade-ivy.webp');
console.log(`Weathering evidence: ${oldIvy}/${samples} suitable old brick faces have deterministic ivy; clean modern/party/upper/protected faces are excluded. Compact weather input and CC0 atlas passed.`);
