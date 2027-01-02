"""Run real Low/Auto story UI from isolated authored checkpoint fixtures.
No live user save is read. Each trip uses actual guarded loan, door entry and
normal drive-arrival state transition. Tests do not simulate the full 109km."""
import base64,http.server,json,math,os,pathlib,shutil,sys,threading
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True);case=sys.argv[3]
# source previous objective, required assigned vehicle (same normal game data)
CASES={
 'm1-return':(1,10,'van','act1:1:freight','a1Freight','low','mouse'),
 'm2-home':(2,0,None,None,'a1Depot','low','keyboard'),
 'm3-estate':(3,2,'pickup','act1:3:estate','a1Home','low','touch'),
 'm3-return':(3,7,'pickup','act1:3:estate','a1Pete','low','keyboard'),
 'm4-mario':(4,1,'sedan','act1:4:visit','a1Home','auto','gamepad'),
 'm5-casino':(5,2,'sedan','act1:5:casino','a1Mario','auto','mouse'),
 'required':(1,3,'sedan','act1:1:commute','a1Home','low','keyboard'),
 'completed':(6,0,None,None,'a1Casino','low','mouse')}
mid,step,kind,token,origin,quality,method=CASES[case]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
report={'case':case,'quality':quality,'method':method,'errors':[],'fixture':{'mission':mid,'step':step,'source':origin,'syntheticCheckpoint':True},'events':[]}
def record(k,v):report[k]=v;(out/'report.json').write_text(json.dumps(report,indent=2));print(k,json.dumps(v),flush=True)
def wait(expr,timeout=120000,arg=None):return p.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
def shot(name):
 p.evaluate('()=>{let r=roc3d;r.renderer.__qaDraw(r.scene,r.camera)}')
 p.screenshot(path=str(out/(name+'.png')),timeout=60000)
