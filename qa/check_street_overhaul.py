"""Matched real published playtest: representative façade, material and contact grounding."""
import base64,json,math,pathlib,re,shutil,sys,threading,http.server
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
import numpy as np
root=pathlib.Path.cwd();live=(root/'work/live').resolve();candidate=(root/'work/street-candidate').resolve();out=(root/'qa-street-overhaul').resolve();out.mkdir(exist_ok=True)
quality=sys.argv[1];version=json.load(open(live/'release.json'))['version']
modules=('houses3d.js','groundcover3d.js','play3d.js')
candidate.mkdir(exist_ok=True)
# Reference module runs only during QA against the exact plans built by the candidate.
# It is never exposed or shipped in the real game.
(candidate/'houses-before.js').write_bytes((live/'houses3d.js').read_bytes())
for p in live.iterdir():
 if p.name in ('.git',*modules):continue
 q=candidate/p.name
 if not q.exists():q.symlink_to(p,target_is_directory=p.is_dir())
for name in modules:
 s=(root/name).read_text()
 s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
 s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],s)
 for imported in re.findall(r"""\bfrom\s*['"](\./[\w./-]+\.js)\?v=""",s):
  assert (live/imported).is_file(),(name,imported,'missing published module')
 if name=='play3d.js':
  s="import {buildHouses as qaReferenceHouses} from './houses-before.js';\n"+s
  hook="    group.add(kit.group); disposables.push(...kit.disposables);"
  assert s.count(hook)==1
  s=s.replace(hook,hook+"""
    if(['256:27:11','256:27:12','256:28:11','256:28:12'].includes(id)){
      const ref=qaReferenceHouses(plans,{V,ground:(x,y)=>meshHeight(x,y),low:LOW});
      const sig=g=>g.children.filter(m=>m.isMesh&&!m.isInstancedMesh&&m.geometry?.attributes?.rocWear).map(m=> {
        const a=m.geometry.attributes.position.array;let h=2166136261;
        for(const v of new Uint32Array(a.buffer,a.byteOffset,a.byteLength/4))h=Math.imul(h^v,16777619)>>>0;
        return a.length+':'+h;
      }).sort();
      const old=sig(ref.group),current=sig(kit.group);
      group.userData.qaHouseProof={count:plans.length,wallMeshes:current.length,old,current,collision:JSON.stringify(ref.colliders)===JSON.stringify(kit.colliders)};
      for(const geometry of ref.disposables)geometry.dispose();
    }
""")
 (candidate/name).write_text(s)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def serve(path):
 from functools import partial
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(path)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 return server,'http://127.0.0.1:'+str(server.server_port)+'/'
VIEWS={'street':{'x':7034.8,'y':3181.9,'h':1.72,'yaw':-.018,'pitch':.025,'fov':60},
       'lawns':{'x':7028.8,'y':3189.8,'h':1.61,'yaw':-.28,'pitch':-.10,'fov':64},
       'facade':{'x':7031.8,'y':3199.5,'h':1.65,'yaw':-.035,'pitch':.05,'fov':58}}
FREEZE="""async({view,season,version})=>{const R=roc3d,w=R.weather(),{WET,SNOW,NIGHT}=await import('./weather.js?v='+version);
 R.clock().hour=13;R.clock().running=false;
 w.set({...R.shell().settings,time:'day',weather:'sun',season,clock:'frozen'});w.setSky({a:'day',b:'day',t:0});WET.value=NIGHT.value=0;SNOW.value=season==='winter'?.85:0;w.tick(5);R.setView(view)}"""
