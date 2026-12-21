"""Build licensed local Sibley materials. Run from the repo with python -m tools.sibley_photos."""
from hashlib import sha256
from io import BytesIO
import json
import threading
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image
from tools.roc_video_facades import homography
import world_facades

SOURCES = {
    'south': ('SibleyBuildingAndTowerFromParcel5.jpg', 'DanielPenfield', '2019-09-27',
              '28c7339a9836cd5004354f9d26390434d858d675e19324fc1b8bb22b1cae4b7e', '4.0'),
    'east': ('Liberty_Pole%2C_Rochester_NY.jpg', 'Matthew Lim Photography', '2020-02-08',
             '8aeeed13438beb318d735566394a195a807c27ae3371ae52bbed3e078d3f3aad', '4.0'),
    'main': ('Sibley%27s%2C_Lindsay_and_Curr_Building_%28Sibley_Square%29%2C_Main_Street_and_Clinton_Avenue%2C_Rochester%2C_NY_%2854420833679%29.jpg',
             'Warren LeMay', '2024-04-09',
             'eebfadd1fa35aa04ead874c5ba2c6fb61958a389ac3819268061c24bb5bccdf8', '2.0')
}


SOURCES['clinton'] = SOURCES['main']


def project(im, corners, size):
    w, h = size
    transform = homography(corners, [(0, 0), (w, 0), (w, h), (0, h)])
    return im.transform(size, Image.Transform.PERSPECTIVE, transform, Image.Resampling.BICUBIC)


def bake(side, data):
    if sha256(data).hexdigest() != SOURCES[side][3]:
        raise ValueError('Source changed. Review the licence and corner registration before rebuilding.')
    im = Image.open(BytesIO(data)).convert('RGB')
    if side == 'south':
        # Four bays on the tower return. Use a clear row above the trees at ground level.
        atlas = project(im, [(324,202),(475,144),(476,515),(317,523)], (320,660))
        atlas.paste(atlas.crop((0,300,320,360)), (0,600))
        return atlas
    if side == 'clinton':
        west = project(im, [(x*im.width/1008,y*im.width/1008) for x,y in
                            [(124,243),(185,154),(182,552),(119,573)]], (320,1080))
        # Exclude the foreground cable in the bottom row.
        west.paste(west.crop((0,270,320,540)), (0,810))
        return west
    if side == 'main':
        # One bay, three clear rows above traffic lights. Reuse a row behind the flag.
        tile = project(im, [(x*im.width/1008,y*im.width/1008) for x,y in
                            [(198,153),(373,238),(373,502),(198,464)]], (800,1200))
        result = Image.new('RGB', (800,1600))
        # Do not tile a single tenant's paper notice across the entire wing.
        tile.paste(tile.crop((300,140,510,308)), (300,540))
        result.paste(tile)
        result.paste(tile.crop((0,0,800,400)), (0,1200))
        return result
    # East elevation. Preserve individual bays except the pole, wires and traffic hardware.
    atlas = project(im, [(586,432),(1461,422),(1517,1086),(501,1074)], (1000,770))
    clean = atlas.copy()
    for row in range(11):
        for col in range(10):
            if col in (3,4,5,6) or row >= 7:
                x = [8,1,2,0,7,2,8,1,9,7][col] * 100
                y = (row if row < 7 else [5,3,6,4][row-7]) * 70
                atlas.paste(clean.crop((x,y,x+100,y+70)), (col*100,row*70))
    return atlas


def install(cache=None):
    prepared = {}
    credits = {}
    fetched = {}
    for side, (name, author, date, digest, version) in SOURCES.items():
        if digest in fetched:
            data = fetched[digest]
        elif cache:
            data = (Path(cache) / (side + '.jpg')).read_bytes()
        else:
            prefix = 'thumb/c/c7/' if side == 'south' else '4/49/'
            url = 'https://upload.wikimedia.org/wikipedia/commons/' + prefix + name
            if side == 'south':
                url += '/960px-' + name
            req = Request(url, headers={'User-Agent':'ROC-Bottom/1.0 (https://github.com/cdoherty21/ROC_Bottom)'})
            with urlopen(req, timeout=40) as response:
                data = response.read(9000000)
        fetched[digest] = data
        prepared[side] = bake(side, data)
        credits[side] = dict(author=author, date=date, source='https://commons.wikimedia.org/wiki/File:'+name,
            license='https://creativecommons.org/licenses/by-sa/'+version+'/', sha256=digest,
            changes='Perspective rectification and repeated unobstructed window bays. Approximate. Camera pose unsurveyed.',
            building='osm-way-108356292')
    for side, tile in prepared.items():
        path = world_facades.tile_path('sibley_2026_' + side)
        path.parent.mkdir(parents=True, exist_ok=True)
        temp = path.with_suffix('.tmp')
        tile.save(temp, format='JPEG', quality=94, subsampling=0)
        temp.replace(path)
    (path.parent / 'sibley_credits.json').write_text(json.dumps(credits, indent=2), encoding='utf8')
    print('Installed Sibley upper walls in', path.parent)


_lock = threading.Lock()
_running = False
_error = None


def status():
    with _lock:
        if _running:
            return {'state': 'running'}
        if _error:
            return {'state': 'error', 'error': _error}
        ready = all(world_facades.tile_path('sibley_2026_' + s).is_file() for s in SOURCES)
        return {'state': 'installed' if ready else 'available'}


def _run():
    global _running, _error
    try:
        install()
    except Exception as exc:
        with _lock:
            _error = 'Could not install Sibley photos. Check the connection or use the offline pack. ' + type(exc).__name__
    finally:
        with _lock:
            _running = False


def start():
    global _running, _error
    with _lock:
        if not _running:
            _running, _error = True, None
            threading.Thread(target=_run, daemon=True).start()
    return status()


if __name__ == '__main__':
    install()
