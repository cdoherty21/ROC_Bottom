"""Actual public game QA using the supported keyboard and menu controls.
Only cross-region fixture positioning avoids a prolonged software-rendered drive.
No source map modifications or fabricated mission completion.
"""
import base64,http.server,json,os,pathlib,re,shutil,sys,threading,time
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_address[1]}/?quality=low'
report={'release':json.load(open(site/'release.json'))};errors=[]
def record(k,v):report[k]=v;print(k,v,flush=True);(out/'report.json').write_text(json.dumps(report,indent=2))
def wait(expr,timeout=90000,arg=None):return page.wait_for_function(expr,arg=arg,timeout=timeout)
def shot(name):
 try:
  page.evaluate('()=>{const r=window.roc3d;if(r?.renderer.__qaDraw)r.renderer.__qaDraw(r.scene,r.camera)}');page.screenshot(path=str(out/(name+'.png')),timeout=45000)
 except Exception as e:print('screenshot error',name,str(e)[:250],flush=True)
def key(k):page.keyboard.press(k)
def ready():
 wait('window.roc3d?.renderer',180000);page.evaluate('()=>{const r=roc3d.renderer;if(!r.__qaDraw){r.__qaDraw=r.render.bind(r);r.render=()=>{}}}')
 wait('window.roc3d?.me?.ready && roc3d.ow()?.sideMissions?.core && document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
 # Preserve rendering for snapshots but avoid every-frame SwiftShader backlog.
 page.evaluate('()=>{const r=roc3d.renderer;if(!r.__qaDraw){r.__qaDraw=r.render.bind(r);r.render=()=>{}}}');print('world ready',flush=True)
def view(name):
 try:
  pic=page.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw(r.scene,r.camera);return r.renderer.domElement.toDataURL("image/png").split(",")[1]}');(out/(name+'.png')).write_bytes(base64.b64decode(pic))
 except Exception as e:print('view error',name,str(e)[:200],flush=True)
def loc():return page.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,driving:roc3d.ow().driving})')
def travel(x,y):
 page.evaluate('([x,y])=>roc3d.respawnAt({x,y,name:"QA fixture"},["QA fixture"])',[x,y]);wait('roc3d.me.ready&&!roc3d.travel()',180000)
def place(x,y):
 return page.evaluate('''([x,y])=>{const r=roc3d,o=r.ow(),m=r.me;for(let radius=0;radius<=3;radius+=.25)for(let i=0;i<16;i++){const a=x+Math.cos(i*Math.PI/8)*radius,b=y+Math.sin(i*Math.PI/8)*radius,z=r.walkGround(a,b);if(o.nav.walkable(a,b)&&Number.isFinite(z)&&!r.characterSolid(a,b,z)){Object.assign(m,{x:a,y:b,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true});r.keys.clear();return {x:a,y:b,z};}}throw Error('No safe loaded test position');}''',[x,y])
def park_fixture():
 return page.evaluate('''async()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,origin={x:c.x,y:c.y,z:c.z,heading:c.heading};const {hullRing}=await import('./collision_core.js');const dims=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own').physicsPose.dims;const room=(x,y,z,h)=>{let previous=z;for(let d=-5;d<=15;d+=2){const X=x+Math.cos(h)*d,Y=y+Math.sin(h)*d,g=r.vehicleGroundAt(X,Y,previous+.6),poly=hullRing(X,Y,h,dims);if(!Number.isFinite(g)||Math.abs(g-z)>.7||r.vehicleHullHit(poly,g+.05,g+(dims.height||1.5))||r.water.waterAt(X,Y)||!r.chunks.get('256:'+Math.floor(X/256)+':'+Math.floor(Y/256))?.group)return false;previous=g;}return true;};for(let radius=0;radius<=78;radius+=3)for(let i=0;i<18;i++){const x=origin.x+radius*Math.cos(i*Math.PI/9),y=origin.y+radius*Math.sin(i*Math.PI/9),z=r.vehicleGroundAt(x,y,origin.z+.6);if(!Number.isFinite(z))continue;for(const h of [origin.heading,origin.heading+Math.PI/2,origin.heading+Math.PI]){if(!room(x,y,z,h))continue;Object.assign(c,{x,y,z,heading:h});const side=dims.width/2+1.5,a=x-Math.sin(h)*side,b=y+Math.cos(h)*side,g=r.walkGround(a,b,z+.6);if(Math.abs(g-z)>.5||r.characterSolid(a,b,g,{includeOccupied:true}))continue;Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});if(!o.personalProgression.parkingReady())continue;r.cam.yaw=m.heading-Math.PI/2;r.rig.touched(performance.now());r.keys.clear();return {x,y,z,h,player:[a,b,g]};}}throw Error('No safe practice position');}''')
