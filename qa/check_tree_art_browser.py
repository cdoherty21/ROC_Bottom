"""Actual published game entry point with candidate tree module/atlas intercepted."""
import base64,io,re,shutil
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
ROOT=Path('.');OUT=ROOT/'qa-tree-art-output';OUT.mkdir(exist_ok=True)
SRC=(ROOT/'tree3d.js').read_text()
TARGET='https://cdoherty21.github.io/ROC_Bottom/'
def route_asset(route):
    url=route.request.url
    if '/tree3d.js?' in url:
        version=url.split('?v=')[-1]
        src=SRC.replace("from '/","from './").replace(".mjs'",".js'")
        src=re.sub(r"(from\s+['\"])(\./[\w./-]+\.js)(['\"])",lambda m:m[1]+m[2]+'?v='+version+m[3],src)
        route.fulfill(content_type='text/javascript',body=src);return
    if '/models/trees/broadleaf-photo.webp' in url:
        route.fulfill(content_type='image/webp',body=(ROOT/'models/trees/broadleaf-photo.webp').read_bytes());return
    route.continue_()
PICK="""()=>{const groups=roc3d.scene.children.filter(o=>o.name==='near trees');const out=[];for(let k=0;k<Math.min(4,groups.length);k++){const l=groups[k].children[2];for(let i=0;i<l.count;i++){const e=l.instanceMatrix.array.slice(i*16,i*16+16);out.push({k,x:e[12],y:-e[14],z:e[13],h:Math.hypot(e[4],e[5],e[6]),n:l.geometry.index.count});}}return out.sort((a,b)=>Math.hypot(a.x+1549,a.y-1062)-Math.hypot(b.x+1549,b.y-1062))[0]||null;}"""
FREEZE="""season=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season,clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});}"""
VIEW="""f=>{const R=roc3d;let dx=-1549-f.x,dy=1062-f.y,dist=Math.hypot(dx,dy)||1;const d=Math.max(8,Math.min(18,f.h*.95));const x=f.x+dx/dist*d,y=f.y+dy/dist*d;const altitude=f.z+1.8,yaw=Math.atan2(x-f.x,f.y-y),pitch=Math.atan2(f.h*.55-1.8,d);const v={x,y,altitude,yaw,pitch,fov:58};R.setView(v);return v;}"""
CAPTURE="""v=>{const R=roc3d;R.camera.position.set(v.x,v.altitude,-v.y);R.camera.lookAt(v.x-Math.sin(v.yaw)*Math.cos(v.pitch),v.altitude+Math.sin(v.pitch),-v.y-Math.cos(v.yaw)*Math.cos(v.pitch));R.camera.fov=v.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);R.renderer.compile(R.scene,R.camera);R.renderer.render(R.scene,R.camera);return R.renderer.domElement.toDataURL('image/png');}"""
with sync_playwright() as p:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    browser=p.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for quality in ['low','auto']:
        ref=None;view=None;captures={}
        for variant in ['before','after']:
            page=browser.new_page(viewport={'width':1000,'height':700},device_scale_factor=1);errors=[];requests=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('response',lambda r: requests.append((r.url,r.status)) if '/models/trees/' in r.url else None)
            if variant=='after':page.route('**/*',route_asset)
            try:
                page.goto(TARGET+f'?quality={quality}&fresh=1&start=0&review=-1549,1062',wait_until='domcontentloaded',timeout=120000)
                page.wait_for_function("window.roc3d?.me?.ready && roc3d.scene.children.filter(o=>o.name==='near trees').slice(0,4).some(g=>g.children[2].count>0)",timeout=240000)
                page.evaluate(FREEZE,'summer')
                if variant=='after':
                    page.wait_for_function("roc3d.scene.children.some(g=>g.name==='near trees'&&g.children[2].material.map.userData.rocPhotoBroadleaf)",timeout=45000)
                    assert len(requests)==1 and requests[0][1]==200,requests
                f=page.evaluate(PICK);assert f,f
                if variant=='before':ref=f;view=page.evaluate(VIEW,f)
                else:
                    assert f==ref,(f,ref)
                    page.evaluate('(v)=>roc3d.setView(v)',view)
                print(quality,variant,ref,view,'release',page.locator('meta[name=roc-release]').get_attribute('content'),flush=True)
                for season in ['summer','fall','winter']:
                    page.evaluate(FREEZE,season);page.wait_for_timeout(900)
                    png=page.evaluate(CAPTURE,view)
                    img=Image.open(io.BytesIO(base64.b64decode(png.split(',',1)[1]))).convert('RGB');img.save(OUT/f'{quality}-{season}-{variant}.png');captures[variant,season]=img
                assert not errors,errors
            except BaseException:
                try:page.screenshot(path=str(OUT/f'{quality}-{variant}-failure.png'),timeout=15000)
                except Exception:pass
                raise
            finally:page.close()
        for season in ['summer','fall']:
            diff=ImageChops.difference(captures['before',season],captures['after',season]);changed=sum(max(p)>12 for p in diff.getdata());print(quality,season,'pixels changed',changed,flush=True);assert changed>100
    browser.close()
