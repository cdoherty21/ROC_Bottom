"""Regression checks for a reopened default Sibley Square build inside Blender."""
import bpy
from mathutils import Vector


def verify(scene):
    assert len(bpy.data.scenes) == 1
    assert scene.camera.name == 'Main'
    expected = {'Base_5Story', 'Tower_12Story', 'Clock_Tower', 'Storefronts',
                'Roof_Details', 'Presentation'}
    assert {c.name for c in scene.collection.children} == expected
    assert sum(o.type == 'CAMERA' for o in scene.objects) == 5
    assert not any(im.source == 'FILE' and im.filepath for im in bpy.data.images)
    graph = bpy.context.evaluated_depsgraph_get()
    # The first ray must pass through the tower roof to the terrace.
    for x, y, height in [(95, 42, 22.29), (81, 19, 47.1), (23, 17, 22.25)]:
        hit, point, *_ = scene.ray_cast(graph, Vector((x, y, 80)), Vector((0, 0, -1)))
        assert hit and abs(point.z - height) < .01, (x, y, height, point)
    assert sum(o.name.startswith('entry') for o in scene.objects) == 3
    faces = [o.data for o in scene.objects if o.name.startswith('Clock | elevation')]
    assert len(faces) == 4 and len(set(faces)) == 1
    assert sum(m.users > 1 for m in bpy.data.meshes) > 10
    print('Sibley Square passed scene, linked mesh and roof ray checks.')


if __name__ == '__main__':
    verify(bpy.context.scene)
