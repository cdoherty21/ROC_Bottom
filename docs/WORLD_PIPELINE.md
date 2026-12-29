# Permanent world pipeline

## Architecture

- OpenStreetMap extracts (ODbL) from an ordered mirror list in `world_acquire.SOURCES`: Geofabrik New York (dated file behind `-latest`), OpenStreetMap France New York, and the optional OpenStreetMap France Finger Lakes regional extract ("Quick"). Provider MD5 plus local SHA-256 and size are stored in the snapshot's `source` metadata. Interrupted or unsuccessful builds preserve the previous active snapshot. See *Download reliability and jobs* below.
- Monroe County administrative polygon assembled from OSM multipolygon relations. UTM 18N (WGS84), with fixed local origin at longitude -77.596, latitude 43.153. World coordinates in meters; conversion to Unreal centimeters uses a factor of 100. Chunk IDs are `size:x:y`, using floor division, including negative coordinates.
- Canonical features compressed once in SQLite, with stable OSM identifiers and indexed chunk membership. The original feature is referenced by every intersecting cell plus a 12-meter overlap for road widths and collision. Clients deduplicate by ID. Polygon geometries store rings and multipart pieces. The existing game renderer still uses exterior rings and placeholder appearance.
- A snapshot is activated only after completion and database integrity validation. Old versions remain addressable. Per-chunk hashes identify changes and removed cells. Current reconstruction rebuilds the lightweight database from the extract, rather than selectively reprocessing the PBF; the hashes provide the foundation for incremental asset generation. Generated assets and custom content should live separately, keyed by stable source IDs.
- Studio starts each job as a separate worker process (`world_acquire.py --job county|reference`) and polls `job.json`. Pause/cancel are written to `job-control.json` and honoured within a second during downloads (the connection is closed while paused) and at reconstruction checkpoints (every 500 features; the county-boundary pass on a statewide extract can delay control by a minute or two). A worker that does not honour Cancel within 25 s is terminated, which is safe because all progress is checkpointed. Restarting a source-specific processing run reopens its committed SQLite checkpoint, reuses the cached county boundary (`work/boundary-<sha>.wkb`) and skips committed features after rescanning the extract. Never remove snapshots used by active sessions.
- Gameplay requests only local localhost chunk endpoints. It prioritizes nearby and forward chunks, caps parallel fetches and approximates memory usage. Unloaded cells are impassable until loaded. Empty cells are valid if within the county boundary. A missing or corrupt chunk remains unavailable. GPU budgets and multiple mesh LODs have yet to be implemented in this 2D prototype.
- Optional chunk staging export: `py -3 export_world.py --chunk 256:0:0`. Geometry is assigned one canonical owner (first vertex) and other intersected cells record dependencies. This supplies a future World Partition import contract, with placeholder OBJ and road CSV. Unreal import and dependency handling have not been validated.

## Download reliability and jobs (v0.5)

Implemented in `downloader.py` (transport), `world_job.py` (persistent jobs) and `world_acquire.py` (sources, reconstruction). Standard library only.

