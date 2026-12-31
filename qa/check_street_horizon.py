"""Actual West Main sightline at the Telesca Center junction.
The same game, same mapped detail chunks, same camera/time: disable the
new visual-only distant layer and restore the previous short fog/clip range.
"""
import argparse,base64,json,math,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--auto',action='store_true');parser.add_argument('--close',action='store_true',help='Match the tighter Telesca camera from the reported screenshot');parser.add_argument('--east',action='store_true',help='Reverse the view from actual West Main toward downtown for a larger Auto skyline');parser.add_argument('--site',type=Path,default=Path('.cloud/site'))
args=parser.parse_args();site=args.site.resolve();out=Path('qa-street-horizon-output');out.mkdir(exist_ok=True)
quality='auto' if args.auto else 'low';label=quality+('-east' if args.east else '-close' if args.close else '');print('Exact release',(site/'release.json').read_text(),flush=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.3)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        try:
            page=browser.new_page(viewport={'width':1056,'height':600},device_scale_factor=1);page.set_default_timeout(120_000);errors=[];shader=[]
            page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:shader.append(m.text) if 'Shader Error' in m.text or 'VALIDATE_STATUS' in m.text else None)
            page.goto(f'http://127.0.0.1:{port}/?quality={quality}&fresh=1&pack=',wait_until='domcontentloaded',timeout=180_000)
            page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240_000);page.locator('#gs-free-roam').click()
            page.wait_for_function("window.roc3d?.me?.ready && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=300_000)
            view={'x':-1860 if args.east else -1305 if args.close else -1260,'y':198 if args.east else 352.18 if args.close else 363,'close':args.close,'east':args.east}
            page.evaluate("v=>roc3d.respawnAt({x:v.x,y:v.y,name:'Main Street skyline QA'},['Main Street skyline QA'])",view)
            page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=240_000)
            page.wait_for_function("roc3d.horizon()?.ready && [...roc3d.stream().cache.values()].some(c=>c.features?.some(f=>f.id==='osm-way-135714936'))",timeout=240_000)
            # Actual source: Telesca on the south side of State/Exchange
            # intersection (−1334.975,343.625). Look west-southwest down Main.
            fixture=page.evaluate("""async(view)=>{
              const r=roc3d,{skyAt}=await import('./world_sim.js'),{x,y,close,east}=view,z=r.walkGround(x,y);
              if(!Number.isFinite(z))throw Error('No actual road height');
              r.clock().running=false;r.clock().hour=20.3;
              r.weather().set({...r.shell().settings,time:'dusk',weather:'sun',season:'summer',clock:'frozen'});r.weather().setSky(skyAt(20.3));
              const dx=east?.962:-.962,dy=east?.273:-.273,yaw=Math.atan2(-dx,dy),heading=Math.atan2(-dy,-dx);
              let actor=null;for(const off of [0,-1,1,-2,2]){
                const dist=close?3.65:4.8,ax=x+dx*dist+dy*off,ay=y+dy*dist-dx*off,g=r.walkGround(ax,ay,z+.5);
                if(!r.characterSolid(ax,ay,g,{includeOccupied:true})){actor={x:ax,y:ay,z:g};break;}
              }
              if(!actor)throw Error('No safe actor on actual road');
              r.keys.clear();r.setView({x,y,altitude:z+(close?2.0:2.4),yaw,pitch:close?-.08:-.025,fov:close?45:52,hero:[actor.x,actor.y]});
              Object.assign(r.me,{x:actor.x,y:actor.y,z:actor.z,drawZ:actor.z,heading,vx:0,vy:0,vz:0,speed:0,grounded:true});
              return {x,y,z,yaw,actor,east,source:'osm-way-135714936'};
            }""",view)
            print(label,'actual Telesca viewpoint',fixture,flush=True)
            page.wait_for_function("f=>Math.hypot(roc3d.camera.position.x-f.x,roc3d.camera.position.z+f.y)<.1 && roc3d.horizon()?.stats().pendingTiles===0 && roc3d.horizon()?.stats().loading===0 && roc3d.horizon()?.stats().activeCells?.some(id=>f.east?Number(id.split(':')[1])>=-5:Number(id.split(':')[1])<=-7)",arg=fixture,timeout=180_000)
            page.wait_for_timeout(1500)
            if (site/'photoreal/index.json').is_file():
                page.wait_for_function("""()=>{const o=roc3d.scene.getObjectByName('photoreal Telesca Center for Justice');return !!o?.visible&&o.children[1]?.children.length>0}""",timeout=240_000)
                print(label,'actual published Telesca model ready',flush=True)
            payload=page.evaluate("""()=>{
              const r=roc3d,h=r.horizon(),range=h.profile.range,old=r.QUALITY.radius*256+160;
              const sky=r.scene.children.find(o=>o.isMesh&&o.material?.uniforms?.top&&o.material?.uniforms?.bottom),under=r.scene.getObjectByName('underlay');
              if(!sky||!under)throw Error('Expected real sky and underlay');
              const oldSky=sky.scale.clone(),oldUnder=under.scale.clone(),pairs=[];
              const capture=()=>{const info=r.renderer.info,reset=info.autoReset;info.autoReset=false;info.reset();
                try{r.renderReview();return {image:r.renderer.domElement.toDataURL('image/png'),calls:info.render.calls,triangles:info.render.triangles};}finally{info.autoReset=reset;}};
              const setRange=(d)=>{r.camera.far=d+400;r.camera.updateProjectionMatrix();r.scene.fog.near=d*.45;r.scene.fog.far=d;sky.scale.setScalar((d+200)/(range+200));under.scale.setScalar((d+150)/(range+150));};
              h.setEnabled(true);setRange(range);const after=capture(),stats=h.stats();
              // Same longer-range view, but only coarse buildings disabled:
              // this isolates actual distant silhouettes from the fog change.
              h.root.traverse(o=>{if(o.name==='street-horizon-buildings'||o.name==='street-horizon-tall-buildings'){pairs.push(o);o.visible=false;}});
              const noBuildings=capture();pairs.forEach(o=>o.visible=true);
              h.setEnabled(false);const noFar=capture();
              setRange(old);const before=capture();
              h.setEnabled(true);setRange(range);sky.scale.copy(oldSky);under.scale.copy(oldUnder);
              const loaded=[...r.chunks].filter(([,c])=>c.group).map(([id])=>id);
              // The closest reported view differs from the wider look: the
              // real red building is already in a loaded chunk, but beyond
              // the old hard 416m fog cutoff. Keep separate proof of that
              // source and of the more distant coarse layer.
              let fogSource=null;
              for(const [id,c] of r.stream().cache){
                if(!loaded.includes(id))continue;
                const f=c.features?.find(f=>f.id==='osm-way-136460218');if(!f)continue;
                const points=f.points||f.geometry?.coordinates?.[0]||[];
                if(!points.length)continue;
                const x=points.reduce((n,p)=>n+p[0],0)/points.length,y=points.reduce((n,p)=>n+p[1],0)/points.length;
                fogSource={id:f.id,cell:id,sourceHeight:f.height_m,distance:Math.hypot(x-r.camera.position.x,y+r.camera.position.z),oldFogFar:old,extendedFogFar:range};break;
              }
              return {before,after,noBuildings,noFar,stats,loaded,profile:h.profile,fogSource,models:r.buildings(),native:!!r.anim()?.rig?.nativeAnatomy,current:{x:r.me.x,y:r.me.y,z:r.me.z}};
            }""")
            for key in ['before','after','noBuildings','noFar']:
                image=payload[key].pop('image');(out/f'{label}-{key}.png').write_bytes(base64.b64decode(image.split(',',1)[1]))
            payload['photorealSubset']=(site/'photoreal/index.json').is_file()
            print(label,'actual horizon render data',json.dumps(payload),flush=True)
            s,pr=payload['stats'],payload['profile']
            assert s['small']>0 and s['tallTriangles']>0 and s['cells']>0,s
            assert not set(s['activeCells'])&set(payload['loaded']),s
            assert s['draws']<=pr['maxTiles']*4 and s['trees']<=pr['maxTrees'] and s['small']<=pr['maxSmall'] and s['tallTriangles']<=pr['maxTallTriangles'],s
            assert s['triangles']<=pr['maxSmall']*12+pr['maxTrees']*20+pr['maxTallTriangles']+pr['maxCells']*2*(256/pr['groundStep'])**2,s
            assert not errors and not shader,(errors,shader)
            before=Image.open(out/f'{label}-before.png').convert('RGB');after=Image.open(out/f'{label}-after.png').convert('RGB');nob=Image.open(out/f'{label}-noBuildings.png').convert('RGB')
            nofar=Image.open(out/f'{label}-noFar.png').convert('RGB')
            w,h=after.size;changed=0;silhouette=0;fog_recovery=0
            for y in range(int(h*.10),int(h*.72)):
                for x in range(int(w*.22),int(w*.79)):
                    a,b,c=after.getpixel((x,y)),before.getpixel((x,y)),nob.getpixel((x,y))
                    changed+=max(abs(a[k]-b[k]) for k in range(3))>16
                    silhouette+=max(abs(a[k]-c[k]) for k in range(3))>12
                    fog_recovery+=max(abs(b[k]-nofar.getpixel((x,y))[k]) for k in range(3))>16
            payload['visual']={'centralChangedPixels':changed,'actualFarBuildingPixels':silhouette,'loadedFogRecoveryPixels':fog_recovery}
            (out/f'{label}-measurements.json').write_text(json.dumps({'fixture':fixture,**payload},indent=2))
            if args.close and not args.east:
                f=payload['fogSource'];assert f and f['id']=='osm-way-136460218' and f['cell'] in payload['loaded'],f
                assert f['sourceHeight']>0 and f['oldFogFar']<f['distance']<f['extendedFogFar'],f
                assert fog_recovery>100 and changed>100,payload['visual']
            else:
                assert silhouette>40 and changed>100,payload['visual']
            if not args.auto and not args.close:
                # Actual W movement and right-stick camera turn in the same
                # mapped game, followed by real travel into a coarse cell.
                point=page.evaluate("()=>{roc3d.setView(null);return {x:roc3d.me.x,y:roc3d.me.y}}")
                page.keyboard.down('w')
                try:page.wait_for_function("p=>Math.hypot(roc3d.me.x-p.x,roc3d.me.y-p.y)>1.2",arg=point,timeout=90_000)
                finally:page.keyboard.up('w')
                moved=page.evaluate("p=>Math.hypot(roc3d.me.x-p.x,roc3d.me.y-p.y)",point)
                page.evaluate("""()=>{const pad={connected:true,id:'Horizon QA controller',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};window.qaPad=pad;window.qaPolls=0;
                  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{qaPolls++;pad.timestamp=performance.now();return [pad,null,null,null]}});}""")
                page.wait_for_function('qaPolls>=3')
                yaw=page.evaluate('roc3d.cam.yaw');page.evaluate('qaPad.axes[2]=.9')
                page.wait_for_function("y=>Math.abs(Math.atan2(Math.sin(roc3d.cam.yaw-y),Math.cos(roc3d.cam.yaw-y)))>.6",arg=yaw,timeout=90_000);page.evaluate('qaPad.axes[2]=0')
                turn=page.evaluate("y=>Math.abs(Math.atan2(Math.sin(roc3d.cam.yaw-y),Math.cos(roc3d.cam.yaw-y)))",yaw)
                page.evaluate("roc3d.respawnAt({x:-1600,y:270,name:'West Main streaming QA'},['West Main streaming QA'])")
                page.wait_for_function("roc3d.me.ready && !roc3d.travel() && roc3d.chunks.get('256:-7:1')?.group",timeout=240_000)
                page.wait_for_function("!roc3d.horizon().stats().activeCells.includes('256:-7:1')",timeout=120_000)
                payload['movement']={'walkMetres':moved,'turnRadians':turn,'newDetailedCell':'256:-7:1','noDuplicate':True}
                assert not errors and not shader,(errors,shader)
                (out/f'{label}-measurements.json').write_text(json.dumps({'fixture':fixture,**payload},indent=2))
            print(label,'actual West Main horizon and continuity PASS',json.dumps(payload),flush=True)
        finally:browser.close()
finally:server.terminate()
