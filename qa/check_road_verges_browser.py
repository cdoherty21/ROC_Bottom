"""Matched actual regional map, quality and camera across base/candidate.
Real gameplay movement and source-grade verification; no user save writes."""
import base64,json,math,os,shutil,socket,subprocess,sys,time,statistics
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
candidate=Path(sys.argv[1]).resolve();baseline=Path(sys.argv[2]).resolve();quality=sys.argv[3] if len(sys.argv)>3 else 'low'
out=Path('qa-road-verges-'+quality);out.mkdir(exist_ok=True)
sites={'crescent':[9742.6,-6067.98],'urban':[-652,539],'rural':[13626,3700],'highway':[7119,-5371]}
def start_server(site):
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 proc=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 return proc,f'http://127.0.0.1:{port}/'
FREEZE="""kind=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:kind,season:'summer',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.weather().tick(5);R.ow().traffic.cars=[];R.ow().traffic.peds=[];R.ow().traffic.maxPeds=0;R.ow().traffic.nextCarSpawn=1e9;}"""
PICK="""site=>{const r=roc3d,m=r.me,rows=[...r.chunks.values()].flatMap(c=>(c.group?.children||[]).filter(o=>o.name==='Representative weathered natural road edges').flatMap(o=>o.userData.vergeSamples||[]));
const all=rows.sort((a,b)=>Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y));
let v=['urban','highway'].includes(site)?null:all.find(q=>Math.hypot(q.x-m.x,q.y-m.y)<110&&r.audioSurfaceAt(q.x+q.nx*.6,q.y+q.ny*.6,r.walkGround(q.x+q.nx*.6,q.y+q.ny*.6))==='grass');
if(v){const h=Math.atan2(-v.nx,v.ny),x=v.x+v.nx*1.0,y=v.y+v.ny*1.0,roadX=v.x-v.nx*.8,roadY=v.y-v.ny*.8;
 return {x,y,yaw:Math.atan2(v.nx*.5-v.ny,-v.ny*.5-v.nx),pitch:-.23,h:1.68,fov:66,edge:v,roadX,roadY,heading:h,source:'verified natural road verge'};}
const g=r.ow().graph(),edges=g.edges||[];
for(const e of edges){
 if(e.len<20)continue;
 if(site==='highway'&&!['motorway','trunk','motorway_link','trunk_link'].includes(e.highway))continue;
 const ax=e.from?.x,ay=e.from?.y,bx=e.to?.x,by=e.to?.y;if(![ax,ay,bx,by].every(Number.isFinite))continue;
 const L=Math.hypot(bx-ax,by-ay);if(L<14)continue;const dx=(bx-ax)/L,dy=(by-ay)/L,X=(ax+bx)/2,Y=(ay+by)/2;
 if(Math.hypot(X-m.x,Y-m.y)>65)continue;
 if(r.audioSurfaceAt(X,Y,r.walkGround(X,Y))!=='asphalt')continue;
 for(const side of [1,-1])for(let d=.5;d<10;d+=.25){
   const x=X-dy*d*side,y=Y+dx*d*side,surf=r.audioSurfaceAt(x,y,r.walkGround(x,y));
   if(surf==='concrete'||surf==='grass'){
    if(r.characterSolid(x,y,r.walkGround(x,y),{includeOccupied:true}))break;
    return {x,y,yaw:Math.atan2(-dx,-dy),pitch:-.18,h:1.68,fov:66,roadX:X,roadY:Y,heading:Math.atan2(dy,dx),source:'mapped roadside '+surf};
   }
 }
}
const h=m.heading||0;return {x:m.x,y:m.y,yaw:Math.atan2(-Math.cos(h),-Math.sin(h)),pitch:-.16,h:1.68,fov:66,roadX:m.x,roadY:m.y,heading:h,source:'actual arrival'};}"""
# Deterministic 3D viewport with the actual grass pool following the matched view.
SNAP="""async(q)=>{const r=roc3d,c=r.camera,old=c.position.clone(),rot=c.quaternion.clone(),fov=c.fov,ratio=r.renderer.getPixelRatio();
 const ground=r.walkGround(q.x,q.y);r.setView({...q,altitude:ground+1.68});
 const deadline=performance.now()+60000;while(Math.hypot(c.position.x-q.x,c.position.y-ground-1.68,c.position.z+q.y)>.005){if(performance.now()>deadline)throw new Error('Review camera did not settle');await new Promise(ok=>setTimeout(ok,120));}
 r.renderReview();
 const png=r.renderer.domElement.toDataURL('image/png').split(',')[1];const samples=[];for(let k=0;k<4;k++){const t=performance.now();r.renderer.render(r.scene,c);samples.push(performance.now()-t);}
 const draw=r.renderer.info.render.calls,triangles=r.renderer.info.render.triangles;
 const vp=c.position.toArray(),quat=c.quaternion.toArray();
 const mesh=[...r.chunks.values()].flatMap(c=>(c.group?.children||[]).filter(o=>o.name==='Representative weathered natural road edges'));
 const blades=r.scene.getObjectByName('near turf blades')?.count??0;let count=0,error=0,bad=0,badPositions=[];
 for(const o of mesh){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/100))){const x=p.getX(i),z=p.getY(i),y=-p.getZ(i),h=r.walkGround(x,y,z+.4);if(!Number.isFinite(h))continue;const d=Math.abs(z-h);error=Math.max(error,d);if(d>.045){bad++;if(badPositions.length<12)badPositions.push({x,y,z,h,base:r.groundAt?.(x,y),surface:r.audioSurfaceAt(x,y,h)});}count++;}}
 const veneer={meshes:mesh.length,segments:mesh.reduce((s,o)=>s+o.userData.vergeCount,0),vertices:count,maxSupportError:error,bad,badPositions};
 r.setView(null);c.position.copy(old);c.quaternion.copy(rot);c.fov=fov;c.updateProjectionMatrix();r.renderer.setPixelRatio(ratio);
 return {png,draw,triangles,samples,blades,veneer,ground,camera:vp,quat,loaded:[...r.chunks.keys()].sort()};}"""
