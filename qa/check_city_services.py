"""Real Low browser, streamed source-derived neighbourhood; fixture positioning and clock
only. Existing Traffic.update handles arrivals, motion and caps. No forced actors."""
import base64, json, pathlib, sys, os, shutil, threading, http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
report={'errors':[],'scenes':[]}
def wait(page,expr,timeout=120000):page.wait_for_function(expr,timeout=timeout,polling=100)
def screenshot(page,name):
 wait(page,'document.getElementById("travel-fade").style.pointerEvents==="none"')
 wait(page,'window.svcQA.view&&Math.hypot(roc3d.camera.position.x-svcQA.view.x,-roc3d.camera.position.z-svcQA.view.y)<.3')
 # Read the same actual renderer output immediately; browser may otherwise
 # clear a non-preserved WebGL backbuffer before the asynchronous screenshot.
 raw=page.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw(r.scene,r.camera);return r.renderer.domElement.toDataURL("image/png").split(",")[1]}')
 data=base64.b64decode(raw);assert len(data)>30000,(name,len(data));(out/(name+'.png')).write_bytes(data)
 page.evaluate('()=>{roc3d.setView(null);svcQA.freeze=false;}')

try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1024,'height':720});p.on('pageerror',lambda e:report['errors'].append(str(e)))
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit')
  wait(p,'window.roc3d?.renderer',180000);p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  wait(p,'roc3d.me.ready&&roc3d.ow()?.car.placed&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  # QA positioning on a mapped public street, not a real school timetable or route.
  p.evaluate('()=>roc3d.respawnAt({x:-1610,y:-427,name:"QA public street"},[],null,{strict:false})')
  wait(p,'roc3d.me.ready&&Math.hypot(roc3d.me.x+1610,roc3d.me.y+427)<80&&roc3d.ow().traffic.serviceSites?.some(s=>s.kind==="school")',240000)
  # The landing tile may finish before the surrounding road graph arrives.
  # Wait for genuine locally streamed road slots, not a stale pre-travel graph.
  wait(p,'roc3d.ow().traffic.localCarDemand(roc3d.me).slots.length>20&&roc3d.ow().traffic.localCarDemand(roc3d.me).slots.some(q=>q.e.highway==="residential"&&q.e.len>40)',240000)
  print('streamed public road slots',p.evaluate('()=>({slots:roc3d.ow().traffic.localCarDemand(roc3d.me).slots.length,edges:roc3d.ow().graph().edges.length,sites:roc3d.ow().traffic.serviceSites.length})'),flush=True)
  p.evaluate("""()=>{const t=roc3d.ow().traffic,old=t.update.bind(t);window.svcQA={t,old,last:null,freeze:false};t.update=(dt,c)=>{svcQA.last=c;if(!svcQA.freeze)old(dt,c);};}""")
  wait(p,'svcQA.last&&Math.hypot(svcQA.last.player.x-roc3d.me.x,svcQA.last.player.y-roc3d.me.y)<1')
  for role,hour in [('school',8),('mail',12)]:
   result=p.evaluate("""({role,hour})=>{const R=roc3d,T=svcQA.t,C=svcQA.last;R.clock().hour=hour;R.clock().running=false;
     // Test reset disposes the ordinary transient traffic population; new actors
     // enter through the production spawn picker with unchanged map guards.
     T.cars=[];T.peds=[];T.nextCarSpawn=0;T.nextRetire=0;
     let found=null,counts={peakCars:0,peakPeds:0};
     for(let i=0;i<3200;i++){svcQA.old(.1,{...C,hour});counts.peakCars=Math.max(counts.peakCars,T.cars.length);counts.peakPeds=Math.max(counts.peakPeds,T.peds.length);found=T.cars.find(c=>c.service===role);if(found)break;}
     if(!found)throw Error('No source-eligible service arrival: '+role+' '+JSON.stringify({player:C.player,target:T.populationTarget,carSlots:T.localCarDemand(C.player).slots.length,sites:T.serviceSites.length,carCount:T.cars.length,eligible:T.localCarDemand(C.player).slots.filter(s=>s.e.highway==='residential'&&s.e.len>40).length}));
     const x=found.x+7*Math.cos(found.heading)-4*Math.sin(found.heading),y=found.y+7*Math.sin(found.heading)+4*Math.cos(found.heading);
     svcQA.freeze=true;svcQA.view={x,y,altitude:R.vehicleGroundAt(found.x,found.y)+2.1,yaw:Math.atan2(x-found.x,found.y-y),pitch:-.015,fov:67,hero:[R.me.x,R.me.y]};R.setView(svcQA.view);
     return {...counts,role,hour,sites:T.serviceSites.length,car:{id:found.id,x:found.x,y:found.y,kind:found.kind,heading:found.heading},target:T.populationTarget};}""",{'role':role,'hour':hour})
   report['scenes'].append(result);print(result,flush=True)
   screenshot(p,role)
  # Actual normal vehicle/worker simulation through the real streamed
  # sidewalk/obstacle checks. Follow the same carrier through the task.
  worker=p.evaluate("""()=>{const R=roc3d,T=svcQA.t,C=svcQA.last;let w=null,c=null;const trace={dwell:false,walked:false,back:false,returned:false,resumed:false, peakPeds:0,peakCars:0};
    for(let i=0;i<6500;i++){svcQA.old(.1,{...C,hour:12});trace.peakPeds=Math.max(trace.peakPeds,T.peds.length);trace.peakCars=Math.max(trace.peakCars,T.cars.length);
      const candidate=T.peds.find(p=>p.state==='service'&&p.persona==='mailCarrier'&&p.motion>.05);
      if(candidate){w=candidate;c=T.cars.find(q=>q.id===w.serviceTask.vehicle);if(c?.serviceDwell>0){trace.dwell=true;trace.walked=true;break;}}
    }
    if(!w||!trace.dwell)throw Error('No real carrier walk in loaded source pavement; '+JSON.stringify({slots:T.localCarDemand(C.player).slots.length,cars:T.cars.length,targets:T.populationTarget}));
    svcQA.worker={id:w.id,vehicle:c.id,trace};svcQA.freeze=true;
    const x=w.x+3.2,y=w.y+3.2;svcQA.view={x,y,altitude:R.walkGround(w.x,w.y)+1.65,yaw:Math.atan2(x-w.x,w.y-y),pitch:-.03,fov:65,hero:[R.me.x,R.me.y]};R.setView(svcQA.view);
    return {id:w.id,vehicle:c.id,at:[w.x,w.y],dwell:c.serviceDwell,phase:w.serviceTask.phase,...trace};}""")
  report['carrier']=worker;print('actual carrier',worker,flush=True)
  screenshot(p,'carrier')
  completion=p.evaluate("""()=>{const T=svcQA.t,C=svcQA.last,job=svcQA.worker,tr=job.trace;
    for(let i=0;i<400;i++){const prior=T.peds.find(p=>p.id===job.id);if(prior?.serviceTask?.phase==='back')tr.back=true;
      svcQA.old(.1,{...C,hour:12});const w=T.peds.find(p=>p.id===job.id),c=T.cars.find(c=>c.id===job.vehicle);
      tr.peakPeds=Math.max(tr.peakPeds,T.peds.length);tr.peakCars=Math.max(tr.peakCars,T.cars.length);
      if(tr.back&&!w&&prior?.serviceTask&&Math.hypot(prior.x-prior.serviceTask.start.x,prior.y-prior.serviceTask.start.y)<.2)tr.returned=true;
      if(tr.returned&&c?.serviceDwell<=0&&c.speed>1){tr.resumed=true;break;}
    }return tr;}""")
  report['carrierCompletion']=completion;assert all(completion[k] for k in ['dwell','walked','back','returned','resumed']),completion
  print('actual carrier return',completion,flush=True)
  mailboxes=p.evaluate("""()=>[...roc3d.chunks.values()].flatMap(c=>c.group?.userData?.surveyObjects||[]).filter(f=>f.k==='mailbox_home').map(({x,y,src})=>({x,y,src}))""")
  report['mailboxes']=len(mailboxes);assert mailboxes and all(q['src']=='estimated-driveway' for q in mailboxes)
  if mailboxes:
   p.evaluate("""q=>{const R=roc3d;svcQA.freeze=true;svcQA.view={x:q.x+2.2,y:q.y+2.2,altitude:R.walkGround(q.x,q.y)+1.5,yaw:Math.PI*3/4,pitch:-.12,fov:55,hero:[R.me.x,R.me.y]};R.setView(svcQA.view)}""",mailboxes[0]);screenshot(p,'mailbox')
  assert not report['errors'],report['errors']
  b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
