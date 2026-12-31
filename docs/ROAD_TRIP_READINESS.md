# Road-trip readiness: retained Rochester map

Audit on the pinned published compact map (9,441 pairs of 256 m geometry/detail
tiles, release eb693b9994). This is a network/data audit, not a claim that a
person drove all 76,284 road catalog records.

- 76,284 road records / 413,299 centerline links: no invalid coordinates.
- Before remediation, 39,853 drive-eligible records; 69,087 walk-eligible
  records. Independent service lots, private drives and legal dead ends are
  retained; no synthetic shortcuts or private access changes.
- Ordinary pavement: 65,584 eligible tile memberships, 6,159 km of clipped
  centerline, no uncovered centerline interval over 0.1 m in the mapped
  ordinary-road polygon audit. All 9,441 chunk geometries are unchanged.
- 18,643 neighbor borders / 28,029 ordinary road crossings. Mixed-detail rims
  produced 292 gaps over 0.01 m, 21 over 0.1 m and a 1.936 m worst measured
  discrepancy on the Korean War Memorial Highway. Copy only existing fine
  border samples to their coarse neighbor. Use the same edge triangle
  partition in render, ground queries and conforming overlays. Native terrain
  grid, original coordinates and all nonboundary coarse cells are preserved.
- Existing road bridge inventory: 495 tagged mapped ways, 122 had original
  deck records. Regional terrain in the other tiles previously omitted bridge
  records. The publication pipeline now builds 323 source-aligned **estimated**
  deck profiles (18.35 km), keeping all original bridge/water records.
  These are not surveyed heights. Native endpoint elevations, grade, lower
  road clearance and terrain-obstruction tests are required. Original LiDAR
  evidence wins; no fabricated pier placement, shortcut or arbitrary raising
  of decks/flattening of terrain.
- 50 unverified spans remain on a remediation queue: 18 underpass clearance,
  21 terrain obstruction, five approach grade, six connected-span withheld.
  They remain mapped/name-indexed, but both traversal directions are excluded
  until verified; exact IDs and reasons are in the generated
  `regional-bridge-readiness.json`. The utility does not delete any roads.
- Estimated-deck and seam metadata compressed impact: about 0.4 MB in
  the pinned packed-map test. No new texture pack, vehicle model, render
  quality setting, world boundary or road footprint changes.

Reproduce on staged packed data using `tools/pack_regional_bridges.py`,
`qa/verify_road_trip_map.py` and `qa/check_road_trip_browser.py`. Unit tests
cover bridge estimate rejection, exact road identity and preservation,
both native terrain strides, render/query seam partition agreement,
and route detours around an unresolved span.
