"""Register a reviewed photogrammetry scan against known map coordinates.

Anchor coordinates are in Blender's imported OBJ coordinate system and ROC local
metres (east, north, elevation relative to the world elevation datum).
"""
import json
import math
from pathlib import Path
import re

import downloader
import world_store as store

ID = re.compile(r"^osm-(?:way|relation)-\d+(?:-part-\d+)?$")

def root():
    return store.ROOT / "photogrammetry"

def index():
    p=root()/"aligned.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.is_file() else {}

def solve(anchors):
    import numpy as np
    src=np.array([p["scan"] for p in anchors],dtype=float)
    dst=np.array([p["world"] for p in anchors],dtype=float)
    if src.shape!=dst.shape or src.ndim!=2 or src.shape[0]<3 or src.shape[1]!=3 or not np.isfinite(src).all() or not np.isfinite(dst).all():
        raise ValueError("Use at least three finite, matching 3D control points.")
    a=src-src.mean(axis=0); b=dst-dst.mean(axis=0)
    if np.linalg.matrix_rank(a)<2 or np.linalg.matrix_rank(b)<2:
        raise ValueError("Control points cannot be collinear.")
    u,s,v=np.linalg.svd(a.T@b)
    fix=np.eye(3);fix[-1,-1]=np.sign(np.linalg.det(u@v))
    # For row vectors b ~ a @ rotation; the homogeneous matrix uses columns.
    rotation=u@fix@v
    scale=float((s*np.diag(fix)).sum()/(a*a).sum())
    translation=dst.mean(axis=0)-scale*src.mean(axis=0)@rotation
    matrix=np.eye(4);matrix[:3,:3]=(scale*rotation).T;matrix[:3,3]=translation
    error=float(np.sqrt(np.mean(np.sum((scale*src@rotation+translation-dst)**2,axis=1))))
    if not math.isfinite(error) or error>1 or scale<=0:
        raise ValueError("Control-point fit exceeds 1 m. Review the points.")
    return matrix.tolist(),error

def register(fid,obj,anchors,source):
    if not ID.fullmatch(fid):
        raise ValueError("Invalid stable building ID.")
    snapshot=store.active()
    if not snapshot:
        raise ValueError("Build a world snapshot first.")
    project=(root()/fid).resolve()
    obj=Path(obj).resolve()
    if project not in obj.parents or obj.suffix.lower()!=".obj" or not obj.is_file():
        raise ValueError("Select an OBJ in this building's local photogrammetry folder.")
    if not source.strip():
        raise ValueError("Record the source and photo rights.")
    catalog=store.ROOT/"building-assets"/"downtown"/"catalog.json"
    data=json.loads(catalog.read_text(encoding="utf-8"))
    if data.get("snapshot")!=snapshot or fid not in data["buildings"]:
        raise ValueError("Build downtown assets for this snapshot first.")
    matrix,error=solve(anchors)
    record={"id":fid,"snapshot":snapshot,"mesh":str(obj),"matrix":matrix,"control_points":anchors,
            "alignment_error_m":round(error,4),"source":source,"status":"user-reviewed alignment; not survey validated"}
    records=index();records[fid]=record
    root().mkdir(parents=True,exist_ok=True)
    downloader.atomic_write(root()/"aligned.json",json.dumps(records,indent=1).encode())
    return record
