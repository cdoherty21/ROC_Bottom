"""Matched in-engine Low WebGL views, using published map and scoped source overlay.
No changes to live game, saved player, or route graph data."""
import base64,json,math,os,re,shutil,time,urllib.request,subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
out=Path('qa-highway-control-output');out.mkdir(exist_ok=True)
base=os.environ.get('ROC_QA_SITE','https://cdoherty21.github.io/ROC_Bottom/').rstrip('/')+'/'
version=json.load(urllib.request.urlopen(base+'release.json?qa='+str(time.time_ns()),timeout=60))['version']
paths=['world.js','play3d.js','gameplay.js','junctions3d.js','highway_visual_core.mjs','highway_visuals3d.js','osm_junction_controls.mjs','collision_core.mjs','open_world.js','rapier_world.mjs','survey_objects3d.js','tree3d.js']
def rewrite(s):
    s=re.sub(r"(['\"])(/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['\"?])",lambda m:m[1]+'.'+m[2].replace('.mjs','.js'),s)
    s=re.sub(r"(['\"])\./([\w-]+)\.mjs\1",r"\1./\2.js\1",s)
    # Use the release's exact module identity so renderer and dependency
    # singletons (Three, signal phases, weather, scene materials) are shared.
    return re.sub(r"(['\"])(\./[\w./-]+\.js)\1",lambda m:m[1]+m[2]+'?v='+version+m[1],s)
modules={p.replace('.mjs','.js'):rewrite(Path(p).read_text()) for p in paths}
baseline_sha=os.environ.get('ROC_QA_BASE_SHA')
baseline={}
if baseline_sha:
 for p in paths:
  if p=='osm_junction_controls.mjs':continue
  baseline[p.replace('.mjs','.js')]=rewrite(subprocess.check_output(['git','show',baseline_sha+':'+p],text=True))
def overlay(route,selected):
    name=urlparse(route.request.url).path.rsplit('/',1)[-1]
    if name in selected:return route.fulfill(status=200,content_type='application/javascript',body=selected[name])
    return route.continue_()
