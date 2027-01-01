"""Actual mapped city crowd/NPC WebAudio proof. No injected NPCs or forced dialogue.
Synthetic QA player position is staged next to an existing reachable pedestrian;
all greeting, pause, phone and replay interactions use the real keyboard/UI.
"""
import json,sys,pathlib,shutil,os,http.server,threading,time
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();output=pathlib.Path(sys.argv[2]).resolve();output.mkdir(parents=True,exist_ok=True);quality=sys.argv[3]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
report={'quality':quality,'errors':[],'mediaErrors':[],'greetings':[],'rosters':[]};url=f'http://127.0.0.1:{server.server_port}/?quality={quality}'
def save(): (output/'report.json').write_text(json.dumps(report,indent=2))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);page=browser.new_page(viewport={'width':1100,'height':750});page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('response',lambda r:report['mediaErrors'].append((r.url,r.status)) if '/audio/npc-v1/' in r.url and r.status>=400 else None)
 page.add_init_script('localStorage.setItem("roc.settings.v1",JSON.stringify({clock:"frozen",quality:'+json.dumps(quality)+',look:2,season:"fall",weather:"sun",time:"day"}))')
 def wait(s,t=90000,arg=None):return page.wait_for_function(s,timeout=t,arg=arg,polling=100)
 def ready():
  wait('window.roc3d?.renderer',180000);page.evaluate('()=>{const r=roc3d.renderer;if(!r.__qaDraw){r.__qaDraw=r.render.bind(r);r.render=()=>{}}}')
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click();wait('roc3d.me.ready&&roc3d.ow()?.npcVoices?.ready&&!roc3d.travel()',240000);page.evaluate('()=>{roc3d.clock().hour=13;roc3d.clock().running=false}')
 def stats():return page.evaluate('roc3d.ow().npcVoices.stats()')
 def shot(name):page.evaluate('()=>{const r=roc3d;r.renderer.__qaDraw(r.scene,r.camera)}');page.screenshot(path=str(output/(name+'.png')),timeout=45000)
 def roster():
  v=stats();assert v['ready'] and v['active']==v['unique'] and v['active']<=48;report['rosters'].append(v);save();return v
 def greet(excluded):
  for attempt in range(12):
   wait('roc3d.ow().npcVoices.stats().active>=2',90000)
   staged=page.evaluate('''excluded=>{const r=roc3d,o=r.ow(),m=r.me,s=o.npcVoices.stats();const available=new Map(s.personas);for(const p of [...o.traffic.peds].filter(p=>['walk','wait'].includes(p.state)&&!p.serviceRole&&!excluded.includes(available.get(p.id+':'+(p.look??0)))).sort((a,b)=>Math.hypot(a.x-m.x,a.y-m.y)-Math.hypot(b.x-m.x,b.y-m.y))){for(let i=0;i<16;i++){const h=i*Math.PI/8,x=p.x-Math.cos(h)*1.5,y=p.y-Math.sin(h)*1.5,z=r.walkGround(x,y);if(!Number.isFinite(z)||Math.abs(z-(p.z??r.walkGround(p.x,p.y)))>.6||!o.nav.walkable(x,y)||r.characterSolid(x,y,z))continue;const close=o.inReach(x,y,h,2.4,.3).find(t=>t.kind==='ped');if(close?.p.id!==p.id)continue;Object.assign(m,{x,y,z,drawZ:z,heading:h,vx:0,vy:0,vz:0,speed:0,grounded:true});r.cam.yaw=h-Math.PI/2;r.rig.touched(performance.now());r.keys.clear();return {id:p.id,voice:available.get(p.id+':'+(p.look??0)),x,y,z};}}return null}''',excluded)
   if not staged:page.wait_for_timeout(500);continue
   if page.evaluate('roc3d.ow().story.phoneOpen'):page.keyboard.press('k')
   if stats()['speaking']:
    wait('!roc3d.ow().npcVoices.stats().speaking',12000)
    continue
   before=stats();page.keyboard.press('e')
   try:wait('n=>roc3d.ow().npcVoices.stats().started>n&&roc3d.ow().npcVoices.stats().playing',8000,arg=before['started'])
   except Exception:
    if page.evaluate('roc3d.ow().story.phoneOpen'):page.keyboard.press('Escape')
    continue
   now=stats();assert now['voiceId'] not in excluded and now['voiceId'].startswith('npc-') and now['text'];assert now['voiceId']==staged['voice'] and now['speaker'].startswith(staged['id']+':'),(staged,now);report['greetings'].append({'staged':staged,'actual':now});save();return now
  raise AssertionError('No eligible real pedestrian voice interaction after 12 normal attempts')
 try:
  page.goto(url,wait_until='commit');ready();wait('roc3d.ow().npcVoices.stats().active>=4',120000);roster();
  # Independent all-asset WebAudio decode in real Chromium: do not activate runtime bank preloading.
  decoded=page.evaluate('''async()=>{const {NPC_VOICE_BANK}=await import('./npc_voice_bank.js'),a=new AudioContext(),result=[];for(const v of Object.values(NPC_VOICE_BANK).flat()){const r=await fetch('.'+v.url);if(!r.ok)throw Error(v.url+' '+r.status);const b=await a.decodeAudioData(await r.arrayBuffer());let peak=0;for(const x of b.getChannelData(0))peak=Math.max(peak,Math.abs(x));result.push({id:v.voiceId,text:v.text,channels:b.numberOfChannels,duration:b.duration,peak});}await a.close();return result;}''');assert len(decoded)==144 and all(v['channels']==1 and 0<v['duration']<15 and .001<v['peak']<1 for v in decoded);report['decoded']={'count':len(decoded),'peakMax':max(v['peak'] for v in decoded),'durationSum':sum(v['duration'] for v in decoded)};save()
  first=greet([]);shot('first-real-greeting');wait('n=>roc3d.ow().npcVoices.stats().naturallyEnded>n',12000,arg=first['naturallyEnded']);second=greet([first['voiceId']]);page.keyboard.press('k');wait('roc3d.ow().story.phoneOpen&& !roc3d.ow().npcVoices.stats().speaking',12000);report['phoneCulled']=stats();assert report['phoneCulled']['cancelled']>second['cancelled'],(second,report['phoneCulled']);shot('second-voice-culled-by-phone');page.keyboard.press('k');wait('!roc3d.ow().story.phoneOpen');roster()
  # Stable identity memory is persistent even as surrounding ordinary traffic changes.
  persisted=page.evaluate('JSON.parse(localStorage.getItem("roc.npc-voices.v1"))');assert len(persisted)>=4 and dict(persisted).get(first['speaker'])==first['voiceId'];page.reload(wait_until='commit');ready();wait('roc3d.ow().npcVoices.stats().active>=2',120000);roster();restored=page.evaluate('JSON.parse(localStorage.getItem("roc.npc-voices.v1"))');assert dict(restored).get(first['speaker'])==first['voiceId'];report['persistentIdentity']=first['voiceId'];assert not report['errors'] and not report['mediaErrors'];assert all(v['cache']<=18 and v['decodeFailures']==0 for v in report['rosters']);report['result']='PASS'
 finally:save();browser.close();server.shutdown()
