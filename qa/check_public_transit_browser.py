"""Actual map-backed transit furniture audit and matched visual pilot."""
import base64,gzip,json,math,pathlib,threading,http.server,shutil,sys
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path('work/main-fixture').resolve();quality=sys.argv[1];out=pathlib.Path('qa-transit-'+quality);out.mkdir(exist_ok=True)
features={}
for file in (root/'map/chunks').glob('*.json.gz'):
 with gzip.open(file,'rt') as fi:d=json.load(fi)
 for f in d.get('features',[]):
  t=f.get('tags',{});stop=t.get('highway')=='bus_stop' or t.get('public_transport')=='platform' and t.get('bus')=='yes'
  shelter=t.get('amenity')=='shelter' and t.get('shelter_type')=='public_transport' or stop and t.get('shelter')=='yes'
  if not (stop or shelter):continue
  pts=f.get('points',[])
  if pts:features[f['id']]={'id':f['id'],'role':'shelter' if shelter else 'stop','kind':f.get('kind'),'n':len(pts),'x':sum(v[0] for v in pts)/len(pts),'y':sum(v[1] for v in pts)/len(pts)}
print('Mapped transit source inventory:',len(features),'shelters:',sum(f['role']=='shelter' for f in features.values()),flush=True)
candidates=sorted(features.values(),key=lambda f:(f['role']!='shelter',math.hypot(f['x'],f['y'])))
report={'source':candidates,'visited':[],'actual':[]}
(out/'report.json').write_text(json.dumps(report,indent=2))
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 try:
  page=browser.new_page(viewport={'width':1080,'height':700},device_scale_factor=1)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("window.roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  seen=set();visited=set()
  for f in candidates:
   if len(report['actual'])>=2:break
   x,y=f['x'],f['y'];tile='256:'+str(math.floor(x/256))+':'+str(math.floor(y/256))
   if tile in visited:continue
   visited.add(tile)
   page.evaluate('p=>roc3d.respawnAt({x:p[0],y:p[1],name:p[2]},[p[2]])',[x,y,'Transit review'])
   page.wait_for_function("k=>roc3d.me.ready&&!roc3d.travel()&&roc3d.chunks.get(k)?.group",arg=tile,timeout=180000)
   page.wait_for_timeout(450)
   review=page.evaluate("""({tile,quality})=>{const R=roc3d,g=R.chunks.get(tile)?.group,d=g?.userData||{},plans=d.transitShelters||[];
    const o={tile,sourceCount:d.transitShelterSourceCount||0,plans,draws:d.transitShelterDraws||0,triangles:d.transitShelterTriangles||0,checks:[],audit:d.transitShelterAudit||[]};
    if(!plans.length)return o;
    if(plans.length>(quality==='low'?3:5)||o.draws>4||o.triangles>4000)throw Error('transit budget');
    for(const p of plans){if(p.role!=='shelter')continue;
      const X=(u,v)=>[p.x+p.ax*u+p.nx*v,p.y+p.ay*u+p.ny*v],a=X(0,p.d/2-.16),b=X(0,-p.d/2+.055),z=R.walkGround(...a),back=R.colliderHit(...b,p.z+1,.06);
      const entrance=R.colliderHit(...a,p.z+.9,.25);
      const apron=p.apron?Array.from({length:3},(_,i)=>{const v=p.apron.length*(i+1)/4;return R.walkGround(...X(0,p.d/2+v))-(p.z+(p.apron.ends[2]-p.z)*v/p.apron.length);}):[];
      if(apron.some(e=>Math.abs(e)>.02))throw Error('apron physical support mismatch '+apron);
      o.checks.push({id:p.id,support:z-p.z,back,entrance,apron});
      if(Math.abs(z-p.z)>.02||!back||entrance)throw Error('shelter support/frame/opening');
    }
    const p=plans.find(p=>p.role==='shelter');if(!p)return o;
    R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});
    const C=R.camera;C.position.set(p.x+p.nx*6.2+p.ax*3.8,p.z+2.2,-(p.y+p.ny*6.2+p.ay*3.8));C.lookAt(p.x,p.z+1.45,-p.y);C.fov=55;C.updateProjectionMatrix();C.updateMatrixWorld(true);
    const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
    R.renderer.render(R.scene,C);o.image=R.renderer.domElement.toDataURL('image/png').split(',')[1];return o;
   }""",{'tile':tile,'quality':quality})
   image=review.pop('image',None)
   report['visited'].append(review)
   for p in review['plans']:
    assert p['id'] in features
    if p['source']=='osm-public-transit-point':assert math.hypot(p['x']-features[p['id']]['x'],p['y']-features[p['id']]['y'])<.001
   if image:
    (out/f'actual-{len(report["actual"])}.png').write_bytes(base64.b64decode(image))
    report['actual'].append(review)
   print('Actual tile review',tile,'source',review['sourceCount'],'rendered',len(review['plans']),'support',review['checks'],'rejections',review['audit'],flush=True)
   (out/'report.json').write_text(json.dumps(report,indent=2))
   if errors:raise AssertionError(errors)
  assert report['actual'],'No mapped shelter passed the real-map safety gate; hold for source/support review'
 finally:browser.close();server.shutdown()