- **Partial files.** Data goes to `raw/<name>.part`; `raw/<name>.part.json` records URL, size, ETag/Last-Modified, provider MD5 and the *committed* byte count. A block is committed (flush + fsync + atomic sidecar write) every 4 MiB or 2 s. On restart the `.part` file is truncated to the committed count, so bytes written just before a crash or power cut are never trusted. A v0.4 `.part` without a sidecar is adopted (the final MD5 still verifies it).
- **Requests.** One connection at a time per provider. Each request asks for a bounded range (8 MiB initially; doubles after clean blocks up to 32 MiB, halves after failures down to 1 MiB), sends `If-Range`, validates `Content-Range` and the total size, and reads with `read1()` so progress and pause react to every packet. A 200 response to a range request is accepted only from byte 0 with the same validator; otherwise the source is treated as changed and the partial is discarded and the source re-resolved.
- **Timeouts and retries.** No overall time limit. Socket idle timeout starts at 45 s and grows 1.5× after timeouts up to 180 s; a stall detector aborts a connection delivering under 64 KiB in 90 s. Retryable failures (timeouts, resets, DNS failure, TLS errors, HTTP 5xx, 429/503) back off exponentially with jitter (2 s doubling, capped at 5 min) and honour `Retry-After` (minimum 60 s for 429/503). The failure counter resets whenever bytes arrive. After 4 consecutive failures the method switches python → curl → BITS (Windows) → python. 401/403/404/410, disk full and a repeated checksum mismatch are not retried on that source.
- **Mirrors.** Contacting a mirror (HEAD + `.md5` + `state.txt` data timestamp) gives up after 90 s; a mirror whose data is not newer than the saved world never replaces it (no downgrades when the preferred mirror is down); a download with no progress for 15 min moves to the next mirror; partials of every mirror are kept for later resumption. When every mirror fails with retryable errors, the worker waits (back-off up to 10 min, shown as "Waiting to retry" with a countdown) and starts another round, for up to 7 days, until the user cancels.
- **Integrity.** Final size + provider MD5 (and SHA-256 for provenance) in one pass. A mismatch discards the partial and re-downloads once; a second mismatch fails the source with an actionable message. `_current()` compares the provider MD5/SHA-256 with the active snapshot *before* downloading, so an unchanged source reuses the saved world with no transfer.
- **Fallback methods.** `curl` (bundled as `curl.exe` on Windows 10 1803+) resumes the same `.part` with `--continue-at`, `--speed-limit/--speed-time`; the Python side polls the file size for progress and kills curl on pause/cancel. BITS (`Start-BitsTransfer -Asynchronous`, named `ROCBottom-<hash>`) downloads to `<name>.bits`, survives reboots on its own, and is verified by the same MD5 path. BITS and the RunOnce entry are covered by `tests/test_windows.py`, which runs only on the `windows-latest` CI job.
- **Jobs.** `job.json` is written only by the worker (phase, step, bytes, percent, speed, ETA, retries, method, error + hint, next retry time). The worker owns the build lock for its lifetime, so `store.lock_held()` is the liveness test (no PID checks, which are unsafe on Windows). Studio shows a dead unfinished job as *Interrupted* and restarts it at startup (`resume_interrupted`) unless the user paused or cancelled it. On Windows the worker registers `HKCU\Software\Microsoft\Windows\CurrentVersion\RunOnce\ROCBottomWorldResume` (pythonw, hidden) while unfinished and removes it on completion, failure or cancel; `ROC_NO_LOGON_RESUME=1` disables this. Worker output and tracebacks go to `logs/world-job.log` (2 MiB rotation).
- **Configuration.** `ROC_WORLD_ROOT`, `ROC_DISK_GIB`, `ROC_WORLD_SOURCE` (preferred mirror id), `ROC_WORLD_SOURCE_URL` (custom mirror serving FILE and FILE.md5; used by tests), `ROC_NO_LOGON_RESUME`.

## Validation — December 2, 2026 (Linux cloud container; Windows not available)

Real data, real providers. `download.geofabrik.de` reset every connection from this container (other hosts worked), which exercised the mirror fallback: the job showed the error and countdown, skipped Geofabrik after ~90 s and continued with OpenStreetMap France.

| Check | Result |
|---|---|
| Quick build, Finger Lakes extract (36,685,100 B, MD5 `6e3f567f…`) | 174,035 features, 55,171 chunks; 76 s end to end; peak RSS 272 MiB |
| Accurate build, OSM France statewide extract (540,562,475 B, MD5 `3b12b0ab…`, data 2026-12-01T01:49Z) | 174,048 features, 55,180 chunks; boundary 3,579.46 km² |
| Statewide reconstruction from local file (`--pbf`) | 403 s; peak RSS 2.6 GiB (includes memory-mapped osmium index pages); peak temporary disk 1.9 GiB; final snapshot 108 MiB |
| Statewide vs regional | Identical county boundary; all 174,035 shared features byte-identical; regional missing 12 parts of relation 6518914 (Genesee Valley Greenway) and way 969552289 (flowline) |
| Codex v0.4 reference (Geofabrik 2026-11-30) | 174,049 features, 55,216 chunks |
| SIGKILL during statewide download at 158 MB | `.part` had 7,894 uncommitted bytes, truncated; resumed at exactly the committed byte 159,383,552; MD5 verified |
| Pause during real download | 0 bytes transferred in 4 s paused; resume continued |
| SIGKILL during reconstruction at 147,500 features | 145,000 committed; resumed in 43 s; all 55,171 chunk hashes identical to an uninterrupted build |
| Rebuild with unchanged source | Saved world reused, no download (job result `reused: true`) |
| Headless Chromium: Studio + play, all non-local requests blocked | Snapshot loads, 25 chunks / 19 MB streamed, 60 fps (headless, software rendering), 0 external requests, 0 page errors |
| Streaming soak: 25 jumps across ~6 km | 0 chunk errors, ≤ 9 cached chunks / 6.8 MB, JS heap flat 10–11 MB |
| Studio restart with the internet disabled | Same snapshot reused and playable offline |
| UI during throttled download | "3.2 MiB / 35.0 MiB · 9.3% · 1.4 MiB/s · ETA 23s · via python"; Pause/Resume/Cancel enabled per state |

