"""Matched surface-art screenshots from the actual game compositor.

The candidate's small new modules/assets and precise play3d integration hunks
are intercepted at their normal deployment URLs. Public game is not modified.
"""
import base64,io,math,re,shutil,json,time,urllib.request
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path('.');OUT=ROOT/'qa-road-surface-output';OUT.mkdir(exist_ok=True)
TARGET='https://cdoherty21.github.io/ROC_Bottom/'
# Wait for the precise regional map pinned by this candidate; avoid taking
# 'new-map' screenshots of an older cached public release.
pin=json.loads((ROOT/'cloud/regional-release.json').read_text())['map_data_sha']
for attempt in range(30):
    try:
        with urllib.request.urlopen(TARGET+f'release.json?qa={time.time_ns()}',timeout=15) as f:release=json.load(f)
        if release.get('map_data_git_sha')==pin:break
    except (OSError,ValueError):release={}
    time.sleep(12)
else:raise RuntimeError(f'Pinned map not yet published: wanted {pin}, observed {release}')
print('Actual public baseline release:',release,flush=True)
(OUT/'baseline-release.json').write_text(json.dumps(release,indent=2))
MODS={'road_surface3d.js':(ROOT/'road_surface3d.js').read_text(),
      'road_surface_core.js':(ROOT/'road_surface_core.mjs').read_text(),
      'survey_objects3d.js':(ROOT/'survey_objects3d.js').read_text()}
HOOK="""captureRoadSurfaceReview:(v)=>{setView(v);placeCamera();present();const layers=[...chunks.values()].flatMap(c=>(c.group?.children||[]).filter(m=>m.name==='Flush photographed road surface details').map(m=>({n:m.userData.detailCounts,photo:!!m.material.map?.userData?.photo,texWidth:m.material.map?.image?.naturalWidth||0,canvas:!!m.material.map?.isCanvasTexture,normal:!!m.material.normalMap?.userData?.photo,receiver:c.lampReceivers?.includes(m),bound:c.groundLight?.bindings?.some(b=>b.mesh===m)||false,shadow:m.castShadow})));return {png:renderer.domElement.toDataURL('image/png'),samples:composer?.renderTarget1?.samples||0,camera:camera.position.toArray(),quaternion:camera.quaternion.toArray(),layers}}, """
PATCHES=[
 ('const disposables = [], lampReceivers=[];','const disposables = [], lampReceivers=[], roadDetailLayers=[];'),
 ('add(parking.geometry(),ROAD,false,true,true); layPaint',"roadDetailLayers.push({mesh:add(parking.geometry(),ROAD,false,true,true),kind:'parking'}); layPaint"),
 ("const built=new Set(['bench','bin','hydrant','manhole','power_pole','bike_rack','drain','utility_box','post_box','stop_sign','meter']);","const built=new Set(['bench','bin','hydrant','power_pole','bike_rack','utility_box','post_box','stop_sign','meter']);"),
 ("addSurveyObjects(group,mapped,(x,y,k)=>k==='power_pole'||k==='manhole'||k==='drain'?groundSurfaceAt(x,y)+(['manhole','drain'].includes(k)?.006:0):meshHeight(x,y)+.28);","addSurveyObjects(group,mapped,(x,y,k)=>k==='power_pole'?groundSurfaceAt(x,y):meshHeight(x,y)+.28);"),
 ('add(walks.geometry(),WALK,false,true,true); add(roads.geometry(),ROAD,false,true,true);',"""roadDetailLayers.push({mesh:add(walks.geometry(),WALK,false,true,true),kind:'walk'},
    {mesh:add(roads.geometry(),ROAD,false,true,true),kind:'road'});
  const paintCells=spatialCells((streets||[]).filter(s=>['white','yellow','bike','crosswalk'].includes(s.kind)),s=>bbox(s.rings[0]));
  const surfaceDetail=addRoadSurfaceDetails(group,{layers:roadDetailLayers,mapped:furniture,features,bounds:[x0,y0,x1,y1],low:LOW,
    blocked:(x,y)=>nearBlocks(x,y)||Water.waterAt(x,y)||Water.nearDeck(x,y,.5)!==null||photorealCovers(x,y),
    paint:(x,y)=>cellItems(paintCells,x-x0,y-y0).some(s=>insideSurface(x-x0,y-y0,s.rings)),
    junctions:roadJunctions(carriageways)});
  if(surfaceDetail){disposables.push(surfaceDetail.geometry);lampReceivers.push(surfaceDetail);}""")
]
def route_assets(candidate):
    def run(route):
        url=route.request.url;name=url.split('?')[0].rsplit('/',1)[-1]
        if name=='play3d.js':
            response=route.fetch();s=response.text();assert 'window.roc3d = {' in s
            if candidate:
                version=url.split('?v=')[-1]
                s="import {addRoadSurfaceDetails} from './road_surface3d.js?v="+version+"';\n"+s
                for a,b in PATCHES:
                    assert a in s,a
                    s=s.replace(a,b,1)
            route.fulfill(response=response,body=s.replace('window.roc3d = {','window.roc3d = {'+HOOK,1));return
        if candidate and name in MODS:
            version=url.split('?v=')[-1]
            s=MODS[name].replace("from '/","from './").replace(".mjs'",".js'").replace('.mjs"', '.js"')
            s=re.sub(r"(from\s+['\"])(\./[\w./-]+\.js)(['\"])",lambda m:m[1]+m[2]+'?v='+version+m[3],s)
            route.fulfill(content_type='text/javascript',body=s);return
        if candidate and name in ['road-surface.webp','road-surface-normal.webp']:
            route.fulfill(content_type='image/webp',body=(ROOT/'models/street'/name).read_bytes());return
        route.continue_()
    return run
