"""Building families from map evidence. Same rules and results as city_families.mjs (see tests/city_cases.json).

Standard library only, so the registry can classify a whole county without GIS packages."""
import json
import math
import re
from pathlib import Path

DATA = json.loads((Path(__file__).parent / 'city_families.json').read_text(encoding='utf-8'))
FAMILIES, RULES, CORE = DATA['families'], DATA['rules'], DATA['core']


def hash_id(text):
    h = 2166136261
    for unit in memoryview(text.encode('utf-16-le')).cast('H'):
        h = ((h ^ unit) * 16777619) & 0xffffffff
    return h


def pick(ident, salt, options):
    return options[hash_id(f'{ident}|{salt}') % len(options)]


def facts(tags=None, name=None, height=None, area=0, x=0, y=0):
    tags = tags or {}
    year = re.match(r'^\D{0,3}(\d{4})', str(tags.get('start_date') or ''), re.ASCII)
    return {'tags': tags, 'name': str(name or tags.get('name') or '').lower(), 'height': height, 'area': area,
            'year': int(year[1]) if year else None, 'core': math.hypot(x - CORE['x'], y - CORE['y']) <= CORE['radius']}


def _within(value, limits):
    return value is not None and limits[0] <= value <= limits[1]


def matches(when, f):
    tags = when.get('tags')
    if tags and not any((f['tags'].get(k) and f['tags'][k] != 'no') if want is True else f['tags'].get(k) in want for k, want in tags.items()):
        return False
    if when.get('name'):
        padded = ' ' + re.sub(r'[^a-z0-9]+', ' ', f['name']) + ' '
        if not any(f' {w} ' in padded for w in when['name']):
            return False
    if 'core' in when and when['core'] != f['core']:
        return False
    return all(key not in when or _within(f[key], when[key]) for key in ('height', 'area', 'year'))


def classify(**given):
    f = facts(**given)
    for i, rule in enumerate(RULES):
        if matches(rule['when'], f):
            return {'family': rule['family'], 'confidence': rule['confidence'], 'why': rule['why'], 'rule': i}
    raise ValueError('The last rule must match every building')


def look_of(ident, family):
    return pick(ident, 'look', FAMILIES[family]['looks'])
