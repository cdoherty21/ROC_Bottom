"""Explicit bulk acquisition and county reconstruction; never imported by gameplay.

Command line (all share the persistent job state shown in ROC Studio):

    py -3 world_acquire.py                 build/update the county in this window
    py -3 world_acquire.py --pbf FILE      build from an extract you already downloaded
    py -3 world_acquire.py --status        show the current job
    py -3 world_acquire.py --pause | --resume | --cancel
    py -3 world_acquire.py --job county    hidden worker used by ROC Studio / logon resume
"""
import argparse
import json
import os
import re
import shutil
import sys
import tempfile
import time
from pathlib import Path

import downloader
import roc_engine as engine
import world_store as store
import world_regions as regions
from downloader import Cancelled, DownloadError, Policy, hash_file

LICENSE='ODbL 1.0; © OpenStreetMap contributors; https://www.openstreetmap.org/copyright'
# Ordered mirror list.  All are free public OpenStreetMap extracts (ODbL).
# Statewide extracts are the accurate default.  The Finger Lakes regional
# extract is ~15x smaller and contains all of Monroe County, but relations and
# ways that cross the region's edge are incomplete there: on 2026-12-01 it was
# missing 13 of 174,048 county features (12 parts of the Genesee Valley Greenway
# protected-area relation and one flowline).  It is used only when chosen
# ("Quick" in Studio) or as the last resort when every statewide mirror fails.
SOURCES=[
    {'id':'geofabrik-new-york','label':'Geofabrik New York State extract',
     'url':'https://download.geofabrik.de/north-america/us/new-york-latest.osm.pbf','dated':r'new-york-\d{6}\.osm\.pbf$',
     'state':'https://download.geofabrik.de/north-america/us/new-york-updates/state.txt'},
    {'id':'osmfr-new-york','label':'OpenStreetMap France New York State extract',
     'url':'https://download.openstreetmap.fr/extracts/north-america/us-northeast/new-york.osm.pbf',
     'state':'https://download.openstreetmap.fr/extracts/north-america/us-northeast/new-york.state.txt'},
    {'id':'osmfr-finger-lakes','label':'OpenStreetMap France regional extract (NYS Finger Lakes region)','quick':True,
     'url':'https://download.openstreetmap.fr/extracts/north-america/us-northeast/new-york/finger_lakes.osm.pbf',
     'state':'https://download.openstreetmap.fr/extracts/north-america/us-northeast/new-york/finger_lakes.state.txt',
     'caveat':'Regional extract: a few features crossing the Finger Lakes region boundary can be missing or incomplete (13 of 174,048 when validated on 2026-12-01). Rebuild with a statewide source for full accuracy.'},
]
URL=SOURCES[0]['url']  # legacy name kept for older scripts
# Monroe County, NY: 1,366 sq mi (3,538 km2) total incl. Lake Ontario waters (US Census).
COUNTY_AREA_KM2=(3000,4200)
# Per-source time without progress before trying the next mirror; the job keeps cycling.
SOURCE_PATIENCE=15*60
POLICY=Policy(give_up_after=SOURCE_PATIENCE)
# Contacting a mirror (HEAD + checksum) gives up sooner, so an unreachable mirror is skipped quickly.
PROBE_PATIENCE=90


class BoundaryError(ValueError):
    pass


def request(url, **headers):
    return downloader._request(url, headers=headers)


def ordered_sources(source_id=None):
    custom=os.environ.get('ROC_WORLD_SOURCE_URL')
    if custom:
        # Advanced/testing: a mirror you trust that serves FILE and FILE.md5 (ODbL OSM extract).
        return [{'id':'custom','label':'Custom mirror '+custom,'url':custom}]
    chosen=source_id or os.environ.get('ROC_WORLD_SOURCE')
    if chosen:
        picked=[s for s in SOURCES if s['id']==chosen]
        if not picked: raise ValueError('Unknown source '+chosen+'; choose one of '+', '.join(s['id'] for s in SOURCES))
        # A chosen mirror still falls back to the others if it cannot be used.
        return picked+[s for s in SOURCES if s['id']!=chosen and not s.get('quick')]
    return list(SOURCES)