FREEZE="""night=>{const R=roc3d;R.clock().hour=night?23:13;R.clock().running=false;const time=night?'night':'day';R.weather().set({...R.shell().settings,time,weather:'sun',season:'summer',clock:'frozen'});R.weather().setSky({a:time,b:time,t:0});R.weather().tick(5);}"""
PICK="""()=>{const rows=[...roc3d.chunks.values()].flatMap(c=>(c.group?.userData?.surfaceDetails||[]).map(f=>({...f,lit:!!c.groundLight})));const near=f=>Math.hypot(f.x+652,f.y-539);const result={};for(const k of ['manhole','drain','stain'])result[k]=rows.filter(f=>f.k===k&&!f.painted&&(k==='stain'?f.representative:!f.representative)).sort((a,b)=>near(a)-near(b))[0]||null;return result;}"""
def view(f):
    d=1.80 if f['k']=='manhole' else 1.65
    # Grate's long edge follows the road tangent; stand along it, not behind
    # the curb or over an inaccessible building. Covers are rotation-agnostic.
    a=f['angle'] if f['k']=='drain' else .30
    x=f['x']+math.cos(a)*d;y=f['y']+math.sin(a)*d
    yaw=math.atan2(x-f['x'],f['y']-y)
    return dict(x=x,y=y,altitude=f['z']+1.55,yaw=yaw,pitch=-math.atan2(1.55,d),fov=46)
def save(r,path):
    im=Image.open(io.BytesIO(base64.b64decode(r['png'].split(',',1)[1]))).convert('RGBA')
    bg=Image.new('RGBA',im.size,(13,17,20,255));bg.alpha_composite(im);bg.convert('RGB').save(path)
    return {k:v for k,v in r.items() if k!='png'}
