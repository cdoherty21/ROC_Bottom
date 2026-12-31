import sys,os,time,subprocess,json,socket,base64,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-contact-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
srv=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def capture(page,name,x,y,z,h,d=4):
 data=page.evaluate("""({x,y,z,h,d})=>{const r=roc3d,c=r.camera,old=c.position.clone(),q=c.quaternion.clone(),f=c.fov;c.position.set(x+Math.sin(h)*d,z+1.3,-y+Math.cos(h)*d);c.lookAt(x,z+.8,-y);c.fov=48;c.updateProjectionMatrix();r.renderer.render(r.scene,c);const png=r.renderer.domElement.toDataURL('image/png');c.position.copy(old);c.quaternion.copy(q);c.fov=f;c.updateProjectionMatrix();return png;}""",dict(x=x,y=y,z=z,h=h,d=d))
 (out/name).write_bytes(base64.b64decode(data.split(',',1)[1]))
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=b.new_page(viewport={'width':900,'height':640});page.set_default_timeout(90000);errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGEERROR',e,flush=True)))
  page.goto(f'http://127.0.0.1:{port}/?quality=low&fresh=1',wait_until='domcontentloaded')
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=240000)
  page.wait_for_function('roc3d.anim()?.rig?.nativeAnatomy===true',timeout=180000);print('Native game ready',flush=True)
  fixture=page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,v=(await fetch('release.json').then(x=>x.json())).version,{along,LANE}=await import('./gameplay.js?v='+v),{lanePoint,trafficLaneOffsets}=await import('./traffic_motion.js?v='+v);
   const prev=[c.x,c.y];Object.assign(c,{x:m.x+80,y:m.y+80});o.traffic.cars=[];o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;
   r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
   for(const e of o.graph().edges.filter(e=>e.len>27))for(let s=10;s<e.len-12;s+=3){const q=lanePoint(e,s,trafficLaneOffsets(e,LANE)[0],along),x=q.x,y=q.y,h=q.heading,z=r.vehicleGroundAt(x,y);
    if(Math.hypot(x-m.x,y-m.y)>55||!r.chunks.get('256:'+Math.floor(x/256)+':'+Math.floor(y/256))?.group||r.water.waterAt(x,y))continue;
    const pos=(side,f=0)=>[x-Math.sin(h)*side+Math.cos(h)*f,y+Math.cos(h)*side+Math.sin(h)*f],clear=(side,f=0)=>{const[a,b]=pos(side,f),g=r.walkGround(a,b,z+.6);return Number.isFinite(g)&&Math.abs(g-z)<.45&&!r.characterSolid(a,b,g,{includeOccupied:true});};
    if(!clear(1.6,-.5)||!clear(2.6,-.5)||!clear(1.6,.4)||!clear(-1.6,0)||!clear(-2.6,0))continue;
    const[a,b]=pos(2.6,-.5),g=r.walkGround(a,b,z+.6);Object.assign(c,{x,y,z,chassisZ:z,heading:h});
    Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-Math.PI/2});r.keys.clear();r.cam.yaw=m.heading-Math.PI/2;r.cam.pitch=.27;r.rig.pivot=null;r.rig.mode='near';
    for(let j=0;j<6;j++)r.step(1/60);
    return {x,y,z,h,player:[a,b,g],heap:performance.memory?.usedJSHeapSize,chunkIds:[...r.chunks.keys()]};}throw Error('No loaded road with clear approach and landing');}""")
  print('Fixture',fixture,flush=True)
  hit=page.evaluate("""()=>{const r=roc3d,o=r.ow(),m=r.me,c=o.car,old=[m.x,m.y];r.keys.add('w');r.keys.add('alt');for(let i=0;i<160;i++)r.step(1/60);r.keys.clear();return{x:m.x,y:m.y,z:m.z,dist:Math.hypot(m.x-c.x,m.y-c.y),moved:Math.hypot(m.x-old[0],m.y-old[1]),solid:r.characterSolid(m.x,m.y,m.z,{includeOccupied:true})};}""")
  print('Collision',hit,flush=True);assert not hit['solid'] and .8<hit['dist']<1.9 and hit['moved']>.6,hit
  capture(page,'car-collision.png',fixture['x'],fixture['y'],fixture['z'],fixture['h']+3.14159,5)
  page.keyboard.press('e');page.wait_for_function('roc3d.ow().driving&&!roc3d.ow().carAction',timeout=120000)
  drive=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,old=[c.x,c.y],t=performance.now();r.keys.add('w');for(let i=0;i<90;i++)r.step(1/60);r.keys.clear();r.keys.add(' ');for(let i=0;i<120;i++)r.step(1/60);r.keys.clear();return{x:c.x,y:c.y,z:c.z,h:c.heading,moved:Math.hypot(c.x-old[0],c.y-old[1]),speed:o.carLinearSpeed,rapier:r.physics(),updateMs:(performance.now()-t)/210};}""")
  print('Drive integrated',drive,flush=True);assert drive['moved']>.5 and drive['rapier']['activeChassis'],drive
  page.wait_for_timeout(1500)
  visual=page.evaluate("""()=>{const r=roc3d,o=r.ow(),c=o.car,root=r.scene.getObjectByName('open-world'),v=root?.children.find(q=>q.userData.wheels&&q.visible);if(!v)throw Error('No player car model: '+root?.children.map(q=>[q.name,!!q.userData.wheels,q.visible]).join(';'));v.updateMatrixWorld(true);
  const tires=v.userData.wheels.map(w=>{let min=Infinity,n=0;w.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;for(let j=0;j<a.count;j++){const q=m.position.clone().fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld);min=Math.min(min,q.y-r.vehicleGroundAt(q.x,-q.z,c.z+.6));n++;}});return{min,n};});
  return{x:c.x,y:c.y,z:c.z,h:c.heading,model:[v.position.x,v.position.y,-v.position.z],tires,rapier:r.physics()};}""")
  print('Rendered car wheel contacts',visual,flush=True);assert len(visual['tires'])==4 and all(q['n']>0 for q in visual['tires']),visual
  drive.update(visual)
  capture(page,'car-tires.png',drive['x'],drive['y'],drive['z'],drive['h'],5)
  page.keyboard.press('e');page.wait_for_function('!roc3d.ow().driving&&!roc3d.ow().carAction',timeout=90000)
  page.evaluate("()=>roc3d.respawnAt({x:-975,y:505,name:'Adjacent terrain QA'},['Adjacent terrain QA'])")
  page.wait_for_function('roc3d.me.ready&&!roc3d.travel()',timeout=180000)
  stream=page.evaluate("""()=>{const r=roc3d,m=r.me;return{x:m.x,y:m.y,z:m.z,ids:[...r.chunks.keys()],indexes:[...r.chunks.values()].filter(c=>c.supportIndex).map(c=>({cells:c.supportIndex.cells.size,entries:[...c.supportIndex.cells.values()].reduce((n,a)=>n+a.length,0)})),heap:performance.memory?.usedJSHeapSize,physics:r.physics()};}""")
  print('Stream',stream,'Errors',errors,flush=True)
  (out/'car-contact.json').write_text(json.dumps(dict(fixture=fixture,hit=hit,drive=drive,stream=stream,errors=errors),indent=2));assert not errors
  b.close()
finally:srv.terminate()
