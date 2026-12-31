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
    page=b.new_page(viewport={"width":1024,"height":720});page.set_default_timeout(90000);errors=[]
    page.on("pageerror",lambda e:(errors.append(str(e)),print("PAGEERROR",str(e),flush=True)))
    page.goto(f"http://127.0.0.1:{port}/?quality=low&fresh=1",wait_until="domcontentloaded")
    print("Loaded menu HTML",flush=True);page.wait_for_selector("#gs-start:not(.gs-hide)",timeout=240000);page.locator("#gs-free-roam").click()
    page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
    page.wait_for_function("roc3d.anim()?.rig?.nativeAnatomy===true",timeout=180000);print("Native game ready",flush=True)
    page.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'Occupied QA'},['Occupied QA'])")
    page.wait_for_function("roc3d.me.ready && !roc3d.travel()",timeout=180000)
    fixture=page.evaluate("""()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,x=-663.6000427178961,y=538.1378709830383,h=2.5160638468652166,z=r.vehicleGroundAt(x,y,c.z+.6);
      const edges=o.graph().edges.filter(e=>e.len>24).sort((a,b)=>Math.hypot(a.from.x-x,a.from.y-y)-Math.hypot(b.from.x-x,b.from.y-y)),e=edges[0];
      Object.assign(c,{x:x+25,y:y+25,z:r.vehicleGroundAt(x+25,y+25,z+.6)});
      let a=x-Math.sin(h)*2.4,b=y+Math.cos(h)*2.4,g=r.walkGround(a,b,z+.6);
      if(!Number.isFinite(g)||Math.abs(g-z)>.65||r.characterSolid(a,b,g,{includeOccupied:true})){
        const qs=[];for(let rr of [2,2.4,2.8,3.2])for(let k=0;k<12;k++){let aa=x+rr*Math.cos(k*Math.PI/6),bb=y+rr*Math.sin(k*Math.PI/6),gg=r.walkGround(aa,bb,z+.6);if(Number.isFinite(gg)&&Math.abs(gg-z)<.65&&!r.characterSolid(aa,bb,gg,{includeOccupied:true}))qs.push([aa,bb,gg]);}
        if(!qs.length)throw Error('Unsafe actual fixture '+JSON.stringify({a,b,g,z}));[a,b,g]=qs[0];}
      Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=m.heading-Math.PI/2;r.cam.pitch=.27;r.rig.pivot=null;
      r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
      o.traffic.cars=[{id:'car991',kind:'sedan',e,s:12,x,y,z,heading:h,speed:0,shaken:99,pace:1,wait:0,color:1,fuelLitres:40}];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;o.traffic.peds=[];return {x,y,z,h,player:[a,b,g]};}""")
    print("Fixture",fixture,flush=True)
    for _ in range(4):
      if page.evaluate("roc3d.rig.mode==='near'"):break
      page.keyboard.press("v")
    page.keyboard.press("e")
    page.wait_for_function("roc3d.ow().occupiedEntry.seated",timeout=60000)
    page.wait_for_function("roc3d.ow().occupiedEntry.active&&roc3d.ow().occupiedEntry.progress>.2",timeout=60000)
    page.screenshot(path=str(out/"occupied-door.png"))
    page.wait_for_function("roc3d.ow().driving&&!roc3d.ow().occupiedEntry.seated",timeout=90000)
    assert page.evaluate("roc3d.ow().traffic.peds.length===1")
    print("Driver released",page.evaluate("roc3d.ow().traffic.peds.map(p=>({id:p.id,state:p.state,x:p.x,y:p.y}))"),flush=True)
    page.screenshot(path=str(out/"occupied-complete.png"))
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