def resolve(source, policy=None, control=None, on_status=None):
    """Find the current immutable file for a source: size, validators, provider MD5, local name."""
    policy=policy or POLICY
    if policy.give_up_after is None or policy.give_up_after>PROBE_PATIENCE:
        from dataclasses import replace
        policy=replace(policy,give_up_after=PROBE_PATIENCE)
    remote=downloader.probe(source['url'],policy,control,on_status)
    final=remote.final_url or source['url']
    md5_text=downloader.fetch_text(final+'.md5',policy,control,on_status)
    checksum=(md5_text.split() or [''])[0].lower()
    if not re.fullmatch('[0-9a-f]{32}',checksum): raise DownloadError('Invalid provider checksum file','Trying another mirror.')
    name=Path(final.split('?')[0]).name
    if source.get('dated') and re.search(source['dated'],final):
        local=name  # e.g. new-york-261130.osm.pbf (also reuses v0.4 partial downloads)
    else:
        local=f"{source['id']}-{checksum[:16]}.osm.pbf"
    source_date=remote.last_modified
    if source.get('state'):
        try:
            state=downloader.fetch_text(source['state'],Policy(give_up_after=60,backoff_max=10),control,None)
            m=re.search(r'timestamp=(\S+)',state)
            if m: source_date=m.group(1).replace('\\','')
        except DownloadError:
            pass
    return {'remote':remote,'md5':checksum,'local':local,'url':final,'source_date':source_date,'size':remote.size}


def acquire(progress=lambda *a:None, control=None, on_status=None, source=None, policy=None):
    """Download (or reuse) one verified extract.  Returns (path, provenance)."""
    source=source or SOURCES[0]
    raw=store.ROOT/'raw'; raw.mkdir(parents=True,exist_ok=True)
    progress('checking source',0)
    info=resolve(source,policy,control,on_status)
    return fetch(info,source,progress,control,on_status,policy)


def fetch(info, source, progress=lambda *a:None, control=None, on_status=None, policy=None):
    raw=store.ROOT/'raw'; raw.mkdir(parents=True,exist_ok=True)
    final=raw/info['local']
    part=final.with_name(final.name+'.part')
    have=part.stat().st_size if part.exists() else 0
    if not final.exists():
        store.ensure_space(max(0,info['size']-have))
    status_cb=on_status or (lambda st: progress('downloading',st.done,st.total))
    result=downloader.download(info['url'],final,md5=info['md5'],remote=info['remote'],policy=policy or POLICY,control=control,progress=status_cb)
    return final, {'url':info['url'],'source_id':source['id'],'source_label':source.get('label'),'license':LICENSE,
                   'source_date':info['source_date'],'md5':result['md5'],'sha256':result['sha256'],'size':info['size'],
                   'acquired_at':store.now(),'download_method':result.get('method'),'download_retries':result.get('retries',0),
                   **({'caveat':source['caveat']} if source.get('caveat') else {})}


def geometry_project(geom):
    from shapely import transform
    import numpy as np
    converter, origin=store.projection()
    def coordinates(points):
        x,y=converter.transform(points[:,0],points[:,1])
        return np.round(np.column_stack((x-origin[0],y-origin[1])),3)
    return transform(geom,coordinates)

def county_boundary(path, index_storage="sparse_file_array"):
    import osmium
    from shapely import wkb
    from shapely.geometry import Point
    factory=osmium.geom.WKBFactory()
    # Limit area assembly to the named administrative boundary.
    processor=osmium.FileProcessor(str(path)).with_locations(index_storage).with_areas(osmium.filter.TagFilter(('name','Monroe County')))
    processor.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)).with_filter(osmium.filter.TagFilter(('name','Monroe County')))
    found=None
    for area in processor:
        if area.tags.get('boundary')=='administrative' and area.tags.get('admin_level')=='6':
            raw=wkb.loads(factory.create_multipolygon(area),hex=True)
            if found is None and raw.covers(Point(*store.ORIGIN)):
                found=raw  # no early break: finishing the iteration lets osmium close its index file (Windows)
    del processor
    if found is not None: return geometry_project(found)
    raise ValueError('Monroe County administrative boundary missing from extract')

