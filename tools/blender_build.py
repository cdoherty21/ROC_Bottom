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
import base64
import hashlib
import shutil
from array import array
import json
import math
import os
import sys
import time

import bmesh
import bpy
from mathutils import Vector, Matrix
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


def material(name, color=(0.5, 0.5, 0.5), image=None, roughness=0.9, metallic=0.0, maps=None):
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
    for role, socket in [('rough','Roughness'),('normal','Normal')]:
        path = (maps or {}).get(role)
        if not path or not os.path.isfile(path):
            continue
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(path, check_existing=True)
        tex.image.colorspace_settings.name = 'Non-Color'
        if role == 'normal':
            normal = nodes.new('ShaderNodeNormalMap')
            links.new(tex.outputs['Color'], normal.inputs['Color'])
            links.new(normal.outputs['Normal'], bsdf.inputs[socket])
        else:
            links.new(tex.outputs['Color'], bsdf.inputs[socket])
    return mat


def photo_facade(base, source, style, folder):
    """Bake a photo-derived masonry background into the existing estimated window-bay tile."""
    if not source or not os.path.isfile(source) or not os.path.isfile(base):
        return base
    import numpy as np
    dimension = 1024
    original = bpy.data.images.load(base, check_existing=False)
    photo = bpy.data.images.load(source, check_existing=False)
    original.scale(dimension, dimension)
    photo.scale(dimension, dimension)
    a = np.empty(dimension*dimension*4, dtype=np.float32)
    p = np.empty_like(a)
    original.pixels.foreach_get(a)
    photo.pixels.foreach_get(p)
    a = a.reshape((-1,4)); p = p.reshape((-1,4))
    # Preserve dark glazing; masonry fills the remainder of the estimated facade.
    dark = a[:,:3].mean(axis=1) < .10
    a[~dark,:3] = p[~dark,:3]
    result = bpy.data.images.new('ROC_photographic_'+style,width=dimension,height=dimension,alpha=False)
    result.pixels.foreach_set(a.ravel())
    path = os.path.join(folder,'T_ROC_Photographic_'+style+'.png')
    result.filepath_raw=path;result.file_format='PNG';result.save()
    bpy.data.images.remove(original);bpy.data.images.remove(photo);bpy.data.images.remove(result)
    return path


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


def roof_height(building,x,y):
    profile=building.get('roof_profile')
    if not profile:return building['top']
    ox,oy=profile['origin'];a,b,c=profile['plane'];dx,dy=x-ox,y-oy
    z=c+a*dx+b*dy
    if profile.get('hinge'):
        nx,ny,ridge,coef=profile['hinge'];z+=coef*abs(dx*nx+dy*ny-ridge)
    return z


def split_roof_wall(building,wall):
    x1,y1,x2,y2,run=wall
    profile=building.get('roof_profile') or {}
    if not profile.get('hinge'):return [wall]
    ox,oy=profile['origin'];nx,ny,ridge,_=profile['hinge']
    a=(x1-ox)*nx+(y1-oy)*ny-ridge;b=(x2-ox)*nx+(y2-oy)*ny-ridge
    if a*b>=0:return [wall]
    t=a/(a-b);xm,ym=x1+(x2-x1)*t,y1+(y2-y1)*t
    return [[x1,y1,xm,ym,run],[xm,ym,x2,y2,run+math.hypot(xm-x1,ym-y1)]]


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
        for x1, y1, x2, y2, run in (segment for wall in b['walls'] for segment in split_roof_wall(b,wall)):
            L = math.hypot(x2 - x1, y2 - y1)
            t1,t2=roof_height(b,x1,y1),roof_height(b,x2,y2)
            vs = [bm.verts.new(c) for c in ((x1, y1, bottom), (x2, y2, bottom), (x2, y2, t2), (x1, y1, t1))]
            f = bm.faces.new(vs)
            f.material_index = si
            uvs = ((run / bw, (bottom - base) / bh), ((run + L) / bw, (bottom - base) / bh), ((run + L) / bw, (t2 - base) / bh), (run / bw, (t1 - base) / bh))
            for loop, c in zip(f.loops, uvs):
                loop[uv].uv = c
        for rings in b['roofs']:
            pts = [[Vector((x, y, roof_height(b,x,y))) for x, y in r] for r in rings]
            flat = [p for r in pts for p in r]
            tris = tessellate_polygon(pts)
            verts = [bm.verts.new(p) for p in flat]
            for tri in tris:
                a, c, d = (verts[i] if isinstance(i, int) else verts[flat.index(i)] for i in tri)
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


