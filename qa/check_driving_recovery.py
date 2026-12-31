"""Actual production static game, mapped light scenery, and real Rapier rollover.
Only the physics body initialization below is a QA fixture. Actual inputs,
world/vehicle movement, rendering, breakaway, damage and collision use game code.
"""
import base64,json,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1] if len(sys.argv)>1 else '.cloud/site').resolve()
out=Path(sys.argv[2] if len(sys.argv)>2 else 'qa-driving-recovery-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def shot(page,name):
 data=page.evaluate("()=>{roc3d.renderer.render(roc3d.scene,roc3d.camera);return roc3d.renderer.domElement.toDataURL('image/png').split(',')[1]}")
 (out/(name+'.png')).write_bytes(base64.b64decode(data))
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':960,'height':540});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  # Inspect the real instance without adding a debug API to users' builds.
  def instrument(route):
   response=route.fetch();src=response.text();assert 'constructor(R,triangulate){' in src
   route.fulfill(response=response,body=src.replace('constructor(R,triangulate){','constructor(R,triangulate){globalThis.__qaRapier=this;',1))
  page.route('**/rapier_world.js*',instrument)
  page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000)
  page.evaluate("""()=>{const R=roc3d;R.clock().running=false;R.ow().traffic.cars=[];R.ow().traffic.peds=[];R.ow().traffic.nextCarSpawn=1e9;R.ow().traffic.maxPeds=0;}""")
  # Search the actually loaded map for a test fixture. No fake coordinates for real-world hardware.
  spec=page.evaluate("""async()=>{const R=roc3d,O=R.ow(),mod=await import('./collision_core.js'),dims={len:4.8,width:1.95,height:1.65};
   const objects=[...R.chunks.values()].flatMap(c=>c.colliders||[]).filter(b=>b.breakaway);
   const candidates=objects.sort((a,b)=>Math.hypot(a.x-R.me.x,a.y-R.me.y)-Math.hypot(b.x-R.me.x,b.y-R.me.y));
   for(const b of candidates.slice(0,180))for(let i=0;i<16;i++){
    const h=i*Math.PI/8,dx=Math.cos(h),dy=Math.sin(h),sx=b.x-6.6*dx,sy=b.y-6.6*dy,z=R.vehicleGroundAt(sx,sy,b.base+.5);
    if(!Number.isFinite(z)||Math.abs(z-b.base)>.5||R.water.waterAt(sx,sy))continue;
    let clear=true;for(let j=0;j<5;j++){const x=sx+j*dx,y=sy+j*dy,g=R.vehicleGroundAt(x,y,z+.6);if(!Number.isFinite(g)||Math.abs(g-z)>.30||R.vehicleHullHit(mod.hullRing(x,y,h,dims),g,g+1.7)){clear=false;break;}}
    if(!clear)continue;
    const px=sx-dy*2.3,py=sy+dx*2.3,g=R.walkGround(px,py,z+.6);if(!Number.isFinite(g)||Math.abs(g-z)>.5||R.characterSolid(px,py,g))continue;
    return {x:b.x,y:b.y,key:b.breakaway,sx,sy,h,z,px,py,g};
   }return {count:candidates.length};}""")
  print('Mapped scenery fixture',spec,flush=True);assert 'key' in spec,spec
  page.evaluate("""s=>{const R=roc3d,O=R.ow();Object.assign(O.car,{x:s.sx,y:s.sy,z:s.z,heading:s.h,health:100,engine:false,vx:0,vy:0,speed:0,fuelLitres:30,placed:true});Object.assign(R.me,{x:s.px,y:s.py,z:s.g,drawZ:s.g,heading:s.h-Math.PI/2,grounded:true,speed:0,vx:0,vy:0,vz:0});R.keys.clear();R.cam.yaw=s.h-Math.PI/2;R.rig.pivot=null;O.enterCar();}""",spec)
  page.wait_for_function('roc3d.ow().driving&&roc3d.ow().car.engine&&__qaRapier.car',timeout=90000);shot(page,'before-breakaway')
  impact=page.evaluate("""s=>{const R=roc3d,O=R.ow(),c=O.car;R.keys.add('w');let n=0;try{for(;n<300&&!__qaRapier.broken.has(s.key);n++)R.step(1/60)}finally{R.keys.clear()}return {n,broken:__qaRapier.broken.has(s.key),health:c.health,x:c.x,y:c.y,driving:O.driving};}""",spec)
  print('Actual drive',impact,flush=True);assert impact['broken'] and impact['health']>=97,impact
  page.wait_for_timeout(750);shot(page,'after-breakaway')
  # Restore to the verified open flat approach and initialize a roof-rested
  # physical chassis, not a modified animation, then drive actual controls.
  page.evaluate("""s=>{const R=roc3d,O=R.ow(),c=O.car,P=__qaRapier,b=P.car.body;Object.assign(c,{x:s.sx,y:s.sy,z:s.z,heading:s.h,vx:0,vy:0,speed:0});P.car.lastX=c.x;P.car.lastY=c.y;
   const yaw=(s.h+Math.PI/2)/2,sy=Math.sin(yaw),cy=Math.cos(yaw),fx=Math.cos(s.h),fz=-Math.sin(s.h),q={x:fx*cy-fz*sy,y:0,z:fx*sy+fz*cy,w:0};
   b.setRotation(q,true);b.setTranslation({x:s.sx,y:s.z+P.car.dims.height*.48+.03,z:-s.sy},true);b.setLinvel({x:0,y:0,z:0},true);b.setAngvel({x:0,y:0,z:0},true);R.keys.clear();for(let i=0;i<90;i++)R.step(1/60);}""",spec)
  shot(page,'roof-rested')
  recovery=page.evaluate("""()=>{const R=roc3d,P=__qaRapier,O=R.ow(),up=()=>{const q=P.car.body.rotation();return 1-2*(q.x*q.x+q.z*q.z);};const initial=up();let n=0,best=initial;for(;n<600&&best<.85;n++){R.keys.clear();R.keys.add(Math.floor(n/75)%2?'d':'a');R.step(1/60);best=Math.max(best,up())}R.keys.clear();for(let i=0;i<90;i++)R.step(1/60);return {initial,best,final:up(),n,driving:O.driving,health:O.car.health};}""")
  print('Actual recovery',recovery,flush=True);assert recovery['initial']<-.7 and recovery['final']>.7,recovery
  shot(page,'recovered');assert not errors,errors
  (out/'results.json').write_text(json.dumps({'spec':spec,'impact':impact,'recovery':recovery,'errors':errors},indent=2))
  browser.close()
finally:server.terminate();server.wait(timeout=10)
