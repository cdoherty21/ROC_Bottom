"""Immutable local world snapshots and indexed, stable chunk membership."""
import hashlib
import world_survey
import world_palette
import json
import math
import os
import shutil
import sqlite3
import subprocess
import time
from functools import lru_cache
import uuid
import zlib
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(os.environ.get('ROC_WORLD_ROOT', Path(__file__).parent / 'data' / 'world')).resolve()
SIZE = 256
PIPELINE_VERSION = 2  # 2: world area = Rochester planning area (Census, shoreline-clipped)
CRS = 'EPSG:32618'
ORIGIN = (-77.596, 43.153)
def _budget():
    try:
        value=float(os.environ.get('ROC_DISK_GIB','20'))
        return int(max(1.0,value)*1024**3)
    except ValueError:
        return 20*1024**3
BUDGET = _budget()
PROFILES = {'Laptop': {'radius': 2, 'max_chunks': 36, 'ram_mb': 128}, 'Workstation': {'radius': 4, 'max_chunks': 100, 'ram_mb': 512}, 'Custom': {'radius': 2, 'max_chunks': 36, 'ram_mb': 128}}

@lru_cache(maxsize=1)
def hardware():
    ram=0; vram=0
    try:
        if os.name=='nt':
            import ctypes
            class MemoryStatus(ctypes.Structure):
                _fields_=[('length',ctypes.c_ulong),('load',ctypes.c_ulong),('total',ctypes.c_ulonglong),('available',ctypes.c_ulonglong),('total_page',ctypes.c_ulonglong),('available_page',ctypes.c_ulonglong),('total_virtual',ctypes.c_ulonglong),('available_virtual',ctypes.c_ulonglong),('extended_virtual',ctypes.c_ulonglong)]
            status=MemoryStatus();status.length=ctypes.sizeof(status)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):ram=status.total
        else: ram=os.sysconf('SC_PHYS_PAGES')*os.sysconf('SC_PAGE_SIZE')
    except (OSError,ValueError,AttributeError):pass
    try:
        if shutil.which('nvidia-smi'):
            result=subprocess.run(['nvidia-smi','--query-gpu=memory.total','--format=csv,noheader,nounits'],capture_output=True,text=True,timeout=3,check=True)
            vram=max((int(line.strip()) for line in result.stdout.splitlines()),default=0)
    except (OSError,ValueError,subprocess.SubprocessError):pass
    recommended='Workstation' if ram>=30*1024**3 and vram>=12000 else 'Laptop'
    return {'ram_gib':round(ram/1024**3,1),'nvidia_vram_mib':vram,'recommended':recommended}

