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

Rules: never store or show owner names, sale prices or house numbers. Ask the service only for the fields used. A `look` entry on a house in `records/*.json` replaces guesses, for example `{"siding": "white", "door": "burgundy", "garage": "left", "high": "right", "chimney": "none"}`.

Cost: about 500 quads and 3 KB of light picture per house; 35 houses light in about 3 minutes (quick) or 10 (full).

Next: owner's verdict on the test street; a source for colours; fetch records for the whole map in a GitHub job; measure speed on a real phone before covering more streets.
Before the game is sold: a rights review of the map (ODbL), Mapillary-derived data, business names and logos.
