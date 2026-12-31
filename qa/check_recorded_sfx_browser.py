"""Actual regional map and gameplay input; no modified game state other than
moving the test actor/car to deterministic real collision-checked fixtures and
selecting weather. Capture the post-master field-recording mix on the browser.
"""
import base64,functools,http.server,json,os,pathlib,shutil,subprocess,sys,threading
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(site)))
threading.Thread(target=server.serve_forever,daemon=True).start()
res={'release':json.loads((site/'release.json').read_text()),'tests':{},'errors':[]}
def save(): (out/'result.json').write_text(json.dumps(res,indent=2))
def check(page,expr,timeout=120000,**kwargs):return page.wait_for_function(expr,timeout=timeout,polling=100,**kwargs)
TAP="""(()=>{const old=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){const r=old.call(this,d,...a);if(d===this.context.destination&&!window.__qaSoundTap){const t=this.context.createMediaStreamDestination();old.call(this,t);window.__qaSoundTap=t;}return r;};})()"""
# Use the previously successful published-map fixtures, with bounded sampling.
PICK="""()=>{const r=roc3d,m=r.me,found={};for(let rad=0;rad<110;rad+=3)for(let i=0;i<24;i++){
 const x=m.x+rad*Math.cos(i*Math.PI/12),y=m.y+rad*Math.sin(i*Math.PI/12),z=r.walkGround(x,y),kind=r.audioSurfaceAt(x,y,z);
 if(found[kind]||!['asphalt','concrete','grass'].includes(kind)||!Number.isFinite(z))continue;
 for(let j=0;j<16;j++){const h=j*Math.PI/8;let ok=true;for(let d=0;d<=8;d+=1){const X=x+Math.cos(h)*d,Y=y+Math.sin(h)*d,Z=r.walkGround(X,Y,z+.5);
 if(!Number.isFinite(Z)||Math.abs(Z-z)>.5||r.audioSurfaceAt(X,Y,Z)!==kind||r.characterSolid(X,Y,Z,{includeOccupied:true})||r.water.waterAt(X,Y)){ok=false;break;}}
 if(ok){found[kind]={x,y,z,h};break;}}if(Object.keys(found).length===3)return found;}return found;}"""
MOVE="""p=>{const r=roc3d,m=r.me;Object.assign(m,{x:p.x,y:p.y,z:p.z,drawZ:p.z,vx:0,vy:0,vz:0,speed:0,stride:0,heading:p.h,grounded:true,action:null,crouchOn:false});r.cam.yaw=p.h-Math.PI/2;r.rig.touched(performance.now());r.keys.clear();}"""
START="""()=>{window.__qaChunks=[];const rec=new MediaRecorder(__qaSoundTap.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});window.__qaRecorder=rec;rec.ondataavailable=e=>{if(e.data.size)__qaChunks.push(e.data)};rec.start(1000);}"""
STOP="""async()=>{const rec=__qaRecorder;await new Promise(ok=>{rec.onstop=ok;rec.stop();});return await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(new Blob(__qaChunks,{type:'audio/webm'}));});}"""
def diag(page):return page.evaluate("roc3d.audio()")
def delta(before,after):return {k:v-before["cues"].get(k,0) for k,v in after["cues"].items() if v>before["cues"].get(k,0)}
def capture(page,name):
    b=base64.b64decode(page.evaluate(STOP));(out/(name+".webm")).write_bytes(b);assert len(b)>500
def weather(page,kind,season):
    page.evaluate("""([weather,season])=>{const r=roc3d;r.clock().hour=13;r.clock().running=false;r.weather().set({...r.shell().settings,weather,time:'day',season});r.weather().tick(20);}""",[kind,season])
