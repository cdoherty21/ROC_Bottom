"""Matched actual ROC Bottom fixture render, in a browser-only test session.

Intercept the two candidate JS/assets only, under the normal Pages paths; the
public map, scene, loading pipeline and game camera remain unchanged. The live
site is not edited. Both quality choices use a clean isolated browser context.
"""
import base64
import io
import re
import shutil
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

ROOT=Path('.')
OUT=ROOT/'qa-street-art-output';OUT.mkdir(exist_ok=True)
SRC=(ROOT/'survey_objects3d.js').read_text()
TARGET='https://cdoherty21.github.io/ROC_Bottom/'

def patched_survey(version):
    # Same transformations as tools/cloud.mjs (absolute vendor -> relative,
    # mjs route -> js, then exact release query on imported modules).
    src=SRC.replace("'/vendor/", "'./vendor/").replace('.mjs\'','.js\'')
    return re.sub(r"(from\s+['\"])(\./[\w./-]+\.js)(['\"])",lambda m:m[1]+m[2]+'?v='+version+m[3],src)

def script_route(route):
    url=route.request.url
    if '/survey_objects3d.js?' in url:
        route.fulfill(content_type='text/javascript',body=patched_survey(url.split('?v=')[-1]));return
    if '/models/street/' in url:
        fname=url.split('?')[0].rsplit('/',1)[-1];file=ROOT/'models'/'street'/fname
        route.fulfill(content_type='model/gltf-binary',body=file.read_bytes());return
    if '/play3d.js?' in url:
        response=route.fetch();s=response.text()
        needle='addSurveyObjects,tickSurveyObjects,surveyDetailStats'
        assert needle in s
        s=s.replace(needle,needle+',loadSurveyArt',1)
        needle='  const assetsReady=Promise.all('
        assert needle in s
        s=s.replace(needle,'  void loadSurveyArt();\n'+needle,1)
        route.fulfill(response=response,body=s);return
    route.continue_()

