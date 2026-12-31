"""Pinned public site and candidate source A/B. Real WebGL, fixed Low setting.
No production changes or claimed hardware FPS. Separate deterministic CPU
step timings and a matched static rendered view from real movement frame data.
"""
import base64, http.server, json, os, pathlib, shutil, statistics, subprocess, sys, threading, time, re
from collections import Counter
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve(); out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
release=json.loads((site/'release.json').read_text()); version=release['version']; assert release['commit']=='2d3a73f3cf1536bb0f5e8e8a12c5242bd8161fc3'
root=pathlib.Path(__file__).resolve().parents[1]
mods={}
for p in ['play3d.js','photoreal3d.js','photoreal_decode.js','cloud/static_api.js']:
 s=(root/p).read_text()
 if p!='cloud/static_api.js':
  # Mirror cloud.mjs's exact relative-import and release-tag rewrites.
  def absolute(m):
   q,u=m[1],m[2]; target=u[1:].replace('.mjs','.js')
   return q+'./'+target if (site/target).is_file() else m[0]
  s=re.sub(r"(['\"`])(/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['\"`?])",absolute,s)
  s=re.sub(r"(['\"`])\./([\w-]+)\.mjs\1",r"\1./\2.js\1",s)
  s=re.sub(r"((?:\bfrom|\bimport)\s*\(?\s*|\b(?:src|href)=)([\"'])(\.\.?/[\w./-]+\.(?:js|css|jpg|jpeg|webp|png))\2",lambda m:m[1]+m[2]+m[3]+'?v='+version+m[2],s)
  s=s.replace(' · Aerial photos: ${detail.ortho.credit} (local reference copy) ','') if p=='play3d.js' else s
 mods[pathlib.Path(p).name]=s
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*args):pass
 def do_GET(self):
  clean=self.path.split('?')[0]
  # Both environments use the same immutable data and complete assets. Serve
  # source overrides only under the candidate prefix, without browser routing
  # interception (Playwright route disables HTTP cache and biases warm loads).
  if clean.startswith('/candidate/'):
   name=clean.split('/')[-1]
   if clean.count('/')==2 and name in mods:
    b=mods[name].encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','public,max-age=3600');self.end_headers();self.wfile.write(b);return
   self.path=self.path.replace('/candidate','',1)
  return super().do_GET()
 def end_headers(self):
  if '?' in self.path and 'v=' in self.path:self.send_header('Cache-Control','public,max-age=3600')
  super().end_headers()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_address[1]}/'
# A separate HTML-free origin page to run the original GPU shader and the
# candidate's exact same shader on an actual worker and compare readback.
OLD=(site/'photoreal3d.js').read_text();start=OLD.index('async function trusted(format)');end=OLD.index('export async function initPhotoreal',start);OLD=OLD[start:end].replace('import(\'./photoreal_decode.js?v='+version+'\')','import("/photoreal_decode.js?v='+version+'")')
PROBE="""async ({old,version})=>{const D=await import('/candidate/photoreal_decode.js?v='+version);let originalPixels=null;const read=WebGL2RenderingContext.prototype.readPixels;WebGL2RenderingContext.prototype.readPixels=function(...args){const x=read.apply(this,args);if(args[6] instanceof Uint8Array)originalPixels=Array.from(args[6]);return x;};let plain=null;const baseline=eval('('+old+')');
 const c=document.createElement('canvas'),g=c.getContext('webgl2'),fingerprint=D.textureProbeFingerprint(g);const results=[];for(const format of ['s3tc','etc']){
 originalPixels=null;let t=performance.now(),oldGood=await baseline(format),oldMs=performance.now()-t,pixels=originalPixels;originalPixels=null;
 t=performance.now();const direct=D.probePackedPicture(format,true),directMs=performance.now()-t;
 const worker=new Worker('/candidate/photoreal_decode.js?v='+version,{type:'module'});let heartbeats=0;const beat=setInterval(()=>heartbeats++,8);t=performance.now();const actual=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('worker probe timed out')),45000);worker.onmessage=({data})=>{clearTimeout(timer);data.error?reject(Error(data.error)):resolve(data.r)};worker.onerror=e=>{clearTimeout(timer);reject(Error(e.message||'worker probe failed'));};worker.postMessage({n:1,kind:'trust',args:[format,true]});}).finally(()=>{worker.terminate();clearInterval(beat);});const workerMs=performance.now()-t;
 const accepted=actual.good&&actual.fingerprint===fingerprint,choice=accepted?true:direct.good;
 results.push({format,oldGood,directGood:direct.good,workerGood:actual.good,sameFingerprint:actual.fingerprint===fingerprint,directFingerprint:direct.fingerprint===fingerprint,choice,workerAccepted:accepted,oldMs,directMs,workerMs,heartbeats,directPixelsMatch:pixels&&direct.pixels?pixels.length===direct.pixels.length&&pixels.every((v,i)=>v===direct.pixels[i]):null,workerPixelsMatch:pixels&&actual.pixels?pixels.length===actual.pixels.length&&pixels.every((v,i)=>v===actual.pixels[i]):null,meanError:actual.meanError});}
 WebGL2RenderingContext.prototype.readPixels=read;g.getExtension('WEBGL_lose_context')?.loseContext();return results;}"""
