# Mapillary-guided asset matching

Follow [README](../README.md) for the only normal workflow. This document describes
the implementation and limitations.

## Local asset setup
Claim [City Sample Buildings](https://www.fab.com/listings/008fe959-5511-428e-93bd-f99b1179f6d5)
or install other licensed assets in the connected project. Recognized folders:
CitySample, CitySampleBuildings, Megascans, Quixel, ROCAssetLibrary. Move assets
using the Unreal Content Browser, never File Explorer. No assets are bundled,
purchased or downloaded by the matcher. A modular pack may have no complete prefab.

## Photo guidance
Each native Build reuses valid hashed cached Mapillary photos within the selected
chunks, uses the existing token for at most two missing chunk searches and 12
missing image attempts, and observes existing photo job state and disk limits.
Rate limit/access errors fall back to cached photos. Offline mode ROC_VISUAL_OFFLINE=1
prevents acquisition. Cache selection is bounded to 128 photos and 200 buildings.
The existing wall orientation, camera pose and mapped-wall occlusion checks rank
views. Calibrated lower-wall crops provide actual pixels. Partial in-frame projected views are also accepted; if calibration is missing, a tightly forward-facing non-panoramic image may supply a lower-confidence heading-based crop. The report records the method; ambiguous views, unsupported panoramas and mapped-wall occlusions remain excluded. Cars, people and moderate blur are not standalone reference rejection rules.
Camera height is assumed, and trees, vehicles and lighting can affect the match.
Source IDs, dates, creator, license and hash remain local.

Default visual comparison uses color histograms and directional texture features.
It is computer vision, not a trained semantic model. Optionally install torch and
open_clip_torch into Studio Python yourself and set ROC_OPENCLIP_CHECKPOINT to an
existing local compatible checkpoint (ROC_OPENCLIP_ARCH defaults to ViT-B-32).
No model is downloaded by this code. Missing packages/model errors fall back to
pixel features. Cached descriptors are model-specific and do not become textures.

## Unreal matching
Existing geometry and evidence safeguards apply before visual ranking. Complete
prefabs must pass the existing rectangular footprint and measured-height gates
and ±15% dimension checks. When the style is estimated, candidates from other
known style categories may be compared. Original geographic shell retains collision.
When prefab matching is not possible, material selection retains original geometry.

The matcher first attempts native orthographic base-color scene captures of up to
24 candidates per build, crops previews to the subject, and reuses locally cached
descriptors keyed by the installed content fingerprint and model checkpoint.
Temporary preview actors are removed. Capture errors fall back to actual exported
base-color texture pixels when supported. Up to 48 texture analyses per build;
cached texture descriptors are reused using local asset file metadata.
For better comparisons, optionally save a facade-facing PNG of a local asset in
the Unreal project's Saved/ROCAssetPreviews/<SHA256 of exact Unreal object path>.png.
No external visual assets are needed for this optional preview path. The native preview budget does not cover every candidate, and a material texture is not
equivalent to a building's visual silhouette. Unsupported exporters or missing
textures fall back to the existing name/style/size matcher. Source assets are
never modified. No raw Mapillary pixels are copied to the generated map by
this matching process.

The report distinguishes photo_prefab_match, photo_material_match, prefab_match,
material_match, preserved_evidence, unidentified_mesh and fallback. Scores
are heuristic, not confidence percentages or proof of likeness.
## Bounded modular facade assembly (optional)
For a library with known facade panels, create Saved/ROCAssetPreviews/facade-modules.json
inside the Unreal project. Its keys are exact Unreal StaticMesh object paths and
values have style (brick, stone, concrete, glass, house) and front (+Y or -Y).
Only add orientation-reviewed complete facade panels, with local X width, Y depth
and Z height. Example entry:

```json
{"/Game/ROCAssetLibrary/SM_BrickFacade.SM_BrickFacade":{"style":"brick","front":"-Y"}}
```

A measured rectangular building with usable wall evidence may receive visually ranked
panel overlays after a prefab fails. Panel depth must be at most 35 cm, grid scale
within ±15%, no more than 24 panels per wall and 200 per build. The original shell
and collision remain. Panels are visual-only and offset from the wall; inspect for
clipping, door blockage in appearance, and duplicated trim. Missing or unapproved
module orientations fall back to the original material path. Generalized automatic
kit assembly, architectural semantic detection and exact color adaptation are
not implemented. The report includes photo_modular_match for this opt-in path.

## Streetscape: curbs, street surfaces, street lights and trees
The City Sample **Buildings** pack contains building kits, rooftop kits, building-mounted
props and surface textures, but no road meshes, street lights, traffic signals or trees
(those ship only with the full City Sample project). The native build therefore uses:

- **Street surfaces**: carriageway and parking use the pack's damaged-concrete albedo and
  normal darkened to asphalt; sidewalks use its dirty concrete; curbs its grey granite
  (`tools/roc_pbr_materials.py`, `LIBRARY`). Without the pack the flat colours remain.
- **Curbs**: `world_streetscape.curbs` traces every sidewalk/carriageway edge; Blender lays a
  0.30 m granite curb module along it and raises the sidewalks 0.15 m above the road.
- **Street lights**: one generated pole-and-arm module repeated every 30 m along the curbs,
  0.6 m onto the sidewalk with the arm over the road (`world_streetscape.lamps`). Positions
  are a regular pattern, not surveyed fixtures.
- **Trees**: LiDAR detections over the carriageway move to the curbside tree pit (1.3 m behind
  the curb) when the correction is at most 4.5 m, otherwise they are dropped; trees against
  buildings are dropped and pushed crowns merged (`world_trees.py`). Detail chunks are settled
  once when read (raw detections kept in `trees_raw`), so the browser game and exports agree.
  Generated trees have a clustered crown; species remain unknown.
- **Library props** (`tools/roc_streetscape.py`): if the Unreal project has installed street
  light or tree meshes (for example from the full City Sample or Megascans), each chunk's
  generated module is replaced by one actor per listed position (manifest `props`), scaled to
  an 8 m light or the measured tree height. Selection is by asset name, so review the level;
  `ROC_LIBRARY_PROPS=0` keeps the generated modules. The report is `ue5/streetscape.json`.
  When `ROC_NATIVE_STREETLIGHT` is set (see [native Unreal](NATIVE_UNREAL.md)), that explicitly
  chosen streetlight wins: the generated lamp modules are removed and no lamp is picked by name.
  Without any installed tree library the build may pick the PCG plugin's sample tree
  (`/PCG/SampleContent/...`, shipped with the engine); review its scale and look.

Matching the full City Sample's look also needs its road kit, decals, traffic signals and
vegetation, which must be claimed on Fab and added to the project by the owner.

## Validation
Use the normal native Build after updating, then inspect ue5/asset-matching.json
and the actual level. Verify geographic alignment, collision, original evidence,
photo provenance and matched street views. No expansion until owner review.
Automated synthetic tests do not validate live Mapillary or Unreal rendering.
A legacy retry uses its existing manifest; run a fresh Build to collect visual
evidence. ROC_VISUAL_MATCH=0 disables photo comparison, while ROC_ASSET_MATCH=0 disables all matching for troubleshooting.

## Twinmotion material-first and Sibley

1. In Twinmotion, create a small material sample scene: apply licensed brick, stone,
   asphalt, concrete, opaque glazing and roof materials to separate objects.
   Only use materials whose terms permit your intended Unreal game use. A download
   or export does not by itself establish distribution rights.
2. Export the scene as Datasmith and import into the connected Unreal project
   (UE 5.4 or newer) using Epic's supported workflow:
   https://dev.epicgames.com/documentation/en-us/twinmotion/twinmotion-to-unreal-engine-workflow
3. Use Unreal Content Browser to move approved material assets (with dependencies
   retained) under /Game/ROCAssetLibrary/Twinmotion/. Name the materials descriptively,
   e.g. MI_Brown_Roman_Brick, MI_Aged_Limestone, MI_Asphalt. The exact folder is
   opt-in; do not copy restricted cache files, raw assets or credentials to GitHub.
4. Save assets, close Unreal and run the regular ROC Studio Build in Unreal.
   The matcher attempts eligible local materials before generic kits/prefabs.
   Existing reviewed facades, scans, other protected landmarks, aerials, vegetation,
   markings and collision remain untouched. Only safe opaque non-emissive standalone
   materials pass the existing graph check; complex Datasmith graphs and translucent
   glazing may be rejected. In that case author an appropriate standalone material
   in Unreal from licensed texture maps; do not bypass the safeguard.
5. Inspect asset-matching.json for twinmotion_materials_available, the per-building
   twin_materials slot/role/asset records, twinmotion_street_overrides and
   sibley_profile_found. Set ROC_TWIN_MATERIALS=0 before Studio launch to disable
   the material-first path. A fresh build (not Retry import) is needed for new geometry.

Sibley is recognized only from explicit mapped building names, not guessed nearby
footprints. The estimated facade has brown Roman brick, a stone ground-floor band,
cornice and wider window bays extending up the mapped shell. Its mapped height,
outline and collision are preserved; source: https://www.sibleysquareroc.com/sibley-square-rochester-ny/history.
The clock tower, exact window layout, stone detailing, current storefronts, material
UV scale and color need matched-view review. Copper belongs only on the clock tower,
not the flat roof. No guessed tower mesh or coordinates are inserted. If the
snapshot does not include a named Sibley building in the selected chunks, the report
will say so; do not expand the world or relocate the spawn automatically.
The profile is a partial approximation, not a finished landmark.
