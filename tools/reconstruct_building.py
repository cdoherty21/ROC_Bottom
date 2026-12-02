"""Build a textured photogrammetry model of one downtown building using Meshroom.

Requires original or licensed, overlapping photographs and the official Meshroom distribution.
No external imagery is acquired by this tool. The model is unaligned until it is reviewed.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time

APP=Path(__file__).resolve().parents[1]
PHOTO_EXTS={".jpg",".jpeg",".png",".tif",".tiff"}
ID=re.compile(r"^osm-(?:way|relation)-\d+(?:-part-\d+)?$")

def executable():
    override=os.environ.get("ROC_MESHROOM")
    for candidate in (override, shutil.which("meshroom_batch"), shutil.which("meshroom_batch.exe"),
                      shutil.which("meshroom_photogrammetry"), shutil.which("meshroom_photogrammetry.exe")):
        if candidate and Path(candidate).is_file():
            return str(Path(candidate).resolve())
    raise ValueError("Install Meshroom and set ROC_MESHROOM to its meshroom_batch executable.")

def fingerprint(paths):
    sha=hashlib.sha256()
    for p in sorted(paths):
        sha.update(p.name.encode("utf-8"))
        with p.open("rb") as f:
            for block in iter(lambda:f.read(1024*1024),b""):
                sha.update(block)
    return sha.hexdigest()

def atomic_json(path, data):
    tmp=path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,indent=2),encoding="utf-8")
    os.replace(tmp,path)

def reconstruct(building_id, photos, source):
    if not ID.fullmatch(building_id):
        raise ValueError("Use a downtown building's stable OSM ID from the facade review.")
    photos=photos.resolve()
    if not photos.is_dir():
        raise ValueError("Photo folder does not exist.")
    inputs=[p for p in photos.iterdir() if p.is_file() and p.suffix.lower() in PHOTO_EXTS]
    if len(inputs)<10:
        raise ValueError("Provide at least 10 overlapping photographs of the building.")
    if not source.strip():
        raise ValueError("Record the origin and photo rights.")
    program=executable()
    root=Path(os.environ.get("ROC_WORLD_ROOT",APP/"data"/"world"))/"photogrammetry"/building_id
    root.mkdir(parents=True,exist_ok=True)
    version=fingerprint(inputs)
    output=root/version
    output.mkdir(exist_ok=True)
    published=output/"model"
    published.mkdir(exist_ok=True)
    manifest=output/"manifest.json"
    previous=json.loads(manifest.read_text(encoding="utf-8")) if manifest.is_file() else {}
    if previous.get("state")=="complete" and any(published.rglob("*.obj")):
        return previous
    # Copy only image inputs, avoiding unrelated files and preserving the originals.
    input_dir=output/"images"
    input_dir.mkdir(exist_ok=True)
    for p in inputs:
        dest=input_dir/p.name
        if not dest.exists():
            tmp=dest.with_suffix(dest.suffix+".tmp")
            shutil.copyfile(p,tmp)
            os.replace(tmp,dest)
    record={"building_id":building_id,"input_sha256":version,"source":source,
            "photo_count":len(inputs),"state":"running","alignment":"unreviewed",
            "license_status":"user-supplied source; review before distribution"}
    atomic_json(manifest,record)
    cmd=[program,"--input",str(input_dir),"--output",str(published),"--cache",str(output/"cache")]
    log=output/"meshroom.log"
    try:
        with log.open("ab") as stream:
            result=subprocess.run(cmd,stdout=stream,stderr=subprocess.STDOUT,check=False)
        meshes=[str(p.relative_to(output)) for p in published.rglob("*.obj")]
        if result.returncode or not meshes:
            raise RuntimeError("Meshroom did not generate a textured OBJ. See meshroom.log.")
        record.update(state="complete",meshes=meshes,finished_at=time.time())
    except BaseException:
        record["state"]="interrupted"
        atomic_json(manifest,record)
        raise
    atomic_json(manifest,record)
    return record

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("building_id")
    parser.add_argument("photos",type=Path)
    parser.add_argument("--source",required=True)
    args=parser.parse_args()
    try:
        result=reconstruct(args.building_id,args.photos,args.source)
    except (ValueError,RuntimeError,OSError) as exc:
        parser.exit(1,str(exc)+"\n")
    print(json.dumps(result,indent=2))

if __name__=="__main__":
    main()
