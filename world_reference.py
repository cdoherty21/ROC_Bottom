"""Bulk statewide footprint reference archive, kept separate pending rights review."""
import json
import os
import zipfile
from pathlib import Path
import threading
from urllib.parse import urlencode
import downloader
import world_store as store
from downloader import DownloadError, Policy, hash_file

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

def acquire(progress=lambda *a:None, control=None, on_status=None, lock=True, policy=None):
    if lock:
        with store.exclusive_build():
            return _acquire(progress,control,on_status,policy)
    return _acquire(progress,control,on_status,policy)

def _acquire(progress,control=None,on_status=None,policy=None):
    dest=store.ROOT/'reference';dest.mkdir(parents=True,exist_ok=True)
    policy=policy or Policy(give_up_after=6*3600)
    progress('checking source',0)
    query=urlencode({'where':"NAME = 'Monroe'",'outFields':'*','returnGeometry':'false','f':'json'})
    text=downloader.fetch_text(OVERVIEW+'?'+query,policy,control,on_status,limit=512*1024)
    try:
        info=json.loads(text)['features'][0]['attributes']
    except (ValueError,KeyError,IndexError,TypeError) as exc:
        raise DownloadError('NYS metadata service returned an unexpected response','The state GIS service may be under maintenance; press Resume later.',retryable=True) from exc
    url=info['DirectDownload']
    if url!=EXPECTED: raise ValueError('NYS changed download endpoint; source review required')
    remote=downloader.probe(url,policy,control,on_status)
    old=status();final=dest/'Monroe_Building_Footprints.zip'
    if old and old.get('etag')==remote.etag and old.get('size',remote.size)==remote.size and final.exists() and hash_file(final)==old.get('sha256'):
        if 'feature_count' not in old:
            old.update(inspect_archive(final));downloader.atomic_write(dest/'nys-footprints.json',store.encode(old))
        return old
    # v0.4 left an ETag stamp file; the downloader's own sidecar replaces it.
    (dest/'nys-part.json').unlink(missing_ok=True)
    staged=dest/'Monroe_Building_Footprints.download.zip'
    part=staged.with_name(staged.name+'.part')
    store.ensure_space(max(0,remote.size-(part.stat().st_size if part.exists() else 0)))
    callback=on_status or (lambda st: progress('NYS reference download',st.done,st.total))
    result=downloader.download(url,staged,remote=remote,policy=policy,control=control,progress=callback)
    progress('verifying NYS archive',0)
    try:
        with zipfile.ZipFile(staged) as archive:
            if archive.testzip() is not None: raise ValueError('NYS ZIP integrity failure')
            contents=archive.namelist()
    except (zipfile.BadZipFile,ValueError) as exc:
        staged.unlink(missing_ok=True)
        raise DownloadError('NYS archive failed its ZIP integrity check','The corrupt copy was removed; press Resume to download it again.',retryable=True) from exc
    record={'url':url,'source_date':info.get('LastUpdate'),'capture_range':info.get('Footprints_Date_Range'),'source':info.get('Source'),'etag':remote.etag,'last_modified':remote.last_modified,'sha256':result['sha256'],'size':remote.size,'acquired_at':store.now(),'rights_status':'Reference archive only; source-specific use and redistribution rights require review','files':contents}
    # GDAL validates the FileGDB structure after ZIP CRC checks.
    record.update(inspect_archive(staged)); downloader._replace(staged,final); downloader.atomic_write(dest/'nys-footprints.json',store.encode(record))
    _transformers.cache_clear()
    return record


_local=threading.local()


def _transformers(source_crs):
    """Per-thread cached transformers (Studio serves requests on several threads)."""
    cache=getattr(_local,'cache',None)
    if cache is None: cache=_local.cache={}
    if source_crs not in cache:
        from pyproj import Transformer
        cache[source_crs]=(Transformer.from_crs(store.CRS,source_crs,always_xy=True),Transformer.from_crs(source_crs,store.CRS,always_xy=True))
    return cache[source_crs]
_transformers.cache_clear=lambda: None


def query_chunk(cid):
    """Read a local NYS FileGDB spatial subset, without contacting its provider."""
    from pyogrio.raw import read
    from shapely import from_wkb,force_2d,transform
    from shapely.geometry import box
    import numpy as np
    size,x,y=map(int,cid.split(':'))
    if not 64<=size<=2048 or abs(x)>100000 or abs(y)>100000:raise ValueError('Invalid reference chunk')
    info=status()
    if not info or not archive_path().exists():return None
    source_crs=info.get('crs') or inspect_archive(archive_path())['crs']
    _,origin=store.projection()
    to_source,to_world=_transformers(source_crs)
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
