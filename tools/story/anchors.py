"""Offline city playtest staging anchors. Never use actual private addresses.
Select existing road segments and mapped sidewalks; regions beyond this map
remain explicitly staged until their real road/terrain chunks exist.
"""
import gzip,json,math,sys
from pathlib import Path
from shapely.geometry import Point,Polygon
from shapely.ops import unary_union
MAP=Path(sys.argv[1]); OUT=Path(sys.argv[2])
SITES={
 'dispatch':('Franklin Street',-675,547,'East End dispatch','Fairport operations hub'),
 'estate':('East Avenue',35,262,'East Avenue staging','Pittsford estate'),
 'scrap':('Brown Street',-2255,735,'Westside work zone','Regional scrap yard'),
 'north':('North Street',-443,1157,'North Street depot','North Street equipment depot'),
 'diner':('West Main Street',-2118,125,'West Main staging','Greece diner delivery'),
 'estate2':('Scio Street',154,1484,'North-side staging','Irondequoit estate'),
 'yard':('University Avenue',910,294,'University Avenue staging','Webster vehicle yard'),
 'suburb':('Park Avenue',846,-395,'Park Avenue staging','Mendon / Pittsford'),
 'dinner':('Monroe Avenue',303,-837,'Monroe Avenue staging','Penfield restaurant'),
 'terminal':('State Street',-1861,985,'State Street staging','Freight terminal'),
 'winter':('Lake Avenue',-2237,1492,'Lake Avenue staging','Regional winter route'),
 'casino':('Cortland Street',-749,467,'Parcel 5 exterior staging','Fictional Genesee Crown'),
 'safe':('South Union Street',-113,167,'South Union staging','Fictional safe location'),
 'highway':('Andrews Street',-565,937,'Andrews Street staging','Regional expressway'),
 'finale':('Exchange Boulevard',-1254,57,'Genesee riverside staging','Lake Ontario finale'),
}
roads=json.load(gzip.open(MAP/'roads.json.gz'))['roads']
chunks={}
def surfaces(x,y):
 c=(math.floor(x/256), math.floor(y/256))
 if c not in chunks:
  f=MAP/'chunks'/f'256_{c[0]}_{c[1]}.json.gz'
  if not f.exists():chunks[c]=([],[]);return chunks[c]
  d=json.load(gzip.open(f));ox,oy=c[0]*256,c[1]*256
  def poly(s):
   rs=[[(a+ox,b+oy) for a,b in ring] for ring in s['rings']]
   return Polygon(rs[0],rs[1:]).buffer(0)
  walks=[poly(s) for s in d.get('streets',[]) if s['kind']=='sidewalk' and s.get('rings')]
  b=[]
  for f in d['features']:
   if f['kind']=='building' and len(f.get('points',[]))>=3:
    try:b.append(Polygon(f['points']).buffer(.9))
    except:pass
  chunks[c]=(walks,b)
 return chunks[c]
out={}
for key,(name,tx,ty,label,canon) in SITES.items():
 best=None
 for r in roads:
  if r['name']!=name or r['tags'].get('highway') not in ('primary','secondary','tertiary','residential','unclassified'):continue
  for a,b in zip(r['points'],r['points'][1:]):
   dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy)
   if l<12:continue
   ux,uy=dx/l,dy/l
   for f in (.3,.5,.7):
    x,y=a[0]+f*dx,a[1]+f*dy;d=math.hypot(x-tx,y-ty)
    if d>240:continue
    for side in (-1,1):
     for offset in range(3,18):
      wx,wy=x-side*uy*offset,y+side*ux*offset;p=Point(wx,wy)
      walks,blds=surfaces(wx,wy)
      if not any(g.contains(p) and g.boundary.distance(p)>.65 for g in walks) or any(g.contains(p) for g in blds):continue
      score=d+offset*.7-min(24,l)*.18
      if best is None or score<best[0]:best=(score,{'road':[round(x,2),round(y,2)],'walk':[round(wx,2),round(wy,2)],'heading':round(math.atan2(dy,dx),4),'street':name,'label':label,'canonical':canon,'provisional':True})
 if not best:raise SystemExit('No verified sidewalk for '+key)
 out[key]=best[1]
OUT.write_text('// Fictional campaign staging locations on mapped public roads; source: map-data 06c4098.\nexport const STORY_SITES = '+json.dumps(out,indent=2)+';\n')
print('Validated',len(out),'story staging anchors')
