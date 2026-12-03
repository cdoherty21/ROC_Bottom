# ROC Bottom
**It's all downhill from here.**

A geographically faithful open-world Rochester, NY game with realistic approximate
architecture and original local satire. The active target is the playable Liberty Pole
block in Unreal Engine. The rest of the Rochester Metropolitan Planning Area is saved
as a geographic foundation, not a finished game.

## One development workflow

### First installation (Windows only)
Install Git, Python 3.10+ (3.12 recommended), Blender and Unreal Engine 5.
If ROC Studio already works, skip these commands. Do not clone again.

    cd "$HOME\Documents"
    git clone https://github.com/cdoherty21/ROC_Bottom.git
    cd ROC_Bottom
    powershell -ExecutionPolicy Bypass -File .\INSTALL.ps1
    .\START-ROCBOTTOM.cmd

Open ROC Studio from the desktop or http://127.0.0.1:8765.

### One-time setup
1. In Jobs, build the world only if no saved snapshot exists. In Assets, download
   downtown 3D detail if missing. Do not re-import a working world.
2. In Assets → Asset research & materials, save your existing Mapillary token if
   it is not already configured. Never put it in GitHub.
3. In Unreal, enable Python Editor Script Plugin and add Third Person content.
   Connect the project and UnrealEditor.exe in ROC Studio → Play if not detected.
4. Claim free licensed [City Sample Buildings](https://www.fab.com/listings/008fe959-5511-428e-93bd-f99b1179f6d5)
   and other compatible free packs in Fab, then add them to the connected project.
   ROC does not purchase or download Unreal assets automatically. See the
   [asset setup guide](docs/UNREAL_ASSET_MATCHING.md).

### Every development session
1. Click **Update and restart** when available.
2. Keep **Liberty Pole** selected. Save and close Unreal.
3. Click **Play → Unreal Engine · Liberty Pole → Build in Unreal**.
4. When the build completes, click **Play ROC Bottom (Unreal)**.
5. Walk the block and inspect it. Use **Open generated level in Unreal** for edits.
   Do not expand the development area until the owner approves the benchmark.

## How the build works

Saved OSM footprints/roads + LiDAR heights/terrain → building geometry → existing
Mapillary photo cache and bounded authorized downloads → calibrated facade crops →
local image descriptors → rendered previews of installed Unreal assets →
dimension-safe prefab, curated modular facade panels or existing facade materials →
native Unreal map.

The CPU comparison uses actual color and structural image features. Optional local
OpenCLIP embeddings are supported if the owner installs the dependencies and supplies
a local checkpoint; no AI API or automatic model download is required. A matching
score is not proof of appearance accuracy. Existing reviewed textures, scans and
landmarks are protected. Unmatched buildings keep their existing shell and collision.
Photo-guided selection does not put Mapillary images on buildings.

## Status and limits

- Native Unreal level generation, browser street tests, GPS and offline map snapshots
  are existing separate features. Unreal gameplay is the primary visual target.
- The native asset matcher is bounded to the selected Liberty Pole scope. The photo
  pass is capped at 12 new images, 4 discovery chunks, 128 cached candidates and
  100 buildings. Preview rendering is capped at 36 assets per build.
- Visual comparison and prefab/module placement require a real Windows/Unreal smoke
  test and street-level review. Some assets will not have compatible previews or
  calibrated street photos. No claim of exact likeness or full-city completion.
- Modular assembly currently accepts explicitly curated facade panels, not arbitrary
  marketplace kits. Automatic pack installation and general PCG generation are not implemented.
- On integrated graphics, native play may use reduced rendering settings. Browser
  play remains available for lightweight navigation. Native controller parity,
  traffic, missions, interiors and release packaging are not finished.

## Recovery and reports

Each native build saves a separate level under /Game/ROCGenerated. A failed build
does not overwrite the previous playable map. **Retry Unreal import** reuses a
compatible completed Blender stage. Use a fresh **Build in Unreal** to acquire
new reference evidence. Logs: local world folder/unreal-builds/<build>/unreal.log
and ue5/asset-matching.json. The report separates actual photo-guided matches,
other matches, preserved evidence and fallbacks. It does not certify visual quality.

Updates preserve local caches and do not overwrite conflicting local edits.
If update fails, use Settings → Updates or the existing UPDATE.ps1 after closing
Studio. For diagnostic startup, use START-ROCBOTTOM.cmd; desktop launcher is silent.
No new paid API, automatic purchases or subscriptions.

## Developer rules

Read [AGENTS.md](AGENTS.md), [asset matching](docs/UNREAL_ASSET_MATCHING.md),
[world pipeline](docs/WORLD_PIPELINE.md) and [creative bible](docs/CREATIVE_BIBLE.md).
Keep the geographic data, GPS, spawn, collision, previous playable map, Windows
update and optional photographic refinement paths intact. Test before claiming success.
Do not commit raw imagery, tokens, downloaded assets or generated maps. Respect
OpenStreetMap attribution/ODbL, Mapillary source terms and Fab asset licenses.
Commercial distribution requires rights review.

Run python -m unittest discover -s tests -v and the JavaScript suites in
.github/workflows/tests.yml. Detailed older workflows (browser, GIS, exports,
photo refinement, controllers and recovery) are retained in
[legacy reference](docs/LEGACY_WORKFLOWS.md); that file is historical, not an active
development directive. See [roadmap](docs/ROADMAP.md) for future stages.
