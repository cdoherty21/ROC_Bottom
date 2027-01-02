"""Every gas station and convenience store on the playable map, from open data: writes cloud/stations.json.

    node tools/cloud.mjs map && node tools/cloud.mjs build      # the published map, .cloud/site/map
    python3 tools/stations/build.py                             # needs pyarrow, shapely, pyproj

Sources: OpenStreetMap features already in the map (ODbL) and Overture Maps Places (CDLA-Permissive-2.0 / per-source
terms; see docs/STATIONS.md). Positions, names, brands, addresses and building outlines are mapped facts. Canopies without an
outline, pump counts, shop fronts and all interiors are estimates and say so in `evidence`.
"""
import base64, collections, gzip, json, math, re, struct, sys
from pathlib import Path
import shapely, shapely.wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
RELEASE = '2026-12-16.0'
MAP = ROOT / '.cloud/site/map'
CACHE = ROOT / '.cloud' / f'overture-places-{RELEASE}.json'
OUT = ROOT / 'cloud/stations.json'
BBOX = (-77.76, 42.98, -77.33, 43.30)
WANT = ('gas_station', 'convenience', 'fueling_station', 'truck_stop', 'truck_gas')

# Names the lists got wrong: a listing from another town, doubled words, leftovers of a form (read by eye, January 2, 2027).
NAMES = {'Krispy Krunchy Chicken Wellsville': 'Sunoco', 'Smart Mart Mart Corp': 'Smart Mart', 'King Convenient Market & Deli 1 Ink': 'King Convenient Market & Deli', 'JayStConvientStore': 'Jay St Convenient Store', 'Golden Farms Express Corporation': 'Golden Farms Express', 'Exxonmobil Oil': 'ExxonMobil', 'G& H Gurhar': 'G & H Gurhar', 'Kwik Fil': 'Kwik Fill', 'Baris Auto': 'Baris'}
# Listed under these categories but not a gas station or a convenience store (checked by name, January 2, 2027).
NOT_A_STORE = re.compile(r"rite aid|cvs|dollar tree|hickory farms|hydroponics|cat scale|embroidery|collision|garage door|valley fuel|ward-baker|finishing touch|autometrics|my mechanic|myland|mindful supplies|ev charg|baxtersplace|herrema|central hudson|born n raised", re.I)
GONE = re.compile(r'closed|^hess\b|hess express', re.I)  # Hess sold its stations in 2014
FUEL = [(r'kwik ?fill?\b|red apple', 'Kwik Fill'), (r'sunoco|^a ?plus$', 'Sunoco'), (r'exxon ?mobil|^mobil|\bmobil\b|mobile$', 'Mobil'), (r'exxon', 'Exxon'), (r'valero', 'Valero'),
        (r'marathon', 'Marathon'), (r'citgo', 'Citgo'), (r'\bgulf\b', 'Gulf'), (r'speedway', 'Speedway'), (r'fastrac', 'Fastrac'), (r'delta sonic', 'Delta Sonic'), (r'costco', 'Costco'),
        (r"bj'?s", "BJ's"), (r'byrne dairy', 'Byrne Dairy'), (r"quicklee", "Quicklee's"), (r'\bnoco\b', 'NOCO'), (r'wal ?-?mart', 'Walmart'), (r'^tops', 'Tops'), (r'mirabito', 'Mirabito'), (r'\bshell\b', 'Shell')]
SELLS_FUEL = {b for _, b in FUEL} - {'Byrne Dairy', "Quicklee's", 'Mirabito'}
HALF = {'motorway': 9, 'motorway_link': 5, 'trunk': 8, 'trunk_link': 5, 'primary': 7.5, 'primary_link': 4.5, 'secondary': 6.5, 'secondary_link': 4, 'tertiary': 5.5, 'tertiary_link': 4, 'residential': 4.5, 'unclassified': 4.5, 'living_street': 4, 'busway': 4}


