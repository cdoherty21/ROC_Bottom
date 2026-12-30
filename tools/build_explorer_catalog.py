"""Regenerate fictional ROC Explorer anchors from a downloaded game map roads.json.gz.
No network calls; caller supplies a current, verified regional map export.
Output IDs are stable; review coordinates against region bounds and walk tests.
"""
import argparse,gzip,json,math
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('roads',type=Path)
parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parent.parent/'collectibles_data.mjs')
parser.add_argument('--map-id',required=True)
args=parser.parse_args()
if not args.map_id.isalnum():parser.error('Map ID must be alphanumeric')
with gzip.open(args.roads) as f:D=json.load(f)
road=D['roads'];chunks=set(D['chunks']);S=D['size']
# Names are taken from the current game road data. For street anchors, the actual
# sidewalk is not assumed: an unloaded or obstructed point is never interactable.
sites=[
 ('liberty','Liberty Pole Plaza','downtown',-690,512,'Liberty Pole Plaza'),
 ('sibley','Sibley Square district','downtown',-728,514,'East Main Street'),
 ('high-falls','High Falls','downtown',-1473,933,'High Falls Overlook'),
 ('kodak','Kodak / Riverway district','downtown',-1719,1593,'Genesee Riverway Trail'),
 ('east-end','East End','city-east',0,266,'East Avenue'),
 ('market','Public Market district','city-east',1090,1800,'Central Park'),
 ('park-ave','Park Avenue','city-east',830,-388,'Park Avenue'),
 ('south-wedge','South Wedge riverfront','city-south',-1325,-920,'Genesee Riverway Trail'),
 ('strong','Strong Museum district','downtown',-437,45,'Adventure Place'),
 ('highland','Highland Park district','city-south',-1600,-2310,'Highland Avenue'),
 ('cobbs','Cobbs Hill district','city-east',1350,-1850,'Monroe Avenue'),
 ('ontario','Charlotte waterfront district','city-north',-562,11512,'Genesee River Trail'),
 ('bay','Irondequoit Bay district','Irondequoit',4573,5872,'Newport Road'),
 ('riverside','Genesee riverfront','downtown',-1148,-6,'Genesee Riverway Trail'),
 ('corn-hill','Corn Hill district','city-west',-1560,-1018,'Genesee Riverway Trail'),
 ('ward','19th Ward riverfront district','city-west',-3277,-2494,'Genesee Riverway Trail'),
 ('gates','Gates canal district','Gates',-6197,-153,'Erie Canalway Trail'),
 ('greece','Greece canal district','Greece',-8494,3492,'Erie Canalway Trail'),
 ('brighton','Brighton Elmwood district','Brighton',2700,-3024,'Elmwood Avenue'),
 ('henrietta','Henrietta trail district','Henrietta',-3381,-10998,'Lehigh Valley Trail - North Branch'),
 ('penfield','Penfield trail district','Penfield',12352,650,'Veterans Memorial Nature Trail'),
 ('fairport','Fairport canal village','Perinton',12346,-6049,'Erie Canalway Trail'),
 ('pittsford','Pittsford canal village','Pittsford',6238,-6743,'Erie Canalway Trail'),
 ('east-rochester','East Rochester village','East Rochester',8794,-4974,'Daryl Pierson Pathway'),
 ('webster','Webster trail district','Webster',13743,6801,'Webster Hojack Trail'),
]
# One extra district is represented with non-postcard types instead of adding a
# 26th postcard, preserving the agreed 25 target.
extras=[('chili','Chili greenway district','Chili',-9449,-8203,'Genesee Valley Greenway')]
sites+=extras
NONMOTOR={'pedestrian','footway','path','cycleway','sidewalk'}
MOTOR={'primary','secondary','tertiary','residential','unclassified','living_street'}
cat=[
 ('postcard',25,'Rochester postcards'),
 ('photo',20,'Old-film photo memories'),
 ('recipe',15,'Fictional plate recipes'),
 ('transit',12,'Heritage souvenirs'),
 ('joke',10,'ROC inside-joke tokens'),
 ('arcade',8,'Original arcade cartridges'),
 ('cosmetic',12,'Style & vehicle collectibles'),
 ('gear',8,'Recovery gear vouchers'),
]
labels={
 'recipe':['Midnight masterpiece','The 585 special','Extra napkins','Snow day special','Hot sauce weather report','The two-fork problem','The honorary onion','Canal-side combo','The entirely fictional secret sauce','Rush-hour dinner','Double mac, no regrets','Lilac-season lunch','The after-work pile','The picnic plate','The late-night encore'],
 'transit':['Paper transfer','Route diagram','Miniature bus','Tin streetcar','Heritage ticket','Fictional trolley token','Conductor badge','Pocket timetable','Miniature canal boat','Bus stop patch','Depot museum card','Streetcar souvenir'],
 'joke':['Pigeon council','Wrong Wegmans','Another orange barrel','Winter parking plan','Four seasons before lunch','A very serious snow brush','Lake-effect fashion','Official Rochester shortcut','Garbage plate geometry','The pothole report'],
 'arcade':['Canal Cart','Lilac Loop','Snow Day Shuffle','585 High Score','Pigeon Parade','Market Dash','Bridge Runner','Lake Breeze'],
 'cosmetic':['Forest paint swatch','Maroon paint swatch','Cream paint swatch','Slate paint swatch','Blue paint swatch','Retro diner patch','Canal pin','Flower City patch','Roc rally decal design','Riverway postcard frame','Bay sunset badge','Market apron design'],
 'gear':['First aid voucher','Body padding voucher','Roadside repair voucher','Fuel service voucher','First aid voucher II','Body padding voucher II','Roadside repair voucher II','Fuel service voucher II'],
}
effect=['health','armor','repair','fuel']*2
palette=['forest','maroon','cream','slate','blue']
bins=[[] for _ in sites]
# Interleave sets, distribute over all 26 districts; unique IDs independent of
# site coordinates. Reserve a public anchor per item and keep marker spacing.
for kind,count,_ in cat:
 for i in range(count):
  row=(kind,i)
  if kind=='postcard':loc=i
  else:
   idx=sorted(range(len(sites)),key=lambda ix:(len(bins[ix]),(ix*11+len(kind)*7+i*5)%len(sites)))[0]
   loc=idx
  bins[loc].append(row)
