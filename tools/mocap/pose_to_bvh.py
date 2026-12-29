"""Local, single-person MP4 -> canonical in-place BVH (meters, Y-up, +Z forward)."""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import hashlib
import urllib.request
import platform
import warnings

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation

MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task"
# Name, parent, rest offset (m). +X is anatomical left in the rest pose.
BONES = [
    ("Hips", None, (0, 0, 0)),
    ("Spine", "Hips", (0, .15, 0)),
    ("Chest", "Spine", (0, .18, 0)),
    ("Neck", "Chest", (0, .15, 0)),
    ("Head", "Neck", (0, .10, 0)),
]
for side, sign in (("Left", 1), ("Right", -1)):
    BONES += [
        (side+"Shoulder", "Chest", (sign*.09, .11, 0)),
        (side+"Arm", side+"Shoulder", (sign*.11, 0, 0)),
        (side+"ForeArm", side+"Arm", (sign*.29, 0, 0)),
        (side+"Hand", side+"ForeArm", (sign*.25, 0, 0)),
        (side+"UpLeg", "Hips", (sign*.095, -.05, 0)),
        (side+"Leg", side+"UpLeg", (0, -.42, 0)),
        (side+"Foot", side+"Leg", (0, -.42, 0)),
        (side+"ToeBase", side+"Foot", (0, -.045, .13)),
    ]
OFFSETS = {name: np.array(offset, float) for name, _, offset in BONES}
PARENTS = {name: parent for name, parent, _ in BONES}
CHILDREN = {name: [n for n, p, _ in BONES if p == name] for name in PARENTS}
REQUIRED = (11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28)
OPTIONAL = (7, 8, 19, 20, 31, 32)

def unit(v):
    length = np.linalg.norm(v)
    if length < 1e-7:
        raise ValueError("degenerate pose direction")
    return v / length


def between(a, b):
    """Minimum swing from a to b; handle opposite vectors deterministically."""
    a, b = unit(a), unit(b)
    cross = np.cross(a, b)
    dot = float(np.clip(a @ b, -1, 1))
    if dot < -0.999999:
        axis = unit(np.cross(a, np.eye(3)[np.argmin(np.abs(a))]))
        return Rotation.from_rotvec(axis * np.pi)
    return Rotation.from_quat(np.r_[cross, 1+dot])


def basis(x, up):
    x = unit(x)
    z = unit(np.cross(x, up))
    y = np.cross(z, x)
    return Rotation.from_matrix(np.column_stack((x, y, z)))


def repair_landmarks(points, confidence, threshold=.5, max_gap=5):
    """Interpolate only short, bounded internal gaps; reject unobserved ends."""
    points = np.asarray(points, float).copy()
    confidence = np.asarray(confidence, float)
    if points.shape != (len(points), 33, 3) or confidence.shape != points.shape[:2]:
        raise ValueError("expected N x 33 x 3 landmarks and N x 33 confidence")
    if len(points) < 2:
        raise ValueError("clip must contain at least two frames")
    bad = ((confidence < threshold) | ~np.isfinite(confidence)
           | ~np.isfinite(points).all(axis=2))
    diagnostics = {"low_confidence_frames": int(bad[:, REQUIRED].any(axis=1).sum()),
                   "mean_required_confidence": float(np.nan_to_num(confidence[:, REQUIRED]).mean()),
                   "missing_pose_frames": int(bad[:, REQUIRED].all(axis=1).sum()),
                   "interpolated_landmarks": 0}
    for joint in REQUIRED:
        invalid = bad[:, joint]
        good = np.flatnonzero(~invalid)
        if not good.size or good[0] != 0 or good[-1] != len(points)-1:
            raise ValueError(f"landmark {joint} absent at clip boundary; trim the clip")
        for a, b in zip(good[:-1], good[1:]):
            if b-a-1 > max_gap:
                raise ValueError(f"landmark {joint} has {b-a-1} missing frames; re-record or trim")
            for k in range(a+1, b):
                weight = (k-a)/(b-a)
                points[k, joint] = (1-weight)*points[a, joint] + weight*points[b, joint]
                diagnostics["interpolated_landmarks"] += 1
    # Optional endpoints can be hidden by an avatar's body, hair or clothing.
    optional_fallbacks = 0
    for k,p in enumerate(points):
        if bad[k,7] or bad[k,8]:
            mid=(p[11]+p[12])/2
            up=unit(mid-(p[23]+p[24])/2)
            sideways=unit(p[11]-p[12])
            p[7]=mid+.16*up+.065*sideways
            p[8]=mid+.16*up-.065*sideways
            optional_fallbacks+=2
        for finger, wrist, elbow in ((19,15,13),(20,16,14)):
            if bad[k,finger]:
                p[finger]=p[wrist]+.08*unit(p[wrist]-p[elbow])
                optional_fallbacks+=1
        for toe,ankle in ((31,27),(32,28)):
            if bad[k,toe]:
                side=unit(p[23]-p[24])
                up=unit((p[11]+p[12]-p[23]-p[24])/2)
                forward=unit(np.cross(side,up))
                p[toe]=p[ankle]+.13*forward-.045*up
                optional_fallbacks+=1
    diagnostics["optional_endpoint_fallbacks"]=optional_fallbacks
    points[:, [i for i in range(33) if i not in REQUIRED+OPTIONAL]] = 0
    return points, diagnostics


