"""Actual game collision callback, native rig tumble, recovery and lethal transition.
Only test position and ordinary traffic vehicle state are staged. The actual
swept capsule, street AI, health and character solver own the hit.
"""
import base64,json,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1] if len(sys.argv)>1 else ".cloud/site").resolve()
out=Path(os.environ.get("ROC_IMPACT_QA_OUT","qa-impact-output"));out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(("127.0.0.1",0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
  time.sleep(.3)
  with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    page=browser.new_page(viewport={"width":900,"height":650});page.set_default_timeout(120000);errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    # Observe every actual rendered game frame, rather than polling a short
    # ragdoll interval over a slow WebGL/CDP transport. No gameplay clock change.
    page.add_init_script("""(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>raf(t=>{fn(t);window.qaObserve?.();});})()""")
    page.goto(f"http://127.0.0.1:{port}/?quality=low",wait_until="domcontentloaded")
    page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000);page.locator("#gs-free-roam").click()
    page.wait_for_function("roc3d?.me?.ready&&!roc3d.shell()?.opaqueMenu",timeout=240000)
    fixture=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,v=(await fetch('release.json').then(x=>x.json())).version,{along,LANE}=await import('./gameplay.js?v='+v);
      const edges=o.graph().edges.filter(e=>e.len>24);
      for(const e of edges)for(let s=8;s<e.len-12;s+=3){
        const off=e.oneway?0:LANE,p=along(e,s,off),q=along(e,s+3.0,off),z=r.walkGround(q.x,q.y);
        if(Math.hypot(q.x-m.x,q.y-m.y)>75||!r.chunks.get('256:'+Math.floor(q.x/256)+':'+Math.floor(q.y/256))?.group||r.characterSolid(q.x,q.y,z)||r.water.waterAt(q.x,q.y)||Math.abs(r.vehicleGroundAt(p.x,p.y,z+.6)-z)>.30)continue;
        if(Math.abs(Math.hypot(p.x-q.x,p.y-q.y)-3)>.1||Math.abs(p.heading-q.heading)>.1)continue;
        window.qaStage=()=>{Object.assign(m,{x:q.x,y:q.y,z,drawZ:z,speed:0,vx:0,vy:0,vz:0,heading:q.heading,grounded:true,action:null});
          r.rig.mode='mid';r.cam.yaw=q.heading-Math.PI/2;r.keys.clear();o.traffic.cars=[{id:'car991',kind:'sedan',e,s,...p,speed:10,pace:1,wait:0,color:1,fuelLitres:40}];
          o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;o.traffic.peds=[];};
        return {q,p,z,s};}
      throw Error('No same-grade safe loaded test road');}""")
    print("Staged ordinary traffic approach on loaded road",fixture,flush=True)
    page.evaluate("""()=>{const r=roc3d;window.qaProbe=()=>{const a=r.anim().rig||r.anim().r,g=a.root.parent;
        return {action:r.me.action?.kind||null,physical:!!r.me.action?.physicalImpact,health:r.ow().police.health,root:g.position.toArray(),tilt:Math.acos(Math.min(1,Math.max(-1,1-2*(g.quaternion.x*g.quaternion.x+g.quaternion.z*g.quaternion.z)))),ground:r.me.z,camera:r.rig.mode,native:!!a.nativeAnatomy};};
        window.qaTrace={first:null,peak:null,png:null,deathPeak:null};window.qaObserve=()=>{const p=qaProbe();if(r.failure()?.kind==='flatlined'&&r.failure()?.phase==='impact'){if(!qaTrace.deathPeak||p.tilt>qaTrace.deathPeak.tilt)qaTrace.deathPeak=p;}if(!p.physical)return;qaTrace.first||=p;
          if(!qaTrace.peak||p.tilt>qaTrace.peak.tilt){qaTrace.peak=p;if(p.tilt>.8)try{qaTrace.png=r.renderer.domElement.toDataURL('image/png').split(',')[1];}catch{}}};qaStage();}""")
    page.wait_for_function("qaTrace.first!==null",timeout=30000)
    impact=page.evaluate("qaTrace.first");assert impact["health"]<100 and impact["physical"],impact
    page.wait_for_function("qaTrace.peak?.tilt>.8",timeout=30000)
    tumble=page.evaluate("qaTrace.peak");print("Actual articulated collision:",tumble,flush=True)
    _,png=page.evaluate("[qaTrace.peak,qaTrace.png]")
    if png:(out/"actual-tumble.png").write_bytes(base64.b64decode(png))
    page.wait_for_function("!roc3d.me.action",timeout=30000)
    recovered=page.evaluate("qaProbe()");assert recovered["tilt"]<.1 and recovered["health"]==impact["health"],recovered
    page.screenshot(path=str(out/"actual-recovered.png"),timeout=90000)
    # Start at a lower health to prove the same real contact is lethal and the
    # cinematic takes over without stacking another impact or duplicate damage.
    page.evaluate("()=>{roc3d.ow().police.health=15;qaStage();}")
    page.wait_for_function("roc3d.failure()?.kind==='flatlined'",timeout=30000)
    lethal=page.evaluate("()=>({failure:roc3d.failure(),health:roc3d.ow().police.health,pose:qaProbe()})")
    assert lethal["health"]==0 and lethal["failure"]["kind"]=="flatlined",lethal
    page.wait_for_function("qaTrace.deathPeak?.tilt>.8",timeout=45000)
    death_peak=page.evaluate("qaTrace.deathPeak");assert death_peak["health"]==0,death_peak
    page.wait_for_function("!roc3d.failure()&&roc3d.me.ready&&roc3d.ow().police.health===100",timeout=120000)
    respawned=page.evaluate("qaProbe()");assert respawned["action"] is None and respawned["tilt"]<.1,respawned
    assert not errors,errors
    if os.environ.get("ROC_EXPECT_NATIVE")=="1":assert impact["native"],impact
    result={"fixture":fixture,"impact":impact,"tumble":tumble,"recovered":recovered,"lethal":lethal,"deathPeak":death_peak,"respawned":respawned,"pageErrors":errors}
    (out/"measurements.json").write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)
    browser.close()
finally:server.terminate()
