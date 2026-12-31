import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseStoryBible,STORY_CATALOG,missionMenu,selectableMission,previewMissionFromQuery,previewURL,normalStoryURL} from '../story_menu.mjs';
import {storyMenuMarkup} from '../game_shell.js';
import {CAMPAIGN,CAST,CANONICAL_ROSTER,STORY_SITES} from '../story_campaign.mjs';
const headings='## **Act I: Fiction**\n# **Section 5: Master Campaign Outline**\n## **Prologue & Act I: Sample**\n### **Mission 01: Example**\nIgnore body content & personal data\n### **Mission 02: Future**\n# Section 6: Other\n### Mission 99: Ignore';
assert.deepEqual(parseStoryBible(headings),[{label:'Prologue & Act I',title:'Sample',missions:[{id:1,title:'Example'},{id:2,title:'Future'}]}]);
assert.throws(()=>parseStoryBible('No outline'));
assert.equal(parseStoryBible('# Section 5: Master Campaign Outline\n## Act I: Notes\n### Mission 01: Oh, Canada\\!')[0].missions[0].title,'Oh, Canada!');
const fresh=missionMenu(STORY_CATALOG,{index:0});
assert.equal(fresh.length,5);
const rows=fresh.flatMap(a=>a.missions),titles=rows.map(m=>m.title);
assert.equal(rows.length,25);assert.equal(titles[0],'Morning Shift & Commercial Freight');assert.equal(titles[1],'After Hours: Garbage Gladiators');
assert.equal(rows[0].status,'unavailable');assert.equal(rows[1].status,'unavailable');
const sourceCatalog=parseStoryBible(fs.readFileSync(new URL('../docs/STORY_BIBLE.md',import.meta.url),'utf8'));
for(const row of missionMenu(sourceCatalog).flatMap(a=>a.missions))if(row.available){
  const matching=CAMPAIGN.find(m=>m.id===row.id);assert.equal(matching.title,row.title);
}

assert.deepEqual(rows.filter(m=>m.available).map(m=>m.id),[3,4,5,6,7,8,10,12,14,15,16,17,20,22,24,25]);
assert.equal(rows.filter(m=>m.available).length,16);
assert.deepEqual(Object.keys(CAST),['nico','lena','rae','wes','broker','mick','jules','hank','zeke','cal','noa','brick','brass','rival','customer']);
assert.equal(CAST.nico.name,'Anthony "DiLeo" DiLeo');
assert.equal(CAST.brick.name,'Ryan "Headlocker" Haigh');
const registry=JSON.parse(fs.readFileSync(new URL('../characters.json',import.meta.url),'utf8'));
const registryNames=new Map(registry.characters.map(c=>[c.id,c.name]));
for(const [id,c] of Object.entries(CAST))assert.equal(c.name,registryNames.get(id),id+' display name must match corrected registry');
for(const name of ['Connor','Lauren','Lex','Wilkie','Pete the Gambler','Mario the Greek','Christian the Guido','Greg the Plower','Zach (Miami)','Jimmy','Nina','Sammy','Lola','Declan Callahan'])assert(CANONICAL_ROSTER.includes(name));
assert(CAMPAIGN.every(m=>m.steps.every(s=>!s.lines||s.lines.length===0)),'no invented story dialogue');

assert.equal(selectableMission(1),null);assert.equal(selectableMission(2),null);assert.equal(selectableMission(3),CAMPAIGN[2]);assert.equal(selectableMission(6),CAMPAIGN[5]); // straight versus curly apostrophe
assert.equal(selectableMission(3,STORY_CATALOG,[{...CAMPAIGN[2],steps:[]}]),null);
const incompleteSites={...STORY_SITES};delete incompleteSites[CAMPAIGN[2].steps[0].site];assert.equal(selectableMission(3,STORY_CATALOG,CAMPAIGN,incompleteSites),null);
const saved=missionMenu(STORY_CATALOG,{index:5,active:true}).flatMap(a=>a.missions);
assert.equal(saved[2].status,'staging');assert.equal(saved[5].status,'staging');assert.equal(saved[6].status,'staging');assert(!saved.some(m=>m.completed||m.current));
const markup=storyMenuMarkup({index:5,active:true});
assert.match(markup,/Morning Shift &amp; Commercial Freight/);assert.match(markup,/data-mission="1" data-state="unavailable" disabled/);assert.match(markup,/data-mission="6" data-state="staging"/);assert.doesNotMatch(markup,/Continue saved prototype campaign|Start existing prototype campaign|Nico|Lena|Rae|Wes/);assert.match(markup,/Story Bible cast/);
assert.equal(previewMissionFromQuery(new URLSearchParams('mission=1')),null);assert.equal(previewMissionFromQuery(new URLSearchParams('mission=3.5')),null);
assert.equal(previewMissionFromQuery(new URLSearchParams('mission=3')),CAMPAIGN[2]);
assert.equal(previewURL('https://example.test/ROC_Bottom/?start=0',1),null);
const url=previewURL('https://example.test/ROC_Bottom/?quality=low&fresh&review=1',3);assert.equal(url.searchParams.get('mission'),'3');assert.equal(url.searchParams.get('start'),'0');assert.equal(url.searchParams.get('story'),'1');assert(!url.searchParams.has('review'));assert(!url.searchParams.has('fresh'));
const normal=normalStoryURL(url.href);assert(!normal.searchParams.has('mission'));assert(!normal.searchParams.has('story'));assert.equal(normal.searchParams.get('quality'),'low');
console.log('Story menu: Bible headings, 25 entries, 16 reviewed mechanics previews, disabled mismatches, isolated noncanonical saves and isolated URL handling passed.');
