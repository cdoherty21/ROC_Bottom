"""One-shot actual game A/B. Never deploys or contacts live elevation services.

Both sites are assembled static game releases on the local runner, at the
same camera position, time and graphics preset. Report software draw/triangle
counts, map requests/bytes and source-native ground checks; not laptop FPS.
"""
import argparse, base64, gzip, http.server, json, math, pathlib, shutil, struct, threading
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument('--baseline',type=pathlib.Path,required=True);p.add_argument('--candidate',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True)
args=p.parse_args();args.output.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def serve(root):
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(root),**kw))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server
def native_checks(root,x,y):
    tx,ty=math.floor(x/256),math.floor(y/256)
    d=json.loads(gzip.decompress((root/'map/detail'/f'256_{tx}_{ty}.json.gz').read_bytes()))
    n,g=d['n'],d['grid'];ox,oy=d['origin'];z=struct.unpack(f'<{n*n}h',base64.b64decode(d['terrain_cm']))
    return [[ox+i*g,oy+j*g,z[j*n+i]/100] for i in range(1,n-1,4) for j in range(1,n-1,4)]
servers=[serve(args.baseline),serve(args.candidate)]
# fixed physical camera altitude, public ground locations; no private access.
views=[('low','western-relief',-7140,-370,92,-.24,15),('low','genesee-valley',-2670,3100,98,-.26,18),('auto','western-relief',-7140,-370,92,-.24,15)]
report={}
try:
    with sync_playwright() as p:
        binary=shutil.which('google-chrome') or shutil.which('chromium')
        launch=dict(args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        if binary:launch['executable_path']=binary
        for quality,name,x,y,yaw,pitch,alt in views:
            for label,root,server in [('baseline',args.baseline,servers[0]),('candidate',args.candidate,servers[1])]:
                browser=p.chromium.launch(**launch)
                try:
                    page=browser.new_page(viewport={'width':960,'height':540},device_scale_factor=1)
                    errors=[];sizes={}
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
                    def receipt(r):
                        u=r.url
                        if '/map/detail/' in u or '/map/chunks/' in u:sizes[u.split('?')[0]]=int(r.headers.get('content-length') or 0)
                    page.on('response',receipt)
                    page.add_init_script("""localStorage.setItem('roc.settings.v1',JSON.stringify({season:'fall',weather:'sun',time:'day',clock:'frozen',look:2,radio:false,hints:false,volume:0}));localStorage.setItem('roc.save.v1',JSON.stringify({v:1,player:{x:%s,y:%s,heading:0},hour:13,health:100}));localStorage.setItem('roc.missions.v1','{"seenIntro":true}');"""%(x,y))
                    page.goto(f'http://127.0.0.1:{server.server_address[1]}/?start=0&quality={quality}',wait_until='domcontentloaded',timeout=120000)
                    page.wait_for_function('window.roc3d?.renderer',timeout=180000)
                    page.evaluate('()=>{const r=roc3d.renderer;r.__draw=r.render.bind(r);r.render=()=>{}}')
                    page.wait_for_function('window.roc3d?.me?.ready',timeout=180000)
                    page.evaluate("""v=>{const R=roc3d;R.clock().running=false;R.clock().hour=13;R.setView({x:v[0],y:v[1],yaw:v[2]*Math.PI/180,pitch:v[3],altitude:v[4],h:2.5,fov:62});}""",[x,y,yaw,pitch,alt])
                    page.wait_for_function("""()=>{const R=roc3d,s=R.stream();return s.target?.size&&Array.from(s.target).every(id=>R.chunks.get(id)?.group)}""",timeout=180000)
                    page.evaluate("""async()=>{const R=roc3d,m=await import('./world_sim.js');R.weather()?.setSky(m.skyAt(13));}""")
                    page.wait_for_timeout(700)
                    r=page.evaluate("""v=>{const R=roc3d;R.renderer.__draw(R.scene,R.camera);const s=R.stream();return {image:R.renderer.domElement.toDataURL('image/png'),pos:[R.me.x,R.me.y],draws:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,cache:s.cache.size,streamErrors:s.errors,location:R.region().describe(R.me.x,R.me.y),nativeMaxError:Math.max(...v.map(([x,y,h])=>Math.abs(R.groundAt(x,y)-h))),ground:R.groundAt(R.me.x,R.me.y),vehicleGround:R.vehicleGroundAt(R.me.x,R.me.y),walkGround:R.walkGround(R.me.x,R.me.y),chunks:[...R.chunks.entries()].filter(([id,c])=>c.group).length}}""",native_checks(root,x,y))
                    key=f'{label}-{quality}-{name}'
                    (args.output/(key+'.png')).write_bytes(base64.b64decode(r.pop('image').split(',')[1]))
                    r['pageErrors']=errors;r['detailBytes']=sum(v for u,v in sizes.items() if '/map/detail/' in u);r['detailRequests']=sum('/map/detail/' in u for u in sizes)
                    report[key]=r;(args.output/'result.json').write_text(json.dumps(report,indent=2))
                    print(key,r,flush=True)
                    assert not errors and r['streamErrors']==0 and r['nativeMaxError']<.00001,(key,r)
                finally:browser.close()
finally:
    for server in servers:server.shutdown()
