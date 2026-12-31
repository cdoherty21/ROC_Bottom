"""Actual source-site before/after. Each variant uses an independently baked
REDD model (normal production ray counts), the same real map and game render."""
import argparse,base64,json,math,os,shutil,socket,subprocess,sys,time,io
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--auto',action='store_true');args=parser.parse_args()
root=Path.cwd();site=root/'.cloud/site';out=root/'qa-shrub-output';out.mkdir(exist_ok=True)
before=root/'qa-shrub-before'
views=json.loads((root/'tools/photoreal/sites/redd.json').read_text())['views']
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.3)
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for quality in ['auto' if args.auto else 'low']:
            results={}
            for variant in ['before','after']:
                page=b.new_page(viewport={'width':1000,'height':700},device_scale_factor=1)
                page.set_default_timeout(180_000);errors=[];shader=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda m:shader.append(m.text) if 'Shader Error' in m.text or 'VALIDATE_STATUS' in m.text else None)
                # QA-only hook invokes the game's exact camera placement
                # synchronously; neither controller nor draw pipeline is replaced.
                def camera_route(r):
                    response=r.fetch();src=response.text();assert 'window.roc3d = {' in src
                    r.fulfill(response=response,body=src.replace('window.roc3d = {','window.roc3d = {qaPlaceCamera:placeCamera,',1))
                page.route('**/play3d.js*',camera_route)
                if variant=='before':
                    def route(r):
                        file=before/r.request.url.split('/photoreal/',1)[1].split('?',1)[0]
                        if file.is_file():r.fulfill(path=file)
                        else:r.continue_()
                    page.route('**/photoreal/**',route)
                try:
                    page.add_init_script("localStorage.setItem('roc.settings.v1',JSON.stringify({season:'fall',weather:'sun',time:'day',clock:'frozen',look:2,radio:false,hints:false,volume:0}))")
                    page.goto(f'http://127.0.0.1:{port}/?quality={quality}&fresh=1&hold=1&pack=',wait_until='domcontentloaded',timeout=180_000)
                    page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240_000);page.locator('#gs-free-roam').click()
                    page.wait_for_function("window.roc3d?.me?.ready && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=300_000)
                    page.evaluate("()=>roc3d.respawnAt({x:-117,y:481.5,name:'REDD shrub QA'},['REDD shrub QA'])")
                    page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=240_000)
                    page.wait_for_function("()=>{const o=roc3d.scene.getObjectByName('photoreal REDD, 24 Winthrop Street');return o?.visible&&o.children[1]?.getObjectByName('near')}",timeout=240_000)
                    if variant=='after':
                        page.wait_for_function("()=>{const o=roc3d.scene.getObjectByName('Authored photographic shrubs');return o?.userData.near&&o.material.map.userData.rocPhotoBroadleaf}",timeout=90_000)
                    page.add_style_tag(content='#minimap,#gs-loc,#ow-vitals,#ow-wanted,#ow-status,#toast,#prompt,#card,#place,#placeCard,.tc{display:none!important}')
                    shots={}
                    for view in ['redd-patio','redd-corner']:
                        v=views[view]
                        page.evaluate("""async v=>{const R=roc3d,{skyAt}=await import('./world_sim.js');R.clock().hour=v.hour;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky(skyAt(v.hour));R.setView({x:v.x,y:v.y,h:v.h,yaw:v.yaw*Math.PI/180,pitch:v.pitch*Math.PI/180,fov:v.fov});R.qaPlaceCamera();}""",v)
                        page.wait_for_function("v=>Math.hypot(roc3d.camera.position.x-v.x,roc3d.camera.position.z+v.y)<.05",arg=v)
                        page.wait_for_timeout(750)
                        r=page.evaluate("""()=>{const R=roc3d;R.qaPlaceCamera();const info=R.renderer.info,old=info.autoReset;info.autoReset=false;info.reset();try{R.renderReview();const a=R.scene.getObjectByName('photoreal REDD, 24 Winthrop Street'),o=a.getObjectByName('Authored photographic shrubs'),leaf=R.scene.children.flatMap(c=>c.children||[]).find(c=>c.material?.map===o?.material.map);return {png:R.renderer.domElement.toDataURL('image/png'),calls:info.render.calls,triangles:info.render.triangles,camera:R.camera.position.toArray(),rotation:R.camera.quaternion.toArray(),shrub:o?{...o.userData,photo:!!o.material.map.userData.rocPhotoBroadleaf,alpha:o.material.alphaTest,shadow:o.castShadow,sharedAtlas:!!o.material.map}:null,near:a.children[1].getObjectByName('near')?.children.length}}finally{info.autoReset=old}}""")
                        Image.open(io.BytesIO(base64.b64decode(r.pop('png').split(',',1)[1]))).convert('RGB').save(out/f'{quality}-{view}-{variant}.png')
                        if variant=='after':
                            assert math.dist(r['rotation'],[0,0,0,1])>.1,r
                            assert r['shrub']['count']==32 and r['shrub']['near'] and r['shrub']['photo'] and r['shrub']['alpha']>.3 and not r['shrub']['shadow'],r
                            assert r['shrub']['triangles']<=32*340,r
                            old=results['before'][view];assert math.dist(old['camera'],r['camera'])<.01 and math.dist(old['rotation'],r['rotation'])<.001,(old,r)
                        else:assert r['shrub'] is None,r
                        shots[view]=r
                        print(quality,variant,view,r,flush=True)
                    if variant=='after':
                        # Real shared texture identity with the existing tree
                        # material, and one far batch when near facade releases.
                        shared=page.evaluate("async()=>{const url=performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname.endsWith('/tree3d.js'))?.name;if(!url)return false;const T=await import(url);return roc3d.scene.getObjectByName('Authored photographic shrubs').material.map===T.leafTexture()}")
                        assert shared
                        page.evaluate("x=>{roc3d.setView({x,y:481.5,h:1.7,yaw:4.7,pitch:0,fov:60});roc3d.qaPlaceCamera()}",-230 if quality=='low' else -340)
                        page.wait_for_function("()=>{const o=roc3d.scene.getObjectByName('Authored photographic shrubs');return o&&!o.userData.near}",timeout=90_000)
                        far=page.evaluate("()=>roc3d.scene.getObjectByName('Authored photographic shrubs').userData")
                        assert far['count']==32 and far['triangles']==32*64,far
                        shots['far']=far
                    assert not errors and not shader,(errors,shader)
                    results[variant]=shots
                finally:page.close()
            # Removal of the opaque polygon shell must alter actual pixels
            # in both full matched scene renders, not merely a unit mock.
            for view in ['redd-patio','redd-corner']:
                a=Image.open(out/f'{quality}-{view}-before.png');c=Image.open(out/f'{quality}-{view}-after.png')
                changed=sum(max(px)>20 for px in ImageChops.difference(a,c).getdata())
                assert changed>100,changed;results['after'][view]['changedPixels']=changed
            (out/f'{quality}-measurements.json').write_text(json.dumps(results,indent=2))
        b.close()
finally:server.terminate()
