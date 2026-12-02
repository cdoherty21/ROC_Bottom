# ROC Bottom
**It's all downhill from here.**

A planned photorealistic, 1:1 open-world recreation of Rochester, NY and Monroe County, with original satirical humor. This repository currently contains **ROC Studio v0.6**, a lightweight geographic development prototype with a playable top-down street test and a 3D downtown walking test. This is not the finished 3D game.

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


## 3D downtown (v0.6)

In ROC Studio's Permanent world panel, press **Download downtown 3D detail** once (about 70 MB, a few minutes; resumable like every other job), then **Launch 3D downtown**. You walk a basic third-person character around downtown Rochester, starting at the Liberty Pole:

- **Buildings** use OpenStreetMap footprints raised to heights measured from USGS 3DEP LiDAR (2018): 1,846 of 1,950 downtown buildings. Examples: Xerox Tower 133.7 m, Chase Tower ("The Metropolitan") 118.2 m, Legacy Tower 97.2 m. Buildings newer than the 2018 survey keep their OpenStreetMap estimate.
- **Terrain** is the LiDAR ground surface on a 2 m grid, including the Genesee River gorge.
- **Ground and roofs** are draped with New York State aerial photos (2022–2025, ~25 cm per pixel).
- **Trees** stand where LiDAR found canopy (positions approximate).
- **Facades are placeholders**: procedural brick, stone, concrete, glass and siding, not the real fronts of the buildings. Tall towers lean in aerial photos, so their roof imagery can be slightly offset.

Controls: WASD walk, Shift run, Space jump, click then move the mouse to look, mouse wheel to zoom, R respawn, H hide help. A standard gamepad also works (left stick moves, right stick looks, the sprint button runs). Outside the downtown detail area the 3D view still streams the whole county with OpenStreetMap shapes and estimated heights. The 3D view runs in the browser with a bundled copy of three.js (MIT license, `vendor/`), so no internet is needed to play. The **Laptop** profile uses a 4 m terrain mesh and simpler trees; the **Workstation** profile doubles view distance and detail.

The LiDAR is U.S. public domain. The state imagery is offered at no cost, but its redistribution terms have not been reviewed, so it stays in your local world folder and is never committed or exported. Command line: `py -3 world_acquire.py --job detail`. Set `ROC_LIDAR_DEPTH=11` before downloading for twice the LiDAR density (~220 MB; workstation).

## Permanent world snapshots (v0.5)

Run UPDATE.ps1 (or INSTALL.ps1 on a new checkout), launch ROC Studio and select **Build / update county**. ROC Engine downloads one OpenStreetMap extract, verifies its size and the provider MD5, records a SHA-256, finds the Monroe County administrative boundary, and stores projected features in an immutable SQLite snapshot that the game streams from disk. The existing active snapshot stays playable while a build runs, and nothing is downloaded during play.

**Map source.** *Accurate* (default) uses a statewide New York extract (~500 MB) from Geofabrik, falling back to the OpenStreetMap France mirror. *Quick* uses the OpenStreetMap France Finger Lakes regional extract (35 MB), which contains all of Monroe County but can miss a few features that cross the region's edge (13 of 174,048 on 2026-12-01); the snapshot records that caveat. If the provider checksum is unchanged, the saved world is reused without downloading again.

**Reliable, resumable downloads.** Downloads use small HTTP range requests, write to a `.part` file that is flushed to disk every few MiB (or every 2 seconds on slow links), and never have an overall time limit. Timeouts, dropped Wi-Fi, provider 429/503 responses and stalled connections are retried automatically with exponential back-off; after repeated failures the downloader switches to the native `curl.exe`, and then Windows BITS. A mirror that cannot be reached for ~90 seconds is skipped. Studio shows percentage, MiB done, speed, estimated time remaining, retry count, the current method and a plain-language explanation of any problem.

**Pause, Resume, Cancel and restarts.** Jobs run in a separate background process, so the Studio window can be closed without stopping them. Pause stops network traffic immediately; Resume continues from the saved byte; Cancel stops the job but keeps downloaded data and completed reconstruction work. If Studio is closed or crashes, the job resumes the next time Studio starts. If Windows restarts mid-job, it resumes automatically (hidden) at your next sign-in, through a per-user `RunOnce` entry that is removed when the job finishes or is cancelled. Reconstruction checkpoints every 5,000 features and resumes from the last checkpoint.

Command-line equivalents (same storage and job state as Studio):