def extract(path, boundary, progress=lambda *a:None, index_storage="sparse_file_array"):
    import osmium
    from shapely import wkb
    from shapely.geometry import LineString, Point, mapping
    from shapely.prepared import prep
    county=prep(boundary)
    from shapely import transform
    from pyproj.enums import TransformDirection
    import numpy as np
    converter,origin=store.projection()
    def inverse(points):
        x,y=converter.transform(points[:,0]+origin[0],points[:,1]+origin[1],direction=TransformDirection.INVERSE)
        return np.column_stack((x,y))
    west,south,east,north=transform(boundary,inverse).bounds
    factory=osmium.geom.WKBFactory()
    keys=('building','highway','waterway','natural','landuse','leisure','railway','amenity','man_made')
    processor=osmium.FileProcessor(str(path)).with_locations(index_storage).with_areas(osmium.filter.KeyFilter(*keys))
    processor.with_filter(osmium.filter.KeyFilter(*keys))
    # Conservative geographic envelope prefilter; precise intersection in SQLite builder.
    seen=0;scanned=0
    for obj in processor:
        scanned+=1
        if scanned%100000==0:progress('scanning extract',scanned)
        tags=dict(obj.tags)
        kind='building' if 'building' in tags else 'road' if 'highway' in tags else 'water' if 'waterway' in tags or tags.get('natural')=='water' else 'vegetation' if tags.get('natural') in ('tree','wood','scrub') or tags.get('landuse')=='forest' else 'infrastructure'
        try:
            if obj.is_area():
                if kind=='road' or 'waterway' in tags: continue
                raw=wkb.loads(factory.create_multipolygon(obj),hex=True)
                oid=('way' if obj.from_way() else 'relation')+'-'+str(obj.orig_id())
            elif obj.is_way():
                if kind=='building' or (obj.is_closed() and kind!='road' and 'waterway' not in tags): continue
                coords=[(n.lon,n.lat) for n in obj.nodes]
                if len(coords)<2: continue
                raw=LineString(coords); oid='way-'+str(obj.id)
            elif obj.is_node() and kind in ('vegetation','infrastructure'):
                raw=Point(obj.lon,obj.lat); oid='node-'+str(obj.id)
            else: continue
            a,b,c,d=raw.bounds
            if c < west or a > east or d < south or b > north: continue
            geom=geometry_project(raw)
            if not county.intersects(geom): continue
            parts=list(geom.geoms) if geom.geom_type=='MultiPolygon' else [geom]
            for i,part in enumerate(parts):
                points=list(part.exterior.coords) if part.geom_type=='Polygon' else list(part.coords)
                h,status=engine.height(tags) if kind=='building' else (0,'not applicable')
                yield {'id':'osm-'+oid+(f'-part-{i}' if len(parts)>1 else ''),'kind':kind,'points':points,'geometry':mapping(part),'tags':tags,'name':tags.get('name'),'height_m':h,'height_status':status,'color':tags.get('building:colour'),'accuracy':{'footprint':'mapped OSM geometry; survey accuracy unknown','height':status,'facade':'unknown','roof':'unknown','texture':'unknown','terrain':'unknown'},'asset_key':'osm-'+oid}
            seen+=1
        except (osmium.InvalidLocationError, RuntimeError, ValueError): continue
        if seen and seen%5000==0: progress('extracting',seen)


def boundary_for(path, sha256, index_dir):
    """County boundary, cached per extract so restarts skip the boundary pass."""
    from shapely import wkb
    cache=store.ROOT/'work'/f'boundary-{sha256[:20]}.wkb'
    if cache.exists():
        try:
            return wkb.loads(cache.read_bytes())
        except Exception:  # noqa: BLE001 - corrupt cache is rebuilt
            cache.unlink(missing_ok=True)
    try:
        boundary=county_boundary(path,'sparse_file_array,'+str(Path(index_dir)/'boundary.idx'))
    except ValueError as exc:
        raise BoundaryError(str(exc)) from exc
    area=boundary.area/1e6
    if not boundary.is_valid or not COUNTY_AREA_KM2[0]<=area<=COUNTY_AREA_KM2[1]:
        raise BoundaryError(f'Monroe County boundary in this extract looks incomplete ({area:.0f} km2)')
    cache.parent.mkdir(parents=True,exist_ok=True)
    downloader.atomic_write(cache,wkb.dumps(boundary))
    return boundary


