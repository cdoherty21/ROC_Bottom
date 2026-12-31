"""Actual game browser test against exact pinned published map and candidate.
Only candidate source modules and changed detail tiles are intercepted. No
player save or public game is modified. Test fixtures stage a normal vehicle
on the appropriate physical grade and use its real enterCar/fixed-step
movement/collision, not simulated-only geometry. Boarding animation is out of scope.
"""
import base64,json,math,os,re,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();candidate=Path(sys.argv[2]).resolve()
out=Path('qa-road-trip-output');out.mkdir(exist_ok=True)
release=json.loads((site/'release.json').read_text())
version=release['version']
def rewrite(s):
    return re.sub(r"(['\"])(\/[\w./-]+\.(?:js|mjs))\1",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+'?v='+version+m[1],s)
modules={'play3d.js':rewrite(Path('play3d.js').read_text()),'road_grade_core.js':rewrite(Path('road_grade_core.mjs').read_text())}
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/'
SEAM=[6656,-3492.4310322241795]
# Exact source mapped line segment crossing the documented coarse/fine seam.
import gzip
source=json.load(gzip.open(site/'map/chunks/256_25_-14.json.gz'))
f=next(f for f in source['features'] if f['id']=='osm-way-24917025')
for a,b in zip(f['points'],f['points'][1:]):
 if min(a[0],b[0])<SEAM[0]<max(a[0],b[0]):
  dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
  break
SEAM_SPEC={'name':'Korean War Memorial Highway','point':SEAM,'direction':[dx/L,dy/L],'id':'seam'}
DECK_SPECS=[
 {'name':'Jefferson Road','id':'osm-way-23703851'},
 {'name':'Monroe Avenue','id':'osm-way-35539293'},
 {'name':'Ayrault Road','id':'osm-way-98767763','approach':[10714.693,-8538.169]}, # 5m west on mapped asphalt osm-way-759780643
]
def ensure_report():
 for i in range(180):
  try:return json.loads((candidate/'regional-bridge-readiness.json').read_text())
  except (FileNotFoundError,json.JSONDecodeError):time.sleep(1)
 raise RuntimeError('Candidate data not generated')
# The report records exact source endpoints (incl heights). Test all sampled
# decks with their authoritative source centreline and real visual deck mesh.
def prepare(spec,receipt):
 if spec['id']=='seam':return spec
 d=next(b for b in receipt['new_decks'] if b['id']==spec['id'])
 a,b=d['start'],d['end'];dx,dy=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dy)
 return {**spec,'point':[(a[0]+b[0])/2,(a[1]+b[1])/2],'direction':[dx/L,dy/L],'start':a,'end':b,'width':d['width']}
def overlay(r):
    rel=r.request.url.split('?')[0].split(f':{port}/')[-1]
    if rel in modules:return r.fulfill(status=200,content_type='text/javascript',body=modules[rel])
    if rel.startswith('map/detail/') and rel.endswith('.json.gz'):
     f=candidate/'detail'/Path(rel).name
     if f.is_file():return r.fulfill(status=200,content_type='application/gzip',body=f.read_bytes())
    return r.continue_()
