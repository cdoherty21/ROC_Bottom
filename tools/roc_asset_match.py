"""Conservative local Unreal asset reuse. Geographic geometry remains authoritative.

Names and tags are heuristics, not photographic verification. No downloads, purchases,
asset modifications or changes to the underlying world snapshot.
"""
import json
import os
import runpy
import math
import re
from pathlib import Path

STYLES = {"brick": ("brick", "masonry"), "stone": ("stone", "granite", "limestone"),
          "concrete": ("concrete", "cement"), "glass": ("glass", "glazing"),
          "house": ("house", "residential", "siding", "clapboard")}
PARTS = {"wall", "walls", "door", "doors", "window", "windows", "roof", "trim", "corner",
         "module", "modular", "facade", "panel", "floor", "kit", "lod", "proxy", "interior",
         "collision", "decal", "sign", "stairs", "balcony"}
FULL = {"building", "buildings", "house", "warehouse", "tower", "storefront", "office", "apartment"}
ROOTS = {"citysample", "citysamplebuildings", "megascans", "quixel", "rocassetlibrary"}


def words(value):
    value = re.sub(r"([a-z])([A-Z])", r"\1 \2", str(value))
    return set(re.findall(r"[a-z]+", value.lower()))


def approved(path):
    parts = str(path).split("/")
    return (len(parts) > 3 and parts[1] == "Game"
            and any(re.sub(r"[^a-z0-9]", "", p.lower()) in ROOTS for p in parts[2:-1])
            and not any(p.lower().startswith("rocgenerated") for p in parts))


def leaf(path):
    return str(path).split("/")[-1].split(".")[0]


def classify(path, style):
    tokens = words(leaf(path))
    return bool(tokens.intersection(STYLES.get(style, ())))


def material_candidates(paths, style):
    return sorted(p for p in paths if approved(p) and classify(p, style)
                  and not words(leaf(p)).intersection({"decal", "blend", "master", "function", "vertex", "interior"}))


def prefab_candidates(paths, style):
    return sorted(p for p in paths if approved(p) and classify(p, style)
                  and words(leaf(p)).intersection(FULL)
                  and not words(leaf(p)).intersection(PARTS))


def fit(target, bounds):
    """Return scale, yaw adjustment and score, or reject excessive deformation.
    All dimensions are centimetres. Mesh bounds may have arbitrary pivots.
    """
    if len(target) != 3 or len(bounds) != 3:
        return None
    if any(not math.isfinite(v) or v <= 0 for v in (*target, *bounds)):
        return None
    options = []
    for turn in (0, 90):
        size = bounds if turn == 0 else (bounds[1], bounds[0], bounds[2])
        ratio = tuple(a / b for a, b in zip(target, size))
        if all(.85 <= r <= 1.15 for r in ratio):
            scale = ratio if turn == 0 else (ratio[1], ratio[0], ratio[2])
            options.append((sum(abs(math.log(r)) for r in ratio), turn, scale))
    return min(options) if options else None


def protected(record):
    return bool(record.get("protected") or record.get("landmark") or record.get("scan")
                or record.get("reviewed_facades") or record.get("facade_status") != "estimated")


def bounds_of(mesh):
    b = mesh.get_bounding_box()
    lo, hi = b.min, b.max
    return ((lo.x, lo.y, lo.z), (hi.x, hi.y, hi.z))


