"""One-shot real map / wardrobe material and wallet browser smoke.

Only the in-game clock is frozen for matched before/after screenshots; wardrobe selection, payment and reload use the real game and phone UI. No user save or game assets are mutated by the test fixture.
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
out = Path("qa-personal-wardrobe-output")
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
            page.wait_for_function("roc3d.ow()?.personalProgression?.wardrobeInfo().reason===''",timeout=150_000)
            info=page.evaluate("roc3d.ow().personalProgression.wardrobeInfo()")
            if os.environ.get("ROC_QA_CAST_V7")=="1":assert page.evaluate("roc3d.anim()?.rig?.realisticFace===true"),"approved V7 head missing"
            assert info["active"]=="default" and info["colors"]=={"hoodie":0x394941,"jeans":0x37393d,"shoe":0x8c5836}, info
            # Matched screenshot fixture: freeze game clock (not wardrobe,
            # money or player controls) and use existing third-person view.
            page.evaluate("""()=>{const r=roc3d;r.clock().hour=13;r.clock().running=false;window.__wardrobeRig=r.anim().rig||r.anim().r;}""")
            if page.evaluate("roc3d.rig.first"):
                page.keyboard.press("v")
            page.wait_for_timeout(1000)
            page.screenshot(path=str(out/"original.png"))
            start=page.evaluate("roc3d.ow().police.cash")
            page.keyboard.press("k")
            page.get_by_role("button",name="Wardrobe",exact=True).click()
            assert "Home furnishings · Not available" in page.locator("#story-content").inner_text()
            page.locator('[data-action="personal-wardrobe-wear"][data-arg="lake-effect"]').click()
            page.wait_for_function("roc3d.ow().personalProgression.wardrobeInfo().active==='lake-effect'")
            changed=page.evaluate("roc3d.ow().personalProgression.wardrobeInfo()")
            assert changed["colors"]=={"hoodie":0xd6bd91,"jeans":0x2d3642,"shoe":0x443428},changed
            assert page.evaluate("roc3d.ow().police.cash")==start-24
            assert page.locator(".v-cash").inner_text()==f"${start-24}"
            assert page.evaluate("(roc3d.anim().rig||roc3d.anim().r)===window.__wardrobeRig"),"buying a colorway must not replace the animated rig"
            page.screenshot(path=str(out/"selected-phone.png"))
            page.keyboard.press("k")
            page.wait_for_selector("#story-phone",state="hidden")
            page.wait_for_timeout(1000)
            page.screenshot(path=str(out/"lake-effect.png"))
            page.keyboard.press("k"); page.get_by_role("button",name="Wardrobe",exact=True).click()
            page.locator('[data-action="personal-wardrobe-wear"][data-arg="default"]').click()
            assert page.evaluate("roc3d.ow().personalProgression.wardrobeInfo().colors")==info["colors"]
            assert page.evaluate("roc3d.ow().police.cash")==start-24
            page.locator('[data-action="personal-wardrobe-wear"][data-arg="lake-effect"]').click()
            assert page.evaluate("roc3d.ow().police.cash")==start-24
            page.reload(wait_until="domcontentloaded",timeout=120_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000)
            page.locator("#gs-free-roam").click()
            page.wait_for_function("roc3d.me.ready && roc3d.ow()?.personalProgression?.wardrobeInfo().reason===''",timeout=240_000)
            persisted=page.evaluate("""()=>({state:roc3d.ow().personalProgression.wardrobeInfo(),cash:roc3d.ow().police.cash,wallet:JSON.parse(localStorage.getItem('roc.wallet.v1'))})""")
            assert persisted["state"]["active"]=="lake-effect"
            assert persisted["state"]["colors"]==changed["colors"],persisted
            assert persisted["cash"]==start-24 and persisted["wallet"]["personal"].count("wardrobe:lake-effect")==1,persisted
            assert not errors,errors
            print("Real static map wardrobe: existing rig visibly recolored, HUD and wallet charge once, default/reselection free, reload restored actual selected material colors PASS.",flush=True)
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
