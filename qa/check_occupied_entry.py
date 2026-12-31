"""Stage an ordinary traffic vehicle on the verified real-map layby; exercise real controls and animation."""
import base64,json,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1] if len(sys.argv)>1 else "qa-site").resolve()
out=Path("qa-occupied-output");out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(("127.0.0.1",0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":900,"height":640});page.set_default_timeout(90000);errors=[]
    page.on("pageerror",lambda e:(errors.append(str(e)),print("PAGEERROR",str(e),flush=True)))
    page.goto(f"http://127.0.0.1:{port}/?quality=low&fresh=1",wait_until="domcontentloaded")
    print("Loaded menu HTML",flush=True);page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000);page.locator("#gs-free-roam").click()
    page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
    page.wait_for_function("roc3d.anim()?.rig?.nativeAnatomy===true",timeout=180000);print("Native game ready",flush=True)
    fixture=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,v=(await fetch('release.json').then(x=>x.json())).version,{along,LANE}=await import('./gameplay.js?v='+v),{lanePoint,trafficLaneOffsets}=await import('./traffic_motion.js?v='+v);
      const edges=o.graph().edges.filter(e=>e.len>27);
      Object.assign(c,{x:m.x+80,y:m.y+80});
      o.traffic.cars=[];o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;
      for(const e of edges)for(let s=10;s<e.len-12;s+=3){
        const q=lanePoint(e,s,trafficLaneOffsets(e,LANE)[0],along),x=q.x,y=q.y,h=q.heading,z=r.vehicleGroundAt(x,y);
        if(Math.hypot(x-m.x,y-m.y)>55||!r.chunks.get('256:'+Math.floor(x/256)+':'+Math.floor(y/256))?.group||r.water.waterAt(x,y))continue;
        const pos=(side,f=0)=>[x-Math.sin(h)*side+Math.cos(h)*f,y+Math.cos(h)*side+Math.sin(h)*f],clear=(side,f=0)=>{const [a,b]=pos(side,f),g=r.walkGround(a,b,z+.6);return Number.isFinite(g)&&Math.abs(g-z)<.45&&!r.characterSolid(a,b,g,{includeOccupied:true});};
        if(!clear(1.6,-.5)||!clear(2.3,-.5)||!(clear(2.1,-2.1)||clear(2.1,1.1))||!clear(1.5,.4))continue;
        const [a,b]=pos(2.3,-.5),g=r.walkGround(a,b,z+.6);
        Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=m.heading-Math.PI/2;r.cam.pitch=.27;r.rig.pivot=null;r.rig.mode='near';
        r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
        o.traffic.cars=[{id:'car991',kind:'hatch',e,s,x,y,z,heading:h,speed:0,shaken:99,pace:1,wait:0,color:1,fuelLitres:40}];
        window.qaStage=()=>{o.traffic.cars=[{id:'car991',kind:'hatch',e,s,x,y,z,heading:h,speed:0,shaken:99,pace:1,wait:0,color:1,fuelLitres:40}];Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});};
        return {x,y,z,h,player:[a,b,g]};}
      throw Error('No loaded road with clear approach and landing');}""")
    print("Fixture",fixture,flush=True)
    page.evaluate("qaStage()")
    page.keyboard.press("e")
    try:page.wait_for_function("roc3d.ow().occupiedEntry.seated",timeout=60000)
    except Exception:
      print(page.evaluate("()=>({occ:roc3d.ow().occupiedEntry,car:roc3d.ow().car,traffic:roc3d.ow().traffic.cars.map(c=>({id:c.id,x:c.x,y:c.y})),me:roc3d.me,travel:!!roc3d.travel(),menu:roc3d.shell().opaqueMenu})"),flush=True);raise
    # Explicit interruption uses the same cancel path as travel/failure.
    page.evaluate("roc3d.ow().cancelInteraction()")
    assert page.evaluate("roc3d.ow().occupiedEntry.seated&&!roc3d.ow().driving&&Number.isInteger(roc3d.ow().save(roc3d.clock()).car.occupantLook)")
    print("Canceled transfer remains occupied; save field verified",flush=True)
    before=page.evaluate("""()=>{const r=roc3d,o=r.ow(),s=o.save(r.clock());r.writeSave();return {look:s.car.occupantLook,fuel:s.car.fuelLitres,x:s.car.x,y:s.car.y};}""")
    page.goto(f"http://127.0.0.1:{port}/?quality=low",wait_until="domcontentloaded")
    page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000);page.locator("#gs-free-roam").click()
    page.wait_for_function("roc3d?.me?.ready&&!roc3d.shell()?.opaqueMenu&&roc3d.ow()?.occupiedEntry.seated",timeout=240000)
    restored=page.evaluate("""()=>{const r=roc3d,o=r.ow(),s=o.save(r.clock());o.traffic.maxPeds=0;o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.cars=[];return {look:s.car.occupantLook,fuel:s.car.fuelLitres,x:s.car.x,y:s.car.y,driving:o.driving};}""")
    assert restored=={**before,"driving":False},(before,restored)
    print("Actual browser reload restored occupied car and exact fuel",restored,flush=True)
    page.evaluate("()=>{roc3d.rig.mode='near';roc3d.rig.pivot=null;}")
    # Capture the exact rendered frame, not a delayed screenshot after the
    # short prelude. No animation timing is altered.
    page.evaluate("""async()=>{window.qaTrace={prelude:null,seat:null,down:null,landed:null,contact:null,boarded:null};const r=roc3d,o=r.ow(),v=(await fetch('release.json').then(x=>x.json())).version,THREE=await import('./vendor/three.module.min.js?v='+v);
      const soles=anim=>{const v=r.camera.position.clone(),results=[];for(const s of anim?.soles||[]){if(!s)continue;let min=Infinity,max=-Infinity;for(const j of s.idx){s.mesh.getVertexPosition(j,v).applyMatrix4(s.mesh.matrixWorld);const g=r.walkGround(v.x,-v.z,v.y+.6);if(Number.isFinite(g)){min=Math.min(min,v.y-g);max=Math.max(max,v.y-g);}}if(Number.isFinite(min))results.push({min,max});}return results;};
      const proto=Object.getPrototypeOf(r.anim()),plant=proto.plant;
      qaTrace.contact={player:null,driver:null};
      proto.plant=function(...args){const x=plant.apply(this,args),q=o.occupiedEntry;if(o.occupiedOnFoot){const hero=this===r.anim(),label=hero?'player':'driver',g=hero?null:this.rig.root.parent;if((hero&&(!q.active||q.progress>.85))||(!hero&&q.active&&q.progress>.85&&g?.userData?.pedRig&&Math.hypot(g.position.x-o.car.x,-g.position.z-o.car.y)<7)){const a=soles(this),x=hero?r.me.x:g.position.x,y=hero?r.me.y:-g.position.z,z=hero?r.me.z:g.position.y;if(a.length===2)qaTrace.contact[label]={progress:q.progress,soles:a,rootGap:z-r.walkGround(x,y,z+.6)};}}return x;};
      const pic=()=>{r.renderer.render(r.scene,r.camera);return r.renderer.domElement.toDataURL('image/png').split(',')[1];};const read=()=>{const q=o.occupiedEntry;
      if(q.active&&q.progress>.48&&q.progress<.74&&!qaTrace.prelude)qaTrace.prelude={progress:q.progress,png:pic(),calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles};
      if(q.active&&q.progress>.10&&q.progress<.28&&!qaTrace.seat)qaTrace.seat={progress:q.progress,png:pic()};
      if(!qaTrace.boarded&&o.boardingView?.progress>.77&&o.carAction?.seat>.98){
        const a=r.anim(),hair=a.rig.model.getObjectByName('native_hair'),skin=a.rig.model.getObjectByName('native_skin'),top=new THREE.Vector3(),p=new THREE.Vector3();top.y=-Infinity;
        a.rig.root.parent.updateMatrixWorld(true);
        for(const m of [hair,skin])if(m?.isSkinnedMesh){for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld);if(p.y>top.y)top.copy(p);}}
        let body=null,dist=2;const v=new THREE.Vector3();r.scene.traverse(g=>{if(!g.userData?.eye||!g.userData?.wheels)return;g.getWorldPosition(v);const d=Math.hypot(v.x-o.car.x,-v.z-o.car.y);if(d<dist){dist=d;body=g;}});
        if(body&&Number.isFinite(top.y)){
          const ray=new THREE.Raycaster(new THREE.Vector3(top.x,top.y+3,top.z),new THREE.Vector3(0,-1,0),0,6);
          const hits=ray.intersectObject(body,true).filter(h=>{for(let n=h.object;n&&n!==body;n=n.parent)if(!n.visible)return false;return true;});
          if(hits.length)qaTrace.boarded={progress:o.boardingView.progress,seat:o.carAction.seat,crownY:top.y,roofY:hits[0].point.y,clearance:hits[0].point.y-top.y,png:pic()};
        }
      }
      const ped=o.traffic.peds.find(p=>p.fromVehicle&&p.state==='down');
      if(ped&&ped.downT<3.0&&!qaTrace.down&&!q.active)qaTrace.down={x:ped.x,y:ped.y,png:pic()};
      if(ped&&ped.downT<2.45&&!qaTrace.landed&&!q.active)qaTrace.landed={x:ped.x,y:ped.y,png:pic()};
      if(!qaTrace.landed||!o.driving)requestAnimationFrame(read);
    };requestAnimationFrame(read);}""")
    page.keyboard.press("e")
    page.wait_for_function("roc3d.ow().driving&&!roc3d.ow().occupiedEntry.seated",timeout=120000)
    assert page.evaluate("roc3d.ow().traffic.peds.length===1")
    page.wait_for_function("qaTrace.down&&qaTrace.landed&&qaTrace.prelude&&qaTrace.seat",timeout=90000)
    trace=page.evaluate("qaTrace")
    for label in ['seat','prelude','down','landed','boarded']:
      assert trace[label],label
      (out/(label+'.png')).write_bytes(base64.b64decode(trace[label].pop('png')))
    print("Measured seated crown clearance",trace["boarded"],flush=True)
    assert trace["boarded"]["clearance"]>=-.015,trace["boarded"]
    print("Measured ground contact",trace["contact"],flush=True)
    assert trace["contact"]["player"] and trace["contact"]["driver"],trace["contact"]
    assert abs(trace["contact"]["player"]["rootGap"])<.05 and abs(trace["contact"]["driver"]["rootGap"])<.08,trace["contact"]
    assert min(a["min"] for k in ["player","driver"] for a in trace["contact"][k]["soles"])>-.12,trace["contact"]
    print("Exact occupied sequence",json.dumps(trace),flush=True)
    print("Driver released",page.evaluate("roc3d.ow().traffic.peds.map(p=>({id:p.id,state:p.state,x:p.x,y:p.y}))"),flush=True)
    page.keyboard.press("e");page.wait_for_function("!roc3d.ow().driving&&!roc3d.ow().carAction")
    page.evaluate("""()=>{const pad={connected:true,id:'QA controller',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};window.qaPad=pad;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad,null,null,null]});}""")
    page.wait_for_timeout(2000);page.evaluate("qaPad.buttons[3].value=1;qaPad.buttons[3].pressed=true")
    page.wait_for_function("roc3d.ow().carAction||roc3d.ow().driving")
    page.evaluate("qaPad.buttons[3].value=0;qaPad.buttons[3].pressed=false")
    page.wait_for_function("roc3d.ow().driving&&!roc3d.ow().carAction")
    assert page.evaluate("!roc3d.ow().occupiedEntry.seated&&roc3d.ow().traffic.peds.length<=1")
    assert not errors,errors
    print("Occupied keyboard entry and empty controller entry passed; no page errors.",flush=True)
    b.close()
finally:server.terminate()
