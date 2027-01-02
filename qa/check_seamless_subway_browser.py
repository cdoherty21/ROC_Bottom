"""Actual game: walk into a fictional street pavilion and ride the heritage line.
Only initial exterior fixture placement is direct. All ingress, stairs,
boarding, ride, alighting and exit thereafter use normal keyboard movement."""
from pathlib import Path
import json,shutil,socket,subprocess,sys,math
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-seamless-subway');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def state(page):
    r=page.evaluate('''()=>({...roc3d.subway().sample(),world:{x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z},travel:!!roc3d.travel(),fade:document.querySelector('#travel-fade').style.opacity})''');print(r,flush=True);return r
def move(page,key,condition,timeout=150000):
    page.keyboard.down(key)
    try:page.wait_for_function(condition,timeout=timeout)
    finally:page.keyboard.up(key)
    return state(page)
def shot(page,name):page.screenshot(path=str(out/(name+'.png')),timeout=60000)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=b.new_page(viewport={'width':1060,'height':660});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded')
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function('roc3d?.me?.ready&&!roc3d.shell().opaqueMenu',timeout=240000)
  # Exterior fixture starts within the service zone. Only after a collision-
  # validated portal is built do we stand at its actual street threshold.
  page.evaluate("""()=>{const r=roc3d,m=r.me;Object.assign(m,{x:-1000,y:200,z:r.walkGround(-1000,200),vx:0,vy:0,vz:0,speed:0,drawZ:null,grounded:true});r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});}""")
  page.wait_for_function('roc3d.subway().sample().portal?.index===9',timeout=240000)
  start=page.evaluate("""()=>{const r=roc3d,a=r.subway().sample().portal,m=r.me,x=a.x-Math.cos(a.heading)*.82,y=a.y-Math.sin(a.heading)*.82;Object.assign(m,{x,y,z:r.walkGround(x,y),heading:a.heading,vx:0,vy:0,vz:0,speed:0,drawZ:null,grounded:true});r.cam.yaw=a.heading-Math.PI/2;r.rig.pivot=null;return a;}""")
  page.wait_for_timeout(250);shot(page,'01-actual-surface-pavilion')
  page.evaluate("""()=>{window.qaLoading=[];window.qaObserve=setInterval(()=>{if(roc3d.travel()||document.querySelector('#travel-fade').style.opacity==='1')qaLoading.push(Date.now())},30)}""")
  entry=move(page,'w','roc3d.subway().active');assert entry['active'] and entry['z']>31,entry;shot(page,'02-top-landing')
  stairs=move(page,'w','roc3d.subway().sample().z<23.55');assert entry['height']-stairs['height']>3,stairs;shot(page,'03-bottom-of-stairs')
  platform=move(page,'w','roc3d.subway().sample().z<6.65');assert 6.02<platform['z']<6.89,platform;shot(page,'04-open-door')
  board=move(page,'a','roc3d.subway().sample().phase!=="platform"');assert board['x']<.73,board
  page.wait_for_function('roc3d.subway().sample().phase==="arrived"',timeout=120000);ride=state(page);assert ride['station']==10,ride;shot(page,'05-train-arrived')
  off=move(page,'d','roc3d.subway().sample().phase==="platform"');assert off['x']>1.86,off
  # Position across the platform using ordinary sidestep, then walk the
  # stairs in reverse out through the matching threshold without a fade.
  across=move(page,'d','roc3d.subway().sample().x>4.55');assert 3.84<across['x']<5.66,across
  top=move(page,'s','roc3d.subway().sample().z>30.2');assert top['height']>4.0,top;shot(page,'06-arrival-stairs')
  exit=move(page,'s','!roc3d.subway().active',timeout=240000);assert not exit['active'] and not exit['travel'],exit
  assert math.hypot(exit['world']['x']+200,exit['world']['y']+600)<125,exit
  page.wait_for_timeout(500);shot(page,'07-actual-arrival-street')
  # Continue walking out in the actual city under the restored chase camera.
  page.keyboard.down('w')
  try:page.wait_for_function('p=>Math.hypot(roc3d.me.x-p.x,roc3d.me.y-p.y)>1.35',arg=exit['world'],timeout=120000)
  finally:page.keyboard.up('w')
  page.wait_for_timeout(400);outside=state(page);shot(page,'08-continued-street-walk')
  assert not outside['active'] and not outside['travel'] and math.hypot(outside['world']['x']-exit['world']['x'],outside['world']['y']-exit['world']['y'])>1.35,outside
  camera=page.evaluate("""()=>{const r=roc3d,c=r.camera.position;return {position:[c.x,c.y,-c.z],blocked:r.colliderHit(c.x,-c.z,c.y,.08),boom:r.rig.boom}}""")
  assert not camera['blocked'],camera
  assert page.evaluate('qaLoading.length')==0,'loading overlay or teleport pipeline triggered'
  page.evaluate('clearInterval(qaObserve)')
  assert page.evaluate('roc3d.writeSave()'), 'street save did not resume'
  assert not errors,errors
  (out/'review.json').write_text(json.dumps(dict(start=start,entry=entry,stairs=stairs,platform=platform,board=board,ride=ride,off=off,top=top,exit=exit,outside=outside,camera=camera),indent=2));b.close()
finally:server.terminate()
