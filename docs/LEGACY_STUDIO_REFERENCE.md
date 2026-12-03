# Historical Studio reference (archived)

**Not the active workflow. See [README](../README.md).** Historical claims, version numbers and instructions may be obsolete. Retained to avoid losing setup and troubleshooting details.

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

The application opens at http://127.0.0.1:8765. ROC Studio has five sections:

- **World:** County map, active snapshot, selected chunk and building inspector.
- **Assets:** Download downtown 3D detail and the NYS building footprint reference, with a cyan comparison overlay.
- **Jobs:** Build or update the county, monitor downloads and reconstruction, pause, resume or cancel.
- **Play:** Launch the 3D downtown walking test or the top-down street test.
- **Settings:** Performance profiles, storage usage and snapshot activation.

Start in Jobs and select **Build / update county**. Internet is needed for the first build; the saved snapshot can be played offline. Drag to pan, scroll to zoom, select a chunk, zoom to it and click a building to inspect its source. The old pilot importer and tilted extrusion preview have been retired from the Studio interface. Existing local caches and compatibility endpoints are retained. For a manual diagnostic launch, use START-ROCBOTTOM.cmd and stop that console with Ctrl+C. In-app updates restart Studio without a console window; startup output and errors go to logs/studio.log under your world storage directory.

## Update
In ROC Studio, an **Update and restart** button appears at the top when a new version is on GitHub (also under Settings → Updates). It downloads the update, installs any new Python packages, checks that the new version starts (rolling back if not), restarts Studio without a new black command window and reloads the page. The first update from an older launcher can still open one last console; later in-app restarts use the silent launcher. If the update changes how the world is built, the world rebuilds automatically with the same map source. Background world jobs keep running. Files you edited yourself are never overwritten; if they conflict, the update stops and says which files. Manual alternative: close the app, run `powershell -ExecutionPolicy Bypass -File .\UPDATE.ps1`, and relaunch. Updates preserve local cached data. If you already have a checkout, do not clone again.

## Current scope
- Python standard-library local server and HTML Canvas interface (no pip installs).
- Small bounded OSM ways import, roads/building footprints, estimated heights, provenance and appearance status.
- Local atomic cache, 20 MiB response cap, 250 MiB pilot cache budget, Two-minute backoff from the start of ordinary failed OSM requests, 15 minutes after success, and at least 15 minutes for HTTP 429/503 or longer if Retry-After requests it. NYS remains independently rate limited.
- Unit tests: `python -m unittest discover -s tests -v`.
- CI runs lightweight tests only. No automatic paid services or county-wide requests.
- NYS GIS reference overlay (not fused), top-down driving/walking with approximate building collision, simple checkpoint errands, and original radio text. Terrain, verified facade imagery, photogrammetry, true 3D Unreal Engine gameplay, traffic and commercial packaging remain future phases.
- Optional local staging export: `py -3 export_world.py --region park` (or `downtown` / `highfalls`). Outputs an OBJ of placeholder extrusions, road coordinate CSV and provenance manifest in the ignored `exports/` folder. Not a validated Unreal import; no NYS geometry or real textures exported.

Read [creative bible](docs/CREATIVE_BIBLE.md), [development roadmap](docs/ROADMAP.md) and [agent handoff](AGENTS.md). All map data is local; do not commit private assets or credentials. Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Check all source rights before distributing derived assets. The game will have original characters, content and local satire; no copied Rockstar assets.


## World area (v0.7)

The game world is the **Rochester Metropolitan Planning Area**: all of Monroe County plus the neighbouring Wayne, Ontario and Livingston County towns shown on the Genesee Transportation Council's planning-area map (39 towns, about 3,400 km² of land). Boundaries come from public-domain U.S. Census files clipped to the Lake Ontario shoreline, so the lake is not part of the playable grid. ROC Studio's overview and the in-game map follow that reference map: towns in white with their names, the 22 cities and villages (the centres to develop first) in yellow with bold outlines, county lines in black, lakes in blue, a legend, and the place name under the mouse. The 3D view shows a minimap, names your current town or village, and opens the full map with **M**. After updating from an older version, press **Jobs → Build / update world** once (Studio shows a banner until you do; Quick source: about 2 minutes).

## Unreal setup from ROC Studio

The current default native playtest uses local asset matching when compatible assets are installed. See [asset-first workflow](docs/UNREAL_ASSET_MATCHING.md). Exact photographic reconstruction is optional; a successful build is not evidence of visual fidelity.

