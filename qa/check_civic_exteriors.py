"""Actual browser engine civic exterior plaque integration; synthetic display fixture.
Map audit is aggregate only; never export station locations or dispatch data.
"""
import gzip,json,pathlib,threading,http.server,shutil,base64
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path('work/main-fixture').resolve(); out=pathlib.Path('qa-civic-plaques');out.mkdir(exist_ok=True)
v=json.loads((root/'release.json').read_text())['version']
found={'fire_station':set(),'police':set()}
for file in (root/'map/chunks').glob('*.json.gz'):
 with gzip.open(file,'rt') as f:d=json.load(f)
 for feat in d.get('features',[]):
  t=feat.get('tags',{});a=t.get('amenity')
  if a not in found or t.get('access') in ('no','private') or any(t.get(k) for k in ('disused','abandoned','demolished','disused:amenity','abandoned:amenity','demolished:amenity')):continue
  found[a].add(feat['id'])
counts={k:len(s) for k,s in found.items()}
print('Existing mapped civic feature count, not unique station count:',counts,flush=True)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':900,'height':560});p.on('pageerror',lambda e:errors.append(str(e)))
 try:
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  p.wait_for_function('roc3d?.me?.ready&&roc3d.ow()&&!roc3d.shell()?.opaqueMenu',timeout=300000)
  data=p.evaluate("""async v=>{const [T,C,S]=await Promise.all([import('./vendor/three.module.min.js?v='+v),import('./city_places.js?v='+v),import('./signs3d.js?v='+v)]);
  const ring=x=>[[x,0],[x+8,0],[x+8,6],[x,6],[x,0]],features=['fire_station','police'].map((amenity,i)=>({id:'qa-'+i,kind:'building',points:ring(i*10),tags:{amenity}})),hosts=features.map(f=>({id:f.id,ring:f.points,top:6,tags:f.tags}));
  const plaques=C.civicExteriorBoards(features,hosts,[-1,-1,30,30],()=>0);
  const scene=new T.Scene();scene.background=new T.Color(0xb2bfd0);scene.add(new T.HemisphereLight(0xffffff,0x837a6f,2.4));const sun=new T.DirectionalLight(0xfff2df,3.0);sun.position.set(4,8,6);scene.add(sun);
  for(let i=0;i<2;i++){const block=new T.Mesh(new T.BoxGeometry(8,6,6),new T.MeshStandardMaterial({color:i?0xa29887:0x8c5442,roughness:.85}));block.position.set(4+i*10,3,-3);scene.add(block);}
  const sign=S.signMesh(plaques,{low:true});scene.add(sign.root);const camera=new T.PerspectiveCamera(42,900/560,.1,100);camera.position.set(9,4,20);camera.lookAt(9,3,-3);
  const renderer=roc3d.renderer;renderer.setPixelRatio(1);renderer.setSize(900,560,false);renderer.render(scene,camera);const png=renderer.domElement.toDataURL('image/png').split(',')[1];const result={labels:plaques.map(s=>s.text),triangles:renderer.info.render.triangles,png};sign.dispose();return result;}""",v)
  (out/'fixture.png').write_bytes(base64.b64decode(data.pop('png')));assert data['labels']==['FIRE STATION','POLICE DEPARTMENT'] and data['triangles']>0 and not errors
  (out/'report.json').write_text(json.dumps({'aggregateMappedFeatures':counts,'fixture':data,'errors':errors},indent=2))
 finally:b.close();server.shutdown()
