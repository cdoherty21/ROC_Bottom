# ROC Bottom environment art brief (owner direction, December 9, 2026)

**Start with the [ROC Bottom Art Bible](../ART_BIBLE.md)** (December 28, 2026) for the owner-approved visual identity, interface, character and asset standards. This environment brief supplies the district-specific and source-evidence detail; keep both aligned.

Standing direction from the owner for every environment, terrain, foliage, lighting and prop change. Read it
before visual work, together with the visual QA workflow in AGENTS.md. It describes the target look; it does
not replace the evidence rules. Geometry still comes from OSM, LiDAR and footprints, appearance from reference
photos (local only). Every Rochester-specific prop and landmark is an original model or a CC0/licensed asset,
never copied game content. Label estimates as estimates.

No generic placeholder city: every district and prop should carry Rochester-specific visual cues, textures and
silhouettes. The emphasis is environmental storytelling, architectural props, terrain layers, foliage, lighting
and distinct zones.

## 1. Terrain, water and climate

- **Topography:**
  - Gently rolling glacial drumlins and flat urban basins.
  - A deep, steep-walled river gorge running north-south to a flat northern shoreline.
- **River and gorge (Genesee, High Falls):**
  - A fast, tannin-tinted brown-green river.
  - Layered dark shale and dolostone cliffs, with stratified rock ledges and damp mossy faces.
  - Wet talus at the base, whitewater rapids, and mist plumes rising off the falls.
- **Northern shoreline (Lake Ontario):**
  - Wide pale quartz or grey sand beaches.
  - Weathered wooden piers and stone breakwaters or jetties.
  - Deep blue-grey open water with wind-driven chop and whitecaps out to the horizon.
- **Four visual states** (weather.js and world_sim.js):
  1. *Lake-effect snow / winter:*
     - Wind-swept drifts against kerbs, porch steps and parked cars.
     - Dark wet asphalt strips where plows have passed.
     - Frost in brick mortar and on bare branches.
     - Low pale sun under overcast slate skies.
  2. *Spring bloom:* bright greens, flowering ornamental trees and shrubs, damp soil beds and crisp morning light.
  3. *Summer humidity:* deep saturated foliage, warm golden sun, dappled canopy shadows on sidewalks, and heat haze over asphalt.
  4. *Autumn:*
     - Fiery red, burnt orange and gold maples and oaks.
     - Leaves carpeting lawns and gutters.
     - Low amber afternoon light.

## 2. Districts

- **Downtown core:**
  - Buildings: mid-century concrete and glass towers, brick commercial blocks, weathered stone and brutalist concrete.
  - Streets: skyways spanning streets, wide multi-lane avenues and plazas.
  - Street level: storefronts with roll-down gates or lit signs, streetlamps and signals.
  - Wear: worn pavement with tar crack-seal lines.
- **East End nightlife strip:**
  - Tight low-to-mid-rise brick and stone buildings on narrow sidewalks.
  - Neon and LED bar signs, and string lights over patios and alleys.
  - Outdoor seating, and reflections on damp evening pavement.
- **Park Avenue corridor:**
  - Tunnel tree canopy over the street.
  - Brick and clapboard townhomes with porches and wrought-iron rails.
  - Corner cafes, flower planters, and small shops right up to the sidewalk.
- **Public Market:**
  - Long-span steel-truss open sheds with corrugated or pitched roofs.
  - Rows of stalls with canvas awnings, crates and produce.
  - Hanging bulbs, delivery trucks, and dense ground clutter.
- **High Falls:**
  - Brick warehouse ruins and stone retaining walls on the cliff edge.
  - Catwalks, footbridges and guardrails.
  - Spray-wet rocks above the falls and the gorge basin.
- **Highland Park:**
  - Rolling hills and winding paved and dirt paths.
  - Formal garden beds (lilacs), stone retaining walls and mature specimen trees.
  - A masonry tower on high ground, with skyline views.
- **Ontario Beach:**
  - A planked promenade over the sand.
  - Pavilion, carousel and pier silhouettes.
  - Dune-grass tufts, lifeguard stands and bins, with gulls overhead.
- **Suburbs:**
  - Streets: wider roads, cul-de-sacs, driveways, and mailboxes at the kerb.
  - Houses: detached colonials, split-levels and ranches in siding and brick, on big lawns with mature yard trees.
  - Commercial: strip plazas with big parking lots.
  - Boundaries: chain-link and wood privacy fences.

## 3. Props and micro-detail

- **Infrastructure:**
  - Steel truss and concrete arch or girder bridges over the gorge.
  - Railroad trestles, and overpasses with concrete barriers.
  - Utility poles with tangled wires and transformers, and fire hydrants.
- **Street furniture:**
  - Green/white and blue/white municipal signs.
  - Crosswalk paint, some faded or snow-scuffed.
  - Bus shelters with route displays.
  - Parking meters, bike racks and concrete planters.
- **Materials:**
  - Red and buff brick with varied mortar wear.
  - Limestone and sandstone trim and lintels.
  - Painted wood siding and corrugated metal.
  - Multi-pane factory windows, some boarded or tinted.
  - Stone retaining walls.
- **Nature and clutter:**
  - Maples, oaks and lindens with textured bark, and root flare lifting sidewalk slabs.
  - Lilacs in parks and beach grass.
  - Twigs, leaves, acorns and puddles.
  - Road-salt residue in winter, and litter near bins.
- **Vehicles and activity:**
  - Sedans, SUVs, pickups, transit buses, delivery vans and service trucks.
  - Cafe tables and umbrellas, market bins, park benches and trail wayfinding signs.

## 4. Technical direction

- **Modular assets.** Group assets into kits per district: facade bays, storefront kits, porch kits, market shed
  bays, gorge rock strata and shoreline pieces. Keep shared materials, instanced props and LODs, so props are
  batched per material (see shared3d.js).
- **Material parameters.**
  - Wetness lowers roughness and darkens albedo (rain, snow melt, puddles: wet_reflect.js).
  - Snow cover uses a world-up mask.
  - Brick and stone need normal and roughness maps.
  - Foliage needs wind sway in the vertex shader, plus seasonal tint.
- **Lighting and sky.** Presets per time of day × season: sun angle and colour, sky, fog, exposure. Low quality
  must stay cheap: no post effects and fewer instances.
- **Streaming.** Use 256 m chunks per zone (world.js), with zone tags that decide prop sets and placement rules.
- **Placement.**
  - Each zone gets a composition list: hero landmark, primary props, clutter density and spacing rules.
  - Placement is procedural but driven by evidence: OSM and Mapillary positions first, estimates labelled.
  - Hero landmarks are hand-placed in shared_world.

Work order follows AGENTS.md: Liberty Pole and downtown first, then Fairport and Pittsford. The other districts
come after that, verified one at a time with the visual QA workflow.
