"""Whole neighborhoods from public records.

    python3 tools/photoreal/homes.py plan <area> <x> <y> <radius> ["Town"]   writes areas/<area>.json: every home there, sorted into blocks of about a dozen that are lit together
    python3 tools/photoreal/homes.py squares <x0> <y0> <x1> <y1>            the same for every square kilometre in a rectangle (game kilometres): areas/sq<east><north>.json
    python3 tools/photoreal/homes.py look                                  how many homes are covered

Matches records/parcels.json.gz (records.py) to the mapped outlines. Homes that are already modelled, that have no record, or whose outline is too odd are left as they were.
areas/look.json overrides guesses for one home, by its map id: {"osm-way-1": {"siding": "white", "door": "burgundy", "garage": "left"}}. See docs/HOUSES.md."""
import collections, functools, gzip, hashlib, json, math, pathlib, re, sys
HERE = pathlib.Path(__file__).resolve().parent; AREAS = HERE/'areas'; MAP = HERE.parents[1]/'.cloud/map'; MORE = HERE.parents[1]/'.cloud/region-extension/additions'
STYLE = {'Old style': 'Old', 'Colonial': 'Colonial', 'Ranch': 'Ranch', 'Cape cod': 'Cape', 'Split level': 'Split', 'Raised ranch': 'Raised', 'Bungalow': 'Bungalow', 'Cottage': 'Bungalow', 'Duplex': '', 'Contemporary': '', 'Other style': '', 'Mansion': 'Old', '': ''}
SOURCE = 'https://nysgeohub.ny.gov/arcgis/rest/services/Parcels/NYS_Tax_Parcel_Centroid_Points/FeatureServer/0'
read = lambda f: json.load(gzip.open(f))
NOT_HOMES = {'retail', 'commercial', 'church', 'office', 'industrial', 'school', 'roof', 'apartments', 'public', 'warehouse', 'terrace', 'townhouse', 'garages', 'civic', 'service', 'hospital', 'fire_station', 'supermarket', 'train_station', 'carport'}


def size(P): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])))/2


def middle(P):
    A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])) or 1; return tuple(P[0][k]+sum((a[k]+b[k]-2*P[0][k])*((a[0]-P[0][0])*(b[1]-P[0][1])-(b[0]-P[0][0])*(a[1]-P[0][1])) for a, b in zip(P, P[1:]+P[:1]))/(3*A) for k in (0, 1))


