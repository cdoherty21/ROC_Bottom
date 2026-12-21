# Rochester exterior finishes

These changes apply to the browser game. They leave source snapshots intact and do not rebuild exported meshes.

The reference set contains 9,995 mapped parts, including 26 with building:colour, 57 with building:material and 41 with roof:colour. Tags can overlap. Mapped colors take priority over aerial roof estimates. Use I in the game to inspect the evidence. Untagged walls still use artist choices or procedural materials. Lighting and texture shading affect the displayed color.

## Roof estimates

The 7,015 entries in rochester_roof_finishes.json select original game swatches. Each key uses the world_survey geometry signature. Changed footprints need a new match. Footprints © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Aerial reference from [NYS ITS Geospatial Services, Latest](https://orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer), a multi-year composite. Keep imagery in the local cache.

To regenerate locally run `python world_palette.py mapped-building-inputs.jsonl tiles candidate.json`. Supply one building feature per line in ROC local metres and north-up 2048 × 2048 JPEG tiles at 2 m per pixel. Name each tile sample-{i}-{j}.jpg where i and j are the southwest 256 m chunk indices, each congruent to 8 modulo 16. Add the local origin from world_store.projection() to (256i, 256j) for the southwest UTM 18N coordinates.

The sampler excludes 1.6 m around edges, rejects small or mixed samples and filters likely trees and shadows. It maps the median to one of 16 swatches. Roof displacement, HVAC equipment, lighting, tree cover and image age can bias results. No wall colors are inferred from overhead pixels.

## Powers Building

[Historical view](https://commons.wikimedia.org/wiki/File:Powers_Building_-_Rochester%2C_New_York.jpg) and [contemporary reference](https://rbj.net/2026/01/21/iter-opus-headquarters-rochester-powers-building/) informed the original window, trim and tower design. The tower position uses an aerial estimate. Storey spacing is fitted to the model height. Materials, dimensions, hidden elevations and tenant details remain approximations. Compare powers-main and powers-main-overview in qa/views.json under the same daylight settings.
