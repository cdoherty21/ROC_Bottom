"""Actual map travel on foot, moving/stopped automobile, failed destination and save."""
import json,math,os,pathlib,shutil,sys,threading,http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True);case=sys.argv[3]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/?quality=low&hold=1';report={'errors':[],'case':case}
def wait(expr,timeout=180000,arg=None):return p.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
def shot(name):
 p.evaluate('()=>{const r=roc3d,i=r.storyInterior();r.renderer.__qaDraw(i.active?i.scene:r.scene,i.active?i.camera:r.camera)}');p.screenshot(path=out/(name+'.png'),timeout=60000)
def rec(key,value):
 report[key]=value;print(key,json.dumps(value),flush=True);(out/'report.json').write_text(json.dumps(report,indent=2))
def snap():
 return p.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me;return {driving:o.driving,car:{kind:c.kind,variant:c.variant,garage:c.garageId??null,token:c.storyToken??null,health:c.health,fuel:c.fuelLitres,x:c.x,y:c.y,z:c.z,speed:o.carLinearSpeed,heading:c.heading},me:{x:m.x,y:m.y,z:m.z},story:{...o.story.story.state},inside:r.storyInterior().active,side:o.sideMissions.core.state,wallet:o.police.cash,ringo:o.ringo.mode}}""")
def ready(story=False):
 p.goto(url,wait_until='commit');wait('window.roc3d?.renderer')
 p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
 p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
 if story:p.locator('#gs-play').click();p.wait_for_selector('[data-mission="1"][data-state=current]',timeout=120000);p.locator('[data-mission="1"]').click()
 else:p.locator('#gs-free-roam').click()
 wait('roc3d.me.ready&&!roc3d.shell().opaqueMenu&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
 if not story:wait('roc3d.ow()?.car.placed',180000)
def openmap():p.keyboard.press('m');wait('roc3d.gps().opened')
def select(id):
 p.locator('#gps-destinations').select_option(id);wait('roc3d.gps().route&&!roc3d.gps().routing&&roc3d.gps().canFastTravel()')
 return p.evaluate('roc3d.gps().fastTravelPoint()')
def land():
 p.locator('#gps-travel').click();wait('roc3d.travel()?.mapTrip',20000);wait('roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',240000)
def check_car(old,new,pin):
 assert new['driving'] and old['driving'],new
 for k in ['kind','variant','garage','token','health']:assert old['car'][k]==new['car'][k],(k,old,new)
 assert abs(new['car']['fuel']-old['car']['fuel'])<.15,(old,new)
 assert math.hypot(new['car']['x']-pin[0],new['car']['y']-pin[1])<=70.1,(new,pin)
 assert math.hypot(new['me']['x']-new['car']['x'],new['me']['y']-new['car']['y'])<.2,new
 assert new['wallet']==old['wallet'] and new['story']['step']==old['story']['step']
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1280,'height':800});p.on('pageerror',lambda e:report['errors'].append(str(e)))
  if case=='interior':
   # A real new campaign: wake scene is mandatory and not skipped by map.
   ready(True)
   if not p.evaluate('roc3d.ow().story.phoneOpen'):p.keyboard.press('k')
   p.wait_for_selector('#story-phone:not([hidden])')
   if p.locator('[data-arg=mission]').count():p.locator('[data-arg=mission]').first.click()
   p.get_by_role('button',name='Accept mission',exact=True).click()
   wait('roc3d.ow().story.story.state.active');wait('roc3d.me.ready&&!roc3d.travel()',240000)
   wait('roc3d.storyInterior().stats()?.woke===true&&!roc3d.storyInterior().stats()?.waking',240000)
   if p.evaluate('roc3d.ow().story.phoneOpen'):p.keyboard.press('k')
   before=snap();openmap();arr=select('highfalls');shot('01-inside-map');land();after=snap()
   assert before['inside'] and not after['inside'] and before['story']['step']==after['story']['step'],(before,after)
   assert math.dist([after['me']['x'],after['me']['y']],arr['point'])<=70.1
   rec('interior',{'before':before,'after':after});shot('02-exterior-arrival')
  else:
   ready();before=snap();openmap();arr=select('highfalls');land();after=snap()
   assert not after['driving'] and math.dist([after['me']['x'],after['me']['y']],arr['point'])<70.1
   assert before['car']==after['car'] and before['wallet']==after['wallet'],(before,after)
   rec('walk',after);shot('01-walking-arrival')
   openmap();select('liberty');land()
   # Stage the parked current car in the driver's seat for the moving test.
   # All map actions, motion, and travel are actual controls/runtime.
   p.evaluate('roc3d.ow().enterCar()');wait('roc3d.ow().driving&&roc3d.ow().car.engine')
   p.keyboard.down('w')
   try:
    wait('roc3d.ow().carLinearSpeed>2',35000);openmap()
   finally:p.keyboard.up('w')
   moving=snap();assert moving['car']['speed']>1,moving
   arr=select('amtrak');shot('02-moving-car-map');land();new=snap();check_car(moving,new,arr['point']);rec('moving',{'before':moving,'after':new});shot('03-moving-car-arrival')
   openmap();arr=select('liberty');stopped=snap();assert abs(stopped['car']['speed'])<.5,stopped
   land();new=snap();check_car(stopped,new,arr['point']);rec('stopped',new)
   # Block the actual destination tile; the map pipeline must fall back only
   # to the original seat/location, never a coordinate over missing terrain.
   openmap();arr=select('beach');x,y=arr['point'];tile=f"256_{math.floor(x/256)}_{math.floor(y/256)}.json.gz"
   assert not p.evaluate('(p)=>!!roc3d.chunks.get("256:"+Math.floor(p[0]/256)+":"+Math.floor(p[1]/256))?.group',arr['point'])
   pattern='**/map/chunks/'+tile+'*';blocked=[]
   def abort(req):blocked.append(req.request.url);req.abort()
   p.route(pattern,abort);old=snap()
   try:
    p.locator('#gps-travel').click();wait('roc3d.travel()?.mapTrip');wait('roc3d.travel()?.returning',180000);wait('roc3d.me.ready&&!roc3d.travel()',240000)
   finally:p.unroute(pattern,abort)
   returned=snap();assert blocked and returned['driving'] and math.dist([old['car']['x'],old['car']['y']],[returned['car']['x'],returned['car']['y']])<1.2,(blocked,old,returned)
   rec('rollback',returned);wait('document.getElementById("travel-fade").style.pointerEvents==="none"');shot('04-safe-return')
   p.evaluate('roc3d.writeSave()');reloaded_before=snap();p.reload(wait_until='commit');wait('window.roc3d?.renderer');p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
   p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click();wait('roc3d.me.ready&&roc3d.ow().driving',240000)
   reload=snap();check_car(reloaded_before,reload,[reloaded_before['car']['x'],reloaded_before['car']['y']]);rec('reloaded',reload)
  assert not report['errors'],report['errors'];rec('result','PASS');b.close()
finally:server.shutdown()
