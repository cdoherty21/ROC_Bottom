"""Real pinned regional game A/B city-life smoke. Source overrides only the five
changed runtime files. A fresh browser save is used for every matched run.
CPU timing and frustum-visible population are software-browser measurements,
not a physical GPU FPS claim.
"""
import json, os, shutil, socket, subprocess, sys, time, re, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1] if len(sys.argv)>1 else '.cloud/site').resolve()
assert (site/'release.json').is_file(),site
base='3b0eef9cc09eb797026575a3a9163522d22f32d5'
code_site=Path(os.environ.get('ROC_QA_CODE_SITE',str(site))).resolve()
from urllib.parse import urlsplit
root=Path.cwd();out=root/'qa-city-life-output';out.mkdir(exist_ok=True)
mods={'ambient_stops.js':'ambient_stops.mjs','gameplay.js':'gameplay.js','world_sim.js':'world_sim.js','life.js':'life.js','play3d.js':'play3d.js','open_world.js':'open_world.js'}

def fix(s):
    s=re.sub(r"(['\"`])\./([\w-]+)\.mjs\1",r"\1./\2.js\1",s)
    # Relative static game modules: use the same known paths as the packed build.
    s=re.sub(r"(['\"`])(/[^'\"`? ]+\.(?:js|mjs|json|css|jpg))(?=['\"`?])",lambda m:m[1]+'./'+m[2][1:].replace('.mjs','.js') if (site/m[2][1:].replace('.mjs','.js')).exists() else m[0],s)
    return s

def route_for(candidate):
    sources={}
    for n,p in mods.items():
        if n=='play3d.js':
            s=(code_site/n).read_text().replace('birdGroundAt:walkGroundAt,surface:(x,y)=>groundSurfaceAt(x,y,true),','birdGroundAt:walkGroundAt,')
            if candidate:s=s.replace('hour:()=>CLOCK?.hour??12,birdGroundAt:walkGroundAt,','hour:()=>CLOCK?.hour??12,birdGroundAt:walkGroundAt,surface:(x,y)=>groundSurfaceAt(x,y,true),')
        else:s=fix((root/p).read_text() if candidate else subprocess.check_output(['git','show',f'{base}:{p}'],text=True))
        sources[n]=s
    def handle(r):
        n=r.request.url.split('?')[0].rsplit('/',1)[-1]
        if n in sources:r.fulfill(content_type='text/javascript',body=sources[n]);return
        path=urlsplit(r.request.url).path.lstrip('/') or 'index.html'
        local=code_site/path
        if code_site!=site and not path.startswith('map/') and path!='release.json' and local.is_file():r.fulfill(path=str(local));return
        r.continue_()
    return handle

hook='''()=>{const r=roc3d,t=r.ow().traffic,old=t.update.bind(t);const st={n:0,ms:[],near:0,visible:0,cars:0,active:0,recover:0,visits:{},newVisible:0,entries:0,maxStep:0,stepViolations:0,offPavement:0,pedSamples:0,blocked:0,peakPeds:0,peakCars:0,visitors:new Set(),unique:new Set(),target:[]};
window.__life={st,t,last:null,pumping:false,liveN:0,pumpN:0};t.update=(dt,c)=>{__life.last=c;if(__life.pumping)__life.pumpN++;else __life.liveN++;const prev=new Map(t.peds.map(p=>[p.id,[p.x,p.y]]));const now=performance.now();old(dt,c);const elapsed=performance.now()-now;st.ms.push(elapsed);st.n++;st.near+=t.peds.filter(p=>Math.hypot(p.x-c.player.x,p.y-c.player.y)<45).length;st.visible+=t.peds.filter(p=>!c.hidden(p.x,p.y)).length;st.cars+=t.cars.length;st.peakPeds=Math.max(st.peakPeds,t.peds.length);st.peakCars=Math.max(st.peakCars,t.cars.length);
for(const p of t.peds){const a=prev.get(p.id);st.unique.add(p.id);if(a){const d=Math.hypot(p.x-a[0],p.y-a[1]);st.maxStep=Math.max(st.maxStep,d);if(d>dt*4.2+.035)st.stepViolations++;if(d>.001)st.active++;}else{st.entries++;if(!c.hidden(p.x,p.y)&&!p.fromBus&&p.state!=='board')st.newVisible++;}
 if(p.visit){const kind=p.visit.shop.startsWith('mapped-venue:')?'recorded-frontage':p.visit.routine||'kiosk';st.visits[kind]=(st.visits[kind]||0)+1;st.visitors.add(p.id+':'+p.visit.shop);}
 if(p.state==='recover'||p.stuck>3)st.recover++;if(p.state==='walk'&&!p.cross){st.pedSamples++;if(c.sidewalk(p.x,p.y)===false)st.offPavement++;if(c.blocked(p.x,p.y))st.blocked++;}
}if(st.n%120===0)st.target.push(t.populationTarget);};}'''