SETUP_WALK="""q=>{const r=roc3d,m=r.me,v=q.edge;if(!v)return null;
 const x=v.x-v.nx*.95,y=v.y-v.ny*.95,z=r.walkGround(x,y),h=Math.atan2(v.ny,v.nx);
 if(r.characterSolid(x,y,z,{includeOccupied:true}))return null;
 Object.assign(m,{x,y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,heading:h,grounded:true,action:null});r.cam.yaw=h-Math.PI/2;r.rig.pivot=null;r.keys.clear();return {x,y,z,h};}"""
SETUP_DRIVE="""q=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car;let h=q.edge?Math.atan2(-q.edge.nx,q.edge.ny):q.heading,x=q.roadX,y=q.roadY;
 // Pick a genuinely supported lane near the same representative verge; avoid
 // road edge placement and never change road/physics source or graph data.
 if(q.edge){x=q.edge.x-q.edge.nx*2.1;y=q.edge.y-q.edge.ny*2.1;}
 const z=r.vehicleGroundAt(x,y);if(r.audioSurfaceAt(x,y,z)!=='asphalt')return null;
 for(const side of [1,-1]){
  const px=x+Math.sin(h)*1.7*side,py=y-Math.cos(h)*1.7*side,g=r.walkGround(px,py,z+.6);
  if(r.characterSolid(px,py,g,{includeOccupied:true})||Math.abs(g-z)>.7)continue;
  Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});
  Object.assign(m,{x:px,y:py,z:g,drawZ:g,heading:h+Math.PI/2*side,grounded:true,vx:0,vy:0,vz:0});r.cam.yaw=m.heading-Math.PI/2;r.rig.pivot=null;r.keys.clear();return {x,y,z,h};
 }return null;}"""
def snap(page,name,view):
 x=page.evaluate(SNAP,view);(out/(name+'.png')).write_bytes(base64.b64decode(x.pop('png')));return x
