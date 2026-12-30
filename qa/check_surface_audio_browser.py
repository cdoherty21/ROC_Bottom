"""A/B actual published regional-game mixer, trusted controls, same terrain.
The candidate route replaces only changed audio/locomotion code and assets.
No production game or user save is modified. Captures post-compressor.
"""
import base64, json, re, subprocess, shutil, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path('.'); OUT=ROOT/'qa-surface-audio-output';OUT.mkdir(exist_ok=True)
URL='https://cdoherty21.github.io/ROC_Bottom/'
# Verify the actual regional map build instead of silently reviewing a
# cached previous road-paint release. Wait for the integrated public version.
pin=json.loads((ROOT/'cloud/regional-release.json').read_text())['map_data_sha']
release={};live=""
for attempt in range(3):
    try:
        with urllib.request.urlopen(URL+f'release.json?qa={time.time_ns()}',timeout=15) as f:release=json.load(f)
        if release.get('map_data_git_sha')==pin:
            with urllib.request.urlopen(URL+f'play3d.js?v={release["version"]}',timeout=20) as f:live=f.read().decode()
            if 'addRoadSurfaceDetails' in live and 'physicalKnock' in live:break
    except (OSError,ValueError,KeyError):release={}
    time.sleep(12)
else:print(f'Pinned map/game not yet live; reviewing actual currently published release {release} (not claiming new-map screenshots)',flush=True)
print('Matched audio baseline release',release,flush=True)
(OUT/'baseline-release.json').write_text(json.dumps(release,indent=2))
S=(ROOT/'play3d.js').read_text(); SURFACE=S[S.index('function surfaceAt('):S.index('function update(dt)',S.index('function surfaceAt('))]
AUDIO_FILES={p.name for p in (ROOT/'audio/field').glob('*.mp3') if re.match(r'(hard|damp|cloth|soft-impact)-\d+\.mp3',p.name)}
TAP="""(()=>{const old=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){const r=old.call(this,d,...a);if(d===this.context.destination&&!window.__qaSoundTap){const t=this.context.createMediaStreamDestination();old.call(this,t);window.__qaSoundTap=t;}return r;};})()"""

def routes(candidate):
    def route(r):
        url=r.request.url;n=url.split('?')[0].rsplit('/',1)[-1];v=url.split('?v=')[-1]
        if candidate and n in AUDIO_FILES:
            r.fulfill(content_type='audio/mpeg',body=(ROOT/'audio/field'/n).read_bytes());return
        if n in ['sfx.js','locomotion.js'] and candidate:
            s=(ROOT/n).read_text().replace(".mjs'",".js'").replace('.mjs\"','.js\"');s=re.sub(r"(from\s+['\"])(?:\./|/)([\w./-]+\.js)(['\"])",lambda m:m[1]+'./'+m[2]+'?v='+v+m[3],s);r.fulfill(content_type='text/javascript',body=s);return
        if candidate and n=='open_world.js':
            res=r.fetch();s=res.text();s=s.replace('VehicleAudio, vehicleSoundProfile, blip, Footsteps,','VehicleAudio, vehicleSoundProfile, blip, Footsteps, footstepCue,')
            old="soundCue('step-hard',{gain:.35,rel:";new="soundCue(footstepCue(api.audioSurfaceAt?.(p.x,p.y,p.z??walkGroundAt(p.x,p.y))||'concrete',.5),{gain:.27,rel:"
            assert old in s;s=s.replace(old,new,1);r.fulfill(response=res,body=s);return
        if n=='play3d.js':
            res=r.fetch();s=res.text();a=s.index('function surfaceAt(');b=s.index('function update(dt)',a)
            if candidate:
                s=s[:a]+SURFACE+s[b:]
                s=s.replace("else if (e === 'hardland') { soundCue('land',{gain:.8});rig.shake(.4); steps.play(surfaceAt(me.x, me.y), 1.2);", "else if (e === 'hardland') { steps.land(surfaceAt(me.x,me.y),.85);rig.shake(.4);")
                s=s.replace("steps.play(surfaceAt(me.x, me.y), .9); rig.shake(.12);","steps.land(surfaceAt(me.x,me.y),.48); rig.shake(.12);")
            if candidate:s=s.replace('sidewalkAt:(x,y)=>groundSurfaceAt(x,y,true),','sidewalkAt:(x,y)=>groundSurfaceAt(x,y,true), audioSurfaceAt:(x,y,z)=>surfaceAt(x,y,z),',1)
            if 'audioSurfaceAt:surfaceAt' not in s:s=s.replace('audio:audioDiagnostics,','audio:audioDiagnostics,audioSurfaceAt:surfaceAt,',1)
            if 'addRoadSurfaceDetails' in s:s=s.replace('window.roc3d = {','window.roc3d = { qaRoadPhoto:v=>{setView(v);placeCamera();present();return renderer.domElement.toDataURL(\"image/png\")},',1)
            r.fulfill(response=res,body=s);return
        r.continue_()
    return route
