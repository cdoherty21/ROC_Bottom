# Archived desktop workflow (not the playable release)

This documentation is historical. Use the browser game and [cloud workflow](CLOUD.md) instead. Relative paths in the archived text refer to the repository root.

# ROC Bottom
**It's all downhill from here.**

**Play in any browser, phones included:** https://cdoherty21.github.io/ROC_Bottom/ (works once GitHub Pages is switched on). How it is built and edited without a desktop: [docs/CLOUD.md](docs/CLOUD.md). The desktop instructions below are optional.

ROC Bottom is an original open-world action game set in Rochester, New York. The goal is a geographically faithful, realistic-looking recreation of the Rochester Metropolitan Planning Area with original local satire. **The current development target is the existing Liberty Pole block in Unreal Engine.** This is a development prototype, not a finished AAA game.

## ROC Studio live editor

ROC Studio opens to a read-only map. Pan and zoom, then click a mapped location to open the
latest local browser build at that location. The editor opens in first-person flight with God Mode
and does not overwrite the game's save. Click to look, use WASD to fly, E/Q to climb/descend, Shift
to boost and Esc to release the mouse. Press **V** to change camera and **F6** to switch between
flight and normal play, or use the green mode switch in the toolbar. In either mode, approach
a teal door from outside at street level and press **J** when prompted. Use WASD inside and
press **J** at the lobby or **Esc** anywhere to return outside. Use **Copy screenshot** (P) to paste a clean PNG into an agent
chat, or **Record clip** (R) to save up to 15 seconds of scene video. Press R again or click Stop to
finish early. Copy the page URL when a report needs the original map location. Unbuilt locations
are labelled as unavailable rather than silently sending you to Liberty Pole. Build and asset
workflows stay available to coding agents; they are not on the map screen.

## 1. Install or update

Already installed and still seeing the old editor dashboard? Use its **Update and restart** button once. On the map-only Studio, ask your coding agent to update the existing checkout and restart Studio. Do not clone again. Your world, downloaded assets and Mapillary token remain local; preserve uncommitted changes.

New Windows setup: install Git, Python 3.10+ (3.12 recommended), Blender and Unreal Engine. In PowerShell:

```powershell
cd "$HOME\Documents"
git clone https://github.com/cdoherty21/ROC_Bottom.git
cd ROC_Bottom
powershell -ExecutionPolicy Bypass -File .\INSTALL.ps1
.\START-ROCBOTTOM.cmd
```

The ROC Studio shortcut opens the Studio at http://127.0.0.1:8765/studio; its Play button (or http://127.0.0.1:8765) opens the game (start menu, then Liberty Pole). The game's start and pause menus have a **ROC Studio** button to return. The installer handles the Python dependencies. QGIS is optional for GIS exports.

### Playing

- **Start menu:** Play / Continue, Settings, Controls, Credits. **Esc** or **P** pauses (Esc first releases the mouse).
- **Settings:** season (auto from the calendar, or spring/summer/fall/winter), weather (auto, sun, gloom, rain, snow),
  time of day (day, golden hour, dusk), radio, volume, slow-motion weapon wheel, quality, hints. Saved in the browser.
- **Screen:** only the round minimap with your street and area under it, plus a one-line objective/prompt when relevant.
- **Keys:** WASD move · Shift run · Space jump · E interact/drive · C Ringo commands · Tab weapon wheel · Q reload ·
  M map (set a destination for the purple route) · V radio on/off · , and . change station.
- **Radio:** four fictional stations (WFLS 101.7 The Falls, Lake Effect Lounge 88.3, Flower City Funk 94.1, ROC Talk 1180 AM).
  Music is generated live (original, no recordings); DJs and parody ads use the browser's built-in speech voices.
- **World life:** gulls, pigeons that scatter, a dog on its walk, a plane on approach, a news helicopter, traffic and pedestrians.
- **Rochester history:** bronze plaques around Liberty Pole (E to read); the count of found plaques is saved.
- `?start=0` skips the start menu (used by automated tests).

## 2. One-time preparation

