"""Match roof finishes to local NY State aerial reference. No images are exported."""
from functools import lru_cache
import json
from pathlib import Path

from world_survey import signature

# Original game swatches. Values are estimates of appearance under daylight.
SWATCHES = ('#343339', '#46474b', '#56575a', '#686968', '#807f7a', '#999893',
            '#b8b7b2', '#dddcd6', '#765548', '#a25840', '#506159', '#52637a',
            '#6b5c52', '#958371', '#413933', '#815d55')
FILE = Path(__file__).with_name('rochester_roof_finishes.json')


@lru_cache(maxsize=1)
def finishes():
    if not FILE.exists():
        return {}
    return json.loads(FILE.read_text(encoding='utf8'))['finishes']


def roof(f):
    if not f.get('geometry') or (f.get('tags') or {}).get('roof:colour'):
        return None
    index = finishes().get(signature(f))
    return SWATCHES[index] if index is not None else None


def classify(samples):
    """Reject foliage, dark shadows, mixed surfaces and very small samples."""
    import numpy as np
    if len(samples) < 9:
        return None
    r, g, b = samples.T.astype(float)
    ok = (g > 27) & (g < 250) & ~((g > r * 1.12) & (g > b * 1.06))
    if ok.sum() < max(9, len(samples) * .58):
        return None
    colour = np.median(samples[ok], axis=0)
    if np.median(np.linalg.norm(samples[ok] - colour, axis=1)) > 49:
        return None
    # Temper the cool atmospheric cast of this regional ortho mosaic.
    target = colour * [1.03, 1, .93]
    swatches = np.array([list(bytes.fromhex(c[1:])) for c in SWATCHES])
    return int(np.linalg.norm(swatches - target, axis=1).argmin())


def build(features, directory):
    """Read 4096 m squares in ROC coordinates. Names use the SW chunk index."""
    from collections import defaultdict
    import numpy as np
    from PIL import Image
    from shapely import contains_xy
    from shapely.geometry import shape
    from math import floor
    groups = defaultdict(list)
    for f in features:
        if (f.get('tags') or {}).get('roof:colour'):
            continue
        p = shape(f['geometry'])
        if p.is_empty or not p.is_valid:
            continue
        x, y = p.centroid.coords[0]
        groups[tuple(16 * floor((a + 2048) / 4096) - 8 for a in (x, y))].append((f, p))
    result = {}
    for (i, j), group in groups.items():
        path = directory / f'sample-{i}-{j}.jpg'
        if not path.is_file():
            continue
        with Image.open(path) as im:
            if im.size != (2048, 2048):
                raise ValueError(path)
            pixels = np.asarray(im.convert('RGB'))
        for f, p in group:
            core = p.buffer(-1.6)
            if core.is_empty:
                continue
            a, b, c, d = core.bounds
            if a < i*256 or b < j*256 or c > i*256+4096 or d > j*256+4096:
                continue
            u, v = np.meshgrid(np.arange(int((a-i*256)/2), int((c-i*256)/2)+1),
                               np.arange(int((b-j*256)/2), int((d-j*256)/2)+1))
            inside = contains_xy(core, i*256 + u*2+1, j*256 + v*2+1)
            index = classify(pixels[2047-v[inside], u[inside]])
            if index is not None:
                result[signature(f)] = index
    return result


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('inputs', type=Path)
    parser.add_argument('directory', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    with args.inputs.open(encoding='utf8') as src:
        result = build(map(json.loads, src), args.directory)
    if not result:
        parser.error('No matching roofs')
    doc = {'source': 'NYS orthoimagery reference, 2 m samples. Footprints © OpenStreetMap contributors (ODbL).',
           'method': 'Nearest game roof swatch, estimated. No wall colour inferred.', 'finishes': result}
    args.output.write_text(json.dumps(doc, sort_keys=True, separators=(',', ':'))+'\n', encoding='utf8')
    print(len(result), 'roof estimates')
