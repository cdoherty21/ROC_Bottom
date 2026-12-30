# Ambient cyclists
Cyclists are ordinary fictional background actors, not a live count or real
individuals. The browser uses actual OSM-derived map feature tags in the
published regional snapshots: East Main Street, South Clinton Avenue,
Woodbury Boulevard and the Genesee Riverway Promenade have mapped examples.
No additional map requests or per-frame network calls.

- Accept public, ground-level `highway=cycleway` or explicitly bicycle-allowed
  footway/path/pedestrian linework, marked `cycleway=lane` and side-specific
  lanes, plus explicit shared-lane corridors. No generic sidewalk, restricted
  access, bridge/tunnel, motorway, driveway, or unsupported crossing is inferred.
- Painted lanes follow the same width estimates as `world_trees.road_width`
  and `world_streets.py`, including side-specific direction and one-way tags.
  Exact curb alignment is not a surveyed bike-lane centerline. Every motion
  step checks the corresponding actual pavement class, loaded terrain and
  building/water clearance. Bikes slow for people and traffic; AI traffic
  treats cyclists as obstacles. They do not create a new collision system for
  intentional player impacts.
- Low target up to two bikes; Auto up to four, below or zero in bad weather and
  overnight. Existing ambient pedestrian cap is reduced by current cycling
  actors; adaptive frame budget lowers bike cap. Distant hidden surplus may
  retire; no actors disappear right in front of the player.
- Hidden, separated arrivals and continuous endpoint connections only. A same-direction same-name marked lane can bridge a small width taper
  only with safe continuous clearance. Where a road corridor is unavailable,
  the cyclist stops several metres before its endpoint, rather than inventing a route
  across a junction, bridge or grass. Incomplete mapping limits coverage.
- Original procedural commuter bike/rider meshes; wheel roll follows distance,
  pedals and legs animate, stopped rider lowers one foot. Shared palette,
  batched rigid geometry by material, 3,840 triangles / 20 mesh draws per
  visible cyclist. No new texture/model downloads or paid service.

## Visual birds
Reuse the existing five Low / twelve Auto ground-bird flock (plus unchanged
gull pool); no extra bird population. When far from the old flock and all its
members are unseen, the same flock may settle in a nearby loaded public OSM
park. Candidate homes lie strictly inside the park polygon, must be hidden,
loaded, outside structures and not in water. No daytime flock moves into
view, no private parks, and no invented local wildlife population counts.
Ground birds use the rendered walk-surface height (including curbs), not the lower bare terrain. Existing continuous takeoff, wait and return behavior is retained, while
resting tapered wings fold and ground activity becomes quieter after dark.
