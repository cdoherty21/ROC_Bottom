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

## Cracks from Mapillary street photos (`world_defects.py`, `defects3d.js`; December 22, 2026)

Job kind `defects`. The game offers **Find cracks now** once the relief is measured; Studio uses `POST /api/snapshot/defects`. It needs the Mapillary token saved in Studio. Every line drawn was found in real photos; nothing is generated.

1. **Photos.**
   - Fetch every posed Mapillary photo in the chunk (Graph API `images?bbox`, computed pose and camera).
   - Only perspective, fisheye and 360° photos with calibration, upright, from 2015 on, are used.
   - Photos are grouped by capture (sequence). 360° captures go first, then the newest, up to 300 photos a chunk.
   - Each photo is downloaded once at full size, used, and deleted (`ROC_KEEP_PHOTOS=1` keeps them for review).
   - Mapillary's own segmentation of the photo (`/detections`) says where road and sidewalk are. Cars, people and everything else are left out. Paint, kerbs, manhole covers, grates, valves and rails are left out with 16 cm around them: their edges are not cracks.
   - **The capture car.** The segmentation often calls a shiny roof "road" because it mirrors the street. It did on most photos of the 2025 Liberty Pole capture, and lines were then found on the roof and rails. The camera is rigidly mounted, so the car sits in the same pixels in every photo: its fine detail hardly changes from photo to photo, while the street's does. `vehicle_mask` follows each image column up from the bottom while that holds (or while it crosses a fixed edge such as a rail), and that region is left out of every photo of the capture, together with wherever the segmentation marked the car in at least 15 % of photos. Hand-held and walking captures have no such region.
2. **Ground patches.** Each photo is laid onto the County ground model (`world_relief.ground`, the 2017 LiDAR at 0.5 m) at 2 cm, only where it resolves 3 cm or better.
3. **One capture.**
   - Neighbouring photos are registered to each other on the asphalt's own texture, which removes their relative GPS error.
   - The camera height is measured from the scale of those shifts.
   - Thin dark valleys (Hessian, brighter on both sides, averaged along the line) count only where at least two photos at least 2 m apart see them, and where most photos that saw the spot agree. Parallax removes anything above the ground: car seams, poles, kerb tops.
   - The cells are thinned and traced into polylines. Pieces are joined across small gaps. Dense regular grids (pavers, bricks) are dropped.
4. **Full-resolution colour check** (`colour_check`). Each line is looked at again in up to three full-size colour photos 3–8 m away, only where the segmentation sees ground. Across the line the darkest offset within ±6 cm is found (a line may sit a few cm off in one photo) and compared with the pavement 12 cm either side.
   - **Faint.** A line that no photo shows at least 7 % darker than its sides is not confirmed at full resolution and is dropped. On the Liberty Pole block this removed about 40 % of candidates; the ones checked by eye showed nothing in the photo.
   - **Shadow.** A shadow is lit only by the blue sky, so it is darker *and bluer* than the pavement beside it; a crack is darker and neutral or browner. A blue-to-red ratio against the sides above 1.04 means shadow. Measured on the block: a signal-arm shadow scored 1.29, a signal-head shadow on concrete 1.05, concrete cracks 0.93, joints and seams about 1.0.
5. **Several captures.**
   - Captures are registered to each other on paint, covers and patch edges (16 cm mosaic, masked FFT correlation, ±3 m; a peak at the edge of the search is rejected).
   - The newest capture wins. An older line is dropped where newer photos saw the spot without it (repaved or sealed since).
   - A line seen again by a capture at least 2 hours later counts as confirmed twice (`s: 2`).
   - A long straight line (over 2 m, not a sidewalk joint) from a single capture is dropped, because a wire's or pole's shadow looks like that.
   - A line within 20° of its capture's travel direction is also dropped from a single capture. It slides along itself from photo to photo, so parallax cannot tell the street from the capture car's roof rails or reflections. A second capture can rescue it: another drive, or the same spot seen from a cross street. Real lengthwise cracks seen by only one drive are therefore missing, not wrong.
