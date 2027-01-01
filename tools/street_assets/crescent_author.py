"""Generate a small exact source-differential neighborhood correction, review before publish.
Does not edit map inputs, import photography, or treat missing map detections as absence.
Run against the pinned published map with Shapely. Outputs geometry and checked metadata only.
"""
import argparse,base64,gzip,json,math
from pathlib import Path
from shapely.geometry import LineString,Point,Polygon,shape
from shapely.ops import unary_union
from world_streets import generate,polygons
ROOT=Path(__file__).resolve().parents[2]
WAYS={'osm-way-20134335':'Crescent Road','osm-way-20112516':'Orchard Lane'}
# Distinct isolated CHM peaks corroborated by leaf-off 2023 NYS ortho crown and shadows.
# These are approximate crown centers, not surveyed trunk locations or exact species.
REVIEWED=[
 [9375.5,-6025.5,12,3.4],[9398.5,-6116.5,25,6.5],[9423.5,-6125.5,25,6.5],
 [9438.5,-5988.5,17,4.8],[9465.5,-5982.5,23,6.4],[9489.5,-6111.5,24,6.5],
 [9609.5,-6120.5,24,6.5],[9662.5,-6108.5,15,4.2],[9741.5,-6085.5,23,6.4],
 [9764.5,-6051.5,25,6.5],[9811.5,-6044.5,22,6.2]]
def read(p):return json.load(gzip.open(p,'rt'))
def digest(rows):
    h=2166136261
    for a in rows:
        for ring in a['rings']:
            for p in ring:
                for v in p:
                    q=math.floor(v*10000+.5)
                    h=((h^(q&0xffffffff))*16777619)&0xffffffff
            h=((h^0xffffffff)*16777619)&0xffffffff
        h=((h^0xfffffffe)*16777619)&0xffffffff
    return h
def sidegeom(rows):
    return unary_union([Polygon(a['rings'][0],a['rings'][1:]).buffer(0) for a in rows if a['kind']=='sidewalk'])
def output_geom(g):
    return [{'kind':'sidewalk','rings':[[[round(x,4),round(y,4)] for x,y in list(r.coords)[:-1]] for r in (p.exterior,*p.interiors)]} for p in polygons(g)]
def main():
    ap=argparse.ArgumentParser();ap.add_argument('map',type=Path);a=ap.parse_args()
    result={};wayrows={}
    crown=read(ROOT/'cloud/landcover/crowns-v2.json.gz')['tiles']
    all_peaks=[]
    for xx in range(35,40):
      for yy in range(-26,-22):
        raw=base64.b64decode(crown.get(f'{xx}:{yy}',''))
        all_peaks.extend((xx*256+raw[i]+.5,yy*256+raw[i+1]+.5) for i in range(0,len(raw),4))
    for x in range(36,39):
      for y in [-24,-25]:
        id=f'256:{x}:{y}';name=f'256_{x}_{y}.json.gz'
        c=read(a.map/'chunks'/name);d=read(a.map/'detail'/name)
        fs=c['features'];found={f['id']:f for f in fs if f['id'] in WAYS}
        for k,f in found.items():
            assert f['tags']['name']==WAYS[k] and f['tags'].get('highway')=='residential'
            assert f['tags'].get('sidewalk') in (None,'no','none'), 'Source changed; review before proceeding'
            wayrows[k]=f['points']
        orig=[s for s in c['streets'] if s['kind']=='sidewalk']
        if found:
            before=generate(id,fs)
            changed=[dict(f,tags={**f['tags'],'sidewalk':'no'}) if f['id'] in found else f for f in fs]
            after=generate(id,changed)
            # Only remove synthesized polygon area that disappears in this
            # exact authoring comparison, never an independently mapped path.
            delta=sidegeom(before).difference(sidegeom(after))
            actual=sidegeom(orig)
            removed=actual.intersection(delta)
            if removed.area>.1:
                corrected=output_geom(actual.difference(delta))
                restored=sidegeom(corrected)
                assert restored.difference(actual.buffer(.0002)).area<.001
                assert restored.intersection(delta.buffer(-.0002)).area<.001
                # preserve all mapped road and non-sidewalk geometry verbatim;
                # independently generated non-sidewalk areas cannot change.
                for k in {s['kind'] for s in before+after}-{'sidewalk'}:
                    A=unary_union([Polygon(s['rings'][0],s['rings'][1:]).buffer(0) for s in before if s['kind']==k])
                    B=unary_union([Polygon(s['rings'][0],s['rings'][1:]).buffer(0) for s in after if s['kind']==k])
                    assert A.symmetric_difference(B).area<.001,(id,k)
                result[id]={'walk':{'before':digest(orig),'after':digest(corrected),'rings':corrected,'removedM2':round(removed.area,2)}}
        # Validate exact published tree records + source binary and no road or
        # building overlap. Further unmapped candidates remain untouched.
        key=f'{x}:{y}';raw=base64.b64decode(crown.get(key,''))
        source={(x*256+raw[i]+.5,y*256+raw[i+1]+.5,raw[i+2],raw[i+3]/10) for i in range(0,len(raw),4)}
        for candidate in REVIEWED:
            X,Y,h,r=candidate
            if math.floor(X/256)!=x or math.floor(Y/256)!=y:continue
            assert tuple(candidate) in source,candidate
            assert min(math.hypot(a-X,b-Y) for a,b in all_peaks if (a,b)!=(X,Y))>=8.4,candidate
            p=Point(X,Y);local=Point(X-x*256,Y-y*256)
            for s in c['streets']:
                if s['kind'] in ('road','parking'):
                    assert not Polygon(s['rings'][0],s['rings'][1:]).buffer(.5).contains(local),candidate
            for f in fs:
                if f.get('kind') in ('building','water') and f.get('geometry'):
                    assert not shape(f['geometry']).buffer(.5).contains(p),candidate
            old=[t for t in d['trees'] if t[4]=='lidar' and math.hypot(t[0]-X,t[1]-Y)<=4.2]
            others=[t for t in d['trees'] if t[4]!='lidar' and math.hypot(t[0]-X,t[1]-Y)<4.2]
            assert not others and len(old)>=2,(candidate,old,others)
            # Heights/radii remain the multi-source estimates; no species claim.
            group={'remove':old,'add':[X,Y,h,r,0,[0,'CHM v2 crown estimate','','',None]]}
            result.setdefault(id,{}).setdefault('trees',[]).append(group)
    assert set(wayrows)==set(WAYS)
    print('TOTALS',json.dumps({'ways':{k:round(LineString(v).length,1) for k,v in wayrows.items()},'tiles':len(result),'walkM2':sum(v.get('walk',{}).get('removedM2',0) for v in result.values()),'treesBefore':sum(len(g['remove']) for v in result.values() for g in v.get('trees',[])),'treesAfter':sum(len(v.get('trees',[])) for v in result.values())}),flush=True)
    # one small row per tile for review. No private imagery or address is stored.
    for id,v in result.items():print('EVIDENCE_TILE',json.dumps([id,v],separators=(',',':')),flush=True)
if __name__=='__main__':main()
