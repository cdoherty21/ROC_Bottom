# Gameplay improvement checklist (browser build)

Owner brief (December 8, 2026): make ROC Bottom *play* like a polished open-world game — movement,
animation, camera, driving, traffic, NPCs, police, interaction — before more graphics. "Even if every
building were a plain grey box, the game should still be enjoyable."

Status legend: **done** = implemented and exercised by a test or the playthrough; **partial** = works
but simplified (the note says how); **missing** = not started. Never mark something done from code alone.

Test area: Liberty Pole / East Ave / Franklin St downtown (the spawn).

## Where each system lives

| Layer | Owns |
| --- | --- |
| Browser prototype (`/`, this checklist) | All gameplay rules and feel: locomotion, camera, vehicles, traffic, NPCs, police, missions, HUD, controller input, saves. Pure logic in testable modules (`gameplay.js`, `locomotion.js`, `vehicle_physics.js`, `police.js`); rendering glue in `play3d.js` / `open_world.js`. |
| ROC Studio (`/studio`) | World data only: downloads, snapshots, chunk/LOD builds, asset packs, debugging views. No gameplay code. |
| Unreal Engine 5 (`unreal_bridge.py`, separate project) | Later port of the *proven* rules (tuning tables and state machines move over as data); real ragdolls, Chaos vehicles, IK rigs and audio occlusion belong there. Not edited in this pass. |

## Audit (start of the overhaul)

What already worked: camera-relative walking/running with fixed 30 Hz sub-steps, jump/fall, swimming,
skinned characters with blended clips (idle/walk/jog/sprint/jump/swim/aim/hit), wall-sliding collisions,
third-person camera with wall pull-in, arcade car (throttle/brake/reverse/handbrake, solid kerbs),
borrowing traffic cars, traffic on the OSM road graph with car-following and pile-up cleanup, buses
with stops and boarding pedestrians, pedestrians on sidewalks that wait at corners and flee commotion,
Ringo (follow/stay/come/scout/fetch/distract/ride, A* navigation, catch-up), two missions, non-lethal
prop weapons with a weapon wheel and slow-motion, GPS with road routing and a route line, minimap, full
map, DualSense/standard gamepad with Classic/Modern presets, remapping, deadzones and rumble, pause and
settings menus, weather and seasons, radio, water and bridges.

What was missing or weak: no momentum or turning weight (instant direction changes), no crouch, vault or
climb, landing had no consequence, camera snapped through stairs and had no lag, recentring, first
person, aim zoom, FOV or shake; car had no slip, weight transfer, body roll, lights, sounds, damage or
horn; no traffic lights or stop signs; no health, money, wanted level or police; day/night was a fixed
preset; pedestrians had one behaviour.

## Checklist

Filled in phase by phase below; each phase lists what its tests cover.

### Phase 1 — player movement, animation, camera (commit 0675ff8)

| Item | Status | Notes / test |
| --- | --- | --- |
| Acceleration, deceleration, momentum, turn weight (slower turning at speed) | done | `locomotion.js` `MOVE`; `tests/test_locomotion.mjs` |
| Walk (WASD), jog (Alt), sprint (Shift / pad), crouch (Ctrl toggle / pad) | done | walk 1.55, jog 3.6, sprint 6.6, crouch 1.3 m/s; checked in game |
| Jump with coyote time and input buffer, air control, landing recovery | done | locomotion test |
| Hard landings stagger, big falls knock down and hurt | done | falls feed `OW.hurt` (health, Phase 3) |
| Vault low obstacles, climb chest-high ledges, step up kerbs/stairs | done | locomotion test (vault, climb, stand on crate, stairs) |
| Knockdown and get-up | partial | Death01 clip held, then blended back to idle; no physics ragdoll (UE5 later) |
| Foot placement on slopes/stairs | partial | feet snap to the step and the body height is smoothed; no true foot IK |
| Head look-at (Ringo, nearby people, aim point), lean into turns | done | `ClipAnimator.procedural` |
| Footsteps by surface (concrete, asphalt, grass, water, wet variants) | done | `sfx.js` synthesised, no samples |
| Camera: spring pivot, lag, recentring, wall collision, presets (V), first person, aim zoom, FOV setting, shake | done | `camera_rig.js`; FOV/sensitivity/invert in Settings |
| Animated entry/exit and driver-door hinge | partial | Timed reversible entry/exit for the player, car's own hinged panel, safe clearance checks; public bus fixed shell and generic building door animations still pending. See [animation](ANIMATION.md). |