Save and close Unreal before using **Play → Unreal Engine · Liberty Pole**. Studio looks for `Documents/Unreal Projects/ROC_Bottom/ROC_Bottom.uproject` and the matching Epic Launcher engine. If either file is missing, expand Connect Unreal files in the Play tab and browse for the .uproject and UnrealEditor.exe. Alternatively set the local Windows environment variables `ROC_UNREAL_PROJECT` (full path to the .uproject) and `ROC_UNREAL_EDITOR` (full path to UnrealEditor.exe), then restart Studio. The project needs the enabled Python Editor Script Plugin and imported Third Person content pack. Blender must be installed for the native build.

- **Build in Unreal** generates only the approved Liberty Pole chunks, uses existing local assets and runs an unattended full-editor Unreal Python import. Each build saves a new map under `/Game/ROCGenerated`. The last successful map remains available if a later build fails.
- **Retry Unreal import** reuses a completed matching Blender export after a failed import, saving time and preserving the earlier build. Unreal opens during the import and closes when the script finishes.
- **Play ROC Bottom (Unreal)** launches that generated native map in its own Unreal game window (title "ROC_Bottom (64-bit Development …)"), brought to the front once it appears; the first launch can take several minutes while Unreal compiles shaders and distance fields. If it is hidden, click it on the taskbar or use Alt+Tab. On integrated graphics (detected from the build log, e.g. Intel UHD 620) the playtest turns off Lumen, virtual shadow maps and distance-field AO for that session only, because the project's defaults run below 1 fps there. **Open generated level in Unreal** opens it for editing.
- **Open Cesium preview** and **Play Cesium preview (online)** use your existing saved `ROC_Downtown_Preview` or `ROC_Bottom` map. Keep Cesium attribution visible and use its free plan for personal evaluation. Google imagery stays streamed through Cesium, separate from independently generated offline assets.
- Build status appears in Studio. Unreal import logs are saved under the local world directory in `unreal-builds/<build>/unreal.log`. The first build can take several minutes; ensure there is enough disk space for the generated assets.

The automation is ready for a Windows/Unreal smoke test. It does not certify visual fidelity or package a distributable game.

## Blender, QGIS and Unreal Engine 5 (v0.8)

For the Cesium-powered downtown visualization and the independently exported native third-person playtest, see [Unreal preview setup](docs/UNREAL_CESIUM_PREVIEW.md).

ROC Studio finds Blender and QGIS automatically (standard Windows installs, OSGeo4W, or set `ROC_BLENDER` / `ROC_QGIS`). In **Assets → Blender · QGIS · Unreal Engine 5**, pick downtown or any city or village and press **Export to Blender, QGIS and UE5**. It runs in the background like other jobs, then **Open export folder** shows:

- `qgis/ROC_<area>.qgz` — styled QGIS project: aerial photos, terrain hillshade, buildings coloured by measured height, roads by class, trees, towns and city/village outlines, chunk grid. Data in `gis/world.gpkg` (EPSG:32618).
- `terrain/dem.tif`, `hillshade.tif` (made by QGIS/GDAL) and `heightmap_r16.png` for a UE5 Landscape (scale and location values are in `ue5/manifest.json`).
- `blender/ROC_<area>.blend` — one collection per 256 m chunk: LiDAR terrain with the aerial photo, buildings with facade materials and photo roofs, trees.
- `ue5/*.fbx` per chunk (set `ROC_EXPORT_GLB=1` for `.glb` copies too; they embed textures, ~4 MB each) plus `ue5/roc_import_ue5.py`. In Unreal: enable the **Python Editor Script Plugin**, then **Tools → Execute Python Script** and choose that file. It imports every chunk with Nanite and complex collision and places each one at its real position (1 m = 100 units, north = −Y). The script has not yet been run inside Unreal; report anything it logs.

Downtown has LiDAR heights, terrain and aerial photos; other areas currently export flat terrain with OpenStreetMap height estimates. The aerial photos are a local reference copy: do not ship them in a game build until their rights are reviewed. Facades are procedural placeholders.

## 3D downtown (v0.6)

In ROC Studio's Assets tab, press **Download downtown 3D detail** once (about 70 MB, a few minutes; resumable like every other job), then **Launch 3D downtown**. You walk a basic third-person character around downtown Rochester, starting at the Liberty Pole:

- **Buildings** use OpenStreetMap footprints raised to heights measured from USGS 3DEP LiDAR (2018): 1,846 of 1,950 downtown buildings. Examples: Xerox Tower 133.7 m, Chase Tower ("The Metropolitan") 118.2 m, Legacy Tower 97.2 m. Buildings newer than the 2018 survey keep their OpenStreetMap estimate.
- **Terrain** is the LiDAR ground surface on a 2 m grid, including the Genesee River gorge.
- **Ground and roofs** are draped with New York State aerial photos (2022–2025, ~25 cm per pixel).
- **Trees** stand where LiDAR found canopy (positions approximate).
- **Facades are placeholders**: procedural brick, stone, concrete, glass and siding, not the real fronts of the buildings. Tall towers lean in aerial photos, so their roof imagery can be slightly offset.

