# Expressways (I-490, I-390, I-590, NY 590, Inner Loop)

Owner brief, January 1, 2027. 1 unit = 1 metre. Code: `highway_visual_core.mjs` (pure plan), `highway_visuals3d.js` (drawing), the barrier block in `play3d.js`, `buildBridges` in `water3d.js`, `tools/bridge_fit.mjs` (streets, supports, underpasses).

**From the map (OpenStreetMap tags, County LiDAR):** centre lines, lane counts, one-way directions, exit numbers, destinations, which lane leads where, concrete or asphalt, heights. Curves on the ground keep the cross slope the LiDAR measured. A sign appears only where the map records a destination; its exact spot along the road is representative.

**Typical New York State dimensions (not measured here):** 3.7 m lanes, 4.6 m one-lane ramps, 3 m outer and 1.2 m inner shoulder, 3 m dashes every 12 m, 15 cm lines (left edge yellow, single, as the standard requires on a one-way carriageway), F-shape barrier 81 cm high, W-beam rail, girders 1 m deep, 11 m light poles every 64 m in the city.

**Generated, never to be called surveyed:** wheel tracks, sealed cracks, patches, salt, chipped paint, wall streaks. The setting for estimated wear hides them. This is the one exception the owner asked for to the rule that cracks must come from photographs; it covers expressways only.

Sidewalks and kerbs that the older street data put beside expressways are not drawn. Trees do not stand on the shoulders. Posts, trusses, girders, lights and plates are instanced.

Open: banked bridge decks (ramp decks are level across), walls where LiDAR shows a slope but a real wall is vertical, sign lettering is a standard sans (no Highway Gothic font in the repository), the I-590 north lane sign at the split has no clear spot for its legs, highway traffic.
