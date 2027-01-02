"""Actual Rochester rail passenger/driver input ownership. Stage only a
safe loaded station approach; normal E/F/W, map and E-stop/exit control the trains."""
import json,math,os,shutil,socket,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-rail-travel-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/?quality=low&hold=1'
report={'cases':{},'errors':[]}
sample="""()=>{const r=roc3d,t=r.rail.ride.train,o=r.ow(),m=r.me;return {onTrain:!!m.onTrain,train:t&&{id:t.id,passenger:t.passenger,s:t.s,speed:t.speed},driver:r.rail.ride.driver,stopping:r.rail.ride.stopping,health:o.police.health,cash:o.police.cash,driving:o.driving,bailing:o.bailing,coasting:o.coasting,action:m.action?.kind||null,car:{x:o.car.x,y:o.car.y,health:o.car.health},camera:r.camera.position.toArray()};}"""
def wait(p,expr,timeout=150000,arg=None):p.wait_for_function(expr,timeout=timeout,arg=arg,polling=100)
def shot(p,name):
 p.evaluate('()=>roc3d.renderer.__qaDraw(roc3d.scene,roc3d.camera)');p.screenshot(path=str(out/(name+'.png')),timeout=60000)
def near(p,point):
 p.evaluate("([x,y])=>roc3d.respawnAt({x,y,name:'Rail QA station approach'},['Station approach'],null,{strict:true,spot:{x,y,heading:0}})",point)
 wait(p,'roc3d.me.ready&&!roc3d.travel()',240000)
 q=p.evaluate("""([X,Y])=>{const r=roc3d,m=r.me;
 for(let d=3;d<28;d+=2)for(let i=0;i<24;i++){const a=i*Math.PI/12,x=X+d*Math.cos(a),y=Y+d*Math.sin(a),z=r.walkGround(x,y);
 if(!r.chunks.get(r.stream().id(x,y))?.group||r.water.waterAt(x,y)||r.characterSolid(x,y,z)||!r.rail.ride.offer({x,y,z}))continue;
 Object.assign(m,{x,y,z,drawZ:z,heading:a,vx:0,vy:0,vz:0,speed:0,grounded:true,action:null});r.rig.pivot=null;r.keys.clear();return {x,y,z};}throw Error('No safe loaded station approach');}""",point)
 wait(p,'!document.getElementById("rail-ride").hidden');return q
def guard(p,name):
 before=p.evaluate(sample);p.keyboard.press('m');wait(p,'roc3d.gps().opened')
 p.locator('#gps-destinations').select_option('highfalls')
 wait(p,'roc3d.gps().travelEligibility().includes("train")')
 assert not p.evaluate('roc3d.gps().canFastTravel()')
 assert not p.evaluate('roc3d.gps().fastTravel()')
 assert p.locator('#gps-travel').is_disabled();shot(p,name+'-map-blocked')
 assert not p.evaluate('!!roc3d.travel()')
 p.keyboard.press('m');wait(p,'!roc3d.gps().opened&&!document.getElementById("rail-ride").hidden')
 after=p.evaluate(sample)
 assert after['onTrain'] and after['train']['id']==before['train']['id'] and after['driver']==before['driver'] and after['health']==before['health'] and after['cash']==before['cash'],(before,after)
 return {'before':before,'after':after,'reason':'Stop and leave the train first.'}
def train_case(p,name,point,key,want_driver,passenger):
 start=near(p,point);before=p.evaluate(sample);p.keyboard.press(key)
 wait(p,'roc3d.me.onTrain&&!!roc3d.rail.ride.train')
 boarded=p.evaluate(sample);assert boarded['driver']==want_driver and boarded['train']['passenger']==passenger and not boarded['driving'],boarded
 if want_driver:p.keyboard.down('w')
 try:wait(p,'roc3d.rail.ride.train.speed>1.6',120000)
 finally:
  if want_driver:p.keyboard.up('w')
 moving=p.evaluate(sample);shot(p,name+'-moving')
 protected=guard(p,name)
 p.keyboard.press('e');wait(p,'roc3d.rail.ride.stopping||roc3d.rail.ride.train.speed===0')
 stopped=p.evaluate(sample);assert stopped['onTrain'] and not stopped['bailing'] and not stopped['coasting'] and stopped['action'] is None and stopped['health']==before['health'],stopped
 wait(p,'roc3d.rail.ride.train.speed===0')
 p.keyboard.press('e');wait(p,'!roc3d.me.onTrain',90000)
 end=p.evaluate(sample);assert not end['onTrain'] and end['train'] is None and not end['driving'] and not end['bailing'] and end['health']==before['health'] and end['car']==before['car'],end
 result={'approach':start,'moving':moving,'guard':protected,'stopped':stopped,'end':end};print(name,json.dumps(result),flush=True);return result
try:
 with sync_playwright() as q:
  b=q.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1080,'height':720});p.on('pageerror',lambda e:report['errors'].append(str(e)))
  try:
   p.goto(url,wait_until='commit');wait(p,'window.roc3d?.renderer')
   p.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw=r.renderer.render.bind(r.renderer);r.renderer.render=()=>{}}')
   p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click();wait(p,'roc3d.me.ready&&!roc3d.shell().opaqueMenu&&roc3d.ow()?.car.placed',240000)
   report['cases']['passenger']=train_case(p,'passenger',[-972.344,1116.31],'e',False,True)
   report['cases']['engineer']=train_case(p,'engineer',[-972.344,1116.31],'f',True,True)
   report['cases']['freight']=train_case(p,'freight',[12379.289,-5873.125],'e',True,False)
   assert not report['errors'],report['errors'];report['status']='PASS'
  except BaseException as e:
   report['failure']=str(e)
   try:report['last']=p.evaluate(sample);shot(p,'failure')
   except:pass
   raise
  finally:(out/'result.json').write_text(json.dumps(report,indent=2));b.close()
finally:server.terminate()
