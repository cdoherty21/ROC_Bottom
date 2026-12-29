import assert from 'node:assert/strict';
import {cueNames,cueSamples,audio,audioDiagnostics,configureSound,quietWorld,soundCue,sceneAudio,uiSound,setAudioQuality,failureLowPass,VehicleAudio} from '../sfx.js';
// Numeric validation of every original recipe; no flat, clipped, invalid or
// nonzero-edged sample. Variants must actually differ and are deterministic.
for(const n of cueNames){
 const a=cueSamples(n),b=cueSamples(n,1),c=cueSamples(n);
 assert.ok(a.length>100&&a.length<36000,n);
 assert.deepEqual(a,c,n);assert.notDeepEqual(a,b,n);
 let peak=0,rms=0;for(const v of a){assert.ok(Number.isFinite(v),n);peak=Math.max(peak,Math.abs(v));rms+=v*v;}
 assert.ok(peak>.012&&peak<.94,n+': peak '+peak);
 assert.ok(Math.sqrt(rms/a.length)>.0015,n+': rms');
 assert.equal(a[0],0,n);assert.equal(a.at(-1),0,n);
}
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
 createGain(){return new Node();}createBufferSource(){return new Node();}createOscillator(){return new Node();}
 createBiquadFilter(){return new Node();}createStereoPanner(){return new Node();}createDynamicsCompressor(){return new Node();}
 createBuffer(_channels,len){const a=new Float32Array(len);return {getChannelData:()=>a};}
 resume(){this.state='running';return Promise.resolve();}suspend(){this.state='suspended';return Promise.resolve();}
}
globalThis.AudioContext=Context;
const S=await import('../sfx.js?mock=1');
assert.equal(S.audio(),null);S.configureSound({effects:0,ambience:.4,interface:.5});assert.equal(contexts,0);
callbacks.get('pointerdown')({isTrusted:false});assert.equal(contexts,0);
callbacks.get('pointerdown')({isTrusted:true});callbacks.get('keydown')({isTrusted:true});assert.equal(contexts,1);
assert.equal(S.audioDiagnostics().settings.effects,0);S.setAudioQuality(true);
assert.equal(S.soundCue('door-open'),true);assert.equal(S.soundCue('door-open'),false);
assert.equal(S.soundCue('step-hard',{rel:{x:300,y:0}}),false);
S.quietWorld(true);assert.equal(S.audioDiagnostics().worldQuiet,true);S.failureLowPass(true);assert.equal(S.audioDiagnostics().lowpass,true);
S.quietWorld(false);S.failureLowPass(false);
for(const n of S.cueNames)S.soundCue(n,{cooldown:0});
assert.equal(S.audioDiagnostics().activeVoices,12);assert.equal(S.audioDiagnostics().maxVoices,12);
for(let i=0;i<5;i++)S.sceneAudio(.2,{active:true,rain:1,wind:.8,traffic:1,train:.2});
assert.ok(S.audioDiagnostics().loopCount<=4);assert.equal(contexts,1);
const v=new S.VehicleAudio();v.start('small');v.update({engine:true,rpm:.4,slip:.2,vx:4,vy:2},.6);v.horn(true);v.stop();assert.equal(v.on,false);assert.equal(v.hornNodes,null);
console.log('Original cue samples, deterministic variants, safe bounds, gesture-only shared context, mixer settings and attenuation, duplicate guard, Low voice cap, bounded ambience and vehicle cleanup passed:',cueNames.length,'cue families.');