def targets(p):
    midpoint = lambda a,b: (p[a]+p[b])/2
    hip, shoulders = midpoint(23,24), midpoint(11,12)
    neck = shoulders + (midpoint(7,8)-shoulders)*.35
    d = {"Hips": hip, "Spine": hip+.35*(shoulders-hip),
         "Chest": hip+.75*(shoulders-hip), "Neck": neck, "Head": midpoint(7,8)}
    for s, ids in (("Left",(11,13,15,19,23,25,27,31)), ("Right",(12,14,16,20,24,26,28,32))):
        shoulder,elbow,wrist,finger,hipj,knee,ankle,toe = [p[i] for i in ids]
        d.update({s+"Shoulder":d["Chest"]+.45*(shoulder-d["Chest"]),
                  s+"Arm":shoulder,s+"ForeArm":elbow,s+"Hand":wrist,
                  s+"HandEnd":finger,s+"UpLeg":hipj,s+"Leg":knee,
                  s+"Foot":ankle,s+"ToeBase":toe})
    return d


def solve_frame(p):
    d = targets(p)
    world, local, positions = {}, {}, {}
    body = basis(p[23]-p[24], (p[11]+p[12]-p[23]-p[24])/2)
    chest = basis(p[11]-p[12], d["Neck"]-d["Spine"])
    for n,parent,_ in BONES:
        parent_r = world[parent] if parent else Rotation.identity()
        if n == "Hips":
            r = body
        elif n in ("Spine","Chest"):
            r = chest
        elif n == "Head":
            r = basis(p[7]-p[8], d["Head"]-d["Neck"])
        elif n.endswith("Hand"):
            sign = 1 if n.startswith("Left") else -1
            r = parent_r * between((sign,0,0), parent_r.inv().apply(d[n+"End"]-d[n]))
        elif CHILDREN[n]:
            child = CHILDREN[n][0]
            r = parent_r * between(OFFSETS[child], parent_r.inv().apply(d[child]-d[n]))
        else:
            r = parent_r
        world[n] = r
        local[n] = parent_r.inv()*r
        positions[n] = (positions[parent]+parent_r.apply(OFFSETS[n]) if parent else np.zeros(3))
    return local, positions


