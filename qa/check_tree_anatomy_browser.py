"""Matched actual ROC Bottom game-tree comparison through normal present().
Uses live game entry point and intercepts only the candidate two modules and
an isolated QA capture hook. The production compositor is never bypassed.
"""
import base64,io,re,shutil,math
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path('.');OUT=ROOT/'qa-tree-anatomy-output';OUT.mkdir(exist_ok=True)
TARGET='https://cdoherty21.github.io/ROC_Bottom/'
MODULES={'tree3d.js':(ROOT/'tree3d.js').read_text(),'vegetation_core.js':(ROOT/'vegetation_core.mjs').read_text()}
HOOK="""captureWoodReview:(v)=>{setView(v);placeCamera();present();const groups=scene.children.filter(o=>o.name==='near trees');return {png:renderer.domElement.toDataURL('image/png'),samples:composer?.renderTarget1?.samples||0,camera:camera.position.toArray(),quaternion:camera.quaternion.toArray(),groups:groups.map(g=>g.children.map(m=>({n:m.count,tri:m.geometry.index.count/3,visible:m.visible}))),bark:!!TRUNK.map,barkTint:TRUNK.color.getHex(),photo:!!CROWN.map.userData.rocPhotoBroadleaf}}, """
def route_assets(candidate):
    def handler(route):
        url=route.request.url
        if '/play3d.js?' in url:
            response=route.fetch();s=response.text();assert 'window.roc3d = {' in s
            if candidate:
                old="mat.color.set(role==='bark'?0xb3a596:0xffffff)"
                assert old in s
                s=s.replace(old,"mat.color.set(role==='bark'?0xded7cc:0xffffff)",1)
            route.fulfill(response=response,body=s.replace('window.roc3d = {','window.roc3d = {'+HOOK,1));return
        name=url.split('?')[0].rsplit('/',1)[-1]
        if candidate and name in MODULES:
            version=url.split('?v=')[-1]
            src=MODULES[name].replace("from '/","from './").replace(".mjs'",".js'")
            src=re.sub(r"(from\s+['\"])(\./[\w./-]+\.js)(['\"])",lambda m:m[1]+m[2]+'?v='+version+m[3],src)
            route.fulfill(content_type='text/javascript',body=src);return
        route.continue_()
    return handler
FREEZE="""season=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season,clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.weather().tick(5);}"""
PICK="""()=>{const out=[];const groups=roc3d.scene.children.filter(o=>o.name==='near trees');for(let k=0;k<Math.min(4,groups.length);k++){const l=groups[k].children[2];for(let i=0;i<l.count;i++){const e=l.instanceMatrix.array.slice(i*16,i*16+16);out.push({k,x:e[12],y:-e[14],z:e[13],h:Math.hypot(e[4],e[5],e[6]),n:l.geometry.index.count});}}return out.sort((a,b)=>Math.hypot(a.x+1549,a.y-1062)-Math.hypot(b.x+1549,b.y-1062))[0]||null;}"""
def camera(f,close=False):
    d=1.9 if close else max(8,min(18,f['h']*.95))
    return dict(x=f['x']+d,y=f['y'],altitude=f['z']+(1.55 if close else 1.8),yaw=math.pi/2,pitch=-.17 if close else math.atan2(f['h']*.55-1.8,d),fov=56 if close else 58)
def save(result,filename):
    img=Image.open(io.BytesIO(base64.b64decode(result['png'].split(',',1)[1]))).convert('RGBA')
    # Correct canvas composition rather than discarding fractional alpha
    # from antialiasing. Page body background is #0d1114.
    bg=Image.new('RGBA',img.size,(13,17,20,255));bg.alpha_composite(img)
    bg.convert('RGB').save(OUT/filename)
    return {k:v for k,v in result.items() if k!='png'}
with sync_playwright() as p:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    browser=p.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for quality in ['low','auto']:
        ref=None;before={}
        for variant in ['before','after']:
            page=browser.new_page(viewport={'width':1000,'height':700},device_scale_factor=1);errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',route_assets(variant=='after'))
            try:
                page.goto(TARGET+f'?quality={quality}&fresh=1&start=0&review=-1549,1062',wait_until='domcontentloaded',timeout=120000)
                page.wait_for_function("window.roc3d?.me?.ready && roc3d.scene.children.filter(o=>o.name==='near trees').slice(0,4).some(g=>g.children[2].count>0)&&roc3d.scene.children.some(g=>g.name==='near trees'&&g.children[2].material.map.userData.rocPhotoBroadleaf)",timeout=240000)
                page.evaluate(FREEZE,'summer')
                f=page.evaluate(PICK);assert f
                if variant=='before':ref=f
                else:assert f==ref,(f,ref)
                print(quality,variant,'tree anchor',f,'release',page.locator('meta[name=roc-release]').get_attribute('content'),flush=True)
                for season,close in [('summer',False),('winter',False),('winter',True)]:
                    v=camera(ref,close);page.evaluate(FREEZE,season);page.evaluate('(v)=>roc3d.setView(v)',v);page.wait_for_timeout(900)
                    result=page.evaluate('(v)=>roc3d.captureWoodReview(v)',v)
                    assert result['photo'] and result['bark'],result.keys()
                    assert result['barkTint']==(0xded7cc if variant=='after' else 0xb3a596)
                    assert result['samples']==(0 if quality=='low' else 4)
                    assert math.dist(result['camera'],[v['x'],v['altitude'],-v['y']])<.001
                    key=f'{season}-'+('close' if close else 'wide')
                    info=save(result,f'{quality}-{key}-{variant}.png');print(quality,variant,key,info,flush=True)
                    if variant=='before':before[key]=info
                    else:
                        assert info['camera']==before[key]['camera'] and info['quaternion']==before[key]['quaternion']
                        for a,b in zip(info['groups'],before[key]['groups']):
                            assert a[2]['tri']==b[2]['tri'],'leaf triangles unchanged'
                            assert a[0]['tri']>b[0]['tri'] and a[1]['tri']>b[1]['tri'],'new wood geometry active'
                        assert sum(g[0]['n'] for g in info['groups'])<=(12 if quality=='low' else 36)
                assert not errors,errors
            except BaseException:
                try:page.screenshot(path=str(OUT/f'{quality}-{variant}-failure.png'),timeout=15000)
                except Exception:pass
                raise
            finally:page.close()
    browser.close()
