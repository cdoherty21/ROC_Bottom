"""Render temporary facade-facing asset previews, leaving source assets untouched."""
import math


def crop_bounds(width, height):
    if not all(math.isfinite(x) and x>0 for x in (width,height)):
        return None
    span=max(width,height)*1.03
    return [(1-width/span)/2,(1-height/span)/2,(1+width/span)/2,(1+height/span)/2]


def preview(u,mesh,material,file,front="-Y"):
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
        width,height=2*extent.x,2*extent.z
        crop=crop_bounds(width,height)
        if crop is None:
            return None
        span=max(width,height)*1.03
        d=extent.y+span*2+100
        side=1 if front=="+Y" else -1
        cam=actors.spawn_actor_from_class(u.SceneCapture2D,u.Vector(origin.x,origin.y+side*d,origin.z),
                                         u.Rotator(pitch=0,yaw=-90 if side==1 else 90,roll=0))
        cap=cam.get_editor_property("capture_component2d")
        cap.set_editor_property("capture_every_frame",False)
        cap.set_editor_property("capture_on_movement",False)
        cap.set_editor_property("primitive_render_mode",u.SceneCapturePrimitiveRenderMode.PRM_USE_SHOW_ONLY_LIST)
        cap.set_editor_property("show_only_actors",[obj])
        cap.set_editor_property("projection_type",u.CameraProjectionMode.ORTHOGRAPHIC)
        cap.set_editor_property("ortho_width",span)
        cap.set_editor_property("capture_source",u.SceneCaptureSource.SCS_BASE_COLOR)
        target=u.RenderingLibrary.create_render_target2d(obj,256,256,u.TextureRenderTargetFormat.RTF_RGBA8)
        cap.set_editor_property("texture_target",target)
        cap.capture_scene()
        u.RenderingLibrary.export_render_target(obj,target,str(file.parent),file.name)
        return crop if file.is_file() and file.stat().st_size>0 else None
    finally:
        for actor in (cam,obj):
            if actor:
                try:
                    actors.destroy_actor(actor)
                except Exception:
                    pass
