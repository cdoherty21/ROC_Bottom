# Genesee River, High Falls and the Pont de Rennes (December 6, 2026)

Owner request: real water physics, High Falls and the Genesee, and a map large enough to walk
from the Liberty Pole spawn over the Pont de Rennes to the Genesee Brew House. Everything here
is an **estimate from USGS 3DEP LiDAR and OpenStreetMap**: it is not a survey, and the river is
not a fluid simulation. The spawn has not moved.

## Area

`world_development.ROUTE` adds the chunks within 70 m of a walk to the default "Liberty Pole"
area. The walk runs from the spawn along Main St, up St Paul St to Cataract St and the Brew House,
over the Pont de Rennes to Brown's Race, and back to the High Falls overlooks. The area is 13 chunks.
The name and mode stay "Liberty Pole" / `spawn`. Regenerate LiDAR detail for the new chunks with the
existing `detail` job.

## Water model (`world_water.py`, payload key `hydro`, VERSION 1)

`world_detail.read_chunk` attaches `hydro` to each detail chunk (non-fatal):

* **Surface:** inside OSM water polygons, a nanmedian of the LiDAR returns over a 3x3-chunk mosaic.
  LiDAR returns from water are sparse, so levels are smoothed.
* **Falls:** nodes whose surface slope is above `STEEP` (0.45) and whose drop is at least `MIN_DROP`
  (2 m). High Falls is found at roughly game (-1388, 979), from 143.9 m down to 120 m above sea
  level. Plunge points at the foot of each falls drive spray and mist.
* **Bed:** carved below the surface up to `MAX_DEPTH` (3.5 m), so the river can be swum in.
* **Flow:** direction comes from the OSM river centrelines, which are drawn downstream. Speed is
  `RIVER_SPEED` on calm reaches and `FALL_SPEED` on falls.
* **Bridges:** each span is a deck line from rim to rim. Junction ends are averaged so a deck
  never dips to the river. Piers stand every 30 m in the gorge. `BRIDGE_LOOKS` styles the Pont de
  Rennes (Q7228001) as a teal truss trestle with a blue railing, after the Commons photos.

Tests: `tests/test_water.py` (synthetic gorge: falls, levels, flow, volumes, export carving, bridge rims, piers, junctions, trees).

## Browser game (`water3d.js`, `play3d.js`)

* **Water surface:** the shader samples a flow map with two-phase panning. Water is silty brown,
  and the falls curtain is tan with streaks. A Fresnel sky reflection is computed in the shader,
  so calm water reflects even without an HDR environment map.
* **Gorge walls:** steep terrain is shaded by height as approximate strata: dark red Queenston
  shale at the foot, banded red and grey sandstone, then grey dolostone toward the rim. The
  geologic layering is from general knowledge, not a survey of these walls.
* **Riverbed:** carved into the terrain.
* **Spray and sound:** spray and mist particles rise at the plunges, and a water sound starts after
  the first click or keypress.
* **Swimming:** hysteresis between entering (1.05 m deep) and leaving (0.75 m). The swimmer floats
  1.25 m below the surface, is slowed by drag, and drifts with the current.
* **Falls:** a swimmer above the crest is carried over High Falls.
* **Leaving the water:** the swimmer climbs out at the banks.
* **Camera:** underwater fog.
* **Bridges:** walkable decks with railings that block the sides.
* **Trees:** trees standing in water or on decks are dropped.

## Unreal (`tools/blender_build.py`, `tools/roc_water.py`)

* **Blender:** exports `SM_ROC_Water_<chunk>` with vertex colours: R foam, G falling water,
  B/A flow (0.5 = still, ±8 m/s). It also exports `SM_ROC_Bridges_<chunk>`, with concrete, steel
  and rail materials named by colour.
* **Water material:** `roc_water.py` builds a translucent `M_ROC_Water` using flow-mapped engine
  `water_n` normals.
* **Collision:** water surfaces have no collision, so the riverbed is the floor.
* **Swimming:** a `PhysicsVolume` with `water_volume` covers each calm reach from
  `props.water_volumes`, so the Character Movement component swims. Falls have no volume.
* **Report:** the result is written to `ue5/water.json`. Set `ROC_WATER=0` to skip the step.
* **Bridge collision:** bridge decks use complex collision.

## Known gaps

* **Swim volumes:** they are rotated boxes, so a volume can overlap a little bank.
* **Not modelled:** dam spillway gates, the Brown's Race raceway and seasonal flow.
* **Unreal spray:** Unreal has no Niagara spray or mist yet.
* **Light colour in the gorge:** the aerial photo of the gorge floor is bright, so flat gravel and
  talus at the foot of the walls still read pale. The strata heights are estimates.
* **Pont de Rennes:** trestle bents are generic, and the lamp spacing is estimated.
* **Brew House:** it uses the brewery's limestone look because no openly licensed photo of its own
  facade was found. See [REFERENCE_LOOKS](REFERENCE_LOOKS.md).
