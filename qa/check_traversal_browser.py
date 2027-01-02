"""Actual regional movement input QA. Obstacles are normal render/collision
fixtures on a real loaded terrain base; no production assets or saves changed."""
import json,math,os,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-traversal-output');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/'
startup="""()=>{const r=roc3d;return r.me.ready&&r.anim()?.rig?.stockGait&&!r.travel()&&!r.shell()?.opaqueMenu&&r.shared()?.colliders;}"""
snap="""()=>{const r=roc3d,m=r.me;return {x:m.x,y:m.y,z:m.z,draw:m.drawZ,ground:m.grounded,action:m.action?.kind||null,phase:m.action?.t/m.action?.dur||0,health:m.health,solid:r.characterSolid(m.x,m.y,m.z),heading:m.heading,bank:r.rig.first,cam:r.camera.position.toArray(),anim:r.anim()?.w};}"""
prepare="""async()=>{const r=roc3d,m=r.me,rel=await fetch('release.json').then(q=>q.json()),T=await import('./vendor/three.module.min.js?v='+rel.version);r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});
 // Stable actual loaded ground and a clear 7x4m approach; no traffic or
 // obstacle intersections. Fixtures are game-only and staged through the
 // same shared collider list consumed by Rapier and the analytical sweep.
 const orig={x:m.x,y:m.y},valid=(x,y,h)=>{const C=Math.cos(h),S=Math.sin(h),g=r.walkGround(x,y);
   for(let a=-3;a<=4;a+=.45)for(let b=-2;b<=2;b+=.45){
     const X=x+a*C-b*S,Y=y+a*S+b*C,z=r.walkGround(X,Y);
     if(!r.chunks.get(r.stream().id(X,Y))?.group||Math.abs(z-g)>.09||r.water.waterAt(X,Y)||r.characterSolid(X,Y,z)||r.colliderHit(X,Y,z+2,.3)||r.colliderHit(X,Y,z+4,.3))return false;
   }return true;};
 let pad;
 for(let rad=6;rad<=115&&!pad;rad+=3)for(let i=0;i<24&&!pad;i++){const x=orig.x+rad*Math.cos(i*Math.PI/12),y=orig.y+rad*Math.sin(i*Math.PI/12);for(const h of [0,Math.PI/2,Math.PI,Math.PI*1.5])if(valid(x,y,h)){pad={x,y,h,z:r.walkGround(x,y)};break;}}
 if(!pad)throw Error('No clear actual ground QA fixture');window.qaPad=pad;window.qaThree=T;return pad;}"""
setup="""({height,depth,ceiling=false})=>{const r=roc3d,T=qaThree,m=r.me,p=qaPad,C=Math.cos(p.h),S=Math.sin(p.h),list=r.shared().colliders,created=[];
 const box=(a,b,c,d,base,top,color)=>{const rings=[[[a,c],[b,c],[b,d],[a,d]].map(([x,y])=>[p.x+x*C-y*S,p.y+x*S+y*C])],xs=rings[0].map(a=>a[0]),ys=rings[0].map(a=>a[1]),shape={group:1,id:'qa-traversal-'+created.length,barrier:true,base,top,rings,box:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
 const mesh=new T.Mesh(new T.BoxGeometry(b-a,top-base,d-c),new T.MeshStandardMaterial({color,roughness:.88}));mesh.position.set(p.x+(a+b)/2*C-(c+d)/2*S,(top+base)/2,-p.y-(a+b)/2*S-(c+d)/2*C);mesh.rotation.y=p.h;mesh.castShadow=mesh.receiveShadow=true;r.scene.add(mesh);list.push(shape);created.push({shape,mesh});};
 if(height)box(0,depth,-1.3,1.3,p.z-.18,p.z+height,height>1.3?0x88725f:0xa6a69d);
 if(ceiling)box(-.8,2,-1.3,1.3,p.z+2.0,p.z+2.25,0x666b6b);
 window.qaObjects=created;
 const x=p.x-1.8*C,y=p.y-1.8*S,z=r.walkGround(x,y);Object.assign(m,{x,y,z,drawZ:z,heading:p.h,vx:0,vy:0,vz:0,speed:0,grounded:true,action:null,coyote:0,jumpBuf:0,airTime:0,minVz:0});
 r.cam.yaw=p.h-Math.PI/2;r.rig.pivot=null;r.rig.touched(performance.now());r.keys.clear();r.tapped.clear();return {x,y,z,heading:p.h};}"""
