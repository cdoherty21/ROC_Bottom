"""Render the actual officer factory and current skinned wardrobe in the game."""
import base64,json,pathlib,shutil,threading,http.server
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();candidate=root/'work/main-fixture';out=root/'qa-patrol-officers';out.mkdir(exist_ok=True)
version=json.loads((candidate/'release.json').read_text())['version']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(candidate)));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1120,'height':700},device_scale_factor=1);errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("""async v=>{const H=await import('./humanoid.js?v='+v);return roc3d?.me?.ready&&H.humanoidReady()&&roc3d.ow()?.car?.placed&&!!roc3d.clock()&&!!roc3d.weather()&&!roc3d.shell()?.opaqueMenu}""",arg=version,timeout=300000)
  result=page.evaluate("""async v=>{
    const R=roc3d,T=await import('./vendor/three.module.min.js'),O=await import('./open_world.js?v='+v);
    R.clock().running=false;
    const w=R.weather();w.set({...R.shell().settings,weather:'sun',time:'day',season:'summer'});w.setSky({a:'day',b:'day',t:0});
    const origin=R.camera.position.clone(),g=new T.Group();g.position.copy(origin);g.position.y-=1.5;
    const actors=[];
    for(let i=0;i<4;i++){
      const agency=i<2?'city':'state',model=O.officerModel(i,agency);g.add(model);
      model.position.set((i-1.5)*.78,0,0);model.rotation.y=Math.PI;
      const names=[];let skins=0;model.traverse(x=>{if(x.name)names.push(x.name);if(x.isSkinnedMesh)skins++});
      actors.push({agency:model.userData.patrolAgency,names,skins});
      model.userData.anim.update(.1,{speed:0,grounded:true,vz:0,heading:0});
    }
    R.scene.add(g);R.camera.position.copy(g.position).add(new T.Vector3(0,1.1,-4.5));R.camera.lookAt(g.position.clone().add(new T.Vector3(0,1,0)));
    R.camera.fov=48;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
    R.renderer.setRenderTarget(null);R.renderer.render(R.scene,R.camera);
    return {actors,png:R.renderer.domElement.toDataURL('image/png').split(',')[1]};
  }""",version)
  (out/'officers.png').write_bytes(base64.b64decode(result.pop('png')))
  print(result,errors,flush=True)
  assert all(a['skins']>0 for a in result['actors']) and not errors
  for i,a in enumerate(result['actors']):
   assert a['agency']==('city' if i<2 else 'state')
   assert ('garment:'+('cityPatrol' if i<2 else 'statePatrol')) in a['names']
   if i<2: assert 'patrol-label' in a['names']
 finally:browser.close();server.shutdown()
