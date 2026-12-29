"""Run local free video capture and Blender retargeting as one ordered batch.

No cloud inference, no automatic uploads, no secrets. Each run has its own
staging and output directories, so failed runs cannot reuse stale mocap.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
TOOL = Path(__file__).resolve().parent
WORKSPACE = ROOT / "mocap"
CATEGORIES = ("locomotion", "combat", "parkour", "npc-idles")
ALIASES = {"npc": "npc-idles", "npc-idles": "npc-idles", "npc_idles": "npc-idles",
           "idles": "npc-idles", "ambient": "npc-idles", "gunplay": "combat",
           "combat-gunplay": "combat", "vaulting": "parkour", "parkour-vaulting": "parkour"}


def category_rank(name):
    name = name.lower().replace(" ", "-").strip()
    normalized = ALIASES.get(name, name)
    return CATEGORIES.index(normalized) if normalized in CATEGORIES else len(CATEGORIES)


def videos(directory):
    return sorted((p for p in directory.rglob("*") if p.is_file() and p.suffix.lower() == ".mp4"),
                  key=lambda p: str(p).casefold())


def batches(input_dir, staging):
    """Ordered input subfolders, plus directly placed clips. No silent drops."""
    root_clips = [p for p in input_dir.iterdir() if p.is_file() and p.suffix.lower() == ".mp4"]
    dirs = [p for p in input_dir.iterdir() if p.is_dir() and videos(p)]
    result = [(p.name, p) for p in sorted(dirs, key=lambda p: (category_rank(p.name), p.name.casefold()))]
    if root_clips:
        flat = staging / "_uncategorized-input"
        flat.mkdir(parents=True, exist_ok=False)
        for clip in sorted(root_clips):
            # Avoid duplicating footage when possible; don't mutate the original.
            try:
                os.link(clip, flat / clip.name)
            except OSError:
                shutil.copy2(clip, flat / clip.name)
        name = "uncategorized"
        used = {label.casefold() for label, _ in result}
        while name.casefold() in used:
            name += "-flat"
        result.append((name, flat))
    return result


def blender_executable(requested):
    if requested:
        p = Path(requested).expanduser()
        if p.is_file():
            return str(p.resolve())
        found = shutil.which(requested)
        if found:
            return found
        raise ValueError(f"Blender executable not found: {requested}")
    found = shutil.which("blender")
    if found:
        return found
    if os.name == "nt":
        base = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Blender Foundation"
        candidates = list(base.glob("Blender */blender.exe"))
        def version(p):
            return tuple(int(x) for x in p.parent.name.split(" ")[-1].split(".") if x.isdigit())
        if candidates:
            return str(max(candidates, key=version))
    raise ValueError("Blender not found. Install free Blender, then pass --blender full path to executable.")


def run_stage(command, stage, results, runner=subprocess.run):
    print("\n>>>", subprocess.list2cmdline([str(a) for a in command]), flush=True)
    try:
        result = runner([str(a) for a in command], cwd=ROOT, check=False)
        code = int(result.returncode)
    except OSError as e:
        print(f"{stage}: {e}", file=sys.stderr)
        code = 127
    results.append({"stage": stage, "exit_code": code})
    return code


def parser():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", type=Path, default=WORKSPACE / "input")
    p.add_argument("--work", type=Path, default=WORKSPACE / "work")
    p.add_argument("--output", type=Path, default=WORKSPACE / "output")
    p.add_argument("--model", type=Path, default=WORKSPACE / "models" / "pose_landmarker_full.task")
    p.add_argument("--blender", help="Path to Blender executable (auto-detected when omitted).")
    p.add_argument("--quaternius-rig", type=Path, help="Local ROC Bottom/Quaternius target GLB/FBX/Blend.")
    p.add_argument("--manny-rig", type=Path, help="Local UE5 Manny/Quinn target FBX/Blend.")
    p.add_argument("--extract-only", action="store_true", help="Produce source BVHs, no rig required.")
    p.add_argument("--existing-bvh", type=Path, help="Retarget a previously extracted BVH directory; skip video inference.")
    p.add_argument("--offline", action="store_true", help="Require cached model, do not download.")
    p.add_argument("--delegate", choices=("cpu", "gpu"), default="cpu", help="GPU needs compatible Ubuntu; Windows uses CPU.")
    p.add_argument("--confidence", type=float, default=.5)
    p.add_argument("--max-gap", type=int, default=5)
    p.add_argument("--smooth", type=float, default=.07)
    p.add_argument("--foot-lock", choices=("auto", "on", "off"), default="auto", help="Auto enables limited contact stabilization for locomotion/idle batches.")
    p.add_argument("--in-place", action="store_true", help="Discard horizontal root displacement during retargeting.")
    return p


def main(argv=None):
    p = parser(); a = p.parse_args(argv)
    if a.delegate == "gpu" and sys.platform != "linux":
        p.error("MediaPipe Python GPU delegate requires compatible Ubuntu Linux; use --delegate cpu here")
    if a.extract_only and a.existing_bvh:
        p.error("--extract-only and --existing-bvh cannot be used together")
    if not 0 < a.confidence <= 1 or a.max_gap < 0 or a.smooth < 0:
        p.error("confidence must be in (0,1], gap and smoothing nonnegative")
    rigs = [(profile, path.expanduser().resolve()) for profile, path in
            (("quaternius", a.quaternius_rig), ("manny", a.manny_rig)) if path]
    if not a.extract_only and not rigs:
        p.error("specify at least one actual target rig, or use --extract-only")
    for profile, rig in rigs:
        if not rig.is_file() or rig.suffix.lower() not in (".glb", ".gltf", ".fbx", ".blend"):
            p.error(f"{profile} rig must be an existing GLB/GLTF/FBX/Blend file")
    try:
        blender = None if a.extract_only else blender_executable(a.blender)
    except ValueError as e:
        p.error(str(e))
    if a.existing_bvh:
        bvh = a.existing_bvh.expanduser().resolve()
        if not bvh.is_dir() or not any(bvh.rglob("*.bvh")):
            p.error("--existing-bvh must contain at least one .bvh file")
    else:
        input_dir = a.input.expanduser().resolve()
        if not input_dir.is_dir() or not videos(input_dir):
            p.error(f"No .mp4 references found in {input_dir}. Add owned/licensed trimmed clips first.")
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid4().hex[:6]
    work = a.work.expanduser().resolve() / run_id
    out = a.output.expanduser().resolve() / run_id
    work.mkdir(parents=True, exist_ok=False)
    out.mkdir(parents=True, exist_ok=False)
    results = []
    if not a.existing_bvh:
        bvh = work / "bvh"
        bvh.mkdir()
        for category, folder in batches(input_dir, work):
            cmd = [sys.executable, TOOL / "pose_to_bvh.py", "--input", folder,
                   "--output", bvh / category, "--model", a.model.expanduser().resolve(),
                   "--confidence", a.confidence, "--max-gap", a.max_gap, "--smooth", a.smooth, "--delegate", a.delegate]
            if a.offline:
                cmd.append("--offline")
            if a.foot_lock == "on" or (a.foot_lock == "auto" and category_rank(category) in (0, 3)):
                cmd.append("--foot-lock")
            run_stage(cmd, f"extract:{category}", results)
    clips = sorted(bvh.rglob("*.bvh"))
    if not clips:
        results.append({"stage": "validate-source", "exit_code": 1, "detail": "No BVH files generated"})
    elif not a.extract_only:
        for profile, rig in rigs:
            cmd = [blender, "-b", "--factory-startup", "-t", "2", "--python-exit-code", "1", "-P", TOOL / "retarget_blender.py",
                   "--", "--input", bvh, "--output", out, "--target", rig, "--profile", profile]
            if a.in_place:
                cmd.append("--in-place")
            run_stage(cmd, f"retarget:{profile}", results)
            fbx = sorted((out / profile).rglob("*.fbx"))
            if len(fbx) != len(clips):
                results.append({"stage": f"validate-fbx:{profile}", "exit_code": 1, "detail": f"Expected {len(clips)} FBX files; found {len(fbx)}"})
    # Local diagnostic metadata only. No path/clip content is published automatically.
    manifest = {"schema": 1, "run_id": run_id, "category_priority": list(CATEGORIES),
                "extract_only": bool(a.extract_only), "delegate": a.delegate, "foot_lock": a.foot_lock, "in_place": a.in_place, "source_bvh_count": len(clips),
                "profiles": [r[0] for r in rigs], "stages": results,
                "output_fbx_count": len(list(out.rglob("*.fbx"))),
                "ok": all(x["exit_code"] == 0 for x in results)}
    (out / "run_manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Intermediate source BVHs: {bvh}\nOutput: {out}\nStatus: {'success' if manifest['ok'] else 'partial/failed; inspect run_manifest.json'}")
    return 0 if manifest["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
