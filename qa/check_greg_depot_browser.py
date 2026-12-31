"""Matched in-engine Low WebGL views, using published map and scoped source overlay.
No changes to live game, saved player, or route graph data."""
import base64,json,math,os,re,shutil,time,urllib.request,subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
out=Path('qa-greg-depot-output');out.mkdir(exist_ok=True)
base=os.environ.get('ROC_QA_SITE','https://cdoherty21.github.io/ROC_Bottom/').rstrip('/')+'/'
release=json.load(urllib.request.urlopen(base+'release.json?qa='+str(time.time_ns()),timeout=60));print('published baseline',release,flush=True)
version=release['version']
paths=['gps.js','sfx.js','play3d.js','greg_depot.mjs','open_world.js','story_interior_core.mjs','story_interior_art.mjs','story_interior_runtime.js']
def rewrite(s):
    s=re.sub(r"(['\"])(/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['\"?])",lambda m:m[1]+'.'+m[2].replace('.mjs','.js'),s)
    s=re.sub(r"(['\"])\./([\w-]+)\.mjs\1",r"\1./\2.js\1",s)
    # Use the release's exact module identity so renderer and dependency
    # singletons (Three, signal phases, weather, scene materials) are shared.
    return re.sub(r"(['\"])(\./[\w./-]+\.js)\1",lambda m:m[1]+m[2]+'?v='+version+m[1],s)
modules={p.replace('.mjs','.js'):rewrite(Path(p).read_text()) for p in paths}
baseline_sha=os.environ.get('ROC_QA_BASE_SHA')
baseline={}
if baseline_sha:
 for p in paths:
  if p=='greg_depot.mjs':continue
  baseline[p.replace('.mjs','.js')]=rewrite(subprocess.check_output(['git','show',baseline_sha+':'+p],text=True))
def overlay(route,selected):
    name=urlparse(route.request.url).path.rsplit('/',1)[-1]
    if name in selected:return route.fulfill(status=200,content_type='application/javascript',body=selected[name])
    return route.continue_()
