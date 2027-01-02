"""Actual pinned regional game: source guide panels, ramp delineators, traffic and drive."""
import base64,json,math,pathlib,re,shutil,sys,threading,http.server
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();published=(root/'work/live').resolve();live=(root/'work/highway-baseline').resolve();candidate=(root/'work/highway-candidate').resolve();out=(root/'qa-highway-continuity').resolve();out.mkdir(exist_ok=True)
quality=sys.argv[1];version=json.load(open(published/'release.json'))['version']
# Source tree culling has already been merged to main. Both comparison arms
# use the exact same merged renderer module, while publication catches up.
# All actual map assets remain pinned to the current published release.
live.mkdir(exist_ok=True)
for p in published.iterdir():
 if p.name not in ('.git','tree3d.js') and not (live/p.name).exists():
  (live/p.name).symlink_to(p,target_is_directory=p.is_dir())
t=(root/'tree3d.js').read_text()
t=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],t)
t=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],t)
(live/'tree3d.js').write_text(t)
modules=('highway_traffic.mjs','highway_visual_core.mjs','highway_visuals3d.js','open_world.js')
candidate.mkdir(exist_ok=True)
for p in live.iterdir():
 if p.name in ('.git',*(m.replace('.mjs','.js') for m in modules)):continue
 (candidate/p.name).symlink_to(p,target_is_directory=p.is_dir()) if not (candidate/p.name).exists() else None
for name in modules:
 s=(root/name).read_text()
 s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
 s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],s)
 for imported in re.findall(r"""\bfrom\s*['"](\./[\w./-]+\.js)\?v=""",s):
  assert (live/imported).is_file(),(name,imported)
 (candidate/name.replace('.mjs','.js')).write_text(s)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def serve(path):
 from functools import partial
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(path)))
 threading.Thread(target=s.serve_forever,daemon=True).start()
 return s,'http://127.0.0.1:'+str(s.server_port)+'/'
views=[
 {'key':'exit25','point':[7119.61,-5371.88],'anchor':[7210.706,-5352.362],'look':[7110,-5307],'offset':[4,-15],'alt':2.1},
 {'key':'590-split','point':[3476.3,-1678.8],'anchor':[3476.3,-1678.8],'look':[3490,-1580],'offset':[-5,-28],'alt':3.5},
 {'key':'ramp','point':[7111,-5257],'anchor':[7210.706,-5352.362],'look':[7112,-5190],'offset':[0,-13],'alt':2.4}
]
SNAP="""s=>{const R=roc3d,[x,y]=s.point,[a,b]=s.offset;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.weather().tick(5);
 const C=R.camera,ground=R.vehicleGroundAt(x,y),h=R.vehicleGroundAt(x+a,y+b);
 C.position.set(x+a,h+s.alt,-(y+b));C.lookAt(s.look[0],ground+.65,-s.look[1]);C.fov=68;C.updateProjectionMatrix();C.updateMatrixWorld(true);
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
 R.renderer.shadowMap.needsUpdate=true;R.renderReview();const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];
 const signs=[],reflectors=[],samples=[];
 for(const [id,{group}] of R.chunks.entries())if(group)group.traverse(o=>{
   if(o.name==='highway-visual-dressing'&&o.userData.rocHighway)signs.push(...o.userData.rocHighway.signs.map(s=>({tile:id,...s})));
   if(o.name==='highway-ramp-reflectors')reflectors.push({tile:id,count:o.count});
 });
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)samples.push(R.vehicleGroundAt(x+i*3,y+j*3,ground+.6));
 R.renderer.setRenderTarget(null);R.renderer.render(R.scene,C);
 return {png,signs,reflectors,samples,ground,blocked:R.colliderHit(x,y,ground+.6),draws:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,quality:R.quality,tiles:[...R.stream().target].sort()};
}"""
TRAFFIC="""()=>{const R=roc3d,O=R.ow(),obs=new Set(),last=new Map(),max={cars:0,jump:0},D={sedan:[4.7,1.86],suv:[4.95,1.98],hatch:[4.2,1.78],pickup:[5.45,2.05],van:[5.1,2]};
 let moving=0,collisions=0,transitions=0,frames=0,distance=0,movingSteps=0;const overlap=(a,b)=>{if(Math.hypot(a.x-b.x,a.y-b.y)>6||Math.abs(a.z-b.z)>2)return false;
 const [al,aw]=a.hwDims||D[a.kind]||D.sedan,[bl,bw]=b.hwDims||D[b.kind]||D.sedan,ax=Math.cos(a.heading),ay=Math.sin(a.heading),bx=Math.cos(b.heading),by=Math.sin(b.heading),dx=b.x-a.x,dy=b.y-a.y;
 return [[ax,ay],[-ay,ax],[bx,by],[-by,bx]].every(([x,y])=>Math.abs(dx*x+dy*y)<al/2*Math.abs(x*ax+y*ay)+bl/2*Math.abs(x*bx+y*by)+aw/2*Math.abs(-x*ay+y*ax)+bw/2*Math.abs(-x*by+y*bx));};
 for(let i=0;i<600;i++){R.step(1/60);O.postUpdate(1/60);const cars=O.traffic.cars.filter(c=>c.hw);max.cars=Math.max(max.cars,cars.length);
  for(let j=0;j<cars.length;j++){const a=cars[j],old=last.get(a.id);obs.add(a.id);frames++;if(a.speed>5)moving++;
   if(old){const step=Math.hypot(a.x-old.x,a.y-old.y);max.jump=Math.max(max.jump,step);distance+=step;if(step>.005)movingSteps++;if(a.edge.id!==old.edge)transitions++;}last.set(a.id,{x:a.x,y:a.y,edge:a.edge.id});
   for(let k=j+1;k<cars.length;k++){const b=cars[k],related=a.edge===b.edge||a.turn===b.edge||b.turn===a.edge||a.turn&&a.turn===b.turn;if(related&&overlap(a,b))collisions++;}
  }
 }return {cars:max.cars,jump:max.jump,unique:obs.size,frames,moving,collisions,transitions,distance,movingSteps};}"""