### Phase 2 — vehicles (commit 0675ff8)

| Item | Status | Notes / test |
| --- | --- | --- |
| Bicycle-model handling: tyre slip, weight transfer, body pitch/roll, handbrake drift, gears/revs | done | `vehicle_physics.js`; `tests/test_vehicle_physics.mjs` (sedan 0-100 km/h 7.8 s, braking from 50 km/h in 8-17 m) |
| Vehicle classes (hatch, sedan, taxi, SUV, pickup, van, plow, bus, police) | done | different mass, power, grip, roll |
| Collisions and damage, smoke below 40%, wrecked at 0 | done | wrecked cars stop; no visual body deformation |
| Lights: headlights (auto at night, L), brake, reverse, indicators ([ ]) with auto-cancel, hazards when wrecked | done | checked in game at night |
| Engine/tyre/road sound, horn (H), ignition crank, crash sound, rumble | done | Web Audio synthesis |
| Chase and cinematic camera (C) | done | |

### Phase 3 — traffic control, police, health

| Item | Status | Notes / test |
| --- | --- | --- |
| Traffic signals at junctions of main roads, all-way stops elsewhere | done | `gameplay.js` `junction`, `signalFor`; `tests/test_traffic_control.mjs`. Positions are generated from the OSM graph, not surveyed |
| Signal heads on mast arms and stop signs drawn at those junctions, lamps match what traffic obeys | done | `junctions3d.js`; seen in screenshots |
| Street-name blades from the OSM names at every controlled junction: the cross street on each mast arm, facing the driver (both names with arrows where it changes name, e.g. N/S Clinton Ave); crossed blades on stop posts. Blue with a white border as on the downtown reference sign; abbreviated as on real blades (E Main St, Clinton Ave S). Positions and lettering estimated, not surveyed | done | traffic-control test (`crossNames`, `bladeText`); QA views `main-clinton-signals*`, `achilles-stop-oneway` |
| Pedestrian signal heads (walking figure, flashing hand with countdown, steady hand) on every signal post, driven by `walkSignal()`, the same phase pedestrians cross on | done | traffic-control test (walk shown exactly when pedestrians may start; never on both axes) |
| ONE WAY plates where an OSM one-way street leaves a junction and DO NOT ENTER where it arrives; committed reference-view signs win over generated ones within 6 m | done | traffic-control test (`onewaySigns`); QA views `main-langston-signals`, `achilles-stop-oneway` |
| Traffic stops for red (and yellow when it can), comes to a full stop at stop signs, waiting is not treated as a pile-up | done | traffic-control test |
| Pedestrians cross with their walk phase at signals | done | traffic-control test |
| Pedestrians knocked down by cars, punches and shots: fall, slide, lie, get up, flee | done | traffic-control test; `Death01` clip |
| Traffic cars honk when blocked or bumped; pull over for sirens | done | traffic-control test |
| Melee (click / RT unarmed: jab, cross) | done | knocks people over; it is a crime if seen |
| Weapons hit people as well as targets | done | still the fictional non-lethal props |
| Health (regenerates to 60), armour, cash wallet (saved), red damage vignette | partial | armour exists but nothing gives it yet; cash only from mission rewards (+$50) and fines |
| Witness-based crimes: a pedestrian with line of sight phones it in after a few seconds; knocking out the witness cancels the call; police see crimes directly | done | `police.js` `Wanted`; `tests/test_police.mjs` |
| Wanted stars 1-5, escalation in long chases, search circle that grows, escape by leaving it unseen | done | police test; minimap shows the circle and units |
| Police cars: road-graph A* to the target's street, pure-pursuit steering, reverse turns, obstacle avoidance, stuck recovery, ram at 3+ stars, box in and bust a stopped driver | done | police test + in-game runs: cruisers reached a stationary player within 6-9 s and busted a stopped driver |
| Officers on foot: patrols at 2+ stars, crews get out near a player on foot, nav-mesh pathing, tackle, hands-up surrender (hold X) | done | in game: busted in 10-16 s when standing still; surrender worked with an officer 16 m away |
| Busted / surrendered / out cold: fine or hospital bill, respawn | done | arrests wake you at the Monroe County Jail, knockouts at the nearest hospital with an emergency department (Highland, Strong Memorial, Rochester General, Unity, Strong West, Thompson, Clifton Springs; OSM positions in `facilities`, `world_sim.respawnSite`). In game: out cold downtown woke at Highland Hospital; busted woke on South Plymouth Avenue by the jail |
| Sirens (wail/yelp, panned) and flashing light bars (our own police SUV, `car3d.js`) | done | |
| Roadblocks at 4-5 stars | done | `police_world.js` `roadblock`: after 10 s of driving above 8 m/s at 4+ stars, 2-3 cruisers (enough to close the carriageway) park nose to tail across the player's road 110-175 m ahead (following the road through junctions, `aheadOnRoad`), every 25 s; cruisers collide as boxes, not circles. In game (real vehicle physics): full throttle into it never got past it (stopped 3.5 m short of its centre line, car wrecked); braking short and getting out, a roadblock officer got out at once and made the arrest. Fixed: a missing-spot guard hidden in a comment, and a gap between the two cruisers you could drive through |
| Police helicopters, spike strips, real guns | missing | out of scope for the non-lethal tone |

