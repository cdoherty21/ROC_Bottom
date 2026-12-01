# ROC Bottom
**It's all downhill from here.**

A planned photorealistic, 1:1 open-world recreation of Rochester, NY and Monroe County, with original satirical humor. This repository currently contains **ROC Studio v0.1**, a lightweight geographic development prototype, not a playable game.

## Run on Windows
Install Python 3.10+ and Git if needed. Open PowerShell and run:

```powershell
cd "$HOME\Documents"
git clone https://github.com/cdoherty21/ROC_Bottom.git
cd ROC_Bottom
powershell -ExecutionPolicy Bypass -File .\INSTALL.ps1
.\START-ROCBOTTOM.cmd
```

The application opens at http://127.0.0.1:8765. Click **Import Rochester pilot** to request a small Park Avenue-area map. Internet is required for the first import; the successful map is cached locally and can be reopened offline. Use mouse drag, wheel zoom, 2D / 3D preview and click a building to inspect its data. The tilted preview is an extrusion illustration, not photogrammetry or true 3D gameplay.

If the source is unavailable, the app shows an error; it does not substitute fictional data. Try later. The map does not auto-refresh. Stop with Ctrl+C in the console window. Restart using START-ROCBOTTOM.cmd.

## Update
Close the app, run `powershell -ExecutionPolicy Bypass -File .\UPDATE.ps1`, and relaunch. Updates preserve local cached data. If you already have a checkout, do not clone again.

## Current scope
- Python standard-library local server and HTML Canvas interface (no pip installs).
- Small bounded OSM ways import, roads/building footprints, estimated heights, provenance and appearance status.
- Local atomic cache, 20 MiB response cap, 250 MiB pilot cache budget, 15-minute refresh cooldown.
- Unit tests: `python -m unittest discover -s tests -v`.
- CI runs lightweight tests only. No automatic paid services or county-wide requests.
- NYS GIS, terrain, real facade imagery, photogrammetry, Unreal Engine, player movement, traffic, missions and commercial packaging are future phases.

Read [development roadmap](docs/ROADMAP.md) and [agent handoff](AGENTS.md). All map data is local; do not commit private assets or credentials. Map data © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright). Check all source rights before distributing derived assets. The game will have original characters, content and local satire; no copied Rockstar assets.
