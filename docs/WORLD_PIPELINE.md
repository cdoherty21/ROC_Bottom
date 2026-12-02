# Permanent world pipeline

## Architecture

- Geofabrik dated New York PBF; OSM copyright and ODbL provenance; provider checksum and local SHA-256. Downloads are resumed only if server honors the requested byte range. Interrupted or unsuccessful builds preserve the previous active snapshot.
- Monroe County administrative polygon assembled from OSM multipolygon relations. UTM 18N (WGS84), with fixed local origin at longitude -77.596, latitude 43.153. World coordinates in meters; conversion to Unreal centimeters uses a factor of 100. Chunk IDs are `size:x:y`, using floor division, including negative coordinates.
- Canonical features compressed once in SQLite, with stable OSM identifiers and indexed chunk membership. The original feature is referenced by every intersecting cell plus a 12-meter overlap for road widths and collision. Clients deduplicate by ID. Polygon geometries store rings and multipart pieces. The existing game renderer still uses exterior rings and placeholder appearance.
- A snapshot is activated only after completion and database integrity validation. Old versions remain addressable. Per-chunk hashes identify changes and removed cells. Current reconstruction rebuilds the lightweight database from the extract, rather than selectively reprocessing the PBF; the hashes provide the foundation for incremental asset generation. Generated assets and custom content should live separately, keyed by stable source IDs.
- Studio starts the acquisition on a worker thread and polls progress. Pause/cancel are cooperative at download/reconstruction checkpoints, so boundary parsing or a pending network read can delay control. Restarting a failed source-specific processing run reopens its committed SQLite checkpoint and skips identical feature hashes after rescanning the extract. Downloads are resumable. Never remove snapshots used by active sessions.
- Gameplay requests only local localhost chunk endpoints. It prioritizes nearby and forward chunks, caps parallel fetches and approximates memory usage. Unloaded cells are impassable until loaded. Empty cells are valid if within the county boundary. A missing or corrupt chunk remains unavailable. GPU budgets and multiple mesh LODs have yet to be implemented in this 2D prototype.
- Optional chunk staging export: `py -3 export_world.py --chunk 256:0:0`. Geometry is assigned one canonical owner (first vertex) and other intersected cells record dependencies. This supplies a future World Partition import contract, with placeholder OBJ and road CSV. Unreal import and dependency handling have not been validated.

## Source coverage and rights

| Source | Current handling |
|---|---|
| Geofabrik OSM New York | Bulk acquisition and extraction, ODbL attribution |
| NYS GIS building footprints | Existing bounded reference layer and county ZIP acquisition using NYS overview metadata; separate provenance, no automatic licensing assumption |
| Monroe County GIS | Candidate for boundary/road/parcel comparisons. County footprint service is documented at https://maps.monroecounty.gov/server/rest/services/BaseLayers/Base_Layers/MapServer/5; rights and bulk endpoints need verification |
| NYS orthophotos and LiDAR, USGS 3DEP | Candidate for terrain and roof evidence; NYS documents a bulk FTP archive at https://gis.ny.gov/lidar. Validate dataset terms and dates |
| Authorized street imagery and original photos | Candidate only; no imagery acquisition implemented |

The pipeline retains reported heights and tags, separates estimated height from mapped footprint, and explicitly marks facade, roof, terrain and textures unknown. Source data may be stale or inconsistent. Building parts, address reconciliation, bridge elevation, exact relation-member deduplication, verified height/facade/material research and licensing review are future work.

## Next milestones

1. Complete and benchmark the full public NY extract on the user's Windows laptop. Verify actual county geometry, disk and memory use, and offline driving over several boundaries.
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
