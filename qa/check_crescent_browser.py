"""Matched actual built-engine Low neighborhood A/B; no source photo pixels in artifacts."""
import base64,io,json,math,re,shutil,sys,time,threading,http.server,pathlib,statistics
from PIL import Image,ImageOps,ImageDraw
from playwright.sync_api import sync_playwright
OUT=pathlib.Path('qa-crescent-output');OUT.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def serve(path):
    from functools import partial
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(path)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s,'http://127.0.0.1:'+str(s.server_port)+'/'
FREEZE="""async()=>{const R=roc3d,ver=(await fetch('release.json').then(q=>q.json())).version,{WET,SNOW,NIGHT}=await import('./weather.js?v='+ver),w=R.weather();R.clock().hour=13;R.clock().running=false;w.set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});w.setSky({a:'day',b:'day',t:0});WET.value=SNOW.value=NIGHT.value=0;w.tick(0);if(w.kind!=='sun'||w.season!=='summer'||WET.value!==0||SNOW.value!==0||NIGHT.value!==0)throw Error('Weather did not settle to matched dry daylight');}"""
CAPTURE="""v=>{const R=roc3d;const z=R.walkGround(v.x,v.y)+v.h;R.camera.position.set(v.x,z,-v.y);R.camera.lookAt(v.x-Math.sin(v.yaw)*Math.cos(v.pitch),z+Math.sin(v.pitch),-v.y-Math.cos(v.yaw)*Math.cos(v.pitch));R.camera.fov=v.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(R.camera.position);R.renderer.compile(R.scene,R.camera);const t=[];let data=null;for(let i=0;i<5;i++){const t0=performance.now();R.renderer.render(R.scene,R.camera);data=R.renderer.domElement.toDataURL('image/png');t.push(performance.now()-t0);}return {data,t,draws:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,px:R.effects().pixelRatio};}"""
VIEWS=[{'x':9742.5,'y':-6073.6,'h':1.72,'yaw':1.37,'pitch':-.045,'fov':67},{'x':9500.0,'y':-6121.0,'h':1.72,'yaw':-1.4,'pitch':-.045,'fov':67},{'x':9815.8,'y':-5958.0,'h':1.72,'yaw':0.0,'pitch':-.045,'fov':67}]
SEG=[[9567.759,-6107.81],[9761.183,-6069.95]]
CORE="""(segment)=>{const R=roc3d,m=R.me,A=segment[0],B=segment[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L;const points=[];for(const u of [24,48,90,130,166])for(const side of [0,-4.3,4.3]){const x=A[0]+u*dx-side*dy,y=A[1]+u*dy+side*dx,z=R.walkGround(x,y);points.push({u,side,x,y,z,terrain:R.groundAt(x,y),surface:R.audioSurfaceAt(x,y,z),solid:R.characterSolid(x,y,z)});}const tiles=['256:37:-24','256:38:-24'];const chunks=tiles.map(cid=>{const b=R.chunks.get(cid),c=R.stream().cache.get(cid);return {cid,road:c.streets.filter(s=>s.kind!=='sidewalk'),features:c.features.filter(f=>f.kind==='road'||f.kind==='building').map(f=>f.id+':'+JSON.stringify(f.points)),built:!!b.group,tree:b.colliders.filter(t=>Number.isFinite(t.r)&&Number.isFinite(t.x)).map(t=>[t.x,t.y,t.r]),lamp:(b.group.userData.groundLightSources||[]).map(s=>[s.x,s.y]),survey:(b.group.userData.surveyObjects||[]).map(s=>[s.id,s.x,s.y])}});return {points,chunks,quality:R.quality,px:R.effects().pixelRatio};}"""
# Movement runs the actual fixed-step character and vehicle solvers; pose is
# staged on a mapped straight section for reproducibility, not a synthetic scene.
WALK="""s=>{const R=roc3d,O=R.ow(),m=R.me,A=s[0],B=s[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L,h=Math.atan2(dy,dx),x=A[0]+40*dx+4.3*dy,y=A[1]+40*dy-4.3*dx,z=R.walkGround(x,y);R.setView(null);Object.assign(m,{x,y,z,drawZ:z,heading:h,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=h-Math.PI/2;R.rig.pivot=null;R.keys.clear();R.keys.add('w');return {x,y,dx,dy,z};}"""
DRIVE="""s=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,A=s[0],B=s[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L,h=Math.atan2(dy,dx),x=A[0]+20*dx,y=A[1]+20*dy,z=R.vehicleGroundAt(x,y);R.setView(null);Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});Object.assign(m,{x,y,z,drawZ:z,heading:h,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=h-Math.PI/2;R.rig.pivot=null;R.keys.clear();O.enterCar();R.keys.add('w');return {x,y,z,dx,dy,driving:O.driving};}"""
def inspect(browser,base,label):
    srv,url=serve(base)
    page=browser.new_page(viewport={'width':1000,'height':650},device_scale_factor=1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(url+'?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
        page.evaluate("document.querySelector('#gs-free-roam').click()")
        page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
        page.evaluate("()=>roc3d.respawnAt({x:9743.66,y:-6073.38,name:'Crescent road QA'},[])")
        page.wait_for_function("roc3d.me.ready&&!roc3d.travel() && ['256:37:-24','256:38:-24'].every(id=>roc3d.chunks.get(id)?.group)",timeout=180000)
        state=None;captures=[]
        for i,v in enumerate(VIEWS):
            page.evaluate(FREEZE);page.evaluate("v=>roc3d.setView(v)",v)
            cid=f"256:{math.floor(v['x']/256)}:{math.floor(v['y']/256)}"
            page.wait_for_function("id=>roc3d.chunks.get(id)?.group",arg=cid,timeout=120000)
            page.wait_for_timeout(500);page.evaluate(FREEZE)
            shot=page.evaluate(CAPTURE,v);img=Image.open(io.BytesIO(base64.b64decode(shot.pop('data').split(',',1)[1]))).convert('RGB')
            img.save(OUT/f'{label}-{i}.png');captures.append(shot)
            if i==0:state=page.evaluate(CORE,SEG)
            print(label,'view',i,shot,flush=True)
        page.evaluate("()=>{roc3d.setView(null);roc3d.respawnAt({x:9605,y:-6097,name:'Crescent traverse'},[])}")
        page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
        page.evaluate(FREEZE)
        a=page.evaluate(WALK,SEG)
        walk=page.evaluate("""a=>{const R=roc3d,m=R.me;for(let i=0;i<160;i++)R.step(1/60);R.keys.clear();return {distance:Math.hypot(m.x-a.x,m.y-a.y),progress:(m.x-a.x)*a.dx+(m.y-a.y)*a.dy,solid:R.characterSolid(m.x,m.y,m.z),z:m.z,ground:R.walkGround(m.x,m.y,m.z)};}""",a)
        a=page.evaluate(DRIVE,SEG);assert a['driving'],a
        drive=page.evaluate("""a=>{const R=roc3d,O=R.ow(),c=O.car;let speed=0;for(let i=0;i<240;i++){R.step(1/60);speed=Math.max(speed,O.carLinearSpeed||0);}R.keys.clear();return {progress:(c.x-a.x)*a.dx+(c.y-a.y)*a.dy,speed,health:c.health,driving:O.driving};}""",a)
        print(label,'actual traversal',walk,drive,'surfaces',state['points'],'lamps',[len(c['lamp']) for c in state['chunks']],flush=True)
        assert not errors,errors
        return {'state':state,'walk':walk,'drive':drive,'captures':captures}
    finally:page.close();srv.shutdown()
with sync_playwright() as p:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    browser=p.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    before=inspect(browser,pathlib.Path(sys.argv[1]),'before')
    after=inspect(browser,pathlib.Path(sys.argv[2]),'after')
    browser.close()
b,a=before['state'],after['state']
assert b['quality']==a['quality']=='low' and b['px']==a['px']==1
for x,y in zip(b['chunks'],a['chunks']):
    assert x['cid']==y['cid'] and x['road']==y['road'] and x['features']==y['features'] and x['survey']==y['survey'],(x['cid'],'non-reviewed geometry changed')
for x,y in zip(b['points'],a['points']):
    if x['side']==0:
        assert x['surface']==y['surface']=='asphalt' and abs(x['z']-y['z'])<.001 and not y['solid'],(x,y)
    elif x['surface']=='concrete':
        assert y['surface']=='grass' and y['z']<x['z']-.15,(x,y)
assert sum(p['side']!=0 and p['surface']=='grass' for p in a['points'])>=8
assert all(v['walk']['distance']>1.5 and not v['walk']['solid'] and abs(v['walk']['z']-v['walk']['ground'])<.5 and v['drive']['progress']>8 and v['drive']['driving'] and v['drive']['health']>95 for v in [before,after]),[before['walk'],after['walk'],before['drive'],after['drive']]
# No inferred lamps in the interior of either straight portion near the mapped
# centerline. Observed/source-backed Fairport Road approaches remain separate.
def corridor_lamps(c):
    (u,v),(x,y)=SEG;dx,dy=x-u,y-v;L=math.hypot(dx,dy)
    return [(px,py) for px,py in c['lamp'] if 10<((px-u)*dx+(py-v)*dy)/L<L-10 and abs(((py-v)*dx-(px-u)*dy)/L)<8]
assert sum(len(corridor_lamps(c)) for c in a['chunks'])==0
print('Exact non-sidewalk geometry, mapped source objects, road heights and interior lamp absence PASS',flush=True)
print('Road-edge material and traversal checks PASS',flush=True)
for i in range(len(VIEWS)):
    imgs=[Image.open(OUT/f'{j}-{i}.png').convert('RGB') for j in ('before','after')]
    w,h=imgs[0].size;out=Image.new('RGB',(w*2,h+34),'#111820');d=ImageDraw.Draw(out)
    for j,img in enumerate(imgs):out.paste(img,(w*j,34));d.text((10+w*j,10),['BEFORE','SOURCE-REVIEWED CRESCENT'][j],fill='#ffffff')
    out.save(OUT/f'matched-{i}.jpg',quality=90)
(OUT/'metrics.json').write_text(json.dumps({'before':{**before,'state':None},'after':{**after,'state':None},'surfaces':[b['points'],a['points']]},indent=2))
