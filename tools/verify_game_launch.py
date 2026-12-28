"""Optional Browser launch regression (requires Python Playwright + Chromium).
Run after building the real map: python tools/verify_game_launch.py
ROC_CHROME can select an installed Chromium executable.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile, os, socket
import json, subprocess,time,sys
site=Path(sys.argv[1] if len(sys.argv)>1 else '.cloud/site').resolve()
assert (site/'release.json').is_file(), 'Run node tools/cloud.mjs build first'
with socket.socket() as sock:
  sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
output=Path(tempfile.mkdtemp(prefix='roc-launch-')); print('Screenshots:',output,flush=True)
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
  time.sleep(.4)
  with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or None,headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for mobile in [False,True]:
      params={ 'viewport': {'width':390,'height':844}, 'is_mobile':True,'has_touch':True,'device_scale_factor':1} if mobile else {'viewport':{'width':1280,'height':720}}
      page=browser.new_page(**params)
      page.set_default_timeout(120000)
      errors=[]; page.on('pageerror',lambda e: (errors.append(str(e)), print('PAGE ERROR',e,flush=True)))
      page.goto(f'http://127.0.0.1:{port}/?quality=low',wait_until='domcontentloaded',timeout=120000)
      page.wait_for_selector('#gs-start',state='visible',timeout=240000)
      assert page.locator('#gs-start').get_by_role('button',name='Play',exact=True).count()==1
      assert not page.locator('#gs-start').get_by_text('Studio').count()
      assert not page.locator('#gs-start').get_by_text('Sibley Square preview').count()
      assert page.locator('#gs-update').is_hidden()
      page.screenshot(path=str(output / 'title-')+('mobile' if mobile else 'desktop')+'.png',timeout=120000)
      print('title verified',mobile,page.locator('#gs-start').inner_text(),flush=True)
      page.get_by_role('button',name='Settings',exact=True).click()
      page.get_by_role('button',name='Back',exact=True).click()
      page.locator('#gs-play').click()
      page.wait_for_function('window.roc3d?.me?.ready && document.getElementById("gs-loading").classList.contains("gs-hide")',timeout=240000)
      page.screenshot(path=str(output / 'play-')+('mobile' if mobile else 'desktop')+'.png',timeout=120000)
      print('play ready',mobile,page.evaluate('({x:roc3d.me.x,y:roc3d.me.y,playing:roc3d.shell().playing})'),flush=True)
      page.locator('#gs-start').wait_for(state='hidden')
      if not mobile:
        page.keyboard.press('p')
      else:
        page.locator('#tc-top').get_by_role('button',name='Menu').click()
      page.wait_for_selector('#gs-pause:not(.gs-hide)',timeout=30000)
      assert page.locator('#gs-pause').get_by_role('button',name='Resume',exact=True).count()==1
      assert not page.locator('#gs-pause').get_by_text('Studio').count()
      page.locator('#gs-pause').get_by_role('button',name='Title screen',exact=True).click()
      page.wait_for_selector('#gs-start:not(.gs-hide)')
      assert page.locator('#gs-play').inner_text()=='Continue'
      assert page.evaluate('!!localStorage.getItem("roc.save.v1")')
      assert not errors,errors
      print('pause/title/save passed',mobile,flush=True)
      page.close()
    browser.close()
finally:server.terminate()
