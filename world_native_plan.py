"""Bounded deterministic geographic points for native Unreal streetscape dressing.
Coordinates are the existing local projection (m), converted to Unreal cm, north=-Y.
These are proposed furnishings, never claims of actual Rochester streetlight positions.
"""
import math

MAX_POINTS = 160
STEP = 12.0

def plan(data, limit=MAX_POINTS):
    from shapely.geometry import Polygon, Point, box
    from shapely.ops import unary_union
    rows = []
    seen = set()
    size = data["size"]
    for chunk in sorted(data["chunks"], key=lambda x: x["id"]):
        if len(rows) >= limit:
            break
        origin = chunk["origin"]
        if not chunk.get("terrain"):
            continue
        terrain = chunk["terrain"]
        n, g, heights = terrain["n"], terrain["grid"], terrain["heights"]
        if n < 2 or g <= 0 or len(heights) != n*n:
            continue
        def polygon(rings):
            if not rings or len(rings[0]) < 3:
                return None
            p = Polygon(rings[0], rings[1:])
            return p if p.is_valid and not p.is_empty else None
        def surface(kind):
            return unary_union([p for row in chunk.get("streets", []) if row["kind"] == kind
                                for p in [polygon(row["rings"])] if p is not None])
        walk = surface("sidewalk")
        if walk.is_empty:
            continue
        road = surface("road")
        crossing = surface("crosswalk")
        buildings = unary_union([p for b in chunk.get("buildings", []) for rings in b.get("roofs", [])
                                  for p in [polygon(rings)] if p is not None])
        safe = walk.buffer(-.35).difference(road.buffer(.65)).difference(crossing.buffer(2.5)).difference(buildings.buffer(.8))
        if safe.is_empty:
            continue
        # Fixed global grid prevents duplicate points on adjacent chunks.
        for ix in range(math.ceil(origin[0]/STEP), math.ceil((origin[0]+size)/STEP)):
            if len(rows) >= limit:
                break
            for iy in range(math.ceil(origin[1]/STEP), math.ceil((origin[1]+size)/STEP)):
                if len(rows) >= limit:
                    break
                key = (ix, iy)
                if key in seen:
                    continue
                x,y = ix*STEP-origin[0],iy*STEP-origin[1]
                # Leave a margin at chunk edges where adjacent polygons were clipped.
                if not (.75 < x < size-.75 and .75 < y < size-.75 and safe.covers(Point(x,y))):
                    continue
                a,b = min(n-2,max(0,int(x/g))),min(n-2,max(0,int(y/g)))
                u,v = min(1,max(0,x/g-a)),min(1,max(0,y/g-b))
                z = (heights[b*n+a]*(1-u)*(1-v)+heights[b*n+a+1]*u*(1-v)
                     +heights[(b+1)*n+a]*(1-u)*v+heights[(b+1)*n+a+1]*u*v)
                if not math.isfinite(z):
                    continue
                seen.add(key)
                rows.append({"id":f"street_{ix}_{iy}", "chunk":chunk["id"], "role":"streetlight",
                             "position_cm":[round((x+origin[0])*100,2),round(-(y+origin[1])*100,2),round((z+.28)*100,2)],
                             "status":"estimated_placement"})
    return {"schema":1,"props":rows,"placement":"estimated; not surveyed"}
