# Expressways (I-490, I-390, I-590, NY 590, Inner Loop)

Owner brief, January 1, 2027. 1 unit = 1 metre. Code: `highway_visual_core.mjs` (pure plan), `highway_visuals3d.js` (drawing), the barrier block in `play3d.js`, `buildBridges` in `water3d.js`, `tools/bridge_fit.mjs` (streets, supports, underpasses).

**From the map (OpenStreetMap tags, County LiDAR):** centre lines, lane counts, one-way directions, exit numbers, destinations, which lane leads where, concrete or asphalt, heights. Curves on the ground keep the cross slope the LiDAR measured. A sign appears only where the map records a destination; its exact spot along the road is representative.

**Typical New York State dimensions (not measured here):** 3.7 m lanes, 4.6 m one-lane ramps, 3 m outer and 1.2 m inner shoulder, 3 m dashes every 12 m, 15 cm lines (left edge yellow, single, as the standard requires on a one-way carriageway), F-shape barrier 81 cm high, W-beam rail, girders 1 m deep, 11 m light poles every 64 m in the city.

**Generated, never to be called surveyed:** wheel tracks, sealed cracks, patches, salt, chipped paint, wall streaks. The setting for estimated wear hides them. This is the one exception the owner asked for to the rule that cracks must come from photographs; it covers expressways only.

Sidewalks and kerbs that the older street data put beside expressways are not drawn. Trees do not stand on the shoulders. Posts, trusses, girders, lights and plates are instanced.

**Traffic** (`highway_traffic.mjs`, tests/test_highway_traffic.mjs): cars keep the mapped limit (55, 45 or 40 mph; advisory speeds on ramps), follow at about a second and a quarter, slow for bends, pass, and merge nearest first into the outer lane. They take only exits that lead to more expressway. Up to 18 cars on Low, 34 otherwise, fewer at night; numbers are not counts. City cars (`roadLimit` in gameplay.js) keep each street's posted limit, or a typical one where no sign is mapped (30 mph in the city).

**Banking:** `deckBank` in road_grade_core.mjs tilts expressway decks up to 6 % in curves, for the picture and the wheels alike. The slope is a standard value, not measured.

**Retaining walls (January 1, 2027).** `tools/wall_fit.mjs` runs after `bridge_fit` in every map build. The 2 m survey grid turned upright walls into ramps. Where the ground beside an expressway rises faster than 0.85 m per metre (grass cannot), it places an upright wall, levels the road side and keeps the upper street at its own height right up to the edge: 101 walls, 7.9 km. Place and height come from the LiDAR; panels, parapet, coping and stains are typical or generated, not surveyed.
- `wall_core.mjs` is the shared rule: `terrainMeshHeight` returns the upper level from the face on, so picture, cars and people agree. Paving is cut at the face (`wallSplit`). The last 8 m of a wall ease into the bank.
- No wall touches an expressway lane; the street above keeps its width. Under a bridge the parapet stops and the ground meets the deck.
- **River walls (January 2, 2027).** `findBanks` stands a wall at the edge of the Genesee between Court and Andrews Streets where the bank climbs at least 1.7 m in the first 2 m (six walls, 770 m). Position follows the mapped water edge, height the LiDAR; the stone look is the same estimate as on the expressways. Ground in front of a wall is pulled down for 5.75 m, one diagonal of the coarse 4 m mesh, and the upper level reaches 11.5 m behind the face (`WALL_BACK`), so no spikes show. Views: `river-wall`, `river-wall-west`, `river-wall-hotel`.
- The same step levels paved shoulders that the grid had lifted onto the bank.
- Tests: `node tests/test_walls.mjs`. Views: `wall-loop`, `wall-loop-air`, `wall-490`, `wall-490-air`, `wall-south`.

Open: cars briefly overlap at a few busy merges, sign lettering is a standard sans (no Highway Gothic font in the repository), the I-590 north lane sign at the split has no clear spot for its legs.
