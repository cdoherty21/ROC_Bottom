# Rochester railroads

On the map, look for a dashed tan line, a blue dot for a passenger train and an orange dot for freight. Zoom in to see yard tracks, sidings and spurs. In **Favorite places**, choose **Rochester Amtrak** for the Central Avenue approach to Louise M. Slaughter Rochester Station or **Fairport rail crossing** for Railroad Street by North Main Street. The markers show simulated traffic. The game pauses while the map is open.

## Ride or drive

In free roam, choose **Pause → Rochester Amtrak** or visit the station on foot. Use **E** to board a coach. The train departs automatically after three seconds. Use **F** to start in the cab or take over while riding. For freight, fast travel to **Fairport rail crossing** and use **E** to drive. The two pickup points skip the wait by staging the closest train on that service. Elsewhere, walk alongside a stopped locomotive or passenger coach to board it.

| Action | Keyboard | Default controller |
| --- | --- | --- |
| Board, request stop, exit once stopped | E | Y |
| Switch between driving and riding on passenger trains | F | D-pad left |
| Apply power / brake | Hold W / S | RT / LT |
| Emergency brake | Hold Space | RB (Classic) or A (Modern) |
| Change direction while stopped | R | D-pad right |
| Interior / exterior view | V | B |
| Look around | Mouse or A / D | Right stick |

You can also use the on-screen buttons. The cab displays speed in mph between the power and brake indicators. The wheels follow the selected service path. Trains brake to keep clear of another train on the same path and stop short of the map edge. Reverse to drive back. Stop before handing over a reversing passenger train.

To get off, request a stop and press **E** again at zero speed. If there is no clear ground alongside, move farther along the line. Use **Pause → Back to Liberty Pole** to return directly to town. The game saves your last position on foot before boarding, then saves again when you step off.

## Routes and operation

| Corridor | Game service |
| --- | --- |
| CSX Rochester Subdivision | Eastbound passenger trains use the station siding and stop for 38 seconds. Westbound freight takes a separate through track. |
| CSX West Shore Subdivision | Freight runs between the western map edge and the eastern junction near Fairport. |
| Charlotte Running Track | Local freight runs north from the main line. |
| Livonia, Avon & Lakeville | A local works the southern connection within the playable region. |
| Belt Line | A local serves the west and northwest side of Rochester. |
| Rochester & Southern | A local runs from the west to the Belt Line approach. |

The playable network includes approximately 230 track-kilometres, counting parallel tracks separately. The main line dispatches new trains beyond the region boundary. Locals reverse short of their endpoints. Equipment, speeds, frequencies and operating patterns are gameplay approximations. The game simulates dispatch locally without real timetable feeds. The separate Heritage Subway experience remains available.

## Sources and reproduction

Rail data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived database is distributed in [rail_data.mjs](../rail_data.mjs) under the same license. The source is the [OSM France Finger Lakes extract](https://download.openstreetmap.fr/extracts/north-america/us-northeast/new-york/finger_lakes.osm.pbf). The module records the input SHA-256. The game already credits OpenStreetMap in Credits. Heights use the game's USGS terrain and mapped bridge decks.

With a prepared regional map and GDAL Python bindings, run the following from the repository root.

```sh
/usr/bin/python3 tools/rail_network.py /path/to/finger_lakes.osm.pbf .cloud/site/map
node tests/test_rail.mjs
node tests/test_collision_integration.mjs
```

The generator projects to EPSG 32618 using the game origin, clips to the playable outline and selects only ways tagged `railway=rail`. OSM way IDs identify the source lines. Negative IDs in the service paths mean reverse traversal. Refreshing the extract may require checking changed switch and boundary coordinates. The generator fails on disconnected service paths. Vertical profiles are interpolated estimates with a 4% grade limit to avoid jumps at bridge joints.

The 129 level-crossing nodes include multiple tracks at the same road. Matching the nodes to the road graph yields 98 crossing sites. Warning lights and gates use available source tags. Their dimensions and roadside offsets are estimates. Road traffic reacts to approaching simulated trains. Never use game data or the modelled timing for real railway safety decisions.

The QA cameras are `rail-station`, `rail-platform` and `rail-crossing`. The track bed and rails stream with terrain tiles. Nearby trains share car geometries and use the same positions for visuals and collision bodies.