6. **Output.**
   - `ROOT/detail/defects/<chunk>.json.gz`: lines in cm from the chunk's SW corner, with kind (`crack`, `seal`, `joint`), measured width, support, capture date and source photo IDs.
   - `defects.json`: per-chunk counts, observed m², method, limits, and the contributors (CC BY-SA 4.0).
   - Served by `/api/detail/defects`. Credits appear in the game's credits line.
7. **Browser.** `defects3d.js` (pure part `defects_core.mjs`) lays each line as a thin ribbon on the walk surface. Ribbons are darker and glossier when wet. Not on Low.

Checked on chunk `256:-3:2` (Liberty Pole block, 282 photos from 7 captures):
- Review method: lines projected back into their source photos, using each photo's solved offset and only views where the line is on visible ground (`ROC_KEEP_PHOTOS=1`, `ROC_KEEP_CAPTURES=1`).
- Early runs also found a signal-arm shadow, tree-branch shadows, and features on the capture car's roof. The colour check and the capture-car mask exist because of them.
- Dashcam captures with photos 5–9 m apart confirm nothing.
- The three 360° captures here overlap each other on only about 45 m², so most lines are single-capture.

Tests:
- `tests/test_defects.py` uses synthetic photos rendered from a known asphalt texture with a known crack and a lane line:
  - camera models;
  - registration recovers GPS errors;
  - camera height is measured;
  - the crack is found where it is, and nothing else is found (car seams, lane edges);
  - one photo is not enough;
  - two captures register onto each other;
  - shadows are rejected by colour;
  - merge rules and vectorising;
  - the job writes its files.
- `tests/test_defects.mjs` covers the ribbon geometry.

### Limits

- **Position.** A capture as a whole keeps its GPS error, 1–3 m absolute, unless another capture registers it. Cracks are in the right shape and the right part of the street, not at survey accuracy.
- **Width.** The photos resolve about 3 cm on the ground, so a measured width is the dark band they show. Ribbons are drawn no wider than 2.2 cm for cracks and 1.2 cm for joints.
- **Coverage.** Only streets photographed up close at walking pace or by a 360° camera. Hairline cracks under about 1 cm, and anything under parked cars, are missing rather than invented.
- **Kinds.** Crack, sealed crack and slab joint are estimated from shape and darkness. Potholes and spalled areas are not detected yet.
- **Speed.** About 2 s a photo on a laptop CPU, so roughly 10 minutes a chunk. Downtown (90 chunks) is an overnight job, and the whole city is many nights. The job resumes chunk by chunk.

## Still missing: potholes, crumbling facades