def overture():
    if CACHE.exists():
        return json.loads(CACHE.read_text())
    import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs
    f, b = pc.field, BBOX
    t = ds.dataset(f'overturemaps-us-west-2/release/{RELEASE}/theme=places/type=place/', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet').to_table(
        filter=(f('bbox', 'xmin') > b[0]) & (f('bbox', 'xmax') < b[2]) & (f('bbox', 'ymin') > b[1]) & (f('bbox', 'ymax') < b[3]))
    out = []
    for r in t.to_pylist():
        tax = r.get('taxonomy') or {}
        if not any(w in ' '.join(map(str, [tax.get('primary'), r.get('basic_category'), *(tax.get('alternates') or [])])) for w in WANT):
            continue
        g = shapely.wkb.loads(r['geometry']); a = (r.get('addresses') or [{}])[0]
        out.append(dict(id=r['id'], lon=g.x, lat=g.y, name=(r['names'] or {}).get('primary') or '', brand=((r.get('brand') or {}).get('names') or {}).get('primary') or '', cat=tax.get('primary') or '',
                        conf=round(r['confidence'], 2), status=r.get('operating_status'), addr=a.get('freeform') or '', region=a.get('region') or '', src=sorted({q['dataset'] for q in r['sources'] if not q['dataset'].startswith('Overture')})))
    CACHE.write_text(json.dumps(out)); return out


