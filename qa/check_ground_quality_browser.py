"""Matched real ROC Bottom Low renderer and gameplay. Same pinned published
map assets; exact source main for baseline, candidate renderer modules after.
No modifications to the input map or the public game."""
import base64,json,math,os,re,shutil,socket,subprocess,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-ground-quality-output');out.mkdir(exist_ok=True)
base=sys.argv[2] if len(sys.argv)>2 else 'HEAD'
release=json.loads((site/'release.json').read_text());version=release['version']
print('Exact map release',release,flush=True)
assert release['terrain8_archive_sha']=='fc63b0d674c08e3cbce1cec03b2524dd20fcb057'
# Published snapshot is just before wheel-grounding and last Claude sync.
# Overlay the actual current base runtime and only then the candidate.
common=['aircraft3d.js','airport3d.js','airport_core.mjs','flight3d.js','junctions3d.js','open_world.js','play3d.js','road_surface3d.js','road_surface_core.mjs','signal_detail.mjs','vehicles.js','wheel_contact3d.js']
changed=['shared3d.js','play3d.js','road_surface_core.mjs','pavement3d.js','sidewalk.js']
def rewrite(s):
    s=re.sub(r"(['\"])(\/[\w./-]+\.(?:js|mjs))\1",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+'?v='+version+m[1],s)
    return re.sub(r"(['\"])(\./[\w-]+\.mjs)\1",lambda m:m[1]+m[2].replace('.mjs','.js')+'?v='+version+m[1],s)
mods={f.replace('.mjs','.js'):rewrite(subprocess.check_output(['git','show',base+':'+f]).decode()) for f in set(common+changed)}
candidate={**mods,**{f.replace('.mjs','.js'):rewrite(Path(f).read_text()) for f in changed}}
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/'
report={}
def route_modules(src):
 def route(r):
    name=r.request.url.split('?')[0].rsplit('/',1)[-1]
    if name in src:r.fulfill(status=200,content_type='text/javascript',body=src[name])
    else:r.continue_()
 return route
FREEZE="""kind=>{const R=roc3d;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:kind,season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.weather().tick(5);R.ow().traffic.cars=[];R.ow().traffic.peds=[];R.ow().traffic.maxPeds=0;R.ow().traffic.nextCarSpawn=1e9;}"""
SNAP="""q=>{const r=roc3d,cam=r.camera,old=cam.position.clone(),quat=cam.quaternion.clone(),fov=cam.fov,ratio=r.renderer.getPixelRatio();
 const g=r.walkGround(q.x,q.y),targetZ=q.targetZ??g+(q.lookHeight??.7);
 cam.position.set(q.x,g+q.h,-q.y);cam.lookAt(q.tx,targetZ,-q.ty);
 cam.fov=q.fov??62;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 // Match the captured raster only; adaptive gameplay quality is restored below.
 r.renderer.setPixelRatio(.8);
 const t=performance.now();r.renderer.render(r.scene,cam);const draw={calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,
 ms:performance.now()-t,heap:performance.memory?.usedJSHeapSize??null};
 const png=r.renderer.domElement.toDataURL('image/png').split(',')[1];
 cam.position.copy(old);cam.quaternion.copy(quat);cam.fov=fov;cam.updateProjectionMatrix();r.renderer.setPixelRatio(ratio);return {png,draw,g};}"""
def pic(page,name,q):
 r=page.evaluate(SNAP,q);(out/(name+'.png')).write_bytes(base64.b64decode(r.pop('png')));return r
