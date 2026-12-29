# Regional road chart
The chart is an offline cartographic reference only, shared by the full map, GPS and minimap.
It must not supply road physics, route graph, traffic, or address search. Roads outside developed
3D chunks are reference geography, not playable road geometry.

Source: 2026 U.S. Census TIGER/Line, Monroe County All Roads, public-domain federal data.
https://www2.census.gov/geo/tiger/TIGER2026/ROADS/tl_2026_36055_roads.zip
SHA-256: 55bafcd5bef0823d8e0f583bc31a9b95b2d3854e5879efee0a3065d6e9f46845

Rebuild with Python, pyogrio, numpy, pyproj and shapely: `python tools/build_road_chart.py tl_2026_36055_roads.zip`.
The generator clips against cloud/roc_region.json and deduplicates coincident aliases. 12,724 source rows
yield 10,629 selected unique line parts. 73 spatial tiles of 4,096m and one index total ~530 KB gzip.
The overview draws only primary/secondary roads (16m simplification), mid zoom adds numbered routes (5m),
closer zoom draws residential and then minor/access roads (0.7m) with progressively thicker strokes.
Building footprints appear only within the developed footprint dataset at close zoom.
The minimap always requests the nearby detailed road layer; it never needs county-wide local geometry.
Road positions and classifications reflect the Census source, not an assertion of current route accessibility.
No external runtime requests, subscriptions, or new APIs are needed.
