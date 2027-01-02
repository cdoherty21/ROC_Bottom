# Next session: start here

Gas stations and convenience stores, January 2, 2027: 285 real sites with walk-in shops, working pumps, hold-ups and photographed interiors. Read [docs/STATIONS.md](docs/STATIONS.md). Next there: check fronts, canopies and signs against street photos (Mapillary was not reachable), and the two Sunocos that could not be placed.

Fairport, January 2, 2027: `cannery` (the can factory with stack, taverns and Iron Smoke silos), `cannery75` (an estimate from a drawing), `mulconry`, `greystone`, `tks`. No LiDAR covers the village, so heights come from photographs. Second batch the same day: `villageinn`, `mercantile` (62 North Main), `main80`, `congregational`, `assumption`. Next there: 52 North Main (being rebuilt; only a drawing found), 66 North Main, the fire station, 41 and 70 South Main. **Owner decision, January 2, 2027: stay on the browser game; no Unreal work for now.**

St. Paul Street, January 2, 2027: `cox` (Cox and Edwards in one outline), `warner`, `stern`, `hive`, `searle`; parts for old lofts in `tools/photoreal/lofts.py` (arched rows, bracketed cornices, shop fronts, awnings). Upright river walls from Court to Andrews Street. Next on the street: MetroCenter, 114-118, 169 and 174-180 St. Paul Street, Mortimer Street garage. Then Fairport.

Riverfront, January 2, 2027: `rrcc` (convention center), `riverside` (closed hotel, pink as in 2024), `andrews`, `rts`, `wyndham`; light parts for big slabs in `tools/photoreal/slabs.py`. Biggest downtown buildings still generic: Eastman's Student Living Center, St. Joseph, South Avenue and Mortimer Street garages, the post office on Cumberland Street, MetroCenter, Frontier Center, The Nathaniel, 131 to 171 East Avenue. Then 454 East Broad Street and Fairport.

Neighborhood of Play, January 1, 2027: the filled-in Inner Loop beside the museum has its real buildings: `vidawest`, `vidaloop`, `vidacube` (mostly an estimate), `vidaunion`, `vidaeast`, `hampton`. Shared parts in `tools/photoreal/loopblock.py` (also good for the Charlotte Street rows). Charlotte Square was already done.

Movement, January 1, 2027: natural jog, legs placed when getting in and out of cars, pedestrians with their own manner (top of [docs/ANIMATION.md](docs/ANIMATION.md)). Expressway walls are upright now (`tools/wall_fit.mjs`, docs/HIGHWAYS.md). Next: more buildings.

Expressways, January 1, 2027: read [docs/HIGHWAYS.md](docs/HIGHWAYS.md). Real lane signs, 3.7 m lanes, shoulders, barriers, girders, retaining walls; 24 underpasses opened (`underpassCuts`). Highway traffic, real street speeds and banked decks are in. Next there: the last overlaps at merges. Then: getting in and out of cars, pedestrians.

**Owner feedback, January 1, 2027 (streets, driving, walking, water).** Streets must flow: `tools/bridge_fit.mjs` runs in every map build (no bridge support, railing, footbridge or deck gap in a traffic lane; `tests/test_bridge_fit.mjs`). The player's car corners near 1 g with body lean, has raised ends so dips do not stop it, slides free when wedged and returns to the road after 4.5 s stuck (`rapier_world.mjs`, `open_world.js`, `tests/test_car_handling.mjs`). The keys jog at 4.3 m/s, Alt walks, Shift sprints at 7.6. Arms swing against the legs and runs stand taller (`humanoid.js` `procedural`). Water shader v6: dark silty body, wind lanes, swells, sky and bank reflection; the far river follows (`far3d.js`). Open: mirrored buildings in the river, getting in and out of cars, hand gestures, pedestrian variety; steps of .4 to 1.5 m left at about 45 places, mostly Inner Loop and I-490 ramp joints; railings still stop a car at 4.

Done January 1: Kodak Tower, MCC Downtown Campus, High Falls mill, ruin and power pier, layered gorge rock, second whole-map ground read.

