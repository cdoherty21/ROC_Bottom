"""Matched actual Rochester atlas screenshots and normal input exercises."""
import json,math,os,pathlib,shutil,sys,threading,http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True);case=sys.argv[3]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/?quality=low&hold=1';report={'case':case,'errors':[]}
def rec(key,value):
 report[key]=value;print(key,json.dumps(value),flush=True);(out/'report.json').write_text(json.dumps(report,indent=2))
def wait(expr,timeout=180000,arg=None):return p.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
def shot(name):p.screenshot(path=str(out/(name+'.png')),timeout=90000)
def state():
 return p.evaluate("""()=>{const g=roc3d.gps(),r=roc3d;return {center:g.center,scale:g.scale,roads:g.viewport.roads.length,tiers:[...new Set(g.viewport.roads.map(v=>v.mapTier))],filter:g.markerFilter,groups:g.markerHit?.map(m=>({point:m.point,x:m.x,y:m.y,items:m.items.map(v=>({id:v.id,kind:v.kind,name:v.name}))})),pin:g.pin,route:g.route?{distance:g.route.distance_m,points:g.route.points}:null,rail:RegionMap.railVisible,subway:g.subwayStopsVisible,player:{x:r.me.x,y:r.me.y},story:r.ow().story.story.state}}""")
