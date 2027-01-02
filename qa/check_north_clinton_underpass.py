"""Actual published map, candidate runtime. Drive and walk the public mapped
underpass with the real game movement and ground collision. No movement/physics
overrides; fixtures only stage the player/car at the public approach."""
import base64,http.server,json,math,pathlib,shutil,threading
from functools import partial
from playwright.sync_api import sync_playwright
out=pathlib.Path('qa-north-clinton');out.mkdir(exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(pathlib.Path('work/main-fixture').resolve())))
threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
report={};errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':960,'height':576},device_scale_factor=1)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
 try:
  p.goto(url+'?quality=low&hold=1&fresh=1',wait_until='commit',timeout=120000)
  p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.evaluate("document.querySelector('#gs-free-roam').click()")
  p.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  p.evaluate("()=>roc3d.respawnAt({x:-1008.08,y:1169.461,name:'North Clinton approach'},[])")
  p.wait_for_function("()=>{const R=roc3d,S=R.stream();return R.me.ready&&!R.travel()&&R.ow()?.car?.placed&&S.target.size>=9&&[...S.target].every(t=>S.cache.has(t)&&R.chunks.get(t)?.group)&&S.pending.size===0&&[...R.chunks.values()].some(c=>c.group?.userData?.northClintonUnderpass?.roofTriangles>0)}",timeout=240000)
  p.evaluate("""()=>{const R=roc3d,O=R.ow();R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});O.traffic.cars=[];O.traffic.peds=[];O.traffic.nextCarSpawn=1e9;O.traffic.maxPeds=0;}""")
  sample=p.evaluate("""async()=>{const R=roc3d,ver=(await fetch('release.json').then(r=>r.json())).version,THREE=await import('./vendor/three.module.min.js?v='+ver),U=await import('./underpass_core.js?v='+ver);
   const a=[-1008.080,1169.461],b=[-1029.289,1243.804],soffits=[...R.chunks.values()].map(c=>c.group?.getObjectByName('North Clinton underpass soffit')).filter(Boolean),meshes=[...R.chunks.values()].flatMap(c=>(c.supportLayers||[]).filter(s=>['terrain','road','sidewalk'].includes(s.kind)).map(s=>s.mesh)),samples=[];
   for(let i=1;i<20;i++){const t=i/20,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,g=R.vehicleGroundAt(x,y,3.3),top=R.groundAt(x,y),ray=new THREE.Raycaster(new THREE.Vector3(x,g+1,-y),new THREE.Vector3(0,-1,0),0,2),hit=ray.intersectObjects(meshes).find(h=>Math.abs(h.point.y-g)<.05);
    const hasRoof=U.underpassRoofTop(x,y,top)!==null,up=new THREE.Raycaster(new THREE.Vector3(x,g+1,-y),new THREE.Vector3(0,1,0),0,5),soffit=up.intersectObjects(soffits).find(h=>Math.abs(h.point.y-U.underpassUnderside(x,y))<.03);samples.push({g,top,groundHit:hit?.point.y??null,clear:!R.characterSolid(x,y,g,{includeOccupied:false}),roof:U.underpassRoof(top,x,y),upper:R.walkGround(x,y,Math.max(top,U.underpassRoofTop(x,y,top)??top)+.1),hasRoof,soffitHit:soffit?.point.y??null});}
   const C=R.camera,shots={};for(const [name,x,y,lx,ly] of [['approach',-1001,1156,-1017,1192],['inside',-1015.7,1196,-1024.2,1224],['north',-1030,1244,-1018,1195]]){
    const z=R.vehicleGroundAt(x,y,3.1)+1.65;C.position.set(x,z,-y);C.lookAt(lx,R.vehicleGroundAt(lx,ly,3.1)+1.65,-ly);C.fov=65;C.updateProjectionMatrix();C.updateMatrixWorld(true);R.renderReview();shots[name]=R.renderer.domElement.toDataURL('image/png').split(',')[1];}
   return {samples,shots,geometry:[...R.chunks.values()].map(c=>c.group?.userData?.northClintonUnderpass).filter(Boolean)};
  }""")
  for n,v in sample.pop('shots').items():(out/(n+'.png')).write_bytes(base64.b64decode(v))
  report['support']=sample
  assert len(sample['samples'])==19 and all(s['groundHit'] is not None and s['clear'] and abs(s['groundHit']-s['g'])<.03 for s in sample['samples']),sample
  assert sum(s['roof'] and abs(s['upper']-s['top'])<.05 for s in sample['samples'])>=8,sample
  assert sum(s['hasRoof'] for s in sample['samples'])>=10 and all(s['soffitHit'] is not None for s in sample['samples'] if s['hasRoof']),sample
  print('Underpass visual and physical support:',sample,flush=True)
  fixture=p.evaluate("""()=>{const R=roc3d,O=R.ow(),m=R.me,c=O.car,a=[-1008.08,1169.461],b=[-1029.289,1243.804],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,h=Math.atan2(dy,dx),x=a[0]-dx*3,y=a[1]-dy*3,z=R.vehicleGroundAt(x,y,3.2),px=x-dy*1.9,py=y+dx*1.9,g=R.walkGround(px,py,z+.6);
   if(Math.abs(g-z)>.5||R.characterSolid(px,py,g))throw Error('unsafe staged entry fixture');
   Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});Object.assign(m,{x:px,y:py,z:g,drawZ:g,heading:h-Math.PI/2,grounded:true,vx:0,vy:0,vz:0,speed:0});R.cam.yaw=m.heading-Math.PI/2;R.rig.pivot=null;R.keys.clear();return {x,y,z,dx,dy,L};}""")
  p.evaluate("()=>roc3d.ow().enterCar()");p.wait_for_function("roc3d.ow().driving&&!roc3d.ow().carAction",timeout=60000)
  report['drive']=p.evaluate("""f=>{const R=roc3d,O=R.ow(),c=O.car,progress=()=>((c.x-f.x)*f.dx+(c.y-f.y)*f.dy);let steps=0,maxRef=0,maxStep=0,last=c.z,trace=[];
   R.keys.add('w');try{for(;steps<1000;steps++){R.step(1/60);let d=progress(),z=c.z,g=R.vehicleGroundAt(c.x,c.y,z+.6);maxRef=Math.max(maxRef,Math.abs(z-g));maxStep=Math.max(maxStep,Math.abs(z-last));last=z;if(steps%60===0)trace.push({d,z,g,health:c.health});if(d>f.L+4)break;}}finally{R.keys.clear();}
   return {distance:progress(),steps,maxRef,maxStep,health:c.health,trace};}""",fixture)
  print('Actual real drive:',report['drive'],flush=True)
  assert report['drive']['distance']>fixture['L']+3.5 and report['drive']['health']==100 and report['drive']['maxRef']<.5 and report['drive']['maxStep']<.25,report
  p.evaluate("()=>{const R=roc3d;R.keys.add(' ');for(let i=0;i<110;i++)R.step(1/60);R.keys.clear();}");p.evaluate("()=>roc3d.ow().exitCar()");p.wait_for_function("!roc3d.ow().driving&&!roc3d.ow().carAction",timeout=60000)
  # Walk the real mapped east sidewalk through the central covered stretch.
  report['walk']=p.evaluate("""()=>{const R=roc3d,m=R.me,a=[-1006.091,1173.223],b=[-1024.689,1243.071],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,x=a[0]+dx*7,y=a[1]+dy*7,z=R.walkGround(x,y,3.2),h=Math.atan2(dy,dx);
   Object.assign(m,{x,y,z,drawZ:z,heading:h,grounded:true,vx:0,vy:0,vz:0,speed:0});R.cam.yaw=Math.atan2(-dx,dy);R.rig.pivot=null;R.keys.clear();
   const progress=()=>((m.x-x)*dx+(m.y-y)*dy);let maxRef=0,n=0,trace=[];
   R.keys.add('w');try{for(;n<2600;n++){R.step(1/60);const d=progress(),g=R.walkGround(m.x,m.y,m.z+.2);maxRef=Math.max(maxRef,Math.abs(m.z-g));if(n%300===0)trace.push({d,z:m.z,g});if(d>43)break;}}finally{R.keys.clear();}
   return {distance:progress(),steps:n,maxRef,trace,grounded:m.grounded};}""")
  print('Actual sidewalk movement:',report['walk'],flush=True)
  assert report['walk']['distance']>42.9 and report['walk']['maxRef']<.18 and report['walk']['grounded'],report
  report['westApproach']=p.evaluate("""()=>{const R=roc3d,m=R.me,a=[-1021.260,1165.903],b=[-1038.932,1232.554],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dy=(b[1]-a[1])/L,x=a[0]-dx*6.5,y=a[1]-dy*6.5,z=R.walkGround(x,y,3.3);
   Object.assign(m,{x,y,z,drawZ:z,heading:Math.atan2(dy,dx),grounded:true,vx:0,vy:0,vz:0,speed:0});R.cam.yaw=Math.atan2(-dx,dy);R.rig.pivot=null;R.keys.clear();
   const progress=()=>((m.x-x)*dx+(m.y-y)*dy);let maxRef=0,peakStep=0,last=m.z,n=0;R.keys.add('w');try{for(;n<1200;n++){R.step(1/60);const g=R.walkGround(m.x,m.y,m.z+.2);maxRef=Math.max(maxRef,Math.abs(m.z-g));peakStep=Math.max(peakStep,Math.abs(m.z-last));last=m.z;if(progress()>14)break;}}finally{R.keys.clear();}
   return {distance:progress(),steps:n,maxRef,peakStep,grounded:m.grounded};}""")
  print('Actual west approach walkway:',report['westApproach'],flush=True)
  assert report['westApproach']['distance']>13.9 and report['westApproach']['maxRef']<.18 and report['westApproach']['peakStep']<.25 and report['westApproach']['grounded'],report
  assert not errors,errors
 finally:
  report['errors']=errors;(out/'report.json').write_text(json.dumps(report,indent=2));b.close();server.shutdown()