def add_building_detail(bm, building, bay, trim_index, glass_index):
    """Estimated architectural detail on the unique building mesh; no fake photo evidence."""
    base, top = building['base'], building['top']
    height = top - base
    bw, bh = bay[building['style']]
    landmark = building['asset'].get('landmark')
    sibley = bool(landmark and landmark['name'] == 'sibley building' and not building.get('reviewed_facades')
                  and building['asset'].get('facade_status') == 'estimated')
    uv = bm.loops.layers.uv.active

    def box(ax, ay, tx, ty, nx, ny, start, end, z0, z1, depth, mat):
        if end <= start or z1 <= z0:
            return
        points = [(ax + tx * u + nx * d, ay + ty * u + ny * d, z)
                  for d in (0.015, depth) for u, z in ((start,z0),(end,z0),(end,z1),(start,z1))]
        vertices = [bm.verts.new(p) for p in points]
        for face in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            f = bm.faces.new([vertices[i] for i in face])
            f.material_index = mat
            # Project detail UVs in metres rather than collapsing them to a point.
            if sibley and uv is not None:
                for loop in f.loops:
                    p = loop.vert.co
                    loop[uv].uv = ((p.x-ax)*tx+(p.y-ay)*ty, p.z-z0)

    for ax, ay, bx, by, _ in building['walls']:
        length = math.hypot(bx - ax, by - ay)
        if length < .8:
            continue
        tx, ty = (bx - ax) / length, (by - ay) / length
        nx, ny = ty, -tx
        # Roof cap and base course follow every footprint edge.
        edge_top=min(roof_height(building,ax,ay),roof_height(building,bx,by))
        if not building.get('roof_profile'):
            box(ax, ay, tx, ty, nx, ny, 0, length, max(base, top-.25), top, .14, trim_index)
        box(ax, ay, tx, ty, nx, ny, 0, length, base, min(top,base+.26), .09, trim_index)
        columns = max(1, min(100, round(length / bw)))
        pitch = length / columns
        floors = min(16 if sibley else 3, max(0, int((edge_top-base) / bh)))
        if sibley:
            # Approximate stone plinth and cornice from public architectural references.
            # No guessed clock-tower position or height is added to mapped geometry.
            box(ax, ay, tx, ty, nx, ny, 0, length, base, min(edge_top,base+bh), .025, trim_index)
            box(ax, ay, tx, ty, nx, ny, 0, length, max(base,edge_top-.55), edge_top, .30, trim_index)
        for floor in range(floors):
            z0 = base + floor * bh + .65
            z1 = min(edge_top-.4, base + (floor+1) * bh - .55)
            if z1 <= z0:
                continue
            for col in range(columns):
                left = (col+(.10 if sibley else .18))*pitch
                right = (col+(.90 if sibley else .82))*pitch
                frame = min(.10, (right-left)*.15)
                box(ax, ay, tx, ty, nx, ny, left, right, z0, z1, .045, glass_index)
                for u0, u1 in ((left,left+frame),(right-frame,right)):
                    box(ax, ay, tx, ty, nx, ny, u0, u1, z0, z1, .12, trim_index)
                for low, high in ((z0,z0+frame),(z1-frame,z1)):
                    box(ax, ay, tx, ty, nx, ny, left, right, low, high, .12, trim_index)
        if landmark and landmark['name'] in ('xerox tower', 'the metropolitan'):
            for col in range(columns + 1):
                u = min(length-.12, max(0, col*pitch-.06))
                box(ax, ay, tx, ty, nx, ny, u, min(length,u+.17), base, top, .32, trim_index)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))


