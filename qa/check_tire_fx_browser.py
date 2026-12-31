"""Actual published Rochester map, candidate-only modules, normal keyboard controls."""
import re,json,time,shutil,base64,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path('qa-tire-fx-output'); OUT.mkdir(exist_ok=True)
URL='https://cdoherty21.github.io/ROC_Bottom/'
release=json.load(urllib.request.urlopen(URL+'release.json?qa='+str(time.time_ns()),timeout=30))
version=release['version']; print('Published map baseline',release,flush=True)
mods={name:Path(source).read_text() for name,source in [('open_world.js','open_world.js'),('rapier_world.js','rapier_world.mjs'),('tire_fx3d.js','tire_fx3d.js'),('tire_fx_core.js','tire_fx_core.mjs')]}
def route(r):
 name=r.request.url.split('?')[0].split('/')[-1]
 if name not in mods:return r.continue_()
 s=mods[name];s=re.sub(r"(['\"])(?:\./|/)([\w./-]+)\.(mjs|js)\1",lambda m:m[1]+'./'+m[2]+'.'+('mjs' if 'vendor/rapier' in m[2] else 'js')+'?v='+version+m[1],s)
 r.fulfill(content_type='application/javascript',body=s)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=b.new_page(viewport={'width':900,'height':640});page.set_default_timeout(90000);errors=[]
 page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGEERROR',str(e),flush=True)))
 page.on('console',lambda e:(errors.append(e.text),print('CONSOLE',e.text,flush=True)) if 'Shader Error' in e.text else None)
 page.route(URL+'**',route)
 page.goto(URL+'?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
 page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=240000)
 print('Native game ready',flush=True)
 fixture=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,origin={x:m.x,y:m.y};
 const {hullRing}=await import('./collision_core.js?v='+(await fetch('release.json').then(x=>x.json())).version);
 const dims=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own').physicsPose.dims;
 o.traffic.cars=[];o.traffic.peds=[];o.traffic.maxPeds=0;o.traffic.nextCarSpawn=1e9;
 r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
 const check=(x,y,z,h)=>{for(let d=-3;d<=26;d+=2){const a=x+Math.cos(h)*d,b=y+Math.sin(h)*d,g=r.vehicleGroundAt(a,b,z+.6);
 if(!Number.isFinite(g)||Math.abs(g-z)>1.3||r.vehicleHullHit(hullRing(a,b,h,dims),g+.05,g+dims.height)||r.water.waterAt(a,b))return false;
 for(const side of [-.68,.68]){const X=a-Math.sin(h)*side,Y=b+Math.cos(h)*side;if(!['asphalt','concrete'].includes(r.audioSurfaceAt(X,Y,g)))return false;}}
 return true;};
 for(const e of o.graph().edges.filter(e=>e.len>35)) {const q=e.points||e.pts;if(!q||q.length<2)continue;
 for(let j=1;j<q.length;j++){const [a,b]=q[j-1],[x1,y1]=q[j],dx=x1-a,dy=y1-b,len=Math.hypot(dx,dy);if(len<32)continue;
 const h=Math.atan2(dy,dx);for(const side of [-1.7,1.7,0]){const x=a+5*Math.cos(h)-side*Math.sin(h),y=b+5*Math.sin(h)+side*Math.cos(h),z=r.vehicleGroundAt(x,y);
 if(Math.hypot(x-origin.x,y-origin.y)>220||!check(x,y,z,h))continue;
 const X=x-Math.sin(h)*2.3,Y=y+Math.cos(h)*2.3,Z=r.walkGround(X,Y,z+.6);if(Math.abs(Z-z)>.7||r.characterSolid(X,Y,Z,{includeOccupied:true}))continue;
 Object.assign(c,{x,y,z,heading:h});Object.assign(m,{x:X,y:Y,z:Z,drawZ:Z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=h-Math.PI/2;r.rig.pivot=null;r.rig.mode='near';return {x,y,z,h,dims};}}}
 throw Error('No straight loaded pavement fixture; edge keys '+Object.keys(o.graph().edges[0]));}""")
 print('Fixture',fixture,flush=True)
 page.keyboard.press('e');page.wait_for_function('roc3d.ow().driving&&roc3d.ow().car.engine',timeout=90000)
 def state():return page.evaluate('()=>({fx:roc3d.ow().tireFX,speed:roc3d.ow().car.vx,draws:roc3d.renderer.info.render.calls,car:[roc3d.ow().car.x,roc3d.ow().car.y]})')
 def picture(name,quarter=False):
  data=page.evaluate("""quarter=>{const r=roc3d,c=r.ow().car,cam=r.camera,old=cam.position.clone(),q=cam.quaternion.clone();if(quarter){const h=c.heading;cam.position.set(c.x-4.5*Math.cos(h)-3.8*Math.sin(h),c.z+2.5,-c.y+4.5*Math.sin(h)-3.8*Math.cos(h));cam.lookAt(c.x,c.z+.6,-c.y);}r.renderer.render(r.scene,r.camera);const png=r.renderer.domElement.toDataURL('image/png').split(',')[1];cam.position.copy(old);cam.quaternion.copy(q);return png}""",quarter)
  (OUT/(name+'.png')).write_bytes(base64.b64decode(data))
 page.keyboard.down('w');page.wait_for_function('roc3d.ow().car.vx>6',timeout=90000);page.keyboard.up('w')
 normal=state();print('Ordinary drive',normal,flush=True);assert normal['fx']['emitted']==0,normal
 page.keyboard.down('s');page.wait_for_function('roc3d.ow().tireFX.marks>8',timeout=30000);picture('hard-brake');page.keyboard.up('s')
 hard=state();print('Hard brake',hard,flush=True)
 page.wait_for_function('roc3d.ow().tireFX.puffs===0',timeout=45000)
 page.keyboard.down('w');page.keyboard.down(' ');page.wait_for_function('roc3d.ow().tireFX.puffs>=6',timeout=90000);picture('burnout-start',True);page.wait_for_function('roc3d.ow().tireFX.puffs>=14',timeout=90000);picture('burnout');picture('burnout-quarter',True)
 # Pixel-level verification against the exact same frame/camera, with only
 # tire smoke hidden. This catches invisible particles even if emit stats pass.
 pixel=page.evaluate("""()=>{const r=roc3d,c=r.ow().car,cam=r.camera,old=cam.position.clone(),q=cam.quaternion.clone(),fx=r.scene.getObjectByName('tire-smoke'),h=c.heading;
 cam.position.set(c.x-6.5*Math.cos(h)-4.5*Math.sin(h),c.z+2.6,-c.y+6.5*Math.sin(h)-4.5*Math.cos(h));cam.lookAt(c.x-2*Math.cos(h),c.z+.6,-c.y+2*Math.sin(h));
 const canvas=document.createElement('canvas');canvas.width=r.renderer.domElement.width;canvas.height=r.renderer.domElement.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const shot=()=>{r.renderer.render(r.scene,cam);ctx.drawImage(r.renderer.domElement,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data;};
 const was=fx.visible,a=shot();fx.visible=false;const b=shot();fx.visible=was;r.renderer.render(r.scene,cam);const png=r.renderer.domElement.toDataURL('image/png').split(',')[1];cam.position.copy(old);cam.quaternion.copy(q);
 let changed=0,max=0;for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);if(d>12)changed++;max=Math.max(max,d);}return {changed,max,png,visible:was};}""")
 (OUT/'burnout-smoke.png').write_bytes(base64.b64decode(pixel.pop('png')));print('Smoke-only changed pixels',pixel,flush=True)
 assert pixel['visible'] and pixel['changed']>100 and pixel['max']>20,pixel
 burn=state();print('Burnout',burn,flush=True);page.keyboard.up(' ');page.keyboard.up('w')
 page.wait_for_function('roc3d.ow().tireFX.puffs===0',timeout=45000);recovered=state();print('Recovery',recovered,flush=True);picture('recovered')
 assert burn['fx']['draws']<=2 and burn['fx']['marks']<=burn['fx']['markLimit'] and burn['fx']['puffs']<=burn['fx']['puffLimit']
 assert not errors,errors
 (OUT/'result.json').write_text(json.dumps({'release':release,'fixture':fixture,'ordinary':normal,'hard':hard,'burnout':burn,'recovered':recovered,'smokePixels':pixel,'errors':errors},indent=2))
 b.close()
