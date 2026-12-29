# ROC Bottom weapon imports

Put the assets directly in `models/weapons/` at the repository root. Use one of the filenames below with either **.glb** or **.fbx**. A valid GLB wins when both exist. These names are case-sensitive.

| Weapon | File stem | Weapon | File stem |
|---|---|---|---|
| Trail Revolver | revolver | Short Stock 12 | compact |
| AKS-47 | aks | Scout Rifle | scout |
| Glock 17 | pistol | M4 | rifle |
| Mossberg 590A1 | shotgun | Remington 870 | r870 |
| M1911 | 1911 | Desert Eagle | eagle |
| Uzi | uzi | MP5 | mp5 |
| Vector | vector | M249 | m249 |
| AK-47 | ak | SCAR-H | scar |
| FAMAS | famas | FAL | fal |
| M24 | m24 | Barrett M82 | m82 |
| M79 | m79 | Foam Dart Pistol | dart |
| Paintball Marker | paint | Lake-Effect Launcher | snowball |

## Export from Blender

1. Model at real scale in metres. Put the origin at the grip where the right hand closes, with that point at the world origin. Apply rotation and scale. Remove unused cameras and lights.
2. In Blender point the barrel along **+Y**, with **+Z up**. Export with glTF **+Y Up** enabled or FBX **-Z Forward, Y Up**. The imported model should point along **-Z**, with **+Y up** and **+X right**. Check the result with a side view if the source file already contains axis correction.
3. Prefer binary glTF with embedded textures and no Draco or KTX2 compression. For FBX, export a mesh with embedded textures. The loader reads FBX unit metadata. External textures may also sit alongside the model using lowercase letters, digits, underscores and hyphens with png, jpg, jpeg or webp extensions.
4. Optional separate rigid child objects named `Magazine` and `Slide` follow the existing reload and slide motions. A single mesh works without these parts. No skeleton or baked animation is required.
5. Include only models and textures you may redistribute publicly. Commit those files and any required attribution. The Pages build copies these assets, generates the index and changes the release version. For local testing rerun `node tools/cloud.mjs serve` after adding assets. Reload the game after rebuilding.

## Fit to the hand

Edit [weapon_config.js](../../weapon_config.js). The first three arguments are the filename without the extension, default muzzle distance and sight height in metres. Supply overrides in the fourth argument. For example, replace the M4 row with this starting point and adjust for your asset.

```js
m4: mount('rifle', .555, .143, {
  positionOffset: [0, .005, -.01],
  rotationOffset: [0, 0, 0],
  scale: 1,
  muzzlePoint: [0, .065, -.555],
  aimPoint: [0, .143, 0],
}),
```

The right-hand socket is the reference frame. Position offsets move the whole assembly, including both markers. Rotation offsets are XYZ degrees and scale is a uniform multiplier on the imported model. After correcting the model, enter marker coordinates in metres relative to the grip in the corrected axes. The game creates the markers. Put `MuzzlePoint` at the barrel exit and `AimPoint` on the sight line near the rear sight. The camera centres this point while aiming.

The game preloads available assets and caches the mounted assemblies. Missing or unreadable files get a single neutral placeholder. Check the browser console for load errors. The wheel photos are separate from the held models.
