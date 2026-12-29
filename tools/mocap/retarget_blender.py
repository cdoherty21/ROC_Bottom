"""Offline batch retargeter. Invoke through Blender 4.3+ (not regular Python)."""
import argparse
import json
import math
import re
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector


def mapping(profile):
    common = {
        "Hips": "pelvis", "Spine": "spine_01", "Chest": "spine_03",
        "Neck": "neck_01", "Head": "Head",
    }
    if profile == "manny":
        common.update(Chest="spine_05", Head="head")
    for side, suffix in (("Left", "_l"), ("Right", "_r")):
        for source, target in (
            ("Shoulder", "clavicle"), ("Arm", "upperarm"), ("ForeArm", "lowerarm"),
            ("Hand", "hand"), ("UpLeg", "thigh"), ("Leg", "calf"),
            ("Foot", "foot"), ("ToeBase", "ball"),
        ):
            common[side + source] = target + suffix
    return common


def source_mapping(source, target, base, source_profile="auto", target_profile="quaternius"):
    """Resolve actual source names without renaming animated bones or guessing duplicate matches."""
    names = list(source.data.bones.keys())
    index = {}
    for name in names:
        # Mixamo has exported mixamorig:Hips, mixamorig1:Hips and Hips.
        key = re.sub(r"^mixamorig\d*[:_\-]?", "", name, flags=re.I).lower()
        index.setdefault(key, []).append(name)
    is_mixamo = any(re.match(r"^mixamorig", n, flags=re.I) for n in names) or "spine2" in index
    profile = ("mixamo" if is_mixamo else "canonical") if source_profile == "auto" else source_profile
    if profile == "mixamo" and not is_mixamo:
        raise ValueError("Requested Mixamo source but no Mixamo spine or namespace found")
    actual, table = {}, dict(base)
    for canonical in base:
        key = "spine2" if canonical == "Chest" and profile == "mixamo" else canonical.lower()
        candidates = index.get(key, []) if profile == "mixamo" else [canonical] if canonical in names else []
        if len(candidates) != 1:
            raise ValueError(f"Missing or ambiguous source bone {canonical}: {candidates}")
        actual[canonical] = candidates[0]
    # Preserve the extra animated torso segment when present in both rigs.
    if profile == "mixamo":
        mid_target = "spine_02" if target_profile == "quaternius" else "spine_03"
        if len(index.get("spine1", [])) == 1 and mid_target in target.data.bones and mid_target not in table.values():
            actual["SpineMid"] = index["spine1"][0]
            table["SpineMid"] = mid_target
    return actual, table, profile


def parse_args():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True, type=Path, help="BVH/FBX file or recursive folder")
    p.add_argument("--output", required=True, type=Path, help="Output directory (profile subdirectory added)")
    p.add_argument("--target", required=True, type=Path, help="Local target rig (.blend/.fbx/.glb/.gltf)")
    p.add_argument("--profile", required=True, choices=("quaternius", "manny"))
    p.add_argument("--target-armature", help="Armature object name if the target contains several")
    p.add_argument("--source-profile", choices=("auto", "canonical", "mixamo"), default="auto", help="Recognize Mixamo namespaces and extra spine segment without editing source rig")
    p.add_argument("--source-armature", help="Armature object name if the source contains several")
    p.add_argument("--mapping", type=Path, help="JSON overrides canonical source name -> target name")
    p.add_argument("--source-scale", type=float, default=1., help="BVH unit multiplier (default metres)")
    p.add_argument("--in-place", action="store_true", help="Discard horizontal root motion, preserve pelvis height")
    return p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])


def check_result(result, name):
    if "FINISHED" not in result:
        raise RuntimeError(f"{name}: {result}")


