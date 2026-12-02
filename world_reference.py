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

def archive_path():
    return store.ROOT/'reference'/'Monroe_Building_Footprints.zip'

def dataset_path(path=None):
    return '/vsizip/{'+str((path or archive_path()).resolve())+'}/Monroe_Building_Footprints.gdb'

def inspect_archive(path):
    import pyogrio
    info=pyogrio.read_info(dataset_path(path))
    return {'feature_count':int(info['features']),'crs':info['crs'],'geometry_type':info['geometry_type']}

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
    if old and old.get('etag')==etag and final.exists() and hash_file(final)==old.get('sha256'):
        if 'feature_count' not in old:
            old.update(inspect_archive(final));tmp=dest/'nys-footprints.tmp';tmp.write_bytes(store.encode(old));os.replace(tmp,dest/'nys-footprints.json')
        return old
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
    # GDAL validates the FileGDB structure after ZIP CRC checks.
    record.update(inspect_archive(part)); os.replace(part,final); tmp=dest/'nys-footprints.tmp';tmp.write_bytes(store.encode(record));os.replace(tmp,dest/'nys-footprints.json');stamp.unlink(missing_ok=True)
    return record


def query_chunk(cid):
    """Read a local NYS FileGDB spatial subset, without contacting its provider."""
    from pyogrio.raw import read
    from pyproj import Transformer
    from shapely import from_wkb,force_2d,transform
    from shapely.geometry import box
    import numpy as np
    size,x,y=map(int,cid.split(':'))
    if not 64<=size<=2048 or abs(x)>100000 or abs(y)>100000:raise ValueError('Invalid reference chunk')
    info=status()
    if not info or not archive_path().exists():return None
    source_crs=info.get('crs') or inspect_archive(archive_path())['crs']
    _,origin=store.projection()
    to_source=Transformer.from_crs(store.CRS,source_crs,always_xy=True)
    to_world=Transformer.from_crs(source_crs,store.CRS,always_xy=True)
    corners=[(x*size,y*size),((x+1)*size,y*size),(x*size,(y+1)*size),((x+1)*size,(y+1)*size)]
    converted=[to_source.transform(a+origin[0],b+origin[1]) for a,b in corners]
    a=min(p[0] for p in converted);b=min(p[1] for p in converted);c=max(p[0] for p in converted);d=max(p[1] for p in converted)
    meta,fids,geometries,fields=read(dataset_path(),bbox=(a,b,c,d),columns=['Source','SourceDate','NYSGeo_Source','SourceID'],return_fids=True)
    cell=box(x*size,y*size,(x+1)*size,(y+1)*size)
    def project(points):
        east,north=to_world.transform(points[:,0],points[:,1]);return np.round(np.column_stack((east-origin[0],north-origin[1])),3)
    output=[]
    for i,wkb in enumerate(geometries):
        if not wkb:continue
        geom=transform(force_2d(from_wkb(wkb)),project)
        for j,part in enumerate(geom.geoms if geom.geom_type=='MultiPolygon' else [geom]):
            if part.geom_type!='Polygon' or not cell.intersects(part):continue
            attrs={str(key):str(values[i]) if values[i] is not None else None for key,values in zip(meta['fields'],fields)}
            output.append({'id':f'nys-{fids[i]}-{j}','rings':[list(part.exterior.coords),*[list(r.coords) for r in part.interiors]],'source':attrs})
    return {'id':cid,'features':output,'rights_status':info['rights_status'],'source_date':info['source_date']}