cleanup="""()=>{const r=roc3d,list=r.shared().colliders;for(const o of window.qaObjects||[]){r.scene.remove(o.mesh);o.mesh.geometry.dispose();o.mesh.material.dispose();const i=list.indexOf(o.shape);if(i>=0)list.splice(i,1);}window.qaObjects=[];return list.length;}"""
trace="""()=>{window.qaTrace=[];window.qaFixed=[];window.qaTrack=true;const m=roc3d.me;
 const names=['z','grounded'],original=names.map(k=>Object.getOwnPropertyDescriptor(m,k));
 names.forEach((k,i)=>{let value=m[k];Object.defineProperty(m,k,{configurable:true,enumerable:true,get:()=>value,set:v=>{value=v;if(window.qaFixed.length<9000)qaFixed.push({k,v});}});});
 window.qaRestore=()=>names.forEach((k,i)=>Object.defineProperty(m,k,{...original[i],value:m[k]}));
 const track=()=>{if(!qaTrack)return;const r=roc3d,m=r.me;qaTrace.push({x:m.x,y:m.y,z:m.z,g:m.grounded,a:m.action?.kind||null,phase:m.action?.t/m.action?.dur||0,solid:r.characterSolid(m.x,m.y,m.z),cam:r.camera.position.toArray(),draw:m.drawZ,health:m.health});if(qaTrace.length<900)requestAnimationFrame(track);};requestAnimationFrame(track);}"""
report={'cases':{},'errors':[]}
def world(page,touch=False):
 page.goto(url+'?quality=low&fresh=1'+('&touch=1' if touch else ''),wait_until='domcontentloaded',timeout=120000)
 page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
 page.wait_for_function(startup,timeout=240000);return page.evaluate(prepare)
def approach(page):
 page.keyboard.down('w')
 try:page.wait_for_function("""()=>{let m=roc3d.me,p=qaPad,d=(m.x-p.x)*Math.cos(p.h)+(m.y-p.y)*Math.sin(p.h);return d>-.60&&d<-.32&&m.grounded;}""",timeout=90000)
 finally:page.keyboard.up('w')
 page.wait_for_timeout(450)
