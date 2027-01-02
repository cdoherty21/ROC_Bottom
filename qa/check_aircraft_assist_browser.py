"""Actual regional ROC Bottom aircraft controls. Trusted E/W/S/A/D/Space,
standard gamepad reports, and touch-mode visible buttons. No user save writes."""
import json, math, os, shutil, socket, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-aircraft-assist-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/'
sample="""async()=>{const r=roc3d,f=r.flight,a=f.craft?.a;if(!a)throw Error('Aircraft absent');const release=await fetch('release.json').then(v=>v.json()),F=await import('./flight_core.js?v='+release.version),h=F.angles(a.q).heading;
 return {type:a.type,x:a.x,y:a.y,z:a.z,t:a.t,h,bank:F.angles(a.q).bank,pitch:F.angles(a.q).pitch,vz:a.v[2],speed:F.signedGroundSpeed(a),air:a.airspeed,ground:a.onGround,pushback:a.pushback,brake:a.brake,health:a.health,throttle:a.throttle,blocked:a.pushbackBlocked,gear:a.gear,surface:f.airport.A.surface(a.x,a.y),wheelTravel:F.wheelTravel(a,f.ground),agl:a.z-f.craft.T.h-f.ground(a.x,a.y)};}"""
def snap(page):
    s=page.evaluate(sample);print('state',s,flush=True);return s
def waitsim(page,seconds):
    t=page.evaluate('roc3d.flight.craft.a.t')+seconds
    page.wait_for_function('(t)=>roc3d.flight.craft?.a?.t>=t',arg=t,timeout=150000)
def keys(page,key,seconds):
    for k in key:page.keyboard.down(k)
    try:
        waitsim(page,seconds)
        return snap(page) # sample held control before releasing it
    finally:
        for k in reversed(key):page.keyboard.up(k)
def signed_delta(a,b):
    return (b['x']-a['x'])*math.cos(a['h'])+(b['y']-a['y'])*math.sin(a['h'])
def heading_delta(a,b):return abs(math.atan2(math.sin(b['h']-a['h']),math.cos(b['h']-a['h'])))
def enter(page,touch=False):
    page.goto(url+'?quality=low&fresh=1'+('&touch=1' if touch else ''),wait_until='domcontentloaded',timeout=120000)
    page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
    try:
        page.wait_for_function('window.roc3d?.flight?.airport&&roc3d.me.ready&&!roc3d.shell().opaqueMenu',timeout=240000)
    except Exception:
        print('STARTUP DIAGNOSTIC',page.evaluate("""()=>({ready:window.roc3d?.me?.ready,hasAirport:!!window.roc3d?.flight?.airport,opaque:window.roc3d?.shell()?.opaqueMenu,playing:window.roc3d?.shell()?.playing,menu:document.querySelector('#gs-start')?.className,text:document.body.innerText.slice(0,500)})"""),flush=True)
        page.screenshot(path=str(out/'startup-timeout.png'))
        raise
    page.keyboard.press('Escape');page.locator('[data-go="airport"]').click()
    page.wait_for_function('roc3d.me.ready&&!roc3d.travel()&&roc3d.flight.airport.built&&Math.hypot(roc3d.me.x+5609,roc3d.me.y+3818)<30',timeout=240000)
    page.evaluate("""()=>{const r=roc3d;r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
      const m=r.me,f=r.flight,p=f.airport.parked.filter(p=>!p.gone).sort((p,q)=>Math.hypot(p.x-m.x,p.y-m.y)-Math.hypot(q.x-m.x,q.y-m.y))[0];
      r.cam.yaw=Math.atan2(p.y-m.y,p.x-m.x)-Math.PI/2;r.rig.pivot=null;return {x:m.x,y:m.y,plane:p.type};}""")
    # Normal walking from the airport arrival point, no teleport or debug board.
    if not page.evaluate('!!roc3d.flight.airport.nearest(roc3d.me.x,roc3d.me.y)'):
        page.keyboard.down('w')
        try:page.wait_for_function('roc3d.flight.airport.nearest(roc3d.me.x,roc3d.me.y)',timeout=90000)
        finally:page.keyboard.up('w')
    if touch:page.locator('#fl-prompt').click()
    else:page.keyboard.press('e')
    page.wait_for_function('roc3d.flight.flying&&roc3d.flight.craft.a.onGround',timeout=90000)
    waitsim(page,1.5);return snap(page)
