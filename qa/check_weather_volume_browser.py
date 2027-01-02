"""Real regional renderer; test geometry and movement with weather controls."""
import os,base64,math,json,pathlib,re,shutil,sys,threading,http.server
from functools import partial
from PIL import Image, ImageDraw, ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();published=root/'work/live';candidate=root/'work/weather-candidate';candidate.mkdir(exist_ok=True)
quality=sys.argv[1];version=json.load(open(published/'release.json'))['version']
out=root/f'qa-weather-{quality}';out.mkdir(exist_ok=True);mods=('weather_volume.js','weather.js','play3d.js')
if os.environ.get('ROC_VISUAL_INTEGRATED')=='1':
 candidate=root/'work/main-fixture'
 assert (candidate/'qa-candidate.json').exists(), 'Missing exact integrated runtime'
else:
 for p in published.iterdir():
     if p.name not in ('.git',*mods): (candidate/p.name).symlink_to(p.resolve(),target_is_directory=p.is_dir())
 for name in mods:
     s=(root/name).read_text();s=re.sub(r"""(['"])(/[\w./-]+\.(?:js|mjs))\1""",lambda m:m[1]+'.'+m[2].replace('.mjs','.js')+m[1],s)
     s=re.sub(r"""(\bfrom\s*)(['"])(\.\.?/[\w./-]+\.(?:js|mjs))\2""",lambda m:m[1]+m[2]+m[3].replace('.mjs','.js')+'?v='+version+m[2],s)
     (candidate/name).write_text(s)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(candidate)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':900,'height':560},device_scale_factor=1);errs=[]
    page.on('pageerror',lambda e:(errs.append(str(e)),print('pageerror',e,flush=True)))
    page.on('console',lambda m:(errs.append(m.text),print('shader',m.text,flush=True)) if m.type=='error' and ('shader' in m.text.lower() or 'WebGLProgram' in m.text) else None)
    try:
        page.goto(url+f'?quality={quality}&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120_000)
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240_000);page.locator('#gs-free-roam').click()
        page.wait_for_function('roc3d?.me?.ready&&roc3d.weather()&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu',timeout=300_000)
        if os.environ.get('ROC_VISUAL_INTEGRATED')=='1':
            page.wait_for_function("roc3d.scene.children.some(o=>o.material?.uniforms?.cloudReady?.value===1)",timeout=30000)
        if quality=='auto':page.evaluate('()=>{const S=roc3d.stream();S.profile.radius=1;S.profile.max_chunks=9;}')
        page.evaluate("()=>roc3d.respawnAt({x:7210.706,y:-5352.362,name:'Fairport weather QA'},[])")
        page.wait_for_function('()=>{const R=roc3d,S=R.stream();return R.me.ready&&!R.travel()&&S.target.size>=Math.min(9,R.QUALITY.max_chunks)&&[...S.target].every(t=>S.cache.has(t)&&R.chunks.get(t)?.group)&&S.pending.size===0}',timeout=360_000)
        data=page.evaluate("""()=>{
          const R=roc3d,C=R.camera,W=R.weather(),x=7119.61,y=-5371.88;
          R.clock().running=false; W.sky=null;
          C.position.set(x,R.groundAt(x,y)+2.4,-y);C.lookAt(7110,R.groundAt(7110,-5307)+1.,5307);C.fov=65;C.updateProjectionMatrix();C.updateMatrixWorld(true);
          const sky=R.scene.children.find(o=>o.material?.uniforms?.cover&&o.material?.uniforms?.sunDir);if(sky)sky.position.copy(C.position);
          function snap(kind,volume,particles){
            W.set({...R.shell().settings,weather:kind,time:'day',season:kind==='snow'?'winter':'summer',clock:'frozen'});W.tick(5);
            R.effects({snowVolume:volume,shafts:kind!=='snow'});W.airborne.mesh.visible=particles&&W.airborne.mesh.visible;R.renderReview();
            return {png:R.renderer.domElement.toDataURL('image/png').split(',')[1],fx:R.effects(),count:W.airborne.mesh.geometry.drawRange.count,visible:W.airborne.mesh.visible};
          }
          const off=snap('snow',false,true);R.effects({snowVolume:true});R.renderReview();
          const on={png:R.renderer.domElement.toDataURL('image/png').split(',')[1],fx:R.effects(),count:W.airborne.mesh.geometry.drawRange.count,visible:W.airborne.mesh.visible};
          R.effects({shafts:true});R.renderReview();const priority=R.effects();
          const before=W.airborne.mesh.geometry.attributes.position.version,old=W.airborne.uniforms.windOffset.value.toArray();
          W.tick(.07);const after=W.airborne.mesh.geometry.attributes.position.version,next=W.airborne.uniforms.windOffset.value.toArray();
          const dust=snap('sun',true,true),rain=snap('rain',true,true),gloom=snap('gloom',true,true);
          return {off,on,dust,rain,gloom,priority,before,after,old,next,ground:R.groundAt(x,y),quality:R.quality,drawBuffer:[R.renderer.domElement.width,R.renderer.domElement.height],tiles:[...R.stream().target]};
        }""")
        for k in ['off','on','dust','rain','gloom']:(out/f'{k}.png').write_bytes(base64.b64decode(data[k].pop('png')))
        print(json.dumps(data),flush=True)
        assert data['quality']==quality and data['before']==data['after'] and data['old']!=data['next']
        assert data['on']['visible'] and data['on']['count']==(1500 if quality=='low' else 4000)
        assert data['dust']['visible'] and data['dust']['count']==(160 if quality=='low' else 320)
        assert not data['rain']['visible'] and not data['gloom']['visible']
        assert not (data['priority']['shafts'] and data['priority']['snowVolume'])
        assert not data['off']['fx']['snowVolume'] and not data['dust']['fx']['snowVolume']
        if quality=='auto':
            assert data['on']['fx']['snowVolume']; assert data['on']['fx']['snowVolumeSize']==[math.ceil(v/4) for v in data['drawBuffer']]
        else:assert not data['on']['fx']['snowVolume']
        # Actual walking control on the same regional tile while snow active.
        motion=page.evaluate("""()=>{const R=roc3d,W=R.weather();W.set({...R.shell().settings,weather:'snow',time:'day',season:'winter'});let m=R.me,b=[m.x,m.y],health=R.ow().car.health;R.keys.add('w');try{for(let i=0;i<180;i++)R.step(1/60);}finally{R.keys.clear();}
          return {walk:Math.hypot(m.x-b[0],m.y-b[1]),health:R.ow().car.health,oldHealth:health};}""")
        print('actual snow control',motion,flush=True);assert motion['walk']>1 and motion['health']==motion['oldHealth']
        assert not errs,errs
        a,b=[Image.open(out/f'{x}.png').convert('RGB') for x in ['off','on']]
        if quality=='auto':
            delta=ImageChops.difference(a,b);assert delta.getbbox() is not None,'volume invisible'
        sheet=Image.new('RGB',(a.width*2,a.height+26),'#10161d');d=ImageDraw.Draw(sheet)
        d.text((8,7),'Snow / volume disabled',fill='white');d.text((a.width+8,7),'Snow / volume enabled',fill='white');sheet.paste(a,(0,26));sheet.paste(b,(a.width,26));sheet.save(out/'paired.jpg',quality=93)
    finally:
        try:browser.close()
        except Exception:pass
        server.shutdown()
