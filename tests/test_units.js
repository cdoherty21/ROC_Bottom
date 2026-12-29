'use strict';
const assert=require('node:assert/strict'),u=require('../units.js');
assert.equal(u.length(.0254),'1 in');
assert.equal(u.length(.3048),'1 ft');
assert.equal(u.length(1.8288),'6 ft');
assert.equal(u.inches(.038),'1.5 in');
assert.equal(u.distance(0),'0 ft');
assert.equal(u.distance(30.48),'100 ft');
assert.equal(u.distance(91.44),'100 yd');
assert.equal(u.distance(402.336),'0.25 mi');
assert.equal(u.distance(1609.344),'1 mi');
assert.equal(u.distance(3218.688),'2 mi');
assert.equal(u.speed(26.8224),'60 mph');
assert.equal(u.speed(-26.8224),'60 mph');
assert.equal(u.weight(.45359237),'1 lb');
assert.equal(u.weight(.45359237/16),'1 oz');
assert.equal(u.weight(2000),'4,409 lb');
assert.equal(u.fahrenheit(0),'32 °F');
assert.equal(u.fahrenheit(100),'212 °F');
assert.equal(u.fahrenheit(-40),'-40 °F');
for(const method of ['length','distance','speed','weight','fahrenheit'])assert.equal(u[method](NaN),'—');
for(const [max,label,metres] of [[.1,'2 in',.0508],[30,'50 ft',15.24],[200,'200 yd',182.88],[2000,'1 mi',1609.344]]){
 const bar=u.mapScale(max);assert.equal(bar.label,label);assert(Math.abs(bar.metres-metres)<.001);assert(bar.metres<=max);
}
assert.equal(u.mapScale(0),null);
console.log('US customary display conversions and real-length cartographic scales passed');
