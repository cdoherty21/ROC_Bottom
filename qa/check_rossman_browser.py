"""Real game exterior QA at matching camera views; no reference photo pixels."""
import base64,io,json,math,os,pathlib,shutil,sys,threading,http.server
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
base=pathlib.Path(sys.argv[1]).resolve();candidate=pathlib.Path(sys.argv[2]).resolve();out=pathlib.Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
quality=sys.argv[4] if len(sys.argv)>4 else 'low'
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def serve(path):
 from functools import partial
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(path)))
 threading.Thread(target=s.serve_forever,daemon=True).start();return s,'http://127.0.0.1:'+str(s.server_port)+'/'
FREEZE="""async()=>{const R=roc3d,ver=(await fetch('release.json').then(q=>q.json())).version,{WET,SNOW,NIGHT}=await import('./weather.js?v='+ver),w=R.weather();R.clock().hour=13;R.clock().running=false;w.set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});w.setSky({a:'day',b:'day',t:0});WET.value=SNOW.value=NIGHT.value=0;w.tick(0);}"""
CAPTURE="""v=>{const R=roc3d;const z=R.walkGround(v.x,v.y)+v.h;R.camera.position.set(v.x,z,-v.y);R.camera.lookAt(v.x-Math.sin(v.yaw)*Math.cos(v.pitch),z+Math.sin(v.pitch),-v.y-Math.cos(v.yaw)*Math.cos(v.pitch));R.camera.fov=v.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);R.renderer.compile(R.scene,R.camera);R.renderer.render(R.scene,R.camera);return {data:R.renderer.domElement.toDataURL('image/png'),draws:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,px:R.effects().pixelRatio};}"""
VIEWS=[
 {'x':7034.8,'y':3181.9,'h':1.72,'yaw':-.018,'pitch':.025,'fov':60},
 {'x':7130.0,'y':3177.0,'h':1.72,'yaw':1.617,'pitch':-.025,'fov':70},
 {'x':7034.8,'y':3181.9,'h':45,'yaw':-1.30,'pitch':-.39,'fov':74}]
