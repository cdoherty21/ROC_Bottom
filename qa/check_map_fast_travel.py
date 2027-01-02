"""Actual released map UI fast-travel test, desktop keyboard and mobile touch.
All tested travel uses the real waypoint UI, router and streamed landing.
Only market-side mission discovery uses a collision-checked QA positioning fixture.
"""
import os,sys,json,pathlib,threading,http.server,shutil,math
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/?quality=low'
report={'runs':[],'errors':[]}
def wait(p,expr,timeout=90000,arg=None):return p.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
def save(): (out/'report.json').write_text(json.dumps(report,indent=2))
def shot(p,name):
 p.evaluate('()=>{const r=roc3d;if(r?.renderer.__qaDraw)r.renderer.__qaDraw(r.scene,r.camera)}')
 p.screenshot(path=out/(name+'.png'),timeout=90000)
def show_map(p,mobile):
 if mobile:p.locator('#tc-top [aria-label=Map]').tap()
 else:p.keyboard.press('m')
 p.wait_for_selector('#gps-map:not([hidden])',timeout=90000)
def close_map(p):p.locator('#gps-close').click();p.wait_for_selector('#gps-map',state='hidden')
def select_destination(p,mobile,id):
 p.locator('#gps-destinations').select_option(id)
 wait(p,'roc3d.gps().route&&!roc3d.gps().routing&&roc3d.gps().canFastTravel()',90000)
 return p.evaluate('()=>{const g=roc3d.gps(),d=g.destinations.find(x=>x.id===g.destinationSelect.value);return {id:d.id,name:d.name,point:d.point,route:g.route.distance_m}}')
