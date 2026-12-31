import os,sys,json,threading,base64,shutil,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
out=Path("qa-wheel-output");out.mkdir(exist_ok=True)
def serve(path):
 s=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(path)))
 threading.Thread(target=s.serve_forever,daemon=True).start();return s
def savepic(page,label,v):
 data=page.evaluate("""v=>{const r=roc3d,c=r.camera,old=c.position.clone(),q=c.quaternion.clone(),f=c.fov,up=c.up.clone();c.up.set(0,1,0);c.position.set(v.x+v.dx,v.g+v.dy,-v.y+v.dz);c.lookAt(v.x,v.g+v.look,-v.y);c.fov=v.fov;c.updateProjectionMatrix();r.renderer.render(r.scene,c);const png=r.renderer.domElement.toDataURL('image/png'),info={...r.renderer.info.render};c.position.copy(old);c.quaternion.copy(q);c.up.copy(up);c.fov=f;c.updateProjectionMatrix();return {png,info};}""",v)
 (out/(label+".png")).write_bytes(base64.b64decode(data["png"].split(",",1)[1]));return data["info"]
def paint_and_tires(page):
 return page.evaluate("""()=>{const r=roc3d,f=r.flight,p=f.craft,o=p.obj; o.updateMatrixWorld(true);const x=p.a.x,y=p.a.y,g=f.ground(x,y);let tri=[],paintVertices=0,paintTotalTriangles=0,paintTotalArea=0;
  r.scene.traverse(q=>{if(!q.isMesh||![0xe9e8e2,0xe2ad22].includes(q.material?.color?.getHex()))return;let v=q.geometry.attributes.position,idx=q.geometry.index;if(!v)return;q.updateMatrixWorld(true);
  const at=i=>{let a=q.position.clone().fromBufferAttribute(v,idx?idx.array[i]:i).applyMatrix4(q.matrixWorld);return [a.x,-a.z,a.y]};for(let j=0;j+2<(idx?.count??v.count);j+=3){let a=at(j),b=at(j+1),c=at(j+2);paintTotalTriangles++;paintTotalArea+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*.5;if(Math.min(a[0],b[0],c[0])>x+12||Math.max(a[0],b[0],c[0])<x-12||Math.min(a[1],b[1],c[1])>y+12||Math.max(a[1],b[1],c[1])<y-12)continue;tri.push([a,b,c]);}});
  const paintAt=(x,y)=>{let h=-Infinity;for(const[a,b,c]of tri){const u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],q=c[1]-a[1],d=u*q-v*w;if(Math.abs(d)<1e-10)continue;const m=((x-a[0])*q-(y-a[1])*w)/d,n=(u*(y-a[1])-v*(x-a[0]))/d;if(m>=-1e-7&&n>=-1e-7&&m+n<=1+1e-7)h=Math.max(h,a[2]+m*(b[2]-a[2])+n*(c[2]-a[2]));}return h;};
  let paintMax=-Infinity,paintMin=Infinity;for(const t of tri){for(const[a,b,c]of [t]){const xx=(a[0]+b[0]+c[0])/3,yy=(a[1]+b[1]+c[1])/3;if(Math.hypot(xx-x,yy-y)>9)continue;const h=(a[2]+b[2]+c[2])/3-f.ground(xx,yy);paintMax=Math.max(paintMax,h);paintMin=Math.min(paintMin,h);paintVertices+=3;}}
  const wheels=[];for(const l of o.userData.legs)for(const w of l.userData.wheels){const m=w.children[0],v=m.geometry.attributes.position,c=w.getWorldPosition(w.position.clone());let physical=Infinity,visual=Infinity,n=0;for(let i=0;i<v.count;i++){const a=m.position.clone().fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld),h=f.ground(a.x,-a.z),p=paintAt(a.x,-a.z);physical=Math.min(physical,a.y-h);visual=Math.min(visual,a.y-Math.max(h,p));if(Number.isFinite(p))n++;}wheels.push({center:[c.x,-c.z,c.y],radius:l.userData.r,physical,visual,paintedVertices:n,vertices:v.count});}
  const contact=o.userData.contactShadow?.mesh;let shadowError=0,shadowVertices=0;if(contact?.visible){const v=contact.geometry.attributes.position,al=contact.geometry.attributes.color;contact.updateMatrixWorld(true);for(let i=0;i<v.count;i++){if(al.getW(i)<=0)continue;const a=contact.position.clone().fromBufferAttribute(v,i).applyMatrix4(contact.matrixWorld);shadowError=Math.max(shadowError,Math.abs(a.y-f.ground(a.x,-a.z)-.003));shadowVertices++;}}
  return{x,y,g,onGround:p.a.onGround,paintMax,paintMin,paintVertices,paintTotalTriangles,paintTotalArea,triangles:tri.length,wheels,contactVisible:!!contact?.visible,shadowError,shadowVertices,frame:r.frameStats.slice(-5)};}""")
