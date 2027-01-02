"""Boot actual browser game; click only fictional emergency phone actions.
Exercise bounded synthetic dispatch using the production traffic controller."""
import json,pathlib,shutil,threading,http.server,sys
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path('work/main-fixture').resolve()
out=pathlib.Path('qa-emergency');out.mkdir(exist_ok=True)
v=json.loads((root/'release.json').read_text())['version']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
errs=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1024,'height':640})
 p.on('pageerror',lambda e:errs.append(str(e)))
 try:
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  p.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.emergency&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=300000)
  p.keyboard.press('k');p.wait_for_selector('[data-tab=emergency]',timeout=30000);p.locator('[data-tab=emergency]').click()
  assert p.locator('[data-action=emergency-call]').count()==2
  p.screenshot(path=str(out/'phone.png'))
  p.locator('[data-arg=fire][data-action=emergency-call]').click()
  p.wait_for_function("roc3d.ow().emergency.status()?.role==='fire'",timeout=20000)
  state=p.evaluate('roc3d.ow().emergency.status()')
  result=p.evaluate("""async v=>{
   const G=await import('./gameplay.js?v='+v),E=await import('./emergency_core.js?v='+v);
   const g=G.roadGraph([{id:'fictional-fixture',points:[[0,0],[400,0]],highway:'residential',oneway:true,driveTags:{lanes:'1'}}]);
   const e=g.edges[0],reports=[];
   for(const role of ['fire','police-assist']){
    const t=new G.Traffic(g,{maxCars:2,maxPeds:2,regional:true,seed:19}),calls=new E.EmergencyCalls();
    const at={x:55,y:8};calls.call(role,at);
    const ctx={player:at,density:{cars:1,peds:1},hour:12,day:1,hidden:()=>true,obstacles:[],blocked:()=>false,sidewalk:(x,y)=>Math.abs(y)>e.half+.6,carMotionAllowed:()=>true,carPathAllowed:()=>true,carSpawnAllowed:()=>true};
    let arrival=false,dwell=false,complete=false,crew=false,peak=0;
    for(let i=0;i<1800;i++){calls.tick(.05,t.cars,at,false);t.update(.05,{...ctx,emergencyRequest:calls.pending,onEmergencySpawn:(unit,p)=>calls.start(unit,p)});
     arrival||=!!calls.active;dwell||=calls.active?.state==='on scene';peak=Math.max(peak,t.cars.length);crew||=t.peds.some(p=>p.serviceRole===role&&p.state==='service');
     if(arrival&&dwell&&!calls.active){complete=true;break;}}
    reports.push({role,arrival,dwell,complete,crew,peak});
   }return reports;
  }""",v)
  print(json.dumps({'phone':state,'dispatch':result,'errors':errs}),flush=True)
  assert all(x['arrival'] and x['dwell'] and x['complete'] and x['crew'] and x['peak']<=3 for x in result),result
  # Stage one stopped fictional truck at the previously validated actual-map
  # boarding location. Use normal E entry, keyboard spray, save and release.
  p.evaluate("roc3d.respawnAt({x:-663.6000427178961,y:538.1378709830383,name:'Truck boarding QA'},['Truck boarding QA'])")
  p.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.graph().edges.length>0",timeout=180000)
  staged=p.evaluate("""async v=>{const r=roc3d,o=r.ow(),C=await import('./collision_core.js?v='+v),x=-663.6000427178961,y=538.1378709830383,h=2.5160638468652166,z=r.vehicleGroundAt(x,y,r.me.z+.6);
   const e=o.graph().edges.reduce((a,b)=>Math.hypot(b.from.x-x,b.from.y-y)<Math.hypot(a.from.x-x,a.from.y-y)?b:a),dims={len:6.6,width:2.4};
   o.car.placed=false;o.emergency.pending=o.emergency.active=null;o.emergency.cooldown=120;
   const px=x-Math.sin(h)*1.86,py=y+Math.cos(h)*1.86,g=r.walkGround(px,py,z+.6);
   if(!Number.isFinite(g)||Math.abs(g-z)>.65||r.characterSolid(px,py,g,{includeOccupied:true}))throw Error('Unsafe staged fire-truck access');
   if(r.vehicleHullHit(C.hullRing(x,y,h,dims,.05),z+.05,z+2.72))throw Error('Unsafe staged fire-truck body');
   const unit={id:'car99111',kind:'plow',service:'fire',serviceDwell:60,serviceNext:999,serviceIncident:false,e,s:10,pace:1,wait:0,x,y,z,heading:h,speed:0,color:0,fuelLitres:60};
   o.traffic.cars=o.traffic.cars.filter(c=>Math.hypot(c.x-x,c.y-y)>10);o.traffic.cars.push(unit);
   Object.assign(r.me,{x:px,y:py,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();
   return {point:[x,y,z],player:[px,py,g]};
  }""",v)
  print('staged actual-map fire truck',staged,flush=True)
  p.keyboard.press('e')
  p.wait_for_function("roc3d.ow().driving&&roc3d.ow().car.service==='fire'&&!roc3d.ow().carAction",timeout=120000)
  # One synthetic adult in a clear area of the actual game fixture. The
  # production traffic person's normal temporary fall/recovery runs; never
  # use a real named character, child, or service worker.
  actor=p.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,dx=Math.cos(c.heading),dy=Math.sin(c.heading);let at=null;
    for(const f of [5.3,6.1,7.0,8.0])for(const side of [0,.4,-.4,.8,-.8]){
      if(at)continue;const x=c.x+dx*f-dy*side,y=c.y+dy*f+dx*side,z=r.walkGround(x,y,c.z+.6);
      if(!Number.isFinite(z)||Math.abs(z-c.z)>1||r.characterSolid(x,y,z,{includeOccupied:true}))continue;
      if([.25,.5,.75,1].some(t=>{const a=c.x+(x-c.x)*t,b=c.y+(y-c.y)*t;return r.colliderHit(a,b,r.walkGround(a,b)+.5);}))continue;
      at={x,y,z};}
    if(!at)throw Error('No clear synthetic adult staging point');
    const e=o.graph().edges.reduce((a,b)=>Math.hypot(b.from.x-at.x,b.from.y-at.y)<Math.hypot(a.from.x-at.x,a.from.y-at.y)?b:a);
    const actor=o.traffic.person({id:'ped99112',e,s:Math.min(10,e.len*.5),side:e.half+2.2,state:'walk',flee:0,look:12,heading:c.heading,...at});
    Object.assign(actor,{persona:'commuter',act:'listen',actT:10,visit:null,cross:null,serviceRole:null});o.traffic.peds.unshift(actor);window.qaWaterActor=actor;
    return {state:actor.state,persona:actor.persona,crew:!!actor.serviceRole,health:o.police.health};
  }""")
  assert actor['state']=='walk' and actor['persona']=='commuter' and not actor['crew']
  p.keyboard.down('y')
  try:
   p.wait_for_function("roc3d.scene.getObjectByName('fictional-fire-water')?.visible===true&&qaWaterActor.state==='down'",timeout=30000)
   print('actual adult temporary water knockdown:',p.evaluate('({state:qaWaterActor.state,downT:qaWaterActor.downT})'),flush=True)
   images=p.evaluate("""()=>{const r=roc3d,c=r.ow().car,w=r.scene.getObjectByName('fictional-fire-water'),dx=Math.cos(c.heading),dy=Math.sin(c.heading),cam=r.camera;
      const pos=cam.position.clone(),q=cam.quaternion.clone(),fov=cam.fov;
      cam.position.set(c.x-dx*3-dy*10,c.z+5,-(c.y-dy*3+dx*10));cam.lookAt(c.x+dx*2.1,c.z+1.3,-(c.y+dy*2.1));cam.fov=65;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      r.renderer.render(r.scene,cam);const on=r.renderer.domElement.toDataURL('image/png');
      w.visible=false;r.renderer.render(r.scene,cam);const off=r.renderer.domElement.toDataURL('image/png');w.visible=true;
      cam.position.copy(pos);cam.quaternion.copy(q);cam.fov=fov;cam.updateProjectionMatrix();return [on,off];}""")
   import base64
   from PIL import Image,ImageChops
   for i,name in enumerate(['truck-spray.png','truck-spray-off.png']):(out/name).write_bytes(base64.b64decode(images[i].split(',',1)[1]))
   delta=ImageChops.difference(Image.open(out/'truck-spray.png').convert('RGB'),Image.open(out/'truck-spray-off.png').convert('RGB'))
   changed=sum(1 for rgb in delta.getdata() if max(rgb)>4);print('visible water pixels:',changed,flush=True);assert changed>=20,changed
  finally:p.keyboard.up('y')
  p.wait_for_function("!roc3d.scene.getObjectByName('fictional-fire-water')?.visible",timeout=30000)
  p.wait_for_function("qaWaterActor.state==='getup'||qaWaterActor.state==='flee'||qaWaterActor.state==='walk'",timeout=120000)
  recovery=p.evaluate("({state:qaWaterActor.state,health:roc3d.ow().police.health})");print('actual adult recovery:',recovery,flush=True)
  assert recovery['health']==actor['health']
  # Verify ordinary driving control after spray and actor recovery on the same
  # actual-map fixture; only clear nearby synthetic test traffic.
  move=p.evaluate("""async v=>{const r=roc3d,o=r.ow(),c=o.car,C=await import('./collision_core.js?v='+v),dx=Math.cos(c.heading),dy=Math.sin(c.heading),dims={len:6.6,width:2.4};
    for(const distance of [1,2,3]){const x=c.x+dx*distance,y=c.y+dy*distance,z=r.vehicleGroundAt(x,y,c.z+.6);if(!Number.isFinite(z)||r.vehicleHullHit(C.hullRing(x,y,c.heading,dims,.05),z+.05,z+2.74))throw Error('No clear truck movement fixture');}
    o.traffic.peds=o.traffic.peds.filter(p=>Math.hypot(p.x-c.x,p.y-c.y)>12);o.traffic.cars=o.traffic.cars.filter(p=>Math.hypot(p.x-c.x,p.y-c.y)>12);
    return {x:c.x,y:c.y,health:c.health};}""",v)
  p.keyboard.down('w')
  try:p.wait_for_function('a=>Math.hypot(roc3d.ow().car.x-a.x,roc3d.ow().car.y-a.y)>.8',arg=move,timeout=30000)
  finally:p.keyboard.up('w')
  driven=p.evaluate('a=>({distance:Math.hypot(roc3d.ow().car.x-a.x,roc3d.ow().car.y-a.y),health:roc3d.ow().car.health})',move)
  print('actual drivable fire truck',driven,flush=True);assert driven['distance']>.8 and driven['health']==move['health']
  saved=p.evaluate("""async v=>{const r=roc3d,o=r.ow(),S=await import('./world_sim.js?v='+v),s=o.save(r.clock()),back=S.readSave(JSON.stringify(s),null);return {service:s.car.service,kind:s.car.kind,driving:s.driving,reloadService:back.car.service,health:s.car.health};}""",v)
  print('fire-truck save round-trip',saved,flush=True)
  assert saved['service']==saved['reloadService']=='fire' and saved['kind']=='plow' and saved['driving']
  assert not errs,errs
 finally:
  b.close();server.shutdown()
