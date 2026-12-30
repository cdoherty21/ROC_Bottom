"""Compare raw framebuffer inspection with the real Auto composer output.
The diagnostic hook exists only in the intercepted test page; no production
shader, camera or quality settings are changed by this test.
"""
import base64,io,re,shutil
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
ROOT=Path('.');OUT=ROOT/'qa-tree-lighting-output';OUT.mkdir(exist_ok=True)
SRC=(ROOT/'tree3d.js').read_text()
TARGET='https://cdoherty21.github.io/ROC_Bottom/'
def route_asset(route):
    url=route.request.url
    if '/play3d.js?' in url:
        response=route.fetch();src=response.text()
        assert 'window.roc3d = {' in src
        hook="""captureTreeReview:(mode)=>{if(mode==='raw'){renderer.render(scene,camera);}else{present();}return {png:renderer.domElement.toDataURL('image/png'),samples:composer?.renderTarget1?.samples||0,coverage:CROWN.alphaToCoverage}}, treeCoverage:(enabled)=>{CROWN.alphaToCoverage=enabled;CROWN.needsUpdate=true;}, """
        src=src.replace('window.roc3d = {','window.roc3d = {'+hook,1)
        route.fulfill(response=response,body=src);return
    if '/tree3d.js?' in url:
        version=url.split('?v=')[-1]
        src=SRC.replace("from '/","from './").replace(".mjs'",".js'")
        src=re.sub(r"(from\s+['\"])(\./[\w./-]+\.js)(['\"])",lambda m:m[1]+m[2]+'?v='+version+m[3],src)
        route.fulfill(content_type='text/javascript',body=src);return
    if '/models/trees/broadleaf-photo.webp' in url:
        route.fulfill(content_type='image/webp',body=(ROOT/'models/trees/broadleaf-photo.webp').read_bytes());return
    route.continue_()
FREEZE="""season=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season,clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});}"""
VIEW={"x":-1538.6,"y":1062,"altitude":-22.99907989501953,"yaw":1.5707963267948966,"pitch":.3985224456664203,"fov":58}
def save(c,filename):
    img=Image.open(io.BytesIO(base64.b64decode(c['png'].split(',',1)[1])))
    img.save(OUT/filename)
    print(filename,'MSAA',c['samples'],'coverage',c['coverage'],'mode',img.mode,'size',img.size,'alpha extrema',img.getextrema()[-1],flush=True)
    return img
with sync_playwright() as p:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    browser=p.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1000,'height':700},device_scale_factor=1);errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',route_asset)
    try:
        page.goto(TARGET+'?quality=auto&fresh=1&start=0&review=-1549,1062',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_function("window.roc3d?.me?.ready && roc3d.scene.children.some(g=>g.name==='near trees'&&g.children[2].material.map.userData.rocPhotoBroadleaf)",timeout=240000)
        page.evaluate("(v)=>roc3d.setView(v)",VIEW)
        page.evaluate(FREEZE,'fall');page.wait_for_timeout(1000)
        # Same camera, same JS event and wind/weather phase. Raw render reproduces
        # previous QA only; the composer is what players actually see.
        shots=page.evaluate("""()=>{const R=roc3d;const a=R.captureTreeReview('normal');const b=R.captureTreeReview('raw');R.treeCoverage(false);const c=R.captureTreeReview('normal');const d=R.captureTreeReview('raw');R.treeCoverage(true);return [a,b,c,d];}""")
        for c,n in zip(shots,['normal-coverage.png','raw-coverage.png','normal-hardcut.png','raw-hardcut.png']):save(c,n)
        assert shots[0]['samples']>0 and shots[0]['coverage'] and not shots[2]['coverage']
        assert not errors,errors
    finally:
        page.close();browser.close()
