# ROC Bottom CC0 visual game props

Initial three retrieved 2026-12-29 from three individual Quaternius entries on Poly Pizza. All three entry pages identify Quaternius, August 26, 2021, FBX/GLTF and CC0. License: https://creativecommons.org/publicdomain/zero/1.0/. CC0 permits commercial redistribution and adaptation. These are decorative digital game props, not functional engineering or fabrication designs. No fees paid or account required.

| File | Source | Original download | Bytes | Triangles | SHA256 |
| --- | --- | --- | ---: | ---: | --- |
| pistol.glb | https://poly.pizza/m/J3i9KDQ3kt | https://static.poly.pizza/f5a88c73-af97-49ca-8650-4bde579d2f80.glb | 53776 | 968 | 4622ab2909aa0f4e88b74a13f52f9e28183a6ff5fca5896fc7e98d44008f2148 |
| rifle.glb | https://poly.pizza/m/Bgvuu4CUMV | https://static.poly.pizza/9a0e478c-de82-4773-9b70-a0219bb0057c.glb | 133980 | 1930 | a6b90047927c65d0026bb19b5d4625b5ed3270e4ea5e39619cc50f0770aa6259 |
| shotgun.glb | https://poly.pizza/m/ZmPTnh7njL | https://static.poly.pizza/f71d6771-f512-4374-bd23-ba00b564db68.glb | 55352 | 978 | 128a0075192f82582e2e2acc363108cabcb32335086f16b1fa2f5e1186b2ff43 |

Initial three total 243,108 bytes; 3,876 triangles. Sizes and hashes above refer to the source files. Source previews visually checked for modern stylized appearance. These are not photorealistic assets.


## Additional Quaternius imports

Poly Pizza lists each original below as Public Domain (CC0 1.0). Downloads link to the unmodified originals. Slot names describe gameplay. Silhouettes are approximate, especially the compact SMGs, bullpup and scoped rifles. Hashes are pinned in tests/test_pistol.mjs.

| Slot | Original | Download |
| --- | --- | --- |
| mp5 | [Submachine Gun](https://poly.pizza/m/7ehatxr7FY) | [GLB](https://static.poly.pizza/fb8ae707-d5b9-4eb8-ab8c-1c78d3c1f710.glb) |
| uzi | [Submachine Gun](https://poly.pizza/m/nsP3JukU73) | [GLB](https://static.poly.pizza/100fd5db-d5e8-4db7-8ad3-9a96cc217e56.glb) |
| m82 | [Sniper Rifle](https://poly.pizza/m/i65hEldsw6) | [GLB](https://static.poly.pizza/2def4aa0-1f3a-40dd-aa92-0661ce39ae50.glb) |
| ak | [Assault Rifle](https://poly.pizza/m/K2lXTYFSLC) | [GLB](https://static.poly.pizza/b3e6be61-0299-4866-a227-58f5f3fe610b.glb) |
| m24 | [Sniper Rifle](https://poly.pizza/m/ASOMZIErq3) | [GLB](https://static.poly.pizza/f03e21b7-e3b7-49fd-b47d-d1908649fcee.glb) |
| eagle | [Pistol](https://poly.pizza/m/52kQzphmeF) | [GLB](https://static.poly.pizza/7a31b522-5632-41d9-8274-031795af5d8d.glb) |
| famas | [Bullpup](https://poly.pizza/m/iKAlIbHUFD) | [GLB](https://static.poly.pizza/44e99086-b803-4f8f-b1e4-302068cff16a.glb) |
| r870 | [Shotgun](https://poly.pizza/m/DcNE0HVdW8) | [GLB](https://static.poly.pizza/032e6589-3188-41bc-b92b-e25528344275.glb) |
| 1911 | [Pistol](https://poly.pizza/m/Jyn9qex4ba) | [GLB](https://static.poly.pizza/3b53f0fe-f86e-451c-816d-6ab9bd265cdc.glb) |
| revolver | [Revolver](https://poly.pizza/m/9C26wSpMS0) | [GLB](https://static.poly.pizza/9e728565-67a3-44db-9567-982320abff09.glb) |
| compact | [Shotgun Short Stock](https://poly.pizza/m/MHv3uOV6ja) | [GLB](https://static.poly.pizza/08f27141-8e64-425a-9161-1bbd6956dfca.glb) |
| aks | [Assault Rifle](https://poly.pizza/m/fpLucho45C) | [GLB](https://static.poly.pizza/db2d564c-63b2-4316-a89e-0f7d7a2416c9.glb) |
| scout | [Sniper Rifle](https://poly.pizza/m/XCIC2Ae4Rb) | [GLB](https://static.poly.pizza/701c17ec-1b9b-4091-8c8b-54ed125078b9.glb) |

## ROC Bottom material pass

The shipped GLBs are CC0 adaptations with beveled edges, weighted normals, baked contact shading, grain textures and revised material finishes. The test hashes refer to the shipped files. To reproduce, use the twelve source GLBs from commit 225d25b in a separate directory, keeping their filenames. Add the four original downloads for revolver, compact, aks and scout, named after their slots. The Blender pass separates existing mesh islands for magazine and slide animation. Run from the project root in Blender 4.3.2.

```sh
blender -b --python-exit-code 1 -P tools/finish_weapons.py -- /path/to/originals models/weapons
```