try:
 time.sleep(.4)
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   fixed=None
   for name,src in [('before',mods),('after',candidate)]:
    page=browser.new_page(viewport={'width':1080,'height':680},device_scale_factor=1);page.set_default_timeout(120000);errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGEERROR',str(e),flush=True)))
    page.on('console',lambda e:(errors.append(e.text),print('SHADERERROR',e.text,flush=True)) if 'Shader Error' in e.text or 'VALIDATE_STATUS' in e.text else None)
    page.route(re.compile(r'/('+ '|'.join(re.escape(f) for f in src)+r')(?:\?|$)'),route_modules(src));start=time.monotonic()
    page.goto(url+'?quality=low&fresh=1',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
    page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&roc3d.anim()?.rig?.nativeAnatomy===true&&!roc3d.shell()?.opaqueMenu",timeout=240000)
    page.evaluate(FREEZE,'sun')
    page.wait_for_function("roc3d.shared()?.items?.find(q=>q.p.id==='lp.pothole-main')?.obj?.visible",timeout=90000)
    print(name,'ready',time.monotonic()-start,flush=True)
    # Avoid comparing a loaded authored casino against its temporary streaming block.
    page.wait_for_function("(()=>{const o=roc3d.scene.getObjectByName('photoreal The Genesee Crown');return o?.visible&&o.getObjectByName('far')&&o.getObjectByName('signs')&&!o.getObjectByName('block')?.visible})()",timeout=120000)
    model=page.evaluate("()=>{const o=roc3d.scene.getObjectByName('photoreal The Genesee Crown');const f=o.getObjectByName('far');let n=0;f.traverse(q=>{if(q.isMesh)n+=(q.geometry.index?.count??q.geometry.attributes.position.count)/3});return {name:o.name,farTriangles:n,signs:!!o.getObjectByName('signs')}}")
    print(name,'authored landmark ready',model,flush=True)
    patch=page.evaluate("""()=>{const r=roc3d,s=r.shared(),it=s.items.find(q=>q.p.id==='lp.pothole-main'),p=it.p;let draw=0,tris=0,lo=Infinity,hi=-Infinity;
      it.obj.updateMatrixWorld(true);it.obj.traverse(m=>{if(!m.isMesh)return;draw++;const g=m.geometry,pos=g.attributes.position;tris+=(g.index?.count??pos.count)/3;
      for(let i=0;i<pos.count;i++){const a=m.position.clone().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld),z=r.vehicleGroundAt(a.x,-a.z,a.y+.4);lo=Math.min(lo,a.y-z);hi=Math.max(hi,a.y-z);}});
      return {id:p.id,x:p.x,y:p.y,heading:p.heading,draw,tris,lo,hi,ground:r.vehicleGroundAt(p.x,p.y),collider:s.colliders.some(c=>c.id===p.id),weather:r.weather().kind};
    }""");print(name,'patch',patch,flush=True)
    assert patch['id']=='lp.pothole-main' and not patch['collider'];assert patch['draw']==(1 if name=='after' else 3)
    if name=='after':assert max(abs(patch['lo']-.0015),abs(patch['hi']-.0015))<.0025,patch
    if fixed is None:
     fixed=page.evaluate("""p=>{const r=roc3d,c=Math.cos(p.heading),s=Math.sin(p.heading),x=p.x,y=p.y,g=p.ground;
       const cams=[];for(const d of [5,6.2,7.4,8.6])for(const side of [-1,1]){const X=x-s*d*side-c*6,Y=y+c*d*side-s*6,Z=r.walkGround(X,Y);if(r.audioSurfaceAt(X,Y,Z)==='concrete'&&!r.characterSolid(X,Y,Z,{includeOccupied:true}))cams.push({x:X,y:Y,h:1.68,tx:X+c*20,ty:Y+s*20,lookHeight:.2,fov:67});}
       return {close:{x:x-c*4.1-s*.35,y:y-s*4.1+c*.35,h:1.65,tx:x+c*1.4,ty:y+s*1.4,targetZ:g+.12,fov:55},
        street:cams[0]||{x:x-c*10-s*3,y:y-s*10+c*3,h:1.7,tx:x+c*26,ty:y+s*26,lookHeight:.35,fov:66},
        curb:cams[0]?{...cams[0],tx:x,ty:y,targetZ:g,fov:64}:null};
     }""",patch)
    shots={k:pic(page,name+'-'+k,v) for k,v in fixed.items() if v}
    page.evaluate(FREEZE,'wet');shots['wet']=pic(page,name+'-wet',fixed['close']);page.evaluate(FREEZE,'sun')
    # Native gameplay movement and original collectible event, using the
    # normal W key from just outside the existing on-step radius.
    move=page.evaluate("""p=>{const r=roc3d,m=r.me,sh=r.shared(),h=p.heading,c=Math.cos(h),s=Math.sin(h),x=p.x-c*2.0,y=p.y-s*2.0,z=r.walkGround(x,y);
     Object.assign(m,{x,y,z,drawZ:z,heading:h,grounded:true,vx:0,vy:0,vz:0,speed:0});r.cam.yaw=h-Math.PI/2;r.rig.pivot=null;const before=sh.found.has(p.id);
     const type=r.audioSurfaceAt(x,y,z);r.keys.add('w');r.keys.add('alt');let closest=9,err=0;
     for(let i=0;i<210;i++){r.step(1/60);closest=Math.min(closest,Math.hypot(m.x-p.x,m.y-p.y));if(m.grounded)err=Math.max(err,Math.abs(m.z-r.walkGround(m.x,m.y,m.z+.6)));if(closest<.26)break;}r.keys.clear();
     return {before,found:sh.found.has(p.id),closest,err,type,dist:Math.hypot(m.x-x,m.y-y)};
    }""",patch)
    # Shared-world interactions run in requestAnimationFrame, not the fixed movement step hook.
    page.wait_for_function("roc3d.shared().found.has('lp.pothole-main')",timeout=30000)
    move['found']=True
    print(name,'native movement / collectible',move,flush=True);assert move['closest']<.9 and move['dist']>1 and move['err']<.075,move
    page.evaluate("""()=>roc3d.respawnAt({x:12362,y:-6035,name:'Fairport North Main'},['Fairport North Main'])""")
    page.wait_for_function('roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.car?.placed',timeout=200000)
    page.evaluate(FREEZE,'sun')
    fairpoint={'x':12362,'y':-6035,'h':1.7,'tx':12360,'ty':-5975,'lookHeight':2,'fov':68}
    shots['fairport']=pic(page,name+'-fairport',fairpoint)
    suburban=page.evaluate("""()=>{const r=roc3d,m=r.me,x=m.x,y=m.y,z=m.z;
      for(const h of [0,Math.PI/2,Math.PI,Math.PI*1.5,.6,2.3,3.8,5.2]){
       let valid=true;for(let d=.5;d<4.5;d+=.5){const a=x+Math.cos(h)*d,b=y+Math.sin(h)*d,g=r.walkGround(a,b,z+.6);if(r.characterSolid(a,b,g,{includeOccupied:true})||r.water.waterAt(a,b)||Math.abs(g-z)>.7){valid=false;break;}}if(!valid)continue;
       r.cam.yaw=h-Math.PI/2;m.heading=h;r.rig.pivot=null;r.keys.add('w');r.keys.add('alt');let err=0;const t=performance.now();for(let i=0;i<140;i++){r.step(1/60);if(m.grounded)err=Math.max(err,Math.abs(m.z-r.walkGround(m.x,m.y,m.z+.6)));}r.keys.clear();return{x,y,end:[m.x,m.y],dist:Math.hypot(m.x-x,m.y-y),err,ms:(performance.now()-t)/140};}
      return null;
    }""");print(name,'Fairport actual movement',suburban,flush=True);assert suburban and suburban['dist']>.5 and suburban['err']<.075,suburban
    report[name]={'model':model,'patch':patch,'movement':move,'suburban':suburban,'shots':shots,'errors':errors};(out/'result.json').write_text(json.dumps(report,indent=2))
    assert not errors,errors
    if name=='after':assert report['before']['model']==model,(report['before']['model'],model)
    page.close()
  finally:browser.close()
finally:server.terminate();server.wait(timeout=15)
