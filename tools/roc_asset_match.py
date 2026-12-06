"""Conservative local Unreal asset reuse. Geographic geometry remains authoritative.

Names and tags are heuristics, not photographic verification. No downloads, purchases,
asset modifications or changes to the underlying world snapshot.
"""
import json
import hashlib
import os
import runpy
import subprocess
import tempfile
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

# Only opt-in, imported and rights-reviewed materials in this exact Unreal folder.
# Never open Twinmotion's proprietary cache, or treat a downloaded file as licensed.
TWIN_ROOT = "/Game/ROCAssetLibrary/Twinmotion/"
SURFACE_ROLES = {
    "brick": ("brick", "masonry"), "stone": ("stone", "limestone", "granite", "travertine"),
    "concrete": ("concrete", "cement"), "glass": ("glass", "glazing"),
    "house": ("siding", "clapboard", "wood"), "asphalt": ("asphalt", "tarmac", "bitumen"),
    "roof": ("roofing", "roof", "slate", "membrane"), "metal": ("metal", "steel", "aluminum"),
}
SIBLEY_PREFER = {"brick": {"roman", "brown", "orange", "weathered", "aged"},
                 "stone": {"limestone", "cream", "aged"}, "glass": {"dark", "reflective"},
                 "roof": {"flat", "membrane", "dark"}}

def twin_candidates(paths, role, prefer=()):
    """Deterministic role and appearance ranking; never admit generated or unrelated assets."""
    keys = set(SURFACE_ROLES.get(role, ()))
    forbidden = {"decal", "blend", "master", "function", "vertex", "interior",
                 "emissive", "light", "lights", "glow"}
    matches = [p for p in paths if str(p).startswith(TWIN_ROOT) and approved(p)
               and words(leaf(p)).intersection(keys)
               and not words(leaf(p)).intersection(forbidden) and not kit_material(p)]
    return sorted(matches, key=lambda p: (-len(words(leaf(p)).intersection(prefer)), p))

def surface_role(name, record=None):
    name = name.lower()
    if name.startswith("m_roc_facade_") and record:
        return record.get("style")
    if name.startswith("m_roc_architectural_trim") and record and record.get("profile") == "sibley":
        return "stone"
    if name.startswith("m_roc_recessed_glazing") and record and record.get("profile") == "sibley":
        return "glass"
    if name.startswith("m_roc_roof") and record and record.get("profile") == "sibley":
        return "roof"  # Never blanket the flat roof with copper intended for the clock tower.
    if not record:
        if name in ("m_roc_road", "m_roc_parking"):
            return "asphalt"
        if name == "m_roc_sidewalk":
            return "concrete"
    return None



def words(value):
    value = re.sub(r"([a-z])([A-Z])", r"\1 \2", str(value))
    return set(re.findall(r"[a-z]+", value.lower()))


# Float/HDR texture sources (HDR, half/single float) have no 8/16-bit PNG export.
FLOAT_COMPRESSION = ("HDR", "HALF_FLOAT", "SINGLEFLOAT", "SINGLE_FLOAT", "F32", "BC6")


def png_exportable(u, tex):
    """Cheap pre-check before a texture export: skip float/HDR or virtual textures."""
    try:
        setting = str(tex.get_editor_property("compression_settings")).upper()
    except Exception:
        return False
    if any(token in setting for token in FLOAT_COMPRESSION):
        return False
    try:
        if tex.get_editor_property("virtual_texture_streaming"):
            return False
    except Exception:
        pass
    return True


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


def kit_material(path):
    """CitySample building-kit materials read per-instance custom data (window lights, tint)
    that only the kit's instanced meshes supply; on plain meshes they glow or break."""
    return any(part.lower().startswith("kit_bldg") for part in str(path).split("/"))


def material_candidates(paths, style):
    return sorted(p for p in paths if approved(p) and classify(p, style) and not kit_material(p)
                  and not words(leaf(p)).intersection({"decal", "blend", "master", "function", "vertex", "interior",
                                                       "emissive", "light", "lights", "glow"}))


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


