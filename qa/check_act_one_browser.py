"""Actual Low game browser regression for canonical Act I.
Regional transfers are shortened by safe test positioning only. Every objective
must advance via production E, dialogue button, attack, work animation or actual
vehicle entry/drive/braking; no campaign state setter or forced advance.
"""
import base64,http.server,json,math,os,pathlib,shutil,sys,threading,time
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start();quality=os.environ.get('ROC_QA_QUALITY','low');assert quality in ('low','auto');url=f'http://127.0.0.1:{server.server_address[1]}/?quality={quality}'
report={'voices':[], 'missions':[],'drives':[],'interactions':[],'rooms':[],'indoorWalks':[],'screens':[],'errors':[]};errors=report['errors']
replay_only=int(os.environ.get('ROC_QA_REPLAY_ONLY','0'));resume_file=os.environ.get('ROC_QA_RESUME');resume=json.loads(pathlib.Path(resume_file).read_text()) if resume_file else None
first_mission=1 if not resume else json.loads(resume['roc.story.act1.v1'])['index']+1
if resume:
 assert (first_mission==6 and replay_only in (2,4,5) or 2<=first_mission<=5 and not replay_only) and all('story:act1:'+str(i) in json.loads(resume['roc.wallet.v1'])['rewards'] for i in range(1,min(5,first_mission)));report['resumedFrom']={'source':os.environ.get('ROC_QA_RESUME_SOURCE','prior actual synthetic QA save'),'completed':first_mission-1,'state':json.loads(resume['roc.story.act1.v1'])}
def record(k,v):report[k]=v; (out/'report.json').write_text(json.dumps(report,indent=2));print(k,str(v)[:280],flush=True)
def progress(v):report['interactions'].append(v);(out/'report.json').write_text(json.dumps(report,indent=2));print('objective',v,flush=True)
def wait(expr,timeout=65000,arg=None):return page.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
def shot(name):
 try:
  page.evaluate('()=>{const r=window.roc3d;if(r?.renderer.__qaDraw){const cine=r.ow()?.story?.cinematic;if(cine?.active){const old=r.renderer.render;try{r.renderer.render=r.renderer.__qaDraw;cine.draw(r.renderer,r.renderer.domElement,0)}finally{r.renderer.render=old}}else{const i=r.storyInterior?.();r.renderer.__qaDraw(i?.active?i.scene:r.scene,i?.active?i.camera:r.camera)}}}');page.screenshot(path=str(out/(name+'.png')),timeout=45000);report['screens'].append(name)
 except Exception as e: print('screenshot failure',name,str(e)[:180],flush=True)
def key(k):page.keyboard.press(k)
def voiced(mid,step,page_index=0):
 wait('roc3d.ow().story.cinematic.active&&roc3d.ow().story.cinematic.debug.voiceReadyState>=2&&roc3d.ow().story.cinematic.debug.voiceTime>.04',20000)
 v=page.evaluate('roc3d.ow().story.cinematic.debug');assert v['voicePlaying'],v;
 if os.environ.get('ROC_QA_EXPANDED')=='1':assert v.get('cueId'),v
 record('voices',report['voices']+[{**v,'mission':mid,'step':step,'page':page_index}])
 return v
def ready():
 wait('window.roc3d?.renderer',180000);page.evaluate('()=>{const r=roc3d.renderer;if(!r.__qaDraw){r.__qaDraw=r.render.bind(r);r.render=()=>{}}}')
 wait('window.roc3d?.me?.ready&&roc3d.ow()?.story&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
 wait('!roc3d.travel()',180000)
 print('world ready',flush=True)
def info():return page.evaluate('()=>{const l=roc3d.ow().story;return {stage:l.story.stage,target:l.target(),state:l.story.state,mission:l.story.mission?.id}}')
def loc():return page.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,driving:roc3d.ow().driving})')
def phone():
 if not page.evaluate('roc3d.ow().story.phoneOpen'):key('k');page.wait_for_selector('#story-phone:not([hidden])')
def mission_phone():
 phone()
 if page.locator('[data-arg=mission]').count():page.locator('[data-arg=mission]').first.click()
 page.wait_for_selector('#story-phone:not([hidden])')
def close_phone():
 if page.evaluate('roc3d.ow().story.phoneOpen'):key('k');page.wait_for_selector('#story-phone',state='hidden')
def travel(x,y):
 cur=loc()
 if cur['driving']:
  key('e');wait('!roc3d.ow().driving&&!roc3d.ow().carAction',90000)
 if math.hypot(cur['x']-x,cur['y']-y)<90:return
 page.evaluate('([x,y])=>roc3d.respawnAt({x,y,name:"QA regional transfer"},["QA regional transfer"])',[x,y]);wait('roc3d.me.ready&&!roc3d.travel()',180000);page.wait_for_timeout(500)
def place(x,y,heading=None,radius=2.4):
 return page.evaluate('''([x,y,h,max])=>{const r=roc3d,o=r.ow(),m=r.me;for(let radius=0;radius<=max;radius+=.2)for(let i=0;i<16;i++){const a=x+Math.cos(i*Math.PI/8)*radius,b=y+Math.sin(i*Math.PI/8)*radius,z=r.walkGround(a,b);if(o.nav.walkable(a,b)&&Number.isFinite(z)&&!r.characterSolid(a,b,z)){Object.assign(m,{x:a,y:b,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,...(h===null?{}:{heading:h})});if(h!==null){r.cam.yaw=h-Math.PI/2;r.rig.touched(performance.now())}r.keys.clear();return {x:a,y:b,z};}}throw Error('No safe loaded test position');}''',[x,y,heading,radius])
