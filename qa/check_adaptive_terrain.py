"""Matched actual browser terrain views. Same map bytes, same camera/season/time;
candidate differs only by the authored terrain/shading patch. No fabricated views."""
import base64,json,pathlib,threading,http.server,shutil,math
from functools import partial
from PIL import Image,ImageDraw,ImageChops
from playwright.sync_api import sync_playwright
out=pathlib.Path('qa-native-terrain');out.mkdir(exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def serve(root):
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root.resolve())))
 threading.Thread(target=server.serve_forever,daemon=True).start();return server,f'http://127.0.0.1:{server.server_port}/'
servers=[serve(pathlib.Path('work/base-source/work/main-fixture')),serve(pathlib.Path('work/main-fixture'))]
# North Clinton railway corridor from mapped road/rail intersection,
# a second rail underpass, and the Inner Loop mapped retaining-wall trench.
views=[
 {'name':'North Clinton approach','x':-1000,'y':1154,'lx':-1024,'ly':1192,'h':2.1,'targetH':2.6},
 {'name':'North Street railway','x':-275,'y':1530,'lx':-257,'ly':1570,'h':3.2,'targetH':2.3},
 {'name':'Inner Loop trench','x':-880,'y':962,'lx':-925,'ly':956,'h':2.3,'targetH':2.3}]
errors=[];report=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 try:
  for k,view in enumerate(views):
   pair=[];fixed=None
   for version,(server,url) in enumerate(servers):
    p=b.new_page(viewport={'width':960,'height':576},device_scale_factor=1)
    p.on('pageerror',lambda e:errors.append(getattr(e,'stack',str(e))))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
    p.goto(url+f'?quality=low&hold=1&fresh=1&review={view["x"]:.5f},{view["y"]:.5f}',wait_until='domcontentloaded',timeout=120000)
    p.wait_for_function("()=>{const R=window.roc3d,S=R?.stream();return R?.me?.ready&&S?.target?.size>=9&&[...S.target].every(t=>S.cache.has(t)&&R.chunks.get(t)?.group)&&S.pending.size===0}",timeout=240000)
    data=p.evaluate("""({v,fixed})=>{const R=window.roc3d,C=R.camera,W=R.weather();
     if(R.clock())R.clock().running=false;
     if(W){W.sky=null;W.set({...R.shell()?.settings,weather:'sun',time:'day',season:'summer',clock:'frozen'});W.tick(.02);}
     const z=fixed?.z??(R.groundAt(v.x,v.y)+v.h),lookZ=fixed?.lookZ??(R.groundAt(v.lx,v.ly)+v.targetH);
     C.position.set(v.x,z,-v.y);C.lookAt(v.lx,lookZ,-v.ly);C.fov=65;C.updateProjectionMatrix();C.updateMatrixWorld(true);
     const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
     R.renderReview();
     const cells=[...R.chunks.values()].reduce((s,c)=>s+(c.group?.userData?.adaptiveTerrainCells||0),0);
     const ground=[];for(let i=0;i<7;i++){const x=v.x+(v.lx-v.x)*i/6,y=v.y+(v.ly-v.y)*i/6;ground.push([R.groundAt(x,y),R.walkGround(x,y),R.vehicleGroundAt(x,y)]);}
     return {png:R.renderer.domElement.toDataURL('image/png').split(',')[1],z,lookZ,cells,ground,calls:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,tiles:[...R.stream().target]};}""",{'v':view,'fixed':fixed})
    if fixed is None:fixed={'z':data['z'],'lookZ':data['lookZ']}
    raw=base64.b64decode(data.pop('png'));assert len(raw)>20000
    (out/f'{k}-{version}.png').write_bytes(raw);pair.append(data);p.close()
   assert pair[0]['z']==pair[1]['z'] and pair[0]['lookZ']==pair[1]['lookZ'] and pair[0]['tiles']==pair[1]['tiles'],pair
   assert pair[1]['cells']<=384*9 and pair[1]['cells']>0,pair
   assert all(math.isfinite(z) for d in pair for v in d['ground'] for z in v),pair
   # Cost of adaptive tessellation bounded by its marked cells; the road
   # overlays can also split along the same source planes, so report totals.
   images=[Image.open(out/f'{k}-{v}.png').convert('RGB') for v in range(2)]
   sheet=Image.new('RGB',(1920,602),'#161b24');d=ImageDraw.Draw(sheet)
   for j,label in enumerate(['Before','After']):d.text((j*960+8,6),view['name']+' — '+label,fill='white');sheet.paste(images[j],(j*960,26))
   sheet.save(out/f'{k}-paired.jpg',quality=94)
   pair[1]['changedPixels']=sum(1 for px in ImageChops.difference(*images).getdata() if max(px)>4)
   report.append({'view':view['name'],'pair':pair})
   print(json.dumps(report[-1]),flush=True)
  assert not errors,errors
 finally:
  (out/'report.json').write_text(json.dumps({'views':report,'errors':errors},indent=2))
  b.close()
  for s,u in servers:s.shutdown()
