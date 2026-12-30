"""Audit exact map-wide medium fallback eligibility without changing geometry."""
from pathlib import Path
import argparse,json,gzip,re
from collections import Counter
from city_classify import classify,FAMILIES
def read(p):
    with gzip.open(p,'rt') as f:return json.load(f)
def run(mapdir,photos,root):
    protected=set()
    for cell in json.loads((photos/'index.json').read_text())['cells']:
        for rec in json.loads((photos/'cells'/f'{cell}.json').read_text()):
            protected.update([rec['id'],*rec.get('also',[])])
    text=(root/'reference_looks.js').read_text().split('export const BUILDINGS = {',1)[1].split('};',1)[0]
    authored=set(re.findall(r"'(osm-[^']+)'\s*:",text))
    shared=read(mapdir/'world.json.gz')['buildings']
    authored.update(k for k,v in shared.items() if v.get('look'))
    airport={v['id'] for v in json.loads((root/'shared_world/airport_roc.json').read_text())['buildings']}
    ids=set();c=Counter();families=Counter();height=Counter()
    for p in sorted((mapdir/'chunks').glob('*.json.gz')):
        for f in read(p)['features']:
            if f['kind']!='building' or f['id'] in ids:continue
            ident=f['id'];ids.add(ident);key=re.sub(r'-part-\d+$','',str(f.get('asset_key') or f.get('source_id') or ident).split('@')[0])
            if ident in protected or key in protected:c['existing_photo_or_record_model']+=1;continue
            if ident in airport or key in airport:c['existing_airport_model']+=1;continue
            if key in authored:c['existing_hand_matched_facade']+=1;continue
            c['automatic_medium_eligible']+=1
            if f.get('roof_photo_swatch'):c['new_naip_roof_hint']+=1
            if f.get('roof_swatch') or f.get('tags',{}).get('roof:colour'):c['prior_roof_color']+=1
            if f.get('tags',{}).get('building:material'):c['mapped_wall_material']+=1
            pts=f.get('points') or []
            if not pts:c['no_points']+=1;continue
            x=sum(p[0] for p in pts)/len(pts);y=sum(p[1] for p in pts)/len(pts)
            a=abs(sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(pts,pts[1:]+pts[:1]))*.5)
            h=f.get('survey_height_m',f.get('height_m'));profile=classify(tags=f.get('tags'),name=f.get('name'),height=h,area=a,x=x,y=y,zoning=f.get('zoning'))
            families[profile['family']]+=1;height[f.get('height_status') or 'not specified']+=1
    c['total']=len(ids);assert c['total']==sum(c[k] for k in ['existing_photo_or_record_model','existing_airport_model','existing_hand_matched_facade','automatic_medium_eligible'])
    assert sum(families.values())+c['no_points']==c['automatic_medium_eligible']
    return {'counts':dict(c),'classified_fallback_families':dict(families),'height_evidence':dict(height),'limits':'Estimated classification at published source-height/footprint; exact runtime family can vary by LiDAR tier, mapped paint and local block shape. Individually authored, airport and photo/record models remain authoritative.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--map',type=Path,required=True);p.add_argument('--photoreal',type=Path,required=True)
    a=p.parse_args();print(json.dumps(run(a.map,a.photoreal,Path(__file__).resolve().parents[1]),indent=2))
