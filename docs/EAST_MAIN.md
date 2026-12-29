# East Main frontage study

The browser and GLB exporter share the same kit. Each first tier uses the
street-facing edge in east/north coordinates. The hotel faces the opposite way.
Upper setbacks, returns and the rear building (298002689) use estimated bays.
Footprints and collision rings are unchanged. Where the mapped input has
only a six-metre placeholder, the preview estimates 26 m at 150, 23 m at
190 and 16 m at 200. Studio corrections, surveyed heights and LiDAR win.
The local exporter uses heights in its input massing file.

These are visual interpretations. No photos are included in the game.
Individual shop boundaries, opening sizes, floor divisions, colors and
ornament are approximate. The mapped buildings span more than one date.
The design retains the older retail frontage where demolition began at
[170–172 in November 2026](https://spectrumlocalnews.com/nys/rochester/community/2026/11/13/work-begins-at-site-of-future-outdoor-pedestrian-mall-in-downtown-rochester).

| Map way | Reference and identifying features |
| --- | --- |
| 230270675 | [Granite](https://www.hmdb.org/m.asp?m=153992) pale base, arched windows and projecting cornice |
| 508444508 | [Atrium](https://edelpros.com/estate_property/140-east-main-street-rochester/) blue curtain wall and asymmetric vertical frame |
| 508444510 | [150](https://saacanopy.com/portfolio/gateway-apartments/) bronze mirrored grid before redevelopment (glass removed 2026; now `sites/gateway.py`, the finished design) |
| 290747645 | [Retail row](https://www.zillow.com/b/190-e-main-st-rochester-ny-9PQhWr/) broad pale panels and dark storefront fascia, grouped on one footprint |
| 655507287 | [190](https://www.zillow.com/b/190-e-main-st-rochester-ny-9PQhWr/) dark loft frame |
| 655507285 | [200](https://www.cityfeet.com/cont/listing/196-210-e-main-st-rochester-ny-14604/cs26991960) orange panels, ornamental strips and glazed central opening |
| 290747647 | [Harper’s Corner](https://www.homeleasing.net/harpers-corner) contrasting narrow fronts grouped on one footprint |
| 508444507 | [Hotel](https://nydailyrecord.com/2025/07/07/downtown-rochester-hotel-facing-foreclosure/) limestone-colored piers and dark window strips |

Run `node tests/test_kit.mjs` and `node tools/roc_kit_glb.mjs --east-main` with Studio massing available.

## Street-level details

The near model adds decorative doors, projecting trim, metal kick plates,
paired handles and individual panes with small angle changes. When the
game has an HDR environment, its existing glass shader reflects that map.
Colors and partly lowered blinds use a stable seed per frontage. Under-sill
shading is baked into vertex colors for GLB and includes runoff coordinates
for the in-game weather shader. The far model omits lettering and hardware.

Shop names, door positions and awnings are artistic interpretations.
These doors do not create interactive interiors or move gameplay triggers.
For visual review, inspect 130 East Main head-on to check the central pier
clears the door leaves. Check glass at grazing angles along the sidewalk,
and check signs on both sides of the street for reversed lettering.

## Curbside pilot

On normal quality, the eight frontages also supply placement anchors for
a brick sidewalk edge and estimated street furniture. The furniture uses
the Rochester street kit nodes when available. Lamp, traffic signal and
parked car systems stay separate. A storefront may have no new props
when the sidewalk is too narrow, the kit is missing or a nearby mapped
feature, junction or gameplay zone takes priority. The added props are
visual only. Placement is approximate and is not a survey of parking rules.

Run `node tests/test_curb_layout.mjs` for intersection coordinates, curb
support, slope, spacing, edge splits and exclusion checks. For in-game
review check both directions of Main on normal and Low, especially
where the block crosses chunk boundaries.

## Detail at walking distance

The Auto renderer uses the detailed street models within 145 metres of each
building center, with hysteresis on the return trip. At 130 East Main, check
the segmented stone arches, curved columns and awnings, window recesses,
pendant lights and physical shop displays. The cases are shallow scenery.
These are stylized estimates, not surveyed interiors. Collision remains at
the original walls. Distant models omit the cases and curved trim.

When the only other option is a plain building export, a successful kit
build takes precedence. Keep a chunk's exported models if its batches
contain scans or photos. Low retains its existing lightweight renderer.
