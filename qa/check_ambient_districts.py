"""Actual Low browser city-life descriptors for a public district. No injected
NPCs, no private locations. A real keyboard leg and rendered frame precede the
accelerated sample of the real Traffic instance with loaded-map callbacks.
Visibility is camera-frustum eligibility, not a pixel or laptop FPS claim."""
import base64,json,pathlib,sys,os,shutil,threading,http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True);district=sys.argv[3];mode=sys.argv[4] if len(sys.argv)>4 else 'baseline-initial'
cases={'downtown-day':(None,None,13),'downtown-evening':(None,None,19),'market-day':(605,1380.4,12),'park-avenue-day':(1354,-531,16)}
x,y,hour=cases[district]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
report={'district':district,'mode':mode,'hour':hour,'errors':[]}
def wait(p,s,t=180000):p.wait_for_function(s,timeout=t,polling=100)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1280,'height':800});p.on('pageerror',lambda e:(report['errors'].append(str(e)),print('PAGE ERROR',str(e),flush=True)))
  p.add_init_script("localStorage.setItem('roc.settings.v1',JSON.stringify({clock:'frozen',quality:'low',look:2,season:'fall',weather:'sun',time:'day'}))")
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit');wait(p,'window.roc3d?.renderer')
  p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  wait(p,'roc3d.me.ready&&roc3d.ow()?.traffic&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  if x is not None:
   p.evaluate("([x,y])=>roc3d.respawnAt({x,y,name:'Public district sidewalk QA'},[],null,{strict:false})",[x,y])
   wait(p,f'roc3d.me.ready&&!roc3d.travel()&&Math.hypot(roc3d.me.x-({x}),roc3d.me.y-({y}))<85',240000)
  wait(p,'roc3d.ow().traffic.localCarDemand(roc3d.me).slots.length>15&&[...roc3d.chunks.values()].filter(c=>c.group).length>=Math.min(7,roc3d.stream().target.size)',240000)
  report['stage']=p.evaluate("""hour=>{const r=roc3d,T=r.ow().traffic; r.clock().hour=hour;r.clock().running=false;
    const slots=T.localCarDemand(r.me).slots,near=[...slots].sort((a,b)=>Math.hypot(a.p.x-r.me.x,a.p.y-r.me.y)-Math.hypot(b.p.x-r.me.x,b.p.y-r.me.y))[0];const a=near?.p.heading??0;
    r.cam.yaw=-Math.atan2(Math.cos(a),Math.sin(a));r.cam.pitch=0;r.rig.touched(performance.now());return {x:r.me.x,y:r.me.y,yaw:r.cam.yaw,slots:slots.length,sites:T.serviceSites.length,venues:T.venueSites.length,quality:r.quality,z:r.me.z,heading:r.me.heading};}""",hour)
  p.evaluate("""()=>{const r=roc3d,t=r.ow().traffic,old=t.update.bind(t),st={n:0,ms:[],near:0,visible:0,nearCars:0,visibleCars:0,moving:0,walking:0,jogging:0,talk:0,phone:0,visit:0,worker:0,serviceCars:0,off:0,blocked:0,samples:0,visibleSpawns:0,entries:0,peakPeds:0,peakCars:0,visitors:new Set(),pairs:new Set(),services:new Set(),unique:new Set(),uniqueCars:new Set(),target:[]};window.lifeAudit={st,t,old,C:null,collect:false,live:0};
    t.update=(dt,c)=>{lifeAudit.C=c;if(lifeAudit.collect)lifeAudit.live++;old(dt,c);};
    lifeAudit.sample=(dt,c)=>{const before=new Set(t.peds.map(p=>p.id)),start=performance.now();old(dt,c);st.ms.push(performance.now()-start);st.n++;
      st.peakPeds=Math.max(st.peakPeds,t.peds.length);st.peakCars=Math.max(st.peakCars,t.cars.length);
      for(const v of t.cars){st.uniqueCars.add(v.id);const d=Math.hypot(v.x-c.player.x,v.y-c.player.y);if(d<75){st.nearCars++;if(!c.hidden(v.x,v.y)){st.visibleCars++;if(v.speed>.45)st.moving++;if(v.service){st.serviceCars++;st.services.add(v.service);}}}}
      for(const p of t.peds){const d=Math.hypot(p.x-c.player.x,p.y-c.player.y),visible=!c.hidden(p.x,p.y);st.unique.add(p.id);
        if(!before.has(p.id)){st.entries++;if(visible&&!p.fromBus&&p.state!=='board'&&p.state!=='service')st.visibleSpawns++;}
        if(d<45)st.near++;if(visible)st.visible++;
        if(visible&&p.state==='walk'&&!p.act){st.walking++;if(p.persona==='jogger')st.jogging++;}
        if(visible&&p.act==='talk'){st.talk++;st.pairs.add([p.id,p.with].sort().join(':'));}
        if(visible&&p.act==='phone')st.phone++;
        if(visible&&p.visit){st.visit++;st.visitors.add(p.id+':'+p.visit.shop);}
        if(visible&&p.state==='service')st.worker++;
        if(p.state==='walk'&&!p.cross&&!p.visit){st.samples++;if(c.sidewalk(p.x,p.y)===false)st.off++;if(c.blocked(p.x,p.y))st.blocked++;}
      }if(st.n%120===0)st.target.push(t.populationTarget);};
    }""");wait(p,'!!lifeAudit.C')
  p.keyboard.down('w');p.wait_for_timeout(1300);p.keyboard.up('w')
  report['walk']=p.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z})')
  # Same verified public pose and deterministic initial transient traffic
  # state for before/after. No NPC placements are injected in either run.
  p.evaluate("""stage=>{const r=roc3d,q=lifeAudit,t=q.t;
    const z=r.walkGround(stage.x,stage.y);if(!Number.isFinite(z)||r.characterSolid(stage.x,stage.y,z))throw Error('Original public stage no longer clear');
    Object.assign(r.me,{x:stage.x,y:stage.y,z,heading:stage.heading,vx:0,vy:0,vz:0,speed:0,grounded:true});
    r.cam.yaw=stage.yaw;r.cam.pitch=0;r.rig.touched(performance.now());
    t.cars=[];t.peds=[];t.nextId=1;t.t=0;t.nextCarSpawn=0;t.nextRetire=0;t.pedRetireT=0;t.nextShopArrival=0;t.shopRotation=0;t.arrivalInterval=-1;t.arrivalPhase=0;t.gregNext=0;t.gregDone?.clear();t.routineCache=null;t.localLife=null;
    Object.assign(t.ambientStops,{next:0,arrivals:0,completed:0,cancelled:0,rotation:0});
    let a=7,c=(a*48271)%2147483647||1;t.rand=()=>((a=a*16807%2147483647)/2147483647);t.carRand=()=>((c=c*16807%2147483647)/2147483647);
  }""",report['stage'])
  p.wait_for_timeout(350)
  p.evaluate("""async hour=>{const q=lifeAudit;q.collect=true;for(let i=0;i<2400;i++){q.sample(.1,{...q.C,hour,season:'fall',weather:'sun'});if(i%240===239)await new Promise(r=>setTimeout(r,0));}}""",hour)
  p.wait_for_timeout(900)
  report['result']=p.evaluate("""()=>{const {st,t}=lifeAudit,r=roc3d,n=st.n,ms=st.ms.sort((a,b)=>a-b);return {samples:n,meanMs:ms.reduce((a,b)=>a+b,0)/n,p95Ms:ms[Math.floor(n*.95)],near45:st.near/n,visible:st.visible/n,nearCars:st.nearCars/n,visibleCars:st.visibleCars/n,visibleMovingCars:st.moving/n,visibleWalk:st.walking/n,visibleJog:st.jogging/n,visibleTalk:st.talk/n,visiblePhone:st.phone/n,visibleVisit:st.visit/n,visibleWorker:st.worker/n,visibleServiceCars:st.serviceCars/n,uniquePedestrians:st.unique.size,uniqueCars:st.uniqueCars.size,observedServiceRoles:[...st.services],uniqueVisiblePairs:st.pairs.size,uniqueVisibleVisits:st.visitors.size,visitArrivals:t.ambientStops.arrivals,visitCompletions:t.ambientStops.completed,offPavement:st.off/Math.max(1,st.samples),blocked:st.blocked/Math.max(1,st.samples),visibleSpawns:st.visibleSpawns,entries:st.entries,peakPeds:st.peakPeds,peakCars:st.peakCars,target:t.populationTarget,targets:st.target,bikes:r.ow().cyclists.actors.length,dog:!!r.scene.getObjectByName('ambient-park-dog')?.visible};}""")
  raw=p.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw(r.scene,r.camera);return r.renderer.domElement.toDataURL("image/png").split(",")[1]}');(out/'district.png').write_bytes(base64.b64decode(raw))
  report['render']=p.evaluate('()=>({calls:roc3d.renderer.info.render.calls,triangles:roc3d.renderer.info.render.triangles})')
  assert report['result']['samples']==2400 and not report['errors'],report
  print(json.dumps(report),flush=True);b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
