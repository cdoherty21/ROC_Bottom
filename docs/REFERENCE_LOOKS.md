# Hand-matched looks for the Liberty Pole spawn view

Status: **hand-matched, not photographic.** These are original procedural textures painted by eye
from a street-level reference view near 280 E Main St / Andrew Langston Way (the I ♥ ROC lawn).
They do not use any photo pixels. Google Street View images must never be copied into the game
or this repository; use them only to look at.

## What the reference view shows (keep this so future sessions don't start from zero)

Reference camera: on Andrew Langston Way at East Main Street, about x -704, y 519 in game metres,
looking south-south-east toward the Parcel 5 lawn (`roc3d.setView({x: -704, y: 519, h: 2.6, yaw: 3.62,
pitch: 0.05, fov: 76})` at a 1600 x 625 viewport roughly matches the reference framing).

| Look (`reference_looks.js`) | Real building in the view | OSM key | Notes |
|---|---|---|---|
| `brick_arched` + `brick_shopfront` base + `brick_cornice` top | Sibley Triangle Building, 335 E Main St (far left) | `osm-way-127291703` | Romanesque; round-arched windows with stone arch rings, string course every second storey, sandstone sills; ground-floor shopfronts (~5.2 m) with sign band and banners; brick corbel table under a stone coping |
| `white_strips` + `lobby` base | One East Avenue (white tower, centre left) | `osm-way-608182368` | White stone piers with continuous black window strips (dark spandrel panel each floor, faint weathering streaks); real recessed lobby (~6.5 m high): glass wall inset 3 m (estimated depth) under a white soffit, with 3D tapered white columns every ~7.2 m (spacing estimated) at the old wall line. The player can walk under the overhang |
| `mint_glass` | Five Star Bank Plaza (pale glass tower right of One East Avenue) | `osm-way-108282592` | Pale mint-grey ribbon glazing with light horizontal bands |
| `tan_brick` | Richford Hotel, 65-67 Chestnut St (tan tower behind) | `osm-way-608168471` | Muted brown-tan masonry, plain windows |
| `grey_capped` (+ `dark_band` top) | Tower 280 at Midtown, 280 E Broad St (big light grey block across the lawn) | `osm-way-608174740` | Light grey precast with a tight even grid of small windows; top ~13 m dark blue-grey glazing |
| `dark_tower` | Xerox Tower, 100 S Clinton Ave (tall near-black tower behind Tower 280) | `osm-way-108356312` | Dark brown-black with a fine window grid and lighter vertical fins |
| `glass_podium` | Low glass building at the back of the lawn | `osm-way-1341562526` | Dark green-grey curtain wall with grey spandrel band; OSM height missing (6 m default) |
| `grey_punched` (approximate) | Windstream, right edge of the view | `osm-way-293094659` | Light building with dark windows; only seen small and behind trees |

Street dressing in the view: lawn with the blue **I ♥ ROC** letters (red heart) on a low concrete
plinth, green-painted bike lane, black lamp posts, young street trees, pale hazy summer sky.

## How a look gets onto the right building

1. In the 3D downtown game, face a building and press **I**.
2. Press **1–8** to give it a look (**0** = automatic). It is saved in that browser at once.
3. Stand where the I ♥ ROC sign is, face the lawn and press **L** to place the sign.
4. Press **C** and paste the list to Claude, who commits it to `BUILDINGS` / `PROPS` in
   `reference_looks.js` so it is permanent and survives a new browser or PC.

## Street dressing now drawn from map data

- Green bike lanes come from OSM `cycleway=lane` / `cycleway:left|right|both=lane` tags (`world_streets.py`
  layer `bike`, streets cache version 2). Width and position are estimates (a 1.5 m lane against the edge line).
- A white line separates each bike lane from traffic (dropped through junctions like the other lines).
- Crosswalks come from OSM `footway=crossing` ways and their `crossing:markings` tag: `lines` = two
  edge lines (the Andrew Langston Way entrance), `zebra` = bars parallel to traffic, `zebra:paired` =
  bars in pairs (the signalled East Main crossings), `no`/`unmarked` = nothing. Streets cache version 3.
