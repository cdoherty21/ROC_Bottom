"""Matched actual published map high-speed stream traversal; frame intervals
are software Chromium measurements, never a device-GPU FPS claim.
Scripted actor coordinates move along the same source East Main Street line;
normal game loop performs actual fetch, render, physics and geometry lifecycle.
"""
import json,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
base,site=[Path(p).resolve() for p in sys.argv[1:3]]
out=Path('qa-ground-reuse-output');out.mkdir(exist_ok=True)
import contextlib
@contextlib.contextmanager
def serve(d):
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 p=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(d)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:time.sleep(.3);yield f'http://127.0.0.1:{port}/'
 finally:p.terminate()
FREEZE="""()=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.ow().traffic.cars=[];R.ow().traffic.peds=[];R.ow().traffic.nextCarSpawn=1e9;R.ow().traffic.maxPeds=0;R.keys.clear();}"""
CAPTURE="""async()=>{const R=roc3d,ver=(await fetch('release.json').then(q=>q.json())).version,core=await import('./rapier_world.js?v='+ver);
 const proto=core.RenderedGround.prototype,face=proto.faces;let count=0,cost=0,created=0,removed=0,syncMs=0,updates=0,fallbackCalls=0,renderedCalls=0;
 const sync=core.RapierWorld.prototype.syncGround;
 core.RapierWorld.prototype.syncGround=function(...args){
   window.qaGroundWorld=this;
   const w=this.world,create=w.createCollider,remove=w.removeCollider,rendered=args[8];
   w.createCollider=(...q)=>{created++;return create.apply(w,q);};
   w.removeCollider=(...q)=>{removed++;return remove.apply(w,q);};
   if(rendered){
     const wrapper=(...q)=>{const f=rendered(...q);if(f?.length)renderedCalls++;else fallbackCalls++;return f;};
     if(rendered.identity)wrapper.identity=rendered.identity;
     args[8]=wrapper;
   }
   const t=performance.now();
   try{return sync.apply(this,args);}finally{syncMs+=performance.now()-t;updates++;w.createCollider=create;w.removeCollider=remove;}
 };
 proto.faces=function(...args){const t=performance.now();const v=face.apply(this,args);cost+=performance.now()-t;count++;return v;};
 const records=[],long=[];let active=false,last=0;const obs=new PerformanceObserver(l=>{if(active)for(const e of l.getEntries())long.push(e.duration);});obs.observe({type:'longtask'});
 function sample(t){if(active&&last)records.push(t-last);last=t;requestAnimationFrame(sample);}requestAnimationFrame(sample);
 window.traversalPerf={begin(){records.length=long.length=0;count=cost=created=removed=syncMs=updates=fallbackCalls=renderedCalls=0;active=true;last=0;},end(){active=false;let sorted=[...records].sort((a,b)=>a-b);const pct=q=>sorted[Math.floor((sorted.length-1)*q)]||0;return {frames:sorted.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:sorted.at(-1)||0,longTasks:long.length,longTaskMs:long.reduce((a,b)=>a+b,0),faceCalls:count,faceMs:cost,groundCreated:created,groundRemoved:removed,syncMs,updates,fallbackCalls,renderedCalls};}};}"""
