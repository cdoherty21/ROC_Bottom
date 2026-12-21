# Measured street imperfections (December 21, 2026)

Owner direction: real streets are imperfect, but the imperfections must be **found in real life**, not
generated as random noise. This page records what evidence exists, what the game now uses, and what is
still missing.

## What is in the game: measured street relief (`world_relief.py`, `relief3d.js`)

| Item | Source | How it is used |
| --- | --- | --- |
| Dips, settled patches, gutters, road crowns, ruts | Monroe County LiDAR, spring 2017 (Xeos Imaging; County GIS `LiDAR/Elevation` ImageServer, 1 ft bare-earth model) | Street shading is tilted by the measured relief (normal perturbation). Wet reflections wobble with it. |
| Where rain stands | Same survey: priority-flood depth of the smoothed paved surface | Puddles appear only where the survey holds water. The old noise puddles are gone. Chunks without a measurement stay evenly damp. |

Pipeline (job kind `relief`; the game offers **Measure now** once LiDAR detail exists; Studio `POST /api/snapshot/relief`):

1. **Fetch.** For each downtown chunk (`world_detail.AREAS['downtown']`, 90 chunks), fetch the County model.
   - It comes already reprojected to the game's UTM 18N grid (`imageSR=32618`) at 0.25 m, with 16 m padding.
   - Download is about 4 MB a chunk, LZ77 TIFF. Only the derived maps are kept (4.3 MB for all 90 chunks), under `ROOT/detail/relief/`.
2. **Smooth.** Apply a 0.6 m gaussian, which brings the survey's ~1 cm point noise down to a few mm. Average onto a 0.5 m grid.
3. **Relief.** Relief is the surface minus its 4.5 m median, which removes slopes and kerb steps.
   - Cells within 1.5 m of a kerb face (slope > 12 % on a 0.25 m smoothing) are left flat, because the game draws its own kerbs.
   - Values are clamped to ±60 mm. Only cells on a `world_streets` surface get values.
4. **Ponding.** Run a priority-flood fill of the paved surface.
   - Each connected hollow keeps at most 12 m² of water at its lowest cells. Large sags are graded to a drain inlet; there is no inlet data, so only their bottom stays wet.
   - Depth is clipped at 40 mm.
5. **Browser.** The browser keeps up to 25 nearest chunks in one RG8 atlas, with a 64×64 chunk → slot table.
   - `wet_reflect.addPuddles` reads it for road, sidewalk, plaza and aerial-ground materials.
   - It is not used on Low.
   - Puddles follow how wet the street is, not the mirror pass. The game switches that pass off when the frame rate drops; the puddles then stay dark and glossy, lit by the sky light, without the mirrored image.

Checked on chunk `256:-3:2` (Liberty Pole block):
- The County model aligns with the game's USGS terrain to within 0.5 m horizontally and 0.5 cm vertically.
- Kerbs in the hillshade lie on the OSM-derived kerb lines to about a metre.
- Ponding falls on gutter low points and parking-lot low spots. Over all of downtown (90 chunks, 2.0 km² paved) 1.4 % of paved area holds water.

The relief shows road crowns as ridges and gutters as troughs.

Tests:
- `tests/test_relief.py` uses synthetic streets: a dip that holds water, a dip on a slope that drains, kerbs and slopes that are not relief, a kept crown, survey noise that makes no puddles, a graded sag that only wets its bottom, the encoding, and the job. Real-service check: `ROC_TEST_NETWORK=1`.
- `tests/test_relief.mjs` covers the atlas slots, chunk table, decoding and lookup.

### Limits (say these, do not hide them)

- **Resolution.** ~1 cm vertical noise and ~40 cm point spacing. Cracks, single heaved sidewalk slabs, trip edges and potholes smaller than about a metre are **not** resolved. The smoothing also makes measured dips shallower than they are.
- **Date.** The survey is spring 2017. Anything repaved or rebuilt since then is out of date (e.g. later streetscape projects).
- **Drainage.** There are no storm-inlet positions, so the 12 m² pool rule is a stated assumption, not a measurement.
- **Geometry.** Street geometry is unchanged: walking height and collision do not follow the relief (it is a few cm).

## Evidence found but not used for placement

- **City of Rochester 311 (ArcGIS `311_Case_Data`, calendar 2021).** Downtown has 77 pothole-repair and 15 sidewalk-repair requests, but they are recorded as one point per street, not per defect: the 92 points fall on only 26 distinct spots. They are useful as per-street labels only (e.g. East Ave, State St, North St and West Main had the most), never as defect positions.
- **NYS orthoimagery (~25 cm, cached per chunk).** Asphalt patches and utility cuts are visible. Cracks are not, and parked cars and building shadows make it unsafe as a pavement texture without more work.

## Still missing: cracks, potholes, crumbling facades

These need street-level photographs:
- Mapillary with the owner's saved token, on the owner's machine;
- the owner's walkthrough video;
- the owner's reference photos.

The next step is to detect cracks, patches and spalled masonry in those pixels and record each detection with its image ID, date and position. That runs on the owner's machine, where the token and photos live. Until then, no crack, pothole or crumbling decal is placed: an invented one would break the owner's rule.
