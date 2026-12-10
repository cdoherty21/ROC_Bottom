"""Blender stage of the RealityScan pipeline (run by world_realityscan.blender_process).

    blender --background --factory-startup --python tools/blender_recon.py -- spec.json

spec.json: mesh (OBJ from RealityScan), matrix (4x4 RealityScan frame -> ROC world metres, z = elevation -
150 m), ring (footprint, world metres, CCW), base (ground z), height (LiDAR), id, lods [[level, triangles]],
out (folder), textured (bool).

Writes into ``out``: lod0.glb, lod1.glb, lod2.glb (browser; y-up glTF, origin at the pivot), collision.glb
(footprint prism), <id>_LOD0.fbx / _LOD1 / _LOD2 (Unreal; LOD0 carries UCX_ convex collision pieces) and
stats.json (triangle counts, footprint fit, height check, pivot).  Geometry outside the footprint prism
(neighbours, street, trees) is cut away; the footprint and LiDAR height stay the authority for position
and size.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

BUFFER = 1.0      # m outside the footprint that still belongs to the building (cornices, sills)
ROOF_SLACK = 3.0  # m above the LiDAR height (parapets, rooftop equipment)


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return json.loads(Path(argv[0]).read_text(encoding='utf-8'))


def inside(x, y, ring):
    c = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
            c = not c
        j = i
    return c


def edge_distance(x, y, ring):
    best = 1e9
    for i in range(len(ring)):
        ax, ay = ring[i]
        bx, by = ring[(i + 1) % len(ring)]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy or 1e-12
        t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L))
        best = min(best, math.hypot(ax + dx * t - x, ay + dy * t - y))
    return best


def near_footprint(x, y, ring, buffer=BUFFER):
    return inside(x, y, ring) or edge_distance(x, y, ring) <= buffer


def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_obj(path):
    before = set(bpy.data.objects)
    # Keep RealityScan's axes exactly (the world matrix is applied explicitly afterwards).
    bpy.ops.wm.obj_import(filepath=str(path), forward_axis='Y', up_axis='Z')
    objs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    if not objs:
        raise RuntimeError('OBJ contained no mesh')
    if len(objs) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
    return bpy.context.view_layer.objects.active or objs[0]


def vertex_colour_material(obj):
    attrs = obj.data.color_attributes
    if not len(attrs):
        return False
    name = attrs[0].name
    mat = bpy.data.materials.new('M_RealityScan_VertexColour')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    col = nt.nodes.new('ShaderNodeVertexColor')
    col.layer_name = name
    nt.links.new(col.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.85
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return True


def footprint_prism(ring, z0, z1, name):
    """Closed prism over the footprint (collision for the browser and the Unreal level)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in ring]
    hi = [bm.verts.new((x, y, z1)) for x, y in ring]
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    for tri in tessellate_polygon([[Vector((x, y, 0)) for x, y in ring]]):
        bm.faces.new((hi[tri[0]], hi[tri[1]], hi[tri[2]]))
        bm.faces.new((lo[tri[2]], lo[tri[1]], lo[tri[0]]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def convex_pieces(ring, z0, z1, prefix):
    """Unreal UCX_ collision: one convex triangular prism per footprint triangle."""
    out = []
    for k, tri in enumerate(tessellate_polygon([[Vector((x, y, 0)) for x, y in ring]])):
        pts = [ring[i] for i in tri]
        out.append(footprint_prism(pts if _ccw(pts) else pts[::-1], z0, z1, f'{prefix}_{k:02d}'))
    return out


def _ccw(pts):
    return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts))) > 0


def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def export_glb(objs, path):
    select_only(objs)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_image_format='JPEG', export_extras=True)


def export_fbx(objs, path):
    select_only(objs)
    bpy.ops.export_scene.fbx(filepath=str(path), use_selection=True, apply_unit_scale=True, apply_scale_options='FBX_SCALE_UNITS',
                             mesh_smooth_type='FACE', path_mode='COPY', embed_textures=True,
                             add_leaf_bones=False, bake_anim=False)


def shrink_textures(obj, limit):
    for slot in obj.material_slots:
        mat = slot.material
        if not mat or not mat.use_nodes:
            continue
        for node in mat.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image and max(node.image.size) > limit:
                img = node.image.copy()
                w, h = img.size
                f = limit / max(w, h)
                img.scale(max(1, int(w * f)), max(1, int(h * f)))
                node.image = img


