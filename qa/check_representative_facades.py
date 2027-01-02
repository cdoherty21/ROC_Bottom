"""Matched actual regional renderer A/B, not a concept render.
Same public map, source building, camera, time, quality and player inputs.
Measures GPU-finished full render samples (software Chromium, not laptop FPS).
"""
import base64,http.server,json,math,pathlib,shutil,statistics,sys,threading,time
from functools import partial
from PIL import Image,ImageDraw,ImageChops
from playwright.sync_api import sync_playwright
baseline,candidate,out=map(pathlib.Path,sys.argv[1:4]);quality=sys.argv[4]
out.mkdir(parents=True,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def serve(path):
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(path.resolve())))
 threading.Thread(target=s.serve_forever,daemon=True).start();return s,f'http://127.0.0.1:{s.server_port}/'
servers=[serve(baseline),serve(candidate)]
scenarios=[{'name':'Fairport representative houses','kind':'house','x':10040,'y':-5700},
 {'name':'Rochester medium downtown','kind':'downtown','x':-550,'y':800},
 {'name':'Rail district industrial','kind':'industrial','x':-275,'y':1530}]
FREEZE="""async()=>{const R=roc3d,W=R.weather(),O=R.ow(),v=(await fetch('release.json').then(r=>r.json())).version,{WET,SNOW,NIGHT}=await import('./weather.js?v='+v);
 R.clock().hour=13;R.clock().running=false;W.set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});W.setSky({a:'day',b:'day',t:0});WET.value=SNOW.value=NIGHT.value=0;W.tick(0);
 if(O?.traffic){O.traffic.cars=[];O.traffic.peds=[];O.traffic.nextCarSpawn=1e9;O.traffic.maxPeds=0;}}"""
PICK="""spec=>{const R=roc3d,all=[...R.chunks.values()].flatMap(c=>c.colliders||[]),roads=[...R.stream().cache.values()].flatMap(c=>c.features||[]).filter(f=>f.kind==='road'&&f.points?.length>=2&&!f.tags?.tunnel&&!f.tags?.bridge&&['residential','living_street','unclassified','tertiary','secondary','primary','service'].includes(f.tags?.highway)),seen=new Set(),choices=[];
 const center=ring=>[ring.reduce((s,p)=>s+p[0],0)/ring.length,ring.reduce((s,p)=>s+p[1],0)/ring.length];
 const inside=(x,y,ring)=>{let n=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>y)!=(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])n=!n;}return n;};
 for(const b of all){const f=b.f;if(!f||f.kind!=='building'||!b.rings?.[0]||b.civic||seen.has(f.id))continue;seen.add(f.id);
  const house=!!f._house,family=f._family?.family||'',H=b.top-b.base;
  if(spec.kind==='house'&&(!house||f._house.visualProtected||!(f._house.style||'').startsWith('estimated')||f._house.siding==='OSM building:colour'||f._zoningProtected||H<3.6))continue;
  if(spec.kind==='downtown'&&(house||!family||H<7))continue;
  if(spec.kind==='industrial'&&(house||!family||!/(industrial|mill|warehouse)/i.test(family)))continue;
  const [cx,cy]=center(b.rings[0]);let best;
  for(const r of roads){if(spec.kind==='house'&&r.tags?.name==='Crescent Road')continue;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],q=r.points[i],dx=q[0]-a[0],dy=q[1]-a[1],L=Math.hypot(dx,dy);if(L<2)continue;const t=Math.max(0,Math.min(1,((cx-a[0])*dx+(cy-a[1])*dy)/(L*L))),x=a[0]+dx*t,y=a[1]+dy*t,d=Math.hypot(cx-x,cy-y);
   if(d>=7&&d<40&&(!best||d<best.d))best={x,y,d,dx:dx/L,dy:dy/L};}}
  if(!best)continue;
  const vx=(cx-best.x)/best.d,vy=(cy-best.y)/best.d,x=best.x+vx*1.7,y=best.y+vy*1.7;
  // Keep the selected source face visible from the public road; reject a
  // different building envelope along the sightline.
  let covered=false;for(let t=.5;t<best.d-1.7;t+=.6){const X=x+vx*t,Y=y+vy*t;for(const other of all){if(other.f?.id===f.id||other.f?.kind!=='building'||!other.rings?.[0]||!other.box)continue;const [a,b,c,d]=other.box;if(X<a||X>c||Y<b||Y>d)continue;if(inside(X,Y,other.rings[0])){covered=true;break;}}if(covered)break;}
  if(covered||inside(x,y,b.rings[0]))continue;
  const z=R.walkGround(x,y)+1.75,lookZ=b.base+Math.min(4.5,H*.43);
  if(!Number.isFinite(z))continue;
  choices.push({id:f.id,sourceFamily:family||f._house.style,x,y,z,lx:cx,ly:cy,lookZ,rx:best.x,ry:best.y,dx:best.dx,dy:best.dy,score:Math.abs(best.d-17)+Math.hypot(cx-spec.x,cy-spec.y)*.025,footprint:b.rings,box:b.box,base:b.base,top:b.top});}
 choices.sort((a,b)=>a.score-b.score||String(a.id).localeCompare(String(b.id)));if(!choices.length)throw Error('No eligible source family visible in '+spec.name);
 return choices[0];}"""