Known limits: line of sight samples building colliders only (trees and cars do not block sight); police
can cut across plazas and sidewalks but not through buildings or deep water; the wanted level is not saved
between sessions (busted/fines are, through the wallet).

### Phase 4 — living world

| Item | Status | Notes / test |
| --- | --- | --- |
| Continuous game clock (one day = 72 real minutes, or frozen in settings), clock in the HUD | done | `world_sim.js` `GameClock`; `tests/test_world_sim.mjs`; in game it showed 7:26 pm at dusk |
| Sky blends between the day/golden/dusk/night looks as the hour changes | done | `skyAt` + `weather.js` `setSky` |
| Traffic and pedestrian numbers follow hour and local street activity | done | Historical NYSDOT AADT on 856 road ways; modeled hours, local sidewalk-network activity, gradual hidden retirement; same caps. See [World Life](WORLD_LIFE.md). |
| Pedestrian personalities, connected trips, continuous crossings, nearby phone gestures and conversation | done | `test_pedestrian_life.mjs` and traffic-control test; actual browser actor observations and matched Franklin Street phone screenshots. |
| Rain hurries pedestrians; witnesses stay wary and back off from the player | done | |
| Talk to a pedestrian (E): original lines per personality, wary or rain lines | done | in game the pedestrian turned to listen |
| Save and restore: position, car, hour, health (autosave every 20 s and on leaving the page; `?fresh` ignores it) | done | in game a reload restored the exact position and hour |
| Business hours | partial | `openAt` logic only; nothing in the world uses it yet |

### Phase 5 — shops, pickups, money