def ready(active=False):
 p.goto(url+('&touch=1' if case=='mobile' else ''),wait_until='commit');wait('window.roc3d?.renderer')
 p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
 p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
 if active:
  p.locator('#gs-play').click();p.wait_for_selector('[data-mission="1"][data-state=current]');p.locator('[data-mission="1"]').click()
 else:p.locator('#gs-free-roam').click()
 wait('roc3d.me.ready&&!roc3d.travel()&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
 if p.evaluate('roc3d.ow().story.phoneOpen'):p.keyboard.press('k')
def pad(i):
 p.evaluate('(i)=>{qaPad.buttons[i].value=1;qaPad.buttons[i].pressed=true}',i);p.wait_for_timeout(90 if i==4 else 350);p.evaluate('(i)=>{qaPad.buttons[i].value=0;qaPad.buttons[i].pressed=false}',i);p.wait_for_timeout(350)
def openmap():
 if case=='mobile':p.locator('#tc-top [aria-label=Map]').tap()
 elif case=='controller':pad(4)
 else:p.keyboard.press('m')
 wait('roc3d.gps().opened');wait('roc3d.gps().viewport.roads.length>0')
def choose(name):
 p.locator('#gps-destinations').select_option(name);wait('roc3d.gps().route&&!roc3d.gps().routing&&roc3d.gps().canFastTravel()')
 return p.evaluate('roc3d.gps().fastTravelPoint()')
def travel():
 before=state();target=p.evaluate('roc3d.gps().fastTravelPoint()')
 if case=='mobile':p.locator('#gps-travel').tap()
 elif case=='controller':pad(3)
 else:p.locator('#gps-travel').click()
 wait('roc3d.travel()?.mapTrip',25000);wait('roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',240000)
 after=state();assert math.dist([after['player']['x'],after['player']['y']],target['point'])<=70.1,(after,target)
 assert before['story']['step']==after['story']['step'],(before,after)
 rec('travel',{'target':target,'before':{'player':before['player'],'story':before['story']},'after':{'player':after['player'],'story':after['story']}})
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  mobile=case=='mobile';p=b.new_page(viewport={'width':390,'height':844} if mobile else {'width':1472,'height':768},has_touch=mobile,is_mobile=mobile,device_scale_factor=1)
  p.on('pageerror',lambda e:report['errors'].append(str(e)))
  if case=='controller':p.add_init_script("window.qaPad={index:0,id:'QA DualSense',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.qaPad]});")
  if case=='active':
   seed={'v':1,'index':0,'step':3,'active':True,'vehicle':'sedan','vehicleToken':'act1:1:commute','voiceProgress':{'wake':4,'drive':0}}
   p.add_init_script("if(!sessionStorage.getItem('qaSeed')){localStorage.setItem('roc.story.act1.v1',JSON.stringify("+json.dumps(seed)+"));sessionStorage.setItem('qaSeed','1');}")
  ready(case=='active');openmap();p.locator('#gps-fit').click();wait('roc3d.gps().viewport.key')
  p.wait_for_timeout(800);rec('overview',state());shot('01-overview')
  if case in ('desktop','baseline'):
   choose('highfalls');p.wait_for_timeout(800);shot('02-high-falls-route');rec('matchedZoom',state())
   if case=='baseline':
    assert not report['errors'],report['errors'];rec('result','PASS');b.close();sys.exit(0)
   # Actual search, selected route and visible filters; no travel until explicit click.
   p.locator('#gps-search').fill('Crescent Compound');p.locator('#gps-results').get_by_role('button',name='The Crescent Compound',exact=True).click(timeout=90000)
   wait('roc3d.gps().name==="The Crescent Compound"&&roc3d.gps().canFastTravel()')
   shot('03-search-route')
   old=state();r=p.locator('#gps-canvas').bounding_box();p.mouse.move(r['x']+r['width']*.6,r['y']+r['height']*.5);p.mouse.down();p.mouse.move(r['x']+r['width']*.6+80,r['y']+r['height']*.5+35,steps=8);p.mouse.up()
   new=state();assert new['center']!=old['center'] and new['pin']==old['pin'],(old,new)
   p.locator('#gps-plus').click();assert state()['scale']>new['scale'];p.locator('#gps-fit').click();wait('roc3d.gps().viewport.key');p.wait_for_timeout(800)
   p.locator('#gps-filter-base').click();base=state();assert base['groups'] and all(v['kind']=='base' for m in base['groups'] for v in m['items'])
   p.locator('#gps-filter-transit').click();assert not state()['subway'] and not state()['rail']
   p.locator('#gps-subway-layer').click();p.locator('#gps-rail-layer').click();transit=state()
   assert transit['subway'] and transit['rail'] and any(v['kind']=='subway' for m in transit['groups'] for v in m['items']),transit
   assert transit['pin']==old['pin'] and transit['route']==old['route'],transit
   shot('04-transit-only')
   p.locator('#gps-subway-layer').click();p.locator('#gps-filter-all').click();p.locator('#gps-fit').click();p.wait_for_timeout(800)
   cluster=next((m for m in state()['groups'] if len(m['items'])>1),None);assert cluster,'No overview cluster rendered'
   scale=state()['scale'];box=p.locator('#gps-canvas').bounding_box();p.mouse.click(box['x']+cluster['x'],box['y']+cluster['y'])
   assert state()['scale']>scale and state()['pin']==old['pin'],'Group zoom never creates another waypoint'
   choose('highfalls');travel()
   ready();openmap();assert state()['rail'] and not state()['subway'];p.locator('#gps-rail-layer').click();assert not state()['rail']
  elif case=='mobile':
   box=p.locator('#gps-canvas').bounding_box();assert box['height']>230 and box['width']>300,box
   assert not p.locator('#gps-legend').evaluate('(e)=>e.open')
   orig=state();x=box['x']+box['width']/2;y=box['y']+box['height']/2;cdp=p.context.new_cdp_session(p)
   def touch(kind,dist):
    cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x-dist,'y':y,'id':1},{'x':x+dist,'y':y,'id':2}]})
   touch('touchStart',35);p.wait_for_timeout(200);touch('touchMove',60);p.wait_for_timeout(300);touch('touchMove',80);p.wait_for_timeout(300);touch('touchEnd',0)
   zoomed=state();assert zoomed['scale']>orig['scale']*1.25 and zoomed['pin']==orig['pin'],(orig,zoomed)
   p.locator('#gps-filter-base').tap();assert state()['filter']=='base'
   p.locator('#gps-filter-all').tap();choose('highfalls');shot('02-mobile-route');travel()
  elif case=='controller':
   pad(15);assert state()['filter']=='mission';pad(15);assert state()['filter']=='transit'
   pad(10);pad(11);assert state()['subway'] and state()['rail']
   pad(13);assert state()['scale']>=.10
   pad(12);assert state()['scale']<.10
   pad(13);p.evaluate('()=>qaPad.axes[0]=.8');p.wait_for_timeout(600);p.evaluate('()=>qaPad.axes[0]=0')
   pad(0);assert state()['pin'];pad(2);assert state()['pin'] is None
   pad(1);wait('!roc3d.gps().opened');openmap();choose('highfalls');shot('02-controller-route');travel()
  elif case=='active':
   assert p.locator('#gps-objective-title').inner_text()!='Free roam'
   p.locator('#gps-filter-mission').click();assert any(v['kind']=='mission' for m in state()['groups'] for v in m['items'])
   p.locator('#gps-objective').click();wait('roc3d.gps().route&&roc3d.gps().canFastTravel()')
   before=state();assert before['story']['step']==3;shot('02-active-objective-route');travel()
   assert state()['story']['step']==3
  assert not report['errors'],report['errors'];rec('result','PASS');b.close()
finally:server.shutdown()
