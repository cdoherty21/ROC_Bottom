"""Actual Low regional companion interactions. No campaign state mutation."""
from pathlib import Path
source=Path(__file__).with_name('check_act_one_browser.py').read_text()
exec(source.split('\ntry:\n with sync_playwright() as pw:')[0])
suite=sys.argv[3]
def cat_cmd(cmd):
 key('c');page.wait_for_selector('#ow-menu:not([hidden])');page.locator('[data-cmd="'+cmd+'"]').click()
def capture_cat(name, old=False, indoor=False):
 data=page.evaluate("""async ([old,indoor])=>{const r=roc3d,i=r.storyInterior(),s=indoor?i.scene:r.scene;
 const m=s.getObjectByName(indoor?'story-room-ringo':'ringo-cat');if(!m?.visible)throw Error('actual cat missing');
 const c=(indoor?i.camera:r.camera).clone();const p=m.position.clone(),a=m.rotation.y;
 c.position.set(p.x+Math.cos(a)*.8+Math.sin(a)*1.02,p.y+.63,p.z-Math.sin(a)*.8+Math.cos(a)*1.02);
 c.fov=43;c.updateProjectionMatrix();c.lookAt(p.x,p.y+.23,p.z);
 let prev;if(old){const q=await import('./ringo-before.js');prev=q.ringoModel();prev.position.copy(m.position);prev.rotation.copy(m.rotation);q.animateRingo(prev,'idle',0,.016);m.visible=false;s.add(prev)}
 try{r.renderer.__qaDraw(s,c);return r.renderer.domElement.toDataURL('image/png')}finally{if(prev){s.remove(prev);m.visible=true}}
 }""",[old,indoor]);(out/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def state():
 return page.evaluate('()=>({story:roc3d.ow().story.story.state,health:roc3d.ow().police.health,cash:roc3d.ow().police.cash,cat:{x:roc3d.ow().ringo.x,y:roc3d.ow().ringo.y,mode:roc3d.ow().ringo.mode,anim:roc3d.ow().ringo.anim,action:roc3d.ow().ringo.assist.action,cooldown:roc3d.ow().ringo.assist.cooldown,last:roc3d.ow().ringo.assist.lastResult}})')
def accept(mid):
 page.goto(url+'&actReplay='+str(mid)+'&start=0&story=1',wait_until='commit',timeout=120000);ready()
 mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active');wait('roc3d.me.ready&&!roc3d.travel()',180000)
def approach_command():
 cat_cmd('come');wait('Math.hypot(roc3d.ow().ringo.x-roc3d.me.x,roc3d.ow().ringo.y-roc3d.me.y)<1.9',90000)
try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
  browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':700},device_scale_factor=1);page.set_default_timeout(65000);page.on('pageerror',lambda e:errors.append(str(e)))
  if suite=='free-home':
   page.goto(url,wait_until='commit',timeout=120000);wait('window.roc3d?.renderer',180000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click();ready();approach_command()
   cat_cmd('stay');wait('roc3d.ow().ringo.mode==="stay"');capture_cat('actual-original-cat',True);capture_cat('actual-revised-cat')
   before=state();cat_cmd('pounce');after=state();assert not after['cat']['action'] and after['story']==before['story'] and after['cash']==before['cash'];record('noOrdinaryTarget',after)
   page.evaluate('roc3d.writeSave()');saved=state()['cat'];page.reload(wait_until='commit',timeout=120000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click();ready();wait('roc3d.ow().ringo.mode==="stay"');restored=state()['cat'];assert math.hypot(restored['x']-saved['x'],restored['y']-saved['y'])<1;record('stayReload',restored)
   approach_command();cat_cmd('pet');wait('roc3d.ow().ringo.mode==="pet"');shot('actual-pet');record('pet',state()['cat'])
   wait('roc3d.ow().ringo.mode==="follow"')
   # Short landscape viewport: all entries remain reachable and native buttons
   # are keyboard/touch accessible; no offscreen pounce/pet controls.
   page.set_viewport_size({'width':640,'height':360});key('c');page.wait_for_selector('#ow-menu:not([hidden])')
   compact=page.evaluate("""()=>{const m=document.querySelector('#ow-menu'),p=document.querySelector('[data-cmd="pet"]'),b=m.getBoundingClientRect();p.scrollIntoView({block:'nearest'});const q=p.getBoundingClientRect();return {top:b.top,bottom:b.bottom,visible:q.top>=b.top&&q.bottom<=b.bottom,buttons:m.querySelectorAll('button[data-cmd]').length,expanded:document.querySelector('#ow-ringo-btn').getAttribute('aria-expanded')};}""")
   assert 0<=compact['top']<compact['bottom']<=360 and compact['visible'] and compact['buttons']==9 and compact['expanded']=='true',compact
   record('compactMenu',compact);shot('actual-compact-ringo-menu');page.locator('[data-cmd="pet"]').click();wait('roc3d.ow().ringo.mode==="pet"');wait('roc3d.ow().ringo.mode==="follow"')
   page.set_viewport_size({'width':1024,'height':700});before=state()['cat'];page.keyboard.down('w');page.wait_for_timeout(2500);page.keyboard.up('w');approach_command();record('walkRecall',{'before':before,'after':state()['cat']});shot('actual-free-roam')
   # Fresh canonical mission, not a replay (replay intentionally skips waking).
   page.close();page=browser.new_page(viewport={'width':1024,'height':700},device_scale_factor=1);page.set_default_timeout(65000);page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url,wait_until='commit',timeout=120000);wait('window.roc3d?.renderer',180000);page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-play').click();page.locator('[data-mission="1"][data-state=current]').click();ready();mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active');wait('roc3d.storyInterior().stats()?.woke===true&&!roc3d.storyInterior().stats()?.waking',240000);before=info()['state'];record('homeBefore',page.evaluate('roc3d.storyInterior().stats()'));assert page.evaluate('!!roc3d.storyInterior().stats().ringo');capture_cat('actual-home-cat',indoor=True);key('c');assert info()['state']==before;record('homeCat',page.evaluate('roc3d.storyInterior().stats()'));shot('actual-home')
  else:
   accept(2);clue=False
   while info()['stage']['type']!='fight':
    a=info();q=a['stage'];old=a['state'];close_phone()
    if indoor_active() and not a['target']:exit_room();a=info()
    print('begin',old['step'],old['work'],q['type'],flush=True)
    if q['type']=='drive':drive_target(a['target'])
    else:
     if q['type']=='work' and a['target'] and a['target'].get('interiorEntrance') and not clue:
      t=a['target'];travel(t['x'],t['y']);wait('()=>{const t=roc3d.ow().story.target();return t&&Number.isFinite(t.z)}',90000);t=info()['target'];place(t['x'],t['y'],t['site']['heading'],1.3)
      approach_command();cat_cmd('stay');wait('roc3d.ow().ringo.mode==="stay"');key('e');wait('roc3d.storyInterior().active',15000)
      assert page.evaluate('roc3d.storyInterior().stats().ringoOutside&&!roc3d.storyInterior().stats().ringo');assert info()['state']==old;key('c');assert info()['state']==old
      record('stayedOutside',page.evaluate('roc3d.storyInterior().stats()'));shot('actual-cat-stays-outside')
      exit_room();approach_command()
     at_target()
     if q['type']=='work' and indoor_active() and not clue:
      key('c');wait('roc3d.storyInterior().stats()?.ringo?.assist==="scouted"',30000);assert info()['state']==old;record('missionClue',page.evaluate('roc3d.storyInterior().stats()'));shot('actual-mission-clue');clue=True
     key('e')
     if q['type']=='vehicle':
      for attempt in range(5):
       try:wait('p=>roc3d.ow().story.story.state.step>p.step',4000,arg=old);break
       except Exception:at_target();key('e')
      else:raise AssertionError('Vehicle unavailable')
     advanced(old)
    progress({'type':q['type'],'old':old,'next':info()['state']['step']})
   assert clue
   old=info()['state'];t=at_target();wait('!!roc3d.ow().story.companionTarget',90000);e=page.evaluate('roc3d.ow().story.companionTarget');record('target',e);assert e['kind']=='scripted-rival' and e['adult']
   approach_command()
   page.evaluate("""()=>{const r=roc3d;r.renderer.render=(s,c)=>{const cat=r.ow().ringo;if(cat.visualZ!==null&&cat.assist.action?.contacted&&!window.qaPounce){const e=r.ow().story.companionTarget;if(!e)return;const cm=r.camera.clone();cm.position.set(e.x+2.1,e.z+1.7,-e.y-2.1);cm.lookAt(e.x,e.z+1.15,-e.y);r.renderer.__qaDraw(r.scene,cm);const reaction=[];r.scene.traverse(o=>{const a=o.userData?.anim,k=a?.shot?.getClip?.()?.name;if(!k||!o.visible)return;const p=o.getWorldPosition(cm.position.clone());if(Math.hypot(p.x-e.x,p.z+e.y)<.55&&Math.abs(p.y-e.z)<.45)reaction.push({clip:k,skinned:!!a.rig?.skinned});});window.qaPounce={data:r.renderer.domElement.toDataURL('image/png'),stun:e.stunned,catZ:cat.visualZ,ground:r.walkGround(cat.x,cat.y),targetZ:e.z,reaction};}}}""")
   cat_cmd('pounce');wait('roc3d.ow().ringo.assist.lastResult?.landed===true&&roc3d.ow().ringo.assist.lastResult?.contacted===true',90000)
   page.evaluate('roc3d.renderer.render=()=>{}');after=state();assert after['story']==old and after['cat']['last']['targetId']==e['id'] and after['cat']['cooldown']>0;record('landed',after);snap=page.evaluate('window.qaPounce');assert snap and snap['catZ']-snap['ground']>1 and snap['stun']>0, {k:v for k,v in (snap or {}).items() if k!='data'};assert any(v['clip']=='Hit_Head' and v['skinned'] for v in snap['reaction']),snap['reaction'];record('pounce',{'relativeHeight':snap['catZ']-snap['ground'],'targetRelative':snap['catZ']-snap['targetZ'],'stun':snap['stun'],'reaction':snap['reaction']});(out/'actual-face-pounce.png').write_bytes(base64.b64decode(snap['data'].split(',')[1]));shot('actual-landed')
   cat_cmd('pounce');assert not state()['cat']['action'];record('cooldownReject',True)
   fight(t,old);assert info()['state']['step']>old['step'];record('originalFightStillRequired',True)
  assert not errors,errors;record('result','PASS');browser.close()
except BaseException as e:record('failure',str(e));shot('FAILURE');raise
finally:server.shutdown()
