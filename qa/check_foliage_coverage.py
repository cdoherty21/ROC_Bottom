"""Check actual ROC world in both renderer paths, not a standalone mockup."""
import base64,json,io,math,os,pathlib,re,shutil,sys,threading,http.server
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
import numpy as np
root=pathlib.Path.cwd();live=(root/'work/live').resolve();candidate=(root/'work/foliage-candidate').resolve();out=(root/'qa-foliage').resolve();out.mkdir(exist_ok=True)
quality=sys.argv[1]
version=json.load(open(live/'release.json'))['version']
# Exact published game with just the reviewed weather shader replaced for
# controlled A/B (the production packaging rewrites these same imports).
candidate.mkdir(exist_ok=True)
for p in live.iterdir():
 if p.name in ['.git','weather.js','lens.js']:continue
 q=candidate/p.name
 if not q.exists():q.symlink_to(p,target_is_directory=p.is_dir())
for name in ('weather.js','lens.js'):
 s=(root/name).read_text()
 s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
 s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js))\2""",lambda m:m[1]+m[2]+m[3]+'?v='+version+m[2],s)
 (candidate/name).write_text(s)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def serve(path):
 from functools import partial
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(path)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return server,'http://127.0.0.1:'+str(server.server_port)+'/'
VIEW={'x':7034.8,'y':3181.9,'h':1.72,'yaw':-.018,'pitch':.025,'fov':60}
CAPTURE="""async({view,weather,season,version})=>{const R=roc3d,w=R.weather(),{WET,SNOW,NIGHT}=await import('./weather.js?v='+version);R.clock().hour=13;R.clock().running=false;w.set({...R.shell().settings,time:'day',weather,season,clock:'frozen'});w.setSky({a:'day',b:'day',t:0});WET.value=weather==='wet'?.82:0;SNOW.value=NIGHT.value=0;w.tick(0);
 const z=R.walkGround(view.x,view.y)+view.h;R.camera.position.set(view.x,z,-view.y);R.camera.lookAt(view.x-Math.sin(view.yaw)*Math.cos(view.pitch),z+Math.sin(view.pitch),-view.y-Math.cos(view.yaw)*Math.cos(view.pitch));R.camera.fov=view.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);
 const mats=new Set();let treeDraws=0;R.scene.traverse(o=>{if(o.geometry?.attributes?.rocSeason&&o.material){mats.add(o.material);if(o.visible&&o.count>0)treeDraws++}});if(mats.size!==1||treeDraws<1)throw Error('No real shared foliage material');
 const m=[...mats][0],coverage=m.alphaToCoverage;if(coverage!==(R.quality==='auto'))throw Error('Unexpected production coverage flag');
 const grab=()=>R.renderer.domElement.toDataURL('image/png').split(',')[1];
 const shot=()=>{R.renderer.setRenderTarget(null);R.renderer.render(R.scene,R.camera);return {image:grab(),calls:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles}};
 // Full normal world presentation, MSAA composer/lighting/reflection preserved.
 R.renderReview();const post=grab();const raw=shot();
 // The same scene and same frame, native hard alpha-test as an independent
 // reference for *only* the single-sample output. Never persist this setting.
 m.alphaToCoverage=false;m.needsUpdate=true;const hard=shot();
 m.alphaToCoverage=coverage;m.needsUpdate=true;const restored=shot();R.renderReview();const postRestored=grab();
 return {post,postRestored,raw,hard,restored,coverage,treeDraws,wet:WET.value,quality:R.quality,photo:m.map?.userData?.rocPhotoBroadleaf??false,contextAA:R.renderer.getContext().getContextAttributes().antialias,effects:R.effects()};}"""
def capture(browser,path,label):
 server,url=serve(path);page=browser.new_page(viewport={'width':1024,'height':680},device_scale_factor=1);errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'shader' in msg.text.lower() else None)
 try:
  page.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  page.evaluate("()=>roc3d.respawnAt({x:7045.47,y:3181.513,name:'Foliage render QA'},[])")
  page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&['256:27:11','256:27:12','256:28:11','256:28:12'].every(id=>roc3d.chunks.get(id)?.group)",timeout=240000)
  page.evaluate("v=>roc3d.setView(v)",VIEW)
  # Both pages must finish the same streaming radius, not merely four
  # central chunks. Otherwise a late tree/building can change the comparison.
  page.wait_for_function("""()=>{const R=roc3d,S=R.stream();return S.target.size===R.QUALITY.max_chunks&&[...S.target].every(id=>S.cache.has(id)&&R.chunks.get(id)?.group)&&S.pending.size===0}""",timeout=420000)
  page.wait_for_timeout(1500)
  tile_ids=page.evaluate("()=>[...roc3d.stream().target].sort()")
  results={}
  for name,weather,season in [('dry','sun','summer')]+([('wet','wet','fall')] if quality=='auto' else []):
   d=page.evaluate(CAPTURE,dict(view=VIEW,weather=weather,season=season,version=version))
   for k in ['post','postRestored','raw','hard','restored']:
    image=d[k] if isinstance(d[k],str) else d[k].pop('image')
    (out/f'{label}-{name}-{k}.png').write_bytes(base64.b64decode(image))
    if isinstance(d[k],str):d[k]=None
   d['tileIds']=tile_ids
   print(label,name,d,flush=True);results[name]=d
  assert not errors,(label,errors)
  return results
 finally:page.close();server.shutdown()
def pix(label,case,name):return np.asarray(Image.open(out/f'{label}-{case}-{name}.png').convert('RGB'),dtype=np.int16)
def difference(a,b):
 d=np.abs(a-b)
 return {'mean':float(d.mean()),'pixels_gt8':int((d.max(2)>8).sum()),'max':int(d.max())}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 before=capture(b,live,'before');after=capture(b,candidate,'after');b.close()
report={'quality':quality,'before':before,'after':after,'comparisons':{}}
for case in before:
 log={}
 assert before[case]['tileIds']==after[case]['tileIds'],(case,'unmatched loaded tiles')
 for label in ['before','after']:
  raw,hard,restored=[pix(label,case,k) for k in ('raw','hard','restored')]
  log[label]={'raw_vs_hard':difference(raw,hard),'raw_restored':difference(raw,restored)}
  row=before[case] if label=='before' else after[case]
  assert row['raw']['calls']==row['hard']['calls']==row['restored']['calls']
  assert row['raw']['triangles']==row['hard']['triangles']==row['restored']['triangles']
  assert row['contextAA']==False and row['treeDraws']>0
  assert log[label]['raw_restored']['pixels_gt8']<1000,(label,case,log)
 a=log['before']['raw_vs_hard'];c=log['after']['raw_vs_hard']
 if quality=='auto':
  assert a['pixels_gt8']>2000,(case,'single-sample problem not reproduced',a)
  assert c['pixels_gt8']<max(120,a['pixels_gt8']*.035),(case,'target-aware alpha mismatch',log)
 else:
  assert c['pixels_gt8']<120 and a['pixels_gt8']<120,(case,log)
 log['post_ab']=difference(pix('before',case,'post'),pix('after',case,'post'))
 # The fully presented sky/world is opaque. Intermediate MSAA coverage
 # must not escape into browser alpha and unpremultiply the final RGB.
 alpha_b=np.asarray(Image.open(out/f'before-{case}-post.png').convert('RGBA'))[:,:,3]
 alpha_a=np.asarray(Image.open(out/f'after-{case}-post.png').convert('RGBA'))[:,:,3]
 log['post_alpha']={'before_partial':int((alpha_b<255).sum()),'after_partial':int((alpha_a<255).sum())}
 if quality=='auto':
  assert log['post_alpha']['before_partial']>1000 and log['post_alpha']['after_partial']==0,(case,log)
  # Compare the published raw sky/road regions that had opaque alpha before.
  # Lighting and traffic may change a few pixels across independent pages.
  rgb_b=pix('before',case,'post');rgb_a=pix('after',case,'post');mask=alpha_b==255
  log['previously_opaque_mean_rgb_change']=float(np.abs(rgb_b[mask]-rgb_a[mask]).mean())
  assert log['previously_opaque_mean_rgb_change']<2.,(case,log)
 report['comparisons'][case]=log;print(case,'comparison',log,flush=True)
 for k in ['raw','post']:
  ims=[Image.open(out/f'{label}-{case}-{k}.png').convert('RGB') for label in ['before','after']]
  w,h=ims[0].size;sheet=Image.new('RGB',(2*w,h+30),'#111820');d=ImageDraw.Draw(sheet)
  for i,im in enumerate(ims):sheet.paste(im,(w*i,30));d.text((w*i+12,8),['BEFORE','TARGET-AWARE FOLIAGE'][i],fill='white')
  sheet.save(out/f'{case}-{k}-matched.jpg',quality=93)
(out/'report.json').write_text(json.dumps(report,indent=2));print('Actual world single-sample alpha and preserved post-processing checks PASS',flush=True)