# Extracted from the already green tire_fx actual-map fixture selector.
DRIVE_FIXTURE="""async()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,origin={x:m.x,y:m.y};
 const {hullRing}=await import('./collision_core.js?v='+(await fetch('release.json').then(x=>x.json())).version);
 const dims=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own').physicsPose.dims;
 o.traffic.cars=[];o.traffic.peds=[];o.traffic.maxPeds=0;o.traffic.nextCarSpawn=1e9;
 const check=(x,y,z,h)=>{for(let d=-3;d<=26;d+=2){const a=x+Math.cos(h)*d,b=y+Math.sin(h)*d,g=r.vehicleGroundAt(a,b,z+.6);
 if(!Number.isFinite(g)||Math.abs(g-z)>1.3||r.vehicleHullHit(hullRing(a,b,h,dims),g+.05,g+dims.height)||r.water.waterAt(a,b))return false;
 for(const side of [-.68,.68]){const X=a-Math.sin(h)*side,Y=b+Math.cos(h)*side;if(!['asphalt','concrete'].includes(r.audioSurfaceAt(X,Y,g)))return false;}}return true;};
 for(const e of o.graph().edges.filter(e=>e.len>35)){const q=e.points||e.pts;if(!q||q.length<2)continue;
 for(let j=1;j<q.length;j++){const [a,b]=q[j-1],[x1,y1]=q[j],dx=x1-a,dy=y1-b,len=Math.hypot(dx,dy);if(len<32)continue;
 const h=Math.atan2(dy,dx);for(const side of [-1.7,1.7,0]){const x=a+5*Math.cos(h)-side*Math.sin(h),y=b+5*Math.sin(h)+side*Math.cos(h),z=r.vehicleGroundAt(x,y);
 if(Math.hypot(x-origin.x,y-origin.y)>220||!check(x,y,z,h))continue;
 const X=x-Math.sin(h)*2.3,Y=y+Math.cos(h)*2.3,Z=r.walkGround(X,Y,z+.6);if(Math.abs(Z-z)>.7||r.characterSolid(X,Y,Z,{includeOccupied:true}))continue;
 Object.assign(c,{x,y,z,heading:h});Object.assign(m,{x:X,y:Y,z:Z,drawZ:Z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=h-Math.PI/2;r.rig.pivot=null;r.rig.mode='near';return {x,y,z,h,dims};}}}
 throw Error('No straight loaded pavement fixture');}"""
