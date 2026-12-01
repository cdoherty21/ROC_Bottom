# ROC Bottom
**It's all downhill from here.**

A planned photorealistic, 1:1 open-world recreation of Rochester, NY and Monroe County, with original satirical humor. This repository currently contains **ROC Studio v0.4**, a lightweight geographic development prototype with a playable top-down street test. This is not the finished 3D game.

## Run on Windows
Install Python 3.10+ and Git if needed. Open PowerShell and run:

```powershell
cd "$HOME\Documents"
git clone https://github.com/cdoherty21/ROC_Bottom.git
cd ROC_Bottom
powershell -ExecutionPolicy Bypass -File .\INSTALL.ps1
.\START-ROCBOTTOM.cmd
```

The application opens at http://127.0.0.1:8765. The primary workflow is **Build / update county** in the Permanent world panel. For the legacy pilot workflow, expand Legacy pilot tools, select Park Avenue, Downtown or High Falls, then click **Import legacy pilot** to request one small map area. Internet is required for the first import; the successful map is cached locally and can be reopened offline. Use mouse drag, wheel zoom, 2D / 3D preview and click a building to inspect its data. The tilted preview is an extrusion illustration, not photogrammetry or true 3D gameplay. Click **Load NYS footprint layer** for a separate state GIS comparison layer (cyan outlines); source-specific redistribution rights still require review. Click **Play street test** after a successful OSM import to drive or walk on that area's cached geometry. WASD or arrows move/steer, E exits or reenters the car, Space brakes, R restarts. Complete yellow checkpoint errands to earn fictional money. Radio headlines are original satire.

The default starter import requests only a few blocks through a separate public read-only Overpass provider (Private.coffee). Select Full neighborhood only after the starter succeeds. If the source is unavailable, the app shows an error and preserves any existing cache; it does not substitute fictional data or automatically retry. Follow the displayed cooldown. For large-scale import, use authorized regional extracts rather than public Overpass services. The map does not auto-refresh. Stop with Ctrl+C in the console window. Restart using START-ROCBOTTOM.cmd.

## Update
Close the app, run `powershell -ExecutionPolicy Bypass -File .\UPDATE.ps1`, and relaunch. Updates preserve local cached data. If you already have a checkout, do not clone again.

## Current scope
- Python standard-library local server and HTML Canvas interface (no pip installs).
- Small bounded OSM ways import, roads/building footprints, estimated heights, provenance and appearance status.
- Local atomic cache, 20 MiB response cap, 250 MiB pilot cache budget, Two-minute backoff from the start of ordinary failed OSM requests, 15 minutes after success, and at least 15 minutes for HTTP 429/503 or longer if Retry-After requests it. NYS remains independently rate limited.
- Unit tests: `python -m unittest discover -s tests -v`.
- CI runs lightweight tests only. No automatic paid services or county-wide requests.
- NYS GIS reference overlay (not fused), top-down driving/walking with approximate building collision, simple checkpoint errands, and original radio text. Terrain, verified facade imagery, photogrammetry, true 3D Unreal Engine gameplay, traffic and commercial packaging remain future phases.
- Optional local staging export: `py -3 export_world.py --region park` (or `downtown` / `highfalls`). Outputs an OBJ of placeholder extrusions, road coordinate CSV and provenance manifest in the ignored `exports/` folder. Not a validated Unreal import; no NYS geometry or real textures exported.

Read [creative bible](docs/CREATIVE_BIBLE.md), [development roadmap](docs/ROADMAP.md) and [agent handoff](AGENTS.md). All map data is local; do not commit private assets or credentials. Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Check all source rights before distributing derived assets. The game will have original characters, content and local satire; no copied Rockstar assets.


## Permanent world snapshots (v0.4)

Run UPDATE.ps1 (or INSTALL.ps1 on a new checkout), launch ROC Studio and select **Build / update county**. This downloads one dated Geofabrik New York extract, validates its size and provider MD5, stores a SHA-256, finds the Monroe County administrative boundary from OSM, and stores projected features in an immutable SQLite snapshot. A partial download is retained for retry; the existing active snapshot stays playable while a build runs. The county boundary and all features are OSM-derived. The old pilot importer is retained for existing caches and reference-only testing.

The county overview shows generated cells. Select a cell to inspect its feature count and hash. Launch ROC Bottom from the world panel to stream local chunks. Use the version selector to restore a previous snapshot. The current game is still top-down, and its scenery is simplified. The runtime pins a snapshot ID for each game session. No network mapping requests run during play.

Optional command-line acquisition (same storage as Studio):

```powershell
py -3 world_acquire.py
# Use an already downloaded authorized extract:
py -3 world_acquire.py --pbf D:\Maps\new-york-latest.osm.pbf
# Separate local SSD and storage cap, set before starting Studio or acquisition:
$env:ROC_WORLD_ROOT = 'D:\ROCBottomWorld'
$env:ROC_DISK_GIB = '30'
.\START-ROCBOTTOM.cmd
```

For persistent storage settings, use Windows user environment variables; close and relaunch Studio after changes. Each snapshot is a separate SQLite database for rollback. Allow roughly 5–20 GiB initially for the extract, processing index, temporary database and multiple retained snapshots. This is an estimate pending county-wide benchmarking. Set the budget before acquiring. Concurrent processing is protected by a local build lock. See [world pipeline details](docs/WORLD_PIPELINE.md).

Optional unattended updates (disabled by default). To enable an idle-only daily Windows task at 3 AM while logged in:

```powershell
powershell -ExecutionPolicy Bypass -File .\SCHEDULE-WORLD.ps1 -Hour 3
# Disable the scheduled task:
powershell -ExecutionPolicy Bypass -File .\SCHEDULE-WORLD.ps1 -Remove
```

Use `UPDATE-WORLD.ps1` for a manual background acquisition without opening the Studio interface. Scheduled updates use the Windows user environment's storage configuration. If the machine is off, asleep, or unable to run an idle task, updates may wait until it is available. The task is optional; availability depends on Windows Task Scheduler policies.
