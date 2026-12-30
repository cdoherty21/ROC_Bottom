# Photographic broadleaf atlas

`broadleaf-photo.webp` is an original derived game texture using two CC0 source scans from ambientCG (Lennart Demes / ambientCG). Each downloaded source package was available without payment or account. Assets are public domain under CC0 1.0 (https://ambientcg.com/license).

| Source | Technique | Use |
|---|---|---|
| https://ambientcg.com/view?id=LeafSet016 | Surface Photogrammetry | Six individual oak-leaf silhouettes, Color and Opacity maps |
| https://ambientcg.com/view?id=LeafSet027 | Photometric Stereo | Two maple leaves, Color and Opacity maps |

Oaks and maples are representative broadleaf forms, not a claim that every individual inventory species was photographed. The source leaf photos are cropped, normalized to 128px cutouts, color-calibrated to the existing green summer crown, and placed on the deterministic existing twig pattern. The original fall and winter shaders still provide seasonal color and leaf loss. No new geometry, locations, trees, materials, draw calls, LOD distances, or tree species mappings are introduced. Keep the original needle atlas and every evergreen mip unchanged, except the final shared 1x1 mip. The WebP is 1024x512, quality 92 with lossless alpha, and about 135 KB. Asynchronous optional loading keeps painted art if the texture is unavailable. Source maps are not shipped wholesale.

The original renderer remains the same: mapped inventory + LiDAR dimensions, procedural trunk/branch geometry, and instanced near/far/distant leaf cards. This upgrade introduces photographic leaf surfaces and natural individual leaf outlines; it is **not** full-tree photogrammetry. A more detailed external sugar maple model from Tevy was reviewed but not adopted: compressed asset requires extra decoder/texture conversion and is not a verified visual improvement across current seasonal archetypes.
