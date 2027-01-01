"""Every registered road body at close detail, in the actual regional Low
renderer. Four bounded shards, all IDs rendered, articulated doors tested.
Contact sheets are made only from captured game canvas images.
"""
import base64,io,json,math,os,shutil,socket,subprocess,sys
from pathlib import Path
from PIL import Image,ImageFont,ImageDraw
from playwright.sync_api import sync_playwright
shard=int(sys.argv[1]);shards=4
site=Path('work/main-fixture').resolve()
out=Path('qa-full-road-catalog-output');out.mkdir(exist_ok=True)
version=json.loads((site/'release.json').read_text())['version']
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
font=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
def sheet(rows,k):
    w,h=1400,96+len(rows)*275;canvas=Image.new('RGB',(w,h),'#14242b');d=ImageDraw.Draw(canvas)
    d.text((20,15),'ROC BOTTOM · FULL ROAD CAR CATALOG',font=font(27),fill='#f2eee0')
    d.text((20,52),f'Actual regional Low game canvas · shard {shard+1}/{shards} · sheet {k+1} · front/rear',font=font(18),fill='#c9d7d9')
    for j,row in enumerate(rows):
        y=91+j*275
        d.text((22,y),f"{row['label']}  [{row['name']}]",font=font(21),fill='#f0d48a')
        for i,key in enumerate(['front','rear']):
            a=row[key];im=Image.open(io.BytesIO(base64.b64decode(a))).convert('RGB');im.thumbnail((670,240))
            x=20+690*i;canvas.paste(im,(x+(670-im.width)//2,y+27))
    canvas.save(out/f'catalog-shard-{shard+1}-sheet-{k+1}.jpg',quality=89)
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':850,'height':520},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
      page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
      page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
      page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000)
      page.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'Car catalog QA'},['Car catalog QA'])")
      page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
      fixture=page.evaluate("""()=>{const R=roc3d,O=R.ow(),c=O.car,x=-663.6000427178961,y=538.1378709830383,h=2.5160638468652166,z=R.vehicleGroundAt(x,y,c.z+.6);
         if(!Number.isFinite(z)||R.water.waterAt(x,y))throw Error('invalid fixture');Object.assign(c,{x:x-24,y:y-24,z,heading:h});R.clock().running=false;R.clock().hour=13.5;
         R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});return {x,y,z,h};}""")
      page.wait_for_timeout(2500)
      keys=page.evaluate("""async v=>{const m=await import('./car_core.js?v='+v);return Object.keys(m.BODIES)}""",version)
      assert len(keys)==158 and len(set(keys))==158,keys
      selected=keys[shard::shards];results=[];pending=[]
      for name in selected:
        result=page.evaluate("""async({name,version,f})=>{
          const R=roc3d,THREE=await import('./vendor/three.module.min.js?v='+version),core=await import('./car_core.js?v='+version),{vehicleModel}=await import('./vehicles.js?v='+version);
          const spec=core.BODIES[name],demo=core.demoCar(name),kind=demo?.kind??Object.keys(core.STYLES).find(k=>core.STYLES[k].some(([n])=>n===name));
          const variant=demo?.variant??Array.from({length:10000},(_,i)=>i).find(i=>core.bodyFor(kind,i)===name);
          if(variant===undefined||!kind)throw Error('invalid model '+name);
          const c=vehicleModel(kind,0x71818e,variant,{low:true,far:false,parked:false,driver:'player'});
          if(c.userData.body!==name)throw Error('wrong body '+c.userData.body);c.userData.driver.visible=false;
          const D=c.userData.dims,p=new THREE.Vector3(f.x,f.z,-f.y);c.position.copy(p);c.rotation.y=f.h+Math.PI/2;R.scene.add(c);c.updateMatrixWorld(true);
          const cam=new THREE.PerspectiveCamera(40,850/520,.06,R.camera.far),locate=v=>c.localToWorld(new THREE.Vector3(...v)),
           draw=(from,look)=>{cam.position.copy(locate(from));cam.lookAt(locate(look));cam.updateMatrixWorld(true);R.renderer.render(R.scene,cam);return R.renderer.domElement.toDataURL('image/jpeg',.86).split(',')[1]};
          const s=D.len/4.6,front=draw([3.3*s,1.88,4.1*s],[0,D.height*.51,.05]),rear=draw([3.35*s,1.84,-4.0*s],[0,D.height*.5,0]);
          let tris=0,draws=0;c.traverseVisible(o=>{if(o.isMesh){draws++;tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3}});
          c.userData.setDoor(.92);const hinge=c.getObjectByName('driver-door-hinge');
          let moved=0;hinge.traverseVisible(o=>{if(o.isMesh&&!o.userData.doorInner)moved+=o.geometry.attributes.position.count/3});
          if(moved<50||!hinge.visible||Math.abs(hinge.rotation.y)<.7)throw Error('empty door '+name);
          const profile=c.userData.doorProfile;if(!Object.values(profile).every(Number.isFinite)||profile.front<=profile.rear)throw Error('invalid door '+name);
          c.userData.setDoor(0);if(hinge.visible)throw Error('door failed to close '+name);
          R.scene.remove(c);c.userData.disposeDoor();c.userData.disposeGroundContact();
          return {name,label:spec.label,front,rear,dims:D,tris,draws,doorVertices:moved,art:core.VEHICLE_ART[name]?.catalog?'profile':'hero'};
        }""",{'name':name,'version':version,'f':fixture})
        pending.append(result.copy())
        result.pop('front');result.pop('rear');results.append(result)
        print(result,flush=True)
        if len(pending)==8 or name==selected[-1]:sheet(pending,(len(results)-1)//8);pending=[]
      assert not errors,errors
      assert [r['name'] for r in results]==selected
      (out/f'catalog-shard-{shard+1}.json').write_text(json.dumps({'fixture':fixture,'catalogTotal':len(keys),'shard':shard,'keys':selected,'results':results,'pageErrors':errors},indent=2))
    except:
      page.screenshot(path=str(out/'failure.png'));print('page errors',errors,flush=True);raise
    finally:browser.close()
finally:server.terminate()
