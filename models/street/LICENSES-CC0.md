# GameAssets.co CC0 street art

Source: [Street Furniture by GameAssets.co: 20 Free CC0 City Props (GLB)](https://toolkitdigital.itch.io/street-furniture-free-cc0), GameAssets.co / ToolKit Digital, LLC. Acquired 2026-12-30 through the publisher's free ($0, no donation) download. The downloaded archive contains the following license:

> CC0 1.0 Universal
>
> The GLB files in this folder are dedicated to the public domain under CC0 1.0.
> https://creativecommons.org/publicdomain/zero/1.0/legalcode
>
> GameAssets.co, ToolKit Digital, LLC

Original archive SHA256: `bccf0bea952aaca07144eead71f52bc9c09ed0ddca749737fc021daad83aafdd`.

| Shipped filename | Original LOD2 filename | Triangles | Bytes | Source SHA256 | Shipped SHA256 |
|---|---|---:|---:|---|---|
| bench.glb | bench_lod2_web.glb | 1592 | 71608 | `91a1d775cfc3aeddfd0a820679a5d81dd61c9ea0dbe6e8a861b80fbf011ad29d` | `bcf83769f160a35690769cff4b55bd6912481a64298cdd8b57b674a667a07ea0` |
| hydrant.glb | hydrant_lod2_web.glb | 1654 | 74556 | `75f6c95b9478d144b6be35127f53cec04d6ad47ab8babc2f5aca2a9b92f32b24` | `8ada5bb059f48b94694a1fa0bcaaaffaf6115eb27e0c0f8ff261724c640de40c` |
| stop-sign.glb | stop-sign_lod2_web.glb | 480 | 54780 | `c738c1238ce06dbe92c069df55df1d71c8ff0560a796e2079ff6378a7f308fb0` | `e64f4d8fe9ef948b3e1cdb5670455cf23d3252083fd7ba5ce0206278e8c5272c` |

Only the three selected meshes are shipped (200,944 bytes total). The original WebP PBR textures and quantization are retained. Offline Meshopt decompression with `@gltf-transform/core@4.2.1`, `@gltf-transform/extensions@4.2.1`, `meshoptimizer@0.24.0` removes a runtime dependency: register the extensions and MeshoptDecoder, read the GLB, dispose its EXT_meshopt_compression extension, and write a GLB. This is an ordinary render-only adaptation; no raw additional pack contents are distributed.

The game fits the visual art to the existing ordinary fixture envelopes and transforms. Model type/style is representative, not a claim about the individual real-world fixture. Corridor-specific stone benches, lamp styles, existing signals, poles and curb hardware remain untouched. The original primitive fixture geometry is never discarded and is used for far instances and asset-load failure. The imported art uses the existing global close-detail cap (20 Low, 48 Auto) and does not delay startup, add placements, alter collider records, or change gameplay. To roll back, remove `loadSurveyArt()` from startup; far/base and procedural close fixtures resume unchanged.
