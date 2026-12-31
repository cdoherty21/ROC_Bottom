"""Matched actual published map high-speed stream traversal; frame intervals
are software Chromium measurements, never a device-GPU FPS claim.
Scripted actor coordinates move along the same source East Main Street line;
normal game loop performs actual fetch, render, physics and geometry lifecycle.
"""
import json,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
base,site=[Path(p).resolve() for p in sys.argv[1:3]]
out=Path('qa-traversal-output');out.mkdir(exist_ok=True)
import contextlib
@contextlib.contextmanager
def serve(d):
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 p=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(d)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:time.sleep(.3);yield f'http://127.0.0.1:{port}/'
 finally:p.terminate()
FREEZE="""()=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.ow().traffic.cars=[];R.ow().traffic.peds=[];R.ow().traffic.nextCarSpawn=1e9;R.ow().traffic.maxPeds=0;R.keys.clear();}"""
CAPTURE="""async()=>{const R=roc3d,ver=(await fetch('release.json').then(q=>q.json())).version,core=await import('./rapier_world.js?v='+ver);
 const proto=core.RenderedGround.prototype,face=proto.faces;let count=0,cost=0;
 proto.faces=function(...args){const t=performance.now();const v=face.apply(this,args);cost+=performance.now()-t;count++;return v;};
 const records=[],long=[];let active=false,last=0;const obs=new PerformanceObserver(l=>{if(active)for(const e of l.getEntries())long.push(e.duration);});obs.observe({type:'longtask'});
 function sample(t){if(active&&last)records.push(t-last);last=t;requestAnimationFrame(sample);}requestAnimationFrame(sample);
 window.traversalPerf={begin(){records.length=long.length=0;count=cost=0;active=true;last=0;},end(){active=false;let sorted=[...records].sort((a,b)=>a-b);const pct=q=>sorted[Math.floor((sorted.length-1)*q)]||0;return {frames:sorted.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:sorted.at(-1)||0,longTasks:long.length,longTaskMs:long.reduce((a,b)=>a+b,0),faceCalls:count,faceMs:cost};}};}"""
STAGE="""p=>{const R=roc3d,m=R.me;let z=R.walkGround(p[0],p[1],m.z+.6);Object.assign(m,{x:p[0],y:p[1],z,drawZ:z,heading:.28,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=.28-Math.PI/2;R.rig.pivot=null;}"""
STATE="""()=>{const R=roc3d;return {chunks:[...R.chunks].filter(q=>q[1].group).map(([id,c])=>{let meshes=0,tri=0;c.group.traverse(o=>{if(o.isMesh&&o.geometry){meshes++;tri+=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1);}});return [id,meshes,tri,c.colliders.length];}).sort((a,b)=>a[0].localeCompare(b[0])),position:[R.me.x,R.me.y],quality:R.quality,pixelRatio:R.renderer.getPixelRatio(),ground:R.walkGround(R.me.x,R.me.y),solid:R.characterSolid(R.me.x,R.me.y,R.me.z)};}"""
# Sample same road on its actual gently varying map axis; the source line
# from E Main is near y=0.28*x+718, 2km of ordinary stream traversal.
points=[[-1250+i*24,round(718+.28*(-1250+i*24),3)] for i in range(42)]
results={}
with serve(base) as before,serve(site) as after,sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 for label,url in [('before',before),('after',after)]:
  page=browser.new_page(viewport={'width':720,'height':480},device_scale_factor=1);page.set_default_timeout(120000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.goto(url+'?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.evaluate("document.querySelector('#gs-free-roam').click()")
   page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
   page.evaluate("p=>roc3d.respawnAt({x:p[0],y:p[1],name:'Traversal QA'},[])",points[0]);page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
   page.evaluate(FREEZE);page.evaluate(CAPTURE);page.wait_for_timeout(800)
   page.evaluate("traversalPerf.begin()")
   for pt in points:
    page.evaluate(STAGE,pt);page.wait_for_timeout(400)
   metrics=page.evaluate("traversalPerf.end()")
   # Let the exact visible zone settle. Candidate and baseline must both
   # retain all target tiles and the exact same colliders / mesh topology.
   page.wait_for_function("()=>[...roc3d.stream().target].every(k=>roc3d.chunks.get(k)?.group)",timeout=180000)
   page.evaluate(STAGE,points[-1]);page.wait_for_timeout(800)
   state=page.evaluate(STATE);page.screenshot(path=str(out/(label+'.png')))
   # Also play an actual sustained keyboard sprint rather than infer
   # input responsiveness from the controlled streaming path.
   start=page.evaluate("({x:roc3d.me.x,y:roc3d.me.y})")
   page.evaluate("traversalPerf.begin()")
   page.keyboard.down("Shift");page.keyboard.down("w")
   page.wait_for_timeout(3500)
   page.keyboard.up("w");page.keyboard.up("Shift")
   sprint=page.evaluate("p=>({distance:Math.hypot(roc3d.me.x-p.x,roc3d.me.y-p.y),speed:roc3d.me.speed,solid:roc3d.characterSolid(roc3d.me.x,roc3d.me.y,roc3d.me.z)})",start)
   sprint['metrics']=page.evaluate("traversalPerf.end()")
   print(label,metrics,state,'actual sprint',sprint,flush=True)
   results[label]={'metrics':metrics,'state':state,'sprint':sprint,'errors':errors}
   assert not errors,errors
   assert metrics['frames']>=12,metrics
  finally:page.close()
 browser.close()
(out/'measurements.json').write_text(json.dumps(results,indent=2))
assert results['before']['state']['chunks']==results['after']['state']['chunks'],results
assert abs(results['before']['state']['ground']-results['after']['state']['ground'])<1e-6
assert results['before']['state']['pixelRatio']==results['after']['state']['pixelRatio']
assert results['before']['state']['solid']==results['after']['state']['solid']
print('Matched route, geometry, collision and quality PASS. Timing distributions reported (not asserted).',flush=True)
