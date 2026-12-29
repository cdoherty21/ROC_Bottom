"""Real headless Blender smoke test; run using Python with blender on PATH.

Optional --quaternius-rig points to the installed, licensed Male_Peasant.glb.
The synthetic fixture and animations contain no third-party media.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent


def synthetic_bvh(path):
    bones = {
        "Hips": ((0, 0, 0), ["Spine", "LeftUpLeg", "RightUpLeg"]),
        "Spine": ((0, .15, 0), ["Chest"]),
        "Chest": ((0, .18, 0), ["Neck", "LeftShoulder", "RightShoulder"]),
        "Neck": ((0, .15, 0), ["Head"]), "Head": ((0, .1, 0), []),
    }
    for side, sign in (("Left", 1), ("Right", -1)):
        for n, offset, children in (
            ("Shoulder", (sign*.09, .11, 0), ["Arm"]),
            ("Arm", (sign*.11, 0, 0), ["ForeArm"]),
            ("ForeArm", (sign*.29, 0, 0), ["Hand"]),
            ("Hand", (sign*.25, 0, 0), []),
            ("UpLeg", (sign*.095, -.05, 0), ["Leg"]),
            ("Leg", (0, -.42, 0), ["Foot"]),
            ("Foot", (0, -.42, 0), ["ToeBase"]),
            ("ToeBase", (0, -.045, .13), []),
        ):
            bones[side+n] = offset, [side+x for x in children]
    order = []
    def dump(n):
        order.append(n)
        off, children = bones[n]
        channels = "6 Xposition Yposition Zposition " if n == "Hips" else "3 "
        return (("ROOT" if n == "Hips" else "JOINT") + f" {n}\n{{\nOFFSET "
                + " ".join(map(str, off)) + f"\nCHANNELS {channels}Zrotation Xrotation Yrotation\n"
                + ("".join(dump(x) for x in children) if children else "End Site\n{\nOFFSET 0 .06 0\n}\n")
                + "}\n")
    data = "HIERARCHY\n" + dump("Hips") + "MOTION\nFrames: 30\nFrame Time: .033333333\n"
    for i in range(30):
        values = [i*.01, .935, 0]
        sine = math.sin(i/29*math.pi)
        for name in order:
            values.extend([30*sine if name == "LeftArm" else 0,
                           10*sine if name == "LeftLeg" else 0, 0])
        data += " ".join(map(str, values)) + "\n"
    path.write_text(data, encoding="utf8")


def run(blender, *args, success=True):
    p = subprocess.run([blender, "-b", "--factory-startup", "-t", "2", "--python-exit-code", "1", *map(str, args)],
                       capture_output=True, text=True)
    if (p.returncode == 0) != success:
        raise AssertionError(f"Unexpected exit ({p.returncode}): {p.stdout}\n{p.stderr}")
    return p.stdout + p.stderr


def make_synthetic_target(blender, src, output, profile):
    code = f"""
import sys
sys.path.insert(0, {str(HERE)!r})
from retarget_blender import mapping
import bpy
from mathutils import Vector, Quaternion
bpy.ops.import_anim.bvh(filepath={str(src)!r}, axis_forward='-Z', axis_up='Y')
a=next(o for o in bpy.data.objects if o.type=='ARMATURE')
a.animation_data_clear()
bpy.context.view_layer.objects.active=a
bpy.ops.object.mode_set(mode='EDIT')
for b in a.data.edit_bones:
    b.head.z+=.935
    b.tail.z+=.935
r=a.data.edit_bones.new('root')
r.head=(0,0,0)
r.tail=(0,0,.1)
a.data.edit_bones['Hips'].parent=r
for s,t in mapping({profile!r}).items():
    a.data.edit_bones[s].name=t
# Introduce source/target rest-axis differences and an independent A-pose.
for suffix,sign in (('_l',1),('_r',-1)):
    arm=a.data.edit_bones['upperarm'+suffix]
    pivot=arm.head.copy()
    q=Quaternion(Vector((0,1,0)), sign*.55)
    for name in ('upperarm','lowerarm','hand'):
        b=a.data.edit_bones[name+suffix]
        b.head=pivot+q@(b.head-pivot)
        b.tail=pivot+q@(b.tail-pivot)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath={str(output)!r})
"""
    run(blender, "--python-expr", code)


def make_mixamo_fixture(blender, bvh, output):
    """Synthetic motion only, with actual FBX export/import and Mixamo-style names."""
    code = f"""
import bpy, math
bpy.ops.import_anim.bvh(filepath={str(bvh)!r}, axis_forward='-Z', axis_up='Y', update_scene_fps=True)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
action=arm.animation_data.action
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT')
spine=arm.data.edit_bones['Spine']; chest=arm.data.edit_bones['Chest']
mid=arm.data.edit_bones.new('Spine1')
mid.head=spine.head.lerp(chest.head,.5); mid.tail=chest.head;mid.parent=spine
chest.use_connect=False;chest.parent=mid
bpy.ops.object.mode_set(mode='OBJECT')
for bone in arm.data.bones:
    old=bone.name
    new='mixamorig:'+('Spine2' if old=='Chest' else old)
    bone.name=new
    for f in action.fcurves:
        f.data_path=f.data_path.replace('pose.bones["'+old+'"]', 'pose.bones["'+new+'"]')
