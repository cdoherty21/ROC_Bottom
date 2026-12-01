"""Separate NYS footprint reference layer, never silently fused with OSM."""
import json
import math
import os
import time
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import roc_engine as e

SOURCE = "https://nysgeohub.ny.gov/arcgis/rest/services/Basemap/NYS_Building_Footprints/FeatureServer/1"
def path(region):
    e.region_info(region)
    return e.DATA / ("nys-"+region+".json")

def load(region):
    p=path(region)
    if not p.exists():
        return None
    if p.stat().st_size > e.MAX_BYTES:
        raise ValueError("NYS cache exceeds pilot limit")
    return json.loads(p.read_text(encoding="utf-8"))

def convert(payload, region):
    if payload.get("error") or payload.get("exceededTransferLimit") or payload.get("properties",{}).get("exceededTransferLimit"):
        raise ValueError("NYS response incomplete or returned an error; no cache replaced")
    label,bbox=e.region_info(region)
    features=[]
    skipped=0
    for f in payload.get("features",[]):
        g=f.get("geometry") or {}
        props=f.get("properties") or {}
        polys=[g.get("coordinates",[])] if g.get("type")=="Polygon" else g.get("coordinates",[]) if g.get("type")=="MultiPolygon" else []
        for i,poly in enumerate(polys):
            if not poly or len(poly[0])<4:
                skipped+=1
                continue
            rings=[]
            for ring in poly:
                if len(ring)<4 or ring[0][:2]!=ring[-1][:2] or any(len(p)<2 or not all(isinstance(v,(int,float)) and math.isfinite(v) for v in p[:2]) for p in ring):
                    rings=[]
                    break
                rings.append([e.project(p[1],p[0]) for p in ring])
            if not rings:
                skipped+=1
                continue
            features.append({"id":"nys-"+str(props.get("OBJECTID",f.get("id","unknown")))+"-"+str(i),"rings":rings,
                             "source":props.get("NYSGeo_Source"),"source_date":props.get("SourceDate"),"source_detail":props.get("Source")})
    if not features:
        raise ValueError("No usable NYS footprints returned")
    return {"region":region,"region_label":label,"source_url":SOURCE,"fetched_at":datetime.now(timezone.utc).isoformat(),
            "rights_status":"Reference only; verify source-specific redistribution rights before export",
            "features":features,"skipped":skipped}

def download(region, force=False):
    old=load(region)
    if old and not force:
        return old
    e.DATA.mkdir(exist_ok=True)
    stamp=e.DATA/"nys_request.stamp"
    if stamp.exists() and time.time()-stamp.stat().st_mtime<900:
        raise ValueError("NYS cooldown: wait 15 minutes between requests")
    stamp.touch()
    _,(s,w,n,east)=e.region_info(region)
    params={"where":"CountyName = 'Monroe'","geometry":f"{w},{s},{east},{n}","geometryType":"esriGeometryEnvelope",
            "inSR":4326,"outSR":4326,"spatialRel":"esriSpatialRelIntersects","outFields":"OBJECTID,NYSGeo_Source,SourceDate,Source",
            "returnGeometry":"true","returnZ":"false","resultRecordCount":2000,"f":"geojson"}
    req=Request(SOURCE+"/query?"+urlencode(params),headers={"User-Agent":"ROCBottom/0.2 bounded local reference pilot"})
    with urlopen(req,timeout=65) as res:
        raw=res.read(e.MAX_BYTES+1)
    if len(raw)>e.MAX_BYTES:
        raise ValueError("NYS response exceeds pilot limit")
    data=convert(json.loads(raw),region)
    out=json.dumps(data,separators=(",",":"),allow_nan=False).encode()
    used=sum(p.stat().st_size for p in e.DATA.rglob("*") if p.is_file())
    if len(out)>e.MAX_BYTES or used+len(out)>e.CACHE_LIMIT:
        raise ValueError("Local pilot storage cap exceeded")
    p=path(region); tmp=p.with_suffix(".tmp")
    tmp.write_bytes(out)
    os.replace(tmp,p)
    return data