CAPTURE="""async({view,version})=>{const R=roc3d;
 const z=R.walkGround(view.x,view.y)+view.h;R.camera.position.set(view.x,z,-view.y);R.camera.lookAt(view.x-Math.sin(view.yaw)*Math.cos(view.pitch),z+Math.sin(view.pitch),-view.y-Math.cos(view.yaw)*Math.cos(view.pitch));R.camera.fov=view.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);
 R.renderer.shadowMap.needsUpdate=true;R.renderReview();const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];
 const wallSignatures=[],houseProof=[],seeds=new Set(),groundMaterials=new Set(),contact=[],cars=[],supports=[];
 const hash=array=>{let h=2166136261;for(const v of new Uint32Array(array.buffer,array.byteOffset,array.byteLength/4)){h=Math.imul(h^v,16777619)>>>0;}return h;};
 R.scene.traverse(o=>{
   if(o.userData?.qaHouseProof)houseProof.push({tile:o.name,...o.userData.qaHouseProof});
   if(o.name==='houses')for(const m of o.children){
     if(m.isMesh&&!m.isInstancedMesh&&m.geometry?.attributes?.rocWear){
       const a=m.geometry.attributes.position.array;wallSignatures.push([o.parent?.name,a.length,hash(a)].join(':'));
       const s=m.geometry.attributes.rocHomeSeed;if(s)for(let i=0;i<s.count;i++)seeds.add(s.getX(i));
     }
   }
   if(o.name?.startsWith('mario-fictional-lawn-car-'))cars.push([o.name,...o.position.toArray(),...o.quaternion.toArray()]);
   if(o.name==='Static low-tier vehicle ambient contact'){
     for(const s of o.userData.contactSamples||[])contact.push(s);
     const a=o.geometry.attributes.position.array;
     for(let i=0;i<a.length;i+=3){const x=a[i],y=-a[i+2],z=a[i+1];supports.push(Math.abs(R.walkGround(x,y)-z));}
   }
   if(o.isMesh&&o.material?.customProgramCacheKey){const k=o.material.customProgramCacheKey();if(k.includes('ground6-edge-transition')||k.includes('ground5'))groundMaterials.add(k.includes('ground6-edge-transition')?'updated':'existing');}
 });
 const sample=[];for(let x=-12;x<=12;x+=3)for(let y=-12;y<=12;y+=3)sample.push(R.walkGround(view.x+x,view.y+y));
 R.renderer.setRenderTarget(null);R.renderer.render(R.scene,R.camera);
 const drawCount=R.renderer.info.render.calls,triCount=R.renderer.info.render.triangles;
 return {png,tiles:[...R.stream().target].sort(),camera:R.camera.position.toArray(),walls:wallSignatures.sort(),houseProof:houseProof.sort((a,b)=>a.tile.localeCompare(b.tile)),seeds:seeds.size,groundMaterials:[...groundMaterials],contact,contactSupport:Math.max(0,...supports),cars:cars.sort((a,b)=>a[0].localeCompare(b[0])),sample,draws:drawCount,tri:triCount,effects:R.effects(),quality:R.quality}}"""
