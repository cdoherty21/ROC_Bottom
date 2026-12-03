# Unreal asset matching — active native workflow

Follow the root README for installation and daily use. Keep Liberty Pole selected.
Add free licensed assets to the connected Unreal project through Fab/Content Browser.
Supported folders: CitySample, CitySampleBuildings, Megascans, Quixel and ROCAssetLibrary.
Never move uassets in File Explorer or commit downloaded content. Record license and source.

## Matching
Existing Mapillary cache and saved credentials are reused. The native build requests
only a bounded batch of missing authorized images. Camera direction, wall geometry,
mapped occlusion and the existing calibrated projection are used to select lower-facade
crops. The image features are cached by photo hash, calibration and wall geometry.
Only descriptors and source records are passed to Unreal. No automatic photo textures.

Temporary isolated Unreal scene captures render local assets, then the normal ROC
Python interpreter computes color and edge features. Candidate previews are cached
by project content fingerprint and optional model checkpoint. The matcher ranks
visual similarity, retaining the existing dimension constraints, collision and
protected evidence. If captures are unavailable, the previous matcher remains active.
By default no additional Python dependencies are required. Optional OpenCLIP:
install a compatible CPU torch and open_clip_torch in the ROC interpreter and set
ROC_CLIP_CHECKPOINT to an existing compatible local checkpoint (ROC_CLIP_MODEL
defaults to ViT-B-32). No model is downloaded by this code.

## Curated modules
Only static meshes in /Game/ROCAssetLibrary named SM_ROC_FacadePanel_<style>...
are eligible. Use local X as panel width, Y as thickness (positive Y outward),
Z up; width 1–12 m, thickness 1–40 cm, height 2–6 m. For simple measured rectangular
buildings, a photo-ranked panel may be repeated along all four walls with bounded
scaling. The original shell remains the collision authority. General automated
assembly of arbitrary modular packs is not implemented; review panel orientation
and visual overlap in the native map. No verified landmark or photo/scan is overwritten.

## Safety and review
Set ROC_VISUAL_MATCH=0 before Studio startup to disable the new visual enhancement;
ROC_ASSET_MATCH=0 disables all native asset matching. Existing browser play and
world data are unchanged. Retry reuses a completed stage; fresh build updates photo
evidence. See ue5/asset-matching.json for source IDs, scores, preview count, errors
and fallback status. A score is unverified; compare screenshots and collision
before expansion. The Windows native capture and actual provider access require
local testing. No paid services or automatic asset pack installation.
