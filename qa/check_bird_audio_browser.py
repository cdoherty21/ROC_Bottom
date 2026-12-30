"""Actual packaged game audio, captured after the real mixer/compressor.

No source/game state is modified. Use an explicit synthetic proving-map
site locally; the one-shot regional workflow builds the real pinned map.
"""
import base64
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

site=Path(sys.argv[1] if len(sys.argv)>1 else ".cloud/site").resolve()
assert (site/"release.json").is_file()
out=Path(os.environ.get("ROC_BIRD_QA_OUT","qa-bird-audio-output"))
out.mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.3)
    with sync_playwright() as p:
        chrome=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
        browser=p.chromium.launch(executable_path=chrome,headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        page=browser.new_page(viewport={"width":900,"height":650})
        page.set_default_timeout(120000)
        errors=[];audio_requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r:audio_requests.append(r.url) if "/audio/field/" in r.url else None)
        # Capture the actual destination signal, after the original compressor,
        # with a parallel browser-only MediaStreamDestination. No new audio.
        page.add_init_script("""(()=>{
          const connect=AudioNode.prototype.connect;
          AudioNode.prototype.connect=function(dest,...args){
            const r=connect.call(this,dest,...args);
            if(dest===this.context.destination&&!window.__qaSoundTap){
              const tap=this.context.createMediaStreamDestination();connect.call(this,tap);
              window.__qaSoundTap=tap;window.__qaAudioContext=this.context;
            }return r;};
        })()""")
        page.goto(f"http://127.0.0.1:{port}/?quality=low",wait_until="domcontentloaded")
        page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000)
        initial=page.evaluate("roc3d.audio()")
        assert not initial["unlocked"] and initial["state"]=="locked" and not audio_requests,initial
        page.locator("#gs-free-roam").click()
        page.wait_for_function("roc3d?.me?.ready && !roc3d.shell()?.opaqueMenu && roc3d.audio().state==='running'",timeout=240000)
        page.evaluate("""()=>{const r=roc3d;r.clock().hour=7;r.clock().running=false;
            r.weather().set({...r.shell().settings,time:'day',weather:'sun'});r.rig.mode='mid';}""")
        page.wait_for_function("window.__qaSoundTap && roc3d.audio().bufferCount>6",timeout=120000)
        page.evaluate("""()=>{window.__qaAudioChunks=[];const rec=new MediaRecorder(__qaSoundTap.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});window.__qaRecorder=rec;
          rec.ondataavailable=e=>{if(e.data.size)__qaAudioChunks.push(e.data)};rec.start(1000);}""")
        dawnStart=page.evaluate("roc3d.audio().birdCalls")
        page.wait_for_function("n=>roc3d.audio().birdCalls>=n+3",arg=dawnStart,timeout=90000)
        page.wait_for_timeout(3800) # allow full field phrase to finish
        dawn=page.evaluate("roc3d.audio()")
        media=page.evaluate("""async()=>{const rec=__qaRecorder;await new Promise(resolve=>{rec.onstop=resolve;rec.stop();});
          const b=new Blob(__qaAudioChunks,{type:'audio/webm'});return await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(b);});}""")
        (out/"dawn-actual-mix.webm").write_bytes(base64.b64decode(media))
        assert dawn["birdCalls"]>=dawnStart+3 and dawn["activeVoices"]<=dawn["maxVoices"],dawn
        # Night and heavy rain suppress new calls, regardless of real frame-rate.
        page.evaluate("()=>{roc3d.clock().hour=2;}")
        page.wait_for_timeout(11000)
        night=page.evaluate("roc3d.audio()");assert night["birdCalls"]==dawn["birdCalls"],night
        page.evaluate("()=>{roc3d.clock().hour=12;roc3d.weather().set({...roc3d.shell().settings,weather:'rain',time:'day'});}")
        page.wait_for_timeout(9000)
        rain=page.evaluate("roc3d.audio()");assert rain["birdCalls"]==night["birdCalls"],rain
        # The normal ambience setting silences the bird scheduler as well as
        # the ambience bus (preserves other independent user volume controls).
        page.evaluate("""async()=>{const r=roc3d;r.weather().set({...r.shell().settings,weather:'sun',time:'day'});const version=(await fetch('release.json').then(x=>x.json())).version;
            const s=await import('./sfx.js?v='+version);s.configureSound({...r.audio().settings,ambience:0});}""")
        page.wait_for_timeout(8000)
        muted=page.evaluate("roc3d.audio()");assert muted["settings"]["ambience"]==0 and muted["birdCalls"]==rain["birdCalls"],muted
        assert not errors,errors
        result={"release":json.loads((site/"release.json").read_text()),"initial":initial,"dawn":dawn,"night":night,"rain":rain,"muted":muted,"audioRequests":len(audio_requests),"pageErrors":errors}
        (out/"measurements.json").write_text(json.dumps(result,indent=2))
        print("Actual packaged game: trusted gesture unlock; three real outdoor calls, night/rain/mute suppressed, no errors; captured post-compressor audio.",json.dumps(result),flush=True)
        browser.close()
finally:
    server.terminate()