FREEZE="""()=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.ow().traffic.cars=[];R.ow().traffic.peds=[];R.ow().traffic.nextCarSpawn=1e9;R.ow().traffic.maxPeds=0;}"""
SAMPLE="""async spec=>{const R=roc3d,ver=(await fetch('release.json').then(r=>r.json())).version,THREE=await import('./vendor/three.module.min.js?v='+ver),[cx,cy]=spec.point,[dx,dy]=spec.direction;
 const b=spec.id==='seam',near=[];for(const tile of R.chunks.values())if(tile.group){if(b)near.push(...(tile.supportLayers||[]).filter(q=>q.kind==='road'||q.kind==='terrain').map(q=>q.mesh));else{const g=tile.group.getObjectByName('bridges');if(g)near.push(g);}}
 const sample=(x,y,z)=>{const ref=Number.isFinite(z)?z+1:undefined,road=R.vehicleGroundAt(x,y,ref),deck=R.water.roadDeckAt(x,y,Infinity,b?null:spec.id),ray=new THREE.Raycaster(new THREE.Vector3(x,(Number.isFinite(z)?z:road)+15,-y),new THREE.Vector3(0,-1,0),0,40);
  const hit=ray.intersectObjects(near,true).find(h=>!b||Math.abs(h.point.y-road)<.03);
  return {x,y,road,deck,ray:hit?.point.y??null,clearance:hit?road-hit.point.y:null};
 };
 const points=[];if(b){for(const d of [-8,-4,-1,-.1,-.001,.001,.1,1,4,8])points.push(sample(cx+d*dx,cy+d*dy));}
 else{const A=spec.start,B=spec.end;for(let i=1;i<10;i++){const t=i/10,x=A[0]+t*(B[0]-A[0]),y=A[1]+t*(B[1]-A[1]),z=A[2]+t*(B[2]-A[2]);points.push(sample(x,y,z));}}
 // Camera matched per test site. The real renderer draws the same scene.
 const cam=R.camera,old=cam.position.clone(),oq=cam.quaternion.clone(),f=cam.fov,ratio=R.renderer.getPixelRatio();let ground=b?R.vehicleGroundAt(cx,cy):(R.water.roadDeckAt(cx,cy,Infinity,spec.id)??R.vehicleGroundAt(cx,cy));
 cam.position.set(cx-dx*17-dy*8,ground+5.2,-(cy-dy*17+dx*8));cam.lookAt(cx+dx*12,ground+.9,-(cy+dy*12));cam.fov=64;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);R.renderer.setPixelRatio(.8);R.renderer.render(R.scene,cam);const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];let draw=R.renderer.info.render.calls,triangles=R.renderer.info.render.triangles;
 cam.position.copy(old);cam.quaternion.copy(oq);cam.fov=f;cam.updateProjectionMatrix();R.renderer.setPixelRatio(ratio);
 return {points,png,draw,triangles};}"""
DRIVE_SETUP="""spec=>{const R=roc3d,O=R.ow(),m=R.me,c=O.car,[x,y]=spec.point,[dx,dy]=spec.direction;const sx=spec.fullSpan?spec.approach[0]:x-dx*12,sy=spec.fullSpan?spec.approach[1]:y-dy*12,h=Math.atan2(dy,dx),z=spec.id==='seam'?R.vehicleGroundAt(sx,sy):(R.water.roadDeckAt(sx,sy,Infinity,spec.id)??R.vehicleGroundAt(sx,sy)),px=sx-dy*1.7,py=sy+dx*1.7,g=R.walkGround(px,py,z+.6);
 if(!Number.isFinite(z)||Math.abs(g-z)>.7)return {bad:'no safe entry fixture',z,g};
 Object.assign(c,{x:sx,y:sy,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});
 Object.assign(m,{x:px,y:py,z:g,drawZ:g,heading:h-Math.PI/2,grounded:true,vx:0,vy:0,vz:0,speed:0});R.cam.yaw=m.heading-Math.PI/2;R.rig.pivot=null;R.keys.clear();return {sx,sy,z,px,py,g,h};}"""
DRIVE="""spec=>{const R=roc3d,O=R.ow(),c=O.car,[x,y]=spec.point,[dx,dy]=spec.direction;const progress=()=>((c.x-x)*dx+(c.y-y)*dy),start=progress();let max=0,last=c.z,maxRef=0,maxJump=0,trace=[],n=0,deckOn=0,deckOff=0;
 R.keys.add('w');try{for(;n<720;n++){R.step(1/60);let p=progress(),z=c.z,ref=R.vehicleGroundAt(c.x,c.y,z+.6);const support=spec.id==='seam'?null:R.water.roadDeckAt(c.x,c.y,z+.6,spec.id);if(support!==null&&Math.abs(support-z)<.1)deckOn++;else deckOff++;max=Math.max(max,p);maxRef=Math.max(maxRef,Math.abs(z-ref));maxJump=Math.max(maxJump,Math.abs(z-last));last=z;if(n%60===0)trace.push({p,z,ref,speed:O.carLinearSpeed});if(p>=(spec.fullSpan?44:12))break;}}finally{R.keys.clear();}
 return {start,end:progress(),max,steps:n,deckOn,deckOff,maxGradeMismatch:maxRef,maxZStep:maxJump,health:c.health,driving:O.driving,trace};}"""
