"""Review exact cast packing in the published game renderer (not private reference photos)."""
import base64
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

site = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
server = subprocess.Popen([sys.executable, "-m", "http.server", str(port),
    "--bind", "127.0.0.1", "--directory", str(site)],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"),
            headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle",
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 900, "height": 640})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "WebGLProgram" in m.text else None)
        page.goto(f"http://127.0.0.1:{port}/?quality=low&fresh=1&hold=1", wait_until="domcontentloaded")
        page.wait_for_selector("#gs-start:not(.gs-hide)", timeout=240000)
        page.locator("#gs-free-roam").click()
        page.wait_for_function("roc3d?.me?.ready&&!roc3d.shell()?.opaqueMenu&&roc3d.anim()?.rig?.nativeAnatomy&&roc3d.anim()?.rig?.realisticFace", timeout=240000)
        result = page.evaluate("""async()=>{
            const version=(await fetch('./release.json').then(r=>r.json())).version;
            const THREE=await import('./vendor/three.module.min.js?v='+version);
            const {GLTFLoader}=await import('./vendor/three_addons.js?v='+version);
            const loader=new GLTFLoader();
            const meshes=g=>{const a=[];g.scene.traverse(o=>{if(o.isMesh)a.push(o)});return a};
            const same=(a,b)=>{
                if(!a||!b||a.length!==b.length)return false;
                for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
                return true;
            };
            const attrSame=(a,b)=>a.itemSize===b.itemSize&&a.normalized===b.normalized&&same(a.array,b.array);
            const compare=(a,b)=>{
                const A=meshes(a),B=meshes(b);
                if(A.length!==B.length)throw Error('mesh count changed');
                let indices=0,morphs=0;
                for(let i=0;i<A.length;i++){
                    const x=A[i],y=B[i],g=x.geometry,h=y.geometry;
                    if(x.name!==y.name||!same(g.index.array,h.index.array))throw Error('changed mesh/index '+x.name);
                    indices+=g.index.count;
                    const keys=Object.keys(g.attributes).sort(),other=Object.keys(h.attributes).sort();
                    if(!same(keys,other)||keys.some(k=>!attrSame(g.attributes[k],h.attributes[k])))throw Error('changed attributes '+x.name);
                    const mk=Object.keys(g.morphAttributes).sort();
                    if(!same(mk,Object.keys(h.morphAttributes).sort()))throw Error('changed morph roles');
                    for(const k of mk){
                        if(g.morphAttributes[k].length!==h.morphAttributes[k].length)throw Error('changed morph count');
                        if(g.morphAttributes[k].some((t,j)=>!attrSame(t,h.morphAttributes[k][j])))throw Error('changed morph delta');
                        morphs+=g.morphAttributes[k].length;
                    }
                    if(!!x.skeleton!==!!y.skeleton)throw Error('changed skin');
                    if(x.skeleton&&(!same(x.skeleton.bones.map(z=>z.name),y.skeleton.bones.map(z=>z.name))
                      || x.skeleton.boneInverses.some((z,j)=>!same(z.elements,y.skeleton.boneInverses[j].elements))))throw Error('changed bind rig');
                }
                return {meshes:A.length,indices,morphs};
            };
            // The complete game is already running using the packed assets.
            // Independent head-only matched captures use the exact same browser
            // GLTFLoader and WebGL version, neutral pose and lighting, no
            // unclothed body render or synthetic person-specific reference.
            const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
            r.setSize(480,480,false);r.setPixelRatio(1);
            const capture=model=>{
                const stage=new THREE.Scene();stage.background=new THREE.Color(0x555961);
                stage.add(new THREE.HemisphereLight(0xffffff,0x30313a,2));
                const key=new THREE.DirectionalLight(0xffffff,2);key.position.set(2,3,3);stage.add(key);
                stage.add(model.scene);model.scene.updateMatrixWorld(true);
                const box=new THREE.Box3().setFromObject(model.scene),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
                const cam=new THREE.PerspectiveCamera(26,1,.001,100);cam.position.copy(center).add(new THREE.Vector3(0,.02,Math.max(size.y,size.x)*2.7));cam.lookAt(center);
                r.render(stage,cam);return r.domElement.toDataURL('image/png').split(',')[1];
            };
            const rows=[];
            try{
                for(const name of ['human-body-male','human-body-female','human-head-male','human-head-female']){
                    const a=await loader.loadAsync('./models/cast/qa-original-'+name+'.glb');
                    const b=await loader.loadAsync('./models/cast/'+name+'.glb');
                    const row={name,...compare(a,b)};
                    if(name.includes('head')){row.before=capture(a);row.after=capture(b);}
                    rows.push(row);
                }
            }finally{r.dispose();}
            return {rows,gameRig:!!roc3d.anim().rig.realisticFace};
        }""")
        assert result["gameRig"]
        for row in result["rows"]:
            if "before" in row:
                name = row["name"]
                before = out / f"{name}-before.png"
                after = out / f"{name}-after.png"
                before.write_bytes(base64.b64decode(row.pop("before")))
                after.write_bytes(base64.b64decode(row.pop("after")))
                a = Image.open(before).convert("RGB")
                b = Image.open(after).convert("RGB")
                assert ImageChops.difference(a,b).getbbox() is None, name
                assert len(a.getcolors(a.width*a.height)) > 100, "empty head render"
            print(row, flush=True)
        assert not errors, errors
        page.screenshot(path=str(out/"packed-game.png"),timeout=30000)
        (out / "review.json").write_text(json.dumps(result, indent=2))
        browser.close()
finally:
    server.terminate()