Laptop foliage check — On the UHD 620, rotate in place at Liberty Pole, then drive east along Main. Check the edges of the screen in wind and the transition between detailed and distant trees. Compare frame times at fixed Low resolution against 10ba02d. See PERFORMANCE_BENCHMARKS.md.

Bug pass, December 30: aircraft wheels stand on the paving, phone buttons no longer overlap, flying works by touch, and lane paint stops at junctions where both streets are split in the map (`world_streets.py` version 11). A new `map-data` revision goes live only when `cloud/regional-release.json` names it: see "Paint-only map updates" in docs/REGIONAL_PLACEHOLDERS.md.

Airport and flying, December 30: [docs/AIRPORT.md](docs/AIRPORT.md) covers the ROC airfield, round-the-clock traffic, 11 flyable aircraft and the far landscape. Next there: owner review, frame rate on a real graphics card, runways on the minimap, terminal interior.

Living-world pass, December 28: [docs/WORLD_LIFE.md](docs/WORLD_LIFE.md) describes count-weighted traffic, local pedestrian activity, and current evidence limits. Preserve the existing cap on Low and the grade-separated player road system.

Vehicle work, December 28. Use the regular game for normal traffic. For a temporary test drive append `?start=0&drive=stradaSV&quality=low`. Use ?drive=garage&quality=low for all 141 test cars. Model keys are permanent, including stradaSV. The catalogue in car_core.mjs is authoritative. Keep web/car_core.js identical. Run node tests/test_cars.mjs, node tests/test_vehicle_physics.mjs and node tests/test_gameplay.mjs. Sibley work is paused.

Sibley has two East Main entrances (Mercantile at MAIN_BAYS[1] and business lobby) and a North Clinton entrance. Check all three after any exterior change in both Low and Auto. Test the business elevator (1–6) and the return down the stairs. The upper routes are estimated and stop at the modeled tower roof boundary on level 6. Run node tests/test_interiors.mjs to compare collision and mesh cost. See [interior progress](docs/INTERIOR_PROGRESS.md).

**December 28, 2026:** new visual work happens in the browser game. Read [docs/WEB_VERSION.md](docs/WEB_VERSION.md): how buildings stream, how to add one, and the rule that every building gets a researched purpose and real signs. Run `node tools/cloud.mjs map` and `node tools/cloud.mjs buildings` first.

Done: Sibley, Granite, Harper's Corner, Alliance, National Company, 155 East Main, the block from Stone to Clinton, One East Avenue, 245 East Main, Seneca Building, Wilder, 17 East Main, Powers, First Federal Plaza, Crossroads, Executive Building, Reynolds Arcade, Times Square Building, Talman, Union Trust, Telesca Center, Monroe Building, County Office Building, Old City Hall, Academy Building, St. Luke's church, Terminal Building, Watts House and county tower, City Place, City Hall with its annex, Sister Cities Garage, Hall of Justice, Gannett Building (The Edmond), Hochstein School, Ellwanger & Barry Building, Keating Federal Building, county Crime Laboratory, RSF warehouse (707 North Street), Connor's house (Crescent Road, Fairport) (39 in all).

**Owner decision, December 28, 2026: every building by hand, no automatic kits ("We will grind").** Keep going in batches without asking.

**Owner rules, December 28, 2026 (late):** no films, only a few still pictures of what is new. No agents, to save usage (the five-agent trial used up the 5-hour limit; [docs/BUILDING_AGENTS.md](docs/BUILDING_AGENTS.md) keeps the method). Plan builds along the script: [docs/STORY_BUILD_PLAN.md](docs/STORY_BUILD_PLAN.md).

**Owner direction, December 29, 2026:** build downtown and Fairport side by side: Fairport village, the Crescent Road neighbourhood, and everything within 300 yards of the drive between them. Keep work fast: `python3 tools/photoreal/terrain.py` reads ground heights in milliseconds, `peek.py` previews in 2 s, `tools/cloud.mjs shot` no longer draws while a place loads, and a map rebuild takes about 15 minutes on GitHub (the LiDAR download is cached), so do not wait for it. `python3 canal_calm.py .cloud/map` and `python3 roof_heights.py .cloud/map` bring a downloaded map up to date.

