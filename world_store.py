"""Immutable local world snapshots and indexed, stable chunk membership."""
import hashlib
import json
import math
import os
import shutil
import sqlite3
import uuid
import zlib
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(os.environ.get('ROC_WORLD_ROOT', Path(__file__).parent / 'data' / 'world')).resolve()
SIZE = 256
PIPELINE_VERSION = 1
CRS = 'EPSG:32618'
ORIGIN = (-77.596, 43.153)
BUDGET = int(os.environ.get('ROC_DISK_GIB', '20')) * 1024**3
PROFILES = {'Laptop': {'radius': 2, 'max_chunks': 36, 'ram_mb': 128}, 'Workstation': {'radius': 4, 'max_chunks': 100, 'ram_mb': 512}, 'Custom': {'radius': 2, 'max_chunks': 36, 'ram_mb': 128}}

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
    return sum(p.stat().st_size for p in ROOT.rglob('*') if p.is_file()) if ROOT.exists() else 0

def ensure_space(extra=0):
    ROOT.mkdir(parents=True, exist_ok=True)
    if used()+extra > BUDGET or shutil.disk_usage(ROOT).free < extra + 100*1024**2:
        raise ValueError('World storage budget or free disk space exceeded')

@contextmanager
def exclusive_build():
    ROOT.mkdir(parents=True,exist_ok=True)
    path=ROOT/'build.lock'
    with path.open('a+b') as lock:
        if lock.tell()==0: lock.write(b'0');lock.flush()
        lock.seek(0)
        try:
            if os.name=='nt':
                import msvcrt
                msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
            else:
                import fcntl
                fcntl.flock(lock.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
        except OSError as exc:
            raise ValueError('Another local world operation is running') from exc
        try:
            yield
        finally:
            if os.name=='nt':
                lock.seek(0);msvcrt.locking(lock.fileno(),msvcrt.LK_UNLCK,1)
            else: fcntl.flock(lock.fileno(),fcntl.LOCK_UN)

def active():
    p = ROOT/'active.json'
    return json.loads(p.read_text())['id'] if p.exists() else None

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
    tmp.write_bytes(encode({'id':snapshot}))
    os.replace(tmp,ROOT/'active.json')

def snapshots():
    return sorted(p.parent.name for p in (ROOT/'snapshots').glob('*/world.sqlite') if len(p.parent.name)==32)

def build(features, source, size=SIZE, progress=lambda *a:None, coverage=None):
    """Store full geometry once and reference it in every intersected grid cell."""
    if not 64 <= size <= 2048:
        raise ValueError('Chunk size must be between 64 and 2048 meters')
    ensure_space(64*1024)
    sid=uuid.uuid4().hex
    stage=ROOT/'snapshots'/('.'+sid)
    stage.mkdir(parents=True)
    path=stage/'world.sqlite'
    count=0
    skipped=0
    spawn=None
    try:
        with closing(sqlite3.connect(path)) as db:
            available=min(BUDGET-used(),shutil.disk_usage(ROOT).free-100*1024**2)
            page_size=db.execute("PRAGMA page_size").fetchone()[0]
            db.execute(f"PRAGMA max_page_count={max(1,available//page_size)}")
            db.executescript('''CREATE TABLE features(id TEXT PRIMARY KEY, payload BLOB, hash TEXT, kind TEXT);
            CREATE TABLE membership(chunk TEXT, feature TEXT, PRIMARY KEY(chunk,feature)) WITHOUT ROWID;
            CREATE TABLE chunks(id TEXT PRIMARY KEY, x INTEGER,y INTEGER, count INTEGER, hash TEXT);
            CREATE TABLE metadata(key TEXT PRIMARY KEY,value TEXT);
            ''')
            from shapely.geometry import box, shape, LineString, Polygon, Point
            from shapely.prepared import prep
            region=prep(coverage) if coverage is not None else None
            envelope=coverage.buffer(12) if coverage is not None else None
            envelope_prepared=prep(envelope) if envelope is not None else None
            for f in features:
                points=f['points']
                if not points: skipped+=1; continue
                geom=shape(f['geometry']) if f.get('geometry') else (Polygon(points) if f['kind']=='building' else LineString(points) if len(points)>1 else Point(points[0]))
                if geom.is_empty or not geom.is_valid: skipped+=1; continue
                if region is not None and not region.intersects(geom): continue
                raw=encode(f); digest=hashlib.sha256(raw).hexdigest()
                existing=db.execute('SELECT hash FROM features WHERE id=?',(f['id'],)).fetchone()
                if existing:
                    if existing[0]!=digest: raise ValueError('Conflicting feature ID '+f['id'])
                    continue
                db.execute('INSERT INTO features VALUES (?,?,?,?)',(f['id'],zlib.compress(raw),digest,f['kind']))
                membership_geom=geom.intersection(envelope) if envelope is not None and not envelope_prepared.covers(geom) else geom
                if membership_geom.is_empty: continue
                a,b,c,d=membership_geom.bounds
                for x in range(math.floor((a-12)/size),math.floor((c+12)/size)+1):
                    for y in range(math.floor((b-12)/size),math.floor((d+12)/size)+1):
                        if membership_geom.intersects(box(x*size-12,y*size-12,(x+1)*size+12,(y+1)*size+12)):
                            db.execute('INSERT INTO membership VALUES (?,?)',(f'{size}:{x}:{y}',f['id']))
                if f['kind']=='road' and f.get('tags',{}).get('highway') in ('residential','secondary','tertiary','primary','unclassified'):
                    p,q=points[0],points[1]; candidate=[(p[0]+q[0])/2,(p[1]+q[1])/2]
                    if spawn is None or math.hypot(*candidate)<math.hypot(*spawn): spawn=candidate
                count+=1
                if count%5000==0:
                    db.commit(); ensure_space(); progress('reconstructing',count)
            progress('validating features',count)
            if spawn is None: raise ValueError('No playable road data; previous snapshot retained')
            ids={row[0] for row in db.execute('SELECT DISTINCT chunk FROM membership')}
            if coverage is not None:
                a,b,c,d=coverage.bounds
                for x in range(math.floor(a/size),math.floor(c/size)+1):
                    for y in range(math.floor(b/size),math.floor(d/size)+1):
                        if region.intersects(box(x*size,y*size,(x+1)*size,(y+1)*size)): ids.add(f'{size}:{x}:{y}')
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
            meta={'id':sid,'pipeline_version':PIPELINE_VERSION,'created_at':now(),'source':source,'size':size,'crs':CRS,'origin_lon_lat':ORIGIN,'units':'meters; Unreal centimeters = meters * 100','spawn':spawn,'feature_count':count,'skipped_geometry':skipped,'chunk_count':len(ids),'changed_chunks':changed,'removed_chunks':len(old.keys()-ids),'coverage':'county boundary' if coverage is not None else 'partial','appearance':'placeholder; verified imagery unavailable','asset_registry':'separate assets keyed by stable asset_key; not generated by snapshot job'}
            db.executemany('INSERT INTO metadata VALUES (?,?)',[(k,json.dumps(v)) for k,v in meta.items()])
            db.commit()
            if db.execute('PRAGMA quick_check').fetchone()[0]!='ok': raise ValueError('Invalid snapshot database')
        ensure_space()
        progress('activating snapshot',count)
        stage.rename(stage.with_name(sid)); activate(sid)
        return meta
    except BaseException:
        shutil.rmtree(stage,ignore_errors=True)
        raise

def manifest(snapshot=None):
    snapshot=snapshot or active()
    if not snapshot: return None
    with closing(database(snapshot)) as db:
        meta={k:json.loads(v) for k,v in db.execute('SELECT key,value FROM metadata')}
        meta['chunks']=[{'id':i,'x':x,'y':y,'count':n,'hash':h} for i,x,y,n,h in db.execute('SELECT * FROM chunks')]
    return meta

def read_chunk(snapshot, cid):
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
        return {'id':cid,'features':features,'hash':row[1]}