def runway_fixture(page):
    # Isolated mapped runway for repeatable tests; the first boarding above used the real entry.
    r=page.evaluate("""()=>{const f=roc3d.flight,A=f.airport.A;f.abort();const d=A.direction('10');const x=d.p[0]+d.dir[0]*80,y=d.p[1]+d.dir[1]*80;
      for(const p of f.airport.traffic.planes)f.airport.traffic.remove(p);
      f.spawn('skylark',x,y,d.heading,{flaps:.45});return {x,y,h:d.heading,surface:A.surface(x,y)};}""")
    assert r['surface']=='runway',r;waitsim(page,1);return snap(page)
def touch_hold(page,action,time_s):
    p=page.locator('[data-flight-action="'+action+'"]').bounding_box()
    page.mouse.move(p['x']+p['width']/2,p['y']+p['height']/2);page.mouse.down()
    try:
        waitsim(page,time_s)
        return snap(page) # sample while the touch action is still held
    finally:page.mouse.up()
report={}
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   page=browser.new_page(viewport={'width':1080,'height':700});errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)));page.on('console',lambda m:print('FLIGHT CONSOLE',m.text,flush=True) if 'Flying unavailable' in m.text else None)
   start=enter(page);back=keys(page,['s'],3.2);page.screenshot(path=str(out/'ramp-pushback.png'))
   assert signed_delta(start,back)<-2 and back['pushback'] and back['ground'] and back['health']==100,(start,back)
   stopped=keys(page,['Space'],2.2);assert abs(stopped['speed'])<.35 and not stopped['pushback'],stopped
   forward=keys(page,['w'],2.8);assert signed_delta(stopped,forward)>1.5 and forward['ground'] and forward['health']==100,forward
   turn=keys(page,['w','d'],2.0);assert heading_delta(forward,turn)>.12 and turn['ground'],turn
   page.screenshot(path=str(out/'taxi-turn.png'))
   report['ramp']=[start,back,stopped,forward,turn]
   # A6 was the overlooked large-jet case: authored gate placement with real
   # streamed airport geometry and the same keyboard controls as normal boarding.
   report['terminal']=[]
   for type in ['regional175','narrow320','narrow738']:
    pose=page.evaluate("""async(type)=>{const f=roc3d.flight;f.abort();const release=await fetch('release.json').then(v=>v.json());const F=await import('./flight_core.js?v='+release.version);
      for(const p of f.airport.traffic.planes)f.airport.traffic.remove(p);
      if(f.airport.traffic.planes.some(p=>!p.gone))throw Error('Removed aircraft remain collidable');
      const stand=f.airport.A.stands.find(s=>s.id==='A6');const q=f.airport.traffic.parkPose(stand,F.TYPES[type]);f.spawn(type,q.x,q.y,q.h);return q; }""",type)
    page.wait_for_function("()=>{const r=roc3d,a=r.flight.craft?.a;return a&&r.chunks.get(r.stream().id(a.x,a.y))?.group}",timeout=240000)
    waitsim(page,1.5);before=snap(page)
    assert math.hypot(before['x']-pose['x'],before['y']-pose['y'])<.5 and before['health']==100,(type,pose,before)
    reverse=keys(page,['s'],4)
    assert reverse['pushback'] and not reverse['blocked'] and signed_delta(before,reverse)<-3 and reverse['health']==100 and reverse['ground'],(type,before,reverse)
    page.screenshot(path=str(out/('gate-A6-'+type+'.png')))
    report['terminal'].append([before,reverse])
   # Same actual aircraft input path, isolated runway fixture.
   before=runway_fixture(page)
   page.evaluate("""()=>{window.qaPad={connected:true,id:'QA DualSense',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[qaPad,null,null,null]});window.qaBtn=(i,v)=>Object.assign(qaPad.buttons[i],{value:v,pressed:v>.5});}""")
   page.evaluate('qaBtn(6,1)');waitsim(page,3);reverse=snap(page);page.evaluate('qaBtn(6,0)')
   assert reverse['pushback'] and signed_delta(before,reverse)<-2,reverse
   page.evaluate('qaBtn(0,1)');waitsim(page,2);pad_stop=snap(page);page.evaluate('qaBtn(0,0)');assert abs(pad_stop['speed'])<.35,pad_stop
   page.evaluate('qaBtn(7,.75);qaPad.axes[0]=.4');waitsim(page,3);pad_turn=snap(page);page.evaluate('qaBtn(7,0);qaPad.axes[0]=0');assert pad_turn['speed']>1 and heading_delta(pad_stop,pad_turn)>.07,pad_turn
   report['controller']=[before,reverse,pad_stop,pad_turn]
   # Takeoff with the standard keyboard only. Simulated ordinary aircraft use.
   before=runway_fixture(page);page.keyboard.down('w')
   try:
      page.wait_for_function('roc3d.flight.craft?.a.airspeed>roc3d.flight.craft.T.vr',timeout=180000)
      page.keyboard.down('ArrowDown')
      try:page.wait_for_function('roc3d.flight.craft?.a&&!roc3d.flight.craft.a.onGround&&roc3d.flight.craft.a.z-roc3d.flight.ground(roc3d.flight.craft.a.x,roc3d.flight.craft.a.y)>4',timeout=120000)
      finally:page.keyboard.up('ArrowDown')
   finally:page.keyboard.up('w')
   up=snap(page);page.screenshot(path=str(out/'takeoff.png'))
   airborne=keys(page,['s'],1);assert not airborne['pushback'] and not airborne['ground'],airborne
   report['takeoff']=[before,up,airborne]
   # Independent repeatable airborne fixture over the actual rendered airport.
   # Only fixture initialization uses spawn; all subsequent motion is the player's inputs.
   page.evaluate("""async()=>{const f=roc3d.flight;f.abort();const v=(await fetch('release.json').then(q=>q.json())).version,F=await import('./flight_core.js?v='+v),d=f.airport.A.direction('10');const x=d.p[0]+d.dir[0]*120,y=d.p[1]+d.dir[1]*120;
     for(const p of f.airport.traffic.planes)f.airport.traffic.remove(p);f.spawn('skylark',x,y,d.heading,{z:f.ground(x,y)+600,speed:F.TYPES.skylark.vs*1.7,throttle:.62,gear:0});}""")
   waitsim(page,1);level=snap(page);banked=keys(page,['d'],3.8);waitsim(page,5);settled=snap(page)
   assert .32<abs(banked['bank'])<.72 and abs(settled['bank'])<.15 and heading_delta(level,settled)>.15,(level,banked,settled)
   assert abs(settled['z']-level['z'])<35 and settled['health']==100 and not settled['ground'],settled
   page.screenshot(path=str(out/'leveled-flight.png'))
   page.evaluate("""async()=>{const f=roc3d.flight;f.abort();const v=(await fetch('release.json').then(q=>q.json())).version,F=await import('./flight_core.js?v='+v),d=f.airport.A.direction('10');const x=d.p[0]+d.dir[0]*80,y=d.p[1]+d.dir[1]*80,T=F.TYPES.skylark;
     for(const p of f.airport.traffic.planes)f.airport.traffic.remove(p);f.spawn('skylark',x,y,d.heading,{z:f.ground(x,y)+T.h+18,speed:T.vapp*1.1,throttle:.24,flaps:1,gear:1});f.craft.a.v[2]=-2;}""")
   approach=snap(page);page.keyboard.down('ArrowUp')
   try:
     page.wait_for_function('roc3d.flight.craft?.a?.onGround&&roc3d.flight.craft.a.wheels[1]+roc3d.flight.craft.a.wheels[2]>0',timeout=180000)
   finally:page.keyboard.up('ArrowUp')
   landed=snap(page);assert landed['health']==100 and landed['ground'] and abs(landed['bank'])<.25,landed
   page.screenshot(path=str(out/'assisted-landing.png'));stopped=keys(page,['Space'],8);assert stopped['health']==100 and stopped['ground'] and abs(stopped['speed'])<3,stopped
   parked=keys(page,['Space'],2)
   assert parked['health']==100 and parked['ground'] and parked['surface']=='runway' and abs(parked['speed'])<.35 and not parked['pushback'],parked
   assert max(parked['wheelTravel'])<.45 and max(parked['wheelTravel'])>.01,parked
   page.screenshot(path=str(out/'assisted-stopped.png'))
   report['flight_assist']=[level,banked,settled,approach,landed,stopped,parked]
   report['errors']=errors;assert not errors,errors
   page.close()
   # Touch layout, real visible button pointer events. Ground joystick used by
   # mobile also maps W/S to the same groundPower policy.
   page=browser.new_page(viewport={'width':1024,'height':650},has_touch=True,is_mobile=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   start=enter(page,True);reverse=touch_hold(page,'down',3);assert reverse['pushback'] and signed_delta(start,reverse)<-2,reverse
   page.screenshot(path=str(out/'mobile-pushback.png'))
   stopped=touch_hold(page,'brake',2);assert abs(stopped['speed'])<.35 and not stopped['pushback'],stopped
   forward=touch_hold(page,'up',3);assert signed_delta(stopped,forward)>1.5 and forward['ground'],forward
   assert page.locator('[data-flight-action="rotate"]').is_visible() and page.locator('[data-flight-action="descend"]').is_visible()
   report['touch']=[start,reverse,stopped,forward];report['touch_errors']=errors;assert not errors,errors
  finally:
   (out/'result.json').write_text(json.dumps(report,indent=2));browser.close()
finally:server.terminate()