Controls: WASD walk, Shift run, Space jump, click then move the mouse to look, mouse wheel to zoom, R respawn, H hide help. A standard gamepad also works (left stick moves, right stick looks, the sprint button runs). Outside the downtown detail area the 3D view still streams the whole county with OpenStreetMap shapes and estimated heights. The 3D view runs in the browser with a bundled copy of three.js (MIT license, `vendor/`), so no internet is needed to play. The **Laptop** profile uses a 4 m terrain mesh and simpler trees; the **Workstation** profile doubles view distance and detail.

The LiDAR is U.S. public domain. The state imagery is offered at no cost, but its redistribution terms have not been reviewed, so it stays in your local world folder and is never committed or exported. Command line: `py -3 world_acquire.py --job detail`. Set `ROC_LIDAR_DEPTH=11` before downloading for twice the LiDAR density (~220 MB; workstation).

## Permanent world snapshots (v0.5)

Run UPDATE.ps1 (or INSTALL.ps1 on a new checkout), launch ROC Studio and select **Build / update county**. ROC Engine downloads one OpenStreetMap extract, verifies its size and the provider MD5, records a SHA-256, finds the Monroe County administrative boundary, and stores projected features in an immutable SQLite snapshot that the game streams from disk. The existing active snapshot stays playable while a build runs, and nothing is downloaded during play.

**Map source.** ROC Engine downloads one file: the OpenStreetMap France Finger Lakes regional extract (about 35 MB), which contains every town in the planning area. (Earlier versions offered a ~500 MB statewide file; it was removed in v0.8 because the world fits inside the Finger Lakes region.) Relations that cross the region's edge, such as the Genesee Valley Greenway protected area, can be partly missing. If the source is unchanged, the saved world is reused without downloading again.

**Reliable, resumable downloads.** Downloads use small HTTP range requests, write to a `.part` file that is flushed to disk every few MiB (or every 2 seconds on slow links), and never have an overall time limit. Timeouts, dropped Wi-Fi, provider 429/503 responses and stalled connections are retried automatically with exponential back-off; after repeated failures the downloader switches to the native `curl.exe`, and then Windows BITS. A mirror that cannot be reached for ~90 seconds is skipped. Studio shows percentage, MiB done, speed, estimated time remaining, retry count, the current method and a plain-language explanation of any problem.

**Pause, Resume, Cancel and restarts.** Jobs run in a separate background process, so the Studio window can be closed without stopping them. Pause stops network traffic immediately; Resume continues from the saved byte; Cancel stops the job but keeps downloaded data and completed reconstruction work. If Studio is closed or crashes, the job resumes the next time Studio starts. If Windows restarts mid-job, it resumes automatically (hidden) at your next sign-in, through a per-user `RunOnce` entry that is removed when the job finishes or is cancelled. Reconstruction checkpoints every 5,000 features and resumes from the last checkpoint.

Command-line equivalents (same storage and job state as Studio):

```powershell
py -3 world_acquire.py                      # build/update in this window (resumes automatically)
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

The county overview shows generated cells. Select a cell to inspect its feature count and hash. Launch the street test from the Play tab to stream local chunks. The 3D downtown test is also available. The runtime pins a snapshot ID for each game session.

Optional unattended updates (disabled by default). To enable an idle-only daily Windows task at 3 AM while logged in:

```powershell
powershell -ExecutionPolicy Bypass -File .\SCHEDULE-WORLD.ps1 -Hour 3
# Disable the scheduled task:
powershell -ExecutionPolicy Bypass -File .\SCHEDULE-WORLD.ps1 -Remove
```

Use `UPDATE-WORLD.ps1` for a manual background acquisition without opening the Studio interface . Scheduled updates use the Windows user environment's storage configuration. Set `ROC_NO_LOGON_RESUME=1` to disable the automatic resume after a Windows restart.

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




## In-game world map and GPS

Press **M**, click Map, or press **L1** on the controller (remappable under General controls). The GTA-inspired navigation interface uses the locally saved Rochester Metropolitan Planning Area boundaries and OpenStreetMap road graph. Towns, cities, villages and counties are labeled; zoom in for streets. Drag to pan, scroll to zoom, search for a town or street, or click a point to route to the nearest playable road. On controller, use the left stick to pan, right stick to zoom, Cross to set a waypoint at the center, Square to clear and Circle to close. The route appears in the street test and 3D minimap, with remaining distance, estimated travel time and automatic rerouting. Routes use connected public road segments and directional OSM tags, including one-way streets. Unavailable road coverage and disconnected destinations produce an explicit error. The initial graph is built on demand from the pinned local snapshot and cached in RAM. The prototype does not yet incorporate OSM turn-restriction relations, live traffic, or address-level geocoding. No external directions service is used.

## Asset research sources

ROC Studio → Assets → Asset research & materials opens downtown Mapillary imagery, Poly Haven, ambientCG and the official BlenderGIS installation resources. The first three are web services; BlenderGIS is an optional Blender add-on. Install its release ZIP from Blender Preferences → Add-ons → Install from Disk and enable it (check compatibility with your Blender version).

For automated reference and material discovery, run these commands from the ROC Bottom checkout:

```powershell
py -3 tools/asset_sources.py polyhaven
py -3 tools/asset_sources.py polyhaven --asset <asset-id>
py -3 tools/asset_sources.py ambientcg brick
py -3 tools/asset_sources.py mapillary -77.610 43.155 -77.607 43.158
````

