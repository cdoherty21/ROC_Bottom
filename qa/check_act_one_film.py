"""Actual Act I graphics A/B: real native actor factory, real shared interiors,
same runtime renderer and exact baseline/candidate camera for matched visuals.
Native campaign opening is reached via actual menu, movement, and E action.
Remaining scenes use the real director but never advance the campaign state.
"""
import pathlib,threading,http.server,shutil,json,os,sys,math,io,base64
from PIL import Image,ImageChops,ImageStat,ImageDraw
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
quality=sys.argv[3] if len(sys.argv)>3 else 'low'
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]; report={'quality':quality,'shots':[], 'errors':errors}
def save(): (out/'report.json').write_text(json.dumps(report,indent=2))
def check(page,expr,timeout=150000,**kw):return page.wait_for_function(expr,timeout=timeout,polling=100,**kw)
def walk_room(page,target):
 # Plan on exact pure swept capsule rules, then traverse every segment via
 # normal keyboard input. No indoor state/position injection or warp.
 start=page.evaluate("roc3d.storyInterior().position");travelled=0
 for attempt in range(5):
  if math.hypot(start['x']-target['x'],start['z']-target['z'])<.68 and abs(start['y']-target['y'])<.3:break
  path=page.evaluate("""async target=>{const r=roc3d.storyInterior(),p=r.position,{STORY_INTERIORS,moveInterior}=await import('./story_interior_core.js'),layout=STORY_INTERIORS[r.id],hidden=r.stats().hidden,step=.30,q=[{...p,path:[]}],seen=new Set();const key=a=>Math.round((a.x-p.x)/step)+':'+Math.round((a.z-p.z)/step)+':'+Math.round(a.y*100);seen.add(key(p));for(let i=0;i<q.length;i++){const a=q[i];if(Math.hypot(a.x-target.x,a.z-target.z)<.55&&Math.abs(a.y-target.y)<.22){let path=[];for(const t of a.path){const prev=path.at(-1);if(prev?.dir===t.dir)path[path.length-1]=t;else path.push(t);}return path;}for(const [dx,dz,dir] of [[step,0,'d'],[-step,0,'a'],[0,step,'w'],[0,-step,'s']]){const b=moveInterior(layout,a,dx,dz,{hidden});if(Math.hypot(b.x-a.x,b.z-a.z)<.25)continue;const k=key(b);if(seen.has(k))continue;seen.add(k);q.push({...b,path:[...a.path,{x:b.x,y:b.y,z:b.z,dir}]});}}throw Error('No continuous safe interior route to target');}""",target)
  for t in path:
   before=page.evaluate("roc3d.storyInterior().position");axis='x' if t['dir'] in ('a','d') else 'z';direction=1 if t['dir'] in ('d','w') else -1
   if direction*(t[axis]-before[axis])<.12:continue
   k=({'w':'s','s':'w','a':'d','d':'a'} if abs(math.cos(before.get('yaw',0))+1)<.01 else {}).get(t['dir'],t['dir']);page.keyboard.down(k)
   try:
    check(page,'v=>{const p=roc3d.storyInterior().position;return p&&v.direction*(v.target-p[v.axis])<.14}',max(6000,int(abs(t[axis]-before[axis])*1650+3500)),arg={'direction':direction,'axis':axis,'target':t[axis]})
   except Exception:
    print('indoor leg retry',t,page.evaluate("roc3d.storyInterior().position"),flush=True)
   finally:page.keyboard.up(k)
   after=page.evaluate("roc3d.storyInterior().position");travelled+=math.hypot(after['x']-before['x'],after['z']-before['z'])
  start=page.evaluate("roc3d.storyInterior().position")
 else:raise AssertionError(('Indoor objective did not become reachable',target,start))
 return travelled
def store_pair(name,pair):
    images={}
    for k in ('before','matched','after'):
        img=Image.open(io.BytesIO(base64.b64decode(pair[k].pop('png').split(',',1)[1]))).convert('RGB')
        img.save(out/(name+'-'+k+'.png'));images[k]=img
        assert pair[k]['calls']>0 and pair[k]['triangles']>0,(name,pair[k])
    d=ImageChops.difference(images['before'],images['matched'])
    diff=ImageStat.Stat(d).mean
    # Both comparison views use the identical baseline pose, FOV and camera.
    assert pair['before']['camera']==pair['matched']['camera'],(name,pair['before']['camera'],pair['matched']['camera'])
    assert max(diff)>.35,(name,diff)
    # Permit authored stage props/curtains but reject an unbounded draw/triangle increase.
    assert pair['matched']['calls']<=pair['before']['calls']+18,(name,pair)
    assert pair['matched']['triangles']<=pair['before']['triangles']*1.08+750,(name,pair)
    lum=[ImageStat.Stat(im.convert('L')).mean[0] for im in images.values()]
    # Do not crush the usable frame into darkness.
    assert lum[1]>=lum[0]*.55 and lum[1]>18,(name,lum)
    report['shots'].append({'name':name,'meanRGB':diff,'luminance':lum,**pair});save();print(name,report['shots'][-1],flush=True)
