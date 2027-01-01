"""Matched views in the production regional scene, actual carModel mesh and materials.
The three-quarter cameras are measurement cameras; boarding/movement check runs
separately using normal input. No standalone mock scene or altered paint defaults.
"""
import base64,json,os,shutil,socket,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('work').resolve()
out=Path('qa-road-car-art-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(root)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
models=['sedanM','crossover','pickup','hatch']
def run(browser,site,label):
    page=browser.new_page(viewport={'width':1100,'height':700},device_scale_factor=1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    raw=json.loads((root/site/'release.json').read_text());version=raw['version']
    try:
        page.goto(f'http://127.0.0.1:{port}/{site}/?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
        page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000)
        page.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'Car art QA'},['Car art QA'])")
        page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180000)
        fixture=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,x=-663.6000427178961,y=538.1378709830383,h=2.5160638468652166,z=r.vehicleGroundAt(x,y,c.z+.6);
            if(!Number.isFinite(z)||r.water.waterAt(x,y))throw Error('invalid road fixture');
            Object.assign(c,{x:x-24,y:y-24,z,heading:h});r.clock().running=false;
            r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});return {x,y,z,h};}""")
        page.wait_for_timeout(1200)
        shots=[]
        for name in models:
            record=page.evaluate("""async({name,version,f})=>{
              const R=roc3d,THREE=await import('./vendor/three.module.min.js?v='+version),{carModel}=await import('./car3d.js?v='+version),{buildCar}=await import('./car_core.js?v='+version);
              const c=carModel(name,({sedanM:0x426075,crossover:0x82949b,pickup:0x374d72,hatch:0x8d3f36})[name],5,{low:true,parked:false,driver:'player',far:false});
              c.userData.driver.visible=false;
              const D=c.userData.dims,p=new THREE.Vector3(f.x,f.z,-f.y);
              c.position.copy(p);c.rotation.y=f.h+Math.PI/2;R.scene.add(c);c.updateMatrixWorld(true);
              const cam=new THREE.PerspectiveCamera(37,1100/700,.045,500);
              const locate=(v)=>c.localToWorld(new THREE.Vector3(...v));
              const draw=(offset,look)=>{cam.position.copy(locate(offset));cam.lookAt(locate(look));cam.updateMatrixWorld();R.renderer.render(R.scene,cam);return {image:R.renderer.domElement.toDataURL('image/png').split(',')[1],calls:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles};};
              const scale=D.len/4.6,front=draw([5.15*scale,2.22,5.8*scale],[0,D.height*.47,.08]),rear=draw([5.15*scale,2.12,-5.65*scale],[0,D.height*.47,0]);
              c.userData.setDoor(.96);c.updateMatrixWorld(true);
              const interior=draw([1.65,D.height*.82,.24],[.08,D.height*.59,Math.max(.36,D.len*.17)]);
              c.userData.setDoor(0);R.scene.remove(c); c.userData.disposeDoor();
              const body=[0,1].map(detail=>Object.values(buildCar(name,{detail}).groups).reduce((n,g)=>n+g.position.length/9,0));
              return {name,front,rear,interior,body,dims:D};
            }""",{'name':name,'version':version,'f':fixture})
            for view in ['front','rear','interior']:
                shot=record[view];(out/f'{label}-{name}-{view}.png').write_bytes(base64.b64decode(shot.pop('image')))
            shots.append(record);print(label,record,flush=True)
        assert not errors,errors
        return {'fixture':fixture,'shots':shots,'pageErrors':errors}
    finally:page.close()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        try: result={label:run(browser,site,label) for label,site in [('before','live'),('after','main-fixture')]}
        finally: browser.close()
    a,b=result['before'],result['after']
    assert a['fixture']==b['fixture'],(a['fixture'],b['fixture'])
    for x,y in zip(a['shots'],b['shots']):
        assert x['dims']==y['dims'] and y['body'][0]<=3600 and y['body'][1]<22000,(x,y)
        assert y['front']['calls']-x['front']['calls']<=5,(x,y)
    (out/'metrics.json').write_text(json.dumps(result,indent=2))
finally:server.terminate()
