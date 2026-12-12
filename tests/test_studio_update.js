// The Studio map page (/studio) must always offer Update and restart: the owner reviews only through it.
const assert=require('assert'),fs=require('fs');
const {describe,lastResult}=require('../studio_update.js');
assert.strictEqual(describe(null).short,'Checking for updates…');
assert.strictEqual(describe({available:false,error:'Not a git checkout'}).full,'Not a git checkout');
const two=describe({available:true,behind:2,latest_message:'Fix plaza',dirty:['a.js'],job_running:true});
assert.strictEqual(two.short,'2 updates available');
assert.strictEqual(two.behind,2);
assert.ok(two.full.includes('Fix plaza')&&two.full.includes('edited 1 file')&&two.full.includes('world job'));
assert.strictEqual(describe({available:true,behind:1,latest_message:'x'}).short,'1 update available');
const ok=describe({available:true,behind:0,current:'e6bc5f9',current_message:'Orthofacade'});
assert.strictEqual(ok.short,'Up to date');assert.strictEqual(ok.behind,0);
assert.strictEqual(lastResult(null),null);
assert.ok(lastResult({at:1,error:'conflict'}).includes('failed'));
assert.ok(lastResult({at:1,messages:['Updated to e6bc5f9.']}).includes('e6bc5f9'));
const page=fs.readFileSync('studio_viewer.html','utf8');
assert.ok(page.includes('<script src="/studio_update.js"></script>'),'map page loads the update control');
assert.ok(fs.readFileSync('studio.py','utf8').includes('"/studio_update.js":("studio_update.js"'),'studio.py serves it');
console.log('studio update control ok');
