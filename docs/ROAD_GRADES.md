# Road grades and enclosed pedestrian links
December 28, 2026. The public city-center map had road centerlines in the correct order, but bare-earth LiDAR terrain was interpolated across many overpasses. The lower carriageway climbed into the upper deck: at East Main/Inner Loop the two deck/terrain heights were within 4 cm; at Monroe Avenue/Eastern Expressway within 5 cm. Do not flatten the upper bridge or connect the road graph at crossings.

## Data correction
Run from main on a disposable copy of the real packed map:
```sh
node tools/cloud.mjs map
python tools/road_grade_repair.py .cloud/map
node tools/cloud.mjs build
```
The web publisher now runs this automatically using the same map-data source and build hash as the rest of the game. The upstream map branch remains untouched. The deterministic repair uses existing mapped road spans, 3DEP terrain and existing bridge profiles; no requests or paid data at runtime. A road is cut only where both measured approaches establish a lower continuous road and the center has a conflicting raised plateau. It interpolates along mapped lower carriageways, fades into shoulders, preserves upper decks and leaves other terrain untouched. All coordinates remain the original UTM game metres; the patched packed terrain, bridge data and manifest can be reused by a future Unreal import. `map/road_grade_repair.json` records evidence and unresolved cases; heights between measured samples are estimated, not engineering survey or driving-system data.

On the December 28 city map, 11 confirmed overlapping road/rail-deck crossings were corrected, including both Inner Loop lanes under East Main Street, North Clinton Avenue and Monroe Avenue. 530 terrain samples changed. 61 oversized divided-road bridge widths were brought into agreement with the mapped individual road lane widths; the old outline-based calculation could assign the entire shared bridge outline to each individual carriageway. A further 3 explicitly grade-separated pedestrian overpasses received estimated clearance profiles. 20 chunks with buried/elevated non-surface ways had their ground-surface polygons regenerated. Five ambiguous insufficient-clearance observations initially remained, including railroad bridges where near approaches did not prove the lower profile; three mapped rail crossings remain below 4 m deck-to-ground separation after adjacent repairs; do not claim all crossings are surveyed.

## Skyways
A covered pedestrian connection is not asphalt. The [City Mortimer garage inspection report](https://www.cityofrochester.gov/sites/default/files/2025-07/5-%20Mortimer%20St%20Garage%20Inspection%20Report%202022.pdf) confirms the Sibley connection across Clinton Avenue; [Sibley Square](https://www.sibleysquareroc.com/sibley-square-rochester-ny/commercial) confirms direct skybridge access. The current Sibley interior's second-floor modeled height is 18.67 game metres; the garage's third level connects to this building level. Other known OSM skyway, covered pedestrian and building-connector ways are modeled as enclosed glazed corridors; 12 span records changed. Shapes/details and estimated clearance are not photo-matched or surveyed. Skyway cabin interiors and their building door connections remain unimplemented. Cars, ordinary surface walkers and traffic routes cannot snap onto skyways or railroad decks.

## Collision and motion
The renderer uses shared mitered deck cross-sections rather than overlapping independent strip ends. Vehicles use reachable road decks with the previous elevation and a physical step guard, not the highest 2-D surface; ground-level pedestrian props stay below an overpass. Normal road bridges are drivable, even when not a motorway. Vehicle collision checks use the corresponding height so cars above and below aren't treated as same-lane obstacles. The GPS graph already preserves explicit mapped shared vertices and doesn't create a junction where two geometry lines merely cross. Local/cloud regression tests check one-way ramp transitions and separated overpasses.

## Pavement
Downtown road tone uses the separate derived USGS NAIP atlas with 27,204 valid historical 4m cells across 64 chunks; existing CC0 aggregate remains and lane paint is less uniform. See STREET_RELIEF.md. No fabricated individual cracks or potholes; 2019 imagery isn't proof of 2026 wear.
