"""Actual map-game weather A/B using published release snapshot with scoped source overlay.
QA only adds the scalar controlling candidate reflection. Both screenshots use same loaded scene, position and time.
"""
import base64,json,os,re,subprocess,threading,time,shutil
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image, ImageChops, ImageStat, ImageDraw
from playwright.sync_api import sync_playwright
ROOT=Path.cwd()
LIVE=ROOT/'work/main-fixture'
OUT=ROOT/'qa-atmosphere-main-output';OUT.mkdir(exist_ok=True)
release=json.loads((LIVE/'release.json').read_text());v=release['version']
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**k):super().__init__(*a,directory=str(LIVE),**k)
 def log_message(self,*a):pass
 def do_GET(self):
  name=self.path.split('?')[0].rsplit('/',1)[-1]
  if name in mods:
   b=mods[name].encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
  else:super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
def transformed(name):
 s=(ROOT/name).read_text()
 s=re.sub(r"(from\s+['\"])/([\w./-]+?)(['\"])", lambda m:m[1]+'./'+m[2].replace('.mjs','.js')+'?v='+v+m[3],s)
 if name=='street_detail.js':
  s=s.replace('const WARM =','export const QA_HALO={value:1};\nconst WARM =')
  s=s.replace('uniforms: {night: NIGHT, wet: WET, color:', 'uniforms: {qaHalo:QA_HALO, night: NIGHT, wet: WET, color:')
  s=s.replace('uniform float scale, wet;', 'uniform float scale, wet, qaHalo;')
  s=s.replace('max(2., scale * (1.05 + .32 * wet) / max(1., -mv.z))','mix(scale * 2.6 / -mv.z, max(2., scale * (1.05 + .32 * wet) / max(1., -mv.z)), qaHalo)')
  s=s.replace('uniform float night, wet; uniform vec3 color;', 'uniform float night, wet, qaHalo; uniform vec3 color;')
  s=s.replace('exp(-r * r * 18.) * 1.1 + exp(-r * r * 4.) * .085','mix(exp(-r * r * 6.) * .9 + exp(-r * 28.) * .9, exp(-r * r * 18.) * 1.1 + exp(-r * r * 4.) * .085, qaHalo)')
 if name=='wet_reflect.js':
  s=s.replace('const BLANK =','export const QA_STRENGTH={value:1};\nconst BLANK =')
  s=s.replace('rocLowSky:WET_SKY_TOP','rocQaStrength:QA_STRENGTH,rocLowSky:WET_SKY_TOP')
  s=s.replace('uniform vec3 rocLowSky,rocLowHorizon;','uniform float rocQaStrength; uniform vec3 rocLowSky,rocLowHorizon;')
  s=s.replace('max(film,rocPool*.38)*fresnel','max(film,rocPool*.38)*fresnel*rocQaStrength')
 return s
