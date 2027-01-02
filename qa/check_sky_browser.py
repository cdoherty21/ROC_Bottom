"""One-shot actual ROC Bottom WebGL scene: compare old vs proposed sky shader.
A new browser context keeps test storage separate. We do not publish a preview
or change the live site: only swap the in-memory shader material in this test.
"""
import base64
import os
import io
import re
from pathlib import Path
import shutil
import time
from PIL import Image, ImageDraw, ImageStat, ImageChops
from playwright.sync_api import sync_playwright

SOURCE = Path("play3d.js").read_text(encoding="utf-8")
proposed = re.search(r"fragmentShader: `(.*?)`", SOURCE[SOURCE.index("// Sky dome:"):], re.S).group(1)
quality=os.environ.get("ROC_SKY_QUALITY","low")
out = Path("qa-sky-output-"+quality); out.mkdir(exist_ok=True)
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
        page.goto(f"https://cdoherty21.github.io/ROC_Bottom/?quality={quality}&fresh=1&start=0",
                  wait_until="domcontentloaded", timeout=120_000)
        page.wait_for_function("window.roc3d?.me?.ready && !!roc3d.weather()", timeout=240_000)
        page.wait_for_function("Array.from(roc3d.chunks.values()).filter(c=>c.group).length>=3", timeout=120_000)
        release = page.locator("meta[name=roc-release]").get_attribute("content")
        assert page.evaluate("roc3d.quality") == quality
        setup = page.evaluate("""()=>{
            const r=roc3d;
            const sky=r.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);
            if(!sky)throw Error('Existing live sky material not found');
            window.qaSky=sky;window.qaOldSky=sky.material.fragmentShader;
            r.clock().running=false;
            // Same public Liberty Pole plaza reference view for every condition,
            // aimed above the skyline so cloud detail occupies useful pixels.
            const x=-703,y=530,h=r.groundAt(x,y)+3.2;
            window.qaView={x,y,h,yaw:20*Math.PI/180,pitch:22*Math.PI/180,fov:76};
            r.setView({x,y,altitude:h,yaw:qaView.yaw,pitch:qaView.pitch,fov:qaView.fov});
            return {detail:sky.material.uniforms.detail.value,x:r.me.x,y:r.me.y,renderer:r.renderer.getContext().getParameter(r.renderer.getContext().RENDERER)};
        }""")
        assert setup["detail"] == (0 if quality=="low" else 1), setup
        assert release == "cc7a9300ca", release
        print("Live release", release, setup, flush=True)
        # Wait for nearby detailed facades, not merely terrain/spawn. Gray
        # temporary building silhouettes would obscure the visual comparison.
        page.wait_for_function("""()=>{
            const r=roc3d,s=r.buildings(),ready=r.scene.children.filter(o=>o.visible&&o.name.startsWith('photoreal ')&&o.getObjectByName('block')?.visible===false);
            const sibley=ready.some(o=>/sibley/i.test(o.name));
            return s.far+s.near>=6&&s.pictures>=20&&sibley&&s.loading===0;
        }""",timeout=210_000)
        print("Detailed facades ready", page.evaluate("roc3d.buildings()"), flush=True)
        results = []
        for kind, clock in [("sun","day"),("sun","golden"),("wet","dusk"),("gloom","day"),("rain","day"),("snow","day"),("sun","night")]:
            # Weather is existing runtime logic. Capture both shaders in one task,
            # no changing camera/tick/scene/light/materials between renders.
            page.evaluate("""({kind,clock})=>{
                const r=roc3d,w=r.weather();w.sky=null;w.set({...r.shell().settings,weather:kind,time:clock,clock:'frozen'});
            }""", {"kind":kind,"clock":clock})
            page.wait_for_function("Math.abs(qaSky.material.uniforms.night.value-roc3d.weather().targetNight)<.06",timeout=40_000)
            images = page.evaluate("""({proposed})=>{
                const r=roc3d,w=r.weather(),sky=window.qaSky,mat=sky.material,v=window.qaView;
                // Set the actual camera and sky frame directly, not merely a
                // queued view override that may be one rendered frame late.
                r.camera.position.set(v.x,v.h,-v.y);
                r.camera.lookAt(v.x-Math.sin(v.yaw)*Math.cos(v.pitch),v.h+Math.sin(v.pitch),-v.y-Math.cos(v.yaw)*Math.cos(v.pitch));
                r.camera.fov=v.fov;r.camera.updateProjectionMatrix();r.camera.updateMatrixWorld();
                sky.position.copy(r.camera.position);
                const underlay=r.scene.getObjectByName('underlay');if(underlay)underlay.position.set(v.x,v.h-40,-v.y);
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
                // True sky visibility mask: identical city geometry with solid
                // white vs black sky. It measures sky behind the actual 3D
                // skyline rather than applying an arbitrary full-frame score.
                const white=capture('void main(){gl_FragColor=vec4(1.0);}');
                const black=capture('void main(){gl_FragColor=vec4(0.,0.,0.,1.);}');
                mat.fragmentShader=proposed;mat.needsUpdate=true;
                return {old,updated,white,black};
            }""", {"proposed": proposed})
            a,b,white,black=[Image.open(io.BytesIO(base64.b64decode(images[k].split(",",1)[1]))).convert("RGB") for k in ("old","updated","white","black")]
            assert a.size == b.size == white.size == black.size
            delta_img=ImageChops.difference(a,b)
            delta=ImageStat.Stat(delta_img).mean
            mask=ImageChops.difference(white,black).convert("L").point(lambda v:255 if v>=64 else 0)
            coverage=mask.histogram()[255]/(a.width*a.height)
            sky_delta=ImageStat.Stat(delta_img,mask).mean
            name=f"{kind}-{clock}"
            a.save(out/(name+"-before.png")); b.save(out/(name+"-after.png"))
            mask.save(out/(name+"-sky-mask.png"))
            assert coverage>.035, f"Sky obscured by skyline: {kind} {clock} {coverage}"
            assert max(sky_delta)>1.5, f"Shader did not change visible sky: {kind} {clock} {sky_delta}"
            results.append((name,a,b))
            print(name,"visible sky fraction",round(coverage,3),"sky-only mean absolute RGB change",sky_delta,"full frame",delta,flush=True)
        # A small matched contact sheet of actual game renders for review.
        w,h=560,350; sheet=Image.new("RGB",(w*2,(h+26)*len(results)), "#12181c");draw=ImageDraw.Draw(sheet)
        for i,(name,a,b) in enumerate(results):
            y=i*(h+26);draw.text((8,y+8),name+" / live "+quality+" before",fill="white");draw.text((w+8,y+8),name+" / candidate "+quality,fill="white")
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
