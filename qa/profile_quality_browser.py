"""Pinned published game baseline and candidate profiling, without quality changes."""
import json, sys, shutil, time, statistics, os, pathlib, http.server, threading
from collections import Counter
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve(); out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_address[1]}/?quality=low&hold=1&fresh=1'
report={};errors=[]
def record(k,v):report[k]=v;print(k,json.dumps(v)[:2000],flush=True);(out/'report.json').write_text(json.dumps(report,indent=2))
def profile_end(cdp,label):
 p=cdp.send('Profiler.stop')['profile'];(out/(label+'.cpuprofile')).write_text(json.dumps(p));nodes={n['id']:n for n in p['nodes']};counts=Counter()
 for sample,dt in zip(p.get('samples',[]),p.get('timeDeltas',[])):
  f=nodes[sample]['callFrame'];counts[(f.get('functionName'),f.get('url','').split('?')[0].rsplit('/',1)[-1],f.get('lineNumber'))]+=dt/1000
 record(label+'_cpu_top',[(k,round(v,3)) for k,v in counts.most_common(35)])
def prepare(page,cdp,label):
 cdp.send('Profiler.start');t=time.perf_counter();print('launch',label,flush=True);page.goto(url,wait_until='commit',timeout=180000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);title=time.perf_counter()-t;print('title',title,flush=True);page.locator('#gs-free-roam').click();page.wait_for_function("window.roc3d?.me?.ready && roc3d.ow()?.car?.placed && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000)
 ready=time.perf_counter()-t;profile_end(cdp,label+'_startup');record(label+'_startup',{'title':title,'playable':ready,'resources':page.evaluate("performance.getEntriesByType('resource').map(e=>({name:e.name.split('?')[0].replace(location.origin,''),ms:Math.round(e.duration),size:e.transferSize,body:e.decodedBodySize})).sort((a,b)=>b.ms-a.ms).slice(0,30)"),'heap':page.evaluate('performance.memory?.usedJSHeapSize')})
 page.wait_for_function('roc3d.chunks.size>=3 && [...roc3d.chunks.values()].every(c=>!c.pending)',timeout=120000)
 page.evaluate("()=>{roc3d.clock().hour=13;roc3d.clock().running=false;roc3d.weather().setSky({a:'day',b:'day',t:0});roc3d.cam.yaw=-Math.PI/2;roc3d.cam.pitch=.02;roc3d.rig.touched(performance.now());}")
 page.wait_for_timeout(2500)
def sample(page,cdp,label,seconds=6,key=None):
 page.evaluate('()=>{window.__qaf=[];let p=performance.now();window.__qac=true;function f(t){if(!__qac)return;__qaf.push(t-p);p=t;requestAnimationFrame(f)}requestAnimationFrame(f);}')
 cdp.send('Profiler.start');
 if key:page.keyboard.down(key)
 page.wait_for_timeout(seconds*1000)
 if key:page.keyboard.up(key)
 profile_end(cdp,label); d=page.evaluate('''()=>{window.__qac=false;let r=roc3d;return {frames:__qaf,position:[r.me.x,r.me.y,r.me.z],driving:r.ow().driving,cars:r.ow().traffic.cars.length,peds:r.ow().traffic.peds.length,draws:r.renderer.info.render.calls,tris:r.renderer.info.render.triangles,geometries:r.renderer.info.memory.geometries,textures:r.renderer.info.memory.textures,heap:performance.memory?.usedJSHeapSize,quality:r.quality,pixelRatio:r.renderer.getPixelRatio(),chunkList:[...r.chunks.keys()]}}''');f=d.pop('frames');d.update(frames=len(f),meanMs=round(statistics.mean(f),3) if f else None,p95ms=round(sorted(f)[min(len(f)-1,int(len(f)*.95))],3) if f else None);record(label,d)
 page.screenshot(path=str(out/(label+'.png')),timeout=120000)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-precise-memory-info'])
  c=b.new_context(viewport={'width':960,'height':600},device_scale_factor=1);p=c.new_page();p.set_default_timeout(120000);p.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)));p.add_init_script("localStorage.setItem('roc.settings.v1',JSON.stringify({clock:'frozen',quality:'low',look:2,season:'fall',weather:'sun',time:'day'}));")
  cdp=c.new_cdp_session(p);cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':1000});prepare(p,cdp,'cold');sample(p,cdp,'still');sample(p,cdp,'walk',6,'w')
  prepare(p,cdp,'warm');sample(p,cdp,'warm_still',4)
  record('errors',errors);b.close()
finally:server.shutdown()
