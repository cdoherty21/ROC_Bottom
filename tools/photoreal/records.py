"""State property records for the whole map: python3 tools/photoreal/records.py <map folder> <output.json.gz>   (runs on GitHub: .github/workflows/records.yml)

One row per property: x, y (game metres), property class, year built, style, living area in square feet, and the lot's outline where the county lets the state publish it.
Owner names, prices, street addresses and house numbers are never requested, so they cannot leak."""
import collections, gzip, json, math, pathlib, sys, time, urllib.parse, urllib.request
HOST = 'https://nysgeohub.ny.gov/arcgis/rest/services/Parcels/'; POINTS = HOST+'NYS_Tax_Parcel_Centroid_Points/FeatureServer/0'
LOTS = [HOST+'NYS_Tax_Parcels_Public/FeatureServer/1', HOST+'NYS_Tax_Parcels_Public/MapServer/1', HOST+'NYS_Tax_Parcels/FeatureServer/1', 'https://gisservices.its.ny.gov/arcgis/rest/services/NYS_Tax_Parcels_Public/FeatureServer/1']
FIELDS = ['PROP_CLASS', 'YR_BLT', 'BLDG_STYLE_DESC', 'SQFT_LIVING']; TILE = 1000


def ask(url, **q):
    for t in range(5):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request(url+'?'+urllib.parse.urlencode({'f': 'json', **q}), headers={'User-Agent': 'ROC-Bottom map records'}), timeout=60))
            if 'error' in r: raise OSError(str(r['error'])[:200])
            return r
        except (OSError, ValueError) as e: err = e; time.sleep(3*2**t)
    raise err


def main(folder, out):
    from pyproj import Transformer
    ox, oy = Transformer.from_crs(4326, 32618, always_xy=True).transform(-77.596, 43.153); tiles = collections.Counter()
    for f in pathlib.Path(folder).glob('chunks/*.json.gz'):
        for x in json.load(gzip.open(f))['features']:
            if x['kind'] == 'building': p = x['points'][0]; tiles[math.floor(p[0]/TILE), math.floor(p[1]/TILE)] += 1
    print(len(tiles), 'squares,', sum(tiles.values()), 'buildings')
    def pages(url, i, j, fields, shape):
        n = 0
        while True:
            r = ask(url+'/query', where='1=1', geometry=f'{ox+i*TILE},{oy+j*TILE},{ox+(i+1)*TILE},{oy+(j+1)*TILE}', geometryType='esriGeometryEnvelope', inSR=32618, outSR=32618, spatialRel='esriSpatialRelIntersects', outFields=','.join(fields), returnGeometry='true', geometryPrecision=1, resultOffset=n, resultRecordCount=1000, **shape)
            yield from r.get('features', []); n += len(r.get('features', []))
            if not r.get('exceededTransferLimit') or not r.get('features'): return
    rows = []; lots = []; busiest = tiles.most_common(1)[0][0]; lot = None
    for u in LOTS:
        try: n = sum(1 for _ in pages(u, *busiest, ['PROP_CLASS'], {'maxAllowableOffset': .5})); print(u, n, 'lots in the busiest square'); lot = lot or (u if n else None)
        except Exception as e: print(u, 'no:', str(e)[:160])
    for i, j in sorted(tiles):
        for f in pages(POINTS, i, j, FIELDS, {}):
            a, g = f['attributes'], f.get('geometry') or {}
            if 'x' in g: rows.append([round(g['x']-ox, 1), round(g['y']-oy, 1), int(a['PROP_CLASS'] or 0), int(a['YR_BLT'] or 0), (a['BLDG_STYLE_DESC'] or '').strip(), int(a['SQFT_LIVING'] or 0)])
        if lot:
            for f in pages(lot, i, j, ['PROP_CLASS'], {'maxAllowableOffset': .5}):
                R = (f.get('geometry') or {}).get('rings') or []
                if R: lots.append([round(v, 1) for p in max(R, key=len)[:-1] for v in (p[0]-ox, p[1]-oy)])
        print(i, j, tiles[i, j], 'buildings', len(rows), 'records', len(lots), 'lots', flush=True)
    lots = [list(t) for t in {tuple(l) for l in lots}]
    json.dump({'source': POINTS, 'lots_source': lot, 'checked': time.strftime('%Y-%m-%d'), 'columns': ['x', 'y', 'class', 'built', 'style', 'sqft'], 'rows': rows, 'lots': lots}, gzip.open(out, 'wt', 9), separators=(',', ':'))
    print(len(rows), 'records', len(lots), 'lots', pathlib.Path(out).stat().st_size//1024, 'KB'); print(collections.Counter(r[4] for r in rows).most_common(30))


if __name__ == '__main__': main(*sys.argv[1:3])