STAGE="""p=>{const R=roc3d,m=R.me;let z=R.walkGround(p[0],p[1],m.z+.6);Object.assign(m,{x:p[0],y:p[1],z,drawZ:z,heading:.28,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=.28-Math.PI/2;R.rig.pivot=null;}"""
STATE="""()=>{const R=roc3d,treeMats=new Set(),treeRendered=[];
 for(const pool of R.scene.children)if(pool.name==='near trees')pool.traverse(o=>{if(o.isMesh)treeMats.add(o.material);});
 if(treeMats.size<2)throw Error('Expected exact game tree LOD materials');
 const hashBytes=(h,bytes)=>{for(const b of bytes)h=Math.imul(h^b,16777619)>>>0;return h;};
 const hashText=s=>hashBytes(2166136261,new TextEncoder().encode(s));
 const geomCache=new WeakMap();
 function geomHash(g){if(geomCache.has(g))return geomCache.get(g);let h=2166136261;for(const a of [g.attributes.position?.array,g.index?.array])if(a)h=hashBytes(h,new Uint8Array(a.buffer,a.byteOffset,a.byteLength));geomCache.set(g,h);return h;}
 const chunks=[...R.chunks].filter(q=>q[1].group).map(([id,c])=>{
   let meshes=0,staticTriangles=0,parked=0,parkedMeshSlots=0,treeCapacity=0,treeTriangles=0,treeVisible=0,treeTopology=[],supportTopology=[];
   c.group.traverse(o=>{
     if(o.userData?.sets)parked+=o.userData.sets.reduce((n,s)=>n+s.list.length,0);
     if(!o.isMesh||!o.geometry)return;
     meshes++;const tris=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3;
     if(o.parent?.userData?.sets){parkedMeshSlots++;return;}
     if(o.isInstancedMesh&&treeMats.has(o.material)){
       treeCapacity+=o.instanceMatrix.count;treeTriangles+=tris*o.instanceMatrix.count;
       treeVisible+=tris*o.count;treeTopology.push([geomHash(o.geometry),o.instanceMatrix.count]);return;
     }
     staticTriangles+=tris*(o.isInstancedMesh?o.count:1);
   });
   for(const s of c.supportLayers||[])supportTopology.push([s.kind,geomHash(s.mesh.geometry)]);
   const collisionShapes=c.colliders.map(b=>[b.box,b.base,b.top,b.r,b.rings,b.breakaway,b.barrier]);
   treeRendered.push([id,treeVisible]);
   return [id,meshes,staticTriangles,c.colliders.length,parked,parkedMeshSlots,treeCapacity,treeTriangles,hashText(JSON.stringify(treeTopology)),hashText(JSON.stringify(supportTopology)),hashText(JSON.stringify(collisionShapes))];
 }).sort((a,b)=>a[0].localeCompare(b[0]));
 return {chunks,treeRendered:treeRendered.sort((a,b)=>a[0].localeCompare(b[0])),camera:R.camera.position.toArray(),position:[R.me.x,R.me.y],quality:R.quality,pixelRatio:R.renderer.getPixelRatio(),ground:R.walkGround(R.me.x,R.me.y),solid:R.characterSolid(R.me.x,R.me.y,R.me.z)};
}"""
# Sample same road on its actual gently varying map axis; the source line
# from E Main is near y=0.28*x+718, 2km of ordinary stream traversal.
points=[[-1250+i*24,round(718+.28*(-1250+i*24),3)] for i in range(42)]
results={}
with serve(base) as before,serve(site) as after,sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 for label,url in [('before',before),('after',after)]:
  page=browser.new_page(viewport={'width':720,'height':480},device_scale_factor=1);page.set_default_timeout(120000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   page.goto(url+'?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.evaluate("document.querySelector('#gs-free-roam').click()")
   page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
   page.evaluate("p=>roc3d.respawnAt({x:p[0],y:p[1],name:'Traversal QA'},[])",points[0]);page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
   page.evaluate(FREEZE);page.evaluate(CAPTURE);page.wait_for_timeout(800)
   page.evaluate("traversalPerf.begin()")
   for pt in points:
    page.evaluate(STAGE,pt);page.wait_for_timeout(400)
   metrics=page.evaluate("traversalPerf.end()")
   # Let the exact visible zone settle. Candidate and baseline must both
   # retain all target tiles and the exact same colliders / mesh topology.
   page.wait_for_function("()=>[...roc3d.stream().target].every(k=>roc3d.chunks.get(k)?.group)",timeout=180000)
   page.evaluate(STAGE,points[-1]);page.wait_for_timeout(800)
   state=page.evaluate(STATE);page.screenshot(path=str(out/(label+'.png')))
   # Also play an actual sustained keyboard sprint rather than infer
   # input responsiveness from the controlled streaming path.
   start=page.evaluate("({x:roc3d.me.x,y:roc3d.me.y})")
   page.evaluate("traversalPerf.begin()")
   page.keyboard.down("Shift");page.keyboard.down("w")
   page.wait_for_timeout(3500)
   page.keyboard.up("w");page.keyboard.up("Shift")
   sprint=page.evaluate("p=>({distance:Math.hypot(roc3d.me.x-p.x,roc3d.me.y-p.y),speed:roc3d.me.speed,solid:roc3d.characterSolid(roc3d.me.x,roc3d.me.y,roc3d.me.z)})",start)
   sprint['metrics']=page.evaluate("traversalPerf.end()")
   # Independently probe real special-grade selectors. No player route is
   # invented: these are fixture positions on authored existing game sets.
   special=[]
   for name,pt,zHint in [('bridge',[10757.36788888889,-8539.914925925927],-3.8663),('airport',[-5819.3,-2698.1],None),('sibley',[-790,560],11.98)]:
    page.evaluate("p=>roc3d.respawnAt({x:p[0],y:p[1],name:'Grade QA'},[])",pt)
    page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
    page.evaluate(FREEZE)
    probe=page.evaluate("""async({name,p,zHint})=>{const R=roc3d,m=R.me,ver=(await fetch('release.json').then(q=>q.json())).version,THREE=await import('./vendor/three.module.min.js?v='+ver),{default:Rapier}=await import('./vendor/rapier.js?v='+ver);
     let [x,y]=p;if(name==='sibley'){const hall=R.scene.getObjectByName('Sibley • Mercantile'),q=hall.localToWorld(new THREE.Vector3(15,0,-10));x=q.x;y=-q.z;}
     const z=R.walkGround(x,y,Number.isFinite(zHint)?zHint+.5:undefined);
     Object.assign(m,{x,y,z,drawZ:z,heading:0,vx:0,vy:0,vz:0,speed:0,grounded:true});R.rig.pivot=null;traversalPerf.begin();for(let i=0;i<4;i++)R.step(1/60);
     const physics=window.qaGroundWorld,cellX=Math.floor(x/8),cellY=Math.floor(y/8),keys=[...physics.ground.keys()].filter(k=>k.includes(':'+cellX+':'+cellY+':')||k.endsWith(':'+cellX+':'+cellY));
     const handles=new Set([...physics.ground.values()].map(c=>c.handle)),hit=physics.world.castRay(new Rapier.Ray({x,y:z+5,z:-y},{x:0,y:-1,z:0}),20,true,undefined,undefined,undefined,undefined,c=>handles.has(c.handle));
     const actual=hit?z+5-hit.timeOfImpact:null;
     return {name,x,y,z,actual,keys,deck:name==='bridge'?R.water.nearDeck(x,y,7):null,airport:name==='airport'?R.flight.near(x,y,7):null,metrics:traversalPerf.end()};
    }""",{'name':name,'p':pt,'zHint':zHint})
    print(label,'special grade',probe,flush=True)
    special.append(probe)
   # Actual I-490 mapped eastbound/westbound straight section. Stage the
   # vehicle at the source segment, then run its real fixed-step controller
   # and render/stream between each batch (not a pose-only driving demo).
   seg=[[1042.521,-1188.48],[430.855,-1246.812]]
   page.evaluate("s=>roc3d.respawnAt({x:s[0][0]-38,y:s[0][1]-4,name:'I-490 traversal QA'},[])",seg)
   page.wait_for_function("roc3d.me.ready&&!roc3d.travel()",timeout=180000)
   page.evaluate(FREEZE)
   fixture=page.evaluate("""s=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,A=s[0],B=s[1],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L,h=Math.atan2(dy,dx),x=A[0]+dx*38,y=A[1]+dy*38,z=R.vehicleGroundAt(x,y);
   Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});
   Object.assign(m,{x,y,z,drawZ:z,heading:h,vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=h-Math.PI/2;R.rig.pivot=null;R.keys.clear();O.enterCar();return {x,y,z,h,dx,dy,driving:O.driving};}""",seg)
   assert fixture['driving'],fixture
   page.evaluate("traversalPerf.begin();roc3d.keys.add('w')")
   max_speed=0;max_progress=0
   for _ in range(72):
    d=page.evaluate("""f=>{const R=roc3d,O=R.ow(),c=O.car;for(let i=0;i<12;i++)R.step(1/60);return {speed:O.carLinearSpeed,progress:(c.x-f.x)*f.dx+(c.y-f.y)*f.dy,health:c.health,driving:O.driving};}""",fixture)
    max_speed=max(max_speed,d['speed']);max_progress=max(max_progress,d['progress'])
    if not d['driving'] or d['progress']>475:break
    page.wait_for_timeout(60)
   page.evaluate("roc3d.keys.delete('w')")
   drive={'maxSpeed':max_speed,'progress':max_progress,'health':d['health'],'driving':d['driving'],'metrics':page.evaluate("traversalPerf.end()")}
   page.screenshot(path=str(out/(label+'-i490.png')))
   print(label,metrics,state,'actual sprint',sprint,'actual drive',drive,flush=True)
   results[label]={'metrics':metrics,'state':state,'sprint':sprint,'drive':drive,'special':special,'errors':errors}
   assert not errors,errors
   assert metrics['frames']>=12,metrics
  finally:page.close()
 # Regression: fresh Story Mode really wakes up in the authored bedroom.
 # Independent new browser context; no save, physics fixture or injected state.
 bed=browser.new_page(viewport={'width':720,'height':480},device_scale_factor=1);bed.set_default_timeout(120000);berrors=[];bed.on('pageerror',lambda e:berrors.append(str(e)))
 try:
  bed.goto(after+'?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  bed.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);bed.locator('#gs-play').click()
  bed.wait_for_selector('[data-mission="1"][data-state=current]');bed.locator('[data-mission="1"]').click()
  bed.wait_for_function('window.roc3d?.me?.ready&&roc3d.ow()?.story&&document.getElementById("gs-loading").classList.contains("gs-hide")',timeout=240000)
  bed.wait_for_function('!roc3d.travel()',timeout=180000)
  if not bed.evaluate('roc3d.ow().story.phoneOpen'):bed.keyboard.press('k')
  bed.wait_for_selector('#story-phone:not([hidden])')
  if bed.locator('[data-arg=mission]').count():bed.locator('[data-arg=mission]').first.click()
  bed.get_by_role('button',name='Accept mission',exact=True).click()
  bed.wait_for_function('roc3d.ow().story.story.state.active',timeout=120000)
  bed.wait_for_function('roc3d.storyInterior().stats()?.waking===true||roc3d.storyInterior().stats()?.woke===true',timeout=240000)
  bed.screenshot(path=str(out/'bed-wakeup.png'))
  bed.wait_for_function('roc3d.storyInterior().stats()?.woke===true&&!roc3d.storyInterior().stats()?.waking',timeout=90000)
  bstate=bed.evaluate('()=>({interior:roc3d.storyInterior().active,stats:roc3d.storyInterior().stats(),step:roc3d.ow().story.story.state.step})');bed.screenshot(path=str(out/'bed-handoff.png'))
  assert bstate['interior'] and bstate['step']==0 and not berrors,(bstate,berrors)
  print('Actual bedroom wake and control handback PASS',bstate,flush=True)
  results['bed']=bstate
 finally:bed.close()
 browser.close()
(out/'measurements.json').write_text(json.dumps(results,indent=2))
assert results['before']['state']['chunks']==results['after']['state']['chunks'],results
assert abs(results['before']['state']['ground']-results['after']['state']['ground'])<1e-6
assert results['before']['state']['pixelRatio']==results['after']['state']['pixelRatio']
assert results['before']['state']['solid']==results['after']['state']['solid']
for old,new in zip(results['before']['special'],results['after']['special']):
 assert old['name']==new['name'] and abs(old['z']-new['z'])<1e-6,(old,new)
 assert not any(':rendered:' in key for key in new['keys']),(old,new)
 assert (old['actual'] is None and new['actual'] is None) or (old['actual'] is not None and new['actual'] is not None and abs(old['actual']-new['actual'])<.001),(old,new)
assert results['after']['drive']['driving'],results['after']['drive']
assert results['after']['drive']['progress']>10,results['after']['drive']
assert results['after']['drive']['health']>=results['before']['drive']['health']-1
old,new=results['before']['drive'],results['after']['drive']
assert old['progress']>10 and new['metrics']['groundCreated']/new['progress']<old['metrics']['groundCreated']/old['progress'],(old,new)
assert new['metrics']['syncMs']/max(new['metrics']['updates'],1)<old['metrics']['syncMs']/max(old['metrics']['updates'],1),(old,new)
print('Matched route, geometry, collision and quality PASS. Timing distributions reported (not asserted).',flush=True)
