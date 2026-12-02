"""ROC Bottom: build an export area in Blender and write UE5-ready FBX/GLB per chunk.

Run headless (ROC Studio does this for you):
    blender --background --factory-startup --python tools/blender_build.py -- --input blender/input.json --out <export folder> --name ROC_downtown

Scene units are metres (1 Blender unit = 1 m).  Each chunk is a collection with an empty
``ROC_<chunk>`` at the chunk's south-west corner and three meshes (terrain, buildings, trees)
parented to it.  For export the empty is moved to the origin so mesh coordinates are local to
the chunk; ue5/roc_import_ue5.py places the chunks in Unreal.  Tested with Blender 4.5 LTS;
uses only APIs that exist in Blender 4.2+.
"""
import argparse
import json
import math
import os
import sys
import time

import bmesh
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--input', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--name', default='ROC_area')
    p.add_argument('--no-export', action='store_true')
    p.add_argument('--glb', action='store_true', help='also write a .glb per chunk (embeds textures; ~4 MB per chunk)')
    return p.parse_args(argv)


def material(name, color=(0.5, 0.5, 0.5), image=None, roughness=0.9, metallic=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if image and os.path.isfile(image):
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(image, check_existing=True)
        links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def mesh_object(name, bm, parent, mats, collection):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    obj = bpy.data.objects.new(name, me)
    obj.parent = parent
    collection.objects.link(obj)
    return obj


def build_terrain(chunk, size, mat):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    t = chunk['terrain']
    if t:
        n, g, h = t['n'], t['grid'], t['heights']
        verts = [bm.verts.new((i * g, j * g, h[j * n + i])) for j in range(n) for i in range(n)]
        for j in range(n - 1):
            for i in range(n - 1):
                a = j * n + i
                f = bm.faces.new((verts[a], verts[a + 1], verts[a + n + 1], verts[a + n]))
                for loop in f.loops:
                    loop[uv].uv = (loop.vert.co.x / size, loop.vert.co.y / size)
    else:
        f = bm.faces.new([bm.verts.new(c) for c in ((0, 0, 0), (size, 0, 0), (size, size, 0), (0, size, 0))])
        for loop in f.loops:
            loop[uv].uv = (loop.vert.co.x / size, loop.vert.co.y / size)
    return bm


def build_buildings(chunk, size, styles, bay):
    """Walls (facade material per style, UV in window bays / storeys) and roofs (aerial photo UVs)."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    roof_index = len(styles)
    for b in chunk['buildings']:
        base, top = b['base'], b['top']
        bottom = base - 4.0  # continue below grade so sloped ground never shows a gap
        si = styles.index(b['style'])
        bw, bh = bay[b['style']]
        for x1, y1, x2, y2, run in b['walls']:
            L = math.hypot(x2 - x1, y2 - y1)
            vs = [bm.verts.new(c) for c in ((x1, y1, bottom), (x2, y2, bottom), (x2, y2, top), (x1, y1, top))]
            f = bm.faces.new(vs)
            f.material_index = si
            uvs = ((run / bw, (bottom - base) / bh), ((run + L) / bw, (bottom - base) / bh), ((run + L) / bw, (top - base) / bh), (run / bw, (top - base) / bh))
            for loop, c in zip(f.loops, uvs):
                loop[uv].uv = c
        for rings in b['roofs']:
            pts = [[Vector((x, y, top)) for x, y in r] for r in rings]
            flat = [p for r in pts for p in r]
            tris = tessellate_polygon(pts)
            verts = [bm.verts.new(p) for p in flat]
            for tri in tris:
                a, c, d = (verts[i] for i in tri)
                if (c.co - a.co).cross(d.co - a.co).z < 0:
                    c, d = d, c
                try:
                    f = bm.faces.new((a, c, d))
                except ValueError:
                    continue
                f.material_index = roof_index
                for loop in f.loops:
                    loop[uv].uv = (loop.vert.co.x / size, loop.vert.co.y / size)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    return bm


def build_streets(chunk, ground, styles):
    bm = bmesh.new()
    offsets = {'parking': .12, 'sidewalk': .10, 'road': .16, 'yellow': .19, 'white': .19}
    for surface in chunk.get('streets', []):
        kind = surface['kind']
        rings = [[Vector((x, y, 0)) for x, y in r] for r in surface['rings']]
        flat = [p for r in rings for p in r]
        verts = [bm.verts.new((p.x, p.y, ground(p.x, p.y) + offsets[kind])) for p in flat]
        for triangle in tessellate_polygon(rings):
            a, b, c = (verts[i] if isinstance(i, int) else verts[flat.index(i)] for i in triangle)
            if (b.co-a.co).cross(c.co-a.co).z < 0:
                b, c = c, b
            try:
                face = bm.faces.new((a, b, c))
                face.material_index = styles.index(kind)
            except ValueError:
                continue
    return bm


def build_trees(chunk, ground):
    bm = bmesh.new()
    for x, y, h, r in chunk['trees']:
        z = ground(x, y)
        crown_h = max(2.0, h * 0.55)
        trunk = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.18, radius2=0.12, depth=h - crown_h * 0.8)
        bmesh.ops.translate(bm, verts=trunk['verts'], vec=(x, y, z + (h - crown_h * 0.8) / 2))
        crown = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
        bmesh.ops.scale(bm, verts=crown['verts'], vec=(r, r, crown_h / 2))
        bmesh.ops.translate(bm, verts=crown['verts'], vec=(x, y, z + h - crown_h / 2))
    return bm


def main():
    a = args()
    started = time.time()
    data = json.load(open(a.input, encoding='utf-8'))
    size = data['size']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    styles = list(data['textures'].keys())
    facades = [material(f'M_ROC_Facade_{s}', image=data['textures'][s], roughness=0.3 if s == 'glass' else 0.85, metallic=0.3 if s == 'glass' else 0.0) for s in styles]
    ground = material('M_ROC_Ground', (0.36, 0.42, 0.29), roughness=1.0)
    roof_plain = material('M_ROC_Roof', (0.42, 0.41, 0.38))
    trees_mat = material('M_ROC_Tree', (0.18, 0.32, 0.14), roughness=0.95)
    street_styles = ['parking', 'sidewalk', 'road', 'yellow', 'white']
    street_colors = [(0.18, 0.18, 0.17), (0.62, 0.59, 0.54), (0.10, 0.10, 0.10), (0.9, 0.65, 0.12), (0.9, 0.9, 0.85)]
    street_mats = [material('M_ROC_' + kind, color) for kind, color in zip(street_styles, street_colors)]
    root_col = bpy.data.collections.new(a.name)
    scene.collection.children.link(root_col)
    roots, counts = [], {'buildings': 0, 'trees': 0, 'triangles': 0}
    for ch in data['chunks']:
        col = bpy.data.collections.new(f'ROC_{ch["name"]}')
        root_col.children.link(col)
        empty = bpy.data.objects.new(f'ROC_{ch["name"]}', None)
        empty.empty_display_type = 'PLAIN_AXES'
        empty.location = (ch['origin'][0], ch['origin'][1], 0)
        col.objects.link(empty)
        photo = material(f'M_ROC_Ortho_{ch["name"]}', image=ch['ortho'], roughness=0.95) if ch['ortho'] else None
        t = ch['terrain']

        def ground_at(x, y, t=t):
            if not t:
                return 0.0
            n, g, h = t['n'], t['grid'], t['heights']
            i, j = min(n - 1, max(0, round(x / g))), min(n - 1, max(0, round(y / g)))
            return h[j * n + i]
        mesh_object(f'SM_ROC_Terrain_{ch["name"]}', build_terrain(ch, size, photo), empty, [photo or ground], col)
        if ch.get('streets'):
            mesh_object(f'SM_ROC_Streets_{ch["name"]}', build_streets(ch, ground_at, street_styles), empty, street_mats, col)
        if ch['buildings']:
            mesh_object(f'SM_ROC_Buildings_{ch["name"]}', build_buildings(ch, size, styles, data['bay']), empty, facades + [photo or roof_plain], col)
            counts['buildings'] += len(ch['buildings'])
        if ch['trees']:
            mesh_object(f'SM_ROC_Trees_{ch["name"]}', build_trees(ch, ground_at), empty, [trees_mat], col)
            counts['trees'] += len(ch['trees'])
        roots.append((empty, col, ch))
    for obj in bpy.data.objects:
        if obj.type == 'MESH':
            counts['triangles'] += sum(len(p.vertices) - 2 for p in obj.data.polygons)
    blend = os.path.join(a.out, 'blender', a.name + '.blend')
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    exported = 0
    if not a.no_export:
        ue = os.path.join(a.out, 'ue5')
        os.makedirs(ue, exist_ok=True)
        for empty, col, ch in roots:
            bpy.ops.object.select_all(action='DESELECT')
            saved = empty.location.copy()
            empty.location = (0, 0, 0)
            bpy.context.view_layer.update()
            for obj in col.objects:
                if obj.type == 'MESH':
                    obj.select_set(True)
            bpy.context.view_layer.objects.active = next((o for o in col.objects if o.type == 'MESH'), None)
            base = os.path.join(ue, ch['name'])
            bpy.ops.export_scene.fbx(filepath=base + '.fbx', use_selection=True, object_types={'MESH'}, apply_unit_scale=True,
                                     apply_scale_options='FBX_SCALE_UNITS', mesh_smooth_type='FACE', path_mode='COPY',
                                     embed_textures=False, add_leaf_bones=False, bake_anim=False)
            if a.glb:
                bpy.ops.export_scene.gltf(filepath=base + '.glb', export_format='GLB', use_selection=True)
            empty.location = saved
            exported += 1
        bpy.context.view_layer.update()
    report = {'blend': blend, 'chunks': len(roots), 'exported_chunks': exported, **counts, 'seconds': round(time.time() - started, 1),
              'blender': bpy.app.version_string}
    print('ROC_REPORT ' + json.dumps(report))


if __name__ == '__main__':
    main()
