"""Render the 25 real canonical dialogue/cinematic pages using the existing
game's Three renderer, native actor maker, and director. The first page is
opened through the actual campaign UI; the remaining shot coverage exercises
the same director without advancing or paying any story checkpoint."""
import pathlib, threading, http.server, shutil, json, os, sys
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve()
out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]; report={'shots':[], 'errors':errors}
def save(): (out/'report.json').write_text(json.dumps(report,indent=2))
def check(page,expr,timeout=150000,**kw):return page.wait_for_function(expr,timeout=timeout,polling=100,**kw)
try:
    with sync_playwright() as pw:
        chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':1024,'height':640})
        page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low',wait_until='commit')
        check(page,'window.roc3d?.renderer');page.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=(s,c)=>{if(roc3d.ow()?.story?.cinematic?.active)r.__qaDraw(s,c)}}')
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click()
        page.locator('[data-mission="1"][data-state=current]').click()
        check(page,'roc3d.me.ready&&roc3d.ow()?.story.enabled&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
        if not page.evaluate('roc3d.ow().story.phoneOpen'):page.keyboard.press('k')
        if page.locator('[data-arg=mission]').count():page.locator('[data-arg=mission]').first.click()
        page.get_by_role('button',name='Accept mission',exact=True).click()
        check(page,'roc3d.ow().story.story.state.active&&roc3d.me.ready&&!roc3d.travel()',240000)
        # Position only the actual player's capsule near the authored walk target,
        # same safe fixture approach as comprehensive campaign regression.
        page.evaluate('''()=>{const r=roc3d,t=r.ow().story.target(),m=r.me;for(let n=0;n<16;n++){const a=n*Math.PI/8,x=t.x+Math.cos(a)*1.6,y=t.y+Math.sin(a)*1.6,g=r.walkGround(x,y,m.z+2);if(Number.isFinite(g)&&!r.characterSolid(x,y,g,{includeOccupied:true})){Object.assign(m,{x,y,z:g,drawZ:g,speed:0,vx:0,vy:0,vz:0,grounded:true});return;}}throw Error('No safe authored fixture pose')}''')
        page.keyboard.press('e')
        # New canonical mission interiors use the same exterior door and
        # unmodified walking input. The first home objective is straight ahead
        # along the actual room's collision-safe center aisle.
        if page.evaluate('!!roc3d.storyInterior'):
            check(page,'roc3d.storyInterior().active')
            check(page,"document.getElementById('minimap')?.getAttribute('aria-label')?.startsWith('Interior minimap:')")
            assert page.evaluate("getComputedStyle(document.getElementById('ow-status')).display==='none'")
            report['roomMinimapLabel']=page.evaluate("document.getElementById('minimap').getAttribute('aria-label')")
            check(page,'roc3d.ow().story.target()?.inside')
            page.keyboard.down('w')
            try:check(page,'()=>{const p=roc3d.storyInterior().position,t=roc3d.ow().story.target();return p&&t&&Math.hypot(p.x-t.x,p.z+t.y)<.75}',14000)
            finally:page.keyboard.up('w')
            page.keyboard.press('e')
        check(page,'roc3d.ow().story.cinematic.active')
        before=page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        voice_available=page.evaluate("fetch('./act_one_voice.js').then(r=>r.ok).catch(()=>false)")
        if voice_available:
            check(page,'roc3d.ow().story.cinematic.debug.voiceTime>.04&&roc3d.ow().story.cinematic.debug.voiceReadyState>=2',20000)
            report['voicePlayback']=page.evaluate('roc3d.ow().story.cinematic.debug')
        else:
            page.locator('[data-action=cut-line]').click()
        if page.evaluate('!!roc3d.storyInterior'):
            assert page.evaluate("getComputedStyle(document.getElementById('roc-story-interior-name')).visibility==='hidden'"),'Room label must not leak into the cinematic'
            assert page.evaluate("getComputedStyle(document.getElementById('minimap')).visibility==='hidden'"),'Local minimap must also be suppressed in the cutscene'
        page.screenshot(path=out/'actual-first-dialogue.png',timeout=90000)
        page.locator('[data-action=cut-pause]').click();page.locator('[data-action=cut-replay]').click()
        page.locator('#story-content [data-action=close]').click()
        check(page,'!roc3d.ow().story.cinematic.active&&!roc3d.ow().story.phoneOpen')
        assert before==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        if page.evaluate('!!roc3d.storyInterior'):
            assert page.evaluate("roc3d.storyInterior().active&&getComputedStyle(document.getElementById('roc-story-interior-name')).visibility!=='hidden'")
            assert page.evaluate("getComputedStyle(document.getElementById('minimap')).visibility!=='hidden'&&document.getElementById('minimap').getAttribute('aria-label').startsWith('Interior minimap:')&&getComputedStyle(document.getElementById('ow-status')).display==='none'")
            page.evaluate('()=>{const i=roc3d.storyInterior(),r=roc3d.renderer;r.__qaDraw(i.scene,i.camera)}')
            page.screenshot(path=out/'restored-indoor-after-cinematic.png',timeout=90000)
        page.keyboard.press('e');check(page,'roc3d.ow().story.cinematic.active')
        page.locator('[data-action=talk-next]').click()
        check(page,'roc3d.ow().story.story.state.step===1&&!roc3d.ow().story.cinematic.active')
        report['checkpoint']='actual E → pause/replay → exit unchanged → E → complete once'
        if page.evaluate('!!roc3d.storyInterior'):
            page.keyboard.down('s')
            try:check(page,'roc3d.storyInterior().position?.z<1.55',14000)
            finally:page.keyboard.up('s')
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
        page.evaluate('''()=>{const r=roc3d,l=r.ow().story;r.renderer.render=r.renderer.__qaDraw;window.qaShot=async i=>{const a=qaScenes[i],u=l.phone.querySelector('#story-content');l.phone.hidden=false;l.phone.classList.add('roc-cutscene-ui');u.innerHTML=qaMarkup(a.mission,a.stage,a.page,a.p,a.total,'qa-next');l.cinematic.start({...a,ui:u,key:'qa:'+i});l.cinematic.action('cut-line');await new Promise(requestAnimationFrame);return l.cinematic.debug;};}''')
        for i,v in enumerate(scenes):
            debug=page.evaluate('i=>qaShot(i)',i)
            assert debug and debug['index']>=0,(i,debug)
            if v['art']=='cards21':page.wait_for_timeout(1100)
            if voice_available:check(page,'roc3d.ow().story.cinematic.debug.voiceReadyState>=2',20000)
            page.screenshot(path=out/f'{i:02d}-m{v["mission"]}.png',timeout=90000)
            perf=page.evaluate('()=>({calls:roc3d.renderer.info.render.calls,triangles:roc3d.renderer.info.render.triangles})')
            assert perf['calls']>0 and perf['triangles']>0
            report['shots'].append({**v,**debug,**perf});print(i,v,debug,perf,flush=True);save()
            page.evaluate('roc3d.ow().story.cinematic.stop()')
        assert len(scenes)==25
        page.evaluate('roc3d.ow().story.close()')
        assert snapshot==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
        assert not errors,errors
        report['result']='PASS';save();browser.close()
finally:
    save();server.shutdown()