# Prefer fixture pair visible at an actual source-derived location; produce
# camera views from their retained records, not invented placements.
PICK="""()=>{const R=roc3d,all=[...R.chunks.values()].flatMap(c=>c.group?.userData?.surveyObjects||[]);const kinds=['bench','hydrant','stop_sign'];return Object.fromEntries(kinds.map(k=>[k,all.filter(f=>f.k===k&&f.style===k).sort((a,b)=>Math.hypot(a.x+295,a.y-237)-Math.hypot(b.x+295,b.y-237))[0]||null]));}"""
FREEZE="""()=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});}"""
VIEW="""f=>{const R=roc3d,d=f.k==='stop_sign'?4.8:2.8,dir=f.rot||0;let x=f.x+Math.sin(dir)*d,y=f.y-Math.cos(dir)*d;if(f.k==='bench'){x=f.x-Math.sin(dir)*d;y=f.y+Math.cos(dir)*d;}x+=.6;const yaw=Math.atan2(x-f.x,f.y-y),altitude=f.z+(f.k==='stop_sign'?1.6:1.3),pitch=Math.atan2((f.k==='stop_sign'?1.4:.46)-(altitude-f.z),Math.hypot(x-f.x,y-f.y));const v={x,y,altitude,yaw,pitch,fov:53};R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.setView(v);return v;}"""
CAPTURE="""v=>{const R=roc3d;R.camera.position.set(v.x,v.altitude,-v.y);R.camera.lookAt(v.x-Math.sin(v.yaw)*Math.cos(v.pitch),v.altitude+Math.sin(v.pitch),-v.y-Math.cos(v.yaw)*Math.cos(v.pitch));R.camera.fov=v.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);R.renderer.compile(R.scene,R.camera);R.renderer.render(R.scene,R.camera);return R.renderer.domElement.toDataURL('image/png');}"""
with sync_playwright() as p:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    browser=p.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for quality in ['low','auto']:
        reference=None;views={};captures={};
        for variant in ['before','after']:
            page=browser.new_page(viewport={'width':1000,'height':700},device_scale_factor=1)
            errors=[];requests=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('response',lambda r: requests.append((r.url,r.status)) if '/models/street/' in r.url else None)
            if variant=='after':page.route('**/*',script_route)
            try:
                page.goto(TARGET+f'?quality={quality}&fresh=1&start=0&review=-295,237',wait_until='domcontentloaded',timeout=120000)
                page.wait_for_function("window.roc3d?.me?.ready && [...roc3d.chunks.values()].some(c=>c.group?.userData?.surveyObjects?.some(f=>f.k==='bench'))",timeout=240000)
                page.evaluate(FREEZE)
                pts=page.evaluate(PICK)
                if variant=='before':reference=pts
                print(quality,variant,pts,'release',page.locator('meta[name=roc-release]').get_attribute('content'),flush=True)
                if variant=='after':
                    assert pts['bench'] and reference['bench'] and pts['bench']['x']==reference['bench']['x'] and pts['bench']['y']==reference['bench']['y']
                    page.wait_for_function("[...roc3d.chunks.values()].some(c=>c.group?.children?.some(o=>o.name==='CC0 close street art: bench'))",timeout=30000)
                    assert len(requests)==3 and all(s==200 for _,s in requests),requests
                for kind in ['bench','hydrant']+(['stop_sign'] if quality=='low' else []):
                    if kind=='stop_sign':
                        # Actual Mapillary stop-sign anchor in the same urban region.
                        # Only capture if the existing placement validator retains it.
                        page.evaluate("()=>roc3d.setView({x:-232.72,y:604.74,h:2,yaw:0,pitch:0,fov:53})")
                        try:page.wait_for_function("[...roc3d.chunks.values()].some(c=>c.group?.userData?.surveyObjects?.some(f=>f.k==='stop_sign'&&Math.hypot(f.x+232.72,f.y-604.74)<20))",timeout=60000)
                        except PlaywrightTimeout:
                            if variant=='after' and reference[kind]:raise
                            print('Stop sign not retained at selected map view; other two rendered assets verified',flush=True);continue
                        stop=page.evaluate("()=>[...roc3d.chunks.values()].flatMap(c=>c.group?.userData?.surveyObjects||[]).find(f=>f.k==='stop_sign'&&Math.hypot(f.x+232.72,f.y-604.74)<20)")
                        if variant=='before':reference[kind]=stop
                        if variant=='after':assert reference[kind] and stop['id']==reference[kind]['id']
                    f=reference[kind]
                    if not f:continue
                    page.evaluate(FREEZE)
                    if variant=='before':views[kind]=page.evaluate(VIEW,f)
                    else:page.evaluate('(v)=>roc3d.setView(v)',views[kind])
                    if variant=='after':
                        page.wait_for_function("k=>[...roc3d.chunks.values()].some(c=>c.group?.children?.some(o=>o.name==='CC0 close street art: '+k&&o.visible&&o.count>0))",arg=kind,timeout=30000)
                        print('visible asset',kind,quality,flush=True)
                    page.wait_for_timeout(600)
                    png=page.evaluate(CAPTURE,views[kind]);img=Image.open(io.BytesIO(base64.b64decode(png.split(',',1)[1]))).convert('RGB');img.save(OUT/f'{quality}-{kind}-{variant}.png');captures[variant,kind]=img
                assert not errors,errors
            except BaseException:
                try:page.screenshot(path=str(OUT/f'{quality}-{variant}-failure.png'),timeout=15000)
                except Exception:pass
                raise
            finally:page.close()
        for kind in ['bench','hydrant','stop_sign']:
            if ('before',kind) not in captures:continue
            diff=ImageChops.difference(captures['before',kind],captures['after',kind]);changed=sum(max(p)>12 for p in diff.getdata());print(quality,kind,'pixels changed',changed,flush=True);assert changed>100
    browser.close()
