"""One-shot actual Rochester scene, matched baseline/candidate WebGL capture.
Loads the real public game, then injects only the candidate visual layer into
memory. Never deploys a preview, writes game progress or changes the live site.
This checks rendering, not full streamed lifecycle integration.
"""
import base64
import io
import shutil
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

core = Path('highway_visual_core.mjs').read_text(encoding='utf-8')
visual = Path('highway_visuals3d.js').read_text(encoding='utf-8')
out = Path('qa-highway-output')
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    browser = p.chromium.launch(executable_path=chrome, headless=True,
        args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1120,'height':700}, device_scale_factor=1)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
    try:
        page.goto('https://cdoherty21.github.io/ROC_Bottom/?quality=low&fresh=1&start=0&review=7119,-5371',
                  wait_until='domcontentloaded', timeout=120_000)
        page.wait_for_function("window.roc3d?.me?.ready && roc3d.chunks.get('256:27:-21')?.group",timeout=240_000)
        page.wait_for_function("roc3d.stream().cache.get('256:27:-21')?.streets?.length",timeout=120_000)
        release=page.locator('meta[name=roc-release]').get_attribute('content')
        setup=page.evaluate("""async ({core,visual,release})=>{
          const R=roc3d,base=new URL('./',location.href),three=new URL('vendor/three.module.min.js?v='+release,base).href;
          const coreURL=URL.createObjectURL(new Blob([core],{type:'text/javascript'})),C=await import(coreURL);
          const src=visual.replace("'/vendor/three.module.min.js'","'"+three+"'").replace("'/highway_visual_core.mjs'","'"+coreURL+"'");
          const viewURL=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),M=await import(viewURL);
          const d=R.stream().cache.get('256:27:-21'),bounds=[6912,-5376,7168,-5120];
          const world=rows=>rows.map(s=>s.rings.map(r=>r.map(([x,y])=>[x+bounds[0],y+bounds[1]])));
          const road=C.roadVisualIndex(world(d.streets.filter(s=>s.kind==='road'))),pavement=C.roadVisualIndex(world(d.streets.filter(s=>['road','parking','sidewalk'].includes(s.kind))));
          const ground=(x,y)=>road(x,y)?R.vehicleGroundAt(x,y)-.16:R.groundAt(x,y);
          const safe=(x,y)=>[[0,0],[.36,0],[-.36,0],[0,.36],[0,-.36]].every(([u,v])=>!pavement(x+u,y+v)&&!R.colliderHit(x+u,y+v,R.groundAt(x+u,y+v)+.25)&&!R.water.waterAt(x+u,y+v)&&R.water.nearDeck(x+u,y+v,.8)===null);
          const k=M.buildHighwayVisuals({features:d.features,bounds,onRoad:road,safeSupport:safe,ground,low:true});
          R.scene.add(k.group);k.group.visible=false;
          window.qaHighway=k;const sign=k.plan.signs.find(s=>s.label.exit==='25');
          if(!sign)throw Error('No source-matched representative Exit 25 panel in live map');
          // The panel is a visual guide, not a claim that a sign physically stands here.
          const x=sign.x-sign.dx*24,y=sign.y-sign.dy*24,altitude=R.vehicleGroundAt(x,y)+2.45,yaw=Math.atan2(-sign.dx,sign.dy);
          window.qaView={x,y,altitude,yaw,pitch:.055,fov:67};R.setView(qaView);
          R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
          return {exit:sign.label,kind:sign.kind,wear:k.plan.wear.length,rumble:k.plan.rumble.length,objects:k.group.children.length,view:qaView};
        }""", {'core':core,'visual':visual,'release':release})
        print('Actual live release',release,'source-tied visual plan',setup,flush=True)
        assert setup['exit']['exit']=='25' and setup['wear'] and setup['rumble']
        page.wait_for_timeout(3000)
        shots=page.evaluate("""()=>{
          const R=roc3d,k=qaHighway,v=qaView;
          R.camera.position.set(v.x,v.altitude,-v.y);
          R.camera.lookAt(v.x-Math.sin(v.yaw)*Math.cos(v.pitch),v.altitude+Math.sin(v.pitch),-v.y-Math.cos(v.yaw)*Math.cos(v.pitch));
          R.camera.fov=v.fov;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
          const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);
          if(sky)sky.position.copy(R.camera.position);
          const underlay=R.scene.getObjectByName('underlay');if(underlay)underlay.position.set(v.x,v.altitude-40,-v.y);
          const capture=visible=>{k.group.visible=visible;R.renderer.compile(R.scene,R.camera);R.renderer.render(R.scene,R.camera);return R.renderer.domElement.toDataURL('image/png');};
          const before=capture(false),after=capture(true);return {before,after};
        }""")
        imgs=[Image.open(io.BytesIO(base64.b64decode(shots[k].split(',',1)[1]))).convert('RGB') for k in ['before','after']]
        for k,img in zip(['before','after'],imgs):img.save(out/(k+'.png'))
        diff=ImageChops.difference(*imgs)
        changed=sum(max(p)>12 for p in diff.getdata())
        assert changed>100,(changed,'candidate should change visible pixels')
        assert not errors,errors
        print('Matched actual scene WebGL render passed; changed pixels:',changed,flush=True)
    except BaseException:
        try: page.screenshot(path=str(out/'failure.png'),timeout=15_000)
        except Exception: pass
        raise
    finally:
        browser.close()