- If no local world exists, use **Jobs → Build / update world**. Reuse an existing valid snapshot; do not download the region again just to change visuals.
- Keep **Liberty Pole** selected. Download downtown 3D detail if missing.
- Create or connect the Unreal project in **Play → Unreal Engine · Liberty Pole**. Enable Python Editor Script Plugin and add Third Person content. Connect the .uproject and UnrealEditor.exe if not detected.
- Claim and install the free [City Sample Buildings](https://www.fab.com/listings/008fe959-5511-428e-93bd-f99b1179f6d5) pack or other compatible licensed local assets. No assets are bundled or automatically purchased. See [asset setup](docs/UNREAL_ASSET_MATCHING.md).
- Save your Mapillary token in Studio if it is not already saved. Optional for a build; required for new reference acquisition. Existing permitted photographs are reused.

### Optional: use your Twinmotion materials

Import rights-reviewed materials into the connected Unreal project under
`/Game/ROCAssetLibrary/Twinmotion/` using Twinmotion's supported Datasmith export
and Unreal import workflow (UE 5.4+). See [material setup and Sibley benchmark](docs/UNREAL_ASSET_MATCHING.md#twinmotion-material-first-and-sibley).
Materials in Twinmotion's download cache are not yet installed in Unreal.
Once imported, the normal Build automatically tries safe matching materials before
generic buildings; no new download or purchase is performed.

### Optional: RealityScan building models

If RealityScan (free, Epic Games Launcher) is installed, ROC Studio → Assets → **RealityScan building models** →
*Reconstruct Liberty Pole block* rebuilds block buildings from the cached Mapillary photos, panorama views and
your walk-through video, cleans them in Blender and makes browser GLB and Unreal FBX files with LODs and collision.
Textured models need an NVIDIA CUDA GPU; on other PCs the job aligns photos and makes untextured preview meshes,
and the game keeps the current building looks. See [RealityScan pipeline](docs/REALITYSCAN.md).

## 3. Two ways to play one world

ROC Studio's header has two buttons that work from the same shared world (footprints, heights, roads,
props, landmarks and addresses):

- **Play Browser Build** opens the newest browser build in a new tab (http://127.0.0.1:8765/play/latest).
  It is the lightweight, stylized version for laptops. If the shared world changed since the last build,
  a new build is made first (about a second). Studio and the game show the build version and date; if a
  build fails, Studio says which build is still ready. Choose **Auto** or **Low** quality in Studio or press
  **O** in game. In game, **F** searches addresses and things ("250 E Main St", "oak", "lamp", "hydrant") and
  **E** talks to / reads the local oddities.
- **Build / Open in Unreal** opens the newest Unreal level if it is up to date with the shared world,
  otherwise builds a new one (steps below). Earlier levels and your own assets are never changed.

Corrections go in `shared_world/liberty_pole.json` and reach both on their next build. See
[shared world](docs/SHARED_WORLD.md).

## 3b. Normal Unreal build workflow

1. Save and close Unreal.
2. Open ROC Studio, keep the Liberty Pole development area selected.
3. Click **Play → Unreal Engine · Liberty Pole → Build in Unreal**.
4. Studio collects the existing geometry, reuses cached photos and attempts bounded missing Mapillary acquisition. It analyzes projected facade pixels and ranks compatible local Unreal assets using visual features where available, otherwise uses material/style and dimensions.
5. Click **Play ROC Bottom (Unreal)** after a successful build. Inspect the street-level appearance and collision. The previous successful map is retained. Use **Open generated level in Unreal** for manual edits.

If an import fails after Blender completes, use **Retry Unreal import** to reuse its valid staged FBX and appearance manifest. A full Build refreshes the visual references. If no photo or compatible asset is available, the original geometry remains playable and is reported as an approximation. Building counts and a successful import do not certify photorealism.

### Native Unreal development

Fresh native builds now request World Partition (UE 5.4+) with streaming enabled.
The native feature report is next to the asset-matching report. The current small
Liberty Pole scope is unchanged. If your engine cannot build a partitioned level,
set `ROC_WORLD_PARTITION=0` before launching Studio and retry. The old successful
level remains available. The optional native runtime plugin and workstation
Nanite mode, PCG adapter and approved procedural street props are documented in
[Native Unreal development](docs/NATIVE_UNREAL.md).

## 4. Development rules

- One continuous geographically mapped world, starting with Liberty Pole. Preserve roads, positions, footprints, available LiDAR heights, navigation, collision, existing reviewed facades and landmarks. Some source geometry is missing or estimated.
- Use free, licensed existing assets first. Photo-guided appearance is an approximation, not a unique reconstruction. Do not fake photo coverage or claim exact likeness.
- Optional photographic reconstruction and hand modeling are for landmarks and later refinements; they are not prerequisites for the normal Unreal build.
- No paid APIs, automatic purchases, private data uploads or committing generated assets/credentials. Mapillary images and derived features stay local. Review source rights before any distribution.
- Keep browser gameplay, offline world, update/rollback and legacy exports working. Do not expand until the starting block is reviewed.

## 5. Status and troubleshooting

The generated map is under /Game/ROCGenerated. Studio reports actual asset matches and photo-guided matches. The local world directory contains unreal-builds/<build>/ue5/asset-matching.json and unreal.log. When available, ROC renders up to 24 local asset previews per build and compares them to actual Mapillary facade crops; it reuses cached previews and falls back to base-color textures or geometric matching. A visual match is not proof of correct architecture. The current visual matcher uses lightweight pixel features by default; optional offline OpenCLIP requires a local checkpoint. Bounded modular facade overlays are supported for orientation-reviewed local panels; automatic generalized modular assembly is not yet a validated feature.

For reference photographs, open Collected images and select Mapillary source photo (separate from NYS aerial images). The optional photo-texture refinement tab applies stricter quality checks and is not the normal build. Asset matching accepts partial projected views and tightly forward-facing approximate references when calibration is unavailable; it never treats them as verified textures.

If matching is poor, confirm assets are installed in a recognized content folder, inspect the report and add suitable licensed assets. If photos are unavailable, check the token and cached reference coverage. Set ROC_VISUAL_OFFLINE=1 before launching Studio to skip new photo downloads; set ROC_VISUAL_MATCH=0 for the original name/style/geometry matcher, or ROC_ASSET_MATCH=0 for a baseline build without matching. On integrated GPUs Studio uses reduced Unreal lighting settings for play; higher visual quality needs suitable hardware.

The browser build (Play Browser Build) and the classic street test remain available. Cesium preview is a separate online tool, not the offline game or a source for extracting Google imagery.

## 6. Developer reference

- [AGENTS.md](AGENTS.md) — single source of agent development rules.
- [Shared world and browser builds](docs/SHARED_WORLD.md) — one world, two renderers; catalog editing; what is approximate.
- [Unreal asset matching](docs/UNREAL_ASSET_MATCHING.md) — setup, visual matching, limitations and validation.
- [World pipeline](docs/WORLD_PIPELINE.md) — geographic acquisition, snapshots and exports.
- [Roadmap](docs/ROADMAP.md) — development stages.
- [Creative bible](docs/CREATIVE_BIBLE.md) — original identity and gameplay direction.
- [Optional photographic refinement](docs/SPAWN_BLOCK_PHOTOREALISM.md) — separate workflow.
- [RealityScan pipeline](docs/REALITYSCAN.md) — photogrammetry job, hardware limits, quality gate and measured results.
- [Historical Studio reference](docs/LEGACY_STUDIO_REFERENCE.md) — archived details; not current instructions.

Run python -m unittest discover -s tests -v and the JavaScript suites in .github/workflows/tests.yml before merging changes. Verify real Unreal builds on Windows separately; CI cannot establish visual fidelity.

Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Respect attribution and separate licenses for other datasets, photos and assets.


### Optional CPU facade pilot

[Orthofacade Liberty Pole pilot](docs/ORTHOFACADE.md): generate and review real photographic wall candidates without RealityScan or a GPU. This does not automatically replace existing game assets.
