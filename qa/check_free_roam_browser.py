"""One-shot real map / static candidate browser smoke.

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
out = Path("qa-free-roam-output")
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
            page.reload(wait_until="domcontentloaded", timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)", timeout=240_000)
            page.locator("#gs-free-roam").click()
            page.wait_for_function("roc3d.me.ready && !!roc3d.ow()?.sideMissions?.core", timeout=240_000)
            assert page.evaluate("roc3d.ow().sideMissions.core.status('SM01')") == "completed"
            assert page.evaluate("roc3d.ow().police.cash") == initial + 65
            assert not errors, errors
            print("Real static map candidate: title, discovery, actual E/phone, objectives, one-time reward, save/reload PASS.", flush=True)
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
