"""Bounded Crescent/Orchard public-road photographic metadata survey.
Only public source IDs, dates, road-relative coordinates and object metadata are emitted.
No image pixels, signed thumbnails, account information or credentials.
"""
import json, os, math, datetime
from urllib.parse import urlsplit,parse_qs
from urllib.error import HTTPError
from tools.asset_sources import request_json
from tools.street_assets.mapillary_survey import collect
from pyproj import Transformer
T=Transformer.from_crs(4326,32618,always_xy=True)
OX,OY=T.transform(-77.596,43.153)
BOX=[-77.4791,43.1000,-77.4728,43.1026]
CRES=[[9461.232,-5928.915],[9459.847,-5938.567],[9459.442,-5941.234],[9455.929,-5964.45],[9452.465,-5979.687],[9450.302,-5986.737],[9447.582,-5993.326],[9444.224,-5999.451],[9440.476,-6005.009],[9435.996,-6010.546],[9429.809,-6015.92],[9422.572,-6021.042],[9414.133,-6025.461],[9393.923,-6034.089],[9385.353,-6040.171],[9381.482,-6044.392],[9378.502,-6048.75],[9376.17,-6053.238],[9374.483,-6057.968],[9372.81,-6067.7],[9371.439,-6094.781],[9372.663,-6105.71],[9374.225,-6110.759],[9377.306,-6116.741],[9381.142,-6121.967],[9384.937,-6125.859],[9389.64,-6129.333],[9394.209,-6131.802],[9399.121,-6133.726],[9404.622,-6135],[9409.655,-6135.593],[9414.951,-6135.528],[9508.283,-6119.391],[9567.759,-6107.81],[9761.183,-6069.95],[9771.288,-6067.025],[9779.86,-6063.61],[9787.644,-6059.282],[9795.545,-6053.736],[9806.889,-6041.955],[9810.161,-6035.938],[9812.904,-6028.571],[9814.484,-6021.949],[9816.097,-6011.437],[9816.976,-5995.457],[9816.115,-5942.655],[9815.845,-5939.113],[9816.07,-5929.86]]
ORCH=[[9574.143,-5932.842],[9573.73,-5942.667],[9573.64,-5945.154],[9567.759,-6107.81]]
def along(x,y,pts):
    best=(float('inf'),0);start=0
    for a,b in zip(pts,pts[1:]):
        vx,vy=b[0]-a[0],b[1]-a[1];ln=math.hypot(vx,vy)
        t=max(0,min(1,((x-a[0])*vx+(y-a[1])*vy)/(ln*ln)))
        ds=math.hypot(x-a[0]-vx*t,y-a[1]-vy*t)
        if ds<best[0]:best=(ds,start+t*ln)
        start+=ln
    return best
def classify(x,y):
    d,s=along(x,y,CRES);o,t=along(x,y,ORCH)
    return ('crescent',round(d,1),round(s,1)) if d<=o else ('orchard',round(o,1),round(t,1))
def main():
    token=os.environ.get('MAPILLARY_ACCESS_TOKEN','').strip()
    if not token:raise SystemExit('Mapillary token unavailable')
    images={}; pages=0
    for west,east in zip([-77.4791,-77.477,-77.475,-77.4735],[-77.477,-77.475,-77.4735,-77.4728]):
        q={'bbox':','.join(map(str,[west,BOX[1],east,BOX[3]])),'fields':'id,geometry,computed_geometry,captured_at,compass_angle,computed_compass_angle,is_pano,sequence','limit':1000}
        for _ in range(8):
            page=request_json('https://graph.mapillary.com/images',q,token=token);pages+=1
            for im in page.get('data',[]):
                xy=(im.get('computed_geometry') or im.get('geometry') or {}).get('coordinates',[])
                if len(xy)<2 or not str(im.get('id','')).isdecimal():continue
                x,y=T.transform(*xy[:2]);x-=OX;y-=OY
                r,d,s=classify(x,y)
                if d>18:continue
                at=datetime.datetime.fromtimestamp(im['captured_at']/1000,datetime.timezone.utc).date().isoformat()
                images[str(im['id'])]={'id':str(im['id']),'road':r,'offset':d,'along':s,'date':at,'yaw':im.get('computed_compass_angle',im.get('compass_angle')),'pano':bool(im.get('is_pano')),'sequence':str(im.get('sequence',''))}
            nxt=(page.get('paging') or {}).get('next')
            if not nxt:break
            u=urlsplit(nxt);cur=parse_qs(u.query).get('after')
            if u.scheme!='https' or u.hostname!='graph.mapillary.com' or u.path!='/images' or not cur or q.get('after')==cur[0]:raise RuntimeError('Unexpected pagination')
            q['after']=cur[0]
        else:raise RuntimeError('Image page budget reached')
    stats={}
    for im in images.values():
        k=(im['road'],int(im['along']//25))
        stats.setdefault(k,[]).append(im)
    print('IMAGE_COVERAGE',json.dumps({'photos':len(images),'pages':pages,'bins':[[*k,len(v),sorted(set(a['date'] for a in v))] for k,v in sorted(stats.items())]}),flush=True)
    for k,v in sorted(stats.items()):
        # Prefer newest pano; otherwise retain up to two opposite image orientations.
        picks=sorted(v,key=lambda a:(a['date'],a['pano'],-a['offset']),reverse=True)
        sample=picks[:1]
        if not picks[0]['pano'] and picks[0]['yaw'] is not None:
            opposite=next((a for a in picks[1:] if a['yaw'] is not None and abs((a['yaw']-picks[0]['yaw']+180)%360-180)>100),None)
            if opposite:sample.append(opposite)
        print('PHOTO_REF',json.dumps(sample),flush=True)
    features=collect(token,BOX,max_pages=35)
    rows=[]
    for f in features['items']:
        r,d,s=classify(f['x'],f['y'])
        if d<=20:
            rows.append({k:f[k] for k in ('id','k','x','y','aligned_direction')})
    print('PUBLIC_POINT_FEATURES',json.dumps(rows,separators=(',',':')),flush=True)
if __name__=='__main__':
    try:main()
    except HTTPError as e:raise SystemExit('Mapillary HTTP '+str(e.code)+'; response suppressed') from None
    except (OSError,ValueError) as e:raise SystemExit('Survey data unavailable; response suppressed') from None
