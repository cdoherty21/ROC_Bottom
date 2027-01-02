"""Load actual ROC Bottom and capture the real runtime car factory at matched viewpoints."""
import base64,json,shutil,socket,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
site=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with socket.socket() as s:
    s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page=b.new_page(viewport={'width':900,'height':640});errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' and 'WebGLProgram' in m.text else None)
        page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded')
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
        page.locator('#gs-free-roam').click()
        page.wait_for_function('roc3d?.me?.ready&&!roc3d.shell()?.opaqueMenu',timeout=240000)
        result=page.evaluate("""async()=>{
          const version=(await fetch('./release.json').then(r=>r.json())).version;
          const T=await import('./vendor/three.module.min.js?v='+version);
          const {vehicleModel}=await import('./vehicles.js?v='+version);
          const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(640,420,false);
          const data=[];
          for(const variant of [0,1,2,3]){
            const car=vehicleModel('police',0x16213a,variant,{low:true,far:false});
            const stage=new T.Scene();stage.background=new T.Color(0x888d95);
            stage.add(new T.HemisphereLight(0xffffff,0x5b5250,2),car);
            const light=new T.DirectionalLight(0xffffff,2.2);light.position.set(4,7,8);stage.add(light);
            const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:0x45474b,roughness:1}));floor.rotation.x=-Math.PI/2;stage.add(floor);
            const cam=new T.PerspectiveCamera(33,640/420,.1,100);
            const views=[];
            for(const x of [8,-8]){
              cam.position.set(x,3.5,x>0?5:-3.7);cam.lookAt(0,.8,0);
              r.render(stage,cam);views.push(r.domElement.toDataURL('image/png').split(',')[1]);
            }
            const bar=car.userData.lightbar;const wheels=car.userData.wheels.map(w=>w.position.toArray());
            if(!bar?.red?.[0]||!bar?.blue?.[0]||wheels.length!==4)throw Error('missing patrol parts');
            bar.red[0].emissiveIntensity=3;bar.blue[0].emissiveIntensity=0;
            const strips=car.children.filter(o=>o.material?.map?.image?.width===1024&&o.material?.map?.image?.height===256);
            if(strips.length!==2)throw Error('livery both sides missing');
            data.push({variant,style:car.userData.patrolStyle,body:car.userData.body,dims:car.userData.dims,wheels,views,draws:r.info.render.calls,triangles:r.info.render.triangles});
          }
          r.dispose();return data;
        }""")
        sheet=Image.new('RGB',(1280,1680))
        for row in result:
            i=row['variant']
            assert row['style']==('state' if i&2 else 'city')
            assert row['body']==('policeSedan' if i&1 else 'police')
            assert row['wheels']==result[0]['wheels']
            assert row['dims']['len']==4.98 and row['dims']['width']==1.99
            for side,img in enumerate(row.pop('views')):
                path=out/f'patrol-{i}-{side}.png';path.write_bytes(base64.b64decode(img))
                picture=Image.open(path).convert('RGB');assert len(picture.getcolors(picture.width*picture.height))>100
                sheet.paste(picture,(side*640,i*420))
            print(row,flush=True)
        sheet.save(out/'patrol-comparison.jpg',quality=94)
        assert not errors,errors
        (out/'review.json').write_text(json.dumps(result,indent=2));b.close()
finally:
    server.terminate()
