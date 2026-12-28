# One building, two files

`gamepack.py` picks up every `<key>.py` here, so several buildings can be written at the same time without touching a shared file. `<key>` is one lower-case word.

**`<key>.py`**

- `SITE = dict(id='osm-way-…', name='…', origin=P[0], deg=…, base=…, build=<function>, seed=<year>, solids=[(top, outline), …])`. Optional: `also=[other OSM ids]`, `clear=[outlines you can walk under]`, `light='2'`.
- Optional new colours: `TINT = {'<key>_name': 'rrggbb'}`; new stone or brick: `PAINT = {'<key>_name': (picture, [r, g, b], roughness, weathering)}` together with a `TINT` for the light. Use an existing one from `scene.MATS` when it fits.
- Optional `PAVE = metres` of paved forecourt, only when photos show paving.

**`<key>.json`**

- `place`: what is in the building, same fields as `places.json` (use, address, built, about, tenants, checked, evidence, sources, signs).
- `photos`: list of `{url, credit, shows}`. Links only, never the picture.
- `views`: cameras for `node tools/cloud.mjs shot`, same fields as `qa/views.json`, named `<key>-something`.
- `evidence`: one line for the table: which photos and measurements, and what is estimated.

Look at the shape in a second with `python3 tools/photoreal/peek.py <key> out.jpg <view>`. Bake and photograph it in the real game with `tools/photoreal/look.sh <key> <view> …` (one at a time on a machine, it waits its turn).
