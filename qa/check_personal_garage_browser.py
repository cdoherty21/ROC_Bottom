"""One-shot real map / personal garage purchase and retrieval browser smoke.

The only test fixture manipulation is player positioning at loaded, collision-safe
authored mission sites; progress, payment, phone and inputs follow actual runtime.
This checks user flows, not visual fidelity or desktop GPU performance.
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

site = Path(sys.argv[1] if len(sys.argv) > 1 else ".cloud/site").resolve()
assert (site / "release.json").is_file(), "Build static candidate first"
print("Static candidate:", (site / "release.json").read_text(), flush=True)
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
server = subprocess.Popen(
    [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(site)],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
out = Path("qa-personal-garage-output")
out.mkdir(exist_ok=True)
try:
    time.sleep(.3)
    with sync_playwright() as p:
        chrome = os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium")
        browser = p.chromium.launch(
            executable_path=chrome, headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 1024, "height": 720})
        page.set_default_timeout(90_000)
        errors = []
        page.on("pageerror", lambda e: (errors.append(str(e)), print("PAGE ERROR:", e, flush=True)))
        page.on("response",lambda response: print("HTTP",response.status,response.url,flush=True) if response.status>=400 else None)
        page.on("console", lambda m: print("CONSOLE:", m.text[:300], flush=True) if m.type == "error" else None)
        try:
            page.goto(f"http://127.0.0.1:{port}/?quality=low", wait_until="domcontentloaded", timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)", timeout=240_000)
            page.locator("#gs-free-roam").click()
            page.wait_for_function('window.roc3d?.me?.ready && document.getElementById("gs-loading").classList.contains("gs-hide")', timeout=240_000)
            page.wait_for_function("roc3d.ow()?.sideMissions?.core?.activities?.size >= 6", timeout=60_000)
            initial = page.evaluate("roc3d.ow().police.cash")
            print("Ready; existing wallet:", initial, flush=True)
            # Stream the real market area, then use test fixture positioning
            # only at nearby admissible generated paths.
            page.evaluate("roc3d.respawnAt({x:605,y:1380.4,name:'Market QA'},['Market QA'])")
            page.wait_for_function("roc3d.me.ready && !roc3d.travel()", timeout=180_000)

            def place(point):
                result = page.evaluate("""([x,y])=>{
                    const r=roc3d,o=r.ow(),m=r.me;
                    let q=null;
                    for(let radius=0;radius<=3&&!q;radius+=.5)for(let i=0;i<16&&!q;i++){
                        const a=x+Math.cos(i*Math.PI/8)*radius,b=y+Math.sin(i*Math.PI/8)*radius;
                        const z=r.walkGround(a,b);
                        if(o.nav.walkable(a,b)&&Number.isFinite(z)&&!r.characterSolid(a,b,z))q={x:a,y:b,z};
                    }
                    if(!q)throw Error('No loaded collision-safe test fixture near '+x+','+y);
                    Object.assign(m,q,{vx:0,vy:0,vz:0,speed:0,grounded:true});
                    r.keys.clear();
                    return q;
                }""", point)
                print("Placed at loaded walk target:", result, flush=True)

            place([605, 1380.4])
            page.wait_for_function("roc3d.ow().sideMissions.core.status('SM01')==='discovered'", timeout=90_000)
            page.keyboard.press("e")
            page.wait_for_selector("#story-phone:not([hidden])")
            assert "Plate Expectations" in page.locator("#story-content").inner_text()
            page.get_by_role("button", name="Accept", exact=True).click()
            page.wait_for_function("roc3d.ow().sideMissions.core.mission?.id==='SM01'")
            page.screenshot(path=str(out / "accepted.png"))
            page.keyboard.press("k")
            page.wait_for_selector("#story-phone", state="hidden")

            for index in range(5):
                step = page.evaluate("roc3d.ow().sideMissions.core.step")
                place(step["at"])
                # Let the active target and terrain be re-resolved first.
                page.wait_for_timeout(500)
                page.keyboard.press("e")
                if step["type"] == "choice":
                    page.wait_for_selector("#story-phone:not([hidden])")
                    page.get_by_role("button", name=step["options"][step["correct"]], exact=True).click()
                    page.keyboard.press("k")
                    page.wait_for_selector("#story-phone", state="hidden")
                page.wait_for_function(
                    "(i)=>{let c=roc3d.ow().sideMissions.core;return c.status('SM01')==='completed'||c.progress>i}",
                    arg=index, timeout=90_000)
                print("Actual E objective advanced:", index + 1, step["type"], flush=True)

            persisted = page.evaluate("""()=>({wallet:JSON.parse(localStorage.getItem('roc.wallet.v1')),
                  side:JSON.parse(localStorage.getItem('roc.side.missions.v1')),
                  cash:roc3d.ow().police.cash})""")
            assert persisted["cash"] == initial + 65, persisted
            assert persisted["wallet"]["rewards"].count("side:SM01") == 1, persisted
            assert persisted["side"]["records"]["SM01"]["claimed"] is True, persisted
            assert persisted["side"]["records"]["SM01"]["status"] == "completed", persisted
            page.keyboard.press("k")
            page.get_by_role("button", name="Side Missions", exact=True).click()
            assert "1 / 18 completed" in page.locator("#story-content").inner_text()
            page.screenshot(path=str(out / "completed.png"))
            page.locator("[data-action=home]").first.click()
            page.get_by_role("button", name="My Garage", exact=True).click()
            assert "PERSONAL WALLET" in page.locator("#story-content").inner_text()
            page.screenshot(path=str(out / "garage.png"))
            page.keyboard.press("k")
            page.wait_for_selector("#story-phone", state="hidden")
            page.wait_for_function("roc3d.ow()?.car?.placed")
            current = page.evaluate("({x:roc3d.ow().car.x,y:roc3d.ow().car.y,name:'Garage QA'})")
            page.evaluate("(p)=>roc3d.respawnAt(p,['Garage QA'])",current)
            page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180_000)
            # Only test positioning: stage the existing parked ride and player
            # at a real loaded paved spot validated by the very same game guard.
            # No ownership, cash or mission state is granted by this fixture.
            park=page.evaluate("""()=>{
              const r=roc3d,o=r.ow(),c=o.car,m=r.me,origin={x:c.x,y:c.y,z:c.z,heading:c.heading};
              const sedan={kind:'sedan',variant:0};
              for(let radius=0;radius<=64;radius+=3)for(let i=0;i<20;i++){
                const x=origin.x+radius*Math.cos(i*Math.PI/10),y=origin.y+radius*Math.sin(i*Math.PI/10);
                const z=r.vehicleGroundAt(x,y,origin.z+.6);if(!Number.isFinite(z))continue;
                Object.assign(c,{x,y,z,heading:origin.heading});
                for(let j=0;j<16;j++){
                  const a=x+3.6*Math.cos(j*Math.PI/8),b=y+3.6*Math.sin(j*Math.PI/8),h=r.walkGround(a,b);
                  if(!Number.isFinite(h)||Math.abs(h-z)>.8||!o.nav.walkable(a,b)||r.characterSolid(a,b,h,{includeOccupied:true}))continue;
                  Object.assign(m,{x:a,y:b,z:h,vx:0,vy:0,vz:0,speed:0,grounded:true});
                  if(o.personalProgression.parkingReady()&&o.personalProgression.parkingReady(sedan))return {x,y,z,player:[a,b,h]};
                }
              }
              throw Error('No collision-safe loaded parking fixture fits both vehicles near existing ride');
            }""")
            print("Real paved parking validated:",park,flush=True)
            page.wait_for_timeout(350)
            page.keyboard.press("k")
            page.get_by_role("button",name="My Garage",exact=True).click()
            page.locator('[data-action="personal-garage-register"]').click()
            page.wait_for_function("roc3d.ow().car.garageId==='starter'")
            assert page.evaluate("roc3d.ow().police.cash")==125
            starter=page.evaluate("({kind:roc3d.ow().car.kind,health:roc3d.ow().car.health,fuel:roc3d.ow().car.fuelLitres})")
            page.locator('[data-action="personal-garage-buy"][data-arg="sedan"]').click()
            page.wait_for_function("roc3d.ow().car.garageId==='sedan'")
            assert page.evaluate("roc3d.ow().police.cash")==10
            assert page.locator(".v-cash").inner_text()=="$10", "HUD must refresh while the phone pauses the world"
            page.screenshot(path=str(out/"purchased.png"))
            # Deliberate test-only damage/fuel fixture. Both exchanges and save
            # execute the real phone controls, not direct state mutation.
            page.evaluate("Object.assign(roc3d.ow().car,{health:71,fuelLitres:18.25})")
            page.locator('[data-action="personal-garage-select"][data-arg="starter"]').click()
            page.wait_for_function("roc3d.ow().car.garageId==='starter'")
            assert page.evaluate("roc3d.ow().car.health")==starter["health"]
            assert abs(page.evaluate("roc3d.ow().car.fuelLitres")-starter["fuel"])<0.0001
            page.locator('[data-action="personal-garage-select"][data-arg="sedan"]').click()
            page.wait_for_function("roc3d.ow().car.garageId==='sedan'")
            assert page.evaluate("roc3d.ow().car.health")==71
            assert page.evaluate("roc3d.ow().car.fuelLitres")==18.25
            assert page.evaluate("roc3d.ow().police.cash")==10
            assert page.locator('[data-action="personal-garage-buy"][data-arg="sedan"]').count()==0
            page.screenshot(path=str(out/"retrieved.png"))
            page.reload(wait_until="domcontentloaded",timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000)
            page.locator("#gs-free-roam").click()
            page.wait_for_function("roc3d.me.ready && roc3d.ow()?.car?.placed && roc3d.ow().car.garageId==='sedan'",timeout=240_000)
            state=page.evaluate("""()=>({car:JSON.parse(localStorage.getItem('roc.save.v1')).car,
              garage:JSON.parse(localStorage.getItem('roc.save.v1')).garage,wallet:JSON.parse(localStorage.getItem('roc.wallet.v1')),
              live:{garageId:roc3d.ow().car.garageId,health:roc3d.ow().car.health,fuelLitres:roc3d.ow().car.fuelLitres},cash:roc3d.ow().police.cash})""")
            assert state["cash"]==10 and state["wallet"]["personal"].count("garage:sedan")==1, state
            assert sorted(state["garage"]["slots"])==["sedan","starter"],state
            assert state["live"]["garageId"]=="sedan" and state["live"]["health"]==71 and state["live"]["fuelLitres"]==18.25,state
            assert state["garage"]["slots"]["starter"]["health"]==starter["health"],state
            assert not errors, errors
            print("Real static map personal garage: earned $65, registered first ride, bought $115 sedan, swapped and restored exact fuel/condition, title/save reload PASS.",flush=True)
        except BaseException:
            try:
                page.screenshot(path=str(out / "failure.png"), timeout=20_000)
            except Exception:
                pass
            raise
        finally:
            browser.close()
finally:
    server.terminate()
