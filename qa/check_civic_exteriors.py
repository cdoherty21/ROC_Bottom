"""Actual browser engine civic exterior plaque integration; synthetic display fixture.
Map audit is aggregate only; never export station locations or dispatch data.
"""
import gzip,json,pathlib,threading,http.server,shutil,base64
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path('work/main-fixture').resolve(); out=pathlib.Path('qa-civic-plaques');out.mkdir(exist_ok=True)
v=json.loads((root/'release.json').read_text())['version']
def inside(x,y,ring):
 hit=False
 for a,b in zip(ring,ring[1:]+ring[:1]):
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:hit=not hit
 return hit
def in_poly(x,y,polys):
 return any(inside(x,y,p[0]) and not any(inside(x,y,h) for h in p[1:]) for p in polys)
with gzip.open(root/'map/regions.json.gz','rt') as rf:region=json.load(rf)
city=next((x['polygons'] for x in region['towns'] if x['name'].lower()=='rochester'),[])
candidates={}
found={a:{'mapped':set(),'cityMapped':set(),'host':set(),'cityHost':set()} for a in ('fire_station','police')}
def allowed(t):
 return t.get('access') not in ('no','private') and not any(t.get(k) for k in ('disused','abandoned','demolished','disused:amenity','abandoned:amenity','demolished:amenity'))
for file in (root/'map/chunks').glob('*.json.gz'):
 with gzip.open(file,'rt') as f:d=json.load(f)
 feats=d.get('features',[])
 civic=[f for f in feats if f.get('tags',{}).get('amenity') in found and allowed(f['tags']) and f.get('points')]
 if not civic:continue
 buildings=[f for f in feats if f.get('kind')=='building' and len(f.get('points',[]))>=3 and allowed(f.get('tags',{}))]
 for feat in civic:
  t=feat['tags'];a=t['amenity'];pts=feat['points'];x=sum(p[0] for p in pts)/len(pts);y=sum(p[1] for p in pts)/len(pts)
  if not in_poly(x,y,region['outline']):continue
  item=found[a];item['mapped'].add(feat['id']);in_city=in_poly(x,y,city)
  if in_city:item['cityMapped'].add(feat['id'])
  host=next((h for h in buildings if h['id']==feat['id']),None) or next((h for h in buildings if inside(x,y,h['points'])),None)
  if host and host.get('tags',{}).get('amenity',a)==a:
   item['host'].add(host['id'])
   if in_city:item['cityHost'].add(host['id'])
   if a=='fire_station' and host['id'] not in candidates:
    if len(host['points'])>=4:
     candidates[host['id']]={'points':host['points'],'city':in_city,'direct':host.get('tags',{}).get('amenity')=='fire_station'}
