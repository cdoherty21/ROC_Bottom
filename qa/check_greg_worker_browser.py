"""Matched in-engine Low WebGL views, using published map and scoped source overlay.
No changes to live game, saved player, or route graph data."""
import base64,json,math,os,re,shutil,time,urllib.request,subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
out=Path('qa-greg-worker-output');out.mkdir(exist_ok=True)
base=os.environ.get('ROC_QA_SITE','https://cdoherty21.github.io/ROC_Bottom/').rstrip('/')+'/'
release=json.load(urllib.request.urlopen(base+'release.json?qa='+str(time.time_ns()),timeout=60));print('published baseline',release,flush=True)
version=release['version']
paths=['gps.js','sfx.js','play3d.js','greg_depot.mjs','open_world.js','gameplay.js','greg_worker_core.mjs','story_interior_core.mjs','story_interior_art.mjs','story_interior_runtime.js']
def rewrite(s):
    s=re.sub(r"(['\"])(/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['\"?])",lambda m:m[1]+'.'+m[2].replace('.mjs','.js'),s)
    s=re.sub(r"(['\"])\./([\w-]+)\.mjs\1",r"\1./\2.js\1",s)
    # Use the release's exact module identity so renderer and dependency
    # singletons (Three, signal phases, weather, scene materials) are shared.
    return re.sub(r"(['\"])(\./[\w./-]+\.js)\1",lambda m:m[1]+m[2]+'?v='+version+m[1],s)
