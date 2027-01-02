"""Actual game entry plus every packed logical asset and representative GLTFLoader."""
import hashlib,json,pathlib,shutil,threading,http.server,base64
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();site=root/'work/main-fixture';out=root/'qa-storage';out.mkdir(exist_ok=True)
report=json.loads((root/'qa-prop-pack.json').read_text());registry=report['registry']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(site)));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1120,'height':700},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("()=>roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!!roc3d.clock()&&!roc3d.shell()?.opaqueMenu",timeout=300000)
  result=page.evaluate("""async registry=>{
   let count=0,bytes=0;
   for(const [name,proof] of Object.entries(registry)){
     const r=await fetch(new Request(ROC.url('/api/prop/'+name)));
     if(!r.ok)throw Error('Missing logical asset '+name);
     const b=await r.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
     if(b.byteLength!==proof.bytes||hash!==proof.sha256)throw Error('Decoded bytes mismatch '+name);
     count++;bytes+=b.byteLength;
   }
   const v=(await (await fetch('release.json')).json()).version;const {GLTFLoader}=await import('./vendor/three_addons.js?v='+v);const loader=new GLTFLoader();
   const manifest=await (await fetch('/api/props')).json();const checked=[];
   for(const name of [manifest.roles.lamp,manifest.roles.power_pole,manifest.humanoid,manifest.people['characters/Superhero_Male.glb']]){
     const model=await loader.loadAsync(name);let meshes=0;model.scene.traverse(o=>{if(o.isMesh)meshes++;});if(!meshes&&!model.animations.length)throw Error('Failed actual glTF '+name);
     checked.push({name,meshes,clips:model.animations.length});model.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const mat of (Array.isArray(o.material)?o.material:[o.material])){for(const v of Object.values(mat))if(v?.isTexture)v.dispose();mat.dispose();}}});
   }
   return {count,bytes,checked,gameReady:roc3d.me.ready};
  }""",registry)
  assert result['count']==len(registry) and result['gameReady'] and not errors, (result,errors)
  page.screenshot(path=str(out/'actual-free-roam.png'))
  (out/'result.json').write_text(json.dumps({'transport':report,'browser':result,'errors':errors},indent=2)); print('ACTUAL PROP PACK',json.dumps({'transport':{k:v for k,v in report.items() if k!='registry'},'browser':result,'errors':errors}),flush=True)
 finally:
  browser.close();server.shutdown()
