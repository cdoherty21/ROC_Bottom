"""Local Liberty Pole interior study. County outlines, fictional rooms, metres Z-up."""
import json
import math
from pathlib import Path
from urllib.request import urlopen

from shapely import box, contains_xy, transform
from shapely.affinity import rotate
from shapely.geometry import shape

from world_store import project

ROOT = Path(__file__).resolve().parent / "data/interiors"
SOURCE = ("https://maps.monroecounty.gov/server/rest/services/BaseLayers/Base_Layers/MapServer/5/query"
          "?geometry=-77.608,43.155,-77.601,43.160&geometryType=esriGeometryEnvelope"
          "&inSR=4326&outSR=4326&outFields=OBJECTID,COMMERCIAL&f=geojson")


def fit(poly):
    """Largest clear rectangle on a 1 m grid parallel to the long edge."""
    origin = poly.centroid
    coords = list(poly.minimum_rotated_rectangle.exterior.coords)
    dx, dy = max(((b[0]-a[0], b[1]-a[1]) for a,b in zip(coords,coords[1:])),
                 key=lambda v: math.hypot(*v))
    angle = math.degrees(math.atan2(dy, dx)) % 180
    local = rotate(poly, -angle, origin)
    # A cell centre at least one half-diagonal inside guarantees the entire cell fits.
    clear = local.buffer(-0.75)
    x,y,r,t = local.bounds
    xs = [x+i+0.5 for i in range(int(r-x))]
    heights = [0]*len(xs)
    best = None
    area = 0
    for row in range(int(t-y)):
        inside = contains_xy(clear, xs, y+row+0.5)
        stack = []
        for i in range(len(xs)+1):
            h = 0
            if i < len(xs):
                h = heights[i] = heights[i]+1 if inside[i] else 0
            start = i
            while stack and stack[-1][1] > h:
                start, depth = stack.pop()
                width = i-start
                if width >= 8 and depth >= 8 and width*depth > area:
                    area = width*depth
                    best = box(x+start,y+row+1-depth,x+i,y+row+1)
            if h and (not stack or stack[-1][1] < h):
                stack.append((start,h))
    if best is not None and local.covers(best):
        return best, angle, origin


def layout(rect):
    """Open front lobby, central aisle, paired rooms with 1.4 m openings."""
    l,b,r,t = rect.bounds
    mid = (l+r)/2
    left, right = mid-1.2, mid+1.2
    yield 'floor', rect, -0.16, 0
    walls = [(l,b,l+.15,t),(r-.15,b,r,t),(l+.15,t-.15,r-.15,t),
             (l+.15,b,mid-1,b+.15),(mid+1,b,r-.15,b+.15)]
    count = max(1, int((t-b-3)/5))
    step = (t-b-3)/count
    for i in range(count):
        y = b+3+i*step
        walls.extend([(l+.15,y,left,y+.12),(right,y,r-.15,y+.12)])
        for x in (left,right-.12):
            walls.extend([(x,y+.12,x+.12,y+step/2-.7),
                          (x,y+step/2+.7,x+.12,y+step-(.15 if i == count-1 else 0))])
        # Desks and low seats against the outside walls leave doorways clear.
        for edge, sign in ((l+.22,1),(r-.22,-1)):
            def piece(offset, width, start, end):
                return box(edge+sign*offset,y+start,edge+sign*(offset+width),y+end)
            yield 'desk', piece(0,.65,.4,1.95), .72,.8
            for start in (.42,1.8):
                yield 'leg', piece(0,.6,start,start+.12), 0,.72
            yield 'seat', piece(.9,.46,.92,1.42), 0,.45
            yield 'back', piece(1.3,.06,.92,1.42), .45,.86
    for bounds in walls:
        yield 'wall', box(*bounds), 0, 3.2


def write_obj(out, name, parts):
    out.write(f'o {name}\n')
    for kind, footprint, low, high in parts:
        out.write(f'g {name}_{kind}\n')
        for z in (low,high):
            for x,y in list(footprint.exterior.coords)[:4]:
                out.write(f'v {x:.4f} {y:.4f} {z}\n')
        out.write('f -5 -6 -7 -8\nf -4 -3 -2 -1\n')
        for i in range(4):
            a,b = i-8,(i+1)%4-8
            out.write(f'f {a} {b} {b+4} {a+4}\n')


def main():
    ROOT.mkdir(parents=True,exist_ok=True)
    cache = ROOT/'county.geojson'
    if not cache.exists():
        with urlopen(SOURCE,timeout=60) as response:
            data = json.load(response)
        if 'features' not in data or data.get('exceededTransferLimit'):
            raise ValueError('Incomplete county query')
        cache.write_text(json.dumps(data))
    features = json.loads(cache.read_text())['features']
    report = {'source': SOURCE, 'credit':'Monroe County, NY GIS Division',
              'status':'Fictional ground-floor suites. No surveyed rooms or entrances.',
              'suites':{}, 'skipped':[]}
    playable = []
    with (ROOT/'study.obj').open('w') as out:
        for feature in features:
            name = 'county_'+str(feature['properties']['OBJECTID'])
            poly = transform(shape(feature["geometry"]), lambda rows: [project(*row) for row in rows])
            result = fit(poly) if poly.is_valid and poly.area >= 64 else None
            if not result:
                report['skipped'].append(name)
                continue
            rect, angle, origin = result
            parts = [(kind,rotate(p,angle,origin),lo,hi) for kind,p,lo,hi in layout(rect)]
            write_obj(out,name,parts)
            l,b,r,t = rect.bounds
            front = rotate(box(l,b,r,b),angle,origin).centroid
            playable.append(dict(id=name, center=list(parts[0][1].centroid.coords[0]),
                front=[front.x,front.y], width=r-l, depth=t-b,
                parts=[[kind, *[round(v,3) for v in (x-l,y-b,u-l,v-b,lo,hi)]]
                       for kind,p,lo,hi in layout(rect) for x,y,u,v in [p.bounds]]))
            report['suites'][name] = {'area_m2':rect.area,'center':list(parts[0][1].centroid.coords[0]),
                                      'angle_deg':angle,'commercial_code':feature['properties']['COMMERCIAL']}
    pending = ROOT/'play.json.tmp'
    pending.write_text(json.dumps(playable))
    pending.replace(ROOT/'play.json')
    (ROOT/'study.json').write_text(json.dumps(report,indent=2))
    print(len(report['suites']), 'suites from',len(features),'footprints')


if __name__ == '__main__':
    main()