def panel_grid(width, height, module_width, module_height):
    """Conservative full facade grid; never stretch modules beyond 15%."""
    if not all(math.isfinite(v) and v>0 for v in (width,height,module_width,module_height)):
        return None
    cols=max(1,round(width/module_width))
    rows=max(1,round(height/module_height))
    if cols*rows>24:
        return None
    sx=width/(cols*module_width)
    sz=height/(rows*module_height)
    if not (.85<=sx<=1.15 and .85<=sz<=1.15):
        return None
    return cols,rows,sx,sz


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
        self.records = {r["asset_id"]: dict(r) for r in config["buildings"]}
        if os.environ.get("ROC_VISUAL_MATCH","1")=="0":
            for record in self.records.values():
                record.pop("visual_evidence",None)  # includes retry manifests
        self.normalized = {}
        for key in self.records:
            self.normalized.setdefault(re.sub(r"[^a-z0-9]", "", key.lower()), []).append(key)
        self.results = {}
        self.materials = {}
        self.twin_materials = []
        self.twin_surfaces = []
        self.prefabs = {}
        self.panels = {}
        self.panel_budget = 200
        self.errors = []
        self.cache = {}
        self.safety = {}
        self.rejected_materials = 0
        self.visual_cache = {}
        self.visual_budget = 48
        self.render_budget = 24
        self.rendered_assets = 0
        self.preview_cache_hits = 0
        self.visual_summary = config.get("visual_summary", {})
        self.visual_root = Path(os.environ.get("ROC_VISUAL_ROOT", str(self.folder / "visual-cache")))
        self.preview_root = Path(os.environ.get("ROC_VISUAL_PROJECT", str(self.folder))) / "Saved" / "ROCAssetPreviews"
        self.panel_rules = {}
        try:
            raw=json.loads((self.preview_root/"facade-modules.json").read_text(encoding="utf-8"))
            self.panel_rules={k:v for k,v in raw.items() if approved(k) and isinstance(v,dict)
                              and v.get("front") in ("-Y","+Y") and v.get("style") in STYLES}
        except (OSError,ValueError,TypeError,AttributeError):
            pass
        helper = self.folder / "roc_visual_features.py"
        self.compare = runpy.run_path(str(helper))["compare"] if helper.is_file() else None
        self.kits, self.assembly, self.kit_modules = [], None, 0
        if os.environ.get("ROC_KIT_ASSEMBLY", "1") != "0":
            try:
                self.load_kits()
            except Exception as exc:
                self.errors.append("Kit catalog unavailable: " + type(exc).__name__ + ": " + str(exc)[:200])
        try:
            # Registry listing only; load candidates lazily and never load every mesh.
            paths = sorted(p for p in self.lib.list_assets("/Game", recursive=True,
                           include_folder=False) if approved(p))
            for p in paths:
                try:
                    # EditorAssetLibrary resolves the string path across UE versions.
                    data = self.lib.find_asset_data(p)
                    cls = str(data.asset_class_path.asset_name)
                    if cls in ("Material", "MaterialInstanceConstant") and p.startswith(TWIN_ROOT):
                        self.twin_materials.append(p)
                    if cls == "StaticMesh" and p in self.panel_rules:
                        self.panels.setdefault(self.panel_rules[p]["style"],[]).append(p)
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

    def load_kits(self):
        """CitySample kit catalogue, cached per installed-content fingerprint."""
        assembly = self.folder / "roc_kit_assembly.py"
        builder = self.folder / "roc_kit_catalog.py"
        if not assembly.is_file() or not builder.is_file():
            return
        self.assembly = runpy.run_path(str(assembly))
        revision = os.environ.get("ROC_VISUAL_PROJECT_REV", "")
        cache = self.visual_root / "kits" / ((revision[:24] or "unversioned") + ".json")
        catalog = None
        if revision and cache.is_file():
            try:
                catalog = json.loads(cache.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                catalog = None
        if catalog is None:
            # Never catalogue inside the rendering build: loading every kit mesh there makes
            # Unreal build Nanite data for hundreds of meshes (hours). Studio prepares the
            # catalogue first in a headless -nullrhi pass (unreal_bridge.kit_catalog).
            self.errors.append("Kit catalog missing for this project revision; kit assembly skipped")
            return
        self.kits = self.assembly["candidates"](catalog)

    def place_kit(self, record):
        """Lay the best-matching CitySample kit's wall modules on the real footprint."""
        kit, status, detail = self.assembly["choose"](record, self.kits)
        if not kit:
            return None
        poses = self.assembly["placements"](record, kit["module"])
        mesh = self.load(kit["module"]["path"].split(".")[0])
        if not poses or not isinstance(mesh, self.u.StaticMesh):
            return None
        actors = self.u.get_editor_subsystem(self.u.EditorActorSubsystem)
        folder = "ROCBottom/Kits/" + record["id"]
        count = 0
        for i, pose in enumerate(poses):
            actor = actors.spawn_actor_from_class(self.u.StaticMeshActor, self.u.Vector(*pose["location"]),
                                                  self.u.Rotator(pitch=0, yaw=pose["yaw"], roll=0))
            if not actor:
                continue
            component = actor.get_component_by_class(self.u.StaticMeshComponent)
            component.set_static_mesh(mesh)
            actor.set_actor_scale3d(self.u.Vector(*pose["scale"]))
            # The mapped ROC shell keeps collision; the kit is visual dressing only.
            actor.set_actor_enable_collision(False)
            actor.set_actor_label(f"ROC_Kit_{record['id']}_{i}")
            actor.set_folder_path(folder)
            count += 1
        if not count:
            return None
        self.kit_modules += count
        return {"status": status, "asset": kit["name"], "kit": detail, "modules": count,
                "references": [e["image_id"] for e in record.get("visual_evidence", [])]}

    def standalone(self, material):
        """Only opaque, non-emissive, plain-graph materials are safe on a plain facade mesh."""
        key = material.get_path_name()
        if key not in self.safety:
            ok = False
            try:
                base = material.get_base_material()
                ok = (base.get_editor_property("blend_mode") == self.u.BlendMode.BLEND_OPAQUE
                      and not base.get_editor_property("use_material_attributes")
                      and self.u.MaterialEditingLibrary.get_material_property_input_node(
                          base, self.u.MaterialProperty.MP_EMISSIVE_COLOR) is None)
            except Exception as exc:
                if len(self.errors) < 20:
                    self.errors.append("Material check failed: " + type(exc).__name__)
            self.safety[key] = ok
            if not ok:
                self.rejected_materials += 1
        return self.safety[key]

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

    def apply_twin(self, actor, record=None):
        """Only component overrides: preserve FBX assets, collision and all mapped geometry."""
        if os.environ.get("ROC_TWIN_MATERIALS", "1") == "0" or not self.twin_materials:
            return []
        component = actor.get_component_by_class(self.u.StaticMeshComponent)
        if not component:
            return []
        changes = []
        for index in range(component.get_num_materials()):
            old = component.get_material(index)
            if not old:
                continue
            role = surface_role(old.get_name(), record)
            if not role:
                continue
            prefer = SIBLEY_PREFER.get(role, ()) if record and record.get("profile") == "sibley" else ()
            paths = twin_candidates(self.twin_materials, role, prefer)[:12]
            if record and role == record.get("style") and record.get("visual_evidence"):
                ranked = [(self.visual_score(record, p), i, p) for i, p in enumerate(paths)]
                paths = [p for _, _, p in sorted(ranked, key=lambda x: (x[0] if x[0] is not None else 2.0, x[1]))]
            for path in paths:
                try:
                    mat = self.load(path)
                    if isinstance(mat, self.u.MaterialInterface) and self.standalone(mat):
                        component.set_material(index, mat)
                        changes.append({"slot": index, "role": role, "asset": path})
                        break
                except Exception as exc:
                    if len(self.errors) < 20:
                        self.errors.append("Twinmotion material skipped: " + str(exc)[:180])
        return changes

    def apply(self, actor, mesh):
        key = self.identify(mesh.get_name())
        if not key:
            # Only street surface roles, never terrain/aerials, trees or road markings.
            if "sm_roc_streets_" in mesh.get_name().lower():
                self.twin_surfaces.extend(self.apply_twin(actor))
            return
        record = self.records[key]
        if key in self.results:
            return
        result = {"id": record["id"], "style": record["style"],
                  "appearance": "unverified", "source": record.get("style_source", "estimated"),
                  "status": "fallback", "asset": None}
        self.results[key] = result
        if protected(record) and not record.get("material_only"):
            result["status"] = "preserved_evidence"
            return
        if record.get("material_only") and record.get("profile") == "sibley":
            result["profile"] = "sibley"
            result["reference"] = record.get("landmark_reference")
            result["unverified_details"] = ["clock tower placement and geometry", "window and storefront dimensions", "material scale and color"]
            changes = self.apply_twin(actor, record)
            result.update(status="material_match" if changes else "fallback",
                          asset=changes[0]["asset"] if changes else None,
                          twin_materials=changes)
            return  # Never replace the landmark with a generic prefab or kit.
        changes = self.apply_twin(actor, record)
        if changes:
            result.update(status="material_match", asset=changes[0]["asset"], twin_materials=changes)
            return
        try:
            if self.kits and record.get("footprint_cm"):
                placed = self.place_kit(record)
                if placed:
                    result.update(placed)
                    return
        except Exception as exc:
            result["kit_error"] = str(exc)[:300]
            self.u.log_warning("ROC kit assembly: " + str(exc))
        try:
            component = actor.get_component_by_class(self.u.StaticMeshComponent)
            if record.get("rectangle"):
                picked = self.place_prefab(actor, component, record)
                if picked:
                    visual = self.visual_score(record, picked)
                    result.update(status="photo_prefab_match" if visual is not None else "prefab_match",
                                  asset=picked, visual_score=visual,
                                  references=[e["image_id"] for e in record.get("visual_evidence",[])])
                    return
            # Opt-in, orientation-reviewed modular panels; the geographic shell stays visible.
            try:
                modules=self.place_panels(record)
            except Exception as exc:
                modules=[]
                self.u.log_warning("ROC modular fallback: "+str(exc))
            if modules:
                result.update(status="photo_modular_match", asset=modules,
                              references=[e["image_id"] for e in record.get("visual_evidence",[])])
                return
            # Preserve exact mapped outline and collision; only the facade slot changes.
            for index in range(component.get_num_materials()):
                old = component.get_material(index)
                if not old or not old.get_name().lower().startswith("m_roc_facade_"):
                    continue
                for p in self.rank_materials(record):
                    material = self.load(p)
                    if isinstance(material, self.u.MaterialInterface) and self.standalone(material):
                        component.set_material(index, material)
                        visual = self.visual_score(record, p)
                        result.update(status="photo_material_match" if visual is not None else "material_match",
                                      asset=p, visual_score=visual,
                                      references=[e["image_id"] for e in record.get("visual_evidence",[])])
                        break
        except Exception as exc:
            result["error"] = str(exc)[:500]
            self.u.log_warning("ROC asset matching: " + str(exc))

    def place_panels(self, record):
        # Only rectangular, measured buildings with actual matching photo evidence;
        # no arbitrary windows, doors, corners, deep meshes or guessed facing axes.
        walls=record.get("walls_cm",[])
        if not record.get("rectangle") or not record.get("visual_evidence") or not self.panels:
            return []
        actors=self.u.get_editor_subsystem(self.u.EditorActorSubsystem)
        placed=[]
        selected=[]
        try:
            for wi,wall in enumerate(walls):
                evidence=[e for e in record["visual_evidence"] if e.get("wall")==wi]
                if not evidence:
                    continue
                ax,ay,bx,by,base,height=wall
                dx,dy=bx-ax,by-ay
                length=math.hypot(dx,dy)
                if length<400 or height<250:
                    continue
                # Leave a margin at corners and roofline; only visual overlays.
                width=length-40
                height=height-20
                choices=[]
                for path in self.panels.get(record["style"],[])[:16]:
                    mesh=self.load(path)
                    if not isinstance(mesh,self.u.StaticMesh):
                        continue
                    lo,hi=bounds_of(mesh)
                    w,d,h=(hi[i]-lo[i] for i in range(3))
                    if not (0<d<=35 and w>=100 and h>=100):
                        continue
                    grid=panel_grid(width,height,w,h)
                    score=self.visual_score(dict(record,visual_evidence=evidence),path)
                    if grid and score is not None and score<.65 and grid[0]*grid[1]<=self.panel_budget-len(placed):
                        choices.append((score,path,lo,hi,grid))
                if not choices:
                    continue
                _,path,lo,hi,(cols,rows,sx,sz)=min(choices)
                # CCW map ring becomes CW after north -> -Y. Exterior is left of
                # wall direction in UE XY. +Y local aligns with that exterior.
                yaw=math.degrees(math.atan2(dy,dx))
                if self.panel_rules[path]["front"]=="-Y":
                    yaw+=180
                rad=math.radians(yaw)
                ux,uy=dx/length,dy/length
                nx,ny=-uy,ux
                # Place back of panel 2cm outside the original wall, keeping
                # original collision and avoiding coplanar surface z-fighting.
                cy=(lo[1]+hi[1])/2
                cx=(lo[0]+hi[0])/2*sx
                depth=(hi[1]-lo[1])/2+2
                for row in range(rows):
                    for col in range(cols):
                        along=20+(col+.5)*width/cols
                        tx=ax+ux*along+nx*depth
                        ty=ay+uy*along+ny*depth
                        tx-=cx*math.cos(rad)-cy*math.sin(rad)
                        ty-=cx*math.sin(rad)+cy*math.cos(rad)
                        tz=base+10+row*height/rows-lo[2]*sz
                        actor=actors.spawn_actor_from_class(self.u.StaticMeshActor,self.u.Vector(tx,ty,tz),
                                  self.u.Rotator(pitch=0,yaw=yaw,roll=0))
                        if not actor:
                            raise RuntimeError("Facade module placement failed")
                        placed.append(actor)
                        actor.get_component_by_class(self.u.StaticMeshComponent).set_static_mesh(self.load(path))
                        actor.set_actor_scale3d(self.u.Vector(sx,1,sz))
                        actor.set_actor_enable_collision(False)
                        actor.set_actor_label("ROC_Panel_"+record["asset_id"])
                        actor.set_folder_path("ROCBottom/Matched")
                selected.append(path)
            self.panel_budget-=len(placed)
            return selected
        except Exception:
            for actor in placed:
                actors.destroy_actor(actor)
            raise

    def image_features(self, path, crop=None):
        python = os.environ.get("ROC_VISUAL_PYTHON")
        if not python or not self.compare:
            return None
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        helper = self.folder / "roc_visual_features.py"
        try:
            args=[python,str(helper),str(path),str(self.visual_root/"images")]
            if crop is not None:
                args.append(json.dumps(crop))
            proc = subprocess.run(args,
                                  capture_output=True, text=True, timeout=90, creationflags=flags)
            return json.loads(proc.stdout) if proc.returncode == 0 else None
        except Exception:
            return None

    def rendered_features(self,path):
        """Prefer cached/actual native preview; keep texture export as fallback."""
        if os.environ.get("ROC_VISUAL_MATCH","1")=="0":
            return None
        revision=os.environ.get("ROC_VISUAL_PROJECT_REV","")
        helper=self.folder/"roc_unreal_previews.py"
        if not revision or not helper.is_file():
            return None
        try:
            model=os.environ.get("ROC_OPENCLIP_CHECKPOINT","")
            stamp=""
            if model and Path(model).is_file():
                info=Path(model).stat()
                stamp=str((info.st_size,info.st_mtime_ns,os.environ.get("ROC_OPENCLIP_ARCH","ViT-B-32")))
            front=self.panel_rules.get(path,{}).get("front","-Y")
            key=hashlib.sha256(json.dumps([1,path,revision,stamp,front]).encode()).hexdigest()
            cache=self.visual_root/"rendered"/(key+".json")
            if cache.is_file():
                try:
                    feature=json.loads(cache.read_text(encoding="utf-8"))
                    if feature:
                        self.preview_cache_hits+=1
                        return feature
                except (ValueError,OSError):
                    pass
            if self.render_budget<=0:
                return None
            self.render_budget-=1
            asset=self.load(path)
            if isinstance(asset,self.u.MaterialInterface):
                mesh=self.lib.load_asset("/Engine/BasicShapes/Cube")
                material=asset
            elif isinstance(asset,self.u.StaticMesh):
                mesh,material=asset,None
            else:
                return None
            if not mesh:
                return None
            capture=runpy.run_path(str(helper))["preview"]
            with tempfile.TemporaryDirectory() as temp:
                image=Path(temp)/"preview.png"
                crop=capture(self.u,mesh,material,image,front)
                feature=self.image_features(image,crop) if crop else None
            if feature:
                cache.parent.mkdir(parents=True,exist_ok=True)
                tmp=cache.with_suffix(".tmp")
                tmp.write_text(json.dumps(feature),encoding="utf-8")
                tmp.replace(cache)
                self.rendered_assets+=1
                # Bound only our derived preview cache, never source assets.
                try:
                    for stale in sorted(cache.parent.glob("*.json"),key=lambda p:p.stat().st_mtime,reverse=True)[1000:]:
                        stale.unlink()
                except OSError:
                    pass
                return feature
        except Exception as exc:
            if len(self.errors)<20:
                self.errors.append("Native preview unavailable: "+type(exc).__name__)
        return None

    def asset_features(self, path):
        if path in self.visual_cache:
            return self.visual_cache[path]
        self.visual_cache[path]=[]
        if not self.compare or os.environ.get("ROC_VISUAL_MATCH","1")=="0":
            return []
        # Optional facade-facing render(s), named by SHA256 of the exact object path.
        # Otherwise extract actual base-color texture pixels through Unreal's exporter.
        key=hashlib.sha256(path.encode()).hexdigest()
        preview=self.preview_root/(key+".png")
        if preview.is_file():
            feature=self.image_features(preview)
            if feature:
                self.visual_cache[path]=[feature]
                return [feature]
        feature=self.rendered_features(path)
        if feature:
            self.visual_cache[path]=[feature]
            return [feature]
        if self.visual_budget<=0:
            return []
        try:
            asset=self.load(path)
            mats=[]
            if isinstance(asset,self.u.MaterialInterface):
                mats=[asset]
            elif isinstance(asset,self.u.StaticMesh):
                mats=[s.material_interface for s in asset.get_editor_property("static_materials") if s.material_interface]
            lib=self.u.MaterialEditingLibrary
            get=getattr(lib,"get_material_used_textures",None) or getattr(lib,"get_used_textures",None)
            if not get:
                return []
            textures={}
            for mat in mats[:8]:
                try:
                    for tex in get(mat):
                        if not isinstance(tex,self.u.Texture2D):
                            continue
                        n=words(tex.get_name())
                        # Never compare normal/roughness/packed masks to street photos.
                        if n.intersection({"normal","roughness","metallic","mask","orm","ao","opacity","n","r","m","arm","height","displacement"}):
                            continue
                        if not n.intersection({"albedo","diffuse","basecolor","color","base","bc","d","col"}):
                            continue
                        textures[tex.get_path_name()]=tex
                except Exception:
                    continue
            for texpath,tex in sorted(textures.items())[:2]:
                if self.visual_budget<=0:
                    break
                self.visual_budget-=1
                # Cache against local uasset bytes metadata; never write source assets.
                pkg=texpath.split(".")[0]
                project=Path(os.environ.get("ROC_VISUAL_PROJECT",str(self.folder)))
                local=project/"Content"/(pkg.removeprefix("/Game/")+".uasset")
                stamp=""
                if local.is_file():
                    st=local.stat()
                    stamp=str((st.st_size,st.st_mtime_ns))
                model=os.environ.get("ROC_OPENCLIP_CHECKPOINT","")
                if model and Path(model).is_file():
                    ms=Path(model).stat()
                    model+=str((ms.st_size,ms.st_mtime_ns,os.environ.get("ROC_OPENCLIP_ARCH","ViT-B-32")))
                ck=hashlib.sha256((texpath+stamp+model+"v2").encode()).hexdigest()
                cache=self.visual_root/"textures"/(ck+".json")
                feature=None
                if stamp and cache.is_file():
                    try:
                        feature=json.loads(cache.read_text(encoding="utf-8"))
                    except (OSError,ValueError):
                        pass
                if not feature:
                    with tempfile.TemporaryDirectory() as temp:
                        out=Path(temp)/"color.png"
                        task=self.u.AssetExportTask()
                        task.object=tex
                        task.filename=str(out)
                        task.automated=True
                        task.prompt=False
                        task.replace_identical=True
                        # Leave task.exporter unset: Unreal then picks a PNG exporter only if its
                        # SupportsObject accepts the texture's source format. Forcing
                        # TextureExporterPNG on e.g. a float/HDR source is a fatal engine assert
                        # (SupportsTexture) that Python cannot catch and kills the whole build.
                        if not png_exportable(self.u,tex):
                            continue
                        if self.u.Exporter.run_asset_export_task(task) and out.is_file():
                            feature=self.image_features(out)
                    if stamp and feature:
                        cache.parent.mkdir(parents=True,exist_ok=True)
                        tmp=cache.with_suffix(".tmp")
                        tmp.write_text(json.dumps(feature),encoding="utf-8")
                        tmp.replace(cache)
                if feature:
                    self.visual_cache[path].append(feature)
        except Exception as exc:
            if len(self.errors)<20:
                self.errors.append("Visual asset feature unavailable: "+type(exc).__name__)
        return self.visual_cache[path]

    def visual_score(self, record, path):
        refs=[e["features"] for e in record.get("visual_evidence",[]) if e.get("features")]
        if not refs or not self.compare:
            return None
        return self.compare(refs,self.asset_features(path))

    def rank_materials(self, record):
        paths=self.materials.get(record["style"],[])[:24]
        if not record.get("visual_evidence"):
            return paths
        if record.get("style_source")=="estimated":
            paths=list(dict.fromkeys(paths+[p for s in STYLES for p in self.materials.get(s,[])[:8]]))
        ranked=[]
        for index,path in enumerate(paths):
            score=self.visual_score(record,path)
            if score is None and path not in self.materials.get(record["style"],[]):
                continue  # no evidence to override the existing style fallback
            ranked.append((score if score is not None else 2.0,index,path))
        return [p for _,_,p in sorted(ranked)]

    def place_prefab(self, original, component, record):
        r = record["rectangle"]
        target = (r["width_cm"], r["depth_cm"], r["height_cm"])
        choices = []
        candidates = self.prefabs.get(record["style"], [])
        if record.get("visual_evidence") and record.get("style_source") == "estimated":
            candidates = list(dict.fromkeys(candidates + [p for s in STYLES for p in self.prefabs.get(s, [])]))
        for p in candidates[:64]:
            try:
                mesh = self.load(p)
                if not isinstance(mesh, self.u.StaticMesh):
                    continue
                lo, hi = bounds_of(mesh)
                match = fit(target, tuple(b-a for a,b in zip(lo,hi)))
                if match:
                    visual = self.visual_score(record, p)
                    if visual is None and p not in self.prefabs.get(record["style"],[]):
                        continue  # no evidence to override the existing style fallback
                    # Geometry is a hard gate. Visual evidence ranks only fitting candidates.
                    choices.append((match[0] + (visual if visual is not None else 1.0) if record.get("visual_evidence") else match[0], p, match, lo, hi))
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
                  "twinmotion_materials_available": len(self.twin_materials),
                  "twinmotion_street_overrides": self.twin_surfaces,
                  "sibley_profile_found": any(r.get("profile") == "sibley" for r in self.records.values()),
                  "rejected_materials": self.rejected_materials,
                  "kits_available": len(self.kits), "kit_modules_placed": self.kit_modules,
                  "errors": self.errors, "visual_review": "unverified",
                  "photo_guided": sum(r["status"].startswith("photo_") or r["status"] == "kit_photo_match" for r in rows),
                  "visual_budget_remaining":self.visual_budget,
                  "native_previews_rendered":self.rendered_assets,
                  "native_preview_cache_hits":self.preview_cache_hits,
                  "visual_summary":self.visual_summary}
        temp = self.folder / "asset-matching.tmp"
        temp.write_text(json.dumps(report, indent=2), encoding="utf-8")
        temp.replace(self.folder / "asset-matching.json")
        self.u.log("ROC asset matching: " + json.dumps(counts))
        return report