CAPTURE="""async({v,ratio})=>{const R=roc3d,C=R.camera,ver=(await fetch('release.json').then(r=>r.json())).version,M=await import('./medium_building_photo.js?v='+ver);
 const b=[...R.chunks.values()].flatMap(c=>c.colliders||[]).find(b=>b.f?.id===v.id&&JSON.stringify(b.rings)===JSON.stringify(v.footprint));if(!b)throw Error('Selected source collision missing');
 C.position.set(v.x,v.z,-v.y);C.lookAt(v.lx,v.lookZ,-v.ly);C.fov=61;C.updateProjectionMatrix();C.updateMatrixWorld(true);
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
 const actualRatio=ratio??R.renderer.getPixelRatio();R.renderer.setPixelRatio(actualRatio);
 R.renderer.compile(R.scene,C);for(let i=0;i<2;i++){R.renderReview();R.renderer.getContext().finish();}
 const time=[];for(let i=0;i<5;i++){const a=performance.now();R.renderReview();R.renderer.getContext().finish();time.push(performance.now()-a);}
 const png=R.renderer.domElement.toDataURL('image/png').split(',')[1],mats=new Set();R.scene.traverse(o=>{for(const m of [].concat(o.material||[]))if(m?.userData?.mediumPhoto)mats.add(m);});
 return {png,time,ratio:actualRatio,calls:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,textures:R.renderer.info.memory.textures,geometries:R.renderer.info.memory.geometries,tiles:[...R.stream().target].sort(),camera:C.position.toArray(),quaternion:C.quaternion.toArray(),collision:{ring:b.rings,box:b.box,base:b.base,top:b.top},materialPrograms:mats.size,atlas:M.mediumPhotoDiagnostics?.()??null};}"""
WALK="""v=>{const R=roc3d,m=R.me,O=R.ow();R.setView(null);const x=v.rx,y=v.ry,z=R.walkGround(x,y),yaw=Math.atan2(-v.dx,v.dy);Object.assign(m,{x,y,z,drawZ:z,heading:Math.atan2(v.dy,v.dx),vx:0,vy:0,vz:0,speed:0,grounded:true});R.cam.yaw=yaw;R.rig.pivot=null;R.keys.clear();R.keys.add('w');
 try{for(let i=0;i<160;i++)R.step(1/60);}finally{R.keys.clear();}
 return {distance:Math.hypot(m.x-x,m.y-y),z:m.z,support:R.walkGround(m.x,m.y,m.z),solid:R.characterSolid(m.x,m.y,m.z),grounded:m.grounded};}"""