# Exact fixed camera view after both builds loaded the real casino model and
# normal world. In this visual-only shot hide mobile actors to remove RNG.
SNAP="""()=>{const r=roc3d,cam=r.camera,old=cam.position.clone(),quat=cam.quaternion.clone(),fov=cam.fov;const me=r.me,g=r.walkGround(me.x,me.y);
cam.position.set(-694.483,g+1.68,-503.811);cam.lookAt(-664,g+.4,-503.811);cam.fov=67;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
const changed=[];r.scene.traverse(o=>{if((/traffic|ringo|^life$|^Connor$|^police/i.test(o.name))&&o.visible){changed.push(o);o.visible=false;}});const t=performance.now();r.renderer.render(r.scene,cam);const png=r.renderer.domElement.toDataURL('image/png').split(',')[1];const draw={calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,ms:performance.now()-t,ratio:r.renderer.getPixelRatio(),w:r.renderer.domElement.width,h:r.renderer.domElement.height};changed.forEach(o=>o.visible=true);cam.position.copy(old);cam.quaternion.copy(quat);cam.fov=fov;cam.updateProjectionMatrix();return {png,draw,g};}"""
PARK="""async()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,origin={x:m.x,y:m.y};const {hullRing}=await import('./collision_core.js?v='+document.querySelector('meta[name=roc-release]').content);const dims=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own').physicsPose.dims;
const check=(x,y,z,h)=>{for(let d=-3;d<=26;d+=2){const a=x+Math.cos(h)*d,b=y+Math.sin(h)*d,G=r.vehicleGroundAt(a,b,z+.6);if(!Number.isFinite(G)||Math.abs(G-z)>1.3||r.vehicleHullHit(hullRing(a,b,h,dims),G+.05,G+dims.height)||r.water.waterAt(a,b))return false;for(const side of [-.68,.68])if(!['asphalt','concrete'].includes(r.audioSurfaceAt(a-Math.sin(h)*side,b+Math.cos(h)*side,G)))return false;}return true;};
for(const e of o.graph().edges.filter(e=>e.len>35)){const q=e.points||e.pts;if(!q||q.length<2)continue;for(let j=1;j<q.length;j++){const [a,b]=q[j-1],[x1,y1]=q[j],dx=x1-a,dy=y1-b,len=Math.hypot(dx,dy);if(len<32)continue;const h=Math.atan2(dy,dx);for(const side of [-1.7,1.7,0]){const x=a+5*Math.cos(h)-side*Math.sin(h),y=b+5*Math.sin(h)+side*Math.cos(h),z=r.vehicleGroundAt(x,y);if(Math.hypot(x-origin.x,y-origin.y)>220||!check(x,y,z,h))continue;const X=x-Math.sin(h)*2.3,Y=y+Math.cos(h)*2.3,Z=r.walkGround(X,Y,z+.6);if(Math.abs(Z-z)>.7||r.characterSolid(X,Y,Z,{includeOccupied:true}))continue;Object.assign(c,{x,y,z,heading:h});Object.assign(m,{x:X,y:Y,z:Z,drawZ:Z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=h-Math.PI/2;r.rig.pivot=null;return {x,y,z,h};}}}throw Error('No mapped safe driving fixture');}"""
report={'published':release}
def record(k,v):report[k]=v;print(k,json.dumps(v)[:2000],flush=True);(out/'report.json').write_text(json.dumps(report,indent=2))
def profile_end(cdp,label):
 p=cdp.send('Profiler.stop')['profile'];(out/(label+'.cpuprofile')).write_text(json.dumps(p));nodes={n['id']:n for n in p['nodes']};counts=Counter()
 for sample,dt in zip(p.get('samples',[]),p.get('timeDeltas',[])):
  f=nodes[sample]['callFrame'];counts[(f.get('functionName'),f.get('url','').split('?')[0].rsplit('/',1)[-1],f.get('lineNumber'))]+=dt/1000
 record(label+'_cpu_top',[(k,round(v,3)) for k,v in counts.most_common(35)])
