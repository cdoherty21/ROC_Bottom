# Humanoid character rig integration

## What runs in the browser
The default remains the existing Quaternius CC0 humanoid/Universal Animation Library, falling back to the stock mannequin or procedural Connor when assets are unavailable. The controller blends available in-place idle, walk, jog and sprint clips according to speed, preserves game movement/collision, blends existing scripted vehicle-entry and seated states, and uses the existing two-bone terrain planting and shoe-sole correction. Sparse clip packs no longer crash when a requested gait or optional state is absent. Skin/eye materials retain their textures and nonmetallic PBR response; this is not photorealistic subsurface scattering. The controller also supports deterministic, asynchronous blinking **only when** the model has compatible eyelid morphs, and modest eye movement only with recognized eye bones. The currently bundled Superhero Male/Female GLBs do not supply eyelid morph targets or eye bones, so actual blinking and eye movement require a compatible upgraded rig; head look and breathing still operate. No facial rig or MetaHuman is bundled. Existing breathing/head-look/lean layers remain additive, with their original poses restored before the next mixer update.

`characters.json` schema version 1 is optional; matching `characterId`, name or alias applies the motion profile to existing human actors. It never changes gameplay physics and does not put quadrupeds onto biped rigs. Unknown actors use default animation profiles. This is animation support, not an automatic character-creation or cinematic facial-capture pipeline.

## Opt-in GLB workflow
1. Export a single licensed, self-contained GLB with skinned mesh, properly weighted rig, textures and clips baked to **that same rig**. Blender/mocap retargeting happens before export. Use Y-up meters, rest pose validated, root movement baked in-place. Do not remove vertical pelvis movement that is actually part of the gait.
2. Store an explicitly public game-ready GLB as `mocap/rigs/browser-character.glb` (not raw reference video, source rig or private captures).
3. Set `mocap/rigs/browser.json` to:

```json
{
  "schemaVersion": 1,
  "url": "/mocap/rigs/browser-character.glb",
  "heightM": 1.78,
  "forward": "+z",
  "rootTranslationTracks": ["root.position"],
  "clipMap": {
    "Idle_Loop": "Idle",
    "Walk_Loop": "Walking",
    "Jog_Fwd_Loop": "Jogging",
    "Sprint_Loop": "Sprinting",
    "Sitting_Idle_Loop": "Sitting",
    "Driving_Loop": "Driving"
  }
}
```

Clip names must be real names in the GLB (do not reuse the same clip for two states). The browser resolves common Mixamo, UE-style and current bone naming conventions to the procedural layer, but never pretends different skeleton rest poses are interchangeable. Alias-only matching cannot replace actual retargeting. The custom GLB opt-in affects the shared biped game rig; leave unset to keep the current composable actor wardrobe and distinctive appearances. Missing or rejected custom content keeps the standard character assets. Only this public manifest and its one GLB are copied by the Pages builder or served locally; other mocap folders are not exposed.

## Unreal Engine 5 migration
- Import the Blender-baked FBX animation against the exact target skeletal mesh. Keep UE centimeters, Z-up and the chosen forward axis, verify scale, bind pose and root translation on import. Do not rename random bones to force a match.
- In UE create IK Rig assets for the source and Manny/Quinn target, set the retarget root (pelvis), define matching spine, neck/head, arm and leg chains; align the source T-pose to target A-pose before exporting retargeted Animation Sequences.
- Create an Animation Blueprint on the target skeleton. A speed-driven 1D Blend Space can mirror the walk/jog/sprint bands; use state transitions for jump, seated/vehicle, and noncombat interaction. Keep body motion in-place unless the gameplay movement component deliberately consumes authored root motion. Match gait speed and ground contact in engine rather than treating the browser approximation as exact.
- Apply Control Rig or IK Rig leg goals after the locomotion pose if terrain planting needs refinement. For a MetaHuman, use an official compatible body rig, retarget and configure its actual face rig separately; no synthetic facial controls, skin shaders or MetaHuman assets are supplied by this pipeline.
- Verify feet on a curb, forward axis, remaining root travel, silhouettes, hand placement and animation transition timing with the actual selected skeletal mesh before replacing browser defaults.

Primary references: [Epic IK Rig retargeting](https://dev.epicgames.com/documentation/en-us/unreal-engine/ik-rig-animation-retargeting-in-unreal-engine), [Retargeting bipeds](https://dev.epicgames.com/documentation/en-us/unreal-engine/retargeting-bipeds-with-ik-rig-in-unreal-engine), [Fix foot sliding](https://dev.epicgames.com/documentation/en-us/unreal-engine/fix-foot-sliding-with-ik-retargeter-in-unreal-engine). Actual UE5 execution requires the target rigs/project in Unreal; browser success does not establish that.

Unit regression: `node tests/test_character_rig.mjs`.
