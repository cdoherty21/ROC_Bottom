# ROC Bottom: Free Local Video-to-Animation Lab

A reusable two-stage pipeline stored in this repository. The goal is rapid editable
first-pass motion, not a replacement for studio-quality multi-camera mocap.
No subscription, inference API, cloud render, paid plugin, or API key.

## One-time Windows setup

Install free [Python 3.12 (64-bit)](https://www.python.org/downloads/) and
[Blender](https://www.blender.org/download/) (the retarget tests use Blender 4.3.2;
4.3+ with the FBX and BVH import/export operators is recommended). From the ROC Bottom checkout:

```powershell
git pull
.\tools\mocap\setup.ps1
```

This creates a separate virtual environment in `mocap/.venv` and installs pinned
packages from `tools/mocap/requirements.txt`; it does not alter the game's dependencies.
The first extraction downloads the official free pose model (or supply `--model`).
All subsequent extraction and retargeting can run offline with `-Offline`.
No clips are sent to a third-party service. See Google's [Pose Landmarker documentation](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker)
and [BaseOptions accelerator documentation](https://developers.google.com/edge/api/mediapipe/python/mp/tasks/BaseOptions).

**GPU:** MediaPipe Python currently documents GPU delegate support on Ubuntu, not
native Windows. The Windows launcher uses CPU, including on laptops with an Intel
integrated GPU. On a compatible Ubuntu machine `--delegate gpu` explicitly tries
the GPU without silently switching to CPU. GPU acceleration is not benchmarked here.
Blender's skeletal bake is local CPU work, not a GPU render.

## Folder structure and priorities

```text
mocap/
  input/
    locomotion/    # 01
    combat/        # 02 (fictional game poses and animations)
    parkour/       # 03
    npc-idles/     # 04
  rigs/
  models/          # downloaded free pose model, local only
  work/            # per-run BVH and capture diagnostics
  output/          # per-run profiles and FBX reports
  animations/      # reviewed rights-cleared small files to version in GitHub
tools/mocap/       # runnable scripts, tests, profiles, pinned requirements
```

Place trimmed, constant-frame-rate MP4s showing **one full character** (head, hips, feet
and hands when possible) in the four input folders. Keep camera movement minimal,
avoid cuts, overlapping characters and cropped feet. A stationary or fixed side/three-quarter
camera is preferable. Use only your own or licensed footage. Audio is ignored.

The launcher processes locomotion, combat, parkour, NPC idles, then any other folders
or loose clips. It creates a fresh job for each run and a `run_manifest.json` with
success/failure codes, so a failed extraction cannot accidentally retarget an older file.
An error is reported even if other clips succeed.

## Target rigs

**Quaternius / existing ROC Bottom:** The current browser uses the 65-bone Quaternius
Universal Base Characters/Animation Library skeleton in `humanoid.js`. Use an actual
armature asset such as the project's pinned CC0 `Male_Peasant.glb` (the free pack in
[world_props.py](../world_props.py)). Its canonical source is the author's
[Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)
and [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html).
The project already has a pinned CC0 asset used by the game:

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/Dallolz/moorfall-assets/1e83864f55ff8646e929ac9b73faa75df29161de/outfits/Male_Peasant.glb" -OutFile "mocap\rigs\Male_Peasant.glb"
Get-FileHash "mocap\rigs\Male_Peasant.glb" -Algorithm MD5
```

Expected MD5: `74FED231F6481775B8CEA2892B8A7B15`. The retargeter was tested with this exact rig.
Other bodies using that actual bone hierarchy can be substituted.
The current browser runtime uses GLB clips, not FBX. These FBXs are editable
rig-matched animation interchange files; converting and validating them against the original
GLB bone transforms is a separate step before shipping to Three.js.

**Unreal Engine 5 Manny/Quinn:** Export your authorized Manny or Quinn skeletal mesh/rest
armature from your local Unreal project as FBX, then name it `Manny.fbx` under `mocap/rigs`.
The profile maps its standard bone names; custom rig mappings are supported by the retargeter.
Do not publish Epic's mannequin model itself to a public repo. The Manny profile was tested
against a synthetic A-pose skeleton with matching names; your actual mannequin and Unreal import
must be checked before shipping. No Unreal project is required just to produce FBXs.

## Run both targets

```powershell
.\tools\mocap\run.ps1 -QuaterniusRig "mocap\rigs\Male_Peasant.glb" -MannyRig "mocap\rigs\Manny.fbx"
```

Specify `-Blender "C:\Program Files\Blender Foundation\Blender 4.3\blender.exe"`
if Blender is not detected; use the installed version's actual path.

Outputs appear in `mocap/output/<run-id>/quaternius/<category>/` and
`mocap/output/<run-id>/manny/<category>/`. Intermediate canonical BVH is retained
in `mocap/work/<run-id>/bvh/`. Each retarget profile writes a report.
The launcher auto-enables bounded foot stabilization for locomotion and NPC idle
batches. Floor correction and smoothing still apply to other categories.
`-FootLock on` enables stabilization for all categories and `-FootLock off`
disables the horizontal stabilization. `-InPlace` deliberately removes horizontal
root displacement during retargeting; it can discard the small contact correction.

To extract only, without either rig:

```powershell
.\tools\mocap\run.ps1 -ExtractOnly
```

To retarget existing BVHs without running pose inference again, specify a previously created
BVH directory and any desired rig:

```powershell
.\tools\mocap\run.ps1 -ExistingBvh "mocap\work\<run-id>\bvh" -MannyRig "mocap\rigs\Manny.fbx"
```

The cross-platform entry point is `python tools/mocap/run_pipeline.py --help`.
For Linux set up a local Python 3.12 virtual environment, install the pinned requirements
and run the same Python command. For separate steps see [pose extraction](../tools/mocap/POSE.md)
and the Blender retargeter help via
`blender -b --factory-startup -t 2 --python-exit-code 1 -P tools/mocap/retarget_blender.py -- --help`.

## Quality control

- MediaPipe estimates 3D joint positions from one camera; absolute depth, root
  travel, finger articulation and occluded limbs are not observed directly. BVH
  is in meters with a canonical Y-up skeleton and usually in-place. Foot-lock
  uses bounded contact stabilization, not recovered real-world travel.
- Look at each capture JSON for missed frames, optional orientation fallback,
  estimated floor correction, contact samples and foot-speed residuals. Reject clips
  with long gaps or bad poses, rather than hallucinating the missing motion.
- In Blender, scrub from the first to last frame, check shoulder/knee/wrist movement,
  planted feet, ground penetration, transitions and loop seams. Compare the BVH with the
  rendered target and verify source FPS; the FBX should have an action and nonzero keyframes.
- Parkour hand/foot contact, weapon/prop alignment, and complex interactions must be
  corrected against the actual level geometry. The extractor handles human body
  motion, not precise equipment mechanics. Foot sliding cannot be guaranteed absent.
- Import reviewed FBX into Unreal using the actual matching skeleton, disable unintended
  retarget/import changes, and test in Unreal. The browser needs a separately verified
  animation GLB conversion before new clips enter the live game. Do not overwrite old
  clips, rig, gameplay input, or saves until tested.

## GitHub and free storage

All source scripts, profiles, setup, test code, links, and this workflow live in
GitHub. Raw references, model cache, rig files and experimental outputs stay
local by default to prevent private or unlicensed files being published to the
public repo and avoid large-file charges. Move small rights-cleared, quality-reviewed
results into `mocap/animations/`, include source/creator/license metadata,
and commit them. No paid Git LFS service is required. This also avoids storing
two complete copies of a video in Git history.
[Free source library and license notes](MOCAP_SOURCES.md).

## Verified smoke test (2026-12-29)

On Linux, Python 3.12, MediaPipe 0.10.21 and Blender 4.3.2, a locally
rendered CC0 Quaternius UAL1 `Walk_Loop_Armature` clip using the free
Superhero_Male character was processed end to end, with the official cached
pose model, CPU delegate and no network during inference. The 16-frame
12-fps clip had no missing poses and mean required landmark confidence 0.959.
The wrapper produced two FBXs and a successful run manifest, mapping 21
bones per target: the actual pinned ROC Bottom Male_Peasant (65 bones) and
a synthetic Manny-named A-pose fixture (22 bones). Both FBXs re-imported
into Blender with 16 keyframed frames and moving hands and feet.
The contact filter rejected corrections that would have worsened measured
stance quality; candidate foot speed was unchanged at 0.163 m/s.
Six numerical pose tests and two batch workflow tests passed. The
retarget fixture tests also exercise root travel and missing-bone rejection.
This is an interchange smoke test, not a visual quality approval or validation
of every action category. Official Manny/Quinn, Windows execution, GPU
inference and runtime animation playback still require target-machine tests.

## Mixamo source FBX intake (no raw asset publication)

Adobe's [Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)
permits royalty-free use in games. This is not permission to distribute the
original animation library as a public asset pack. Store downloaded FBX files
in ignored `mocap/input/locomotion/` (or another ignored folder); never commit
them or their standalone retargeted files to public GitHub. Only publish
game-integrated outputs after confirming the applicable terms. Keep existing
CC0 character rig and per-character appearance; do not replace the city cast.

For locomotion the initial download queue is standing idle, walking,
jogging/running, sprinting, walking backward, standing left/right strafe,
turning and crouched locomotion; then jumps/landing, seated idles, vehicle and
ordinary interaction animations, vaults/climbs and NPC ambient gestures.
Use FBX Binary, With/Without Skin as appropriate (Without Skin is preferable
for animation-only source after a matching rig is known), 30 FPS and no
keyframe reduction initially. Choose In Place for locomotion when available,
because Rapier/character controller already owns travel and collisions.
Do not remove vertical motion due to jumping or crouching.

For an actual downloaded source clip, run the existing offline retargeter:

```powershell
blender -b --factory-startup -t 2 -P tools/mocap/retarget_blender.py -- --input mocap/input/locomotion --output mocap/output/mixamo --target mocap/rigs/Male_Peasant.glb --profile quaternius --source-profile mixamo --in-place
```

Swap in your local Manny/Quinn target and `--profile manny` for UE5.
The retargeter recognizes the namespace-prefixed Mixamo hierarchy and maps
the extra animated spine segment where a corresponding target exists. It
does not rename source tracks or silently accept ambiguous joints. Rotation
samples are baked as normalized quaternions with linear interpolation; the
existing arm-rest alignment and in-place horizontal root option remain.
Review the retarget report for bone count, actual frame rate/length and
root travel. Test shoe contact and gait transitions from the actual target
rig and in-game view before approval. Frame baking and in-place travel alone
do not prove absence of sliding. Browser GLB conversion remains a separate
validated step. The Mixamo-style regression fixture generated in tests is
synthetic; it contains no downloaded Mixamo motion and does not establish
quality on actual Mixamo clips.

### Exact browser tracks and bounded key reduction

For a private game build, the optional animation-only exporter converts
retargeted world poses back to the exact original Quaternius GLB joint space.
It validates rest and animated joint positions against the target GLB and
includes its SHA-256 digest. Do not substitute matching bone names for matching
bind transforms. Export independently for the male and female targets:

```powershell
blender -b --factory-startup -t 2 -P tools/mocap/export_browser_tracks.py -- --target mocap/rigs/Male_Peasant.glb --input mocap/input/locomotion --output mocap/output/browser-male.json --source-profile mixamo --clip walk.fbx=Walk_Loop --clip run.fbx=Sprint_Loop --clip idle-look.fbx=Idle_Looking_Around
python tools/mocap/optimize_browser_tracks.py --input mocap/output/browser-male.json --output mocap/output/browser-male-optimized.json
```

The optimizer retains exact clip bounds and reduces keys only within 0.15°
rotation and 0.4 mm translation error at every original sampled frame. It
writes a measured report and compressed copy. Motion stays on the original
rig, not the source Mixamo avatar. Private builds can pass parsed manifests
by sex using `loadHumanoid({privateAnimationPacks:{male,female}})`. The loader
verifies the exact original GLB digest, names, finite values, normalized
quaternions, and permitted animation states, then falls back to the original
clips if validation fails. An optional long idle look-around blends in only
after standing still. Public builds receive no private packs by default.

The three actual downloaded Mixamo clips were retargeted and sampled on both
65-joint Quaternius skeletons; source assets and standalone derived clips
remain private. Retargeting and bounded key reduction are not evidence of
perfect foot planting in every gameplay situation.

### Personal animation packs in the public game (local browser only)

The game Settings panel can install a privately prepared single JSON file:
`{"schemaVersion":1,"male":<exact male browser pack>,"female":<exact female browser pack>}`.
Both inputs must match the pinned target GLB SHA-256 and validate all tracks.
The game stores this file only in local browser storage, not in network requests
or the public repository. Select Settings → Personal animations → Install pack,
choose the JSON, then reload when ready. Clear pack and reload to restore the
default CC0 animations. These operations never modify game saves or settings.
Each browser profile needs its own one-time install. No personal data is
included in published game assets or GitHub Pages.

### Optional personal vehicle action overlay (experimental)

The exact-rig personal animation format accepts `Car_Enter`, `Car_Exit` and
`Driving_Loop`. The entry and exit clip rotations are sampled against the
existing door-action clock; the physics/collision checks, door hinge, character
root, seat movement and hand-to-door IK remain authoritative. The animated
seated-player mesh is not yet used by the in-world car driver; a driving clip
alone does not change that existing presentation. Verify actual vehicle geometry
and both character rigs before enabling the vehicle pack for players.