out=[]
used=[]
for site,rows in zip(sites,bins):
 key,name,district,x,y,street=site
 cand=[]
 for r in road:
  t=r['tags'];typ=t.get('highway')
  if r.get('name')!=street or typ not in NONMOTOR|MOTOR or t.get('access') in ('private','no') or t.get('foot')=='no' or t.get('bridge') or t.get('tunnel') or t.get('layer','0')!='0':continue
  for a,b in zip(r['points'],r['points'][1:]):
   dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
   if length<1:continue
   # sample every 10m, clipped around target
   n=max(1,round(length/10))
   for i in range(n):
    f=(i+.5)/n;xx=a[0]+dx*f;yy=a[1]+dy*f;d=math.hypot(x-xx,y-yy)
    if d>450:continue
    if typ in NONMOTOR:spots=[(xx,yy)]
    else:spots=[(xx-dy/length*6.5,yy+dx/length*6.5),(xx+dy/length*6.5,yy-dx/length*6.5)]
    for px,py in spots:
     if f'{S}:{math.floor(px/S)}:{math.floor(py/S)}' not in chunks:continue
     cand.append((d,round(px,3),round(py,3),'path' if typ in NONMOTOR else 'sidewalk'))
 cand.sort()
 for kind,i in rows:
  c=next((q for q in cand if all(math.hypot(q[1]-u,q[2]-v)>17 for u,v in used)),None)
  if c is None:raise Exception(f'No marker for {site} {kind} {i}')
  d,px,py,access=c;used.append((px,py))
  if kind=='postcard':label=name+' postcard'
  elif kind=='photo':label=name+' film frame'
  else:label=labels[kind][i]
  entry=dict(id=f'explorer-{kind}-{i+1:02d}',set=kind,label=label,district=district,area=name,street=street,x=px,y=py,access=access)
  if kind=='gear':entry['effect']=effect[i]
  if kind=='cosmetic' and i<5:entry['paint']=palette[i]
  out.append(entry)
# Order IDs for exact stable output
out.sort(key=lambda q:(next(i for i,v in enumerate(cat) if v[0]==q['set']),q['id']))
with args.output.open('w',encoding='utf-8') as f:
 f.write(f'// Fictional discovery marker anchors derived from the playable game road dataset (map {args.map_id}).\n// No claim of real objects at these positions. Runtime requires loaded, collision-free public walking surfaces; see collectibles3d.js.\n')
 f.write('export const EXPLORER_ITEMS = Object.freeze([\n'+',\n'.join('  '+json.dumps(item,ensure_ascii=False,separators=(',',':')) for item in out)+'\n].map(Object.freeze));\n')
print(len(out),'markers,',len(used),'distinct positions')
print([(s[1],len(b)) for s,b in zip(sites,bins)])
