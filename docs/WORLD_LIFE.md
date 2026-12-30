# Rochester street activity in the browser game

## Population and destinations

[2020 Census blocks in TIGER/Line 2024](https://www2.census.gov/geo/tiger/TIGER2024/TABBLOCK20/tl_2024_36_tabblock20.zip) provide POP20 and block internal points. [2024 LODES workplace data](https://lehd.ces.census.gov/data/lodes/LODES8/ny/wac/ny_wac_S000_JT00_2024.csv.gz) provide all covered jobs (C000, JT00). The [block crosswalk](https://lehd.ces.census.gov/data/lodes/LODES8/ny/ny_xwalk.csv.gz) groups them by county subdivision. Rochester has 211,328 residents and 151,974 jobs, within Monroe County's 759,443 residents and 400,602 jobs. A job is not necessarily a unique commuter. These different-year totals are historical indicators.

The game samples nine adjacent 200 m cells of the county grid. Each block is attributed to its internal point, which can displace activity in large blocks. A second grid samples 20 m cell centres in OpenStreetMap polygons from game snapshot fd2f36e. It distinguishes surface parking from parks, recreation grounds, sports pitches, play areas and selected businesses or campuses. © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Regenerate both grids after a map update. County population coverage does not extend the playable streets.

Nearby jobs increase daytime activity with a weekend reduction. Parks attract joggers and strollers during daylight, less so in rain. Surface lots suppress the local budget and exclude ordinary pedestrian spawns in their mapped cells. Route choices weight destinations without overriding sidewalk, collision or hidden-spawn rules. Walkers use the street network near destinations. No park interiors, visitor counts or observed individual paths are inferred. The coefficients, fixed daylight window, colors and outfits are design estimates.

## Vehicle volumes

[FHWA TMAS 2025](https://highways.dot.gov/policy/policy-information/data-programs/tmas) station metadata identifies five Monroe County sites. Station 004341 on NY 31 east of NY 65 is the surface arterial. All four lanes across 261 weekdays and 104 weekend days supply the hourly profile. At 08:00 the station averaged 1,114.85 weekday and 471.32 weekend vehicles. The day-weighted hourly shares sum to one average day. The shared profile is a proxy on other roads. Simulated day zero is Monday. Reloading from a saved hour starts the weekly cycle again.

For each directed road, multiply daily vehicles by hourly share and estimated travel time in hours at 75% of road speed. Divide by two on bidirectional roads. The 220 m local sample uses legal spawn slots weighted by their share of the segment. Segments too short for a slot contribute no spawn demand. Unmatched roads use 22,000 times the squared road-class weight. Interpolate between hours and sample fractional demand every 35 seconds. Render caps, signals, occlusion, road availability and player movement limit realized flows. Bus frequency retains its separate simulation schedule. No live feeds.

Rebuild with the repository's Python environment including pyproj. Pass the files linked above and a directory containing all twelve FHWA 2025 monthly CCS zip files. The second command prints the two arrays used by gameplay.js.

```sh
python tools/street_activity.py tl_2024_36_tabblock20.zip ny_wac_S000_JT00_2024.csv.gz ny_xwalk.csv.gz .cloud/map/chunks
python tools/traffic_hours.py /path/to/2025
node tests/test_street_activity.mjs
```

## Underlying road and pedestrian systems

The browser uses the existing directed, surface-only OSM road graph and signal controller. The game's day/night demand curve is a **model**, not a live traffic service. This pass adds location-dependent traffic density (local road supply and measured/class-estimated demand), weighted through-road routes, hidden and clearance-checked spawns, gradual hidden retirement when demand falls, individual driving pace, slower wet-road speed and increased following clearance. Bus activity reduces during quiet simulated hours; bus routes/stops are still gameplay estimates, not RTS timetables. Render population limits are unchanged (Low 9 cars, High 22, plus capped buses).

## Historical traffic evidence
**2025 Annual Average Daily Traffic (AADT), New York State Department of Transportation Highway Data Services Bureau, Traffic Monitoring Section.** [Traffic Data Viewer](https://www.dot.ny.gov/tdv) publishes the [2024–2025 GDB download](https://dot.ny.gov/document/gdb-shapefile-aadt-2024-2025zip). The verified 51 MB archive was published July 2026; the 2025 layer contains 55,688 statewide records. SHA-256: `60e06be25df42d681be5b42eac89040d2904cb95c79c301c7f795c2b3f2b3a2d`. The geographically bounded extract returned 1,900 combined-direction Monroe County rows, all calculation year 2025. AADT is an annual statistical estimate, not current live or hourly counts. The derived file contains only factual count, actual/factored classification, station and year associated with existing game road IDs/geometry; no state source geometries, raw archive, operational detail or imagery is distributed. Keep source attribution and [NYSDOT terms](https://gis.dot.ny.gov/hostingny/rest/services/Roadways/Traffic_Monitoring/FeatureServer) with the data.

Against actual map-data revision `fd2f36e`, 910 developed chunks and 3,331 unique named surface road ways, the regenerated lookup has **988 strong matches**, 522 reported actual and 466 factored. This is 132 more than the prior 856-entry 2019 data: 818 retained matches all have the same source station ID and revised counts, 170 new matches, 38 old matches withheld; 11 ambiguous candidates rejected. Match rules require normalized matching names, >=80% length within 10 m of one source station, >=80% aligned samples (direction cosine >=0.88), no materially close competing station, and no bridges/tunnels/grade-separated streets. A full game-coordinate signature (centimetres, orientation-independent) is checked before the graph splits a road into driving edges. Changed/reused IDs cannot receive stale counts. Duplicate tile copies with inconsistent coordinates are excluded. AADT informs route weights and estimated vehicle occupancy. The 2025 class medians primary 11,957 (404), secondary 9,563 (259), tertiary 5,958 (204) inform fallback weights; the 113 matched residential roads' median of 325 cannot represent every residential street, so residential and minor priors stay conservative gameplay estimates. Source count examples: Exchange Boulevard 13,374 (2019) to 3,414 (2025), State Street 17,750 to 8,628, Lake Avenue 27,809 to 19,918, on matching station IDs. These values change simulated relative density, not the road geometry or exact vehicle counts.

Reproduce (Python Shapely and pyproj, GDAL/ogr2ogr):
```sh
# Download and unzip the official GDB locally; keep it outside the repository.
ogr2ogr -f GeoJSON aadt2025.geojson AADT_2024-2025.gdb AADT_2025 -spat 265000 4769000 300000 4800000 -t_srs EPSG:32618 -dim XY -select RdName,RCSTA,FEDERAL_DIRECTION,CALCULATION_YEAR,AE_FLAG,AADT,COUNTY_FIPS -where "AADT > 0 AND (FEDERAL_DIRECTION = 0 OR FEDERAL_DIRECTION = 9)"
python tools/traffic_counts.py .cloud/map aadt2025.geojson traffic_counts.mjs
node tests/test_traffic_demand.mjs
```
Re-run against newer source/map releases. The active renderer reads a small bundled source file only; new map geometry with no exact signature falls back to road class rather than loading this historical observation.

Motorways, elevated bridges and tunnels remain outside the surface AI graph in this pass: grade-aware route connectivity must precede adding AI traffic there. Player road geometry and collision fixes are not touched.

## Pedestrian routines

People choose connected multi-street simulated journeys in either direction (vehicle one-way restrictions do not apply to walking). The same rendered pavement polygons used for foot height also validate sidewalk routes; segment-by-segment crossing and rejoining eliminate corner teleports. If no mapped pavement data exist, the previous roadside estimate is retained and collider checks still apply. They yield to other people, pause and detour around obstructions, check a visible phone, talk with nearby pedestrians, and move at different actual speeds. Animation uses actual travel distance rather than assuming all walkers move at a fixed pace. The existing close model, CC0 rig and clothing system stay in use, with 128 appearance seeds across ten base looks and persona-specific clothing.

The pedestrian budget uses mapped road length and connected junctions within 135 m plus proximity to Rochester's downtown transit center. Rush hour favors commuters, lunch favors strolling and talking, rain changes the mix and walking pace, and people retire out of view as demand falls. This is a modeled population, not observed pedestrian counts or real individual routines. Population caps are unchanged. No new runtime requests or paid services.

Tests: `tests/test_pedestrian_life.mjs`, `tests/test_traffic_control.mjs`, `tests/test_traffic_demand.mjs`. On the actual Rochester Low browser build at Franklin Street, a standalone run of 250 70ms simulation steps (2,735 actor observations) found no pedestrian collider entry and max single-step movement 0.2143 m, compared with a 10.96 m corner jump in the baseline. A visible phone prop was inspected in the real game. These are cloud software-rendered observations, not a laptop performance claim.

## Ambient local activity (December 30)
The existing three fictional kiosks can now attract passing civilian pedestrians. No new character actors, extra crowd budget, money transfer, mission progress, or new business information is introduced. When a nearby open kiosk has no visitors, one normal hidden arrival can be chosen from cached local sidewalk approach slots on the existing road graph. A visit uses a short, verified continuous pavement path to a clear spot beside an open stall; it stays out of the counter and player interaction radius. At most two visitors total, one per kiosk, with a cooldown (the existing regional Low/Auto pedestrian budget is unchanged) and an uninterrupted route return. Closed/unlocked state is checked by the existing shop system. If no clear unseen path exists, the normal street-spawn logic runs instead. Rain shortens visits and reduces scheduling frequency. NPC interactions acknowledge waiting at signals, browsing and quiet nights without adding named story characters or canon. No real Rochester businesses are represented by these fictional kiosks.

Decorative plaza pigeons now take off, hold away from an occupied landing area, and descend gradually instead of vanishing and immediately reappearing at their starting point. Nearby ambient models are reused; birds, dog and helicopter updates are skipped when farther than their fixed visibility ranges. The original models, map, player controls and mission systems stay unchanged.

Validation: `node tests/test_ambient_stops.mjs` tests continuous mapped pavement, obstacles, actor cap, cooldown, closure, route return, greetings, and continuous bird motion. These are modeled ambient routines, not measured counts or real business schedules.
