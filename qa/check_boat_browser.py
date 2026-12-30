"""One-shot smoke of the real static game and optional 3D boat activity.
Only reposition the real player to a collision-safe authored contact fixture.
Actual phone UI, input, camera, cancellation and wallet are exercised.
"""
import os, shutil, socket, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

site=Path(sys.argv[1] if len(sys.argv)>1 else ".cloud/site").resolve()
assert (site/"release.json").is_file()
print("Release:",(site/"release.json").read_text(),flush=True)
with socket.socket() as s:
    s.bind(("127.0.0.1",0)); port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
out=Path("qa-boat-output");out.mkdir(exist_ok=True)
try:
    time.sleep(.3)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        page=browser.new_page(viewport={"width":1024,"height":720});page.set_default_timeout(90_000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        try:
            page.goto(f"http://127.0.0.1:{port}/?quality=low",wait_until="domcontentloaded",timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000);page.locator("#gs-free-roam").click()
            page.wait_for_function('window.roc3d?.me?.ready && document.getElementById("gs-loading").classList.contains("gs-hide")',timeout=240_000)
            page.wait_for_function("roc3d.ow()?.sideMissions?.core?.activities?.has('SM07')",timeout=90_000)
            initial=page.evaluate("roc3d.ow().police.cash")
            # Load real published regional terrain and resolve existing encounter.
            page.evaluate("roc3d.respawnAt({x:6652,y:3901.7,name:'Bay QA'},['Bay QA'])")
            page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180_000)
            where=page.evaluate("""()=>{const r=roc3d,o=r.ow();for(let radius=0;radius<=3;radius+=.5)for(let i=0;i<16;i++){
              const x=6652+Math.cos(i*Math.PI/8)*radius,y=3901.7+Math.sin(i*Math.PI/8)*radius,z=r.walkGround(x,y);
              if(o.nav.walkable(x,y)&&Number.isFinite(z)&&!r.characterSolid(x,y,z)){Object.assign(r.me,{x,y,z,vx:0,vy:0,vz:0,speed:0,grounded:true});r.keys.clear();return {x,y,z};}
            }throw Error('No safe mapped contact for Bay practice');}""")
            print("Mapped encounter fixture:",where,flush=True)
            page.wait_for_function("roc3d.ow().sideMissions.core.status('SM07')==='discovered'",timeout=60_000)
            page.keyboard.press("e");page.wait_for_selector("#story-phone:not([hidden])")
            assert "Float Your Boat" in page.locator("#story-content").inner_text()
            page.get_by_role("button",name="Accept",exact=True).click()
            page.get_by_role("button",name="Start activity",exact=True).click()
            modal=page.locator(".roc-boat");modal.wait_for()
            modal.get_by_role("button",name="Start practice").click()
            page.keyboard.down("w")
            page.wait_for_function("Number(document.querySelector('.roc-boat .status')?.textContent.match(/(\\d+) MPH/)?.[1]) >= 3",timeout=90_000)
            page.keyboard.up("w")
            page.screenshot(path=str(out/"boat-chase.png"),timeout=90_000)
            page.keyboard.press("v");assert "ONBOARD CAMERA" in modal.locator(".badge").inner_text()
            # Phone-wide hover/focus rules must not turn the boat controls
            # white-on-white. Inspect real rendered button contrast.
            page.keyboard.press("Tab")
            colors=page.evaluate(r"""()=>{const e=document.querySelector('.roc-boat .camera');e.focus();
              const s=getComputedStyle(e),rgb=v=>v.match(/\d+/g).slice(0,3).map(Number),lum=v=>rgb(v).reduce((a,c,i)=>a+[.2126,.7152,.0722][i]*c,0);
              return {foreground:s.color,background:s.backgroundColor,contrast:Math.abs(lum(s.color)-lum(s.backgroundColor))};}""")
            assert colors["contrast"]>=90,colors
            page.screenshot(path=str(out/"boat-onboard.png"),timeout=90_000)
            # Leaving is non-rewarding and returns the unchanged character.
            page.keyboard.press("Escape");modal.wait_for(state="detached")
            assert page.evaluate("roc3d.ow().police.cash")==initial
            assert page.evaluate("roc3d.ow().sideMissions.core.status('SM07')")=="active"
            after=page.evaluate("({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z})")
            assert abs(after["x"]-where["x"])<.1 and abs(after["y"]-where["y"])<.1,(after,where)
            page.get_by_role("button",name="Start activity",exact=True).click();modal.wait_for()
            # Feed an actual standard analog input device using read-only HUD
            # telemetry, not a state shortcut. This reproduces the full course
            # through the same input, fixed-step and claim paths as a player.
            page.evaluate("""()=>{const original=navigator.getGamepads.bind(navigator);window.__boatRestorePad=()=>Object.defineProperty(navigator,'getGamepads',{configurable:true,value:original});
             const pad={connected:true,id:'QA standard controller',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};
             Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{const s=document.querySelector('.roc-boat .status');if(!s)return original();
              const stage=Number(s.dataset.gate||0),dist=Number(s.dataset.targetDistance||20),turn=Number(s.dataset.headingError||0);
              pad.axes[0]=-Math.max(-1,Math.min(1,turn*2.8));
              pad.buttons[7].value=stage===5&&dist<4?0:Math.abs(turn)>.65?.45:dist<10?.55:1;
              pad.buttons[0].value=stage===5&&dist<3.5?1:0;pad.buttons[0].pressed=pad.buttons[0].value>0;
              return [pad,null,null,null];}});
             }""")
            modal.get_by_role("button",name="Start practice").click()
            modal.get_by_role("button",name="Return with score").wait_for(timeout=300_000)
            assert "Course complete" in modal.locator(".status").inner_text()
            print("Actual analog course result:",modal.locator(".status").inner_text(),flush=True)
            page.screenshot(path=str(out/"boat-completed.png"),timeout=90_000)
            assert page.evaluate("roc3d.ow().police.cash")==initial
            modal.get_by_role("button",name="Return with score").click()
            modal.wait_for(state="detached")
            page.evaluate("window.__boatRestorePad()")
            page.wait_for_function("roc3d.ow().sideMissions.core.status('SM07')==='completed'")
            assert page.evaluate("roc3d.ow().police.cash")==initial+70
            persisted=page.evaluate("""()=>({wallet:JSON.parse(localStorage.getItem('roc.wallet.v1')),side:JSON.parse(localStorage.getItem('roc.side.missions.v1'))})""")
            assert persisted["wallet"]["rewards"].count("side:SM07")==1
            assert persisted["side"]["records"]["SM07"]["claimed"] is True
            after=page.evaluate("({x:roc3d.me.x,y:roc3d.me.y})")
            assert abs(after["x"]-where["x"])<.1 and abs(after["y"]-where["y"])<.1
            page.reload(wait_until="domcontentloaded",timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000);page.locator("#gs-free-roam").click()
            page.wait_for_function("window.roc3d?.me?.ready && !!roc3d.ow()?.sideMissions?.core",timeout=240_000)
            assert page.evaluate("roc3d.ow().sideMissions.core.status('SM07')")=="completed"
            assert page.evaluate("roc3d.ow().police.cash")==initial+70
            assert not errors,errors
            print("Real game Bay contact, actual phone, 3D WebGL boat, keyboard movement, camera swap, safe cancellation, complete analog run, one-time reward and reload persistence PASS.",flush=True)
        except BaseException:
            try: page.screenshot(path=str(out/"failure.png"),timeout=20_000)
            except Exception: pass
            raise
        finally: browser.close()
finally: server.terminate()
