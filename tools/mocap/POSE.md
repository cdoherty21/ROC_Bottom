# Pose extraction

Run with 64-bit Python 3.11 or 3.12, not an untested Python 3.14 install. From the repository root:

```powershell
py -3.12 -m venv .venv-mocap
.\.venv-mocap\Scripts\python.exe -m pip install -r tools/mocap/requirements.txt
.\.venv-mocap\Scripts\python.exe tools/mocap/pose_to_bvh.py --input mocap/input --output mocap/bvh
```

First use downloads Google's versioned [Pose Landmarker Full model](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task); use `--offline` afterward (or pass a predownloaded `--model`). See [MediaPipe Pose Landmarker Python documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/python). CPU default, no account/subscription/API. Optional \`--delegate gpu\` attempts the GPU delegate on compatible Ubuntu Linux installations only; Windows rejects this option explicitly. GPU operation has not been verified here and there is no silent fallback. Videos must be trimmed, constant frame rate, single performer, fully visible; use your own footage or clips with explicit rights to extract and reuse movement. Audio is ignored. Gameplay avatars may not be recognized. Avoid mirrors, moving cameras, cuts, occlusion and extreme camera angles. Folder hierarchy is preserved. Priority categories can be named 01-locomotion, 02-fictional-combat, 03-parkour, 04-npc-idles.

Each output has a matching diagnostic JSON; the aggregate `manifest.json` lists successes/failures. The batch exits nonzero for any failed clip. Never retarget a stale output whose corresponding report failed. Confidence threshold, short-gap interpolation and smoothing are adjustable. Long gaps or missing endpoints of core torso/limb joints are rejected rather than fabricated. Hidden ears, fingertips or toes may receive neutral proximal-joint orientation estimates; these are counted in the manifest. Source rotations are approximate body orientation and limb swings: twist, hands, root travel and ground contact cannot be reliably recovered from monocular video. Grounding is conservative vertical support correction. Optional `--foot-lock` estimates bounded (8 cm) horizontal contact stabilization from candidate stationary feet. It reduces small coherent tracking drift, not measured root locomotion, and does not guarantee elimination of sliding. No horizontal travel is inferred by default. Foot-speed diagnostics describe candidate support samples, not measured true-world error. Review jumping, crouching, unusual poses and the final engine playback.

BVH units meters, Y-up, +Z forward, +X anatomical left; T-pose canonical rest, Hips root offset zero, root Y channel approximately 0.9m, no horizontal travel. Channel rotations use ZXY. Converting to Blender/Unreal must account for this unit and axis convention.

Test numerical reconstruction:
```powershell
.\.venv-mocap\Scripts\python.exe -m unittest discover -s tools/mocap/tests -p test_pose_to_bvh.py
```
The six numerical tests also check missing optional endpoints and bounded contact stabilization. No actual detector or Blender test is claimed by these numerical tests.