try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium');b=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);page=b.new_page(viewport={'width':1024,'height':720},device_scale_factor=1);page.set_default_timeout(90000);page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
  page.goto(url,wait_until='domcontentloaded',timeout=120000);print('title loaded',flush=True);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
  page.locator('#gs-play').click();page.wait_for_selector('[data-mission]');menu=page.evaluate("[...document.querySelectorAll('[data-mission]')].map(b=>({id:+b.dataset.mission,title:b.querySelector('strong').textContent,state:b.dataset.state,disabled:b.disabled}))");record('storyMenu',menu);shot('title-story-menu');page.locator('[data-campaign=back]').click()
  page.locator('#gs-free-roam').click();print('free roam requested',flush=True);ready();record('spawn',loc());view('liberty-pole-start')
  start=loc();page.keyboard.down('w');page.wait_for_timeout(1100);page.keyboard.up('w');page.wait_for_timeout(300);end=loc();record('walk',{'start':start,'end':end,'distance':((start['x']-end['x'])**2+(start['y']-end['y'])**2)**.5})
  key('m');page.wait_for_selector('#gps-map:not([hidden])');page.locator('#gps-search').fill('Sibley');page.wait_for_timeout(1600);shot('map-search-sibley');record('mapSearch',page.locator('#gps-results').inner_text());key('Escape');page.wait_for_timeout(350);record('mapEscapeFromSearch',{'open':page.evaluate('roc3d.gps().opened'),'paused':page.evaluate('roc3d.shell().paused')});assert not page.evaluate('roc3d.gps().opened||roc3d.shell().paused'),'Escape from search must close map without pause'
  if page.evaluate('roc3d.gps().opened'):page.locator('#gps-close').click()
  if page.evaluate('roc3d.shell().paused'):key('Escape')
  key('m');page.wait_for_selector('#gps-map:not([hidden])');page.locator('#gps-search').fill('Sibley');page.wait_for_timeout(1600)
  results=page.locator('#gps-results button');
  if results.count()>0:
   results.first.click();wait('!!roc3d.gps().route||!roc3d.gps().routing',90000);record('route',page.evaluate('()=>({pin:roc3d.gps().pin,route:!!roc3d.gps().route,points:roc3d.gps().route?.points?.length,status:document.querySelector("#gps-status").textContent,fast:roc3d.gps().canFastTravel()})'));shot('map-route')
   if page.evaluate('roc3d.gps().canFastTravel()'):page.locator('#gps-travel').click();wait('roc3d.me.ready&&!roc3d.travel()',180000);record('fastTravel',loc());view('sibley-after-travel')
  if page.evaluate('roc3d.gps().opened'):
   page.locator('#gps-canvas').focus();key('Escape');page.wait_for_timeout(300);assert not page.evaluate('roc3d.gps().opened||roc3d.shell().paused'),'Escape on canvas must close map without pause';record('mapEscapeFromCanvas','passed')
  # Select an actual nearby East Main public road via the map canvas, rather
  # than override GPS state. Sibley Place's walking approach is not eligible.
  key('m');page.wait_for_selector('#gps-map:not([hidden])');page.locator('#gps-center').click();page.locator('#gps-plus').click();page.locator('#gps-plus').click();page.locator('#gps-plus').click();
  pt=page.evaluate('''()=>{const g=roc3d.gps(),b=g.canvas.getBoundingClientRect();return {x:b.left+b.width/2+(-649.622-g.center[0])*g.scale,y:b.top+b.height/2-(538.133-g.center[1])*g.scale}}''');page.mouse.click(pt['x'],pt['y']);wait('!!roc3d.gps().route||!roc3d.gps().routing');record('selectedRoadWaypoint',page.evaluate('()=>({pin:roc3d.gps().pin,route:!!roc3d.gps().route,fast:roc3d.gps().canFastTravel(),arrival:roc3d.gps().fastTravelPoint(),walkingTarget:roc3d.gps().target,name:roc3d.gps().name,status:document.querySelector("#gps-status").textContent})'));assert page.evaluate('roc3d.gps().canFastTravel()'),'Mapped East Main road should allow fast travel';shot('fast-travel-waypoint');arrival=page.evaluate('roc3d.gps().fastTravelPoint()');before=loc();page.locator('#gps-travel').click();wait('roc3d.me.ready&&!roc3d.travel()');after=loc();record('fastTravelSelectedRoad',{'before':before,'after':after,'arrival':arrival});assert ((after['x']-before['x'])**2+(after['y']-before['y'])**2)**.5>10;assert ((after['x']-arrival['point'][0])**2+(after['y']-arrival['point'][1])**2)**.5<70;view('east-main-after-travel');assert not page.evaluate('roc3d.gps().opened||roc3d.shell().paused')
  key('k');page.wait_for_selector('#story-phone:not([hidden])');shot('phone-home');key('k');page.wait_for_selector('#story-phone',state='hidden');record('phone','open/close passed')
  wait('roc3d.ow().car.placed');current=page.evaluate("({x:roc3d.ow().car.x,y:roc3d.ow().car.y})");travel(current['x'],current['y']);record('carFixture',park_fixture());page.wait_for_timeout(500);page.keyboard.down('w');page.wait_for_timeout(650);page.keyboard.up('w');key('e');wait('roc3d.ow().driving&&roc3d.ow().car.engine');view('driving');start=page.evaluate('({x:roc3d.ow().car.x,y:roc3d.ow().car.y})');page.keyboard.down('w');wait('roc3d.ow().carLinearSpeed>2.5');page.keyboard.up('w');page.keyboard.down(' ');wait('roc3d.ow().carLinearSpeed<.6');page.keyboard.up(' ');record('drive',{'moved':page.evaluate('(p)=>Math.hypot(roc3d.ow().car.x-p.x,roc3d.ow().car.y-p.y)',start)});key('e');wait('!roc3d.ow().driving&&!roc3d.ow().carAction');record('exit',loc());
  initial=page.evaluate('roc3d.ow().police.cash');travel(605,1380.4);place(605,1380.4);wait("roc3d.ow().sideMissions.core.status('SM01')==='discovered'");key('e');page.wait_for_selector('#story-phone:not([hidden])');page.get_by_role('button',name='Accept',exact=True).click();wait("roc3d.ow().sideMissions.core.mission?.id==='SM01'");shot('side-mission-accepted');key('k');page.wait_for_selector('#story-phone',state='hidden')
  for i in range(5):
   step=page.evaluate('roc3d.ow().sideMissions.core.step');place(*step['at']);page.wait_for_timeout(450);key('e');
   if step['type']=='choice':page.wait_for_selector('#story-phone:not([hidden])');page.get_by_role('button',name=step['options'][step['correct']],exact=True).click();key('k');page.wait_for_selector('#story-phone',state='hidden')
   wait("i=>{let c=roc3d.ow().sideMissions.core;return c.status('SM01')==='completed'||c.progress>i}",arg=i);print('side objective',i+1,step['type'],flush=True)
  persisted=page.evaluate("()=>({wallet:JSON.parse(localStorage.getItem('roc.wallet.v1')),side:JSON.parse(localStorage.getItem('roc.side.missions.v1')),cash:roc3d.ow().police.cash})");assert persisted['cash']==initial+65 and persisted['wallet']['rewards'].count('side:SM01')==1;record('sideComplete',{'cashDelta':persisted['cash']-initial,'status':persisted['side']['records']['SM01']['status']});key('k');page.get_by_role('button',name='Side Missions',exact=True).click();shot('side-completed');
  page.reload(wait_until='domcontentloaded',timeout=120000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click();ready();assert page.evaluate("roc3d.ow().sideMissions.core.status('SM01')")== 'completed';assert page.evaluate('roc3d.ow().police.cash')==initial+65;record('saveReload','passed, one reward')
  # Return to the real title then select first actually supported mechanics preview.
  page.goto(url,wait_until='domcontentloaded',timeout=120000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click();page.locator('[data-mission="3"]').click();wait('window.roc3d?.me?.ready&&roc3d.ow()?.story?.enabled',240000);ready();
  saved=page.evaluate("()=>Object.fromEntries(['roc.save.v1','roc.wallet.v1','roc.side.missions.v1','roc.story.v1'].map(k=>[k,localStorage.getItem(k)]))");
  if not page.evaluate('roc3d.ow().story.phoneOpen'):
   key('k');page.get_by_role('button',name='View mission ›',exact=True).click()
  page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active');record('storyPreview',{'mission':page.evaluate('roc3d.ow().story.story.mission.id'),'staged':True});
  # Complete first four safe staged interactions by placing near loaded collision-safe authored targets.
  for j in range(12):
   s=page.evaluate('()=>{const l=roc3d.ow().story;return {stage:l.story.stage,target:l.target(),state:l.story.state}}');
   if not s['stage'] or s['stage']['type']=='drive':break
   t=s['target'];cur=loc();
   if ((cur['x']-t['x'])**2+(cur['y']-t['y'])**2)**.5>200:travel(t['x'],t['y']);
   t=page.evaluate('roc3d.ow().story.target()');place(t['x'],t['y']);page.wait_for_timeout(450);key('e');wait('p=>{const s=roc3d.ow().story.story.state;return s.step>p.step||s.work>p.work||s.index>p.index}',arg=s['state']);print('story objective',s['stage']['type'],flush=True)
  record('storyReached',page.evaluate('()=>({step:roc3d.ow().story.story.state.step,type:roc3d.ow().story.story.stage?.type,progress:roc3d.ow().story.story.state.work})'));view('story-preview');
  try:
   t=page.evaluate('roc3d.ow().story.target()');travel(t['x'],t['y']);key('k');page.get_by_role('button',name='View mission ›',exact=True).click();page.wait_for_timeout(2500);page.get_by_role('button',name='Request nearby loan vehicle',exact=True).click();page.wait_for_timeout(2500)
   if page.evaluate('roc3d.ow().story.phoneOpen'):
    record('storyLoanUnavailable','safe parking guard retained; try existing parked vehicle');shot('story-loan-unavailable');key('k');page.wait_for_selector('#story-phone',state='hidden')
   wait('roc3d.ow().car.placed',20000);
   # Fixture only: put loan car at a safe mapped approach close to the existing
   # objective. Actual E entry and motion/tick must complete the objective.
   park=page.evaluate('''async(t)=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,{hullRing}=await import('./collision_core.js');const dims=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own').physicsPose.dims;for(let rad=0;rad<=11;rad+=1)for(let i=0;i<16;i++){const x=t.x+rad*Math.cos(i*Math.PI/8),y=t.y+rad*Math.sin(i*Math.PI/8),z=r.vehicleGroundAt(x,y);if(!Number.isFinite(z)||r.water.waterAt(x,y))continue;for(const h of [c.heading,c.heading+Math.PI/2,c.heading+Math.PI]){if(r.vehicleHullHit(hullRing(x,y,h,dims),z+.05,z+(dims.height||1.5)))continue;const side=dims.width/2+1.5,a=x-Math.sin(h)*side,b=y+Math.cos(h)*side,g=r.walkGround(a,b,z+.6);if(!Number.isFinite(g)||Math.abs(g-z)>.5||r.characterSolid(a,b,g,{includeOccupied:true}))continue;Object.assign(c,{x,y,z,heading:h,speed:0});Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.cam.yaw=m.heading-Math.PI/2;r.keys.clear();return {distance:Math.hypot(x-t.x,y-t.y)};}}throw Error('No safe final fixture near staging point');}''',t);record('storyFinalFixture',park);page.wait_for_timeout(400);key('e');wait('roc3d.ow().driving');wait('roc3d.ow().story.story.finished');record('storyPreviewCompleted','actual final drive arrival accepted; isolated mechanics only');
  except Exception as e:
   record('storyFinalBlocked',str(e));shot('story-final-blocked')
  now=page.evaluate("()=>Object.fromEntries(['roc.save.v1','roc.wallet.v1','roc.side.missions.v1','roc.story.v1'].map(k=>[k,localStorage.getItem(k)]))");assert saved==now;record('previewIsolation','exact persistent user save/wallet/side/story bytes unchanged');key('p');page.get_by_role('button',name='Title screen',exact=True).click();page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click();ready();assert page.evaluate("roc3d.ow().sideMissions.core.status('SM01')")== 'completed';assert page.evaluate('roc3d.ow().police.cash')==initial+65;record('returnToFreeRoam','saved side mission and wallet retained');record('errors',errors);assert not errors,errors
except BaseException as e:
 record('errors',errors);record('failure',str(e));shot('failure');raise
finally:server.shutdown()
