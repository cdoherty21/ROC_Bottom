# Native Unreal development — Liberty Pole vertical slice

This increment is source code, not a validated Unreal build. Use UE 5.4+ and retain the
existing saved project and previous successful map. No external data download or
world expansion is triggered. Blender still builds the authoritative geographic
shell; Unreal now owns the native level, rendering settings and optional runtime.
Do not claim photographic fidelity, citywide streaming or completed AI from a
successful import.

## Standard Build (automatic)
- Fresh map uses World Partition, enables streaming, keeps the starting pawn and
  global lighting always loaded, and saves dirty external actor packages for that
  generated map only. Set ROC_WORLD_PARTITION=0 for the legacy non-partition build.
- Movable sun/skylight, sky atmosphere and no baked lighting. Existing low-spec
  launch flags are retained. Lumen quality is still controlled by the local project
  and GPU; no project settings are silently overwritten.
- Native-features.json reports actual configured features, warnings and unverified
  runtime status, next to asset-matching.json. The previous successful map is
  promoted only after successful save. Check streaming in a real play session.
- On the GPU workstation set ROC_NANITE=1 before launching ROC Studio. Eligible
  opaque generated OSM building meshes receive verified Nanite settings through
  the editor subsystem. Source library meshes and translucent/unknown materials
  are not changed. This is off by default on the laptop. HLOD proxy builds and
  profiling are still required; no automatic expensive citywide generation.

## Optional native procedural assets
Use the Unreal Content Browser to install a rights-reviewed StaticMesh streetlight
with a base pivot and realistic dimensions. Set ROC_NATIVE_STREETLIGHT to its
exact /Game/ROCAssetLibrary/... asset path. A deterministic bounded geographic
plan chooses estimated placements on sidewalks, away from mapped road,
crosswalk and building polygons; uses available LiDAR terrain heights. Props
are decorative/noncolliding until reviewed. This is native editor placement, not
an authored PCG graph. No claimed correspondence to surveyed lamp locations.

Enable the PCG plugin if desired. Author a Blueprint with a PCG component,
valid graph, a bounded volume around its origin (stay inside the Liberty Pole
scope), and an appropriate generation trigger. Test it in the editor first.
Set ROC_PCG_BLUEPRINT to its exact /Game/ROCAssetLibrary/... class asset path.
Build places the configured actor at the Liberty Pole spawn; generation and
output must be inspected. No graph is included and no async generation is
reported as completed. Do not use graphs that replace mapped roads or footprints.

## Optional runtime C++ plugin
Requires matching UE version, MSVC/Visual Studio C++ game development workload
and Windows SDK. Close Unreal. Copy the repository's unreal/Plugins/ROCNative
folder into your connected project's Plugins directory (do not overwrite any
locally modified copy). Open the project, build the plugin and enable ROC Native
Gameplay plus Chaos Vehicles in Plugins; restart Unreal. A fresh ROC Studio
Build places the ROC Gameplay Director automatically if the compiled class loads.

- F5 / right stick click toggles a spring-arm first-person approximation on the
  Third Person template character and restores its original settings. It hides
  the local body in first-person; no first-person arms, weapon or IK animation.
- Optional driving: add a properly rigged Chaos WheeledVehiclePawn Blueprint
  with camera and working vehicle movement to the generated level manually.
  Tag the actor ROCDriveable. E / gamepad left face button enters a free car
  within 3.5 m; exit when stopped with ground/capsule clearance. W/RT throttle,
  S/LT brake, A/D or left stick steer, Space/bottom face button handbrake.
  This does not generate a car rig, reverse gear or vehicle art. Avoid conflicting
  Blueprint vehicle inputs. Save the level; a fresh generated build does not
  copy manual vehicle placements. Test camera, possession, collision and controls.
- Optional day/night: select the director and enable Advance Time. Sun rotates
  over configurable Day Length Seconds. No seasonal weather, moon or lighting
  quality validation. The default is a fixed daytime scene.

## Remaining implementation, not delivered by this increment
- A reusable PCG building facade graph that consumes real geometry and matched
  material assignments; native PCG vegetation/prop graphs and signage.
- World Partition HLOD layer authoring/building, validation across chunk borders,
  memory and frame time profiling on the RTX 3090.
- Dedicated accurate Sibley, Kodak, Eastman and other hero models after visual
  review of the spawn block. No landmark reconstruction inferred from this code.
- Complete first-person weapon/animation rig, shooting and interactions, reverse
  driving and vehicle entry/exit animation; native GPS and persistent controls.
- MassEntity/MassTraffic, ZoneGraph lane and sidewalk networks, actual traffic
  light synchronization, navigation mesh, pedestrians and vehicle assets. Do not
  enable arbitrary City Sample traffic on the Rochester roads without a validated
  lane graph. Traffic and crowds are not implemented here.
- Snow, rain, seasonal vegetation, local radio/mission polish, and final packaging.

## Acceptance before expansion
1. Confirm the generated map has World Partition and streaming enabled. Close
   and reopen it and verify external actor packages, terrain and spawn collision.
2. Inspect native-features.json, asset-matching.json, actual Unreal log and
   screenshots matched to legal reference photographs. Check Sibley separately.
3. Test walking across chunk boundaries, camera switching, vehicle entry/exit
   and configured PCG output. Profile GPU and RAM with the real hardware.
4. Keep the previous usable map if any check fails. No countywide expansion
   until this vertical slice passes visual and gameplay review.

Epic API references:
https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/LevelEditorSubsystem?application_version=5.4
https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/StaticMeshEditorSubsystem?application_version=5.4