try:
 with sync_playwright() as pw:
    chrome=os.environ.get('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
    browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1024,'height':640})
    page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
    page.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}&hold=1',wait_until='commit')
    check(page,'window.roc3d?.renderer');page.evaluate("""()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=(s,c)=>{if(roc3d.ow()?.story?.cinematic?.active)r.__qaDraw(s,c)}}""")
    page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click()
    page.locator('[data-mission="1"][data-state=current]').click()
    check(page,'roc3d.me.ready&&roc3d.ow()?.story.enabled&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
    assert page.evaluate('roc3d.quality')==quality
    if not page.evaluate('roc3d.ow().story.phoneOpen'):page.keyboard.press('k')
    if page.locator('[data-arg=mission]').count():page.locator('[data-arg=mission]').first.click()
    page.get_by_role('button',name='Accept mission',exact=True).click()
    check(page,'roc3d.ow().story.story.state.active&&roc3d.me.ready&&!roc3d.travel()',240000)
    check(page,'roc3d.storyInterior().stats()?.waking||roc3d.storyInterior().stats()?.woke',240000)
    # Capture the genuine wake sequence with the exact same native actor and frozen camera.
    wake=page.evaluate("""async()=>{
       const r=roc3d,i=r.storyInterior(),scene=i.scene,cam=i.camera.clone(),v=(await (await fetch('./release.json')).json()).version;
       const T=await import('./vendor/three.module.min.js?v='+v),{STORY_INTERIORS}=await import('./story_interior_core.js?v='+v),{createStoryInteriorArt}=await import('./film-before-interior.js?v='+v);
       const now=scene.children.find(o=>o.name==='story-interior-art-home');if(!now)throw Error('actual bedroom art missing');
       const before=createStoryInteriorArt(T,STORY_INTERIORS.home);before.position.copy(now.position);before.rotation.copy(now.rotation);
       const snap=()=>{const start=performance.now();r.renderer.__qaDraw(scene,cam);return {png:r.renderer.domElement.toDataURL('image/png'),calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,ms:performance.now()-start,camera:[...cam.position.toArray(),...cam.quaternion.toArray(),cam.fov]}};
       scene.remove(now);scene.add(before);let a=snap();scene.remove(before);scene.add(now);before.userData.dispose();const b=snap();
       return {before:a,matched:b,after:{...b},native:!!r.anim()?.rig?.realisticFace,wake:i.stats()};
    }""")
    assert wake['native'],wake['wake'];store_pair('01-bedroom',wake)
    check(page,'roc3d.storyInterior().stats()?.woke&&!roc3d.storyInterior().stats().waking',45000)
    t=page.evaluate('roc3d.ow().story.target()')
    walk_room(page,{'x':t['x'],'z':-t['y'],'y':t['z']})
    page.keyboard.press('e');check(page,'roc3d.ow().story.cinematic.active')
    initial=page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
    check(page,'roc3d.ow().story.cinematic.debug.index>=0',30000)
    page.screenshot(path=out/'native-breakfast-ui.png',timeout=90000)
    page.locator('[data-action=cut-pause]').click();page.locator('[data-action=cut-replay]').click()
    page.keyboard.press('Escape');check(page,'!roc3d.ow().story.cinematic.active&&!roc3d.ow().story.phoneOpen')
    assert initial==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
    # The native opening has already rendered above. Software Chromium
    # can spend >1s every frame on repeated readbacks; preserve actual
    # animation/dialogue time and E interaction, but throttle redundant
    # renders during completion. The A/B captures below still use real draw.
    page.evaluate("""()=>{let last=0;const r=roc3d.renderer;r.render=(s,c)=>{if(roc3d.ow()?.story?.cinematic?.active&&performance.now()-last>650){last=performance.now();r.__qaDraw(s,c);}}}""")
    page.keyboard.press('e');check(page,'roc3d.ow().story.cinematic.active')
    check(page,'roc3d.ow().story.story.state.step===1&&!roc3d.ow().story.cinematic.active',120000)
    report['nativeSmoke']='Menu → Accept → bedroom wake → real walking → E cinematic → pause/replay → Escape unchanged → E → complete exactly once'
    # Remaining real authored scenes render without altering mission state.
    setup=page.evaluate("""async()=>{
       const r=roc3d,l=r.ow().story,v=(await(await fetch('./release.json')).json()).version;
       const {ACT_ONE,ACT_ONE_CINEMATICS}=await import('./story_act_one.js?v='+v),{createStoryCinematics:old}=await import('./film-before-director.js?v='+v),{cinematicMarkup}=await import('./story_cinematics.js?v='+v),{interiorPlan}=await import('./story_interior_core.js?v='+v);
       if(!window.__qaFilmNativeActor)throw Error('actual native factory unavailable');
       window.filmReview={before:old({makeActor:window.__qaFilmNativeActor}),after:l.cinematic,scenes:[],markup:cinematicMarkup};
       for(const mission of ACT_ONE)for(const [step,stage] of mission.steps.entries()){
         const pages=stage.type==='scene'?ACT_ONE_CINEMATICS[stage.scene]:[null];
         for(const [p,pg] of pages.entries()){
           const name=mission.id===1&&step===1?'02-breakfast':pg?.art==='cash'?'03-cash':mission.id===4&&stage.site==='a1Mario'&&stage.lines?.some(s=>s.startsWith('Ryan:'))?'04-recognition':pg?.art==='cards21'?'05-last-card':pg?.art==='loss'?'06-casino-loss':null;
           if(name&&!filmReview.scenes.some(x=>x.name===name))filmReview.scenes.push({name,mission,stage,page:pg,p,total:pages.length,interior:interiorPlan(mission.id,step,0)});
         }
       }
       return filmReview.scenes.map(x=>x.name)
    }""")
    assert len(setup)==5,setup
    snapshot=page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
    for i,name in enumerate(setup):
       pair=page.evaluate("""i=>{
         const r=roc3d,l=r.ow().story,f=filmReview,a=f.scenes[i],u=l.phone.querySelector('#story-content'),renderer=r.renderer,canvas=renderer.domElement,was=renderer.render;
         u.innerHTML=f.markup(a.mission,a.stage,a.page,a.p,a.total,'qa-next');
         const retained={};
         function sceneFor(d){
           let frame;renderer.render=(s,c)=>{frame={scene:s,camera:c.clone(),exposure:renderer.toneMappingExposure}};
           try{d.start({...a,ui:u,key:'qa-film:'+a.name,onComplete:()=>{}});d.action('cut-replay');for(let j=0;j<12;j++)d.draw(renderer,canvas,.08);d.action('cut-pause');d.draw(renderer,canvas,0);if(!frame)throw Error('no actual stage frame');return frame;}finally{renderer.render=was;}
         }
         function snap(frame,cam){
           const old=renderer.toneMappingExposure;renderer.toneMappingExposure=frame.exposure;
           const start=performance.now();renderer.__qaDraw(frame.scene,cam);
           const actors=[];frame.scene.traverse(o=>{if(!o.name?.startsWith('cutscene-actor-'))return;const g=o.userData.pedRig,b=[];g?.model?.traverse(x=>{if(x.isBone)b.push(x.name)});actors.push({id:o.name.slice(15),realistic:!!g?.realisticFace,bones:new Set(b).size,clips:Object.keys(g?.clips||{}).length})});
           const out={png:canvas.toDataURL('image/png'),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,ms:performance.now()-start,camera:[...cam.position.toArray(),...cam.quaternion.toArray(),cam.fov],actors};renderer.toneMappingExposure=old;return out;
         }
         let b,c;
         try{
           b=sceneFor(f.before);const base=snap(b,b.camera),baseDebug=f.before.debug;f.before.stop();c=sceneFor(f.after);
           const matched=snap(c,b.camera),after=snap(c,c.camera);return {before:base,matched,after,baseDebug,debug:f.after.debug};
         }finally{f.before.stop();f.after.stop();renderer.render=was;}
       }""",i)
       assert all(x['bones']==65 and x['clips']>=40 and (x['id']=='dealer' or x['realistic']) for x in pair['after']['actors']),pair['after']['actors']
       assert pair['baseDebug']['sharedRoom']==pair['debug']['sharedRoom'],(name,pair['baseDebug'],pair['debug'])
       store_pair(name,pair)
    assert snapshot==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
    assert not errors,errors
    ss=Image.new('RGB',(1024,((640//2)+24)*len(report['shots'])),'#20242a');draw=ImageDraw.Draw(ss)
    for i,s in enumerate(report['shots']):
       for j,k in enumerate(('before','after')):
          y=i*344;draw.text((j*512+8,y+5),s['name']+' '+k,fill='white')
          ss.paste(Image.open(out/(s['name']+'-'+k+'.png')).resize((512,320)),(j*512,y+24))
    ss.save(out/'matched-film-review.jpg',quality=94)
    report['result']='PASS';save();browser.close()
finally:save();server.shutdown()
