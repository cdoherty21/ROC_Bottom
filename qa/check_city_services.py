"""Real Low browser, streamed source-derived neighbourhood; fixture positioning and clock
only. Existing Traffic.update handles arrivals, motion and caps. No forced actors."""
import json, pathlib, sys, os, shutil, threading, http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
report={'errors':[],'scenes':[]}
def wait(page,expr,timeout=120000):page.wait_for_function(expr,timeout=timeout,polling=100)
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
  p.evaluate("""()=>{const t=roc3d.ow().traffic,old=t.update.bind(t);window.svcQA={t,old,last:null};t.update=(dt,c)=>{svcQA.last=c;old(dt,c);};}""")
  wait(p,'svcQA.last&&Math.hypot(svcQA.last.player.x-roc3d.me.x,svcQA.last.player.y-roc3d.me.y)<1')
  for role,hour in [('school',8),('mail',12)]:
   result=p.evaluate("""({role,hour})=>{const R=roc3d,T=svcQA.t,C=svcQA.last;R.clock().hour=hour;R.clock().running=false;
     // Test reset disposes the ordinary transient traffic population; new actors
     // enter through the production spawn picker with unchanged map guards.
     T.cars=[];T.peds=[];T.nextCarSpawn=0;T.nextRetire=0;
     let found=null,counts={peakCars:0,peakPeds:0};
     for(let i=0;i<3200;i++){svcQA.old(.1,{...C,hour});counts.peakCars=Math.max(counts.peakCars,T.cars.length);counts.peakPeds=Math.max(counts.peakPeds,T.peds.length);found=T.cars.find(c=>c.service===role);if(found)break;}
     if(!found)throw Error('No source-eligible service arrival: '+role+' '+JSON.stringify({player:C.player,target:T.populationTarget,carSlots:T.localCarDemand(C.player).slots.length,sites:T.serviceSites.length,carCount:T.cars.length,eligible:T.localCarDemand(C.player).slots.filter(s=>s.e.highway==='residential'&&s.e.len>40).length}));
     R.setView({x:found.x-8*Math.cos(found.heading)-5*Math.sin(found.heading),y:found.y-8*Math.sin(found.heading)+5*Math.cos(found.heading),altitude:R.vehicleGroundAt(found.x,found.y)+2.6,yaw:Math.atan2(-Math.cos(found.heading),Math.sin(found.heading)),pitch:.04,fov:67});
     return {...counts,role,hour,sites:T.serviceSites.length,car:{id:found.id,x:found.x,y:found.y,kind:found.kind,heading:found.heading},target:T.populationTarget};}""",{'role':role,'hour':hour})
   report['scenes'].append(result);print(result,flush=True)
   p.wait_for_timeout(300);p.evaluate('()=>roc3d.renderer.__qaDraw(roc3d.scene,roc3d.camera)');p.screenshot(path=out/(role+'.png'))
  mailboxes=p.evaluate("""()=>[...roc3d.chunks.values()].flatMap(c=>c.group?.userData?.surveyObjects||[]).filter(f=>f.k==='mailbox_home').map(({x,y,src})=>({x,y,src}))""")
  report['mailboxes']=len(mailboxes);assert all(q['src']=='estimated-driveway' for q in mailboxes)
  if mailboxes:
   p.evaluate("""q=>{const R=roc3d;R.setView({x:q.x+3,y:q.y+3,altitude:R.walkGround(q.x,q.y)+1.55,yaw:Math.PI/4,pitch:.04,fov:58});R.renderer.__qaDraw(R.scene,R.camera)}""",mailboxes[0]);p.screenshot(path=out/'mailbox.png')
  assert not report['errors'],report['errors']
  b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
