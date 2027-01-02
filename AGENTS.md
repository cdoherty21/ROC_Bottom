# ROC Bottom agent handoff

**Owner-selected municipal reference (December 29, 2026):** Start with [DataROC](https://data.cityofrochester.gov/) for real exterior asset placement and building verification. See [docs/DATAROC.md](docs/DATAROC.md) for verified layers, rights checks, stable IDs and spatial validation. Use municipal evidence rather than guessing when available; preserve existing architecture and distinguish estimates from verified locations.

**Newest owner direction (December 28, 2026): game-first, GitHub-only workflow.** Edit in cloud sessions with Claude/Codex. Play at the published GitHub Pages root, with a normal startup, main menu, Play/Continue, settings and pause menu. No ROC Studio, developer dashboard or separate Liberty/Sibley preview links in player-facing UI. Retain old tooling for recovery and future Unreal work, but do not make the game depend on it. Keep all necessary redistributable game source and assets on GitHub; don't commit credentials, private reference media or bulky generated local files. Read [docs/CLOUD.md](docs/CLOUD.md) and [docs/WEB_VERSION.md](docs/WEB_VERSION.md). New browser modules must be registered in `cloud/game_files.json` (legacy local routes only for backward compatibility). Update the game through tested source commits; GitHub publishes changed builds. Never interrupt an active player's session to update. The owner supplies approved Gemini artwork for startup, menus and loading; add each new loading illustration to the numbered rotation (crossfade every seven seconds) as described in [cloud/artwork_README.md](cloud/artwork_README.md). The title menu uses the owner's separate High Falls artwork, with professionally placed lower-left controls and no duplicated logo. Preserve the supplied art, including embedded logo, rather than inventing replacements. This direction supersedes old Studio and local desktop review instructions below.

**Performance and cleanup (owner rule, December 28, 2026).** Measure before changing code; fix only reproducible defects and demonstrated waste. Do not invent problems, delete useful legacy/export code, or reduce existing photographic fidelity, materials, geometry, collision, skyline, lighting or resolution simply to claim faster performance. Compare matching in-game views and test movement, loading, menus and saved progress. Distinguish browser software-render measurements from the owner's actual GPU. Keep source geometry, geographic IDs, materials, reference evidence and coordinate conventions usable by the future Unreal import; the browser and native renderer may differ but the world remains shared. Do not build or deploy the Unreal version yet. See [PERFORMANCE_BENCHMARKS.md](PERFORMANCE_BENCHMARKS.md).

**Buildings have a purpose (owner rule, December 27, 2026).** Research every building before modelling it: what it is for, which businesses are in it, whether people live there. Record it in `tools/photoreal/places.json` with sources and a date, and give it signs that match its real storefronts. Real business names on real buildings replace the older parody-shop rule; parody stays for missions, radio, billboards and street props. Never invent a tenant. Baked buildings (`photoreal/`) are made by GitHub and never committed: `node tools/cloud.mjs buildings` fetches them. See "What every building is for" and "Streaming" in [docs/WEB_VERSION.md](docs/WEB_VERSION.md).

**Current owner direction (December 23, 2026): build the whole city, then Monroe County, in the browser game.** Start with [NEXT_SESSION.md](NEXT_SESSION.md), then [CITY_MASTER_PLAN.md](CITY_MASTER_PLAN.md). Districts and open work are in `CITY_BUILD_QUEUE.json`, landmarks in `LANDMARK_REGISTRY.json`. This replaces the older "Liberty Pole only" and "do not expand" lines further down; the spawn, the honesty rules, the evidence rules and the delivery rule still apply. Update the six city files at the end of every session. Work without asking routine questions; ask before spending money or replacing the engine.

- City pages and tests: Studio `/city`, `python city_registry.py build`, `node tests/test_families.mjs`, `python -m unittest tests.test_city`.
- No real map on this machine (cloud session)? Use `tools/roc_proving_ground.mjs` and `tools/roc_regress.js`. Label those pictures "proving ground", never Rochester.

**Earlier direction, still valid for the Unreal playtest (December 3, 2026): Mapillary-guided asset-first Unreal playtest.** Use existing, licensed local Unreal assets ranked using cached Mapillary facade pixels when available to approximate Rochester architecture while retaining mapped roads, footprints, terrain, collision and the Liberty Pole spawn. Prefer evidence and custom landmarks; never describe a heuristic match as a verified photograph. The photographic workflow is optional refinement, not a prerequisite for the approximate native playtest. See [asset matching](docs/UNREAL_ASSET_MATCHING.md). Genesee River water, High Falls, swimming and the Pont de Rennes route to the Brew House are LiDAR/OSM estimates: see [water and bridges](docs/WATER_AND_BRIDGES.md). Streetscape (granite curbs, City Sample street-surface textures, repeated street lights, trees kept off the carriageway by `world_trees.py`, optional library street lights/trees via `tools/roc_streetscape.py`) is described there too.

## Gas stations and convenience stores (January 2, 2027)

Read [docs/STATIONS.md](docs/STATIONS.md). Sites come from `tools/stations/build.py` into `cloud/stations.json`; never edit that file by hand. After a change to buildings, doors, ground or the mover, run `node --test tests/test_stations.mjs` and the sweep in that document.

## Measured street imperfections (December 21, 2026)

Owner rule: imperfections must be **found in real life**, never random. Read [docs/STREET_RELIEF.md](docs/STREET_RELIEF.md).

- `world_relief.py` (job kind `relief`; the game offers **Measure now**) measures pavement relief from Monroe County's spring 2017 LiDAR (1 ft model): dips, gutters, crowns, and where rain stands (priority-flood, each hollow drained to its lowest 12 m²).
- Output is per chunk at 0.5 m under `ROOT/detail/relief/`, served by `/api/detail/relief`.
- `relief3d.js` (pure part in `relief_core.mjs`) puts it in an atlas. `wet_reflect.addPuddles` uses it for shading and puddles, not on Low. The old noise puddles are gone.
- Cracks, small potholes, heaved slabs and crumbling masonry are below the survey's resolution. They need street-level photos; do not invent them.
- Tests: `tests/test_relief.py`, `node tests/test_relief.mjs`.
- **Cracks from Mapillary photos** (December 22): `world_defects.py` (job kind `defects`; the game offers **Find cracks now**; needs the saved token) lays posed Mapillary photos on the LiDAR ground at 2 cm.
  - It masks with Mapillary's own segmentation (no cars, paint, kerbs, covers).
  - It masks the capture car found from the photos themselves (`vehicle_mask`), because the segmentation calls shiny roofs road.
  - A line needs two photos at least 2 m apart (parallax) and must show at full resolution in colour (`colour_check`: not faint, not a bluer shadow). Long straight lines and lines along the drive need a second capture. Newest capture wins.
  - Output `ROOT/detail/defects/`, served by `/api/detail/defects`, drawn by `defects3d.js` (pure `defects_core.mjs`), not on Low. Credits: Mapillary contributors, CC BY-SA.
  - Positions carry the capture's GPS error (1–3 m). Potholes and facades are not detected yet.
  - Tests: `tests/test_defects.py`, `node tests/test_defects.mjs`. Validate on real photos with `ROC_KEEP_PHOTOS=1` and project lines back into them; a passing test is not a visual check.

## Light and air (December 24, 2026)

Read [docs/LIGHT_AND_AIR.md](docs/LIGHT_AND_AIR.md): light shafts (`shafts.js`), haze that glows toward the sun, light through leaves and skin, rim light on people, ripples of light in shallow water. New character materials need `material.userData.person`. Tests: `node --test tests/test_light.mjs`.

## Road surface (December 23, 2026)

Read "Road surface" in [docs/STREET_RELIEF.md](docs/STREET_RELIEF.md).
- **Never tile a photo that has cracks, stains or seams in it on a road.** It repeats and looks fake. `vendor/asphalt-grain.jpg` is stone grain only (`tools/make_asphalt_grain.py`; a test checks it).
- `world_pavement.py` measures tone, warmth and how much lane paint is left from the cached NYS aerial. Served by `/api/detail/pavement`, drawn by `pavement3d.js` (pure `pavement_core.mjs`). Local only, like the photo.
- Cracks come only from `world_defects.py`. Paint-flake shapes are generated; only the amount is measured.
- Road paint is see-through where worn (`transparent`, `renderOrder` -3 to -1), so the real surface shows there.
- Tests: `tests/test_pavement.py`, `node tests/test_pavement.mjs`. Views: `road-asphalt-close`, `road-tone-top`.

## Landmark kit, one zone at a time (December 22, 2026)

Read [docs/LANDMARK_KIT.md](docs/LANDMARK_KIT.md).
- Downtown landmarks are built from four instanced module families (`Ground_Plinth_Storefront`, `Repeatable_Mid_Bay`, `Setback_Transition`, `Roof_Crown_HVAC`) over the LiDAR massing tiers. Pure code is in `kit_core.mjs`; the per-building specs, keyed by OSM id with an `evidence` text, are in `kit_specs.mjs`.
- `kit3d.js` draws them in play3d, not on Low. Colliders stay the footprint prisms.
- `tools/roc_kit_glb.mjs` exports GLB for Blender and Unreal to `ROOT/exports/kit/`.
- Rules:
  - glass at least 0.15 m behind the wall;
  - a 1.5 m world-space dirt band, sill streaks and a curb apron;
  - photos overrule the brief, and the spec says so;
  - bay widths and reveals are estimates.
- Zone 1 (8 skyline towers) is done and awaiting review. Zones 2–4 are next, one at a time.
- Tests: `node tests/test_kit.mjs`.

## Cars (December 23, 2026)

Cars are our own geometry, modelled on the classes people here drive. They replace the Kenney toy cars.
- **Evidence:** NY DMV registrations for Monroe County (data.ny.gov `w4pv-hbkt`, model year 2014+, queried December 23, 2026), kept as `DMV` in `car_core.mjs`. `TRAFFIC_MIX`, `PARK_MIX` and `PAINTS` follow its body and colour counts. The DMV has no model names, so the split of "suburban" into crossover, three-row, wagon and minivan is an estimate.
- **Look (second pass, December 23):** lamp, tail, bumper, trim, tint and plate details were read by eye off real cars in the cached 2026 Mapillary street photos of downtown (`data/world/mapillary/ground-photos`, local only). About half the plates are the older gold ones.
- **Shapes:** 17 generic bodies at typical real sizes, never a copy of one model and no real badges (plain round emblems). Plates, the taxi, the van and the police livery are fictional. `F` in `buildCar` holds the face designs, `tl`/`TS` the tail designs; a new body is a spec plus a weight in `STYLES`.
- **Bus and plow:** `buildBus` follows the city's blue-over-lime low-floor buses from the same photos, with parody lettering and kerb-side doors. `SPECS.plow` is a cab from the same generator plus dump box and blade. The plow's look is an estimate.
- `car_core.mjs` is pure geometry (`buildCar`, `buildWheel`, `bodyFor(kind, variant)`; +z forward, +x the driver's left). `car3d.js` adds materials, the analytic street reflection, plates and liveries.
- Three detail rules: traffic swaps to a light body beyond 32 m (`THREE.LOD`), parked cars within 26 m of the camera are detailed (`tickParked`), and Low uses light bodies except for the player's own car.
- **Street fit:** untagged downtown secondary/tertiary streets are drawn 10 m wide (`world_trees.road_width`, an estimate from cars on the NYS aerial; `carriageway()` in `street_detail.js` must match). Traffic keeps `LANE` off the centre line. A car that already touches something can drive clear (`vehicle_physics.js`).
- `world_props.py` still downloads the Kenney pack, but the browser no longer uses it.
- Views: `cars-parked-street`, `-close`, `-street-top`, `cars-parked-dusk`. Tests: `node tests/test_cars.mjs`.

## Rochester street kit in the game (December 22, 2026)

`tools/roc_street` (Blender street kit) is built by `world_street_kit.py`. It runs at the end of the photo-materials job when Blender is installed, or by hand with `python world_street_kit.py`, and writes `ROOT/props/rochester_street/props.glb`.
- Its props (lamp, bench, bins, rack, hydrant, manholes, utility cabinet, wood pole, catch basin, pay station) replace the Poly Haven scans for those roles through `/api/props` (`props.glb#node`, loaded by `props3d.js`).
- They are placed only where Mapillary or OSM evidence puts furniture, turned to the nearest street.
- The kit's illustrative street, sockets and simulated defects never enter the measured world.
- See "In the game" in `tools/roc_street/README.md`. Tests: `tests/test_street_kit_game.py`.

## RealityScan building models (December 9, 2026)

Read [docs/REALITYSCAN.md](docs/REALITYSCAN.md). `world_realityscan.py` (job kind `reconstruct`, Studio → Assets) aligns licensed
block photos (cached Mapillary CC BY-SA incl. panorama views, owner video frames, owner photos with `rights.json`; never the
December 8 reference photos) in RealityScan with absolute XMP pose priors; RealityScan exports each component in its own grid frame, so the pipeline measures each
component's grid → project transform (paired preview-mesh exports) before using its points or meshes; it meshes each
building from the component with the most tie points on its footprint; `tools/blender_recon.py` crops to the footprint prism and
writes LOD0-2 GLB, footprint collision and Unreal FBX (UCX_). `recon3d.js` draws only models that pass `gate()` (textured
+ checks) and were not rejected; every other building keeps its fallback look. RealityScan exits 0 even when it refuses GPU
work: trust its log (`cuda_missing`), never the exit code. Texturing needs an NVIDIA CUDA GPU (the owner's laptop has none).
Passing the gate is not visual approval. Tests: `tests/test_realityscan.py` (real Blender when installed; real RealityScan
with `ROC_TEST_REALITYSCAN=1`).

## Visual QA workflow (owner rule, December 9, 2026) — every visual change

The owner can say "fix the Liberty Pole plaza" (or any spot) without giving camera settings. Do this every time:

1. **Find or add the view.** Saved cameras live in `qa/views.json`. Each view records:
   - position and angle;
   - fov, time and hour;
   - weather and season;
   - resolution and quality (Low by default).

   Add a view for a new spot, with a sidewalk-height shot plus a top-down or overview shot. Existing views:
   - `liberty-pole-plaza` (`-north`, `-overview`, `-top`);
   - `main-st-bike-lane` and `main-st-bike-lane-top`.
2. **Shoot the real playable build.** Start Studio, then use the commands below. Shots and JSON settings go to
   `data/qa/<view>/` (local only, never committed). The script waits until loading has finished.
   - `node tools/roc_shot.js shot <view> --label before`
   - `pair <view> before after` for a side-by-side.
   - `walk <view>` for surface steps and foot height along a path.
   - `profile <view>` for a height section.
   - `list` to see the saved views.
3. **Open and inspect every shot yourself** (Read the PNG). Compare it with the owner's walkthrough, local reference
   photos (docs/REFERENCE_PHOTOS.md) or an approved in-game reference. Name what is wrong: terrain, shape,
   materials, lighting or animation.
4. **Fix the cause, not the symptom.** A plaza that dips into a ditch is fixed in the terrain or pavement, never hidden
   with lighting or props. Paint, kerbs and surfaces are fixed in the generator (`world_streets.py`; bump `VERSION`
   so caches rebuild, then restart Studio), with a unit test.
5. **Re-shoot the same view, open it, and pair it with the before.**
   - When walking or driving is affected, run `walk` and check in motion.
   - Check Low for regressions and keep the build smooth on the owner's laptop.
6. **Report honestly:** what you checked, the before/after paths, and what you could not verify.

**Delivery (owner rule):** the owner reviews only through Studio's Update and restart, which pulls `main`. Push every finished, tested change to `main` (`git push origin <branch>:main`, verify with `git ls-remote`). Don't hold work on side branches waiting for review. Overwriting is acceptable, because git history allows rollback.

A passing test, an unopened screenshot, or a Blender/other-renderer render is never visual approval.

Environment art direction for all districts, terrain, seasons and props: [docs/ENVIRONMENT_BRIEF.md](docs/ENVIRONMENT_BRIEF.md).

## Game layer (December 8, 2026)

`/` opens the game (start menu, `game_shell.js`); the simplified Studio map is at `/studio`. Its only primary action is click-to-visit in the latest browser build's first-person free-fly editor. It has local clean-canvas screenshot/clip capture and no save writes. Tooling APIs and the independent workbench are not part of the Studio map UI. Its header must always keep **Update and restart** (`studio_update.js`, test `tests/test_studio_update.js`): the owner reviews only through it. Player character
**Connor** and pedestrians: `connor.js` (original procedural animation, see docs/ANIMATION.md; never
import or copy animation clips from other games). Vehicles `vehicles.js`, weather/seasons/night
`weather.js`, street detail (lamps, storefronts, fire escapes) `street_detail.js`, radio `radio.js`,
wildlife `life.js`, missions/weapons `gameplay.js` + `open_world.js`. Every new browser module needs a
STATIC route in `studio.py` and an entry in `tests/test_play3d_syntax.js`. Use they/them or the name
for Connor in game text. The updater stashes local edits, pulls, and restores them (`NAME.mine.EXT` on
overlap).

## Gameplay overhaul (December 8, 2026, latest)

Read [docs/GAMEPLAY_CHECKLIST.md](docs/GAMEPLAY_CHECKLIST.md) first: per-phase status (done/partial/missing) and
which test covers each item. Pure logic, tested in node (`tests/test_node_gameplay.py` runs them): `locomotion.js`
(player mover), `vehicle_physics.js` (bicycle-model cars), `police.js` (Wanted stars, road A*, pursuit),
`gameplay.js` `Traffic` (signals/stop signs via `junction`/`signalFor`, knockdowns, honks, pulling over for
sirens; street-name blades `crossNames`/`bladeText`, pedestrian heads `walkSignal`, ONE WAY / DO NOT ENTER `onewaySigns`, all from OSM names and oneway tags, drawn by `junctions3d.js`). Browser glue: `camera_rig.js`, `sfx.js` (all sound synthesised), `police_world.js` (units, health, cash,
HUD, minimap overlay), `junctions3d.js` (signal heads and stop signs), `open_world.js`. Living world: `world_sim.js` (pure, `tests/test_world_sim.mjs`): game clock, sky blend by hour, traffic/crowd density by hour, business hours, pedestrian personalities and lines, save record (`roc.save.v1`; `?fresh` skips it). Shops and pickups: `shops.js` (pure, `tests/test_shops.mjs`), data `shops`/`pickups` in `shared_world/gameplay_liberty_pole.json` (parody names, invented positions snapped to sidewalks); `ow.autopilot` is a test hook for scripted driving. Paying jobs: `jobs.js` (pure, `tests/test_jobs.mjs`), data `courier`/`dropoffs` (real OSM addresses, parody company); the depot is a `kind: 'courier'` entry in the shop list. `ClipAnimator.plant(dt, ground)` plants feet with two-bone IK after the character is placed. 3D detail covers `world_detail.AREAS['city']` (the Studio detail job also builds massing in 800 m tiles over `CITY_RADIUS`); `roc3d.respawnAt(site, lines, done)` travels anywhere (tests use it). Generic facade styles (`GENERIC` in `play3d.js`) are painted as TILE x TILE bays with per-window variation; window relief works per bay. Fallen leaves use `litterTexture()` (tree3d.js) on the walk surface; trunks carry bark UVs; puddles stand only where the County LiDAR measured a hollow (`wet_reflect.js`, `world_relief.py`). `plant()` also lifts characters so shoe soles never sink. Owner's Rochester photos (December 8) are local in `data/reference_photos/2026-12-08/` (never commit; some are watermarked stock), indexed in [docs/REFERENCE_PHOTOS.md](docs/REFERENCE_PHOTOS.md); landmark rooftop crowns (`landmarks3d.js`, `CROWNS` in `reference_looks.js`) were made from them. When the CC0 packs are missing the game offers their download itself (`offerAssets`), and a save whose spot has no map data falls back to the Liberty Pole after 20 s. The updater moves a checkout off an old side branch onto main when main already contains it. Keep weapons fictional
and non-lethal; crimes need a witness with line of sight.
`world_props.acquire` fetches files added to a pack later.

## Look, placement, buses (December 8, 2026, later)

Default look = fall, "after the rain" (wet, no rain), dusk (`game_shell.js` LOOK_VERSION migrates old
saves); bloom + film grade in `play3d.js` (not on Low). Studio's photo-material download also fetches CC0
Poly Haven street props (`world_props.py`, served at `/api/prop/...`, drawn by `props3d.js`), the CC0
Quaternius humanoid + clips (`humanoid.js`) and, with the saved token, Mapillary map features
(`world_furniture.py`). Trees and street furniture are placed from evidence in `world_furniture.py`
(Mapillary > OSM points > LiDAR crowns that are wide enough and not at a known pole); LiDAR crown width
comes from `world_detail.py` (5th tree value). Buses: `Traffic` in `gameplay.js` (busHub = RTS Transit
Center position from OSM, in `gameplay_liberty_pole.json` `transit`), stops, alighting and boarding.
3D detail (not on Low): branching instanced trees (`tree3d.js`, generic deciduous shapes, species unknown), facade relief (sills, lintels, window frames, shop band, cornice) cut from each style's window mask (`windowRects` in `play3d.js`), fire escapes on up to two brick/stone walls per building (`street_detail.js`, estimated, not surveyed), storefronts as framed glazing (head, transom and sill bars, mullions, an off-centre door, bulkheads; `storefront()` in `street_detail.js`) over interior-mapped shop rooms (`shopGlass`: a ray-box room per pane from the shop atlas, Fresnel sky reflection, lit from dusk; layouts and goods are generic estimates), and the aerial-photo ground gets tiling pavement grain and darkens when wet. Post (not on Low): GTAO ambient occlusion (leaf cards and transparent things are left out of its normal pass) and SMAA. Parked cars along side-street curbs (`parkedCars` in `street_detail.js`, estimated; honours OSM `parking:*=no`), solid colliders flagged `parked`. Leaves dissolve near the camera and on the camera-to-player line (`SIGHT` in `weather.js`). Wet look (not on Low): `wet_reflect.js` renders a half-resolution mirrored view each frame while WET > .05 and `addPuddles` blends it into road/walk/plaza/aerial-ground materials through puddles measured by `world_relief.py` (none where unmeasured); fallen leaves under trees in fall (`leafLitter` in `tree3d.js`); fog starts nearer for haze; fall crowns use saturated red/orange/gold. Scanned lamp role = Poly Haven `street_lamp_01` post lamp (`street_lamp_02` is a wall bracket: `lamp_wall`). Poly Haven renamed texture keys in 2026 (`Diffuse`, `Rough`); `world_materials.MAPS` accepts both. Cars: see *Cars* above. People (when downloaded; procedural fallback otherwise): Quaternius Universal Base Characters + outfits + hair + `UAL1.glb` clips (CC0) composed in `humanoid.js` (see docs/ANIMATION.md). Clothes are our own: `wardrobe.js` analyses the base body once, slims it to an everyday build, and builds draped garments and hats from `look.outfit` (`{top, bottom, feet, hat}`); `look.outfit === false` keeps the pack outfit. A new garment is a design object in `TOPS`/`BOTTOMS`/`FEET` (cover, ease, hang, shape, part). Both packs are pinned in `world_props.PACKS` (commit + MD5) and stored under `data/` only. GLB textures load from `blob:` URLs, so the page CSP allows `blob:` for images and connect.

## One world, two renderers — shared world v0.9 (December 8, 2026)

Read [docs/SHARED_WORLD.md](docs/SHARED_WORLD.md). `world_shared.py` resolves one document per area from the snapshot, LiDAR detail/massing, streetscape and the committed catalog `shared_world/liberty_pole.json` (looks, height corrections, landmarks, props with stable IDs, interactions, evidence labels). `browser_build.py` bakes it into versioned browser builds (`ROOT/browser-builds/`, `latest.json` only after validation, `failed.json` on failure); Studio's **Play Browser Build** opens `/play/latest` (303, no-store) in a new tab and rebuilds first when the shared hash changed. `world_export.attach_shared_world`/`write_shared_world` and `unreal_bridge` put the same document (Unreal copy) next to every Unreal export, and `tools/roc_shared_world.py` places it in Unreal under the build's own folder; **Build / Open in Unreal** opens the newest level only when its `world_hash` matches. Browser rendering: `shared3d.js` (asset recipes, instanced lamps, per-material prop batching, culling, interactions), search in `shared_search.js` (must match `world_shared.search`; `tests/shared_search_fixture.json`). Rules: never put Unreal-only data in a browser build (`for_browser`), keep IDs stable, label guesses in `evidence`, keep reference photos local (side-by-side checks are recorded in the doc), and do not claim the Unreal placement ran until it has run in Unreal. Tests: `tests/test_shared_world.py`, `node tests/test_shared_search.mjs`, `node tests/test_browser_panel.js`.

## Photographic refinement contract (December 2, 2026; optional when requested)

The owner's explicit direction supersedes older expansion priorities: stop expanding coverage and work ONLY on the initial playable downtown block around the existing 3D spawn (Liberty Pole). Resolve the actual spawn from the active snapshot/runtime and record the bounded block and building IDs; include street-facing buildings visible from the spawn and immediate walk around the block. Do not silently move the spawn, rebuild the county, or require Unreal to validate the existing browser game.

Hand-matched spawn looks (original paintings from a reference view, not photos) live in `reference_looks.js`; read [docs/REFERENCE_LOOKS.md](docs/REFERENCE_LOOKS.md) for what each real building looks like and how looks are assigned in game (I key). Video photo looks, per-wall video patches (`tools/roc_video_facades.py`, spec `tools/video_facades.json`; the owner's video and everything cut from it stay local) and LiDAR stepped massing (`world_massing.py`) are described there too; all are approximate, never verified reconstructions.

For optional photographic refinement, read [the photographic reconstruction task](docs/SPAWN_BLOCK_PHOTOREALISM.md) before making asset or renderer changes. It is a separate refinement task, not a prerequisite for the asset-first Unreal playtest. Photographic likeness is the deliverable, not scaffolding, asset counts, generic PBR packs, exports, or a successful job exit.

- Use actual permitted Mapillary image pixels (not just metadata, links, tags or AI guesses), newest usable capture dates and multiple angles where possible. Record source IDs/dates, rights/attribution, camera poses and per-wall coverage. Use LiDAR/footprints for geometry; rectify/project real facade evidence and correct colors, window positions, entrances, rooflines, and visible architectural details. Do not fabricate current appearance when references are stale or absent.
- Preserve the existing lightweight game and stream the finished assets into the ACTUAL 3D downtown launch, not just Blender/FBX. Keep any procedural fallback explicitly labeled unverified, never counted as photographic or complete. Do not claim fidelity from screenshots of a different renderer or scene.
- Reuse compatible shared material channels, compress textures, deduplicate exact content, generate mipmaps and LODs, and preserve the unique building-specific visual details. Keep raw photos/private data and tokens off GitHub; honor source terms, attribution and share-alike where applicable. No paid services without approval.
- Iterate using matched-view real reference vs actual in-game screenshots, inspecting each visible building's shape, facade colors/materials, window layout and street-level details. Record remaining discrepancies and correct them before accepting or expanding. Automated metrics may help but cannot alone certify exact likeness. Never report complete until the block passes visual review; if blocked by data, rights, hardware or time, mark it BLOCKED/UNVERIFIED with concrete evidence and next action. Do not loop endlessly on an external blocker or pretend a job continued after the session ends.
- Make the first block a reproducible, bounded, resumable ROC Studio job using the saved local token and existing update/cache paths. Show actual counts of acquired images, reconstructed and visually verified walls/buildings, uncovered surfaces and disk usage. Preserve the previous playable snapshot and rollback path. See task for acceptance tests.


Read README.md and docs/ROADMAP.md before changes. Game title ROC Bottom; tagline "It's all downhill from here." Repository ROC_Bottom. ROC Engine = data pipeline; ROC Studio = development UI. Aim at 1:1 Rochester and Monroe County with geographically faithful, asset-first approximate visuals and optional evidence-based individual building reconstruction. Use original witty local satire, fictional characters and configurable content. Preserve licensed source provenance and separate verified geometry from estimated visuals. No paid APIs or spending without approval; no bulk public Overpass queries, no restricted imagery extraction. Keep large data and credentials off GitHub. Never publish private assets, personal details or copied game content. Test changes; report what was actually tested, known limitations and next steps. Do not claim missing data is accurate. Keep Windows beginner-friendly startup and offline cache working.

## Current handoff — reliable acquisition v0.5 (December 2, 2026)

Read [docs/WORLD_PIPELINE.md](docs/WORLD_PIPELINE.md) first: *Download reliability and jobs* explains the design and *Validation — December 2, 2026* lists what was actually tested. Main path: mirror list → resumable verified download → cached county boundary → checkpointed SQLite snapshot → indexed chunks → Studio and offline streaming. Legacy pilot APIs and caches remain compatible; the Studio interface uses the permanent county workflow.

Module map:
- `downloader.py` — standard-library transport: `.part` + `.part.json` sidecar with fsync'd committed byte count, bounded `Range` requests with `If-Range`, `read1()` reads, adaptive idle timeout, stall detector, exponential back-off with `Retry-After`, method rotation python → curl → BITS, MD5/SHA-256 verification, `classify()` turns any exception into a `DownloadError` with a user hint. `Policy` holds every tunable; tests inject a fast policy.
- `world_job.py` — persistent jobs. Worker process (`world_acquire.py --job county|reference`) owns the build lock; `job.json` (status, written only by the worker) and `job-control.json` (desired run/pause/cancel). `spawn`, `control`, `status`, `resume_interrupted` (called by Studio at startup), Windows `RunOnce` logon resume.
- `world_acquire.py` — `SOURCES` = OSM France Finger Lakes regional extract only (statewide Geofabrik/OSM France files removed at the user's request in v0.8; `RETIRED_SOURCES` ids from old jobs map to it), `resolve` (HEAD + .md5, 90 s patience), `_current` (reuse saved world when MD5/SHA-256 unchanged, before downloading), `boundary_for` (cached, area sanity 3,000–4,200 km²), `reconstruct`, `prune_raw`, CLI.
- `world_store.py` — snapshots, `exclusive_build(wait)`, `lock_held()`, Windows-safe `_replace`, stage pruning.
- `studio.py` / `world_panel.js` — job panel (percent, bytes, speed, ETA, retries, method, error + "what happens next"), Pause/Resume/Cancel enabled per state, self-scheduling poll (1 s while active, 4 s idle).
- `world.js` — chunk stream; publish is coalesced (`profile.publish_ms`, default 80 ms) because gameplay rebuilds collision grids on each publish.

Rules for changes here: never add an overall download deadline; never trust bytes past the sidecar's committed count; keep one connection per provider; keep partial data on every failure path; keep `job.json` writes in the worker only; liveness is the build lock, never a PID probe (`os.kill(pid, 0)` terminates processes on Windows). Run `python -m unittest discover -s tests -v` plus `node tests/test_stream.js`, `node tests/test_play.js`, `node tests/test_panel.js`. `tests/test_jobs.py` runs real worker subprocesses against a throttled local mirror (crash, resume, pause, cancel, reuse). `tests/test_windows.py` runs only on the windows-latest CI job.

Validated on real data in a Linux container (see the validation table): quick and statewide Monroe builds, SIGKILL during download and during reconstruction with exact resume, real-mirror pause, offline relaunch, headless-browser play with zero external requests, NYS reference archive download (SHA-256 unchanged from v0.4). Windows: `tests.yml` runs on windows-latest for every push (RunOnce, locking, BITS and file-handle behaviour), and the manual `real-data.yml` workflow (`tools/validate_real_world.py`) validated the real county build with interruption and resume on Windows. Not validated: the user's own laptop/network, RunOnce after a real reboot, GPU profiling on the RTX 3090 workstation.

Next priorities: confirm v0.5 on the Windows laptop; bbox pre-filter so statewide reconstruction avoids assembling every polygon in New York; rights-aware NYS/OSM geometry reconciliation; verified terrain/elevation; UE5 3D reconstruction and import validation. Preserve checkpoint recovery, source provenance, local-only gameplay, the NYS reference overlay and the creative bible. Do not commit raw databases, extracts or other geographic assets (`data/` is ignored).


## Source and 3D defaults (v0.8 follow-up)

Only the Finger Lakes extract is downloaded; do not re-add statewide sources unless the user asks (the planning area lies inside the Finger Lakes region). The 3D view (`play3d`) offers the downtown LiDAR/photo download itself when detail is missing ("Download now" overlay with job progress, reloads when done) because without it the scene is plain grey blocks; the 2D street test is labelled as the classic old view.

## 3D downtown — v0.6 (December 2, 2026)

Read *Downtown 3D detail (v0.6)* in docs/WORLD_PIPELINE.md. `world_detail.py` (job kind `detail`) measures downtown building heights, terrain and trees from USGS 3DEP LiDAR and caches NYS aerial photos per chunk under `ROOT/detail/`, keyed by OSM feature IDs. `play3d.html`/`play3d.js` render it with the bundled three.js (`vendor/`, MIT, r187) and a primitive third-person character; `window.roc3d` exposes `step`, `keys`, `me`, `cam`, `colliderHit` for deterministic tests. `world.js` and `controls.js` now also assign themselves to `window` so ES modules can use them. Tests: `tests/test_detail.py` (synthetic LAS: heights, terrain, trees, routes), `tests/test_play3d_syntax.js`. Rules: keep the imagery local-only (no commits, exports or redistribution until rights are reviewed); never present LiDAR heights or procedural facades as verified; keep three.js vendored (no CDN). Next for realism: real facade evidence (licensed street-level imagery or original photos), roof shapes from LiDAR planes, a finer LiDAR depth on the workstation, far-distance building LOD, then the UE5 import path.

## World area — Rochester Metropolitan Planning Area (v0.7, December 2, 2026)

**Design reference for the whole game:** the Genesee Transportation Council map "Rochester Metropolitan Planning Area" (April 2015), supplied by the user. Keep using it. Towns (white on that map) are surrounding areas; cities and villages (dark yellow) are the centres to develop first, and town areas may overlap their centres. The world is: all of Monroe County (20 towns plus the City of Rochester) + Wayne County towns Ontario, Williamson, Walworth, Marion, Macedon, Palmyra + Ontario County towns Victor, Farmington, Manchester, West Bloomfield, East Bloomfield, Canandaigua (with the City of Canandaigua), Hopewell, Gorham + Livingston County towns Caledonia, Avon, Lima. Do not commit the GTC image; `world_regions.py` rebuilds the same layers from public-domain Census 2024 boundary files (shoreline-clipped, so no Lake Ontario water is playable) plus TIGER water for display. The 22 centres: Rochester, Canandaigua (cities); Avon, Bloomfield, Brockport, Caledonia, Churchville, Clifton Springs, East Rochester, Fairport, Hilton, Honeoye Falls, Lima, Manchester, Palmyra, Pittsford, Rushville, Scottsville, Shortsville, Spencerport, Victor, Webster (villages). The Village of Macedon on the 2015 map dissolved in 2017.

Implementation: `world_regions.prepare()` writes `ROOT/regions/regions.json` + `area.wkb` (Studio's `/api/world-regions` prepares it on first use, so the map works before a rebuild); `world_acquire.region_coverage()` clips every build to `area.wkb` and `regions.town_check` rejects an extract with no roads in any town (next mirror is tried). `PIPELINE_VERSION` 2 forces a rebuild of old Monroe-only snapshots; Studio shows a banner until then. `region_map.js` draws the shared dark basemap (Studio, 3D minimap, and full map on M) and names the player's town/centre. Region labels thin out as you zoom in, public roads get wider by class, and saved building footprints appear at block scale. `ROC_REGION=osm-monroe` restores the legacy OSM Monroe boundary (unit tests use it so they never download). Prioritise future detail (3D LiDAR/photos, missions, content) by centre.

## Update and restart (v0.8)

`updater.py` + Studio `/api/system/update-check` and `POST /api/system/update` (header button when updates exist; Settings → Updates). Studio spawns the updater detached and shuts down; the updater waits for the port, runs `git pull --ff-only`, reinstalls `requirements-world.txt` only if it changed (deferred while a world job runs), import-smoke-tests the new code (rolls back only if the tree was clean), writes `ROOT/update-status.json`, and relaunches Studio (new console on Windows); the page reloads itself. Studio's `after_update()` shows the result once and rebuilds an outdated world with the same source. Keep the updater standard-library only and never discard local edits. Tests: `tests/test_updater.py` (real temporary git repos).

## Blender, QGIS, Unreal Engine 5 (v0.8)

The user has Blender and QGIS installed (Windows) and wants them used wherever possible. `devtools.py` finds them (ROC_BLENDER / ROC_QGIS overrides); `world_export.py` (job `export`) produces a GeoPackage, terrain and UE heightmap, runs QGIS (`qgis_process` GDAL algorithms + `tools/qgis_project.py` via PyQGIS) and Blender (`tools/blender_build.py`), and writes `ue5/` FBX chunks (+ GLB with ROC_EXPORT_GLB=1), `roc_import_ue5.py` and `manifest.json`. Studio: Assets → "Blender · QGIS · Unreal Engine 5". Keep each external step optional and non-fatal; keep exports under `ROOT/exports` (never committed); never ship the NYS imagery. `tests/test_export.py` runs real Blender + QGIS when installed. Next: run the UE5 import script in a real UE5 project and fix what it reports; extend LiDAR/photo detail beyond downtown (other USGS projects cover Wayne/Ontario/Livingston); roof shapes and LODs in Blender; QGIS-based OSM/NYS footprint reconciliation.

## Controller input and street-test controls

Read `controls.js` (standard Gamepad API action maps, settings validation, shaping, edge detection and vibration) and `controls-menu.js` (settings and focus navigation) before changing gameplay input. `play.js` consumes walking/driving action values and maintains keyboard/mouse fallback. Keep contextual bindings separate, reject conflicts with global actions, and preserve the versioned localStorage settings. Classic and provisional Modern presets are original layouts. Future third-person, aiming, inventory, phone and map systems should add contextual action maps before implementing their gameplay hooks. No new hardware or network dependency is required. Run `node tests/test_controls.js` and `node tests/test_controls_menu.js` alongside existing tests. Adaptive trigger resistance needs a native backend and hardware/streaming validation; the browser menu explicitly exposes its unavailable status.



## ROC Studio workspace

The Studio interface is organized into World, Assets, Jobs, Play and Settings sections in `studio.html`. Keep all existing county pipeline, NYS reference and 3D detail jobs connected through `world_panel.js`. The legacy pilot import, tilted extrusion view and obsolete pilot coverage and planned-stage panels have been removed from the interface. Preserve the existing cache and backend compatibility. Snapshot selection must survive background polling until activation; dragging the map should never select a chunk. Run `node tests/test_panel.js` after Studio changes.



## World map and navigation

`world_gps.py` builds a spatially indexed directed graph from the pinned snapshot's canonical road features and computes A* routes between projected road points. `gps.js` is the shared in-game map and guidance interface for both play modes, with `region_map.js` drawing the same basemap used by ROC Studio. `/api/gps/map` serves viewport-bounded roads and, at block scale, building footprints from the pinned snapshot. Studio paints its saved/draft development selection above the basemap, never into the map or route data. For map visuals, open the real game and Studio, inspect matching overview and street captures, and exercise GPS controls and the development-area editor before reporting completion. Keep road data and routes local, honor snapshot coverage and explicit unavailable destinations, and preserve existing settings when adding controls. Run `python -m unittest discover -s tests -p test_gps.py -v` and the JavaScript gameplay/controller suites. Turn restriction relations, real traffic ETA and address-level geocoding are future work.

## Downtown-first development workspace

The default ROC Studio workspace must open at the existing Liberty Pole spawn, with appearance work and play prominent. Keep regional downloads, exports, Park Avenue, Pittsford, Fairport and all other centers available through the opt-in Full world tools switch; do not delete their data or default back to them. The 160 m workspace radius is a map/review framing choice, not a verified reconstruction boundary. Maintain the existing global world and offline play. The main game starts at Liberty Pole; future fast travel should use stable, explicitly reviewed spawn points in each village/town center, without changing the main spawn. Fast travel is a future feature, not implemented by this workspace change. Prioritize reviewing the native asset-first Liberty Pole benchmark before expanding. Keep this interface clear, accessible, and honest about pending reconstruction.

Keep a single continuous world: City of Rochester (including downtown and other neighborhoods) plus surrounding towns and villages. Liberty Pole is the sole active development focus. Neighborhood names are navigation labels, not separate map projects. The legacy Park Avenue export is optional and belongs under City of Rochester; preserve existing export IDs and assets, and do not add neighborhood presets without a specific technical need.
