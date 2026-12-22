# Landmark kit: modular downtown buildings (December 22, 2026)

The owner's brief: every downtown landmark must avoid flat-box extrusions by having
- deep window reveals,
- projecting cornices,
- multi-tier setbacks,
- multi-channel PBR (albedo, normal, roughness, AO),

and be built from four reusable sub-meshes so instances share draw calls. The work goes **one zone at a time**:

| Zone | Buildings | Status |
|---|---|---|
| 1: modern skyline core | Innovation Square (Xerox), Legacy Tower (Bausch & Lomb Place), The Metropolitan (Chase Tower), First Federal Plaza, Five Star Bank Plaza, Hyatt Regency, Tower 280, Clinton Square | **In game (not on Low), GLB export.** Awaiting owner review. |
| 2: Art Deco landmarks | Kodak Tower, Times Square Building, Aqueduct Building, Temple Building, Rochester Savings Bank, Sibley's, Sibley Triangle | Next. Sibley already has other work: `tools/sibley_square.py`, `sibleyParts` in play3d.js. |
| 3: Four Corners | Powers Building, Powers Hotel, Duffy-Powers, Wilder, Ellwanger & Barry, German Insurance, Granite Building | Pending. |
| 4: civic, cultural, river | Old City Hall, County Office Building, Eastman Theatre, Geva, Broad Street Bridge, skyways | Pending. |

## Files

- **`kit_core.mjs`**: pure JS, shared by the browser and node. It holds:
  - the mesh builder and polygon helpers;
  - the four module families:
    - `Ground_Plinth_Storefront` (`plinthModule`);
    - `Repeatable_Mid_Bay` (`bayModule`);
    - `Setback_Transition` (cornice/belt sweeps and roofs, merged per building);
    - `Roof_Crown_HVAC` (`hvacModule`, `flareFinModule`, drums, pyramids, spires, penthouses);
  - `planBuilding(spec, mass)`;
  - the procedural tileable PBR sets (`textureSet`, 4 maps each).
- **`kit_specs.mjs`**: one spec per building, keyed by OSM id. Each spec has:
  - an `evidence` text;
  - a palette;
  - bay styles;
  - tiers referencing the LiDAR massing tiers (`src`).
- **`kit3d.js`**: browser glue.
  - Each module is an `InstancedMesh`; setbacks, roofs and crowns form one merged mesh.
  - Two detail levels per building (`THREE.LOD`, far level beyond `KIT.near` = 280 m: no jambs or frames, oversized glass).
  - World-space weathering is added in `onBeforeCompile`:
    - dirt/splash over the bottom 1.5 m above the building base;
    - water streaks (roughness and darkening) under every sill through the `kit` attribute;
    - baked cavity AO in the `ao` attribute.
  - `play3d.js` swaps the extrusion for the kit when the spec exists and quality is not Low. Colliders stay the LiDAR footprint prisms.
- **`tools/roc_kit_glb.mjs`**: glTF 2.0 binary export for Blender and Unreal (`node tools/roc_kit_glb.mjs [--id ID] [--lo]`, output under `ROOT/exports/kit/`, never committed).
  - Every placement is a node pointing at its module mesh, so Blender imports linked duplicates.
  - Four embedded PNG maps per material.
  - The baked AO is in `COLOR_0`; the weathering mask is the custom attribute `_KIT`.
  - The evidence text is in the root node's `extras`.
- **Tests:** `node tests/test_kit.mjs`. It covers:
  - glass ≥ 0.15 m behind the wall in both levels;
  - the module families present;
  - instancing;
  - tier chain and cornice projection;
  - the curb apron;
  - the sill streak mask;
  - four maps per texture;
  - seam overlap and the backing plate;
  - GLB structure and shared meshes.

## Rules (from the brief, enforced in code)

1. **Glass depth.** `bayModule` clamps the reveal to at least 0.15 m (Zone 1 uses 0.15 for the curtain walls and 0.25–0.36 for punched windows). The storefront recess is 0.3–1.5 m. The far level enlarges the glass by the reveal so oblique views never see past it.
2. **Seams.** Placements meet edge to edge, so pier faces overlap the neighbour by 3 cm (`SEAM`), and a dark `backing` plate closes every bay behind the glass. Without this, float round-off left hairline cracks that showed the sky as white specks on dark facades (found in QA, `zone1-skyline`).
3. **Weathering.**
   - Dirt and splash cover the bottom 1.5 m, measured in world space from the LiDAR base.
   - Streaks run under sills.
   - A 0.6 m concrete curb apron follows the walk height (`walkGroundAt`).
   - Glass is never weathered. It has no normal map and a roughness of at least 0.1: panes are flat, and a normal wobble caused specular specks.
4. **Evidence.**
   - Heights are LiDAR (USGS 3DEP 2018).
   - Facade rhythm, colours and crowns come from Mapillary 360 photos (CC BY-SA 4.0, kept local) and the NYS orthophoto.
   - Where the brief and the photos disagree, the photos win, and the spec's `evidence` says so.
   - Bay widths, reveal depths, cornice profiles and rooftop units are **estimates**.

## Zone 1 evidence vs brief

| Building | LiDAR top | Where the photos overrule the brief |
|---|---|---|
| Innovation Square (Xerox) | 133.8 m | No cup-shaped base piers or vertical slots visible. Instead: a tight grid of deep windows, rounded corners and a louvre band. |
| Legacy Tower | 99.6 m, spire estimated to 122 m | Stepped rounded tiers, a greenhouse atrium on the podium, a pyramid and an open spire. Glass strips are simplified to punched bays. |
| The Metropolitan | 114.1 m (118.3 m roof units) | White ribs with dark slots. The base flare is in the LiDAR (3.7 m wider up to 14.9 m) and in the brief but not photo-verified; the top flare is estimated. |
| First Federal Plaza | 96.8 m | A round bronze-glass tower and drum (the circle fits the footprint, area ratio 0.76). The buff precast is the podium only. |
| Five Star Bank Plaza | 91.9 m | A white precast grid of deeply set windows and a dark top band, not dark mullions with bronze glass. |
| Hyatt Regency | 81.3 m | A tan stone podium with a white tower. |
| Tower 280 | 72 m | A grey slab, glass top storeys and a new glass podium with a rust band. |
| Clinton Square | 59.8 m | Tan stone with paired windows and a stepped top. Arches, medallions and flag towers are not modelled yet. |

## QA (December 22, 2026)

- **Views:** `zone1-skyline`, `zone1-five-star-west`, `zone1-five-star-close` and `zone1-metro`, all at quality auto. Before shots were taken with the specs emptied. Pairs are in `data/qa/<view>/` (local).
- **Fixed during QA:**
  - seam specks (rule 2);
  - glass specular specks;
  - a shader error in `surface.js`: `coat()` layered a material twice, giving "rocHash already has a body", and the game never finished loading.
- **Low:** the kit is not drawn and the old extrusions stay. The Low shot of `skyline-midtown-aerial` is identical to the previous commit's.
- **Not verified:**
  - matched-view comparison against real photos for each building;
  - frame time on the owner's laptop. Zone 1 adds about 690k near-level triangles in about 130 draw calls when all eight are near; the far levels are about 25% of that.
- **Not approval:** a passing test and these screenshots are not visual approval.

## Next

- **Zone 1 gaps:**
  - Clinton Square arches, medallions and flag towers;
  - the Legacy Tower glass strips;
  - the Hyatt skyway (Zone 4);
  - matched-view photo checks for each building.
- **Then Zone 2**, one zone at a time.
