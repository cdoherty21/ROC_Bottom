"""Collect triangulated object positions (never image camera coordinates).
Produces a separate attributed surveyed-object file for review, not automatic publication.
"""
import json, math, os, time, argparse
from pathlib import Path
from urllib.parse import urlencode, urlsplit, parse_qs
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from pyproj import Transformer

TYPES = {"object--street-light":"lamp","object--fire-hydrant":"hydrant","object--bench":"bench","object--trash-can":"bin","object--bike-rack":"bike_rack","object--mailbox":"post_box","object--support--utility-pole":"power_pole","object--junction-box":"utility_box","object--manhole":"manhole","object--catch-basin":"drain","object--parking-meter":"meter"}
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None

def kind(v, signals_only=False):
    if signals_only:
        return "vehicle_signal" if v in {"object--traffic-light--general-upright","object--traffic-light--general-horizontal"} else None
    return TYPES.get(v) or ("stop_sign" if v.startswith("regulatory--stop--") else None)
def collect(token, bbox, step=.003, max_pages=120, signals_only=False):
    op=build_opener(NoRedirect()); source="https://graph.mapillary.com/map_features"
    tr=Transformer.from_crs(4326,32618,always_xy=True); ox,oy=tr.transform(-77.596,43.153)
    rows={}; pages=0; w,s,e,n=bbox
    for ix in range(math.ceil((e-w)/step)):
        for iy in range(math.ceil((n-s)/step)):
            x,y=w+ix*step,s+iy*step
            q={"bbox":",".join(map(str,[round(x,6),round(y,6),round(min(e,x+step),6),round(min(n,y+step),6)])),"fields":"id,object_value,geometry,aligned_direction","limit":1000}
            while True:
                if pages>=max_pages: raise RuntimeError("Survey page budget reached; no partial results published.")
                req=Request(source+"?"+urlencode(q),headers={"Authorization":"OAuth "+token,"Accept":"application/json"})
                try:
                    with op.open(req,timeout=30) as r: page=json.load(r)
                except HTTPError as exc: raise RuntimeError(f"Mapillary HTTP {exc.code}; response withheld") from None
                except (OSError,ValueError):raise RuntimeError("Mapillary request failed; response withheld") from None
                pages+=1
                for f in page.get("data",[]):
                    v=f.get("object_value") or ""; k=kind(v,signals_only); geometry=f.get("geometry") or {}
                    if not k or geometry.get("type")!="Point": continue
                    coords=geometry.get("coordinates") or []
                    if len(coords)<2 or not all(type(c) in (int,float) and math.isfinite(c) for c in coords[:2]):continue
                    lon,lat=coords[:2]
                    if not(w<=lon<=e and s<=lat<=n):continue
                    px,py=tr.transform(lon,lat);uid=str(f.get("id",""))
                    if not uid.isdecimal():continue
                    rows[uid]={"id":"mapillary-"+uid,"k":k,"v":v,"x":round(px-ox,2),"y":round(py-oy,2),"lon":lon,"lat":lat,"aligned_direction":f.get("aligned_direction"),"src":"mapillary"}
                nxt=(page.get("paging") or {}).get("next")
                if not nxt:break
                u=urlsplit(nxt)
                if u.scheme!="https" or u.hostname!="graph.mapillary.com" or u.path!="/map_features":raise RuntimeError("Unexpected pagination URL")
                cursor=parse_qs(u.query).get("after")
                if not cursor or q.get("after")==cursor[0]:raise RuntimeError("Missing or repeated cursor")
                q["after"]=cursor[0]
                time.sleep(.2)
    return {"source":"Mapillary map features","attribution":"https://www.mapillary.com/","derived_metadata_license":"ODbL 1.0","bbox":bbox,"pages":pages,"items":sorted(rows.values(),key=lambda r:r["id"])}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("out",type=Path);ap.add_argument("--signals-only",action="store_true");ap.add_argument("--wire-sites",action="store_true");args=ap.parse_args()
    token=os.environ.get("MAPILLARY_ACCESS_TOKEN","").strip()
    if not token:raise SystemExit("Mapillary repository secret is unavailable")
    # Bounded downtown-first survey; do not imply full city coverage.
    if args.wire_sites:
        # Small, public street-scene reference areas around the five
        # already-supported span-wire junctions in the current game map.
        # This is a visual evidence survey only, never real traffic controls.
        sites=json.loads((Path(__file__).resolve().parents[2]/"county_signals.mjs").read_text().split("export const COUNTY_SIGNALS = ",1)[1].rstrip().rstrip(";"))
        names={"CHILI @ MAIN/WEST/YORK","CLINTON @ ELMWOOD","MAIN @ BROWN/GENESEE","EAST @ HIGHLAND DRIVE EXT","TURK HILL @ WHITNEY/WATSON"}
        t=Transformer.from_crs(4326,32618,always_xy=True);inv=Transformer.from_crs(32618,4326,always_xy=True);ox,oy=t.transform(-77.596,43.153)
        rows={};pages=0;boxes=[]
        for site in sites:
            if site["name"] not in names:continue
            lon,lat=inv.transform(site["x"]+ox,site["y"]+oy)
            box=[lon-.001,lat-.0008,lon+.001,lat+.0008]
            result=collect(token,box,max_pages=20,signals_only=True)
            pages+=result["pages"];boxes.append(box)
            rows.update({row["id"]:row for row in result["items"]})
        data={"source":"Mapillary map features","attribution":"https://www.mapillary.com/","derived_metadata_license":"ODbL 1.0","bboxes":boxes,"pages":pages,"items":sorted(rows.values(),key=lambda r:r["id"])}
    else:
        data=collect(token,[-77.621,43.146,-77.590,43.166],signals_only=args.signals_only)
    if not data["items"] and not (args.signals_only or args.wire_sites):raise SystemExit("No supported mapped fixtures returned")
    args.out.write_text(json.dumps(data,separators=(",",":")))
    print(f"Retrieved {len(data['items'])} positions in {data['pages']} requests.")
if __name__=="__main__":main()