- A blue street-name blade "Andrew Langston Way" with a ONE WAY plate (arrow along the one-way) stands on
  the south-east corner of East Main and Andrew Langston Way (`PROPS`, kind `street_sign`).
- Mapped lawns (`landuse=grass`, `natural=grass`) are drawn as turf. Parks whose lawns are mapped
  separately (Parcel 5) are paved between them, because the 2018 aerial still shows paint that is gone.
- The aerial's baked blue tower shadows are lifted to a sunlit pavement tone; strongly saturated
  blue (old plaza paint) is shown as concrete.
- Lamp posts are only placed on curbs that face a road (no rows along park paths), every ~32 m.
  Positions are still estimates, not surveyed.

## How looks are tiled

Each look paints one window bay x one storey; `paintTile()` lays out 4 x 4 of them in one 1024 px texture
with per-window variation (some blinds lowered, slightly different reflections), so a wall repeats every
4 bays and 4 storeys instead of every bay. A look can name a different ground floor (`base`) and top band
(`top`); window rows of each band count from that band's own bottom edge.

## Video photo looks, wall patches and LiDAR massing (December 6, 2026)

The owner supplied a walking video of downtown (`Walk Through Downtown Video.mp4`, local only; authorship and
rights unknown, so nothing cut from it is committed, exported or redistributed). `tools/roc_video_facades.py`
turns frames into facade material; `tools/video_facades.json` holds only timestamps and pixel corners.

- **Photo looks**: a look with `photo: '<tile>'` loads `facades/tiles/<tile>.jpg` (via `/api/facade/tile`) in
  place of its painted canvas; the painting remains the fallback when the tile is missing. A tile covers
  4 x 4 bays/storeys unless `photoCells: [bays, storeys]` says otherwise. Tiles: Sibley Tower upper storeys
  (frame 312, east face toward the plaza), Sibley Tower stone storefront bay (309), Sibley store block (282).
- **Wall patches**: a spec entry with `chunk/building/wall/region` places one rectified photo on part of one
  wall (`region` = metres along the wall from its first corner, metres above base) through the reviewed-facade
  index, status "video-rectified photo patch (approximate)". The Monroe County Savings Bank's East Main front
  (frame 292) is the first: corners at the eave and sidewalk; the roof and dormers above the eave are projected
  flat onto the wall, and a lamp post and street tree occlude its right half.
