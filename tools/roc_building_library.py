#!/usr/bin/env python3
"""Build an offline, editable glTF library from a pinned Rochester snapshot."""
import argparse
import csv
from collections import defaultdict
from contextlib import closing
from functools import lru_cache
import hashlib
import json
import math
import os
from pathlib import Path
import re
import struct
import sys
from zipfile import ZipFile, ZIP_DEFLATED
import zlib
from array import array

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import world_store as store
from tools.roc_facade_coverage import inventory
from shapely import constrained_delaunay_triangles, make_valid, orient_polygons, remove_repeated_points
from shapely.geometry import Polygon, shape

ESTIMATE = 'automatic estimate'
PALETTES = {
    'brick': ['#8d5042', '#754b3d', '#a87958'], 'stone': ['#a99576', '#c8b391'],
    'concrete': ['#9d9a90', '#b5aea0'], 'siding': ['#bec1af', '#cdb99b', '#9da6a8', '#a38c79'],
    'metal': ['#827f74', '#8b989d'], 'glass': ['#556b77', '#73808a'],
    'stucco': ['#b4a690', '#cec0a1'],
}
COLORS = dict(white='#f1eee5', grey='#a7a6a1', gray='#a7a6a1', brown='#8b6a57', tan='#c8ac88',
              black='#464746', red='#9e584b', beige='#cfb799', yellow='#e2cb91', blue='#8096a9', green='#8a9a7d')
ALIASES = dict(limestone='stone', sandstone='stone', steel='metal', wood='siding', vinyl='siding',
               plaster='stucco', concrete_block='concrete')
SERVICE = {'warehouse','industrial','service','garages','garage','shed','barn','storage_tank','hangar'}
HOUSE = {'house','residential','detached','semidetached_house','terrace','bungalow','farm'}
RETAIL = {'retail','commercial','supermarket','kiosk'}
ATTRIBUTION = 'Footprints and available building tags: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright (ODbL). Meshes are estimated exteriors, not surveyed or photo-verified. No third-party imagery is included.'


# Meters per repeat. Patterns are intentionally generic; mapped colors stay authoritative.
WALL_REPEAT = {'brick': (1.0,.64), 'stone': (2.4,1.2), 'concrete': (1.8,.9),
               'siding': (1.3,.72), 'metal': (.84,1.4), 'stucco': (1.4,1.4)}