def main():
    spec = args()
    out = Path(spec['out'])
    out.mkdir(parents=True, exist_ok=True)
    ring = [tuple(p) for p in spec['ring']]
    base, height = float(spec['base']), float(spec['height'])
    top = base + height + ROOF_SLACK
    clear()
    obj = import_obj(spec['mesh'])
    obj.name = f"SM_{spec['id']}_LOD0"
    obj.data.transform(Matrix(spec['matrix']))
    obj.matrix_world = Matrix.Identity(4)

    # Footprint fit is measured on the raw mesh inside the region box: what share of the reconstructed
    # surface above street level really lies on this building's footprint.
    xs = [p[0] for p in ring]
    ys = [p[1] for p in ring]
    box = (min(xs) - 2, min(ys) - 2, max(xs) + 2, max(ys) + 2)
    raw = [v.co.copy() for v in obj.data.vertices]
    considered = [c for c in raw if box[0] <= c.x <= box[2] and box[1] <= c.y <= box[3] and base + 1.0 < c.z < top]
    on = sum(1 for c in considered if near_footprint(c.x, c.y, ring))
    footprint_fit = on / len(considered) if considered else 0.0

    # Crop to the footprint prism.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    gone = [v for v in bm.verts if not (near_footprint(v.co.x, v.co.y, ring) and base - 0.6 <= v.co.z <= top)]
    bmesh.ops.delete(bm, geom=gone, context='VERTS')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.01)
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    # Drop small floating islands (trees, people, noise): keep islands with >= 2% of the faces.
    bm.faces.ensure_lookup_table()
    seen, islands = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, island = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            island.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        islands.append(island)
    total = sum(len(i) for i in islands) or 1
    small = [f for i in islands if len(i) < 0.02 * total for f in i]
    bmesh.ops.delete(bm, geom=small, context='FACES')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    if not len(obj.data.polygons):
        raise RuntimeError('Nothing of the model lies inside the footprint prism')

    zs = sorted(v.co.z for v in obj.data.vertices)
    mesh_top = zs[min(len(zs) - 1, int(0.98 * len(zs)))]
    mesh_height = mesh_top - base
    height_error = abs(mesh_height - height) / height if height > 0 else None
    coloured = False if spec.get('textured') else vertex_colour_material(obj)

    # Pivot at the footprint centroid on the ground: Unreal actors and the browser loader place it there.
    cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
    pivot = (cx, cy, base)
    obj.data.transform(Matrix.Translation((-cx, -cy, -base)))
    local_ring = [(x - cx, y - cy) for x, y in ring]

    lods, stats = {}, {}
    for level, budget in spec['lods']:
        if level == 0:
            o = obj
        else:
            o = obj.copy()
            o.data = obj.data.copy()
            o.name = f"SM_{spec['id']}_LOD{level}"
            bpy.context.scene.collection.objects.link(o)
        n = tri_count(o)
        if n > budget:
            select_only([o])
            mod = o.modifiers.new('decimate', 'DECIMATE')
            mod.ratio = max(0.001, budget / n)
            mod.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=mod.name)
        if level:
            shrink_textures(o, 1024 if level == 1 else 512)
        lods[level] = o
        stats[f'lod{level}_triangles'] = tri_count(o)

    collision = footprint_prism(local_ring if _ccw(local_ring) else local_ring[::-1], -1.0, height, f"SM_{spec['id']}_Collision")
    ucx = convex_pieces(local_ring, -1.0, height, f"UCX_SM_{spec['id']}_LOD0")

    files = {}
    for level, o in lods.items():
        p = out / f'lod{level}.glb'
        export_glb([o], p)
        files[p.name] = p.stat().st_size
    p = out / 'collision.glb'
    export_glb([collision], p)
    files[p.name] = p.stat().st_size
    for level, o in lods.items():
        p = out / f"{spec['id']}_LOD{level}.fbx"
        export_fbx([o] + (ucx if level == 0 else []), p)
        files[p.name] = p.stat().st_size

    stats.update(footprint_fit=round(footprint_fit, 3), considered_vertices=len(considered), mesh_height_m=round(mesh_height, 2),
                 lidar_height_m=height, height_error=round(height_error, 3) if height_error is not None else None,
                 vertex_colours=coloured, textured=bool(spec.get('textured')), pivot=list(pivot),
                 bounds_local=[[min(v.co[i] for v in obj.data.vertices) for i in range(3)], [max(v.co[i] for v in obj.data.vertices) for i in range(3)]],
                 collision_pieces=len(ucx), files=files, blender=bpy.app.version_string)
    (out / 'stats.json').write_text(json.dumps(stats, indent=1), encoding='utf-8')
    print('ROC_RECON_STATS', json.dumps(stats))


if __name__ == '__main__':
    main()