with sync_playwright() as p:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    browser=p.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for quality in ['low','auto']:
        refs=None;shots={}
        for variant in ['after','before']:
            page=browser.new_page(viewport={'width':1000,'height':700},device_scale_factor=1);errors=[];requests=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:requests.append((r.url,r.status)) if '/road-surface' in r.url and '.webp' in r.url else None)
            page.route('**/*',route_assets(variant=='after'))
            try:
                page.goto(TARGET+f'?quality={quality}&fresh=1&start=0&review=-652,539',wait_until='domcontentloaded',timeout=120000)
                page.wait_for_function("window.roc3d?.me?.ready",timeout=240000)
                if variant=='after':
                    page.wait_for_function("""()=>{const C=[...roc3d.chunks.values()],d=C.flatMap(c=>c.group?.userData?.surfaceDetails||[]);return d.some(f=>f.k==='manhole'&&!f.representative)&&d.some(f=>f.k==='drain'&&!f.representative)&&C.some(c=>c.group?.children.some(m=>m.name==='Flush photographed road surface details'&&m.material.map?.userData.photo))}""",timeout=90000)
                    if quality=='auto':page.wait_for_function("()=>[...roc3d.chunks.values()].some(c=>c.group?.children.some(m=>m.name==='Flush photographed road surface details'&&m.material.normalMap?.userData.photo))",timeout=30000)
                    refs=page.evaluate(PICK);assert refs['manhole'] and refs['drain'],refs
                    assert len(requests)==(1 if quality=='low' else 2) and all(s==200 for _,s in requests),requests
                    print(quality,'selected actual sources plus optional wear',refs,flush=True)
                else:
                    # Before and after share the same source map observation,
                    # not an invented fixture position or a different street.
                    for k in ['manhole','drain']:
                        f=refs[k]
                        page.wait_for_function("f=>[...roc3d.chunks.values()].some(c=>c.group?.userData?.surveyObjects?.some(o=>o.k===f.k&&Math.hypot(o.x-f.x,o.y-f.y)<.02))",arg=f,timeout=60000)
                for k in ['manhole','drain']+(['stain'] if refs['stain'] and quality=='low' else []):
                    f=refs[k];v=view(f);page.evaluate(FREEZE,False);page.evaluate('(v)=>roc3d.setView(v)',v);page.wait_for_timeout(650)
                    r=page.evaluate('(v)=>roc3d.captureRoadSurfaceReview(v)',v);meta=save(r,OUT/f'{quality}-{k}-{variant}.png')
                    assert meta['samples']==(0 if quality=='low' else 4)
                    assert math.dist(meta['camera'],[v['x'],v['altitude'],-v['y']])<.001
                    if variant=='after':
                        assert meta['layers'] and all(x['photo'] and x['texWidth']==1024 and not x['canvas'] for x in meta['layers'])
                        assert all(x['receiver'] and not x['shadow'] and x['n']['triangles']<=(800 if quality=='low' else 1600) for x in meta['layers'])
                        if quality=='auto':assert any(x['normal'] for x in meta['layers'])
                        else:assert all(not x['normal'] for x in meta['layers'])
                        shots[k]=meta
                    else:assert shots[k]['camera']==meta['camera'] and shots[k]['quaternion']==meta['quaternion']
                    print(quality,variant,k,'camera',meta['camera'],'tile counts',len(meta['layers']), 'details',sum(sum(v for key,v in x['n'].items() if key!='triangles') for x in meta['layers']),'triangles',sum(x['n']['triangles'] for x in meta['layers']),'light bindings',sum(x['bound'] for x in meta['layers']),flush=True)
                if quality=='auto' and variant=='after':
                    # Real ground-light shader reception: no extra light or
                    # raised glowing patch. Same live compositor.
                    f=refs['drain'];v=view(f);page.evaluate(FREEZE,True);page.evaluate('(v)=>roc3d.setView(v)',v);page.wait_for_timeout(650)
                    r=page.evaluate('(v)=>roc3d.captureRoadSurfaceReview(v)',v);meta=save(r,OUT/'auto-drain-night-after.png')
                    assert any(x['bound'] for x in meta['layers']),'existing illuminated ground receiver binds decal batch'
                assert not errors,errors
            except BaseException:
                try:page.screenshot(path=str(OUT/f'{quality}-{variant}-failure.png'),timeout=15000)
                except Exception:pass
                raise
            finally:page.close()
    browser.close()