with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
results={}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        runs=[('before-day',False,13),('after-day',True,13),('after-night',True,2)]
        if len(sys.argv)>2:runs=[r for r in runs if r[0] in sys.argv[2:]]
        for label,candidate,hour in runs:
            page=browser.new_page(viewport={'width':960,'height':600},device_scale_factor=1);page.set_default_timeout(120000)
            errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print(label,'PAGE ERROR',str(e),flush=True)))
            page.add_init_script(f"localStorage.setItem('roc.settings.v1',JSON.stringify({{clock:'frozen',quality:'low',look:2,season:'fall',weather:'sun',time:'{'night' if hour<6 else 'day'}'}}));")
            page.route('**/*',route_for(candidate));page.goto(f'http://127.0.0.1:{port}/?quality=low',wait_until='domcontentloaded',timeout=180000)
            page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
            page.wait_for_function("window.roc3d?.me?.ready && roc3d.ow()?.car?.placed && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240000)
            # Start in the ordinary downtown free-roam spawn, face East Main.
            page.evaluate(f'''()=>{{const r=roc3d;r.clock().hour={hour};r.clock().running=false;r.weather().setSky({{a:'{'night' if hour<6 else 'day'}',b:'{'night' if hour<6 else 'day'}',t:0}});r.cam.yaw=-Math.PI/2;r.cam.pitch=.02;r.rig.touched(performance.now());}}''')
            stage=page.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,quality:roc3d.quality,road:document.body.innerText.slice(-350)})');print(label,'stage',stage,flush=True)
            page.evaluate(hook)
            # A normal keyboard leg and normal game rendering establish the
            # actual scene. Then sample extra time in the live Traffic instance
            # with its genuine loaded-map callbacks (no mocked surfaces).
            page.evaluate('()=>{if(!__life.last)roc3d.step(1/60);return {n:__life.st.n,last:!!__life.last,paused:roc3d.shell()?.paused,playing:roc3d.shell()?.playing};}')
            page.wait_for_function('window.__life.last',timeout=90000)
            print(label,'actual traffic hook attached',page.evaluate('()=>({n:__life.st.n,peds:__life.t.peds.length})'),flush=True)
            page.screenshot(path=str(out/f'{label}-early.png'),timeout=120000)
            page.keyboard.down('w');page.wait_for_timeout(1800);page.keyboard.up('w')
            page.evaluate('''async()=>{const a=__life;for(let i=0;i<900;i++){
              a.pumping=true;try{a.t.update(1/30,a.last);}finally{a.pumping=false;}
              if(i%90===89)await new Promise(r=>setTimeout(r,0));
            }}''')
            page.wait_for_timeout(500)
            page.screenshot(path=str(out/f'{label}.png'),timeout=120000)
            page.evaluate('()=>{roc3d.cam.yaw=0;roc3d.rig.touched(performance.now());}')
            page.wait_for_timeout(500)
            page.screenshot(path=str(out/f'{label}-north.png'),timeout=120000)
            report=page.evaluate('''()=>{const {st,t}=__life,ms=st.ms.sort((a,b)=>a-b),r=roc3d;const n=st.n;return {samples:n,liveSamples:__life.liveN,acceleratedAmbientSamples:__life.pumpN,meanMs:ms.reduce((a,b)=>a+b,0)/n,p95ms:ms[Math.floor(n*.95)],near45:st.near/n,visible:st.visible/n,meanCars:st.cars/n,meanMoving:st.active/n,meanRecover:st.recover/n,uniquePeds:st.unique.size,uniqueVisits:st.visitors.size,visitFrames:st.visits,visitsArrived:t.ambientStops.arrivals,visitsCompleted:t.ambientStops.completed,visitsCancelled:t.ambientStops.cancelled,visibleSpawns:st.newVisible,entries:st.entries,maxStep:st.maxStep,stepViolations:st.stepViolations,offPavement:st.offPavement/Math.max(1,st.pedSamples),blocked:st.blocked/Math.max(1,st.pedSamples),peakPeds:st.peakPeds,peakCars:st.peakCars,hour:r.clock().hour,sky:r.weather().time,target:t.populationTarget,meanTarget:st.target,position:[r.me.x,r.me.y,r.me.z],draws:r.renderer.info.render.calls,tris:r.renderer.info.render.triangles,dog:r.scene.getObjectByName('ambient-park-dog')?.visible??null};}''')
            report['errors']=errors;report['stage']=stage;results[label]=report
            assert not errors,errors
            assert report['liveSamples']>0 and report['acceleratedAmbientSamples']==900,report
            assert report['stepViolations']==0 and report['visibleSpawns']==0,report
            assert report['offPavement']<.01 and report['blocked']<.01,report
            assert report['peakPeds']<=25 and report['peakCars']<=15,report
            if hour<6:assert report['visitFrames'].get('park',0)==0 and not report['dog'],report
            else:assert ((report['position'][0]-stage['x'])**2+(report['position'][1]-stage['y'])**2)**.5>.1,report
            print(label,json.dumps(report),flush=True);(out/f'{label}.json').write_text(json.dumps(report,indent=2));page.close()
        browser.close()
        if 'after-day' in results and 'after-night' in results:
            assert results['after-day']['target']['peds']>results['after-night']['target']['peds'],results
finally:
    server.terminate();(out/'metrics.json').write_text(json.dumps(results,indent=2))