SEG=[[7033.577,3182.083],[7296.012,3169.511]]
STATE="""()=>{const R=roc3d,tiles=['256:27:11','256:27:12','256:28:11','256:28:12'],found={},surface=[],cars=[];for(const id of tiles){const c=R.stream().cache.get(id),b=R.chunks.get(id);if(!c||!b?.group)continue;for(const f of c.features)if(f._house?.style)found[f.id]=f._house;for(const s of c.streets)if(s.reviewedDriveway)surface.push([id,s.rings.length]);for(const c of b.group.userData.marioLawnCars||[])cars.push(c);}const pts=[];const a=[7033.577,3182.083],b=[7296.012,3169.511],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L;for(const u of [20,45,80,115,145,185])for(const side of [0,-4.3,4.3]){const x=a[0]+u*dx-side*dy,y=a[1]+u*dy+side*dx,z=R.walkGround(x,y);pts.push({x,y,side,z,ground:R.groundAt(x,y),surface:R.audioSurfaceAt(x,y,z),solid:R.characterSolid(x,y,z)});}return {found,surface,cars,pts,quality:R.quality,px:R.effects().pixelRatio};}"""
DRIVE="""s=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,A=s[0],B=s[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L,h=Math.atan2(dy,dx),x=A[0]+48*dx,y=A[1]+48*dy,z=R.vehicleGroundAt(x,y);R.setView(null);Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30,occupantLook:null});Object.assign(m,{x,y,z,drawZ:z,heading:h,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=h-Math.PI/2;R.rig.pivot=null;R.keys.clear();O.enterCar();R.keys.add('w');return {x,y,z,dx,dy,driving:O.driving};}"""
WALK="""s=>{const R=roc3d,m=R.me,A=s[0],B=s[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L,h=Math.atan2(dy,dx),x=A[0]+65*dx+4.3*dy,y=A[1]+65*dy-4.3*dx,z=R.walkGround(x,y);R.setView(null);Object.assign(m,{x,y,z,drawZ:z,heading:h,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=h-Math.PI/2;R.rig.pivot=null;R.keys.clear();R.keys.add('w');return{x,y,z,dx,dy};}"""
def inspect(b,path,label):
 srv,url=serve(path);p=b.new_page(viewport={'width':1100,'height':700},device_scale_factor=1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 try:
  p.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click();p.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  p.evaluate("()=>roc3d.respawnAt({x:7045.47,y:3181.513,name:'Rossman QA'},[])")
  p.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&['256:27:11','256:27:12','256:28:11','256:28:12'].every(id=>roc3d.chunks.get(id)?.group)",timeout=240000)
  shots=[];p.evaluate(FREEZE)
  state=p.evaluate(STATE);print(label,'profiles',sum(v['style'].startswith('NYS public parcel') for v in state['found'].values()),'driveway tiles',len(state['surface']),'display cars',len(state['cars']),flush=True)
  for i,v in enumerate(VIEWS):
   p.evaluate("v=>roc3d.setView(v)",v);p.wait_for_timeout(500);p.evaluate(FREEZE)
   shot=p.evaluate(CAPTURE,v);(out/f'{label}-{i}.png').write_bytes(base64.b64decode(shot.pop('data').split(',',1)[1]));shots.append(shot);print(label,'view',i,shot,flush=True)
  p.evaluate("()=>{roc3d.setView(null);roc3d.respawnAt({x:7098,y:3179,name:'Rossman traverse'},[])}");p.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000);p.evaluate(FREEZE)
  a=p.evaluate(WALK,SEG);walk=p.evaluate("""a=>{const R=roc3d,m=R.me;for(let i=0;i<160;i++)R.step(1/60);R.keys.clear();return{distance:Math.hypot(m.x-a.x,m.y-a.y),solid:R.characterSolid(m.x,m.y,m.z),z:m.z,ground:R.walkGround(m.x,m.y,m.z)};}""",a)
  a=p.evaluate(DRIVE,SEG);assert a['driving'],a
  drive=p.evaluate("""a=>{const R=roc3d,O=R.ow(),c=O.car;for(let i=0;i<240;i++)R.step(1/60);R.keys.clear();return{progress:(c.x-a.x)*a.dx+(c.y-a.y)*a.dy,health:c.health,driving:O.driving};}""",a)
  assert walk['distance']>1.5 and not walk['solid'] and abs(walk['ground']-walk['z'])<.5,(label,walk)
  assert drive['progress']>8 and drive['health']>95 and drive['driving'],(label,drive)
  assert not errors,(label,errors);print(label,'traversal',walk,drive,flush=True)
  return dict(state=state,shots=shots,walk=walk,drive=drive)
 except Exception:
  p.screenshot(path=str(out/f'{label}-failure.png'),timeout=30000);print(label,'errors',errors,flush=True);raise
 finally:p.close();srv.shutdown()
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 before=inspect(b,base,'before');after=inspect(b,candidate,'after');b.close()
a=after['state'];c=before['state']
m=a['found']['msft-global-6083fb436a5d35d46cb1'];assert 'Cape cod' in m['style'] and 'Exterior record' in m['material'],m
assert sum(v['style'].startswith('NYS public parcel') for v in a['found'].values())>=40
assert len(a['surface'])==28 and not c['surface']
assert len(a['cars'])==len(c['cars'])==2
assert all(abs(p['z']-q['z'])<.001 and p['surface']==q['surface']=='asphalt' for p,q in zip(c['pts'],a['pts']) if p['side']==0)
for i in range(len(VIEWS)):
 l,r=[Image.open(out/f'{t}-{i}.png').convert('RGB') for t in ('before','after')];im=Image.new('RGB',(l.width+r.width,l.height+30),'#121820');d=ImageDraw.Draw(im);im.paste(l,(0,30));im.paste(r,(l.width,30));d.text((12,8),'BEFORE',fill='white');d.text((l.width+12,8),'SOURCE-REVIEWED ROSSMAN',fill='white');im.save(out/f'matched-{i}.jpg',quality=91)
(out/'report.json').write_text(json.dumps(dict(before=before,after=after),indent=2));print('Actual street and fictional dealership A/B PASS',flush=True)
