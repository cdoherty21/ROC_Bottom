# Houses from public records

Owner's goal (December 29, 2026): people should drive through their own neighborhood and recognize it.

`tools/photoreal/house.py` builds ordinary houses without photographs. Test street: Crescent Road, Fairport (35 houses, `sites/rowa.py`, `rowb.py`, `rowc.py`).

| What | Where it comes from |
|---|---|
| Outline, place | OpenStreetMap (ODbL) |
| Height, when no tree covers the roof | USGS LiDAR |
| Style, year built, living area | [NYS Tax Parcel Centroid Points](https://nysgeohub.ny.gov/arcgis/rest/services/Parcels/NYS_Tax_Parcel_Centroid_Points/FeatureServer/0), 2025, every county |
| Street side, wings, roof pitch, storeys, garage | worked out from the above |
| Colours, windows, doors, shutters, chimneys, high end of a split-level | **guessed**, always the same way for the same house |

Rules: never store or show owner names, sale prices or house numbers. Ask the service only for the fields used. A `look` entry (`areas/look.json`, by map id) replaces guesses, for example `{"siding": "white", "door": "burgundy", "garage": "left", "high": "right", "chimney": "none"}`.

Cost: about 500 quads and 3 KB of light picture per house; 35 houses light in about 3 minutes (quick) or 10 (full).

## Adding a neighborhood

1. `python3 tools/photoreal/homes.py plan <area> <x> <y> <radius> ["Town"]` matches records to outlines and writes `areas/<area>.json`: every home, sorted into blocks lit together. Homes already built, without a usable record or with an odd outline are left as they were, and the reasons are printed.
2. Give the area two to four `views` whose names start with `<area>-`, light it (`gamepack.py <block> ... quick`), look at the pictures, then light it fully.
3. `python3 tools/photoreal/status.py` refreshes [BUILDING_STATUS.md](BUILDING_STATUS.md).

`records/parcels.json.gz` holds the state's record for all 52,017 properties on the map (class, year, style, living area; no owners, prices or addresses). The "Fetch property records" action refreshes it on the `records` branch; copy the file from there.
On Crescent Road the automatic match agreed with 34 of 35 homes matched by hand; the odd one is on a corner. Lighting takes about 40 seconds a block.

Homes on a slope each carry their own ground level (`feet` in the SITE, `foot` in the published list); without it, homes below the first one in a block could be walked through.

For a whole district use `homes.py squares <x0> <y0> <x1> <y1>` in game kilometres: one file for each square, each with its own camera.

## How GitHub lights them

`web.yml` first lists the blocks that changed (`gamepack.py plan`), shares them between up to 18 machines, then publishes. 270 blocks took 12 minutes; nothing changed adds about 2 minutes. If a machine fails, the publishing job lights what is missing itself.
To test a big batch before it goes live, push it to another branch and start "Publish the browser version" on that branch: the lit buildings arrive on `preview-buildings` and nothing is published. The real publish takes blocks from that branch when they are exactly the same, so nothing is lit twice. Copy them into `photoreal/`, then run `gamepack.py cells`, `node tests/test_photoreal.mjs --strict` and `python3 tools/photoreal/check_homes.py`.

## Speed (December 29, 2026, software renderer, Low, East Ivy Street in East Rochester)

| | Draw calls | Triangles | Homes data in memory |
|---|---|---|---|
| Before | 214 | 808,000 | 0 MB |
| 41 blocks in reach | 222 | 967,000 | 116 MB |
| Low keeps them within 300 m | 222 | 971,000 | 91 MB |

In dense city streets detail is also capped: the nearest 24 blocks on Low, 60 otherwise. Not measured on a real phone or laptop graphics chip.

## Marks (owner's rule, December 29, 2026)

Every building record carries `basis`: `photos` (at least the main front follows real pictures), `records` (estimate) or `invented` (story). The building card in the game shows it, and BUILDING_STATUS.md lists what still needs pictures. When a picture of a home turns up, put what it shows in `areas/look.json` with `"basis": "photos"`.

Coverage: every square kilometre of the map that has records. Next: attached townhouses, rows and apartments (no generator yet), odd outlines; a source for colours; speed on a real phone.
Before the game is sold: a rights review of the map (ODbL), Mapillary-derived data, business names and logos.

## Not every building on a home lot is a home

Tax records list a home on some lots that hold a shop, a church or a fire station. `homes.elsewhere()` leaves out every building that the map names or marks as a shop, amenity, office, museum, church or barn (guest houses and buildings mapped as houses stay). On December 30, 2026 this took out 51 buildings that had been drawn as houses; they keep the older look until someone models them.

`homes.trade_lot()` does the same for buildings the map gives no name: when the tax lot under the building is commercial, industrial, a church or a school (classes 400 to 899, except 411 apartments and 483 houses turned into offices), it is not drawn as a house. This took out 138 more on December 30, 2026. Class 411 stays, so some small apartment blocks may still look like large houses.
