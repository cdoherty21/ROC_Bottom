"""Representative Act I estate walk-in, move and walk-out without E at door.
Real story progression and player keyboard; fixture only placed outside."""
from pathlib import Path
source=Path(__file__).with_name('check_act_one_browser.py').read_text()
exec(source.split('\ntry:\n with sync_playwright() as pw:')[0])
try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
  browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':700});page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url+'&actReplay=3&start=0&story=1',wait_until='commit',timeout=120000);ready()
  mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active')
  wait('roc3d.me.ready&&!roc3d.travel()',180000)
  while info()['stage']['type']!='work':
   a=info();q=a['stage'];old=a['state'];close_phone()
   print('stage',old['step'],q['type'],flush=True)
   if q['type']=='drive':drive_target(a['target'])
   else:
    for attempt in range(5):
     at_target();key('e')
     try:
      wait('p=>{const l=roc3d.ow().story,s=l.story.state;return s.step>p.step||l.cinematic.active}',8000,arg=old)
      break
     except Exception:
      record('entryRetry',{'step':old['step'],'attempt':attempt,'player':loc(),'target':info()['target']})
      close_phone()
    else:raise AssertionError('Could not advance pre-door objective by normal interaction')
    advanced(old)
  t=info()['target'];assert t.get('interiorEntrance')=='estate',t
  travel(t['x'],t['y']);wait('()=>Number.isFinite(roc3d.ow().story.target().z)')
  before=info()['state'];t=info()['target']
  fixture=page.evaluate('''t=>{const r=roc3d,m=r.me;for(let i=0;i<24;i++){const a=Math.PI*2*i/24,dx=Math.cos(a),dy=Math.sin(a),x=t.x-dx*2.6,y=t.y-dy*2.6,z=r.walkGround(x,y);let clear=true;for(let q=.8;q<=2.6;q+=.2){const px=t.x-dx*q,py=t.y-dy*q,pz=r.walkGround(px,py);if(r.characterSolid(px,py,pz)||Math.abs(pz-z)>.35){clear=false;break;}}if(!clear)continue;const yaw=Math.atan2(-dx,dy);Object.assign(m,{x,y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:yaw+Math.PI/2});r.cam.yaw=yaw;r.rig.touched(performance.now());return{x,y,z,yaw};}throw Error('No collision-safe exterior approach');}''',t)
  shot('estate-exterior-approach')
  page.keyboard.down('w')
  try:wait('roc3d.storyInterior().active',20000)
  finally:page.keyboard.up('w')
  assert info()['state']==before
  assert page.evaluate('document.getElementById("roc-story-interior-transition").hidden')
  record('entry',page.evaluate('roc3d.storyInterior().stats()'));shot('estate-door-entry')
  page.keyboard.down('w');page.wait_for_timeout(1400);page.keyboard.up('w')
  record('inside',room_position());assert room_position()['z']>2
  shot('estate-walk-inside');page.keyboard.down('s')
  try:wait('!roc3d.storyInterior().active',20000)
  finally:page.keyboard.up('s')
  assert info()['state']==before
  assert page.evaluate('document.getElementById("roc-story-interior-transition").hidden')
  shot('estate-exit');record('exit',loc());assert not errors,errors;record('result','PASS');browser.close()
except BaseException as e:record('failure',str(e));raise
finally:server.shutdown()
