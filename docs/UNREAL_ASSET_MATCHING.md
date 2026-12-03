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

## Validation
Use the normal native Build after updating, then inspect ue5/asset-matching.json
and the actual level. Verify geographic alignment, collision, original evidence,
photo provenance and matched street views. No expansion until owner review.
Automated synthetic tests do not validate live Mapillary or Unreal rendering.
A legacy retry uses its existing manifest; run a fresh Build to collect visual
evidence. ROC_VISUAL_MATCH=0 disables photo comparison, while ROC_ASSET_MATCH=0 disables all matching for troubleshooting.