counts={a:{k:len(s) for k,s in sets.items()} for a,sets in found.items()}
print('Existing mapped civic features and eligible host footprint IDs (aggregate only, not station inventory):',counts,flush=True)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':900,'height':560});p.on('pageerror',lambda e:errors.append(getattr(e,'stack',str(e))))
 try:
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  p.wait_for_function('window.roc3d?.me?.ready&&window.roc3d.ow()&&!window.roc3d.shell()?.opaqueMenu',timeout=300000)
  data=p.evaluate("""async v=>{const [T,C,S]=await Promise.all([import('./vendor/three.module.min.js?v='+v),import('./city_places.js?v='+v),import('./signs3d.js?v='+v)]);
  const ring=x=>[[x,0],[x+8,0],[x+8,6],[x,6],[x,0]],features=['fire_station','police'].map((amenity,i)=>({id:'qa-'+i,kind:'building',points:ring(i*10),tags:{amenity}})),hosts=features.map(f=>({id:f.id,ring:f.points,top:6,tags:f.tags}));
  const plaques=C.civicExteriorBoards(features,hosts,[-1,-1,30,30],()=>0);
  const scene=new T.Scene();scene.background=new T.Color(0xb2bfd0);scene.add(new T.HemisphereLight(0xffffff,0x837a6f,2.4));const sun=new T.DirectionalLight(0xfff2df,3.0);sun.position.set(4,8,6);scene.add(sun);
  for(let i=0;i<2;i++){const block=new T.Mesh(new T.BoxGeometry(8,6,6),new T.MeshStandardMaterial({color:i?0xa29887:0x8c5442,roughness:.85}));block.position.set(4+i*10,3,-3);scene.add(block);const plan=C.civicFacadePanels(i?'POLICE DEPARTMENT':'FIRE STATION',8,6);for(const d of plan){const detail=new T.Mesh(new T.BoxGeometry(d.w,d.h,d.depth),new T.MeshStandardMaterial({color:d.color,roughness:.82}));detail.position.set(i*10+d.t,d.z,d.depth/2);scene.add(detail);}}
  const sign=S.signMesh(plaques,{low:true});scene.add(sign.root);const camera=new T.PerspectiveCamera(42,900/560,.1,100);camera.position.set(9,4,20);camera.lookAt(9,3,-3);
  const renderer=window.roc3d.renderer;renderer.setPixelRatio(1);renderer.setSize(900,560,false);renderer.render(scene,camera);const png=renderer.domElement.toDataURL('image/png').split(',')[1];const result={labels:plaques.map(s=>s.text),triangles:renderer.info.render.triangles,png};sign.dispose();return result;}""",v)
  (out/'fixture.png').write_bytes(base64.b64decode(data.pop('png')));assert data['labels']==['FIRE STATION','POLICE DEPARTMENT'] and data['triangles']>0 and not errors
  (out/'report.json').write_text(json.dumps({'aggregateMappedFeatures':counts,'fixture':data,'errors':errors},indent=2))
  # Capture the real streamed map geometry in the ordinary outdoor renderer.
  # Use several already-mapped candidate buildings, saving only generic
  # representative visual evidence, not coordinates or identifying data.
  actual=False
  for choice in sorted(candidates.values(),key=lambda c:(not c['city'],not c['direct']))[:5]:
   pts=choice['points']
   x=sum(a[0] for a in pts)/len(pts);y=sum(a[1] for a in pts)/len(pts)
   try:
    p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&hold=1&fresh=1&review={x:.5f},{y:.5f}',wait_until='domcontentloaded',timeout=120000)
    p.wait_for_function("window.roc3d?.me?.ready&&window.roc3d.chunks&&[...window.roc3d.chunks.values()].some(c=>c.group?.userData?.civicFacadePanelCount>0)",timeout=90000)
    snap=p.evaluate("""({x,y})=>{const R=window.roc3d,C=R.camera,z=R.groundAt(x,y);const views=[];
      for(const [dx,dy] of [[17,17],[-17,17],[-17,-17],[17,-17]]){C.position.set(x+dx,z+5,-y-dy);C.lookAt(x,z+2.5,-y);C.updateMatrixWorld(true);R.renderReview();views.push(R.renderer.domElement.toDataURL('image/png').split(',')[1]);}
      return {views,count:[...R.chunks.values()].reduce((n,c)=>n+(c.group?.userData?.civicFacadePanelCount||0),0)};}""",{'x':x,'y':y})
    for i,im in enumerate(snap['views']):(out/f'mapped-exterior-{i}.png').write_bytes(base64.b64decode(im))
    data['mappedPanels']=snap['count'];actual=True;break
   except Exception as exc:
    print('Mapped sample did not meet readiness/render guard:',type(exc).__name__,flush=True);continue
  data['mappedExteriorCaptured']=actual
  (out/'report.json').write_text(json.dumps({'aggregateMappedFeatures':counts,'fixture':data,'errors':errors},indent=2))
  assert actual,'No compatible mapped exterior captured'
  assert not errors,errors
 finally:b.close();server.shutdown()