def state():return p.evaluate('roc3d.ow().story.story.state')
def snapshot():return p.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,pass=r.scene.getObjectByName('story-passenger-nico');return {drive:o.driving,story:{...o.story.story.state},car:{kind:c.kind,variant:c.variant,garageId:c.garageId??null,token:c.storyToken??null,fuel:c.fuelLitres,health:c.health,occupant:c.occupantLook??null,x:c.x,y:c.y,z:c.z,heading:c.heading,speed:o.carLinearSpeed},player:{x:m.x,y:m.y,z:m.z},pass:!!pass?.visible,ringo:o.ringo.mode,wallet:o.police.cash,ground:r.vehicleGroundAt(c.x,c.y,c.z+.6)};}""")
def invoke(method):
 if method=='keyboard':p.keyboard.press('t')
 elif method=='touch':p.locator('#mission-fast-travel').tap()
 elif method=='gamepad':p.evaluate('window.qaPad.buttons[12].pressed=true;window.qaPad.buttons[12].value=1');p.wait_for_timeout(300);p.evaluate('window.qaPad.buttons[12].pressed=false;window.qaPad.buttons[12].value=0')
 else:p.locator('#mission-fast-travel').click()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1280,'height':800},has_touch=method=='touch');p.on('pageerror',lambda e:report['errors'].append(str(e)))
  fixture={'v':1,'index':mid-1,'step':step,'active':mid<6,'work':0,'vehicle':kind,'vehicleToken':token,'voiceProgress':{'wake':4,'drive':0}}
  p.add_init_script("if(!sessionStorage.getItem('qaSeed')){localStorage.setItem('roc.story.act1.v1',JSON.stringify("+json.dumps(fixture)+"));sessionStorage.setItem('qaSeed','1');}localStorage.setItem('roc.settings.v1',JSON.stringify({clock:'frozen',quality:"+json.dumps(quality)+",look:2,season:'fall',weather:'sun',time:'day'}));")
  if method=='gamepad':p.add_init_script("window.qaPad={index:0,id:'QA DualSense',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.qaPad]});")
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}',wait_until='commit');wait('window.roc3d?.renderer');p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
  if case=='completed':
   p.locator('#gs-free-roam').click();wait('roc3d.me.ready&&!roc3d.travel()');assert not p.locator('#mission-fast-travel').count();p.keyboard.press('m');assert p.locator('body').count();record('completedFreeRoam',True);b.close();sys.exit(0)
  p.locator('#gs-play').click();p.wait_for_selector(f'[data-mission="{mid}"][data-state=current]',timeout=120000);p.locator(f'[data-mission="{mid}"]').click()
  wait('roc3d.me.ready&&roc3d.ow()?.story.enabled&&!roc3d.travel()&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  source=p.evaluate("async name=>(await import('./story_act_one.js')).ACT_ONE_SITES[name]",origin)
  dest=p.evaluate('roc3d.ow().story.target()')
  assert state()['step']==step and math.dist(source['road'],[dest['x'],dest['y']])>1000
  # Safe QA staging only; actual game loan and door entry below. Explicitly
  # stream the previous authored location, then wait for roads to refresh.
  p.evaluate("s=>roc3d.respawnAt({x:s.walk[0],y:s.walk[1],name:'QA previous objective'},[],null,{strict:true})",source)
  wait('roc3d.me.ready&&!roc3d.travel()',240000)
  p.wait_for_timeout(3700)
  where=p.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y})')
  if math.dist([where['x'],where['y']],source['walk'])>150:
   p.evaluate("s=>roc3d.respawnAt({x:s.walk[0],y:s.walk[1],name:'QA previous objective'},[])",source)
   wait('roc3d.me.ready&&!roc3d.travel()',240000);p.wait_for_timeout(3700)
  wait('s=>roc3d.chunks.get("256:"+Math.floor(s.walk[0]/256)+":"+Math.floor(s.walk[1]/256))?.group&&roc3d.ow().graph().edges.length>5',120000,arg=source)
  for attempt in range(4):
   if p.evaluate('roc3d.ow().story.phoneOpen'):p.keyboard.press('k')
   placed=p.evaluate('''({s,i})=>{const r=roc3d,m=r.me,o=r.ow(),h=s.heading;for(const dist of [0,2,4,8,12,20])for(let j=0;j<16;j++){const a=s.walk[0]+Math.cos(h)*(i*6-6)+Math.cos(j*Math.PI/8)*dist,b=s.walk[1]+Math.sin(h)*(i*6-6)+Math.sin(j*Math.PI/8)*dist,z=r.walkGround(a,b);if(!o.nav.walkable(a,b)||!Number.isFinite(z)||r.characterSolid(a,b,z,{includeOccupied:true}))continue;Object.assign(m,{x:a,y:b,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h});r.cam.yaw=h-Math.PI/2;r.rig.touched(performance.now());return{x:a,y:b,z,edges:o.graph().edges.length};}return null;}''',{'s':source,'i':attempt})
   if not placed:continue
   record('sourceStage',placed);p.wait_for_timeout(800)
   p.keyboard.press('k');p.wait_for_selector('#story-phone:not([hidden])')
   if p.locator('[data-arg=mission]').count():p.locator('[data-arg=mission]').first.click()
   p.get_by_role('button',name='Request nearby loan vehicle',exact=True).click()
   try:
    wait('!roc3d.ow().story.phoneOpen&&roc3d.ow().car.placed',7000);break
   except Exception:
    detail=p.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,car:roc3d.ow().car.placed,token:roc3d.ow().car.storyToken,phone:roc3d.ow().story.phoneOpen,edges:roc3d.ow().graph().edges.length,text:document.body.innerText.slice(-1000)})')
    report['events'].append({'loanRetry':attempt,'detail':detail});print('LOAN RETRY',json.dumps(detail),flush=True)
  else:raise AssertionError(('Existing guarded story loan refused valid source approaches',report))
  # Original assignment, exact existing car kept. Select a valid driver's
  # door-side on foot fixture, then normal E triggers real boarding animation.
  parked=p.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,d=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own')?.physicsPose?.dims;if(!d)throw Error('no actual loan hull');
  for(const side of [1,-1])for(const q of [1.05,1.25,1.45]){const off=d.width/2+q,x=c.x-Math.sin(c.heading)*off*side,y=c.y+Math.cos(c.heading)*off*side,z=r.walkGround(x,y,c.z+.6);
  if(!Number.isFinite(z)||Math.abs(z-c.z)>.65||r.characterSolid(x,y,z,{includeOccupied:true}))continue;Object.assign(m,{x,y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:c.heading-side*Math.PI/2});r.cam.yaw=m.heading-Math.PI/2;r.rig.touched(performance.now());return{x,y,z};}throw Error('no safe driver door fixture')}""")
  p.keyboard.press('e');wait('roc3d.ow().driving&&roc3d.ow().car.engine',35000)
  assert state()['step']==step
  # Generic map travel from an active checkpoint uses the live map, retains
  # the same car and objective, and does not count a destination arrival.
  if case in ('required','m1-return'):
   before=snapshot();p.keyboard.press('m');wait('roc3d.gps().opened')
   if case=='required':
    p.locator('#gps-destinations').select_option('rsf')
   else:
    p.locator('#gps-destinations').select_option('crescent')
   wait('roc3d.gps().route&&roc3d.gps().canFastTravel()')
   p.locator('#gps-travel').click();wait('roc3d.travel()?.mapTrip')
   wait('roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',240000)
   generic=snapshot();assert generic['drive'] and generic['story']['step']==step and generic['car']['token']==before['car']['token'] and generic['wallet']==before['wallet'],(before,generic)
   if case=='required':assert math.dist([generic['car']['x'],generic['car']['y']],[dest['x'],dest['y']])>=25.5,generic
   record('activeMapTravel',generic);shot('active-map-travel')
  if case=='required':
   assert p.locator('#mission-fast-travel').count()==0 and p.evaluate('roc3d.ow().requestMissionTravel()') is False
   before=snapshot();p.keyboard.down('w');p.wait_for_timeout(1600);p.keyboard.up('w');p.keyboard.down(' ');p.wait_for_timeout(1400);p.keyboard.up(' ');after=snapshot()
   assert math.dist([before['car']['x'],before['car']['y']],[after['car']['x'],after['car']['y']])>.5 and after['story']['step']==step and not p.evaluate('roc3d.travel()')
   record('requiredManual',{'before':before,'after':after});b.close();sys.exit(0)
  if case=='m3-return':
   # Pending inline dialogue must not be skipped: wait actual playback and
   # completion before offering travel, never force the cue counter.
   assert not p.locator('#mission-fast-travel').count()
   wait('roc3d.ow().story.story.state.voiceProgress?.drive===4',180000);record('driveCues',state()['voiceProgress'])
  wait('document.getElementById("mission-fast-travel")&&!document.getElementById("mission-fast-travel").disabled',35000)
  before=snapshot();record('before',before)
  # Dedicated optional travel remains separate from generic map travel.
  if case=='m1-return':
   p.keyboard.press('m');wait('roc3d.gps().opened');assert not p.locator('#mission-fast-travel').is_visible() or p.evaluate('roc3d.ow().requestMissionTravel()') is False;p.keyboard.press('Escape')
   wait('!roc3d.gps().opened');wait('document.getElementById("mission-fast-travel")')
   shot('mission-travel-button')
   # Simulate a temporarily unavailable destination chunk, so a genuine
   # pointer click on Cancel cannot race completion on a very fast runner.
   # Restore the real network before the repeat trip; no runtime state setter.
   tile=f"256_{math.floor(dest['x']/256)}_{math.floor(dest['y']/256)}.json.gz"
   pattern='**/map/chunks/'+tile+'*';blocked=[]
   def withhold(route):
    blocked.append(route.request.url);route.abort()
   assert p.evaluate('v=>!roc3d.chunks.get("256:"+Math.floor(v.x/256)+":"+Math.floor(v.y/256))?.group',dest)
   p.route(pattern,withhold)
   try:
    invoke(method);wait('roc3d.travel()?.mission')
    p.evaluate("""()=>{window.qaCancelEvents=[];const b=document.getElementById('cancel-story-travel');for(const type of ['pointerdown','click'])b.addEventListener(type,e=>{const T=roc3d.travel();qaCancelEvents.push({type,active:!!T,returning:!!T?.returning,elapsed:T?.t});},true)}""")
    button=p.locator('#cancel-story-travel');button.wait_for(state='visible')
    wait('()=>{const b=document.getElementById("cancel-story-travel");if(!b)return false;const r=b.getBoundingClientRect();return !document.pointerLockElement&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b}',10000)
    box=button.bounding_box();assert box
    record('cancelHitTarget',p.evaluate('()=>{const b=document.getElementById("cancel-story-travel"),r=b.getBoundingClientRect();return {id:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id,locked:!!document.pointerLockElement,focused:document.activeElement===b,rect:[r.x,r.y,r.width,r.height]}}'))
    # Physical mouse press: the button intentionally removes itself on
    # pointerdown, so Locator.click's detached-element retry is not suitable.
    p.mouse.click(box['x']+box['width']/2,box['y']+box['height']/2)
    wait('roc3d.travel()?.returning||!roc3d.travel()',10000)
    wait('roc3d.me.ready&&!roc3d.travel()',240000)
   finally:
    p.unroute(pattern,withhold)
    record('cancelEvents',p.evaluate('window.qaCancelEvents||[]'))
   record('withheldDestinationChunk',{'tile':tile,'requests':len(blocked)})
   canceled=snapshot();record('cancel',canceled);assert canceled['story']['index']==before['story']['index'] and canceled['story']['step']==step and canceled['drive'] and math.dist([before['car']['x'],before['car']['y']],[canceled['car']['x'],canceled['car']['y']])<2
   assert report['cancelEvents'] and canceled['wallet']==before['wallet'] and canceled['car']['token']==before['car']['token']
   # Permit destination chunk retry cooldown to expire before actual travel.
   p.wait_for_timeout(4000);before=snapshot()
  else:shot('mission-travel-button')
  invoke(method);wait('roc3d.travel()?.mission',15000)
  assert state()['step']==step
  wait('roc3d.me.ready&&!roc3d.travel()',240000)
  wait('v=>{const s=roc3d.ow().story.story.state;return s.index>v.index||s.step!==v.step}',25000,arg=before['story'])
  after=snapshot();record('after',after)
  assert after['drive'] and after['car']['kind']==before['car']['kind'] and after['car']['token']==before['car']['token'] and after['car']['variant']==before['car']['variant'] and after['car']['garageId']==before['car']['garageId'] and after['car']['health']==before['car']['health'] and after['car']['occupant']==before['car']['occupant']
  assert abs(after['car']['fuel']-before['car']['fuel'])<.05
  assert abs(after['car']['z']-after['ground'])<.1 and math.dist([after['car']['x'],after['car']['y']],[dest['x'],dest['y']])<=14
  assert math.dist([after['car']['x'],after['car']['y']],[after['player']['x'],after['player']['y']])<.2
  assert after['story']['index']==before['story']['index'] and after['story']['step']==step+1 or (case=='m3-return' and after['story']['index']==3 and after['story']['step']==0 and not after['story']['active'])
  if case=='m3-return':assert after['wallet']-before['wallet']==200
  else:assert after['wallet']==before['wallet']
  if case!='m3-return': assert p.evaluate('roc3d.ow().requestMissionTravel()') is False
  wait('()=>{const r=roc3d,c=r.ow().car,t=document.getElementById("travel-fade");return !r.travel()&&Number(getComputedStyle(t).opacity)<.01&&Math.hypot(r.camera.position.x-c.x,-r.camera.position.z-c.y)<50}',30000);shot('mission-arrival')
  if case=='m4-mario':
   lawn=p.evaluate('''()=>{const r=roc3d,c=r.chunks.get('256:27:12'),cars=c?.group?.userData?.marioLawnCars||[];return {cars,solid:cars.map(o=>r.characterSolid(o.x,o.y,r.walkGround(o.x,o.y),{includeOccupied:true})),house:c?.colliders?.some(q=>q.f?.id==='msft-global-6083fb436a5d35d46cb1')}}''')
   record('marioLawn',lawn);assert lawn['house'] and len(lawn['cars'])==2 and all(lawn['solid']),lawn
  # Current checkpoint/save remains valid and idempotent through normal save/reload.
  p.evaluate('roc3d.writeSave()');checkpoint=state();wallet=after['wallet'];p.reload(wait_until='commit');wait('window.roc3d?.renderer');p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-play').click();p.locator(f'[data-mission="{checkpoint["index"]+1}"][data-state=current]').click()
  wait('roc3d.me.ready&&roc3d.ow()?.story.enabled&&!roc3d.travel()',240000)
  assert state()['index']==checkpoint['index'] and state()['step']==checkpoint['step'] and p.evaluate('roc3d.ow().police.cash')==wallet
  record('reload',snapshot());assert not report['errors'],report
  record('result','PASS');b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