def indoor_active():return page.evaluate('roc3d.storyInterior()?.active===true')
def room_position():return page.evaluate('roc3d.storyInterior().position')
def walk_room(target):
 # Plan on exact pure swept capsule rules, then traverse every segment via
 # normal keyboard input. No indoor state/position injection or warp.
 start=room_position();travelled=0
 for attempt in range(5):
  if math.hypot(start['x']-target['x'],start['z']-target['z'])<.68 and abs(start['y']-target['y'])<.3:break
  path=page.evaluate("""async target=>{const r=roc3d.storyInterior(),p=r.position,{STORY_INTERIORS,moveInterior}=await import('./story_interior_core.js'),layout=STORY_INTERIORS[r.id],hidden=r.stats().hidden,step=.30,q=[{...p,path:[]}],seen=new Set();const key=a=>Math.round((a.x-p.x)/step)+':'+Math.round((a.z-p.z)/step)+':'+Math.round(a.y*100);seen.add(key(p));for(let i=0;i<q.length;i++){const a=q[i];if(Math.hypot(a.x-target.x,a.z-target.z)<.55&&Math.abs(a.y-target.y)<.22){let path=[];for(const t of a.path){const prev=path.at(-1);if(prev?.dir===t.dir)path[path.length-1]=t;else path.push(t);}return path;}for(const [dx,dz,dir] of [[step,0,'d'],[-step,0,'a'],[0,step,'w'],[0,-step,'s']]){const b=moveInterior(layout,a,dx,dz,{hidden});if(Math.hypot(b.x-a.x,b.z-a.z)<.25)continue;const k=key(b);if(seen.has(k))continue;seen.add(k);q.push({...b,path:[...a.path,{x:b.x,y:b.y,z:b.z,dir}]});}}throw Error('No continuous safe interior route to target');}""",target)
  for t in path:
   before=room_position();axis='x' if t['dir'] in ('a','d') else 'z';direction=1 if t['dir'] in ('d','w') else -1
   if direction*(t[axis]-before[axis])<.12:continue
   k=({'w':'s','s':'w','a':'d','d':'a'} if abs(math.cos(before.get('yaw',0))+1)<.01 else {}).get(t['dir'],t['dir']);page.keyboard.down(k)
   try:
    wait('v=>{const p=roc3d.storyInterior().position;return p&&v.direction*(v.target-p[v.axis])<.14}',max(6000,int(abs(t[axis]-before[axis])*1650+3500)),arg={'direction':direction,'axis':axis,'target':t[axis]})
   except Exception:
    print('indoor leg retry',t,room_position(),flush=True)
   finally:page.keyboard.up(k)
   after=room_position();travelled+=math.hypot(after['x']-before['x'],after['z']-before['z'])
  start=room_position()
 else:raise AssertionError(('Indoor objective did not become reachable',target,start))
 report['indoorWalks'].append({'room':page.evaluate('roc3d.storyInterior().id'),'meters':travelled,'end':start});print('indoor meters',travelled,'floor',start['y'],flush=True)
def exit_room():
 if not indoor_active():return
 close_phone();before=info()['state'];entry=page.evaluate("async()=>{const r=roc3d.storyInterior(),{STORY_INTERIORS}=await import('./story_interior_core.js');return STORY_INTERIORS[r.id].entry}")
 walk_room(entry);key('e');wait('!roc3d.storyInterior().active',15000)
 assert info()['state']==before,'Exiting room must not advance story'
 assert page.evaluate('!document.getElementById("minimap").getAttribute("aria-label").startsWith("Interior minimap:")&&document.getElementById("ow-status").style.display!=="none"'),'Exterior HUD and minimap must restore'
 progress({'doorExit':True,'outdoor':loc()})
def depot_inside():
 return page.evaluate('()=>{const r=roc3d,m=r.me;return !!r.rsf?.().height(m.x,m.y,m.z)}') if page.evaluate('!!roc3d.rsf') else False
def depot_world(u,v):
 return page.evaluate("async p=>(await import('./rsf_physical_core.js')).toDepotWorld(...p)",[u,v])
def depot_walk(tx,ty,goal=.85):
 # Search actual world capsule collision through a local metric grid, then
 # use ordinary W movement. Stop on crossing the target's movement plane
 # (not a sub-frame radius), so a slow renderer cannot overshoot a short leg.
 start=loc();travelled=0
 def leg(t,stop=.13):
  p=loc();dx=t['x']-p['x'];dy=t['y']-p['y'];d=math.hypot(dx,dy)
  if d<.18:return True
  yaw=math.atan2(-dx,dy);page.evaluate('a=>{roc3d.cam.yaw=a;roc3d.rig.touched(performance.now())}',yaw)
  page.keyboard.down('w')
  ok=True
  try:wait('p=>{const m=roc3d.me;return (p.x-m.x)*p.dx+(p.y-m.y)*p.dy<=p.stop||Math.hypot(m.x-p.x,m.y-p.y)<.26}',max(4500,int(d*2600+2000)),arg={'x':t['x'],'y':t['y'],'dx':dx/d,'dy':dy/d,'stop':stop})
  except Exception:ok=False;print('depot leg retry',t,loc(),flush=True)
  finally:page.keyboard.up('w')
  after=loc();return ok and abs((after['x']-t['x'])*dy/d-(after['y']-t['y'])*dx/d)<.40
 for attempt in range(8):
  if math.hypot(start['x']-tx,start['y']-ty)<goal:break
  clear=page.evaluate("""target=>{const r=roc3d,m=r.me,dx=target[0]-m.x,dy=target[1]-m.y,d=Math.hypot(dx,dy);for(let i=0;i<=Math.ceil(d/.16);i++){const t=Math.min(1,i*.16/Math.max(.01,d)),x=m.x+dx*t,y=m.y+dy*t,z=r.walkGround(x,y);if(r.characterSolid(x,y,z))return false;}return true;}""",[tx,ty])
  if clear:path=[{'x':tx,'y':ty}]
  else:path=page.evaluate("""async target=>{const r=roc3d,m=r.me,{toDepotLocal,toDepotWorld}=await import('./rsf_physical_core.js'),p=toDepotLocal(m.x,m.y),step=.34,q=[{u:p[0],v:p[1],path:[]}],seen=new Set(['0:0']);for(let i=0;i<q.length;i++){const a=q[i],[x,y]=toDepotWorld(a.u,a.v);if(Math.hypot(x-target[0],y-target[1])<target[2]*.8){const path=[];for(const n of a.path){if(path.at(-1)?.dir===n.dir)path[path.length-1]=n;else path.push(n);}return path;}for(let k=0;k<4;k++){const d=[[step,0],[-step,0],[0,step],[0,-step]][k],u=a.u+d[0],v=a.v+d[1];if(u<-.5||u>18.5||v< -3.6||v>18)continue;const key=Math.round((u-p[0])/step)+':'+Math.round((v-p[1])/step);if(seen.has(key))continue;const [wx,wy]=toDepotWorld(u,v),[mx,my]=toDepotWorld((a.u+u)/2,(a.v+v)/2),z=r.walkGround(wx,wy),mz=r.walkGround(mx,my);if(r.characterSolid(wx,wy,z)||r.characterSolid(mx,my,mz))continue;seen.add(key);q.push({u,v,path:[...a.path,{dir:k,x:wx,y:wy}]});}}throw Error('No actual collision-safe depot path');}""",[tx,ty,goal])
  for t in path:
   p=loc();ok=leg(t);after=loc();travelled+=math.hypot(after['x']-p['x'],after['y']-p['y'])
   if not ok:break
  start=loc()
 else:raise AssertionError(('Physical depot objective unreachable',tx,ty,start))
 report['indoorWalks'].append({'room':'depot','physical':True,'meters':travelled,'end':start})
