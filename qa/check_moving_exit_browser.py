"""Actual ROC Bottom game-only moving driver exits. Uses ordinary control
edges with temporary fixture positions on real loaded terrain."""
import json,math,os,shutil,socket,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-moving-exit-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/'
report={'cases':{},'errors':[]}
sample="""()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,q=r.anim().rig.root.parent.quaternion;
return {x:m.x,y:m.y,z:m.z,ground:m.grounded,action:m.action?.kind||null,physical:!!m.action?.physicalImpact,driving:o.driving,bailing:o.bailing,coast:o.coasting,car:{x:c.x,y:c.y,z:c.z,heading:c.heading,speed:o.carLinearSpeed,vx:c.vx,vy:c.vy,health:c.health,engine:c.engine,placed:c.placed},health:o.police.health,cash:o.police.cash,solid:!o.driving&&!o.bailing&&r.characterSolid(m.x,m.y,m.z,{includeOccupied:true}),cam:r.camera.position.toArray(),q:q.toArray(),rig:r.rig.mode,physics:r.physics(),ringo:o.ringo.mode};}"""
# Fresh free-roam on real loaded map, then choose an actual broad flat
# corridor that admits a moving car and safe side exit, not a fake world.
fixture="""async()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,rel=await fetch('release.json').then(v=>v.json()),core=await import('./collision_core.js?v='+rel.version);
r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
const shape=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own'),dims=shape.physicsPose.dims;
const valid=(x,y,h)=>{const z=r.vehicleGroundAt(x,y),C=Math.cos(h),S=Math.sin(h),side=dims.width*.5+1.45; 
 // Aircraft have normal interaction priority at the airport: exclude pads
 // where the staged driver's door would instead offer a parked plane.
 if(!Number.isFinite(z)||r.flight.active||r.flight.airport.nearest(x-S*side,y+C*side,14))return false;
 for(let d=-3;d<=33;d+=2){const X=x+d*C,Y=y+d*S,g=r.vehicleGroundAt(X,Y,z+.6),poly=core.hullRing(X,Y,h,dims,.12);
 if(r.flight.airport.nearest(X,Y,14)||Math.abs(g-z)>.45||r.vehicleHullHit(poly,g+.05,g+dims.height)||r.water.waterAt(X,Y)||!r.chunks.get(r.stream().id(X,Y))?.group)return false;
 for(const b of [dims.width*.5+.75,dims.width*.5+1.45,-dims.width*.5-.75]){const A=X-b*S,B=Y+b*C,v=r.walkGround(A,B,g+.6);if(Math.abs(v-g)>.35||r.characterSolid(A,B,v)||r.water.waterAt(A,B))return false;}
 }return true;};
const origin={x:m.x,y:m.y};let park;
for(let rad=10;rad<=170&&!park;rad+=5)for(let i=0;i<24&&!park;i++){const x=origin.x+rad*Math.cos(i*Math.PI/12),y=origin.y+rad*Math.sin(i*Math.PI/12);for(const h of [0,Math.PI/2,Math.PI,Math.PI*1.5])if(valid(x,y,h)){park={x,y,h,z:r.vehicleGroundAt(x,y),dims};break;}}
if(!park)throw Error('No actual clear corridor');window.qaPark=park;return park;}"""
stage="""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,p=qaPark,C=Math.cos(p.h),S=Math.sin(p.h);
if(o.driving||o.coasting||o.carAction||m.action)throw Error('Previous interaction still active');
Object.assign(c,{x:p.x,y:p.y,z:p.z,chassisZ:p.z,heading:p.h,vx:0,vy:0,vz:0,speed:0,r:0,roll:0,pitch:0,placed:true,health:100});
const side=p.dims.width*.5+1.45,x=p.x-S*side,y=p.y+C*side,z=r.walkGround(x,y,p.z+.6);
Object.assign(m,{x,y,z,drawZ:z,heading:p.h-Math.PI/2,vx:0,vy:0,vz:0,speed:0,grounded:true,action:null,crouchOn:false});
r.cam.yaw=p.h-Math.PI/2;r.rig.pivot=null;r.rig.touched(performance.now());o.police.health=100;o.police.armor=0;r.keys.clear();return {x,y,z};}"""
wall="""async()=>{const r=roc3d,p=qaPark,rel=await fetch('release.json').then(q=>q.json()),T=await import('./vendor/three.module.min.js?v='+rel.version),C=Math.cos(p.h),S=Math.sin(p.h),a=1,b=31,c=p.dims.width*.5+.30,d=c+.18,
ring=[[a,c],[b,c],[b,d],[a,d]].map(([x,y])=>[p.x+x*C-y*S,p.y+x*S+y*C]),xs=ring.map(v=>v[0]),ys=ring.map(v=>v[1]),shape={group:1,id:'qa-moving-blocked-exit',barrier:true,rings:[ring],base:p.z-.6,top:p.z+2.8,box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
const mesh=new T.Mesh(new T.BoxGeometry(b-a,3.4,d-c),new T.MeshStandardMaterial({color:0x9a9084}));mesh.position.set(p.x+(a+b)/2*C-(c+d)/2*S,p.z+1.1,-p.y-(a+b)/2*S-(c+d)/2*C);mesh.rotation.y=p.h;r.scene.add(mesh);r.shared().colliders.push(shape);window.qaWall={shape,mesh};}"""
clearwall="""()=>{const r=roc3d,q=window.qaWall;if(!q)return;const list=r.shared().colliders,i=list.indexOf(q.shape);if(i>=0)list.splice(i,1);r.scene.remove(q.mesh);q.mesh.geometry.dispose();q.mesh.material.dispose();window.qaWall=null;}"""
trace="""()=>{window.qaTrace=[];window.qaTrack=true;const record=()=>{if(!qaTrack)return;const r=roc3d,o=r.ow(),m=r.me,c=o.car,root=r.anim().rig.root.parent;qaTrace.push({x:m.x,y:m.y,z:m.z,action:m.action?.kind||null,physical:!!m.action?.physicalImpact,driving:o.driving,bailing:o.bailing,coast:o.coasting,carX:c.x,carY:c.y,carSpeed:o.carLinearSpeed,health:o.police.health,solid:!o.driving&&r.characterSolid(m.x,m.y,m.z,{includeOccupied:true}),cam:r.camera.position.toArray(),q:root.quaternion.toArray()});if(qaTrace.length<1200)requestAnimationFrame(record);};requestAnimationFrame(record);}"""
def enter(page,touch=False):
 page.goto(url+'?quality=low&fresh=1'+('&touch=1' if touch else ''),wait_until='domcontentloaded',timeout=120000)
 page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
 page.wait_for_function('window.roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&roc3d.anim()?.rig?.stockGait&&roc3d.shared()?.colliders&&!roc3d.travel()&&!roc3d.shell()?.opaqueMenu',timeout=240000)
 # Free-roam airport arrival is a real existing map access path, with wide open parking.
 page.keyboard.press('Escape');page.locator('[data-go="airport"]').click()
 page.wait_for_function('roc3d.me.ready&&!roc3d.travel()&&roc3d.flight.airport.built&&Math.hypot(roc3d.me.x+5609,roc3d.me.y+3818)<30',timeout=240000)
 # Car may be in a different streamed region. Locate its known dimensions from its state.
 page.evaluate("()=>{const r=roc3d,c=r.ow().car,m=r.me;Object.assign(c,{x:m.x+2,y:m.y,z:r.vehicleGroundAt(m.x+2,m.y),heading:0,placed:true});}")
 return page.evaluate(fixture)
