"""Matched real published playtest: 3D plants, not a separate concept render."""
import base64,json,math,pathlib,re,shutil,sys,threading,http.server
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
import numpy as np
root=pathlib.Path.cwd();live=(root/'work/live').resolve();candidate=(root/'work/nature-candidate').resolve();out=(root/'qa-nature').resolve();out.mkdir(exist_ok=True)
quality=sys.argv[1];version=json.load(open(live/'release.json'))['version']
modules=('tree3d.js','foliage3d.js','play3d.js')
candidate.mkdir(exist_ok=True)
for p in live.iterdir():
 if p.name in ('.git',*modules):continue
 q=candidate/p.name
 if not q.exists():q.symlink_to(p,target_is_directory=p.is_dir())
for name in modules:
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
VIEWS={'street':{'x':7034.8,'y':3181.9,'h':1.72,'yaw':-.018,'pitch':.025,'fov':60},
       'lawns':{'x':7028.8,'y':3189.8,'h':1.61,'yaw':-.28,'pitch':-.10,'fov':64}}
FREEZE="""async({view,season,version})=>{const R=roc3d,w=R.weather(),{WET,SNOW,NIGHT}=await import('./weather.js?v='+version);
 R.clock().hour=13;R.clock().running=false;
 w.set({...R.shell().settings,time:'day',weather:'sun',season,clock:'frozen'});w.setSky({a:'day',b:'day',t:0});WET.value=NIGHT.value=0;SNOW.value=season==='winter'?.85:0;w.tick(5);R.setView(view)}"""
CAPTURE="""async({view,version})=>{const R=roc3d;
 const z=R.walkGround(view.x,view.y)+view.h;R.camera.position.set(view.x,z,-view.y);R.camera.lookAt(view.x-Math.sin(view.yaw)*Math.cos(view.pitch),z+Math.sin(view.pitch),-view.y-Math.cos(view.yaw)*Math.cos(view.pitch));R.camera.fov=view.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);
 R.renderer.shadowMap.needsUpdate=true;R.renderReview();const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];
 const pool=R.scene.children.find(o=>o.name==='near turf blades'),lawn=R.scene.children.find(o=>o.name==='aerial-confirmed lawn blades'),leaf=[],positions=[];let atlas=null;
 R.scene.traverse(o=>{if(o.geometry?.attributes?.rocSeason&&o.count>0){atlas??=o.material.map.image.data;leaf.push({count:o.count,tri:o.geometry.index.count/3,visible:o.visible,photo:!!o.material.map.userData.rocPhotoBroadleaf});for(let i=0;i<o.count;i++){const m=o.instanceMatrix.array.slice(i*16,i*16+16);positions.push([m[12],m[13],m[14]].map(x=>Math.round(x*1000)/1000).join(','));}}});
 const coverage=[0,0];if(atlas)for(let y=512;y<1024;y++)for(let x=0;x<1024;x++)if(atlas[(y*1024+x)*4+3]>115)coverage[x<512?0:1]++;\n const points=[];if(lawn&&lawn.visible)for(let i=0;i<lawn.count;i+=Math.max(1,Math.floor(lawn.count/180))){const m=lawn.instanceMatrix.array.slice(i*16,i*16+16),x=m[12],y=-m[14],z=m[13];points.push({x,y,z,err:Math.abs(R.walkGround(x,y)-z),solid:R.colliderHit(x,y,z+.08,.025)});}
 // Classify actual draw callbacks: traffic, pedestrians and their moving
 // visibility can differ between separately loaded runs, even in winter.
 // Count vegetation meshes independently so the +3 cap applies to the
 // changed subsystem, not unrelated moving actors appearing in camera.
 const treeMats=new Set();R.scene.children.filter(o=>o.name==='near trees').forEach(g=>g.children.forEach(m=>treeMats.add(m.material)));
 const original=[],drawBreakdown={nature:0,other:0};
 R.scene.traverse(o=>{if(!o.isMesh)return;const cb=o.onBeforeRender,nature=o===pool||o===lawn||treeMats.has(o.material)||!!o.geometry?.attributes?.rocSeason;
   original.push([o,cb]);o.onBeforeRender=function(...args){drawBreakdown[nature?'nature':'other']++;return cb.apply(this,args);};});
 try{R.renderer.setRenderTarget(null);R.renderer.render(R.scene,R.camera);}finally{for(const [o,cb] of original)o.onBeforeRender=cb;}
 return {png,drawBreakdown,coverage:coverage.map(v=>v/(512*512)),tiles:[...R.stream().target].sort(),camera:R.camera.position.toArray(),treeAnchors:positions.sort(),leaf,grass:pool?.visible?pool.count:0,lawn:lawn?.visible?lawn.count:0,lawnPoints:points,draws:R.renderer.info.render.calls,tri:R.renderer.info.render.triangles,effects:R.effects(),quality:R.quality}}"""