```powershell
py -3 world_acquire.py                      # build/update in this window (resumes automatically)
py -3 world_acquire.py --source osmfr-finger-lakes   # quick regional extract
py -3 world_acquire.py --status             # show progress, speed, ETA, last error
py -3 world_acquire.py --pause
py -3 world_acquire.py --resume
py -3 world_acquire.py --cancel
# Use an extract you already downloaded (e.g. in a browser):
py -3 world_acquire.py --pbf D:\Maps\new-york-latest.osm.pbf
# Separate local SSD and storage cap, set before starting Studio or acquisition:
$env:ROC_WORLD_ROOT = 'D:\ROCBottomWorld'
$env:ROC_DISK_GIB = '30'
.\START-ROCBOTTOM.cmd
```

Logs are written to `logs\world-job.log` inside the world folder (`data\world` by default). For persistent storage settings, use Windows user environment variables and relaunch Studio. Each snapshot is a separate SQLite database for rollback; use the version selector to restore an older one. Measured use (December 2026, Linux): a statewide build took about 7 minutes after download, peaked at 2.6 GiB of RAM and 1.9 GiB of temporary disk (plus the 0.5 GB extract); the quick regional build took 76 seconds including download and peaked at 0.3 GiB of RAM. A finished snapshot is about 110 MiB. Both fit comfortably on a 16 GB laptop; expect the Windows laptop to be slower than these figures. Superseded extracts are removed after a successful build; the extract behind the active snapshot is kept. Concurrent processing is protected by a local build lock. See [world pipeline details](docs/WORLD_PIPELINE.md).

The county overview shows generated cells. Select a cell to inspect its feature count and hash. Launch ROC Bottom from the world panel to stream local chunks. The current game is still top-down, and its scenery is simplified. The runtime pins a snapshot ID for each game session.

Optional unattended updates (disabled by default). To enable an idle-only daily Windows task at 3 AM while logged in:

```powershell
powershell -ExecutionPolicy Bypass -File .\SCHEDULE-WORLD.ps1 -Hour 3
# Disable the scheduled task:
powershell -ExecutionPolicy Bypass -File .\SCHEDULE-WORLD.ps1 -Remove
```

Use `UPDATE-WORLD.ps1` for a manual background acquisition without opening the Studio interface (`-Source osmfr-finger-lakes` for the quick extract). Scheduled updates use the Windows user environment's storage configuration. Set `ROC_NO_LOGON_RESUME=1` to disable the automatic resume after a Windows restart.

### Troubleshooting downloads

| Studio shows | Meaning / what to do |
|---|---|
| Waiting to retry · connection timed out | Slow or unstable network. Nothing to do; it retries with longer timeouts and keeps all bytes. |
| Provider is busy or rate limiting (HTTP 429/503) | The mirror asked us to slow down. It waits at least a minute (or the provider's Retry-After). |
| No internet connection | Name lookup failed. It resumes when the network is back. |
| Provider refused access (HTTP 401/403) | A firewall, VPN, proxy or provider block. Try another network, or download the extract in a browser and run `py -3 world_acquire.py --pbf <file>`. |
| Checksum failed twice | Corrupt data from a mirror or proxy (antivirus HTTPS scanning can cause this). Another mirror is tried automatically. |
| Disk is full / storage budget | Free space, raise `ROC_DISK_GIB`, or set `ROC_WORLD_ROOT` to a larger drive, then press Resume. |
| Interrupted | Studio or Windows was closed mid-job. Press Resume or simply restart Studio. |


## Controller controls

In the street test, press **Options** or click **Settings** to open Controls. Classic and provisional Modern presets are selectable. Walking and driving have independent movement, camera, trigger and vibration preferences. Choose an action and press its new controller input (including a stick direction); conflicting assignments are rejected. Settings persist in the browser profile. D-pad navigates the menu, Cross selects, Circle returns, and Escape is the keyboard fallback. The menu includes restart and return to ROC Studio.

| Action | Classic | Modern |
|---|---|---|
| Walk / steer | Left stick | Left stick |
| Accelerate / reverse | R2 / L2 | R2 / L2 |
| Brake | R1 | Cross |
| Enter / exit car | Triangle | Triangle |
| Sprint | Cross | L3 |
| Pan / recenter camera | Right stick / R3 | Right stick / R3 |
| Settings / restart | Options / Create | Options / Create |

Keyboard controls remain available. Drag the canvas to pan the camera and double-click to recenter. Connect the DualSense by USB or Bluetooth, focus the game browser and press a controller button. For Sunshine/Moonlight, pair the controller with the laptop, iPhone or vSeeBox and stream the host desktop running the local browser; the host must receive a standard-mapped gamepad (native, Steam Input or virtual Xbox). If it is not detected, check client controller support, host controller forwarding and browser focus. The game uses PlayStation labels for standard-mapped virtual Xbox input as well. Vibration is best-effort when the host browser exposes a rumble actuator; adaptive trigger resistance is unavailable through the current browser backend. Actual controller and streaming hardware need hands-on validation. Modern is an adjustable provisional layout, not a claim about confirmed GTA VI controls.