- **Painted from video** (not photographic): `temple_tower`/`temple_base` (Temple Building) and
  `colonial_brick`/`colonial_shop` (the savings bank's other walls).
- **LiDAR massing** (`world_massing.py`, `/api/massing`, `massing.json` under the detail cache): footprints near
  the spawn split into nested height tiers from a 1 m LiDAR surface (Sibley: store ~23-28 m, tower ~50 m,
  top ~56 m). Small upper pieces hugging a taller neighbour are dropped as that neighbour's spilled points.
  A look can give per-tier styles (`tiers: [...]`, lowest first); Sibley uses the store look below the tower,
  except where a lower-tier wall lies directly under the tower's wall: that wall wears the tower look from the base up
  (see the Sibley side-by-side check in [SHARED_WORLD.md](SHARED_WORLD.md)).
- **Liberty Pole** prop: steel mast with 48 cables to a 10.5 m ring and a light ring, positioned from the plaza
  outline and the camera pose of frame 309 (about -710, 549); height 58 m is an estimate.

Rebuild after changing the spec: `py -3 tools/roc_video_facades.py build`; rebuild massing: `py -3 world_massing.py`.

## Genesee Brewery and Brew House (December 6, 2026)

Reference photos are Wikimedia Commons images, kept locally under
`data/world/reference-photos/commons/` and never committed:

| File | Author, date | Licence |
| --- | --- | --- |
| Genesee Brewery.jpg | DanielPenfield, 2010-08-29 | CC BY-SA 3.0 |
| Genesee Brewery west side partial.jpg | DanielPenfield, 2010-08-29 | CC BY-SA 3.0 |
| GeneseeBeer3.JPG | Brian Stiehler, 2010-09-01 | Public domain |

The looks are original paintings; no photo pixels are used.

- **`brewery_limestone`:** buff rubble limestone with small punched windows, as on the mill block
  at the gorge rim.
- **`brewery_stucco`:** the cream-painted plant walls.

Assignments:

- **`osm-way-531178941`** (Genesee Brewery plant, 445 St Paul St): `brewery_stucco`.
- **`osm-way-531178945`** (Genesee Brew House, 25 Cataract St): `brewery_limestone`. This is a
  brewery-style stand-in. No openly licensed photo of the Brew House facade was found on Commons
  or in the Rochester reference atlas, so its real facade is unverified.

The 2010 photos may be out of date. The rooftop GENESEE BEER & ALE sign, silos and trestle are not
modelled yet. Water, falls and bridges are described in [WATER_AND_BRIDGES](WATER_AND_BRIDGES.md).

## Landmark crowns (December 8, 2026)

From the owner's photos (docs/REFERENCE_PHOTOS.md; photos local only). Rooftops are 3D pieces from `landmarks3d.js`, put on the
largest roof tier within 6 m of each landmark's highest roof (`placeCrowns` in `play3d.js`, not on Low). Shapes and sizes are estimates.

| Look / crown | Building | OSM key | Notes |
|---|---|---|---|
| `deco_limestone` + `wings` | Times Square Building (Wings of Progress) | `osm-way-108360410` | Cream limestone; four ~13 m extruded wings and a spike |
| `bronze_glass` + `drum` | First Federal Plaza | `osm-way-108356814` | Bronze glass; round drum top with a warm lit band at dusk |
| `white_ribs` + `flare` | The Metropolitan (former Chase Tower / Lincoln First Tower) | `osm-way-108280728` | White ribs every 1.7 m that curve outward over the top 22 m; washed teal after dark |
| `legacy_granite` + `pyramid` | Legacy Tower (former Bausch & Lomb Place, 1 Bausch & Lomb Pl) | `osm-way-108356306` | Tan granite with paired windows; hipped glass pyramid and finial, pink-violet after dark |
| `dark_tower` + `crown_lights` | Xerox Tower | `osm-way-108356312` | Two pink-red lit bands under the roof, brighter at night |
| `hotel_grid` | Hyatt Regency | `osm-way-108359923` | Plain hotel window grid |
| `armory_brick` + `battlements` | Main Street Armory | `osm-way-134651777` | Brick; merlons, stone caps and corner turrets on the tower tier only (the lower block has none yet) |

## Known gaps

- Looks still repeat every 4 bays x 4 storeys; storefront banners and blinds are invented variation, not the real
  shops or windows. Only the One East lobby has real depth; Sibley's arches and all other windows are flat paint.
- One East lobby: recess depth, column spacing and column shape are estimated from the reference view; the
  real columns are slimmer blades and the lobby glass shows more interior.
- Sibley Triangle: the real building groups its arches in arcades over two storeys and has different window
  shapes per floor and a corner tower; the look uses one arch per bay and storey. Cornice height is estimated.
- Over Blender-exported buildings the look wraps 12 cm outside the exported mesh; deep
  exported details may poke through.
- No stop bars, lane arrows or bike symbols are painted yet; crosswalk width (3 m) is an estimate.
- The white "…ngston" lettering and curved arrows in the reference screenshot are Street View's own
  labels, not paint on the road, so they are deliberately not reproduced.
- The street sign's position is estimated from the reference view; other corners have no name signs.
- The I ♥ ROC sign position and orientation are estimated from the reference view, not surveyed;
  the flower in the O is a simplified drawing, not the city's logo artwork.
- Building heights are LiDAR/OSM; the low glass building has no measured height.
- The HUD counts these as "hand-matched", separate from "reviewed facades" (photographic).
- Video material is a single frame per facade, rectified as a flat wall from hand-picked corners with an
  estimated lens; bay widths and storey heights are estimated. Likeness has been compared by eye against the
  same frames only. Not visually verified from other angles; nothing here is a verified reconstruction.
- The savings bank box is 13.6 m tall (LiDAR includes the cupola) while the real roof is a dormered slope
  above a ~10 m eave; University Place, One East Ave's lower floors and the D&C block still use generic looks.
