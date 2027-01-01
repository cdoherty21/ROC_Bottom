"""Real regional renderer, actual animation-compatible cast rig, fixed-time
matched baseline/candidate pose and contact measurements. Controlled review
actors never modify the player's mission, wallet or persistent state."""
import base64,http.server,json,os,pathlib,shutil,sys,threading,statistics,math
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw));threading.Thread(target=server.serve_forever,daemon=True).start()
report={'errors':[]}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=browser.new_page(viewport={'width':1024,'height':700});page.on('pageerror',lambda e:report['errors'].append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?quality=low&fresh=1',wait_until='commit')
  page.wait_for_function('window.roc3d?.renderer',timeout=180000)
  page.evaluate('()=>{const r=roc3d.renderer;r.__qaDraw=r.render.bind(r);r.render=()=>{}}')
  page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
  page.wait_for_function('roc3d.me.ready&&roc3d.anim()?.rig?.realisticFace&&!roc3d.shell()?.opaqueMenu&&!roc3d.travel()',timeout=240000)
  print('Native regional player ready',flush=True)
  result=page.evaluate("""async()=>{const r=roc3d,current=r.anim().rig,m=r.me,v=(await fetch('./release.json').then(x=>x.json())).version;
   const T=await import('./vendor/three.module.min.js?v='+v),{SkeletonUtils}=await import('./vendor/three_addons.js?v='+v);
   const after=(await import('./humanoid.js?v='+v)).ClipAnimator,before=(await import('./humanoid-before.js')).ClipAnimator;
   const pos=new T.Vector3(m.x,m.z,-m.y),yaw=m.heading-Math.PI/2,dt=1/60,report={},shots={};
   const save=JSON.stringify(r.ow().story.story.state),cash=r.ow().police.cash,sourceParent=current.root.parent;
   const oldVisible=sourceParent.visible;sourceParent.visible=false;
   const cam=r.camera.clone();cam.position.copy(pos).add(new T.Vector3(2.4,1.25,2.6));cam.lookAt(pos.x,pos.y+.88,pos.z);cam.fov=43;cam.updateProjectionMatrix();
   const V=new T.Vector3();
   function runner(label,Anim,mode){
    const root=SkeletonUtils.clone(current.root),rig={...current,root,model:root.children[0],mixer:new T.AnimationMixer(root.children[0])},g=new T.Group();
    g.position.copy(pos);g.rotation.y=yaw;g.add(root);r.scene.add(g);const a=new Anim(rig,{seed:1}),samples=[];
    const base={speed:0,grounded:true,vz:0,heading:m.heading};for(let i=0;i<30;i++)a.update(dt,base);
    try{for(let i=0;i<100;i++){
      let o={...base};
      if(mode==='reaction'){if(i===0)a.play('Hit_Chest',.55);if(i===11)a.play('Punch_Jab',.50);if(i===18)a.play('Hit_Chest',.45);}
      if(mode==='work'){const p=Math.min(1,i/69),q=Math.sin(Math.PI*p);o.carAction={workProgress:p,reach:q,pull:q*.35,bend:q*.74,seat:0,step:0,handle:new T.Vector3(pos.x+Math.cos(m.heading)*.7,pos.y+.4,pos.z-Math.sin(m.heading)*.7)};}
      if(mode==='seat'){o.sitting=true;o.talking=i>=15&&i<75;o.emotion='warm';}
      if(mode==='pivot'){const angle=Math.min(i/60,1.1)*1.35;g.rotation.y=yaw+angle;o.heading=m.heading+angle;o.turnRate=i<66?1.35:0;o.speed=.025;}
      g.updateMatrixWorld(true);a.update(dt,o);g.updateMatrixWorld(true);
      if(mode==='pivot'||mode==='work'&&label==='after')a.plant(dt,(x,z)=>r.walkGround(x,-z,pos.y+.6),{moving:o.speed});
      const acts=[...Object.values(a.a),...Object.values(a.once)],weights=acts.filter(q=>q.isScheduled()).map(q=>q.getEffectiveWeight());
      const point=b=>b?.getWorldPosition(V).toArray()??null;
      samples.push({i,sum:weights.reduce((x,y)=>x+y,0),min:Math.min(0,...weights),max:Math.max(0,...weights),head:point(a.bones.head),hands:a.reaching.map(x=>point(x.hand)),toes:a.legs.map(l=>point(l.ball)),phase:a.phase,base:{...a.w},shots:Object.fromEntries(Object.entries(a.once).map(([k,q])=>[k,q.isScheduled()?q.getEffectiveWeight():0]))});
      const frames=mode==='reaction'?[8,15,22]:mode==='work'?[18,34,58]:mode==='seat'?[20,44,81]:[22,44,66];
      if(frames.includes(i)){r.renderer.__qaDraw(r.scene,cam);shots[label+'-'+mode+'-'+i]=r.renderer.domElement.toDataURL('image/png').split(',')[1];}
    }}finally{r.scene.remove(g);rig.mixer.stopAllAction();}
    return samples;
   }
   try{for(const mode of ['reaction','work','seat','pivot']){report[mode]={before:runner('before',before,mode),after:runner('after',after,mode)};}}
   finally{sourceParent.visible=oldVisible;}
   if(save!==JSON.stringify(r.ow().story.story.state)||cash!==r.ow().police.cash)throw Error('Review changed campaign state');
   const bones=[];current.model.traverse(o=>{if(o.isBone)bones.push(o.name)});
   return {report,shots,bones:new Set(bones).size,clips:Object.keys(current.clips).length};
  }""")
  assert result['bones']==65 and result['clips']==43
  for name,b in result.pop('shots').items():(out/(name+'.png')).write_bytes(base64.b64decode(b))
  report.update(result)
  data=result['report'];before=data['reaction']['before'];after=data['reaction']['after']
  assert min(x['min'] for x in before)<0 or max(x['sum'] for x in before)>1.001
  assert all(0<=x['min'] and x['max']<=1.000001 and abs(x['sum']-1)<1e-5 for group in data.values() for x in group['after']),[(k,min(x['min'] for x in v['after']),max(x['sum'] for x in v['after'])) for k,v in data.items()]
  assert all(abs(x)<1e-6 for x in after[-1]['shots'].values())
  assert max(x['base'].get('Sample_Fixing_Kneeling',0) for x in data['work']['after'])>.45
  assert data['work']['after'][34]['head'][1] <= data['work']['before'][34]['head'][1]+.13
  assert max(x['base'].get('Sitting_Talking_Loop',0) for x in data['seat']['after'])>.9
  def slips(rows):
   return [min(math.hypot(b[0]-a[0],b[2]-a[2]) for a,b in zip(x['toes'],y['toes']))*60 for x,y in zip(rows[12:65],rows[13:66])]
  p0,p1=map(slips,(data['pivot']['before'],data['pivot']['after']))
  report['measurements']={'oldMinWeight':min(x['min'] for x in before),'oldMaxWeightSum':max(x['sum'] for x in before),'newMinWeight':min(x['min'] for x in after),'newMaxWeightSum':max(x['sum'] for x in after),'oldPivotMedianMps':statistics.median(p0),'newPivotMedianMps':statistics.median(p1)}
  assert report['measurements']['newPivotMedianMps']<=report['measurements']['oldPivotMedianMps']*1.1,report['measurements']
  assert not report['errors'],report['errors'];report['result']='PASS';print(report['measurements'],flush=True);browser.close()
except BaseException as e:
 report['failure']=str(e);raise
finally:
 (out/'report.json').write_text(json.dumps(report,indent=2));server.shutdown()