def at_target():
 t=info()['target'];
 if indoor_active() and not t:exit_room();t=info()['target']
 if depot_inside() and not t.get('physical') and not t.get('physicalEntrance'):
  depot_walk(*depot_world(9,-3.1),goal=.55);assert not depot_inside(),'Walk physically outside before next regional transfer'
 if t.get('physicalEntrance'):
  travel(t['x'],t['y']);wait('roc3d.rsf().ready()&&!roc3d.travel()')
  p=page.evaluate("async()=>{const m=await import('./rsf_physical_core.js');const [x,y]=m.toDepotWorld(9,-3.2);return{x,y,a:m.RSF.angle}}")
  page.evaluate("p=>{const r=roc3d,m=r.me,z=r.walkGround(p.x,p.y);if(r.characterSolid(p.x,p.y,z))throw Error('Unsafe exterior test approach');Object.assign(m,{x:p.x,y:p.y,z,drawZ:z,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:p.a+Math.PI/2});r.cam.yaw=p.a;r.rig.touched(performance.now());}",p)
  before=info()['state'];page.keyboard.down('w')
  try:wait('roc3d.ow().story.target()?.physical===true',25000)
  finally:page.keyboard.up('w')
  assert not indoor_active() and info()['state']==before;report['rooms'].append('depot');shot('room-depot-physical');t=info()['target']
 if t.get('physical'):
  depot_walk(t['x'],t['y']);return t
 if t.get('inside'):
  walk_room({'x':t['x'],'z':-t['y'],'y':t['z']});return t
 travel(t['x'],t['y'])
 wait('()=>{const l=roc3d.ow().story,t=l.target();return t&&Number.isFinite(t.z)}',90000)
 t=info()['target'];h=t['site']['heading'];
 if t.get('interiorEntrance'):
  before=info()['state'];place(t['x'],t['y'],h,1.3);key('e');wait('roc3d.storyInterior().active',15000)
  assert info()['state']==before,'Door entry cannot advance story'
  assert page.evaluate('roc3d.storyInterior().stats().localMap===true&&document.getElementById("ow-status").style.display==="none"'),'Local minimap must replace stale exterior HUD'
  name=page.evaluate('roc3d.storyInterior().id');report['rooms'].append(name);shot('room-'+name+'-'+str(len(report['rooms'])))
  # Test actual front-wall collision once: walk into the wall through normal input.
  if name=='home' and report['rooms'].count(name)==1:
   page.keyboard.down('s');page.wait_for_timeout(1200);page.keyboard.up('s');p=room_position();assert p['z']>=.43 and p['z']<1.2,p;record('actualWallStop',p)
  t=info()['target'];assert t['inside'];walk_room({'x':t['x'],'z':-t['y'],'y':t['z']});return t
 if info()['stage']['type']=='work':
  for sign in [1,-1]:
   try:place(t['x']-math.sin(h)*1.7*sign,t['y']+math.cos(h)*1.7*sign,h+sign*math.pi/2,.4);break
   except Exception:continue
  else:place(t['x'],t['y'],h,1.3)
 else:place(t['x'],t['y'],h,1.3)
 page.wait_for_timeout(250);return t

def advanced(before):
 wait('p=>{const s=roc3d.ow().story.story.state;return s.index>p.index||s.step>p.step||s.work>p.work}',240000,arg=before)