Mapillary requires a developer client access token. Paste it into ROC Studio → Assets → Asset research & materials and press **Save Mapillary token**. It is saved in the local world data folder and used automatically by the research CLI. The legacy `ROC_MAPILLARY_TOKEN` environment variable is used if no token has been saved through Studio. Never commit or share the token. The command returns one small area's image metadata and does not download or redistribute the photos. Preserve image IDs, attribution, capture date and rights before creating building references. Poly Haven and ambientCG provide CC0 materials; reuse those materials across unique building models. Source tools are optional and don't change offline play or the existing Blender/QGIS export. Keep downloaded assets and research in the ignored `data/` folder.


## Automated streetscape pilot

Download or reuse the existing regional world snapshot. Open **Play → 3D** to generate and stream road surfaces, connected intersections, sidewalks, marked main roads, mapped driveways and parking areas. Generated surface polygons persist locally by snapshot and chunk hash. The GPS graph still follows the same canonical OSM roads.

For the Park Avenue neighborhood, open **Assets → Blender · QGIS · Unreal Engine 5**, choose **Park Avenue streetscape pilot**, and run the export. The chunk polygons used by gameplay are included in the Blender scene and UE5 FBX files. Parking areas are taken from mapped polygons. Road widths, inferred sidewalks and markings are estimates unless explicitly tagged; bridges and tunnels need separate elevation-aware reconstruction. Building facades remain procedural, and terrain outside LiDAR coverage remains approximate.

The real-data validation workflow checks the Park Avenue chunk geometry and cache reuse against the regional extract. No geographic assets are committed.

## Downtown individual building assets

In ROC Studio, open **Assets → Build downtown building assets**. This uses the existing downtown export job, the local world snapshot and any downloaded LiDAR detail. Each mapped building feature has its own stable `ROC_osm-*` Blender mesh and a single owner chunk, including geometry that crosses chunk boundaries. The job writes `data/world/building-assets/downtown/catalog.json` with its OSM ID, source, address tags, measured/estimated height, candidate storefronts and candidate Mapillary image IDs. Cached reference metadata is reused on future runs. A bounded Mapillary query is made for each downtown chunk when the local token is available; a provider failure leaves uncached areas for a later run. No street imagery is embedded. Landmark research notes are sourced, while building geometry, windows, fins and trim are estimates until reviewed. The resulting Blender scene and UE5 FBX chunks are in the existing downtown export folder. This is a new asset-production workflow; the browser street-test renderer still uses its lightweight meshes.


