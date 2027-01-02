# ROC Bottom • whole-game Unreal handoff

Keep the browser game on GitHub as the playable reference. The exporter runs outside the game. It reads existing definitions and produces data for a native port. No Unreal installation, project changes, native build, player profile access or site deployment is part of the export.

## Recovery first

The annotated tag [roc-before-unreal-a3596ae](https://github.com/cdoherty21/ROC_Bottom/tree/roc-before-unreal-a3596ae) preserves source commit `a3596aed8b9458345c8358d1422724ae576cdfaf`. It includes passenger trains, parking and signage. To recover a separate working copy with history, use a fresh destination.

```sh
git clone https://github.com/cdoherty21/ROC_Bottom.git ROC_Bottom_recovery
cd ROC_Bottom_recovery
git switch -c recovery/from-browser roc-before-unreal-a3596ae
git rev-parse HEAD
```

Leave the existing checkout, tags and deployed game intact. Keep an independent offline copy. A source ZIP contains one revision. A full clone also retains history. The map, generated building bakes, downloaded vendor files, local Unreal project and browser profiles have separate lifecycles. Save the regional map and release receipt alongside every migration milestone. Keep authored Unreal assets under version control with an appropriate binary storage budget before creating them. Exclude Intermediate, Saved, DerivedDataCache and generated builds.

## Reproduce the handoff

Use a clean checkout containing this tool, Node 22.12+ and the existing project dependencies. Run the existing verified Rapier installer once if needed. It restores the two ignored physics files. The exporter has no network step.

```sh
python tools/vendor_rapier.py
node tests/test_unreal_handoff.mjs
node tools/unreal_handoff.mjs ../roc-catalog
node tools/unreal_handoff.mjs ../roc-regional .cloud/site
```

Use a fresh destination for each run. The first export works without a regional build. The second needs an assembled site containing release.json and map/. Use the verified map preparation and build steps in [web.yml](../.github/workflows/web.yml) for a new reference. Preserve the original map sources. Compare the source commit and the site's release metadata separately. The exporter checks the pinned map, extension and terrain revisions, tile count, tile identities and embedded snapshot hashes. It records a SHA-256 for each compressed tile. Those checks do not prove that generated scenery or road surfaces match another release.

| Artifact | How to use it |
| --- | --- |
| manifest.json | Source commit, schema, counts and SHA-256 of every exported payload. Only consume completed packages with matching hashes. |
| source.json | Every tracked source and asset path with working-copy byte hashes, browser route mapping, generated physics dependencies and literal versioned storage-key references. Inspect the referenced source for dynamic keys and generated content. |
| geography.json and map-index.json | Shared area catalogs, airport geometry, region and terrain pins and trim plan. Optional regional index links map/chunks payloads by stable ID with origin and cell size. Keep the actual map files alongside it. |
| markers.csv | Point table for station access, subway, collectibles, side activities and Act I road and walking anchors. For Unreal DataTable import, use Name as row key, numeric Xcm, Ycm, Zcm and boolean HasElevation. Sample the walkable surface wherever HasElevation is false. |
| rail.json | Original signed track paths, source metadata, sampled service lines, startup fleet, boarding locations and Heritage Subway stops. Retain OpenStreetMap attribution and ODbL terms in [RAIL.md](RAIL.md). |
| vehicles.json | Body dimensions, traffic selection, vehicle fuel, aircraft specifications, pushback, parked planes, airline and boat data. |
| gameplay.json | Controller presets, player car, Ringo, NPC personas, weapons, wanted levels, services, signals, time of day. |
| story.json and progression.json | Menu availability from the Story Bible, canonical and staging definitions kept separate, interiors, cinematics, side activities, contacts, jobs, collectibles, wardrobe, paints and garage. |

Game coordinates use metres east, north and up. Unreal position in centimetres is (100x, −100y, 100z). For headings in radians counterclockwise from east, yaw in degrees is −180h/π. Convert once. Only fields explicitly marked Cm or cm use the new units. Local model geometry, cockpit axes, interior coordinates and compass bearings require their own transforms. A tile origin is its original game grid corner, not its centre. Preserve source IDs across cell boundaries.

## Port and compare

| Workstream | Browser reference | Native acceptance check |
| --- | --- | --- |
| Map, lighting, weather, streets and buildings | world_shared.py, play3d.js, tools/photoreal, weather.js | Compare spawn, Rochester station, Fairport, airport, river decks and an edge tile. Cross streaming seams and verify markings, ground heights, collision and night lighting. |
| Characters, locomotion, camera and interaction | locomotion.js, character_rig.mjs, camera_rig.js, collision_core.mjs | Walk, jump, interact, enter a building, leave and restore camera and companion state. |
| Cars, traffic and emergency services | driving_core.mjs, vehicle_physics.js, gameplay.js, police.js | Compare stopping distance, grade contact, lane alignment, signals, damage, wanted response and safe entry and exit. |
| Air, water and rail | flight_core.mjs, boat_practice.mjs, rail_core.mjs, subway_core.mjs | Reverse on the ramp, fly, land, run the boat course, take over a passenger train, reverse freight, stop at boundaries and dismount on clear ground. |
| Story, combat, economy, jobs and exploration | story_core.mjs, side_mission_core.mjs, open_world.js, personal_progression.mjs | Match prerequisites, mission checkpoints, companion actions, ammunition, rewards and failure recovery. Reload without duplicate purchases or payouts. |
| HUD, GPS, input, sound and voice | game_shell.js, controls.js, gps.js, sfx.js, npc_voice_runtime.js | Compare keyboard, controller, touch, remapping, pause, navigation, dialogue priority and subtitles. Review each asset's rights before including it in a native distribution. |
| Persistence and deployment | world_sim.js, source.json, .github/workflows/web.yml | Use copies of synthetic and consented profiles. Exercise save, reload, invalid versions and rollback. Benchmark a packaged native build on target hardware separately from the browser. |

Browser storage belongs to the browser origin. Git does not contain a player's progress. `savePreview(text)` reads a copy of roc.save.v1 and returns converted player and car poses only. It never writes back. Before enabling native save import, preserve the original values, define a versioned SaveGame mapping for every namespace, preserve unknown fields and compare inventory, garage, mission, wallet and collectible state after reload. Keep the old profile usable until that comparison passes.

Use the existing [native plugin and importer](NATIVE_UNREAL.md) for the first controlled integration. Load a separate Unreal project copy and compare a downtown-to-station trip before expanding native playtests across the region. The whole region stays in scope. Catalogs preserve data, while rendering, physics, AI, UI, audio and scripting still require native implementations and hardware validation.
