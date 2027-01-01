# Performance benchmarks

Targets: 30 FPS on the owner's laptop (i7-8550U, UHD 620, 16 GB), 60 FPS on capable hardware. **Neither has been measured. Do not claim them.**

## Render cost, December 23, 2026

Proving ground (synthetic), 1120 x 630. "Before" is commit 4018cfa. One plain scene render per camera, without shadows and effects. These counts do not depend on the graphics card. Traffic differs between runs, so differences of a few percent mean nothing.

### Low

| Camera | Draws before | Draws after | Triangles before | Triangles after |
| --- | --- | --- | --- | --- |
| pg-row-east | 356 | 376 | 179k | 185k |
| pg-south-row | 284 | 340 | 151k | 164k |
| pg-church | 239 | 239 | 133k | 133k |

### Auto

| Camera | Draws before | Draws after | Triangles before | Triangles after |
| --- | --- | --- | --- | --- |
| pg-main-street | 1054 | 1089 | 950k | 1061k |
| pg-row-overview | 1168 | 1275 | 978k | 1103k |
| pg-row-east | 832 | 832 | 851k | 972k |
| pg-south-row | 582 | 707 | 651k | 775k |
| pg-row-dusk | 1118 | 1182 | 948k | 1066k |
| pg-sibley | 572 | 492 | 387k | 375k |
| pg-kodak | 370 | 171 | 278k | 246k |
| pg-kodak-base | 55 | 53 | 182k | 183k |
| pg-church | 613 | 627 | 991k | 1049k |
| pg-garage | 1020 | 1206 | 1033k | 1119k |
| pg-school | 473 | 489 | 999k | 1068k |
| pg-strip | 78 | 127 | 107k | 176k |
| pg-hospital | 607 | 695 | 688k | 799k |
| pg-civic | 215 | 236 | 636k | 753k |
| pg-mill | 896 | 738 | 339k | 440k |
| pg-canopy | 330 | 392 | 701k | 784k |

The "after" column was taken before shop rooms were put back into strip malls; pg-strip then measured 496 draws and 320k triangles with more traffic in view.

Loaded textures rose from about 100 to about 135 on Auto and from 49 to 57 on Low, from the new facade looks. On Auto that is the main new cost to watch on the UHD 620.

## Light and air, December 24, 2026

Light shafts add two full-screen steps on Auto and Workstation (the first at a quarter of the width and height, 10 samples a pixel on Auto) and a copy of the scene depth. They add no draw calls to the scene. **The cost in milliseconds is not known: no real graphics card was available.** Auto drops them first when the frame rate falls below 20.

## Registry

120,251 synthetic buildings: build 9.5 s, dashboard summary 0.9 s, one map window under 0.01 s (2-core cloud container).

## Checked and not a problem

Loaded geometry grows while exploring because car and wheel models are cached per type. Tracing showed shared car parts, not leftover map chunks. A session of an hour or more has not been measured.

## How to measure on a real computer

Start Studio, then in the project folder:

    set ROC_GPU=1
    node tools/roc_regress.js bench laptop-low --quality low --only liberty-pole-plaza,main-st-bike-lane,zone1-skyline
    node tools/roc_regress.js bench laptop-auto --quality auto --only liberty-pole-plaza,main-st-bike-lane,zone1-skyline

The report names the graphics card. A result marked software does not count.


## December 28: eliminate unnecessary rendering without lowering quality

Real Rochester cloud build, identical map and baked landmarks, 1120 × 630,
Low, `hold=1` (locks the render scale), headless Chromium/SwiftShader.
Baseline main `b0068f68`. Counts below are actual instrumented renderer calls
over four-second windows; software rendering speed is not comparable to the
owner's GPU. An initial ready-scene warmup is allowed; chunks and photographic
meshes continue loading behind artwork.

| Phase | Render calls before | After | Draw calls before | After |
| --- | ---: | ---: | ---: | ---: |
| Title | 18 | 0 | 2,763 | 0 |
| Settings from title | 3 | 0 | 813 | 0 |
| In-game pause | 7 | 4 | 2,310 | 1,316 |

Once idle at the identical spawn, both versions had 29 registered landmark
models, 8 visible far meshes and 2 near meshes, 13.6 MB geometry, 17.7 MB
shading, 20.9 MB photographic image data and pixel ratio 1. The baseline rendered
330 draw calls and 1,387,083 triangles in its typical gameplay frame; after,
329 draw calls and 1,388,419 triangles per frame (moving objects vary).
Visual comparison of real screenshots retained the same geometry and appearance.
No geometry, texture, shadow, LOD or resolution settings were changed.
Pause maintains a full-resolution backdrop (refresh at most once per second
unless a resize/settings change requests a new frame). Quality adaptation and
FPS history now use gameplay frames only, and periodic telemetry counts the
normal frame instead of forcing a second scene render. Direct view/review
rendering and legacy interior rendering remain unchanged.

A separate stationary chunk-target microbenchmark of 100,000 ticks took
391 ms on Low, 782 ms on Auto, 2,778 ms on Workstation. Because that averages
under 0.03 ms per tick on this container, the stream scheduler was left alone.
No measured gameplay FPS claim; actual Intel UHD 620 tests still needed.