### Windows validation (GitHub Actions `windows-latest`, Windows Server, Python 3.12)

- `tests.yml` runs the full suite on Windows on every push. It found and fixed: osmium keeping its node-index file open so temporary-folder cleanup failed *after* activation (a finished build was reported as failed); PowerShell `-Command` not passing `$args` to the BITS helper; unclosed SQLite handles in tests. Windows-only tests now pass for the RunOnce logon entry, cross-handle build locking, atomic replace while a reader holds the file, and a real BITS transfer against a local server.
- `real-data.yml` with `geofabrik-new-york` (2026-12-02 data): 174,061 features / 55,208 chunks on both runners; Windows passed every step in 1,460 s. On Linux the second build found Geofabrik unavailable (most likely throttling a repeat request minutes after a 500 MB download), fell back to the one-day-older OSM France file and *replaced the newer world*. Fixed: a fallback mirror only rebuilds when its OSM data timestamp is newer than the saved world (except upgrading a Quick world to statewide); Geofabrik dates now come from its `state.txt`.
- `real-data.yml` (manual dispatch, Finger Lakes) ran `tools/validate_real_world.py` on Windows: real 35 MB download, worker killed during reconstruction, automatic resume, 174,035 features / 55,171 chunks (identical to Linux), second build reused the saved world, downtown chunks served by the Studio API. 279 s on the 2-core runner (59 s on the Linux runner).

Not yet validated: the user's own laptop (home network, Windows Defender, a signed-in desktop session), RunOnce after an actual reboot, and GPU profiling on the RTX 3090 workstation.

## Single source (v0.8 follow-up)

`world_acquire.SOURCES` now contains only the OSM France Finger Lakes extract (the whole planning area is inside the region); the statewide Geofabrik and OSM France mirrors were removed at the user's request. Retired source ids in saved jobs or Windows logon-resume entries map to it. Validation from December 1 still applies: compared with a statewide build, the regional file had identical shared features but lacked 12 parts of the Genesee Valley Greenway relation and one flowline that cross the region's edge. With one mirror, an outage means the job waits and retries (the saved world stays playable); `--pbf` or `ROC_WORLD_SOURCE_URL` can supply another extract.

## World area: Rochester planning area (v0.7)

Why the old overview "glitched" over the lake: the OSM Monroe County relation follows the legal boundary to the international border in Lake Ontario, so ~45% of the 55,171 chunks were open water, and Studio drew every 256 m chunk as its own rectangle, which aliases into a moiré pattern at county zoom.

`world_regions.py` downloads Census 2024 cartographic boundary files (county subdivisions and places, 1:500k, shoreline-clipped; ~1.3 MB) and TIGER 2024 area-water for counties 055/117/069/051. It keeps the 39 planning-area towns and the incorporated cities and villages at least 25% inside them (22, no CDPs), writes simplified layers to `regions.json` (~130 KiB) and the exact union to `area.wkb`. The world build clips to that union (3,406.9 km² of land) and validates that every town has roads. Real build (OSM France Finger Lakes extract, 2026-12-01): 273,940 features, 52,678 chunks, 113 s, peak RSS 268 MiB; rebuilding an old Monroe-only world reused the cached extract (101 s).

## Blender / QGIS / UE5 export (v0.8)