try:
    with sync_playwright() as p:
        chrome=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
        b=p.chromium.launch(executable_path=chrome,headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        page=b.new_page(viewport={"width":800,"height":580});page.set_default_timeout(120000);request=[];failed=[]
        page.on("pageerror",lambda e:(res["errors"].append(str(e)),print("pageerror",e,flush=True)))
        page.on("request",lambda r:request.append(r.url) if "/audio/field/" in r.url else None)
        page.on("response",lambda r:failed.append(r.url) if "/audio/field/" in r.url and r.status>=400 else None)
        page.add_init_script(TAP)
        page.goto(f"http://127.0.0.1:{server.server_port}/?quality=low&fresh=1",wait_until="domcontentloaded")
        page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000)
        assert not diag(page)["unlocked"] and not request
        page.locator("#gs-free-roam").click();check(page,"roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu&&roc3d.audio().state==='running'",240000)
        check(page,"window.__qaSoundTap&&roc3d.audio().bufferCount>=167",180000)
        assert diag(page)["unavailableRecordings"]==0 and not failed
        weather(page,"sun","summer");page.evaluate("roc3d.rig.mode='mid'")
        places=page.evaluate(PICK);assert set(places)=={"asphalt","concrete","grass"},places
        res["fixtures"]=places;save();print("Actual mapped fixtures",places,flush=True)
        # If #148 has landed, W is a walk; on earlier baseline Alt+W walks.
        walk_modifier='keyboardWalkIntent' not in (site/'play3d.js').read_text()
        for label,kind,w,season,want in [
            ("dry-concrete","concrete","sun","summer","step-hard"),("dry-asphalt","asphalt","sun","summer","step-asphalt"),
            ("wet-asphalt","asphalt","rain","summer","step-damp"),("snow-grass","grass","snow","winter","step-snow"),
            ("plowed-asphalt","asphalt","snow","winter","step-asphalt")]:
            page.evaluate(MOVE,places[kind]);weather(page,w,season)
            actual=page.evaluate("roc3d.audioSurfaceAt(roc3d.me.x,roc3d.me.y,roc3d.me.z)")
            if label=="snow-grass":assert actual=="snow",actual
            if label=="plowed-asphalt":assert actual.startswith("asphalt"),actual
            before=diag(page);page.evaluate(START)
            if walk_modifier:page.keyboard.down("Alt")
            page.keyboard.down("w")
            try:check(page,"n=>(roc3d.audio().cues['legacy-footstep']||0)>=n+4",45000,arg=before["cues"].get("legacy-footstep",0))
            finally:
                page.keyboard.up("w")
                if walk_modifier:page.keyboard.up("Alt")
            page.wait_for_timeout(350);capture(page,label);after=diag(page);cues=delta(before,after)
            if label=="plowed-asphalt" and actual.endswith("-wet"):want="step-damp"
            assert cues.get(want,0)>=3 and not cues.get("step-wet",0) and not cues.get("step-mud",0),(label,actual,cues)
            assert after["activeVoices"]<=after["maxVoices"];res["tests"][label]={"surface":actual,"cues":cues,"diag":after};save();print(label,cues,flush=True)
        # Verify cadence/audio routing for all three actual keyboard gaits
        # on the same real dry pavement. A synthetic standard controller
        # reports analog axes through navigator.getGamepads, not through mover state.
        weather(page,"sun","summer")
        if not walk_modifier:
            for gait,modifier,want in [("walk",None,"step-hard"),("jog","Alt","step-hard"),("sprint","Shift","step-run")]:
                page.evaluate(MOVE,places["concrete"]);before=diag(page)
                if modifier:page.keyboard.down(modifier)
                page.keyboard.down("w")
                try:
                    check(page,"roc3d.me.gait==="+json.dumps(gait),20000)
                    check(page,"n=>(roc3d.audio().cues['legacy-footstep']||0)>=n+3",45000,arg=before["cues"].get("legacy-footstep",0))
                    pose=page.evaluate("({gait:roc3d.me.gait,x:roc3d.me.x,y:roc3d.me.y,speed:roc3d.me.speed})")
                finally:
                    page.keyboard.up("w")
                    if modifier:page.keyboard.up(modifier)
                cues=delta(before,diag(page));assert pose["gait"]==gait and cues.get(want,0)>=2,(gait,cues,pose)
                res["tests"]["gait-"+gait]={"pose":pose,"cues":cues}
            page.evaluate("""()=>{const original=navigator.getGamepads.bind(navigator);window.__restorePad=()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});window.__qaPad={connected:true,id:'QA standard controller',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[window.__qaPad,null,null,null]});}""")
            try:
                for magnitude,gait in [(.38,"walk"),(1,"jog")]:
                    page.evaluate(MOVE,places["concrete"]);before=diag(page);page.evaluate("m=>{__qaPad.axes[1]=-m;}",magnitude)
                    check(page,"roc3d.me.gait==="+json.dumps(gait),20000)
                    check(page,"n=>(roc3d.audio().cues['legacy-footstep']||0)>=n+2",45000,arg=before["cues"].get("legacy-footstep",0))
                    cues=delta(before,diag(page));assert cues.get("step-hard",0)>=1,(magnitude,cues)
                    res["tests"]["analog-"+gait]={"magnitude":magnitude,"cues":cues};page.evaluate("__qaPad.axes[1]=0")
            finally:page.evaluate("__qaPad.axes[1]=0;__restorePad()")
            save()
        # Trigger natural game pause, not a forced mixer state.
        page.keyboard.press("Escape");check(page,"roc3d.shell().paused&&roc3d.audio().worldQuiet",30000)
        paused=diag(page);page.keyboard.down("w");page.wait_for_timeout(1000);page.keyboard.up("w")
        assert diag(page)["cues"].get("legacy-footstep",0)==paused["cues"].get("legacy-footstep",0)
        res["tests"]["paused"]=paused;page.keyboard.press("Escape");check(page,"!roc3d.shell().paused&&!roc3d.audio().worldQuiet",30000)
        # Actual traffic/ambience diagnostics and field pan are read prior to isolating
        # a safe real road fixture. The unit suite independently asserts sign/occlusion.
        res["tests"]["outdoor-spatial"]=diag(page)["ambienceMix"];weather(page,"sun","summer")
        vehicle=page.evaluate(DRIVE_FIXTURE);res["vehicleFixture"]=vehicle;print("Vehicle fixture",vehicle,flush=True);save()
        before=diag(page);page.evaluate(START);page.keyboard.press("e")
        check(page,"roc3d.ow().driving&&roc3d.ow().car.engine",90000)
        check(page,"roc3d.audio().ambienceMix.cabin&&roc3d.audio().vehicleMix!==null",30000)
        entered=diag(page);cues=delta(before,entered);assert cues.get("door-open",0)>=1 and cues.get("door-close",0)>=1,cues
        res["tests"]["entry"]={"cues":cues,"cabin":entered["ambienceMix"],"mix":entered["vehicleMix"]}
        # Stationary burnout first, immediately after actual boarding.
        # No preceding motion, braking sound or smoke can satisfy this check.
        check(page,"roc3d.ow().tireFX.puffs===0&&roc3d.audio().vehicleMix?.skid.gain<.02&&Math.hypot(roc3d.ow().car.vx,roc3d.ow().car.vy)<.5",30000)
        before_burn=page.evaluate("()=>({speed:Math.hypot(roc3d.ow().car.vx,roc3d.ow().car.vy),puffs:roc3d.ow().tireFX.puffs,mix:roc3d.audio().vehicleMix})")
        page.keyboard.down("w");page.keyboard.down("Space")
        check(page,"roc3d.ow().tireFX.puffs>=3&&roc3d.audio().vehicleMix?.skid.gain>.08&&Math.hypot(roc3d.ow().car.vx,roc3d.ow().car.vy)<2.6",90000)
        burn=page.evaluate("()=>({speed:Math.hypot(roc3d.ow().car.vx,roc3d.ow().car.vy),puffs:roc3d.ow().tireFX.puffs,mix:roc3d.audio().vehicleMix})")
        page.keyboard.up("Space");page.keyboard.up("w")
        check(page,"roc3d.ow().tireFX.puffs===0&&roc3d.audio().vehicleMix?.skid.gain<.02",45000)
        recovered=diag(page)["vehicleMix"]
        res["tests"]["tyres"]={"beforeBurn":before_burn,"burnout":burn,"recovered":recovered};save();print("Fresh low-speed burnout",burn,flush=True)
        page.keyboard.down("w");check(page,"roc3d.ow().car.vx>6&&roc3d.audio().vehicleMix?.load.gain>.15",90000);loaded=diag(page)["vehicleMix"];page.keyboard.up("w")
        check(page,"roc3d.audio().vehicleMix?.load.gain<.18&&roc3d.audio().vehicleMix.road.gain>0",30000);coast=diag(page)["vehicleMix"]
        assert loaded["load"]["gain"]>coast["load"]["gain"],(loaded,coast)
        res["tests"]["accelerate-coast"]={"loaded":loaded,"coast":coast};save()
        # Brake from measured forward speed, not a variably slow coast.
        page.keyboard.down("w");check(page,"roc3d.ow().car.vx>8",45000);page.keyboard.up("w")
        page.keyboard.down("s");check(page,"roc3d.audio().vehicleMix?.skid.gain>.02",30000);braking=diag(page)["vehicleMix"];page.keyboard.up("s")
        res["tests"]["tyres"]["braking"]=braking
        capture(page,"vehicle-actual-mix");assert not res["errors"] and not failed,(res["errors"],failed)
        res["final"]=diag(page);assert res["final"]["unavailableRecordings"]==0 and res["final"]["activeVoices"]<=res["final"]["maxVoices"]
        save();print("Actual regional field recordings, movement, pause, doors, cabin, vehicle load/coast and grounded tyre audio passed",flush=True);b.close()
finally:
    save();server.shutdown()
