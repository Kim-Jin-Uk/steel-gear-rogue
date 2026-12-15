# -*- coding: utf-8 -*-
"""
Steel Gear Rogue — Blender 4.x High-Poly Hard-Surface & Biomechanical PBR Kitbash Library
=========================================================================================
Provides shared procedural Principled BSDF v2 shader graphs (CNC panel seams, edge wear,
anodized brushed titanium, clearcoat cerakote lacquer, hex-carbon stealth weave, organic
subsurface chitin carapace, and high-dynamic plasma emission) plus bmesh hard-surface
and organic modeling primitives (compound beveled hulls, linked caterpillar track shoes
with toothed drive sprockets & torsion suspension, lathed rifled ordnance barrels with
slotted muzzle brakes, and tapered 3D Bezier tubes/limbs/antlers).
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler, Matrix


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block_col in (bpy.data.meshes, bpy.data.curves):
        for block in list(block_col):
            if block.users == 0:
                block_col.remove(block)


def ensure_collection(name):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def _set_bsdf_input(bsdf, names, val):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = val
            return True
    return False


def make_pbr_armor_mat(
    name,
    base_rgb=(0.22, 0.27, 0.32),
    metallic=0.72,
    roughness=0.32,
    coat=0.45,
    panel_scale=14.0,
    bump_strength=0.14,
    emit_rgb=None,
    emit_strength=0.0,
    subsurface=0.0,
    chitin_mode=False,
):
    """Builds a rich multi-node Blender 3.x/4.x Principled BSDF material with procedural panel/chitin bump & roughness."""
    existing = bpy.data.materials.get(name)
    if existing:
        return existing

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out_node = nodes.new('ShaderNodeOutputMaterial')
    out_node.location = (680, 0)

    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (340, 0)
    links.new(bsdf.outputs['BSDF'], out_node.inputs['Surface'])

    _set_bsdf_input(bsdf, ['Base Color'], (*base_rgb, 1.0))
    _set_bsdf_input(bsdf, ['Metallic'], metallic)
    _set_bsdf_input(bsdf, ['Coat Weight', 'Clearcoat'], coat)
    _set_bsdf_input(bsdf, ['Coat Roughness', 'Clearcoat Roughness'], 0.16)
    if subsurface > 0.0:
        _set_bsdf_input(bsdf, ['Subsurface Weight', 'Subsurface'], subsurface)

    if emit_rgb and emit_strength > 0.0:
        _set_bsdf_input(bsdf, ['Emission Color', 'Emission'], (*emit_rgb, 1.0))
        _set_bsdf_input(bsdf, ['Emission Strength'], emit_strength)

    # Procedural Object-Space Texture Coordinates (zero UV stretching!)
    tex_coord = nodes.new('ShaderNodeTexCoord')
    tex_coord.location = (-780, 0)

    # Micro-grain Noise for realistic roughness variation
    noise = nodes.new('ShaderNodeTexNoise')
    noise.location = (-500, 160)
    noise.inputs['Scale'].default_value = 42.0
    noise.inputs['Detail'].default_value = 8.0
    noise.inputs['Roughness'].default_value = 0.62
    links.new(tex_coord.outputs['Object'], noise.inputs['Vector'])

    rough_ramp = nodes.new('ShaderNodeMapRange')
    rough_ramp.location = (-180, 160)
    rough_ramp.inputs['From Min'].default_value = 0.25
    rough_ramp.inputs['From Max'].default_value = 0.75
    rough_ramp.inputs['To Min'].default_value = max(0.06, roughness - 0.09)
    rough_ramp.inputs['To Max'].default_value = min(0.95, roughness + 0.11)
    links.new(noise.outputs['Fac'], rough_ramp.inputs['Value'])
    links.new(rough_ramp.outputs['Result'], bsdf.inputs['Roughness'])

    # Panel Seams (Brick) or Bio-Chitin / Dragon Scales (Voronoi) Bump
    if chitin_mode:
        pat = nodes.new('ShaderNodeTexVoronoi')
        pat.location = (-500, -160)
        pat.feature = 'DISTANCE_TO_EDGE'
        pat.inputs['Scale'].default_value = panel_scale
        links.new(tex_coord.outputs['Object'], pat.inputs['Vector'])
        height_out = pat.outputs['Distance']
    else:
        pat = nodes.new('ShaderNodeTexBrick')
        pat.location = (-500, -160)
        pat.inputs['Scale'].default_value = panel_scale
        pat.inputs['Mortar Size'].default_value = 0.018
        pat.inputs['Mortar Smooth'].default_value = 0.25
        pat.inputs['Color1'].default_value = (0.85, 0.85, 0.85, 1.0)
        pat.inputs['Color2'].default_value = (0.95, 0.95, 0.95, 1.0)
        pat.inputs['Mortar'].default_value = (0.12, 0.12, 0.12, 1.0)
        links.new(tex_coord.outputs['Object'], pat.inputs['Vector'])
        height_out = pat.outputs['Fac']

    bump = nodes.new('ShaderNodeBump')
    bump.location = (60, -180)
    bump.inputs['Strength'].default_value = bump_strength
    bump.inputs['Distance'].default_value = 0.025
    links.new(height_out, bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    return mat


def apply_smooth_bevel(obj, width=0.028, segments=3, subsurf=0):
    if obj.type != 'MESH':
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if hasattr(obj.data, 'use_auto_smooth'):
        obj.data.use_auto_smooth = True
        obj.data.auto_smooth_angle = math.radians(42)

    if width > 0:
        bev = obj.modifiers.new(name='HardSurfaceBevel', type='BEVEL')
        bev.width = width
        bev.segments = segments
        bev.limit_method = 'ANGLE'
        bev.angle_limit = math.radians(28)
        if hasattr(bev, 'harden_normals'):
            bev.harden_normals = True

    if subsurf > 0:
        sub = obj.modifiers.new(name='OrganicSubsurf', type='SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf


def link_obj(obj, parent=None, col=None):
    target_col = col or bpy.context.scene.collection
    if obj.name not in target_col.objects:
        target_col.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def make_empty(name, loc=(0, 0, 0), parent=None, col=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.35
    e.location = loc
    return link_obj(e, parent, col)


def add_chamfer_box(name, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, bevel=0.032, segs=3, col=None):
    mesh = bpy.data.meshes.new(name + '_Mesh')
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        mesh.materials.append(mat)
    apply_smooth_bevel(obj, width=bevel, segments=segs)
    return link_obj(obj, parent, col)


def add_sloped_hull(name, width=2.1, length=4.1, height=0.74, nose_slope=0.55, tail_slope=0.32, loc=(0, 0, 0.58), mat=None, parent=None, bevel=0.045, col=None):
    """Creates an authentic compound-angle armored MBT hull via bmesh."""
    mesh = bpy.data.meshes.new(name + '_Mesh')
    bm = bmesh.new()
    hw, hl, hh = width * 0.5, length * 0.5, height * 0.5
    shoulder = hw * 0.84

    # 12-vertex compound glacis + sponson hull
    pts = [
        # Bottom 4
        (-hw * 0.86, -hl + tail_slope * 0.6, -hh),
        (hw * 0.86, -hl + tail_slope * 0.6, -hh),
        (hw * 0.88, hl - nose_slope * 0.85, -hh),
        (-hw * 0.88, hl - nose_slope * 0.85, -hh),
        # Mid Sponson / Glacis Nose 4
        (-hw, -hl, 0.0),
        (hw, -hl, 0.0),
        (hw, hl, -hh * 0.12),
        (-hw, hl, -hh * 0.12),
        # Upper Deck 4
        (-shoulder, -hl + tail_slope, hh),
        (shoulder, -hl + tail_slope, hh),
        (shoulder * 0.94, hl - nose_slope, hh),
        (-shoulder * 0.94, hl - nose_slope, hh),
    ]
    v = [bm.verts.new(p) for p in pts]
    faces = [
        (v[0], v[3], v[2], v[1]),   # Belly
        (v[8], v[9], v[10], v[11]), # Roof deck
        (v[3], v[7], v[6], v[2]),   # Lower front glacis
        (v[7], v[11], v[10], v[6]), # Upper front glacis
        (v[0], v[1], v[5], v[4]),   # Lower rear plate
        (v[4], v[5], v[9], v[8]),   # Upper rear engine louvers
        (v[0], v[4], v[7], v[3]),   # Left lower sponson
        (v[4], v[8], v[11], v[7]),  # Left upper cheek
        (v[1], v[2], v[6], v[5]),   # Right lower sponson
        (v[5], v[6], v[10], v[9]),  # Right upper cheek
    ]
    for f in faces:
        bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    if mat:
        mesh.materials.append(mat)
    apply_smooth_bevel(obj, width=bevel, segments=3)
    return link_obj(obj, parent, col)


def add_cyl(name, r1=0.2, r2=None, depth=1.0, verts=28, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, bevel=0.015, subsurf=0, col=None):
    mesh = bpy.data.meshes.new(name + '_Mesh')
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=verts,
        radius1=r1,
        radius2=r1 if r2 is None else r2,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        mesh.materials.append(mat)
    apply_smooth_bevel(obj, width=bevel, segments=2, subsurf=subsurf)
    return link_obj(obj, parent, col)


def add_sphere(name, radius=0.5, segs=24, rings=16, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, subsurf=0, col=None):
    mesh = bpy.data.meshes.new(name + '_Mesh')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        mesh.materials.append(mat)
    apply_smooth_bevel(obj, width=0.0, subsurf=subsurf)
    return link_obj(obj, parent, col)


def add_torus(name, major_r=1.0, minor_r=0.08, maj_seg=40, min_seg=16, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, col=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=maj_seg,
        minor_segments=min_seg,
        location=loc,
        rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    for p in obj.data.polygons:
        p.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def add_lathed_barrel(name, profile_pts, steps=32, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, col=None):
    """Spins a 2D (radius, y_along_barrel) profile around the +Y forward axis."""
    mesh = bpy.data.meshes.new(name + '_Mesh')
    bm = bmesh.new()
    prev_v = None
    wire_verts = []
    for rad, yy in profile_pts:
        v = bm.verts.new((rad, yy, 0.0))
        wire_verts.append(v)
        if prev_v is not None:
            bm.edges.new((prev_v, v))
        prev_v = v
    bmesh.ops.spin(
        bm,
        geom=bm.verts[:] + bm.edges[:],
        angle=math.pi * 2.0,
        steps=steps,
        axis=(0.0, 1.0, 0.0),
        cent=(0.0, 0.0, 0.0),
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        mesh.materials.append(mat)
    apply_smooth_bevel(obj, width=0.008, segments=2)
    return link_obj(obj, parent, col)


def add_spline_tube(name, points, r_start=0.14, r_end=0.04, res=10, loc=(0, 0, 0), mat=None, parent=None, col=None):
    """Builds a smooth tapered 3D Bezier/NURBS curve mesh for horns, tails, hydraulic hoses, and Xeno scythe legs."""
    curve = bpy.data.curves.new(name + '_Curve', type='CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 14
    curve.bevel_depth = 1.0
    curve.bevel_resolution = res
    curve.use_fill_caps = True

    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    n = max(1, len(points) - 1)
    for idx, pt in enumerate(points):
        u = idx / n
        rad = r_start * (1.0 - u) + r_end * u
        spline.points[idx].co = (pt[0], pt[1], pt[2], 1.0)
        spline.points[idx].radius = rad

    obj = bpy.data.objects.new(name, curve)
    obj.location = loc
    if mat:
        curve.materials.append(mat)
    return link_obj(obj, parent, col)


def build_caterpillar_track_pod(
    prefix,
    side_x,
    length=3.95,
    width=0.68,
    height=0.66,
    mat_armor=None,
    mat_rubber=None,
    mat_metal=None,
    mat_accent=None,
    parent=None,
    col=None,
):
    """Builds a complete high-detail caterpillar track pod with 18 linked track pads, toothed sprocket, 5 dual road wheels, suspension arms & ERA side skirts."""
    pod = make_empty(f'{prefix}_TrackPod_{"R" if side_x > 0 else "L"}', loc=(side_x, 0.0, 0.0), parent=parent, col=col)
    sign = 1.0 if side_x > 0 else -1.0
    hl = length * 0.5

    # Upper & lower track belt runs
    add_chamfer_box(f'{prefix}_BeltTop', (width * 0.88, length * 0.86, 0.08), (0, 0, height - 0.04), mat=mat_rubber, parent=pod, bevel=0.015, col=col)
    add_chamfer_box(f'{prefix}_BeltBot', (width * 0.88, length * 0.74, 0.08), (0, 0, 0.06), mat=mat_rubber, parent=pod, bevel=0.015, col=col)

    # Individual physical grouser track pads along top, bottom, front & rear arcs
    pad_count = 9
    for i in range(pad_count):
        yy = -hl * 0.78 + (i / max(1, pad_count - 1)) * (length * 0.78)
        add_chamfer_box(f'{prefix}_GrouserTop_{i}', (width * 0.94, 0.18, 0.05), (0, yy, height + 0.01), mat=mat_metal, parent=pod, bevel=0.008, col=col)
        add_chamfer_box(f'{prefix}_GrouserBot_{i}', (width * 0.94, 0.18, 0.05), (0, yy * 0.88, 0.03), mat=mat_metal, parent=pod, bevel=0.008, col=col)

    # Front Drive Sprocket (with 10 machined teeth) & Rear Tension Idler
    for tag, wy, wz in (('Sprocket', hl * 0.84, height * 0.58), ('Idler', -hl * 0.84, height * 0.58)):
        add_cyl(f'{prefix}_{tag}', r1=0.25, depth=width * 0.86, verts=24, loc=(0, wy, wz), rot=(0, math.pi / 2, 0), mat=mat_metal, parent=pod, col=col)
        add_cyl(f'{prefix}_{tag}Hub', r1=0.12, depth=width * 0.96, verts=16, loc=(0, wy, wz), rot=(0, math.pi / 2, 0), mat=mat_accent, parent=pod, col=col)
        if tag == 'Sprocket':
            for t in range(10):
                ang = (t / 10.0) * math.pi * 2.0
                add_chamfer_box(
                    f'{prefix}_Tooth_{t}',
                    (width * 0.82, 0.06, 0.08),
                    (0, wy + math.cos(ang) * 0.27, wz + math.sin(ang) * 0.27),
                    rot=(ang, 0, 0),
                    mat=mat_metal,
                    parent=pod,
                    bevel=0.006,
                    col=col,
                )

    # 5 Dual Road Wheels + Torsion Suspension Swing-Arms + 3 Return Rollers
    for w in range(5):
        wy = -hl * 0.62 + (w / 4.0) * (length * 0.62)
        add_cyl(f'{prefix}_RoadTire_{w}', r1=0.24, depth=width * 0.84, verts=24, loc=(0, wy, 0.27), rot=(0, math.pi / 2, 0), mat=mat_rubber, parent=pod, col=col)
        add_cyl(f'{prefix}_RoadRim_{w}', r1=0.15, depth=width * 0.90, verts=18, loc=(0, wy, 0.27), rot=(0, math.pi / 2, 0), mat=mat_metal, parent=pod, col=col)
        add_cyl(f'{prefix}_RoadHub_{w}', r1=0.07, depth=width * 0.96, verts=12, loc=(0, wy, 0.27), rot=(0, math.pi / 2, 0), mat=mat_accent, parent=pod, col=col)
        add_chamfer_box(f'{prefix}_SuspArm_{w}', (0.10, 0.34, 0.09), (-sign * width * 0.38, wy - 0.10, 0.33), rot=(math.radians(24), 0, 0), mat=mat_metal, parent=pod, bevel=0.01, col=col)

    for r in range(3):
        ry = -hl * 0.48 + r * (hl * 0.48)
        add_cyl(f'{prefix}_ReturnRoller_{r}', r1=0.09, depth=width * 0.80, verts=16, loc=(0, ry, height * 0.78), rot=(0, math.pi / 2, 0), mat=mat_metal, parent=pod, col=col)

    # Beveled Composite Armored Fender Skirt + 4 Sloped ERA Reactive Armor Bricks
    add_sloped_hull(f'{prefix}_FenderSkirt', width=width * 1.06, length=length * 1.02, height=0.28, nose_slope=0.36, tail_slope=0.28, loc=(0, 0, height + 0.08), mat=mat_armor, parent=pod, bevel=0.03, col=col)
    for e in range(4):
        ey = -hl * 0.56 + (e / 3.0) * (length * 0.56)
        add_chamfer_box(
            f'{prefix}_ERA_{e}',
            (0.11, 0.52, 0.24),
            (sign * width * 0.54, ey, height * 0.84),
            rot=(0, sign * math.radians(14), 0),
            mat=mat_accent,
            parent=pod,
            bevel=0.016,
            col=col,
        )
    return pod


def build_hover_nacelle(prefix, side_x, length=4.1, mat_armor=None, mat_sub=None, mat_glow=None, mat_crown=None, parent=None, col=None):
    nac = make_empty(f'{prefix}_HoverPod_{"R" if side_x > 0 else "L"}', loc=(side_x, 0.0, 0.0), parent=parent, col=col)
    sign = 1.0 if side_x > 0 else -1.0
    add_sloped_hull(f'{prefix}_NacelleBody', width=0.62, length=length, height=0.40, nose_slope=0.72, tail_slope=0.42, loc=(0, 0.05, 0.48), mat=mat_sub, parent=nac, bevel=0.035, col=col)
    add_chamfer_box(f'{prefix}_NacelleCowl', (0.48, length * 0.82, 0.14), (-sign * 0.04, 0.02, 0.72), mat=mat_armor, parent=nac, bevel=0.02, col=col)
    add_chamfer_box(f'{prefix}_GravRail', (0.56, length * 0.78, 0.08), (0, 0.04, 0.24), mat=mat_glow, parent=nac, bevel=0.012, col=col)
    if mat_crown:
        add_chamfer_box(f'{prefix}_GoldTrim', (0.12, length * 0.84, 0.12), (sign * 0.28, 0.04, 0.54), mat=mat_crown, parent=nac, bevel=0.015, col=col)
    return nac


def export_asset_glb(root_obj, asset_id, out_glb_dir, save_blend_dir=None):
    os.makedirs(out_glb_dir, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')

    def _sel_tree(o):
        o.select_set(True)
        for ch in o.children:
            _sel_tree(ch)

    _sel_tree(root_obj)
    bpy.context.view_layer.objects.active = root_obj
    glb_path = os.path.join(out_glb_dir, f'{asset_id}.glb')
    try:
        bpy.ops.export_scene.gltf(
            filepath=glb_path,
            export_format='GLB',
            use_selection=True,
            export_apply=True,
        )
        print(f'[SGR-BLENDER] Exported High-Poly PBR GLB -> {glb_path}')
    except Exception as exc:
        print(f'[SGR-BLENDER] GLB export error ({asset_id}): {exc}')

    if save_blend_dir:
        os.makedirs(save_blend_dir, exist_ok=True)
        blend_path = os.path.join(save_blend_dir, f'{asset_id}.blend')
        try:
            bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        except Exception:
            pass
