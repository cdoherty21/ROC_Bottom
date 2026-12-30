# Generic anatomical character templates

These two generic original character templates use MakeHuman's CC0 system mesh, morph targets, default skeleton weights, garment proxies, hair, brow and skin assets, warped to the existing Quaternius humanoid bind skeleton. The source models are **not** intended to depict any identified person. See LICENSE.CC0.md for the asset license. No private character photos, likeness-derived models or personal appearance notes were used.

Sources:
* MakeHuman system assets: https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip — CC0 1.0; source licensing https://static.makehumancommunity.org/about/license.html and https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md
* MakeHuman Community bodyparts05 CC0 pack: https://files.makehumancommunity.org/asset_packs/bodyparts05/bodyparts05_cc0.zip — WDG scruffy beard proxy, reshaped and recolored.
* MakeHuman core mesh and targets: https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data — CC0; no MakeHuman program code redistributed.
* Quaternius Universal Base Characters: https://quaternius.com/packs/universalbasecharacters.html — CC0 1.0; unchanged 65-bone skeleton and inverse binds. Existing Universal Animation Library CC0 clips retained.
* Eye texture generated mathematically by our own converter; generic, not a photographed iris. Source clothing and skin maps have been resized for web use.

Rebuild: supply the original CC0 source data under `face_source/data`, `face_source/proxies`, `anatomy_source/default.mhskel`, `anatomy_source/default_weights.mhw`, and `assets/characters/Superhero_{Male,Female}.glb`; install NumPy and Pillow and run `python tools/characters/build_native.py SOURCE_DIR models/people`. Generated GLBs include the complete bind skeleton, weights and external local textures. Two native templates only, for matching player/casual named characters; diverse crowds, special outfits and unavailable models keep the established character path. This is an anatomical visual prototype, not a full facial-animation system or a photorealistic likeness.