# Actual paved and grassy lines, with no physical wall or water. Search loaded
# detailed regional surfaces, then reuse the same coordinates/heading in A/B.
PICK="""()=>{const r=roc3d,m=r.me,found={};for(let rad=0;rad<110;rad+=3)for(let i=0;i<24;i++){
const x=m.x+rad*Math.cos(i*Math.PI/12),y=m.y+rad*Math.sin(i*Math.PI/12),z=r.walkGround(x,y),kind=r.audioSurfaceAt(x,y,z);if(found[kind]||!['asphalt','concrete','grass'].includes(kind)||!Number.isFinite(z))continue;
for(let j=0;j<16;j++){const h=j*Math.PI/8;let ok=true;for(let d=0;d<=13;d+=1){const X=x+Math.cos(h)*d,Y=y+Math.sin(h)*d,Z=r.walkGround(X,Y,z+.5);if(!Number.isFinite(Z)||Math.abs(Z-z)>.5||r.audioSurfaceAt(X,Y,Z)!==kind||r.characterSolid(X,Y,Z,{includeOccupied:true})||r.water.waterAt(X,Y)){ok=false;break;}}if(ok){found[kind]={x,y,z,h};break;}}
if(Object.keys(found).length===3)return found;}return found;}"""
MOVE="""p=>{const r=roc3d,m=r.me;Object.assign(m,{x:p.x,y:p.y,z:p.z,drawZ:p.z,vx:0,vy:0,vz:0,speed:0,stride:0,heading:p.h,grounded:true,action:null,crouchOn:false});r.cam.yaw=p.h-Math.PI/2;r.rig.touched(performance.now());r.keys.clear();}"""
START="""()=>{window.__qaChunks=[];const rec=new MediaRecorder(__qaSoundTap.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});window.__qaRecorder=rec;rec.ondataavailable=e=>{if(e.data.size)__qaChunks.push(e.data)};rec.start(1000);}"""
STOP="""async()=>{const rec=__qaRecorder;await new Promise(ok=>{rec.onstop=ok;rec.stop();});return await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(new Blob(__qaChunks,{type:'audio/webm'}));});}"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    places=None;results={}
    for variant in ('before','after'):
        ctx=browser.new_context(viewport={'width':900,'height':650});page=ctx.new_page();page.set_default_timeout(120000);errors=[];req=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:req.append(r.url) if '/audio/field/' in r.url else None)
        page.on('response',lambda r:print('Module load failure:',r.status,r.url,flush=True) if r.status>=400 and '.js' in r.url else None)
        page.add_init_script(TAP);page.route('**/ROC_Bottom/**',routes(variant=='after'))
        page.goto(URL+'?quality=low&fresh=1',wait_until='domcontentloaded')
        try:page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=120000)
        except Exception:
            print('Startup errors:',variant,errors,flush=True);page.screenshot(path=str(OUT/f'{variant}-startup-failure.png'));raise
        assert not page.evaluate('roc3d.audio().unlocked') and not req
        page.locator('#gs-free-roam').click();page.wait_for_function("roc3d?.me?.ready && !roc3d.shell()?.opaqueMenu && roc3d.audio().state==='running'",timeout=240000)
        page.evaluate("()=>{const r=roc3d;r.clock().hour=13;r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'summer'});r.weather().tick(10);r.rig.mode='mid';}")
        page.wait_for_function('window.__qaSoundTap && roc3d.audio().bufferCount>=120',timeout=120000)
        if places is None:places=page.evaluate(PICK);assert set(places)=={'asphalt','concrete','grass'},places;print('Matched regional fixtures:',places,flush=True)
        result={}
        for label,kind,wet in [('dry-concrete','concrete',False),('dry-asphalt','asphalt',False),('dry-grass','grass',False),('wet-asphalt','asphalt',True),('wet-grass','grass',True)]:
            point=places[kind];page.evaluate(MOVE,point);page.evaluate("wet=>{const r=roc3d;r.weather().set({...r.shell().settings,weather:wet?'rain':'sun',time:'day'});r.weather().tick(10);}",wet)
            expected=kind+('-wet' if wet else '');assert page.evaluate('roc3d.audioSurfaceAt(roc3d.me.x,roc3d.me.y,roc3d.me.z)')==expected,(variant,label)
            old=page.evaluate('roc3d.audio()');page.evaluate(START);page.keyboard.down('Alt');page.keyboard.down('w')
            try:page.wait_for_function("n=>(roc3d.audio().cues['legacy-footstep']||0)>=n+5",arg=old['cues'].get('legacy-footstep',0),timeout=30000)
            finally:page.keyboard.up('w');page.keyboard.up('Alt')
            page.wait_for_timeout(300);media=page.evaluate(STOP);raw=OUT/f'{variant}-{label}.webm';raw.write_bytes(base64.b64decode(media));after=page.evaluate('roc3d.audio()');cues={k:v-old['cues'].get(k,0) for k,v in after['cues'].items() if v>old['cues'].get(k,0)};pose=page.evaluate('({x:roc3d.me.x,y:roc3d.me.y,kind:roc3d.audioSurfaceAt(roc3d.me.x,roc3d.me.y,roc3d.me.z)})')
            assert after['activeVoices']<=after['maxVoices'] and cues.get('legacy-footstep',0)>=5,(variant,label,cues)
            assert pose['kind']==expected,(variant,label,pose)
            if variant=='after':
                name='step-grass' if kind=='grass' else 'step-damp' if wet else 'step-'+('asphalt' if kind=='asphalt' else 'hard')
                assert cues.get(name,0)>=4 and not cues.get('step-wet',0) and not cues.get('step-mud',0),(label,cues)
            # Keep native WebM on the free runner; decode and normalize after artifact retrieval.
            result[label]={'cues':cues,'surface':pose,'diag':after,'bytes':raw.stat().st_size};print(variant,label,cues,flush=True)
        # Another real action: a normal jump on the same dry concrete. This
        # invokes clothing rustle (old wooden-floor sample vs actual cloth).
        page.evaluate(MOVE,places['concrete']);page.evaluate("()=>{const r=roc3d;r.weather().set({...r.shell().settings,weather:'sun',time:'day'});r.weather().tick(10);}")
        old=page.evaluate('roc3d.audio()');page.evaluate(START);page.keyboard.press('Space')
        page.wait_for_function("n=>(roc3d.audio().cues.cloth||0)>n",arg=old['cues'].get('cloth',0),timeout=15000)
        page.wait_for_function('roc3d.me.grounded',timeout=15000);page.wait_for_timeout(600)
        raw=OUT/f'{variant}-jump.webm';raw.write_bytes(base64.b64decode(page.evaluate(STOP)));after=page.evaluate('roc3d.audio()');cues={k:v-old['cues'].get(k,0) for k,v in after['cues'].items() if v>old['cues'].get(k,0)}
        assert cues.get('cloth',0)>=1 and after['activeVoices']<=after['maxVoices'];result['jump']={'cues':cues,'diag':after,'bytes':raw.stat().st_size};print(variant,'jump',cues,flush=True)
        if variant=='before' and release.get('map_data_git_sha')==pin and 'addRoadSurfaceDetails' in live:
            # Direct smoke on the published NEW map, not a before/after claim.
            # Capture one known reviewed observed cover in actual compositor.
            f={'x':-659.29,'y':548.52,'z':12.87034629366193}
            page.wait_for_function("f=>[...roc3d.chunks.values()].some(c=>c.group?.userData?.surfaceDetails?.some(o=>o.k==='manhole'&&!o.representative&&Math.hypot(o.x-f.x,o.y-f.y)<.03)&&c.group?.children.some(m=>m.name==='Flush photographed road surface details'&&m.material.map?.userData.photo))",arg=f,timeout=60000)
            import math
            a=.30;d=1.80;x=f['x']+math.cos(a)*d;y=f['y']+math.sin(a)*d;view={'x':x,'y':y,'altitude':f['z']+1.55,'yaw':math.atan2(x-f['x'],f['y']-y),'pitch':-math.atan2(1.55,d),'fov':65}
            image=page.evaluate('(v)=>roc3d.qaRoadPhoto(v)',view);(OUT/'new-map-direct-manhole.png').write_bytes(base64.b64decode(image.split(',')[1]));print('Confirmed published new-map photographed manhole; direct compositor smoke',flush=True)
        assert not errors,errors;results[variant]=result;ctx.close()
    (OUT/'measurements.json').write_text(json.dumps(results,indent=2));browser.close()