def test(page,name,h,d,kind,input_kind='keyboard',ceiling=False):
 page.evaluate(setup,{'height':h,'depth':d,'ceiling':ceiling});page.wait_for_timeout(500)
 if h:approach(page)
 start=page.evaluate(snap);page.evaluate(trace)
 if input_kind=='controller':
  page.evaluate("""()=>{window.qaController={connected:true,id:'QA DualSense',index:0,mapping:'standard',timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0,pressed:false,touched:false}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[qaController,null,null,null]});}""")
  # First poll on a newly connected pad snapshots its current state;
  # wait for a released packet before introducing the real button edge.
  page.evaluate('()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))))')
  page.evaluate('qaController.buttons[2].value=1;qaController.buttons[2].pressed=true')
 elif input_kind=='touch':page.locator('#tc-act [aria-label="Jump"]').tap()
 else:page.keyboard.press('Space')
 if kind:
  page.wait_for_function("(kind)=>roc3d.me.action?.kind===kind",arg=kind,timeout=90000)
  if input_kind=='controller':page.evaluate('qaController.buttons[2].value=0;qaController.buttons[2].pressed=false')
  page.wait_for_function("()=>roc3d.me.action&&roc3d.me.action.t/roc3d.me.action.dur>.25",timeout=90000)
  page.screenshot(path=str(out/(name+'-action.png')),timeout=90000)
 else:
  page.wait_for_function("()=>qaFixed.some(q=>q.k==='grounded'&&q.v===false)",timeout=30000)
  if input_kind=='controller':page.evaluate('qaController.buttons[2].value=0;qaController.buttons[2].pressed=false')
 page.wait_for_function('()=>roc3d.me.grounded&&!roc3d.me.action',timeout=90000);page.wait_for_timeout(350)
 end=page.evaluate(snap);samples=page.evaluate('qaTrack=false;qaRestore();qaTrace');fixed=page.evaluate('qaFixed');pad=page.evaluate('qaPad')
 def along(q):return (q['x']-pad['x'])*math.cos(pad['h'])+(q['y']-pad['y'])*math.sin(pad['h'])
 assert samples and not any(q['solid'] or not all(math.isfinite(v) for v in q['cam']) for q in samples),samples
 assert end['ground'] and end['health']==100 and not end['solid'],end
 apex=max([q['z'] for q in samples]+[q['v'] for q in fixed if q['k']=='z']);actions=set(q['a'] for q in samples)
 if kind=='vault':assert along(end)>d+.15 and abs(end['z']-pad['z'])<.15 and apex>pad['z']+h, (end,apex,pad,actions)
 elif kind=='climb':assert along(end)>.17 and abs(end['z']-pad['z']-h)<.09 and apex>pad['z']+h,(end,apex,pad,actions)
 else:
  assert not any(q['a'] in ('vault','climb') for q in samples)
  if h:assert along(end)<-.2,(end,pad)
  if ceiling:assert apex-start['z']<.30,(apex,start)
  elif not ceiling:assert apex-start['z']>.85,(apex,start)
 if kind:assert kind in actions,actions
 assert all(abs(q['draw']-q['z'])<.7 for q in samples if q['draw'] is not None)
 page.screenshot(path=str(out/(name+'-completed.png')),timeout=90000)
 result={'start':start,'end':end,'apex':apex,'forward':along(end)-along(start),'samples':len(samples),'fixedSamples':len(fixed),'actions':list(actions),'ground':pad,'input':input_kind}
 print(name,json.dumps(result),flush=True)
 if kind=='climb':
  page.keyboard.down('w')
  try:page.wait_for_function("""()=>{let m=roc3d.me,p=qaPad,d=(m.x-p.x)*Math.cos(p.h)+(m.y-p.y)*Math.sin(p.h);return d>2.4&&m.grounded&&Math.abs(m.z-p.z)<.15;}""",timeout=90000)
  finally:page.keyboard.up('w')
  result['stepOff']=page.evaluate(snap);assert not result['stepOff']['solid']
 page.evaluate(cleanup);page.wait_for_timeout(500);return result
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   page=browser.new_page(viewport={'width':1080,'height':720});page.on('pageerror',lambda e:report['errors'].append(str(e)))
   report['pad']=world(page)
   for name,h,d,kind,inp,ceiling in [('jump',0,0,None,'keyboard',False),('low-fence',.56,.12,'vault','keyboard',False),('wall',1.04,.28,'vault','controller',False),('platform',1.86,2,'climb','keyboard',False),('too-tall',3,.3,None,'keyboard',False),('overhead',.9,.22,None,'keyboard',True)]:
    report['cases'][name]=test(page,name,h,d,kind,inp,ceiling)
   page.close()
   page=browser.new_page(viewport={'width':1024,'height':720},has_touch=True,is_mobile=True);page.on('pageerror',lambda e:report['errors'].append(str(e)))
   world(page,True);report['cases']['touch']=test(page,'touch',.65,.18,'vault','touch')
   assert not report['errors'],report['errors'];report['status']='PASS'
  except BaseException as e:
   report['failure']=str(e)
   try:report['lastState']=page.evaluate(snap);report['lastTrace']=page.evaluate('window.qaTrace||[]');report['lastFixed']=page.evaluate('window.qaFixed||[]')
   except:pass
   try:page.screenshot(path=str(out/'failure.png'),timeout=20000)
   except:pass
   raise
  finally:
   (out/'result.json').write_text(json.dumps(report,indent=2));browser.close()
finally:server.terminate()