def encode(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()

def now():
    return datetime.now(timezone.utc).isoformat()

def chunk_id(x, y, size=SIZE):
    return f'{size}:{math.floor(x/size)}:{math.floor(y/size)}'

def projection():
    from pyproj import Transformer
    global _transform, _origin
    if '_transform' not in globals():
        _transform = Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
        _origin = _transform.transform(*ORIGIN)
    return _transform, _origin

def project(lon, lat):
    transform, origin=projection()
    x,y=transform.transform(lon,lat)
    return [round(x-origin[0], 3), round(y-origin[1], 3)]

def used():
    """Bytes used under ROOT.  Tolerates files that disappear while walking (other process)."""
    total=0
    for folder,_,files in os.walk(ROOT):
        for name in files:
            try: total+=os.stat(os.path.join(folder,name)).st_size
            except OSError: pass
    return total

def ensure_space(extra=0):
    ROOT.mkdir(parents=True, exist_ok=True)
    if used()+extra > BUDGET or shutil.disk_usage(ROOT).free < extra + 100*1024**2:
        raise ValueError('World storage budget or free disk space exceeded')

class BuildLocked(ValueError):
    """Another process (or Studio activation) holds the world build lock."""


def _try_lock(handle):
    try:
        if os.name=='nt':
            import msvcrt
            handle.seek(0); msvcrt.locking(handle.fileno(),msvcrt.LK_NBLCK,1)
        else:
            import fcntl
            fcntl.flock(handle.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
        return True
    except OSError:
        return False


def _unlock(handle):
    try:
        if os.name=='nt':
            import msvcrt
            handle.seek(0); msvcrt.locking(handle.fileno(),msvcrt.LK_UNLCK,1)
        else:
            import fcntl
            fcntl.flock(handle.fileno(),fcntl.LOCK_UN)
    except OSError:
        pass


def _lock_file():
    ROOT.mkdir(parents=True,exist_ok=True)
    handle=(ROOT/'build.lock').open('a+b')
    if handle.tell()==0: handle.write(b'0');handle.flush()
    return handle


@contextmanager
def exclusive_build(wait=0.0):
    """Process-wide exclusive lock; released automatically by the OS if the process dies."""
    handle=_lock_file()
    try:
        deadline=time.monotonic()+wait
        while not _try_lock(handle):
            if time.monotonic()>=deadline:
                raise BuildLocked('Another local world operation is running')
            time.sleep(0.1)
        try:
            yield
        finally:
            _unlock(handle)
    finally:
        handle.close()


def lock_held():
    """True if another holder owns the build lock.  Never blocks."""
    if not (ROOT/'build.lock').exists(): return False
    handle=_lock_file()
    try:
        if _try_lock(handle):
            _unlock(handle); return False
        return True
    finally:
        handle.close()


def _replace(src,dst,attempts=40):
    """os.replace with retries for transient Windows sharing violations (antivirus, indexer)."""
    for i in range(attempts):
        try:
            os.replace(src,dst); return
        except PermissionError:
            if i==attempts-1: raise
            time.sleep(0.05*(i+1))

def active():
    p = ROOT/'active.json'
    try:
        value=json.loads(p.read_text())['id']
    except (OSError,ValueError,KeyError,TypeError):
        return None
    return value if isinstance(value,str) and (ROOT/'snapshots'/value/'world.sqlite').is_file() else None

def database(snapshot):
    if not snapshot or not isinstance(snapshot,str) or len(snapshot)!=32 or any(c not in '0123456789abcdef' for c in snapshot):
        raise ValueError('Invalid snapshot ID')
    path = ROOT/'snapshots'/snapshot/'world.sqlite'
    if not path.is_file():
        raise ValueError('Snapshot unavailable')
    return sqlite3.connect(path.as_uri()+'?mode=ro', uri=True)

def activate(snapshot):
    with closing(database(snapshot)) as db:
        if db.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
            raise ValueError('Snapshot integrity check failed')
    tmp=ROOT/'active.tmp'
    tmp.write_bytes(encode({'id':snapshot,'activated_at':now()}))
    _replace(tmp,ROOT/'active.json')

def snapshots():
    return sorted(p.parent.name for p in (ROOT/'snapshots').glob('*/world.sqlite') if len(p.parent.name)==32)

def build(features, source, size=SIZE, progress=lambda *a:None, coverage=None, validate=None, coverage_label=None):
    """Store full geometry once and reference it in every intersected grid cell."""
    if not 64 <= size <= 2048:
        raise ValueError('Chunk size must be between 64 and 2048 meters')
    ensure_space(64*1024)
    sid=uuid.uuid4().hex
    resume_key=hashlib.sha256(encode([source['sha256'],size,PIPELINE_VERSION])).hexdigest()[:32] if source.get('sha256') else None
    stage=ROOT/'snapshots'/('.resume-'+resume_key if resume_key else '.'+sid)
    stage.mkdir(parents=True,exist_ok=True)
    path=stage/'world.sqlite'
    if resume_key and path.exists():
        try:
            with closing(sqlite3.connect(path)) as checkpoint_db:
                valid=checkpoint_db.execute('PRAGMA quick_check').fetchone()[0]=='ok'
        except sqlite3.DatabaseError:valid=False
        if not valid:
            shutil.rmtree(stage);stage.mkdir(parents=True)
    count=0
    skipped=0
    spawn=None
    try:
        with closing(sqlite3.connect(path)) as db:
            available=min(BUDGET-used(),shutil.disk_usage(ROOT).free-100*1024**2)
            page_size=db.execute("PRAGMA page_size").fetchone()[0]
            db.execute(f"PRAGMA max_page_count={max(1,path.stat().st_size//page_size+available//page_size)}")
            db.executescript('''CREATE TABLE IF NOT EXISTS features(id TEXT PRIMARY KEY, payload BLOB, hash TEXT, kind TEXT);
            CREATE TABLE IF NOT EXISTS membership(chunk TEXT, feature TEXT, PRIMARY KEY(chunk,feature)) WITHOUT ROWID;
            CREATE TABLE IF NOT EXISTS chunks(id TEXT PRIMARY KEY, x INTEGER,y INTEGER, count INTEGER, hash TEXT);
            CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT);
            ''')
            count=db.execute('SELECT count(*) FROM features').fetchone()[0]
            checkpoint=db.execute("SELECT value FROM metadata WHERE key IN ('checkpoint_spawn','spawn') ORDER BY key LIMIT 1").fetchone()
            if checkpoint: spawn=json.loads(checkpoint[0])
            if count:progress('resuming committed features',count)
            db.execute('DELETE FROM chunks');db.commit()
            from shapely.geometry import box, shape, LineString, Polygon, Point
            from shapely.prepared import prep
            region=prep(coverage) if coverage is not None else None
            envelope=coverage.buffer(12) if coverage is not None else None
            envelope_prepared=prep(envelope) if envelope is not None else None
            for f in features:
                raw=encode(f); digest=hashlib.sha256(raw).hexdigest()
                existing=db.execute('SELECT hash FROM features WHERE id=?',(f['id'],)).fetchone()
                if existing:
                    if existing[0]!=digest: raise ValueError('Conflicting feature ID '+f['id'])
                    continue
                points=f['points']
                if not points: skipped+=1; continue
                geom=shape(f['geometry']) if f.get('geometry') else (Polygon(points) if f['kind']=='building' else LineString(points) if len(points)>1 else Point(points[0]))
                if geom.is_empty or not geom.is_valid: skipped+=1; continue
                if region is not None and not region.intersects(geom): continue
                db.execute('INSERT INTO features VALUES (?,?,?,?)',(f['id'],zlib.compress(raw),digest,f['kind']))
                membership_geom=geom.intersection(envelope) if envelope is not None and not envelope_prepared.covers(geom) else geom
                if membership_geom.is_empty: continue
                a,b,c,d=membership_geom.bounds
                membership_prepared=prep(membership_geom)
                for x in range(math.floor((a-12)/size),math.floor((c+12)/size)+1):
                    for y in range(math.floor((b-12)/size),math.floor((d+12)/size)+1):
                        if membership_prepared.intersects(box(x*size-12,y*size-12,(x+1)*size+12,(y+1)*size+12)):
                            db.execute('INSERT INTO membership VALUES (?,?)',(f'{size}:{x}:{y}',f['id']))
                if f['kind']=='road' and f.get('tags',{}).get('highway') in ('residential','secondary','tertiary','primary','unclassified'):
                    p,q=points[0],points[1]; candidate=[(p[0]+q[0])/2,(p[1]+q[1])/2]
                    if spawn is None or math.hypot(*candidate)<math.hypot(*spawn): spawn=candidate
                count+=1
                if count%500==0 and count%5000: progress('reconstructing',count)
                if count%5000==0:
                    db.execute("INSERT OR REPLACE INTO metadata VALUES ('checkpoint_spawn',?)",(json.dumps(spawn),))
                    db.commit(); ensure_space(); progress('reconstructing',count)
            db.execute("INSERT OR REPLACE INTO metadata VALUES ('checkpoint_spawn',?)",(json.dumps(spawn),));db.commit()
            progress('validating features',count)
            if spawn is None: raise ValueError('No playable road data; previous snapshot retained')
            ids={row[0] for row in db.execute('SELECT DISTINCT chunk FROM membership')}
            if coverage is not None:
                a,b,c,d=coverage.bounds
                for x in range(math.floor(a/size),math.floor(c/size)+1):
                    for y in range(math.floor(b/size),math.floor(d/size)+1):
                        if region.intersects(box(x*size,y*size,(x+1)*size,(y+1)*size)): ids.add(f'{size}:{x}:{y}')
            if validate is not None: validate(db,size)
            previous=active(); old={}
            if previous:
                with closing(database(previous)) as prior: old=dict(prior.execute('SELECT id,hash FROM chunks'))
            changed=0
            for index,cid in enumerate(sorted(ids),1):
                _,x,y=map(int,cid.split(':'))
                hashes=[r[0] for r in db.execute('SELECT f.hash FROM membership m JOIN features f ON f.id=m.feature WHERE m.chunk=? ORDER BY f.id',(cid,))]
                digest=hashlib.sha256(encode(hashes)).hexdigest()
                db.execute('INSERT INTO chunks VALUES (?,?,?,?,?)',(cid,x,y,len(hashes),digest))
                changed+=old.get(cid)!=digest
                if index%1000==0:progress('indexing chunks',index,len(ids))
            meta={'id':sid,'pipeline_version':PIPELINE_VERSION,'created_at':now(),'source':source,'size':size,'crs':CRS,'origin_lon_lat':ORIGIN,'units':'meters; Unreal centimeters = meters * 100','spawn':spawn,'feature_count':count,'skipped_geometry':skipped,'chunk_count':len(ids),'changed_chunks':changed,'removed_chunks':len(old.keys()-ids),'coverage':coverage_label or ('county boundary' if coverage is not None else 'partial'),'appearance':'placeholder; verified imagery unavailable','asset_registry':'separate assets keyed by stable asset_key; not generated by snapshot job'}
            db.execute('DELETE FROM metadata')
            db.executemany('INSERT INTO metadata VALUES (?,?)',[(k,json.dumps(v)) for k,v in meta.items()])
            db.commit()
            if db.execute('PRAGMA quick_check').fetchone()[0]!='ok': raise ValueError('Invalid snapshot database')
        ensure_space()
        progress('activating snapshot',count)
        _replace(stage,stage.with_name(sid)); activate(sid)
        _prune_stages()
        return meta
    except BaseException:
        if not resume_key:shutil.rmtree(stage,ignore_errors=True)
        raise

def _prune_stages():
    """Remove checkpoints of other (abandoned) sources; the build lock is held by the caller."""
    for stale in (ROOT/'snapshots').glob('.*'):
        if stale.is_dir(): shutil.rmtree(stale,ignore_errors=True)
    for stale in (ROOT/'work').glob('boundary-*.wkb'):
        try:
            if time.time()-stale.stat().st_mtime>30*86400: stale.unlink()
        except OSError: pass

def manifest(snapshot=None):
    snapshot=snapshot or active()
    if not snapshot: return None
    with closing(database(snapshot)) as db:
        meta={k:json.loads(v) for k,v in db.execute('SELECT key,value FROM metadata')}
        meta['chunks']=[{'id':i,'x':x,'y':y,'count':n,'hash':h} for i,x,y,n,h in db.execute('SELECT * FROM chunks')]
    return meta

def render_features(features,cid):
    """Split outsized scenery into exact cell-local pieces; keep source geometry canonical."""
    from shapely.geometry import box,shape,mapping
    size,x,y=map(int,cid.split(':'))
    cell=box(x*size,y*size,(x+1)*size,(y+1)*size)
    for f in features:
        if f['kind'] == 'building':
            h = world_survey.fallback(f)
            roof = world_palette.roof(f)
            if h is not None or roof:
                f = f.copy()
                if h is not None:
                    f.update(survey_height_m=h, survey_source=world_survey.LABEL)
                if roof:
                    f['roof_swatch'] = roof
            yield f
            continue
        if f['kind'] not in ('water','vegetation') or not f.get('geometry'):
            yield f;continue
        points=f['points']; bounds=(min(p[0] for p in points),min(p[1] for p in points),max(p[0] for p in points),max(p[1] for p in points))
        if len(points)<2000 and max(bounds[2]-bounds[0],bounds[3]-bounds[1])<size*4:
            yield f;continue
        geometry=shape(f['geometry']).intersection(cell)
        parts=list(geometry.geoms) if hasattr(geometry,'geoms') else [geometry]
        for i,part in enumerate(parts):
            if part.is_empty or part.geom_type not in ('Polygon','LineString','Point'):continue
            pts=list(part.exterior.coords) if part.geom_type=='Polygon' else list(part.coords)
            yield {**f,'id':f['id']+'@'+cid+':'+str(i),'source_id':f['id'],'points':pts,'geometry':mapping(part)}

def read_chunk(snapshot, cid, render=False):
    with closing(database(snapshot)) as db:
        row=db.execute('SELECT count,hash FROM chunks WHERE id=?',(cid,)).fetchone()
        if row is None: return None
        features=[]
        hashes=[]
        for payload,digest in db.execute('SELECT f.payload,f.hash FROM membership m JOIN features f ON f.id=m.feature WHERE m.chunk=? ORDER BY f.id',(cid,)):
            raw=zlib.decompress(payload)
            if hashlib.sha256(raw).hexdigest()!=digest: raise ValueError('Chunk feature integrity failure')
            features.append(json.loads(raw)); hashes.append(digest)
        if len(features)!=row[0] or hashlib.sha256(encode(hashes)).hexdigest()!=row[1]:
            raise ValueError('Chunk membership integrity failure')
        return {'id':cid,'features':list(render_features(features,cid)) if render else features,'hash':row[1]}