def on_line(L, p):
    best = (1e9, None)
    for a, b in zip(L, L[1:]):
        d = (b[0]-a[0], b[1]-a[1]); q = d[0]**2+d[1]**2
        if not q: continue
        t = min(1, max(0, ((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/q)); c = (a[0]+t*d[0], a[1]+t*d[1]); best = min(best, (math.dist(c, p), c))
    return best


def elsewhere(q):
    """True when the map says this building is a shop, a church, a school and so on: tax lots often list a home beside it, but it must not be drawn as one."""
    t = q['tags']; kind = t.get('building')
    if t.get('tourism') == 'guest_house' or kind in ('house', 'detached', 'semidetached_house', 'residential'): return False
    return kind in ('barn', 'farm_auxiliary') or bool(q.get('name') or t.get('name')) or any(t.get(k) for k in ('amenity', 'shop', 'office', 'tourism', 'leisure', 'craft', 'healthcare', 'religion'))


def trade_lot(c, near):
    """True when the tax lot under a building is a shop, office, workshop, church or school. Apartments (411) and houses turned into offices (483) still look like houses, so they stay.
    near = [(distance, class)] of the lots round it. A home's lot must be clearly closer than any other, because one lot point often stands for shops with flats over them."""
    trade = min((d for d, k in near if 400 <= k < 900 and k not in (411, 483)), default=99); home = min((d for d, k in near if 200 <= k < 300), default=99)
    return trade < 30 and (trade+4 < home or trade <= home+.5)


WIDE = {(-2, 2), (-1, 2)}                                                        # squares that also use the wider region's outlines (about 25 KB a home on the published site)


def plan(area, x, y, r, town='Fairport', square=None, more=False):
    from house import rects
    import terrain
    B, roads, H = {}, {}, {}; far = lambda f, m: math.hypot((int(f.name.split('_')[1])+.5)*256-x, (int(f.name.split('.')[0].split('_')[2])+.5)*256-y) > r+m
    for f in (MAP/'chunks').glob('*.json.gz'):
        if far(f, 400): continue
        for q in read(f)['features']:
            if q['kind'] == 'building': B[q['id']] = q
            elif q['kind'] == 'road' and (q.get('name') or q['tags'].get('name')) and q['tags'].get('highway') in ('residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'living_street'): roads.setdefault(q.get('name') or q['tags']['name'], []).append(q['points'])
    for f in MORE.glob('256_*.json.gz') if square in WIDE or more else ():       # outlines that only the wider region file has; their heights are not measured
        if not far(f, 400): [B.setdefault(q['id'], {**q, 'tags': q.get('tags') or {}}) for q in read(f) if q['kind'] == 'building']
    for f in (MAP/'detail').glob('*.json.gz'):
        if not far(f, 400): H.update(read(f).get('heights') or {})
    done = set()
    for f in [*HERE.glob('*.py'), *HERE.glob('sites/*.py'), HERE/'records/crescentroad.json', *(g for g in AREAS.glob('*.json') if g.stem not in (area, 'look'))]: done |= set(re.findall(r'(?:osm|msft)-[\w-]*\d[\w-]*', f.read_text()))
    R = [q for q in read(HERE/'records/parcels.json.gz')['rows'] if 200 <= q[2] < 300 and math.dist(q[:2], (x, y)) < r+150]; why = collections.Counter(); C = {}
    for k, b in B.items():
        P = [tuple(p[:2]) for p in b['points']]; P = P[:-1] if P[0] == P[-1] else P; C[k] = (P, middle(P), size(P))
    lots = collections.defaultdict(list); [lots[int(q[0]//60), int(q[1]//60)].append(q) for q in read(HERE/'records/parcels.json.gz')['rows']]
    trade = lambda c: trade_lot(c, [(math.dist(c, q[:2]), q[2]) for i in (-1, 0, 1) for j in (-1, 0, 1) for q in lots[int(c[0]//60)+i, int(c[1]//60)+j]])
    pairs = []; tag = lambda k: B[k]['tags'].get('building')
    for k, (P, c, A) in C.items():
        if A < 55 or A > 520 or tag(k) in NOT_HOMES | {'garage', 'shed'} or elsewhere(B[k]) or trade(c): continue
        for n, q in enumerate(R):
            d = math.dist(c, q[:2])
            if d < 55: pairs.append((d+(12 if q[5] and q[5]*.0929 > 3.2*A else 0)+(8 if A < 75 else 0), k, n))
    mate, used = {}, set()
    for d, k, n in sorted(pairs):
        if k not in mate and n not in used: mate[k] = n; used.add(n)
    homes = {}
    for k, n in mate.items():
        P, c, A = C[k]
        if k in done: why['already modelled'] += 1; continue
        if (math.floor(c[0]/1000), math.floor(c[1]/1000)) != square if square else math.dist(c, (x, y)) > r: continue
        if any(math.isnan(terrain.height(*p)) for p in P): why['no measured ground'] += 1; continue
        q = R[n]; st = STYLE.get(q[4], None); living = round(q[5]*.0929); h = H.get(k); tall = h[0] if h and h[2] == 'lidar' else None
        if st is None or not q[3] or not living: why['no usable record: '+(q[4] or 'blank')] += 1; continue
        try: S = rects(P)[1]
        except (ValueError, TypeError): S = []
        if not S or len(S) > 7 or abs(sum((b-a)*(e-d_) for a, b, d_, e in S)/A-1) > .09 or min(S[0][1]-S[0][0], S[0][3]-S[0][2]) < 4.5: why['outline too odd'] += 1; continue
        full = living > 1.35*A or (tall or 0) > 7.2
        if not st: st = ('Old' if q[3] < 1940 else 'Colonial') if full else ('Bungalow' if q[3] < 1940 else 'Ranch')
        elif st == 'Old' and ((tall and tall < 5.6) or (not tall and living < .95*A)): st = 'Bungalow'
        elif st == 'Colonial' and tall and tall < 5.2: st = 'Cape'
        name = B[k]['tags'].get('addr:street'); near = min((on_line(L, c) for L in roads.get(name, [])), default=(1e9, None))
        if near[0] > 120: near, name = min(((on_line(L, c), s) for s, V in roads.items() for L in V), default=((1e9, None), None))
        if near[0] > 130: why['far from a road'] += 1; continue
        if any(math.isnan(terrain.height(p[0]+g, p[1]+e)) for p in [*P, near[1], ((near[1][0]+c[0])/2, (near[1][1]+c[1])/2)] for g in (-9, 0, 9) for e in (-9, 0, 9)): why['at the edge of the measured ground'] += 1; continue
        homes[k] = dict(style=st, built=q[3], living=living, height=tall, road=[round(v, 1) for v in near[1]], street=name, points=[[round(v, 2) for v in p] for p in P])
    if not homes: print(area, 'no homes', dict(why)); return 0
    main = list(homes); extra = {}
    for k, (P, c, A) in C.items():                                             # garages and sheds go with the nearest home
        if k in mate or k in done or not 5 < A < 80 or tag(k) in NOT_HOMES or not main: continue
        o = min(main, key=lambda m: math.dist(C[m][1], c))
        if math.dist(C[o][1], c) > 38 or any(math.isnan(terrain.height(p[0]+g, p[1]+e)) for p in P for g in (-9, 9) for e in (-9, 9)) or not (S := rects(P)[1]) or min(S[0][1]-S[0][0], S[0][3]-S[0][2]) < 1.6: continue
        h = H.get(k); m = homes[o]; extra[k] = dict(style='Garage', of=o, built=m['built'], living=0, height=h[0] if h and h[2] == 'lidar' and h[0] < 6 else None, road=m['road'], street=m['street'], points=[[round(v, 2) for v in p] for p in P])
        if A > 16: m.setdefault('garages', []).append([round(c[0], 1), round(c[1], 1), round(math.sqrt(A), 1)])
    blocks = []; by = collections.defaultdict(list); [by[homes[k]['street']].append(k) for k in main]
    for s, K in sorted(by.items()):                                            # neighbours in one block: no more than a dozen homes or 210 m
        while K:
            a = min(K, key=lambda k: (C[k][1][0]+C[k][1][1]*.31)); K.sort(key=lambda k: math.dist(C[k][1], C[a][1])); g = [k for k in K[:12] if math.dist(C[k][1], C[a][1]) < 210]; K = [k for k in K if k not in g]; blocks.append((s, g))
    for q in sorted(blocks, key=lambda q: len(q[1])):                          # two or three homes on a corner join the block next to them
        if len(q[1]) > 3: continue
        near = [(min(math.dist(C[i][1], C[k][1]) for i in q[1] for k in w[1]), n) for n, w in enumerate(blocks) if w is not q and len(w[1])+len(q[1]) < 15]
        if near and min(near)[0] < 90: blocks[min(near)[1]][1].extend(q[1]); blocks.remove(q)
    out = []; count = collections.Counter(s for s, _ in blocks); n = collections.Counter()
    for i, (s, g) in enumerate(blocks): n[s] += 1; out.append(dict(key=f'{area}{i+1:02d}', name=f'Homes on {s}, {town}'+(f' ({n[s]})' if count[s] > 1 else ''), street=s, ids=g+[e for e in extra if extra[e]['of'] in g]))
    def look_down(b):                                                          # a camera on the road, looking along the street of a block
        R = [homes[i]['road'] for i in b['ids'] if i in homes and homes[i]['street'] == b['street']]; p, q = max(((p, q) for p in R for q in R), key=lambda v: math.dist(*v)); return dict(note=f"{b['street']}, {town}", x=round(p[0]), y=round(p[1]), h=1.7, yaw=round(math.degrees(math.atan2(p[0]-q[0], q[1]-p[1]))) % 360, pitch=3, fov=75, hour=11, time='day', weather='sun', season='fall', resolution=[1280, 720], quality='low')
    AREAS.mkdir(exist_ok=True); f = AREAS/(area+'.json'); old = json.loads(f.read_text()) if f.exists() else {}
    body = dict(area=area, town=town, centre=[x, y], radius=r, checked=read(HERE/'records/parcels.json.gz')['checked'], source='NYS tax parcel centroid points (year, style, living area); outlines OpenStreetMap contributors (ODbL) and Microsoft Building Footprints (ODbL); heights USGS LiDAR', views=old.get('views') or {area+'-street': look_down(max(out, key=lambda b: len([i for i in b['ids'] if i in homes])))}, blocks=out)
    f.write_text(json.dumps(body, indent=1, ensure_ascii=False)[:-2]+',\n "homes": {\n'+',\n'.join(f'  {json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in {**homes, **extra}.items())+'\n }\n}\n')
    if square: print(area, town, len(homes), 'homes', len(extra), 'garages', len(out), 'blocks', dict(why)); return len(homes)
    print(area, len(homes), 'homes', len(extra), 'garages and sheds in', len(out), 'blocks;', 'left out:', dict(why)); print(collections.Counter(h['style'] for h in homes.values())); print({s: len([k for k in homes if homes[k]['street'] == s]) for s in by})


def squares(x0, y0, x1, y1):
    """Every square kilometre from (x0, y0) up to (x1, y1), in kilometres. The town is the commonest postal town or municipality among its buildings."""
    total = 0; T = collections.defaultdict(collections.Counter)
    for f in (MAP/'chunks').glob('*.json.gz'):
        for q in read(f)['features']:
            if q['kind'] == 'building': p = q['points'][0]; T[math.floor(p[0]/1000), math.floor(p[1]/1000)][q['tags'].get('addr:city') or (q.get('zoning') or {}).get('municipality') or ''] += 1
    for i in range(int(x0), int(x1)):
        for j in range(int(y0), int(y1)):
            if (i, j) not in T: continue
            names = [n for n, _ in T[i, j].most_common() if n]; k = lambda v, a, b: (a if v >= 0 else b)+f'{abs(v):02d}'; total += plan('sq'+k(i, 'e', 'w')+k(j, 'n', 's'), i*1000+500, j*1000+500, 720, names[0] if names else 'Rochester', (i, j)) or 0
    print(total, 'homes')


# City colours read off photographs of streets round North Clinton and Hudson Avenue, sent by the owner of this game on December 31, 2026: mint and pale blue on the old frame houses, navy, olive and maroon on the newest ones.
# Which house gets which is a guess. Used for the homes of the wider outlines only, so blocks that are already lit stay as they are (house.py itself is unchanged).
CITY = {'mint': '7d9c88', 'sky': '8196a3', 'navy': '2e3845', 'olive': '4a4b3b', 'maroon': '55282d'}


def city(k, h):
    from house import dice
    if not k.startswith('msft-global') or h['style'] == 'Garage' and not h.get('of', '').startswith('msft-global'): return {}
    d = dice(h.get('of', k), 'city')
    if h['built'] >= 1994: return {'siding': ('navy', 'olive', 'maroon', 'grey', 'tan')[int(d*4.99)]}
    return {'siding': ('mint', 'sky', 'sky')[int(d/.3*2.99)]} if h['built'] < 1940 and d < .3 else {}


@functools.lru_cache(None)
def areas(): return [json.loads(f.read_text()) for f in sorted(AREAS.glob('*.json')) if f.stem != 'look']


def floor(s, H):
    """Where the ground falls away toward the road, the lighting's ground has to lie lower, or the end of a driveway would be buried in it and turn black."""
    import terrain
    z = min(terrain.height(*(h['road'][k]+(P[k]-h['road'][k])*t for k in (0, 1))) for h in H for P in h['points'] for t in (.1, .4, .7))-s['base']
    if z > -.1: return []
    s['floor'] = round(z-.3, 2); s['light'] = 'homes2'; return [s['floor']]


def sites():
    """What gamepack.py needs: key -> SITE, and the shared palette."""
    from house import street, palette, SIDING
    import scene as sc
    SIDING.update(CITY)
    shared = palette('home'); [(sc.MAT.__setitem__(n, len(sc.MATS)), sc.MATS.append(n)) for n in sorted({*shared[0], *shared[1]}) if n not in sc.MAT]
    code = (HERE/'house.py').read_text()                                       # with the records, the fingerprint that lets an unchanged block be skipped without building it
    look = json.loads((AREAS/'look.json').read_text()) if (AREAS/'look.json').exists() else {}; out = {}
    for a in areas():
        d = {k: {**v, 'look': {**city(k, v), **look.get(k, {})}} for k, v in a['homes'].items()}
        for b in a['blocks']: s = street(b['key'], d, b['ids'], b['name'])[0]; s['rays'] = ('1', '32', '64'); s['light'] = 'homes1'; s['fine'] = .72; low = floor(s, [d[i] for i in b['ids']]); s['quick'] = hashlib.sha1(json.dumps([code, s['base'], s['feet'], b['ids'], [d[i] for i in b['ids']]]+low+([CITY] if any(d[i]['look'].get('siding') in CITY for i in b['ids']) else []), sort_keys=True).encode()).hexdigest()[:16]; out[b['key']] = s
    return out, shared


def places():
    out = {}
    for a in areas():
        for b in a['blocks']:
            Y = [a['homes'][i]['built'] for i in b['ids'] if a['homes'][i]['style'] != 'Garage']; dec = sorted({y//10*10 for y in Y}); when = f'{dec[0]}s' if len(dec) == 1 else f'{dec[0]}s to {dec[-1]}s'
            out[b['key']] = dict(basis='records', checked=a['checked'], use='Private homes', address=f"{b['street']}, {a['town']}", built=when, about=f'{len(Y)} homes of the {when}.' if len(Y) > 1 else f'A home of the {when}.', tenants=[dict(name='Private homes', kind='Houses', where='whole street', status='homes')],
                                 evidence='Outlines, style, year and living area are from public records; heights are LiDAR where no tree hides the roof. Colours, windows, doors and porches are generated, not observed.', sources=[SOURCE], signs={})
    return out


if __name__ == '__main__':
    if sys.argv[1] == 'squares': squares(*map(float, sys.argv[2:6]))
    elif sys.argv[1] == 'plan': plan(sys.argv[2], *map(float, sys.argv[3:6]), *sys.argv[6:7])
    else: print({a['area']: (len(a['blocks']), sum(h['style'] != 'Garage' for h in a['homes'].values())) for a in areas()})