try:
 time.sleep(.4);receipt=ensure_report()
 specs=[SEAM_SPEC]+[prepare(s,receipt) for s in DECK_SPECS]
 results={}
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  for label in ('before','after'):
   page=browser.new_page(viewport={'width':720,'height':480},device_scale_factor=1);page.set_default_timeout(120000);errs=[]
   page.on('pageerror',lambda e:(errs.append(str(e)),print('PAGEERROR',e,flush=True)))
   page.on('console',lambda e:errs.append(e.text) if 'Shader Error' in e.text else None)
   if label=='after':page.route(re.compile(r'/(?:play3d\.js|road_grade_core\.js|map/detail/[^/?]+\.json\.gz)(?:\?|$)'),overlay)
   print(label,'launching',flush=True);page.goto(url+'?quality=low&hold=1&fresh=1',wait_until='commit',timeout=120000);print(label,'document committed',flush=True)
   page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);print(label,'title ready',flush=True);page.evaluate("document.querySelector('#gs-free-roam').click()")
   page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=240000)
   results[label]={};print(label,'ready',flush=True)
   for spec in specs:
    x,y=spec['point']; page.evaluate('s=>roc3d.respawnAt({x:s.point[0],y:s.point[1],name:s.name},[])',spec)
    page.wait_for_function('roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.car?.placed',timeout=200000)
    page.wait_for_function('s=>roc3d.chunks.get(\'256:\'+Math.floor(s.point[0]/256)+\':\'+Math.floor(s.point[1]/256))?.group',arg=spec,timeout=120000)
    page.evaluate(FREEZE);page.wait_for_timeout(1200)
    sample=page.evaluate(SAMPLE,spec)
    (out/(label+'-'+spec['id']+'.png')).write_bytes(base64.b64decode(sample.pop('png')))
    print(label,spec['name'],'samples',sample['points'],flush=True)
    # Only drive the seam and one representative straight suburban span, so
    # an unverified route is never faked through direct repositioning.
    if spec['id'] in ('seam','osm-way-98767763'):
     drive_spec={**spec,'fullSpan':label=='after' and bool(spec.get('approach'))};fixture=page.evaluate(DRIVE_SETUP,drive_spec);sample['entry_fixture']=fixture
     if 'bad' not in fixture:
      page.evaluate('()=>roc3d.ow().enterCar()')
      try:
       page.wait_for_function('roc3d.ow().driving&&!roc3d.ow().carAction',timeout=30000)
       sample['drive']=page.evaluate(DRIVE,drive_spec)
       print(label,spec['name'],'drive',sample['drive'],flush=True)
       if drive_spec['fullSpan']:
        assert sample['drive']['end']>=44 and sample['drive']['deckOn']>100 and sample['drive']['health']==100, sample['drive']
      except Exception as e:sample['drive_error']=str(e)[:250];print(label,spec['name'],'entry/drive issue',str(e)[:250],flush=True)
    results[label][spec['id']]=sample
    (out/'results.json').write_text(json.dumps(results,indent=2))
   if label=='after':
    drive=results[label]['osm-way-98767763'].get('drive',{})
    assert drive.get('end',0)>=44 and drive.get('deckOn',0)>100 and drive.get('health')==100, drive
   results[label]['errors']=errs
   assert not errs,errs
   page.close()
  browser.close()
 print('Road-trip checks complete',flush=True)
finally:server.terminate();server.wait(timeout=15)