def snap(p):return p.evaluate("()=>{roc3d.writeSave();const s=JSON.parse(localStorage.getItem('roc.save.v1'));return {car:s.car,garage:s.garage??null,health:s.health,wallet:localStorage.getItem('roc.wallet.v1'),wardrobe:localStorage.getItem('roc.wardrobe.v1'),story:localStorage.getItem('roc.story.act1.v1'),side:localStorage.getItem('roc.side.missions.v1'),player:s.player}}")
try:
 with sync_playwright() as w:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
  browser=w.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  for mobile in (False,True):
   label='mobile' if mobile else 'desktop'
   ctx=browser.new_context(viewport={'width':390,'height':844} if mobile else {'width':1024,'height':720},device_scale_factor=1,is_mobile=mobile,has_touch=mobile)
   p=ctx.new_page();p.on('pageerror',lambda e:report['errors'].append(str(e)))
   p.goto(url+('&touch=1' if mobile else ''),wait_until='commit',timeout=120000)
   wait(p,'window.roc3d?.renderer',180000)
   p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
   p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
   wait(p,'roc3d.me.ready&&roc3d.ow()?.car.placed&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
   before=snap(p);show_map(p,mobile)
   assert p.locator('#gps-subway-layer').get_attribute('aria-pressed')=='false'
   assert p.locator('#gps-travel').is_visible() and p.locator('#gps-travel').is_disabled()
   assert 'Select a waypoint' in p.locator('#gps-travel-reason').inner_text()
   shot(p,label+'-no-waypoint')
   # Verify every named destination can be selected and routed from a
   # genuine player origin. Liberty Pole may already be reached at spawn;
   # test all routes from the actual Market start further north instead.
   if not mobile:
    p.locator('#gps-destinations').select_option('rsf')
    wait(p,'roc3d.gps().route&&roc3d.gps().canFastTravel()',90000)
    p.locator('#gps-subway-layer').click()
    assert p.locator('#gps-subway-layer').get_attribute('aria-pressed')=='true'
    shot(p,'desktop-transit-layer')
    p.locator('#gps-subway-layer').click()
    assert p.locator('#gps-subway-layer').get_attribute('aria-pressed')=='false'
    shot(p,'desktop-default-marker-layer')
    # Click the same visible map pin to clear then click the named diamond.
    pt=p.evaluate('()=>{const g=roc3d.gps(),c=g.canvas,r=c.getBoundingClientRect();return [r.left+c.clientWidth/2,r.top+c.clientHeight/2]}')
    p.mouse.click(*pt);assert p.locator('#gps-travel').is_disabled()
    p.mouse.click(*pt);wait(p,'roc3d.gps().route&&roc3d.gps().canFastTravel()',90000)
    assert p.evaluate('roc3d.gps().name')=='The Fridge Factory'
   click=select_destination(p,mobile,'highfalls' if not mobile else 'rsf')
   arrival=p.evaluate('roc3d.gps().fastTravelPoint()')
   assert p.locator('#gps-travel').is_enabled()
   shot(p,label+'-selected')
   if mobile:p.locator('#gps-travel').tap()
   else:p.locator('#gps-travel').click()
   wait(p,'!!roc3d.travel()',20000);p.wait_for_selector('#gps-map',state='hidden')
   wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',120000)
   after=snap(p)
   safe=p.evaluate("""()=>{const r=roc3d,m=r.me;return {x:m.x,y:m.y,z:m.z,ground:r.walkGround(m.x,m.y),collision:r.characterSolid(m.x,m.y,m.z,{includeOccupied:true}),inRegion:r.region().contains(m.x,m.y),water:r.water.waterAt(m.x,m.y),ready:m.ready}}""")
   assert safe['ready'] and safe['inRegion'] and not safe['collision'] and not safe['water'],safe
   assert math.hypot(safe['x']-arrival['point'][0],safe['y']-arrival['point'][1])<=70.1
   assert abs(safe['z']-safe['ground'])<.35,safe
   for k in ('car','garage','health','wallet','wardrobe','story','side'):assert after[k]==before[k],(label,k,before[k],after[k])
   shot(p,label+'-safe-arrival');show_map(p,mobile);assert p.locator('#gps-travel').is_disabled()
   if not mobile:
    verified=[]
    for id in ['crescent','mario','rsf','casino','pete','liberty','beach','lift','bay','greg']:
     verified.append(select_destination(p,mobile,id))
    report['namedRoutes']=verified
    # Search by fictional name, not private address.
    p.locator('#gps-search').fill('Crescent Compound')
    p.locator('#gps-results').get_by_role('button',name='The Crescent Compound',exact=True).click(timeout=90000)
    wait(p,'roc3d.gps().name==="The Crescent Compound"&&roc3d.gps().canFastTravel()',90000)
    shot(p,'desktop-search-favorite')
   p.locator('#gps-fit').click()
   outside=p.evaluate("""()=>{const g=roc3d.gps(),c=g.canvas,r=c.getBoundingClientRect();for(const [x,y] of [[8,8],[c.clientWidth-8,8],[8,c.clientHeight-8],[c.clientWidth-8,c.clientHeight-8]])if(!g.map.contains(...g.unproject(x,y)))return {x:r.left+x,y:r.top+y};return null;}""")
   if outside:
    if mobile:p.touchscreen.tap(outside['x'],outside['y'])
    else:p.mouse.click(outside['x'],outside['y'])
    assert p.locator('#gps-travel').is_disabled() and 'Outside' in p.locator('#gps-travel-reason').inner_text()
   close_map(p)
   if not mobile:
    # Return via the real map to the parked car's street; no car warp or save edit.
    show_map(p,False)
    select_destination(p,False,'liberty')
    p.locator('#gps-travel').click()
    wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',120000)
    returned=snap(p);assert returned['car']==before['car'],(before['car'],returned['car'])
    p.reload(wait_until='commit',timeout=120000);wait(p,'window.roc3d?.renderer',180000)
    p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
    p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
    wait(p,'roc3d.me.ready&&roc3d.ow()?.car.placed&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
    postreload=snap(p);assert postreload['car']==before['car'],(before['car'],postreload['car'])
    report['parkedCarReturnReload']={'returnCar':returned['car'],'reloadedCar':postreload['car'],'exact':True}
    shot(p,'desktop-parked-car-returned')
   # Actual active side-job selection through phone UI; QA positioning is not fast travel.
   if not mobile:
    p.evaluate("roc3d.respawnAt({x:605,y:1380.4,name:'Market QA'},['Market QA'])")
    wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',180000)
    p.evaluate("""()=>{const r=roc3d;for(let radius=0;radius<=3;radius+=.5)for(let i=0;i<16;i++){const x=605+Math.cos(i*Math.PI/8)*radius,y=1380.4+Math.sin(i*Math.PI/8)*radius,z=r.walkGround(x,y);if(r.ow().nav.walkable(x,y)&&Number.isFinite(z)&&!r.characterSolid(x,y,z)){Object.assign(r.me,{x,y,z,vx:0,vy:0,vz:0,speed:0,grounded:true});return}}throw Error('No safe QA position')}""")
    wait(p,"roc3d.ow().sideMissions.core.status('SM01')==='discovered'")
    p.keyboard.press('e');p.get_by_role('button',name='Accept',exact=True).click()
    wait(p,"roc3d.ow().sideMissions.core.state.active==='SM01'")
    if p.evaluate('roc3d.ow().story.phoneOpen'):p.keyboard.press('k')
    show_map(p,False)
    sideBefore=snap(p);arr=select_destination(p,False,'highfalls')
    assert p.locator('#gps-travel').is_enabled()
    p.locator('#gps-travel').click()
    wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"',240000)
    sideAfter=snap(p);assert sideAfter['side']==sideBefore['side'] and sideAfter['wallet']==sideBefore['wallet'],(sideBefore,sideAfter)
    shot(p,'desktop-active-side-preserved')
   report['runs'].append({'mode':label,'selected':click,'arrival':arrival,'safe':safe,'preserved':['car','garage','health','wallet','wardrobe','story','side'],'invalidRejected':bool(outside)})
   save();ctx.close()
  assert not report['errors'],report['errors'];report['result']='PASS';save();browser.close()
finally:save();server.shutdown()
