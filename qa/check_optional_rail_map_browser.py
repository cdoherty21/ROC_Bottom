"""Actual free-roam game: railway display toggle, independent subway and route."""
from pathlib import Path
import json,shutil,socket,subprocess,sys
from playwright.sync_api import sync_playwright
site=Path(sys.argv[1]).resolve();out=Path('qa-optional-rail-map');out.mkdir(exist_ok=True)
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
server=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(site)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
url=f'http://127.0.0.1:{port}/?quality=low&hold=1'
def ready(page):
 page.goto(url,wait_until='domcontentloaded')
 page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000);page.locator('#gs-free-roam').click()
 page.wait_for_function('roc3d?.me?.ready&&!roc3d.shell().opaqueMenu && !!roc3d.region()',timeout=240000)
def snap(page):
 return page.evaluate("""()=>{const g=roc3d.gps();return {rail:RegionMap.railVisible,button:g.railLayerButton.getAttribute('aria-pressed'),subway:g.subwayStopsVisible,pin:g.pin,route:JSON.stringify(g.route),counts:{...window.qaCounts},pref:localStorage.getItem('roc-map-rail-visible')}}""")
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  page=b.new_page(viewport={'width':1060,'height':660});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  ready(page)
  page.evaluate("""()=>{window.qaCounts={full:0,mini:0};const draw=RegionMap.drawRail;RegionMap.drawRail=(...args)=>{qaCounts[args[5]?'mini':'full']++;return draw(...args)};}""")
  page.keyboard.press('m');page.wait_for_selector('#gps-map:not([hidden])',timeout=120000);page.wait_for_function('roc3d.gps().viewport.roads.length>0',timeout=180000)
  if not page.locator('#gps-legend').evaluate('(e)=>e.open'):page.locator('#gps-legend summary').click()
  assert page.locator('.gps-rails').is_hidden()
  before=snap(page);assert before['rail'] is False and before['button']=='false' and before['counts']=={'full':0,'mini':0},before
  page.screenshot(path=str(out/'01-default-off.png'))
  page.locator('#gps-destinations').select_option(value='amtrak')
  page.wait_for_function('!!roc3d.gps().route',timeout=180000)
  route=snap(page);assert route['pin'] and route['route']!='null',route
  page.locator('#gps-rail-layer').click()
  page.wait_for_function('qaCounts.full>0',timeout=120000)
  page.locator('#gps-close').click();page.wait_for_function('qaCounts.mini>0',timeout=120000)
  page.screenshot(path=str(out/'02a-minimap-on.png'))
  page.keyboard.press('m');page.wait_for_selector('#gps-map:not([hidden])',timeout=120000)
  on=snap(page);assert on['rail'] and on['button']=='true' and on['pref']=='true' and not on['subway'],on
  assert on['pin']==route['pin'] and on['route']==route['route'],on
  assert page.locator('.gps-rails').is_visible()
  page.screenshot(path=str(out/'02-train-lines-on.png'))
  page.locator('#gps-subway-layer').click()
  both=snap(page);assert both['rail'] and both['subway'],both
  page.locator('#gps-rail-layer').click();off=snap(page)
  page.locator('#gps-close').click();page.wait_for_timeout(1200);later=snap(page)
  page.screenshot(path=str(out/'03a-minimap-off.png'))
  page.keyboard.press('m');page.wait_for_selector('#gps-map:not([hidden])',timeout=120000)
  assert not off['rail'] and off['subway'] and off['pref']=='false' and later['counts']==off['counts'],later
  assert later['pin']==route['pin'] and later['route']==route['route'],later
  page.screenshot(path=str(out/'03-only-subway.png'))
  page.locator('#gps-rail-layer').click()
  # Preference survives a fresh document, not just opening/closing the same overlay.
  ready(page);page.keyboard.press('m');page.wait_for_selector('#gps-map:not([hidden])',timeout=120000);assert page.locator('#gps-rail-layer').get_attribute('aria-pressed')=='true'
  assert page.locator('#gps-subway-layer').get_attribute('aria-pressed')=='false'
  page.locator('#gps-rail-layer').click();assert page.evaluate("localStorage.getItem('roc-map-rail-visible')")=='false'
  assert not errors,errors
  (out/'review.json').write_text(json.dumps(dict(before=before,on=on,both=both,off=off,later=later),indent=2));b.close()
finally:server.terminate()
