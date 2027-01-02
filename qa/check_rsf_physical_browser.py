"""Actual browser game: public mapped RSF door from outside, mission target in the
same world, normal E objective (not E entry), physical exit. No player position
setter inside, no campaign state setter. Uses existing real story harness."""
from pathlib import Path
source=Path(__file__).with_name('check_act_one_browser.py').read_text()
exec(source.split('\ntry:\n with sync_playwright() as pw:')[0])
try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
  browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':700});page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url+'&actReplay=1&start=0&story=1',wait_until='commit',timeout=120000);ready()
  mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active')
  wait('roc3d.me.ready&&!roc3d.travel()',180000)
  while not (info()['target'] or {}).get('physicalEntrance'):
   a=info();q=a['stage'];old=a['state'];close_phone()
   if indoor_active() and not a['target']:exit_room();a=info()
   print('stage',a['state']['step'],q['type'],flush=True)
   if q['type']=='drive':drive_target(a['target'])
   else:
    at_target();key('e')
    if q['type']=='vehicle':
     for attempt in range(5):
      try:wait('p=>roc3d.ow().story.story.state.step>p.step',4000,arg=old);break
      except Exception:at_target();key('e')
    advanced(old)
  t=info()['target'];travel(t['x'],t['y']);wait('roc3d.rsf().ready()&&!roc3d.travel()')
  wait('()=>{const e=document.getElementById("travel-fade");return !e||getComputedStyle(e).opacity<.01}')
  consts=page.evaluate('''async()=>{const m=await import('./rsf_physical_core.js');const [x,y]=m.toDepotWorld(9,-3.2);return {x,y,a:m.RSF.angle,floor:m.RSF.floor}}''')
  # Only a safe public exterior fixture; room and objective positions reached by keyboard.
  page.evaluate('''p=>{const r=roc3d,m=r.me,z=r.walkGround(p.x,p.y);if(r.characterSolid(p.x,p.y,z))throw Error('RSF exterior fixture blocked');Object.assign(m,{x:p.x,y:p.y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:p.a+Math.PI/2});r.cam.yaw=p.a;r.rig.touched(performance.now());}''',consts)
  def actual(name):
   page.wait_for_timeout(400)
   frame=page.evaluate('''()=>{const r=roc3d,v=r.renderer,old=v.getRenderTarget();v.setRenderTarget(null);v.__qaDraw(r.scene,r.camera);const png=v.domElement.toDataURL('image/png').split(',')[1];v.setRenderTarget(old);return png}''')
   (out/(name+'.png')).write_bytes(base64.b64decode(frame))
  actual('rsf-exterior')
  before=info()['state'];page.keyboard.down('w')
  try:wait('roc3d.ow().story.target()?.physical===true',25000)
  except Exception:
   record('blockedDoor',page.evaluate("""async()=>{const r=roc3d,m=r.me,{toDepotLocal}=await import('./rsf_physical_core.js');return {x:m.x,y:m.y,z:m.z,local:toDepotLocal(m.x,m.y),target:r.ow().story.target(),gate:r.rsf().ready(),yaw:r.cam.yaw,speed:m.speed,nearbyColliders:[...r.chunks.values()].flatMap(c=>c.colliders||[]).filter(b=>b.box&&m.x>=b.box[0]-2&&m.x<=b.box[2]+2&&m.y>=b.box[1]-2&&m.y<=b.box[3]+2).map(b=>({civic:b.civic,id:b.f?.id,box:b.box,base:b.base,top:b.top}))}}"""))
   actual('rsf-blocked-door');raise
  finally:page.keyboard.up('w')
  assert info()['state']==before and not indoor_active(),info()
  record('physicalEntry',loc());actual('rsf-inside')
  def walk(x,y):
   for _ in range(4):
    p=loc()
    if math.hypot(p['x']-x,p['y']-y)<.85:return
    yaw=math.atan2(-(x-p['x']),y-p['y']);page.evaluate('a=>{roc3d.cam.yaw=a;roc3d.rig.touched(performance.now())}',yaw)
    page.keyboard.down('w')
    try:wait('p=>Math.hypot(roc3d.me.x-p[0],roc3d.me.y-p[1])<.85',12000,arg=[x,y])
    except Exception:pass
    finally:page.keyboard.up('w')
   assert math.hypot(loc()['x']-x,loc()['y']-y)<1.1,loc()
  target=info()['target'];assert target['physical'] and abs(target['z']-consts['floor'])<.03
  walk(target['x'],target['y']);actual('rsf-objective')
  key('e');advanced(before);close_phone();record('objectiveAdvanced',info()['state'])
  # Return to the physical front opening, then walk out under own motion.
  approach=page.evaluate('''async()=>{const m=await import('./rsf_physical_core.js');return [m.toDepotWorld(9,1),m.toDepotWorld(9,-3)]}''')
  walk(*approach[0]);walk(*approach[1]);assert not indoor_active();actual('rsf-exit')
  record('physicalExit',loc());assert not errors,errors;record('result','PASS');browser.close()
except BaseException as e:record('failure',str(e));raise
finally:server.shutdown()
