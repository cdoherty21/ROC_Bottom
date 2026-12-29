"""Blender 4.3: blender -b -P tools/finish_weapons.py -- ORIGINAL_GLB_DIR OUTPUT_DIR"""
import math
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np

# Linear albedo, metallic fraction and roughness for the Quaternius material slots.
FINISH = {
    'Metal': ((.115, .143, .177), .68, .34),
    'DarkMetal': ((.055, .069, .086), .58, .41),
    'LightMetal': ((.34, .39, .44), .78, .29),
    'Grey': ((.18, .20, .22), .55, .38),
    'Black': ((.022, .026, .031), .04, .69),
    'Black2': ((.047, .051, .055), .13, .55),
    'Green': ((.135, .151, .081), .07, .62),
    'Wood': ((.245, .078, .028), 0, .39),
    'DarkWood': ((.145, .046, .019), 0, .42),
    'Glass': ((.021, .21, .28), .48, .14),
}
for alias, base in [('Main', 'Metal'), ('MainLight', 'Grey'), ('MainDark', 'Black')]:
    FINISH[alias] = FINISH[base]


def grain(wood: bool):
    size = 256 if wood else 128
    y, x = np.mgrid[:size, :size] * (math.tau / size)
    rng = np.random.default_rng(42)
    if wood:
        rings = 24*y + 4*np.sin(4*y + np.sin(x)) + 1.7*np.sin(2*x + y)
        tone = .73 + .069*np.sin(rings) + .052*np.sin(3*rings + x) + .06*np.sin(7*y + np.sin(x)) + rng.normal(0, .045, x.shape)
    else:
        tone = .85 + rng.normal(0, .048, x.shape) + rng.normal(0, .022, (size, 1))
    image = bpy.data.images.new('Walnut' if wood else 'Satin', size, size)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(tone, .1, 1)[:, :, None]
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def finish(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    mesh = obj.data
    if mesh.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.0001)
    bm.normal_update()
    edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle() > .65]
    # Limit each chamfer locally so a small sight cannot clamp the whole model.
    edges = [e for e in edges if all(min(a.calc_length() for a in v.link_edges) > .022
                                     for v in e.verts)]
    result = bmesh.ops.bevel(bm, geom=edges, offset=.008, segments=2, affect='EDGES',
                             clamp_overlap=False)
    bm.normal_update()
    wear = {v for face in result['faces'] for v in face.verts}
    for edge in bm.edges:
        edge.smooth = edge.is_manifold and edge.calc_face_angle() < .99
    for face in bm.faces:
        face.smooth = True
    bm.verts.index_update()
    rim = {v.index for v in wear}
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    modifier = obj.modifiers.new('Face weighted highlights', 'WEIGHTED_NORMAL')
    modifier.keep_sharp = True
    bpy.ops.object.modifier_apply(modifier=modifier.name)

    textures = {}
    for material in mesh.materials:
        name = material.name
        color, metal, rough = FINISH[name]
        if obj.name.startswith('Pistol_6') and name == 'Metal':
            color, metal, rough = FINISH['LightMetal']
        tree = material.node_tree
        shader = tree.nodes.get('Principled BSDF')
        shader.inputs['Metallic'].default_value = metal
        shader.inputs['Roughness'].default_value = rough
        shader.inputs['Base Color'].default_value = (*color, 1)
        wood = 'Wood' in name
        if wood not in textures:
            textures[wood] = grain(wood)
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = textures[wood]
        tree.links.new(tex.outputs[0], shader.inputs['Base Color'])
        material.diffuse_color = (*color, 1)

    # Bake short-range contact shadowing once, shared by adjacent triangles.
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [f.vertices[:] for f in mesh.polygons])
    occlusion = []
    samples = []
    for i in range(24):
        z = math.sqrt((i+.5)/24)
        r = math.sqrt(1-z*z)
        samples.append(Vector((r*math.cos(i*2.4), r*math.sin(i*2.4), z)))
    for v in mesh.vertices:
        frame = v.normal.to_track_quat('Z', 'Y')
        origin = v.co + .002*v.normal
        hits = sum(tree.ray_cast(origin, frame @ ray, .23)[0] is not None for ray in samples)
        occlusion.append(1 - .78*hits/len(samples))
    colors = mesh.color_attributes.new(name='Finish', type='BYTE_COLOR', domain='CORNER')
    mesh.color_attributes.active_color = colors
    while mesh.uv_layers:
        mesh.uv_layers.remove(mesh.uv_layers[0])
    uv = mesh.uv_layers.new(name='Grain')
    for face in mesh.polygons:
        material = mesh.materials[face.material_index]
        wood = 'Wood' in material.name
        for loop in face.loop_indices:
            index = mesh.loops[loop].vertex_index
            x, y, z = mesh.vertices[index].co
            uv.data[loop].uv = (x + y*.3, (z + y*.65)*1.7) if wood else (3*x+y, 3*z+2*y)
            edge = .062 if index in rim and FINISH[material.name][1] > .3 else 0
            colors.data[loop].color = (*(occlusion[index]*(c+edge) for c in material.diffuse_color[:3]), 1)


def separate_motion(obj, stem: str):
    """Use disconnected islands in the original CC0 meshes, in source units."""
    if stem in {'ak', 'aks', 'mp5', 'uzi', 'rifle'}:
        name = 'Magazine'
    elif stem in {'pistol', '1911', 'eagle'}:
        name = 'Slide'
    else:
        return
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bm = bmesh.from_edit_mesh(obj.data)
    remaining = set(bm.verts)
    while remaining:
        island = {remaining.pop()}
        stack = list(island)
        while stack:
            vertex = stack.pop()
            for edge in vertex.link_edges:
                other = edge.other_vert(vertex)
                if other in remaining:
                    remaining.remove(other)
                    island.add(other)
                    stack.append(other)
        bottom = min(v.co.z for v in island)
        # Leave the fixed barrel inside the moving slide.
        moving = bottom < -.60 if name == 'Magazine' else (
            bottom > .37 and not (min(v.co.x for v in island) > .1
                                   and max(v.co.z for v in island) < .69))
        if moving:
            for v in island:
                v.select_set(True)
    bm.select_flush(True)
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    part, = [o for o in bpy.context.selected_objects if o != obj]
    part.name = name


source, dest = map(Path, sys.argv[sys.argv.index('--')+1:])
if source.resolve() == dest.resolve():
    raise ValueError('Keep original meshes separate to avoid repeated bevels')
dest.mkdir(parents=True, exist_ok=True)
for path in sorted(source.glob('*.glb')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    for obj in list(bpy.context.scene.objects):
        if obj.type == 'MESH':
            finish(obj)
            separate_motion(obj, path.stem)
    bpy.ops.export_scene.gltf(filepath=str((dest/path.name).resolve()), export_format='GLB',
                              export_vertex_color='ACTIVE', export_animations=False)