## Fleet and driving, December 28, 2026

The following results are from an isolated Chromium WebGL scene using software rendering. Nine sedan variants on the same sightline at 110 m, fixed lighting, shadows off, one scene pass. The comparison uses the previous vehicleModel render path and the new trafficModel path for the same car ids. These are renderer counts for vehicles alone. They do not predict city FPS or streaming latency.

| Preset | Previous calls | New calls | Previous triangles | New triangles |
|---|---:|---:|---:|---:|
| Low | 162 | 36 | 45,604 | 2,880 |
| Auto | 171 | 36 | 51,004 | 2,880 |

The shell switches back to the existing body path within 48 m on Low or 70 m on Auto, with 10 m hysteresis. A module worker prepares bodies ahead of the switch when supported. Special liveries have their own path. The player always uses the detailed mesh. The temporary drive links use the same game, bypass the main save, and do not change normal odds.

| Body id for drive query | In-game label | Weight per 10,000 sedan selections |
|---|---|---:|
| regent | Merceden-Benz E350 | 620 |
| summit | BMV 330i | 500 |
| summitR | BMV M3 Competition | 105 |
| regentS | Merceden-Benz E63 AMG-X | 80 |
| seneca | Porsen 911 Carrera S | 65 |
| senecaRS | Porsen 911 GT3 RS | 25 |
| strada | Lambardini Huracano V10 | 7 |
| stradaSV | Lambardini Aventador SV-X | 3 |

These are design weights within the sedan pool. The model split and tuning are estimates for gameplay. The overall traffic mix still uses four sedan slots per 25 ordinary traffic ids. The original two Lambardini coupes together therefore target about one per 6,250 traffic ids. This is not a guaranteed encounter interval. Verify a full route with the same weather, speed, vehicle, traffic and camera before drawing conclusions about highway frame time.

## Garage and steering, December 28

Open the main site with `?drive=garage&quality=low` to browse 42 fictional makes and 141 models. The garage only renders on selection, resizing and rotation. It discards previous model geometry when switching. The 133 added models use per-model dimensions, shared part families and approximate power, mass and grip. The game keeps the existing parked pool and body class mix. Moving cars use fleetVariant, keeping legacy special variants and replacing roughly four out of five generic eligible traffic selections. An encoded model key and cosmetic byte are stored outside the legacy uint32 range. Do not change model IDs.

Reproduction for steering test in tests/test_vehicle_physics.mjs: 40 m/s on an open plane, quarter throttle, 0.5 seconds full left, then release steering for 2.5 seconds at 60 Hz. For regent the original 55 degree heading change and 7.7 m/s peak side speed became 7 degrees and 1.2 m/s. This measures input response only. No road-streaming FPS or laptop hardware claim.

## Low street trees and lights

Baseline `10ba02d`. Tree-only CPU submission check using the bundled Three.js,
the nine detail tiles around Liberty Pole (x indices −4 through −2, y indices
1 through 3), raw tree lists, and flat ground to isolate culling. Camera at
(−703, 1.65, −530) in renderer coordinates, vertical FOV 62°, 16:9, near/far
0.1/1552. Rotate from 0° through 315° in 45° increments without moving,
16 ms apart. Count visible instanced triangles after Three.js frustum tests.

| Eight directions combined | Before | After |
| --- | ---: | ---: |
| Detailed trees | 323,360 | 101,050 |
| All tree levels | 609,634 | 359,564 |

The detailed tree count now responds even between 350 ms streaming ticks.
Wind padding is included. The unchanged distance budget selects trees before
visibility filtering. Seasonal colors now travel with the leaf sprays. The
two original per-vertex float flags and a per-fragment spatial hash are
replaced with three normalized bytes per vertex.

Low also filters lantern spheres per camera, while their wider halos and
pavement illumination remain separate. Zero-intensity daytime halos skip
their additive draws. Auto retains offscreen instances for secondary passes.
Run `node tests/test_vegetation.mjs` and `node tests/test_light.mjs` for
turning, stationary buffer reuse, visibility, season and disposal checks.

### Browser captures

Chromium SwiftShader, Low, fall daylight, 1120 × 630, `hold=1`. Use the
positions and angles from `qa/views.json` in the order below. Count triangle
deltas in `renderer.renderBufferDirect` for the near trees and street-lamp-glow
groups during `roc3d.renderReview()`. The full-frame column includes all
other draws as well.

| View | Near trees + bulbs before | After | Full frame before | After | Draws before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| liberty-pole-plaza | 87,902 | 33,158 | 1,505,581 | 1,251,601 | 629 → 522 |
| main-st-bike-lane | 127,882 | 50,544 | 1,781,425 | 1,749,060 | 879 → 911 |
| street-trees | 137,256 | 75,788 | 1,331,250 | 1,262,086 | 725 → 700 |

Both plaza captures had two active building loads and visibly different
facade readiness. Exclude them from full-frame comparisons. Both other views
had nine loaded chunks and zero active building loads. Traffic and streamed
content varied, including more draws on Main. The Sibley sidewalk view had
251,030 photographic building triangles in both frames. These are single-frame
workload samples. Frame pacing and FPS on the UHD 620 remain unmeasured.
