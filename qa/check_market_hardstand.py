"""Actual Low-mode matched Market walk and shared traffic routines; no NPC injection."""
import base64,json,pathlib,sys,os,shutil,threading,http.server,math
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True);mode=sys.argv[3]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
report={'mode':mode,'errors':[]}
def wait(p,s,t=180000):p.wait_for_function(s,timeout=t,polling=100)
def shot(p,name):
 raw=p.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw(r.scene,r.camera);return r.renderer.domElement.toDataURL("image/png").split(",")[1]}')
 (out/(name+'.png')).write_bytes(base64.b64decode(raw))
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1280,'height':800});p.on('pageerror',lambda e:report['errors'].append(str(e)))
  p.add_init_script("localStorage.setItem('roc.settings.v1',JSON.stringify({clock:'frozen',quality:'low',look:2,season:'fall',weather:'sun',time:'day'}))")
  p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit');wait(p,'window.roc3d?.renderer')
  p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
  wait(p,'roc3d.me.ready&&roc3d.ow()?.traffic&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  p.evaluate("()=>roc3d.respawnAt({x:605.039,y:1379.076,name:'Public Market QA'},[],null,{strict:false})")
  wait(p,'roc3d.me.ready&&!roc3d.travel()&&Math.hypot(roc3d.me.x-605,roc3d.me.y-1379)<50&&roc3d.chunks.get("256:2:5")?.group&&roc3d.chunks.get("256:2:4")?.group',240000)
  # Exact same source mapped sidewalk pose for both cases; only initial QA position is set.
  report['source']=p.evaluate("""()=>{const r=roc3d;
  const result=[['256:2:4','256:2:5'].map(id=>{const c=r.stream().cache.get(id),b=r.chunks.get(id);return {id,rows:c.streets.filter(s=>s.marketSurface).length,baseRoads:c.streets.filter(s=>s.kind==='road').length,baseParking:c.streets.filter(s=>s.kind==='parking').length,baseWalks:c.streets.filter(s=>s.kind==='sidewalk').length,plazaTriangles:b.supportLayers.filter(s=>s.kind==='plaza').reduce((n,s)=>n+s.mesh.geometry.attributes.position.count/3,0)};})];
  const probes=[[605.039,1379.076],[608,1383],[615,1387],[622,1389],[571,1363],[578,1346],[691,1386],[677,1330],[604,1389],[605,1374]].map(([x,y])=>{const z=r.walkGround(x,y);return {x,y,z,ground:r.groundAt(x,y),solid:r.characterSolid(x,y,z),surface:r.audioSurfaceAt(x,y,z)};});
  return {tiles:result[0],probes};}""")
  print('SOURCE',json.dumps(report['source']),flush=True)
  if mode=='after': assert sum(t['rows'] for t in report['source']['tiles'])==11,report
  else: assert sum(t['rows'] for t in report['source']['tiles'])==0,report
  report['start']=p.evaluate("""()=>{const r=roc3d,x=605.039,y=1379.076,z=r.walkGround(x,y);
  if(r.characterSolid(x,y,z))throw Error('mapped sidewalk pose blocked');
  Object.assign(r.me,{x,y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true});r.clock().hour=10;r.clock().running=false;
  const yaw=-Math.atan2(615-x,1387-y);r.cam.yaw=yaw;r.cam.pitch=0;r.rig.touched(performance.now());return{x,y,z,yaw};}""")
  p.wait_for_timeout(450);shot(p,'approach')
  p.keyboard.down('w');samples=[]
  for i in range(12):
   p.wait_for_timeout(600)
   samples.append(p.evaluate('()=>{const r=roc3d,m=r.me;return {x:m.x,y:m.y,z:m.z,ground:r.walkGround(m.x,m.y),solid:r.characterSolid(m.x,m.y,m.z),surface:r.audioSurfaceAt(m.x,m.y,m.z)}}'))
  p.keyboard.up('w');p.wait_for_timeout(350);report['walk']=samples;shot(p,'walk-end')
  print('WALK',json.dumps(samples),flush=True)
  assert math.hypot(samples[-1]['x']-report['start']['x'],samples[-1]['y']-report['start']['y'])>5
  if mode=='after':
   assert samples[-1]['x']>609 and max(abs(s['z']-s['ground']) for s in samples)<.35,report
   assert report['source']['probes'][3]['solid'] is False,report
  # Actual existing traffic/visit machinery with real loaded regional surface callbacks.
  # Seed transient actor state identically, then sample normal updates (no injected pedestrians).
  p.evaluate("""()=>{const r=roc3d,t=r.ow().traffic,old=t.update.bind(t),q=window.marketQA={old,t,C:null,active:false};t.update=(dt,c)=>{q.C=c;old(dt,c);}}""");wait(p,'marketQA.C')
  p.evaluate("""a=>{const r=roc3d,t=marketQA.t;
  Object.assign(r.me,{x:a.x,y:a.y,z:a.z,drawZ:a.z,vx:0,vy:0,vz:0,speed:0,grounded:true});r.cam.yaw=a.yaw;r.rig.touched(performance.now());
  t.peds=[];t.cars=[];t.nextId=1;t.t=0;t.nextCarSpawn=0;t.nextRetire=0;t.pedRetireT=0;t.nextShopArrival=0;t.shopRotation=0;t.routineCache=null;t.localLife=null;t.arrivalInterval=-1;t.arrivalPhase=0;
  Object.assign(t.ambientStops,{next:0,arrivals:0,completed:0,cancelled:0,rotation:0});
  let i=7,j=53;t.rand=()=>((i=i*16807%2147483647)/2147483647);t.carRand=()=>((j=j*16807%2147483647)/2147483647); }""",report['start'])
  p.wait_for_timeout(250)
  report['traffic']=p.evaluate("""async()=>{const {t,old}=marketQA,s={peak:0,visible:0,marketVisits:0,marketSeen:0,off:0,blocked:0,spawns:0,visited:new Set(),routeSamples:0,near:0};
  for(let i=0;i<4800;i++){const c={...marketQA.C,hour:10,time:'day',season:'fall',weather:'sun'},before=new Set(t.peds.map(a=>a.id));old(.1,c);s.peak=Math.max(s.peak,t.peds.length);
   for(const a of t.peds){const seen=!c.hidden(a.x,a.y);if(seen)s.visible++;if(Math.hypot(a.x-c.player.x,a.y-c.player.y)<32)s.near++;
    if(!before.has(a.id)&&seen&&!a.fromBus&&a.state!=='board'&&a.state!=='service')s.spawns++;
    if(a.visit?.shop?.startsWith('market-routine:')){s.marketVisits++;s.visited.add(a.id+':'+a.visit.shop);if(seen)s.marketSeen++;s.routeSamples++;if(c.sidewalk(a.x,a.y)!==true)s.off++;if(c.blocked(a.x,a.y))s.blocked++;}
   }if(i%240===239)await new Promise(r=>setTimeout(r,0));
  }return {...s,visited:[...s.visited],visible:s.visible/4800,near:s.near/4800,arrivals:t.ambientStops.arrivals,completed:t.ambientStops.completed,cap:t.maxPeds,configured:t.populationTarget?.peds,sites:t.routineCache?.sites?.map(a=>a.id)};}""")
  print('TRAFFIC',json.dumps(report['traffic']),flush=True)
  shot(p,'market-live');assert not report['errors'],report
  assert report['traffic']['spawns']==0
  if mode=='after':assert report['traffic']['marketSeen']>0 and report['traffic']['off']==0 and report['traffic']['blocked']==0,report
  b.close()
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