@lru_cache(maxsize=len(WALL_REPEAT))
def wall_finish(kind):
    """Generate a compact, seamless grayscale PNG with no external imagery."""
    def chunk(name, data):
        return (struct.pack('>I',len(data)) + name + data +
                struct.pack('>I',zlib.crc32(name+data)))
    size=32
    rows=bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            grain=((x*13+y*17+(x*y)%19)%13)-6
            if kind in {'brick','stone','concrete'}:
                pitch=4 if kind=='brick' else 8
                xx=(x+(y//pitch%2)*4)%size
                unit=((xx//8)*7+(y//pitch)*11)%19
                value=174 if y%pitch==0 or xx%8==0 else 231+unit
            elif kind=='siding':
                value={0:161,1:218,2:248}.get(y%8,244)
            elif kind=='metal':
                value={0:171,1:218,2:250}.get(x%8,240)
            else:
                value=242
            rows.append(min(255,value+grain))
    return (b'\x89PNG\r\n\x1a\n' +
            chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,0,0,0,0)) +
            chunk(b'IDAT',zlib.compress(rows,9)) + chunk(b'IEND',b''))


def number(t, default=0):
    try:
        v = float(t)
        return v if math.isfinite(v) else default
    except (ValueError, TypeError):
        return default


def material(b):
    tags = b.get('tags') or {}
    kind = tags.get('building', '')
    h = number(b.get('height_m'), 6)
    mat = tags.get('building:material')
    mat = ALIASES.get(mat, mat)
    if mat not in PALETTES:
        mat = 'metal' if kind in SERVICE else 'siding' if kind in HOUSE else 'glass' if h >= 45 else 'brick'
    mapped = str(tags.get('building:colour') or b.get('color') or '').lower().strip()
    mapped = COLORS.get(mapped, mapped)
    if not re.fullmatch(r'#[0-9a-f]{6}', mapped):
        mapped = None
    return mat, tags, kind, mapped


def rgb(c):
    return tuple((v / 12.92 if v <= .04045 else ((v+.055)/1.055)**2.4)
                 for v in (int(c[i:i+2],16)/255 for i in (1,3,5)))


def polys(geo):
    if geo.geom_type == 'Polygon':
        if geo.area > 0:
            yield geo
    elif hasattr(geo, 'geoms'):
        for sub in geo.geoms:
            yield from polys(sub)


class Mesh:
    def __init__(self):
        self.parts = defaultdict(list)
        self.uv = defaultdict(list)
        self.finishes = {}

    def tri(self, material, a, b, c):
        self.parts[material].extend((*a,*b,*c))

    def quad(self, material, a, b, c, d, uv=None):
        self.tri(material, a, b, c)
        self.tri(material, a, c, d)
        if uv:
            for i in (0,1,2,0,2,3):
                self.uv[material].extend(uv[i])


def build_mesh(building, items, origin):
    shell = Mesh()
    seed = int.from_bytes(hashlib.sha256(building.encode()).digest()[:4], 'big')
    swatches = [
        ('Exterior', '#a87958'), ('Roof', '#53514b'), ('Glass', '#2b4251'),
        ('Trim', '#aca390'), ('Foundation', '#746f63'), ('Door', '#373a3c'),
        ('Opening shadow', '#20272a'), ('Hardware', '#676a64'),
        ('Dark trim', '#494947'), ('Alternate glazing', '#40515a'),
    ]
    triangles = 0
    for part_no, b in enumerate(items, 1):
        mat, tags, kind, mapped = material(b)
        m = len(swatches)
        swatches.append((f'{mat.title()} Wall {part_no}', mapped or PALETTES[mat][seed % len(PALETTES[mat])]))
        if mat in WALL_REPEAT:
            shell.finishes[m]=mat
        raw_h = number(b.get('height_m'), 6)
        h = max(1.0, raw_h)
        lo = min(h-.75, max(0,number(tags.get('min_height'))))
        level_hint = number(tags.get('building:levels'))
        levels = min(55, max(1, round(level_hint if 0 < level_hint <= 80 else (h-lo)/3.35)))
        floor = (h-lo)/levels
        service = kind in SERVICE
        retail = not service and (kind in RETAIL or bool(tags.get('shop') not in (None,'','no','vacant')))
        g = shape(b['geometry']) if b.get('geometry') else Polygon(b['points'])
        for polygon in polys(orient_polygons(make_valid(remove_repeated_points(g)))):
            for tri in polys(constrained_delaunay_triangles(polygon)):
                # In Y-up glTF, map north is -Z. CCW map cap faces up.
                coords = list(orient_polygons(tri).exterior.coords)[:3]
                verts = [(x-origin[0],h,origin[1]-y) for x,y in coords]
                shell.tri(1,*verts)
                shell.tri(4,*[(x,lo,z) for x,_,z in reversed(verts)])
                triangles += 1
            edges = list(zip(list(polygon.exterior.coords)[:-1],list(polygon.exterior.coords)[1:]))
            front = max(range(len(edges)),key=lambda i:math.dist(*edges[i]))
            for ring_no, ring in enumerate([polygon.exterior, *polygon.interiors]):
                points = list(ring.coords)
                for edge_no,(a,bp) in enumerate(zip(points,points[1:])):
                    length = math.dist(a,bp)
                    if length <= 1.e-7:
                        continue
                    ux,uy=(bp[0]-a[0])/length,(bp[1]-a[1])/length
                    def p(x, z, off=0.):
                        return (a[0]-origin[0]+ux*x+uy*off,z,origin[1]-a[1]-uy*x+ux*off)
                    def face(mi,l,r,bot,top,off=0.):
                        shell.quad(mi,p(l,bot,off),p(r,bot,off),p(r,top,off),p(l,top,off))
                    def trim(mi,l,r,bot,top,offset,depth):
                        # Face plus exposed sides. No buried back face.
                        face(mi,l,r,bot,top,offset+depth)
                        shell.quad(mi,p(l,bot,offset),p(l,bot,offset+depth),p(l,top,offset+depth),p(l,top,offset))
                        shell.quad(mi,p(r,bot,offset+depth),p(r,bot,offset),p(r,top,offset),p(r,top,offset+depth))
                        shell.quad(mi,p(l,top,offset+depth),p(r,top,offset+depth),p(r,top,offset),p(l,top,offset))
                        shell.quad(mi,p(l,bot,offset),p(r,bot,offset),p(r,bot,offset+depth),p(l,bot,offset+depth))
                    base = min(h, lo+.28)
                    face(4,0,length,lo,base)
                    if h > base:
                        if m in shell.finishes:
                            u,v=WALL_REPEAT[mat]
                            phase=(seed%127)/127
                            shell.quad(m,p(0,base),p(length,base),p(length,h),p(0,h),
                                      uv=((phase,-base/v),(phase+length/u,-base/v),
                                          (phase+length/u,-h/v),(phase,-h/v)))
                        else:
                            face(m,0,length,base,h)
                    if length > .9:
                        if h-lo >= 4.5 and not service:
                            trim(3,.01,length-.01,h-.18,h-.075,0,.09)
                        else:
                            face(8,0,length,h-.09,h-.015,.025)
                    if ring_no or length < 1.65 or floor < 1.7:
                        continue
                    # Longest outer wall is a modeling assumption, not a verified street frontage.
                    isfront = edge_no == front and lo <= .25
                    if service:
                        if isfront and length >= 4.5 and h > 2.9:
                            w=min(3.4,length*.45); x=length/2
                            left,right=x-w/2,x+w/2
                            top=min(h-.24,lo+2.73)
                            face(6,left-.075,right+.075,lo+.19,top+.08,.025)
                            face(5,left,right,lo+.20,top,.038)
                            for i in range(1,9):
                                z=lo+.20+(top-lo-.20)*i/9
                                face(7,left+.035,right-.035,z,z+.020,.043)
                            for e in (left,right):
                                trim(8,e-.042,e+.042,lo+.20,top+.05,.026,.047)
                        continue
                    columns=max(1,min(12,round(length/(3.4 if retail else 2.95))))
                    stride=length/columns
                    for level in range(levels):
                        z=lo+level*floor
                        glazing=retail and isfront and level==0
                        door_index=columns//2 if isfront and level==0 and length >= 3.5 else -1
                        for col in range(columns):
                            cx=stride*(col+.5)
                            door=col==door_index
                            w=(1.0 if door else min(2.65 if glazing else 1.47,stride*(.82 if glazing else .58)))
                            bot=z+(.22 if door else .37 if glazing else floor*.34)
                            top=z+min(floor-.12,2.22 if door else floor*.81)
                            if top-bot <= .30:
                                continue
                            left,right=cx-w/2,cx+w/2
                            border=.055 if glazing else .065
                            edge=8 if mat=='glass' else 3
                            face(6,left-border,right+border,bot-border,top+border,.027)
                            face((5 if door and not glazing else
                                  9 if (seed+col*5+level*3+edge_no)%7==0 else 2),
                                 left,right,bot,top,.036)
                            for e in (left,right):
                                face(edge,e-border,e+.038,bot-border,top+border,.063)
                            face(edge,left,right,top-.037,top+border,.063)
                            if door:
                                face(7,right-.16,right-.09,bot+.77,bot+.82,.073)
                            elif glazing:
                                face(edge,cx-.023,cx+.023,bot,top,.066)
                                face(edge,left,right,bot+.09,bot+.145,.065)
                            else:
                                trim(edge,left-.09,right+.09,bot-.052,bot+.014,.019,.11)
                                if w>.61:
                                    mid=bot+(top-bot)*.53
                                    face(edge,left,right,mid-.019,mid+.019,.058)
                                    if mat=='siding':
                                        face(edge,cx-.016,cx+.016,mid,top,.056)
                            if not door and not glazing and mat in {'brick','stone'}:
                                face(3,left-.04,right+.04,top+border,top+border+.05,.037)
    if not triangles:
        raise ValueError(f'No usable mapped footprint for {building}')
    return shell, swatches


def glb(asset_id, shape_data, color_table, extras):
    materials=[]
    for name,color in color_table:
        materials.append(dict(name=name,pbrMetallicRoughness=dict(baseColorFactor=[*rgb(color),1],
                    roughnessFactor=.32 if name in {'Glass','Alternate glazing'} else .86, metallicFactor=0)))
    bin_data=bytearray()
    images=[]; textures=[]; finishes={}
    attrs=[]; views=[]; meshes=[]; nodes=[dict(name=asset_id,children=[],extras=extras)]
    for key, xyz in sorted(shape_data.parts.items()):
        if not xyz:
            continue
        payload=array('f',xyz)
        if sys.byteorder != 'little':
            payload.byteswap()
        data=payload.tobytes()
        idx=len(attrs)
        mins=[min(xyz[i::3]) for i in range(3)]
        maxs=[max(xyz[i::3]) for i in range(3)]
        attrs.append(dict(bufferView=idx,componentType=5126,count=len(xyz)//3,type='VEC3',min=mins,max=maxs))
        views.append(dict(buffer=0,byteOffset=len(bin_data),byteLength=len(data),target=34962))
        bin_data.extend(data)
        attributes=dict(POSITION=idx)
        if key in shape_data.finishes:
            uv=shape_data.uv[key]
            if len(uv)*3!=len(xyz)*2:
                raise ValueError(f'Incomplete wall UVs: {asset_id}')
            payload=array('f',uv)
            if sys.byteorder != 'little':
                payload.byteswap()
            attributes['TEXCOORD_0']=len(attrs)
            attrs.append(dict(bufferView=len(views),componentType=5126,count=len(uv)//2,type='VEC2'))
            views.append(dict(buffer=0,byteOffset=len(bin_data),byteLength=len(uv)*4,target=34962))
            bin_data.extend(payload.tobytes())
            finish=shape_data.finishes[key]
            if finish not in finishes:
                png=wall_finish(finish)
                images.append(dict(bufferView=len(views),mimeType='image/png',name=finish+' surface'))
                views.append(dict(buffer=0,byteOffset=len(bin_data),byteLength=len(png)))
                bin_data.extend(png)
                bin_data.extend(b'\x00'*((-len(bin_data))%4))
                finishes[finish]=len(textures)
                textures.append(dict(source=len(images)-1,sampler=0))
            materials[key]['pbrMetallicRoughness']['baseColorTexture']=dict(index=finishes[finish])
        meshes.append(dict(name=materials[key]['name'],primitives=[dict(attributes=attributes,material=key,mode=4)]))
        nodes[0]['children'].append(len(nodes))
        nodes.append(dict(name=materials[key]['name'],mesh=len(meshes)-1))
    spec=dict(asset=dict(version='2.0',generator='ROC Bottom Rochester exterior library',copyright=ATTRIBUTION),
              scene=0,scenes=[dict(nodes=[0])],nodes=nodes,meshes=meshes,materials=materials,
              accessors=attrs,bufferViews=views,buffers=[dict(byteLength=len(bin_data))])
    if textures:
        spec.update(images=images,textures=textures,samplers=[dict(wrapS=10497,wrapT=10497,magFilter=9729,minFilter=9987)])
    encoded=json.dumps(spec,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    encoded+=b' '*((-len(encoded))%4)
    return struct.pack('<4sII I4s',b'glTF',2,28+len(encoded)+len(bin_data),len(encoded),b'JSON')+encoded+struct.pack('<I4s',len(bin_data),b'BIN\x00')+bin_data


def inputs(snapshot, keys):
    rows=defaultdict(list)
    with closing(store.database(snapshot)) as db:
        for fid,payload,digest in db.execute("SELECT id,payload,hash FROM features WHERE kind='building' ORDER BY id"):
            raw=zlib.decompress(payload)
            b=json.loads(raw)
            asset=b.get('asset_key') or fid
            if asset in keys:
                if hashlib.sha256(raw).hexdigest()!=digest:
                    raise ValueError(f'Invalid footprint payload: {fid}')
                rows[asset].append(b)
    return rows


def asset_record(snapshot,id_, items):
    if not re.fullmatch(r'[A-Za-z0-9_.-]+',id_) or id_ in {'.','..'}:
        raise ValueError(f'Unsafe asset identifier {id_!r}')
    g=shape(items[0]['geometry']) if items[0].get('geometry') else Polygon(items[0]['points'])
    x,y=g.representative_point().coords[0]
    origin=(round(x,3),round(y,3))
    chunk=store.chunk_id(*origin).replace(':','_')
    path=f'buildings/{chunk}/{id_}.glb'
    names=sorted({b['name'] for b in items if b.get('name')})
    addresses=set(); kinds=set(); statuses=set()
    for b in items:
        tags=b.get('tags') or {}
        addr=' '.join(str(tags[k]) for k in ('addr:housenumber','addr:street') if tags.get(k))
        if addr: addresses.add(addr)
        kinds.add(tags.get('building') or 'building')
        statuses.add(b.get('height_status') or 'unknown')
    meta=dict(id=id_, path=path, names=names, addresses=sorted(addresses), types=sorted(kinds),
              east_north_m=origin, snapshot=snapshot, parts=len(items), height_status=sorted(statuses),
              accuracy='Estimated exterior; footprint mapped, wall details not photo-verified.')
    shell,swatches=build_mesh(id_,items,origin)
    meta['detail_revision']='V2 procedural finish'
    meta['triangles']=sum(len(v)//9 for v in shell.parts.values())
    return meta, glb(id_,shell,swatches,meta)


def export(dest, snapshot, place='Rochester', expect=None):
    summary,coverage=inventory(snapshot,place)
    keys={k for k,v in coverage.items() if v['evidence']==ESTIMATE}
    if expect is not None and len(keys)!=expect:
        raise ValueError(f'Expected {expect:,} estimates; found {len(keys):,} in {snapshot}. Nothing written.')
    buckets=inputs(snapshot,keys)
    if set(buckets)!=keys:
        raise ValueError(f'Missing building payloads: {sorted(keys-set(buckets))[:10]}')
    dest=dest.resolve()
    if dest.exists():
        raise FileExistsError(f'Output already exists: {dest}')
    records=[]
    tmp=dest.with_name('.'+dest.name+'.partial')
    if tmp.exists():
        raise FileExistsError(f'Partial output already exists: {tmp}')
    try:
        with tmp.open('xb') as out, ZipFile(out,'w',ZIP_DEFLATED,compresslevel=5) as z:
            for id_ in sorted(keys):
                info,data=asset_record(snapshot,id_,buckets[id_])
                z.writestr(info['path'],data)
                records.append(info)
            report=dict(summary,editable_exteriors=len(records),detail_revision='V2 procedural finish',
                        protected_building_ids=sorted(set(coverage)-keys),attribution=ATTRIBUTION)
            # Include the corresponding mapped geometry and tags used to make these meshes.
            # Keep the source database separable from the generated assets.
            with z.open('source/mapped-building-inputs.jsonl','w') as raw_out:
                for asset_id in sorted(keys):
                    for b in buckets[asset_id]:
                        source={k:b[k] for k in ('id','asset_key','geometry','points','name','tags',
                                                 'height_m','height_status','accuracy','color') if k in b}
                        raw_out.write((json.dumps(source,ensure_ascii=False,separators=(',',':'))+'\n').encode())
            z.writestr('source/README.txt', f'{ATTRIBUTION}\nDatabase: ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/.\nCoordinates: {store.CRS} meters offset from projected lon/lat {store.ORIGIN}. Snapshot: {snapshot}.\n')
            z.writestr('manifest.json',json.dumps(dict(report=report,buildings=records),ensure_ascii=False,separators=(',',':')))
            import io
            table=io.StringIO()
            writer=csv.writer(table)
            writer.writerow(['Building ID','Mapped address','Name','Type','GLB file','Evidence'])
            def csv_text(value):
                return "'"+value if value.startswith(('=','+','-','@','\t','\r')) else value
            for r in records:
                writer.writerow([r['id'],csv_text(' / '.join(r['addresses'])),csv_text(' / '.join(r['names'])),
                                 csv_text(' / '.join(r['types'])),r['path'],r['accuracy']])
            z.writestr('buildings.csv',table.getvalue().encode('utf-8-sig'))
            # Embed the manifest so search works offline even under file://.
            index=(ROOT/'tools'/'roc_building_library_index.html').read_text(encoding='utf-8')
            safe_json=json.dumps([dict(id=r['id'],p=r['path'],a=' / '.join(r['addresses']),
                               n=' / '.join(r['names']),t=' / '.join(r['types'])) for r in records],ensure_ascii=False)
            z.writestr('OPEN-ASSET-LIBRARY.html',index.replace('/*BUILDINGS_JSON*/null',safe_json.replace('<','\\u003c')))
            z.writestr('START-HERE.txt', f'ROC Bottom | Editable Rochester Exteriors\n\n{len(records):,} GLB building exteriors. Extract the entire ZIP, then open OPEN-ASSET-LIBRARY.html. Search by name, mapped address, type, or ID. In Blender select File > Import > glTF 2.0 and open the building GLB. The GLB origin and placement coordinates are in manifest.json; the editor can change one building without changing another. Do not load the entire library as one scene.\n\n{len(coverage)-len(keys)} existing protected IDs were not exported or replaced. Buildings without addresses in the map remain searchable by ID or type. This package does not change the browser game or Unreal level; it is an exterior asset library. V2 adds generic material patterns, opening shadows, dimensional ledges and trim, and industrial door detailing. These are estimates, not photo-verified designs. Interiors are not included.\n\n{ATTRIBUTION}\n')
        # Hard link fails (rather than overwriting) if another build has completed.
        os.link(tmp,dest)
    finally:
        tmp.unlink(missing_ok=True)
    return report


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--snapshot')
    ap.add_argument('--expect',type=int)
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    snapshot=args.snapshot or store.active()
    if not snapshot:
        ap.error('No active world snapshot.')
    print(json.dumps(export(args.output,snapshot,expect=args.expect),indent=2))