def build_streets(chunk, ground, styles):
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    # Carriageway just above the terrain, markings above it, sidewalks one curb height higher.
    offsets = {'parking': .06, 'sidewalk': .06 + CURB_H, 'road': .06, 'yellow': .09, 'white': .09, 'bike': .08, 'crosswalk': .09}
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
                for loop in face.loops:
                    loop[uv].uv = ((loop.vert.co.x+chunk['origin'][0])/4, (loop.vert.co.y+chunk['origin'][1])/4)
            except ValueError:
                continue
    return bm


CURB_H = 0.15   # m: curb reveal above the carriageway
CURB_W = 0.30   # m: granite curb module width


def build_curbs(chunk, ground):
    """Granite curb modules along every sidewalk/carriageway edge (world_streetscape.curbs).
    Each segment is a box from just below the road surface to the sidewalk top, UV-mapped in
    metres so a tiling granite texture repeats evenly."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for line in chunk.get('curbs', []):
        run = 0.0
        for (ax, ay), (bx, by) in zip(line, line[1:]):
            L = math.hypot(bx - ax, by - ay)
            if L < .05:
                continue
            nx, ny = -(by - ay) / L * CURB_W / 2, (bx - ax) / L * CURB_W / 2
            za, zb = ground(ax, ay), ground(bx, by)
            lo, hi = .02, .06 + CURB_H + .01
            pts = [(ax - nx, ay - ny), (bx - nx, by - ny), (bx + nx, by + ny), (ax + nx, ay + ny)]
            zs = [za, zb, zb, za]
            bot = [bm.verts.new((x, y, z + lo)) for (x, y), z in zip(pts, zs)]
            top = [bm.verts.new((x, y, z + hi)) for (x, y), z in zip(pts, zs)]
            faces = [(top[0], top[1], top[2], top[3]), (bot[0], bot[1], top[1], top[0]), (bot[2], bot[3], top[3], top[2]),
                     (bot[1], bot[2], top[2], top[1]), (bot[3], bot[0], top[0], top[3])]
            for k, f in enumerate(faces):
                try:
                    face = bm.faces.new(f)
                except ValueError:
                    continue
                for loop, u, v in zip(face.loops, [run, run + L, run + L, run], [0, 0, 1, 1]):
                    loop[uv].uv = (u / 2.0, v * (CURB_W if k == 0 else CURB_H) / 2.0)
            run += L
    bm.normal_update()
    return bm


def lamp_module():
    """One street-light module (pole, arm, luminaire) at the origin, arm along +x; reused per lamp."""
    bm = bmesh.new()
    pole = bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=.13, radius2=.07, depth=7.6)
    bmesh.ops.translate(bm, verts=pole['verts'], vec=(0, 0, 3.8))
    base = bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=.24, radius2=.2, depth=.6)
    bmesh.ops.translate(bm, verts=base['verts'], vec=(0, 0, .3))
    arm = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=arm['verts'], vec=(1.9, .08, .08))
    bmesh.ops.translate(bm, verts=arm['verts'], vec=(.95, 0, 7.5))
    head = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, verts=head['verts'], vec=(.7, .32, .16))
    bmesh.ops.translate(bm, verts=head['verts'], vec=(1.95, 0, 7.42))
    return bm


def build_lamps(chunk, ground):
    """Copies of the lamp module at world_streetscape.lamps positions (arm toward the road)."""
    out = bmesh.new()
    module = bpy.data.meshes.new('roc_lamp_module')
    lamp_module().to_mesh(module)
    for x, y, heading in chunk.get('lamps', []):
        bm = bmesh.new()
        bm.from_mesh(module)
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(heading), 3, 'Z'))
        bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, ground(x, y) + .06 + CURB_H))
        tmp = bpy.data.meshes.new('roc_lamp_tmp')
        bm.to_mesh(tmp)
        bm.free()
        out.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    bpy.data.meshes.remove(module)
    return out


def build_trees(chunk, ground):
    bm = bmesh.new()
    for x, y, h, r in chunk['trees']:
        z = ground(x, y)
        crown_h = max(2.0, h * 0.55)
        trunk = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.18, radius2=0.12, depth=h - crown_h * 0.8)
        bmesh.ops.translate(bm, verts=trunk['verts'], vec=(x, y, z + (h - crown_h * 0.8) / 2))
        # Clustered crown: a core plus four offset lobes (deterministic per position), so the
        # silhouette reads as foliage rather than one ellipsoid. Species remain unknown.
        seed = int(abs(x * 73.1 + y * 37.7)) % 360
        lobes = [(0, 0, 0, 1.0)] + [(math.cos(math.radians(seed + k * 90)) * r * .45, math.sin(math.radians(seed + k * 90)) * r * .45,
                                     (.15 if k % 2 else -.1) * crown_h, .68) for k in range(4)]
        for ox, oy, oz, f in lobes:
            crown = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
            bmesh.ops.scale(bm, verts=crown['verts'], vec=(r * f, r * f, crown_h / 2 * f))
            bmesh.ops.translate(bm, verts=crown['verts'], vec=(x + ox, y + oy, z + h - crown_h / 2 + oz))
    return bm


def add_reviewed_facades(bm, building, materials):
    """Local-only photo planes aligned to reviewed building walls."""
    uv = bm.loops.layers.uv.active
    for item in building.get('reviewed_facades', []):
        ax,ay,bx,by = item['wall']
        length = math.hypot(bx-ax,by-ay)
        if length<.1 or item['top']<=item['base'] or not os.path.isfile(item['image']):
            continue
        nx,ny=(by-ay)/length*.36,-(bx-ax)/length*.36
        base,top=item['base'],item['top']
        coords=[(ax+nx,ay+ny,base),(bx+nx,by+ny,base),(bx+nx,by+ny,top),(ax+nx,ay+ny,top)]
        face=bm.faces.new([bm.verts.new(p) for p in coords])
        face.material_index=len(materials)
        for loop,coord in zip(face.loops,[(0,0),(1,0),(1,1),(0,1)]):
            loop[uv].uv=coord
        materials.append(material('M_ROC_Reviewed_'+os.path.basename(item['image']),image=item['image']))
    return materials


def load_scanned_building(building, chunk, parent, collection):
    scan=building.get('scan')
    if not scan or not os.path.isfile(scan['mesh']):
        return None
    imported=[]
    before=set(bpy.data.objects)
    try:
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.wm.obj_import(filepath=scan['mesh'],forward_axis='NEGATIVE_Z',up_axis='Y')
        imported=[o for o in bpy.data.objects if o not in before]
        meshes=[o for o in imported if o.type=='MESH']
        if not meshes:
            raise ValueError('OBJ contains no meshes')
        bpy.ops.object.select_all(action='DESELECT')
        for obj in meshes: obj.select_set(True)
        bpy.context.view_layer.objects.active=meshes[0]
        if len(meshes)>1: bpy.ops.object.join()
        obj=bpy.context.view_layer.objects.active
        alignment=Matrix(scan['matrix'])
        offset=Matrix.Translation(Vector((-chunk['origin'][0],-chunk['origin'][1],0)))
        obj.data.transform(offset@alignment@obj.matrix_world)
        obj.matrix_world=Matrix.Identity(4)
        points=[(w[i],w[i+1]) for w in building['walls'] for i in (0,2)]
        bounds=(min(p[0] for p in points),min(p[1] for p in points),max(p[0] for p in points),max(p[1] for p in points))
        coords=[v.co for v in obj.data.vertices]
        if not coords:
            raise ValueError('Empty scan')
        # Reject an unrelated or badly aligned scene rather than placing it across town.
        if any(v.x<bounds[0]-8 or v.x>bounds[2]+8 or v.y<bounds[1]-8 or v.y>bounds[3]+8 or v.z<building['base']-8 or v.z>building['top']+20 for v in coords):
            raise ValueError('Scan extends too far outside its building envelope')
        if collection not in obj.users_collection:
            collection.objects.link(obj)
        for col in list(obj.users_collection):
            if col!=collection: col.objects.unlink(obj)
        obj.parent=parent;obj.matrix_parent_inverse=Matrix.Identity(4);obj.matrix_basis=Matrix.Identity(4)
        obj.name=building['asset']['asset_id']
        if not any(mat and mat.use_nodes and any(n.type=='TEX_IMAGE' and n.image for n in mat.node_tree.nodes) for mat in obj.data.materials):
            raise ValueError('Scan has no photographic texture')
        for i,mat in enumerate(obj.data.materials):
            if mat:
                copied=mat.copy()
                copied.name='M_ROC_Scan_'+building['id']+'_'+str(i)
                obj.data.materials[i]=copied
        obj['roc_scan_alignment_error_m']=scan['alignment_error_m']
        return obj
    except Exception as error:
        # The estimated asset remains available if a scan cannot be imported.
        print('ROC scan skipped '+building['id']+': '+str(error),flush=True)
        for obj in list(bpy.data.objects):
            if obj not in before: bpy.data.objects.remove(obj,do_unlink=True)
        return None


def game_texture(material, folder):
    if not material.name.startswith('M_ROC_Scan_') or not material.use_nodes:
        return None
    bsdf=next((node for node in material.node_tree.nodes if node.type=='BSDF_PRINCIPLED'),None)
    links=bsdf.inputs['Base Color'].links if bsdf else []
    image=links[0].from_node.image if links and links[0].from_node.type=='TEX_IMAGE' else None
    if image is None:
        return None
    path=bpy.path.abspath(image.filepath)
    ext=os.path.splitext(path)[1].lower()
    if not os.path.isfile(path) or ext not in ('.jpg','.jpeg','.png'):
        return None
    with open(path,'rb') as fp:
        name=hashlib.file_digest(fp,'sha256').hexdigest()+ext
    target=os.path.join(folder,'textures',name)
    os.makedirs(os.path.dirname(target),exist_ok=True)
    if not os.path.isfile(target): shutil.copyfile(path,target)
    return name


def write_game_meshes(chunk, objects, size, folder):
    """Batch exported Blender triangle positions and UVs by material for local gameplay."""
    batches, ids, textures, scans = {}, [], {}, []
    for obj in objects:
        fid = obj.get('roc_building_id')
        if not fid:
            continue
        mesh = obj.data
        # Keep crossing buildings on the streamed footprint renderer until ownership is shared.
        if any(v.co.x < -.001 or v.co.y < -.001 or v.co.x > size+.001 or v.co.y > size+.001 for v in mesh.vertices):
            continue
        mesh.calc_loop_triangles()
        uv = mesh.uv_layers.active
        ids.append(fid)
        if obj.get('roc_scan_alignment_error_m') is not None: scans.append(fid)
        for tri in mesh.loop_triangles:
            mat = mesh.materials[tri.material_index]
            if mat is None: continue
            name = mat.name
            if name not in textures: textures[name]=game_texture(mat,folder)
            if name.startswith('M_ROC_Reviewed_'):
                continue  # browser projects the reviewed photo separately from its local registry
            pos, tex = batches.setdefault(name, (array('f'), array('f')))
            for vertex, loop in zip(tri.vertices, tri.loops):
                x,y,z = mesh.vertices[vertex].co
                pos.extend((x,z,-y))
                tex.extend(uv.data[loop].uv if uv else (0,0))
    if sys.byteorder != 'little':
        for pair in batches.values():
            for values in pair:
                values.byteswap()
    payload = {'ids': ids, 'scans': scans, 'materials': [
        {'name': name, 'texture': textures.get(name), 'positions': base64.b64encode(pos.tobytes()).decode(),
         'uv': base64.b64encode(tex.tobytes()).decode()} for name,(pos,tex) in batches.items()]}
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, chunk['name']+'.json')
    with open(path+'.tmp','w',encoding='utf-8') as fp:
        json.dump(payload, fp, separators=(',', ':'))
    os.replace(path+'.tmp', path)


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
    photo_maps = data.get('photographic_materials', {})
    facades = [material(f'M_ROC_Facade_{s}', image=photo_facade(data['textures'][s], photo_maps.get(s,{}).get('color'), s, os.path.dirname(data['textures'][s])), roughness=0.3 if s == 'glass' else 0.85, metallic=0.3 if s == 'glass' else 0.0) for s in styles]
    ground = material('M_ROC_Ground', (0.36, 0.42, 0.29), roughness=1.0)
    roof_plain = material('M_ROC_Roof', (0.42, 0.41, 0.38))
    trim = material('M_ROC_Architectural_Trim', (0.58, 0.56, 0.52), roughness=.62)
    glazing = material('M_ROC_Recessed_Glazing', (0.12, 0.19, 0.24), roughness=.22, metallic=.45)
    trees_mat = material('M_ROC_Tree', (0.18, 0.32, 0.14), roughness=0.95)
    curb_mat = material('M_ROC_curb', (0.52, 0.51, 0.49), roughness=0.75)
    lamp_mat = material('M_ROC_street_metal', (0.035, 0.037, 0.04), roughness=0.45, metallic=0.6)
    street_styles = ['parking', 'sidewalk', 'road', 'yellow', 'white', 'bike', 'crosswalk']
    street_colors = [(0.18, 0.18, 0.17), (0.62, 0.59, 0.54), (0.10, 0.10, 0.10), (0.9, 0.65, 0.12), (0.9, 0.9, 0.85), (0.16, 0.45, 0.18), (0.9, 0.9, 0.85)]
    street_mats = []
    for kind, color in zip(street_styles, street_colors):
        maps = photo_maps.get('walk' if kind=='sidewalk' else 'road' if kind in ('parking','road') else kind,{})
        street_mats.append(material('M_ROC_'+kind,color,image=maps.get('color'),maps=maps))
    root_col = bpy.data.collections.new(a.name)
    scene.collection.children.link(root_col)
    roots, counts = [], {'buildings': 0, 'trees': 0, 'triangles': 0, 'scans': 0}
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
            unique = [b for b in ch['buildings'] if b.get('asset')]
            legacy = [b for b in ch['buildings'] if not b.get('asset')]
            if legacy:
                mesh_object(f'SM_ROC_Buildings_{ch["name"]}', build_buildings({'buildings': legacy}, size, styles, data['bay']), empty, facades + [photo or roof_plain], col)
            for b in unique:
                record = b['asset']
                obj = load_scanned_building(b,ch,empty,col)
                if obj is not None: counts['scans'] += 1
                if obj is None:
                    bm = build_buildings({'buildings': [b]}, size, styles, data['bay'])
                    add_building_detail(bm, b, data['bay'], len(styles)+1, len(styles)+2)
                    materials = add_reviewed_facades(bm, b, facades + [roof_plain, trim, glazing])
                    obj = mesh_object(record['asset_id'], bm, empty, materials, col)
                obj['roc_building_id'] = record['id']
                obj['roc_name'] = record.get('name') or ''
                obj['roc_facade_status'] = record['facade_status']
                obj['roc_reference_candidates'] = len(record['references'])
                obj['roc_height_source'] = record['height_source']
            counts['buildings'] += len(ch['buildings'])
        if ch.get('curbs'):
            mesh_object(f'SM_ROC_Curbs_{ch["name"]}', build_curbs(ch, ground_at), empty, [curb_mat], col)
        if ch.get('lamps'):
            mesh_object(f'SM_ROC_Lamps_{ch["name"]}', build_lamps(ch, ground_at), empty, [lamp_mat], col)
            counts['lamps'] = counts.get('lamps', 0) + len(ch['lamps'])
        if ch['trees']:
            mesh_object(f'SM_ROC_Trees_{ch["name"]}', build_trees(ch, ground_at), empty, [trees_mat], col)
            counts['trees'] += len(ch['trees'])
        if data.get('area') == 'downtown':
            write_game_meshes(ch, col.objects, size, os.path.join(a.out,'game'))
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
