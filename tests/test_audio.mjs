import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cueNames,recordedFiles,vehicleMix,vehicleSoundProfile} from '../sfx.js';
const manifest=JSON.parse(fs.readFileSync(new URL('../audio/field/sources.json',import.meta.url)));
for(const n of recordedFiles){const entry=manifest[n];assert.ok(entry,n);assert.equal(entry.license,'CC0-1.0');assert.ok(entry.seconds>0);const bytes=fs.readFileSync(new URL('../audio/field/'+n+'.mp3',import.meta.url));assert.ok(bytes.length>1000,n);}
assert.ok(recordedFiles.length>=40);
globalThis.fetch=async url=>({ok:true,arrayBuffer:async()=>{const b=fs.readFileSync(url);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}});
// Profile selection follows the existing vehicle data, never the display name.
assert.equal(vehicleSoundProfile('sedan',{electric:true,tune:{power:500000}}),'electric');
assert.equal(vehicleSoundProfile('pickup',{}),'heavy');
assert.equal(vehicleSoundProfile('sedan',{tune:{power:285000}}),'sport');
assert.equal(vehicleSoundProfile('hatch',{}),'small');
assert.equal(vehicleSoundProfile('sedan',{}),'car');
const idle={engine:true,rpm:.15,vx:0,vy:0,slip:0},fast={engine:true,rpm:.9,vx:25,vy:2,slip:.17};
assert.equal(vehicleMix('car',idle,0).skid.gain,0);
assert.equal(vehicleMix('car',idle,0).road.gain,0);
assert.ok(vehicleMix('car',fast,1).load.gain>vehicleMix('car',idle,0).load.gain);
assert.ok(vehicleMix('car',fast,1).skid.gain>0);
assert.equal(vehicleMix('car',{...fast,slip:0},1).skid.gain,0);
assert.equal(vehicleMix('electric',fast,1).idle.gain,0);
assert.equal(vehicleMix('electric',fast,1).load.gain,0);
assert.ok(vehicleMix('electric',fast,1).road.gain>0);
assert.equal(vehicleMix('sport',fast,1).load.key,'engine-sport-load');
assert.equal(vehicleMix('heavy',fast,1).load.key,'engine-heavy-load');
for(const v of Object.values(vehicleMix('sport',{...fast,rpm:99,slip:99},100)))assert.ok(Number.isFinite(v.rate)&&v.gain>=0&&v.gain<=1);
const callbacks=new Map();globalThis.addEventListener=(e,fn)=>callbacks.set(e,fn);
// Actual module registers unlock only once at import; import with fresh URL
// to exercise gesture, caps, context and source lifetimes with a mock WebAudio.
class Param{constructor(){this.value=0;}setTargetAtTime(v){this.value=v;}setValueAtTime(v){this.value=v;}linearRampToValueAtTime(v){this.value=v;}exponentialRampToValueAtTime(v){this.value=v;}}
class Node{
 constructor(){for(const n of ['gain','frequency','Q','threshold','knee','ratio','attack','release','pan','playbackRate'])this[n]=new Param();}
 connect(x){return x;}disconnect(){this.disconnected=true;}start(){}stop(){this.onended?.();}
}
let contexts=0;class Context{
 constructor(){contexts++;this.currentTime=1;this.state='running';this.sampleRate=24000;this.destination=new Node();}
 createGain(){return new Node();}createBufferSource(){return new Node();}createOscillator(){throw Error('No arcade oscillators in recorded mixer');}
 createBiquadFilter(){return new Node();}createStereoPanner(){return new Node();}createDynamicsCompressor(){return new Node();}
 decodeAudioData(b){assert.ok(b.byteLength>1000);return Promise.resolve({duration:1});}
 createBuffer(_channels,len){const a=new Float32Array(len);return {getChannelData:()=>a};}
 resume(){this.state='running';return Promise.resolve();}suspend(){this.state='suspended';return Promise.resolve();}
}
globalThis.AudioContext=Context;
const S=await import('../sfx.js?mock=1');
assert.equal(S.audio(),null);S.configureSound({effects:0,ambience:.4,interface:.5});assert.equal(contexts,0);
callbacks.get('pointerdown')({isTrusted:false});assert.equal(contexts,0);
callbacks.get('pointerdown')({isTrusted:true});callbacks.get('keydown')({isTrusted:true});assert.equal(contexts,1);await S.preloadRecordings();assert.equal(S.audioDiagnostics().bufferCount,recordedFiles.length);
assert.equal(S.audioDiagnostics().settings.effects,0);S.setAudioQuality(true);
assert.equal(S.soundCue('door-open'),true);assert.equal(S.soundCue('door-open'),false);
assert.equal(S.soundCue('step-hard',{rel:{x:300,y:0}}),false);
S.quietWorld(true);assert.equal(S.audioDiagnostics().worldQuiet,true);S.failureLowPass(true);assert.equal(S.audioDiagnostics().lowpass,true);
S.quietWorld(false);S.failureLowPass(false);
const steps=new S.Footsteps();steps.play('concrete-wet',.6);steps.play('grass-wet',.6);steps.play('concrete',1);let cues=S.audioDiagnostics().cues;assert.ok(cues['step-wet']&&cues['step-mud']&&cues['step-run']);
S.waterAudio(.5,.7);assert.equal(S.audioDiagnostics().loopCount,2);S.waterAudio(0,0);
for(const n of S.cueNames)S.soundCue(n,{cooldown:0});
assert.equal(S.audioDiagnostics().activeVoices,12);assert.equal(S.audioDiagnostics().maxVoices,12);
for(let i=0;i<5;i++)S.sceneAudio(.2,{active:true,rain:1,wind:.8,traffic:1,train:.2});
assert.ok(S.audioDiagnostics().loopCount<=6);assert.equal(contexts,1);
const v=new S.VehicleAudio();v.start('small');v.update({engine:true,rpm:.4,slip:.2,vx:4,vy:2},.6);v.horn(true);v.stop();assert.equal(v.on,false);assert.equal(v.hornNodes,null);
assert.equal(S.soundCue('talk'),false,'unsupported effect does not play synthetic chirp');
console.log('Recorded sample provenance, gesture-only decode, shared mixer, attenuation, duplicate guard, Low voice cap, bounded ambience and vehicle cleanup passed:',recordedFiles.length,'recordings,',cueNames.length,'families.');
