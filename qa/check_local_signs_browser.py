"""Matched actual ROC Bottom local street sign review, pinned public map.
Only the existing game is booted; no synthetic street geometry replaces it.
The representative sign batch is toggled for a same-camera baseline capture.
"""
import base64,gzip,json,math,pathlib,threading,http.server,shutil,re,io,sys
from functools import partial
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright,TimeoutError as PWTimeout
root=pathlib.Path('work/main-fixture').resolve();quality_arg=sys.argv[1] if len(sys.argv)>1 else 'low';assert quality_arg in ('low','auto');out=pathlib.Path('qa-local-signs-'+quality_arg);out.mkdir(exist_ok=True)
version=json.loads((root/'release.json').read_text())['version']
ordinary={'primary','secondary','tertiary','residential','unclassified','living_street'}
deny={'private','no','customers','permit','destination'}
roads={};stops=set();shelters=set();seen_features=set();units=set();tagged_speed=set();explicit_parking=set();tagged_width=0;tagged_lanes=0
candidates=[]
def mph(t,k):
 if t.get('maxspeed:conditional') or t.get('maxspeed:'+k+':conditional'):return None
 m=re.fullmatch(r'([0-9]{1,2})\s*mph',str(t.get('maxspeed:'+k,t.get('maxspeed',''))).strip(),re.I)
 if not m:return None
 n=int(m.group(1));return n if 10<=n<=65 and n%5==0 else None
def no_parking(t,side):
 if any(t.get(k) for k in ['parking:'+side+':restriction:conditional','parking:both:restriction:conditional','parking:lane:'+side+':conditional','parking:lane:both:conditional','parking:condition:'+side+':conditional','parking:condition:both:conditional']):return False
 r=t.get('parking:'+side+':restriction',t.get('parking:both:restriction'))
 return r=='no_parking' if r is not None else t.get('parking:lane:'+side,t.get('parking:lane:both')) in ('no_parking','no_parking_anytime')
# This is an audit of map asset contents, not a municipal survey/current road-law assertion.
for file in (root/'map/chunks').glob('*.json.gz'):
 with gzip.open(file,'rt') as fi:d=json.load(fi)
 for f in d.get('features',[]):
  t=f.get('tags',{});fid=f.get('id')
  if fid in seen_features:continue
  seen_features.add(fid)
  if t.get('highway')=='bus_stop' or t.get('public_transport')=='platform' and t.get('bus')=='yes':
   stops.add(fid)
   if t.get('shelter')=='yes':shelters.add(fid)
  if t.get('amenity')=='shelter' and t.get('shelter_type')=='public_transport':shelters.add(fid)
  if f.get('kind')!='road' or t.get('highway') not in ordinary or not t.get('name') or any(t.get(k) in deny for k in ('access','vehicle','motor_vehicle')) or t.get('bridge','no')!='no' or t.get('tunnel','no')!='no' or t.get('indoor')=='yes' or t.get('layer','0') not in (0,'0'):continue
  pts=f.get('points',[])
  if len(pts)<2:continue
  roads[fid]=1
  if t.get('width'):tagged_width+=1
  if t.get('lanes'):tagged_lanes+=1
  if t.get('maxspeed'):tagged_speed.add(fid)
  if mph(t,'forward') or mph(t,'backward'):
   units.add(fid)
   length=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]))
   if length>62:
    # Source-backed public road tag; sign mounting remains representative.
    a,b=pts[0],pts[1];n=math.dist(a,b)
    if n>6 and len(candidates)<8000:
     q=[a[0]+(b[0]-a[0])*min(20,n)/n,a[1]+(b[1]-a[1])*min(20,n)/n]
     candidates.append((q,t['name']))
  if no_parking(t,'right') or no_parking(t,'left'):explicit_parking.add(fid)
