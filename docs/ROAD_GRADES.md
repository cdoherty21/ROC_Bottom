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
The renderer uses shared mitered deck cross-sections rather than overlapping independent strip ends. Steep ground-road triangles are clipped to the actual terrain grid diagonals instead of intersecting the embankment; flat road surfaces keep the existing tessellation. Vehicles use reachable road decks with the previous elevation and a physical step guard, not the highest 2-D surface; ground-level pedestrian props stay below an overpass. Normal road bridges are drivable, even when not a motorway. Vehicle collision checks use the corresponding height so cars above and below aren't treated as same-lane obstacles. The GPS graph already preserves explicit mapped shared vertices and doesn't create a junction where two geometry lines merely cross. Local/cloud regression tests check one-way ramp transitions and separated overpasses.

## Pavement
Downtown road tone uses the separate derived USGS NAIP atlas with 27,204 valid historical 4m cells across 64 chunks; existing CC0 aggregate remains and lane paint is less uniform. See STREET_RELIEF.md. No fabricated individual cracks or potholes; 2019 imagery isn't proof of 2026 wear.

## Actual browser Low check
At East Main / Inner Loop the smoothed game terrain had only 1.81 m deck-to-ground separation before repair, versus 6.02 m after. The same XY coordinate resolves to the lower Inner Loop way 605942556 at 0.41 m and upper East Main way 79146406 at 6.27 m. Actual car simulation drove 25.6 m through the crossing, ending at 9.67 m/s, with height staying between 0.21 and 0.42 m. Sibley/N. Clinton skyway had only 0.28 m separation before and 7.16 m after; vehicle elevation remains on the street at both queries, not on the pedestrian enclosure. Low screenshots use matching camera and time; cloud software-render counts are not the owner's laptop FPS.

## Drivable ground and parking access (December 28)
The AI traffic graph is not a physical road boundary. Previously, every
footprint sample outside a buffered road centreline returned a soft collision;
cars could be immobilized by an invisible fence in an open parking lot.
The physical vehicle query now accepts loaded, reachable ground including
driveways, parking, sidewalks and plazas. Real obstacles, bridge railings,
deep water and large unsupported height transitions still stop cars.
Traffic contact uses each rendered car's dimensions, not a universal circle.
Visible non-Low highway barriers now use matching cross-section collision
rings, rather than relying on an invisible centreline fence. A saved vehicle
can be restored in a valid parking lot. No navigation-graph intersections
or geographic coordinates were changed.

Walking and driving use the same terrain triangles as the rendered quality
level. The walking capsule is no longer inflated a second time in its
movement probe. Bounds indexes built per loaded tile narrow the hot collision
and street-surface queries; they retain all bounds that can intersect a probe.
Shared lamp collisions stop at the model's actual height instead of extending
through elevated streets. The improvement is not yet a full rigid-body
suspension or a survey of every driveway/curb.

**Real browser regression:** a mapped paved parking entry near the Liberty
Pole, from game coordinate (-628.281, 684.725) toward (-623.967, 694.038),
had a clear, loaded footprint. On the previous release, the same car and
throttle moved 0.935 m before repeatedly stopping; with the collision policy
repair it traveled the entire 10.36 m into the lot, retained 100 health, and
was no longer on an AI road. This is an actual Low browser simulation, not
an assertion of laptop frame rate. Tests cover physical walls, water,
bridge rails/grades, narrow walking gaps, rendered height and contact bounds.
See STREET_RELIEF.md for the parking-line bake and its evidence limits.