Done December 29: Fairport lift bridge and Box Factory by hand; canal at summer level; 3,962 houses OpenStreetMap lacks (`world_fill.py`, Microsoft outlines, ODbL); 2,436 houses and garages whose measured height was a tree over the roof now get a typical height (`roof_heights.py`). Known gaps: sawtooth water edge on the canal (2 m grid), lawns where village sidewalks should reach the shop fronts, a real picture of the Box Factory's Main Street side. Next in Fairport: the row at 9 to 49 North Main (Royal Cafe, Lift Bridge Yarns, Riki's, Shorts), then the canal's stone edges.

Done December 29: The Genesee Crown at Parcel 5, grand and flashy as the owner asked (exterior only). The game's starting point is on its plaza: keep it open.

Done December 29: Fairport's North Main row: Millstone Block, Royal Cafe, the trolley station (Lift Bridge Yarns) and Riki's. Shared small-town parts are in `tools/photoreal/village.py`. Not built for want of a photograph: Shorts (35 North Main, osm-way-1058403154) and 49 North Main (osm-way-1058403157). `forecourt` paving now closes slivers of lawn beside it, and triangular roof faces no longer bake dark patches (rebake an older building with `force` to give it the same). Known gap: the lift bridge's west walk ends a little above the pavement by the Millstone Block (`dress` in `canal_calm.py`, needs a map build). A session without open network access cannot fetch Rapier (`tools/vendor_rapier.py`), so `cloud.mjs shot` fails there: use a worktree of 6c4c5e99 for pictures and let GitHub test the current physics.

Done December 29: 35 State (First National Bank, 1924) and the 47-55 State row; State Street is complete from the Powers Building to the parking lot north of 55.

Done December 29: Gateway Apartments (the black glass came off in June 2026, so it is modelled as the finished 2027 design) and the blue Atrium Building. East Main is hand-made from St. Paul to Clinton on the north side.

Done December 29: The Metropolitan, with its teal night light. The kit and crown versions (fallback only) wrongly flare at the top.

Done December 29: Blue Cross Arena. Signs now get the same street light in shade as walls (`signs3d.js`). Known gap: the riverside path by the arena is drawn as a zigzag down the bank (map data on a coarse grid).

Done December 29: Rundel Memorial Library. Its arch water now falls (glass kind 22) and the steps sit above the pavement.

Done December 29: Hoyer Building (Junction361) and Fairport Village Hall with its police wing. Known gaps: porch steps at Village Hall cannot be climbed; the cafe's parking lot is drawn as paving, without marked spaces.

Done December 29: the DeLand House on Main and Packett's Landing. Known gaps: porches, steps and the gallery stair cannot be climbed; the South Main Street end of Packett's Landing needs a photograph.

Done December 29: The Strong National Museum of Play with its garage and garden. Known gaps: no way into the garage or up its ramps; branded garden pieces left out on purpose; Chestnut Street wall, service yard and toy-block positions need photographs.

