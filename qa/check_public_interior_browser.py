"""Actual same-world Riverside threshold and original Sibley entry. Only exterior
fixture position is set before keyboard movement; never set indoor player coordinates."""
import json, math, os, pathlib, shutil, sys, threading, http.server, base64
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);out.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/?quality=low'
report={};errors=[]
def save(k,v):report[k]=v;(out/'report.json').write_text(json.dumps(report,indent=2));print(k,v,flush=True)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':700});page.on('pageerror',lambda e:errors.append(str(e)))
  def wait(s,arg=None,timeout=180000):return page.wait_for_function(s,arg=arg,timeout=timeout,polling=100)
  def ready():
   page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
   wait('window.roc3d?.renderer')
   page.evaluate('()=>{const r=roc3d.renderer;if(!r.__qaDraw){r.__qaDraw=r.render.bind(r);r.render=()=>{}}}')
   wait('roc3d.me.ready&&!roc3d.travel()&&document.getElementById("gs-loading").classList.contains("gs-hide")')
   page.evaluate('()=>{const r=roc3d;r.clock().hour=13;r.clock().running=false;r.weather().set({...r.shell().settings,time:"day",weather:"sun",season:"fall",clock:"frozen"});r.weather().setSky({a:"day",b:"day",t:0});}')
  page.goto(url,wait_until='domcontentloaded',timeout=120000);ready()
  def shot(name):
   wait('()=>{const e=document.getElementById("travel-fade");return !e||getComputedStyle(e).opacity<.01}',timeout=12000)
   page.wait_for_timeout(500)
   frame=page.evaluate('''()=>{const r=roc3d,v=r.renderer,old=v.getRenderTarget();v.setRenderTarget(null);
     v.__qaDraw(r.scene,r.camera);const png=v.domElement.toDataURL('image/png').split(',')[1];
     const c=document.createElement('canvas');c.width=64;c.height=48;const ctx=c.getContext('2d');ctx.drawImage(v.domElement,0,0,64,48);const p=ctx.getImageData(0,0,64,48).data;let lit=0;
     for(let k=0;k<p.length;k+=4)if(Math.max(p[k],p[k+1],p[k+2])>30)lit++;
     v.setRenderTarget(old);return{png,lit:lit/(p.length/4),camera:{x:r.camera.position.x,y:r.camera.position.y,z:r.camera.position.z},boom:r.rig.boom};}''')
   (out/(name+'.png')).write_bytes(base64.b64decode(frame.pop('png')))
   save(name+'Frame',frame);assert frame['lit']>.54,(name,frame)
   page.screenshot(path=str(out/(name+'-hud.png')),timeout=60000)
  def pose():return page.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,room:roc3d.storyInterior().active,travel:!!roc3d.travel()})')
  def move(k,pred,arg):
   page.keyboard.down(k)
   try:wait(pred,arg,60000)
   except Exception:
    save('blockedPose',pose());save('blockedCamera',page.evaluate('({yaw:roc3d.cam.yaw,heading:roc3d.me.heading,speed:roc3d.me.speed})'));shot('blocked');raise
   finally:page.keyboard.up(k)
  a=math.radians(16.645)
  def xy(u,v):return [-1061.3+u*math.cos(a)-v*math.sin(a),274+u*math.sin(a)+v*math.cos(a)]
  x,y=xy(27.4,124)
  page.evaluate('([x,y])=>roc3d.respawnAt({x,y,name:"Riverside exterior QA"},["Riverside exterior QA"])',[x,y]);wait('!roc3d.travel()&&roc3d.riverside().ready()')
  page.evaluate('''([x,y,yaw])=>{const r=roc3d,m=r.me,z=r.walkGround(x,y);if(r.characterSolid(x,y,z))throw Error("exterior fixture blocked");Object.assign(m,{x,y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:yaw+Math.PI/2});r.cam.yaw=yaw;r.rig.touched(performance.now());}''',[x,y,a+math.pi])
  pred='''v=>{const r=roc3d,m=r.me,a=16.645*Math.PI/180,u=-(m.x+1061.3)*Math.sin(a)+(m.y-274)*Math.cos(a);return v[0]*(u-v[1])<0}'''
  save('street',pose());shot('riverside-street')
  move('w',pred,[1,112]);p=pose();assert not p['room'] and not p['travel'] and abs(p['z']-5.31)<.15,p
  save('hall',p);shot('riverside-hall')
  assert page.evaluate('roc3d.writeSave()')
  page.reload(wait_until='domcontentloaded',timeout=120000);ready();wait('roc3d.riverside().ready()');p2=pose();save('reload',p2);assert math.hypot(p['x']-p2['x'],p['y']-p2['y'])<2,(p,p2)
  page.evaluate('''a=>{roc3d.cam.yaw=a;roc3d.rig.touched(performance.now());}''',a)
  move('w',pred,[-1,123.5]);save('streetExit',pose());shot('riverside-exit')
  door=page.evaluate("""async()=>{const {mercantileDoor}=await import('./sibley.js');return mercantileDoor()}""")
  x,y=door['px']+door['nx']*2.75,door['py']+door['ny']*2.75
  page.evaluate('([x,y])=>roc3d.respawnAt({x,y,name:"Sibley exterior QA"},["Sibley exterior QA"])',[x,y]);wait('!roc3d.travel()')
  yaw=math.atan2(door['nx'],-door['ny'])
  page.evaluate('([x,y,yaw])=>{const r=roc3d,m=r.me,z=r.walkGround(x,y);if(r.characterSolid(x,y,z))throw Error("Sibley exterior blocked");Object.assign(m,{x,y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:yaw+Math.PI/2});r.cam.yaw=yaw;r.rig.touched(performance.now());}',[x,y,yaw])
  pred="""(v)=>{const m=roc3d.me,d=v.d,t=-(m.x-d.px)*d.nx-(m.y-d.py)*d.ny;return v.sign*(t-v.distance)>0}"""
  shot('sibley-exterior');move('w',pred,{'d':door,'sign':1,'distance':7});save('sibleyHall',pose());shot('sibley-interior')
  page.evaluate('a=>{roc3d.cam.yaw=a+Math.PI;roc3d.rig.touched(performance.now());}',yaw)
  move('w',pred,{'d':door,'sign':-1,'distance':-2});save('sibleyExit',pose());shot('sibley-exit')
  assert not errors,errors;save('result','PASS');browser.close()
except BaseException as e:save('failure',str(e));save('errors',errors);raise
finally:server.shutdown()
