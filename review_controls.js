// Local editor controls. Capture the rendered scene only; never include Studio UI or other tabs.
import {advanceReviewCamera} from './review_location.js?v=5abae64f22';

export function createReviewControls(canvas, render, setView, swapMotion, swapCamera) {
  const held=new Set();
  let view=null,drag=null,recorder=null,videoTrack=null,clipCanvas=null,clipContext=null,lastVideoFrame=0,stopTimer=0,timeTimer=0,flying=true,third=false;
  const panel=document.createElement('section');
  panel.id='review-bar';panel.className='review-bar';panel.setAttribute('aria-label','Live editor controls');
  panel.innerHTML='<div class="review-row"><a href="./">‹ Back to map</a><span class="review-mode">GOD MODE</span><span class="review-actions"><button id="review-camera" disabled title="Switch cameras (V)">First person</button><button id="review-motion" disabled title="Switch modes (F6)">Switch to Game Mode</button><button id="review-shot" disabled>Copy screenshot</button><button id="review-clip" disabled>Record clip</button></span></div><span id="review-status" role="status">Loading scene…</span>';
  const style=document.createElement('style');
  style.textContent=`.roc-live-review [id^=ow-],.roc-live-review #toast,.roc-live-review #target,.roc-live-review #prompt{display:none!important}.review-bar{position:fixed;z-index:40;top:12px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);padding:9px 11px;background:#101a21ed;border:1px solid #405058;border-radius:9px;color:#dce8e5;font:600 12px system-ui;box-shadow:0 5px 18px #0006}.review-row,.review-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.review-row a{color:#c9ee87;text-decoration:none;padding:5px 2px}.review-mode{font-size:9px;letter-spacing:.12em;padding:5px 6px;color:#b2c1c5;border-right:1px solid #405058}.review-bar button{font:inherit;color:#eef4f0;background:#283940;border:1px solid #526970;border-radius:5px;padding:6px 8px;cursor:pointer}#review-motion{background:#c9ee87;color:#111a20}#review-motion:hover{background:#deffab}.review-bar button:hover{background:#3a4e54}.review-bar button:disabled{opacity:.47;cursor:wait}.review-bar #review-clip[data-recording]{color:#ffcdc3;border-color:#d6715f}#review-status{display:block;margin:5px 2px 0;color:#b9cbd0;font-size:10px}`;
  document.head.append(style);document.body.append(panel);
  const shot=panel.querySelector('#review-shot'),clip=panel.querySelector('#review-clip'),status=panel.querySelector('#review-status');
  const camera=panel.querySelector('#review-camera'),motion=panel.querySelector('#review-motion');
  const say=text=>{status.textContent=text;};
  const help=()=>flying?'WASD fly · E/Q up/down · J at teal doors · F6 for Game Mode · Esc releases mouse':'WASD move · J at teal doors · V switches view · F6 for God Mode';
  const captureStamp=()=>new Date().toISOString().slice(0,19).replace(/[T:]/g,'-');
  const download=(blob,extension)=>{
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ROC Bottom - '+captureStamp()+'.'+extension;
    a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  };
  async function screenshot(){
    if(!view)return;
    try{
      // Render and ask for the pixels in this event; WebGL need not keep its drawing buffer.
      render();
      const png=new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No screenshot pixels')),'image/png'));
      if(navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
        try{await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);say('Screenshot copied. Paste it into Claude or Codex.');return;}catch{}
      }
      download(await png,'png');say('Screenshot downloaded. Attach the PNG to your chat.');
    }catch{say('Screenshot could not be captured. Try again once the scene is loaded.');}
  }
  function toggleClip(){
    if(!view)return;
    if(recorder?.state==='recording'){recorder.stop();return;}
    if(!canvas.captureStream||typeof MediaRecorder==='undefined'){say('This browser can’t record the scene. Try Chrome or Edge.');return;}
    let stream;
    try{
      // Copy completed WebGL frames into a small capture canvas. This also works with
      // a non-preserved WebGL drawing buffer and keeps the encoder lightweight.
      clipCanvas=document.createElement('canvas');
      const ratio=Math.min(1,1280/canvas.width,720/canvas.height);
      clipCanvas.width=Math.max(2,2*Math.floor(canvas.width*ratio/2));
      clipCanvas.height=Math.max(2,2*Math.floor(canvas.height*ratio/2));
      clipContext=clipCanvas.getContext('2d',{alpha:false});
      const mimeType=['video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
      const manual=typeof globalThis.CanvasCaptureMediaStreamTrack?.prototype?.requestFrame==='function';
      render();clipContext.drawImage(canvas,0,0,clipCanvas.width,clipCanvas.height);
      stream=clipCanvas.captureStream(manual?0:24);
      videoTrack=manual?stream.getVideoTracks()[0]:null;lastVideoFrame=0;
      const capture=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:3000000});
      const chunks=[];let failed=false;recorder=capture;
      const finish=()=>{clearTimeout(stopTimer);clearInterval(timeTimer);for(const t of stream.getTracks())t.stop();delete clip.dataset.recording;clip.textContent='Record clip';recorder=videoTrack=clipCanvas=clipContext=null;};
      capture.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      capture.onerror=()=>{failed=true;finish();say('Recording failed. Try a shorter clip.');};
      capture.onstop=()=>{
        finish();if(failed)return;
        if(!chunks.length){say('No video frames captured. Try recording again.');return;}
        const type=capture.mimeType||chunks[0].type||'video/webm';
        download(new Blob(chunks,{type}),type.includes('mp4')?'mp4':'webm');
        say('Clip downloaded. Attach it to Claude or Codex.');
      };
      capture.start(250);videoTrack?.requestFrame();
      const began=performance.now();
      clip.dataset.recording='';clip.textContent='Stop · 0s';
      say('Recording the scene, up to 15 seconds. Press R or use Stop.');
      timeTimer=setInterval(()=>{clip.textContent='Stop · '+Math.floor((performance.now()-began)/1000)+'s';},200);
      stopTimer=setTimeout(()=>{if(capture.state==='recording')capture.stop();},15000);
    }catch{
      if(stream)for(const t of stream.getTracks())t.stop();
      recorder=videoTrack=clipCanvas=clipContext=null;say('Recording could not start. Screenshot capture is still available.');
    }
  }
  function changeCamera(){if(!view)return;third=!third;camera.textContent=third?'Third person':'First person';camera.setAttribute('aria-pressed',String(third));swapCamera(third);if(flying)setView(view,third);}
  function changeMotion(){
    if(!view)return;
    const next=swapMotion(!flying,view,third);
    if(!next){say(flying?'No clear ground here. Fly closer to a street and try again.':'Exit the vehicle before changing to flight.');return;}
    flying=!flying;view=next;held.clear();motion.textContent=flying?'Switch to Game Mode':'Switch to God Mode';
    panel.querySelector('.review-mode').textContent=flying?'GOD MODE':'GAME MODE';
    motion.blur();
    if(flying)setView(view,third);say(help());
  }
  camera.addEventListener('click',changeCamera);motion.addEventListener('click',changeMotion);
  shot.addEventListener('click',screenshot);clip.addEventListener('click',toggleClip);
  const typed=e=>['INPUT','TEXTAREA','BUTTON','A'].includes(e.target?.tagName);
  const captured=new Set(['w','a','s','d','q','e',' ','control','shift','p','r','m','o','v','f','i','enter','escape','arrowup','arrowdown','arrowleft','arrowright']);
  addEventListener('keydown',e=>{
    if(typed(e)&&document.pointerLockElement!==canvas)return;
    const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&k!=='control')return;
    const editorKey=['p','r','v','f6'].includes(k);
    if(!editorKey&&(!flying||(!captured.has(k)&&!/^([a-z0-9])$/.test(k))))return;
    if(k!=='escape')e.preventDefault();e.stopImmediatePropagation();
    if(k==='p'&&!e.repeat)screenshot();else if(k==='r'&&!e.repeat)toggleClip();
    else if(k==='v'&&!e.repeat)changeCamera();else if(k==='f6'&&!e.repeat)changeMotion();else held.add(k);
  },true);
  addEventListener('keyup',e=>held.delete(e.key.toLowerCase()),true);
  addEventListener('blur',()=>held.clear());
  document.addEventListener('pointerlockchange',()=>{held.clear();});
  function look(dx,dy){
    if(!view)return;
    view.yaw-=dx*.0025;view.pitch=Math.max(-1.54,Math.min(1.54,view.pitch-dy*.0023));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!view||!flying)return;
    e.stopImmediatePropagation();
    if(e.pointerType==='mouse'&&canvas.requestPointerLock){
      try{const pending=canvas.requestPointerLock();pending?.catch(()=>{say('Pointer lock unavailable; drag to look.');});}catch{say('Pointer lock unavailable; drag to look.');}
    }
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    if(e.pointerType!=='mouse')canvas.setPointerCapture(e.pointerId);
  },true);
  addEventListener('pointermove',e=>{
    if(!flying)return;
    if(document.pointerLockElement===canvas){look(e.movementX,e.movementY);e.stopImmediatePropagation();}
    else if(drag?.id===e.pointerId){look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;}
  },true);
  const stopDrag=()=>{drag=null;};
  addEventListener('pointerup',stopDrag);addEventListener('pointercancel',stopDrag);
  canvas.style.touchAction='none';
  return {
    clearMotion(){held.clear();stopDrag();},
    get flying(){return flying;},
    frame(now){
      if(clipContext&&now-lastVideoFrame>=1000/24){
        lastVideoFrame=now;
        clipContext.drawImage(canvas,0,0,clipCanvas.width,clipCanvas.height);
        videoTrack?.requestFrame();
      }
    },
    start(initial,label){view=initial;setView(view,third);for(const button of [shot,clip,camera,motion])button.disabled=false;say(label?label+' · '+help():help());},
    step(dt){if(!view||!flying)return;view=advanceReviewCamera(view,held,dt);setView(view,third);},
  };
}
