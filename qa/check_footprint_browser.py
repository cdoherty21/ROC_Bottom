"""Actual ROC matched boot-track review: candidate source and pinned public world.
Both captures use the same live renderer, view, weather, terrain and contact data.
"""
import os,base64, json, pathlib, re, shutil, threading, http.server, math
from functools import partial
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();live=root/'work/live';candidate=root/'work/footprint-candidate';out=root/'qa-boot-tracks';out.mkdir(exist_ok=True);candidate.mkdir(exist_ok=True)
version=json.loads((live/'release.json').read_text())['version'];assert version=='62e70f0df9',version
modules=('play3d.js','open_world.js','tire_fx3d.js','tire_fx_core.mjs')
if os.environ.get('ROC_VISUAL_INTEGRATED')=='1':
 candidate=root/'work/main-fixture'
 assert (candidate/'qa-candidate.json').exists(), 'Missing exact integrated runtime'
else:
 for p in live.iterdir():
  if p.name in ('.git',*(n.replace('.mjs','.js') for n in modules)):continue
  (candidate/p.name).symlink_to(p.resolve(),target_is_directory=p.is_dir())
 for n in modules:
  s=(root/n).read_text();s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
  s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],s)
  (candidate/n.replace('.mjs','.js')).write_text(s)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(candidate)));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1000,'height':650},device_scale_factor=1);errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:errors.append(e.text) if e.type=='error' and ('shader' in e.text.lower() or 'webglprogram' in e.text.lower())else None)
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  page.evaluate("()=>roc3d.respawnAt({x:7045.47,y:3181.513,name:'Open street visual QA'},[])")
  page.wait_for_function("()=>{const R=roc3d,S=R.stream();return R.me.ready&&!R.travel()&&S.target.size>=Math.min(9,R.QUALITY.max_chunks)&&[...S.target].every(t=>S.cache.has(t)&&R.chunks.get(t)?.group)&&S.pending.size===0}",timeout=360000)
  point=page.evaluate("""async version=>{
   const R=roc3d,w=R.weather(),{SNOW,WET,NIGHT}=await import('./weather.js?v='+version);R.clock().running=false;w.set({...R.shell().settings,time:'day',weather:'snow',season:'winter'});w.setSky({a:'day',b:'day',t:0});SNOW.value=1;WET.value=.4;NIGHT.value=0;
   // Choose a mapped, unobstructed grassy/snow-covered patch from actual support samples.
   for(let dx=-40;dx<=40;dx+=2)for(let dy=-40;dy<=40;dy+=2){const x=R.me.x+dx,y=R.me.y+dy,z=R.walkGround(x,y);
    if(!Number.isFinite(z))continue;let ok=true;
    for(let a=-2;a<=2;a+=.5)for(let b=-2;b<=2;b+=.5){const h=R.walkGround(x+a,y+b,z+.2);if(!Number.isFinite(h)||Math.abs(h-z)>.25||R.audioSurfaceAt(x+a,y+b,h)!=='snow'||R.colliderHit(x+a,y+b,h+.25,.2))ok=false;}
    if(ok)return{x,y,z};
   }throw Error('No snow-covered open receiver found');
  }""",version);print('actual snow receiver',point,flush=True)
  # Standard player movement in loaded terrain, not direct decal injection.
  page.evaluate("q=>roc3d.respawnAt({x:q.x,y:q.y,name:'Snow track QA'},[])",point)
  page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=240000);page.mouse.click(500,300)
  before=page.evaluate("roc3d.ow().footprints");page.keyboard.down('w')
  try:page.wait_for_function("n=>roc3d.ow().footprints.emitted>=n+2",arg=before['emitted'],timeout=60000)
  finally:page.keyboard.up('w')
  capture=page.evaluate("""()=>{
   const R=roc3d,mesh=R.scene.getObjectByName('temporary boot tracks'),s=R.ow().footprints;
   if(!mesh||!s.marks||s.draws!==1)throw Error('Missing dynamic decal mesh');
   const a=mesh.geometry.attributes.position.array, n=mesh.geometry.drawRange.count;
   let x=0,y=0,z=0,maxDelta=0;for(let i=0;i<n;i++){x+=a[i*3];z+=a[i*3+1];y-=a[i*3+2];maxDelta=Math.max(maxDelta,Math.abs(a[i*3+1]-R.walkGround(a[i*3],-a[i*3+2],a[i*3+1]+.1)));}
   x/=n;y/=n;z/=n;
   R.camera.position.set(x+1.4,z+2.6,-y-1.4);R.camera.lookAt(x,z,-y);R.camera.fov=64;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
   const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark);if(sky)sky.position.copy(R.camera.position);
   const snap=visible=>{mesh.visible=visible;R.renderer.setRenderTarget(null);R.renderer.render(R.scene,R.camera);return {png:R.renderer.domElement.toDataURL('image/png').split(',')[1],calls:R.renderer.info.render.calls,tri:R.renderer.info.render.triangles};};
   const before=snap(false),after=snap(true);return {s,before,after,maxDelta,verts:n};
  }""")
  for k in ('before','after'):(out/(k+'.png')).write_bytes(base64.b64decode(capture[k].pop('png')))
  delta=ImageChops.difference(Image.open(out/'before.png').convert('RGB'),Image.open(out/'after.png').convert('RGB'));pixels=sum(max(v)>8 for v in delta.getdata())
  print('matched render',capture,'changed pixels',pixels,flush=True)
  assert capture['maxDelta']<.04 and capture['verts']<=96*6 and capture['s']['marks']>=2
  assert capture['after']['calls']-capture['before']['calls']==1
  assert capture['after']['tri']-capture['before']['tri']==capture['s']['marks']*2
  assert pixels>15 and not errors,(pixels,errors)
 finally:
  browser.close();server.shutdown()