`devtools.py` detects Blender (`blender --version`) and QGIS (`qgis_process --version`, plus a PyQGIS interpreter: `python-qgis[-ltr].bat` on Windows, a system `python3.x` that imports `qgis.core` on Linux). `world_export.py` (job kind `export`, area = `downtown` or a planning-area centre ≤ 400 chunks):

1. **ROC Engine:** GeoPackage via pyogrio; DEM as ESRI ASCII grid (2 m, absolute metres); UE5 heightmap PNG (16-bit, sizes 127…8129; Z scale = span_cm × 128 / 65535; location maps 0 to the lowest ground); aerial tiles + `.jgw`; procedural facade PNGs; `blender/input.json` with roofs clipped to each chunk (shapely) and each wall assigned to the chunk containing its midpoint.
2. **QGIS (`qgis_process`, headless):** `gdal:translate` DEM → GeoTIFF, `gdal:hillshade`, `gdal:buildvirtualraster` + `gdal:translate` photo mosaic, then `tools/qgis_project.py` (PyQGIS) writes a styled `.qgz`. Steps are independent; failures become warnings.
3. **Blender (`--background --factory-startup`):** `tools/blender_build.py` builds per-chunk terrain, buildings (5 facade materials + photo roof) and trees, saves the `.blend`, exports each chunk to FBX (`apply_scale_options=FBX_SCALE_UNITS`) with the chunk empty at the origin; GLB with `ROC_EXPORT_GLB=1`.
4. **Unreal:** `tools/roc_import_ue5.py` imports with `FbxImportUI` (`build_nanite`), sets complex-as-simple collision, spawns actors at X = east×100, Y = −north×100. **Not yet run inside Unreal.**

Validated December 2, 2026 with Blender 4.5.9 LTS and QGIS 3.34.4 (Linux): downtown export as a Studio job — 90 chunks, 1,950 buildings (1,846 LiDAR), 39,054 trees, 4.4 M triangles, `.blend`, 90 FBX, DEM/hillshade/mosaic GeoTIFFs and `.qgz`, 367 s; renders of the `.blend` (Eevee) and `.qgz` (PyQGIS) inspected. Village of Pittsford (43 chunks, OSM heights, flat) in 5 s.

## Downtown 3D detail (v0.6)

`world_detail.py`, job kind `detail` (same persistent job machinery: pause, resume, cancel and restart recovery). Area `AREAS['downtown']` = lon -77.6230…-77.5950, lat 43.1480…43.1650 → 90 chunks of 256 m.

- **LiDAR**: USGS 3DEP `NY_FEMAR2_Central_3_2018` from the public Entwine Point Tile bucket (`s3-us-west-2.amazonaws.com/usgs-lidar-public`), EPSG:3857. Every octree node intersecting the area down to depth 10 (`ROC_LIDAR_DEPTH`, default; ~1.7 m spacing, 187 LAZ files, 5.8 M points, 46 MB). Each file is a resumable `downloader.download` and is verified by point count against the EPT hierarchy. Classes: 1 unclassified (buildings and vegetation together), 2 ground, 7/18 noise, 9 water, 17 bridge deck, 20 ignored ground; there is no building or vegetation class.
- **Processing** on a 2 m grid in the world's UTM frame. Terrain = mean of ground/water returns, gaps (building interiors) filled by neighbour averaging. Building height = 90th percentile of the unclassified surface minus terrain inside the footprint shrunk by 1 m; base = 10th percentile of terrain under the footprint; fewer than two samples or under 2.5 m → keep the OSM estimate. Trees = tall unclassified returns (4–35 m) outside footprints buffered 2 m where ≥30% of pulses had multiple echoes (foliage; flat roofs missing from OSM return single echoes), thinned to one per 6 m cell.
- **Aerial photos**: NYS ITS `orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer/export`, one 1024 px JPEG per chunk requested in EPSG:32618 so each image is exactly its chunk square (~25 cm/px). 90 requests, paced at 0.25 s.
- **Output** `ROOT/detail/`: `detail.json` (sources, dates, counts, accuracy statements), `chunks/<size_x_y>.json` (terrain as base64 int16 centimetres relative to `elev_ref` 150 m, heights keyed by OSM feature ID `[height, base, 'lidar'|'osm']`, trees `[x, y, height, crown radius]`), `ortho/<size_x_y>.jpg`. Keyed by stable feature IDs, so it survives snapshot rebuilds; re-run to measure new buildings. Served by Studio at `/api/detail/chunk` and `/api/detail/ortho` (IDs validated).
- **Client** `play3d.html` + `play3d.js` (ES module; `vendor/three.module.min.js` is three.js r187 bundled with esbuild). `world.js`'s `ChunkStream` streams chunks. Per chunk: terrain mesh with the photo, walls owned by the chunk containing each edge midpoint (no duplicates across chunks), roofs clipped to the chunk square (Sutherland–Hodgman + earcut) and UV-mapped into that chunk's photo, five procedural facade materials with per-building tint, instanced trees. Sun shadows follow the player. Character collision tests footprint polygons (with holes) at 9 points around a 0.35 m radius; movement uses fixed 1/30 s sub-steps so speed is real-time at low frame rates; the camera pulls in front of walls.

