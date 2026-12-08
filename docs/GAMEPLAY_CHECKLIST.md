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
