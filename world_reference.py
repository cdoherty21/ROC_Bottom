"""Bulk statewide footprint reference archive, kept separate pending rights review."""
import json
import os
import zipfile
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlencode
import world_store as store
from world_acquire import hash_file, request

OVERVIEW='https://nysgeohub.ny.gov/arcgis/rest/services/Basemap/NYS_Building_Footprints/FeatureServer/0/query'
EXPECTED='https://gisdata.ny.gov/GISData/State/Building_Footprints/Monroe_Building_Footprints.zip'

def status():
    p=store.ROOT/'reference'/'nys-footprints.json'
    return json.loads(p.read_text()) if p.exists() else None

def acquire(progress=lambda *a:None):
    with store.exclusive_build():
        return _acquire(progress)

def _acquire(progress):
    dest=store.ROOT/'reference';dest.mkdir(parents=True,exist_ok=True)
    query=urlencode({'where':"NAME = 'Monroe'",'outFields':'*','returnGeometry':'false','f':'json'})
    with urlopen(request(OVERVIEW+'?'+query),timeout=30) as res:
        items=json.loads(res.read(128*1024))['features']
    info=items[0]['attributes'];url=info['DirectDownload']
    if url!=EXPECTED: raise ValueError('NYS changed download endpoint; source review required')
    with urlopen(Request(url,method='HEAD'),timeout=60) as res:
        size=int(res.headers['Content-Length']);etag=res.headers.get('ETag');modified=res.headers.get('Last-Modified')
    old=status();final=dest/'Monroe_Building_Footprints.zip'
    if old and old.get('etag')==etag and final.exists() and hash_file(final)==old.get('sha256'): return old
    part=dest/'Monroe_Building_Footprints.zip.part'; stamp=dest/'nys-part.json'
    if not stamp.exists() or json.loads(stamp.read_text()).get('etag')!=etag or not etag:
        part.unlink(missing_ok=True)
    stamp.write_bytes(store.encode({'etag':etag})); offset=part.stat().st_size if part.exists() else 0
    if offset>size: part.unlink();offset=0
    store.ensure_space(size-offset)
    if offset<size:
        headers={'Range':f'bytes={offset}-','If-Range':etag} if offset else {}
        with urlopen(request(url,**headers),timeout=90) as res:
            if offset and (res.status!=206 or not res.headers.get('Content-Range','').startswith(f'bytes {offset}-')): raise ValueError('NYS refused resume range; partial retained')
            with part.open('ab' if offset else 'wb') as out:
                for block in iter(lambda:res.read(1024*1024),b''):
                    if offset+len(block)>size: raise ValueError('NYS response exceeded expected length')
                    out.write(block);offset+=len(block);progress('NYS reference download',offset,size)
    if part.stat().st_size!=size:raise ValueError('Incomplete NYS reference download')
    with zipfile.ZipFile(part) as archive:
        if archive.testzip() is not None: raise ValueError('NYS ZIP integrity failure')
        contents=archive.namelist()
    record={'url':url,'source_date':info.get('LastUpdate'),'capture_range':info.get('Footprints_Date_Range'),'source':info.get('Source'),'etag':etag,'last_modified':modified,'sha256':hash_file(part),'size':size,'acquired_at':store.now(),'rights_status':'Reference archive only; source-specific use and redistribution rights require review','files':contents}
    os.replace(part,final); tmp=dest/'nys-footprints.tmp';tmp.write_bytes(store.encode(record));os.replace(tmp,dest/'nys-footprints.json');stamp.unlink(missing_ok=True)
    return record
