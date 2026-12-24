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
