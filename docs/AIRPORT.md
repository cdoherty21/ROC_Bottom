# Rochester airport and flying

Built December 30, 2026. The Frederick Douglass Greater Rochester International Airport (ROC), traffic around the clock, and 11 aircraft you can fly.

## Play
- Pause menu, **Rochester airport**, puts you on the general aviation ramp. Walk up to a parked aircraft and press **E**.
- On the ground, hold **R** to reverse. **S** or touch **Back** brakes first and starts pushback if held at a stop. **Space** stops without reversing.
- **W/S** power in flight, **down/up** nose up/down, **A/D** bank (steer on the ground), **left/right** rudder, hold the right mouse button to fly with the mouse, **Space** brake, **F** flaps, **G** gear, **V** cockpit view, **L** lights, **T** flight help, **E** get out or jump with a parachute.
- Flight help levels the wings when you let go and eases the pull just before a stall. With it off, nothing stops a stall.
- Gamepad and touch buttons exist. Neither has been tried on real hardware.

## Files
| File | Job |
| --- | --- |
| `flight_core.mjs` | Physics: lift, drag, stall, ground effect, thrust, wheels, wind. Pure, tested |
| `airport_core.mjs` | Taxi routes, runway choice by wind, arrivals and departures, separation. Pure, tested |
| `aircraft_core.mjs`, `aircraft3d.js` | Aircraft shapes, liveries, moving parts |
| `airport3d.js` | Pavement, markings, lights, buildings, fence, vehicles, AI aircraft on screen |
| `flight3d.js` | Boarding, controls, cameras, HUD, sound, crash, parachute |
| `far3d.js`, `tools/far_pack.mjs` | The light county landscape seen from the air (`map/far/`, made by the site build) |
| `shared_world/airport_roc.json` | The airport's data, made by `tools/airport/fetch.py` then `tools/airport/build.py` |

## Aircraft
Shapes and performance follow published figures for these real types. Names and airlines are parody, with no real badges.

Skylark 172 (Cessna 172), Comet 300 (Extra 300), Geneseo Mustang (P-51D), Regent (King Air 350), Envoy (Citation CJ4), Shuttle 145 (ERJ-145), Commuter 900 (CRJ-900), Regional 175 (E175), Narrowbody 320 (A320), Narrowbody 800 (737-800), Freighter 757 (757-200F).

## What is real and what is a guess
- **From records:** runways 4/22 (8,001 x 150 ft), 10/28 (6,402 x 150 ft) and 7/25 (4,000 x 100 ft), displaced thresholds, approach light types, taxiway letters and lines, building outlines, ground heights.
- **Estimates:** taxiway widths, building heights except the tower, facades, gate stand positions, light masts, fence gates, beacon position, canopy outline, service vehicles, helicopters, and which aircraft is parked where.
- **Invented:** the schedule. Traffic is steady day and night for play; the real field is much quieter overnight.

## Standing on the paving

Paving is drawn a few centimetres above the measured ground (`LIFT` in `airport_core.mjs`). Anything that stands on it must use `A.top(x, y)`, or `A.stand(type, x, y, heading)` for aircraft, which rests all three wheels on the surface. Never place wheels at bare ground height: they sink. `tests/test_airport.mjs` checks this. The piloted aircraft's legs also move up as the gear springs compress.

## Known gaps
- No terminal interior.
- Two AI aircraft can briefly overlap on the ground.
- The minimap does not draw the runways.
- Damage is all or nothing: a hard hit destroys the aircraft.

## Tests
`node tests/test_flight.mjs`, `node tests/test_airport.mjs`, `node tests/test_far_pack.mjs`, `node tests/test_cloud.mjs`. Saved views start with `airport-` in `qa/views.json`.
