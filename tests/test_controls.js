'use strict';
const assert=require('node:assert/strict');
const {Input,shape,label}=require('../controls.js');
let stored;
const storage={getItem:()=>stored,setItem:(_,value)=>{stored=value}};
const input=new Input(storage);
const pad={index:0,id:'DualSense',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0}))};
const poll=()=>input.poll([pad],'drive');
poll();input.end();pad.buttons[7].value=.5;poll();
assert.equal(input.value('drive','forward'),.5);
pad.axes[0]=.1;poll();assert.equal(input.value('drive','right'),0);
pad.axes[0]=.5;poll();assert(input.value('drive','right')>0);
pad.buttons[3].value=1;poll();assert(input.pressed('drive','interact'));input.end();poll();assert(!input.pressed('drive','interact'));
assert(input.remap('drive','interact','b7').length);
assert.equal(input.remap('drive','interact','b2').length,0);
assert.equal(new Input(storage).settings.bindings.drive.interact,'b2');
assert.equal(input.settings.bindings.walk.interact,'b3');
input.settings.drive.triggerSensitivity=2;input.save();poll();assert.equal(input.value('drive','forward'),1);
input.preset('Modern');assert.equal(input.settings.bindings.drive.brake,'b0');
input.reset();assert.equal(input.settings.drive.triggerSensitivity,1);
input.poll([],'drive');assert.equal(input.value('drive','forward'),0);assert(!input.active);
assert.equal(label('b0'),'✕ Cross');assert.equal(shape(.12,.15,1),0);
stored='bad json';assert.equal(new Input(storage).settings.preset,'Classic');
console.log('Controller settings, presets, conflicts, persistence, analog input, edges and disconnect passed');

// A polled edge can be consumed once across multiple fixed simulation substeps.
pad.buttons[3].value=0;poll();input.end();pad.buttons[3].value=1;poll();assert(input.takePressed('drive','interact'));assert(!input.takePressed('drive','interact'));input.end();poll();assert(!input.takePressed('drive','interact'));

// Inversion follows camera actions after remapping, never the movement axes.
pad.axes=[.65,0,.8,-.7];input.settings.drive.invertX=false;input.settings.drive.invertY=false;poll();
assert(input.value('drive','cameraRight')>.5);assert(input.value('drive','cameraUp')>.5);
const move=input.value('drive','right');
input.settings.drive.invertX=true;input.settings.drive.invertY=true;poll();
assert(input.value('drive','cameraLeft')>.5);assert.equal(input.value('drive','cameraRight'),0);
assert(input.value('drive','cameraDown')>.5);assert.equal(input.value('drive','cameraUp'),0);
assert.equal(input.value('drive','right'),move);assert.equal(input.value('walk','cameraLeft'),0);