def solve(points, confidence, fps, threshold=.5, max_gap=5, smooth=.07, foot_lock=False):
    if not math.isfinite(fps) or fps <= 0 or smooth < 0:
        raise ValueError("invalid FPS or smoothing")
    points, diag = repair_landmarks(points, confidence, threshold, max_gap)
    # MediaPipe world axes -> right-handed BVH. Hip origin is relative, not world travel.
    points *= np.array([1,-1,-1])
    points -= ((points[:,23]+points[:,24])/2)[:,None,:]
    if smooth:
        points = gaussian_filter1d(points,sigma=smooth*fps,axis=0,mode="nearest")
    rotations, fk = zip(*(solve_frame(frame) for frame in points))
    toes = np.array([[f[s+"ToeBase"] for s in ("Left","Right")] for f in fk])
    low = np.min(toes[:,:,1],axis=1)
    source_toes = points[:,[31,32],:]
    # Estimate relative floor only when the estimated support limb is low and moving slowly.
    # Cap corrections to avoid strong vertical jumps from depth errors. No X/Z translation.
    baseline = -float(np.percentile(low,10))
    root = np.zeros((len(points),3))
    source_speed = np.linalg.norm(np.diff(source_toes[:,:, [0,2]],axis=0),axis=2)*fps
    # A low relatively stationary foot is only a stance candidate, not known ground contact.
    near_floor = toes[1:,:,1] <= low[1:,None]+.045
    stance = near_floor & (source_speed < .18)
    support = np.r_[stance[0].any(), stance.any(axis=1)]
    vertical = np.where(support,np.clip(-low-baseline,-.12,.12),0.0)
    root[:,1] = baseline + gaussian_filter1d(vertical,sigma=max(1,smooth*fps),mode="nearest")
    # Opt-in bounded local contact stabilization, not measured camera/world translation.
    if foot_lock:
        contacts=np.vstack([stance[:1],stance])
        anchor=[None,None]
        for i in range(len(points)):
            corrections=[]
            for j in range(2):
                if not contacts[i,j]:
                    anchor[j]=None
                else:
                    if anchor[j] is None:
                        anchor[j]=toes[i,j,[0,2]].copy()
                    corrections.append(anchor[j]-toes[i,j,[0,2]])
            if corrections:
                adjustment=np.mean(corrections,axis=0)
                length=np.linalg.norm(adjustment)
                root[i,[0,2]]=adjustment*min(1,.08/max(length,1e-9))
        root[:,[0,2]]=gaussian_filter1d(root[:,[0,2]],sigma=max(1,smooth*fps),axis=0,mode="nearest")
    # A real single-view walk can have very few reliable stance frames.
    # Reject or attenuate corrections that worsen the measured candidate
    # foot speed or floor residual instead of blindly forcing a foot lock.
    raw_root = root.copy()
    neutral = np.zeros_like(root)
    neutral[:,1] = baseline
    weights = (0.0, 0.0)
    floor_before = None
    if stance.any():
        def metrics(r):
            grounded = toes + r[:,None,:]
            velocity = np.diff(grounded,axis=0)*fps
            total = float(np.linalg.norm(velocity,axis=2)[stance].mean())
            horizontal = float(np.linalg.norm(velocity[:,:,[0,2]],axis=2)[stance].mean())
            floor = float(np.abs(grounded[1:,:,1][stance]).mean())
            return total,horizontal,floor
        base_metrics = metrics(neutral)
        floor_before = base_metrics[2]
        best = neutral
        best_score = (base_metrics[1],base_metrics[2],base_metrics[0])
        delta = raw_root-neutral
        for hw in (1.,.75,.5,.25,0.):
            for vw in (1.,.75,.5,.25,0.):
                candidate = neutral + delta*np.array([hw,vw,hw])
                values = metrics(candidate)
                if any(a>b+1e-8 for a,b in zip(values,base_metrics)):
                    continue
                score=(values[1],values[2],values[0])
                if score<best_score:
                    best, best_score, weights = candidate, score, (hw,vw)
        root = best
    else:
        root = neutral
    before = np.linalg.norm(np.diff(toes,axis=0),axis=2)*fps
    grounded = toes + root[:,None,:]
    after = np.linalg.norm(np.diff(grounded,axis=0),axis=2)*fps
    diag.update({"frames":len(points),"fps":fps,"stance_candidate_samples":int(stance.sum()),
                 "estimated_floor_vertical_correction_max_m":float(np.max(np.abs(root[:,1]-baseline))),
                 "candidate_foot_speed_before_m_s":float(before[stance].mean()) if stance.any() else None,
                 "candidate_foot_speed_after_m_s":float(after[stance].mean()) if stance.any() else None,
                 "root_horizontal_motion":"bounded contact-derived stabilization (max 0.08m); not global travel" if foot_lock else "none; hip-relative monocular input",
                 "horizontal_correction_max_m":float(np.max(np.linalg.norm(root[:,[0,2]],axis=1))),
                 "candidate_floor_residual_before_m":floor_before,
                 "candidate_floor_residual_mean_m":float(np.abs(grounded[1:,:,1][stance]).mean()) if stance.any() else None,
                 "stabilization_weights":{"horizontal":weights[0],"vertical":weights[1]},
                 "candidate_horizontal_speed_before_m_s":float((np.linalg.norm(np.diff(toes[:,:,[0,2]],axis=0),axis=2)*fps)[stance].mean()) if stance.any() else None,
                 "candidate_horizontal_speed_after_m_s":float((np.linalg.norm(np.diff(grounded[:,:,[0,2]],axis=0),axis=2)*fps)[stance].mean()) if stance.any() else None,
                 "warnings":["No reliable global translation or camera calibration; in-place output.",
                             "Conservative contact-based stabilization; foot sliding, jumps and occlusions need visual review." if foot_lock else "Conservative vertical floor correction only; foot sliding, jumps and occlusions need visual review.",
                             "Bone axial twist, fingers and facial motion are not recovered."]})
    if stance.any() and not np.allclose(root,raw_root):
        diag["warnings"].append("Candidate contact corrections were attenuated or rejected when they worsened measured stance quality; manual cleanup may still be needed.")
    if diag["optional_endpoint_fallbacks"]:
        diag["warnings"].append("Some head, hand or toe orientations were estimated from proximal joints because endpoints were not visible.")
    return root, rotations, diag


