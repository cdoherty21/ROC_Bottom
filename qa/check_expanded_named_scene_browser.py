"""Actual HTMLAudio and in-engine directed scenes: each canonical cue must end in order.
Only camera rendering between representative screenshots is reduced, not media speed,
game state or dialogue timing. The independent campaign job uses actual E/drive/work gates.
"""
import pathlib, threading, http.server, shutil, json, os, sys, math
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True);mid=int(sys.argv[3])
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
quality=os.environ.get('ROC_QA_QUALITY','low');assert quality in {'low','auto'}
report={'mission':mid,'quality':quality,'pages':[],'errors':[],'networkErrors':[]}
def save(): (out/'report.json').write_text(json.dumps(report,indent=2))
def wait(page,expr,timeout=180000,arg=None): return page.wait_for_function(expr,arg=arg,timeout=timeout,polling=100)
MEDIA="""window.qaVoice={ended:[],playing:[],overlaps:[],errors:[],active:new Set()};
const play=HTMLMediaElement.prototype.play,seen=new WeakSet();
HTMLMediaElement.prototype.play=function(){
 if(this.src.includes('/audio/act1-v2/')&&!seen.has(this)){seen.add(this);const a=this,id=()=>new URL(a.currentSrc||a.src).pathname.split('/').at(-1).replace('.mp3','');
 a.addEventListener('playing',()=>{const busy=[...qaVoice.active].filter(b=>b!==a&&!b.paused&&!b.ended);if(busy.length)qaVoice.overlaps.push(id());qaVoice.active.add(a);qaVoice.playing.push(id());});
 a.addEventListener('pause',()=>qaVoice.active.delete(a));a.addEventListener('ended',()=>{qaVoice.active.delete(a);qaVoice.ended.push({id:id(),time:a.currentTime,duration:a.duration});});a.addEventListener('error',()=>{if(a.src)qaVoice.errors.push(id());});}
 return play.apply(this,arguments);
};"""
try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
  browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':640});page.add_init_script(script=MEDIA)
  page.on('pageerror',lambda e:(report['errors'].append(str(e)),print('PAGE ERROR',e,flush=True)))
  page.on('response',lambda r:report['networkErrors'].append({'url':r.url,'status':r.status}) if '/audio/act1-v2/' in r.url and r.status>=400 else None)
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}&fresh=1',wait_until='commit',timeout=120000)
  wait(page,'window.roc3d?.renderer');page.evaluate("()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{};}")
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  wait(page,'roc3d.me.ready&&roc3d.ow()?.story&&!roc3d.travel()&&document.getElementById("gs-loading").classList.contains("gs-hide")',240000)
  pages=page.evaluate('''async mid=>{const release=await (await fetch('./release.json')).json(),v='?v='+release.version;
   const {ACT_ONE,ACT_ONE_CINEMATICS}=await import('./story_act_one.js'+v),{ACT_ONE_SCREENPLAY}=await import('./act_one_screenplay.js'+v),{expandedReady,expandedVoiceFor}=await import('./act_one_voice_runtime.js'+v),{cinematicMarkup}=await import('./story_cinematics.js'+v),{interiorPlan}=await import('./story_interior_core.js'+v);
   if(!expandedReady)throw Error('Complete verified bank absent');window.qaScenes=[];window.qaMarkup=cinematicMarkup;
   const mission=ACT_ONE.find(m=>m.id===mid);for(const [step,stage] of mission.steps.entries())if(['talk','call','scene'].includes(stage.type)){const pages=stage.type==='scene'?ACT_ONE_CINEMATICS[stage.scene]:[null];
    for(const [p,page] of pages.entries()){const cues=ACT_ONE_SCREENPLAY[mid+':'+step+':'+p];if(!cues?.length)throw Error('No exact cue mapping');qaScenes.push({mission,stage,page,p,total:pages.length,step,interior:interiorPlan(mid,step,0),cues,key:(mid-1)+':'+step+':'+stage.type+':'+p});}}
   return qaScenes.map(s=>({key:s.key,step:s.step,page:s.p,art:s.page?.art??null,ids:s.cues.map(c=>c.id),expectDuration:s.cues.map(c=>expandedVoiceFor(c.id)?.duration)}));}''',mid)
  before=page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
  page.evaluate('''()=>{const l=roc3d.ow().story;window.qaShot=i=>{l.cinematic.stop();const a=qaScenes[i],ui=l.phone.querySelector('#story-content');l.phone.hidden=false;l.phone.classList.add('roc-cutscene-ui');ui.innerHTML=qaMarkup(a.mission,a.stage,a.page,a.p,a.total,'qa-next');window.qaDone=false;qaVoice.ended=[];qaVoice.playing=[];
   if(!l.cinematic.start({...a,ui,voiceProgress:{},onComplete:()=>window.qaDone=true}))throw Error('Director did not start '+a.key);};}''')
  for i,scene in enumerate(pages):
   page.evaluate('i=>qaShot(i)',i)
   wait(page,'roc3d.ow().story.cinematic.debug?.voiceTime>.04&&roc3d.ow().story.cinematic.debug?.voiceReadyState>=2',40000)
   debug=page.evaluate('roc3d.ow().story.cinematic.debug');assert debug['cueId']==scene['ids'][0] and debug['cueCount']==len(scene['ids']),debug
   if mid==1 and i==0:
    page.locator('[data-action=cut-pause]').click();t=page.evaluate('roc3d.ow().story.cinematic.debug.voiceTime');page.wait_for_timeout(300);assert abs(page.evaluate('roc3d.ow().story.cinematic.debug.voiceTime')-t)<.06
    # A live mute setting update applies to the current recording, without interrupting the story.
    page.evaluate("window.qaSavedSettings=localStorage.getItem('roc.settings.v1');localStorage.setItem('roc.settings.v1',JSON.stringify({...JSON.parse(qaSavedSettings||'{}'),effects:0}))")
    wait(page,'roc3d.ow().story.cinematic.debug.voiceVolume===0',10000)
    page.evaluate("if(qaSavedSettings===null)localStorage.removeItem('roc.settings.v1');else localStorage.setItem('roc.settings.v1',qaSavedSettings)")
    page.locator('[data-action=cut-pause]').click();wait(page,'roc3d.ow().story.cinematic.debug.voicePlaying',20000);report['pauseAndMute']='actual native audio paused/resumed and live mute applied'
   page.evaluate('()=>{const r=roc3d,c=r.ow().story.cinematic,old=r.renderer.render;try{r.renderer.render=r.renderer.__qaDraw;c.draw(r.renderer,r.renderer.domElement,0);}finally{r.renderer.render=old;}}')
   page.screenshot(path=out/f'page-{scene["step"]}-{scene["page"]}.png',timeout=90000)
   wait(page,'window.qaDone===true',240000)
   ended=page.evaluate('qaVoice.ended')
   assert [r['id'] for r in ended]==scene['ids'],(scene['key'],scene['ids'],ended)
   assert all(math.isfinite(r['duration']) and r['duration']>0 and r['duration']-r['time']<.15 for r in ended),ended
   assert all(math.isfinite(d) and abs(e['duration']-d)<.18 for e,d in zip(ended,scene['expectDuration'])),(scene,ended)
   report['pages'].append({**scene,'ended':ended,'actors':debug['actors']});print('verified page',scene['key'],len(ended),'natural ends',flush=True);save()
   page.evaluate('roc3d.ow().story.cinematic.stop()')
  page.evaluate('roc3d.ow().story.close()')
  assert before==page.evaluate('JSON.stringify(roc3d.ow().story.story.state)')
  report['overlaps']=page.evaluate('qaVoice.overlaps');report['mediaErrors']=page.evaluate('qaVoice.errors');assert not report['overlaps'] and not report['mediaErrors'] and not report['errors'] and not report['networkErrors'],report
  report['naturalEnds']=sum(len(p['ended']) for p in report['pages']);report['result']='PASS';save();browser.close()
finally:
 save();server.shutdown()
