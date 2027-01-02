"""Real game boot, actual police controller and character/vehicle factories.
A closed synthetic display scene isolates the visual assets from map traffic.
No player save edits or real-world patrol locations.
"""
import base64,json,pathlib,shutil,threading,http.server,sys
from functools import partial
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright
root=pathlib.Path('work/main-fixture').resolve()
quality=sys.argv[1]
out=pathlib.Path('qa-patrol-'+quality);out.mkdir(exist_ok=True)
version=json.loads((root/'release.json').read_text())['version']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=b.new_page(viewport={'width':1024,'height':640},device_scale_factor=1)
 page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',e,flush=True)))
 page.on('console',lambda m:(errors.append(m.text),print('SHADER ERROR',m.text,flush=True)) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
  page.locator('#gs-free-roam').click()
  page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.police&&!roc3d.shell()?.opaqueMenu',timeout=300000)
  page.evaluate('v=>{window.__qaVersion=v}',version)
  page.wait_for_function("async()=>{const H=await import('./humanoid.js?v='+__qaVersion);return H.humanoidReady()}",timeout=90000)
  data=page.evaluate("""async v=>{
    const [T,W,O]=await Promise.all([import('./vendor/three.module.min.js?v='+v),import('./police_world.js?v='+v),import('./open_world.js?v='+v)]);
    const scene=new T.Scene();scene.background=new T.Color(0xaab7c2);
    scene.add(new T.HemisphereLight(0xf5f6ff,0x63666c,2.2));const sun=new T.DirectionalLight(0xffeed6,3.1);sun.position.set(7,11,8);scene.add(sun);
    const ground=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:0x606367,roughness:.94}));ground.rotation.x=-Math.PI/2;scene.add(ground);
    const group=new T.Group();scene.add(group);const points=[60,90,120,150],edges=points.map(x=>({pts:[[x,-5],[x,5]],len:10}));let pick=0;
    const P={x:0,y:0,z:0,speed:0,driving:false,heading:0,down:false,crouch:false};
    const fixture=W.createPolice({root:group,V3:(x,y,z)=>new T.Vector3(x,z,-y),groundAt:()=>0,walkGroundAt:()=>0,
      colliderHit:()=>false,walkBlocked:()=>false,loaded:()=>true,roadAt:()=>true,hidden:()=>true,
      graph:()=>({edges,nodes:new Map()}),nav:{nearestWalkable:(x,y)=>({x,y}),clear:()=>true},traffic:{peds:[],cars:[],pickSpot:()=>({e:edges[pick++%edges.length],s:5})},
      player:()=>P,car:{x:0,y:0},officer:O.officerModel,toast:()=>{},knockPlayer:()=>false,low:roc3d.quality==='low',godMode:true});
    const old=Math.random;Math.random=()=>.99;
    try {
      for(let i=0;i<4;i++)fixture.wanted.report('assault',0,0);
      for(let i=0;i<4;i++)fixture.update(1/60);
      const cars=fixture.cars.slice(),crewBefore=cars.map(c=>c.crew);
      const oinfo=cars.map(c=>({appearance:c.appearance,kind:c.v.kind,dimensions:c.mesh.userData.dims,wheelCount:c.mesh.userData.wheels?.length,bar:[c.mesh.userData.lightbar?.red.length,c.mesh.userData.lightbar?.blue.length]}));
      if(cars.length!==4)throw Error('failed to spawn all four visual variants');
      // Exercise actual game crew-model construction and verify agency inheritance.
      for(const c of cars)c.v.health=0;fixture.update(1/60);
      const officers=fixture.foot.slice();const people=officers.map(f=>({agency:f.agency,meshAgency:f.mesh.userData.patrolAgency,anim:!!f.mesh.userData.anim,skinned:!!f.mesh.getObjectByProperty('isSkinnedMesh',true)}));
      // Render actual spawned meshes under a shared neutral display light.
      const renderer=roc3d.renderer,previousSize=renderer.getSize(new T.Vector2()),previousPixel=renderer.getPixelRatio();
      renderer.setPixelRatio(1);renderer.setSize(1024,640,false);
      let images=[];
      for(let i=0;i<4;i++){
        for(const c of cars)c.mesh.visible=false;for(const f of officers)f.mesh.visible=false;
        const c=cars[i];c.mesh.visible=true;c.mesh.position.set(0,0,0);c.mesh.rotation.set(0,0,0);
        const f=officers[i*2];if(f){f.mesh.visible=true;f.mesh.position.set(1.7,0,.7);f.mesh.rotation.set(0,.65,0);for(let j=0;j<20;j++)f.mesh.userData.anim.update(1/30,{speed:0,grounded:true,vz:0,heading:0,action:null});}
        const cam=new T.PerspectiveCamera(39,1024/640,.1,100);cam.position.set(4.6,2.65,5.5);cam.lookAt(.45,.9,0);renderer.render(scene,cam);
        images.push({png:renderer.domElement.toDataURL('image/png').split(',')[1],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
      }
      renderer.setPixelRatio(previousPixel);renderer.setSize(previousSize.x,previousSize.y,false);
      fixture.clearAll();return {cars:oinfo,crewBefore,people,clean:fixture.cars.length===0&&fixture.foot.length===0,images};
    }finally{Math.random=old;}
  }""",version)
  for i,v in enumerate(data['images']):
   (out/f'variant-{i}.png').write_bytes(base64.b64decode(v.pop('png')))
  (out/'report.json').write_text(json.dumps(data,indent=2))
  print(json.dumps(data),flush=True)
  assert [c['appearance']['variant'] for c in data['cars']]==[0,1,2,3]
  assert [c['appearance']['agency'] for c in data['cars']]==['city','city','state','state']
  assert data['crewBefore']==[2,2,2,2]
  assert all(c['kind']=='police' and c['wheelCount']==4 and c['bar'][0]>0 and c['bar'][1]>0 for c in data['cars'])
  assert all(c['dimensions']['len']==4.98 and c['dimensions']['width']==1.99 for c in data['cars'])
  assert [x['agency'] for x in data['people']]==['city']*4+['state']*4
  assert all(x['anim'] and x['skinned'] and x['agency']==x['meshAgency'] for x in data['people'])
  assert data['clean'] and not errors,errors
  sheet=Image.new('RGB',(1024,2*344),'#181d26');draw=ImageDraw.Draw(sheet)
  for i,name in enumerate(['City SUV','City sedan','State-inspired SUV','State-inspired sedan']):
   im=Image.open(out/f'variant-{i}.png').convert('RGB');im.thumbnail((512,320))
   x,y=(i%2)*512,(i//2)*344;draw.text((x+10,y+4),name,fill='white');sheet.paste(im,(x,y+24))
  sheet.save(out/'lineup.jpg',quality=93)
 finally:
  b.close();server.shutdown()
