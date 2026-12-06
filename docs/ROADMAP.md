# ROC Bottom — development roadmap

**It's all downhill from here.**

A geographically faithful open-world action sandbox with original, Rochester-specific satire. The public repository is a prototype, not a finished photorealistic game. Maintain a separate private asset archive. Never commit imagery, real-world brand artwork, credentials, or commercial game assets unless rights and publication are explicitly approved.

## Phase 0 — Laptop pilot
- Local Python/HTML ROC Studio, no dependencies or paid APIs.
- Fixed Park Avenue-area pilot: bounded OpenStreetMap ways, local meter approximation, 2D and tilted extrusion preview, building inspection.
- Local cache, manual import, 15-minute refresh cooldown, 20 MiB response cap, 250 MiB cache budget.
- Verify first launch, import, cache reload, selecting a building, offline restart, navigation.
- Gate: no claim of visual accuracy; mark all unverified details. No county download.

## Phase 1 — Accurate world pipeline
- Implement repeatable tile IDs and a proper projected CRS (UTM zone 18N; validate datum and units), reversible coordinate conversions and Unreal centimeter transforms.
- Import the NYS GIS building footprint dataset and compare overlap with OSM, including relation and multipart polygon support. Keep provenance separate, reconcile duplicate records with geometry confidence; never assume identical rights.
- Use bulk authorized regional OSM extracts for county scale, not repeated queries against public Overpass.
- Integrate authorized elevation and LiDAR data, extract terrain and roof planes, and validate bridges, road elevation and footprint geometry.
- Add staged, resumable local processing, hashes, per-tile manifests, storage budgets, backups, processing logs, incremental invalidation, and manual region selection.
- Gate: measured positional accuracy and documented source dates, reproducible tiles and explicit unresolved discrepancies.

## Phase 2 — Building appearance and texture fidelity
- Active native path: reuse compatible free Unreal assets against saved building footprints and measured heights. Keep photographic reconstruction as an optional later refinement; review the Liberty Pole playtest before expansion. See [asset matching](UNREAL_ASSET_MATCHING.md).
- Audit usable aerial, oblique and street-level imagery coverage and license for the pilot.
- Evaluate NYS orthophotos, original photography and properly authorized Mapillary imagery; do not extract imagery from prohibited sources. Personal use does not override licenses.
- Compare ground photos against footprint and LiDAR geometry; label roof shape, color, facades, windows, materials and dates as verified, estimated or unknown individually.
- Build a small reconstruction benchmark of 10 buildings, then 100. Measure time, memory, storage, visual quality and gaps. Use RealityScan or other permitted tools on GPU workstation.
- Preserve original capture data privately; keep faces, license plates and other identifying details out of game assets.
- Gate: side-by-side image review, not AI-invented textures presented as real.

## Phase 3 — Playable Unreal Engine pilot

Native foundation increment: see [Native Unreal development](NATIVE_UNREAL.md) for
partitioned maps, optional Nanite optimization, native environment integration,
camera/Chaos vehicle prototype source and outstanding validation.
- Install Unreal Engine on GPU workstation; C++/Blueprint architecture, World Partition, HLOD, material and mesh budgets, collisions, navigable streets, terrain and roads.
- Import validated geometry and materials from versioned tile exports (choose formats after testing).
- Third-person movement, driving, GPS, basic traffic, day/night, save/load and controller support.
- Profile frame times, VRAM, RAM and storage on one RTX 3090; establish scalable quality settings. Avoid requiring a second GPU.
- Gate: playable neighborhood, acceptable performance and clean offline package.

## Phase 4 — ROC Bottom identity
- Original satirical radio, billboards, fictional advertising, local news, NPC dialogue, absurd missions, local weather, potholes, plate jokes, and original characters.
- Use configurable data-driven content and replaceable brand packs; separate private development assets from cleared commercial assets. No copied GTA missions, logos, music or dialogue.
- Maintain creative bible and playable mission tests.

## Phase 5 — City, county, release
- Expand in verified tiles; maintain performance, coverage, evidence and disk budgets.
- Add pedestrians, mission systems, fictional police AI, economy and seasonal weather. Multiplayer only after single-player stability.
- Create a commercial rights audit, credits, privacy review and original brand clearance.
- Package locally; Steam distribution only after approval. No paid services by default.

## Current hardware
HP Spectre, 16 GB RAM, integrated graphics. Keep pilot lightweight and processing bounded. Future NVIDIA GPU workstation handles LiDAR, reconstruction, UE5 and packaging. Keep raw datasets on local storage with backups, never GitHub. No automatic spending.

## Source references
- OSM attribution: https://www.openstreetmap.org/copyright
- Overpass documentation and public instance policies: https://wiki.openstreetmap.org/wiki/Overpass_API
- NYS building footprints: https://data.gis.ny.gov/maps/a6bbc64e38f04c1c9dfa3c2399f536c4/explore
- NYS GIS data: https://data.gis.ny.gov/
- Monroe County GIS: https://www.monroecounty.gov/gis-files

The later sources above are research candidates, not yet integrated or cleared for commercial redistribution.