mods={n:transformed(n) for n in ['weather.js','wet_reflect.js','sfx.js','street_detail.js']}
s=(LIVE/'play3d.js').read_text()
needle='trafficCars:OW?.traffic?.cars||[],player:me,hour:'
assert 'listenerRight:{x:camera.matrixWorld.elements[0]' in s or needle in s
mods['play3d.js']=s.replace(needle,'trafficCars:OW?.traffic?.cars||[],player:me,listenerRight:{x:camera.matrixWorld.elements[0],y:-camera.matrixWorld.elements[2]},screenedBy:(x,y,z)=>colliderHit(x,y,z,0),cabin:!!OW?.driving,hour:')
def route(r):
 name=r.request.url.split('?')[0].rsplit('/',1)[-1]
 if name in mods:r.fulfill(content_type='text/javascript',body=mods[name])
 else:r.continue_()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-sandbox'])
 page=browser.new_page(viewport={'width':1120,'height':700},device_scale_factor=1)
 errors=[];print('browser launched',flush=True)
 page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
 try:
  page.goto(url+'/?quality=low&fresh=1&start=0',wait_until='domcontentloaded',timeout=120000)
  print('loaded DOM',flush=True)
  page.wait_for_function('window.roc3d?.me?.ready && !!roc3d.weather()',timeout=240000)
  page.wait_for_function("Array.from(roc3d.chunks.values()).filter(c=>c.group).length>=3",timeout=120000)
  print('booted',release,page.evaluate('roc3d.buildings()'),flush=True)
  page.mouse.click(100,100)
  page.wait_for_function("roc3d.audio().bufferCount>60",timeout=180000)
  print('audio',page.evaluate('roc3d.audio()'),flush=True)
  page.wait_for_function("roc3d.buildings().pictures>=20 && roc3d.buildings().loading===0",timeout=180000)
  status=page.evaluate("""async v=>{
    const r=roc3d;window.qaStrength=(await import('./wet_reflect.js?v='+v)).QA_STRENGTH;
    window.qaWeather=await import('./weather.js?v='+v);window.qaHalo=(await import('./street_detail.js?v='+v)).QA_HALO;
    r.clock().running=false; return {x:r.me.x,y:r.me.y,quality:r.quality,relief:r.relief().chunks.size,b:r.buildings(),audio:r.audio()};
  }""",v)
  print('ready',status,flush=True)
  results=[]
  for kind,clock in [('sun','day'),('rain','day'),('wet','dusk'),('wet','night'),('sun','night')]:
   capture=page.evaluate("""({kind,clock})=>{
    const r=roc3d,w=r.weather();w.sky=null;w.set({...r.shell().settings,season:'summer',weather:kind,time:clock,clock:'frozen'});
    for(let i=0;i<180;i++)w.tick(.1);qaWeather.WET.value=w.targetWet;qaWeather.NIGHT.value=w.targetNight;
    const x=-703,y=530,h=r.groundAt(x,y)+2.8,yaw=.55,pitch=-.07;
    r.camera.position.set(x,h,-y);r.camera.lookAt(x-Math.sin(yaw)*Math.cos(pitch),h+Math.sin(pitch),-y-Math.cos(yaw)*Math.cos(pitch));
    r.camera.fov=72;r.camera.updateProjectionMatrix();r.camera.updateMatrixWorld();w.api.sun.position.copy(r.camera.position).addScaledVector(w.api.sunDir,400);w.api.sun.target.position.copy(r.camera.position);
    const sky=r.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark);sky.position.copy(r.camera.position);
    sky.material.uniforms.time.value=42;sky.material.uniforms.night.value=w.targetNight;
    sky.material.uniforms.sunDir.value.copy(w.api.sunDir);sky.material.uniforms.sunCol.value.copy(w.api.sun.color);
    const shot=strength=>{qaStrength.value=strength;qaHalo.value=strength;r.renderer.render(r.scene,r.camera);const first=performance.now();for(let i=0;i<2;i++)r.renderer.render(r.scene,r.camera);
     return {png:r.renderer.domElement.toDataURL('image/png'),ms:(performance.now()-first)/2,calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles};};
    const before=shot(0),after=shot(1);return {before,after,wet:qaWeather.WET.value,night:qaWeather.NIGHT.value,sky:qaWeather.WET_SKY_TOP.value.toArray()};
   }""",{'kind':kind,'clock':clock})
   name=kind+'-'+clock
   bs,as_=[Image.open(__import__('io').BytesIO(base64.b64decode(capture[k].pop('png').split(',',1)[1]))).convert('RGB') for k in ['before','after']]
   delta=ImageChops.difference(bs,as_)
   mean=ImageStat.Stat(delta).mean
   count=sum(1 for px in delta.getdata() if max(px)>3)
   for image,k in [(bs,'before'),(as_,'after')]:image.save(OUT/(name+'-'+k+'.png'))
   # Keep actual pavement illumination, and prevent meaningful night darkening beyond compact lens.
   bottom=tuple(int(x) for x in (0, bs.height*.82,bs.width,bs.height))
   pavement_delta=ImageStat.Stat(delta.crop(bottom)).mean
   result={'name':name,'meanDifference':mean,'changedPixels':count,'bottomPavementMeanDifference':pavement_delta,**capture}
   if clock=='night':assert max(pavement_delta)<1.5,(name,pavement_delta)
   print(result,flush=True);results.append(result)
   assert capture['before']['calls']==capture['after']['calls']
   assert capture['before']['triangles']==capture['after']['triangles']
   if kind=='sun' and clock=='day':assert count==0,(name,count)
   if clock=='night':assert count>300,(name,count)
   if kind=='rain':assert count>120,(name,count)
  audio=page.evaluate('''async v=>{
    const s=await import('./sfx.js?v='+v),r=roc3d,cars=[{x:r.me.x+12,y:r.me.y,speed:12}],env={active:true,trafficCars:cars,player:r.me,hour:12,rain:1,listenerRight:{x:1,y:0}};
    const open=s.trafficSoundField(cars,r.me,env.listenerRight,()=>false),screened=s.trafficSoundField(cars,r.me,env.listenerRight,()=>true);
    s.sceneAudio(.2,{...env,cabin:true,screenedBy:()=>true});
    const cabin=r.audio();s.sceneAudio(.2,{...env,screenedBy:()=>false});const outdoor=r.audio();
    return {open,screened,cabin,outdoor};
  }''',v)
  assert audio['cabin']['ambienceMix']['cabin'] is True and audio['outdoor']['ambienceMix']['cabin'] is False,audio
  assert audio['open']['pan']>0 and audio['screened']['density']<audio['open']['density']*.25,audio
  print('Actual decoded mixer state',audio,flush=True)
  assert not errors,errors
  (OUT/'result.json').write_text(json.dumps({'release':release,'status':status,'audio':audio,'pairs':results,'errors':errors},indent=2))
  sheet=Image.new('RGB',(1120,376*len(results)),'#101719');d=ImageDraw.Draw(sheet)
  for i,r in enumerate(results):
   for j,k in enumerate(['before','after']):
    d.text((j*560+6,i*376+5),r['name']+' '+k,fill='white')
    sheet.paste(Image.open(OUT/(r['name']+'-'+k+'.png')).resize((560,350)),(j*560,i*376+26))
  sheet.save(OUT/'matched-weather.jpg',quality=94)
 except BaseException:
  print('errors',errors,flush=True)
  try:page.screenshot(path=str(OUT/'failure.png'))
  except:pass
  raise
 finally:browser.close();server.shutdown()