def run(path=None,size=store.SIZE,progress=lambda *a:None,control=None,on_status=None,source_id=None,lock=True):
    if lock:
        with store.exclusive_build():
            return _run(path,size,progress,control,on_status,source_id)
    return _run(path,size,progress,control,on_status,source_id)


def _current(previous, size, md5=None, sha256=None):
    if not previous or previous.get('size')!=size or previous.get('pipeline_version')!=store.PIPELINE_VERSION: return False
    src=previous.get('source',{})
    return bool((md5 and src.get('md5')==md5) or (sha256 and src.get('sha256')==sha256))


def _data_time(value):
    """OSM data timestamp (ISO from state.txt, or an HTTP date) as aware UTC datetime."""
    from datetime import datetime,timezone
    from email.utils import parsedate_to_datetime
    if not value: return None
    try: return datetime.fromisoformat(str(value).replace('Z','+00:00')).astimezone(timezone.utc)
    except ValueError: pass
    try: return parsedate_to_datetime(value).astimezone(timezone.utc)
    except (TypeError,ValueError,IndexError): return None


def _not_newer(previous, info, candidate):
    """True when this candidate would not improve the saved world, so it must not replace it.

    Prevents a fallback mirror with older data (used while the preferred mirror is
    unreachable or rate limiting) from downgrading a newer snapshot.  Upgrading a
    Quick regional world to a statewide one is always allowed.
    """
    if not previous or previous.get('size')!=store.SIZE or previous.get('pipeline_version')!=store.PIPELINE_VERSION: return False
    src=previous.get('source',{})
    if src.get('caveat') and not candidate.get('quick'): return False
    new,old=_data_time(info.get('source_date')),_data_time(src.get('source_date'))
    return bool(new and old and new<=old)


def _run(path,size,progress,control,on_status,source_id):
    previous=store.manifest()
    coverage=region_coverage(progress,control,on_status)
    if path:
        path=Path(path)
        progress('verifying download',0)
        source={'url':str(path),'source_id':'local-file','license':LICENSE,'source_date':None,'sha256':hash_file(path),'acquired_at':store.now()}
        if _current(previous,size,sha256=source['sha256']):
            progress('already current',previous['feature_count']);return {**previous,'reused':True}
        return reconstruct(path,source,size,progress,coverage)
    failures=[]
    for candidate in ordered_sources(source_id):
        try:
            progress('checking source',0)
            info=resolve(candidate,None,control,on_status)
            if _current(previous,size,md5=info['md5']) or (size==store.SIZE and _not_newer(previous,info,candidate)):
                progress('already current',previous['feature_count']);return {**previous,'reused':True}
            file,source=fetch(info,candidate,progress,control,on_status)
            if _current(previous,size,sha256=source['sha256']):
                progress('already current',previous['feature_count']);return {**previous,'reused':True}
            meta=reconstruct(file,source,size,progress,coverage)
            prune_raw(file)
            return meta
        except (Cancelled,KeyboardInterrupt):
            raise
        except downloader.SourceChanged as exc:
            failures.append(f"{candidate['id']}: {exc}")
            return _run(None,size,progress,control,on_status,candidate['id'])
        except (DownloadError,BoundaryError,regions.CoverageError) as exc:
            failures.append(f"{candidate['id']}: {exc}")
            progress('checking source',0)
            continue
    raise DownloadError('No map source could be used: '+'; '.join(failures),
                        'Check the internet connection, then press Resume. Downloaded data is kept and the job continues where it stopped.',
                        retryable=True)


