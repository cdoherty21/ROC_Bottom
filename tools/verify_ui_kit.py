"""Optional visual regression for the themed UI. Build the real game, then run:
ROC_CHROME=/path/to/chromium python tools/verify_ui_kit.py .cloud/site
Uses Playwright locally, with isolated menu tests followed by actual world/map.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,subprocess,time,sys,os,tempfile,socket
root=Path.cwd();site=Path(sys.argv[1] if len(sys.argv)>1 else '.cloud/site').resolve();release=json.loads((site/'release.json').read_text())['version']
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
output=Path(tempfile.mkdtemp(prefix='roc-ui-')); print('Screenshots:',output,flush=True)
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.3)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('ROC_CHROME') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],timeout=15000)
  for w,h in [(1280,720),(390,844),(844,390)]:
   page=b.new_page(viewport={'width':w,'height':h})
   errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
   # Actual built menu/UI with mocked scene readiness; no external requests.
   page.route('**/play3d.js?*',lambda r:r.abort())
   page.goto(f'http://127.0.0.1:{port}/')
   page.evaluate("""async version=>{const m=await import('./game_shell.js?v='+version);window.shell=m.createShell({ready:()=>true,where:()=>({street:'East Main Street',area:'Downtown Rochester'}),apply:()=>{},onTitle:()=>localStorage.setItem('roc.save.v1','demo')});}""",release)
   page.wait_for_selector('#gs-start.gs-has-menu-art')
   page.get_by_role('button',name='Settings',exact=True).click()
   page.wait_for_selector('#gs-panel[data-page=settings]')
   assert page.locator('#gs-panel .roc-ui-group').count()==4
   assert page.locator('#gs-panel label').count()==13
   assert page.locator('#gs-panel .roc-range').count()==3
   page.select_option('#gs-field-radio','false')
   page.locator('#gs-field-volume').evaluate("(e)=>{e.value=.45;e.dispatchEvent(new Event('input',{bubbles:true}))}")
   assert page.locator('[data-value=volume]').inner_text()=='45%'
   assert page.evaluate("JSON.parse(localStorage.getItem('roc.settings.v1')).radio") is False
   page.screenshot(path=str(output/f'settings-{w}x{h}.png'))
   page.locator('.roc-panel-tabs').get_by_role('button',name='Controls',exact=True).click()
   assert page.locator('#gs-panel .roc-control-list dt').count()==24
   page.screenshot(path=str(output/f'controls-{w}x{h}.png'))
   page.locator('.roc-panel-tabs').get_by_role('button',name='Credits',exact=True).click()
   assert page.locator('#gs-panel').get_by_text('OpenStreetMap',exact=False).count()==1
   page.screenshot(path=str(output/f'credits-{w}x{h}.png'))
   page.keyboard.press('Escape')
   assert page.locator('#gs-start').is_visible()
   page.locator('#gs-play').click()
   assert page.evaluate('shell.playing')
   page.keyboard.press('p')
   assert page.locator('#gs-panel[data-page=pause]').is_visible()
   page.screenshot(path=str(output/f'pause-{w}x{h}.png'))
   page.locator('#gs-panel').get_by_role('button',name='Settings',exact=True).click()
   page.keyboard.press('Escape')
   assert page.locator('#gs-panel[data-page=pause]').is_visible()
   page.locator('#gs-panel').get_by_role('button',name='Resume',exact=True).click()
   assert page.locator('#gs-pause').is_hidden()
   assert not errors,errors
   print('verified panels, persisted setting, escaped/back, play and resume:',w,h,flush=True)
   page.close()
  print('isolated menus pass; testing actual world',flush=True)
  page=b.new_page(viewport={'width':1280,'height':720})
  errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print('page error',e,flush=True)))
  page.goto(f'http://127.0.0.1:{port}/?quality=low',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_selector('#gs-start',timeout=240000)
  page.locator('#gs-play').click(timeout=120000)
  page.wait_for_function('window.roc3d?.me?.ready',timeout=240000)
  page.wait_for_selector('#gs-loading',state='hidden',timeout=240000)
  page.screenshot(path=str(output/'hud-actual.png'),timeout=120000)
  page.keyboard.press('m')
  page.wait_for_selector('#gps-map:not([hidden])',timeout=120000)
  page.wait_for_function('window.roc3d.gps().viewport.roads.length > 0',timeout=120000)
  page.screenshot(path=str(output/'map-actual.png'),timeout=120000)
  page.locator('#gps-close').click(timeout=120000)
  assert page.locator('#gps-map').is_hidden()
  page.keyboard.press('p')
  page.wait_for_selector('#gs-pause:not(.gs-hide)',timeout=120000)
  page.screenshot(path=str(output/'pause-actual.png'),timeout=120000)
  assert not errors,errors
  print('actual game launch, map open/close, HUD and pause verified',flush=True)
  page.close();b.close()
finally:server.terminate()
