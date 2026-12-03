# Asset-first Liberty Pole playtest

The owner chose realistic approximations from existing free Unreal assets instead of
reconstructing every real building. Keep the existing geographic snapshot, spawn,
roads, terrain, collision and reviewed imagery. No paid services or downloads by code.

## Once per Unreal project

In Epic Games Launcher/Fab, claim the free City Sample Buildings pack:
https://www.fab.com/listings/008fe959-5511-428e-93bd-f99b1179f6d5
Add it to the connected ROC Bottom Unreal project. If its assets use an unfamiliar
folder name, migrate or move compatible licensed assets into Content/ROCAssetLibrary
using the Unreal Content Browser (never move uassets in File Explorer). The matcher
also recognizes CitySample, CitySampleBuildings, Megascans and Quixel folders.
The pack contains modules, not necessarily complete building prefabs.
No assets are bundled by ROC or fetched automatically. Keep source/license records
and only install assets whose license allows this project.

## Normal workflow

1. Update and restart ROC Studio. Keep Liberty Pole selected.
2. Save and close Unreal. Play → Unreal Engine · Liberty Pole → Build in Unreal.
3. Play the new generated level. Inspect the spawn and nearby buildings.
4. For troubleshooting, inspect the local build's ue5/asset-matching.json and unreal.log.
   The Studio completion message reports actual matches, not photorealism.

The matcher uses local asset registry class/name information and OSM building material
tags when present. For estimated buildings it tries compatible full-building static
meshes only for simple rectangular footprints with LiDAR heights, no named landmark,
no reviewed photos/scans, and no known roof profile. Reject dimensions outside ±15%;
align pivot, orientation and ground height. Retain the geographic shell as collision.
If no compatible prefab exists, try an existing facade material on the original mesh.
If no suitable material exists, retain the original. Verified/reviewed assets are
preserved. Asset files are never modified. Rebuilds produce new maps, leaving the
previous playable map intact. Set ROC_ASSET_MATCH=0 before launching Studio to disable
matching for a troubleshooting build. A legacy retry stage without a matching manifest is
rebuilt once instead of silently bypassing matching.

Matching is heuristic, not AI vision; existing asset names may be ambiguous, material
UVs may need manual tuning and a rectangular bounding box does not prove that a
prefab's silhouette is correct. Modular mesh assembly, color matching from photos,
automatic asset pack installation, PCG graph generation and vegetation replacement
are NOT implemented in this change. The report distinguishes prefab matches, material
matches, preserved evidence, unmatched meshes and fallbacks; all are visually
unverified until reviewed in the real Unreal playtest. No claim of exact likeness.

## Acceptance

Run Python and JavaScript regression suites; test the connected Unreal project on
Windows, check report counts against the rendered scene, inspect collision and
building alignment from street level, and compare appearance to authorized references.
Do not expand before the owner approves the block. If no suitable asset is available,
add compatible licensed assets rather than mislabeling the fallback as successful.
