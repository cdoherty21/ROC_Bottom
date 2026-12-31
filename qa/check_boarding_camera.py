"""Matched actual game boarding-camera captures, not screenshots of a mock.
Existing parked vehicle/player are staged at a verified map spot. All entry,
exit, animation, recenter, camera and collision logic is production code.
Baseline swaps only the pinned previous CameraRig prototype in the real game.
"""
import argparse
import base64
import json
import math
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("--before",type=Path)
parser.add_argument("--auto",action="store_true")
parser.add_argument("--native",action="store_true",help="Require safely loaded native anatomy before actual interaction")
parser.add_argument("--site",type=Path,default=Path(".cloud/site"))
args=parser.parse_args()
site=args.site.resolve();assert (site/"release.json").is_file()
print("Actual release:",(site/"release.json").read_text(),flush=True)
if args.before:
    source=args.before.read_text().replace("/vendor/three.module.min.js","./vendor/three.module.min.js").replace("/driving_core.mjs","./driving_core.js")
    (site/"qa-before-camera.js").write_text(source)
with socket.socket() as s:
    s.bind(("127.0.0.1",0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
out=Path("qa-boarding-output");out.mkdir(exist_ok=True)
quality="auto" if args.auto else "low"

def capture(page,label,action):
    # Take the canvas at the actual animation pose using the game's scene and
    # camera, in the same JS turn. No later screenshot of a completed transfer.
    data=page.evaluate("""({action})=>new Promise((resolve,reject)=>{
      const deadline=performance.now()+90000;
      const read=()=>{const r=roc3d,o=r.ow(),p=o.carAction,b=o.boardingView;
        if(performance.now()>deadline){reject(Error('Did not observe '+action+' transfer pose'));return}
        if(b?.kind===action&&p?.door>.45&&p.seat>.06&&p.seat<.38){
          const s=b.side===-1?-1:1,h=b.heading,c=r.camera.position;
          const side=s*(-Math.sin(h)*(c.x-b.x)+Math.cos(h)*(-c.z-b.y));
          const charSide=s*(-Math.sin(h)*(r.me.x-b.x)+Math.cos(h)*(r.me.y-b.y));
          r.renderer.render(r.scene,r.camera);
          resolve({image:r.renderer.domElement.toDataURL('image/png'),side,charSide,pose:{door:p.door,seat:p.seat},yaw:r.cam.yaw,carHeading:h,
                   native:!!r.anim()?.rig?.nativeAnatomy,realisticFace:!!r.anim()?.rig?.realisticFace,position:{x:r.me.x,y:r.me.y,z:r.me.z},camera:{x:c.x,y:c.y,z:c.z},mode:r.rig.mode,cameraDistance:r.rig.boom});
          return;
        }requestAnimationFrame(read);
      };requestAnimationFrame(read);
    })""",{"action":action})
    image=data.pop("image")
    (out/f"{label}-{action}.png").write_bytes(base64.b64decode(image.split(",",1)[1]))
    print(label,action,data,flush=True)
    return data

def run(browser,label,before=False):
    context=browser.new_context(viewport={"width":1024,"height":720},device_scale_factor=1)
    page=context.new_page();page.set_default_timeout(90_000);errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    try:
        page.goto(f"http://127.0.0.1:{port}/?quality={quality}&fresh=1",wait_until="domcontentloaded",timeout=120_000)
        page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000);page.locator("#gs-free-roam").click()
        page.wait_for_function("window.roc3d?.me?.ready && roc3d.ow()?.car?.placed && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=240_000)
        if args.native:
            page.wait_for_function("window.roc3d?.anim()?.rig?.nativeAnatomy===true",timeout=180_000)
            if os.environ.get("ROC_QA_CAST_V7")=="1":assert page.evaluate("roc3d.anim()?.rig?.realisticFace===true"),"approved V7 head missing"
            print(label,"native character safely loaded before interaction",flush=True)
        if before:
            page.evaluate("""async()=>{const old=await import('./qa-before-camera.js');Object.setPrototypeOf(roc3d.rig,old.CameraRig.prototype)}""")
        # Same verified real-map layby fixture from PR98's actual movement
        # test. Only position the existing player/vehicle; never skip E.
        page.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'Boarding QA'},['Boarding QA'])")
        page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180_000)
        where=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,x=-663.6000427178961,y=538.1378709830383,h=2.5160638468652166,z=r.vehicleGroundAt(x,y,c.z+.6);
          Object.assign(c,{x,y,z,heading:h});const a=x-Math.sin(h)*2.4,b=y+Math.cos(h)*2.4,g=r.walkGround(a,b,z+.6);
          if(!Number.isFinite(g)||Math.abs(g-z)>.5||r.characterSolid(a,b,g,{includeOccupied:true}))throw Error('Unsafe actual fixture');
          Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});
          if(!o.personalProgression.parkingReady())throw Error('Parking guard rejected fixture');
          r.keys.clear();r.cam.yaw=m.heading-Math.PI/2;r.cam.pitch=.27;r.rig.pivot=null;r.rig.touched(performance.now());
          r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
          return {x,y,z,h,player:[a,b,g]};
        }""")
        print(label,"actual fixture",where,flush=True)
        # Select close third-person with real V controls, not forced camera.
        for _ in range(4):
            if page.evaluate("roc3d.rig.mode==='near'"):break
            page.keyboard.press("v");page.wait_for_timeout(100)
        assert page.evaluate("roc3d.rig.mode==='near'")
        page.wait_for_timeout(1900)
        page.keyboard.press("e");enter=capture(page,label,"enter")
        page.wait_for_function("roc3d.ow().driving && !roc3d.ow().carAction && roc3d.ow().car.engine",timeout=90_000)
        # Recenter from an actual standard input device before exiting. This
        # reproduces the inherited rear chase view instead of a hand-set angle.
        page.evaluate("""()=>{const pad={connected:true,id:'QA controller',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};
          window.qaPad=pad;window.qaPadSamples={released:0,pressed:0};
          Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
            pad.timestamp=performance.now();
            qaPadSamples[pad.buttons[11].pressed?'pressed':'released']++;
            return [pad,null,null,null];
          }});}""")
        # Confirm production polling observed a connected, neutral controller.
        # Wall-clock sleeps are not reliable when software rendering is slow.
        # A newly connected pad intentionally ignores already-held buttons.
        page.wait_for_function("qaPadSamples.released>=3")
        page.evaluate("qaPad.buttons[11].value=1;qaPad.buttons[11].pressed=true")
        page.wait_for_function("qaPadSamples.pressed>=1 && Math.abs(Math.atan2(Math.sin(roc3d.cam.yaw-(roc3d.ow().car.heading-Math.PI/2)),Math.cos(roc3d.cam.yaw-(roc3d.ow().car.heading-Math.PI/2))))<.12")
        print(label,"R3 observed samples",page.evaluate("({...qaPadSamples})"),flush=True)
        page.evaluate("qaPadSamples.released=0;qaPad.buttons[11].value=0;qaPad.buttons[11].pressed=false")
        page.wait_for_function("qaPadSamples.released>=2")
        page.wait_for_timeout(1900)
        page.keyboard.press("e");exit_=capture(page,label,"exit")
        page.wait_for_function("!roc3d.ow().driving && !roc3d.ow().carAction",timeout=90_000)
        assert page.evaluate("roc3d.ow().car.placed && !roc3d.characterSolid(roc3d.me.x,roc3d.me.y,roc3d.me.z,{includeOccupied:true})")
        assert exit_["mode"]=="near"
        if args.native:assert enter["native"] and exit_["native"],(enter,exit_)
        if not before:
            assert exit_["side"]>2.5,exit_
            assert exit_["side"]>exit_["charSide"]+1,exit_
            # Respect first person on a second real entry/exit; no side shot
            # may forcibly switch the player's preferred mode.
            page.keyboard.press("e")
            page.wait_for_function("roc3d.ow().driving && !roc3d.ow().carAction",timeout=90_000)
            for _ in range(4):
                if page.evaluate("roc3d.rig.first"):break
                page.keyboard.press("v");page.wait_for_timeout(100)
            assert page.evaluate("roc3d.rig.first")
            page.keyboard.press("e")
            page.wait_for_function("roc3d.ow().boardingView?.kind==='exit' && roc3d.ow().carAction?.door>.2",timeout=90_000)
            assert page.evaluate("roc3d.rig.first")
            page.wait_for_function("!roc3d.ow().driving && !roc3d.ow().carAction",timeout=90_000)
            assert page.evaluate("roc3d.rig.first && roc3d.ow().car.placed")
        assert not errors,errors
        return {"where":where,"enter":enter,"exit":exit_}
    except BaseException:
        try:page.screenshot(path=str(out/f"{label}-failure.png"),timeout=20_000)
        except Exception:pass
        raise
    finally:context.close()

try:
    time.sleep(.3)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,
            args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        try:
            results={}
            if args.before:results["before"]=run(browser,quality+"-before",True)
            results["after"]=run(browser,quality+"-after")
            if "before" in results:
                a,b=results["before"],results["after"]
                assert math.dist([a["where"]["x"],a["where"]["y"]],[b["where"]["x"],b["where"]["y"]])<.01
                assert b["exit"]["side"]>a["exit"]["side"]+1.3,(a["exit"],b["exit"])
                print("Matched real-map driver-side exit camera clearance:",a["exit"]["side"],"->",b["exit"]["side"],"m",flush=True)
            (out/f"{quality}-measurements.json").write_text(json.dumps(results,indent=2))
            print(quality,"real E entry, door pose, R3, exit, unchanged car and first-person preference PASS.",flush=True)
        finally:browser.close()
finally:server.terminate()