def bvh_text(root, rotations, fps):
    lines, order = ["HIERARCHY"], []
    def write(n,depth):
        tab = "  "*depth
        order.append(n)
        lines.extend([tab+("ROOT " if depth==0 else "JOINT ")+n,tab+"{",
                      tab+"  OFFSET "+" ".join(f"{v:.7f}" for v in OFFSETS[n]),
                      tab+"  CHANNELS "+("6 Xposition Yposition Zposition " if depth==0 else "3 ")+"Zrotation Xrotation Yrotation"])
        if CHILDREN[n]:
            for c in CHILDREN[n]:
                write(c,depth+1)
        else:
            end = (.06 if n.startswith("Left") else -.06,0,0) if n.endswith("Hand") else ((0,0,.05) if n.endswith("ToeBase") else (0,.10,0))
            lines.extend([tab+"  End Site",tab+"  {",tab+"    OFFSET "+" ".join(map(str,end)),tab+"  }"])
        lines.append(tab+"}")
    write("Hips",0)
    lines.extend(["MOTION",f"Frames: {len(rotations)}",f"Frame Time: {1/fps:.9f}"])
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore",message="Gimbal lock detected.*")
        values = [np.unwrap(np.array([frame[n].as_euler("ZXY") for frame in rotations]),axis=0)*180/np.pi for n in order]
    for i,translation in enumerate(root):
        row = np.concatenate([translation, *(series[i] for series in values)])
        lines.append(" ".join(f"{v:.7f}" for v in row))
    return "\n".join(lines)+"\n"


