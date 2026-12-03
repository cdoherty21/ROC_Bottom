# ROC Bottom Unreal preview

The existing Cesium Google Photorealistic 3D Tiles level can serve as an online visualization during personal evaluation. Keep the downloaded ROC Engine world and existing offline browser game separate. The native Unreal gameplay world will use independent geometry from ROC Engine exports and other licensed assets.

## First playable preview

1. In Unreal, save the current Cesium level as `ROC_Downtown_Preview` (File > Save Current Level As).
2. Open the Content Drawer. Choose Add > Add Feature or Content Pack > Third Person > Add to Project. The standard template adds character and input assets.
3. Open Edit > Plugins. Enable Python Editor Script Plugin, then restart Unreal. Reopen the saved preview level.
4. Update the ROC Bottom repository through ROC Studio's Update and restart.
5. In Unreal, choose Tools > Execute Python Script. Browse to the repository's `tools/roc_cesium_preview.py`.
6. Save the level again. Press Play, click the viewport, then test WASD and mouse or gamepad. Stop with Escape.

The script places the original test deck and Epic template character at ROC Engine's existing Liberty Pole spawn coordinates (-77.6047, 43.1573). The deck is an intentionally elevated 40 m square at a provisional ellipsoid height of 250 m. It supports the player while the visual layer streams. The deck is not a reconstruction of the street. If the character doesn't accept input, check that Auto Possess Player is Player 0 and that the Third Person content pack imported successfully.

Rerunning the script repositions its two tagged actors rather than duplicating them. It does not change the Cesium origin, token or underlying ROC Engine data. Loaded template Landscape and LandscapeStreamingProxy actors are hidden and their collision is disabled in this preview level; they are preserved and can be restored with Undo before saving. The editor-only visibility change is temporary, so rerun the script after reopening if needed. The raised deck is an aerial walking test, and its height can be adjusted by editing DECK_HEIGHT_M in the script. It disables collision on the Google tiles actor in this preview so that physics rely on independent geometry.

## Next: native streetscape

After testing the preview, create an empty level named `ROC_Downtown_Gameplay`. In ROC Studio run the downtown Blender/UE5 export, open its UE5 folder, and execute `roc_import_ue5.py` in the empty level. Add a directional light and sky light if needed. Next execute `roc_native_playtest.py` from the same exported folder. It uses the exported spawn location and terrain height to place the controllable character. Save and Play. The export needs a fresh run to include the spawn metadata and new script.

The independently exported terrain and buildings provide collision. Align the ROC Engine projected coordinate system and LiDAR vertical datum to the Cesium reference frame before overlaying any independent geometry in a preview. The native export path still needs in-editor validation. GPS and vehicles are later steps.

Keep required Cesium/Google attribution visible. Google's Map Tiles API is for visualization and restricts extraction, derived models and offline use; Cesium ion Community is for personal evaluation. See [Google policies](https://developers.google.com/maps/documentation/tile/policies) and [Cesium pricing](https://cesium.com/platform/cesium-ion/pricing/). Do not publish or commit credentials or downloaded tile content.

Reference: [Cesium controller setup](https://cesium.com/learn/unreal/unreal-custom-controllers/).