def load_armature(path, name=None, source_scale=1.):
    before = set(bpy.data.objects)
    fmt = path.suffix.lower()
    if fmt == ".blend":
        # Append objects, never execute embedded scripts or load a different scene over the job.
        with bpy.data.libraries.load(str(path), link=False) as (src, dst):
            dst.objects = src.objects
        for obj in dst.objects:
            if obj is not None and obj.name not in bpy.context.scene.objects:
                bpy.context.scene.collection.objects.link(obj)
    elif fmt == ".fbx":
        check_result(bpy.ops.import_scene.fbx(filepath=str(path), use_anim=True, automatic_bone_orientation=False), "FBX import")
    elif fmt in (".gltf", ".glb"):
        check_result(bpy.ops.import_scene.gltf(filepath=str(path), bone_heuristic="TEMPERANCE"), "glTF import")
    elif fmt == ".bvh":
        check_result(bpy.ops.import_anim.bvh(filepath=str(path), axis_forward="-Z", axis_up="Y",
            global_scale=source_scale, frame_start=1, use_fps_scale=False, update_scene_fps=True,
            rotate_mode="QUATERNION"), "BVH import")
    else:
        raise ValueError(f"Unsupported file: {path}")
    new = [obj for obj in bpy.data.objects if obj not in before and obj.type == "ARMATURE"]
    found = [obj for obj in new if not name or obj.name == name]
    if len(found) != 1:
        raise ValueError(f"Expected one armature in {path}; found {[obj.name for obj in new]}. Specify its name.")
    return found[0]


def is_ancestor(parent, bone):
    return any(p == parent for p in bone.parent_recursive)


def validate(source, target, table, source_names=None):
    source_names = source_names or {n:n for n in table}
    by_actual = {v:k for k,v in source_names.items()}
    missing_src = sorted(set(source_names.values()) - set(source.data.bones.keys()))
    missing_target = sorted(set(table.values()) - set(target.data.bones.keys()))
    if missing_src or missing_target:
        raise ValueError(f"Missing required bones. Source: {missing_src}; target: {missing_target}")
    if len(set(table.values())) != len(table):
        raise ValueError("Each source bone must map to a different target bone")
    if "root" not in target.data.bones or not is_ancestor(target.data.bones["root"], target.data.bones[table["Hips"]]):
        raise ValueError("Target profile requires a separate root bone that is an ancestor of the pelvis")
    for name, target_name in table.items():
        parent = source.data.bones[source_names[name]].parent
        while parent and parent.name not in by_actual:
            parent = parent.parent
        if parent and not is_ancestor(target.data.bones[table[by_actual[parent.name]]], target.data.bones[target_name]):
            raise ValueError(f"Target hierarchy incompatible: {table[by_actual[parent.name]]} -> {target_name}")
    for obj in (source, target):
        scales = obj.matrix_world.to_scale()
        if min(scales) <= 0 or max(scales) / min(scales) > 1.001 or obj.matrix_world.determinant() <= 0:
            raise ValueError(f"{obj.name}: nonuniform or mirrored armature scale is not supported")
    bad = [pb.name for pb in target.pose.bones if pb.constraints]
    if bad:
        raise ValueError(f"Target has active rig constraints: {bad[:10]}. Export a clean deform skeleton first.")


def point(obj, name):
    return obj.matrix_world @ obj.data.bones[name].head_local


def leg_length(obj, table):
    def leg(side):
        a, b, c = (point(obj, table[side + k]) for k in ("UpLeg", "Leg", "Foot"))
        return (a - b).length + (b - c).length
    return (leg("Left") + leg("Right")) * .5


def lateral(obj, table):
    v = point(obj, table["LeftUpLeg"]) - point(obj, table["RightUpLeg"])
    v.z = 0.
    if v.length < 1e-6:
        raise ValueError("Cannot establish anatomical left/right on the horizontal plane; import an upright rig")
    return v.normalized()


def rotation_in_world(obj, bone_matrix):
    return (obj.matrix_world @ bone_matrix).to_quaternion().normalized()


def frame_bounds(source):
    if not source.animation_data or not source.animation_data.action:
        raise ValueError("No active animation action in the source armature")
    a, b = source.animation_data.action.frame_range
    if b < a:
        raise ValueError("Invalid animation frame range")
    return math.floor(a), math.ceil(b)


