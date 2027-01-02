"""Actual browser game menu controls and paired in-engine cinematic close-ups.
The actual story director and actors render canonical stages in an isolated
QA save. No campaign completion, real money, or mission state transitions."""
import base64,io,json,math,os,pathlib,shutil,threading,http.server,sys
from PIL import Image,ImageChops,ImageDraw,ImageStat
from playwright.sync_api import sync_playwright
root=pathlib.Path('work/main-fixture').resolve()
out=pathlib.Path('qa-visual-grade-'+sys.argv[1]);out.mkdir(exist_ok=True)
quality=sys.argv[1];version=json.loads((root/'release.json').read_text())['version']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Quiet(*a,directory=str(root),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
errs=[];results=[]
def png(x):return Image.open(io.BytesIO(base64.b64decode(x.split(',',1)[1]))).convert('RGB')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 page=b.new_page(viewport={'width':1024,'height':640},device_scale_factor=1)
 page.on('pageerror',lambda e:(errs.append(str(e)),print('PAGE ERROR',str(e),flush=True)))
 page.on('console',lambda m:(errs.append(m.text),print('SHADER ERROR',m.text,flush=True)) if m.type=='error' and ('Shader Error' in m.text or 'WebGLProgram' in m.text) else None)
 try:
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
  page.locator('#gs-free-roam').click()
  page.wait_for_function('roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=300000)
  assert page.evaluate('roc3d.quality')==quality
  if quality=='auto':page.evaluate("()=>{const S=roc3d.stream();S.profile.radius=1;S.profile.max_chunks=9;}")
  page.evaluate("site=>roc3d.respawnAt({x:site.x,y:site.y,name:'Grade review'},[])",{'x':7119.61,'y':-5371.88})
  page.wait_for_function('roc3d.me.ready&&!roc3d.travel()&&roc3d.stream().target.size>=9',timeout=240000)
  page.evaluate("()=>{roc3d.clock().running=false;roc3d.weather().sky=null;roc3d.weather().set({...roc3d.shell().settings,weather:'sun',time:'day',clock:'frozen'});roc3d.shell().openPause('settings');}")
  exp=page.locator('#gs-field-exposureEV');sat=page.locator('#gs-field-saturation');dof=page.locator('#gs-field-cinematicDof')
  assert exp.is_visible() and sat.is_visible() and dof.is_visible()
  page.locator('#gs-field-clock').select_option('frozen')
  page.locator('#gs-field-time').select_option('day')
  page.locator('#gs-field-weather').select_option('sun')
  exp.fill('0.4');sat.fill('1.15')
  page.wait_for_function("Math.abs(roc3d.renderer.rocVisualGrade.exposureEV-.4)<.001&&Math.abs(roc3d.renderer.rocVisualGrade.saturation-1.15)<.001",timeout=30000)
  grade=page.evaluate("()=>({saved:JSON.parse(localStorage.getItem('roc.settings.v1')),renderer:roc3d.renderer.toneMappingExposure,filter:roc3d.renderer.domElement.style.filter})")
  assert grade['saved']['exposureEV']==.4 and grade['saved']['saturation']==1.15 and grade['filter']=='saturate(1.15)',grade
  # applySettings also restores the active weather preset from the saved
  # settings. Verify the exact bias relative to the same setting at neutral.
  exp.fill('0');sat.fill('1');dof.select_option('false')
  neutral=page.evaluate("()=>({renderer:roc3d.renderer.toneMappingExposure,grade:roc3d.renderer.rocVisualGrade,filter:roc3d.renderer.domElement.style.filter})")
  assert abs(grade['renderer']/neutral['renderer']-2**.4)<.0001,(grade,neutral)
  assert neutral['filter']=='' and neutral['grade']['cinematicDof']==False
  dof.select_option('true');page.evaluate('roc3d.shell().closePause()')
  print('Actual settings sliders and persisted grade',grade['renderer'],neutral,flush=True)
  before=page.evaluate("JSON.stringify(roc3d.ow().story.story.state)")
  cases=page.evaluate("""async version=>{
    const {ACT_ONE,ACT_ONE_CINEMATICS}=await import('./story_act_one.js?v='+version),{cinematicMarkup}=await import('./story_cinematics.js?v='+version);
    const a=[];
    for(const mission of ACT_ONE)for(const stage of mission.steps)if(['talk','call','scene'].includes(stage.type)){
      const pages=stage.type==='scene'?ACT_ONE_CINEMATICS[stage.scene]:[null];for(const [p,page] of pages.entries())a.push({mission,stage,page,p,total:pages.length});
    }
    window.qaCases=a;window.qaMarkup=cinematicMarkup;
    return a.map((v,i)=>({i,mission:v.mission.id,site:v.stage.site,art:v.page?.art??null,type:v.stage.type}));
  }""",version)
  selected=[]
  for site in ['a1Home','a1Irondequoit','a1Casino']:
   match=next((c for c in cases if c['site']==site and (site=='a1Home' or c['art'] in ['cash','cards21'])),None)
   assert match,site
   selected.append(match)
  for item in selected:
   i=item['i']
   page.evaluate("""i=>{const r=roc3d,l=r.ow().story,a=qaCases[i],u=l.phone.querySelector('#story-content');l.phone.hidden=false;l.phone.classList.add('roc-cutscene-ui');u.innerHTML=qaMarkup(a.mission,a.stage,a.page,a.p,a.total,'qa-next');l.cinematic.start({...a,ui:u,key:'qa-focus-'+i,onComplete:()=>{},onSkip:()=>{}});}""",i)
   page.wait_for_function("roc3d.ow().story.cinematic.debug?.index>=0&&roc3d.ow().story.cinematic.debug?.style!=='establish'",timeout=90000)
   page.evaluate("()=>{const c=roc3d.ow().story.cinematic;if(!c.debug.paused)c.action('cut-pause');}")
   pair=page.evaluate("""()=>{
      const r=roc3d,C=r.ow().story.cinematic,renderer=r.renderer,g=renderer.rocVisualGrade;
      const capture=enabled=>{g.cinematicDof=enabled;C.draw(renderer,renderer.domElement,0);const debug=C.debug;
        return {png:renderer.domElement.toDataURL('image/png'),focus:debug.focusActive,style:debug.style,target:renderer.getRenderTarget()===null};};
      const direct=capture(false),focus=capture(true);g.cinematicDof=true;
      return {direct,focus};
    }""")
   assert not pair['direct']['focus'] and pair['focus']['focus'] and pair['direct']['target'] and pair['focus']['target'],(item,pair['direct']['focus'],pair['focus']['focus'])
   a,bb=png(pair['direct']['png']),png(pair['focus']['png'])
   assert a.size==bb.size
   diff=ImageChops.difference(a,bb)
   mean=ImageStat.Stat(diff).mean
   red,green,blue=diff.split();local=ImageChops.lighter(ImageChops.lighter(red,green),blue).histogram()
   changed=sum(local[4:]);unchanged=sum(local[:2])/math.prod(a.size)
   a.save(out/f'{i}-direct.png');bb.save(out/f'{i}-focus.png')
   # A tight, already-focused insert may contain very little defocused area.
   # Require localized, visible pixel changes while preserving the sharp majority,
   # instead of requiring the same whole-frame mean shift as a dialogue shot.
   print(item,pair['focus']['style'],mean,'changed pixels >=4:',changed,'stable fraction:',unchanged,flush=True)
   assert max(mean)<9 and changed>=25,(item,mean,changed,'missing focus effect or global color shift')
   if item['art']=='cards21':
    assert unchanged>.95,(item,unchanged,'insert lost its sharp focal plane')
   else:
    assert max(mean)>.02,(item,mean,'missing visible depth change')
   results.append((item,a,bb,mean))
   page.evaluate('roc3d.ow().story.cinematic.stop()')
  assert before==page.evaluate("JSON.stringify(roc3d.ow().story.story.state)")
  assert not errs,errs
  ww,hh=512,320;sheet=Image.new('RGB',(ww*2,(hh+26)*len(results)),'#10171c');draw=ImageDraw.Draw(sheet)
  for j,(item,a,bb,mean) in enumerate(results):
   y=j*(hh+26);draw.text((8,y+7),str(item['site'])+' / direct',fill='white');draw.text((ww+8,y+7),str(item['site'])+' / focus blur',fill='white')
   sheet.paste(a.resize((ww,hh)),(0,y+26));sheet.paste(bb.resize((ww,hh)),(ww,y+26))
  sheet.save(out/'matched-cinematic-focus.jpg',quality=94)
  (out/'report.json').write_text(json.dumps({'quality':quality,'grade':grade,'neutral':neutral,'pairs':[{'case':i,'delta':m} for i,_,_,m in results],'unchangedStory':True,'errors':errs},indent=2))
 finally:b.close();server.shutdown()
