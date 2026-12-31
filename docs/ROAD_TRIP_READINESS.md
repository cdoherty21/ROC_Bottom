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

## Measured verification on pinned map

Across all 18,643 tile-neighbor borders (Low and full native stride), and
28,029 ordinary mapped centerline crossings, corrected raw boundary profiles
agree exactly. Original 307 bridge profiles preserved. 49 exact retained
catalog records were flagged; the 50th unresolved source way was not in the
route catalog. All 76,284 records remain visible. Exact region/airport-filtered
driving graph: 230,593 links; 230,463 routable links after 130 unresolved
grade-separation links are flagged, representing 6,176.5 km of routable
centerlines. Largest weak component is 6,098.6 km (98.74%); isolated service
lots/disconnected source components are not joined by invented roads.

Downtown to published Airport public approach (6.435 km), North Main Street
Fairport (15.953 km), Perinton (17.451 km), and Korean War Memorial Highway
(9.802 km) remain connected. West Jefferson test detours from 11.719 km to
13.553 km rather than using an unverified span. These are graph-route tests,
not full-length physical drives.

Actual Chromium Low mode:
- At the Korean War Memorial Highway seam, road-surface samples 2 mm apart
  differed by 1.936298 m before and 0.001197 m after (continuous slope).
  Actual rendered ray matches support. A separate 24.47 m vehicle run through
  the seam region maintained 100 health and solver contact; source-lane
  identity of that specific drive was not logged.
- On source-mapped Ayrault Road bridge (Perinton), actual raycast agrees with
  reachable vehicle deck height at nine centerline points within 3.51 μm.
  Midspan vehicle driven 24.16 m along the elevated deck, no support mismatch,
  100 health. Then full 88.38 m physical drive from mapped western asphalt
  approach through the 78.35 m bridge to eastern asphalt: 472 fixed steps,
  339 exact bridge-source support frames, 134 approach/exit frames, no solver
  mismatch, 100% health. Lower terrain remains separately reachable.
- Both tested in the real game with temporary fixtures and the existing
  vehicle entry/physics controller, not a public save change. Estimated decks
  are not independently measured structural surveys.
