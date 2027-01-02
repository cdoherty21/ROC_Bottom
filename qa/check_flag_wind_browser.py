"""Actual ROC matched flag-cloth review: candidate source and pinned public world.
Both captures use the same live renderer, view, weather, terrain and contact data.
"""
import os,base64, json, pathlib, re, shutil, threading, http.server, math
from functools import partial
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();live=root/'work/live';candidate=root/'work/flag-candidate';out=root/'qa-flag-wind';out.mkdir(exist_ok=True);candidate.mkdir(exist_ok=True)
version=json.loads((live/'release.json').read_text())['version'];assert version=='62e70f0df9',version
modules=('photoreal3d.js',)
if os.environ.get('ROC_VISUAL_INTEGRATED')=='1':
 candidate=root/'work/main-fixture'
 assert (candidate/'qa-candidate.json').exists(), 'Missing exact integrated runtime'
else:
 for p in live.iterdir():
  if p.name in ('.git',*(n.replace('.mjs','.js') for n in modules)):continue
  (candidate/p.name).symlink_to(p.resolve(),target_is_directory=p.is_dir())
 for n in modules:
  s=(root/n).read_text();s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
  s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],s)
  (candidate/n.replace('.mjs','.js')).write_text(s)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(candidate)));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':1120,'height':700},device_scale_factor=1);errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:errors.append(e.text) if e.type=='error' and ('shader' in e.text.lower() or 'webglprogram' in e.text.lower())else None)
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1&hold=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=300000)
  page.evaluate("()=>roc3d.respawnAt({x:-703,y:530,name:'Downtown flag visual QA'},[])")
  page.wait_for_function("""()=>{const R=roc3d;let ok=false;R.scene.traverse(o=>{if(o.isMesh&&o.name==='flag'&&o.geometry?.attributes.position?.count>8)ok=true});return R.me.ready&&!R.travel()&&ok}""",timeout=300000)
  captures=page.evaluate("""async version=>{
   const R=roc3d,T=await import('./vendor/three.module.min.js'),w=R.weather();R.clock().running=false;w.set({...R.shell().settings,weather:'sun',time:'day',season:'summer'});w.setSky({a:'day',b:'day',t:0});
   const candidates=[];R.scene.traverse(o=>{if(o.isMesh&&o.name==='flag'&&o.geometry?.attributes.position?.count>8)candidates.push(o)});
   // Select an actual existing cloth mesh. Do not introduce or relocate any flags.
   candidates.sort((a,b)=>a.getWorldPosition(new T.Vector3()).distanceTo(R.camera.position)-b.getWorldPosition(new T.Vector3()).distanceTo(R.camera.position));
   const m=candidates[0],attr=m.geometry.attributes.position;m.updateWorldMatrix(true,false);
   const first=new T.Vector3().fromBufferAttribute(attr,0),second=new T.Vector3().fromBufferAttribute(attr,1),third=new T.Vector3().fromBufferAttribute(attr,2);
   const normal=second.clone().sub(first).cross(third.clone().sub(first)).normalize().transformDirection(m.matrixWorld);
   const center=first.clone().add(second).add(third).multiplyScalar(1/3).applyMatrix4(m.matrixWorld);if(normal.dot(R.camera.position.clone().sub(center))<0)normal.negate();
   R.camera.position.copy(center).addScaledVector(normal,4.5);R.camera.position.y+=.3;R.camera.lookAt(center);R.camera.fov=55;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
   const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark);if(sky)sky.position.copy(R.camera.position);
   const mat=m.material,old=mat.onBeforeCompile,key=mat.customProgramCacheKey;let clock,shader;
   mat.onBeforeCompile=(p,r)=>{old(p,r);clock=p.uniforms.prFlagTime;shader=p.vertexShader;};mat.customProgramCacheKey=()=>key.call(mat)+'-actual-qa';mat.needsUpdate=true;
   R.renderer.compile(R.scene,R.camera);R.renderer.setRenderTarget(null);R.renderer.render(R.scene,R.camera);
   if(!clock||!shader.includes('fly*fly'))throw Error('Flag shader missing');
   const snap=t=>{clock.value=t;R.renderer.render(R.scene,R.camera);return {png:R.renderer.domElement.toDataURL('image/png').split(',')[1],calls:R.renderer.info.render.calls,tri:R.renderer.info.render.triangles};};
   const before=snap(.1),after=snap(.9);
   return {before,after,meshes:candidates.length,vertices:attr.count,clock:clock.value,center:center.toArray(),fixedHoist:shader.includes('clamp(uv.x, 0., 1.)'),flagShadow:!!m.customDepthMaterial};
  }""",version)
  for k in ('before','after'):(out/(k+'.png')).write_bytes(base64.b64decode(captures[k].pop('png')))
  delta=ImageChops.difference(Image.open(out/'before.png').convert('RGB'),Image.open(out/'after.png').convert('RGB'));pixels=sum(max(v)>6 for v in delta.getdata());print('actual flag matched frames',captures,'changed pixels',pixels,flush=True)
  assert captures['fixedHoist'] and captures['flagShadow'] and captures['before']==captures['after'] and pixels>5 and not errors,(pixels,errors)
 finally:browser.close();server.shutdown()
