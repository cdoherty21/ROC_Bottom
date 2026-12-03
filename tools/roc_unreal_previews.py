"""Render temporary Unreal asset previews and cache their descriptors locally."""
import hashlib
import json
import os
from pathlib import Path
import subprocess

MAX_PREVIEWS=36


def preview(u,mesh,material,file):
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    obj=cam=None
    try:
        obj=actors.spawn_actor_from_class(u.StaticMeshActor,u.Vector(0,0,500000),u.Rotator())
        comp=obj.get_component_by_class(u.StaticMeshComponent)
        comp.set_static_mesh(mesh)
        obj.set_actor_enable_collision(False)
        if material is not None:
            comp.set_material(0,material)
        origin,extent=obj.get_actor_bounds(False)
        width=max(1.,2*extent.x)
        height=max(1.,2*extent.z)
        d=extent.y+max(width,height)*2+100
        cam=actors.spawn_actor_from_class(u.SceneCapture2D,u.Vector(origin.x,origin.y-d,origin.z),
                                         u.Rotator(pitch=0,yaw=90,roll=0))
        cap=cam.get_editor_property("capture_component2d")
        cap.set_editor_property("capture_every_frame",False)
        cap.set_editor_property("capture_on_movement",False)
        cap.set_editor_property("primitive_render_mode",u.SceneCapturePrimitiveRenderMode.PRM_USE_SHOW_ONLY_LIST)
        cap.set_editor_property("show_only_actors",[obj])
        cap.set_editor_property("projection_type",u.CameraProjectionMode.ORTHOGRAPHIC)
        cap.set_editor_property("ortho_width",max(width,height)*1.03)
        cap.set_editor_property("capture_source",u.SceneCaptureSource.SCS_BASE_COLOR)
        target=u.RenderingLibrary.create_render_target2d(obj,256,256,u.TextureRenderTargetFormat.RTF_RGBA8)
        cap.set_editor_property("texture_target",target)
        cap.capture_scene()
        u.RenderingLibrary.export_render_target(obj,target,str(file.parent),file.name)
        if not file.is_file() or not file.stat().st_size:
            return None
        span=max(width,height)*1.03
        return [(1-width/span)/2,(1-height/span)/2,(1+width/span)/2,(1+height/span)/2]
    finally:
        for actor in (cam,obj):
            if actor:
                actors.destroy_actor(actor)


def build(u,candidates,folder,loader):
    interpreter=os.environ.get("ROC_VISUAL_PYTHON")
    cache_dir=os.environ.get("ROC_VISUAL_CACHE")
    if not interpreter or not cache_dir:
        return {},["Preview processor not configured."]
    root=Path(cache_dir)
    root.mkdir(parents=True,exist_ok=True)
    folder=Path(folder)
    output={}
    requests=[]
    pending={}
    errors=[]
    cube=None
    model=os.environ.get("ROC_CLIP_CHECKPOINT","")
    try:
        model_key=str(Path(model).stat().st_mtime_ns) if model else ""
    except OSError:
        model_key=""
    # Keep only this feature cache bounded; never touch installed asset files.
    try:
        stale=sorted(root.glob("*.json"),key=lambda p:p.stat().st_mtime,reverse=True)[1000:]
        for item in stale:
            item.unlink()
    except OSError:
        pass
    for path,kind in candidates[:MAX_PREVIEWS]:
        try:
            ident=hashlib.sha256(json.dumps([2,path,kind,model_key,os.environ.get("ROC_CLIP_MODEL",""),
                    os.environ.get("ROC_VISUAL_PROJECT_REV","")]).encode()).hexdigest()
            cache=root/(ident+".json")
            if cache.is_file():
                values=json.loads(cache.read_text(encoding="utf-8"))
                if values:
                    output[path]=values
                    continue
            asset=loader(path)
            if kind=="material":
                if cube is None:
                    cube=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube")
                if not cube or not isinstance(asset,u.MaterialInterface):
                    continue
                mesh,material=cube,asset
            else:
                if not isinstance(asset,u.StaticMesh):
                    continue
                mesh,material=asset,None
            file=folder/(ident+".png")
            crop=preview(u,mesh,material,file)
            if crop:
                requests.append({"id":ident,"file":str(file),"crop":crop})
                pending[path]=(cache,ident)
        except Exception:
            if len(errors)<8:
                errors.append("Preview unavailable for "+path)
    if requests:
        req=folder/"visual-preview-request.json"
        res=folder/"visual-preview-result.json"
        req.write_text(json.dumps(requests),encoding="utf-8")
        try:
            subprocess.run([interpreter,str(folder/"roc_visual_features.py"),str(req),str(res)],
                           check=True,timeout=240,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
                           creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            rows=json.loads(res.read_text(encoding="utf-8"))
            for path,(cache,ident) in pending.items():
                if ident in rows:
                    tmp=cache.with_suffix(".tmp")
                    tmp.write_text(json.dumps([rows[ident]]),encoding="utf-8")
                    tmp.replace(cache)
                    output[path]=[rows[ident]]
        except Exception:
            errors.append("Preview analysis failed; using existing matching.")
        finally:
            for item in requests:
                try:
                    Path(item["file"]).unlink()
                except OSError:
                    pass
    return output,errors