def start(page,cdp,prefix,addr):
 cdp.send('Profiler.start');t=time.perf_counter();page.goto(addr,wait_until='commit',timeout=120000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);title=time.perf_counter()-t;page.locator('#gs-free-roam').click();page.wait_for_function("window.roc3d?.me?.ready && roc3d.ow()?.car?.placed && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000);ready=time.perf_counter()-t;profile_end(cdp,prefix+'_startup');record(prefix+'_startup',{'title':title,'playable':ready,'resources':page.evaluate("performance.getEntriesByType('resource').reduce((a,e)=>{a.requests++;a.transfer+=e.transferSize;a.body+=e.decodedBodySize;return a},{requests:0,transfer:0,body:0})"),'heap':page.evaluate('performance.memory?.usedJSHeapSize')})
 page.wait_for_function('roc3d.chunks.size>=3 && [...roc3d.chunks.values()].every(c=>!c.pending)',timeout=180000)
 page.evaluate("()=>{roc3d.clock().hour=13;roc3d.clock().running=false;roc3d.weather().set({...roc3d.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});roc3d.weather().setSky({a:'day',b:'day',t:0});roc3d.cam.yaw=-Math.PI/2;roc3d.cam.pitch=.02;roc3d.rig.touched(performance.now());}")
def stats(page):return page.evaluate('''()=>{const r=roc3d;return {position:[r.me.x,r.me.y,r.me.z],driving:r.ow().driving,cars:r.ow().traffic.cars.length,peds:r.ow().traffic.peds.length,draws:r.renderer.info.render.calls,tris:r.renderer.info.render.triangles,geometries:r.renderer.info.memory.geometries,textures:r.renderer.info.memory.textures,heap:performance.memory?.usedJSHeapSize,quality:r.quality,pixelRatio:r.renderer.getPixelRatio(),chunkList:[...r.chunks.keys()].sort(),photo:r.buildings()}}''')
def sample(page,cdp,label,seconds=8,key=None):
 page.evaluate('()=>{window.__qaf=[];let p=performance.now();window.__qac=true;function f(t){if(!__qac)return;__qaf.push(t-p);p=t;requestAnimationFrame(f)}requestAnimationFrame(f);}')
 cdp.send('Profiler.start');
 if key:page.keyboard.down(key)
 page.wait_for_timeout(seconds*1000)
 if key:page.keyboard.up(key)
 profile_end(cdp,label); d=stats(page);f=page.evaluate('()=>{window.__qac=false;return __qaf;}');d.update(frames=len(f),meanMs=round(statistics.mean(f),3) if f else None,p95ms=round(sorted(f)[min(len(f)-1,int(len(f)*.95))],3) if f else None);record(label,d)
 page.screenshot(path=str(out/(label+'.png')),timeout=120000)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-precise-memory-info'])
  probe=browser.new_page();probe.goto(url+'release.json');results=probe.evaluate(PROBE,{'old':OLD,'version':version});record('gpuProbe',results);assert all(x['oldGood']==x['choice']==x['directGood'] for x in results),results;assert all(x['directPixelsMatch'] is not False and (not x['workerAccepted'] or x['workerPixelsMatch'] is True) for x in results),results;probe.close()
  for label,prefix in [('before',''),('after','candidate/')]:
   errors=[];ctx=browser.new_context(viewport={'width':960,'height':600},device_scale_factor=1);p=ctx.new_page();p.set_default_timeout(120000);p.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',str(e),flush=True)));p.on('console',lambda e:errors.append(e.text) if 'Shader Error' in e.text or 'VALIDATE_STATUS' in e.text else None);p.add_init_script("localStorage.setItem('roc.settings.v1',JSON.stringify({clock:'frozen',quality:'low',look:2,season:'fall',weather:'sun',time:'day'}));")
   cdp=ctx.new_cdp_session(p);cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':1000});addr=url+prefix+'?quality=low&hold=1&fresh=1';start(p,cdp,label+'_cold',addr);sample(p,cdp,label+'_still');sample(p,cdp,label+'_walk',8,'w')
   # Real game drive interactions; setup only locates a clear, mapped road.
   p.evaluate('()=>{roc3d.ow().traffic.cars=[];roc3d.ow().traffic.peds=[];roc3d.ow().traffic.maxPeds=0;roc3d.ow().traffic.nextCarSpawn=1e9;}');fixture=p.evaluate(PARK);record(label+'_drive_fixture',fixture);p.keyboard.press('e');p.wait_for_function('roc3d.ow().driving&&roc3d.ow().car.engine',timeout=90000);old=p.evaluate('()=>[roc3d.ow().car.x,roc3d.ow().car.y]');sample(p,cdp,label+'_drive',9,'w');after=p.evaluate('()=>[roc3d.ow().car.x,roc3d.ow().car.y]');record(label+'_drive_displacement',((after[0]-old[0])**2+(after[1]-old[1])**2)**.5);assert report[label+'_drive_displacement']>0.05
   start(p,cdp,label+'_warm',addr);p.wait_for_function("(()=>{const o=roc3d.scene.getObjectByName('photoreal The Genesee Crown');return o?.visible&&o.getObjectByName('far')&&o.getObjectByName('signs')&&!o.getObjectByName('block')?.visible})()",timeout=180000)
   snap=p.evaluate(SNAP);(out/(label+'_matched.png')).write_bytes(base64.b64decode(snap.pop('png')));record(label+'_matched',snap);record(label+'_errors',errors);assert not errors,errors;assert stats(p)['quality']=='low' and stats(p)['pixelRatio']==1;ctx.close()
  browser.close()
 finally_dummy=0
finally:server.shutdown()
