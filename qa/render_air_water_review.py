"""Matched actual ROC aircraft renderer and the production boat practice view.
Controlled review camera/light; this is not a substitute for playable-map QA.
"""
import base64,io,json,pathlib,shutil,sys,threading,http.server,math
from functools import partial
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
OUT=pathlib.Path('qa-air-water-art-output');OUT.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def serve(path):
 path=path.resolve();(path/'qa-air-water-art.html').write_text('<!doctype html><title>Actual original vehicle review</title><style>html,body{margin:0;background:#a2b5c2}#host{width:900px;height:480px}</style><div id="host"></div>')
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(path)));threading.Thread(target=s.serve_forever,daemon=True).start();return s,'http://127.0.0.1:'+str(s.server_port)+'/qa-air-water-art.html'
JS="""async({type,view})=>{
 const version=(await fetch('./release.json').then(q=>q.json())).version,THREE=await import('./vendor/three.module.min.js?v='+version),A=await import('./aircraft3d.js?v='+version),C=await import('./aircraft_core.js?v='+version),F=await import('./flight_core.js?v='+version),W=await import('./weather.js?v='+version);
 W.WET.value=W.SNOW.value=W.NIGHT.value=0;
 const T=F.TYPES[type],obj=A.buildAircraft(type,type==='skylark'?'club':'amerigo',{low:true,cockpit:view==='cockpit'});obj.position.y=T.h;for(const p of obj.userData.props)p.a=.35;obj.userData.pose({flaps:0,gear:1,engine:0,spool:0,near:true,onGround:true,cockpitView:view==='cockpit'},0);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xa5bacd);
 const hemi=new THREE.HemisphereLight(0xe1edfc,0x536052,2.0);scene.add(hemi);
 const sun=new THREE.DirectionalLight(0xfff1dd,2.6);sun.position.set(30,34,-18);scene.add(sun);scene.add(obj);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshStandardMaterial({color:0x6c7378,roughness:.89}));ground.rotation.x=-Math.PI/2;ground.position.y=-.04;scene.add(ground);
 const V=(x,y,z)=>new THREE.Vector3(x,y,z),cam=new THREE.PerspectiveCamera(55,900/480,.08,300);
 if(view==='cockpit'){cam.fov=68;cam.position.copy(obj.userData.eye).add(obj.position);cam.lookAt(cam.position.x+20,cam.position.y-.8,cam.position.z);}
 else if(view==='engine'){const e=C.engines(type)[0];const at=V(e.x-e.len*.4,e.z+T.h,-e.y);cam.position.copy(at).add(V(4.6,1.25,-5));cam.lookAt(at);}
 else {const at=V((C.noseX(type)+C.tailX(type))*.5,T.h+.25,0);cam.position.copy(at).add(V(T.len*.54,Math.max(2,T.h*1.4),-T.b*.64));cam.lookAt(at);}
 cam.updateProjectionMatrix();cam.updateMatrixWorld();obj.updateMatrixWorld(true);
 const render=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});render.setPixelRatio(1);render.setSize(900,480);render.outputColorSpace=THREE.SRGBColorSpace;render.toneMapping=THREE.ACESFilmicToneMapping;render.toneMappingExposure=1.02;render.render(scene,cam);render.render(scene,cam);
 const result={png:render.domElement.toDataURL('image/png'),draws:render.info.render.calls,triangles:render.info.render.triangles,wheels:obj.userData.legs.flatMap(l=>l.userData.wheels.map(w=>({r:l.userData.r,position:w.getWorldPosition(new THREE.Vector3()).toArray()}))),eye:obj.userData.eyeBody,levels:obj.userData.lod.levels.map(l=>l.distance),parts:Object.fromEntries(Object.entries(obj.userData.moving).map(([k,v])=>[k,v.length])),near:obj.userData.near.children.length,geometry:obj.userData.near.children.filter(o=>o.name?.startsWith('airframe-detail')).length};
 render.dispose();render.forceContextLoss();return result;
}"""
def actual(browser,path,label,catalog=False):
 s,url=serve(path);p=browser.new_page(viewport={'width':920,'height':500},device_scale_factor=1);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 # Only QA exports an already existing renderer function to draw the exact
 # same initial BoatPractice state and camera on both versions.
 p.route('**/boat_activity.js?*',lambda r:r.fulfill(content_type='text/javascript',body=(path/'boat_activity.js').read_text()+'\nexport {createView};'))
 shots={}
 try:
  p.goto(url,wait_until='domcontentloaded',timeout=90000)
  pairs=[('skylark','exterior'),('skylark','cockpit'),('narrow738','exterior'),('narrow738','engine')]
  if catalog:pairs=[(t,'exterior') for t in ['skylark','comet','warbird','regent','envoy','shuttle145','commuter900','regional175','narrow320','narrow738','freighter757']]+[('skylark','cockpit'),('comet','cockpit'),('narrow738','cockpit'),('narrow738','engine')]
  for type,view in pairs:
   state=p.evaluate(JS,{'type':type,'view':view})
   img=Image.open(io.BytesIO(base64.b64decode(state.pop('png').split(',',1)[1]))).convert('RGB')
   img.save(OUT/f'{label}-{type}-{view}.png');shots[type+'-'+view]=state;print(label,type,view,state,flush=True)
  for view in ['chase','onboard']:
   p.evaluate("""async onboard=>{if(window.qaBoat)window.qaBoat.dispose();const v=(await fetch('./release.json').then(q=>q.json())).version,B=await import('./boat_activity.js?v='+v),P=await import('./boat_practice.js?v='+v);window.qaBoat=B.createView(document.getElementById('host'));qaBoat.draw(new P.BoatPractice(),onboard);}""",view=='onboard')
   p.locator('#host canvas').screenshot(path=str(OUT/f'{label}-boat-{view}.png'));p.evaluate('qaBoat.dispose();window.qaBoat=null')
  assert not errors,errors
 finally:p.close();s.shutdown()
 return shots
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 catalog='--all' in sys.argv
 b=actual(browser,pathlib.Path(sys.argv[1]),'before',catalog);a=actual(browser,pathlib.Path(sys.argv[2]),'after',catalog);browser.close()
for k in b:
 for prop in ['wheels','eye','levels','parts']:assert b[k][prop]==a[k][prop],(k,prop)
 assert a[k]['triangles']<=b[k]['triangles']+15000,(k,b[k],a[k])
 assert a[k]['draws']<=b[k]['draws']+14,(k,b[k],a[k])
for k in b:
 if k.startswith(('skylark','narrow738')) or catalog:assert a[k]['geometry']>=2,(k,a[k])
names=list(b)+['boat-chase','boat-onboard']
for k in names:
 pics=[Image.open(OUT/f'{label}-{k}.png').convert('RGB') for label in ['before','after']]
 w,h=pics[0].size;pic=Image.new('RGB',(w*2,h+40),'#18222d');draw=ImageDraw.Draw(pic)
 for j,img in enumerate(pics):pic.paste(img,(w*j,40));draw.text((10+w*j,12),['BEFORE','HANDCRAFTED DETAIL'][j],fill='white')
 pic.save(OUT/f'comparison-{k}.jpg',quality=90)
(OUT/'metrics.json').write_text(json.dumps({'before':b,'after':a},indent=2))
print('Actual renderer matched reviewed models; wheel centers/radii, LOD distances, eye positions, moving surfaces unchanged; draw budgets PASS',flush=True)
