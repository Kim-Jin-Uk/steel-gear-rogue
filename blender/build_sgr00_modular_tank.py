import bpy
import bmesh
import math
import os

# =============================================================================
# Steel Gear Rogue v1.3 — SGR-00 Modular Tank Procedural 3D Builder (Blender 3.x / 4.x)
# Matches Orthographic Turnaround Sheet: Hull, 6-Wheel Tracks, 7-Spike Dozer,
# Twin Rear Thrusters, Octagonal Turret + Cyan Alien Conduits + 5 Weapon Modules
# =============================================================================

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def make_mat(name, base_rgb, metallic=0.8, roughness=0.38, emit_rgb=None, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*base_rgb, 1.0)
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        if emit_rgb:
            if 'Emission Color' in bsdf.inputs:
                bsdf.inputs['Emission Color'].default_value = (*emit_rgb, 1.0)
            elif 'Emission' in bsdf.inputs:
                bsdf.inputs['Emission'].default_value = (*emit_rgb, 1.0)
            if 'Emission Strength' in bsdf.inputs:
                bsdf.inputs['Emission Strength'].default_value = emit_str
    return mat

mat_steel = make_mat('MAT_SGR_ArmorSteel', (0.24, 0.28, 0.33), 0.86, 0.36)
mat_dark = make_mat('MAT_SGR_DarkFrame', (0.11, 0.13, 0.16), 0.55, 0.65)
mat_cyan = make_mat('MAT_SGR_AlienCyanCore', (0.12, 0.90, 1.00), 0.2, 0.15, (0.12, 0.90, 1.00), 8.5)
mat_flame = make_mat('MAT_SGR_Afterburner', (1.00, 0.45, 0.10), 0.1, 0.2, (1.00, 0.45, 0.10), 6.0)

def add_bevel(obj, width=0.035, segments=2):
    bev = obj.modifiers.new(name='Bevel', type='BEVEL')
    bev.width = width
    bev.segments = segments
    bev.limit_method = 'ANGLE'

def create_box(name, size, loc, mat, parent=None, rot=(0,0,0), bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, bevel)
    if parent:
        obj.parent = parent
    return obj

