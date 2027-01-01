"""Actual Low source-neighbourhood service activity review. QA clock/location
and transient capture freeze only; production Traffic selects and moves actors.
Source fixture plan audit uses real loaded map callbacks but never injects actors."""
import base64,json,pathlib,sys,os,shutil,threading,http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
report={'errors':[]}
def wait(p,s,timeout=120000):p.wait_for_function(s,timeout=timeout,polling=100)
def capture(p,name):
 wait(p,'Math.hypot(roc3d.camera.position.x-svcQA.view.x,-roc3d.camera.position.z-svcQA.view.y)<.3')
 raw=p.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw(r.scene,r.camera);return r.renderer.domElement.toDataURL("image/png").split(",")[1]}')
 data=base64.b64decode(raw);assert len(data)>30000,(name,len(data));(out/(name+'.png')).write_bytes(data)
 p.evaluate('()=>{roc3d.setView(null);svcQA.freeze=false;}')
 wait(p,'Math.hypot(roc3d.camera.position.x-roc3d.me.x,-roc3d.camera.position.z-roc3d.me.y)<15')
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1024,'height':720});p.on('pageerror',lambda e:(report['errors'].append(str(e)),print('PAGE ERROR',str(e),flush=True)))
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit')
  wait(p,'window.roc3d?.renderer',180000);p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  wait(p,'roc3d.me.ready&&roc3d.ow()?.traffic&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  p.evaluate('()=>roc3d.respawnAt({x:-1610,y:-427,name:"Public city sidewalk QA"},[],null,{strict:false})')
  wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"&&Math.hypot(roc3d.me.x+1610,roc3d.me.y+427)<80',240000)
  wait(p,'roc3d.ow().traffic.localCarDemand(roc3d.me).slots.length>20&&roc3d.ow().traffic.serviceSites?.some(s=>s.kind==="school")',240000)
  wait(p,'[...roc3d.chunks.values()].filter(c=>c.group).length>=Math.min(7,roc3d.stream().target.size)',240000)
  p.evaluate("""()=>{const r=roc3d,T=r.ow().traffic,old=T.update.bind(T);window.svcQA={T,old,last:null,freeze:false};T.update=(dt,c)=>{svcQA.last=c;if(!svcQA.freeze)old(dt,c);};
    svcQA.look=(x,y,atX,atY,z)=>{svcQA.view={x,y,altitude:z,yaw:Math.atan2(x-atX,atY-y),pitch:-.045,fov:66,hero:[r.me.x,r.me.y]};svcQA.freeze=true;r.setView(svcQA.view);};
    svcQA.model=c=>r.scene.getObjectByName('open-world')?.children.find(m=>m.userData?.servicePose&&Math.hypot(m.position.x-c.x,-m.position.z-c.y)<.15);
    svcQA.reset=hour=>{r.clock().hour=hour;r.clock().running=false;T.cars=[];T.peds=[];T.nextCarSpawn=0;T.nextRetire=0;};
    }""")
  wait(p,'svcQA.last&&Math.hypot(svcQA.last.player.x-roc3d.me.x,svcQA.last.player.y-roc3d.me.y)<1')
  report['sourcePlans']=p.evaluate("""()=>{const {T,last:C}=svcQA,slots=T.localCarDemand(C.player).slots;let mailbox=0,bin=0,cone=0,walks=0;
    for(const spot of slots){const {e,s,p}=spot;for(const role of ['mail','refuse','construction']){
      const plan=T.serviceStopPlan({e,s,x:p.x,y:p.y,service:role},C);
      if(!plan)continue;walks++;if(plan.fixture?.k==='mailbox_home'||plan.fixture?.k==='post_box')mailbox++;
      if(plan.fixture?.k==='bin')bin++;if(plan.cone)cone++;
      }}
    return {slots:slots.length,walks,mailbox,bin,cone,renderedFixtures:C.serviceFixtures(C.player.x,C.player.y,250).length};}""")
  assert report['sourcePlans']['walks']>0,report['sourcePlans']
  print('actual loaded-map service-stop planner',report['sourcePlans'],flush=True)
  report['school']=p.evaluate("""()=>{const q=svcQA,T=q.T,C=q.last,R=roc3d;q.reset(8);let c=null;
    for(let i=0;i<6500;i++){q.old(.1,{...C,hour:8,season:'fall'});c=T.cars.find(c=>c.service==='school'&&c.serviceDwell>4&&c.speed<.35);if(c)break;}
    if(!c)throw Error('No normal school bus stopped on fully verified public walk');
    q.school=c;const x=c.x+3*Math.cos(c.heading)-5*Math.sin(c.heading),y=c.y+3*Math.sin(c.heading)+5*Math.cos(c.heading);
    q.look(x,y,c.x,c.y,R.vehicleGroundAt(c.x,c.y)+2.2);
    return {id:c.id,dwell:c.serviceDwell,stop:!!c.serviceStop,speed:c.speed};}""")
  wait(p,'svcQA.model(svcQA.school)?.userData.serviceVisual?.open>.94',90000)
  report['school']['visual']=p.evaluate('()=>svcQA.model(svcQA.school).userData.serviceVisual')
  assert report['school']['visual']['red'] and not report['school']['visual']['amber'];capture(p,'school-door-open');print('actual school stop + door',report['school'],flush=True)
  report['schoolResume']=p.evaluate("""()=>{const q=svcQA,T=q.T,C=q.last,R=roc3d,id=q.school.id;let c=T.cars.find(x=>x.id===id);
    for(let i=0;i<220;i++){q.old(.1,{...C,hour:8,season:'fall'});c=T.cars.find(x=>x.id===id);if(c?.speed>1)break;}
    if(!c||c.speed<=1)throw Error('Same bus failed to resume');
    q.school=c;const x=c.x+3*Math.cos(c.heading)-5*Math.sin(c.heading),y=c.y+3*Math.sin(c.heading)+5*Math.cos(c.heading);q.look(x,y,c.x,c.y,R.vehicleGroundAt(c.x,c.y)+2.2);return {id,speed:c.speed,dwell:c.serviceDwell};}""")
  wait(p,'svcQA.model(svcQA.school)?.userData.serviceVisual?.open<.05');report['schoolResume']['visual']=p.evaluate('()=>svcQA.model(svcQA.school).userData.serviceVisual');capture(p,'school-door-closed');print('same school bus resumed',report['schoolResume'],flush=True)
  # Observe actual source-aware municipal worker routes. Prefer a natural
  # fixture visit when available; report that separately from a generic safe stop.
  report['municipal']=[]
  for role,hour in [('mail',12),('refuse',11)]:
   result=p.evaluate("""({role,hour})=>{const q=svcQA,T=q.T,C=q.last,R=roc3d;q.reset(hour);let w=null,c=null,seen=new Set(),fixtureVisits=0,observed=0;
     for(let i=0;i<7500;i++){q.old(.1,{...C,hour,season:'fall',weather:'sun'});for(const v of T.cars)if(v.service)seen.add(v.service);
       const worker=T.peds.find(p=>p.state==='service'&&p.serviceRole===role&&p.serviceTask&&(role==='mail'?p.serviceTask.phase==='wait':p.serviceTask.phase==='back'));
       if(worker){observed++;if(worker.serviceTask.fixture)fixtureVisits++;
         if(worker.serviceTask.fixture||i>4000){w=worker;c=T.cars.find(c=>c.id===w.serviceTask.vehicle);if(c)break;}}
     }
     if(!w||!c)throw Error('No actual municipal worker for '+role+' '+JSON.stringify({seen:[...seen],observed,fixtureVisits}));
     q.municipal={id:w.id,vehicle:c.id};const dx=w.x-c.x,dy=w.y-c.y,L=Math.hypot(dx,dy)||1,x=w.x+dx/L*2.4-dy/L*.7,y=w.y+dy/L*2.4+dx/L*.7;
     q.look(x,y,w.x,w.y,R.walkGround(w.x,w.y)+1.68);return {role,worker:w.id,vehicle:c.id,phase:w.serviceTask.phase,fixture:w.serviceTask.fixture?.k||null,observed,fixtureVisits,seen:[...seen]};}""",{'role':role,'hour':hour})
   report['municipal'].append(result);capture(p,role+'-municipal-worker');print('actual municipal route',result,flush=True)
  # Separate public approach in a neighborhood with more verified verge
  # opportunities. No fixture/worker is injected; normal service spawning.
  p.evaluate('()=>roc3d.respawnAt({x:1354,y:-531,name:"Public Park Avenue QA"},[],null,{strict:false})')
  wait(p,'roc3d.me.ready&&!roc3d.travel()&&Math.hypot(roc3d.me.x-1354,roc3d.me.y+531)<80',240000)
  wait(p,'[...roc3d.chunks.values()].filter(c=>c.group).length>=Math.min(7,roc3d.stream().target.size)&&svcQA.last&&Math.hypot(svcQA.last.player.x-roc3d.me.x,svcQA.last.player.y-roc3d.me.y)<1&&svcQA.T.localCarDemand(roc3d.me).slots.length>20',240000)
  report['alternatePlans']=p.evaluate("""()=>{const {T,last:C}=svcQA;let cones=0,walks=0;for(const {e,s,p} of T.localCarDemand(C.player).slots){const plan=T.serviceStopPlan({e,s,x:p.x,y:p.y,service:'construction'},C);if(plan){walks++;if(plan.cone)cones++;}}return {cones,walks,fixtures:C.serviceFixtures(C.player.x,C.player.y,250).length};}""")
  print('Alternate source-validated public site',report['alternatePlans'],flush=True)
  report['worker']=p.evaluate("""()=>{const q=svcQA,T=q.T,C=q.last,R=roc3d;q.reset(16.5);let w=null,c=null,seen=new Set();
    for(let i=0;i<8000;i++){q.old(.1,{...C,hour:16.5,season:'summer',weather:'sun'});for(const v of T.cars)if(v.service)seen.add(v.service);
      w=T.peds.find(p=>p.state==='service'&&['construction','utility'].includes(p.serviceRole)&&p.serviceTask?.phase==='wait'&&p.serviceTask.cone);if(w){c=T.cars.find(c=>c.id===w.serviceTask.vehicle);if(c)break;}}
    if(!w||!c)throw Error('No ordinary work crew with validated cone: '+JSON.stringify([...seen]));
    q.worker=w;q.workerVehicle=c;const dx=w.x-c.x,dy=w.y-c.y,L=Math.hypot(dx,dy)||1,x=w.x+dx/L*2.3-dy/L*.8,y=w.y+dy/L*2.3+dx/L*.8;
    q.look(x,y,w.x,w.y,R.walkGround(w.x,w.y)+1.7);return {id:w.id,role:w.serviceRole,vehicle:c.id,cone:w.serviceTask.cone,seen:[...seen]};}""")
  wait(p,'roc3d.ow().vehicleCollisionShapes(svcQA.worker.serviceTask.cone.x,svcQA.worker.serviceTask.cone.y,0).some(s=>s.physicsKey==="service-cone:"+svcQA.worker.id)')
  report['worker']['coneSolid']=p.evaluate('()=>{const q=svcQA.worker.serviceTask.cone,r=roc3d;return r.characterSolid(q.x,q.y,r.walkGround(q.x,q.y));}')
  assert report['worker']['coneSolid'];capture(p,'work-crew-cone');print('actual work crew cone solid',report['worker'],flush=True)
  assert not report['errors'],report['errors'];b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
