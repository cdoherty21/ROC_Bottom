"""Actual same-scene A/B of the Low camera-view distant tree optimization."""
import base64,json,math,pathlib,re,shutil,sys,threading,http.server
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();live=(root/'work/live').resolve();candidate=(root/'work/cull-candidate').resolve();out=(root/'qa-view-culling').resolve();out.mkdir(exist_ok=True)
quality=sys.argv[1];version=json.load(open(live/'release.json'))['version']
candidate.mkdir(exist_ok=True)
for p in live.iterdir():
 if p.name in ('.git','tree3d.js'):continue
 if not (candidate/p.name).exists():(candidate/p.name).symlink_to(p,target_is_directory=p.is_dir())
s=(root/'tree3d.js').read_text()
s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],s)
for path in re.findall(r"""\bfrom\s*['"](\./[\w./-]+\.js)\?v=""",s):assert (live/path).is_file(),path
(candidate/'tree3d.js').write_text(s)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
from functools import partial
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(candidate)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
SITES=[{'key':'rossman','x':7034.8,'y':3181.9,'yaws':[0,90,180,270,0]},{'key':'i490','x':7119.61,'y':-5371.88,'yaws':[0,90,180,270]}]
PAIR="""async({site,yaw,version,season})=>{
 const R=roc3d,C=R.camera,T=await import('./tree3d.js?v='+version),W=await import('./weather.js?v='+version),F=await import('./foliage3d.js?v='+version);
 R.clock().hour=13;R.clock().running=false;R.weather().set({...R.shell().settings,time:'day',weather:'sun',season,clock:'frozen'});R.weather().setSky({a:'day',b:'day',t:0});R.weather().tick(5);
 const ground=R.walkGround(site.x,site.y),z=ground+1.8,a=yaw*Math.PI/180;
 C.position.set(site.x,z,-site.y);C.lookAt(site.x+Math.sin(a),z-.035,-site.y-Math.cos(a));C.fov=65;C.updateProjectionMatrix();C.updateMatrixWorld(true);
 const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.cloudDark&&o.material?.uniforms?.sunDir);
 // Prepare the whole original renderer once at the fixed review camera.
 // Subsequent captures exercise only the real tree pass; no grass refresh,
 // material streaming or horizon animation can happen between these two
 // synchronous raw renders.
 T.setFarTreeCullingEnabled(false,true);R.renderReview();
 const near=R.scene.children.find(g=>g.name==='near trees');
 if(!near)throw Error('The actual tree pools are missing');
 const opts={woodMat:near.children[0].material,leafMat:near.children[2].material,low:R.quality==='low',shadows:R.quality!=='low',winter:season==='winter'};
 const snap=enabled=>{
   T.setFarTreeCullingEnabled(enabled);T.tickTrees(R.scene,C,opts);
   if(W.TREE_WIND)W.TREE_WIND.value=5;if(F.FOLIAGE_TIME)F.FOLIAGE_TIME.value=5;
   if(sky){sky.position.copy(C.position);if(sky.material.uniforms.time)sky.material.uniforms.time.value=42;}
   R.renderer.setRenderTarget(null);R.renderer.render(R.scene,C);
   const png=R.renderer.domElement.toDataURL('image/png').split(',')[1];
   const colliders=[...R.chunks.values()].reduce((n,v)=>n+(v.colliders?.length||0),0),samples=[];
   for(let x=-10;x<=10;x+=5)for(let y=-10;y<=10;y+=5)samples.push(R.walkGround(site.x+x,site.y+y));
   return {png,stats:T.treeCullingStats(),draws:R.renderer.info.render.calls,tri:R.renderer.info.render.triangles,colliders,samples,tiles:[...R.stream().target].sort(),camera:C.position.toArray()};
 };
 const before=snap(false),after=snap(true);return {before,after,quality:R.quality};
}"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=browser.new_page(viewport={'width':900,'height':560},device_scale_factor=1);errs=[]
 page.on('pageerror',lambda e:(errs.append(str(e)),print('pageerror',e,flush=True)))
 page.on('console',lambda m:(errs.append(m.text),print('shader',m.text,flush=True)) if m.type=='error' and ('shader' in m.text.lower() or 'WebGLProgram' in m.text) else None)
 try:
  page.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
  report=[]
  for site in SITES:
   page.evaluate("s=>roc3d.respawnAt({x:s.x,y:s.y,name:s.key},[])",site)
   tile=f'256:{math.floor(site["x"]/256)}:{math.floor(site["y"]/256)}'
   try:
    page.wait_for_function("id=>{const R=roc3d,S=R.stream();return R.me.ready&&!R.travel()&&R.chunks.get(id)?.group&&S.target.size>=Math.min(9,R.QUALITY.max_chunks)&&[...S.target].every(t=>S.cache.has(t)&&R.chunks.get(t)?.group)&&S.pending.size===0&&R.scene.children.some(g=>g.name==='near trees')}",arg=tile,timeout=420000)
   except Exception:
    print('stream stalled',site['key'],page.evaluate("()=>{const R=roc3d,S=R.stream();return {target:[...S.target],cache:[...S.cache.keys()],built:[...R.chunks.entries()].filter(([id,v])=>v.group).map(([id])=>id),pending:[...S.pending],failed:[...S.failed.keys()],error:S.lastError,cap:R.QUALITY.max_chunks,bytes:S.bytes}}"),flush=True)
    raise
   page.wait_for_timeout(1600)
   for i,(yaw,season) in enumerate([(v,'summer') for v in site['yaws']]+[(0,'winter')]):
    key=f'{site["key"]}-{yaw}-{season}-{i}'
    d=page.evaluate(PAIR,{'site':site,'yaw':yaw,'version':version,'season':season})
    b,a=d['before'],d['after'];assert d['quality']==quality
    for label,o in [('before',b),('after',a)]: (out/f'{key}-{label}.png').write_bytes(base64.b64decode(o.pop('png')))
    images=[Image.open(out/f'{key}-{l}.png').convert('RGB') for l in ['before','after']]
    delta=ImageChops.difference(*images);pixels=sum(max(p)>12 for p in delta.getdata());fraction=pixels/(images[0].width*images[0].height)
    d.update(key=key,differentPixels=pixels,differenceFraction=fraction);report.append(d)
    print(key,'before',b['stats'],b['draws'],b['tri'],'after',a['stats'],a['draws'],a['tri'],'pixels',pixels,flush=True)
    assert a['tiles']==b['tiles'] and a['colliders']==b['colliders'] and a['samples']==b['samples'] and a['camera']==b['camera'],(key,'world state changed')
    assert a['stats']['resident']==b['stats']['resident'] and a['stats']['farSelected']==b['stats']['farSelected'] and a['stats']['nearSelected']==b['stats']['nearSelected'],(key,'tree selection changed')
    assert fraction<.003,(key,'visible scene changed',fraction)
    if quality=='low':
     assert b['stats']['farDrawn']==b['stats']['farSelected'] and a['stats']['farDrawn']<=b['stats']['farDrawn'] and a['tri']<=b['tri']*1.01 and a['draws']<=b['draws']*1.02,(key,b,a)
    else:assert a['stats']==b['stats'] and abs(a['tri']-b['tri'])<100,(key,'Auto changed')
    (out/'report.json').write_text(json.dumps(report,indent=2))
  if quality=='low':
   summer=[r for r in report if '-summer-' in r['key']]
   assert sum(r['after']['tri'] for r in summer)<=sum(r['before']['tri'] for r in summer)*.95,'less than 5% fewer submitted triangles across matched views'
   assert sum(r['after']['stats']['farDrawn'] for r in summer)<sum(r['before']['stats']['farDrawn'] for r in summer)*.6,'camera pruning not material'
  assert not errs,errs
 finally:
  page.close();browser.close();server.shutdown()