audit={'uniqueNamedPublicRoads':len(roads),'maxspeedTag':len(tagged_speed),'explicitUnconditionalMPH':len(units),'explicitNoParking':len(explicit_parking),'widthTag':tagged_width,'laneCountTag':tagged_lanes,'mappedBusStopFeatures':len(stops),'mappedBusShelterFeatures':len(shelters)}
print('Map source metadata audit',audit,flush=True)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
samples=[('Park Avenue',830.992,-396.274),('Cobbs Hill and Monroe Avenue',1417.262,-1765.368),('Fairport village',12346.069,-6049.433),('East downtown',-421.881,45.848),('South Wedge',-1323.887,-918.721)]
# Choose ordinary source-tagged public road samples close to these recognizable neighborhoods.
ranked=sorted(candidates,key=lambda q:min(math.dist(q[0],[s[1],s[2]]) for s in samples))
ranked_unique=[]
for p,name in ranked:
 if all(math.dist(p,old)>200 for old,_ in ranked_unique):ranked_unique.append((p,name))
 if len(ranked_unique)>=8:break
locations=samples+[(name,p[0],p[1]) for p,name in ranked_unique]
report={'sourceAudit':audit,'reviews':[],'errors':[]}
(out/'report.json').write_text(json.dumps(report,indent=2))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 try:
  for quality in (quality_arg,):
   page=browser.new_page(viewport={'width':1080,'height':700},device_scale_factor=1)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
   page.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
   page.wait_for_function("window.roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
   names_seen=set();kinds_seen=set();count=0
   for i,(label,x,y) in enumerate(locations):
    if count>=3 and 'street-name' in kinds_seen and ('regulatory' in kinds_seen or i>=8):break
    try:
     page.evaluate('p=>roc3d.respawnAt({x:p[0],y:p[1],name:p[2]},[p[2]])',[x,y,label])
     page.wait_for_function("p=>roc3d.me.ready&&!roc3d.travel()&&roc3d.chunks.get('256:'+Math.floor(p[0]/256)+':'+Math.floor(p[1]/256))?.group&&[...roc3d.ow().graph().nodes.values()].some(n=>Math.hypot(n.x-p[0],n.y-p[1])<150)",arg=[x,y],timeout=180000)
     page.wait_for_timeout(1300)
     # Directly use production Junctions3D update with the actual streamed
     # graph and the same loaded-map support callback used on a normal walk.
     review=page.evaluate("""async ({x,y,quality,need})=>{const R=roc3d,O=R.ow(),J=O.junctions3d,G=O.graph(),at={x,y};
       R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});
       // Review pose fixture only. No source roads, support or colliders changed.
       const near=[...G.nodes.values()].filter(n=>Math.hypot(n.x-x,n.y-y)<110).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
       let posts=[],origin=at;for(const t of [at,...near.slice(0,12)]){J.signAt=null;J.t=0;J.update(.01,G,0,t);posts=J.signBatch?.userData?.posts||[];origin=t;if(posts.some(p=>p.kind===need)||need==='any'&&posts.length)break;}
       if(!posts.length)return {reason:'no supported sign',stats:J.signStats};
       const pick=posts.filter(p=>p.kind===need).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]||posts[0];
       const supports=posts.map(p=>{const z=J.signSupport(p.x,p.y);return Number.isFinite(z)?Math.abs(z-p.z):Infinity;});
       if(supports.some(e=>!Number.isFinite(e)||e>.015))throw Error('unsupported post');
       const count=posts.length,limit=quality==='low'?12:24;
       if(count>limit||J.signBatch.children.length!==2||J.signBatch.userData.atlasPixels>512*1024||J.signStats.supportChecks>J.signStats.supportBudget||posts.some(p=>R.colliderHit(p.x,p.y,p.z+.2,.08)))throw Error('budget or collision');
       const signature=J.signSignature,batch=J.signBatch;J.t=0;J.update(.01,G,0,origin);
       if(J.signSignature!==signature||J.signBatch!==batch)throw Error('unstable post selection or atlas churn');
       const T=await import('/vendor/three.module.min.js'),Metal=J.signBatch.children[0],Faces=J.signBatch.children[1];J.signBatch.updateMatrixWorld(true);
       // Raycast text-bearing areas on both faces of every real blade.
       let rays=0;for(const b of J.signBatch.userData.boards)for(const hd of b.double?[b.heading,b.heading+Math.PI]:[b.heading]){
         const nx=Math.sin(hd),nz=Math.cos(hd),ux=Math.cos(hd),uz=-Math.sin(hd);
         for(const u of [-.32,0,.32])for(const v of [-.30,0,.30]){
           const target=new T.Vector3(b.cx+ux*u*b.w,b.z+b.y+v*b.h,b.cz+uz*u*b.w);
           const from=target.clone().add(new T.Vector3(nx*4,0,nz*4)),ray=new T.Raycaster(from,new T.Vector3(-nx,0,-nz),0,6);
           const plate=ray.intersectObject(Faces,false)[0],metal=ray.intersectObject(Metal,false)[0];if(!plate||metal&&metal.distance<plate.distance-.0008)throw Error('sign lettering occluded '+JSON.stringify({kind:b.kind,u,v,hd,metal:metal?.distance,plate:plate?.distance}));rays++;
         }
       }
       const h=pick.kind==='street-name'?pick.names[0].heading:pick.heading,
          dx=Math.sin(h),dy=-Math.cos(h),cx=pick.x+dx*6.2,cy=pick.y+dy*6.2,
          z=pick.z+1.68,C=R.camera;
       C.position.set(cx,z,-cy);C.lookAt(pick.x,pick.z+2.35,-pick.y);C.fov=55;C.updateProjectionMatrix();C.updateMatrixWorld(true);
       const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
       const cap=visible=>{J.signBatch.visible=visible;R.renderer.info.reset();R.renderer.render(R.scene,C);
         return {image:R.renderer.domElement.toDataURL('image/png').split(',')[1],draws:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles};};
       // Compare warmed steady-state draws; Auto's first render can regenerate the entire shadow map.
       const shadows=R.renderer.shadowMap,savedAuto=shadows.autoUpdate,savedNeeds=shadows.needsUpdate;
       shadows.autoUpdate=false;shadows.needsUpdate=true;cap(false);shadows.needsUpdate=false;
       cap(false);const before=cap(false);cap(true);const after=cap(true);
       shadows.autoUpdate=savedAuto;shadows.needsUpdate=savedNeeds;
       const parts=J.signBatch.children.map(o=>({name:o.name,triangles:(o.geometry.index?.count||o.geometry.attributes.position.count)/3}));
       return {pick,posts:count,stats:J.signStats,atlasPixels:J.signBatch.userData.atlasPixels,parts,before,after,clearLetteringRays:rays};
     }""",dict(x=x,y=y,quality=quality,need='street-name' if not names_seen else 'regulatory'))
     if 'reason' in review:
      print(quality,label,review,flush=True);continue
     pick=review['pick'];key=pick['key']
     if key in names_seen:continue
     before=review['before'].pop('image');after=review['after'].pop('image')
     a=Image.open(io.BytesIO(base64.b64decode(before))).convert('RGB');b=Image.open(io.BytesIO(base64.b64decode(after))).convert('RGB')
     delta=sum(max(q)>10 for q in ImageChops.difference(a,b).getdata())
     if delta<150:
      print('Camera obscured or sign not visible, retry other public scene',quality,label,key,delta,flush=True);continue
     # Two batched draws maximum; no reduction or replacement of old geometry.
     assert 0<=review['after']['draws']-review['before']['draws']<=2,{k:review[k] for k in ('before','after','parts')}
     increase=review['after']['triangles']-review['before']['triangles']
     assert 0<increase<=sum(q['triangles'] for q in review['parts'])<=6400,review
     for mode,im in [('before',a),('after',b)]:im.save(out/f'{quality}-{count}-{mode}.png')
     review['label']=label;review['quality']=quality;review['pixelDelta']=delta
     report['reviews'].append(review);names_seen.add(key);kinds_seen.add(pick['kind']);count+=1
     print('Actual paired review',quality,label,pick['kind'],review['posts'],review['stats'],'pixel delta',delta,'draw/tri delta',review['after']['draws']-review['before']['draws'],increase,flush=True)
    except PWTimeout as exc:
     if errors:raise
     print('Mapped scene readiness/placement unavailable',quality,label,type(exc).__name__,str(exc)[:250],flush=True)
   assert count>=2 and 'street-name' in kinds_seen,(quality,count,kinds_seen)
   # A genuine regulatory sign has to originate from explicit unitful tags.
   if units:assert 'regulatory' in kinds_seen,(quality,'explicit tags exist but no real rendered post captured')
   assert not errors,errors
   report['errors']+=errors;page.close()
   (out/'report.json').write_text(json.dumps(report,indent=2))
 finally:browser.close();server.shutdown()