class Matcher:
    def __init__(self, unreal, config, folder):
        self.u = unreal
        self.lib = unreal.EditorAssetLibrary
        self.folder = Path(folder)
        self.records = {r["asset_id"]: r for r in config["buildings"]}
        self.normalized = {}
        for key in self.records:
            self.normalized.setdefault(re.sub(r"[^a-z0-9]", "", key.lower()), []).append(key)
        self.results = {}
        self.materials = {}
        self.prefabs = {}
        self.errors = []
        self.cache = {}
        self.visual = {}
        self.visual_rank = None
        self.modules = {}
        self.visual_report = config.get("visual_report", {})
        try:
            # Registry listing only; load candidates lazily and never load every mesh.
            paths = sorted(p for p in self.lib.list_assets("/Game", recursive=True,
                           include_folder=False) if approved(p))
            for p in paths:
                try:
                    # EditorAssetLibrary resolves the string path across UE versions.
                    data = self.lib.find_asset_data(p)
                    cls = str(data.asset_class_path.asset_name)
                    if cls == "StaticMesh" and "/ROCAssetLibrary/" in p and leaf(p).lower().startswith("sm_roc_facadepanel_"):
                        for style in STYLES:
                            if classify(p, style):
                                self.modules.setdefault(style, []).append(p)
                    for style in STYLES:
                        if cls in ("Material", "MaterialInstanceConstant") and material_candidates([p], style):
                            self.materials.setdefault(style, []).append(p)
                        elif cls == "StaticMesh" and prefab_candidates([p], style):
                            self.prefabs.setdefault(style, []).append(p)
                except Exception as exc:
                    if len(self.errors) < 20:
                        self.errors.append(str(exc))
        except Exception as exc:
            self.errors.append(str(exc))

        if os.environ.get("ROC_VISUAL_MATCH","1")!="0" and any(r.get("visual_references") for r in self.records.values()):
            try:
                self.visual_rank=runpy.run_path(str(self.folder/"roc_visual_rank.py"))
                renderer=runpy.run_path(str(self.folder/"roc_unreal_previews.py"))
                # Interleave styles and asset types; inspect names only for initial shortlist.
                groups=[(kind,paths) for style in STYLES for kind,paths in
                        (("prefab",self.prefabs.get(style,[])),("material",self.materials.get(style,[])),
                         ("module",self.modules.get(style,[]))) if paths]
                candidates=[]
                for i in range(8):
                    for kind,paths in groups:
                        if i<len(paths) and (paths[i],kind) not in candidates:
                            candidates.append((paths[i],kind))
                self.visual,errors=renderer["build"](unreal,candidates,self.folder,self.load)
                self.errors.extend(errors)
            except Exception:
                self.errors.append("Visual preview generation unavailable; using geometric matching.")

    def visual_score(self,record,path):
        if not self.visual_rank or not record.get("visual_references"):
            return None
        return self.visual_rank["score"](record["visual_references"],self.visual.get(path,[]))

    def choices(self,record,groups):
        paths=list(groups.get(record["style"],[]))
        if self.visual_rank and record.get("visual_references"):
            # Photo can override an estimated material category, but never dimensions.
            extra=[p for style in STYLES for p in groups.get(style,[])
                   if p in self.visual and self.visual_score(record,p) is not None]
            return self.visual_rank["order"](list(dict.fromkeys(paths+extra)),record["visual_references"],self.visual)
        return paths

    def mark(self,result,record,status,path):
        result.update(status=status,asset=path)
        score=self.visual_score(record,path)
        if score is not None:
            result.update(visual_score=round(score,5),source="mapillary_preview_similarity",
                          references=[{k:v for k,v in r.items() if k!="descriptor"}
                                      for r in record["visual_references"]])

    def load(self, path):
        if path not in self.cache:
            self.cache[path] = self.lib.load_asset(path)
        return self.cache[path]

    def identify(self, name):
        if name in self.records:
            return name
        # FBX import may prefix the original object with the chunk filename.
        normalized = re.sub(r"[^a-z0-9]", "", name.lower())
        matches = self.normalized.get(normalized, [])
        if not matches:
            # Require the ROC prefix; allow FBX chunk prefixes and sanitized punctuation.
            matches = [key for token, keys in self.normalized.items()
                       if normalized.endswith(token) for key in keys]
        return matches[0] if len(matches) == 1 else None

    def apply(self, actor, mesh):
        key = self.identify(mesh.get_name())
        if not key:
            return
        record = self.records[key]
        if key in self.results:
            return
        result = {"id": record["id"], "style": record["style"],
                  "appearance": "unverified", "source": record.get("style_source", "estimated"),
                  "status": "fallback", "asset": None}
        self.results[key] = result
        if protected(record):
            result["status"] = "preserved_evidence"
            return
        try:
            component = actor.get_component_by_class(self.u.StaticMeshComponent)
            if record.get("rectangle"):
                picked = self.place_prefab(actor, component, record)
                if picked:
                    self.mark(result,record,"prefab_match",picked)
                    return
                if record.get("visual_references") and record.get("walls_cm"):
                    picked=self.place_modules(record)
                    if picked:
                        self.mark(result,record,"modular_match",picked)
                        return
            # Preserve exact mapped outline and collision; only the facade slot changes.
            for index in range(component.get_num_materials()):
                old = component.get_material(index)
                if not old or not old.get_name().lower().startswith("m_roc_facade_"):
                    continue
                for p in self.choices(record,self.materials)[:24]:
                    material = self.load(p)
                    if isinstance(material, self.u.MaterialInterface):
                        component.set_material(index, material)
                        self.mark(result,record,"material_match",p)
                        break
        except Exception as exc:
            result["error"] = str(exc)[:500]
            self.u.log_warning("ROC asset matching: " + str(exc))

    def place_prefab(self, original, component, record):
        r = record["rectangle"]
        target = (r["width_cm"], r["depth_cm"], r["height_cm"])
        choices = []
        for p in self.choices(record,self.prefabs)[:64]:
            try:
                mesh = self.load(p)
                if not isinstance(mesh, self.u.StaticMesh):
                    continue
                lo, hi = bounds_of(mesh)
                match = fit(target, tuple(b-a for a,b in zip(lo,hi)))
                if match:
                    visual=self.visual_score(record,p)
                    choices.append((match[0]+(.8*visual if visual is not None else .9 if record.get("visual_references") and self.visual else 0), p, match, lo, hi))
            except Exception:
                continue
        if not choices:
            return None
        _, path, (_, turn, scale), lo, hi = min(choices)
        yaw = r["yaw_deg"] + turn
        a = math.radians(yaw)
        cx = (lo[0] + hi[0]) * .5 * scale[0]
        cy = (lo[1] + hi[1]) * .5 * scale[1]
        x, y, z = r["center_base_cm"]
        location = self.u.Vector(x-cx*math.cos(a)+cy*math.sin(a),
                                 y-cx*math.sin(a)-cy*math.cos(a), z-lo[2]*scale[2])
        actors = self.u.get_editor_subsystem(self.u.EditorActorSubsystem)
        replacement = None
        try:
            replacement = actors.spawn_actor_from_class(self.u.StaticMeshActor, location,
                                      self.u.Rotator(pitch=0, yaw=yaw, roll=0))
            if not replacement:
                return None
            c = replacement.get_component_by_class(self.u.StaticMeshComponent)
            c.set_static_mesh(self.load(path))
            replacement.set_actor_scale3d(self.u.Vector(*scale))
            # Geographic shell remains the sole collision authority.
            replacement.set_actor_enable_collision(False)
            replacement.set_actor_label("ROC_Matched_" + record["asset_id"])
            replacement.set_folder_path("ROCBottom/Matched")
            component.set_visibility(False, True)
            return path
        except Exception:
            component.set_visibility(True, True)
            if replacement:
                actors.destroy_actor(replacement)
            raise

    def place_modules(self,record):
        """Only explicitly curated facade panels: local X width, Y depth, Z up.
        Retain shell and collision; place panels just outside straight walls.
        """
        actors=self.u.get_editor_subsystem(self.u.EditorActorSubsystem)
        h=record["height_cm"]
        if not 250<=h<=2000 or len(record["walls_cm"])!=4:
            return None
        for path in self.choices(record,self.modules)[:12]:
            if self.visual_score(record,path) is None:
                continue
            spawned=[]
            try:
                mesh=self.load(path)
                lo,hi=bounds_of(mesh)
                w,d,mh=(b-a for a,b in zip(lo,hi))
                if not (100<=w<=1200 and 1<=d<=40 and 200<=mh<=600):
                    continue
                floors=max(1,round(h/mh))
                sz=h/(floors*mh)
                if not .85<=sz<=1.15:
                    continue
                plan=[]
                for ax,ay,bx,by in record["walls_cm"]:
                    dx,dy=bx-ax,by-ay
                    length=math.hypot(dx,dy)
                    n=max(1,round(length/w))
                    sx=length/(n*w)
                    if not .85<=sx<=1.15:
                        plan=[]
                        break
                    ux,uy=dx/length,dy/length
                    # OSM exterior CCW becomes clockwise in Unreal; outside is left.
                    nx,ny=-uy,ux
                    yaw=math.degrees(math.atan2(uy,ux))
                    for i in range(n):
                        for j in range(floors):
                            x=ax+ux*((i+.5)*length/n-(lo[0]+hi[0])*.5*sx)+nx*(2-lo[1])
                            y=ay+uy*((i+.5)*length/n-(lo[0]+hi[0])*.5*sx)+ny*(2-lo[1])
                            z=record["base_cm"]+j*h/floors-lo[2]*sz
                            plan.append((x,y,z,yaw,sx,sz))
                if not plan or len(plan)>80:
                    continue
                for x,y,z,yaw,sx,sz in plan:
                    a=actors.spawn_actor_from_class(self.u.StaticMeshActor,self.u.Vector(x,y,z),
                                     self.u.Rotator(pitch=0,yaw=yaw,roll=0))
                    if not a:
                        raise RuntimeError("Module placement failed")
                    spawned.append(a)
                    a.get_component_by_class(self.u.StaticMeshComponent).set_static_mesh(mesh)
                    a.set_actor_scale3d(self.u.Vector(sx,1,sz))
                    a.set_actor_enable_collision(False)
                    a.set_folder_path("ROCBottom/Matched")
                    a.set_actor_label("ROC_Panel_"+record["asset_id"])
                return path
            except Exception:
                for a in spawned:
                    actors.destroy_actor(a)
        return None

    def finish(self):
        rows = [self.results.get(k, {"id": r["id"], "status": "unidentified_mesh",
                "appearance": "unverified"}) for k, r in sorted(self.records.items())]
        counts = {}
        for row in rows:
            status = row["status"]
            counts[status] = counts.get(status, 0) + 1
        report = {"schema": 1, "counts": counts, "buildings": rows,
                  "candidate_materials": sum(map(len, self.materials.values())),
                  "candidate_prefabs": sum(map(len, self.prefabs.values())),
                  "errors": self.errors, "visual_review": "unverified",
                  "visual_reference_report":self.visual_report,"previewed_assets":len(self.visual)}
        temp = self.folder / "asset-matching.tmp"
        temp.write_text(json.dumps(report, indent=2), encoding="utf-8")
        temp.replace(self.folder / "asset-matching.json")
        self.u.log("ROC asset matching: " + json.dumps(counts))
        return report