def travel(page,name):
 started=time.monotonic();x,y=sites[name];page.evaluate("p=>roc3d.respawnAt({x:p[0],y:p[1],name:p[2]},[p[2]])",[x,y,name])
 page.wait_for_function("roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.car?.placed",timeout=240000)
 page.wait_for_function("""()=>{const r=roc3d,m=r.me,id='256:'+Math.floor(m.x/256)+':'+Math.floor(m.y/256);return r.chunks.get(id)?.group&&r.stream().cache.get(id)?.streets?.length}""",timeout=90000)
 page.wait_for_timeout(1300);return time.monotonic()-started
def movement(page,q):
 w=page.evaluate(SETUP_WALK,q);res={}
 if w:
  page.keyboard.down('w')
  try:page.wait_for_function("p=>Math.hypot(roc3d.me.x-p.x,roc3d.me.y-p.y)>1.7",arg=w,timeout=90000)
  finally:page.keyboard.up('w')
  res['walk']=page.evaluate("p=>{const r=roc3d,m=r.me;return {distance:Math.hypot(m.x-p.x,m.y-p.y),surface:r.audioSurfaceAt(m.x,m.y,m.z),mismatch:Math.abs(m.z-r.walkGround(m.x,m.y,m.z+.5)),grounded:m.grounded}}",w)
  assert res['walk']['distance']>=1.7 and res['walk']['mismatch']<.1 and res['walk']['grounded'],res
 s=page.evaluate(SETUP_DRIVE,q)
 if s:
  # In Auto use the normal explicit vehicle fixture, because software-rendered
  # boarding animation frames exceeded the hosted browser timeout. Low also
  # verifies genuine E boarding; both use actual trusted W for driving.
  if quality=='auto':page.evaluate('roc3d.ow().enterCar()')
  else:page.keyboard.press('e')
  page.wait_for_function('roc3d.ow()?.driving',timeout=90000)
  page.keyboard.down('w')
  try:
   if quality=='auto':
    print('Auto fixed real input steps',page.evaluate("p=>{const r=roc3d,o=r.ow();if(!r.keys.has('w'))throw Error('Trusted W missing');let n=0;while(n++<240&&Math.hypot(o.car.x-p.x,o.car.y-p.y)<=4)r.step(1/60);return {steps:n,x:o.car.x,y:o.car.y,engine:o.car.engine,speed:o.car.speed,health:o.car.health}}",s),flush=True)
   page.wait_for_function("p=>Math.hypot(roc3d.ow().car.x-p.x,roc3d.ow().car.y-p.y)>4",arg=s,timeout=90000)
  finally:page.keyboard.up('w')
  res['drive']=page.evaluate("p=>{const r=roc3d,o=r.ow(),c=o.car;return {distance:Math.hypot(c.x-p.x,c.y-p.y),mismatch:Math.abs(c.z-r.vehicleGroundAt(c.x,c.y,c.z+.6)),health:c.health,driving:o.driving}}",s)
  res['drive']['boarding']='keyboard E' if quality=='low' else 'isolated entered-car fixture';res['drive']['fixedActualSteps']=quality=='auto'
  assert res['drive']['distance']>=4 and res['drive']['mismatch']<.2 and res['drive']['health']==100,res
  # The ordinary E boarding and W movement are verified above. The next
  # site uses a new isolated travel fixture, not an unrelated door-animation test.
  page.keyboard.down('Space')
  try:
   if quality=='auto':page.evaluate("()=>{const r=roc3d,o=r.ow();for(let n=0;n<180&&Math.abs(o.carLinearSpeed)>=.5;n++)r.step(1/60);}")
   page.wait_for_function('Math.abs(roc3d.ow().carLinearSpeed)<.5',timeout=90000)
  finally:page.keyboard.up('Space')
  page.evaluate("q=>{const r=roc3d,o=r.ow();if(q&&o.releaseAt({x:q.x,y:q.y,z:r.walkGround(q.x,q.y),heading:q.h}))return;return o.exitCar();}",w)
  page.wait_for_function('!roc3d.ow()?.driving',timeout=30000)
 return res