def board(page,method='keyboard'):
 page.evaluate(stage);page.wait_for_timeout(300)
 assert page.evaluate('!roc3d.flight.active&&!roc3d.flight.airport.nearest(roc3d.me.x,roc3d.me.y)'), 'fixture must offer an ordinary curbside vehicle, not an aircraft'
 if method=='touch':page.locator('#tc-act [aria-label="Use"]').tap()
 else:page.keyboard.press('e')
 page.wait_for_function('roc3d.ow().driving&&roc3d.ow().car.engine',timeout=90000)
def start_drive(page,target):
 page.keyboard.down('w')
 page.wait_for_function('(v)=>roc3d.ow().carLinearSpeed>=v',arg=target,timeout=90000)
 return page.evaluate(sample)
def request_exit(page,method):
 if method=='controller':
  page.evaluate("""()=>{window.qaController={connected:true,id:'QA DualSense',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[qaController,null,null,null]});}""")
  page.evaluate('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))')
  page.evaluate('qaController.buttons[3].pressed=true;qaController.buttons[3].value=1')
 elif method=='touch':page.locator('#tc-act [aria-label="Use"]').tap()
 else:page.keyboard.press('e')
def moving_case(page,name,target,method):
 board(page,method);before=start_drive(page,target);page.evaluate(trace);request_exit(page,method);page.keyboard.up('w')
 page.wait_for_function('!roc3d.ow().driving&&roc3d.ow().coasting&&roc3d.me.action?.physicalImpact',timeout=90000)
 if method=='controller':page.evaluate('qaController.buttons[3].pressed=false;qaController.buttons[3].value=0')
 released=page.evaluate(sample);page.screenshot(path=str(out/(name+'-ragdoll.png')),timeout=90000)
 page.wait_for_function('!roc3d.me.action&&roc3d.me.grounded&&!roc3d.ow().coasting',timeout=90000)
 end=page.evaluate(sample);samples=page.evaluate('qaTrack=false;qaTrace')
 assert before['health']==100 and released['health']<100 and released['health']>=82,(before,released)
 assert released['car']['speed']>1.5 and released['physics']['activeChassis'],released
 assert end['ground'] and not end['solid'] and end['car']['placed'] and end['car']['speed']<.65 and end['health']==released['health'] and end['cash']==before['cash'],end
 assert math.hypot(end['car']['x']-released['car']['x'],end['car']['y']-released['car']['y'])>.4,(released,end)
 assert not any(t['solid'] or not all(math.isfinite(v) for v in t['cam']) for t in samples),samples
 assert any(t['physical'] for t in samples)
 assert any(abs(t['q'][0])+abs(t['q'][2])>.10 for t in samples if t['physical']),'articulated ragdoll tilt'
 page.screenshot(path=str(out/(name+'-recovered.png')),timeout=90000)
 saved=page.evaluate('roc3d.ow().save(roc3d.clock())');assert not saved['driving'] and saved['car'] is not None and saved['health']==round(end['health']),saved
 result={'before':before,'release':released,'end':end,'trace':samples,'saved':saved};print(name,'damage',100-end['health'],'release speed',released['car']['speed'],'coast distance',math.hypot(end['car']['x']-released['car']['x'],end['car']['y']-released['car']['y']),flush=True);return result
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   page=browser.new_page(viewport={'width':1080,'height':720});page.on('pageerror',lambda e:report['errors'].append(str(e)))
   report['fixture']=enter(page);print('fixture',report['fixture'],flush=True)
   board(page);start_drive(page,2);page.keyboard.up('w');page.keyboard.down('Space');page.wait_for_function('roc3d.ow().carLinearSpeed<.45',timeout=90000);page.keyboard.press('e');page.wait_for_function('!roc3d.ow().driving&&!roc3d.ow().carAction',timeout=90000);page.keyboard.up('Space')
   report['cases']['slow']=page.evaluate(sample);assert report['cases']['slow']['health']==100 and not report['cases']['slow']['coast'] and not report['cases']['slow']['solid']
   report['cases']['keyboard']=moving_case(page,'keyboard',5.5,'keyboard')
   report['cases']['controller']=moving_case(page,'controller',9,'controller')
   assert report['cases']['controller']['end']['health']<=report['cases']['keyboard']['end']['health']
   board(page);page.evaluate(wall);page.wait_for_timeout(450);before=start_drive(page,5);page.keyboard.press('e');page.keyboard.up('w');page.wait_for_timeout(1400)
   blocked=page.evaluate(sample);assert blocked['driving'] and not blocked['bailing'] and not blocked['coast'] and blocked['health']==100,blocked
   page.screenshot(path=str(out/'blocked-side.png'),timeout=90000);page.evaluate(clearwall)
   page.keyboard.down('Space');page.wait_for_function('roc3d.ow().carLinearSpeed<.5',timeout=90000);page.keyboard.up('Space');page.keyboard.press('e');page.wait_for_function('!roc3d.ow().driving&&!roc3d.ow().carAction',timeout=90000);report['cases']['blocked']=blocked;page.close()
   page=browser.new_page(viewport={'width':1024,'height':720},has_touch=True,is_mobile=True);page.on('pageerror',lambda e:report['errors'].append(str(e)));report['touchFixture']=enter(page,True);print('touch fixture',report['touchFixture'],flush=True);report['cases']['touch']=moving_case(page,'touch',5.5,'touch')
   assert not report['errors'],report['errors'];report['status']='PASS'
  except BaseException as e:
   report['failure']=str(e)
   try:report['last']=page.evaluate(sample);report['trace']=page.evaluate('window.qaTrace||[]');page.screenshot(path=str(out/'failure.png'),timeout=20000)
   except:pass
   raise
  finally:
   (out/'result.json').write_text(json.dumps(report,indent=2));browser.close()
finally:server.terminate()