modules={p.replace('.mjs','.js'):rewrite(Path(p).read_text()) for p in paths}
def overlay(route):
 name=urlparse(route.request.url).path.rsplit('/',1)[-1]
 if name in modules:return route.fulfill(status=200,content_type='application/javascript',body=modules[name])
 return route.continue_()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1000,'height':650},device_scale_factor=1);errs=[];page.on('pageerror',lambda x:(errs.append(str(x)),print(x,flush=True)))
 page.route(re.compile(r'/(?:gps|sfx|play3d|greg_depot|greg_worker_core|gameplay|open_world|story_interior_core|story_interior_art|story_interior_runtime)\.js(?:\?|$)'),overlay)
 try:
  page.goto(base+'?quality=low&hold=1&fresh=1&start=0',wait_until='commit',timeout=120000)
  page.wait_for_function("window.roc3d&&roc3d.me.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  page.evaluate("()=>roc3d.respawnAt({x:11327.799,y:-5278.105,name:'Whitney Road'},[])")
  page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&roc3d.chunks.get('256:44:-21')?.group&&roc3d.chunks.get('256:43:-21')?.group",timeout=240000)
  # Combined release: confirm weathered depot and true detailed workshop
  # are simultaneously present before exercising the seasonal crew.
  page.wait_for_function("roc3d.chunks.get('256:43:-22')?.group&&roc3d.chunks.get('256:44:-22')?.group",timeout=120000)
  coexist=page.evaluate("""()=>{const R=roc3d,groups=[...R.chunks.values()].map(c=>c.group).filter(Boolean);const details=groups.flatMap(g=>g.children).filter(o=>o.name==='greg-depot-detail').reduce((n,m)=>n+m.count,0),rigs=groups.flatMap(g=>g.userData.gregRigs||[]).length;const paved=groups.flatMap(g=>g.children).filter(o=>o.name==='greg-depot-pavement').some(m=>!!m.material.map);const m=R.me,x=11230,y=-5336,z=R.walkGround(x,y);Object.assign(m,{x,y,z,drawZ:z,heading:-Math.PI/2,vx:0,vy:0,vz:0,speed:0,grounded:true});return {details,rigs,paved,blocked:R.characterSolid(x,y,z,{includeOccupied:true})};}""")
  assert coexist['details']>=400 and coexist['rigs']==6 and coexist['paved'] and not coexist['blocked'],coexist
  page.keyboard.press('e');page.wait_for_function("roc3d.storyInterior().id==='greg'",timeout=30000)
  coexist['roomInstances']=page.evaluate("roc3d.storyInterior().scene.getObjectByName('story-interior-art-greg').userData.staticInstances")
  assert coexist['roomInstances']>=650,coexist
  page.keyboard.press('e');page.wait_for_function("!roc3d.storyInterior().active",timeout=15000)
  print('combined depot detail',coexist,flush=True)
  # Stage the spectator in the authored yard looking west, leaving the mapped
  # depot service loop off-screen for normal, non-popping ambient arrival.
  page.evaluate("""()=>{const R=roc3d,m=R.me,x=11230,y=-5330,z=R.walkGround(x,y);Object.assign(m,{x,y,z,drawZ:z,heading:Math.PI,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=Math.PI/2;R.camera.position.set(x+3,z+2,-y);R.camera.lookAt(x-20,z+1,-y);R.camera.updateMatrixWorld(true);R.clock().hour=10;R.clock().running=false;R.rig.pivot=null;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});}""")
  page.wait_for_timeout(3000)
  summer=page.evaluate("""()=>{const R=roc3d,T=R.ow().traffic;T.gregNext=0;for(let i=0;i<90;i++){R.step(1/30);R.ow().postUpdate(1/30);}return T.cars.filter(c=>c.gregJob).length}""");assert summer==0,summer
  page.evaluate("""()=>{const R=roc3d;R.weather().set({...R.shell().settings,time:'day',weather:'snow',season:'winter',clock:'frozen'});R.ow().traffic.gregNext=0;}""")
  page.evaluate("()=>{const R=roc3d;for(let i=0;i<25;i++)R.weather().tick(.25);R.ow().traffic.cars=[];R.ow().traffic.gregNext=0;}")
  page.wait_for_timeout(1000)
  # Advance the existing game update; don't manufacture worker IDs or route.
  r=page.evaluate("""()=>{const R=roc3d,T=R.ow().traffic;T.gregNext=0;let c;for(let i=0;i<360;i++){R.step(1/30);R.ow().postUpdate(1/30);c=T.cars.find(c=>c.gregJob);if(c&&c.gregJob.s>2)break;}if(!c)return {count:0,edges:R.ow().graph().edges.filter(e=>e.road==='osm-way-779492677').length,debug:T.gregDebug,next:T.gregNext,t:T.t,season:R.weather().season,weather:R.weather().kind,pc:T.cars.length,player:[R.me.x,R.me.y]};const C=R.camera;C.position.set(c.x-7,c.z??R.groundAt(c.x,c.y)+4,-c.y-8);C.position.y=R.groundAt(c.x-7,c.y+8)+4;C.lookAt(c.x,R.groundAt(c.x,c.y)+1.2,-c.y);C.updateMatrixWorld(true);R.renderer.render(R.scene,C);const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];return {count:T.cars.filter(c=>c.gregJob).length,road:c.gregJob.e.road,s:c.gregJob.s,phase:c.gregJob.phase,png,marks:R.scene.getObjectByName('greg-cleared-driveway')?.geometry.drawRange.count};}""")
  print('winter', {k:v for k,v in r.items() if k!='png'},flush=True);assert 0<r['count']<=1 and r['s']>2 and r['marks']>0,r
  (out/'winter-plowing.png').write_bytes(base64.b64decode(r.pop('png')))
  done=page.evaluate("""()=>{const R=roc3d,T=R.ow().traffic;const c=T.cars.find(c=>c.gregJob),id=c.id,initial=c.gregJob.s;let reverse=false;for(let i=0;i<1800;i++){R.step(1/30);R.ow().postUpdate(1/30);const q=T.cars.find(c=>c.id===id);if(!q)break;if(q.gregJob.phase==='reverse')reverse=true;if(q.gregJob.phase==='done')break;}return{reverse,completed:[...T.gregDone||[]],saved:JSON.parse(localStorage.getItem('roc.greg.plow.v1')||'null')};}""")
  assert done['reverse'] and done['completed'] and done['saved'],done
  # Check real mapped driveway jobs in ordinary residential context,
  # not the authored depot apron. These are source points near existing public
  # roads, not invented drives or a claim of permission to enter real homes.
  attempts=[];neighborhood=None
  for anchor,road in [([10699,-6720],'Jefferson Avenue'),([10709,-6505],'Jefferson Avenue'),([12764,-6421],'East Church Street')]:
   page.evaluate("s=>roc3d.respawnAt({x:s[0],y:s[1],name:s[2]},[])",[*anchor,road])
   page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=120000);page.wait_for_timeout(1200)
   q=page.evaluate("""()=>{const R=roc3d,T=R.ow().traffic,m=R.me,z=R.walkGround(m.x,m.y);R.camera.position.set(m.x,z+2,-m.y+3);R.camera.lookAt(m.x,z+1,-m.y-25);R.camera.updateMatrixWorld(true);T.cars=[];T.gregNext=0;R.weather().set({...R.shell().settings,time:'day',weather:'snow',season:'winter',clock:'frozen'});for(let k=0;k<25;k++)R.weather().tick(.25);let c;for(let i=0;i<300;i++){R.step(1/30);T===R.ow().traffic&&R.ow().postUpdate(1/30);c=T.cars.find(c=>c.gregJob&&!c.gregJob.authored&&c.gregJob.e.driveTags?.service==='driveway');if(c&&c.gregJob.s>2)break;}if(!c||c.gregJob.s<=2)return{eligible:T.gregDebug,player:[m.x,m.y],ids:T.cars.filter(c=>c.gregJob).map(c=>c.gregJob.key)};const C=R.camera;C.position.set(c.x-7,R.groundAt(c.x-7,c.y+8)+3.5,-c.y-8);C.lookAt(c.x,R.groundAt(c.x,c.y)+1.2,-c.y);C.updateMatrixWorld(true);R.renderer.render(R.scene,C);const trace=R.scene.getObjectByName('greg-cleared-driveway')?.geometry,A=trace?.attributes.position.array||[],N=trace?.drawRange.count||0;let nearMarks=0;for(let i=0;i<N*3;i+=3)if(Math.hypot(A[i]-c.x,-A[i+2]-c.y)<10)nearMarks++;return {nearMarks,length:c.gregJob.len,id:c.id,key:c.gregJob.key,road:c.gregJob.e.road,tag:c.gregJob.e.driveTags.service,compact:c.gregJob.compact,kind:c.kind,access:c.gregJob.e.driveTags.access??null,travel:c.gregJob.s,marks:R.scene.getObjectByName('greg-cleared-driveway')?.geometry.drawRange.count,png:R.renderer.domElement.toDataURL('image/png').split(',')[1]};}""")
   if 'png' in q:
    (out/'mapped-driveway-worker.png').write_bytes(base64.b64decode(q.pop('png')));neighborhood=q;break
   attempts.append({'anchor':anchor,**q})
  print('mapped driveway evidence',neighborhood,attempts,flush=True)
  assert neighborhood and neighborhood['travel']>2 and neighborhood['tag']=='driveway' and neighborhood['compact'] and neighborhood['kind']=='pickup' and neighborhood['marks']>0 and neighborhood['nearMarks']>0,attempts
  returned=page.evaluate("""s=>{const R=roc3d,T=R.ow().traffic;let c=T.cars.find(q=>q.id===s.id),reverse=false,furthest=0,maxWorkers=0;for(let i=0;i<1800;i++){R.step(1/30);R.ow().postUpdate(1/30);maxWorkers=Math.max(maxWorkers,T.cars.filter(q=>q.gregJob).length);c=T.cars.find(q=>q.id===s.id);if(!c)break;furthest=Math.max(furthest,c.gregJob.s);if(c.gregJob.phase==='reverse')reverse=true;if(c.gregJob.phase==='done')break;}return {reverse,furthest,maxWorkers,complete:T.gregDone?.has(s.key)??false,saved:JSON.parse(localStorage.getItem('roc.greg.plow.v1')||'null')?.keys?.includes(s.key)??false,position:c?[c.x,c.y]:null};}""",neighborhood)
  print('mapped pickup returned',returned,flush=True)
  assert returned['reverse'] and returned['complete'] and returned['saved'] and returned['maxWorkers']<=1 and returned['furthest']>=neighborhood['length']-.3,returned
  neighborhood['returned']=returned
  assert not errs,errs;(out/'results.json').write_text(json.dumps({'coexist':coexist,'summer':summer,'winter':r,'completed':done,'mappedDriveway':neighborhood,'attempts':attempts},indent=2))
 except BaseException:
  try:page.screenshot(path=str(out/'failure.png'))
  except:pass
  raise
 finally:page.close();browser.close()
