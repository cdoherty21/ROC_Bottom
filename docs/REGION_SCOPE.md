# ROC Bottom story region

The owner supplied a rough blue map outline on December 28, 2026. The outer
land boundary now follows 2024 Census town/city polygons for Greece, Gates,
Rochester, Irondequoit, Webster, Penfield, East Rochester, Brighton, Pittsford,
Perinton, Henrietta and most of Chili. A game-metre polygon trims Chili's
southwest fringe; minor deviations from the sketch are deliberate. The
surrounding lake is cartographic context, not playable land. Fairport,
Pittsford, Webster and East Rochester villages have separate colored outlines.

The same RegionMap renderer is shared by the full-screen GPS, route minimap,
HUD minimap and retained Studio screens. Navigation outside the selected region
is blocked. Town colors denote the overall intended scope, not completed
buildings; the current browser map still contains the existing city-centre
road/building network only.

Census public-domain geometry is acquired by world_regions.py. Its version-3
land polygon clips future OSM snapshots, which retain full source geometry for
crossing features to avoid road seams. The old version-2 snapshot is rebuilt
under version 3 instead of reusing its wide coverage. Coordinates, OSM IDs,
campaign staging sites, photoreal assets, source datasets and Unreal exports
remain intact. No data is destroyed from the owner's source archives.

The previous public region outline described 3,406.9 km² (39 municipalities).
The repacked map describes 871.9 km² (12 municipalities), a 74.4% reduction
in geographic scope. All 575 existing detail chunks lie wholly inside the
new polygon. Their size is unchanged; large savings only apply to avoiding
out-of-scope expansion. The old region overlay was about 46.9 KB gzip and
the new overlay about 20.0 KB gzip (27.0 KB saved), not a major reduction to
the current 155 MB city map.

cloud/roc_region.json is a reproducible transitional layer derived from the
existing map-data branch's Census geometry (source build 06c4098).
world_regions.restrict_legacy provides its generation; tools/region_pack.mjs
applies it only to an assembled legacy site, not map-data itself, and refuses
an incompatible old export. New maps use freshly acquired version-3 boundaries.
