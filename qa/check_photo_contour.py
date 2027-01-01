"""Matched actual regional renderer, same frame and exact published prior car
art versus candidate. Uses the production vehicleModel, chassis support,
shadow and door geometry. Normal input drive/boarding test runs separately.
"""
import base64,json,os,shutil,socket,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path('work/main-fixture').resolve()
base=Path('work/live').resolve()
out=Path('qa-photo-contour-output');out.mkdir(exist_ok=True)
# Copy only prior vehicle modules beside candidate. They import the exact same
# map/weather/rendering modules, so both samples use one identical live world.
for name in ['car_core','car3d','vehicles']:
    text=(base/(name+'.js')).read_text()
    for dep in ['car_core','car3d']:
        text=text.replace('./'+dep+'.js','./qa-before-'+dep+'.js')
    (root/('qa-before-'+name+'.js')).write_text(text)
raw=json.loads((root/'release.json').read_text());version=raw['version']
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(root)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
models={'sedanM':'sedan'}
def run(browser):
    page=browser.new_page(viewport={'width':1100,'height':700},device_scale_factor=1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
        page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000)
        page.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'Car art QA'},['Car art QA'])")
        page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
        fixture=page.evaluate("""()=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,x=-663.6000427178961,y=538.1378709830383,h=2.5160638468652166,z=R.vehicleGroundAt(x,y,c.z+.6);
            if(!Number.isFinite(z)||R.water.waterAt(x,y))throw Error('invalid road fixture');
            Object.assign(c,{x:x-24,y:y-24,z,heading:h});R.clock().running=false;R.clock().hour=13.5;
            R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
            return {x,y,z,h};}""")
        page.wait_for_timeout(2500);shots=[]
        for name,kind in models.items():
            records=page.evaluate("""async({name,kind,version,f})=>{
              const R=roc3d,THREE=await import('./vendor/three.module.min.js?v='+version),
                cores=[await import('./qa-before-car_core.js?v='+version),await import('./car_core.js?v='+version)],
                makers=[await import('./qa-before-vehicles.js?v='+version),await import('./vehicles.js?v='+version)];
              const v=Array.from({length:10000},(_,i)=>i).find(i=>cores[1].bodyFor(kind,i)===name);
              if(v===undefined)throw Error('missing variant '+name);
              const colors={sedanM:0x426075,crossover:0x82949b,pickup:0x374d72,hatch:0x8d3f36};
              const warm=makers[1].vehicleModel(kind,colors[name],v,{low:true,parked:false,driver:'player',far:false});
              const maps=[];warm.traverse(o=>{if(o.material?.map)maps.push(o.material.map);});
              const deadline=performance.now()+16000;
              while(maps.some(m=>!m.image||m.image.complete===false)&&performance.now()<deadline)await new Promise(r=>setTimeout(r,60));
              if(maps.some(m=>!m.image))throw Error('car optic image decode failed');
              warm.userData.disposeDoor();warm.userData.disposeGroundContact();
              return [0,1].map(i=>{
                const c=makers[i].vehicleModel(kind,colors[name],v,{low:true,parked:false,driver:'player',far:false});
                if(c.userData.body!==name)throw Error('variant mismatch '+name);
                c.userData.driver.visible=false;
                const D=c.userData.dims,p=new THREE.Vector3(f.x,f.z,-f.y);c.position.copy(p);c.rotation.y=f.h+Math.PI/2;R.scene.add(c);c.updateMatrixWorld(true);
                const cam=new THREE.PerspectiveCamera(40,1100/700,.06,R.camera.far);
                const locate=(v)=>c.localToWorld(new THREE.Vector3(...v));
                const draw=(offset,look,metrics=false)=>{
                  cam.position.copy(locate(offset));cam.lookAt(locate(look));cam.updateMatrixWorld();R.renderer.render(R.scene,cam);
                  const entry={image:R.renderer.domElement.toDataURL('image/png').split(',')[1],calls:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles};
                  if(metrics){c.visible=false;R.renderer.render(R.scene,cam);entry.backgroundCalls=R.renderer.info.render.calls;entry.backgroundTriangles=R.renderer.info.render.triangles;entry.vehicleCalls=entry.calls-entry.backgroundCalls;entry.vehicleTriangles=entry.triangles-entry.backgroundTriangles;c.visible=true;}
                  return entry;
                };
                const scale=D.len/4.6,front=draw([3.30*scale,1.95,4.10*scale],[0,D.height*.48,.06],true),
                  rear=draw([3.35*scale,1.84,-4.00*scale],[0,D.height*.5,0]),side=draw([4.6*scale,1.54,.21],[0,D.height*.53,.05]);
                const eye=c.userData.eye,interior=draw([eye[0],eye[1]+.015,eye[2]-.20],[eye[0]-.04,eye[1]-.30,eye[2]+1.22]);
                c.userData.setDoor(.92);c.updateMatrixWorld(true);
                const door=draw([2.25,D.height*.91,0],[.03,D.height*.56,.20]);
                c.userData.setDoor(0);R.scene.remove(c);c.userData.disposeDoor();c.userData.disposeGroundContact();
                const body=[0,1].map(detail=>Object.values(cores[i].buildCar(name,{detail}).groups).reduce((n,g)=>n+g.position.length/9,0));
                return {label:i?'after':'before',name,front,rear,side,interior,door,body,dims:D,eye:c.userData.eye,doorProfile:c.userData.doorProfile,wheels:c.userData.wheels.map(w=>w.position.toArray())};
              })
            }""",{'name':name,'kind':kind,'version':version,'f':fixture})
            for record in records:
                for view in ['front','rear','side','interior','door']:
                    shot=record[view];(out/f"{record['label']}-{name}-{view}.png").write_bytes(base64.b64decode(shot.pop('image')))
                shots.append(record);print(record,flush=True)
            a,b=records
            assert all(a[k]==b[k] for k in ['dims','eye','doorProfile','wheels']) and all(y<=x for x,y in zip(a['body'],b['body'])),(a,b)
            assert b['front']['vehicleCalls']-a['front']['vehicleCalls']<=1,(a,b)
            # Stabilized actual scene in a single JS tick, before/after. Retain
            # environment draw counts as measured, not a false laptop FPS claim.
            assert a['front']['backgroundCalls']==b['front']['backgroundCalls'],(a,b)
        assert not errors,errors
        return {'fixture':fixture,'shots':shots,'pageErrors':errors}
    except:
        page.screenshot(path=str(out/'failure.png'));print('page errors',errors,flush=True);raise
    finally:page.close()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        try:result=run(browser)
        finally:browser.close()
    (out/'metrics.json').write_text(json.dumps(result,indent=2))
finally:server.terminate()
