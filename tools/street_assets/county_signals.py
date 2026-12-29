"""Convert publicly accessible Monroe County visual signal-pole inventory to ROC world metres.
Only public-facing physical appearance/location fields are retained. No cabinet or infrastructure
control details. Run from repository root, optionally supplying cached raw JSON for reproducibility.
"""
import argparse
import json
from pathlib import Path
import urllib.request
import urllib.parse
from collections import defaultdict
import math
from pyproj import Transformer

BASE = "https://maps.monroecounty.gov/server/rest/services/Hosted/DOT_Traffic_Signal_Assets_2026_view/FeatureServer"
def query(layer, fields):
    def get(**p):
        with urllib.request.urlopen(f"{BASE}/{layer}/query?"+urllib.parse.urlencode(dict(f="json", **p)), timeout=60) as r:
            d=json.load(r)
        if "error" in d: raise RuntimeError(d["error"])
        return d
    ids=get(where="1=1",returnIdsOnly="true")["objectIds"]
    rows=[]
    for start in range(0,len(ids),300):
        rows += get(objectIds=",".join(map(str,ids[start:start+300])),outFields=fields,outSR=4326,returnGeometry="true")["features"]
    if len(rows)!=len(ids): raise ValueError("Incomplete inventory")
    return rows

def convert(poles, signals):
    tr=Transformer.from_crs(4326,32618,always_xy=True); ox,oy=tr.transform(-77.596,43.153)
    def point(r):
        g=r.get("geometry") or {}; lon,lat=g.get("x"),g.get("y")
        if not isinstance(lon,(float,int)) or not isinstance(lat,(float,int)) or not (-78<lon<-77 and 42.7<lat<43.4): return None
        x,y=tr.transform(lon,lat); return [round(x-ox,2),round(y-oy,2)]
    byid=defaultdict(list)
    for r in poles:
        a=r["attributes"]; p=point(r); typ={"MAST ARM":"mast","SPAN WIRE":"wire"}.get(a.get("poletype"))
        if p is None or not typ or not a.get("signal_id"): continue
        direction=sorted(set((a.get("directionserved") or "").split(",")) & {"NB","EB","SB","WB"})
        rec=dict(id="mcdot-pole-"+str(a["objectid"]),x=p[0],y=p[1],type=typ,dirs=direction,heads=a.get("numberofheads"),pedestrians=a.get("numpedsignalheads"),backplate=a.get("backplates")=="YES")
        if a.get("sizeofheads") in (8,12): rec["headInches"]=a["sizeofheads"]
        byid[a["signal_id"]].append(rec)
    # Use the separately mapped signal centre only when it actually agrees with its poles.
    rows=[]
    for r in signals:
        a=r["attributes"]; p=point(r); group=byid.get(a.get("signal_id"),[])
        if p is None or not group or "REMOV" in str(a.get("status")).upper(): continue
        local=[q for q in group if math.hypot(q["x"]-p[0],q["y"]-p[1])<=65]
        if not local: continue
        rows.append(dict(id="mcdot-signal-"+str(a["objectid"]),name=a.get("location") or "",x=p[0],y=p[1],poles=sorted(local,key=lambda p:p["id"])))
    return sorted(rows,key=lambda q:q["id"])
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--poles",type=Path);ap.add_argument("--signals",type=Path);ap.add_argument("--out",type=Path,default=Path("county_signals.mjs"));a=ap.parse_args()
    poles=json.loads(a.poles.read_text()) if a.poles else query(1,"objectid,signal_id,poletype,numberofheads,directionserved,backplates,numpedsignalheads,sizeofheads")
    signals=json.loads(a.signals.read_text()) if a.signals else query(4,"objectid,signal_id,location,status")
    rows=convert(poles,signals)
    if not rows: raise ValueError("No usable poles")
    a.out.write_text("// Monroe County DOT public Signal Poles/Traffic Signals layers; locations and visible mounting types.\n// Refresh via tools/street_assets/county_signals.py; original models, derived factual placements.\nexport const COUNTY_SIGNALS = "+json.dumps(rows,separators=(",",":"),ensure_ascii=True)+";\n")
    print(len(rows),"junction records",sum(len(r["poles"]) for r in rows),"pole entries")
if __name__=="__main__":main()