def ensure_model(path, offline):
    if path.is_file():
        return
    if offline:
        raise FileNotFoundError(f"Missing model {path}; run once without --offline")
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp = path.with_suffix(".download")
    try:
        with urllib.request.urlopen(MODEL_URL,timeout=90) as response, tmp.open("wb") as stream:
            while chunk := response.read(1024*1024):
                stream.write(chunk)
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def infer(video, model, delegate="cpu"):
    if delegate=="gpu" and platform.system()!="Linux":
        raise RuntimeError("MediaPipe Python GPU delegate is supported on Ubuntu Linux only; use --delegate cpu on Windows")
    import cv2
    import mediapipe as mp
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    capture = cv2.VideoCapture(str(video))
    try:
        if not capture.isOpened():
            raise ValueError("cannot open video")
        fps = float(capture.get(cv2.CAP_PROP_FPS))
        if not math.isfinite(fps) or fps<=0:
            raise ValueError("invalid source FPS; convert to constant-FPS MP4")
        options = vision.PoseLandmarkerOptions(
            base_options=python.BaseOptions(model_asset_path=str(model),
                                           delegate=(python.BaseOptions.Delegate.GPU if delegate=="gpu" else python.BaseOptions.Delegate.CPU)),
            running_mode=vision.RunningMode.VIDEO,num_poses=1)
        frames, conf = [], []
        last_stamp = -1
        with vision.PoseLandmarker.create_from_options(options) as landmarker:
            while True:
                ok, image = capture.read()
                if not ok:
                    break
                rgb=cv2.cvtColor(image,cv2.COLOR_BGR2RGB)
                timestamp=max(last_stamp+1,round(len(frames)*1000/fps))
                last_stamp=timestamp
                result=landmarker.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb),timestamp)
                if result.pose_world_landmarks:
                    lm=result.pose_world_landmarks[0]
                    frames.append([[j.x,j.y,j.z] for j in lm])
                    conf.append([min(j.visibility if j.visibility is not None else 0,
                                     j.presence if j.presence is not None else 0) for j in lm])
                else:
                    frames.append(np.full((33,3),np.nan))
                    conf.append(np.zeros(33))
        return np.array(frames), np.array(conf), fps
    finally:
        capture.release()


def write_json(path,data):
    tmp=path.with_suffix(path.suffix+".tmp")
    tmp.write_text(json.dumps(data,indent=2,allow_nan=False)+"\n",encoding="utf-8")
    tmp.replace(path)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--input",required=True,type=Path)
    ap.add_argument("--output",required=True,type=Path)
    ap.add_argument("--model",type=Path,default=Path(__file__).parent/"models"/"pose_landmarker_full.task")
    ap.add_argument("--offline",action="store_true")
    ap.add_argument("--delegate",choices=("cpu","gpu"),default="cpu",help="GPU requires a compatible Ubuntu MediaPipe runtime; CPU works on Windows")
    ap.add_argument("--confidence",type=float,default=.5)
    ap.add_argument("--max-gap",type=int,default=5)
    ap.add_argument("--foot-lock",action="store_true",help="opt-in bounded local contact stabilization (not global root motion)")
    ap.add_argument("--smooth",type=float,default=.07,help="Gaussian smoothing sigma in seconds; 0 disables")
    args=ap.parse_args()
    if not args.input.is_dir() or not 0<=args.confidence<=1 or args.max_gap<0 or args.smooth<0:
        ap.error("invalid input directory or filter configuration")
    if args.delegate=="gpu" and platform.system()!="Linux":
        ap.error("GPU delegate is supported on Ubuntu Linux only; use --delegate cpu on this OS")
    clips=sorted(p for p in args.input.rglob("*") if p.is_file() and p.suffix.lower()==".mp4")
    if not clips:
        ap.error("no MP4 clips found")
    args.output.mkdir(parents=True,exist_ok=True)
    ensure_model(args.model,args.offline)
    model_hash=hashlib.sha256(args.model.read_bytes()).hexdigest()
    reports=[]
    for clip in clips:
        rel=clip.relative_to(args.input)
        target=args.output/rel.with_suffix(".bvh")
        target.parent.mkdir(parents=True,exist_ok=True)
        report={"input":rel.as_posix(),"model_sha256":model_hash,"units":"meters",
                "axes":"Y up, +Z forward; +X anatomical left","delegate":args.delegate}
        try:
            p,c,fps=infer(clip,args.model,args.delegate)
            root,rot,diag=solve(p,c,fps,args.confidence,args.max_gap,args.smooth,args.foot_lock)
            tmp=target.with_suffix(".bvh.tmp")
            tmp.write_text(bvh_text(root,rot,fps),encoding="utf-8")
            tmp.replace(target)
            report.update(diag,status="ok",output=target.relative_to(args.output).as_posix())
        except Exception as exc:
            report.update(status="failed",error=str(exc),stale_output_exists=target.exists())
        write_json(target.with_suffix(".json"),report)
        reports.append(report)
        print(f"{rel}: {report['status']}",flush=True)
    write_json(args.output/"manifest.json",{"clips":reports})
    return int(any(r["status"]!="ok" for r in reports))


if __name__=="__main__":
    raise SystemExit(main())
