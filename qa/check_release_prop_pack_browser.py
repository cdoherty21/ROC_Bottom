"""Actual game entry plus every packed logical asset and representative GLTFLoader."""
import hashlib,json,pathlib,shutil,threading,http.server,base64
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();site=root/'work/main-fixture';out=root/'qa-storage';out.mkdir(exist_ok=True)
report=json.loads((root/'qa-prop-pack.json').read_text());registry=report['registry']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def end_headers(self):
  self.send_header('Access-Control-Allow-Origin','*');super().end_headers()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(site)));threading.Thread(target=server.serve_forever,daemon=True).start()
baseline=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root/'work/live')));threading.Thread(target=baseline.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1120,'height':700},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("()=>roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!!roc3d.clock()&&!roc3d.shell()?.opaqueMenu",timeout=300000)
  result=page.evaluate("""async ({registry,base})=>{
   let count=0,bytes=0,times=[];
   for(const [name,proof] of Object.entries(registry)){
     const rawStart=performance.now(),rawResponse=await fetch(base+'/map/props/'+name),raw=await rawResponse.arrayBuffer(),rawMs=performance.now()-rawStart;
     if(!rawResponse.ok||raw.byteLength!==proof.bytes)throw Error('Missing baseline '+name);
     const started=performance.now(),r=await fetch(new Request(ROC.url('/api/prop/'+name)));
     if(!r.ok)throw Error('Missing logical asset '+name);
     const b=await r.arrayBuffer(),packedMs=performance.now()-started,hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
     if(b.byteLength!==proof.bytes||hash!==proof.sha256)throw Error('Decoded bytes mismatch '+name);
     count++;bytes+=b.byteLength;times.push({name,rawMs,packedMs});
   }
   // Exercise the bundled non-native prop decoder without altering game globals
   // during initial map load. Older whole-game support is not claimed here.
   const first=Object.entries(registry)[0],descriptor=Object.getOwnPropertyDescriptor(window,'DecompressionStream');
   let fallback=false;
   try{Object.defineProperty(window,'DecompressionStream',{value:undefined,configurable:true,writable:true});
       const test=await (await fetch(new Request(ROC.url('/api/prop/'+first[0])))).arrayBuffer();
       const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',test)),n=>n.toString(16).padStart(2,'0')).join('');
       fallback=h===first[1].sha256;if(!fallback)throw Error('Non-native transport mismatch');
   }finally{if(descriptor)Object.defineProperty(window,'DecompressionStream',descriptor);else delete window.DecompressionStream;}
   const v=(await (await fetch('release.json')).json()).version;const {GLTFLoader}=await import('./vendor/three_addons.js?v='+v);const loader=new GLTFLoader();
   const manifest=await (await fetch('/api/props')).json();const checked=[];
   for(const name of [manifest.roles.lamp,manifest.roles.power_pole,manifest.humanoid,manifest.people['characters/Superhero_Male.glb']]){
     const model=await loader.loadAsync(name);let meshes=0;model.scene.traverse(o=>{if(o.isMesh)meshes++;});if(!meshes&&!model.animations.length)throw Error('Failed actual glTF '+name);
     checked.push({name,meshes,clips:model.animations.length});model.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const mat of (Array.isArray(o.material)?o.material:[o.material])){for(const v of Object.values(mat))if(v?.isTexture)v.dispose();mat.dispose();}}});
   }
   return {count,bytes,checked,times,fallback,gameReady:roc3d.me.ready};
  }""",{"registry":registry,"base":f"http://127.0.0.1:{baseline.server_port}"})
  assert result['count']==len(registry) and result['gameReady'] and not errors, (result,errors)
  page.screenshot(path=str(out/'actual-free-roam.png'))
  # Controlled transport timing: close GPU-heavy game first. Same browser and
  # local servers, no 3D frame contention, alternating request order and no HTTP cache.
  page.close()
  version=json.loads((site/'release.json').read_text())['version']
  (site/'roc-prop-benchmark.html').write_text('<!doctype html><title>Transport QA</title><div id="loading"></div><script src="static_api.js?v='+version+'"></script>')
  bench=browser.new_page()
  bench.goto(f'http://127.0.0.1:{server.server_port}/roc-prop-benchmark.html',wait_until='load',timeout=120000)
  measurement=bench.evaluate("""async ({registry,base})=>{
   const samples=[];let bytes=0;
   const run=async(url,want)=>{const start=performance.now(),r=await fetch(new Request(url,{cache:'no-store'})),data=await r.arrayBuffer();if(!r.ok||data.byteLength!==want)throw Error('Benchmark wrong bytes '+url);return performance.now()-start;};
   for(let repeat=0;repeat<2;repeat++)for(const [name,proof] of Object.entries(registry)){
    const raw=base+'/map/props/'+name,packed=ROC.url('/api/prop/'+name);
    let rawMs,packedMs;if((repeat+samples.length)%2){packedMs=await run(packed,proof.bytes);rawMs=await run(raw,proof.bytes);}else{rawMs=await run(raw,proof.bytes);packedMs=await run(packed,proof.bytes);}
    samples.push({name,repeat,rawMs,packedMs});bytes+=proof.bytes;
   }
   const version=await (await fetch(new Request('release.json'))).json();
   if(!version.version)throw Error('Ordinary Request regression');
   return {samples,decodedBytes:bytes};
  }""",{"registry":registry,"base":f"http://127.0.0.1:{baseline.server_port}"})
  (out/'result.json').write_text(json.dumps({'transport':report,'browser':result,'controlled':measurement,'errors':errors},indent=2)); print('ACTUAL PROP PACK',json.dumps({'transport':{k:v for k,v in report.items() if k!='registry'},'browser':result,'controlled':measurement,'errors':errors}),flush=True)
 finally:
  browser.close();server.shutdown();baseline.shutdown()
