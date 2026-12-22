import assert from 'node:assert/strict';
import {facadeLayout, mappedWall, streetEntrance, mappedColour, powersBands, powersTower, finishEvidence} from '../facade_layout.mjs';

assert.equal(mappedWall({'building:material':' Brick '}), 'brick');
assert.equal(mappedWall({'building:material':'sandstone'}), 'stone');
assert.equal(mappedWall({'building:material':'unknown'}), undefined);
assert.equal(mappedWall({}), undefined);
for (const length of [.2, 1, 2.6, 5.6, 8.2, 18, 103.15]) {
  for (const phase of [0, 3, 21]) {
    const f = facadeLayout(length, 11, 3.4, 3.6, 4, phase);
    assert.equal(f.storey, 11 / 3);
    if (length < 1.87) {
      assert.equal(f.columns, 0);
      assert.ok(f.u1 * 4 - phase % 4 < .1);
    } else {
      assert.ok(Math.abs(f.bay * f.columns - length) < 1e-8);
      assert.equal((f.u1 - f.u0) * 4, f.columns);
      assert.equal(f.u0 * 4, phase % 4);
    }
  }
}

const apartment = [[0, 0], [30, 0], [30, 14], [0, 14]];
assert.equal(streetEntrance(apartment, []), -1);
assert.equal(streetEntrance(apartment, [[[3, 7], [27, 7]]]), -1);
assert.equal(streetEntrance(apartment, [[[-12, -40], [-12, 40]]]), 3);
assert.equal(streetEntrance(apartment, [[[40, 26], [-30, 26]]]), 2);
assert.equal(streetEntrance(apartment, [[[0, -50], [30, -50]]]), -1);
assert.equal(streetEntrance([[0, 0], [3, 0], [3, 3], [0, 3]], [[[0, -10], [3, -10]]]), -1);

assert.equal(mappedColour(' Light_Gray ', {lightgray: 1}), 'lightgray');
assert.equal(mappedColour('black', {black: 0}), 'black');
assert.equal(mappedColour('#CEc8B1', {}), '#cec8b1');
assert.equal(mappedColour('not-a-colour', {}), null);
assert.equal(mappedColour('constructor', {}), null);
const bands = powersBands(-4, 0, 27);
assert.equal(bands.reduce((n, b) => n + b[4], 0), 9);
assert.equal(bands.at(-1)[2], 27);
const tower = [];
powersTower(-1385.5, 354.5, 27, b => tower.push(b));
assert.ok(tower.length > 80);
for (const b of tower) {
  assert.ok(Object.values(b).every(Number.isFinite));
  assert.ok(b.z >= 27 && b.w > 0 && b.h > 0 && b.dep > 0);
}

assert.deepEqual(finishEvidence({roof_swatch: '#777777'}), ['Wall records · unknown', 'Roof color · aerial estimate #777777']);
assert.deepEqual(finishEvidence({tags: {'building:material': 'brick', 'building:colour': 'tan', 'roof:colour': 'red'}, roof_swatch: '#777777'}),
  ['Wall records · brick · tan', 'Roof color · mapped red']);

import {sibleyParts, sibleyWall} from '../facade_layout.mjs';
const main = [-826.967,507.279], corner = [-769.584,521.623];
const south = [-734.126,530.48], north = [-710.176,584.551];
const west = [-843.568,567.937];
const rings = [[main,corner,south,north,[-751.577,642.301],west]];
const built = sibleyParts(rings,3,44);
assert.equal(built[0].top,built[1].lo);
assert.equal(built[1].top,47);
assert.equal(sibleyParts([[main,corner,south]],0,44),null);
assert.equal(sibleyParts(rings,0,12),null);
assert.equal(sibleyWall(main,corner).side,'main');
assert.equal(sibleyWall(corner,south).side,'south');
assert.equal(sibleyWall(west,main).side,'clinton');
assert.equal(sibleyWall(north,south),null);
assert.equal(sibleyWall(north,west),null);
const mid = south.map((v,i)=>(v+north[i])/2);
assert.equal(sibleyWall(south,mid).side,'east');
assert.equal(sibleyWall(south,mid).end,sibleyWall(mid,north).start);

import {bankEntrance,libertyWall} from '../facade_layout.mjs';
const bank = [[-673.448,568.345],[-661.351,550.126],[-647.678,554.603],[-639.514,575.315]];
const bevel = bankEntrance(bank);
assert.equal(bevel.length,5);
assert.deepEqual(bankEntrance(bevel),bevel);
assert.deepEqual(bevel.slice(0,3).map((a,i)=>libertyWall('osm-way-555398506',a,bevel[i+1]).name),
  ['franklin','door','bank']);
assert.equal(libertyWall('osm-way-555398506',bevel[2],bevel[1]),null);
assert.equal(libertyWall('osm-way-108356292',bevel[1],bevel[2]),null);
assert.equal(libertyWall('osm-way-608182368',[-664.001,517.526],[-679.089,513.115]).name,'end');
assert.equal(libertyWall('osm-way-127291703',[-582.922,542.773],[-629.733,530.267]).to,8);

import {photoOpenings,photoStrips} from '../facade_layout.mjs';
// The exterior mesh and inset glass must cover each original plane exactly
// once, including the below-grade skirt and repeated Sibley bays.
for(const [name,span,count] of [['door',1,4],['bank',1,8],['franklin',1,10],['triangle',8,88],['pier',10,0]]){
  const holes=photoOpenings(name,0,span,-.3,1);
  assert.equal(holes.length,count);
  const rects=photoStrips(holes,0,span,-.3,1);
  for(const {l,r,b,t,d} of holes){
    assert.ok(d>0 && d<.5);
    rects.push([l,r,b,t]);
  }
  let area=0;
  for(const [i,[l,r,b,t]] of rects.entries()){
    assert.ok(l>=0 && r<=span && b>=-.3 && t<=1 && l<r && b<t);
    area+=(r-l)*(t-b);
    for(const [L,R,B,T] of rects.slice(i+1))assert.ok(r<=L || R<=l || t<=B || T<=b);
  }
  assert.ok(Math.abs(area-1.3*span)<1e-9);
}
assert.deepEqual(photoOpenings('door',.3,.7,0,.5),[]);
assert.deepEqual(photoOpenings('other',0,1,0,1),[]);
