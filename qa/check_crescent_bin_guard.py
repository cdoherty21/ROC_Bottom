"""Post-city-service integration: actual game fixture compatibility, no full visual rerender."""
import json,math,pathlib,shutil,sys,threading,http.server
from functools import partial
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def serve(path):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(path)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s,'http://127.0.0.1:'+str(s.server_port)+'/'
SCAN="""ids=>{const R=roc3d;const ways=new Map(),result={};
 for(const id of ids){const c=R.stream().cache.get(id);if(!c)throw Error('No source tile '+id);
  for(const f of c.features)if(['osm-way-20134335','osm-way-20112516'].includes(f.id))ways.set(f.id,f.points);
 }
 function distance(x,y){let d=Infinity;for(const p of ways.values())for(let i=1;i<p.length;i++){const [ax,ay]=p[i-1],[bx,by]=p[i],dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(L2||1)));d=Math.min(d,Math.hypot(x-ax-t*dx,y-ay-t*dy))}return d}
 for(const id of ids){const b=R.chunks.get(id);if(!b?.group)throw Error('No built tile '+id);
   const a=b.group.userData.surveyObjects||[];
   const fixtures=a.filter(f=>f.src==='estimated-driveway' || f.src==='estimated-driveway-bin').map(f=>({k:f.k,src:f.src,x:f.x,y:f.y,d:distance(f.x,f.y),surface:R.audioSurfaceAt(f.x,f.y,R.walkGround(f.x,f.y))}));
   const source=a.filter(f=>['osm','mapillary','dataroc'].includes(f.src)).map(f=>[f.id,f.k,f.x,f.y]);
   const road=[...R.stream().cache.get(id).features.filter(f=>f.kind==='road'&&f.tags?.service==='driveway')].map(f=>({id:f.id,ends:[f.points[0],f.points.at(-1)].map(p=>distance(...p))}));
   result[id]={fixtures,source,road};
 }return result}"""
PROBE="""()=>{const R=roc3d,A=[9567.759,-6107.81],B=[9761.183,-6069.95],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L,dy=(B[1]-A[1])/L;const result=[];for(const u of [24,90,166])for(const side of [0,-4.3,4.3]){const x=A[0]+u*dx-side*dy,y=A[1]+u*dy+side*dx,z=R.walkGround(x,y);result.push({u,side,z,kind:R.audioSurfaceAt(x,y,z).replace(/-wet$/,''),solid:R.characterSolid(x,y,z)})}return result}"""
def inspect(browser,path,label):
    srv,url=serve(path);page=browser.new_page(viewport={'width':900,'height':600},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.goto(url+'?quality=low&hold=1&fresh=1',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_selector('#gs-start:not(.gs-hide)',timeout=240000)
        page.evaluate("document.querySelector('#gs-free-roam').click()")
        page.wait_for_function("roc3d?.me?.ready&&roc3d.ow()?.car?.placed&&!roc3d.shell()?.opaqueMenu",timeout=240000)
        merged={};surface=None
        for pos,ids in [([9743.66,-6073.38],['256:37:-24','256:38:-24']),([9418,-6135],['256:36:-24','256:37:-24'])]:
            page.evaluate("p=>roc3d.respawnAt({x:p[0],y:p[1],name:'Crescent fixture QA'},[])",pos)
            page.wait_for_function("ids=>roc3d.me.ready&&!roc3d.travel()&&ids.every(id=>roc3d.chunks.get(id)?.group)",arg=ids,timeout=180000)
            page.evaluate("""async()=>{const R=roc3d,ver=(await fetch('release.json').then(q=>q.json())).version,{WET,SNOW,NIGHT}=await import('./weather.js?v='+ver),w=R.weather();R.clock().hour=13;R.clock().running=false;w.set({...R.shell().settings,time:'day',weather:'sun',season:'summer',clock:'frozen'});w.setSky({a:'day',b:'day',t:0});WET.value=SNOW.value=NIGHT.value=0;w.tick(0);}""")
            r=page.evaluate(SCAN,ids);merged.update(r)
            if surface is None:surface=page.evaluate(PROBE)
        print(label,'actual fixture records',json.dumps(merged,separators=(',',':')),'probes',surface,flush=True)
        assert not errors,errors
        for id,s in merged.items():
            # No unsourced driveway mailbox/bin in the reviewed grass verge,
            # existing source-anchored service fixtures beyond this area remain.
            assert all(f['d']>12 for f in s['fixtures']),(id,s['fixtures'])
            assert all(min(r['ends'])>12 for r in s['road']),(id,s['road'])
        return merged,surface
    finally:page.close();srv.shutdown()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    b,bs=inspect(browser,pathlib.Path(sys.argv[1]),'latest-main')
    a,as_=inspect(browser,pathlib.Path(sys.argv[2]),'Crescent+latest')
    browser.close()
assert set(b)==set(a)=={'256:36:-24','256:37:-24','256:38:-24'}
for id in b:
    assert b[id]==a[id],(id,b[id],a[id])
for x,y in zip(bs,as_):
    assert not y['solid']
    if x['side']==0:assert x['kind']==y['kind']=='asphalt' and abs(x['z']-y['z'])<.001,(x,y)
    else:assert x['kind']=='concrete' and y['kind']=='grass' and x['z']-y['z']>.15,(x,y)
print('Actual #157 mailbox/bin and observed source fixture equality; no unsupported props within 12m; road/grass support and collision guards PASS',flush=True)