def capture(browser,path,label):
 server,url=serve(path);page=browser.new_page(viewport={'width':1024,'height':680},device_scale_factor=1);errors=[]
 page.on('pageerror',lambda e:(errors.append(str(e)),print(label,'page error:',str(e),flush=True)))
 page.on('console',lambda msg:(errors.append(msg.text),print(label,'shader error:',msg.text,flush=True)) if msg.type=='error' and 'shader' in msg.text.lower() else None)
 page.on('response',lambda res:print(label,'HTTP',res.status,res.url,flush=True) if res.status>=400 and '.js' in res.url else None)
 try:
  page.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  page.evaluate("()=>roc3d.respawnAt({x:7045.47,y:3181.513,name:'Nature visual QA'},[])")
  page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&['256:27:11','256:27:12','256:28:11','256:28:12'].every(id=>roc3d.chunks.get(id)?.group)",timeout=240000)
  page.evaluate(FREEZE,dict(view=VIEWS['street'],season='summer',version=version))
  page.wait_for_function("""()=>{const R=roc3d,S=R.stream();return S.target.size===R.QUALITY.max_chunks&&[...S.target].every(id=>S.cache.has(id)&&R.chunks.get(id)?.group)&&S.pending.size===0&&R.scene.children.some(g=>g.name==='near trees'&&g.children[2].material.map.userData.rocPhotoBroadleaf)}""",timeout=420000)
  results={}
  for key,season in [('street','summer'),('lawns','summer'),('facade','summer'),('street','winter')]:
   view=VIEWS[key];name=key+'-'+season
   page.evaluate(FREEZE,dict(view=view,season=season,version=version));page.wait_for_timeout(2400)
   page.evaluate(FREEZE,dict(view=view,season=season,version=version))
   d=page.evaluate(CAPTURE,dict(view=view,version=version));(out/f'{label}-{name}.png').write_bytes(base64.b64decode(d.pop('png')))
   print(label,name,{k:v for k,v in d.items() if k not in ('walls','sample','tiles','houseProof')},flush=True);results[name]=d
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
 # Compare exact wall meshes and colliders built from identical real, source-derived
 # plans in four target chunks; independent page runs may build other peripheral
 # chunks at different streaming times. Keep independent signatures as diagnostics.
 proofs=a['houseProof']
 assert sum(p['count'] for p in proofs)>40 and sum(p['wallMeshes'] for p in proofs)>0,(name,proofs)
 for proof in proofs:
  assert proof['old']==proof['current'] and proof['collision'],(name,'same real mapped plan changed',proof)
 print(name,'same-input house plans:',sum(p['count'] for p in proofs),'cross-page wall meshes:',len(b['walls']),len(a['walls']),'exact matching:',len(set(a['walls'])&set(b['walls'])),flush=True)
 assert a['cars']==b['cars'] and len(a['cars'])==2,(name,a['cars'],b['cars'])
 assert max(abs(x-y) for x,y in zip(a['sample'],b['sample']))<.001,(name,'walk supports changed')
 assert a['seeds']>20 and b['seeds']==0,(name,'variation absent',a['seeds'],b['seeds'])
 assert 'updated' in a['groundMaterials'] and 'existing' in b['groundMaterials']
 if quality=='low':
  assert len(a['contact'])==2 and not b['contact'],(name,a['contact'],b['contact'])
  assert a['contactSupport']<.04,(name,'shadow leaves support',a['contactSupport'])
 else:assert not a['contact']
 assert a['draws']<=b['draws']*1.12 and a['tri']<=b['tri']*1.12,(name,b['draws'],a['draws'],b['tri'],a['tri'])
 ims=[]
 for l in ('before','after'):
  raw=Image.open(out/f'{l}-{name}.png').convert('RGBA');img=Image.new('RGBA',raw.size,(13,17,20,255));img.alpha_composite(raw);ims.append(img.convert('RGB'))
 w,h=ims[0].size;sheet=Image.new('RGB',(2*w,h+30),'#111820');d=ImageDraw.Draw(sheet)
 for i,im in enumerate(ims):sheet.paste(im,(w*i,30));d.text((w*i+12,8),['CURRENT LIVE','CANDIDATE: FACADE, GROUND EDGE + CONTACT'][i],fill='white')
 sheet.save(out/f'{name}-matched.jpg',quality=93)
 diff=np.abs(np.asarray(ims[0],dtype=np.int16)-np.asarray(ims[1],dtype=np.int16))
 log={'mean_rgb_change':float(diff.mean()),'pixels_gt12':int((diff.max(2)>12).sum()),'percent_gt12':float((diff.max(2)>12).mean()*100),'tri_before':b['tri'],'tri_after':a['tri'],'draw_before':b['draws'],'draw_after':a['draws']}
 report['comparisons'][name]=log;print(name,log,flush=True)
(out/'report.json').write_text(json.dumps(report,indent=2))
# Fail if the actual presentation does not change beyond trivial pixels.
assert max(v['percent_gt12'] for k,v in report['comparisons'].items() if k.endswith('summer'))>=8.,report['comparisons']
print('Actual street overhaul: unchanged source wall geometry/walk supports, contact and visible-difference checks PASS',flush=True)