## Downtown photographic upgrade
- **Assets → Download photographic materials** downloads reusable CC0 1K maps from Poly Haven (asphalt, paving, masonry, bark and an urban HDR environment). Local cache, resumable file downloads. Relaunch the game to use them even if the old building export remains. The HUD reports material count and HDR loading. These surfaces are generic photographic materials, not building-specific facade evidence.
- **Assets → Review and texture individual downtown buildings** opens the local searchable building catalog. Pick the actual wall, inspect the candidate Mapillary reference, and upload a rectified photo that you have permission to use. Enter attribution/source. The photo is stored locally by stable building and wall, then applied in the game on relaunch. Rebuild downtown assets only to include the photo in Blender/FBX. Do not distribute unreviewed third-party photos.
- **Photogrammetry:** Meshroom/AliceVision (https://github.com/alicevision/Meshroom) and Blender provide the reconstruction workflow. Install the official Meshroom package on the GPU workstation and set `ROC_MESHROOM` to its `meshroom_batch.exe` if it isn't on PATH. Run `py -3 tools/reconstruct_building.py <osm-id> <photo-folder> --source "My photos, date"` using overlapping original or licensed photos. It preserves the input copies, cache, textured OBJ and source manifest locally. Requires compatible GPU hardware for dense reconstruction; not yet run on a real Rochester photo collection.
- Align the textured OBJ using at least three non-collinear control points. The anchor file is a JSON array of entries like `{"scan":[1,2,3],"world":[10,20,4]}`, where scan points are from Blender after importing the OBJ with forward -Z/up Y, world points are ROC local east/north/elevation metres. `py -3 tools/register_scan.py <osm-id> <obj-path> <anchors.json> --source "My photos, date"` fits a similarity transform, rejects fits over 1 m and pins the reviewed alignment to the active world snapshot. The OBJ must be inside the building's local photogrammetry directory. Rebuild downtown assets to replace its estimated mesh with the aligned textured scan. A missing or badly aligned scan falls back to the estimated building. Browser streaming supports textures from aligned scans that fit within their owner chunk; crossing assets still use a footprint fallback there until shared ownership streaming is implemented.
- HUD distinguishes loaded Blender meshes, aligned photographic scans and reviewed facade photographs. A high Blender mesh count alone does not indicate photorealism.

## Offline photographic cache migration

On startup, when no world job is active, ROC Studio indexes the existing downtown building catalog, cached Mapillary metadata and previously reviewed local wall photos into `data/world/photographic-cache/legacy-index-v1.json` (under `ROC_WORLD_ROOT` if configured). It makes no network requests, preserves the saved Mapillary token and original world data, and leaves the index unchanged on repeat runs with identical inputs. The console reports counts and warnings. If skipped because a job was active, restart Studio when the job is finished, or run `py -3 world_photo_migration.py` manually while no job is writing the catalog. The index is a migration marker and lookup for future reconstruction work, not a verified photo cache: raw Mapillary image retrieval, actual texture projection and visual validation are still outstanding. Existing reviewed wall images are not treated as raw Mapillary photographs. The original data is the rollback source; the generated index can be rebuilt without touching it.

Run the migration tests with `py -3 -m unittest discover -s tests -p test_photo_migration.py -v`.


### Develop Area — photographic facade drafts

From Overview, select **Develop active area**, preview the pinned development scope, and run a bounded pass. For now this requires a downtown export with matching wall geometry. The pass reuses valid source JPEGs and downloads at most the approved 64-image batch; it checks camera calibration and ranks photos by distance, camera bearing and wall orientation. The draft projector uses actual pixels, applies the perspective/radial camera model, rejects incomplete or low-resolution wall coverage and mapped-wall occlusions, and writes compressed JPEGs plus source hashes and attribution under `data/world/development/facade-drafts` (or the configured world root).

The camera height is estimated at 2 m above the wall base; the image may still be misaligned or obstructed. Trees, cars, shadows, facade geometry detail, and true current appearance are not automatically validated. Missing or unsupported calibration is not guessed. Drafts are separate from approved assets. Inspect original photo and texture side by side, verify building identity and usage rights, then explicitly approve a wall. The existing 3D preview reads reviewed facade photos when relaunched. No automatic overwriting of previously reviewed files, no Unreal export required to preview reviewed photos. Review/approval is not proof of photorealism. For a matched visual benchmark compare a game screenshot with a real reference from the same viewpoint.

A pass is capped at 128 cached source candidates, 1,200 walls and 40 new drafts, and skips reviewed walls and existing drafts. These are initial laptop-friendly limits, not full-area coverage. Mapillary fields and access require local live validation. The **Run audit** button includes synthetic projection and safety tests; live imagery and WebGL appearance still need manual testing. The pipeline does not yet generate fine 3D architectural details or reconstruct arbitrary non-downtown regions.


### Windows desktop recovery launcher
After the next normal Studio startup, Windows creates **ROC Studio** on your desktop when pythonw.exe is installed. Right-click the shortcut for Windows' available pinning options. The shortcut silently opens an existing healthy Studio or starts a new local server and waits for its real health response before opening the browser. It preserves your existing world folder, never stops an unrelated process using port 8765, and waits rather than starting a competing server during an in-app update. Startup errors show a Windows message and are logged under the world folder's logs directory. If shortcut creation is unavailable, double-click `studio_launcher.pyw` using Python's windowed interpreter, or use the original diagnostic START-ROCBOTTOM.cmd. The game is still launched from Studio. Taskbar pinning behavior is controlled by Windows and needs local validation.




