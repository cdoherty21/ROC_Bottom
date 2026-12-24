"""Build the Rochester street asset kit (tools/roc_street) into game-ready street furniture.

tools/roc_street/build.py is a Blender script. It models 33 street props: lamps, benches, paired bins, bike
racks, hydrants, manholes, catch basins, cabinets, wood poles, pay stations and more. They use shared PBR
maps (albedo, normal, ORM) from tools/roc_street/maps.py. This module:

1. generates the maps with Studio's own Python (NumPy + Pillow; SciPy optional);
2. runs build.py in Blender (devtools.find_blender) or, without Blender, in a Python that has the ``bpy``
   module (ROC_BPY_PYTHON, used in the cloud container);
3. repacks Rochester_Props.glb for the browser: textures shrunk to at most 1024 px, albedo as JPEG;
4. writes ROOT/props/rochester_street/props.glb and kit.json.

Only the PROPS are used in the game. The kit's own 90 m sample street (sockets, markings, simulated
depressions) is an illustration, not a survey, so it never enters the measured world. The game places
the props where Mapillary or OpenStreetMap saw street furniture (world_furniture.py) and on the existing lamp
line. Shapes and colours are design approximations of Rochester hardware, not identified models.

Run it from the command line:  python world_street_kit.py [--force]
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import shutil
import struct
import subprocess
import sys
import time
from pathlib import Path

import world_store as store

KIT_VERSION = 1
SOURCE = Path(__file__).resolve().parent / 'tools' / 'roc_street'
SOURCE_FILES = ('build.py', 'layout.py', 'maps.py', 'downtown.json')
MAX_TEXTURE = 1024
# Game furniture role -> kit prop (node name in Rochester_Props.glb). A role the kit does not cover keeps
# the Poly Haven model (world_props.PROPS) or the procedural fallback.
ROLES = {
    'lamp': 'lamp',             # post lamp; the glow head height in play3d is 4.15 m, the kit lamp is 4.43 m
    'bench': 'bench',
    'curb_tree': 'tree',
    'curb_planter': 'planter',
    'bin': 'bins',              # a paired trash and recycling bin (a mapped waste basket may be single)
    'hydrant': 'hydrant',       # yellow bonnet; the kit's white-bonnet variant is not used without evidence
    'bike_rack': 'rack',
    'manhole': 'manhole0', 'manhole_1': 'manhole1', 'manhole_2': 'manhole2',
    'utility_box': 'utility',
    'power_pole': 'woodpole',
    'drain': 'drain',           # curb catch basin
    'meter': 'pay',             # pay station (Mapillary "parking meter")
}
CREDIT = 'Rochester street kit (tools/roc_street): original procedural models and maps, made for ROC Bottom'


def kit_dir() -> Path:
    return store.ROOT / 'props' / 'rochester_street'


def source_hash() -> str:
    h = hashlib.sha256(f'kit-{KIT_VERSION}'.encode())
    for name in SOURCE_FILES:
        h.update(name.encode() + b'\0' + (SOURCE / name).read_bytes())
    return h.hexdigest()[:16]


def info() -> dict | None:
    try:
        return json.loads((kit_dir() / 'kit.json').read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return None


def ready() -> bool:
    meta = info()
    return bool(meta) and (kit_dir() / 'props.glb').is_file() and bool(meta.get('props'))


def current() -> bool:
    meta = info()
    return ready() and meta.get('source') == source_hash()


def roles() -> dict:
    """Served URLs per game role, as 'file#node', for the roles whose node is in the built kit."""
    meta = info() if ready() else None
    if not meta:
        return {}
    have = set(meta['props'])
    return {role: '/api/prop/rochester_street/props.glb#' + node for role, node in ROLES.items() if node in have}


# ------------------------------------------------------------------------------------- GLB repacking
def read_glb(data: bytes):
    magic, version, length = struct.unpack_from('<III', data, 0)
    if magic != 0x46546C67 or version != 2:
        raise ValueError('not a glTF 2.0 binary')
    jlen, jtype = struct.unpack_from('<II', data, 12)
    gltf = json.loads(data[20:20 + jlen])
    off = 20 + jlen
    blen, btype = struct.unpack_from('<II', data, off) if off < length else (0, 0)
    return gltf, data[off + 8:off + 8 + blen]


def write_glb(gltf: dict, binary: bytes) -> bytes:
    js = json.dumps(gltf, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    binary += b'\0' * (-len(binary) % 4)
    total = 12 + 8 + len(js) + 8 + len(binary)
    return (struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js
            + struct.pack('<II', len(binary), 0x004E4942) + binary)


def compact_glb(data: bytes, max_size: int = MAX_TEXTURE) -> tuple[bytes, dict]:
    """Shrink embedded images to max_size (albedo as JPEG, data maps as PNG) and repack the buffer."""
    from PIL import Image
    gltf, binary = read_glb(data)
    views = gltf.get('bufferViews', [])
    images = {img['bufferView']: img for img in gltf.get('images', []) if 'bufferView' in img}
    blobs, report = [], {}
    for i, v in enumerate(views):
        raw = binary[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        img = images.get(i)
        if img is not None:
            pic = Image.open(io.BytesIO(raw))
            pic.load()
            if max(pic.size) > max_size:
                k = max_size / max(pic.size)
                pic = pic.resize((max(1, round(pic.size[0] * k)), max(1, round(pic.size[1] * k))), Image.LANCZOS)
            out = io.BytesIO()
            name = img.get('name', '')
            if name.endswith('Albedo'):
                pic.convert('RGB').save(out, 'JPEG', quality=90, optimize=True)
                img['mimeType'] = 'image/jpeg'
            else:
                pic.save(out, 'PNG', optimize=True)
                img['mimeType'] = 'image/png'
            report[name or str(i)] = [list(pic.size), len(raw), out.tell()]
            raw = out.getvalue()
        blobs.append(raw)
    packed, offset = bytearray(), 0
    for v, raw in zip(views, blobs):
        pad = -len(packed) % 4
        packed += b'\0' * pad
        v['byteOffset'] = len(packed)
        v['byteLength'] = len(raw)
        packed += raw
    if gltf.get('buffers'):
        gltf['buffers'][0]['byteLength'] = len(packed)
    return write_glb(gltf, bytes(packed)), report


def prop_nodes(gltf: dict) -> list[str]:
    """Top-level named nodes (one per prop in Rochester_Props.glb)."""
    roots = gltf.get('scenes', [{}])[gltf.get('scene', 0)].get('nodes', [])
    return [gltf['nodes'][i].get('name') for i in roots if gltf['nodes'][i].get('name')]


# ---------------------------------------------------------------------------------------- building
BPY_RUNNER = ("import sys,os,runpy;s=os.path.abspath(sys.argv[1]);a=sys.argv[2:];"
              "sys.argv=['blender','-b','--factory-startup','--python-exit-code','1','-P',s,'--',*a];"
              "sys.path.insert(0,os.path.dirname(s));runpy.run_path(s,run_name='__main__')")


def blender_command(script: Path, args: list[str]) -> tuple[list[str], str]:
    import devtools
    blender = devtools.find_blender()
    if blender:
        return [blender, '-b', '--factory-startup', '--python-exit-code', '1', '-P', str(script), '--', *args], 'blender'
    bpy_python = os.environ.get('ROC_BPY_PYTHON')
    if bpy_python and Path(bpy_python).is_file():
        return [bpy_python, '-c', BPY_RUNNER, str(script), *args], 'bpy module'
    raise RuntimeError('Blender is not installed (or set ROC_BLENDER to blender.exe): the street kit needs it once.')


def build(progress=None, force: bool = False, timeout: int = 1800) -> dict:
    """Build the kit unless it is current. Returns kit.json's content."""
    say = progress or (lambda *a, **k: None)
    if current() and not force:
        return info()
    out = kit_dir()
    work = out / 'work'
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)
    for name in SOURCE_FILES:
        shutil.copy2(SOURCE / name, work / name)
    log = out / 'build.log'
    started = time.time()
    say('generating street kit surface maps', 0, 3)
    with open(log, 'wb') as fh:
        code = subprocess.call([sys.executable, str(work / 'maps.py'), str(work / 'maps')], cwd=work, stdout=fh, stderr=subprocess.STDOUT, timeout=timeout)
    if code:
        raise RuntimeError('street kit maps failed: ' + log.read_text(errors='replace')[-600:])
    say('modelling street props in Blender', 1, 3)
    cmd, runner = blender_command(work / 'build.py', ['--config', str(work / 'downtown.json'), '--out', str(work / 'output'), '--maps', str(work / 'maps'), '--glb'])
    with open(log, 'ab') as fh:
        code = subprocess.call(cmd, cwd=work, stdout=fh, stderr=subprocess.STDOUT, timeout=timeout)
    built = work / 'output' / 'Rochester_Props.glb'
    if code or not built.is_file():
        raise RuntimeError('street kit Blender build failed: ' + log.read_text(errors='replace')[-600:])
    say('packing street props for the game', 2, 3)
    raw = built.read_bytes()
    packed, report = compact_glb(raw)
    gltf, _ = read_glb(packed)
    props = prop_nodes(gltf)
    tmp = out / 'props.glb.part'
    tmp.write_bytes(packed)
    os.replace(tmp, out / 'props.glb')
    meta = {'version': KIT_VERSION, 'source': source_hash(), 'built': time.strftime('%Y-%m-%dT%H:%M:%S'),
            'seconds': round(time.time() - started, 1), 'runner': runner, 'props': props, 'roles': ROLES,
            'bytes': len(packed), 'blender_bytes': len(raw), 'textures': report, 'credit': CREDIT,
            'note': 'Original procedural designs that approximate Rochester street hardware; not identified '
                    'models. Positions come from Mapillary/OSM evidence in the game, not from the kit layout.'}
    (out / 'kit.json').write_text(json.dumps(meta, indent=1), encoding='utf-8')
    shutil.rmtree(work, ignore_errors=True)
    say('street kit ready', 3, 3)
    return meta


if __name__ == '__main__':
    result = build(lambda phase, done, total: print(f'{phase} ({done}/{total})', flush=True), force='--force' in sys.argv)
    print(json.dumps({k: result[k] for k in ('props', 'bytes', 'blender_bytes', 'seconds', 'runner')}, indent=1))