STAGE="""()=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,x=7110.65,y=-5267,dx=-.044,dy=.999,h=Math.atan2(dy,dx),z=R.vehicleGroundAt(x,y),px=x-dy*1.7,py=y+dx*1.7,g=R.walkGround(px,py,z+.6);
 O.traffic.cars=[];Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});Object.assign(m,{x:px,y:py,z:g,drawZ:g,heading:h-Math.PI/2,grounded:true,vx:0,vy:0,vz:0,speed:0});R.cam.yaw=m.heading-Math.PI/2;R.rig.pivot=null;R.keys.clear();}"""
DRIVE="""()=>{const R=roc3d,O=R.ow(),c=O.car,start={x:c.x,y:c.y};let max=0,n=0;R.keys.add('w');
 try{for(;n<600;n++){R.step(1/60);max=Math.max(max,Math.abs(c.z-R.vehicleGroundAt(c.x,c.y,c.z+.6)));if(c.y-start.y>20)break;}}finally{R.keys.clear();}
 return {travel:Math.hypot(c.x-start.x,c.y-start.y),health:c.health,gradeMismatch:max,driving:O.driving,steps:n};}"""
def capture(browser,path,label):
 server,url=serve(path);page=browser.new_page(viewport={'width':1024,'height':640},device_scale_factor=1);errs=[]
 page.on('pageerror',lambda e:(errs.append(str(e)),print('pageerror',label,e,flush=True)))
 page.on('console',lambda m:(errs.append(m.text),print('shader',m.text,flush=True)) if m.type=='error' and ('shader' in m.text.lower() or 'WebGLProgram' in m.text) else None)
 try:
  page.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  # The published baseline can cache 25 Auto tiles but its hosted software
  # renderer may stall while constructing peripheral blocks (19/25 built).
  # Use an identical bounded 3x3 source coverage for both render qualities in
  # this fixture, not a production quality change. Auto shaders, lighting,
  # geometry, traffic and physics are still the real Auto implementations.
  if quality=='auto':
   page.evaluate("()=>{const S=roc3d.stream();S.profile.radius=1;S.profile.max_chunks=9;}")
  records={}
  for spec in views:
   p=spec['anchor'];cx,cy=math.floor(p[0]/256),math.floor(p[1]/256)
   expected=sorted(f'256:{cx+i}:{cy+j}' for i in (-1,0,1) for j in (-1,0,1))
   # Fixed verified-region QA staging, via the existing strict spot travel path.
   # Normal travel's findSpawn can choose a different road when cached tiles vary.
   page.evaluate("s=>{const [x,y]=s.anchor;return roc3d.respawnAt({x,y,name:s.key},[],null,{strict:true,spot:{x,y,heading:0}})}",spec)
   page.wait_for_function("()=>roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.car?.placed",timeout=240000)
   # max_chunks is a capacity, not a promised count. Require every actual target
   # and the precise mapped highway tile; report the loader state if it stalls.
   try:
    page.wait_for_function("expected=>{const R=roc3d,S=R.stream();return S.target.size===expected.length&&expected.every(v=>S.target.has(v)&&S.cache.has(v)&&R.chunks.get(v)?.group)&&S.pending.size===0}",arg=expected,timeout=360000)
   except Exception:
    print(label,spec['key'],'stream state',page.evaluate("()=>{const R=roc3d,S=R.stream();return {target:[...S.target],cache:[...S.cache.keys()],built:[...R.chunks.entries()].filter(([id,v])=>v.group).map(([id])=>id),pending:[...S.pending],failed:[...S.failed.keys()],errors:S.errors,lastError:S.lastError,cap:R.QUALITY.max_chunks,bytes:S.bytes,me:[R.me.x,R.me.y]}}"),flush=True)
    raise
   page.wait_for_timeout(1200)
   d=page.evaluate(SNAP,spec);assert d['tiles']==expected,(spec,'exact fixed source coverage',d['tiles']);(out/f'{label}-{spec["key"]}.png').write_bytes(base64.b64decode(d.pop('png')))
   records[spec['key']]=d;print(label,spec['key'],{k:v for k,v in d.items() if k!='samples'},flush=True)
   if label=='after':
    assert not d['blocked'] and math.isfinite(d['ground']),(spec,d)
    assert sum(r['count'] for r in d['reflectors'])>0,(spec,'no source-aware ramp reflector mesh')
    if spec['key']=='590-split':assert any(s.get('sourceWay')=='osm-way-20113192' and len(s.get('panels',[]))==2 for s in d['signs']),('I590 split signage not rendered',d['signs'])
    if spec['key']=='exit25':assert any(s.get('label',{}).get('exit')=='25' for s in d['signs']),d['signs']
    if spec['key']=='ramp':
     if quality=='low':
      d['npc']=page.evaluate(TRAFFIC);print('actual highway NPC',d['npc'],flush=True)
      assert d['npc']['cars']>=2 and d['npc']['frames']>100 and d['npc']['movingSteps']>100 and d['npc']['distance']>20 and d['npc']['collisions']==0 and .005<d['npc']['jump']<1.2,d['npc']
     page.evaluate(STAGE);page.evaluate('()=>roc3d.ow().enterCar()');page.wait_for_function('roc3d.ow().driving&&!roc3d.ow().carAction',timeout=30000)
     d['drive']=page.evaluate(DRIVE);print('actual ramp drive',d['drive'],flush=True)
     assert d['drive']['travel']>=18 and d['drive']['health']==100 and d['drive']['driving'],d['drive']
  assert not errs,errs
  return records
 finally:page.close();server.shutdown()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 before=capture(b,live,'before');after=capture(b,candidate,'after');b.close()
for k,a in after.items():
 base=before[k];assert a['tiles']==base['tiles'],(k,'matched loaded map coverage',base['tiles'],a['tiles']);assert len(a['samples'])==len(base['samples']) and max(abs(x-y) for x,y in zip(a['samples'],base['samples']))<.002,(k,'physical road support changed')
 assert a['triangles']<base['triangles']*1.12 and a['draws']<base['draws']*1.15,(k,base['draws'],a['draws'])
 imgs=[Image.open(out/f'{l}-{k}.png').convert('RGB') for l in ('before','after')];w,h=imgs[0].size;c=Image.new('RGB',(2*w,h+30),'#111820');draw=ImageDraw.Draw(c)
 for i,img in enumerate(imgs):c.paste(img,(w*i,30));draw.text((w*i+12,8),['CURRENT MAIN RENDERER','CANDIDATE'][i],fill='white')
 c.save(out/f'{k}-matched.jpg',quality=93)
(out/'report.json').write_text(json.dumps({'quality':quality,'before':before,'after':after},indent=2))
