"""One-shot real static-map movement and bridge-query comparison.
Only fixture positions are staged; actual gameplay controls and animation
states handle walking, vehicle interaction, driving and camera. CPU timings
are measured in Chromium/SwiftShader, not a claim about physical laptop FPS.
"""
import gzip
import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

site=Path(sys.argv[1] if len(sys.argv)>1 else ".cloud/site").resolve()
assert (site/"release.json").is_file()
print("Release:",(site/"release.json").read_text(),flush=True)
# Real shipped chunk bridge records, not a fabricated city. Registering all
# simulates remembered bridge profiles after traversing the world.
bridges={}
for p in sorted((site/"map"/"detail").glob("*.json.gz")):
    try:
        with gzip.open(p,"rt") as f: chunk=json.load(f)
        for b in (chunk.get("hydro") or {}).get("bridges",[]):
            bridges.setdefault(b["id"],b)
    except (OSError,ValueError,KeyError):
        raise RuntimeError(f"Could not read actual map detail: {p}")
assert len(bridges)>10, len(bridges)
(site/"qa-bridge-profiles.json").write_text(json.dumps(list(bridges.values()),separators=(",",":")))
with socket.socket() as s:
    s.bind(("127.0.0.1",0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
out=Path("qa-movement-output");out.mkdir(exist_ok=True)
try:
    time.sleep(.3)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        page=browser.new_page(viewport={"width":1024,"height":720},device_scale_factor=1);page.set_default_timeout(90_000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        try:
            page.goto(f"http://127.0.0.1:{port}/?quality=low",wait_until="domcontentloaded",timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000);page.locator("#gs-free-roam").click()
            page.wait_for_function("window.roc3d?.me?.ready && roc3d.ow()?.car?.placed && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240_000)
            current=page.evaluate("({x:roc3d.ow().car.x,y:roc3d.ow().car.y,name:'Movement QA'})")
            page.evaluate("(p)=>roc3d.respawnAt(p,['Movement QA'])",current)
            page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180_000)
            # Find an actual loaded, obstacle-free parking area, with room for
            # the car's real hull to travel a short distance along its axis.
            park=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,origin={x:c.x,y:c.y,z:c.z,heading:c.heading};
              const {hullRing}=await import('./collision_core.js');
              const dims=o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).find(v=>v.physicsKey==='own').physicsPose.dims;
              const room=(x,y,z,h)=>{let previous=z;for(let d=-5;d<=15;d+=2){const X=x+Math.cos(h)*d,Y=y+Math.sin(h)*d,g=r.vehicleGroundAt(X,Y,previous+.6),poly=hullRing(X,Y,h,dims);
                if(!Number.isFinite(g)||Math.abs(g-z)>.7||r.vehicleHullHit(poly,g+.05,g+(dims.height||1.5))||r.water.waterAt(X,Y)||!r.chunks.get('256:'+Math.floor(X/256)+':'+Math.floor(Y/256))?.group)return false;previous=g;}return true;};
              for(let radius=0;radius<=78;radius+=3)for(let i=0;i<18;i++){
                const x=origin.x+radius*Math.cos(i*Math.PI/9),y=origin.y+radius*Math.sin(i*Math.PI/9),z=r.vehicleGroundAt(x,y,origin.z+.6);
                if(!Number.isFinite(z))continue;
                for(const h of [origin.heading,origin.heading+Math.PI/2,origin.heading+Math.PI]){
                  if(!room(x,y,z,h))continue;
                  Object.assign(c,{x,y,z,heading:h});const side=dims.width/2+1.5;
                  const a=x-Math.sin(h)*side,b=y+Math.cos(h)*side,g=r.walkGround(a,b,z+.6);
                  if(Math.abs(g-z)>.5||r.characterSolid(a,b,g,{includeOccupied:true}))continue;
                  Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});
                  if(!o.personalProgression.parkingReady())continue;
                  r.cam.yaw=m.heading-Math.PI/2;r.rig.touched(performance.now());r.keys.clear();
                  return {x,y,z,h,dims,player:[a,b,g]};
                }
              }throw Error('No loaded safe practice position found');}""")
            print("Actual loaded practice fixture:",park,flush=True)
            page.wait_for_timeout(600)
            # Walking directly toward the existing parked car must stop at the
            # collision boundary rather than walking through it.
            page.keyboard.down("w")
            page.wait_for_timeout(2000)
            page.keyboard.up("w")
            page.wait_for_timeout(400)
            walk=page.evaluate("""()=>{let r=roc3d,o=r.ow(),m=r.me,c=o.car;return {x:m.x,y:m.y,z:m.z,d:Math.hypot(m.x-c.x,m.y-c.y),solid:r.characterSolid(m.x,m.y,m.z,{includeOccupied:true})}}""")
            assert not walk["solid"],walk
            assert walk["d"] >= park["dims"]["width"]/2 + .20,walk
            assert walk["d"] < park["dims"]["width"]/2 + 1.4,walk
            print("Walk-to-car capsule collision:",walk,flush=True)
            page.screenshot(path=str(out/"walk-collision.png"),timeout=90_000)
            # Real interaction (not direct enterCar / save manipulation).
            page.keyboard.press("e")
            page.wait_for_function("roc3d.ow().carAction?.door>.12",timeout=90_000)
            page.screenshot(path=str(out/"enter-door.png"),timeout=90_000)
            page.wait_for_function("roc3d.ow().driving && roc3d.ow().car.engine",timeout=90_000)
            assert page.evaluate("roc3d.ow().car.placed")
            # Standard controller device injected at the browser input boundary.
            page.evaluate("""()=>{const pad={connected:true,id:'QA DualSense',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};window.qaPad=pad;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad,null,null,null]});}""")
            page.wait_for_timeout(250)
            yaw=page.evaluate("roc3d.cam.yaw")
            page.evaluate("qaPad.axes[2]=.9")
            page.wait_for_function("start=>Math.abs(Math.atan2(Math.sin(roc3d.cam.yaw-start),Math.cos(roc3d.cam.yaw-start)))>.25",arg=yaw,timeout=90_000)
            turned=page.evaluate("roc3d.cam.yaw")
            page.evaluate("qaPad.axes[2]=0;qaPad.buttons[11].value=1;qaPad.buttons[11].pressed=true")
            page.wait_for_function("Math.abs(Math.atan2(Math.sin(roc3d.cam.yaw-(roc3d.ow().car.heading-Math.PI/2)),Math.cos(roc3d.cam.yaw-(roc3d.ow().car.heading-Math.PI/2))))<.12",timeout=90_000)
            page.evaluate("qaPad.buttons[11].value=0;qaPad.buttons[11].pressed=false")
            print("Seated controller yaw movement:",yaw,turned,flush=True)
            page.screenshot(path=str(out/"drive-camera.png"),timeout=90_000)
            # Keyboard acceleration/braking use the current Rapier chassis.
            start=page.evaluate("({x:roc3d.ow().car.x,y:roc3d.ow().car.y})")
            page.keyboard.down("w")
            page.wait_for_function("roc3d.ow().carLinearSpeed>2.5",timeout=90_000)
            page.keyboard.up("w")
            page.keyboard.down(" ")
            page.wait_for_function("roc3d.ow().carLinearSpeed<.6",timeout=90_000)
            page.keyboard.up(" ")
            moved=page.evaluate("(p)=>Math.hypot(roc3d.ow().car.x-p.x,roc3d.ow().car.y-p.y)",start)
            assert moved>.4,moved
            # Real V cycling enters the cockpit. Reverse without a forced
            # backwards-facing camera, then come to rest.
            for _ in range(4):
                if page.evaluate("roc3d.rig.first"):break
                page.keyboard.press("v");page.wait_for_timeout(150)
            assert page.evaluate("roc3d.rig.first")
            page.keyboard.down("s")
            page.wait_for_function("roc3d.ow().car.speed<-.65",timeout=90_000)
            angle=page.evaluate("Math.abs(Math.atan2(Math.sin(roc3d.cam.yaw-(roc3d.ow().car.heading-Math.PI/2)),Math.cos(roc3d.cam.yaw-(roc3d.ow().car.heading-Math.PI/2))))")
            assert angle<.45,angle
            page.keyboard.up("s");page.keyboard.down(" ")
            page.wait_for_function("roc3d.ow().carLinearSpeed<.6",timeout=90_000)
            page.keyboard.up(" ")
            page.screenshot(path=str(out/"cockpit.png"),timeout=90_000)
            while page.evaluate("roc3d.rig.first"):page.keyboard.press("v");page.wait_for_timeout(100)
            page.keyboard.press("e")
            page.wait_for_function("roc3d.ow().carAction?.door>.12",timeout=90_000)
            page.screenshot(path=str(out/"exit-door.png"),timeout=90_000)
            page.wait_for_function("!roc3d.ow().driving && !roc3d.ow().carAction",timeout=90_000)
            assert not page.evaluate("roc3d.characterSolid(roc3d.me.x,roc3d.me.y,roc3d.me.z,{includeOccupied:true})")
            assert page.evaluate("roc3d.ow().car.placed")
            print("Real keyboard drive displacement",moved,"m; reverse cockpit angle",angle,"rad; animated exit, car remains visible/placed.",flush=True)
            # Same actual map, same old and new query results. Warm both
            # before timing two mixed passes; report elapsed CPU, not FPS.
            result=page.evaluate("""async()=>{const r=roc3d,core=await import('./road_grade_core.js'),raw=await fetch('qa-bridge-profiles.json').then(x=>x.json());
              r.water.registerBridges({bridges:raw});
              const spans=raw.map(b=>({half:b.width/2,pts:b.points,kind:b.kind,ids:b.id.split('+')}));
              const near=(x,y,margin)=>{let top=null;for(const s of spans){const p=core.spanProjection(s,x,y);if(p&&p.d<=s.half+margin&&(top===null||p.z>top))top=p.z;}return top;};
              const rail=(x,y,nx,ny,z)=>{for(const s of spans){if(!['road','path'].includes(s.kind))continue;const a=core.spanProjection(s,x,y);if(!a||a.d>s.half||Math.abs(z-a.z)>1)continue;const b=core.spanProjection(s,nx,ny);if(b&&!b.end&&b.d>s.half-.3&&b.d>a.d)return true;}return false;};
              const expected=(x,y,z)=>[core.reachableDeck(spans,x,y,z,['road','path']),core.reachableDeck(spans,x,y,z,['road']),near(x,y,2),rail(x,y,x+.2,y+.1,z)];
              const actual=(x,y,z)=>[r.water.deckAt(x,y,z),r.water.roadDeckAt(x,y,z),r.water.nearDeck(x,y,2),r.water.railBlocks(x,y,x+.2,y+.1,z)];
              const queries=[];for(const s of spans)for(const p of [s.pts[0],s.pts[Math.floor(s.pts.length/2)],s.pts.at(-1)])for(const dx of [0,2,19,110])queries.push([p[0]+dx,p[1]+.2,p[2]+.2]);
              const same=(a,b)=>a.every((v,i)=>v===b[i]||(typeof v==='number'&&typeof b[i]==='number'&&Math.abs(v-b[i])<1e-8));
              for(const q of queries)if(!same(expected(...q),actual(...q)))throw Error('Bridge query changed result '+JSON.stringify(q));
              const time=fn=>{const t=performance.now();for(let j=0;j<2;j++)for(const q of queries)fn(...q);return performance.now()-t;};
              const before=time(expected),after=time(actual);
              return {profiles:spans.length,queries:queries.length*2*4,beforeMs:before,afterMs:after,ratio:before/Math.max(after,.001)};
            }""")
            assert result["profiles"]>10 and result["queries"]>100,result
            assert result["afterMs"]<result["beforeMs"],result
            print("Actual map bridge query comparison:",result,flush=True)
            (out/"measurements.json").write_text(json.dumps({"walk":walk,"seatedYawChange":turned-yaw,"driveMeters":moved,"reverseCockpitAngle":angle,"bridgeQueries":result},indent=2))
            assert not errors,errors
            print("Actual Low world movement, seated camera/controller, animated entry/exit and equivalent bridge queries PASS.",flush=True)
        except BaseException:
            try: page.screenshot(path=str(out/"failure.png"),timeout=20_000)
            except Exception: pass
            raise
        finally: browser.close()
finally: server.terminate()