Validated December 2, 2026 (Linux container, real data, headless Chromium with SwiftShader software rendering, so frame rates are not representative of a GPU): detail job 267 s cold, 18 s re-measure from cache; 1,846 / 1,950 buildings measured; 39,054 trees; terrain 117.9–166.4 m. Spot checks against published heights: Xerox Tower 133.7 m (published ~135 m), Chase Tower 118.2 m (~120 m), Legacy Tower 97.2 m (~94 m), Five Star Bank Plaza 89.7 m (~86 m). Browser: spawn on East Main Street, 25 chunks with LiDAR and photos, 446 k triangles and ~180 draw calls on the Laptop profile, 0 external requests, 0 page errors. Deterministic movement test: walk 2.1 m/s, run 6.2 m/s, jump 1.0 m, running 20 s at One East Avenue stops at its wall. Not yet measured: real frame rate on the laptop's integrated GPU or the RTX 3090.

Known limitations: facades are procedural placeholders; the 2018 LiDAR predates newer buildings; aerial photos lean on tall towers and contain baked-in shadows; the ground photo is soft at eye level; flat roofs only (no roof shapes); no interiors, traffic or pedestrians; trees are generic shapes.

## Source coverage and rights

| Source | Current handling |
|---|---|
| Geofabrik OSM New York | Bulk acquisition and extraction, ODbL attribution |
| NYS GIS building footprints | Existing bounded reference layer and county ZIP acquisition using NYS overview metadata; separate provenance, no automatic licensing assumption |
| [DataROC](https://data.cityofrochester.gov/) | Official City of Rochester open-data portal; prioritize applicable verified exterior layers, with individual licensing, provenance and positional checks. See [DataROC reference](DATAROC.md). |
| Monroe County GIS | Candidate for boundary/road/parcel comparisons. County footprint service is documented at https://maps.monroecounty.gov/server/rest/services/BaseLayers/Base_Layers/MapServer/5; rights and bulk endpoints need verification |
| USGS 3DEP LiDAR (NY FEMA R2 Central 3, 2018) | Integrated for downtown heights, terrain and trees; public domain |
| NYS orthoimagery (2022–2025) | Integrated for downtown ground and roof textures as a local reference cache; offered at no cost, redistribution not reviewed, never committed or exported |
| Authorized street imagery and original photos | Candidate only; no imagery acquisition implemented |

The pipeline retains reported heights and tags, separates estimated height from mapped footprint, and explicitly marks facade, roof, terrain and textures unknown. Source data may be stale or inconsistent. Building parts, address reconciliation, bridge elevation, exact relation-member deduplication, verified height/facade/material research and licensing review are future work.

## Next milestones

1. Run the v0.5 downloader on the user's Windows laptop (Geofabrik and OSM France), confirm resume after a real reboot, and record Windows timings. Consider a bbox pre-filter (two-pass node/way selection) so statewide reconstruction does not assemble every building polygon in New York.
2. Add resumable county clipping/checkpoint processing and incremental content-addressed asset generation, including persistent custom overrides. Verify relation/member deduplication on real data.
3. Acquire verified bulk state and county source files, create a source-specific provenance registry and compare their geometry to OSM. Add terrain and elevation samples with source dates.
4. Add true 3D rendering, Unreal World Partition cell export, mesh LOD and VRAM budgets; validate on a workstation.

The current storage estimate is provisional. A full photogrammetric county can require hundreds of gigabytes to multiple terabytes, depending on texture resolution, coverage, raw source retention and mesh complexity.

## Real county validation — December 1, 2026

A real Geofabrik New York extract (`new-york-261130.osm.pbf`, 499,490,522 bytes) was downloaded and matched the provider MD5. The local SHA-256 was `c3998c3c2721623b402ac2784583f410bc0050d73ab811caa0445140282af788`. Source Last-Modified was December 1, 2026 UTC.

The initial run exposed a large cross-county geometry issue (Lake Ontario). Processing was interrupted after 170,000 committed features, membership was recovered and bounded to the county, and the completed build produced 174,049 canonical features and 55,216 chunks, including substantial lake territory. Zero duplicate canonical feature IDs were found. The database was approximately 110.6 MiB; raw extract plus database and metadata used approximately 587 MiB. Peak observed temporary disk usage was approximately 1.5 GiB. Allow extra space for downloads and versions.

| Feature type | Count |
|---|---:|
| Roads | 98,478 |
| Buildings | 46,514 |
| Other infrastructure | 21,169 |
| Water | 4,986 |
| Vegetation | 2,902 |

A local-data benchmark read 49 downtown chunks, averaging 6.08 ms (maximum 67.19 ms) in the test environment. The largest downtown response was 198.9 KiB. A headless JavaScript simulation ran the real gameplay and chunk-streaming code with real snapshot data, crossed Tracy Street from chunk `256:-1:-1` to `256:0:-1`, and made 26 local API requests and zero external requests. It loaded 25 cells, 1,351 road features and 1,069 buildings, with a roughly 15.4 MiB estimated chunk cache. A subsequent real-source update check reused the same snapshot because the extract checksum was unchanged. Canvas rendering was stubbed for this simulation, so these timings are not a measured browser FPS or Windows hardware benchmark. The installed browser binary was unavailable and browser installation failed.

The source's building coverage is incomplete. The official NYS Monroe building footprint archive initially returned HTTP 503, but a later retry downloaded all 27,088,590 bytes, passed ZIP integrity checks and was read locally with GDAL. It contains 311,824 footprint features (NAD83 UTM 18N, EPSG:26918), last updated March 2025 with captures ranging from 2012–2023. SHA-256: `520d6773182b02fdbafafbdd07218a7b6c7f383ca233c48b622441680eb13643`. A local query for chunk `256:0:-1` returned 71 footprint parts with source attribution. Studio's NYS comparison toggle uses the archive's local spatial index. No state footprints are automatically fused into the OSM playable world pending source-specific rights and geometry reconciliation. Do not interpret either dataset count as a verified building census or appearance measurement.

### Liberty Pole interior study

The 3D game requests local generation automatically on first launch. To regenerate manually, run `python world_interiors.py` with the world dependencies. The first run caches a small downtown query from Monroe County GIS Houses and Buildings (layer 5) in `data/interiors/county.geojson`. Keep county data and derived models local pending redistribution review. Move the cache aside to refresh.

Import `data/interiors/study.obj` into Blender with Y forward and Z up, in metres. Each county OBJECTID identifies one open-top suite. See `study.json` for source, raw commercial codes, centres in game metres and skipped IDs. The generator fits a clear rectangle at least 8 m per side inside each usable footprint. The lobby, room divisions, openings and 3.2 m wall height are fictional. All floors sit at z=0. Check terrain and street access against the target snapshot before treating an entrance as reviewed.

The same command writes local `play.json`. Restart Studio after updating the code and reload the 3D browser game after generating layouts. The closest matching building within 35 m gets a teal door with brass trim. Matching requires the suite centre inside a loaded building and a clear approach to an exterior edge within 12 m of a suite side midpoint. The planned lobby side takes priority, followed by the opposite and lateral sides. A clear point does not guarantee a sidewalk route. Sites without a match are skipped. Doors are estimates and can differ from photographed entrances.

On foot, press J at the door. Use WASD and mouse or left/right arrows in first person. J at the lobby or Escape anywhere restores the street view. The outdoor simulation pauses during a visit. Walls, desks and seats block movement. These separate scenes are browser-only and do not modify outdoor collision or Unreal exports. If the initial download fails, streets remain playable. Reload online to retry.
