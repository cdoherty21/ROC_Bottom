"""Automated real-browser smoke test of SM13 using the game's actual modules.

This fixture uses a synthetic camera/player scene at the authored marker. It
does not claim a rendered Rochester location; mapped marker geometry is
validated separately. The phone UI, side encounter, activity, and wallet are
the production code paths, not mocks of the activity itself.
"""
import functools
import json
import os
import shutil
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'qa-parts-output'
FIXTURE = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ROC Bottom parts browser test</title>
<body><button id="encounter">Talk to mechanic</button>
<script type="module">
import * as THREE from '/vendor/three.module.min.js';
import {createSideMissions} from '/side_mission3d.js';
import {createStory} from '/story3d.js';
import {sideById} from '/side_missions.mjs';
import {Wallet} from '/personal_progression.mjs';
const m=sideById('SM13'),[x,y]=m.at;
const player={ready:true,x,y,z:0,driving:false,heading:0};
const root=new THREE.Group(),keys=new Set(),wallet=new Wallet(localStorage);
const no=()=>{},gps={navigate:no,clear:no},ctx={root,store:localStorage,player:()=>player,gps,say:no,toast:no,loaded:()=>true,groundAt:()=>0,resolveWalk:(x,y)=>({x,y}),makeActor:()=>new THREE.Group(),keys,canOpen:()=>true,isPlaying:()=>true};
const side=createSideMissions({...ctx,safeWalk:()=>true,isAllowed:()=>true,claimReward:(id,n)=>wallet.claimReward(id,n)});
const story=createStory({...ctx,sideMissions:side});
side.setOpen(()=>story.open('side-missions'));
document.getElementById('encounter').onclick=()=>{side.tick(.2);side.tick(.2);side.interact()};
window.fixture={side,story,wallet};
</script></body></html>"""

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/__parts_browser_test':
            body = FIXTURE.encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            super().do_GET()
    def log_message(self, *_):
        pass

def test_page(browser, url, mobile):
    context = browser.new_context(viewport={'width': 390 if mobile else 1280, 'height': 844 if mobile else 720},
                                  is_mobile=mobile, has_touch=mobile)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("window.fixture && fixture.side.core.available(fixture.side.core.mission || {id:'SM13',at:[1,1],steps:[1],requires:'minigame'})")
    # Existing completed campaign remains intact, including after reload.
    saved = json.dumps({'v':1,'index':25,'active':False}, separators=(',',':'))
    page.evaluate("(s)=>localStorage.setItem('roc.story.v1',s)", saved)
    assert page.evaluate("fixture.wallet.cash") == 60
    page.locator('#encounter').click()
    page.wait_for_selector('#story-phone:not([hidden])')
    assert page.evaluate("fixture.side.core.status('SM13')") == 'discovered'
    page.get_by_role('button', name='Accept', exact=True).click()
    page.get_by_role('button', name='Start activity', exact=True).click()
    modal = page.locator('.roc-activity-shade')
    modal.wait_for()
    modal.get_by_role('button',name='Start challenge',exact=True).click()
    target = modal.locator('.roc-parts-reference path')
    options = modal.locator('.roc-parts-grid button')
    target.wait_for()
    assert options.count()==3
    # Match the actual rendered SVG outlines, not a hard-coded answer index.
    for order in range(3):
        d=target.get_attribute('d')
        paths=options.locator('path').evaluate_all("(els)=>els.map(x=>x.getAttribute('d'))")
        correct=paths.index(d)
        assert len(set(paths))==3
        if order==0:
            options.nth((correct+1)%3).click()
            assert 'does not fit' in modal.locator('.roc-activity-note').inner_text()
            assert 'Match tokens 0 / 3' in modal.locator('.roc-activity-score').inner_text()
            page.screenshot(path=str(OUT/('match-mobile.png' if mobile else 'match-desktop.png')))
        options.nth(correct).click()
    assert modal.get_by_role('button',name='Exchange 3 tokens',exact=True).is_visible()
    assert page.evaluate("fixture.wallet.cash")==60
    assert page.evaluate("fixture.side.core.status('SM13')")=='active'
    modal.get_by_role('button',name='Exchange 3 tokens',exact=True).click()
    assert page.evaluate("fixture.wallet.cash")==60
    modal.get_by_role('button',name='Continue',exact=True).click()
    modal.wait_for(state='detached')
    assert page.evaluate("fixture.side.core.status('SM13')")=='completed'
    assert page.evaluate("fixture.wallet.cash")==110
    assert page.evaluate("JSON.parse(localStorage.getItem('roc.wallet.v1')).rewards.filter(x=>x==='side:SM13').length")==1
    assert page.evaluate("localStorage.getItem('roc.story.v1')")==saved
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function("window.fixture && fixture.side.core.status('SM13')==='completed'")
    assert page.evaluate("fixture.wallet.cash")==110
    assert page.evaluate("fixture.side.core.claim('SM13')") is False
    assert page.evaluate("localStorage.getItem('roc.story.v1')")==saved
    assert not errors,errors
    print('Real browser verified', 'mobile' if mobile else 'desktop', 'contact, three SVG parts choices, wrong match, token exchange, one-time payout, reload, unchanged campaign')
    context.close()

def main():
    OUT.mkdir(exist_ok=True)
    http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
    threading.Thread(target=http.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{http.server_port}/__parts_browser_test'
    try:
        with sync_playwright() as p:
            exe=os.getenv('ROC_CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
            browser=p.chromium.launch(executable_path=exe or None, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
            for mobile in [False,True]:test_page(browser,url,mobile)
            browser.close()
    finally:
        http.shutdown()
if __name__=='__main__':main()
