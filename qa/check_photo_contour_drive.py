"""Actual regional native game E-entry/occupied release, W drive, E exit.
Only place known traffic and player at source-supported loaded road fixture.
No collision or driver movement implementation overridden."""
import json,os,shutil,socket,subprocess,sys,time,math
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-photo-contour-drive-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':720});page.set_default_timeout(90000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  page.wait_for_function("roc3d.anim()?.rig?.nativeAnatomy===true",timeout=180000)
  fixture=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,v=(await fetch('release.json').then(x=>x.json())).version,{along,LANE}=await import('./gameplay.js?v='+v),{lanePoint,trafficLaneOffsets}=await import('./traffic_motion.js?v='+v),{fleetVariant,bodyFor}=await import('./car_core.js?v='+v);
    const id=Array.from({length:500},(_,i)=>900+i).find(i=>bodyFor('sedan',fleetVariant('sedan',i))==='sedanM');if(!id)throw Error('source sedan unavailable');
    Object.assign(c,{x:m.x+80,y:m.y+80});o.traffic.cars=[];o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;
    for(const e of o.graph().edges.filter(e=>e.len>38))for(let s=10;s<e.len-23;s+=3){
      const q=lanePoint(e,s,trafficLaneOffsets(e,LANE)[0],along),x=q.x,y=q.y,h=q.heading,z=r.vehicleGroundAt(x,y);
      if(Math.hypot(x-m.x,y-m.y)>55||!r.chunks.get('256:'+Math.floor(x/256)+':'+Math.floor(y/256))?.group||r.water.waterAt(x,y))continue;
      const pos=(side,f=0)=>[x-Math.sin(h)*side+Math.cos(h)*f,y+Math.cos(h)*side+Math.sin(h)*f],clear=(side,f=0)=>{const [a,b]=pos(side,f),g=r.walkGround(a,b,z+.6);return Number.isFinite(g)&&Math.abs(g-z)<.45&&!r.characterSolid(a,b,g,{includeOccupied:true});};
      if(!clear(1.6,-.5)||!clear(2.3,-.5)||!(clear(2.1,-2.1)||clear(2.1,1.1))||!clear(1.5,.4)||!clear(0,14))continue;
      const [a,b]=pos(2.3,-.5),g=r.walkGround(a,b,z+.6);
      Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=m.heading-Math.PI/2;r.cam.pitch=.27;r.rig.pivot=null;r.rig.mode='near';
      r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
      o.traffic.cars=[{id:'car'+id,kind:'sedan',e,s,x,y,z,heading:h,speed:0,shaken:99,pace:1,wait:0,color:1,fuelLitres:40}];
      return {x,y,z,h,id,variant:fleetVariant('sedan',id)};}
    throw Error('No safe road fixture');}""")
  print('Actual fixture',fixture,flush=True)
  page.evaluate("""()=>{window.qaDoor=null;const read=()=>{const r=roc3d,o=r.ow();if(o.carAction?.door>.45&&o.carAction?.door<.95&&!qaDoor){let model;const v=r.camera.position.clone();r.scene.traverse(g=>{if(g.userData?.body==='sedanM'&&g.userData?.wheels){g.getWorldPosition(v);if(Math.hypot(v.x-o.car.x,-v.z-o.car.y)<1)model=g;}});const hinge=model?.getObjectByName('driver-door-hinge');if(hinge){r.renderer.render(r.scene,r.camera);qaDoor={angle:hinge.rotation.y,door:o.carAction.door,dims:model.userData.dims,wheels:model.userData.wheels.map(w=>w.position.toArray()),png:r.renderer.domElement.toDataURL('image/png')};}}if(!qaDoor)requestAnimationFrame(read)};requestAnimationFrame(read);}""")
  page.keyboard.press('e')
  page.wait_for_function("roc3d.ow().driving&&!roc3d.ow().carAction&&!roc3d.ow().occupiedEntry.seated",timeout=120000)
  page.wait_for_function("qaDoor",timeout=60000)
  door=page.evaluate("qaDoor");assert abs(door['angle'])>.4
  import base64
  (out/'native-door.png').write_bytes(base64.b64decode(door.pop('png').split(',')[1]))
  assert door['dims']['len']==4.89 and door['dims']['wheelR']==.343,door
  assert page.evaluate("roc3d.ow().traffic.peds.some(p=>p.fromVehicle)")
  start=page.evaluate("()=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y,health:roc3d.ow().car.health})")
  page.keyboard.down('w')
  # Actual game drives until a meaningful distance, independent of renderer fps.
  try:page.wait_for_function("a=>Math.hypot(roc3d.ow().car.x-a.x,roc3d.ow().car.y-a.y)>3",arg=start,timeout=90000)
  finally:page.keyboard.up('w')
  page.keyboard.down('Space')
  try:page.wait_for_function('Math.abs(roc3d.ow().carLinearSpeed)<.35 && Math.abs(roc3d.ow().car.speed)<.35',timeout=90000)
  finally:page.keyboard.up('Space')
  end=page.evaluate("()=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y,health:roc3d.ow().car.health})")
  assert math.hypot(end['x']-start['x'],end['y']-start['y'])>3
  page.screenshot(path=str(out/'native-drive.png'))
  page.keyboard.press('e');page.wait_for_function("!roc3d.ow().driving&&!roc3d.ow().carAction",timeout=90000)
  assert page.evaluate("!roc3d.characterSolid(roc3d.me.x,roc3d.me.y,roc3d.me.z,{includeOccupied:true})")
  assert not errors,errors
  (out/'metrics.json').write_text(json.dumps({'fixture':fixture,'door':door,'start':start,'end':end,'pageErrors':errors},indent=2))
  print('Actual native occupied driver transfer, source hinge and wheel centers, W drive and E exit PASS',flush=True)
  browser.close()
finally:server.terminate()
