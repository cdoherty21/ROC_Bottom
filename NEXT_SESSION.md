# Next session: start here

Living-world pass, December 28: [docs/WORLD_LIFE.md](docs/WORLD_LIFE.md) describes count-weighted traffic, local pedestrian activity, and current evidence limits. Preserve the existing cap on Low and the grade-separated player road system.

Vehicle work, December 28. Use the regular game for normal traffic. For a temporary test drive append `?start=0&drive=stradaSV&quality=low`. Use ?drive=garage&quality=low for all 141 test cars. Model keys are permanent, including stradaSV. The catalogue in car_core.mjs is authoritative. Keep web/car_core.js identical. Run node tests/test_cars.mjs, node tests/test_vehicle_physics.mjs and node tests/test_gameplay.mjs. Sibley work is paused.

Sibley has two East Main entrances (Mercantile at MAIN_BAYS[1] and business lobby) and a North Clinton entrance. Check all three after any exterior change in both Low and Auto. Test the business elevator (1–6) and the return down the stairs. The upper routes are estimated and stop at the modeled tower roof boundary on level 6. Run node tests/test_interiors.mjs to compare collision and mesh cost. See [interior progress](docs/INTERIOR_PROGRESS.md).

**December 28, 2026:** new visual work happens in the browser game. Read [docs/WEB_VERSION.md](docs/WEB_VERSION.md): how buildings stream, how to add one, and the rule that every building gets a researched purpose and real signs. Run `node tools/cloud.mjs map` and `node tools/cloud.mjs buildings` first.

Done: Sibley, Granite, Harper's Corner, Alliance, National Company, 155 East Main, the block from Stone to Clinton, One East Avenue, 245 East Main, Seneca Building, Wilder, 17 East Main, Powers, First Federal Plaza, Crossroads, Executive Building, Reynolds Arcade, Times Square Building, Talman, Union Trust, Telesca Center, Monroe Building, County Office Building, Old City Hall, Academy Building, St. Luke's church, Terminal Building, Watts House and county tower, City Place, City Hall with its annex, Sister Cities Garage, Hall of Justice, Gannett Building (The Edmond), Hochstein School, Ellwanger & Barry Building, Keating Federal Building, county Crime Laboratory (37 in all).

**Owner decision, December 28, 2026: every building by hand, no automatic kits ("We will grind").** Keep going in batches without asking.

**Several agents at once (owner request, December 28, 2026).** One agent per building, each in its own git worktree, following [docs/BUILDING_AGENTS.md](docs/BUILDING_AGENTS.md). Five at once used up the owner's 5-hour limit after about 75 minutes, with one finished and four nearly finished; ask how many before starting more than three. The coordinator checks which wall faces which street BEFORE writing the task, merges, bakes, looks at every building and publishes.

Next: the rest of State Street (35 State, osm-way-136719302; the corner north of Ellwanger & Barry, osm-way-136719308), the glass Gateway building at 150-168 East Main (becoming apartments), The Metropolitan, Blue Cross Arena, Rundel Library. Still open: speed on the owner's own phone, Mizaj Cafe's real sign, which Sibley bay each bank uses.

The rest of this file is about the older local game.

Read this, then `CITY_MASTER_PLAN.md`, then the top task in `CITY_BUILD_QUEUE.json`.

## State on December 24, 2026

Families, forms, registry, City Development page and test tools are on `main`. They have only run on synthetic maps. The next step needs the real one.

Added December 24: light shafts, sun-aware haze, backlit leaves, skin and rim light, shallow-water ripples (`docs/LIGHT_AND_AIR.md`).

## Do first, on the owner's computer

0. Measure the light shafts: `bench` on Auto, then again after `roc3d.effects({shafts: false})` in the console. Look at High Falls and the river at noon and at dusk.

1. Studio, Update and restart. Open `/city`, press **Build registry**. Copy the counts, district percentages and most common problems into `CITY_PROGRESS.md`.
2. Shoot the real cameras: `node tools/roc_regress.js run after-families --only liberty-pole-plaza,liberty-pole-plaza-overview,sibley-main,sibley-east,zone1-skyline,street-kit-props`. For the "before", check out 4018cfa in a second folder with `ROC_WORLD_ROOT` pointing at the same data. Open every picture.
3. Look for: wrong families on known downtown buildings (fix the rule, or add a tag-based rule with a test case), entrances blocking a narrow sidewalk, blank walls where a real gap exists, churches with a tower on the wrong side.
4. Run the benchmark in `PERFORMANCE_BENCHMARKS.md` on Low and Auto.

## If there is still no real map

Take tasks marked `code` in the queue: distant skyline, Rochester double houses, quality presets, GLB export of forms.

## Running the test world

    node tools/roc_proving_ground.mjs
    ROC_VIEWS=qa/proving_views.json node tools/roc_regress.js run mylabel

`ROC_PG_MASSING=1` adds LiDAR-like tiers to Sibley. In a cloud session set `NODE_PATH` to the global node_modules so Playwright is found. A full run of 16 cameras takes about 9 minutes without a graphics card; use `--only`.

## Open questions for the owner

- When Sibley photos are installed, the painted photo walls still replace the new 3D model. Which one should win?
- The ballpark is now ESL Ballpark. The game needs a parody name for its sign.

Reference photos: add a row to [docs/PHOTO_SOURCES.md](docs/PHOTO_SOURCES.md) for every new building (owner request, December 28, 2026).