def reload_title(mission,accept=False):
 page.reload(wait_until='domcontentloaded',timeout=120000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click();page.wait_for_selector(f'[data-mission="{mission}"][data-state=current]');page.locator(f'[data-mission="{mission}"]').click();ready();wait('roc3d.ow().story.enabled');
 if accept:
  mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active');wait('roc3d.me.ready&&!roc3d.travel()',180000)

# Position only the existing assigned vehicle in a safe approach from the real
# mapped route. Its token/health/physics and entry are untouched. Then drive it.
def drive_target(t):
 travel(t['x'],t['y']);
 state=info()['state'];
 # If the holder isn't currently rendered/placed (e.g. reload in another tile),
 # request the actual guarded story loan rather than manipulating ownership.
 if not page.evaluate('roc3d.ow().car.placed') or state.get('vehicleToken') and not page.evaluate('t=>roc3d.ow().car.storyToken===t',state['vehicleToken']):
  place(t['site']['walk'][0],t['site']['walk'][1],t['site']['heading'],2.4);mission_phone();page.get_by_role('button',name='Request nearby loan vehicle',exact=True).click();wait('!roc3d.ow().story.phoneOpen',35000)
 # The depicted player vehicle exists with its production token. Find a clear
 # mapped road approach 18–26m from objective, not inside its 14m arrival radius.
 skipped=[]
 inline=os.environ.get('ROC_QA_EXPANDED')=='1' and state['index']==2 and state['step']==7
 for attempt in range(6):
  park=page.evaluate('''async ({t,skip,inline})=>{const r=roc3d,o=r.ow(),c=o.car,m=r.me,{hullRing}=await import('./collision_core.js'),{footprint,vehicleGroundContact}=await import('./vehicle_physics.js');const shape=o.vehicleCollisionShapes(c.x,c.y,c.z??m.z,null,true).find(v=>v.physicsKey==='own');const dims=shape?.physicsPose?.dims;if(!dims)throw Error('Holder dimensions unavailable');const z0=m.z;
  const env={loaded:(a,b)=>r.chunks.get('256:'+Math.floor(a/256)+':'+Math.floor(b/256))?.group!=null,vehicleGroundAt:r.vehicleGroundAt,railBlocks:r.water.railBlocks,waterAt:r.water.waterAt,colliderHit:r.colliderHit};const ok=(x,y,h,span)=>{let z=r.vehicleGroundAt(x,y,z0+.6);if(!Number.isFinite(z)||r.water.waterAt(x,y))return false;for(let i=0;i<=span;i+=1){const X=x+Math.cos(h)*i,Y=y+Math.sin(h)*i,g=r.vehicleGroundAt(X,Y,z+.6),origin={x:X,y:Y,z:g};if(!Number.isFinite(g)||Math.abs(g-z)>.6||footprint(X,Y,h,dims,.06).some(([a,b])=>vehicleGroundContact(a,b,origin,env))||r.vehicleHullHit(hullRing(X,Y,h,dims),g+.05,g+(dims.height||1.53)))return false;z=g;}return true;};
  for(const reverse of (t.site.street.includes('Rossman Drive')?[Math.PI,0]:[0,Math.PI]))for(const d of (inline?[75,65,55,45,35,26,22]:[22,20,24,18,26]))for(const off of (inline||t.site.street.includes('Rossman Drive')?[1.8,0,-1.8,2.8,-2.8]:[0,1.8,-1.8,2.8,-2.8])){const h=t.site.heading+reverse,x=t.x-Math.cos(h)*d+Math.sin(h)*off,y=t.y-Math.sin(h)*d-Math.cos(h)*off,z=r.vehicleGroundAt(x,y,z0+.6);if(!ok(x,y,h,d-8))continue;for(const side of [1,-1]){if(skip.some(q=>Math.hypot(q.x-x,q.y-y)<.1&&Math.abs(q.h-h)<.01&&q.side===side))continue;const q=dims.width/2+1.25,a=x-Math.sin(h)*q*side,b=y+Math.cos(h)*q*side,g=r.walkGround(a,b,z+.6);if(!Number.isFinite(g)||Math.abs(g-z)>.6||r.characterSolid(a,b,g,{includeOccupied:true}))continue;Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0});Object.assign(m,{x:a,y:b,z:g,drawZ:g,vx:0,vy:0,vz:0,speed:0,grounded:true,heading:h-side*Math.PI/2});r.cam.yaw=m.heading-Math.PI/2;r.rig.touched(performance.now());r.keys.clear();return {d:Math.hypot(x-t.x,y-t.y),x,y,z,h,player:[a,b],side,token:c.storyToken};}}throw Error('No collision-safe short drive fixture near authored road: '+t.site.label); }''',{'t':t,'skip':skipped,'inline':inline})
  page.wait_for_timeout(350);close_phone();key('e')
  try:
   wait('roc3d.ow().driving&&roc3d.ow().car.engine',25000);break
  except Exception:
   detail=page.evaluate('()=>({player:{x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,action:roc3d.me.action?.kind},car:{x:roc3d.ow().car.x,y:roc3d.ow().car.y,z:roc3d.ow().car.z,kind:roc3d.ow().car.kind,engine:roc3d.ow().car.engine,fuel:roc3d.ow().car.fuelLitres,placed:roc3d.ow().car.placed},driving:roc3d.ow().driving,action:!!roc3d.ow().carAction,auto:roc3d.ow().autoMove,phone:roc3d.ow().story.phoneOpen,text:document.body.innerText.slice(-400)})');progress({'entryRetry':attempt,'fixture':park,'detail':detail});shot('entry-retry-'+str(state['index'])+'-'+str(state['step'])+'-'+str(attempt));skipped.append(park)
   if detail['driving']:raise AssertionError(('Normal entry completed but engine did not start',detail))
   if detail['action']:wait('!roc3d.ow().carAction',20000)
   if detail['auto']:key('e')
   if detail['phone']:close_phone()
 else:raise AssertionError('No normal door entry across six safe short-drive approaches')
 assert info()['stage']['type']=='drive','entry must not complete the actual drive objective'
 before=info()['state'];
 if inline:
  # Start the actual short transfer while speech is playing. Waiting parked
  # on a centerline creates an artificial traffic jam. Keep deliberate low
  # rolling speed via real key presses, and do not reach the 14m goal before
  # the four optional voice cues have naturally ended.
  wait('roc3d.ow().story.inlineVoice?.voiceTime>.04',45000);voice_start=page.evaluate('()=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y})');deadline=time.monotonic()+150
  while page.evaluate('roc3d.ow().story.story.state.voiceProgress?.drive||0')<4:
   assert time.monotonic()<deadline,'Optional return dialogue did not complete'
   progress_now=page.evaluate('t=>({distance:Math.hypot(roc3d.ow().car.x-t.x,roc3d.ow().car.y-t.y),speed:roc3d.ow().carLinearSpeed})',t);distance,speed=progress_now['distance'],progress_now['speed']
   k='w' if distance>20 and speed<3.2 else ' ' if distance<18 and speed>.4 else None
   if k:page.keyboard.down(k)
   try:page.wait_for_timeout(300)
   finally:
    if k:page.keyboard.up(k)
  voice_end=page.evaluate('()=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y})');assert math.dist([voice_start['x'],voice_start['y']],[voice_end['x'],voice_end['y']])>2,'Optional dialogue must play while actually traversing the road';record('canonicalReturnVoice',{**page.evaluate('roc3d.ow().story.story.state.voiceProgress'),'metersDuringDialogue':math.dist([voice_start['x'],voice_start['y']],[voice_end['x'],voice_end['y']]),'fixtureDistance':park['d']})
 if before['index']>=1 and not (before['index']==1 and before['step']==0):
  wait('roc3d.scene.getObjectByName("story-passenger-nico")?.visible===true',10000)
 start=voice_start if inline else page.evaluate('()=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y,z:roc3d.ow().car.z})');progress({'driveStart':park,'position':start})
 # Closed-loop real keyboard throttle/coast/brake. The former full-W
 # shortcut overshot the arrival ring when extended for optional dialogue.
 deadline=time.monotonic()+90;last=None;best=float('inf');stall=0
 try:
  while info()['state']['index']==before['index'] and info()['state']['step']==before['step']:
   pos=page.evaluate('''t=>{const o=roc3d.ow(),c=o.car,dx=t.x-c.x,dy=t.y-c.y;return {distance:Math.hypot(dx,dy),speed:o.carLinearSpeed,heading:c.heading,x:c.x,y:c.y,forward:dx*Math.cos(c.heading)+dy*Math.sin(c.heading),turn:Math.atan2(dy,dx)-c.heading}}''',t)
   if pos['distance']<best-.2:best=pos['distance'];stall=time.monotonic()
   if time.monotonic()>deadline or stall and time.monotonic()-stall>25:raise AssertionError(('Slow physical approach stalled',pos))
   if pos['distance']<=11.5:keys=[' ']
   elif pos['forward']<0:keys=['s'] if pos['speed']<3 else [' ']
   else:
    # Moderate speed prevents overshooting; mild steering only if the actual
    # vehicle heading has deflected from its verified authored road approach.
    keys=['w'] if pos['speed']<3.2 else []
    turn=math.atan2(math.sin(pos['turn']),math.cos(pos['turn']))
    if pos['speed']>0.5 and abs(turn)>.14:keys.append('a' if turn>0 else 'd')
   for k in keys:page.keyboard.down(k)
   try:page.wait_for_timeout(250)
   finally:
    for k in keys:page.keyboard.up(k)
  page.keyboard.down(' ')
  try:wait('roc3d.ow().carLinearSpeed<.25',30000)
  finally:page.keyboard.up(' ')
  progress({'actualArrival':page.evaluate('t=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y,z:roc3d.ow().car.z,speed:roc3d.ow().carLinearSpeed,distance:Math.hypot(roc3d.ow().car.x-t.x,roc3d.ow().car.y-t.y)})',t)})
 except Exception:
  detail=page.evaluate('''t=>{const r=roc3d,o=r.ow(),c=o.car;return {target:[t.x,t.y],car:{x:c.x,y:c.y,z:c.z,heading:c.heading,speed:c.speed,health:c.health,engine:c.engine},distance:Math.hypot(c.x-t.x,c.y-t.y),ground:r.vehicleGroundAt(c.x,c.y,c.z+.6),surface:r.audioSurfaceAt(c.x,c.y,c.z),keys:[...r.keys],state:o.story.story.state,phone:o.story.phoneOpen,driving:o.driving,colliders:o.vehicleCollisionShapes(c.x,c.y,c.z,null,true).filter(q=>q.physicsKey!=='own').map(q=>({key:q.physicsKey,pose:q.physicsPose})).slice(0,8)}}''',t);progress({'driveFailure':detail});shot('drive-failure');raise
 end=page.evaluate('()=>({x:roc3d.ow().car.x,y:roc3d.ow().car.y,token:roc3d.ow().car.storyToken})');moved=math.dist([start['x'],start['y']],[end['x'],end['y']]);assert moved>3,moved
 report['drives'].append({'mission':before['index']+1,'step':before['step'],'meters':moved,'token':end['token'],'fixture':park});print('drive meters',moved,flush=True)
 if len(report['drives']) in (1,3,5,8,12,15):shot('drive-'+str(len(report['drives'])))
  # Door clearance and stopping are production requirements. If a real traffic
 # obstruction occupies the door, creep forward and stop normally before retry.
 for attempt in range(4):
  key('e')
  try:wait('!roc3d.ow().driving&&!roc3d.ow().carAction',9000);break
  except Exception:
   print('exit retry',attempt,page.evaluate('()=>({driving:roc3d.ow().driving,speed:roc3d.ow().carLinearSpeed,action:!!roc3d.ow().carAction,text:document.body.innerText.slice(-300)})'),flush=True)
   if not page.evaluate('roc3d.ow().driving'):continue
   page.keyboard.down('w');page.wait_for_timeout(800);page.keyboard.up('w');page.keyboard.down(' ');wait('roc3d.ow().carLinearSpeed<.25',30000);page.keyboard.up(' ')
 else:raise AssertionError('No successful normal vehicle exit after stopping and repositioning')
 # Rossman Drive is a true outdoor lot. From the real vehicle door,
 # walk to the interaction point without repositioning the actor.
 if os.environ.get('ROC_QA_MARIO')=='1' and 'Rossman Drive' in t['site']['street'] and not report.get('marioLawnWalk'):
  lawn=page.evaluate('''()=>{const r=roc3d,c=r.chunks.get('256:27:12'),cars=c?.group?.userData?.marioLawnCars||[];return {cars,solid:cars.map(o=>r.characterSolid(o.x,o.y,r.walkGround(o.x,o.y),{includeOccupied:true})),house:c?.colliders?.some(c=>c.f?.id==='msft-global-6083fb436a5d35d46cb1')}}''')
  assert lawn['house'] and len(lawn['cars'])==2 and all(lawn['solid']),lawn
  q=info()['target'];assert q and 'Rossman Drive' in q['site']['street'],q
  start=loc();before=math.dist([start['x'],start['y']],[q['x'],q['y']]);deadline=time.monotonic()+55
  while math.dist([loc()['x'],loc()['y']],[q['x'],q['y']])>2.4:
   assert time.monotonic()<deadline,('Real walking to Mario stalled',loc(),q,lawn)
   # Navigate around parked hulls and the curb using collision-aware
   # waypoints. Only camera direction and actual W input move the player.
   route=page.evaluate('''async t=>{const r=roc3d,o=r.ow(),{Nav}=await import('./gameplay.js');const n=new Nav((a,b)=>!o.nav.walkable(a,b)||r.characterSolid(a,b,r.walkGround(a,b),{includeOccupied:true}),{cell:.65,margin:12});return n.path(r.me.x,r.me.y,t.x,t.y)}''',q)
   if not route:page.wait_for_timeout(250);continue
   pos=loc();n=next((w for w in route if math.dist([pos['x'],pos['y']],[w['x'],w['y']])>.55),q)
   page.evaluate('''t=>{const r=roc3d,h=Math.atan2(t.y-r.me.y,t.x-r.me.x);r.cam.yaw=h-Math.PI/2;r.rig.touched(performance.now())}''',n)
   page.keyboard.down('w');page.wait_for_timeout(300);page.keyboard.up('w')
  end=loc();dist=math.dist([end['x'],end['y']],[start['x'],start['y']])
  assert before<=3.6 or dist>1,('No real walk movement',start,end,q)
  record('marioLawnWalk',{'meters':dist,'start':start,'end':end,'lawn':lawn})
  # Render normally for a short actual camera settling window (the replay
  # harness suppresses expensive software WebGL draws between screenshots).
  page.evaluate('''()=>{const r=roc3d,h=Math.atan2(3214.33-r.me.y,7029.46-r.me.x);r.cam.yaw=h-Math.PI/2;r.rig.touched(performance.now());r.renderer.render=r.renderer.__qaDraw}''')
  try:page.wait_for_timeout(2300);shot('mario-rossman-lawn')
  finally:page.evaluate('()=>{roc3d.renderer.render=()=>{}}')

# Keep all gameplay input via the actual key/mouse binding and wait for core
# changes. Arrange only the QA camera/player position on collision-free ground.
def fight(t,old):
 at_target();wait('!!roc3d.ow().story.encounter',90000)
 for _ in range(14):
  now=info();
  if not now['stage'] or now['stage']['type']!='fight':break
  if now['state']['work']>=now['stage']['count']:
   wait('roc3d.ow().story.story.stage?.type!=="fight"',40000);break
  wait('!!roc3d.ow().story.encounter',30000)
  p=page.evaluate('roc3d.ow().story.encounter');h=t['site']['heading'];q=place(p['x']-math.cos(h)*1.25,p['y']-math.sin(h)*1.25,h,0.6)
  page.evaluate('p=>{const r=roc3d,m=r.me;m.heading=Math.atan2(p.y-m.y,p.x-m.x);r.cam.yaw=m.heading-Math.PI/2}',p)
  key('j')
  try:wait('p=>{const s=roc3d.ow().story.story.state;return s.step>p.step||s.work>p.work||s.fightHits>p.fightHits}',9000,arg=now['state'])
  except Exception:print('attack retry',flush=True)
  page.wait_for_timeout(650)
  if now['state']['work']==0:shot('fight-'+str(old['index']+1)+'-'+str(old['step']))
 if page.evaluate('!!document.pointerLockElement'):page.evaluate('document.exitPointerLock()')
 advanced(old)

def isolated_replay(mid):
 assert page.locator('[data-state=complete]').count()==5
 history=page.evaluate('()=>Object.fromEntries(["roc.story.act1.v1","roc.wallet.v1","roc.save.v1","roc.side.missions.v1","roc.story.v1","roc.social.v1"].map(k=>[k,localStorage.getItem(k)]))')
 if replay_only:assert history=={k:resume.get(k) for k in history},'The completed campaign must load byte-for-byte from its genuine previous QA save'
 page.locator(f'[data-mission="{mid}"]').click();ready();wait('roc3d.ow().story.enabled');mission_phone();assert page.get_by_role('button',name='Accept mission').count();page.get_by_role('button',name='Accept mission').click();wait('roc3d.ow().story.story.state.active');assert info()['mission']==mid;assert page.evaluate('roc3d.ow().story.story.mission.reward')==0;shot(f'isolated-replay-{mid}-start')
 while info()['stage']:
  a=info();q=a['stage'];old=a['state'];close_phone()
  if indoor_active() and not a['target']:exit_room();a=info()
  print('replay begin',mid,old['step'],old['work'],q['type'],q['text'],flush=True)
  if q['type']=='drive':drive_target(a['target'])
  elif q['type']=='fight':fight(a['target'],old)
  else:
   at_target();key('e')
   if q['type']=='talk':
    page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');voiced(mid,old['step']);shot(f'replay-{mid}-talk-{old["step"]}')
    advanced(old)
   elif q['type']=='call':
    page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');voiced(mid,old['step']);shot(f'replay-{mid}-call-{old["step"]}');advanced(old)
   elif q['type']=='scene':
    page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');i=0
    while page.evaluate('roc3d.ow().story.cinematic.active'):
     voiced(mid,old['step'],i);shot(f'replay-{mid}-scene-{i}');ck=page.evaluate('roc3d.ow().story.cinematic.debug.key');wait('k=>!roc3d.ow().story.cinematic.active||roc3d.ow().story.cinematic.debug.key!==k',240000,arg=ck);i+=1
    assert i in (2,3)
   elif q['type']=='vehicle':
    for attempt in range(5):
     try:wait('p=>roc3d.ow().story.story.state.step>p.step',4000,arg=old);break
     except Exception:at_target();key('e')
    else:raise AssertionError('Isolated replay vehicle assignment refused five ordinary attempts')
   advanced(old)
  assert not page.evaluate('roc3d.ow().story.cinematic.active')
  progress({'replay':mid,'step':old['step'],'work':old['work'],'type':q['type'],'next':info()['state']['step']})
 assert info()['state']['index']==1;exit_room()
 now=page.evaluate('()=>Object.fromEntries(["roc.story.act1.v1","roc.wallet.v1","roc.save.v1","roc.side.missions.v1","roc.story.v1","roc.social.v1"].map(k=>[k,localStorage.getItem(k)]))')
 assert now==history,'Isolated replay modified a persisted game save'
 record('replayIsolation',{'mission':mid,'pass':True,'savedKeys':list(history),'byteIdentical':True});shot(f'isolated-replay-{mid}-complete')

try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome');browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);page=browser.new_page(viewport={'width':1024,'height':700},device_scale_factor=1);page.set_default_timeout(65000);page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
  print('browser launched',flush=True);
  if resume:page.add_init_script(script='if (!localStorage.getItem("roc.story.act1.v1")) { for (const [k,v] of Object.entries('+json.dumps(resume)+')) localStorage.setItem(k,v); }')
  page.goto(url,wait_until='commit',timeout=120000);print('page committed',flush=True);wait('window.roc3d?.renderer',180000);page.evaluate('()=>{const r=roc3d.renderer;if(!r.__qaDraw){r.__qaDraw=r.render.bind(r);r.render=()=>{}}}');page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);print('title ready',flush=True);page.locator('#gs-play').click()
  if replay_only:
   page.wait_for_selector('[data-mission="5"][data-state=complete]');assert page.locator('[data-state=complete]').count()==5;shot('completed-title-menu');isolated_replay(replay_only);assert not errors,errors;record('result','PASS');browser.close();sys.exit(0)
  page.wait_for_selector(f'[data-mission="{first_mission}"][data-state=current]');shot('act-one-menu');assert page.locator(f'[data-mission="{first_mission+1}"]').is_disabled();page.locator(f'[data-mission="{first_mission}"]').click();ready();
  baseline=page.evaluate('()=>({cash:roc3d.ow().police.cash,earned:roc3d.ow().story.story.state.earned,legacy:localStorage.getItem("roc.story.v1"),side:localStorage.getItem("roc.side.missions.v1")})');record('baseline',baseline)
  mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active');wait('roc3d.me.ready&&!roc3d.travel()',180000)
  if first_mission==1:
   wait('roc3d.storyInterior().stats()?.waking===true||roc3d.storyInterior().stats()?.woke===true',240000)
   shot('wake-in-bed');wait('roc3d.storyInterior().stats()?.woke===true&&!roc3d.storyInterior().stats()?.waking',120000)
   if os.environ.get('ROC_QA_EXPANDED')=='1':assert page.evaluate('roc3d.ow().story.story.state.voiceProgress?.wake===4');record('canonicalWakeVoice',page.evaluate('roc3d.ow().story.story.state.voiceProgress'))
   assert info()['state']['step']==0 and indoor_active();shot('wakeup-handed-back');record('freshWake',page.evaluate('roc3d.storyInterior().stats()'));report['rooms'].append('home')
  for mid in range(first_mission,6):
   assert info()['mission']==mid,(mid,info());checkpoint_done=False
   while info()['mission']==mid and info()['stage']:
    a=info();q=a['stage'];old=a['state'];typ=q['type'];close_phone();
    if indoor_active() and not a['target']:exit_room();a=info()
    t=a['target'];print('begin',mid,old['step'],old['work'],typ,q['text'],flush=True)
    if typ=='drive':drive_target(t)
    elif typ=='fight':fight(t,old)
    else:
     t=at_target();key('e')
     if typ=='talk':
      page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');voiced(mid,old['step']);shot(f'm{mid}-talk-{old["step"]}')
      if mid==1 and old['step']==0:
       before=info()['state'];pos=room_position();page.locator('[data-action=cut-pause]').click();tm=page.evaluate('roc3d.ow().story.cinematic.debug.voiceTime');page.wait_for_timeout(200);assert abs(page.evaluate('roc3d.ow().story.cinematic.debug.voiceTime')-tm)<.05
       page.locator('[data-action=cut-replay]').click();voiced(mid,old['step']);key('Escape');assert before==info()['state'];assert math.dist([room_position()[k] for k in ['x','y','z']],[pos[k] for k in ['x','y','z']])<.04
       key('e');page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');voiced(mid,old['step']);record('cinematicPauseReplayExit','restored room and checkpoint unchanged')
      advanced(old)
     elif typ=='call':
      page.wait_for_selector('#story-phone:not([hidden])');
      page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');voiced(mid,old['step']);shot(f'm{mid}-call');advanced(old)
     elif typ=='scene':page.wait_for_selector('#story-phone.roc-cutscene-ui:not([hidden])');i=0
     if typ=='scene':
      while page.evaluate('roc3d.ow().story.cinematic.active'):
       voiced(mid,old['step'],i);shot(f'm{mid}-scene-{i}');ck=page.evaluate('roc3d.ow().story.cinematic.debug.key');wait('k=>!roc3d.ow().story.cinematic.active||roc3d.ow().story.cinematic.debug.key!==k',240000,arg=ck);i+=1
      assert i in (2,3),f'Unexpected cinematic page count: {i}'
     if typ=='vehicle':
      # AssignStoryVehicle is the real gate; if it refuses, this is a real bug.
      for attempt in range(5):
       try:wait('p=>roc3d.ow().story.story.state.step>p.step',4000,arg=old);break
       except Exception:
        detail=page.evaluate('()=>({x:roc3d.me.x,y:roc3d.me.y,z:roc3d.me.z,action:roc3d.me.action?.kind,busy:!!roc3d.ow().carAction,driving:roc3d.ow().driving,phone:roc3d.ow().story.phoneOpen,target:roc3d.ow().story.target(),text:document.body.innerText.slice(0,600)})');progress({'assignmentRetry':attempt,'mission':mid,'step':old['step'],'detail':detail});
        if detail['phone']:close_phone()
        if detail['driving']:key('e');wait('!roc3d.ow().driving&&!roc3d.ow().carAction',12000)
        at_target();key('e')
      else:raise AssertionError('No guarded vehicle assignment after five normal attempts')
      assert page.evaluate('()=>roc3d.ow().car.storyToken')==q['token'];shot(f'm{mid}-vehicle-{old["step"]}')
     elif typ=='work' and old['work']==0:shot(f'm{mid}-work-{old["step"]}')
     advanced(old)
    p=info()['state'];assert not page.evaluate('roc3d.ow().story.cinematic.active');progress({'mission':mid,'step':old['step'],'work':old['work'],'type':typ,'next':p['step'],'index':p['index']})
    if os.environ.get('ROC_QA_DRIVE_ONLY')=='1':assert mid==2 and old['step']==0 and p['step']==1 and not errors;record('result','PASS');browser.close();sys.exit(0)
    if mid==1 and old['step']==4 and depot_inside() and p['active']:
     # Let normal locomotion finish before saving, then compare against the
     # actual persisted position (not a pre-save frame sampled while moving).
     wait('Math.abs(roc3d.me.speed||0)<.025&&Math.hypot(roc3d.me.vx||0,roc3d.me.vy||0)<.04',10000)
     state=p.copy();saved=page.evaluate("""()=>{const r=roc3d;if(!r.writeSave())throw Error('physical world save refused');return JSON.parse(localStorage.getItem('roc.save.v1'))}""")
     assert not saved.get('storyInterior') and not saved['driving'],saved
     before=saved['player'];reload_title(mid);after=loc();now=info()['state']
     assert (now['index'],now['step'],now['work'])==(state['index'],state['step'],state['work'])
     assert not indoor_active() and math.hypot(before['x']-after['x'],before['y']-after['y'])<.045 and abs(before['z']-after['z'])<.10,(before,after);record('physicalDepotReload',{'saved':before,'restored':after})
    if not checkpoint_done and p['active'] and (indoor_active() or mid==4 and p['step']>=2):
     checkpoint_done=True;before=p.copy();inside_before=room_position() if indoor_active() else None;room_id=page.evaluate('roc3d.storyInterior().id') if inside_before else None
     page.evaluate('roc3d.writeSave()');reload_title(mid);after=info()['state'];assert (before['index'],before['step'],before['work'],before.get('vehicleToken'))==(after['index'],after['step'],after['work'],after.get('vehicleToken'));record(f'checkpointReload{mid}',after)
     if inside_before:
      wait('roc3d.storyInterior().active',15000);after_pos=room_position();assert page.evaluate('roc3d.storyInterior().id')==room_id and math.dist([inside_before[k] for k in ['x','y','z']],[after_pos[k] for k in ['x','y','z']])<.10,(inside_before,after_pos);record(f'indoorReload{mid}',after_pos)
   p=info()['state'];assert p['index']==mid and not p['active'];
   if indoor_active():exit_room()
   report['missions'].append({'id':mid,'earned':p['earned'],'cash':page.evaluate('roc3d.ow().police.cash')});record('missions',report['missions']);shot(f'm{mid}-complete');
   page.evaluate('roc3d.writeSave()');(out/f'save-after-m{mid}.json').write_text(json.dumps(page.evaluate('()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))')))
   if mid<5:
    # Free roam stays live before the explicit next acceptance. Reload title to
    # check locked/current/complete progression and accept the next invitation.
    page.evaluate('roc3d.writeSave()');reload_title(mid+1,accept=True)
  assert info()['state']['index']==5;assert info()['state']['earned']==1320;assert set(report['rooms'])=={'home','depot','freight','pittsford','estate','casino'} or resume;assert any(w['room']=='estate' and w['end']['y']<-2.5 for w in report['indoorWalks']);assert page.evaluate('roc3d.ow().police.cash')>=baseline['cash']+1320-baseline['earned'];assert page.evaluate('localStorage.getItem("roc.story.v1")')==baseline['legacy'];key('k');mission_phone();shot('act-one-finished-ledger');close_phone();
  wallet=page.evaluate('JSON.parse(localStorage.getItem("roc.wallet.v1"))');assert all(wallet['rewards'].count('story:act1:'+str(i))==1 for i in range(1,5));record('walletReceipts',[r for r in wallet['rewards'] if r.startswith('story:act1:')]);
  page.evaluate('roc3d.writeSave()');page.reload(wait_until='domcontentloaded',timeout=120000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click();assert page.locator('[data-state=complete]').count()==5;shot('completed-title-menu');
  isolated_replay(5);assert not errors,errors;assert len(report['voices'])>=25 if not resume else len(report['voices'])>=1;record('result','PASS')
except SystemExit:
 raise
except BaseException as e:
 record('failure',str(e));shot('FAILURE');raise
finally:server.shutdown()
