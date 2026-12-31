"""Measure real keyboard locomotion of the native model, from the actual map.
Records post-animation support toes/soles in world metres and frame samples.
"""
import base64, json, os, socket, subprocess, sys, time, math, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
baseline="--baseline" in sys.argv
with socket.socket() as s:s.bind(("127.0.0.1",0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,"-m","http.server",str(port),"--bind","127.0.0.1","--directory",str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":900,"height":640});errors=[]
    page.on("pageerror",lambda e:(errors.append(str(e)),print("PAGE ERROR",e,flush=True)))
    page.goto(f"http://127.0.0.1:{port}/?quality=low&fresh=1",wait_until="domcontentloaded")
    page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000);page.locator("#gs-free-roam").click()
    page.wait_for_function("roc3d?.me?.ready&&!roc3d.shell()?.opaqueMenu&&roc3d.anim()?.rig?.nativeAnatomy",timeout=240000);print("Native game ready",flush=True)
    if os.environ.get("ROC_QA_CAST_V7")=="1":
      player=page.evaluate("""()=>{const a=roc3d.anim(),rig=a.rig,bones=[],parts=[];rig.model.traverse(o=>{if(o.isBone)bones.push(o.name);if(o.isMesh)parts.push(o.name)});return {realistic:rig.realisticFace,clips:Object.keys(rig.clips).length,bones:new Set(bones).size,stock:rig.stockGait,face:parts.includes('native_skin'),beard:parts.some(n=>/beard|facial_hair/.test(n)),walk:a.a.Walk_Loop.getClip().userData}}""")
      assert player['realistic'] and player['face'] and not player['beard'] and player['bones']==65 and player['clips']==43 and player['stock'] and player['walk']['sourceName']=='Walk_Formal_Loop',player
      print('Approved V7 player and current relaxed walk',player,flush=True)
    fixture=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,v=(await fetch('release.json').then(x=>x.json())).version,{along,LANE}=await import('./gameplay.js?v='+v);
      const edges=o.graph().edges.filter(e=>e.len>36);
      o.traffic.cars=[];o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;Object.assign(o.car,{x:m.x+100,y:m.y+100});
      for(const e of edges)for(let s=7;s<e.len-26;s+=4){const q=along(e,s,e.oneway?0:LANE),z=r.walkGround(q.x,q.y);if(Math.hypot(q.x-m.x,q.y-m.y)>65||r.water.waterAt(q.x,q.y)||!r.chunks.get('256:'+Math.floor(q.x/256)+':'+Math.floor(q.y/256))?.group)continue;
        let good=true;for(let a=0;a<=24;a++){const x=q.x+Math.cos(q.heading)*a,y=q.y+Math.sin(q.heading)*a,g=r.walkGround(x,y,z+.6);if(!Number.isFinite(g)||Math.abs(g-z)>.55||r.characterSolid(x,y,g)){good=false;break;}}
        if(!good)continue;window.qaStage=()=>{Object.assign(m,{x:q.x,y:q.y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:q.heading,action:null,crouchOn:false});r.cam.yaw=q.heading-Math.PI/2;r.cam.pitch=.18;r.rig.mode='near';r.rig.pivot=null;r.keys.clear();};
        r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
        return {x:q.x,y:q.y,z,h:q.heading};}
      throw Error('No clear loaded mapped road for locomotion proof');}""")
    print("Fixture",fixture,flush=True)
    page.evaluate("""()=>{const r=roc3d,a=r.anim(),m=r.me,orig=a.plant;
      window.qaSamples=[];window.qaName='';window.qaTime=0;window.qaShot=null;window.qaTurn=false;
      a.plant=function(dt,...args){const ret=orig.call(this,dt,...args);if(!qaName)return ret;qaTime+=dt;
       const v=r.camera.position.clone();const feet=a.legs.map((l,i)=>{l.ball.getWorldPosition(v);const toe=v.toArray(),h=r.walkGround(v.x,-v.z,v.y+.6),s=a.soles?.[i];let sole=Infinity;
        if(s)for(const j of s.idx){s.mesh.getVertexPosition(j,v).applyMatrix4(s.mesh.matrixWorld);const g=r.walkGround(v.x,-v.z,v.y+.6);if(Number.isFinite(g))sole=Math.min(sole,v.y-g);}
        return {toe,gap:toe[1]-h,sole:Number.isFinite(sole)?sole:null};});
       const head=a.bones.head.getWorldPosition(v).toArray(),calls=r.renderer.info.render.calls,triangles=r.renderer.info.render.triangles;
       qaSamples.push({t:qaTime,x:m.x,y:m.y,z:m.z,speed:m.speed,gait:m.gait,heading:m.heading,phase:a.phase,footfall:!!a.footfall,weights:{...a.w},pitch:a.pitchLean??0,feet,head,calls,triangles});
       // Actual simulation time, not wall time, keeps before/after comparable.
       if(!qaShot&&qaTime>1.18&&m.speed>1){
        const c=r.camera,old=c.position.clone(),rot=c.quaternion.clone(),fov=c.fov;
        c.position.set(m.x+Math.sin(m.heading)*3.6,m.z+1.05,-m.y+Math.cos(m.heading)*3.6);
        c.lookAt(m.x,m.z+.95,-m.y);c.fov=43;c.updateProjectionMatrix();
        r.renderer.render(r.scene,c);qaShot=r.renderer.domElement.toDataURL('image/png').split(',')[1];
        c.position.copy(old);c.quaternion.copy(rot);c.fov=fov;c.updateProjectionMatrix();
       }
       if(qaTime>2.6){r.keys.clear();qaName='';}
       return ret;};
      window.qaStart=n=>{qaStage();qaSamples=[];qaTime=0;qaShot=null;qaName=n;};
    }""")
    result={"fixture":fixture,"native":True,"gaits":{},"clips":page.evaluate("Object.fromEntries(['Walk_Loop','Jog_Fwd_Loop','Sprint_Loop'].map(n=>[n,roc3d.anim().a[n]?.getClip()?.userData||{}]))")}
    for name,keys in [("walk",["Alt","w"] if baseline else ["w"]),("jog",["w"] if baseline else ["Alt","w"]),("sprint",["Shift","w"]),("turn",["w"] if baseline else ["Alt","w"])]:
      page.evaluate("n=>qaStart(n)",name)
      for k in keys:page.keyboard.down(k)
      if name=="turn":
        page.wait_for_function("qaTime>.9",timeout=120000);page.keyboard.down("d");keys.append("d")
      page.wait_for_function("qaTime>2.6",timeout=180000)
      for k in reversed(keys):page.keyboard.up(k)
      s,shot=page.evaluate("[qaSamples,qaShot]")
      if shot:(out/(name+".png")).write_bytes(base64.b64decode(shot))
      assert len(s)>30 and all(math.isfinite(a["speed"]) for a in s),name
      result["gaits"][name]=s
      print(name,len(s),"maxSpeed",max(a["speed"] for a in s),"distance",math.hypot(s[-1]["x"]-s[0]["x"],s[-1]["y"]-s[0]["y"]),flush=True)
    result["errors"]=errors;assert not errors,errors
    (out/"trace.json").write_text(json.dumps(result))
    b.close()
finally:server.terminate()
