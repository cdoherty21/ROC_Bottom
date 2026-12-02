"""Synthetic OSM extract with a plausible Monroe-sized county boundary (for subprocess tests)."""
import random
from pathlib import Path


def write_county_pbf(path, padding_nodes=20000, seed=7):
    import osmium
    from osmium.osm.mutable import Node, Way, Relation
    path = Path(path)
    path.unlink(missing_ok=True)
    rnd = random.Random(seed)
    w = osmium.SimpleWriter(str(path))
    try:
        # ~60.9 km x 58.9 km square around the ROC origin (about 3,590 km2).
        corners = [(-77.95, 42.95), (-77.20, 42.95), (-77.20, 43.48), (-77.95, 43.48)]
        for i, (lon, lat) in enumerate(corners, 1):
            w.add_node(Node(id=i, location=(lon, lat)))
        road = [(-77.600, 43.150), (-77.596, 43.153), (-77.590, 43.156), (-77.580, 43.160)]
        for i, (lon, lat) in enumerate(road, 11):
            w.add_node(Node(id=i, location=(lon, lat)))
        house = [(-77.5950, 43.1540), (-77.5945, 43.1540), (-77.5945, 43.1544), (-77.5950, 43.1544)]
        for i, (lon, lat) in enumerate(house, 21):
            w.add_node(Node(id=i, location=(lon, lat)))
        for n in range(padding_nodes):  # untagged filler so downloads take measurable time
            w.add_node(Node(id=1000 + n, location=(rnd.uniform(-77.9, -77.3), rnd.uniform(43.0, 43.4))))
        w.add_way(Way(id=10, nodes=[1, 2, 3, 4, 1]))
        w.add_way(Way(id=11, nodes=[11, 12, 13, 14], tags={'highway': 'residential', 'name': 'Fixture Street'}))
        w.add_way(Way(id=12, nodes=[21, 22, 23, 24, 21], tags={'building': 'house'}))
        w.add_relation(Relation(id=20, members=[('w', 10, 'outer')],
                                tags={'type': 'boundary', 'boundary': 'administrative', 'name': 'Monroe County', 'admin_level': '6'}))
    finally:
        w.close()
    return path
