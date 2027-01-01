"""Actual Act I, mission 3 room movement using production keyboard input.
Records visible skinned footwear against every real local stair/floor height.
No interior character position or story progression setters."""
from pathlib import Path
source=Path(__file__).with_name('check_act_one_browser.py').read_text()
exec(source.split('\ntry:\n with sync_playwright() as pw:')[0])
try:
 with sync_playwright() as pw:
  chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
  browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':700});page.set_default_timeout(65000);page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url+'&actReplay=3&start=0&story=1',wait_until='commit',timeout=120000);ready()
  mission_phone();page.get_by_role('button',name='Accept mission',exact=True).click();wait('roc3d.ow().story.story.state.active')
  wait('roc3d.me.ready&&!roc3d.travel()',180000)
  assert info()['mission']==3
  while info()['stage']['type']!='work':
   a=info();q=a['stage'];old=a['state'];close_phone()
   print('stage',old['step'],q['type'],flush=True)
   if q['type']=='drive':drive_target(a['target'])
   else:
    at_target();key('e')
    if q['type']=='vehicle':
     for attempt in range(5):
      try:wait('p=>roc3d.ow().story.story.state.step>p.step',4000,arg=old);break
      except Exception:at_target();key('e')
     else:raise AssertionError('Pickup unavailable')
    advanced(old)
  page.evaluate("""async()=>{const r=roc3d,v=(await fetch('./release.json').then(x=>x.json())).version,{STORY_INTERIORS,interiorFloor}=await import('./story_interior_core.js?v='+v);const layout=STORY_INTERIORS.estate;window.qaRoomSamples=[];window.qaRoomShots={};let frame=0;const V=r.camera.position.clone();
    r.renderer.render=(scene,cam)=>{const i=r.storyInterior();if(!i.active||i.id!=='estate'||scene!==i.scene)return;const p=i.position,a=r.anim(),flow=i.stats().motion,root=a.rig.root.parent;
    const row={x:p.x,y:p.y,z:p.z,speed:p.speed,flow,phase:a.phase,visible:root.visible,feet:[]};
    if(++frame%3===0){root.updateMatrixWorld(true);
      if(!a.soles)a.soles=a.soleSample();
      for(const k of a.soles){if(!k)continue;let lo=Infinity;
       for(const j of k.idx){k.mesh.getVertexPosition(j,V).applyMatrix4(k.mesh.matrixWorld);const floor=interiorFloor(layout,V.x,V.z);if(Number.isFinite(floor))lo=Math.min(lo,V.y-floor);}
       if(Number.isFinite(lo))row.feet.push(lo);}
    } qaRoomSamples.push(row);
    const name=p.y<-.75&&p.y>-1.25&&root.visible?'stairs':p.y<-2.5&&root.visible?'basement':null;
    if(name&&!qaRoomShots[name]){r.renderer.__qaDraw(scene,cam);qaRoomShots[name]=r.renderer.domElement.toDataURL('image/png').split(',')[1];}
    };}""")
  before=info()['state'];t=at_target();assert indoor_active() and room_position()['y']<-2.5
  assert info()['state']==before;record('atBasement',page.evaluate('roc3d.storyInterior().stats()'))
  # Real keyboard walk back to public entrance without handling objective.
  entry=page.evaluate("async()=>{const v=(await fetch('./release.json').then(x=>x.json())).version;return (await import('./story_interior_core.js?v='+v)).STORY_INTERIORS.estate.entry}")
  walk_room(entry);wait('roc3d.storyInterior().stats().motion?.speed===0',6000);assert abs(room_position()['y'])<.01;assert info()['state']==before
  # Walk against the actual front wall, not just set a blocked state.
  key('v') if room_position().get('first') else None
  page.keyboard.down('s');page.wait_for_timeout(1400);page.keyboard.up('s');wait('roc3d.storyInterior().stats().motion?.speed===0',6000)
  report['wallStop']=page.evaluate('roc3d.storyInterior().stats()')
  rows,shots=page.evaluate('[qaRoomSamples,qaRoomShots]')
  for k,b in shots.items():(out/(k+'.png')).write_bytes(base64.b64decode(b))
  lifts=[g for r in rows if r['visible'] for g in r['feet']];all_lifts=[g for r in rows for g in r['feet']]
  assert len(lifts)>80 and min(r['y'] for r in rows)<-2.5
  measured=[r for r in rows if r.get('flow')]
  assert len(measured)>100 and max(r['flow']['speed'] for r in measured)>1.0
  assert all(abs(r['flow']['turnRate'])<=8.000001 for r in measured)
  levels=sorted(set(round(r['y'],3) for r in rows));assert len(levels)>=15,levels
  ordered=sorted(lifts);record('contactMeasurements',{'samples':len(lifts),'allPoseSamples':len(all_lifts),'allPoseWorstSoleM':min(all_lifts) if all_lifts else None,'worstSoleM':min(lifts),'p01M':ordered[len(ordered)//100],'medianM':ordered[len(ordered)//2],'treadHeightsM':levels,'actualMoveFrames':len(measured),'blockedZeroSpeed':report['wallStop']['motion']['speed']==0})
  (out/'indoor-trace.json').write_text(json.dumps(rows))
  assert ordered[len(ordered)//100]>-.05 and min(lifts)>-.185,report['contactMeasurements']
  assert not errors,errors;record('result','PASS');browser.close()
except BaseException as e:record('failure',str(e));raise
finally:server.shutdown()
