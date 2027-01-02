import {createStoryScore} from './story_score.js?v=5abae64f22';
import {createCinematicLens} from './lens.js?v=5abae64f22';
import {exposureMultiplier} from './optics.js?v=5abae64f22';
// Small, bounded in-engine cinematic stages. Same game renderer and rig;
// never replaces geographic geometry, teleports the actual player, or writes state.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {CONNOR,makeHuman,Animator,reachArmTo} from './connor.js?v=5abae64f22';
import {humanoidReady,makeSkinned,ClipAnimator} from './humanoid.js?v=5abae64f22';
import {CAST} from './story_campaign.js?v=5abae64f22';
import {vehicleModel} from './vehicles.js?v=5abae64f22';
import {shrubMesh} from './shrub3d.js?v=5abae64f22';
import {createStoryInteriorArt} from './story_interior_art.js?v=5abae64f22';
import {interiorCanStand,interiorBlocked,interiorFloor} from './story_interior_core.js?v=5abae64f22';
import {makeScenePlan,lineDuration,shotStyle,filmLightPreset} from './story_cinematic_core.js?v=5abae64f22';
import {expandedHook,expandedVoiceFor} from './act_one_voice_runtime.js?v=5abae64f22';
import {speechArbiter} from './speech_arbiter.js?v=5abae64f22';
export const CUTSCENE_CSS=`
body.roc-cutscene #roc-story-interior-hint,body.roc-cutscene #roc-story-interior-name,body.roc-cutscene #open-map,body.roc-cutscene #prompt,body.roc-cutscene #card,body.roc-cutscene #toast,body.roc-cutscene #target,body.roc-cutscene #hud,body.roc-cutscene #nav,body.roc-cutscene #help,body.roc-cutscene #minimap,body.roc-cutscene #sources,body.roc-cutscene #ow-status,body.roc-cutscene #ow-hud,body.roc-cutscene #ow-vitals,body.roc-cutscene #ow-drive,body.roc-cutscene #ow-prompt,body.roc-cutscene #ow-crosshair,body.roc-cutscene .roc-touch,body.roc-cutscene .tc,body.roc-cutscene #tc-ring,body.roc-cutscene #gs-loc{visibility:hidden!important}
#story-phone.roc-cutscene-ui{display:block;padding:0;background:linear-gradient(180deg,#020305 0%,#020305 7%,transparent 23%,transparent 63%,#020407bc 83%,#020305 100%);backdrop-filter:none;align-items:stretch;justify-content:stretch}
#story-phone.roc-cutscene-ui .story-device{position:absolute;inset:0;width:100%;height:100%;max-width:100%;padding:0;background:transparent;box-shadow:none;border:0;border-radius:0}
#story-phone.roc-cutscene-ui .story-device:before,#story-phone.roc-cutscene-ui .ph-status,#story-phone.roc-cutscene-ui .ph-nav,#story-phone.roc-cutscene-ui .ph-system{display:none}
#story-phone.roc-cutscene-ui .ph-screen{background:transparent;border-radius:0;overflow:hidden;color:#f6f5ef}
#story-phone.roc-cutscene-ui #story-content{padding:0;overflow:hidden}
.roc-cut-slate{position:absolute;top:4.5%;left:4%;right:4%;display:flex;justify-content:space-between;gap:8px;align-items:flex-start;font:600 clamp(11px,1.7vw,13px) system-ui;color:#ebce93;letter-spacing:.13em;text-transform:uppercase;text-shadow:0 2px 6px #000}
.roc-cut-slate strong{display:block;font:700 clamp(15px,2.3vw,23px) system-ui;color:white;letter-spacing:.01em;text-transform:none;margin-top:4px}
.roc-cut-caption{position:absolute;bottom:12%;left:10%;right:10%;text-align:center;text-shadow:0 2px 5px #000,0 0 12px #000;min-height:2.5em;font:600 clamp(15px,2.4vw,24px)/1.35 system-ui;color:#fff;max-width:900px;margin:auto}
.roc-cut-caption span{color:#f4cf83;font-weight:750}
.roc-cut-controls{position:absolute;bottom:2.6%;left:4%;right:4%;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;font:600 clamp(10px,1.6vw,13px) system-ui;color:#e1dfd8}
#story-phone.roc-cutscene-ui .roc-cut-controls button{padding:6px 13px;min-height:36px;background:#141c24dd;border:1px solid #aeb5ba55;color:#fbf5e7;border-radius:4px;font-weight:650}
#story-phone.roc-cutscene-ui .roc-cut-controls button:hover,#story-phone.roc-cutscene-ui .roc-cut-controls button:focus-visible{background:#3e4650;color:#fff}
.roc-cut-status{margin-right:auto;color:#b9c2ca;font-variant-numeric:tabular-nums}
@media(max-width:680px){.roc-cut-caption{bottom:19%;left:5%;right:5%}.roc-cut-controls{bottom:1.5%;gap:5px}.roc-cut-controls button{min-height:30px!important;padding:4px 8px!important}.roc-cut-status{width:100%}}
`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function cinematicMarkup(m,stage,page,index,total,next){
  return `<div class="roc-cut-slate"><div>ROC BOTTOM / ACT I<strong>${esc(page?.title||stage.text)}</strong></div><div>${esc(page?.subtitle||m.title)}${total>1?' · '+(index+1)+'/'+total:''}</div></div>
  <div class="roc-cut-caption" role="status" aria-live="polite"><span data-cut-speaker></span><span data-cut-line style="color:white;font-weight:600"></span></div>
  <div class="roc-cut-controls"><small class="roc-cut-status" data-cut-status>Directed scene</small><button type="button" data-action="cut-pause">Pause</button><button type="button" data-action="cut-replay">Replay dialogue</button><button type="button" data-action="cut-skip">Skip cutscene</button></div>`;
}
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function seeded(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function localFile(rel){const u=new URL(rel,import.meta.url),v=new URL(import.meta.url).searchParams.get('v');if(v)u.searchParams.set('v',v);return u.href;}
function volume(){try{const o=JSON.parse(localStorage.getItem('roc.settings.v1')||'{}');return Number.isFinite(o.effects)?Math.max(0,Math.min(1,o.effects)): .8;}catch{return .8;}}
let voicePromise=null;
function getVoices(){return voicePromise??=import('./act_one_voice.js?v=5abae64f22').catch(()=>null);}
const palette={
  home:{floor:'#9f7e54',wall:'#c0b39d',trim:0xc9b9a2,light:0xffd6a3,shade:0x8098b0,exposure:1.0}, 
  depot:{floor:'#77756e',wall:'#a5a9a4',trim:0x464d4c,light:0xe5f0ff,shade:0x8b9eb0,exposure:1.0},
  basement:{floor:'#68645a',wall:'#958f81',trim:0x6c5d4b,light:0xffcc85,shade:0x8397b2,exposure:.83},
  casino:{floor:'#653e39',wall:'#382c36',trim:0xa17a42,light:0xffdb9d,shade:0x879cb6,exposure:.95},
  meeting:{floor:'#797775',wall:'#c0b7a5',trim:0x514b43,light:0xffdfb3,shade:0x94b9d3,exposure:1.0},
  yard:{floor:'#737a54',wall:'#a79d87',trim:0x665e51,light:0xffc484,shade:0x9cc8dc,exposure:1.0},
  lawn:{floor:'#6b7955',wall:'#d2c3a6',trim:0x696851,light:0xffd5a1,shade:0x9cc7e2,exposure:1.0}
};
// Set-specific illustrative surface color and grain. No imagery of private homes.
function texture(type,color){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),rand=seeded(type.length*463);
  g.fillStyle=color;g.fillRect(0,0,256,256);
  for(let i=0;i<4200;i++){const p=rand(),a=.01+rand()*.035;g.fillStyle=p>.5?`rgba(255,255,245,${a})`:`rgba(20,18,15,${a})`;const x=rand()*256,y=rand()*256;g.fillRect(x,y,1+rand()*4,type==='wood'?2+rand()*27:1+rand()*3);}
  if(type==='wood'){for(let x=0;x<256;x+=64){g.fillStyle='#2b211d75';g.fillRect(x,0,1,256);for(let y=x%128;y<256;y+=128){g.fillRect(x,y,64,1);}}}
  if(type==='block'){for(let y=0;y<256;y+=32){g.fillStyle='#4c4a424b';g.fillRect(0,y,256,2);for(let x=y%64;x<256;x+=64)g.fillRect(x,y,2,32);}}
  if(type==='rug'){for(let x=0;x<256;x+=32)for(let y=0;y<256;y+=32){g.save();g.translate(x+16,y+16);g.rotate(Math.PI/4);g.strokeStyle='#bd965b43';g.strokeRect(-9,-9,18,18);g.restore();}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(type==='wood'?2:3,type==='wood'?2:3);return t;
}
function buildSet(scene,plan,room){
  const k=plan.set,p=palette[k],resources=new Set(),root=new THREE.Group();scene.add(root);root.name='cinematic-fictional-'+k;
  const track=r=>(resources.add(r),r),material=(color,opts={})=>track(new THREE.MeshStandardMaterial({color,roughness:.79,...opts,...(opts.map&&opts.roughness!==.99?{bumpMap:opts.map,bumpScale:.004}:opts.map?{bumpMap:opts.map,bumpScale:.002}:{})})),
    basic=(color,opts={})=>track(new THREE.MeshBasicMaterial({color,...opts}));
  const m=(mesh,x,y,z,parent=root)=>{mesh.position.set(x,y,z);parent.add(mesh);return mesh;};
  const box=(w,h,d,x,y,z,mat,parent=root)=>m(new THREE.Mesh(track(new THREE.BoxGeometry(w,h,d)),mat),x,y,z,parent);
  const cyl=(r1,r2,h,x,y,z,mat,parent=root,seg=20)=>m(new THREE.Mesh(track(new THREE.CylinderGeometry(r1,r2,h,seg)),mat),x,y,z,parent);
  const plane=(w,h,x,y,z,mat,rx=-Math.PI/2,parent=root)=>{const a=m(new THREE.Mesh(track(new THREE.PlaneGeometry(w,h)),mat),x,y,z,parent);a.rotation.x=rx;return a;};
  const wood=material(0xffffff,{map:track(texture('wood','#916f4f'))}),dark=material(0x373638),steel=material(0x808887,{metalness:.72,roughness:.45}),cream=material(0xc7bb9f),wall=material(0xffffff,{map:track(texture(k==='depot'||k==='basement'?'block':'wall',p.wall))}),trim=material(p.trim),
    floor=material(0xffffff,{map:track(texture(k==='home'?'wood':k==='casino'?'rug':'grain',p.floor))}),soft=material(k==='casino'?0x463839:0x727d72,{roughness:.94});
  const outdoor=!room&&(k==='yard'||k==='lawn'||k==='meeting');
  if(room){
    const art=createStoryInteriorArt(THREE,room.layout);art.rotation.y=-room.angle;art.position.copy(room.center.clone().applyAxisAngle(V(0,1,0),-room.angle).negate());root.add(art);
    for(const [id,item] of art.userData.missionItems??[])item.visible=!room.hidden.has(id);
    resources.add({dispose(){art.userData.dispose?.();}});
  }else{
  box(24,.08,24,0,-.04,0,floor);
  if(outdoor){
    // Three fictional exterior set façades: siding, lawn, driveway, garage.
    scene.background=new THREE.Color(0x777e8b);scene.fog=new THREE.Fog(0x777e8b,14,40);
    box(12,.055,5,0,.005,-2.7,material(0x77736c,{map:track(texture('grain','#a6a299'))}));
    box(15,3.3,.24,0,1.65,-5.0,wall);
    const seam=material(0x9b9788,{roughness:.91});
    for(let y=.18;y<3.1;y+=.18)box(15,.012,.016,0,y,-4.866,seam);
    box(15,.18,.55,0,3.2,-4.9,wood);box(15,.22,1.9,0,3.45,-5.3,dark);
    const glazing=document.createElement('canvas');glazing.width=128;glazing.height=128;const gg=glazing.getContext('2d');
    const grad=gg.createLinearGradient(0,0,0,128);grad.addColorStop(0,'#718899');grad.addColorStop(.55,'#566d7c');grad.addColorStop(1,'#364849');gg.fillStyle=grad;gg.fillRect(0,0,128,128);
    gg.fillStyle='#d4dde61c';gg.beginPath();gg.moveTo(0,19);gg.lineTo(128,4);gg.lineTo(128,17);gg.lineTo(0,49);gg.closePath();gg.fill();
    const gt=track(new THREE.CanvasTexture(glazing));gt.colorSpace=THREE.SRGBColorSpace;
    const windowMat=material(0xffffff,{map:gt,roughness:.22,metalness:.05,bumpScale:0});
    for(const x of [-3.15,2.8]) {
      box(1.8,1.45,.12,x,1.7,-4.83,trim);box(1.65,1.3,.13,x,1.7,-4.75,windowMat);
      box(.065,1.3,.15,x,1.7,-4.70,cream);box(1.65,.055,.15,x,1.7,-4.70,cream);
      box(1.93,.08,.36,x,.97,-4.73,trim);
    }
    box(.96,2.2,.18,-.1,1.1,-4.77,wood);box(.13,2.3,.22,-.66,1.15,-4.73,cream);box(.13,2.3,.22,.46,1.15,-4.73,cream);
    for(let x=-5;x<=5;x+=.85){const h=0.78+Math.sin(x*2)*.2;box(.045,h,.065,x,h/2,-5.9,cream);}
    // Reuse the game's existing photographic leaf atlas and genuine vehicle
    // models rather than stand-ins with solid shrub balls or block-shaped cars.
    const plants=shrubMesh([-6.3,-4.8,-2,-1.1,4.2,6.3].map((x,i)=>[x,4.45,0,.48,.72,i+117,85]),true,true);
    if(plants){root.add(plants);resources.add(plants.geometry);}
    if(k==='lawn'){
      // Original fictional lot dressing, no surveyed address or real dealership branding.
      const signCanvas=document.createElement('canvas');signCanvas.width=384;signCanvas.height=96;const sg=signCanvas.getContext('2d');
      sg.fillStyle='#f4ebd4';sg.fillRect(0,0,384,96);sg.strokeStyle='#253b44';sg.lineWidth=5;sg.strokeRect(5,5,374,86);sg.fillStyle='#263b42';sg.textAlign='center';sg.font='bold 29px sans-serif';sg.fillText('MARIO’S AUTO',192,41);sg.font='16px sans-serif';sg.fillText('PRE-OWNED CARS',192,68);
      const st=track(new THREE.CanvasTexture(signCanvas));st.colorSpace=THREE.SRGBColorSpace;
      plane(2.5,.63,.15,2.65,-4.732,material(0xffffff,{map:st,roughness:.74}),0);
      // Thin worn stalls sit exactly above the existing fictional drive surface.
      const paint=material(0xb4a575,{roughness:.95});
      for(const x of [-5.1,-2.15,2.15,5.1])box(.075,.003,4.5,x,.035,-2.7,paint);
      for(const [x,kind,color,variant] of [[-3.65,'sedan',0x4b5963,5],[3.85,'suv',0x776750,12]]){
        const car=vehicleModel(kind,color,variant,{low:true,parked:true,far:false});car.position.set(x,0,-2.65);car.rotation.y=x<0?1.03:-.88;root.add(car);
        resources.add({dispose(){car.userData.disposeGroundContact?.();}});
      }
    }
  }else{
    // The cinematic set is an intentionally separate fictional composition.
    box(12,3.5,.22,0,1.75,-5.85,wall);box(.22,3.5,12,-5.9,1.75,0,wall);box(.22,3.5,12,5.9,1.75,0,wall);box(12,.13,12,0,3.55,0,material(0x9c9992));
    box(11.8,.15,.15,0,.075,-5.67,trim);for(const x of [-5.78,5.78])box(.15,.15,11.8,x,.075,0,trim);
    if(k!=='casino'){
      for(const x of [-3.8,2.65]){box(2.03,1.64,.14,x,1.95,-5.68,trim);box(1.87,1.47,.15,x,1.95,-5.59,basic(k==='basement'?0x889ca3:0xb7c4c9));box(.065,1.47,.18,x,1.95,-5.49,cream);box(1.87,.065,.18,x,1.95,-5.49,cream);box(2.1,.1,.4,x,1.1,-5.55,wood);}
    }
    if(k==='home'){
      // Cabinet carcasses, countertop edges, individual doors and handles.
      for(let i=0;i<6;i++){const x=-3.9+i*.82;box(.80,.86,.62,x,.43,-5.19,wood);box(.73,.71,.04,x,.43,-4.85,cream);box(.15,.035,.065,x+.22,.59,-4.8,steel);}
      box(5.05,.10,.77,-1.85,.9,-5.15,material(0x494843));box(2.1,.75,.65,1.5,.38,-5.14,steel);box(1.75,.035,.35,1.5,.78,-5.03,dark);
      box(2.8,.33,.94,-3.6,.44,-3.15,soft);box(2.8,.6,.2,-3.6,.88,-3.60,soft);
      for(const x of [-4.85,-2.35])box(.21,.44,.94,x,.81,-3.15,soft);
      for(const x of [-4.5,-3.6,-2.7])box(.79,.13,.72,x,.65,-3.1,soft);
      const table=box(1.0,.07,.75,3.8,.75,-2.5,wood);for(const x of [3.38,4.22])for(const z of [-2.83,-2.17])box(.07,.74,.07,x,.37,z,wood);
      cyl(.065,.065,.105,3.7,.855,-2.5,cream);box(.25,.025,.2,4,.81,-2.4,dark);
      const rug=material(0xffffff,{map:track(texture('rug','#8b7f69'))});box(2.9,.016,2.1,-2.7,.012,-1.82,rug);
      const curtain=material(0x9c9f98);for(const x of [-4.43,-2.78,2.0,3.65])for(let j=0;j<4;j++)cyl(.042,.057,1.75,x+(j-1.5)*.11,2.03,-5.36,curtain);
      const lamp=material(0xc9c1ae),black=material(0x574d41);cyl(.22,.22,.034,-4.82,.028,-2.55,black);cyl(.028,.028,1.5,-4.82,.76,-2.55,black);cyl(.15,.36,.36,-4.82,1.47,-2.55,lamp);
      const picture=box(.72,.52,.055,1.05,2.25,-5.44,dark);box(.62,.42,.064,1.05,2.25,-5.39,cream);box(.49,.28,.07,1.05,2.25,-5.35,material(0x627c77));
    }else if(k==='depot'||k==='basement'){
      for(const x of [-4.55,3.95]){
        for(const a of [-.9,.9])for(const z of [-4.6,-5.25])box(.065,2.5,.065,x+a,1.25,z,steel);
        for(const y of [.28,.92,1.55,2.18]){box(1.84,.065,.8,x,y,-4.92,steel);for(let j=0;j<3;j++){const h=.3+.08*Math.abs(Math.sin(x+y+j));box(.5,h,.53,x+(j-1)*.57,y+.033+h/2,-4.94,j%2?wood:cream);}}
      }
      if(k==='depot')for(const x of [-2,0,2]){box(.77,.86,.67,x,.43,-4.8,steel);box(.79,.06,.69,x,.89,-4.8,dark);box(.25,.10,.018,x,.74,-4.45,cream);}
      else {for(let i=0;i<5;i++)box(.77,.36,.61,-3.45+(i%3)*.82,.18+Math.floor(i/3)*.36,-2.1+Math.floor(i/3)*.16,wood);}
    }else if(k==='casino'){
      // Fictional, no recognizable real casino floor plan or operational details.
      for(let i=0;i<9;i++){const x=-5+i*1.2;box(.12,3.2,.16,x,1.6,-5.65,trim);box(1.04,.024,.045,x+.6,1.1,-5.69,trim);}
      for(const x of [-4.05,-2.05,2.2,4.2]){
        box(1.4,1.65,.62,x,.82,-4.65,material(0x4c3c43));box(1.31,.78,.04,x,1.45,-4.30,basic(0x364a53));box(1.31,.055,.07,x,1.1,-4.26,trim);
      }
      box(4.1,.04,.05,0,2.95,-5.62,basic(0xebc37f));box(4.1,.04,.05,0,2.7,-5.62,basic(0xebc37f));
      box(12,3.6,.22,0,1.8,5.8,wall);box(.22,3.6,12,-6.0,1.8,0,wall);box(.22,3.6,12,6.0,1.8,0,wall);
      for(let i=0;i<9;i++){const x=-5+i*1.2;box(.12,3.2,.16,x,1.6,5.63,trim);}
      for(const x of [-3.9,-1.95,1.95,3.9]){
        box(1.4,1.65,.62,x,.82,4.6,material(0x4c3c43));box(1.31,.78,.04,x,1.45,4.25,basic(0x364a53));box(1.31,.055,.07,x,1.1,4.21,trim);
      }
      box(4.1,.04,.05,0,2.95,5.62,basic(0xebc37f));box(4.1,.04,.05,0,2.7,5.62,basic(0xebc37f));
    }
  }
  }
  // Same bounded lighting rig, now motivated by windows/practicals and
  // local eye/table height. No global renderer changes or extra shadow pass.
  const film=filmLightPreset(k,!!room);
  scene.add(new THREE.HemisphereLight(outdoor?0xdce8f2:0xe1e2dd,outdoor?0x827f6d:0x8b796c,film.hemi));
  const key=new THREE.DirectionalLight(film.color,film.strength);
  key.position.set(...film.key);key.target.position.set(0,k==='casino'?1.18:1.32,0);
  key.castShadow=true;key.shadow.mapSize.set(512,512);Object.assign(key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:.15,far:11});key.shadow.bias=-.0003;key.shadow.normalBias=.018;key.shadow.radius=2.4;
  scene.add(key,key.target);resources.add({dispose(){key.shadow.map?.dispose();}});
  const fill=new THREE.DirectionalLight(0xd7e2ed,film.fill);fill.position.set(3.7,1.65,k==='casino'?-1.3:1.0);scene.add(fill);
  const rim=new THREE.DirectionalLight(k==='casino'?0xffd6ad:0xe4e9ed,film.rim);rim.position.set(.8,2.35,k==='casino'?3.2:-3.3);scene.add(rim);
  if(!outdoor&&!room){for(const x of [-3.0,3]){box(1.2,.045,.26,x,3.37,-1.9,basic(k==='casino'?0xf8d896:0xdde5de));const l=new THREE.PointLight(k==='casino'?0xffd1a0:0xffecd2,k==='casino'?13:9,6.2,2);l.position.set(x,3.13,-1.9);scene.add(l);}}
  const props={};
  // Theater of the fixed story discovery: tangible assets, not an interactive cash system.
  if(plan.art==='basement'||plan.art==='cash'){
    box(1.55,.08,.86,0,.82,.15,wood);for(const x of [-.65,.65])for(const z of [-.17,.47])box(.07,.79,.07,x,.4,z,steel);
    const crate=material(0x68543d,{map:track(texture('wood','#9d815a'))}),paper=material(0x91a88d),strap=material(0xd4cba0),leather=material(0x663938);
    box(.98,.06,.62,0,.89,.15,crate);for(const x of [-.47,.47])box(.06,.31,.62,x,1.04,.15,crate);for(const z of [-.13,.43])box(.88,.31,.06,0,1.04,z,crate);
    const lid=new THREE.Group();lid.position.set(0,1.205,-.135);root.add(lid);box(.985,.055,.625,0,0,.31,wood,lid);props.lid=lid;
    const noteCanvas=document.createElement('canvas');noteCanvas.width=196;noteCanvas.height=128;
    const ng=noteCanvas.getContext('2d');ng.fillStyle='#b4b9a1';ng.fillRect(0,0,196,128);ng.strokeStyle='#6d8066';ng.lineWidth=2;ng.strokeRect(9,9,178,110);ng.strokeRect(15,15,166,98);
    ng.lineWidth=.8;for(let i=0;i<12;i++){ng.beginPath();ng.moveTo(20,23+i*7);ng.lineTo(176,23+i*7);ng.stroke();}
    ng.fillStyle='#8b9d81';ng.beginPath();ng.ellipse(98,64,35,42,0,0,Math.PI*2);ng.fill();ng.strokeStyle='#53664e';ng.stroke();ng.fillStyle='#35493b';ng.font='bold 13px Georgia';ng.textAlign='center';ng.fillText('ROC PROP',98,68);
    const nt=track(new THREE.CanvasTexture(noteCanvas));nt.colorSpace=THREE.SRGBColorSpace;
    const noteGeometry=track(new THREE.PlaneGeometry(.191,.142)).rotateX(-Math.PI/2),noteMat=material(0xffffff,{map:nt}),notes=new THREE.InstancedMesh(noteGeometry,noteMat,6),matrix=new THREE.Matrix4();
    for(let i=0;i<6;i++){const x=(i%3-1)*.24,z=.045+Math.floor(i/3)*.23;box(.195,.075,.145,x,.97,z,paper);box(.045,.079,.148,x,.97,z,strap);for(let j=0;j<3;j++)box(.196,.002,.146,x,.936+j*.017,z,cream);notes.setMatrixAt(i,matrix.makeTranslation(x,1.008,z));}notes.instanceMatrix.needsUpdate=true;root.add(notes);
    const ledger=box(.25,.052,.31,.26,1.032,.20,leather);ledger.rotation.y=-.14;box(.22,.028,.28,.26,1.02,.2,cream);
    const ledgerLabel=document.createElement('canvas');ledgerLabel.width=192;ledgerLabel.height=128;const lc=ledgerLabel.getContext('2d');lc.fillStyle='#633b35';lc.fillRect(0,0,192,128);lc.strokeStyle='#c8ae74';lc.strokeRect(7,7,178,114);lc.fillStyle='#e5ce9c';lc.font='bold 24px Georgia';lc.textAlign='center';lc.fillText('LEDGER',96,72);const lt=track(new THREE.CanvasTexture(ledgerLabel));lt.colorSpace=THREE.SRGBColorSpace;const cover=plane(.22,.15,.26,1.06,.2,basic(0xffffff,{map:lt}),-Math.PI/2,root);cover.rotation.z=.14;
  }
  if(plan.art?.startsWith('cards')||plan.art==='loss'){
    const feltCanvas=document.createElement('canvas');feltCanvas.width=feltCanvas.height=512;const fc=feltCanvas.getContext('2d');
    fc.fillStyle='#244b3c';fc.fillRect(0,0,512,512);const rnd=seeded(716);
    for(let i=0;i<30000;i++){fc.fillStyle=rnd()>.5?'#e8e8c808':'#171b170c';fc.fillRect(rnd()*512,rnd()*512,1+rnd()*2,1);}
    fc.strokeStyle='#b6ad7770';fc.lineWidth=3;fc.beginPath();fc.ellipse(256,256,224,224,0,0,Math.PI*2);fc.stroke();
    fc.fillStyle='#c9bc8672';fc.font='bold 20px Georgia';fc.textAlign='center';fc.fillText('GENESEE CROWN',256,369);fc.font='11px Georgia';fc.fillText('ROC BOTTOM',256,390);
    const ft=track(new THREE.CanvasTexture(feltCanvas));ft.colorSpace=THREE.SRGBColorSpace;
    const felt=material(0xffffff,{roughness:.99,map:ft});
    // The card outcome is fixed by the canon; no RNG, bet, or real-world payment.
    const t=cyl(1.34,1.34,.14,0,.86,0,wood,root,48);t.scale.z=.78;
    const f=cyl(1.22,1.22,.018,0,.941,0,felt,root,48);f.scale.z=.78;
    cyl(.20,.33,.82,0,.4,0,dark);
    const chairs=[[-.75,.92],[.75,.92],[0,-.91]];
    for(const [x,z] of chairs){const chair=new THREE.Group();chair.position.set(x,0,z);chair.rotation.y=z<0?Math.PI:0;root.add(chair);box(.51,.09,.48,0,.45,0,soft,chair);if(z<0)box(.5,.61,.11,0,.78,.25,soft,chair);for(const ax of [-.19,.19])for(const az of [-.18,.18])box(.055,.44,.055,ax,.22,az,steel,chair);}
    function card(rank,suit,x,z,tilt,flip=false){
      const c=document.createElement('canvas');c.width=128;c.height=192;const g=c.getContext('2d');g.fillStyle='#f4f0de';g.fillRect(0,0,128,192);g.strokeStyle='#ccc2ae';g.lineWidth=4;g.strokeRect(2,2,124,188);g.fillStyle=suit==='♥'||suit==='♦'?'#8c2933':'#20252b';g.font='bold 31px Georgia';g.fillText(rank,10,36);g.font='36px Georgia';g.fillText(suit,10,70);g.font='62px Georgia';g.textAlign='center';g.fillText(suit,64,119);const tex=track(new THREE.CanvasTexture(c));tex.colorSpace=THREE.SRGBColorSpace;
      const mat=basic(0xffffff,{map:tex,side:THREE.DoubleSide}),back=material(0x633342),group=new THREE.Group();group.position.set(x,.957,z);group.rotation.y=tilt;root.add(group);plane(.22,.33,0,.008,0,mat,-Math.PI/2,group);box(.22,.01,.33,0,.001,0,back,group);if(flip)props.last=group;return group;
    }
    card('6','♣',-.47,.28,-.14);card('5','♥',-.19,.27,.06);
    card('K','♠',.02,-.28,0);card('6','♦',.29,-.28,0);card('5','♣',.56,-.28,0,true);
    // Purely decorative game tokens; the story amount is never a wager mechanic.
    const token=material(0x859ba6),red=material(0x9f3940);for(let i=0;i<3;i++)for(let j=0;j<5;j++)cyl(.041,.041,.012,.53+i*.11,.957+j*.013,.32,i===1?red:token);
  }
  if(!room)root.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;
    // Shell floor/ceiling/walls remain receivers but not occluders of the
    // interior key. Compact furniture and story props cast contact shadows.
    const gp=o.geometry?.parameters;
    o.castShadow=outdoor||(!gp||gp.width<6&&gp.height<2.8&&gp.depth<6||gp.radiusTop!==undefined);
  });
  return {root,resources,props,palette:p,outdoor,room};
}
function modelFor(id,index,makeActor){
  if(id!=='connor'&&id!=='dealer')return makeActor(CAST[id]?.look??7,id);
  if(id==='dealer')return makeActor(7,null);
  const rig=humanoidReady()?makeSkinned({...CONNOR,characterId:'connor'},{height:1.78,shadows:false}):makeHuman(CONNOR,{detail:true,shadows:false}),a=new THREE.Group();a.add(rig.root);
  a.userData.pedRig=rig;a.userData.anim=rig.skinned?new ClipAnimator(rig,{seed:21}):new Animator(rig,{seed:21});return a;
}
function fakeShadow(scene,at){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,3,32,32,30);r.addColorStop(0,'#19151099');r.addColorStop(.28,'#19151066');r.addColorStop(.62,'#19151029');r.addColorStop(1,'#19151000');g.fillStyle=r;g.fillRect(0,0,64,64);const texture=new THREE.CanvasTexture(c);
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.66});
  const geo=new THREE.PlaneGeometry(.82,.61),mesh=new THREE.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(at.x,.015,at.z);scene.add(mesh);return [geo,mat,texture];
}
function actorPlacements(plan){
  const cards=plan.art?.startsWith('cards')||plan.art==='loss',discovery=plan.art==='basement'||plan.art==='cash';
  return plan.actors.map((id,i)=>({id,pose:cards&&id!=='dealer'?'seated':'standing',pos:V(cards?(id==='dealer'?0:i===0?-.72:.73):discovery?(i===0?-.94:.94):(i-(plan.actors.length-1)/2)*1.08,0,cards?(id==='dealer'?-.95:1.04):discovery?-.20:Math.abs(i-(plan.actors.length-1)/2)*.12)}));
}
function stageActors(scene,plan,makeActor,resources){
  const list=[],cards=plan.art?.startsWith('cards')||plan.art==='loss',discovery=plan.art==='basement'||plan.art==='cash';
  for(const [i,{id,pos,pose}] of actorPlacements(plan).entries()){
    const a=modelFor(id,i,makeActor);if(!a)continue;a.position.copy(pos);a.name='cutscene-actor-'+id;scene.add(a);for(const v of fakeShadow(scene,pos))resources.add(v);
    a.userData.anim?.setCharacterId?.(id);list.push({id,a,pos,pose,anim:a.userData.anim,rig:a.userData.pedRig});
  }
  // Keep an intact two-person axis, with a slight front-facing angle instead
  // of models staring directly into the lens.
  for(const person of list){
    person.a.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    const other=list.find(v=>v!==person)||person,dx=other.pos.x-person.pos.x,dz=other.pos.z-person.pos.z;
    person.yaw=cards?(person.id==='dealer'?Math.PI:0):list.length===1?Math.PI:discovery?Math.atan2(person.pos.x, -(.15-person.pos.z)):Math.atan2(-dx,-(dz+.58));
    person.a.rotation.y=person.yaw;
  }
  return list;
}
function phoneProp(scene,person,resources){
  if(!person?.rig)return null;
  const body=new THREE.Group(),g=new THREE.BoxGeometry(.071,.133,.013),m=new THREE.MeshStandardMaterial({color:0x23272b,roughness:.46}),screen=new THREE.MeshBasicMaterial({color:0x7291a1}),sg=new THREE.BoxGeometry(.06,.121,.002);
  for(const x of [g,m,screen,sg])resources.add(x);body.add(new THREE.Mesh(g,m));const s=new THREE.Mesh(sg,screen);s.position.z=.007;body.add(s);scene.add(body);
  let bones={};person.rig.model?.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  const upper=bones.upperarm_r,fore=bones.lowerarm_r,hand=bones.hand_r;
  return {body,person,arm:upper&&fore&&hand?{upper,fore,hand}:person.rig.armR??null};
}
function positionPhone(ph,blend){
  if(!ph)return;
  const {person,body,arm}=ph,a=person.a;a.updateMatrixWorld(true);const p=a.localToWorld(V(.19,1.47,-.15));
  if(arm){reachArmTo(arm,p,blend*.85);arm.hand.getWorldPosition(body.position);body.position.add(V(0,.06,-.045).applyQuaternion(a.quaternion));body.quaternion.copy(a.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.13,-.58,-.12)));}
  else{body.position.copy(p);body.rotation.y=a.rotation.y;}
  body.visible=true;
}
function disposeActors(list){
  for(const {a,rig,anim} of list){anim?.mixer?.stopAllAction();if(rig?.model)anim?.mixer?.uncacheRoot(rig.model);
    // Some meshes share the licensed template geometry/textures. Only dispose
    // per-instance materials and skeletons; never poison the shared model bank.
    a.traverse(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose();if(o.isMesh){if(!rig?.skinned)o.geometry?.dispose?.();for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose?.();}});
    a.removeFromParent();
  }
}
function shot(plan,list,index,room=null){
  const style=shotStyle(plan,index),person=list.find(p=>p.id===plan.lines[index]?.actor)||list[0],other=list.find(p=>p!==person)||person;
  if(style==='insert'){
    if(plan.art?.startsWith('cards'))return {at:V(.24,2.7,.48),look:V(.08,.95,-.06),fov:38};
    return {at:V(.22,2.53,1.16),look:V(0,1.03,.15),fov:36};
  }
  if(style==='establish')return {at:V(.1,1.52,room?3.1:4.75),look:V(0,1.18,-.15),fov:43};
  const p=person.pos,seat=person.pose==='seated',head=seat?1.26:1.61;
  if(seat&&plan.art==='loss')return {at:V(0,1.46,-.52),look:V(0,1.14,1.02),fov:43};
  if(seat)return {at:V(p.x+(person.id==='connor'?.75:-.75),head+.10,p.z-1.25),look:V(p.x,head-.035,p.z),fov:40};
  if(plan.set==='home'&&list.length===2&&style==='medium-close'&&index===0)return {at:V(0,1.57,2.16),look:V(0,1.31,0),fov:43};
  if(style==='over-shoulder'&&other!==person){const dx=p.x-other.pos.x;
    // Near shoulder is offset to remain readable, never clips the lens.
    return {at:V(other.pos.x-Math.sign(dx)*.25,head+.08,other.pos.z+1.34),look:V(p.x,head-.06,p.z),fov:43};}
  return {at:V(p.x+(p.x>=0?-1.12:1.12),head+.02,p.z+1.62),look:V(p.x,head-.06,p.z-.06),fov:36};
}
// Find a filmable orientation within the *same authored playable room*.
// Actors, floor and every shot ray must fit. Never reposition the player's
// actual capsule, change the playable layout or remove collision. If the
// authored room is too tight for a shot sequence, the existing fictional
// cinematic set is the bounded fallback.
function sharedBackdrop(scenePlan,interior){
  const l=interior?.layout,t=interior?.target;if(!l||!t)return null;
  const isProp=!!(scenePlan.art&&t.item),center0=isProp?t.item:t.actor?{x:(t.x+t.actor.x)/2,z:(t.z+t.actor.z)/2,y:t.y}:t;
  const hidden=new Set(interior.hidden??[]);if(isProp)hidden.add(t.item.id);
  const actors=actorPlacements(scenePlan),opts={radius:.23,height:1.8,hidden};
  for(const [ox,oz] of [[0,0],[.35,0],[-.35,0],[0,.35],[0,-.35],[.65,0],[-.65,0],[0,.65],[0,-.65]]){
    const center=V(center0.x+(isProp?0:ox),center0.y,center0.z+(isProp?0:oz));
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,world=p=>p.clone().applyAxisAngle(V(0,1,0),angle).add(center);
      if(!actors.every(a=>{const q=world(a.pos);return interiorCanStand(l,q.x,q.z,q.y,opts);}))continue;
      const check=p=>{const q=world(p),f=interiorFloor(l,q.x,q.z);if(f===null||Math.abs(f-center.y)>.12||q.y<f+.04||q.y>f+l.height-.055)return false;return !interiorBlocked(l,q.x,q.z,q.y,{radius:.10,height:.05,hidden});};
      const valid=[-1,...scenePlan.lines.map((_,n)=>n)].every(n=>{const v=shot(scenePlan,actors,n,true);
        for(let j=0;j<=16;j++)if(!check(v.look.clone().lerp(v.at,j/16)))return false;return true;});
      if(valid)return {layout:l,center,angle,hidden};
    }
    if(isProp)break;
  }
  return null;
}
export function createStoryCinematics({makeActor}){
  let active=null,manifest=null;
  const focusLens=createCinematicLens();
  const score=createStoryScore({resolve:localFile});
  const gamepadButtons=()=>{try{return Array.from([...navigator.getGamepads()].find(Boolean)?.buttons??[],b=>b.pressed);}catch{return [];}};
  const gamepadTick=a=>{const next=gamepadButtons(),old=a.pad??[];a.pad=next;
    if(!old.length)return;const map={1:'[data-action=cut-skip]',2:'[data-action=cut-replay]',9:'[data-action=cut-pause]'};
    for(const [i,sel] of Object.entries(map))if(next[i]&&!old[i]){a.ui.querySelector(sel)?.click();break;}
  };
  function releaseAudio(a){if(a.audio){a.audio.pause();a.audio.removeAttribute('src');a.audio.load();a.audio=null;}}
  function stop(){const a=active;if(!a)return;active=null;focusLens.dispose();score.stop();speechArbiter.release(a);releaseAudio(a);disposeActors(a.list);
    for(const r of a.resources)r.dispose?.();a.scene.clear();document.body.classList.remove('roc-cutscene');}
  function updateCaption(){
    const a=active;if(!a)return;const line=a.plan.lines[a.index],speaker=a.ui.querySelector('[data-cut-speaker]'),text=a.ui.querySelector('[data-cut-line]'),status=a.ui.querySelector('[data-cut-status]'),button=a.ui.querySelector('[data-action=cut-pause]');
    if(speaker)speaker.textContent=line?.speaker?line.speaker+': ':'';
    if(text)text.textContent=line?.text??'';
    if(status)status.textContent=a.done?'Returning to play…':a.paused?'Paused':a.index<0?'':`${a.index+1} / ${a.plan.lines.length}`;
    if(button)button.textContent=a.paused?'Resume':'Pause';
  }
  function playLine(i){
    const a=active;if(!a)return;releaseAudio(a);a.index=i;a.age=0;a.waitAge=0;a.stallAge=0;a.lastVoiceTime=0;a.tail=0;a.voiceStarted=false;a.voiceFailed=false;a.done=i>=a.plan.lines.length;
    if(a.done){a.index=a.plan.lines.length-1;updateCaption();return;}
    const line=a.plan.lines[i],clip=line.cueId?expandedVoiceFor(line.cueId):manifest?.voiceFor?.(line.raw);a.duration=lineDuration(line,clip);a.shot=shot(a.plan,a.list,i,a.room);
    if(clip?.url){
      const url=localFile('.'+clip.url),audio=new Audio(url);audio.volume=volume();audio.preload='auto';a.audio=audio;
      // HTMLAudio may be restricted without a trusted click; caption duration
      // and controls always remain available. A late decode cannot advance state.
      audio.onplaying=()=>{if(active===a&&a.audio===audio)a.voiceStarted=true;};audio.onerror=()=>{if(active===a&&a.audio===audio)a.voiceFailed=true;};
      if(!document.hidden&&!a.paused)audio.play().catch(()=>{if(active===a&&a.audio===audio&&!a.paused&&!document.hidden)a.voiceFailed=true;});
    }
    updateCaption();
  }
  function start({stage,page,mission,ui,key,interior,voiceProgress,onComplete,onSkip}){
    if(active?.key===key){active.ui=ui;updateCaption();return true;}
    const cues=mission.canonical===true?expandedHook(mission.id,key,voiceProgress):null,plan=makeScenePlan(stage,cues?{...(page??{}),lines:cues}:page);if(!plan)return false;stop();
    const scene=new THREE.Scene();scene.background=new THREE.Color(0x22252b);
    const room=sharedBackdrop(plan,interior);const set=buildSet(scene,plan,room),list=stageActors(scene,plan,makeActor,set.resources);
    const camera=new THREE.PerspectiveCamera(43,1,.08,45),a={key,plan,ui,onComplete,onSkip,tail:0,waitAge:0,stallAge:0,lastVoiceTime:0,scene,camera,...set,list,index:-1,age:0,total:0,paused:false,done:false,duration:1.1,shot:shot(plan,list,-1,room),audio:null,voicePending:!manifest,pad:gamepadButtons()};
    if(plan.kind==='call')a.phone=phoneProp(scene,list[0],a.resources);
    active=a;score.start(mission,key);speechArbiter.claim(a,100,stop);document.body.classList.add('roc-cutscene');updateCaption();
    getVoices().then(v=>{manifest=v;if(active===a)a.voicePending=false;});
    return true;
  }
  function action(name){const a=active;if(!a)return false;
    if(name==='cut-pause'){a.paused=!a.paused;syncPlayback(a);updateCaption();return true;}
    if(name==='cut-replay'){a.paused=false;a.done=false;a.completionSent=false;score.replay();playLine(0);return true;}
    if(name==='cut-skip'){a.onSkip?.();return true;}
    return false;
  }
  function syncPlayback(a){
    score.setPaused(a.paused||document.hidden);
    if(!a.audio||a.voiceFailed||a.audio.ended)return;
    if(a.paused||document.hidden)a.audio.pause();
    else a.audio.play().catch(()=>{if(active===a&&!a.paused&&!document.hidden)a.voiceFailed=true;});
  }
  document.addEventListener('visibilitychange',()=>{if(active)syncPlayback(active);});
  function draw(renderer,canvas,dt){
    const a=active;if(!a)return false;if(a.audio)a.audio.volume=volume();gamepadTick(a);if(active!==a)return false;const d=Math.min(.08,Math.max(0,dt||0));score.tick({index:a.index,dialogue:!!a.plan.lines[a.index]&&!a.done&&(!a.audio||!a.audio.ended),dt:d,done:a.done,hidden:document.hidden,scenePaused:a.paused});if(!a.paused&&!document.hidden){
      a.total+=d;
      if(a.done){a.tail+=d;}
      else if(a.audio&&!a.voiceFailed){
        // Never advance an audible line before the media has actually ended.
        // A bounded no-progress watchdog handles blocked autoplay or stalled media.
        if(a.audio.ended){a.tail+=d;if(a.tail>=.38)playLine(a.index+1);}
        else if(!a.voiceStarted){a.waitAge+=d;if(a.waitAge>=5){a.voiceFailed=true;releaseAudio(a);}}
        else {
          const now=a.audio.currentTime;
          a.stallAge=now>a.lastVoiceTime+.001?0:a.stallAge+d;
          a.lastVoiceTime=now;a.age=Math.max(a.age,now);
          if(a.stallAge>=8){a.voiceFailed=true;releaseAudio(a);}
        }
      }else{if(a.voiceFailed&&a.audio)releaseAudio(a);a.age+=d;if(a.age>=a.duration&&(!a.voicePending||a.total>5))playLine(a.index+1);}

      const speaker=a.plan.lines[a.index]?.actor,person=a.list.find(v=>v.id===speaker);
      for(const p of a.list){const focus=person&&person!==p?person:a.list.find(v=>v!==p)||p;
        const look=['basement','cash'].includes(a.plan.art)?V(0,1.04,.15):a.plan.art==='cards21'?V(.12,.95,-.24):focus.pos.clone().add(V(0,focus.pose==='seated'?1.25:1.57,0));
        const speaking=p.id===speaker&&!a.done&&a.age<a.duration-.12;
        // Expressive reactions are deliberately silent, bounded face poses;
        // mouth phonemes and audio lip-sync are not simulated.
        const emotion=a.plan.art==='loss'||a.plan.art==='cards21'||a.plan.art==='cash'?'tense':
          a.plan.set==='home'||a.plan.site==='a1Pete'?'warm':'neutral';
        p.anim?.update(d,{speed:0,heading:p.yaw+Math.PI/2,grounded:true,vz:0,talking:speaking,emotion,sitting:p.pose==='seated',look});
        if(p.pose!=='seated'&&a.total<.25)p.anim?.plant?.(d,()=>0);
      }
      positionPhone(a.phone,Math.min(1,a.total*2.3));
      if(a.props.lid)a.props.lid.rotation.x=-(a.plan.art==='cash'?1.55:Math.min(1.45,Math.max(0,a.total-.45)*1.35));
      if(a.props.last){const reveal=a.plan.art==='cards21'||a.plan.art==='loss';a.props.last.visible=reveal;if(reveal){const flip=a.plan.art==='loss'?0:Math.PI*(1-Math.min(1,a.total/.85));a.props.last.rotation.x=flip;a.props.last.position.y=.957+Math.sin(flip)*.17;}}
    }
    const s=a.shot,aspect=Math.max(.4,canvas.clientWidth/Math.max(1,canvas.clientHeight));a.camera.aspect=aspect;a.camera.fov=Math.min(64,s.fov*(aspect<1.1?1.28:1));
    const glide=Math.min(.15,a.age*.022),dir=s.look.clone().sub(s.at).normalize();
    a.camera.position.copy(s.at).addScaledVector(dir,glide);if(!a.room&&aspect<.95&&shotStyle(a.plan,a.index)==='establish')a.camera.position.addScaledVector(dir,-Math.min(1.1,(1/aspect-1)*1.3));a.camera.lookAt(s.look);a.camera.updateProjectionMatrix();
    // Renderer flags are scoped: no changes to game settings or framebuffer.
    const oldExposure=renderer.toneMappingExposure;renderer.toneMappingExposure=a.palette.exposure*(a.room?.90:1)*exposureMultiplier(renderer.rocVisualGrade);
    try{
      const style=shotStyle(a.plan,a.index);
      a.focusActive=focusLens.render(renderer,a.scene,a.camera,a.camera.position.distanceTo(s.look),{
        enabled:renderer.rocVisualGrade?.cinematicDof!==false&&style!=='establish',low:!!renderer.rocVisualGrade?.low});
    }finally{renderer.toneMappingExposure=oldExposure;}
    if(active===a&&a.done&&!a.paused&&!document.hidden&&a.tail>=.65&&!a.completionSent){a.completionSent=true;a.onComplete?.();}
    return true;
  }
  return {start,stop,action,draw,get active(){return !!active;},get debug(){const a=active;return a?{key:a.key,index:a.index,cueId:a.plan.lines[a.index]?.cueId??null,cueCount:a.plan.lines.length,style:shotStyle(a.plan,a.index),focusActive:!!a.focusActive,scene:a.plan.set,sharedRoom:a.room?.layout.id??null,art:a.plan.art,actors:a.list.map(p=>p.id),done:a.done,voice:!!a.audio,voicePlaying:!!a.audio&&!a.audio.paused&&a.voiceStarted&&!a.voiceFailed,voiceTime:a.audio?.currentTime??0,voiceDuration:a.audio?.duration??0,voiceVolume:a.audio?.volume??null,voiceFailed:a.voiceFailed,paused:a.paused,voiceReadyState:a.audio?.readyState??0,score:score.debug}:null;}};
}
