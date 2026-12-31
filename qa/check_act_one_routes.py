"""Check the exact published regional road graph for every authored Act I drive."""
import gzip,json,math,pathlib,subprocess,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
from world_gps import RoadGraph
site=pathlib.Path(sys.argv[1]);output=pathlib.Path(sys.argv[2]);D=json.load(gzip.open(site/'map/roads.json.gz'))
meta=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {ACT_ONE,ACT_ONE_SITES} from './story_act_one.mjs'; console.log(JSON.stringify({missions:ACT_ONE,sites:ACT_ONE_SITES}));"],text=True));cells=set(D['chunks']);size=D['size'];graph=RoadGraph(D['roads'],lambda p:f'{size}:{math.floor(p[0]/size)}:{math.floor(p[1]/size)}' in cells)
last=None;routes=[]
for m in meta['missions']:
 for step in m['steps']:
  place=meta['sites'][step['site']];p=place['road']; assert graph.snap(p)[0]<.1,(step['site'],graph.snap(p)[0]);
  if step['type']=='drive':
   if last is None:last=meta['sites'][m['steps'][0]['site']]['road']
   route=graph.route(last,p);assert route['distance_m']>0;routes.append({'mission':m['id'],'to':step['site'],'meters':route['distance_m'],'points':len(route['points'])});print(routes[-1],flush=True)
  last=p
assert len(routes)==15
output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps({'release':json.loads((site/'release.json').read_text()),'roads':len(D['roads']),'routes':routes,'meters':sum(r['meters'] for r in routes)},indent=2));print('connected legs',len(routes),'distance m',sum(r['meters'] for r in routes))