report={};fixed={};requests={};errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 try:
  for version,(server,url) in zip(('before','after'),servers):
   p=b.new_page(viewport={'width':1000,'height':600},device_scale_factor=1);requests[version]=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
   p.on('response',lambda r:requests[version].append((r.url,r.status)) if 'building-relief.webp' in r.url or 'building-detail.webp' in r.url else None)
   p.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000);print(version,'page loaded',flush=True)
   p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);p.locator('#gs-free-roam').click();print(version,'free roam selected',flush=True)
   p.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
   print(version,'ready',flush=True);report[version]={}
   for spec in scenarios:
    p.evaluate("s=>roc3d.respawnAt({x:s.x,y:s.y,name:s.name},[])",spec)
    p.wait_for_function("()=>{const R=roc3d,S=R.stream();return R.me.ready&&!R.travel()&&S.target.size>=9&&[...S.target].every(t=>S.cache.has(t)&&R.chunks.get(t)?.group)&&S.pending.size===0}",timeout=240000)
    print(version,spec['name'],'chunks ready',flush=True);p.evaluate(FREEZE)
    if version=='before':v=p.evaluate(PICK,spec);fixed[spec['name']]=v
    else:v=fixed[spec['name']]
    # Candidate must load the actual packed photo source before screenshots.
    if version=='after':p.wait_for_function("async()=>{const v=(await fetch('release.json').then(r=>r.json())).version,M=await import('./medium_building_photo.js?v='+v);return M.mediumPhotoDiagnostics?.().packed===true;}",timeout=120000)
    print(version,spec['name'],'view picked',flush=True);d=p.evaluate(CAPTURE,{'v':v,'ratio':report['before'][spec['name']]['capture']['ratio'] if version=='after' else None})
    (out/f'{version}-{spec["kind"]}.png').write_bytes(base64.b64decode(d.pop('png')))
    d['p50']=statistics.median(d['time']);d['p95']=max(d['time'])
    report[version][spec['name']]={'view':v,'capture':d}
    if spec['kind']=='house':report[version][spec['name']]['walk']=p.evaluate(WALK,v)
    print(version,spec['name'],json.dumps(report[version][spec['name']]),flush=True)
   p.close()
  assert not errors,errors
  for spec in scenarios:
   name=spec['name'];a=report['before'][name];c=report['after'][name];x=a['capture'];y=c['capture']
   assert x['camera']==y['camera'] and x['quaternion']==y['quaternion'] and x['tiles']==y['tiles'] and x['ratio']==y['ratio'],(name,x,y)
   assert x['collision']==y['collision'],(name,x['collision'],y['collision'])
   assert y['atlas']=={'ready':True,'packed':True,'width':1024,'height':512},y
   assert abs(y['calls']-x['calls'])<=max(8,x['calls']*.035),(name,x,y)
   assert y['triangles']<=x['triangles']*1.025,(name,x,y)
   assert y['textures']<=x['textures']+4,(name,x,y)
   assert y['p50']<=x['p50']*1.6,(name,x['p50'],y['p50'])
   if spec['kind']=='house':
    assert a['walk']['distance']>1.5 and c['walk']['distance']>1.5 and abs(a['walk']['distance']-c['walk']['distance'])<.25 and not c['walk']['solid'] and abs(c['walk']['z']-c['walk']['support'])<.12,(a['walk'],c['walk'])
   images=[Image.open(out/f'{t}-{spec["kind"]}.png').convert('RGB') for t in ('before','after')]
   assert images[0].size==images[1].size
   changed=sum(1 for px in ImageChops.difference(*images).getdata() if max(px)>6)/float(images[0].width*images[0].height)
   assert changed>.005,(name,'no visible change',changed)
   report['after'][name]['changedPixels']=changed
   w,h=images[0].size;sheet=Image.new('RGB',(w*2,h+26),'#15232c');draw=ImageDraw.Draw(sheet)
   for i,label in enumerate(['Before','Photo relief and facade refinement']):draw.text((i*w+8,6),label,fill='white');sheet.paste(images[i],(i*w,26))
   sheet.save(out/f'matched-{spec["kind"]}.jpg',quality=92)
  assert any('building-relief.webp' in u and s==200 for u,s in requests['after'])
  assert not any('building-detail.webp' in u for u,s in requests['after']),requests
 finally:
  report['errors']=errors;report['requests']=requests;(out/'report.json').write_text(json.dumps(report,indent=2));b.close()
  for s,u in servers:s.shutdown()
print('Matched visual, source collision, render budget and player movement PASS',flush=True)