_tiles = {}
def ground(x, y):
    """Height of the published ground (2 m LiDAR grid, 8 m in the outer region), the same numbers the game draws."""
    k = f'256_{math.floor(x / 256)}_{math.floor(y / 256)}'
    if k not in _tiles:
        f = MAP / 'detail' / f'{k}.json.gz'; d = json.loads(gzip.decompress(f.read_bytes())) if f.exists() else {}
        if 'terrain_cm' in d:
            b = base64.b64decode(d['terrain_cm']); _tiles[k] = (d['origin'], d['grid'], d['n'], struct.unpack(f'<{len(b) // 2}h', b))
        else: _tiles[k] = None
    t = _tiles[k]
    if not t: return None
    (ox, oy), g, n, h = t; i, j = min(n - 2, max(0, int((x - ox) // g))), min(n - 2, max(0, int((y - oy) // g))); u, v = (x - ox) / g - i, (y - oy) / g - j; q = j * n + i
    return ((h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + n] * (1 - u) + h[q + n + 1] * u) * v) / 100


def street(addr):
    m = re.search(r'(\d+)\s+(.*)', re.sub(r'^\d+,\s*', '', addr or ''))
    if not m: return None
    drop = {'n', 's', 'e', 'w', 'north', 'south', 'east', 'west', 'st', 'saint', 'mt', 'mount'}
    w = [q for q in re.findall(r'[a-z0-9]+', m[2].lower()) if q not in drop]
    return (int(m[1]), w[0]) if w else None


def fuel_brand(text):
    for p, b in FUEL:
        if re.search(p, text or '', re.I): return b
    return None


def polygon(f):
    p = f.get('points') or []
    if len(p) < 3: return None
    g = Polygon(p)
    if not g.is_valid: g = g.buffer(0)
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
    return g if g.area > 1 else None


def load_map(points):
    tiles = {n.name.split('.')[0] for n in (MAP / 'chunks').iterdir()}
    near = {f'256_{math.floor((x + i * 110) / 256)}_{math.floor((y + j * 110) / 256)}' for x, y in points for i in (-1, 0, 1) for j in (-1, 0, 1)}
    feats, osm = {}, {}
    for n in tiles:
        for f in json.loads(gzip.decompress((MAP / 'chunks' / f'{n}.json.gz').read_bytes()))['features']:
            t = f.get('tags') or {}
            if t.get('amenity') == 'fuel' or t.get('shop') in ('convenience', 'gas'): osm[f['id']] = f
            if n in near or f['id'] in osm: feats[f['id']] = f
    return tiles, feats, osm


def rect(cx, cy, ux, uy, a, b):
    return Polygon([(cx + ux * s * a - uy * t * b, cy + uy * s * a + ux * t * b) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


class Near:
    def __init__(self, items): self.items = items; self.tree = STRtree([g for _, g in items])
    def around(self, g): return [self.items[i] for i in self.tree.query(g)]


def front_of(ring, roads, target):
    """Front edge: long, clear outside, turned to the pumps (or else the street). Returns (a, b, outward normal, road distance)."""
    poly = Polygon(ring); best = None
    pts = list(shapely.geometry.polygon.orient(poly, 1).exterior.coords)
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        if L < 3.4: continue
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (d[1], -d[0]); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        s = min(L, 16) * .05
        if target:
            q = (target[0] - m[0], target[1] - m[1]); D = math.hypot(*q) or 1; s += 1.6 * (q[0] * n[0] + q[1] * n[1]) / D
        ray = LineString([m, (m[0] + n[0] * 45, m[1] + n[1] * 45)]); hit = [Point(m).distance(ray.intersection(g)) for _, g in roads.around(ray) if g.intersects(ray)]
        if hit: s += .8 * (1 - min(hit) / 60)
        yield_ = (s, a, b, n); best = max(best or yield_, yield_)
    return best and best[1:]


def room_in(poly, a, b, n, blocked, deepest=12, clear=2.0):
    """Largest sensible shop behind the front edge: (u0, u1, depth) along a-b, with open ground for `clear` metres before the door. None when nothing fits."""
    L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); inner = poly.buffer(-.18); best = None
    at = lambda u, v: (a[0] + d[0] * u - n[0] * v, a[1] + d[1] * u - n[1] * v)
    top = min(L - .6, 16)
    widths = [w for w in (16, 14, 12, 10.5, 9, 8, 7, 6, 5, 4.2, 3.4, 2.8) if w <= top + 1e-6] or ([top] if top > 2.5 else [])
    for w in widths:
        for k in range(7):
            u0 = .3 + (L - .6 - w) * k / 6
            for depth in (v for v in (12, 10.5, 9, 8, 7, 6, 5, 4.2, 3.6) if v <= deepest):
                r = Polygon([at(u0, .3), at(u0 + w, .3), at(u0 + w, depth), at(u0, depth)])
                if not inner.contains(r): continue
                for du in (.5, .3, .7, .2, .8):
                    u = u0 + max(.95, min(w - .95, w * du)); way = Polygon([at(u - .8, -.1), at(u + .8, -.1), at(u + .8, -clear), at(u - .8, -clear)])
                    if way.intersects(poly) or any(g.intersects(way) for g in blocked): continue
                    s = min(w * depth, 130) - abs(w - depth) * 1.5 - abs(du - .5) * 8
                    if best is None or s > best[0]: best = (s, u0, u0 + w, depth, u)
                    break
                break
    return best and [round(v, 2) for v in best[1:]]


def floor_of(a, b, n, fit):
    """Floor height just above the ground inside and at the door, its height over the pavement, and the ramp down: [length, height at its foot]."""
    L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); u0, u1, depth, door = fit; at = lambda u, v: (a[0] + d[0] * u - n[0] * v, a[1] + d[1] * u - n[1] * v)
    inner = [ground(*at(u0 + (u1 - u0) * i / 4, .3 + (depth - .3) * j / 4)) for i in range(5) for j in range(5)]; out = [ground(*at(door, -.3 * k)) for k in range(1, 41)]
    if None in inner or None in out: return None
    z = max(max(out[:5]) + .16, max(inner) + .12); ramp = next(([round(.3 * (k + 1), 2), round(h, 2)] for k, h in enumerate(out) if k >= 2 and z - h <= .4 * .3 * (k + 1)), None)
    return ramp and (round(z, 2), round(z - (out[1] + out[4]) / 2, 2), ramp)


def main():
    import world_store
    tr, org = world_store.projection()
    cands = []
    for r in overture():
        x, y = tr.transform(r['lon'], r['lat']); r['x'], r['y'] = x - org[0], y - org[1]
        cands.append(r)
    tiles = {n.name.split('.')[0] for n in (MAP / 'chunks').iterdir()}
    cands = [c for c in cands if f"256_{math.floor(c['x'] / 256)}_{math.floor(c['y'] / 256)}" in tiles]
    # The game holds the player inside the story region; a shop across that line could be seen but never entered.
    play = unary_union([Polygon(p[0], p[1:]) for p in json.loads(gzip.decompress((MAP / 'regions.json.gz').read_bytes()))['outline']]).buffer(-15)
    dropped = collections.Counter(); keep = []
    for c in cands:
        why = 'closed' if c['status'] == 'permanently_closed' or GONE.search(c['name']) else 'not a store' if NOT_A_STORE.search(c['name']) or 'charging' in c['cat'] else 'outside New York' if c['region'] not in ('', 'NY', 'New York', 'US-NY') else 'weak evidence' if c['conf'] < .5 and not fuel_brand(c['name']) else 'past the edge of the playable map' if not play.contains(Point(c['x'], c['y'])) else None
        if why: dropped[why] += 1
        else: keep.append(c)
    _, feats, osm = load_map([(c['x'], c['y']) for c in keep])
    roof = lambda f: (f.get('tags') or {}).get('building') == 'roof'
    for f in osm.values():
        t, p = f['tags'], f['points']; g = Point(p[0]) if len(p) < 3 else polygon(f).representative_point()
        if t.get('disused') == 'yes' or t.get('abandoned') == 'yes' or t.get('access') in ('private', 'no') or not play.contains(g): continue
        keep.append(dict(id=f['id'], x=g.x, y=g.y, name=t.get('name') or '', brand=t.get('brand') or '', cat='gas_station' if t.get('amenity') == 'fuel' else 'convenience_store', conf=1.15, status='open',
                         addr=f"{t.get('addr:housenumber', '')} {t.get('addr:street', '')}".strip(), src=['OpenStreetMap'], f=f))
    # one site = same street address within 160 m, or close together without two different addresses
    up = list(range(len(keep)))
    def find(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    order = []
    for i, a in enumerate(keep):
        a['st'] = street(a['addr'])
        for j in range(i):
            b = keep[j]; D = math.hypot(a['x'] - b['x'], a['y'] - b['y'])
            if D > 160: continue
            A, B = a['st'], b['st']
            if A and B and A == B: order.append((0, i, j))
            elif D < (45 if not (A and B) or ('f' in a and 'f' in b) else 22) and not (A and B and A != B and 'f' not in a and 'f' not in b and D > 12): order.append((D + 1, i, j))
            elif D < 60 and fuel_brand(a['name'] or a['brand']) == fuel_brand(b['name'] or b['brand']) != None or D < 60 and '7-eleven' in a['name'].lower() and '7-eleven' in b['name'].lower(): order.append((D + 1, i, j))
    for _, i, j in sorted(order): up[find(i)] = find(j)
    groups = collections.defaultdict(list)
    for i, c in enumerate(keep): groups[find(i)].append(c)

    bl = [(f, polygon(f)) for f in feats.values() if f['kind'] == 'building']; bl = [q for q in bl if q[1]]
    B = Near(bl)
    rd = [(f, LineString(f['points']).buffer(HALF[f['tags']['highway']])) for f in feats.values() if f['kind'] == 'road' and (f.get('tags') or {}).get('highway') in HALF and len(f['points']) > 1]
    R = Near(rd)
    wet = [(f, g) for f in feats.values() if f['kind'] == 'water' for g in [polygon(f)] if g]; W = Near(wet) if wet else None
    photo = set()
    for p in (ROOT / 'photoreal').glob('cells/*.json'):
        try: m = json.loads(p.read_text())
        except ValueError: continue
        for q in m: photo |= {q['id'], *(q.get('also') or [])}
    key = lambda f: re.sub(r'-part-.*', '', str(f['id']))

    sites, used, report = [], {}, []
    rank = lambda g: -max(c['conf'] for c in g) - .1 * len({s for c in g for s in c['src']})
    for g in sorted(groups.values(), key=rank):
        best = max(g, key=lambda c: c['conf'] + (.2 if 'AllThePlaces' in c['src'] else 0)); fuels = collections.Counter()
        for c in g:
            b = fuel_brand(c['brand']) or fuel_brand(c['name'])
            if b: fuels[b] += c['conf'] + (.3 if 'f' in c else .2 if 'AllThePlaces' in c['src'] else 0)
        listed = [c for c in g if 'gas' in c['cat'] or 'fuel' in c['cat'] or 'truck' in c['cat']]
        # one unsupported "gas station" label on a corner shop is not enough to put pumps in front of it
        gas = any(b in SELLS_FUEL for b in fuels) or any('f' in c or 'AllThePlaces' in c['src'] or c['conf'] >= .7 and re.search(r'gas|fuel|service|petrol|energy', c['name'], re.I) for c in listed) or len(listed) > 1
        brand = fuels.most_common(1)[0][0] if fuels else ''
        named = [c for c in g if c['name'] and not fuel_brand(c['name'])]
        name = (max(named, key=lambda c: c['conf'])['name'] if named and not (brand in ('Speedway', 'Fastrac', 'Kwik Fill', 'Delta Sonic', 'Costco', "BJ's", 'Byrne Dairy', "Quicklee's", 'Walmart', 'Tops')) else '') or best['name'] or brand or 'Convenience store'
        name = NAMES.get(name, name)
        if name.isupper(): name = name.title().replace("'S", "'s")
        name = re.sub(r'\s*#\d+$|\s+Inc\.?$', '', re.sub(r'\s+Gas Station$', '', name)).strip()
        x, y = best['x'], best['y']; here = Point(x, y)
        addr = next((c['addr'] for c in sorted(g, key=lambda c: -c['conf']) if c['st']), '')
        # the shop building
        own = [(c['f'], polygon(c['f'])) for c in g if 'f' in c and len(c['f']['points']) >= 3]
        canopies = [q for q in own if roof(q[0])] + [q for q in B.around(here.buffer(70)) if roof(q[0]) and q[1].distance(here) < 60 and 30 < q[1].area < 900 and (gas)]
        host = next((q for q in sorted(own, key=lambda q: -q[1].area) if not roof(q[0])), None); how = 'mapped shop building'
        if not host:
            pool = [q for q in B.around(here.buffer(30)) if not roof(q[0]) and q[1].area > 22 and key(q[0]) not in used]
            inside = [q for q in pool if q[1].contains(here)]; pool = inside or sorted((q for q in pool if q[1].distance(here) < 26), key=lambda q: q[1].distance(here) + (12 if q[1].area < 40 or q[1].area > 2500 else 0))
            if gas: pool = [q for q in pool if q[1].area < (2000 if inside else 950)]
            host = pool[0] if pool else None; how = 'building at the listed position' if inside else 'nearest building to the listed position'
        if host and key(host[0]) in used:
            report.append(('same building as ' + used[key(host[0])], name, addr)); continue
        obstacles = [q[1] for q in B.around(here.buffer(90))]; ways = [q[1] for q in R.around(here.buffer(110))]; water = [q[1] for q in W.around(here.buffer(90))] if W else []
        s = dict(id='', name=name, brand=brand, kind='gas' if gas else 'store', addr=addr)
        def place(size_list, origin, avoid, far, gap):
            """A clear rectangle beside `origin`, square to the nearest street."""
            line = min((q for q in R.around(origin.buffer(110))), key=lambda q: q[1].distance(origin), default=None); best_ = None
            u = (1, 0)
            if line:
                axis = LineString(line[0]['points']); t = axis.project(origin.centroid); p, q = axis.interpolate(max(0, t - 4)), axis.interpolate(min(axis.length, t + 4)); D = p.distance(q) or 1; u = ((q.x - p.x) / D, (q.y - p.y) / D)
            o = origin.centroid
            for a, b in size_list:
                for turn in (0, 1):
                    ux, uy = (u if not turn else (-u[1], u[0]))
                    for r in range(0, int(far), 2):
                        for k in range(24 if r else 1):
                            cx, cy = o.x + r * math.cos(k * math.pi / 12), o.y + r * math.sin(k * math.pi / 12); c = rect(cx, cy, ux, uy, a, b); pad = c.buffer(gap)
                            if any(pad.intersects(z) for z in avoid) or any(c.buffer(1.2).intersects(z) for z in ways + water): continue
                            path = LineString([(cx, cy), (o.x, o.y)])
                            if any(path.intersects(z) for z in ways): continue
                            score = -c.distance(origin) * .5 - (line[1].distance(c) * .35 if line else 0) - turn * 2
                            if best_ is None or score > best_[0]: best_ = (score, cx, cy, ux, uy, a, b)
                if best_: return best_[1:]
            return None
        if not host:
            k = place([(6, 4.2), (4.5, 3.2)], here.buffer(1), obstacles, 40, 1.5) or place([(4, 3), (3.4, 2.6)], here.buffer(1), obstacles, 75, .6)
            if not k: report.append(('no building and no clear ground', name, addr)); continue
            ring = list(rect(*k).exterior.coords)[:-1]; how = 'no mapped building: small shop placed on clear ground (estimate)'; hid = None
        else: ring = list(host[1].exterior.coords)[:-1]; hid = key(host[0])
        P = Polygon(ring)
        if gas:
            can = next((q for q in canopies if key(q[0]) != hid and key(q[0]) not in used), None)
            if can:
                m = can[1].minimum_rotated_rectangle.exterior.coords; e = [(math.dist(m[i], m[i + 1]), i) for i in (0, 1)]; L, i = max(e); c = can[1].minimum_rotated_rectangle.centroid
                r = (c.x, c.y, (m[i + 1][0] - m[i][0]) / L, (m[i + 1][1] - m[i][1]) / L, L / 2, min(e)[0] / 2); s['canopy'] = dict(r=[round(v, 3) for v in r], id=key(can[0]), from_='map'); used[key(can[0])] = name
            else:
                r = place([(9, 4.2), (7, 4), (5.5, 3.8), (4, 2.6), (2.6, 1.6)], P, [o for o in obstacles if o.distance(P) > .01] + [P.buffer(3.2)], 46, 1.2)
                if r: s['canopy'] = dict(r=[round(v, 3) for v in r], from_='estimate')
                else: report.append(('no clear ground for pumps', name, addr))
        c = s.get('canopy'); front = front_of(ring, R, c and c['r'][:2])
        others = [o for o in obstacles if not o.equals(P) and o.distance(P) < 8]; face = front
        for clear in (7, 4.5, 3, 2):  # nobody builds a shop door a step away from the next wall: only settle for less when no side is open
            front = face; fit = front and room_in(P, *front, others, clear=clear)
            if fit: break
            E = list(shapely.geometry.polygon.orient(P, 1).exterior.coords)
            for a, b in sorted(zip(E, E[1:]), key=lambda q: -math.dist(*q)):
                L = math.dist(a, b)
                if L < 3.1: break
                n = ((b[1] - a[1]) / L, (a[0] - b[0]) / L); fit = room_in(P, a, b, n, others, clear=clear); front = (a, b, n)
                if fit: break
            if fit: break
        if not fit: report.append(('no shop fits the outline', name, addr)); continue
        level = floor_of(*front, fit)
        if not level or level[1] > .7:  # steep ground: a shallower shop, or the wall on the high side, needs a lower step
            E = list(shapely.geometry.polygon.orient(P, 1).exterior.coords); tries = []
            for a, b in [front[:2]] + list(zip(E, E[1:])):
                L = math.dist(a, b)
                if L < 3.4: continue
                n = ((b[1] - a[1]) / L, (a[0] - b[0]) / L)
                for deep in (12, 7, 5):
                    q = room_in(P, a, b, n, others, deep, clear); v = q and floor_of(a, b, n, q)
                    if v: tries.append((v[1] + (0 if (a, b) == tuple(front[:2]) else .35) + (12 - deep) * .02, len(tries), (a, b, n), q, v))
            if tries: _, _, front, fit, level = min(tries)
        if not level: report.append(('no ground data', name, addr)); continue
        a, b, n = front; L = math.dist(a, b); d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); u0, u1, depth, door = fit
        at = lambda u, v: (a[0] + d[0] * u - n[0] * v, a[1] + d[1] * u - n[1] * v)
        void = unary_union([Polygon([at(u0, .3), at(u1, .3), at(u1, depth), at(u0, depth)]), Polygon([at(door - .8, -1), at(door + .8, -1), at(door + .8, .32), at(door - .8, .32)])])
        solid = P.difference(void); parts = [solid] if solid.geom_type == 'Polygon' else list(solid.geoms); parts = [q for q in parts if q.area > .02]
        xy = lambda q: [[round(v[0], 2), round(v[1], 2)] for v in q]
        # room: origin = front-left inner corner; u along the front, n outward
        s.update(x=round(at(door, -1)[0], 2), y=round(at(door, -1)[1], 2), host=hid, photo=hid in photo, ring=xy(shapely.geometry.polygon.orient(P, 1).exterior.coords[:-1]),
                 front=xy([a, b]), room=[u0, u1, depth, door], solid=[xy(q.exterior.coords[:-1]) for q in parts], evidence=how, conf=min(1, round(best['conf'], 2)),
                 src=sorted({v for c in g for v in c['src']}), ids=sorted({c['id'] for c in g})[:6], also=sorted({c['name'] for c in g if c['name'] and c['name'] != name})[:5])
        if any(q.interiors for q in parts): report.append(('room closed in', name, addr)); continue
        if gas and c:  # the paved lot between the shop and the pumps, never over a street or a building
            lot = unary_union([rect(*c['r']).buffer(3.4, join_style=2), LineString([at(0, -.05), at(L, -.05)]).buffer(.05)]).convex_hull.difference(unary_union([q.buffer(.05) for q in others + [P]] + [o for o in obstacles if not o.equals(P) and o.distance(P) >= 4] + ways + water))
            lot = max(lot.geoms, key=lambda q: q.area) if lot.geom_type != 'Polygon' else lot
            if lot.area > 40: s['lot'] = xy(Polygon(lot.exterior).simplify(.08).exterior.coords[:-1])
        if gas and c:  # a price sign near the street, clear of everything
            o = Point(c['r'][0], c['r'][1]); q = place([(1.3, .5)], o, obstacles + [rect(*c['r']).buffer(1)], 34, .6)
            if q: s['sign'] = [round(v, 3) for v in q[:4]]
        s['z'], s['rise'], s['ramp'] = level
        if c:  # a lot that reaches into the next map square carries its own ground heights, so it never waits for that square
            q = [v for v in rect(*c['r']).exterior.coords] + ([tuple(s['sign'][:2])] if 'sign' in s else []); home = (s['x'] // 256, s['y'] // 256)
            if any((math.floor(v[0] / 256), math.floor(v[1] / 256)) != home for v in q):
                x0, y0 = min(v[0] for v in q) - 2, min(v[1] for v in q) - 2; nx, ny = [math.ceil((max(v[k] for v in q) + 2 - o) / 4) + 1 for k, o in ((0, x0), (1, y0))]
                h = [ground(x0 + 4 * i, y0 + 4 * j) for j in range(ny) for i in range(nx)]
                if None not in h: s['gnd'] = [round(x0, 2), round(y0, 2), 4, nx, [round(v * 100) for v in h]]
        s['id'] = 'stn-' + (re.sub(r'[^a-z0-9]+', '-', (addr or f'{x:.0f} {y:.0f}').lower()).strip('-')[:40])
        while any(s['id'] == o['id'] for o in sites): s['id'] += 'b'
        if hid: used[hid] = name
        sites.append(s)
    sites.sort(key=lambda s: s['id'])
    OUT.write_text('{"schema":"roc-stations/1","checked":"2027-01-02","credits":["OpenStreetMap contributors, ODbL 1.0","Overture Maps Foundation Places ' + RELEASE + ', CDLA-Permissive-2.0"],"sites":[\n' + ',\n'.join(json.dumps(s, separators=(',', ':')).replace('"from_"', '"from"') for s in sites) + '\n]}\n')
    print(len(cands), 'listings,', dict(dropped), 'dropped;', len(groups), 'places;', len(sites), 'sites:', dict(collections.Counter(s['kind'] for s in sites)))
    print('hosts', dict(collections.Counter(s['evidence'] for s in sites)), 'photo-built', [(s['name'], s['addr']) for s in sites if s['photo']])
    print('canopies', dict(collections.Counter((s.get('canopy') or {}).get('from_', 'none') for s in sites if s['kind'] == 'gas')), 'signs', sum('sign' in s for s in sites), f'{OUT.stat().st_size / 1024:.0f} KB')
    print('floor above the pavement', [(s['rise'], s['name'], s['addr']) for s in sorted(sites, key=lambda s: -s['rise'])[:14]], 'median', sorted(s['rise'] for s in sites)[len(sites) // 2])
    for r in report: print(' skipped:', *r, sep=' | ')


if __name__ == '__main__': main()