def create_cyl(name, radius, depth, loc, mat, parent=None, rot=(0,0,0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

# Root Empty
root = bpy.data.objects.new('SGR00_ModularTank_Root', None)
bpy.context.collection.objects.link(root)

# 1. Main Hull & Sloped Glacis
hull = create_box('Hull_Core', (1.75, 3.10, 0.68), (0, 0, 0.56), mat_steel, root, bevel=0.06)
create_box('Hull_UpperDeck', (1.42, 2.35, 0.26), (0, -0.10, 0.96), mat_steel, hull, bevel=0.05)
create_box('Hull_FrontGlacis', (1.58, 0.85, 0.42), (0, 1.38, 0.55), mat_steel, hull, rot=(math.radians(22), 0, 0), bevel=0.04)
for sx in (-0.62, 0.62):
    create_box(f'Visor_Cyan_{sx:.1f}', (0.24, 0.08, 0.09), (sx, 1.62, 0.78), mat_cyan, hull, bevel=0.01)

# 2. Left & Right Heavy Armored Treads + 6 Road Wheels
for side, sx in (('L', -1.16), ('R', 1.16)):
    skirt = create_box(f'Track_ArmorSkirt_{side}', (0.52, 3.45, 0.52), (sx, 0.0, 0.62), mat_steel, root, bevel=0.05)
    create_box(f'Track_Belt_{side}', (0.44, 3.36, 0.66), (sx, 0.0, 0.38), mat_dark, root, bevel=0.08)
    for wi in range(6):
        wy = -1.25 + wi * 0.50
        create_cyl(f'RoadWheel_{side}_{wi}', 0.24, 0.46, (sx, wy, 0.26), mat_dark, root, rot=(0, math.radians(90), 0), verts=18)

# 3. Front 7-Spike Ramming Dozer Blade
dozer = create_box('Dozer_BladeBeam', (2.68, 0.28, 0.52), (0, 1.92, 0.36), mat_steel, root, rot=(math.radians(-18), 0, 0), bevel=0.03)
for i in range(7):
    px = -1.08 + i * 0.36
    create_cyl(f'Dozer_Spike_{i}', 0.13, 0.44, (px, 2.12, 0.26), mat_steel, root, rot=(math.radians(-68), 0, 0), verts=4)

# 4. Twin Rear Jet Afterburner Thrusters
for side, sx in (('L', -0.52), ('R', 0.52)):
    create_cyl(f'Thruster_Housing_{side}', 0.24, 0.52, (sx, -1.72, 0.68), mat_dark, root, rot=(math.radians(90), 0, 0))
    create_cyl(f'Thruster_Core_{side}', 0.16, 0.14, (sx, -1.96, 0.68), mat_flame, root, rot=(math.radians(90), 0, 0))

# 5. Independent 360-Degree Turret Pivot + Alien Cyan Core Conduits
turret_pivot = bpy.data.objects.new('Turret_Pivot', None)
turret_pivot.location = (0, -0.05, 1.12)
turret_pivot.parent = root
bpy.context.collection.objects.link(turret_pivot)

turret_body = create_cyl('Turret_OctaArmor', 0.92, 0.56, (0, -0.05, 1.36), mat_steel, turret_pivot, verts=8)
add_bevel(turret_body, 0.05)
create_cyl('Turret_TopHatch', 0.34, 0.12, (0.18, -0.15, 1.66), mat_dark, turret_pivot, verts=16)
for side, sx in (('L', -0.84), ('R', 0.84)):
    for dz in (1.28, 1.45):
        create_cyl(f'Alien_Conduit_{side}_{dz:.2f}', 0.055, 0.72, (sx, -0.05, dz), mat_cyan, turret_pivot, rot=(math.radians(90), 0, 0), verts=12)

# 6. Modular Weapon Socket (5 Toggleable Variants)
socket = bpy.data.objects.new('Weapon_Socket', None)
socket.location = (0, 0.78, 1.36)
socket.parent = turret_pivot
bpy.context.collection.objects.link(socket)

# Variant A: MK-I Standard Cannon
w_std = bpy.data.objects.new('Mod01_MK1_StandardCannon', None)
w_std.parent = socket; bpy.context.collection.objects.link(w_std)
create_cyl('Std_Barrel', 0.11, 1.85, (0, 1.65, 1.36), mat_steel, w_std, rot=(math.radians(90), 0, 0))
create_cyl('Std_Muzzle', 0.15, 0.32, (0, 2.55, 1.36), mat_dark, w_std, rot=(math.radians(90), 0, 0))

# Variant B: Titan Dual Heavy Siege Cannon (Default Visible Hero Match)
w_siege = bpy.data.objects.new('Mod02_Titan_DualSiegeCannon', None)
w_siege.parent = socket; bpy.context.collection.objects.link(w_siege)
for side, sx in (('L', -0.24), ('R', 0.24)):
    create_box(f'Siege_RecoilSleeve_{side}', (0.28, 0.65, 0.28), (sx, 1.05, 1.36), mat_dark, w_siege, bevel=0.02)
    create_cyl(f'Siege_Barrel_{side}', 0.115, 1.95, (sx, 1.85, 1.36), mat_steel, w_siege, rot=(math.radians(90), 0, 0))
    create_cyl(f'Siege_Brake_{side}', 0.15, 0.36, (sx, 2.78, 1.36), mat_dark, w_siege, rot=(math.radians(90), 0, 0))
    create_cyl(f'Siege_CyanRing_{side}', 0.125, 0.08, (sx, 1.42, 1.36), mat_cyan, w_siege, rot=(math.radians(90), 0, 0))

# Variant C: Vulcan Quad Rotary Gatling Pods
w_gat = bpy.data.objects.new('Mod03_Vulcan_QuadGatling', None)
w_gat.parent = socket; bpy.context.collection.objects.link(w_gat)
for side, sx in (('L', -0.98), ('R', 0.98)):
    create_box(f'Gatling_PodBox_{side}', (0.36, 0.72, 0.42), (sx, 0.22, 1.36), mat_dark, w_gat, bevel=0.03)
    for oz in (-0.10, 0.10):
        create_cyl(f'Gatling_Cluster_{side}_{oz:.2f}', 0.075, 1.25, (sx, 1.05, 1.36+oz), mat_steel, w_gat, rot=(math.radians(90), 0, 0))

# Variant D: Durandal Plasma Blade-Cannon Greatsword
w_blade = bpy.data.objects.new('Mod04_Durandal_BladeCannon', None)
w_blade.parent = socket; bpy.context.collection.objects.link(w_blade)
create_box('Blade_HiltMount', (0.38, 0.95, 0.34), (0, 1.15, 1.36), mat_dark, w_blade, bevel=0.03)
create_box('Blade_SteelSpine', (0.14, 2.85, 0.22), (0, 2.75, 1.36), mat_steel, w_blade, bevel=0.02)
create_box('Blade_PlasmaEdge', (0.06, 3.15, 0.42), (0, 2.95, 1.36), mat_cyan, w_blade, bevel=0.01)

# Variant E: Aegis Armored Radar Cupola
w_radar = bpy.data.objects.new('Mod05_Aegis_RadarCupola', None)
w_radar.parent = socket; bpy.context.collection.objects.link(w_radar)
create_box('Radar_SensorPod', (0.52, 0.52, 0.38), (-0.18, -0.05, 1.82), mat_steel, w_radar, bevel=0.04)
create_cyl('Radar_Dish', 0.46, 0.08, (0.34, -0.18, 2.02), mat_steel, w_radar, rot=(math.radians(48), math.radians(-20), 0), verts=24)

# Export GLB & OBJ automatically next to script
out_dir = os.path.abspath(os.path.dirname(__file__) if '__file__' in globals() else '.')
glb_path = os.path.join(out_dir, 'sgr00_modular_tank.glb')
blend_path = os.path.join(out_dir, 'sgr00_modular_tank.blend')
try:
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB')
    print('Exported GLB:', glb_path)
except Exception as e:
    print('GLB export skipped:', e)
try:
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print('Saved Blend:', blend_path)
except Exception as e:
    print('Blend save skipped:', e)