def retarget(source, target, table, in_place, clip_name, source_names=None):
    source_names = source_names or {n:n for n in table}
    validate(source, target, table, source_names)
    first, last = frame_bounds(source)
    if last - first > 36000:
        raise ValueError("Clip exceeds 36000 frames; trim the reference first")
    scene = bpy.context.scene
    s_names = source_names
    ss = leg_length(source, s_names)
    ts = leg_length(target, table)
    if min(ss, ts) < 1e-6:
        raise ValueError("Degenerate rest leg length")
    scale = ts / ss
    a, b = lateral(source, s_names), lateral(target, table)
    yaw = math.atan2(a.cross(b).z, a.dot(b))
    align = Quaternion(Vector((0., 0., 1.)), yaw)
    s_rest_q = {n: rotation_in_world(source, source.data.bones[s_names[n]].matrix_local) for n in table}
    t_rest_q = {n: rotation_in_world(target, target.data.bones[t].matrix_local) for n, t in table.items()}
    # Match the source T-pose to the target's reference pose before motion.
    # This matters for UE rigs authored in an A-pose: otherwise lowering a
    # source T-pose arm would lower an already-sloped target arm twice.
    for side in ("Left", "Right"):
        for parent, child in (("Arm", "ForeArm"), ("ForeArm", "Hand"),
                              ("UpLeg", "Leg"), ("Leg", "Foot"), ("Foot", "ToeBase")):
            n, c = side + parent, side + child
            source_direction = align @ (point(source, s_names[c]) - point(source, s_names[n]))
            target_direction = point(target, table[c]) - point(target, table[n])
            if min(source_direction.length, target_direction.length) > 1e-6:
                calibration = target_direction.normalized().rotation_difference(source_direction.normalized())
                t_rest_q[n] = calibration @ t_rest_q[n]
    target.animation_data_clear()
    for pb in target.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
        pb.rotation_mode = "QUATERNION"
    target_world_inv = target.matrix_world.to_quaternion().inverted()
    s_origin = point(source, s_names["Hips"])
    # Clip deltas in world metres; move XY using root, vertical using pelvis.
    # Canonical BVH uses root OFFSET 0 and absolute root channels; translate its
    # negative rest floor to zero instead of adding the full hip height twice.
    floor_z = min(point(source, s_names[name]).z for name in ("LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot"))
    floor_correction = floor_z if abs(s_origin.z) < ss * .1 and floor_z < -ss * .5 else 0.
    root = target.pose.bones["root"]
    pelvis = target.pose.bones[table["Hips"]]
    scene.frame_start, scene.frame_end = 1, last - first + 1
    inverse_world = target.matrix_world.inverted().to_3x3()
    source_first_xy = None
    previous = {}
    max_angle = 0.
    max_root_motion = 0.
    # Pre-order target hierarchy including extra spine/twist/finger bones.
    ordered = sorted(target.pose.bones, key=lambda bone: len(bone.parent_recursive))
    reverse = {v: k for k, v in table.items()}
    for index, frame in enumerate(range(first, last + 1), 1):
        scene.frame_set(frame)
        delta = (source.matrix_world @ source.pose.bones[s_names["Hips"]].head) - s_origin
        delta = align @ delta * scale
        delta.z += floor_correction * scale
        # Include relative root trajectory but normalize clip's horizontal starting location.
        if source_first_xy is None:
            source_first_xy = delta.copy()
        horizontal = Vector((delta.x - source_first_xy.x, delta.y - source_first_xy.y, 0.))
        if in_place:
            horizontal.zero()
        # Build actual parent pose rotations without repeated dependency-graph updates.
        rotations = {}
        for pb in ordered:
            rest = pb.bone.matrix_local.to_quaternion()
            parent = pb.parent
            parent_rot = rotations[parent.name] if parent else Quaternion()
            parent_rest = parent.bone.matrix_local.to_quaternion() if parent else Quaternion()
            relative_rest = parent_rest.inverted() @ rest
            base = parent_rot @ relative_rest
            if pb.name in reverse:
                n = reverse[pb.name]
                s_pose_q = rotation_in_world(source, source.pose.bones[s_names[n]].matrix)
                change = align @ s_pose_q @ s_rest_q[n].inverted() @ align.inverted()
                desired = target_world_inv @ change @ t_rest_q[n]
                q = (base.inverted() @ desired).normalized()
            else:
                q = Quaternion()
            if pb.name in previous and q.dot(previous[pb.name]) < 0:
                q.negate()
            previous[pb.name] = q.copy()
            rotations[pb.name] = base @ q
            pb.rotation_quaternion = q
            max_angle = max(max_angle, min(q.angle, 2 * math.pi - q.angle))
            if pb.name == root.name or pb.name == pelvis.name:
                world_move = horizontal if pb == root else Vector((0., 0., delta.z))
                pb.location = base.inverted() @ (inverse_world @ world_move)
                pb.keyframe_insert("location", frame=index, group=pb.name)
            pb.keyframe_insert("rotation_quaternion", frame=index, group=pb.name)
        max_root_motion = max(max_root_motion, horizontal.length)
    action = target.animation_data.action
    action.name = clip_name
    # Linear quaternion samples avoid overshoot between frame-baked values.
    for curve in action.fcurves:
        for key in curve.keyframe_points:
            key.interpolation = "LINEAR"
    scene.frame_set(1)
    return {
        "frames": scene.frame_end, "fps": scene.render.fps / scene.render.fps_base,
        "mapped_bones": len(table), "target_bones": len(target.data.bones),
        "source_to_target_scale": round(scale, 6), "yaw_alignment_deg": round(math.degrees(yaw), 3),
        "max_local_rotation_deg": round(math.degrees(max_angle), 3),
        "max_root_travel_m": round(max_root_motion, 6),
    }


