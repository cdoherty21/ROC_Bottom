"""Matched actual browser renderer: approved previous factory versus hand-authored
new production assets. No mocked images. Synthetic studio lighting is identical
for each pair; maps and vehicle physics stay in their real runtime."""
import base64,json,pathlib,sys,os,shutil,threading,http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
report={'errors':[],'models':[]}
def wait(p,s,t=180000):p.wait_for_function(s,timeout=t,polling=100)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1280,'height':800});p.on('pageerror',lambda e:(report['errors'].append(str(e)),print('PAGE ERROR',str(e),flush=True)))
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit')
  wait(p,'window.roc3d?.renderer');p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  wait(p,'roc3d.me.ready&&roc3d.ow()?.traffic&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  p.evaluate("""async()=>{const V=await import('./vehicles.js'),A=await import('./civic_fleet_art.js'),G=await import('./gameplay.js'),T=await import('./vendor/three.module.min.js');
    const scene=new T.Scene();scene.background=new T.Color(0xa9b2bb);
    scene.add(new T.HemisphereLight(0xf7f3e8,0x69717c,2.0));const sun=new T.DirectionalLight(0xfff2de,3.2);sun.position.set(9,11,6);scene.add(sun);
    const ground=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x606569,roughness:.95}));ground.rotation.x=-Math.PI/2;scene.add(ground);
    window.civicReview={V,A,G,T,scene};}""")
  roles=['fire']
  assert len(roles)==1,roles
  for role in roles:
   info=p.evaluate("""role=>{const {V,G,T,scene}=civicReview,kind=G.CITY_SERVICE[role].kind,old=V.legacyServiceVehicleModel(role,kind,0),fresh=V.serviceVehicleModel(role,kind,0);scene.add(old,fresh);old.visible=false;fresh.visible=false;
     const metric=m=>{m.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(m),wheels=m.userData.wheels.map(w=>{w.updateMatrixWorld(true);const b=new T.Box3().setFromObject(w);return {x:w.position.x,y:w.position.y,z:w.position.z,minY:b.min.y,maxY:b.max.y};});
       return {dims:m.userData.dims,eye:m.userData.eye||null,wheels,bounds:[...bounds.min.toArray(),...bounds.max.toArray()],handcrafted:!!m.userData.handcraftedCivic};};
     civicReview.models=[old,fresh];return {role,kind,old:metric(old),fresh:metric(fresh)};}""",role)
   assert info['fresh']['handcrafted'] and not info['old']['handcrafted']
   assert info['fresh']['dims']==info['old']['dims']
   assert info['fresh']['bounds'][4] <= 2.76,info['fresh']['bounds']
   assert info['fresh']['eye'][1]>1.9 and info['fresh']['eye'][2]>2,info['fresh']['eye'] # stowed ladder and lamps stay near the original roof envelope
   assert len(info['fresh']['wheels'])==len(info['old']['wheels'])==4
   for a,c in zip(info['old']['wheels'],info['fresh']['wheels']):
    for k in ('x','y','z'):assert abs(a[k]-c[k])<1e-6,(role,k,a,c)
    assert abs(c['minY'])<=.012,(role,c)
   info['renders']=[]
   for index,version in enumerate(['before','after']):
    for angle in ['front','rear']:
     data=p.evaluate("""({index,angle})=>{const {T,scene,models}=civicReview,m=models[index],L=m.userData.dims.len;models.forEach((o,j)=>o.visible=index===j);
       const r=roc3d;r.renderer.setPixelRatio(1);r.renderer.setSize(1280,800,false);const aspect=1280/800,k=L*.64;
       const cam=new T.OrthographicCamera(-k,k,k/aspect,-k/aspect,.1,150);
       cam.position.set(L*.76,Math.max(2.8,L*.38),L*(angle==='front'?.94:-.94));cam.lookAt(0,1.32,0);r.renderer.__qaDraw(scene,cam);
       return {raw:r.renderer.domElement.toDataURL('image/png').split(',')[1],calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles};}""",{'index':index,'angle':angle})
     raw=base64.b64decode(data.pop('raw'));assert len(raw)>22000
     (out/f'{role}-{version}-{angle}.png').write_bytes(raw);info['renders'].append({'version':version,'angle':angle,**data})
   # The system is still the ordinary game animation API; keep all doors in
   # stationary state, then verify they close before any moving frame.
   info['servicePose']=p.evaluate("""()=>{const m=civicReview.models[1];for(let i=0;i<65;i++)m.userData.servicePose({speed:0,serviceDwell:5,serviceIncident:true},.05,i*.05);const stopped={...m.userData.serviceVisual};m.userData.servicePose({speed:2,serviceDwell:5,serviceIncident:true},.05,5);const moving={...m.userData.serviceVisual};return {stopped,moving};}""")
   assert info['servicePose']['stopped']['open']>.94 and info['servicePose']['moving']['open']==0
   for item in info['renders']:
    if item['version']=='after':
     assert item['calls']<=85 and item['triangles']<=45000,(role,item)
   info['distanceLOD']=p.evaluate("""role=>{const {V,G,T,scene}=civicReview,kind=G.CITY_SERVICE[role].kind,r=roc3d;
     civicReview.models.forEach(m=>m.visible=false);const m=V.serviceTrafficModel(role,kind,0,true);scene.add(m);const L=V.bodyDims(kind,0).len,k=L*.64,cam=new T.OrthographicCamera(-k,k,k/1.6,-k/1.6,.1,150);cam.position.set(L*.76,L*.4,L);cam.lookAt(0,1.32,0);
     m.userData.servicePose({speed:3,serviceDwell:0},.05,0);m.userData.updateRange(10000);r.renderer.__qaDraw(scene,cam);const far={calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,lod:m.userData.civicLOD};
     const near=m.userData.updateRange(100);r.renderer.__qaDraw(scene,cam);const close={calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,lod:m.userData.civicLOD,wheels:near?.userData.wheels.length};
     const retained=!!m.userData.updateRange(43**2);m.userData.updateRange(10000);const returned=m.userData.civicLOD;scene.remove(m);m.traverse(o=>{o.userData.disposeService?.();o.userData.disposeGroundContact?.();});return {far,close,retained,returned};}""",role)
   lod=info['distanceLOD'];assert lod['far']['lod']=='far' and lod['close']['lod']=='near' and lod['close']['wheels']==4 and lod['retained'] and lod['returned']=='far',lod
   assert lod['far']['calls']<lod['close']['calls'] and lod['far']['triangles']<lod['close']['triangles'] and lod['far']['triangles']<=6500,(role,lod)
   p.evaluate('()=>{for(const m of civicReview.models){civicReview.scene.remove(m);m.userData.disposeService?.();}civicReview.models=[]}')
   report['models'].append(info);print('actual matched geometry:',json.dumps(info),flush=True)
  assert not report['errors'];b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
