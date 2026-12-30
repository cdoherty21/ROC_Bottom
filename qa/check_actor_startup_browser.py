"""Fresh phone-sized game startup, delayed and failed character packs, saved wardrobe.

Uses the actual packaged game (real Rochester via CI, an explicitly supplied
synthetic proving map is useful for local checks). No user save is touched.
"""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

site=Path(sys.argv[1] if len(sys.argv)>1 else ".cloud/site").resolve()
assert (site/"release.json").is_file()
out=Path(os.environ.get("ROC_STARTUP_QA_OUT","qa-actor-startup-output"))
out.mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
SAMPLE="""()=>{const r=window.roc3d;if(!r)return null;const a=r.anim()?.rig||r.anim()?.r;return {world:r.me.ready,playing:!!r.shell()?.playing,paused:!!r.shell()?.paused,opaque:!!r.shell()?.opaqueMenu,native:!!a?.nativeAnatomy,skinned:!!a?.skinned,pos:[r.me.x,r.me.y]};}"""
try:
    time.sleep(.3)
    results={}
    with sync_playwright() as pw:
        chrome=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
        cases=os.environ.get("ROC_STARTUP_QA_CASES","normal,delayed,failed,timeout").split(",")
        for case,quality in [("normal","low"),("delayed","low"),("failed","auto"),("timeout","low")]:
            if case not in cases:continue
            browser=pw.chromium.launch(executable_path=chrome,headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
            page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=1)
            page.set_default_timeout(120000);errors=[];pending=[];requests=[];hold=case in ("delayed","timeout")
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.add_init_script("""window.__firstPlayable=null;setInterval(()=>{let r=window.roc3d;
                if(!r||window.__firstPlayable)return;const a=r.anim()?.rig||r.anim()?.r;
                if(r.me.ready&&r.shell()?.playing&&!r.shell()?.opaqueMenu)
                    window.__firstPlayable={native:!!a?.nativeAnatomy,skinned:!!a?.skinned};},20);""")
            def route_native(route):
                requests.append(time.monotonic())
                if case=="failed":route.abort()
                elif hold:pending.append(route)
                else:route.continue_()
            page.route("**/models/people/native-male.glb*",route_native)
            start=time.monotonic()
            def launch(reload=False):
                if reload:page.reload(wait_until="domcontentloaded")
                else:page.goto(f"http://127.0.0.1:{port}/?quality={quality}",wait_until="domcontentloaded")
                page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000)
                # Click the first possible frame; title never awaits optional art.
                page.locator("#gs-free-roam").tap()
                page.wait_for_function("roc3d?.me?.ready",timeout=240000)
            launch()
            world=time.monotonic()
            if hold:
                status=page.evaluate(SAMPLE)
                assert status["opaque"] and status["paused"] and not status["native"],status
                page.keyboard.down("w");page.wait_for_timeout(3000);page.keyboard.up("w")
                unchanged=page.evaluate(SAMPLE)
                assert unchanged["pos"]==status["pos"] and unchanged["opaque"],unchanged
                # Screenshots are supporting evidence; a software-renderer
                # capture must never consume the bounded actor wait itself.
                try:page.screenshot(path=str(out/f"{case}-cover.png"),timeout=1500)
                except Exception as e:print("Cover screenshot unavailable:",type(e).__name__,flush=True)
                if case=="delayed":
                    for r in pending:r.continue_()
                    pending.clear();hold=False
            page.wait_for_function("window.__firstPlayable!==null",timeout=120000)
            visible=time.monotonic()
            first=page.evaluate("window.__firstPlayable")
            expect_native=case in ("normal","delayed")
            assert first=={"native":expect_native,"skinned":True},(case,first)
            assert not errors,errors
            if case!="failed":
                try:page.screenshot(path=str(out/f"{case}-first-play.png"),timeout=45000)
                except Exception as e:print("Gameplay screenshot unavailable:",type(e).__name__,flush=True)
            result={"quality":quality,"first":first,"requests":len(requests),"navigation_to_world_s":round(world-start,3),"world_to_visible_s":round(visible-world,3)}
            if case=="timeout":
                # Allow the delayed model to finish after showing fallback. It
                # must never replace the now-visible hero for this page load.
                page.evaluate("()=>{window.__stableRig=roc3d.anim().rig;}")
                for r in pending:r.continue_()
                pending.clear();hold=False
                page.wait_for_timeout(5000)
                assert page.evaluate("roc3d.anim().rig===window.__stableRig && !roc3d.anim().rig.nativeAnatomy")
            if case=="delayed":
                page.wait_for_function("roc3d.ow()?.personalProgression?.wardrobeInfo().reason===''",timeout=120000)
                cash=page.evaluate("roc3d.ow().police.cash")
                page.keyboard.press("k");page.get_by_role("button",name="Wardrobe",exact=True).tap()
                page.locator('[data-action="personal-wardrobe-wear"][data-arg="lake-effect"]').tap()
                page.wait_for_function("roc3d.ow().personalProgression.wardrobeInfo().active==='lake-effect'")
                changed=page.evaluate("roc3d.ow().personalProgression.wardrobeInfo()")
                assert page.evaluate("roc3d.ow().police.cash")==cash-24
                page.keyboard.press("k")
                launch(reload=True)
                page.wait_for_function("window.__firstPlayable!==null",timeout=120000)
                assert page.evaluate("window.__firstPlayable.native")
                restored=page.evaluate("roc3d.ow().personalProgression.wardrobeInfo()")
                assert restored["active"]=="lake-effect" and restored["colors"]==changed["colors"]
                assert page.evaluate("roc3d.ow().police.cash")==cash-24
                result["wardrobe_reload_preserved"]=True
            assert not errors,errors
            results[case]=result
            (out/"results.json").write_text(json.dumps(results,indent=2))
            print(case,result,flush=True)
            browser.close()
finally:
    server.terminate()
