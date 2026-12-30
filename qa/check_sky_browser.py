"""One-shot actual ROC Bottom WebGL scene: compare old vs proposed sky shader.
A new browser context keeps test storage separate. We do not publish a preview
or change the live site: only swap the in-memory shader material in this test.
"""
import base64
import io
import re
from pathlib import Path
import shutil
import time
from PIL import Image, ImageDraw, ImageStat, ImageChops
from playwright.sync_api import sync_playwright

SOURCE = Path("play3d.js").read_text(encoding="utf-8")
proposed = re.search(r"fragmentShader: `(.*?)`", SOURCE[SOURCE.index("// Sky dome:"):], re.S).group(1)
out = Path("qa-sky-output"); out.mkdir(exist_ok=True)
with sync_playwright() as p:
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    browser = p.chromium.launch(executable_path=chrome, headless=True,
        args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader",
              "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1120, "height": 700}, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and ("Shader Error" in m.text or "WebGLProgram" in m.text) else None)
    try:
        page.goto("https://cdoherty21.github.io/ROC_Bottom/?quality=low&fresh=1&start=0",
                  wait_until="domcontentloaded", timeout=120_000)
        page.wait_for_function("window.roc3d?.me?.ready && !!roc3d.weather()", timeout=240_000)
        page.wait_for_function("Array.from(roc3d.chunks.values()).filter(c=>c.group).length>=3", timeout=120_000)
        release = page.locator("meta[name=roc-release]").get_attribute("content")
        assert page.evaluate("roc3d.quality") == "low"
        setup = page.evaluate("""()=>{
            const r=roc3d;
            const sky=r.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);
            if(!sky)throw Error('Existing live sky material not found');
            window.qaSky=sky;window.qaOldSky=sky.material.fragmentShader;
            r.clock().running=false;
            r.setView({x:r.me.x,y:r.me.y,altitude:r.groundAt(r.me.x,r.me.y)+4.6,yaw:.75,pitch:.27,fov:70});
            return {detail:sky.material.uniforms.detail.value,x:r.me.x,y:r.me.y,renderer:r.renderer.getContext().getParameter(r.renderer.getContext().RENDERER)};
        }""")
        assert setup["detail"] == 0, setup
        print("Live release", release, setup, flush=True)
        page.wait_for_timeout(1500)
        results = []
        for kind, clock in [("sun","day"),("wet","dusk"),("rain","day"),("snow","day"),("sun","night")]:
            # Weather is existing runtime logic. Capture both shaders in one task,
            # no changing camera/tick/scene/light/materials between renders.
            images = page.evaluate("""({proposed,kind,clock})=>{
                const r=roc3d,w=r.weather(),sky=window.qaSky,mat=sky.material;
                w.sky=null; w.set({...r.shell().settings,weather:kind,time:clock,clock:'frozen'});
                mat.uniforms.night.value=w.targetNight;
                mat.uniforms.sunDir.value.copy(w.api.sunDir);
                mat.uniforms.sunCol.value.copy(w.api.sun.color);
                mat.uniforms.time.value=42;
                const capture=shader=>{
                    mat.fragmentShader=shader;mat.needsUpdate=true;
                    r.renderer.compile(r.scene,r.camera);
                    r.renderer.render(r.scene,r.camera);
                    return r.renderer.domElement.toDataURL('image/png');
                };
                const old=capture(window.qaOldSky),updated=capture(proposed);
                return {old,updated};
            }""", {"proposed": proposed, "kind": kind, "clock": clock})
            a,b=[Image.open(io.BytesIO(base64.b64decode(images[k].split(",",1)[1]))).convert("RGB") for k in ("old","updated")]
            assert a.size == b.size
            delta = ImageStat.Stat(ImageChops.difference(a,b)).mean
            assert max(delta) > .35, f"Shader failed to change visible output: {kind} {clock} {delta}"
            name=f"{kind}-{clock}"
            a.save(out/(name+"-before.png")); b.save(out/(name+"-after.png"))
            results.append((name,a,b))
            print(name,"mean absolute RGB change",delta,flush=True)
        # A small matched contact sheet of actual game renders for review.
        w,h=560,350; sheet=Image.new("RGB",(w*2,(h+26)*len(results)), "#12181c");draw=ImageDraw.Draw(sheet)
        for i,(name,a,b) in enumerate(results):
            y=i*(h+26);draw.text((8,y+8),name+" / live Low before",fill="white");draw.text((w+8,y+8),name+" / candidate Low",fill="white")
            sheet.paste(a.resize((w,h)),(0,y+26));sheet.paste(b.resize((w,h)),(w,y+26))
        sheet.save(out/"matched-scenes.jpg",quality=93)
        assert not errors, errors
        print("Actual live map WebGL compile/render comparison PASS",flush=True)
    except BaseException:
        try:page.screenshot(path=str(out/"failure.png"),timeout=15_000)
        except Exception:pass
        raise
    finally:
        browser.close()