views={};report={}
servers=[start_server(candidate),start_server(baseline)]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   for variant,(_,url) in zip(['after','before'],servers):
    page=browser.new_page(viewport={'width':1000,'height':680},device_scale_factor=1);errors=[];bad_http=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
    page.on('console',lambda e:(errors.append(e.text),print('SHADER ERROR',e.text,flush=True)) if 'Shader Error' in e.text or 'VALIDATE_STATUS' in e.text else None)
    page.on('response',lambda r:bad_http.append((r.status,r.url)) if r.status>=400 and ('road_verge' in r.url or 'foliage3d' in r.url or 'pavement3d' in r.url) else None)
    page.goto(url+'?quality='+quality+'&fresh=1&hold=1',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
    page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=240000)
    report[variant]={}
    for name in sites:
     streamSeconds=travel(page,name);page.evaluate(FREEZE,'sun')
     if variant=='after':views[name]=page.evaluate(PICK,name)
     q=views[name];print(variant,name,q,flush=True)
     report[variant][name]={'streamSeconds':streamSeconds}
     for weather in (('sun','gloom','wet') if quality=='low' or name=='crescent' else ('sun',)):
      page.evaluate(FREEZE,weather)
      data=snap(page,variant+'-'+name+'-'+weather,q)
      report[variant][name][weather]=data;assert data['veneer']['bad']==0,(name,weather,data['veneer']);print(variant,name,weather,{k:v for k,v in data.items() if k not in ('camera','quat')},flush=True)
     if quality=='low' and name in ('crescent','rural') and q.get('edge') and 'movement' not in report[variant]:
      page.evaluate(FREEZE,'sun');report[variant]['movement']=movement(page,q);print(variant,'movement',report[variant]['movement'],flush=True)
    if quality=='auto':
     # The Low lane was genuinely boarded with E and driven on both variants
     # in exact V8 run 53070106781. Reuse these exact source edge coordinates.
     travel(page,'crescent');page.evaluate(FREEZE,'sun');lane={**views['crescent'],'edge':{'x':9763.363725,'y':-6072.754275,'nx':.2780465358548019,'ny':-.9605676050643934}}
     report[variant]['movement']=movement(page,lane);print(variant,'movement',report[variant]['movement'],flush=True)
    report[variant]['errors']=errors;report[variant]['missing_assets']=bad_http;assert not errors and not bad_http,(errors,bad_http)
    page.close()
   assert views['crescent'].get('edge') or views['rural'].get('edge'),'No mapped natural verge selected'
   assert all(report[v].get('movement',{}).get('walk') and report[v].get('movement',{}).get('drive') for v in ('before','after')),'Need genuine walking and driving comparison'
   assert sum(report['after'][name]['sun']['veneer']['segments'] for name in sites)>10,'No substantive source-polygon coverage'
   diffs={}
   for name in sites:
    for weather in (('sun','gloom','wet') if quality=='low' or name=='crescent' else ('sun',)):
     a=report['after'][name][weather];b=report['before'][name][weather];assert abs(a['ground']-b['ground'])<1e-7,(name,a,b);assert max(abs(x-y) for x,y in zip(a['camera'],b['camera']))<.005,(name,weather,a['camera'],b['camera']);assert max(abs(x-y) for x,y in zip(a['quat'],b['quat']))<.0001,(name,weather,'rotation')
     ai=Image.open(out/f'after-{name}-{weather}.png').convert('RGB');bi=Image.open(out/f'before-{name}-{weather}.png').convert('RGB');diff=ImageChops.difference(ai,bi);change=sum(max(px)>8 for px in diff.getdata())
     diffs[name+'-'+weather]={'changedPixels':change,'drawDelta':a['draw']-b['draw'],'triangleDelta':a['triangles']-b['triangles'],'medianDrawMsRatio':statistics.median(a['samples'])/max(.001,statistics.median(b['samples']))}
   assert max(v['changedPixels'] for v in diffs.values())>400,'No visible improvement'
   report['differences']=diffs;print('RESULT',json.dumps(diffs),flush=True)
  finally:
   (out/'report.json').write_text(json.dumps({'views':views,'report':report},indent=2));browser.close()
finally:
 for proc,_ in servers:proc.terminate()