snap="""s=>{const R=roc3d,C=R.camera,[x,y,alt,tx,ty]=s;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});C.position.set(x,R.groundAt(x,y)+alt,-y);C.lookAt(tx,R.groundAt(tx,ty)+1,-ty);C.fov=68;C.updateProjectionMatrix();C.updateMatrixWorld(true);R.renderer.render(R.scene,C);return {png:R.renderer.domElement.toDataURL('image/png').split(',')[1],draws:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,meshes:[...R.chunks.values()].flatMap(c=>c.group?.children||[]).filter(x=>x.name.startsWith('greg-depot')).length};}"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 results={}
 for label in ['before','after']:
  page=browser.new_page(viewport={'width':1000,'height':650},device_scale_factor=1);errs=[];page.on('pageerror',lambda x:errs.append(str(x)))
  selected=modules if label=='after' else {}
  print(label,'opening',flush=True)
  page.on('pageerror',lambda x:print(label,'PAGE ERROR',x,flush=True))
  page.on('console',lambda m:print(label,'console',m.type,m.text[:350],flush=True) if m.type=='error' else None)
  if selected:page.route(re.compile(r'/(?:gps|sfx|play3d|greg_depot|open_world|story_interior_core|story_interior_art|story_interior_runtime)\.js(?:\?|$)'),lambda route:overlay(route,selected))
  try:
   page.goto(base+'?quality=low&hold=1&fresh=1&start=0',wait_until='commit',timeout=120000)
   page.wait_for_function("window.roc3d&&roc3d.shell()",timeout=150000);print(label,'runtime',flush=True)
   page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=240000)
   page.evaluate("()=>roc3d.respawnAt({x:11327.799,y:-5278.105,name:'Whitney Road'},[])")
   page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&roc3d.chunks.get('256:44:-21')?.group",timeout=240000)
   page.wait_for_function("roc3d.chunks.get('256:43:-21')?.group&&roc3d.chunks.get('256:44:-22')?.group",timeout=120000)
   page.wait_for_timeout(1500)
   print(label,'tiles',page.evaluate('[...roc3d.chunks.keys()]'),flush=True)
   results[label]={}
   for name,view in [('aerial',[11310,-5315,32,11255,-5365]),('yard',[11308,-5347,3.3,11265,-5370]),('warehouse',[11228,-5324,2.1,11230,-5353])]:
    r=page.evaluate(snap,view);(out/(label+'-'+name+'.png')).write_bytes(base64.b64decode(r.pop('png')));results[label][name]=r
   if label=='after':
    assert results[label]['yard']['meshes']>0
    fleet=page.evaluate("""()=>{const R=roc3d,chunks=[...R.chunks.values()],rigs=chunks.flatMap(c=>c.group?.userData.gregRigs||[]);const models=chunks.flatMap(c=>c.group?.children||[]).filter(m=>m.name==='greg-depot-fleet');return{rigs:rigs.map(r=>({...r,blocked:R.colliderHit(r.x,r.y,R.vehicleGroundAt(r.x,r.y)+.7)})),batches:models.length,tris:models.reduce((s,m)=>s+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*m.count,0)};}""")
    print('six real plow contact and collision',fleet,flush=True);assert len(fleet['rigs'])==6 and all(r['blocked'] and len(r['contacts'])==4 and max(abs(v) for v in r['contacts'])<.40 for r in fleet['rigs']),fleet
    results[label]['fleet']=fleet
    # Start in the modeled yard approach, board actual player car, drive a clear
    # portion of the parking apron, then continue to the warehouse on foot.
    f=page.evaluate("""()=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,x=11304,y=-5343,h=Math.PI,z=R.vehicleGroundAt(x,y),px=x,py=y+2,g=R.walkGround(px,py);Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});Object.assign(m,{x:px,y:py,z:g,drawZ:g,heading:h,grounded:true,vx:0,vy:0,vz:0,speed:0});R.keys.clear();return {x,y,z,blocked:R.colliderHit(x,y,z+.6)};}""");assert not f['blocked'],f
    page.evaluate('()=>roc3d.ow().enterCar()');page.wait_for_function('roc3d.ow().driving&&!roc3d.ow().carAction',timeout=30000)
    r=page.evaluate("""()=>{const R=roc3d,O=R.ow(),c=O.car,x=c.x,y=c.y;R.keys.add('w');try{for(let i=0;i<300;i++){R.step(1/60);if(x-c.x>=14)break;}}finally{R.keys.clear()}return {travel:Math.hypot(c.x-x,c.y-y),health:c.health};}""");assert r['travel']>=10 and r['health']==100,r;results[label]['drive']=r
    page.evaluate('()=>{const O=roc3d.ow();O.car.speed=0;O.car.vx=O.car.vy=0;O.stopCar?.();}');page.keyboard.press('e');page.wait_for_function('!roc3d.ow().driving&&!roc3d.ow().carAction',timeout=30000)
    fixture=page.evaluate("""()=>{const R=roc3d,m=R.me,x=11230,y=-5336,z=R.walkGround(x,y);Object.assign(m,{x,y,z,drawZ:z,heading:-Math.PI/2,vx:0,vy:0,vz:0,speed:0,grounded:true});return{z,blocked:R.characterSolid(x,y,z,{includeOccupied:true}),wall:R.characterSolid(11230,-5342,z,{includeOccupied:true})}}""");results[label]['entry']=fixture
    assert not fixture['blocked'] and fixture['wall'],fixture
    page.keyboard.press('e');page.wait_for_function("roc3d.storyInterior().id==='greg'",timeout=30000)
    page.wait_for_timeout(1000);page.screenshot(path=str(out/'after-workshop.png'))
    p0=page.evaluate("roc3d.storyInterior().position")
    page.keyboard.down('w');page.wait_for_timeout(3500);page.keyboard.up('w')
    p1=page.evaluate("roc3d.storyInterior().position");assert math.hypot(p1['x']-p0['x'],p1['z']-p0['z'])>1,(p0,p1)
    results[label]['indoorMovement']=[p0,p1]
    saved=page.evaluate("""()=>{const R=roc3d;R.writeSave();return JSON.parse(localStorage.getItem('roc.save.v1')).storyInterior;}""")
    assert saved['id']=='greg' and abs(saved['z']-p1['z'])<.5,saved
    results[label]['savedIndoor']=saved
    page.keyboard.down('s');page.wait_for_function('roc3d.storyInterior().atExit()',timeout=30000);page.keyboard.up('s')
    page.keyboard.press('e');page.wait_for_function("!roc3d.storyInterior().active",timeout=15000)
   assert not errs,errs
   (out/'results.json').write_text(json.dumps(results,indent=2))
  except BaseException:
   print(label,'errors',errs,flush=True)
   try:print(page.evaluate("({ready:window.roc3d?.me?.ready,shell:!!window.roc3d?.shell?.(),travel:!!window.roc3d?.travel?.(),body:document.body.innerText.slice(0,600)})"),flush=True)
   except:pass
   try:page.screenshot(path=str(out/(label+'-failure.png')))
   except:pass
   raise
  finally:page.close()
 browser.close()
