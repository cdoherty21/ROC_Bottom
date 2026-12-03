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
