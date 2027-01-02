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
    let arrival=false,dwell=false,complete=false,peak=0;
    for(let i=0;i<1800;i++){calls.tick(.05,t.cars,at,false);t.update(.05,{...ctx,emergencyRequest:calls.pending,onEmergencySpawn:(unit,p)=>calls.start(unit,p)});
     arrival||=!!calls.active;dwell||=calls.active?.state==='on scene';peak=Math.max(peak,t.cars.length);
     if(arrival&&dwell&&!calls.active){complete=true;break;}}
    reports.push({role,arrival,dwell,complete,peak});
   }return reports;
  }""",v)
  print(json.dumps({'phone':state,'dispatch':result,'errors':errs}),flush=True)
  assert all(x['arrival'] and x['dwell'] and x['complete'] and x['peak']<=3 for x in result),result
  assert not errs,errs
 finally:
  b.close();server.shutdown()
