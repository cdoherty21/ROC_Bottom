"""Import reviewed Mapillary map-feature positions, not camera positions.

These detections are observations, not survey-grade control points. The renderer
can reject points that disagree with the road/sidewalk geometry. Data is local
and separate from the code; objects keep their source IDs for later review.
"""
import argparse
from functools import lru_cache
import json
import math
from pathlib import Path

import downloader
import world_store

KINDS = {'object--manhole': 'manhole', 'object--fire-hydrant': 'hydrant',
         'object--bench': 'bench', 'object--trash-can': 'bin',
         'object--bike-rack': 'bike_rack', 'object--catch-basin': 'drain',
         'object--street-light': 'lamp'}
MAX_BYTES = 2_000_000
MAX_ITEMS = 5000


def read(path):
    with path.open('rb') as f:
        raw = f.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError('Survey file exceeds the size limit.')
    return json.loads(raw)


def prepare(document, project=world_store.project):
    if not isinstance(document, dict) or document.get('source') != 'Mapillary map features':
        raise ValueError('Expected a Mapillary map features survey.')
    records = document.get('objects')
    if not isinstance(records, list) or len(records) > MAX_ITEMS:
        raise ValueError('Expected a bounded survey object list.')
    points, ids = [], set()
    for row in records:
        if not isinstance(row, dict):
            continue
        value, uid = row.get('value'), row.get('id')
        if not isinstance(value, str) or value not in KINDS or not isinstance(uid, str) or not (uid.isascii() and uid.isdecimal() and len(uid) <= 32):
            continue
        lon, lat = row.get('lon'), row.get('lat')
        if not (type(lon) in (int, float) and type(lat) in (int, float)
                and -180 <= lon <= 180 and -80 <= lat <= 84):
            continue
        x, y = project(lon, lat)
        if not (math.isfinite(x) and math.isfinite(y)):
            continue
        direction = row.get('direction')
        if type(direction) not in (int, float) or not 0 <= direction <= 360:
            direction = None
        points.append({'id': 'mapillary-' + uid, 'k': KINDS[value], 'x': x, 'y': y,
                       'dir': direction, 'src': 'mapillary', 'source_value': value})
    reviewed = []
    for p in sorted(points, key=lambda row: (row['id'], row['x'], row['y'])):
        if p['id'] in ids:
            continue
        ids.add(p['id'])
        # Near-identical same-kind detections may be duplicate sightings. Avoid
        # collapsing distinct road covers that happen to be a few metres apart.
        if any(q['k'] == p['k'] and math.hypot(q['x'] - p['x'], q['y'] - p['y']) < (1.35 if p['k'] == 'lamp' else .65) for q in reviewed):
            continue
        reviewed.append(p)
    return {'source': 'Mapillary map features', 'license': 'CC BY-SA 4.0',
            'attribution': 'https://www.mapillary.com/', 'position_accuracy': 'detected, not surveyed',
            'items': reviewed}


def cache_path():
    return world_store.ROOT / 'mapillary' / 'street-survey.json'


@lru_cache(maxsize=4)
def index(path, timestamp, size_on_disk):
    doc = read(path)
    cells = {}
    for item in doc['items']:
        cell = world_store.chunk_id(item['x'], item['y'])
        cells.setdefault(cell, []).append(item)
    return cells


def chunk(cid):
    if not cid.startswith(f'{world_store.SIZE}:'):
        return []
    try:
        path = cache_path()
        st = path.stat()
        return index(path, st.st_mtime_ns, st.st_size).get(cid, [])
    except (OSError, ValueError, TypeError, KeyError):
        return []


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('survey', type=Path)
    args = parser.parse_args()
    data = prepare(read(args.survey))
    if not data['items']:
        parser.error('No supported fixed objects; existing survey unchanged.')
    path = cache_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    downloader.atomic_write(path, world_store.encode(data))
    print(f"Imported {len(data['items'])} observed fixtures.")


if __name__ == '__main__':
    main()