Done December 29, afternoon: Fairport Village Landing (with Kennelley Park's bandstand and water wheel) and the Porterhouse building. Known gaps: decks and porches cannot be climbed; the west block, the south wall and the canal-side wall of Village Landing need photographs.

Done December 29, evening: First Baptist Church of Fairport. `village.gothic` draws walls with pointed and round windows for the next churches.

Waiting for photographs: First Congregational (26 East Church Street, whole tower and spire), Greystone Church (20 East Church Street, whole front), and the building next to First Baptist (92 South Main Street), which the map shows 16.8 m high though it was a car dealership; do not change it without evidence.

December 29, late: rebuilt from pictures `xerox` (Innovation Square), `legacy` (Legacy Tower), `unplace` (328 East Main). December 30: also `fivestar`, `clintonsq`, `hyatt`. Also `tower280`, `rge`, `courtgarage`, `excellus`. No usable photograph yet: Bausch & Lomb library building (115 South Avenue; the riverside brick building in the Commons photograph is Excellus, not the library), One City Centre. Also `riedman` (45 East), `appellate` (50 East with the Cutler Building), `christchurch` (141 East); `rge` got its real west side and red roof. Needs photographs: Richford (65 Chestnut, being renovated; look today unknown), 55 Chestnut, Rochester Contemporary (137 East). Also `little`, `roco` (137 East), `clubcenter` (120 East), `cadillac`. Next: the rest of East Avenue round the Little (234, 231, 255 IRS, Matthew's East End Grill), Columbus Building at 88 Elm, 27-41 Chestnut; then a generator for rows and apartments. Also `chevrolet` (200 East, three map shapes), `farash` (255 East with the white wing at 231) and `east234`. A building without a business on record needs `place.vacant` (reason and year). Also `columbus` (50 Chestnut; the map tags it 55, so that is the old "55 Chestnut" gap), `whec`, `eastrow` (318-328 East). Arena's (260 East) needs a picture of the whole front. Also `murphys` (370 East), `whiting` (350), `iron344`, `anthology` (336), `eastlofts` (beside the Little). December 30: `hiramsibley` (311 Alexander), `valley` (333-339 East), `east360`, `bethel` (321 East), `asbury` (its stone church), `chestnut33`, `chestnut35`, `chestnut41`, `innbroadway`, `unionsquare` (275 East), `east270`, `winthrop10`, `charlottesq`, `charlotteloop`, `charlotterow`, `union30`, `uglyduck`, `chicknout`, `eastendgarage`. Recent apartment buildings use `tools/photoreal/flats.py`. Still old look on this stretch: the dark half-timbered building at 246-250 East, Arena's. Owner rules of December 30: leave out no detail a photograph shows (`streetlife.py`), and roofs must follow the State aerials because they are seen from a plane (`roofs.json`, `rooftops.py`; see docs/WEB_VERSION.md). Next: the hand-built roofs not yet in `roofs.json` (west downtown, Sibley, Legacy, Fairport), the detail pass over more earlier builds, roofs of generated buildings, REDD at 24 Winthrop (needs a picture), Chevy Place (127291659, needs a picture), 39 Charlotte, 454 East Broad; Arena's needs a picture of its front; Columbus Building is 50 Chestnut, not 88 Elm (88 on Elm is a separate glass-topped tower with its own listing pictures).

Owner, December 29, evening: Crescent Road looks great; **build neighborhoods from records and photo-matched buildings at the same time**, and mark which are estimates ([docs/BUILDING_STATUS.md](docs/BUILDING_STATUS.md)). How to add a neighborhood: [docs/HOUSES.md](docs/HOUSES.md). Done so far: Crescent Road and the streets round it, the blocks west and south of the Four Corners, 8,624 homes: every matched home on the map, Fairport to downtown; Sibley Triangle, Eastman Theatre, Temple Building, Rochester Savings Bank, 10 Franklin Street. Next: University Place Apartments (red brick beside 10 Franklin, partly shown in the LeMay photograph), One City Centre and the other plain blocks round the Liberty Pole, and a generator for townhouses and apartment houses.

Next: the rest of South Main Street in Fairport and the Crescent Road area; the Bausch & Lomb library building downtown. Still open: speed on the owner's own phone, Mizaj Cafe's real sign, which Sibley bay each bank uses.

December 30, late: `redd` from the owner's photographs; 96 roofs now follow the State aerial (`tools/photoreal/roofs.json`); missed street details added to `little` and `boxfactory` (canal pavilion on its mapped outline). Next in the detail pass: Riki's, Porterhouse, Packett's Landing, East Avenue shops. The canal's drawn water edge sits about 2.5 m inside the real wall by the Box Factory; the banks look jagged from the air.

December 30, night: `villagehall` and `shorts` (porch from the owner's photograph); sidewalk details at `rikis`, `landing`, `packetts`. Next in Fairport: 41, 58 and 70 South Main Street and the Hoyer Building (photographs needed). The offline picture tool used here runs an older game copy that does not draw the shared-leaf shrubs, so check those on the public build.

December 31: `rooftop_core.mjs` puts estimated equipment and edges on every generated flat roof. To see the current game in a session without `shapely`, build with the `trim_region.py` step skipped in a scratch copy of `tools/cloud.mjs`.

December 30, late night: `bauschlib` (Bausch & Lomb library). Before building, check `tools/photoreal/sites/` for an existing key: `villagehall` was rebuilt by mistake and had to be merged.

December 31, morning: `geva`, `welcome` (the arch over South Clinton Avenue, asked for by the owner), `planetarium`, `bonnieclyde` (58 South Main Street, Fairport, from the owner's photograph). Still waiting for photographs in Fairport: 41 and 70 South Main Street. Good references already exist for the Auditorium Theatre (885 East Main Street) and the Main Street Armory (900 East Main Street).
December 31, afternoon: `esl`, `eoc` (owner's photographs), `jail` (a busted player now wakes at its door) and `dsbridge` (the Douglass-Anthony arches). Skyline: towers named in `SKYLINE` (`gamepack.py`) and sites with `landmark=True` show their finished models far beyond the streamed streets, and the haze now follows the longer sightline. Bridge decks: humps, mid-air dips and barriers inside a merging deck are repaired in `road_grade_core.mjs`. Evening: `armory` (900 East Main Street) and `chestnut131`. Next: the Auditorium Theatre and Masonic Temple (875-885 East Main Street, `osm-way-134651920` and `osm-way-551543421`; a straight-on picture is still wanted) and the Martin Luther King Jr. Park space frame from the owner's photographs.
December 31, night (owner's request): `rpizza` (lime green, beside RSF), `gantt` and the North Street blocks (`northa` to `northh`). Buildings that are not homes can now be generated anywhere from records with `trade_plan.py` and `trade.py`; they are estimates. **Ground (owner, December 31): the base level of the whole map must look like the aerials. See docs/GROUND_COVER.md. The whole map is in since January 1, 2027. A second read with better yards runs from the `ground-cover-all` branch; pin its `ground-cover` commit in `cloud/ground-release.json` when it is done. sidewalks have no measured tone.** The owner sent 15 reference photographs on December 31 (never commit them): frame houses, corner shops with upper bay windows (one at St. Jacob Street), Big Momma Rose Groceries, 392 Lyell Avenue, newer infill houses, Main and Clinton, Times Square wings, Legacy Tower and First Federal at dusk, High Falls, Kodak Tower. Use them for the frame-house and corner-shop looks, night lighting and utility poles. Damage and boarded windows only on the building a photograph shows. Wanted: photographs of the shops on North Street, Hudson Avenue and Portland Avenue; wooden utility poles and overhead wires, which mark these streets in real life.

January 1, 2027: `aqueduct` (with Mercury) and `aqueductbridge` (seven stone arches). Night: lights on Legacy Tower, First Federal, Times Square, Tower 280 and the Aqueduct Building live in `CROWNS` (`photoreal3d.js`); walls fall dark with height and lit rooms burn brighter. `river_levels.mjs` removes false waterfalls where the height survey hit a bridge. Mapped lamps over water stand on the deck. Main and Clinton: the owner's photograph shows the corner before Harper's Corner reopened in May 2026; the model shows it restored, leave it. Night pictures from `cloud.mjs shot` were wrong before today (taken before the fade to night had finished).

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

December 31, signals: every signal pole was redrawn from the owner's nine photographs of Chestnut, Court, Broad and Woodbury (`junctions3d.js`, pure rules in `signal_detail.mjs`): yellow heads on black plates with a yellow edge, detector cameras, walk signals, push buttons with plates, lamp arms downtown, "TO 490" at Chestnut and Broad. Left- and right-turn ONLY signs follow OSM turn lanes, plus the two seen at Chestnut and Broad. **Owner rule: street-name signs are blue downtown and green everywhere else.** Next from the same photographs: ESL headquarters (225 Chestnut, `osm-way-108356313`; curved granite front, glass top floor with slanted fins), SUNY Rochester EOC (161 Chestnut, `osm-way-108356310`), 131 Chestnut, the space frame and pavilion of Martin Luther King Jr. Memorial Park (the murals by Shawn Dunwoody stay out), and a check of the Five Star tower against the new photograph. The police memorial plate and car plates in the photographs are not copied.