| Item | Status | Notes / test |
| --- | --- | --- |
| Shops with parody names, business hours and an unlock (the white-hot stand opens once its mission is done) | done | `shops.js` `shopState`; data in `shared_world/gameplay_liberty_pole.json` `shops`; `tests/test_shops.mjs`. In game the stand refused while locked and the outfitters said "Closed. Hours: 9 am to 9 pm." at 11 pm |
| Shop menu (E near the counter, number keys buy, E/Esc or walking away closes); food heals, scarves and puffer jackets add padding (armour); cash is checked and capped | done | in game: coffee $3 took health 51 to 66, a sub filled it, a scarf added 35 padding |
| Shop kiosks drawn in the street (sign with name and hours, lit while open, awning, counter) and $ icons on the minimap | done | screenshot; positions are invented and snapped to the nearest sidewalk |
| Pickups (coffee heals 25, lost puffer vest +50 padding) that bob, are only taken when useful, and come back after 3 minutes | done | shops test; in game a coffee healed 40 to 65 and hid until respawn |
| Paying jobs: courier deliveries | done | `jobs.js` (pure, `tests/test_jobs.mjs`): ROC Rush Couriers (parody) depot kiosk by the Liberty Pole, a board of three parcels (standard, rush, fragile) to 80 real street addresses from OSM (`dropoffs`), pay by distance, a clock (late pays less, twice late pays nothing), fragile parcels lose 25% per crash or knockdown; GPS route and a green beacon at the door. In game: a $42 delivery to 20 Gardiner Park paid on arrival, a fragile parcel knocked twice and delivered late paid the expected $16, an abandoned rush job paid $0 |

### Phase 6 — people: build, clothes, calm animation

| Item | Status | Notes / test |
| --- | --- | --- |
| Original clothes built in code on the body (`wardrobe.js`): hoodie, tee, crewneck, puffer, police uniform; jeans, chinos, duty slacks; sneakers, boots; beanie, cap, police cap, hood | done | cloth is offset from the body, draped (smoothed with a minimum and maximum distance), hangs straight below the chest, hems straightened; procedural weave shader per fabric (knit, denim, jersey, nylon, twill, leather) with trim, stitching, buttons, badges. Lineup renders of 5 outfits idle and walking, no console errors |
| Everyday build | done | the CC0 Quaternius base bodies are superhero-muscular; `reshape` in `wardrobe.js` pulls limbs and chest in and smooths muscle definition (hands, head, feet untouched). The bodies are still the pack's, not modelled from scratch |
| Pedestrians, Connor and officers wear the new clothes | done | `look.outfit` in `open_world.js` and `connor.js`; the pack outfit stays as the fallback if analysis fails |
| Calm animation layer | done | idle and walking: fingers ease out of the library's clenched fists, arms settle to the sides, feet come in under the hips, the chest breathes (`ClipAnimator` in `humanoid.js`) |
| Foot planting on slopes (IK) | done | `ClipAnimator.plant` in `humanoid.js`: hips drop by the lower foot's gap, two-bone IK (thigh, calf) lifts the other foot; full when standing, partial when walking; player and nearby pedestrians. On a 17° test slope the ankles went from 2.3 cm / 13.8 cm above the ground to 7.1 cm / 7.5 cm (the rest height) |

### Phase 7 — bigger detailed map, sky

| Item | Status | Notes / test |
| --- | --- | --- |
| Detailed area grown from downtown (90 chunks) to the city centre (575 chunks, about 6 x 6 km): Corn Hill, the jail, South Wedge, Highland Hospital, Strong Memorial / U of R, Park Ave, Neighborhood of the Arts, the Public Market | done | `world_detail.AREAS['city']`, the Studio 3D-detail job now uses it and then builds stepped building shapes over the same area (`world_massing.build` in 800 m tiles; one grid over the whole area ran out of memory). Local run: 1187 LiDAR tiles, 575 aerial photos, 6984 of 7092 buildings measured, 945 fitted roofs, 825 buildings with stepped tiers (48 before), 467k trees. In game the jail, Highland, Strong, Park Ave and the Public Market all load with LiDAR terrain, heights and aerial ground. Data stays in `data/` (not in git): run 3D detail in Studio once to get it |
| Procedural sky: clouds whose cover follows the weather, sun disc and glow, silver linings, stars at night | done | sky shader in `play3d.js`, cover/darkness per weather in `weather.js` `CLOUDS`; screenshots in sun, gloom and at night |
| Street trees: trunks no longer metre-thick black pillars | done | trunk and limb radii in `tree3d.js` thinned (a 20 m tree has a ~0.65 m trunk), bark tint lighter |

### Remaining (later phases)

Taxi fares, an inventory to carry items, environment interactions (benches, doors, breakables), map
waypoints and fast travel, more mission types, a crowd-size performance setting, saving the
wanted level, line of sight blocked by cars and trees.