def select_target(target):
    bpy.ops.object.select_all(action="DESELECT")
    target.select_set(True)
    bpy.context.view_layer.objects.active = target


def export(target, path, profile):
    select_target(target)
    path.parent.mkdir(parents=True, exist_ok=True)
    # Explicit sampled skeleton animation; no mesh, no unrelated actions or generated leaf bones.
    fbx = path.parent / (path.name + ".fbx")
    check_result(bpy.ops.export_scene.fbx(filepath=str(fbx), use_selection=True,
        object_types={"ARMATURE"}, apply_unit_scale=True, add_leaf_bones=False,
        bake_anim=True, bake_anim_use_all_bones=True, bake_anim_use_nla_strips=False,
        bake_anim_use_all_actions=False, bake_anim_force_startend_keying=True,
        bake_anim_step=1., bake_anim_simplify_factor=0.,
        axis_forward="-Z" if profile == "quaternius" else "-Y",
        axis_up="Y" if profile == "quaternius" else "Z"), "FBX export")
    return [fbx]


def run(args):
    if not args.target.is_file():
        raise FileNotFoundError(args.target)
    if args.source_scale <= 0 or not math.isfinite(args.source_scale):
        raise ValueError("source-scale must be a finite positive number")
    table = mapping(args.profile)
    if args.mapping:
        overrides = json.loads(args.mapping.read_text(encoding="utf8"))
        if not isinstance(overrides, dict) or set(overrides) - set(table) or not all(isinstance(x, str) for x in overrides.values()):
            raise ValueError("Mapping overrides must map known canonical source names to target bone names")
        table.update(overrides)
    root = args.input if args.input.is_dir() else args.input.parent
    files = sorted(p for p in (args.input.rglob("*") if args.input.is_dir() else [args.input])
                   if p.is_file() and p.suffix.lower() in {".bvh", ".fbx"}
                   and p.resolve() != args.target.resolve()
                   and not p.resolve().is_relative_to(args.output.resolve()))
    if not files:
        raise ValueError("No BVH/FBX input clips")
    output = args.output / args.profile
    output.mkdir(parents=True, exist_ok=True)
    report = {"profile": args.profile, "blender_version": bpy.app.version_string, "results": []}
    seen = set()
    for source_path in files:
        rel = source_path.relative_to(root)
        row = {"source": str(rel)}
        try:
            stem = rel.with_suffix("")
            if stem in seen:
                raise ValueError("Two input clips share the same output filename")
            seen.add(stem)
            # Fresh scene for each clip; no stale actions or accidental animation stacks.
            bpy.ops.wm.read_factory_settings(use_empty=True)
            scene = bpy.context.scene
            scene.unit_settings.system = "METRIC"
            scene.unit_settings.scale_length = 1.
            target = load_armature(args.target.resolve(), args.target_armature)
            select_target(target)
            source = load_armature(source_path.resolve(), args.source_armature, args.source_scale)
            actual, clip_table, source_profile = source_mapping(source, target, table, args.source_profile, args.profile)
            row["source_profile"] = source_profile
            row.update(retarget(source, target, clip_table, args.in_place, stem.name, actual))
            paths = export(target, output / stem, args.profile)
            row.update(status="ok", outputs=[str(p.relative_to(output)) for p in paths])
        except Exception as exc:
            row.update(status="error", error=str(exc))
            print(f"REJECTED {rel}: {exc}", file=sys.stderr)
        report["results"].append(row)
    (output / "retarget-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf8")
    return all(row["status"] == "ok" for row in report["results"])


if __name__ == "__main__":
    try:
        ok = run(parse_args())
    except Exception as exc:
        print(f"REJECTED: {exc}", file=sys.stderr)
        ok = False
    if not ok:
        sys.exit(1)
