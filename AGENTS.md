# ROC Bottom agent handoff

Read README.md and docs/ROADMAP.md before changes. Game title ROC Bottom; tagline "It's all downhill from here." Repository ROC_Bottom. ROC Engine = data pipeline; ROC Studio = development UI. Aim at 1:1 Rochester and Monroe County with photorealistic, evidence-based individual building reconstruction, not generic final assets. Use original witty local satire, fictional characters and configurable content. Preserve licensed source provenance and separate verified geometry from estimated visuals. No paid APIs or spending without approval; no bulk public Overpass queries, no restricted imagery extraction. Keep large data and credentials off GitHub. Never publish private assets, personal details or copied game content. Test changes; report what was actually tested, known limitations and next steps. Do not claim missing data is accurate. Keep Windows beginner-friendly startup and offline cache working.

## Current handoff — reliable acquisition v0.5 (December 2, 2026)

Read [docs/WORLD_PIPELINE.md](docs/WORLD_PIPELINE.md) first: *Download reliability and jobs* explains the design and *Validation — December 2, 2026* lists what was actually tested. Main path: mirror list → resumable verified download → cached county boundary → checkpointed SQLite snapshot → indexed chunks → Studio and offline streaming. Legacy pilot APIs and caches remain compatible; the Studio interface uses the permanent county workflow.

Module map:
- `downloader.py` — standard-library transport: `.part` + `.part.json` sidecar with fsync'd committed byte count, bounded `Range` requests with `If-Range`, `read1()` reads, adaptive idle timeout, stall detector, exponential back-off with `Retry-After`, method rotation python → curl → BITS, MD5/SHA-256 verification, `classify()` turns any exception into a `DownloadError` with a user hint. `Policy` holds every tunable; tests inject a fast policy.
- `world_job.py` — persistent jobs. Worker process (`world_acquire.py --job county|reference`) owns the build lock; `job.json` (status, written only by the worker) and `job-control.json` (desired run/pause/cancel). `spawn`, `control`, `status`, `resume_interrupted` (called by Studio at startup), Windows `RunOnce` logon resume.
- `world_acquire.py` — `SOURCES` (Geofabrik NY → OSM France NY → OSM France Finger Lakes "quick" with caveat), `resolve` (HEAD + .md5, 90 s patience), `_current` (reuse saved world when MD5/SHA-256 unchanged, before downloading), `boundary_for` (cached, area sanity 3,000–4,200 km²), `reconstruct`, `prune_raw`, CLI.
- `world_store.py` — snapshots, `exclusive_build(wait)`, `lock_held()`, Windows-safe `_replace`, stage pruning.
- `studio.py` / `world_panel.js` — job panel (percent, bytes, speed, ETA, retries, method, error + "what happens next"), Pause/Resume/Cancel enabled per state, self-scheduling poll (1 s while active, 4 s idle).
- `world.js` — chunk stream; publish is coalesced (`profile.publish_ms`, default 80 ms) because gameplay rebuilds collision grids on each publish.

Rules for changes here: never add an overall download deadline; never trust bytes past the sidecar's committed count; keep one connection per provider; keep partial data on every failure path; keep `job.json` writes in the worker only; liveness is the build lock, never a PID probe (`os.kill(pid, 0)` terminates processes on Windows). Run `python -m unittest discover -s tests -v` plus `node tests/test_stream.js`, `node tests/test_play.js`, `node tests/test_panel.js`. `tests/test_jobs.py` runs real worker subprocesses against a throttled local mirror (crash, resume, pause, cancel, reuse). `tests/test_windows.py` runs only on the windows-latest CI job.

Validated on real data in a Linux container (see the validation table): quick and statewide Monroe builds, SIGKILL during download and during reconstruction with exact resume, real-mirror pause, offline relaunch, headless-browser play with zero external requests, NYS reference archive download (SHA-256 unchanged from v0.4). Windows: `tests.yml` runs on windows-latest for every push (RunOnce, locking, BITS and file-handle behaviour), and the manual `real-data.yml` workflow (`tools/validate_real_world.py`) validated the real county build with interruption and resume on Windows. Not validated: the user's own laptop/network, RunOnce after a real reboot, GPU profiling on the RTX 3090 workstation.

Next priorities: confirm v0.5 on the Windows laptop; bbox pre-filter so statewide reconstruction avoids assembling every polygon in New York; rights-aware NYS/OSM geometry reconciliation; verified terrain/elevation; UE5 3D reconstruction and import validation. Preserve checkpoint recovery, source provenance, local-only gameplay, the NYS reference overlay and the creative bible. Do not commit raw databases, extracts or other geographic assets (`data/` is ignored).


## 3D downtown — v0.6 (December 2, 2026)

Read *Downtown 3D detail (v0.6)* in docs/WORLD_PIPELINE.md. `world_detail.py` (job kind `detail`) measures downtown building heights, terrain and trees from USGS 3DEP LiDAR and caches NYS aerial photos per chunk under `ROOT/detail/`, keyed by OSM feature IDs. `play3d.html`/`play3d.js` render it with the bundled three.js (`vendor/`, MIT, r187) and a primitive third-person character; `window.roc3d` exposes `step`, `keys`, `me`, `cam`, `colliderHit` for deterministic tests. `world.js` and `controls.js` now also assign themselves to `window` so ES modules can use them. Tests: `tests/test_detail.py` (synthetic LAS: heights, terrain, trees, routes), `tests/test_play3d_syntax.js`. Rules: keep the imagery local-only (no commits, exports or redistribution until rights are reviewed); never present LiDAR heights or procedural facades as verified; keep three.js vendored (no CDN). Next for realism: real facade evidence (licensed street-level imagery or original photos), roof shapes from LiDAR planes, a finer LiDAR depth on the workstation, far-distance building LOD, then the UE5 import path.

## Controller input and street-test controls

Read `controls.js` (standard Gamepad API action maps, settings validation, shaping, edge detection and vibration) and `controls-menu.js` (settings and focus navigation) before changing gameplay input. `play.js` consumes walking/driving action values and maintains keyboard/mouse fallback. Keep contextual bindings separate, reject conflicts with global actions, and preserve the versioned localStorage settings. Classic and provisional Modern presets are original layouts. Future third-person, aiming, inventory, phone and map systems should add contextual action maps before implementing their gameplay hooks. No new hardware or network dependency is required. Run `node tests/test_controls.js` and `node tests/test_controls_menu.js` alongside existing tests. Adaptive trigger resistance needs a native backend and hardware/streaming validation; the browser menu explicitly exposes its unavailable status.



## ROC Studio workspace

The Studio interface is organized into World, Assets, Jobs, Play and Settings sections in `studio.html`. Keep all existing county pipeline, NYS reference and 3D detail jobs connected through `world_panel.js`. The legacy pilot import, tilted extrusion view and obsolete pilot coverage and planned-stage panels have been removed from the interface. Preserve the existing cache and backend compatibility. Snapshot selection must survive background polling until activation; dragging the map should never select a chunk. Run `node tests/test_panel.js` after Studio changes.



## World map and navigation

`world_gps.py` builds a spatially indexed directed graph from the pinned snapshot's canonical road features and computes A* routes between projected road points. `gps.js` is the shared in-game map and guidance interface for both play modes, with `region_map.js` rendering Census planning-area labels. Keep road data and routes local, honor snapshot coverage and explicit unavailable destinations, and preserve existing settings when adding controls. Run `python -m unittest discover -s tests -p test_gps.py -v` and the JavaScript gameplay/controller suites. Turn restriction relations, real traffic ETA and address-level geocoding are future work.