specs=[
 {'name':'I-490 Exit 25 mainline and ramp','key':'highway','point':[7119.61,-5371.88],'look':[7110,-5307],'offset':[-5,-15],'alt':4.2,'kind':'highway'},
 {'name':'I-490 Exit 25 ramp','key':'ramp','point':[7111,-5257],'look':[7112,-5190],'offset':[0,-13],'alt':3,'kind':'highway'},
 {'name':'South Union and Adventure Place','key':'stop','point':[-211.76,-54.827],'look':[-211.76,-54.827],'offset':[-28,17],'alt':2.7,'kind':'stop'},
 {'name':'East and Alexander','key':'signal','point':[134.43,224.5],'look':[134.43,224.5],'offset':[-25,12],'alt':2.7,'kind':'signal'},
 {'name':'South Union and Chapman Alley','key':'unmapped','point':[-154.433,69.1],'look':[-154.433,69.1],'offset':[-9,-24],'alt':2.7,'kind':'priority'},
]
SNAP="""s=>{const R=roc3d,[x,y]=s.point,[a,b]=s.offset;R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season:'fall',clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});
 const O=R.ow();if(O){O.traffic.cars=[];O.traffic.peds=[];O.junctions3d?.update(1,O.graph(),0,{x,y});}
 const C=R.camera,ground=R.vehicleGroundAt(x,y),h=R.vehicleGroundAt(x+a,y+b);
 C.position.set(x+a,h+s.alt,-(y+b));C.lookAt(s.look[0],ground+.65,-s.look[1]);C.fov=68;C.updateProjectionMatrix();C.updateMatrixWorld(true);
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
 R.renderer.render(R.scene,C);const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];
 const nodes=O?[...O.graph().nodes.values()].filter(n=>n.ctl&&Math.hypot(n.x-x,n.y-y)<4):[];
 const highwayDraws=[],highwayTriangles=[];for(const {group} of R.chunks.values())if(group)for(const o of group.children)if(/^highway-(batched|instanced)/.test(o.name)){
   highwayDraws.push(o.name);highwayTriangles.push((o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1));}
 return {png,highwayMeshBatches:highwayDraws.length,highwayTriangles:highwayTriangles.reduce((a,b)=>a+b,0),loadedChunks:[...R.chunks.values()].filter(c=>c.group).length,draw:R.renderer.info.render.calls,triangles:R.renderer.info.render.triangles,controls:nodes.map(n=>({kind:n.ctl.kind,source:n.ctl.source,roads:n.in.map(e=>e.name),marked:n.ctl.approaches?[...n.ctl.approaches].length:null,marks:n.ctl.marks?[...n.ctl.marks.values()]:null})),barriers:[...R.chunks.values()].flatMap(c=>c.colliders||[]).filter(c=>c.barrier).length,ground,roadBlocked:R.colliderHit(x,y,ground+.6)};
}"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 results={}
 for label in ['before','after']:
  page=browser.new_page(viewport={'width':900,'height':560},device_scale_factor=1);errs=[]
  page.on('pageerror',lambda x:errs.append(str(x)+' '+str(getattr(x,'stack',''))))
  selected=modules if label=='after' else baseline
  if selected:page.route(re.compile(r'/(?:world|play3d|gameplay|junctions3d|highway_visual_core|highway_visuals3d|osm_junction_controls|collision_core|open_world|rapier_world|survey_objects3d|tree3d)\.js(?:\?|$)'),lambda route:overlay(route,selected))
  try:
   print(label,'opening',flush=True)
   page.goto(base+'?quality=low&hold=1&fresh=1',wait_until='commit',timeout=120000)
   page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.evaluate("document.querySelector('#gs-free-roam').click()")
   page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=240000)
   results[label]={}
   for s in specs:
    page.evaluate('s=>roc3d.respawnAt({x:s.point[0],y:s.point[1],name:s.name},[])',s)
    page.wait_for_function('roc3d.me.ready&&!roc3d.travel()&&roc3d.ow()?.car?.placed',timeout=200000)
    page.wait_for_function("s=>roc3d.chunks.get('256:'+Math.floor(s.point[0]/256)+':'+Math.floor(s.point[1]/256))?.group",arg=s,timeout=120000)
    page.wait_for_timeout(2000)
    if s['kind']!='highway':
     page.wait_for_function("s=>[...roc3d.ow().graph().nodes.values()].some(n=>Math.hypot(n.x-s.point[0],n.y-s.point[1])<4&&n.ctl)",arg=s,timeout=30000)
    r=page.evaluate(SNAP,s);(out/(label+'-'+s['key']+'.png')).write_bytes(base64.b64decode(r.pop('png')))
    results[label][s['key']]=r;print(label,s['key'],r,flush=True)
    assert not errs,errs
    if label=='after' and s['kind']!='highway':assert any(c['kind']==s['kind'] for c in r['controls']),r
    if label=='after' and s['kind']=='highway':assert not r['roadBlocked'] and math.isfinite(r['ground']) and 0<r['highwayMeshBatches']<=3*r['loadedChunks'] and r['barriers']>0,r
    if label=='after' and s['key']=='ramp':
     # Stage the normal car on an actual mapped ramp (not an invented route)
     # then use real boarding/input/step and physical collision/health.
     fixture=page.evaluate('''()=>{const R=roc3d,O=R.ow(),c=O.car,m=R.me,x=7110.65,y=-5267,dx=-.044,dy=.999,h=Math.atan2(dy,dx),z=R.vehicleGroundAt(x,y),px=x-dy*1.7,py=y+dx*1.7,g=R.walkGround(px,py,z+.6);
       Object.assign(c,{x,y,z,heading:h,speed:0,vx:0,vy:0,r:0,health:100,placed:true,engine:false,fuelLitres:30});Object.assign(m,{x:px,y:py,z:g,drawZ:g,heading:h-Math.PI/2,grounded:true,vx:0,vy:0,vz:0,speed:0});R.cam.yaw=m.heading-Math.PI/2;R.rig.pivot=null;R.keys.clear();return {x,y,z,px,py,g};}''')
     r['rampEntry']=fixture
     page.evaluate('()=>roc3d.ow().enterCar()')
     page.wait_for_function('roc3d.ow().driving&&!roc3d.ow().carAction',timeout=30000)
     r['drive']=page.evaluate('''()=>{const R=roc3d,O=R.ow(),c=O.car,start={x:c.x,y:c.y};let max=0,n=0;R.keys.add('w');
       try{for(;n<600;n++){R.step(1/60);max=Math.max(max,Math.abs(c.z-R.vehicleGroundAt(c.x,c.y,c.z+.6)));if(c.y-start.y>20)break;}}finally{R.keys.clear();}
       return {travel:Math.hypot(c.x-start.x,c.y-start.y),health:c.health,gradeMismatch:max,driving:O.driving,steps:n};}''')
     print('actual ramp drive',r['drive'],flush=True);assert r['drive']['travel']>=18 and r['drive']['health']==100 and r['drive']['driving'],r
    (out/'results.json').write_text(json.dumps(results,indent=2))
   results[label]['errors']=errs
  except BaseException:
   try:page.screenshot(path=str(out/(label+'-failure.png')),timeout=10000)
   except Exception:pass
   raise
  finally:page.close()
 browser.close()
print('Actual game Low: all matched source locations, source controls and unobstructed freeway centres verified')
