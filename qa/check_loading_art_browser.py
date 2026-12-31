"""Real Chromium verification of the production loading screen, not a mock.
A QA-only route pauses the world module so the actual boot overlay can run a
full cycle. A separate unmodified page then exercises actual startup.
"""
import http.server, json, os, pathlib, re, shutil, sys, threading, time
from playwright.sync_api import sync_playwright
site=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(site),**kw))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/?quality=low'
report={'desktop':[],'mobile':[],'errors':[]}
new=['reservoir-skyline','high-falls-winter','subway-arches','kodak-winter']
def save(): (out/'report.json').write_text(json.dumps(report,indent=2))
def subject(page):return page.evaluate("document.querySelector('#loading .roc-current')?.dataset.art")
def art(page):
    return page.evaluate("""()=>{const r=document.querySelector('#loading .roc-current'),style=getComputedStyle(r),h=document.querySelector('#loading h1');return {subject:r.dataset.art,width:r.naturalWidth,height:r.naturalHeight,objectFit:style.objectFit,opacity:Number(style.opacity),source:r.getAttribute('src'),titleHidden:!h||getComputedStyle(h).clipPath==='inset(50%)'||h.getBoundingClientRect().width<=1.1,tip:document.querySelector('#loading [data-roc-tip]').textContent}}""")
def ready_art(page):
    page.wait_for_function("()=>{const i=document.querySelector('#loading .roc-current');return i?.complete&&i.naturalWidth>0}",timeout=20000)
    a=art(page);assert a['objectFit']=='contain' and a['titleHidden'],a
    assert page.evaluate("a=>window.rocLoading.byArt[a.subject].includes(a.tip)||window.rocLoading.tips.includes(a.tip)",a),a
    return a
def capture(page,name):
    page.wait_for_timeout(1100)
    a=ready_art(page);assert a['opacity']>.99,a
    page.screenshot(path=out/f'{name}.png',timeout=30000)
    return a
def loading_page(browser,viewport,seed):
    context=browser.new_context(viewport=viewport,device_scale_factor=1)
    p=context.new_page();requests=[]
    p.on('pageerror',lambda e:report['errors'].append(str(e)))
    p.on('request',lambda r:requests.append(r.url) if '/artwork/loading-' in r.url else None)
    p.add_init_script(script=f'Math.random=()=>{seed};')
    p.route(re.compile(r'/play3d\.js(?:\?|$)'),lambda r:r.abort())
    p.goto(url,wait_until='domcontentloaded',timeout=120000)
    p.wait_for_function("window.rocLoading?.period===7000",timeout=20000)
    return context,p,requests
try:
    with sync_playwright() as pw:
        chrome=os.environ.get('ROC_CHROME') or shutil.which('chromium') or shutil.which('google-chrome')
        browser=pw.chromium.launch(executable_path=chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        c,page,requests=loading_page(browser,{'width':1200,'height':675},.999)
        old=ready_art(page); assert old['subject']=='lake-ontario-pier',old
        assert len(set(requests))==1,requests
        report['initialRequests']=len(set(requests))
        start=time.monotonic();last=start; seen=set()
        for i in range(8):
            if i:
                prev=old['subject']
                page.wait_for_function("s=>document.querySelector('#loading .roc-current')?.dataset.art!==s",arg=prev,timeout=9500)
                now=time.monotonic();interval=now-last
                assert (4.5<interval<9.0) if i==1 else (6.1<interval<8.1),(i,interval)
                last=now
            old=capture(page,f'desktop-{i+1:02d}');assert old['subject'] not in seen,old;seen.add(old['subject'])
            if old['subject'] in new:assert (old['width'],old['height'])==(1344,756),old
            report['desktop'].append({**old,'seconds':round(time.monotonic()-start,2)})
            save()
        assert seen=={'lake-ontario-pier','liberty-pole','genesee-river','downtown',*new},seen
        # The same real RNG seed would choose the same first poster; the
        # controller must explicitly avoid that repeat between loading views.
        page.evaluate("()=>{const s=document.querySelector('#loading');window.rocLoading.stop(s);window.rocLoading.start(s)}")
        a=ready_art(page);assert a['subject']!='lake-ontario-pier',a
        report['noImmediateRepeat']=True
        c.close()
        # All four supplied full-size frames appear on a real phone-sized
        # viewport, with contain/no cropping and only two initial requests.
        for expected,seed in zip(new,[.20,.17,.15,.13]):
            ctx,p,req=loading_page(browser,{'width':390,'height':844},seed)
            a=capture(p,'mobile-'+expected);assert a['subject']==expected,a
            assert (a['width'],a['height'])==(1344,756),a
            assert len(set(req))<=2,req
            report['mobile'].append({**a,'initialRequests':len(set(req))})
            save();ctx.close()
        # Real unmodified startup separately; no deliberate minimum slide
        # duration and no request for the entire artwork library on boot.
        ctx=browser.new_context(viewport={'width':1024,'height':640})
        p=ctx.new_page(); boot_requests=[]
        p.on('pageerror',lambda e:report['errors'].append(str(e)))
        p.on('request',lambda r:boot_requests.append(r.url) if '/artwork/loading-' in r.url else None)
        started=time.monotonic()
        p.goto(url,wait_until='commit',timeout=120000)
        p.wait_for_selector('#gs-start:not(.gs-hide)',timeout=180000)
        report['actualTitleReadySeconds']=round(time.monotonic()-started,2)
        report['actualBootArtworkRequests']=len(set(boot_requests))
        assert p.locator('#gs-start:not(.gs-hide)').is_visible()
        p.screenshot(path=out/'actual-main-menu.png',timeout=30000)
        assert not report['errors'],report['errors']
        report['result']='PASS';save();browser.close()
finally:
    save();server.shutdown()