bpy.context.scene.frame_start=1
bpy.context.scene.frame_end=30
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.export_scene.fbx(filepath={str(output)!r},use_selection=True,object_types={{'ARMATURE'}},apply_unit_scale=True,add_leaf_bones=False,bake_anim=True,bake_anim_use_all_bones=True,bake_anim_use_nla_strips=False,bake_anim_use_all_actions=False,bake_anim_simplify_factor=0.)
"""
    run(blender, "--python-expr", code)


def check_roundtrip(blender, path, expected_bones, in_place):
    code = f"""
import bpy, math
bpy.ops.import_scene.fbx(filepath={str(path)!r})
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
a,b=arm.animation_data.action.frame_range
assert round(b-a+1)==30, (a,b)
assert len(arm.data.bones)=={expected_bones}, len(arm.data.bones)
s=bpy.context.scene
s.frame_set(round(a))
q0=arm.pose.bones['upperarm_l'].matrix.to_quaternion()
r0=arm.pose.bones['root'].head.copy()
pelvis0=arm.pose.bones['pelvis'].head.copy()
assert abs(pelvis0.z-.935)<.2, pelvis0
s.frame_set(round((a+b)/2))
angle=math.degrees(q0.rotation_difference(arm.pose.bones['upperarm_l'].matrix.to_quaternion()).angle)
assert 25<angle<34, angle
s.frame_set(round(b))
travel=(arm.pose.bones['root'].head-r0).length
assert (travel < .001) if {in_place!r} else (.25 < travel < .37), travel
print(f'ROUNDTRIP PASS frames={{a}}..{{b}}, bones={{len(arm.data.bones)}}, arm={{angle:.2f}} deg, root={{travel:.3f}}')
"""
    print(run(blender, "--python-expr", code).strip())


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--blender", default="blender")
    p.add_argument("--quaternius-rig", type=Path)
    args = p.parse_args()
    with tempfile.TemporaryDirectory(prefix="roc-retarget-test-") as temp:
        tmp = Path(temp)
        src = tmp / "motion.bvh"
        synthetic_bvh(src)
        checks = [("manny", None, False), ("quaternius", args.quaternius_rig, True)]
        for profile, real_rig, in_place in checks:
            rig = real_rig or tmp / f"{profile}.blend"
            if real_rig is None:
                make_synthetic_target(args.blender, src, rig, profile)
            cli = ["-P", HERE / "retarget_blender.py", "--", "--input", src, "--output", tmp / "output",
                   "--target", rig, "--profile", profile]
            if in_place:
                cli.append("--in-place")
            run(args.blender, *cli)
            row = json.loads((tmp/"output"/profile/"retarget-report.json").read_text())["results"][0]
            assert row["status"] == "ok" and row["frames"] == 30 and row["fps"] == 30, row
            assert row["mapped_bones"] == 21 and row["max_local_rotation_deg"] > 20, row
            check_roundtrip(args.blender, tmp/"output"/profile/"motion.fbx",
                            row["target_bones"], in_place)
            overrides = tmp / "missing.json"
            overrides.write_text('{"Head":"no_such_bone"}')
            run(args.blender, *cli, "--mapping", overrides, success=False)
            error = json.loads((tmp/"output"/profile/"retarget-report.json").read_text())["results"][0]
            assert error["status"] == "error" and "Missing required bones" in error["error"], error
        mixamo = tmp / "mixamo-names.fbx"
        make_mixamo_fixture(args.blender, src, mixamo)
        for profile in ("manny", "quaternius"):
            rig = (args.quaternius_rig if profile=="quaternius" else None) or tmp / f"{profile}.blend"
            cli = ["-P", HERE / "retarget_blender.py", "--", "--input", mixamo, "--output", tmp / "mixamo-output", "--target", rig, "--profile", profile, "--source-profile", "mixamo", "--in-place"]
            run(args.blender,*cli)
            row=json.loads((tmp/"mixamo-output"/profile/"retarget-report.json").read_text())["results"][0]
            assert row["status"]=="ok" and row["source_profile"]=="mixamo" and row["frames"]==30,row
            assert row["max_root_travel_m"]<.001 and row["max_local_rotation_deg"]>20,row
            if profile=="quaternius" and args.quaternius_rig: assert row["mapped_bones"]==22,row
            check_roundtrip(args.blender,tmp/"mixamo-output"/profile/"mixamo-names.fbx",row["target_bones"],True)
        print("PASS: canonical and prefixed Mixamo-style FBX to both profiles, root motion and missing-bone rejection")


if __name__ == "__main__":
    main()
