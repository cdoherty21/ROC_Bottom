"""Map outline and LiDAR tiers of a building: python3 tools/photoreal/outline.py <osm id>... | near <x> <y> <radius>"""
import json,gzip,glob,math,os,sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
rd=lambda f:json.load(gzip.open(f)); B={}; H={}
for f in glob.glob('.cloud/map/chunks/*.json.gz'):
    for x in rd(f)['features']:
        if x['kind']=='building': B[x['id']]=x
for f in glob.glob('.cloud/map/detail/*.json.gz'):
    d=rd(f); H.update(d.get('heights') or {})
b=rd('.cloud/map/massing.json.gz')['buildings']
def show(k):
    p=B[k]['points']; print('\n##',k,B[k].get('name'),{q:v for q,v in (B[k].get('tags') or {}).items() if q in('addr:housenumber','addr:street','building:levels','start_date')},'height',H.get(k))
    for a,c in zip(p,p[1:]): print('  ',a,round(math.dist(a,c),1),round(math.degrees(math.atan2(c[1]-a[1],c[0]-a[0]))))
    m=b.get(k)
    if m:
        print('  base',m['base'])
        for t in m['tiers']: print('  ',t['top'],t['height'],t['area'],json.dumps(t['polygons'])[:330])
if sys.argv[1]=='near':
    x0,y0,r=map(float,sys.argv[2:5])
    for k,x in B.items():
        p=x['points']; c=(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
        if math.dist(c,(x0,y0))<r: print(k,x.get('name'),round(c[0]),round(c[1]),'n',len(p),'h',H.get(k,[0])[0],{q:v for q,v in (x.get('tags') or {}).items() if q in('addr:housenumber','addr:street')})
else: [show(k) for k in sys.argv[1:]]