Potholes, heaved slabs and spalled kerbs need area detection (not lines) in the same photos. Crumbling masonry needs
facade photos (Mapillary, the owner's video or photos). Until those are found in real pixels, none is placed: an invented one would
break the owner's rule.

## Road surface: colour, wear and grain (December 23, 2026)

The streets used to repeat: the downloaded asphalt scan had cracks photographed into it and was tiled every 4 m, so the
same dark crack crossed the road every 4 m. That scan is no longer used on roads or on the aerial ground.

What a road is made of now:

| Layer | Source | Size |
|---|---|---|
| Stone grain | `vendor/asphalt-grain.jpg`, `asphalt-normal.jpg`: Poly Haven `asphalt_pit_lane` (CC0) with every stain and crack filtered out by `tools/make_asphalt_grain.py`; two shifted samples are blended so the 2 m tile does not show | generic |
| Tone and warmth: old and new overlays, patches, stains | measured per street from the cached NYS aerial photo by `world_pavement.py` | tone 25 cm, warmth 1 m |
| Paint left on markings | the same photo, compared with the markings the game draws | 1 m |
| Cracks | only those found in Mapillary photos (`world_defects.py`) | 2 cm |

- `world_pavement.measure` leaves out cars, paint, green lanes, building shadow and anything within 0.75 m of a kerb, and fills
  those cells from the road around them.
- `paint_left` averages over 3 m (crosswalks) or 6 m (thin lines). A centre line the game draws through a junction where the
  photo has none comes out as 0 and is not drawn. Thin lines in building shadow are not readable; they and all other unmeasured
  paint get 70 %, an **estimate**.
- Maps are made on first use (about 3 s per 256 m chunk), kept in `ROOT/detail/pavement/`, served by `/api/detail/pavement`.
  They come from the NYS photo, so they stay local like it.
- `pavement3d.js` (pure part `pavement_core.mjs`) keeps them in two small atlases and adds them to the road, paint and lane
  materials. Without a map a road has the typical tone.

Limits: one photo on one sunny day, registered to about 1 m; repaving since then is not included; the shapes of the paint
flakes are generated (only the amount is measured); green lane wear is not measured; wet darkening is a typical value.
Views: `road-asphalt-close`, `road-tone-top`, `street-cracks-main`. Tests: `tests/test_pavement.py`, `node tests/test_pavement.mjs`.

### Public browser pavement (December 28 update)

GitHub Pages deliberately omits the local-only NYS orthophotos and Mapillary crack
data. The public build now uses a **separate, public-domain USGS NAIP** measurement
([imagery service](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/),
[public-domain source terms](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip)).
The generator samples the actual imagery in the game CRS over a 2 km × 2 km
downtown pilot using existing mapped road interiors, excludes edges, modeled
markings, vegetation, dark/color-biased shadows and bright outliers, and retains
robust median estimates at 4 m resolution. Source imagery is not redistributed.
The small derived `cloud/naip-pavement.json` stores source coordinates, date,
review extent and observations. It is loaded once from the same deployed game,
then interpolated into the existing pavement atlas; no new GPU textures,
draw calls or external runtime network requests. Unknown cells remain neutral.
Paint coverage is still the documented 70% fallback, not measured from NAIP;
Low uses the same photo-derived CC0 aggregate grain to break its uniform paint
opacity. NAIP is too coarse to locate individual cracks, potholes, small utility
cuts or drainage depressions, and is not proof of current pavement condition.
Do not invent these details. Local measured NYS maps remain unchanged.

Regenerate with `python tools/measure_naip_pavement.py .cloud/map cloud/naip-pavement.json`
after obtaining the game map (`node tools/cloud.mjs map`); requirements numpy, Pillow,
pyproj. The script fails on missing imagery or insufficient observations.

The USGS Identify reference tile near downtown was acquired October 5, 2019 at 0.6 m; individual other tiles are undated. This is historical relative evidence, not verified 2026 pavement condition.

### Parking paint (December 28)

The existing road generator produced a real mapped parking-lot outline, but no
bay markings. The renderer therefore showed empty undifferentiated asphalt,
even in lots with OSM-marked parking aisles and individual parking-space polygons.
The new `parking_layout.mjs` uses two evidence levels:

- Mapped rectangular parking-space polygons: paint their long side edges.
- Where actual `service=parking_aisle` ways are mapped but individual bays are
  not, estimate standard 2.6 × 5.3 m perpendicular bays adjacent to those ways.
  Keep a minimum 6 m manoeuvring corridor plus clearance, leave aisle ends clear,
  and reject any bay that crosses a mapped lot boundary, hole, sidewalk, road,
  building footprint or known parking space. Do not invent a grid in a lot
  without mapped aisles, or add lines to unpaved, street-side, underground,
  multi-storey or rooftop parking.

At browser publication `tools/parking_pack.mjs` packs the strokes into the
assembled copy of the existing chunk street geometry as small `white` surfaces
at 2.5 cm above the parking pavement, with a `parkingPaint` provenance field.
No source map-data changes, runtime layout computation, extra per-stall draw calls,
new props or collisions. Local Studio uses the same planner on demand. Geometry
joins the existing texture/paint material and follows terrain. Paint placement
adjacent to mapped aisles is an estimated layout, not a survey or photo-matched
individual line. Explicit disability-symbol colors and curb barriers are not
invented. This visual-only change does not alter vehicle access or physics.

## Browser street microdetail (December 28)
This pass preserves geographic geometry, the car system and the photographic
building models. It does not bake a new art style or fake damage into them.

- County spring 2017 elevation (1 ft source) produces **0.5 m relative relief**
  and *modeled* pooling, not present-day puddle observations. Source:
  https://maps.monroecounty.gov/server/rest/services/LiDAR/Elevation/ImageServer .
  Sixteen downtown 256 m cells contain measurements across about 462,085 m² of
  mapped pavement. Only derived signed height deltas and potential pond depth
  are redistributed. Absence of a raster remains neutral. No changes to
  collision height or terrain geometry.
- Browser Low now uses one relief lookup for localized dry shading and wet
  pooled color/roughness, with no secondary reflection pass. Auto retains
  its existing wet reflection system. Atlas chunks load only where measured.
- The existing CC0 asphalt grain now carries the scanned normal information
  in its same texture on Low. Sidewalk/curb micro-grain is cropped inside a
  real Poly Haven concrete_pavement_02 slab (CC0), normalized and made
  seamless, without copying its joints or arbitrary stains. The existing
  flag geometry/shader represents the actual modeled joint layout.
- Mapillary Main Street photo survey uses bounded local pose searches and
  separate-image confirmation, measured camera height, overlap registration,
  segmentation, dark-line/shadow checks and a second full-resolution color
  test from cameras >2 m apart. Only derived lines with supporting image IDs
  and contributor attribution pass the paved-surface gate. Source geometry
  is approximate, especially positions and widths. No raw imagery is
  committed. Historical source photos and contributor links are listed in
  the per-chunk JSON and the published defects manifest; image-derived
  geometry CC BY-SA 4.0, derived metadata ODbL 1.0.
- The current map's revision is the data key. Publication refuses to overlay
  measurements on an unrelated or synthetic map. Files are packed into the
  browser release instead of fetching providers at gameplay time.
- Reproduce the initial survey with tools/surface_survey/survey.py and
  review_lines.py. County relief uses the same measure function as desktop
  world_relief.py. The workflow uses the existing repository secret.

This is a verified limited street-detail pass rather than a claim of
photorealism or citywide crack coverage.

The two bounded GitHub surveys (runs 52424797833 and 52425409313) reviewed
nine focus tiles. 27 line candidates in five tiles passed the physical-pavement
gate, supported by 32 distinct credited image IDs. Four searched tiles had no
eligible lines; none was invented. The source capture dates span 2025–2026.
In actual Browser Low at East Main/Liberty Pole, matching overhead previews
showed the photo-derived lines in the asphalt (zero before). Nine local relief
tiles and all 15 initial lines loaded in that browser test, without uncaught
JavaScript or shader errors. A second rain preview showed measured localized
wear/ponding rather than a uniform wet surface. This is not a laptop FPS claim.

### Retaining the verified street-photo lines across browser map refreshes

The browser publishes only photo-confirmed line geometry, not the raw photographs.
Previously the exact map-commit guard correctly rejected mismatched evidence, but
also hid all previously reviewed cracks after an ordinary map refresh. The web
release now runs `tools/surface_survey/revalidate.py` after road-grade repair:
it checks the real Rochester map identity and coordinate convention, then uses
the existing paved-support gate (at least 95% of each original line). It keeps
the original image attribution and line coordinates unchanged and records both
the original survey revision and the checked map revision. A rejected line
stays absent. The existing strict pack-time revision gate still applies.

In the December 29 map artifact `fd2f36e`, all 27 historical photo-derived
lines across five chunks passed this review again (32 supporting credited
images). This is limited coverage, not a claim that every road is surveyed.
The older County relief raster is **not** automatically relabelled: its
original support mask is not in the public artifact and it needs a new
survey or equivalent independently verified raster support. Road tone and
aggregate still use public-domain NAIP measurements and the CC0 Poly Haven
stone-grain material. Grain contrast and normal response are stronger and
vary modestly with measured tone; this is an approximate material response,
not a map of asphalt age or the location of undocumented defects.
