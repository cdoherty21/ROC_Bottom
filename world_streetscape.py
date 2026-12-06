"""Repeatable street infrastructure derived from the chunk street surfaces (world_streets).

* ``curbs``: polylines where a sidewalk meets the carriageway. The Blender build raises the
  sidewalk and lays a granite curb module along each one.
* ``lamps``: street-light positions every ``LAMP_SPACING`` metres along the curbs, set
  ``LAMP_SETBACK`` metres back onto the sidewalk with the arm facing the road.

Inputs and outputs are chunk-local metres (the same frame as world_streets.generate).
Positions are a regular pattern, not surveyed street furniture.
"""
import math

LAMP_SPACING = 30.0
LAMP_SETBACK = 0.6
MIN_CURB = 1.0  # m: shorter curb fragments are noise from polygon clipping


def _union(streets, kinds):
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    parts = []
    for s in streets:
        if s.get('kind') in kinds and s.get('rings'):
            poly = Polygon(s['rings'][0], s['rings'][1:])
            if poly.is_valid and not poly.is_empty:
                parts.append(poly)
    return unary_union(parts) if parts else None


def _lines(geom):
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == 'LineString':
        return [geom]
    if hasattr(geom, 'geoms'):
        return [g for part in geom.geoms for g in _lines(part)]
    return []


def curbs(streets, size):
    """Curb polylines [[[x, y], ...], ...] inside the chunk."""
    from shapely.geometry import box
    from shapely.ops import linemerge
    road = _union(streets, ('road', 'parking'))
    walk = _union(streets, ('sidewalk',))
    if road is None or walk is None:
        return []
    # The chunk border is where clipped surfaces end, not a curb: keep 1 cm inside it.
    edge = road.boundary.intersection(walk.buffer(.3)).intersection(box(.01, .01, size - .01, size - .01))
    lines = _lines(edge)
    if len(lines) > 1:
        lines = _lines(linemerge(lines))
    return [[[round(x, 3), round(y, 3)] for x, y in line.coords] for line in lines if line.length >= MIN_CURB]


def lamps(streets, curb_lines, spacing=LAMP_SPACING, setback=LAMP_SETBACK):
    """[[x, y, heading_deg]]: heading is the direction the lamp arm points (toward the road),
    counter-clockwise from +x (east)."""
    from shapely.geometry import LineString, Point
    walk = _union(streets, ('sidewalk',))
    road = _union(streets, ('road', 'parking'))
    if walk is None or road is None:
        return []
    out = []
    for coords in curb_lines:
        line = LineString(coords)
        if line.length < spacing / 2:
            continue
        s = (line.length % spacing) / 2 or spacing / 2  # centre the pattern on the curb run
        while s <= line.length:
            p = line.interpolate(s)
            q = line.interpolate(min(line.length, s + .5)) if s + .5 <= line.length else line.interpolate(s - .5)
            dx, dy = q.x - p.x, q.y - p.y
            if s + .5 > line.length:
                dx, dy = -dx, -dy
            n = math.hypot(dx, dy) or 1.0
            nx, ny = -dy / n, dx / n
            for sign in (1, -1):
                cx, cy = p.x + sign * nx * setback, p.y + sign * ny * setback
                if walk.contains(Point(cx, cy)) and not road.contains(Point(cx, cy)):
                    heading = math.degrees(math.atan2(-sign * ny, -sign * nx))
                    out.append([round(cx, 2), round(cy, 2), round(heading, 1)])
                    break
            s += spacing
    return out


def furnish(entry, size):
    """Add curbs and lamps to a Blender input chunk entry in place."""
    streets = entry.get('streets') or []
    entry['curbs'] = curbs(streets, size)
    entry['lamps'] = lamps(streets, entry['curbs'])
    return entry