def region_coverage(progress=lambda *a:None, control=None, on_status=None):
    """Planning-area polygon and layers; ROC_REGION=osm-monroe keeps the legacy OSM Monroe boundary (tests, offline)."""
    if os.environ.get('ROC_REGION')=='osm-monroe': return None
    data=regions.load()
    if not data or data.get('version')!=regions.VERSION or regions.area() is None:
        data=regions.prepare(progress,control,on_status)
    return {'polygon':regions.area(),'data':data}


def reconstruct(path,source,size,progress,coverage=None):
    for abandoned in store.ROOT.glob('index-*'):
        if abandoned.is_dir():shutil.rmtree(abandoned,ignore_errors=True)
    store.ensure_space(path.stat().st_size*4)
    # Not TemporaryDirectory: on Windows osmium can still hold its node-location index open
    # when the block exits, and a failed cleanup must never fail a finished build.
    tmp=Path(tempfile.mkdtemp(prefix='index-',dir=store.ROOT))
    try:
        if coverage:
            boundary=coverage['polygon']; validate=regions.town_check(coverage['data'])
            label=f"{coverage['data']['label']} ({len(coverage['data']['towns'])} towns, land only)"
        else:
            progress('finding county boundary',0)
            boundary=boundary_for(path,source['sha256'],tmp); validate=None; label=None
        progress('extracting',0)
        return store.build(extract(path,boundary,progress,'sparse_file_array,'+str(tmp/'features.idx')),source,size,progress,boundary,validate,label)
    finally:
        import gc
        gc.collect()  # release osmium readers/index handles before deleting their files
        shutil.rmtree(tmp,ignore_errors=True)


def prune_raw(keep):
    """Remove superseded complete extracts and stale partials (>14 days)."""
    raw=store.ROOT/'raw'
    active=store.manifest() or {}
    used_name=Path(active.get('source',{}).get('url','')).name
    for f in raw.glob('*'):
        try:
            if f==keep or f.name.startswith(keep.name): continue
            if f.suffix=='.pbf' and f.name!=used_name: f.unlink()
            elif (f.name.endswith('.part') or f.name.endswith('.part.json')) and time.time()-f.stat().st_mtime>14*86400: f.unlink()
        except OSError:
            pass


class ConsoleReporter:
    """Readable progress for foreground command-line runs."""
    def __init__(self):
        self.last=0; self.phase=None
    def __call__(self, line, force=False):
        now=time.monotonic()
        if force or now-self.last>3:
            self.last=now; print(line,flush=True)


def main(argv=None):
    p=argparse.ArgumentParser(description='ROC Engine county snapshot builder')
    p.add_argument('--pbf',type=Path,help='use an already downloaded .osm.pbf extract')
    p.add_argument('--chunk-size',type=int,default=store.SIZE)
    p.add_argument('--source',choices=[s['id'] for s in SOURCES],help='force one mirror')
    p.add_argument('--area',help='export area id (job export)')
    p.add_argument('--job',choices=['county','reference','detail','export'],help='run as a background worker')
    p.add_argument('--root',help='world storage folder (default ROC_WORLD_ROOT or data/world)')
    g=p.add_mutually_exclusive_group()
    for flag in ('status','pause','resume','cancel'): g.add_argument('--'+flag,action='store_true')
    args=p.parse_args(argv)
    if args.root:
        store.ROOT=Path(args.root).resolve(); os.environ['ROC_WORLD_ROOT']=str(store.ROOT)
    import world_job as jobs
    if args.status:
        print(json.dumps(jobs.status(),indent=2)); return 0
    if args.pause or args.resume or args.cancel:
        action='pause' if args.pause else 'resume' if args.resume else 'cancel'
        print(json.dumps(jobs.control(action),indent=2)); return 0
    if args.job:
        return jobs.run_worker(args.job,pbf=args.pbf,source=args.source,area=args.area)
    # Foreground: same worker logic, with console echo.
    os.environ.setdefault('ROC_JOB_ECHO','1')
    code=jobs.run_worker('county',pbf=args.pbf,source=args.source)
    print(json.dumps(jobs.status(),indent=2))
    return code


if __name__=='__main__':
    sys.exit(main())