report={}
with sync_playwright() as p:
 for name,site in [('before',Path(sys.argv[1]).resolve()),('after',Path(sys.argv[2]).resolve())]:
  server=serve(site);b=p.chromium.launch(executable_path=os.environ.get("ROC_CHROME") or shutil.which("google-chrome") or shutil.which("chromium"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
  page=b.new_page(viewport={"width":1200,"height":800});page.set_default_timeout(120000);errors=[];page.on("pageerror",lambda e:(errors.append(str(e)),print("PAGEERROR",e,flush=True)))
  try:
   page.add_init_script("""localStorage.setItem('roc.settings.v1',JSON.stringify({season:'fall',weather:'sun',time:'day',clock:'frozen',look:2,radio:false,hints:false,volume:0}));localStorage.setItem('roc.save.v1',JSON.stringify({v:1,player:{x:-5609,y:-3818,heading:0},hour:13,health:100}));localStorage.setItem('roc.missions.v1','{"seenIntro":true}');""")
   start=time.monotonic();page.goto(f"http://127.0.0.1:{server.server_address[1]}/?start=0&quality=low",wait_until="domcontentloaded")
   page.wait_for_function("window.roc3d?.me?.ready&&roc3d.flight?.airport",timeout=240000)
   startupMs=(time.monotonic()-start)*1000;ready=page.evaluate("""()=>{const r=roc3d; r.clock().running=false;r.clock().hour=13;r.weather().set({...r.shell().settings,time:'day',weather:'sun',clock:'frozen',season:'fall'});const f=r.flight,t=performance.now(),wasBuilt=f.airport.built;f.airport.ready();const readyMs=performance.now()-t;f.spawn('skylark',-5820,-3138,0,{gear:1});for(let i=0;i<240;i++)f.step(1/60);return {readyMs,wasBuilt};}""")
   page.wait_for_function("roc3d.flight.craft?.a?.onGround",timeout=90000);page.wait_for_timeout(1100)
   plane=paint_and_tires(page);plane.update(ready);plane['startupMs']=startupMs;print(name,"plane",plane,flush=True)
   assert plane["onGround"] and len(plane["wheels"])==3 and plane["paintVertices"]>0
   assert min(w["physical"] for w in plane["wheels"])>-.025
   if name=="after":assert plane["paintMax"]<.004 and plane["paintMin"]>-.004 and plane["contactVisible"] and plane["shadowError"]<.004,plane
   q=dict(x=plane["x"],y=plane["y"],g=plane["g"],dx=3.4,dy=1.2,dz=7.8,look=1.0,fov=56)
   plane["wideRender"]=savepic(page,name+"-aircraft-all-wheels",q)
   paintWheel=max(plane["wheels"],key=lambda w:w["paintedVertices"]);assert paintWheel["paintedVertices"]>0;w=paintWheel["center"];plane["closeRender"]=savepic(page,name+"-runway-wheel-closeup",dict(x=w[0],y=w[1],g=plane["g"],dx=.9,dy=.37,dz=1.7 if w[1]<plane["y"] else -1.7,look=.22,fov=42))
   taxi=page.evaluate("""()=>{const f=roc3d.flight,a=f.craft.a,start=[a.x,a.y];f.keys.add('w');const t=performance.now();for(let i=0;i<180;i++)f.step(1/60);f.keys.clear();return{x:a.x,y:a.y,z:a.z,dist:Math.hypot(a.x-start[0],a.y-start[1]),onGround:a.onGround,airspeed:a.airspeed,ms:(performance.now()-t)/180};}""")
   print(name,"taxi",taxi,flush=True);assert taxi["dist"]>1,taxi
   page.wait_for_timeout(350)
   taxi["render"]=savepic(page,name+"-taxi",dict(x=taxi["x"],y=taxi["y"],g=plane["g"],dx=3.4,dy=1.2,dz=7.8,look=1.0,fov=56))
   page.evaluate("""()=>{const f=roc3d.flight;f.abort();f.spawn('skylark',-5820,-3138,0,{gear:1,speed:45,z:f.ground(-5820,-3138)+100});for(let i=0;i<120;i++)f.step(1/60);}""")
   page.wait_for_timeout(350);air=page.evaluate("()=>({onGround:roc3d.flight.craft.a.onGround,visible:!!roc3d.flight.craft.obj.userData.contactShadow?.mesh.visible,alt:roc3d.flight.craft.a.z})")
   print(name,"air",air,flush=True);assert not air["onGround"] and not air["visible"],air
   page.evaluate("""()=>{roc3d.flight.abort();roc3d.respawnAt({x:-694.483,y:503.811,name:'Downtown tire QA'},['Downtown tire QA']);}""")
   page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.car?.placed",timeout=180000)
   fixture=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,x=-745.646954087264,y=510.84248908666586,h=.2621613965688956,z=r.vehicleGroundAt(x,y),a=x-Math.sin(h)*2.6+Math.cos(h)*-.5,b=y+Math.cos(h)*2.6+Math.sin(h)*-.5,g=r.walkGround(a,b,z+.6);
    o.traffic.cars=[];o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;Object.assign(c,{x,y,z,chassisZ:z,heading:h});Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.cam.yaw=m.heading-Math.PI/2;r.rig.pivot=null;for(let i=0;i<6;i++)r.step(1/60);return{x,y,z,h,player:[a,b,g]};}""")
   page.evaluate("""()=>{const r=roc3d;r.keys.add('w');r.keys.add('alt');for(let i=0;i<160;i++)r.step(1/60);r.keys.clear();}""")
   page.keyboard.press("e");page.wait_for_function("roc3d.ow().driving&&!roc3d.ow().carAction",timeout=90000)
   drive=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,start=[c.x,c.y],t=performance.now();r.keys.add('w');for(let i=0;i<90;i++)r.step(1/60);r.keys.clear();r.keys.add(' ');for(let i=0;i<120;i++)r.step(1/60);r.keys.clear();return{x:c.x,y:c.y,z:c.z,h:c.heading,dist:Math.hypot(c.x-start[0],c.y-start[1]),ms:(performance.now()-t)/210};}""")
   print(name,"drive",drive,flush=True);assert drive["dist"]>.5
   page.wait_for_timeout(1200);car=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,root=r.scene.getObjectByName('open-world'),v=root.children.find(q=>q.userData.wheels&&q.visible);if(!v)throw Error('No car model');v.updateMatrixWorld(true);let shadow=null;v.traverse(q=>{if(q.name==='Surface-conforming wheel contact shadows')shadow=q;});const wheels=v.userData.wheels.map(w=>{let min=Infinity,n=0;w.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;for(let j=0;j<a.count;j++){const q=m.position.clone().fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld);min=Math.min(min,q.y-r.vehicleGroundAt(q.x,-q.z,c.z+.6));n++;}});return{min,n};});let error=0,n=0;if(shadow?.visible){const p=shadow.geometry.attributes.position,al=shadow.geometry.attributes.color;for(let i=0;i<p.count;i++){if(al.getW(i)<=0)continue;const q=shadow.position.clone().fromBufferAttribute(p,i).applyMatrix4(shadow.matrixWorld);error=Math.max(error,Math.abs(q.y-r.vehicleGroundAt(q.x,-q.z,c.z+.6)-.003));n++;}}return{x:c.x,y:c.y,z:c.z,h:c.heading,wheels,shadow:!!shadow?.visible,error,n};}""")
   print(name,"car contact",car,flush=True);assert min(w["min"] for w in car["wheels"])>-.03
   if name=="after":
    assert car["shadow"] and car["error"]<.006,car
    fx=page.evaluate("()=>roc3d.ow().tireFX");print("combined tire FX",fx,flush=True);assert fx and fx["draws"]<=2 and 0<=fx["marks"] and 0<=fx["puffs"],fx
    car["tireFX"]=fx
   car["render"]=savepic(page,name+"-car-wheels",dict(x=car["x"],y=car["y"],g=car["z"],dx=.6,dy=.62,dz=4.6,look=.55,fov=53))
   roads=page.evaluate("""()=>{const byChunk={};let triangles=0,area=0,calls=0,settled=0,total=0;for(const [id,c] of roc3d.chunks){if(!c.group)continue;let q0={triangles:0,area:0,calls:0,settled:0,total:0};c.group.traverse(q=>{if(!q.isMesh||![0xe1ddd3,0xdbb250,0x4f9a52].includes(q.material?.color?.getHex()))return;const p=q.geometry.attributes.position?.array;if(!p)return;q0.calls++;q0.triangles+=p.length/9;q0.settled+=q.geometry.userData.paintSettled?.settled||0;q0.total+=p.length/3;for(let i=0;i+8<p.length;i+=9)q0.area+=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+5]-p[i+2])*(p[i+6]-p[i]))*.5;});byChunk[id]=q0;triangles+=q0.triangles;area+=q0.area;calls+=q0.calls;settled+=q0.settled;total+=q0.total;}return{triangles,area,calls,settled,total,byChunk};}""")
   print(name,"roads paint",roads,flush=True)
   report[name]={"roads":roads,"plane":plane,"taxi":taxi,"air":air,"drive":drive,"car":car,"errors":errors};(out/"result.json").write_text(json.dumps(report,indent=2));assert not errors,errors
   if name=="after":
    assert abs(plane["paintTotalArea"]/report["before"]["plane"]["paintTotalArea"]-1)<.015,(plane,report["before"]["plane"])
    old=report["before"]["roads"]["byChunk"];shared=set(old)&set(roads["byChunk"]);assert len(shared)>=4
    for id in shared:
     oldTile,newTile=old[id],roads["byChunk"][id];assert oldTile["triangles"]==newTile["triangles"] and oldTile["calls"]==newTile["calls"] and abs(oldTile["area"]-newTile["area"])<.00001,(id,oldTile,newTile)
    assert roads["settled"]>0,roads
    print("Matched road paint topology preserved",len(shared),"tiles",sum(old[x]["triangles"] for x in shared),"triangles",sum(roads["byChunk"][x]["settled"] for x in shared),"settled vertices",flush=True)
  finally:b.close();server.shutdown()