def capture(browser,path,label):
 server,url=serve(path);page=browser.new_page(viewport={'width':1024,'height':680},device_scale_factor=1);errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'shader' in msg.text.lower() else None)
 try:
  page.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  page.evaluate("()=>roc3d.respawnAt({x:7045.47,y:3181.513,name:'Nature visual QA'},[])")
  page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&['256:27:11','256:27:12','256:28:11','256:28:12'].every(id=>roc3d.chunks.get(id)?.group)",timeout=240000)
  page.evaluate(FREEZE,dict(view=VIEWS['street'],season='summer',version=version))
  page.wait_for_function("""()=>{const R=roc3d,S=R.stream();return S.target.size===R.QUALITY.max_chunks&&[...S.target].every(id=>S.cache.has(id)&&R.chunks.get(id)?.group)&&S.pending.size===0&&R.scene.children.some(g=>g.name==='near trees'&&g.children[2].material.map.userData.rocPhotoBroadleaf)}""",timeout=420000)
  results={}
  for key,season in [('street','summer'),('lawns','summer'),('street','winter')]:
   view=VIEWS[key];name=key+'-'+season
   page.evaluate(FREEZE,dict(view=view,season=season,version=version));page.wait_for_timeout(2400)
   d=page.evaluate(CAPTURE,dict(view=view,version=version));(out/f'{label}-{name}.png').write_bytes(base64.b64decode(d.pop('png')))
   print(label,name,{k:v for k,v in d.items() if k not in ('treeAnchors','leaf','lawnPoints','tiles')},'trees',len(d['treeAnchors']),flush=True);results[name]=d
  assert not errors,(label,errors)
  return results
 finally:page.close();server.shutdown()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 before=capture(b,live,'before');after=capture(b,candidate,'after');b.close()
report={'quality':quality,'before':before,'after':after,'comparisons':{}}
for name,a in after.items():
 b=before[name];assert a['tiles']==b['tiles'];assert a['quality']==b['quality']==quality
 assert math.dist(a['camera'],b['camera'])<.001,(name,a['camera'],b['camera'])
 assert a['treeAnchors']==b['treeAnchors'],(name,'tree positions changed')
 assert all(x['photo'] for x in a['leaf'])
 assert all(x-y>.07 for x,y in zip(a['coverage'],b['coverage'])),(name,'photo atlas coverage',a['coverage'],b['coverage'])
 # Nature itself must still add at most three draws; overall draw and
 # triangle ceilings bound the real scene even with ambient variation.
 assert a['drawBreakdown']['nature']<=b['drawBreakdown']['nature']+3,(name,b['drawBreakdown'],a['drawBreakdown'])
 assert a['draws']<=b['draws']*1.12 and a['tri']<=b['tri']*1.12,(name,b['draws'],a['draws'],b['tri'],a['tri'])
 assert a['lawn']<=(950 if quality=='low' else 2400)
 if name.endswith('winter'):assert a['lawn']==0
 else:
  assert a['lawn']>80,(name,'photographed lawn detail absent',a['lawn'])
  assert max((p['err'] for p in a['lawnPoints']),default=0)<.025
  assert sum(bool(p['solid']) for p in a['lawnPoints'])<=1,(name,'decorative grass crossing solid',a['lawnPoints'])
 ims=[]
 for l in ('before','after'):
  raw=Image.open(out/f'{l}-{name}.png').convert('RGBA');img=Image.new('RGBA',raw.size,(13,17,20,255));img.alpha_composite(raw);ims.append(img.convert('RGB'))
 w,h=ims[0].size;sheet=Image.new('RGB',(2*w,h+30),'#111820');d=ImageDraw.Draw(sheet)
 for i,im in enumerate(ims):sheet.paste(im,(w*i,30));d.text((w*i+12,8),['CURRENT LIVE','CANDIDATE: DENSER CANOPIES + LAWN DETAIL'][i],fill='white')
 sheet.save(out/f'{name}-matched.jpg',quality=93)
 diff=np.abs(np.asarray(ims[0],dtype=np.int16)-np.asarray(ims[1],dtype=np.int16))
 log={'mean_rgb_change':float(diff.mean()),'pixels_gt12':int((diff.max(2)>12).sum()),'percent_gt12':float((diff.max(2)>12).mean()*100),'lawn_before':b['lawn'],'lawn_after':a['lawn'],'tri_before':b['tri'],'tri_after':a['tri'],'draw_before':b['draws'],'draw_after':a['draws']}
 report['comparisons'][name]=log;print(name,log,flush=True)
(out/'report.json').write_text(json.dumps(report,indent=2))
# Fail if the actual presentation does not change beyond trivial pixels.
assert max(v['percent_gt12'] for k,v in report['comparisons'].items() if k.endswith('summer'))>=8.,report['comparisons']
print('Actual nature pass: same terrain/tree positions, budget and visible-difference checks PASS',flush=True)
