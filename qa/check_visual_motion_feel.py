"""Actual staged regional map and matched follow-camera review; no changes to save or world time."""
import base64,http.server,json,pathlib,shutil,sys,threading,math
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1000,'height':640});page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1',wait_until='domcontentloaded')
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function('roc3d.me.ready&&roc3d.anim()?.rig?.realisticFace&&!roc3d.shell()?.opaqueMenu&&!roc3d.travel()',timeout=240000)
  # Real keyboard input plus the native follow-camera function against the same actual mapped scene.
  page.evaluate("""async()=>{const r=roc3d,o=r.ow(),m=r.me,v=(await fetch('release.json').then(x=>x.json())).version,{along,LANE}=await import('./gameplay.js?v='+v);
   const edges=o.graph().edges.filter(e=>e.len>36);
   o.traffic.cars=[];o.traffic.peds=[];o.traffic.nextCarSpawn=1e9;o.traffic.maxPeds=0;Object.assign(o.car,{x:m.x+100,y:m.y+100});
   for(const e of edges)for(let s=7;s<e.len-26;s+=4){const q=along(e,s,e.oneway?0:LANE),z=r.walkGround(q.x,q.y);
    if(Math.hypot(q.x-m.x,q.y-m.y)>65||r.water.waterAt(q.x,q.y)||!r.chunks.get('256:'+Math.floor(q.x/256)+':'+Math.floor(q.y/256))?.group)continue;
    let good=true;for(let a=0;a<=24;a++){const x=q.x+Math.cos(q.heading)*a,y=q.y+Math.sin(q.heading)*a,g=r.walkGround(x,y,z+.6);if(!Number.isFinite(g)||Math.abs(g-z)>.55||r.characterSolid(x,y,g)){good=false;break;}}
    if(!good)continue;Object.assign(m,{x:q.x,y:q.y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:q.heading,action:null,crouchOn:false});
    r.cam.yaw=q.heading-Math.PI/2;r.cam.pitch=.18;r.rig.mode='near';r.rig.pivot=null;r.keys.clear();r.rig.lastInput=performance.now()-5000;
    r.clock().running=false;r.weather().set({...r.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});return;
   }throw Error('No clear loaded mapped road');}""")
  p0=page.evaluate('()=>[roc3d.me.x,roc3d.me.y]')
  page.keyboard.down('w')
  page.wait_for_function('(p)=>Math.hypot(roc3d.me.x-p[0],roc3d.me.y-p[1])>1',arg=p0,timeout=120000)
  page.keyboard.up('w')
  p1=page.evaluate('()=>[roc3d.me.x,roc3d.me.y]')
  assert math.dist(p0,p1)>.3,(p0,p1)
  data=page.evaluate("""async()=>{const r=roc3d,v=(await fetch('./release.json').then(x=>x.json())).version,T=await import('./vendor/three.module.min.js?v='+v),A=(await import('./camera_rig.js?v='+v)).CameraRig,B=(await import('./camera-before.js')).CameraRig;
  const m=r.me,h=m.heading,c=r.camera.clone(),origin=[m.x,m.y],result={},shots={};
  const state=JSON.stringify(r.ow().story.story.state),cash=r.ow().police.cash;
  const {SkeletonUtils}=await import('./vendor/three_addons.js?v='+v),{ClipAnimator}=await import('./humanoid.js?v='+v),OldAnim=(await import('./humanoid-before.js')).ClipAnimator;
  const current=r.anim().rig,jump={};
  for(const [name,Anim] of [['before',OldAnim],['after',ClipAnimator]]){
   const root=SkeletonUtils.clone(current.root),model=root.children[0],rig={...current,root,model,mixer:new T.AnimationMixer(model)},group=new T.Group();group.add(root);r.scene.add(group);
   // A native clip on the real skeleton; short descending airborne phase
   // cannot modify the actual campaign actor. A marked fresh cord is a
   // structural fixture to verify optional accessory response, not new art.
   const cord=new T.Group();cord.userData.rocLooseCord=1;model.add(cord);
   const a=new Anim(rig,{seed:1}),s={speed:0,grounded:true,vz:0,heading:h};
   for(let i=0;i<12;i++)a.update(1/60,s);
   for(let i=0;i<12;i++)a.update(1/60,{...s,grounded:false,vz:-2.8});
   a.update(1/60,s);const land=a.shot===a.once.Jump_Land;
   const scale=root.scale.toArray();for(let i=0;i<15;i++)a.update(1/60,{...s,speed:2.4,turnRate:1});
   const cordMotion=Math.hypot(cord.rotation.x,cord.rotation.z);
   for(let i=0;i<75;i++)a.update(1/60,{...s,driving:true});
   jump[name]={land,scale,afterScale:root.scale.toArray(),cordMotion,cordRest:Math.hypot(cord.rotation.x,cord.rotation.z)};rig.mixer.stopAllAction();r.scene.remove(group);
  }
  for(const [name,R] of [['before',B],['after',A]]){
   const rig=new R({yaw:h-Math.PI/2,pitch:.22},{camera:'mid'}),rows=[];
   for(let i=0;i<90;i++){const d=Math.min(2.4,i*.04),x=origin[0]+d*Math.cos(h),y=origin[1]+d*Math.sin(h);if(i===60)rig.shake(.45);
    const o=rig.update(1/60,{x,y,z:r.walkGround(x,y),heading:h,speed:i<60?2.4:0,grounded:true,driving:false,now:5000+i*1000/60,solid:(x,y,z)=>r.colliderHit(x,y,z),ground:(x,y)=>r.groundAt(x,y)});
    rows.push({i,lead:rig.lookLead?.length()||0,fov:o.fov,base:rig.fov,position:o.position.toArray(),look:o.lookAt.toArray()});
    if([45,60,89].includes(i)){c.position.copy(o.position);c.lookAt(o.lookAt);c.fov=o.fov;c.updateProjectionMatrix();r.renderer.render(r.scene,c);shots[name+'-'+i]=r.renderer.domElement.toDataURL('image/png').split(',')[1];}
   }result[name]=rows;
  }
  if(state!==JSON.stringify(r.ow().story.story.state)||cash!==r.ow().police.cash)throw Error('camera review changed game state');
  return {result,shots,jump};}""")
  for name,png in data.pop('shots').items():(out/(name+'.png')).write_bytes(base64.b64decode(png))
  rows=data['result']['after'];assert .15<rows[45]['lead']<=.45
  assert rows[60]['fov']<rows[60]['base'] and rows[89]['base']-rows[89]['fov']<.02
  assert not data['jump']['before']['land'] and data['jump']['after']['land'],data['jump']
  assert data['jump']['after']['scale']==data['jump']['after']['afterScale']
  assert data['jump']['after']['cordMotion']>.01 and data['jump']['after']['cordRest']<.001,data['jump']
  assert not errors,errors
  (out/'report.json').write_text(json.dumps({'walk_distance':math.dist(p0,p1),**data},indent=2))
  print('Actual keyboard distance',math.dist(p0,p1),'matched lead',rows[45]['lead'],'impact',rows[60]['base']-rows[60]['fov'],flush=True);b.close()
finally:server.shutdown()
