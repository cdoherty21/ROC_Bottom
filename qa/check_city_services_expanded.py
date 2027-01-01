"""Actual in-engine fleet asset review and a source-derived worker side invitation.
QA positions player on clear mapped footway for tests; production Traffic generates
the role/worker, ordinary E and ROC phone accept progress the actual optional job."""
import base64,json,pathlib,sys,os,shutil,threading,http.server
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=str(site),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
report={'errors':[]};fixture=os.environ.get('ROC_QA_POST_ACT1');seed=json.loads(pathlib.Path(fixture).read_text())['save'] if fixture else None
def wait(p,s,timeout=120000):p.wait_for_function(s,timeout=timeout,polling=100)
def save_raw(p,name,expr):
 raw=p.evaluate(expr);data=base64.b64decode(raw);assert len(data)>10000;(out/(name+'.png')).write_bytes(data)
def boot(p):
 p.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit')
 wait(p,'window.roc3d?.renderer',180000);p.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
 p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click()
 wait(p,'roc3d.me.ready&&roc3d.ow()?.sideMissions?.core&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
def land_step(p):
 p.evaluate("""()=>{const r=roc3d,s=r.ow().sideMissions.core.step;if(!s)throw Error('Missing objective');
  for(let radius=0;radius<=2.5;radius+=.35)for(let j=0;j<16;j++){const x=s.at[0]+Math.cos(j*Math.PI/8)*radius,y=s.at[1]+Math.sin(j*Math.PI/8)*radius,z=r.walkGround(x,y);
   if(r.ow().nav.walkable(x,y)&&Number.isFinite(z)&&!r.characterSolid(x,y,z)){Object.assign(r.me,{x,y,z,vx:0,vy:0,vz:0,speed:0,heading:Math.atan2(s.at[1]-y,s.at[0]-x),grounded:true});return}}
  throw Error('No safe source objective approach');}""")
 p.wait_for_timeout(350)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  p=b.new_page(viewport={'width':1280,'height':800});p.on('pageerror',lambda e:(report['errors'].append(str(e)),print('PAGE ERROR',str(e),flush=True)))
  if seed:
   p.add_init_script("const seed="+json.dumps(seed)+";for(const [key,v] of Object.entries(seed))if(localStorage.getItem(key)===null)localStorage.setItem(key,v)")
  boot(p);print('actual expanded game booted',flush=True)
  if seed:
   report['postAct1']=p.evaluate("()=>({story:JSON.parse(localStorage.getItem('roc.story.act1.v1')),wallet:JSON.parse(localStorage.getItem('roc.wallet.v1'))})")
   assert report['postAct1']['story']['index']==5 and report['postAct1']['story']['active'] is False
   assert report['postAct1']['wallet']['cash']==1380
   print('verified completed Act I synthetic fixture and saved rewards',flush=True)
  # In-engine asset showcase, the exact production geometry builder and same
  # WebGL renderer. Not a claim of a real-world depot or scheduled role route.
  report['assetReview']=p.evaluate("""async()=>{const V=await import('./vehicles.js'),G=await import('./gameplay.js'),T=await import('./vendor/three.module.min.js');
    const scene=new T.Scene();scene.background=new T.Color(0xb1b5b8);scene.add(new T.HemisphereLight(0xfaf3e5,0x6e727b,2.5));
    const sun=new T.DirectionalLight(0xffffff,3);sun.position.set(8,12,5);scene.add(sun);
    const ground=new T.Mesh(new T.PlaneGeometry(100,80),new T.MeshStandardMaterial({color:0x666b70,roughness:1}));ground.rotation.x=-Math.PI/2;scene.add(ground);
    const items=[];const models=[];let i=0;for(const [role,conf] of Object.entries(G.CITY_SERVICE)){const m=V.serviceVehicleModel(role,conf.kind,0);m.position.set((i%5-2)*13,0,(Math.floor(i/5)-1)*15);m.rotation.y=Math.PI/6;scene.add(m);models.push(m);items.push({role,kind:conf.kind,draws:m.children.length,dim:m.userData.dims});i++;}
    const camera=new T.OrthographicCamera(-38,38,24,-24,.1,200);camera.position.set(38,51,62);camera.lookAt(0,0,0);window.fleetReview={scene,camera,models,T};return items;}""")
  assert len(report['assetReview'])==15;print('all 15 original fleet assets generated',flush=True)
  save_raw(p,'fleet-review',"""()=>{const r=roc3d;r.renderer.__qaDraw(fleetReview.scene,fleetReview.camera);return r.renderer.domElement.toDataURL('image/png').split(',')[1]}""")
  for i,asset in enumerate(report['assetReview']):
   raw=p.evaluate("""i=>{const q=fleetReview,{T,scene,models}=q,r=roc3d;models.forEach((m,j)=>m.visible=i===j);const m=models[i],L=m.userData.dims.len,k=L*.72;
     const cam=new T.OrthographicCamera(-k,k,k*.65,-k*.65,.1,100);cam.position.copy(m.position).add(new T.Vector3(L*.75,L*.48,L*.85));cam.lookAt(m.position.clone().add(new T.Vector3(0,1.2,0)));r.renderer.__qaDraw(scene,cam);return r.renderer.domElement.toDataURL('image/png').split(',')[1]}""",i)
   (out/(asset['role']+'.png')).write_bytes(base64.b64decode(raw))
  print('close actual engine views for all 15 fleet roles',flush=True)
  p.evaluate("""()=>roc3d.respawnAt({x:605,y:1380.4,name:'Public Market QA'},[],null,{strict:false})""")
  wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"&&Math.hypot(roc3d.me.x-605,roc3d.me.y-1380.4)<100',240000)
  wait(p,'roc3d.ow().traffic.localCarDemand(roc3d.me).slots.length>20',240000);print('streamed source residential neighbourhood',flush=True)
  p.evaluate("""()=>{const R=roc3d,t=R.ow().traffic,old=t.update.bind(t);window.qa={t,old,last:null,freeze:false};t.update=(dt,c)=>{qa.last=c;if(!qa.freeze)old(dt,c);};}""");wait(p,'!!qa.last')
  report['arrival']=p.evaluate("""()=>{const R=roc3d,T=qa.t,C=qa.last;R.clock().hour=12;R.clock().running=false;
    T.cars=[];T.peds=[];T.nextCarSpawn=0;T.nextRetire=0;const seen=new Set();let worker=null;
    for(let i=0;i<7000;i++){qa.old(.1,{...C,hour:12,season:'summer',weather:'sun'});for(const c of T.cars)if(c.service)seen.add(c.service);
      worker=T.peds.find(p=>p.state==='service'&&['mail','parcel','supply'].includes(p.serviceRole)&&Math.hypot(p.x-605,p.y-1380.4)<1600&&Math.hypot(p.x-605,p.y-1380.4)>8);if(worker)break;}
    if(!worker)throw Error('No real eligible worker arrival: '+JSON.stringify({seen:[...seen],sites:T.serviceSites.length,slots:T.localCarDemand(C.player).slots.length,target:T.populationTarget}));
    qa.freeze=true;
    for(let j=0;j<16;j++){const x=worker.x+1.5*Math.cos(j*Math.PI/8),y=worker.y+1.5*Math.sin(j*Math.PI/8),z=R.walkGround(x,y);
      if(R.ow().nav.walkable(x,y)&&Number.isFinite(z)&&!R.characterSolid(x,y,z)){Object.assign(R.me,{x,y,z,vx:0,vy:0,vz:0,speed:0,heading:Math.atan2(worker.y-y,worker.x-x),grounded:true});return {role:worker.serviceRole,x:worker.x,y:worker.y,seen:[...seen]};}}
    throw Error('Worker interaction has no safe approach');}""")
  print('real role worker',report['arrival'],flush=True);p.wait_for_timeout(500);p.keyboard.press('e')
  wait(p,"roc3d.ow().sideMissions.core.status('SM19')==='discovered'",30000)
  p.get_by_role('button',name='Accept',exact=True).click();wait(p,"roc3d.ow().sideMissions.core.state.active==='SM19'")
  p.evaluate('()=>{roc3d.renderer.render=roc3d.renderer.__qaDraw;}');p.wait_for_timeout(700);p.screenshot(path=out/'worker-invitation.png');p.evaluate('()=>{roc3d.renderer.render=()=>{};}')
  if p.evaluate('roc3d.ow().story.phoneOpen'):p.keyboard.press('k')
  p.evaluate('()=>{qa.freeze=false;}')
  # Move the QA player to the public task district, not via a bypass in the
  # game: the actual active task remains protected from player fast travel.
  p.evaluate("""()=>roc3d.respawnAt({x:605,y:1380.4,name:'Public Market task QA'},[],null,{strict:false})""")
  wait(p,'roc3d.me.ready&&!roc3d.travel()&&document.getElementById("travel-fade").style.pointerEvents==="none"&&Math.hypot(roc3d.me.x-605,roc3d.me.y-1380.4)<100',240000)
  print('actual role invitation accepted',flush=True)
  before=p.evaluate('()=>({wallet:roc3d.ow().police.money,story:localStorage.getItem("roc.story.act1.v1")})')
  for i in range(4):
   land_step(p);p.keyboard.press('e')
   if i<3:wait(p,f'roc3d.ow().sideMissions.core.progress==={i+1}',30000)
   else:wait(p,"roc3d.ow().sideMissions.core.status('SM19')==='completed'",30000)
   print('actual optional objective',i+1,flush=True)
   if i==0:
    p.evaluate('()=>roc3d.writeSave()');boot(p)
    assert p.evaluate("roc3d.ow().sideMissions.core.progress===1&&roc3d.ow().sideMissions.core.carried()==='crate'")
  report['completed']=p.evaluate("""()=>({record:roc3d.ow().sideMissions.core.state.records.SM19,
    story:localStorage.getItem('roc.story.act1.v1'),wallet:localStorage.getItem('roc.wallet.v1')})""")
  assert report['completed']['record']['status']=='completed' and report['completed']['record']['claimed']
  assert report['completed']['story']==before['story'];assert 'side:SM19' in report['completed']['wallet']
  if seed:
   wallet=json.loads(report['completed']['wallet']);assert wallet['cash']==1415 and wallet['rewards']==['story:act1:1','story:act1:2','story:act1:3','story:act1:4','side:SM19'];assert json.loads(report['completed']['story'])['index']==5
  p.evaluate('()=>roc3d.writeSave()');boot(p);assert p.evaluate("roc3d.ow().sideMissions.core.status('SM19')==='completed'&&!roc3d.ow().sideMissions.core.claim('SM19')")
  assert not report['errors'],report['errors'];b.close();print(json.dumps(report),flush=True)
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
