"""Actual mapped mobile-portrait night comparison. Same actor pose, camera,
mapped terrain and weather; only the previous lampGlow renderer is swapped."""
import argparse,base64,json,math,os,re,shutil,socket,subprocess,sys,time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument("--before",type=Path,required=True)
parser.add_argument("--auto",action="store_true")
parser.add_argument("--site",type=Path,default=Path(".cloud/site"))
args=parser.parse_args();site=args.site.resolve()
assert (site/"release.json").is_file()
release=json.loads((site/"release.json").read_text())
print("Exact release",json.dumps(release),flush=True)
tag="?v="+release["version"]
source=args.before.read_text().replace("from '/","from './").replace(".mjs';",".js';")
# The production static pack appends the release tag to every module import.
# Reuse those exact singleton uniforms and Three instance, not a second copy.
source=re.sub(r"from '(\./[\w./-]+\.js)'",lambda m:"from '"+m.group(1)+tag+"'",source)
(site/"qa-before-street.js").write_text(source)
with socket.socket() as s:s.bind(("127.0.0.1",0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
out=Path("qa-ground-lights-output");out.mkdir(exist_ok=True)
quality="auto" if args.auto else "low"
try:
    time.sleep(.3)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,
            args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        try:
            ctx=browser.new_context(viewport={"width":390,"height":700},device_scale_factor=1,is_mobile=True,has_touch=True)
            page=ctx.new_page();page.set_default_timeout(120_000);errors=[];shader_errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda m:shader_errors.append(m.text) if "Shader Error" in m.text or "VALIDATE_STATUS" in m.text else None)
            page.goto(f"http://127.0.0.1:{port}/?quality={quality}&fresh=1",wait_until="domcontentloaded",timeout=180_000)
            page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240_000);page.locator("#gs-free-roam").tap()
            page.wait_for_function("window.roc3d?.me?.ready && roc3d.anim()?.rig?.nativeAnatomy===true && document.getElementById('gs-loading').classList.contains('gs-hide')",timeout=300_000)
            # Same verified downtown area as previous mapped collision tests;
            # discover actual loaded lamp sources, never fabricate a lamp.
            page.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'East Main lighting QA'},['East Main lighting QA'])")
            page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180_000)
            fixture=page.evaluate("""async(auto)=>{
              const r=roc3d,{skyAt}=await import('./world_sim.js');
              r.clock().running=false;r.clock().hour=20.85;
              r.weather().set({...r.shell().settings,time:'night',weather:'sun',season:'fall',clock:'frozen'});
              r.weather().setSky(skyAt(20.85));
              const lamps=[];r.scene.traverse(o=>{if(o.name==='street-lamp-glow')for(const l of o.userData.lightSources)lamps.push(l)});
              lamps.sort((a,b)=>Math.hypot(a.x-r.me.x,a.y-r.me.y)-Math.hypot(b.x-r.me.x,b.y-r.me.y));
              const points=[];
              const car=r.ow()?.car,segmentDistance=(px,py,x,y,X,Y)=>{
                const a=X-x,b=Y-y,t=Math.max(0,Math.min(1,((px-x)*a+(py-y)*b)/(a*a+b*b||1)));return Math.hypot(px-x-a*t,py-y-b*t);
              };
              for(const l of lamps.slice(0,20))for(const dist of [1.8,2.4,3.1])for(let i=0;i<16;i++){
                const a=i*Math.PI/8,sx=Math.cos(a),sy=Math.sin(a),x=l.x-sx*dist,y=l.y-sy*dist,z=r.walkGround(x,y,l.ground+.6);
                if(!Number.isFinite(z)||l.ground+.32-z<.22||l.ground+.32-z>.75||r.characterSolid(x,y,z,{includeOccupied:true}))continue;
                for(const turn of [Math.PI*.67,-Math.PI*.67,Math.PI*.5,-Math.PI*.5,0]){
                  const angle=a+turn,dx=Math.cos(angle),dy=Math.sin(angle),cameraX=x-dx*4.8,cameraY=y-dy*4.8,alt=z+2.1;
                  // Keep the actual parked personal car out of the entire camera
                  // sightline. The earlier fixture showed only the actor's head.
                  if(car?.placed&&segmentDistance(car.x,car.y,x,y,cameraX,cameraY)<3.7)continue;
                  if(!r.region()?.contains(cameraX,cameraY)||r.colliderHit(cameraX,cameraY,alt))continue;
                  if([.7,1.4,2.1,2.8,3.5,4.2].some(d=>r.colliderHit(x-dx*d,y-dy*d,z+1.0+d*.23)||r.characterSolid(x-dx*d,y-dy*d,r.walkGround(x-dx*d,y-dy*d,z+.6),{includeOccupied:true})))continue;
                  const f=r.walkGround(cameraX,cameraY,alt);
                  if(Math.abs(f-z)>.6)continue;
                  points.push({x,y,z,l,cameraX,cameraY,alt,heading:angle,yaw:Math.atan2(-dx,dy),pitch:Math.atan2(.85-2.1,4.8),dist,
                    score:.13*Math.hypot(x+663.6000427178961,y-538.1378709830383)+dist*2+Math.abs((l.ground+.32-z)-.42)*12+(turn===0?1:0)+(auto?.55*Math.hypot(x+664.7899997068117,y-530.9910360095652):0)});
                }
              }
              points.sort((a,b)=>a.score-b.score);const f=points[0];
              if(!f)throw Error('No safe actual lamp fixture, nearby lamps '+lamps.length);
              // Use the production strict landing transition at the verified
              // geometry instead of hand-writing a physics pose in Auto. The
              // actual ground contact must settle before the fixed camera.
              if(auto){
                if(!r.respawnAt({x:f.x,y:f.y,name:'Ground lighting QA'},['Ground lighting QA'],null,{strict:true,spot:{x:f.x,y:f.y,z:f.z,heading:f.heading}}))throw Error('Verified test landing rejected');
              }else{
                r.keys.clear();r.setView({x:f.cameraX,y:f.cameraY,yaw:f.yaw,pitch:f.pitch,altitude:f.alt,fov:52,hero:[f.x,f.y]});
                Object.assign(r.me,{x:f.x,y:f.y,z:f.z,drawZ:f.z,heading:f.heading,vx:0,vy:0,vz:0,speed:0,grounded:true});
              }
              return f;
            }""",args.auto)
            print(quality,"mapped fixture",fixture,flush=True)
            if args.auto:page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=240_000)
            grounded="Math.abs(roc3d.me.z-roc3d.walkGround(roc3d.me.x,roc3d.me.y,roc3d.me.z+.5))<.025 && roc3d.me.grounded"
            try:page.wait_for_function(grounded,timeout=180_000)
            except Exception:
                print(quality,"actual landing diagnostic",page.evaluate("()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,drawZ:roc3d.me.drawZ,grounded:roc3d.me.grounded,walk:roc3d.walkGround(roc3d.me.x,roc3d.me.y,roc3d.me.z+.5),speed:roc3d.me.speed})"),flush=True)
                raise
            if args.auto:
                observed=page.evaluate("""f=>{const r=roc3d,m=r.me;
                  if(Math.hypot(m.x-f.x,m.y-f.y)>.18||!m.grounded)throw Error('Actual landing moved away from verified fixture');
                  const z=m.z,draw=m.drawZ,rX=m.x,rY=m.y;
                  r.keys.clear();r.setView({x:f.cameraX,y:f.cameraY,yaw:f.yaw,pitch:f.pitch,altitude:f.alt,fov:52,hero:[rX,rY]});
                  // setView's photo helper chooses bare terrain. Retain the actual
                  // already grounded pose and height just observed from gameplay.
                  m.z=z;m.drawZ=draw;m.heading=f.heading;
                  return {x:rX,y:rY,z,drawZ:draw,grounded:m.grounded};
                }""",fixture)
                print(quality,"verified actual landing",observed,flush=True)
                page.wait_for_function(grounded,timeout=180_000)
            page.wait_for_timeout(700)
            payload=page.evaluate("""async({low,tag})=>{
              const r=roc3d,old=await import('./qa-before-street.js'),THREE=await import('./vendor/three.module.min.js'+tag),{NIGHT,WET}=await import('./weather.js'+tag),rig=r.anim().rig;
              r.scene.updateMatrixWorld(true);r.camera.updateMatrixWorld(true);
              const native=!!rig.nativeAnatomy;if(!native)throw Error('Native actor not loaded');
              const b=new THREE.Box3().setFromObject(rig.root,true),ground=r.walkGround(r.me.x,r.me.y,r.me.z+.5);
              const projected=(x,y,z)=>{const q=new THREE.Vector3(x,y,z).project(r.camera);return [(q.x*.5+.5)*r.renderer.domElement.width,(.5-q.y*.5)*r.renderer.domElement.height]};
              const lowFoot=projected(r.me.x,b.min.y,-r.me.y),highHead=projected(r.me.x,b.max.y,-r.me.y);
              const actors={native,grounded:r.me.grounded,ground,drawZ:r.me.drawZ,rootY:rig.root.getWorldPosition(new THREE.Vector3()).y,sole:b.min.y,head:b.max.y,footPx:lowFoot,headPx:highHead};
              const pairs=[];r.scene.traverse(o=>{if(o.name==='street-lamp-glow'&&o.userData.lightSources)pairs.push([o,null]);});
              const layers=[...r.chunks.values()].map(c=>c.groundLight).filter(Boolean);
              const stats={layers:layers.length,receivers:layers.reduce((n,l)=>n+l.bindings.length,0),textureBytes:layers.reduce((n,l)=>n+l.texture.image.data.byteLength,0),
                sourceCount:pairs.reduce((n,[o])=>n+o.userData.lightSources.length,0),extraGeometry:0};
              const groundEnabled=value=>layers.forEach(l=>l.uniforms.rocGroundEnabled.value=value);
              const wetEnabled=value=>layers.forEach(l=>l.uniforms.rocWetStreakEnabled.value=value);
              const capture=()=>{
                const info=r.renderer.info,reset=info.autoReset;info.autoReset=false;info.reset();
                try{r.renderReview();return {image:r.renderer.domElement.toDataURL('image/png'),calls:info.render.calls,triangles:info.render.triangles};}
                finally{info.autoReset=reset;}
              };
              const after=capture();
              const rigRoot=rig.root;rigRoot.visible=false;const noActor=capture();rigRoot.visible=true;
              groundEnabled(0);const noGroundLight=capture();
              for(const pair of pairs){const [o]=pair;const oldGroup=old.lampGlow(o.userData.lightSources,{low}).group;o.parent.add(oldGroup);o.visible=false;pair[1]=oldGroup;}
              old.tickStreet();
              const oldPool=pairs[0]?.[1].children.find(o=>o.isInstancedMesh&&o.material.transparent);
              const oldShops=[];
              if(oldPool&&!low)for(const c of r.chunks.values()){
                const lights=(c.group?.userData.groundLightSources||[]).filter(l=>l.reflect===false);
                if(!lights.length)continue;
                const g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),p=new THREE.InstancedMesh(g,oldPool.material,lights.length);
                const m=new THREE.Matrix4(),q=new THREE.Quaternion();
                lights.forEach((l,i)=>p.setMatrixAt(i,m.compose(new THREE.Vector3(l.x,l.ground+.32,-l.y),q,new THREE.Vector3(5,1,5))));
                p.computeBoundingSphere();p.renderOrder=2;c.group.add(p);oldShops.push(p);
              }
              const before=capture();
              stats.baselineOpacity=oldPool?.material.opacity;stats.night=NIGHT.value;
              for(const [o,oldGroup] of pairs){o.visible=true;oldGroup.parent.remove(oldGroup);}
              for(const p of oldShops){p.parent.remove(p);p.geometry.dispose();p.dispose();}
              groundEnabled(1);
              let wetAfter=null,wetNoStreak=null;
              if(!low){
                // Exercise the real wet-streak shader at fully wet pavement on
                // this same frozen pose. Both frames have identical wet uniform.
                const savedWet=WET.value;WET.value=1;
                wetAfter=capture();wetEnabled(0);wetNoStreak=capture();
                wetEnabled(1);WET.value=savedWet;
              }
              return {before,after,noActor,noGroundLight,wetAfter,wetNoStreak,actors,stats};
            }""",{"low":not args.auto,"tag":tag})
            for key in ["before","after","noActor","noGroundLight","wetAfter","wetNoStreak"]:
                if not payload[key]:continue
                data=payload[key].pop("image");(out/f"{quality}-{key}.png").write_bytes(base64.b64decode(data.split(",",1)[1]))
            print(quality,"renderer and ground measurements",json.dumps(payload),flush=True)
            assert payload["stats"]["baselineOpacity"]>.05 and payload["stats"]["night"]>.1,payload["stats"]
            assert payload["actors"]["native"] and payload["actors"]["grounded"]
            assert abs(payload["actors"]["drawZ"]-payload["actors"]["ground"])<.035,payload["actors"]
            assert abs(payload["actors"]["sole"]-payload["actors"]["ground"])<.15,payload["actors"]
            assert payload["stats"]["layers"]>0 and payload["stats"]["receivers"]>0
            assert payload["after"]["calls"]<=payload["before"]["calls"]+2,(payload["after"],payload["before"])
            assert payload["after"]["triangles"]<=payload["before"]["triangles"]+1000,(payload["after"],payload["before"])
            assert not errors and not shader_errors,(errors,shader_errors)
            # Mask actual visible actor pixels via a same-frame render without the
            # rig. Compare only lower silhouette pixels, not surrounding pavement.
            before=Image.open(out/f"{quality}-before.png").convert("RGB");after=Image.open(out/f"{quality}-after.png").convert("RGB");empty=Image.open(out/f"{quality}-noActor.png").convert("RGB");dark=Image.open(out/f"{quality}-noGroundLight.png").convert("RGB")
            w,h=after.size;fx,fy=payload["actors"]["footPx"];hx,hy=payload["actors"]["headPx"];height=fy-hy
            lum=lambda p:sum(p)/3
            delta=[];ground_lit=0;wet_actor=[];wet_ground=0
            wet_a=Image.open(out/f"{quality}-wetAfter.png").convert("RGB") if args.auto else None
            wet_b=Image.open(out/f"{quality}-wetNoStreak.png").convert("RGB") if args.auto else None
            for y in range(max(0,int(fy-.42*height)),min(h,int(fy+height*.04)+1)):
                for x in range(max(0,int(fx-.30*height)),min(w,int(fx+.30*height)+1)):
                    a=after.getpixel((x,y));b=before.getpixel((x,y));e=empty.getpixel((x,y));d=dark.getpixel((x,y))
                    is_actor=max(abs(a[k]-e[k]) for k in range(3))>16
                    if is_actor:delta.append(lum(b)-lum(a))
                    elif lum(a)-lum(d)>6:ground_lit+=1
                    if wet_a:
                        change=lum(wet_a.getpixel((x,y)))-lum(wet_b.getpixel((x,y)))
                        if is_actor:wet_actor.append(change)
                        elif change>6:wet_ground+=1
            delta.sort();median=delta[len(delta)//2] if delta else 0
            payload["visual"]={"lowerActorPixels":len(delta),"lowerActorMedianExcessBrightnessBefore":median,"lowerActorPixelsImprovedBy20":sum(d>20 for d in delta),"groundPixelsStillLit":ground_lit}
            if wet_actor:
                wet_ground=sum(lum(wet_a.getpixel((x,y)))-lum(wet_b.getpixel((x,y)))>6 for y in range(int(.45*h),h) for x in range(w))
                payload["visual"].update(wetActorMedianBrightnessChange=sorted(wet_actor)[len(wet_actor)//2],wetGroundPixelsStillLit=wet_ground)
            (out/f"{quality}-measurements.json").write_text(json.dumps({"fixture":fixture,**payload},indent=2))
            assert len(delta)>30 and sum(d>20 for d in delta)>10,payload["visual"]
            assert ground_lit>20,payload["visual"]
            if args.auto:
                assert wet_actor and abs(payload["visual"]["wetActorMedianBrightnessChange"])<3,payload["visual"]
                assert wet_ground>20,payload["visual"]
            print(quality,"same-frame actual ground light PASS",json.dumps(payload),flush=True)
        finally:browser.close()
finally:server.terminate()
