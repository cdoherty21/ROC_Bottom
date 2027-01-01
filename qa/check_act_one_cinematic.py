"""Render the 25 real canonical dialogue/cinematic pages using the existing
game's Three renderer, native actor maker, and director. The first page is
opened through the actual campaign UI; the remaining shot coverage exercises
the same director without advancing or paying any story checkpoint."""
import pathlib, threading, http.server, shutil, json, os, sys, math
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]; report={'shots':[], 'errors':errors}
APPROVED_CAST={'connor','nico','lena','wes','broker','mick','brick','rae','jules','cal','zeke','hank','noa','callahan'}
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

try:
    with sync_playwright() as pw:
        chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':1024,'height':640})
        page.add_init_script(script="window.qaMedia=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.src.includes('/audio/act1/')){this.addEventListener('ended',()=>qaMedia.push({src:this.currentSrc,time:this.currentTime,duration:this.duration}),{once:true});}return play.apply(this,arguments);};")
        page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit')
        check(page,'window.roc3d?.renderer');page.evaluate("""()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);window.qaActors=[];
        r.__qaAuditDraw=(s,c)=>{const actors=[];s.traverse(o=>{if(!o.name?.startsWith('cutscene-actor-'))return;const a=o.userData.anim,g=o.userData.pedRig,b=[];g?.model?.traverse(x=>{if(x.isBone)b.push(x.name)});actors.push({id:o.name.slice(15),realistic:!!g?.realisticFace,cloth:!!g?.referenceWardrobe,bones:new Set(b).size,clips:Object.keys(g?.clips||{}).length,seat:(a?.w?.Sitting_Idle_Loop||0)+(a?.w?.Sitting_Talking_Loop||0),seatedTalking:a?.w?.Sitting_Talking_Loop||0,expressions:a?.expressionTargets?.length||0});});if(actors.length)window.qaActors=actors;r.__qaDraw(s,c);};
        r.render=(s,c)=>{if(roc3d.ow()?.story?.cinematic?.active)r.__qaAuditDraw(s,c)}}""")
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click()
        page.locator('[data-mission="1"][data-state=current]').click()
        check(page,'roc3d.me.ready&&roc3d.ow()?.story.enabled&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
        if not page.evaluate('roc3d.ow().story.phoneOpen'):page.keyboard.press('k')
        if page.locator('[data-arg=mission]').count():page.locator('[data-arg=mission]').first.click()
        page.get_by_role('button',name='Accept mission',exact=True).click()
        check(page,'roc3d.ow().story.story.state.active&&roc3d.me.ready&&!roc3d.travel()',240000)
        check(page,'roc3d.storyInterior().stats()?.waking||roc3d.storyInterior().stats()?.woke',240000)
        page.evaluate('()=>{const i=roc3d.storyInterior(),r=roc3d.renderer;r.__qaDraw(i.scene,i.camera)}')
        page.screenshot(path=out/'fresh-bedroom-wake.png',timeout=90000)
        check(page,'roc3d.storyInterior().stats()?.woke&&!roc3d.storyInterior().stats().waking',45000)
        report['freshWake']=page.evaluate('roc3d.storyInterior().stats()')
        if os.environ.get('ROC_QA_CAST_V7')=='1':
            report['wakeHead']=page.evaluate('roc3d.anim()?.rig?.realisticFace===true');assert report['wakeHead']
        check(page,"document.getElementById('minimap')?.getAttribute('aria-label')?.startsWith('Interior minimap:')")
        assert page.evaluate("getComputedStyle(document.getElementById('ow-status')).display==='none'")
        report['roomMinimapLabel']=page.evaluate("document.getElementById('minimap').getAttribute('aria-label')")
        t=page.evaluate('roc3d.ow().story.target()')
        walk_room(page,{'x':t['x'],'z':-t['y'],'y':t['z']})
        page.keyboard.press('e')
        check(page,'roc3d.ow().story.cinematic.active')
        before=page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        voice_available=page.evaluate("fetch('./act_one_voice.js').then(r=>r.ok).catch(()=>false)")
        if voice_available:
            check(page,'roc3d.ow().story.cinematic.debug.voiceTime>.04&&roc3d.ow().story.cinematic.debug.voiceReadyState>=2',20000)
            report['voicePlayback']=page.evaluate('roc3d.ow().story.cinematic.debug')
        else:
            check(page,'roc3d.ow().story.cinematic.debug.index>=0')
        if page.evaluate('!!roc3d.storyInterior'):
            assert page.evaluate("getComputedStyle(document.getElementById('roc-story-interior-name')).visibility==='hidden'"),'Room label must not leak into the cinematic'
            assert page.evaluate("getComputedStyle(document.getElementById('minimap')).visibility==='hidden'"),'Local minimap must also be suppressed in the cutscene'
        page.screenshot(path=out/'actual-first-dialogue.png',timeout=90000)
        page.locator('[data-action=cut-pause]').click();page.locator('[data-action=cut-replay]').click()
        page.keyboard.press('Escape')
        check(page,'!roc3d.ow().story.cinematic.active&&!roc3d.ow().story.phoneOpen')
        assert before==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        if page.evaluate('!!roc3d.storyInterior'):
            assert page.evaluate("roc3d.storyInterior().active&&getComputedStyle(document.getElementById('roc-story-interior-name')).visibility!=='hidden'")
            assert page.evaluate("getComputedStyle(document.getElementById('minimap')).visibility!=='hidden'&&document.getElementById('minimap').getAttribute('aria-label').startsWith('Interior minimap:')&&getComputedStyle(document.getElementById('ow-status')).display==='none'")
            page.evaluate('()=>{const i=roc3d.storyInterior(),r=roc3d.renderer;r.__qaDraw(i.scene,i.camera)}')
            page.screenshot(path=out/'restored-indoor-after-cinematic.png',timeout=90000)
        page.keyboard.press('e');check(page,'roc3d.ow().story.cinematic.active')
        check(page,'roc3d.ow().story.story.state.step===1&&!roc3d.ow().story.cinematic.active',45000)
        check(page,'roc3d.ow().story.story.state.step===1&&!roc3d.ow().story.cinematic.active')
        report['checkpoint']='actual E → pause/replay → exit unchanged → E → complete once'
        if page.evaluate('!!roc3d.storyInterior'):
            entry=page.evaluate("async()=>{const r=roc3d.storyInterior(),{STORY_INTERIORS}=await import('./story_interior_core.js');return STORY_INTERIORS[r.id].entry}");walk_room(page,entry)
            page.keyboard.press('e')
            check(page,'!roc3d.storyInterior().active')
            check(page,"!document.getElementById('minimap').getAttribute('aria-label')?.startsWith('Interior minimap:')")
            assert page.evaluate("getComputedStyle(document.getElementById('ow-status')).display!=='none'")
            report['roomHUDRestoration']='passed after actual door exit'
            if os.environ.get('ROC_QA_HUD_ONLY')=='1':
                assert not errors,errors;report['result']='PASS';save();browser.close();sys.exit(0)
        # The production module and real actor maker are retained in the
        # director. Render every remaining authored page but do not mutate Story.
        scenes=page.evaluate('''async()=>{const v=(await fetch('./release.json')).json(),version=(await v).version;
          const {ACT_ONE,ACT_ONE_CINEMATICS}=await import('./story_act_one.js?v='+version),{cinematicMarkup}=await import('./story_cinematics.js?v='+version);const {interiorPlan}=await import('./story_interior_core.js?v='+version).catch(()=>({interiorPlan:()=>null}));
          window.qaScenes=[];window.qaMarkup=cinematicMarkup;
          for(const mission of ACT_ONE)for(const [step,stage] of mission.steps.entries())if(['talk','call','scene'].includes(stage.type)){const pages=stage.type==='scene'?ACT_ONE_CINEMATICS[stage.scene]:[null];for(let p=0;p<pages.length;p++)qaScenes.push({mission,stage,page:pages[p],p,total:pages.length,interior:interiorPlan(mission.id,step,0)});}
          return qaScenes.map(v=>({mission:v.mission.id,text:v.stage.text,art:v.page?.art||null}));}''')
        snapshot=page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        page.evaluate('''()=>{const r=roc3d,l=r.ow().story;r.renderer.render=r.renderer.__qaAuditDraw;window.qaShot=async i=>{const a=qaScenes[i],u=l.phone.querySelector('#story-content');l.phone.hidden=false;l.phone.classList.add('roc-cutscene-ui');u.innerHTML=qaMarkup(a.mission,a.stage,a.page,a.p,a.total,'qa-next');window.qaDone=false;window.qaActors=[];l.cinematic.start({...a,ui:u,key:'qa:'+i,onComplete:()=>{window.qaDone=true;}});return l.cinematic.debug;};}''')
        page.evaluate('window.qaMedia=[]');
        for i,v in enumerate(scenes):
            debug=page.evaluate('i=>qaShot(i)',i)
            check(page,'roc3d.ow().story.cinematic.debug.index>=0',20000);debug=page.evaluate('roc3d.ow().story.cinematic.debug');assert debug and debug['index']>=0,(i,debug)
            if v['art']=='cards21':page.wait_for_timeout(1100)
            if os.environ.get('ROC_QA_CAST_V7')=='1':
                check(page,'window.qaActors?.length>0',20000)
                if v['art'] in ('cards21','loss'):check(page,"window.qaActors.filter(a=>a.id!=='dealer').every(a=>a.seat>.7)",20000)
            if voice_available:check(page,'roc3d.ow().story.cinematic.debug.voiceReadyState>=2',20000)
            page.screenshot(path=out/f'{i:02d}-m{v["mission"]}.png',timeout=90000)
            perf=page.evaluate('()=>({calls:roc3d.renderer.info.render.calls,triangles:roc3d.renderer.info.render.triangles})')
            assert perf['calls']>0 and perf['triangles']>0
            if os.environ.get('ROC_QA_CAST_V7')=='1':
                actors=page.evaluate('window.qaActors')
                named=[a for a in actors if a["id"] in APPROVED_CAST]
                generic=[a for a in actors if a["id"] not in APPROVED_CAST]
                assert set(debug["actors"])=={a["id"] for a in actors},(debug,actors)
                assert all(a["bones"]==65 and a["clips"]==43 for a in generic),generic
                assert named and all(a["realistic"] and a["bones"]==65 and a["clips"]==43 and a["expressions"]>=1 and (a["id"]=="connor" or a["cloth"]) for a in named),(v,actors)
                if v['art'] in ('cards21','loss'):assert all(a['seat']>.7 for a in named),actors
                perf["cast"]=actors
            report['shots'].append({**v,**debug,**perf});print(i,v,debug,perf,flush=True);save()
            check(page,'window.qaDone===true',100000);page.evaluate('roc3d.ow().story.cinematic.stop()')
        assert len(scenes)==25
        report['mediaEnded']=page.evaluate('window.qaMedia')
        assert len({e['src'].split('?')[0] for e in report['mediaEnded']})==62, 'All 62 spoken clips must end naturally'
        assert all(e['duration']-e['time']<.15 for e in report['mediaEnded'])
        page.evaluate("localStorage.setItem('roc.settings.v1',JSON.stringify({...JSON.parse(localStorage.getItem('roc.settings.v1')||'{}'),effects:0}))")
        page.evaluate('qaShot(0)')
        check(page,'roc3d.ow().story.cinematic.debug.voiceVolume===0',20000)
        check(page,'window.qaDone===true',45000)
        page.evaluate('roc3d.ow().story.cinematic.stop()')
        page.route('**/audio/act1/**',lambda route:route.abort())
        page.evaluate('qaShot(0)')
        check(page,'window.qaDone===true',45000)
        page.evaluate('roc3d.ow().story.cinematic.stop()')
        page.unroute('**/audio/act1/**')
        report['muteAndLoadFailure']='automatically completed both; no button pressed'

        page.evaluate('roc3d.ow().story.close()')
        assert snapshot==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        assert not errors,errors
        report['result']='PASS';save();browser.close()
finally:
    save();server.shutdown()
